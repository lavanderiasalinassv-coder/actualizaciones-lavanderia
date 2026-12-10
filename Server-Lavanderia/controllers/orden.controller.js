const {
  obtenerOrdenes,
  obtenerOrdenPorId,
  obtenerEstadoOrden,
  actualizarMoraOrden,
  actualizarMorasPendientes,
  recalcularMoraOrden,
  detenerMoraOrden,
  reanudarMoraOrden,
  eliminarMoraOrden,
  aplicarMoraOrden,
  aplicarMoraAntiguaOrden,
  crearOrden,
  actualizarEstado,
  asignarTareasAOrden,
  obtenerTareasOrden,
  obtenerTareasPendientesOrden,
  actualizarPago,
  registrarAnticipo,
  eliminarAnticipo,
  agregarCargoExtra,
  eliminarCargoExtra,
  agregarItemAOrden,
  eliminarItemDeOrden,
  eliminarFoto,
  cancelarOrden,
  restaurarOrden,
  eliminarOrden,
  registrarMovimiento,
  actualizarCamposOrden,
  aplicarDescuentoOrden,
} = require("../querys/orden.query");
const { AppError } = require("../utils/errors");
const { obtenerTurno } = require("../querys/turno.query");

const manejarError = (res, error) => {
  if (error instanceof AppError) {
    return res.status(error.statusCode).json({ error: error.message });
  }

  if (["ETIMEDOUT", "ECONNRESET", "ECONNREFUSED", "PROTOCOL_CONNECTION_LOST"].includes(error?.code)) {
    console.warn("Conexión con MySQL interrumpida al procesar una orden:", error.code);
    return res.status(503).json({
      error: "No se pudo conectar con la base de datos. Verifica la conexión e intenta nuevamente.",
    });
  }

  if (["ER_LOCK_WAIT_TIMEOUT", "ER_LOCK_DEADLOCK"].includes(error?.code)) {
    console.warn("No se pudo completar la acción de orden por bloqueo concurrente en MySQL:", error.code);
    return res.status(503).json({
      error: "La orden está siendo actualizada por otra solicitud. Espera unos segundos y vuelve a intentarlo.",
    });
  }

  console.error("Error inesperado en ordenes.controller:", error);
  return res.status(500).json({ error: "Error interno del servidor." });
};

const obtenerUsuarioAuditoria = (req) => {
  const body = req.body && typeof req.body === "object" ? req.body : {};
  const usuarioLegacy =
    typeof body.usuario === "string"
      ? body.usuario
      : typeof req.headers["x-usuario"] === "string"
        ? req.headers["x-usuario"]
        : "";
  const nombreEstructurado =
    typeof body.usuarioNombre === "string" ? body.usuarioNombre.trim() : "";
  const nombre = nombreEstructurado || usuarioLegacy.trim();
  const id =
    typeof body.usuarioId === "string" && body.usuarioId.trim()
      ? body.usuarioId.trim()
      : null;
  const rol =
    typeof body.usuarioRol === "string" && body.usuarioRol.trim()
      ? body.usuarioRol.trim().toLowerCase()
      : null;

  return {
    id,
    nombre: nombre || "Sistema",
    rol,
  };
};

const esOperador = (usuario) =>
  (usuario?.rol || "").toLowerCase() === "operador";

const esAdministrador = (usuario) =>
  ["administrador", "admin"].includes((usuario?.rol || "").toLowerCase());

const listarOrdenes = async (_req, res) => {
  try {
    await actualizarMorasPendientes();
    const ordenes = await obtenerOrdenes();
    res.status(200).json(ordenes);
  } catch (error) {
    manejarError(res, error);
  }
};

const actualizarMoraAntesDeOperacion = async (req, res, next) => {
  try {
    await actualizarMoraOrden(req.params.id);
    next();
  } catch (error) {
    manejarError(res, error);
  }
};

const obtenerOrden = async (req, res) => {
  try {
    const orden = await obtenerOrdenPorId(req.params.id);
    res.status(200).json(orden);
  } catch (error) {
    manejarError(res, error);
  }
};

const consultarTareasPendientes = async (req, res) => {
  try {
    const tareasPendientes = await obtenerTareasPendientesOrden(req.params.id);
    res.status(200).json(tareasPendientes);
  } catch (error) {
    manejarError(res, error);
  }
};

const consultarTareas = async (req, res) => {
  try {
    const tareas = await obtenerTareasOrden(req.params.id);
    res.status(200).json({ tareas });
  } catch (error) {
    manejarError(res, error);
  }
};

const protegerOrdenCerradaCancelada = async (req, res, next) => {
  if (req.method === "POST" && req.path.endsWith("/restaurar")) {
    return next();
  }

  try {
    const estado = await obtenerEstadoOrden(req.params.id);
    if (estado === "Cerrada-Cancelada") {
      return res.status(409).json({
        error:
          "La orden está cerrada-cancelada y solo puede modificarse después de restaurarla.",
      });
    }
    return next();
  } catch (error) {
    return manejarError(res, error);
  }
};

const recalcularMora = async (req, res) => {
  try {
    const usuario = obtenerUsuarioAuditoria(req);
    if (!esAdministrador(usuario)) {
      return res
        .status(403)
        .json({ error: "Solo un administrador puede recalcular la mora." });
    }
    const orden = await recalcularMoraOrden(req.params.id);
    res.status(200).json(orden);
  } catch (error) {
    manejarError(res, error);
  }
};

const crear = async (req, res) => {
  try {
    const { nombreCliente, telefono, items } = req.body;

    if (!nombreCliente || !String(nombreCliente).trim()) {
      return res
        .status(400)
        .json({ error: "El nombre del cliente es obligatorio." });
    }
    if (!telefono || !String(telefono).trim()) {
      return res.status(400).json({ error: "El teléfono es obligatorio." });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res
        .status(400)
        .json({ error: "La orden debe tener al menos un item." });
    }

    const usuario = obtenerUsuarioAuditoria(req);
    const orden = await crearOrden(req.body, usuario);
    res.status(201).json(orden);
  } catch (error) {
    manejarError(res, error);
  }
};

const cambiarEstado = async (req, res) => {
  try {
    const {
      estado,
      notaInterna,
      cantidadPrendas,
      fechaEntregado,
      turnoId,
      tareasAsignadas,
      noAsignarTareas,
      confirmarTareasPendientes,
      motivoConfirmacionTareas,
    } = req.body;
    const estadosValidos = [
      "pendiente",
      "en_proceso",
      "listo",
      "entregado",
      "cerrada",
      "cancelada",
    ];

    if (!estado || !estadosValidos.includes(estado)) {
      return res.status(400).json({ error: "Estado inválido." });
    }

    const usuario = obtenerUsuarioAuditoria(req);
    const turnoActual = await obtenerTurno();
    const ordenActual = await obtenerOrdenPorId(req.params.id);
    if (tareasAsignadas !== undefined) {
      if (!Array.isArray(tareasAsignadas)) {
        return res.status(400).json({ error: "La lista de tareas no es válida." });
      }
      if (estado !== "en_proceso" || ordenActual.estado !== "pendiente") {
        return res.status(409).json({
          error: "Las tareas solo se pueden asignar al recibir una orden pendiente.",
        });
      }
      const rolUsuario = (usuario.rol || "").toLowerCase();
      if (
        tareasAsignadas.length > 0 &&
        !esAdministrador(usuario) &&
        rolUsuario !== "cajero"
      ) {
        return res.status(403).json({
          error: "Solo cajeros y administradores pueden asignar tareas de una orden.",
        });
      }
      if (tareasAsignadas.length === 0 && noAsignarTareas !== true) {
        return res.status(400).json({
          error: "Confirma si deseas continuar sin asignar tareas.",
        });
      }
      if (tareasAsignadas.length > 0 && noAsignarTareas === true) {
        return res.status(400).json({
          error: "No puedes enviar tareas asignadas y marcar que no se asignó ninguna.",
        });
      }
    }

    if (
      (estado === "entregado" || (estado === "cerrada" && turnoId)) &&
      !turnoActual.abierto
    ) {
      return res.status(409).json({
        error: "No hay un turno de caja abierto.",
      });
    }

    if (esOperador(usuario) && !["en_proceso", "listo", "entregado"].includes(estado)) {
      return res.status(403).json({
        error: "El operador solo puede marcar ordenes como en proceso, listo o entregado.",
      });
    }

    const transicionOperadorPermitida =
      (ordenActual.estado === "pendiente" && estado === "en_proceso") ||
      (ordenActual.estado === "en_proceso" && estado === "listo") ||
      (ordenActual.estado === "listo" && estado === "entregado");
    if (esOperador(usuario) && !transicionOperadorPermitida) {
      return res.status(409).json({
        error: "El operador debe avanzar la orden de pendiente a en proceso, listo y entregado.",
      });
    }

    let cantidadRecepcion = undefined;
    let textoMovimiento = undefined;

    if (estado === "en_proceso" && ordenActual.estado === "pendiente") {
      cantidadRecepcion = Number(cantidadPrendas);
      const cantidadOriginal = Number(ordenActual.cantidadPrendas || 0);
      if (!Number.isFinite(cantidadRecepcion) || cantidadRecepcion < 0) {
        return res.status(400).json({
          error: "La cantidad recibida debe ser cero o mayor.",
        });
      }

      const notaRecepcionTexto =
        typeof notaInterna === "string" ? notaInterna.trim() : "";
      if (cantidadRecepcion !== cantidadOriginal && !notaRecepcionTexto) {
        return res.status(400).json({
          error:
            "Si la cantidad recibida es diferente a la registrada, debes agregar una nota de recepción.",
        });
      }

      const textoRecepcion = `Recepción confirmada: ${cantidadRecepcion} de ${cantidadOriginal} prendas${cantidadRecepcion !== cantidadOriginal ? " (cantidad diferente)" : ""}`;
      textoMovimiento = notaRecepcionTexto
        ? `${textoRecepcion} | 📝 ${notaRecepcionTexto}`
        : textoRecepcion;
    }

    const orden = await actualizarEstado(req.params.id, estado, usuario, {
      cantidadPrendas: cantidadRecepcion,
      textoMovimiento,
      fechaEntregado,
      turnoId: esAdministrador(usuario) ? turnoId : undefined,
      tareasAsignadas,
      noAsignarTareas,
      confirmarTareasPendientes,
      motivoConfirmacionTareas,
    });
    res.status(200).json(orden);
  } catch (error) {
    manejarError(res, error);
  }
};

const asignarTareas = async (req, res) => {
  try {
    const tareasAsignadas = req.body?.tareasAsignadas;
    if (!Array.isArray(tareasAsignadas) || tareasAsignadas.length === 0) {
      return res.status(400).json({
        error: "Debes indicar al menos una tarea para asignar.",
      });
    }

    const usuario = obtenerUsuarioAuditoria(req);
    if (
      !esAdministrador(usuario) &&
      (usuario.rol || "").toLowerCase() !== "cajero"
    ) {
      return res.status(403).json({
        error: "Solo cajeros y administradores pueden asignar tareas de una orden.",
      });
    }

    const orden = await asignarTareasAOrden(
      req.params.id,
      tareasAsignadas,
      usuario,
    );
    res.status(200).json(orden);
  } catch (error) {
    manejarError(res, error);
  }
};

const detenerMora = async (req, res) => {
  try {
    const usuario = obtenerUsuarioAuditoria(req);
    if (!esAdministrador(usuario)) return res.status(403).json({ error: "Solo un administrador puede detener la mora." });
    const orden = await detenerMoraOrden(req.params.id, usuario);
    res.status(200).json(orden);
  } catch (error) { manejarError(res, error); }
};

const reanudarMora = async (req, res) => {
  try {
    const usuario = obtenerUsuarioAuditoria(req);
    if (!esAdministrador(usuario)) return res.status(403).json({ error: "Solo un administrador puede reanudar la mora." });
    const orden = await reanudarMoraOrden(req.params.id, usuario);
    res.status(200).json(orden);
  } catch (error) { manejarError(res, error); }
};

const eliminarMora = async (req, res) => {
  try {
    const usuario = obtenerUsuarioAuditoria(req);
    if (!esAdministrador(usuario)) return res.status(403).json({ error: "Solo un administrador puede eliminar la mora." });
    const suspenderFuturas = req.body?.suspenderFuturas !== false;
    const orden = await eliminarMoraOrden(req.params.id, usuario, suspenderFuturas);
    res.status(200).json(orden);
  } catch (error) { manejarError(res, error); }
};

const aplicarMora = async (req, res) => {
  try {
    const usuario = obtenerUsuarioAuditoria(req);
    if (!esAdministrador(usuario)) return res.status(403).json({ error: "Solo un administrador puede aplicar la mora." });
    const orden = await aplicarMoraOrden(req.params.id, usuario);
    res.status(200).json(orden);
  } catch (error) { manejarError(res, error); }
};

const aplicarMoraAntigua = async (req, res) => {
  try {
    const usuario = obtenerUsuarioAuditoria(req);
    if (!esAdministrador(usuario)) {
      return res
        .status(403)
        .json({ error: "Solo un administrador puede aplicar la mora antigua." });
    }
    const orden = await aplicarMoraAntiguaOrden(req.params.id, usuario);
    res.status(200).json(orden);
  } catch (error) {
    manejarError(res, error);
  }
};

const marcarPago = async (req, res) => {
  try {
    const { estadoPago, turnoId } = req.body;
    const estadosValidos = ["porCobrar", "anticipo", "pagado"];

    if (!estadoPago || !estadosValidos.includes(estadoPago)) {
      return res.status(400).json({ error: "Estado de pago inválido." });
    }

    const usuario = obtenerUsuarioAuditoria(req);
    const orden = await actualizarPago(
      req.params.id,
      estadoPago,
      usuario,
      esAdministrador(usuario) ? turnoId : undefined,
    );
    res.status(200).json(orden);
  } catch (error) {
    manejarError(res, error);
  }
};

const crearAnticipo = async (req, res) => {
  try {
    const { monto, fecha, turnoId } = req.body;
    if (!Number.isFinite(Number(monto)) || Number(monto) <= 0) {
      return res
        .status(400)
        .json({ error: "El monto del anticipo debe ser mayor a 0." });
    }

    const usuario = obtenerUsuarioAuditoria(req);
    const turno = await obtenerTurno();
    if (!turno.abierto || !turno.id) {
      return res.status(409).json({
        error: "No hay un turno de caja abierto.",
      });
    }
    const quiereAnticipoAntiguo = Boolean(
      fecha || (turnoId && turnoId !== turno.id),
    );
    if (quiereAnticipoAntiguo && !esAdministrador(usuario)) {
      return res.status(403).json({
        error: "Solo un administrador puede registrar un anticipo antiguo.",
      });
    }
    if (quiereAnticipoAntiguo && (!fecha || !turnoId)) {
      return res.status(400).json({
        error:
          "Selecciona la fecha y el turno para registrar el anticipo antiguo.",
      });
    }
    const orden = await registrarAnticipo(
      req.params.id,
      Number(monto),
      usuario,
      quiereAnticipoAntiguo ? turnoId : turno.id,
      quiereAnticipoAntiguo ? fecha : undefined,
    );
    res.status(200).json(orden);
  } catch (error) {
    manejarError(res, error);
  }
};

const borrarAnticipo = async (req, res) => {
  try {
    const orden = await eliminarAnticipo(
      req.params.id,
      req.params.idAnticipo,
      obtenerUsuarioAuditoria(req),
    );
    res.status(200).json(orden);
  } catch (error) {
    manejarError(res, error);
  }
};

const crearCargoExtra = async (req, res) => {
  try {
    const { descripcion, monto } = req.body;
    if (!Number.isFinite(Number(monto)) || Number(monto) <= 0) {
      return res
        .status(400)
        .json({ error: "El monto del cargo extra debe ser mayor a 0." });
    }

    const orden = await agregarCargoExtra(
      req.params.id,
      descripcion,
      Number(monto),
      obtenerUsuarioAuditoria(req),
    );
    res.status(200).json(orden);
  } catch (error) {
    manejarError(res, error);
  }
};

const borrarCargoExtra = async (req, res) => {
  const usuario = obtenerUsuarioAuditoria(req);
  if (!esAdministrador(usuario)) {
    return res
      .status(403)
      .json({ error: "Solo un administrador puede eliminar cargos extra." });
  }

  try {
    const orden = await eliminarCargoExtra(
      req.params.id,
      req.params.idCargo,
      usuario,
    );
    res.status(200).json(orden);
  } catch (error) {
    manejarError(res, error);
  }
};

const agregarItem = async (req, res) => {
  try {
    const { id, nombre, precio, unidad, cantidad } = req.body;
    if (!id || !nombre || precio === undefined || !unidad) {
      return res.status(400).json({
        error: "id, nombre, precio y unidad del producto son obligatorios.",
      });
    }

    const orden = await agregarItemAOrden(
      req.params.id,
      {
        id,
        nombre,
        precio,
        unidad,
        cantidad: cantidad === undefined ? 1 : Number(cantidad),
      },
      obtenerUsuarioAuditoria(req),
    );
    res.status(200).json(orden);
  } catch (error) {
    manejarError(res, error);
  }
};

const borrarItem = async (req, res) => {
  try {
    const razon = req.query.razon || req.body?.razon;
    const orden = await eliminarItemDeOrden(
      req.params.id,
      req.params.itemId,
      razon,
      obtenerUsuarioAuditoria(req),
    );
    res.status(200).json(orden);
  } catch (error) {
    manejarError(res, error);
  }
};

const borrarFoto = async (req, res) => {
  try {
    const index = Number(req.params.index);
    if (!Number.isInteger(index) || index < 0) {
      return res.status(400).json({ error: "Índice de foto inválido." });
    }

    const orden = await eliminarFoto(
      req.params.id,
      index,
      obtenerUsuarioAuditoria(req),
    );
    res.status(200).json(orden);
  } catch (error) {
    manejarError(res, error);
  }
};

const cancelar = async (req, res) => {
  try {
    const { motivo } = req.body;
    if (!motivo || !String(motivo).trim()) {
      return res
        .status(400)
        .json({ error: "El motivo de cancelación es obligatorio." });
    }

    const orden = await cancelarOrden(
      req.params.id,
      motivo,
      obtenerUsuarioAuditoria(req),
    );
    res.status(200).json(orden);
  } catch (error) {
    manejarError(res, error);
  }
};

const restaurar = async (req, res) => {
  try {
    const orden = await restaurarOrden(
      req.params.id,
      obtenerUsuarioAuditoria(req),
    );
    res.status(200).json(orden);
  } catch (error) {
    manejarError(res, error);
  }
};

const eliminar = async (req, res) => {
  try {
    await eliminarOrden(req.params.id);
    res.status(204).send();
  } catch (error) {
    manejarError(res, error);
  }
};

const actualizarCampos = async (req, res) => {
  try {
    const {
      notaInterna,
      fotos,
      fechaCreacion,
      fechaEntrega,
      horaEntrega,
      nombreCliente,
      codigoPais,
      correo,
      telefono,
      cantidadPrendas,
    } = req.body;

    if (
      notaInterna === undefined &&
      fotos === undefined &&
      fechaCreacion === undefined &&
      fechaEntrega === undefined &&
      horaEntrega === undefined &&
      nombreCliente === undefined &&
      codigoPais === undefined &&
      correo === undefined &&
      telefono === undefined &&
      cantidadPrendas === undefined
    ) {
      return res
        .status(400)
        .json({ error: "No se enviaron campos para actualizar." });
    }
    if (fotos !== undefined && !Array.isArray(fotos)) {
      return res.status(400).json({ error: "fotos debe ser un arreglo." });
    }
    const usuario = obtenerUsuarioAuditoria(req);
    const camposCliente = [nombreCliente, codigoPais, correo, telefono];
    if (
      camposCliente.some((campo) => campo !== undefined) &&
      !esAdministrador(usuario)
    ) {
      return res.status(403).json({
        error: "Solo un administrador puede editar los datos del cliente.",
      });
    }
    if (nombreCliente !== undefined && !String(nombreCliente).trim()) {
      return res
        .status(400)
        .json({ error: "El nombre del cliente es obligatorio." });
    }
    if (
      correo !== undefined &&
      correo !== null &&
      correo !== "" &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(correo).trim())
    ) {
      return res
        .status(400)
        .json({ error: "El correo electrónico no es válido." });
    }
    if (
      telefono !== undefined &&
      !/^\d{7,15}$/.test(String(telefono).replace(/\D/g, ""))
    ) {
      return res.status(400).json({
        error: "El número de celular debe tener entre 7 y 15 dígitos.",
      });
    }
    if (
      codigoPais !== undefined &&
      !/^\+?\d{1,4}$/.test(String(codigoPais).trim())
    ) {
      return res.status(400).json({
        error: "El código de país debe tener entre 1 y 4 dígitos.",
      });
    }
    if (
      (fechaCreacion !== undefined || fechaEntrega !== undefined) &&
      !esAdministrador(usuario)
    ) {
      return res.status(403).json({
        error: "Solo un administrador puede cambiar las fechas de una orden.",
      });
    }
    if (
      fechaCreacion !== undefined &&
      !/^\d{4}-\d{2}-\d{2}$/.test(fechaCreacion)
    ) {
      return res
        .status(400)
        .json({ error: "La fecha de creación no es válida." });
    }
    if (
      fechaEntrega !== undefined &&
      !/^\d{4}-\d{2}-\d{2}$/.test(fechaEntrega)
    ) {
      return res
        .status(400)
        .json({ error: "La fecha de entrega no es válida." });
    }

    if (horaEntrega !== undefined && !/^\d{2}:\d{2}$/.test(horaEntrega)) {
      return res.status(400).json({
        error: "La hora de entrega no es válida. Debe ser formato HH:MM.",
      });
    }

    if (cantidadPrendas !== undefined && !esAdministrador(usuario)) {
      return res.status(403).json({
        error: "Solo un administrador puede editar la cantidad de prendas.",
      });
    }
    if (
      cantidadPrendas !== undefined &&
      (!Number.isFinite(Number(cantidadPrendas)) || Number(cantidadPrendas) < 0)
    ) {
      return res
        .status(400)
        .json({ error: "La cantidad de prendas no es válida." });
    }

    const orden = await actualizarCamposOrden(
      req.params.id,
      {
        notaInterna,
        fotos,
        fechaCreacion,
        fechaEntrega,
        horaEntrega,
        nombreCliente,
        codigoPais,
        correo,
        telefono,
        cantidadPrendas,
      },
      usuario,
    );
    res.status(200).json(orden);
  } catch (error) {
    manejarError(res, error);
  }
};

const crearMovimiento = async (req, res) => {
  try {
    const { texto } = req.body;
    if (!texto || !String(texto).trim()) {
      return res
        .status(400)
        .json({ error: "El texto del movimiento es obligatorio." });
    }

    const orden = await registrarMovimiento(
      req.params.id,
      texto,
      obtenerUsuarioAuditoria(req),
    );
    res.status(200).json(orden);
  } catch (error) {
    manejarError(res, error);
  }
};

const aplicarDescuento = async (req, res) => {
  try {
    const { tipo, valor } = req.body;
    const tiposValidos = ["porcentaje", "monto"];

    if (!tipo || !tiposValidos.includes(tipo)) {
      return res.status(400).json({ error: "Tipo de descuento inválido. Use 'porcentaje' o 'monto'." });
    }

    if (!Number.isFinite(Number(valor)) || Number(valor) <= 0) {
      return res.status(400).json({ error: "El valor del descuento debe ser mayor a 0." });
    }

    if (tipo === "porcentaje" && (Number(valor) <= 0 || Number(valor) > 100)) {
      return res.status(400).json({ error: "El porcentaje debe estar entre 1 y 100." });
    }

    const usuario = obtenerUsuarioAuditoria(req);
    const orden = await aplicarDescuentoOrden(
      req.params.id,
      tipo,
      Number(valor),
      usuario,
    );
    res.status(200).json(orden);
  } catch (error) {
    manejarError(res, error);
  }
};

module.exports = {
  listarOrdenes,
  actualizarMoraAntesDeOperacion,
  obtenerOrden,
  consultarTareasPendientes,
  consultarTareas,
  protegerOrdenCerradaCancelada,
  recalcularMora,
  crear,
  cambiarEstado,
  asignarTareas,
  detenerMora,
  reanudarMora,
  eliminarMora,
  aplicarMora,
  aplicarMoraAntigua,
  marcarPago,
  crearAnticipo,
  borrarAnticipo,
  crearCargoExtra,
  borrarCargoExtra,
  agregarItem,
  borrarItem,
  borrarFoto,
  cancelar,
  restaurar,
  eliminar,
  crearMovimiento,
  actualizarCampos,
  aplicarDescuento,
};
