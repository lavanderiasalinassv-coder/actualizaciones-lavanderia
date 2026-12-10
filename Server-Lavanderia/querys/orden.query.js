const { randomUUID } = require("crypto");
const { pool } = require("../database/MySQLConexion"); // ajusta la ruta si tu pool vive en otro lugar
const { AppError } = require("../utils/errors");
const { descontarInventario } = require("./inventario.query");
const { obtenerTurno } = require("./turno.query");

// ---------- helpers de mapeo / cálculo ----------

const toBool = (v) => !!v;
const toNumber = (v) => (v === null || v === undefined ? 0 : Number(v));
const toISO = (v) => {
  if (!v) return null;
  if (typeof v === "string") {
    if (/Z$|[+-]\d{2}:?\d{2}$/.test(v)) {
      const fecha = new Date(v);
      return Number.isNaN(fecha.getTime()) ? null : fecha.toISOString();
    }
    const coincide = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})/.exec(v);
    if (coincide) {
      return `${coincide[1]}T${coincide[2]}`;
    }
  }
  if (v instanceof Date) {
    const pad = (valor) => String(valor).padStart(2, "0");
    const fechaLocalMySQL = `${v.getUTCFullYear()}-${pad(v.getUTCMonth() + 1)}-${pad(v.getUTCDate())}T${pad(v.getUTCHours())}:${pad(v.getUTCMinutes())}:${pad(v.getUTCSeconds())}-06:00`;
    return new Date(fechaLocalMySQL).toISOString();
  }
  const fecha = new Date(v);
  return Number.isNaN(fecha.getTime()) ? null : fecha.toISOString();
};

const toDateStr = (v) => {
  if (!v) return null;
  if (typeof v === "string") return v.slice(0, 10);
  return new Date(v).toISOString().slice(0, 10);
};

const obtenerFechaHoraNegocioMySQL = (fecha = new Date()) => {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Guatemala",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(fecha);
  const valores = Object.fromEntries(
    partes.map(({ type, value }) => [type, value]),
  );
  return `${valores.year}-${valores.month}-${valores.day} ${valores.hour}:${valores.minute}:${valores.second}`;
};

// El cierre se guarda como un resumen JSON. Además de comprobar que exista la
// caja, necesitamos comprobar que el cobro o la entrega realmente aparezcan
// dentro de su reporte.
const obtenerReferenciasDeCierres = (cierresRows) => {
  const referencias = new Map();

  for (const cierre of cierresRows) {
    const turnoId = String(cierre?.turno_id || "");
    if (!turnoId) continue;

    let resumen = cierre?.resumen;
    if (typeof resumen === "string") {
      try {
        resumen = JSON.parse(resumen);
      } catch {
        resumen = {};
      }
    }

    const referencia = referencias.get(turnoId) || {
      ordenes: new Set(),
      ordenesNumeros: new Set(),
      anticipos: new Set(),
    };
    const ordenes = Array.isArray(resumen?.ordenes) ? resumen.ordenes : [];
    for (const orden of ordenes) {
      if (orden?.id) referencia.ordenes.add(String(orden.id));
      if (orden?.numero)
        referencia.ordenesNumeros.add(normalizarNumeroOrden(orden.numero));
      if (orden?.secuencia !== undefined && orden?.secuencia !== null) {
        referencia.ordenesNumeros.add(normalizarNumeroOrden(orden.secuencia));
      }
      const anticipos = Array.isArray(orden?.anticipos) ? orden.anticipos : [];
      for (const anticipo of anticipos) {
        if (anticipo?.id) referencia.anticipos.add(String(anticipo.id));
      }
    }
    referencias.set(turnoId, referencia);
  }

  return referencias;
};

const toTimeStr = (v) => {
  if (!v) return null;
  if (typeof v === "string") return v.slice(0, 5);
  return null;
};

const construirFechaConHora = (fecha, horaBase) => {
  if (!fecha || typeof fecha !== "string") return null;
  const coincide = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha.trim());
  if (!coincide) return null;

  const referencia = horaBase ? new Date(horaBase) : new Date();
  const base = Number.isNaN(referencia.getTime()) ? new Date() : referencia;
  const hh = String(base.getHours()).padStart(2, "0");
  const mm = String(base.getMinutes()).padStart(2, "0");
  const ss = String(base.getSeconds()).padStart(2, "0");
  return `${coincide[1]}-${coincide[2]}-${coincide[3]} ${hh}:${mm}:${ss}`;
};

const obtenerFechaDelTurno = async (conn, turnoId) => {
  if (!turnoId) return null;

  const [[cierre]] = await conn.query(
    "SELECT resumen, cerrado_at FROM cierres_caja WHERE turno_id = ? ORDER BY cerrado_at DESC LIMIT 1",
    [turnoId],
  );
  if (cierre) {
    let resumen = cierre.resumen;
    if (typeof resumen === "string") {
      try {
        resumen = JSON.parse(resumen);
      } catch {
        resumen = {};
      }
    }
    const fecha =
      resumen?.horaInicio || resumen?.cerradoAt || cierre.cerrado_at;
    if (fecha) return toDateStr(fecha);
  }

  const [[turno]] = await conn.query(
    "SELECT hora_inicio FROM turno_caja_actual WHERE turno_id = ? LIMIT 1",
    [turnoId],
  );
  return turno?.hora_inicio ? toDateStr(turno.hora_inicio) : null;
};

const formatearNumero = (secuencia) => `#${String(secuencia).padStart(5, "0")}`;

const normalizarNumeroOrden = (valor) => {
  const texto = String(valor ?? "").trim();
  const digitos = texto.replace(/\D/g, "");
  return digitos ? digitos.replace(/^0+(?=\d)/, "") : texto.toLowerCase();
};

const ordenEstaEnCierre = (referencia, orden) =>
  Boolean(
    referencia &&
    (referencia.ordenes.has(String(orden.id)) ||
      referencia.ordenesNumeros.has(normalizarNumeroOrden(orden.secuencia)) ||
      referencia.ordenesNumeros.has(
        normalizarNumeroOrden(formatearNumero(orden.secuencia)),
      )),
  );

const normalizarUsuario = (usuario) => {
  if (typeof usuario === "string") {
    return {
      id: null,
      nombre: usuario.trim() || "Sistema",
      rol: null,
    };
  }

  const id =
    typeof usuario?.id === "string" && usuario.id.trim()
      ? usuario.id.trim()
      : null;
  const nombre =
    typeof usuario?.nombre === "string" && usuario.nombre.trim()
      ? usuario.nombre.trim()
      : "Sistema";
  const rol =
    typeof usuario?.rol === "string" && usuario.rol.trim()
      ? usuario.rol.trim().toLowerCase()
      : null;

  return { id, nombre, rol };
};

const obtenerMovimientoLegado = (texto, usuarioNombre, usuarioId) => {
  const textoOriginal = typeof texto === "string" ? texto : "";
  const nombrePersistido =
    typeof usuarioNombre === "string" ? usuarioNombre.trim() : "";
  const coincide = textoOriginal.match(/^(.*)\s+por\s+(.+)$/);
  const esLegado =
    !usuarioId &&
    (!nombrePersistido || nombrePersistido === "Sistema") &&
    coincide;

  return {
    texto: esLegado ? coincide[1].trim() : textoOriginal,
    usuarioNombre: esLegado
      ? coincide[2].trim()
      : nombrePersistido || "Sistema",
  };
};

const construirTextoCambioCliente = ({
  nombreClienteAnterior = "",
  nombreClienteNuevo = "",
  correoAnterior = "",
  correoNuevo = "",
  codigoPaisAnterior = "",
  codigoPaisNuevo = "",
  telefonoAnterior = "",
  telefonoNuevo = "",
}) => {
  const cambios = [];

  const nombreAnterior = String(nombreClienteAnterior ?? "").trim();
  const nombreNuevo = String(nombreClienteNuevo ?? "").trim();
  if (nombreNuevo && nombreNuevo !== nombreAnterior) {
    cambios.push(`nombre "${nombreAnterior || "(vacío)"}" → "${nombreNuevo}"`);
  }

  const correoAnteriorLimpio = String(correoAnterior ?? "")
    .trim()
    .toLowerCase();
  const correoNuevoLimpio = String(correoNuevo ?? "")
    .trim()
    .toLowerCase();
  if (correoNuevoLimpio && correoNuevoLimpio !== correoAnteriorLimpio) {
    cambios.push(
      `correo "${correoAnteriorLimpio || "(vacío)"}" → "${correoNuevoLimpio}"`,
    );
  }
  const codigoPaisAnteriorLimpio = String(codigoPaisAnterior ?? "").replace(/\D/g, "");
  const codigoPaisNuevoLimpio = String(codigoPaisNuevo ?? "").replace(/\D/g, "");
  const telefonoAnteriorLimpio = String(telefonoAnterior ?? "").replace(/\D/g, "");
  const telefonoNuevoLimpio = String(telefonoNuevo ?? "").replace(/\D/g, "");
  const numeroAnteriorCompleto = [
    codigoPaisAnteriorLimpio ? `+${codigoPaisAnteriorLimpio}` : "",
    telefonoAnteriorLimpio,
  ].filter(Boolean).join(" ");
  const numeroNuevoCompleto = [
    codigoPaisNuevoLimpio ? `+${codigoPaisNuevoLimpio}` : "",
    telefonoNuevoLimpio,
  ].filter(Boolean).join(" ");
  if (
    telefonoNuevoLimpio &&
    (codigoPaisNuevoLimpio !== codigoPaisAnteriorLimpio ||
      telefonoNuevoLimpio !== telefonoAnteriorLimpio)
  ) {
    cambios.push(
      `número "${numeroAnteriorCompleto || "(vacío)"}" → "${numeroNuevoCompleto}"`,
    );
  }

  if (cambios.length === 0) {
    return "Datos del cliente actualizados";
  }

  return `Datos del cliente actualizados: ${cambios.join("; ")}`;
};

const calcularSubtotal = (items) =>
  items.reduce(
    (acc, item) => acc + Number(item.precio) * Number(item.cantidad),
    0,
  );

const calcularDescuentoTotal = (
  descuento,
  descuentoManual = 0,
  descuentoPromocion = 0,
) => {
  const montoTotal = Number(descuento || 0);
  if (montoTotal > 0) return Math.max(0, montoTotal);

  const combinado =
    Number(descuentoManual || 0) + Number(descuentoPromocion || 0);
  return Math.max(0, combinado);
};

const obtenerDescuentoAplicado = (orden) => {
  const descuentoDirecto = toNumber(orden.descuento);
  if (descuentoDirecto > 0) return descuentoDirecto;

  const combinado =
    toNumber(orden.descuento_manual) + toNumber(orden.descuento_promocion);
  return Math.max(0, combinado);
};

const convertirConsumoAUnidadStock = (cantidad, unidadConsumo, unidadStock) => {
  const unidad = unidadConsumo || unidadStock;
  if (unidad === unidadStock) return cantidad;

  const equivalenciasLiquidas = {
    mililitro: 1,
    litro: 1000,
    galon: 3785.411784,
  };
  if (equivalenciasLiquidas[unidad] && equivalenciasLiquidas[unidadStock]) {
    return (
      (cantidad * equivalenciasLiquidas[unidad]) /
      equivalenciasLiquidas[unidadStock]
    );
  }

  const equivalenciasSolidas = { gramo: 1, kilogramo: 1000, libra: 453.59237 };
  if (equivalenciasSolidas[unidad] && equivalenciasSolidas[unidadStock]) {
    return (
      (cantidad * equivalenciasSolidas[unidad]) /
      equivalenciasSolidas[unidadStock]
    );
  }

  return cantidad;
};

const revertirInventarioOrden = async (conn, ordenId) => {
  const [consumos] = await conn.query(
    `SELECT insumo.producto_id AS productoId,
            SUM(insumo.cantidad * item.cantidad) AS cantidad
       FROM orden_item_insumos insumo
       INNER JOIN orden_items item ON item.id = insumo.orden_item_id
      WHERE item.orden_id = ?
      GROUP BY insumo.producto_id`,
    [ordenId],
  );

  for (const consumo of consumos) {
    await conn.execute(
      "UPDATE inventario_productos SET cantidad = cantidad + ? WHERE id = ?",
      [toNumber(consumo.cantidad), consumo.productoId],
    );
  }
};

const descontarInventarioOrden = async (conn, ordenId) => {
  const [consumos] = await conn.query(
    `SELECT insumo.producto_id AS productoId,
            SUM(insumo.cantidad * item.cantidad) AS cantidad
       FROM orden_item_insumos insumo
       INNER JOIN orden_items item ON item.id = insumo.orden_item_id
      WHERE item.orden_id = ?
      GROUP BY insumo.producto_id`,
    [ordenId],
  );

  for (const consumo of consumos) {
    await conn.execute(
      "UPDATE inventario_productos SET cantidad = GREATEST(0, cantidad - ?) WHERE id = ?",
      [toNumber(consumo.cantidad), consumo.productoId],
    );
  }
};

const obtenerTurnoAbiertoId = async () => {
  const turno = await obtenerTurno();
  return turno.abierto ? turno.id : null;
};

const mapOrdenBase = (row) => ({
  id: row.id,
  numero: formatearNumero(row.secuencia),
  secuencia: row.secuencia,
  estado: row.estado,
  turnoId: row.turno_id,
  nombreCliente: row.nombre_cliente,
  codigoPais: row.codigo_pais,
  telefono: row.telefono,
  correo: row.correo,
  guardarDirectorio: toBool(row.guardar_directorio),
  envioDomicilio: toBool(row.envio_domicilio),
  direccionEntrega: row.direccion_entrega || "",
  fechaEntregaActiva: toBool(row.fecha_entrega_activa),
  moraActiva: toBool(row.mora_activa),
  fechaEntrega: toDateStr(row.fecha_entrega),
  horaEntrega: toTimeStr(row.hora_entrega),
  moraDiasCobrados: toNumber(row.mora_dias_cobrados),
  moraAntiguaDiasPendientes: toNumber(row.mora_dias_antiguos_pendientes),
  moraDetenida: Boolean(row.mora_detenida_at),
  estadoPago: row.estado_pago,
  metodoPago: row.metodo_pago,
  montoRecibido: toNumber(row.monto_recibido),
  descuento: toNumber(row.descuento),
  descuentoManual: toNumber(row.descuento_manual),
  descuentoPromocion: toNumber(row.descuento_promocion),
  subtotal: toNumber(row.subtotal),
  total: toNumber(row.total),
  cambio: toNumber(row.cambio),
  cantidadPrendas: toNumber(row.cantidad_prendas),
  detallesPrendas: row.detalles_prendas || "",
  notaInterna: row.nota_interna || "",
  motivoCancelacion: row.motivo_cancelacion,
  tarjetaMonto: row.tarjeta_monto ? toNumber(row.tarjeta_monto) : null,
  tarjetaReferencia: row.tarjeta_referencia || null,
  transferenciaMonto: row.transferencia_monto
    ? toNumber(row.transferencia_monto)
    : null,
  transferenciaComprobante: row.transferencia_comprobante || null,
  entregadoAt: toISO(row.entregado_at),
  createdAt: toISO(row.created_at),
  updatedAt: toISO(row.updated_at),
});

// La mora inicia después de dos días calendario de gracia desde la fecha prometida.
const parseFechaHoraNegocio = (valor) => {
  if (valor instanceof Date) return Date.UTC(valor.getUTCFullYear(), valor.getUTCMonth(), valor.getUTCDate(), valor.getUTCHours(), valor.getUTCMinutes(), valor.getUTCSeconds());
  const texto = String(valor || "").replace(" ", "T");
  return Date.parse(/[zZ]|[+-]\d{2}:?\d{2}$/.test(texto) ? texto : `${texto}Z`);
};

const contarDiasMora = (orden, fechaReferencia = obtenerFechaHoraNegocioMySQL()) => {
  if (!orden.mora_activa || !orden.fecha_entrega || !orden.hora_entrega || ["entregado", "cerrada", "cancelada", "Cerrada-Cancelada"].includes(orden.estado)) return 0;
  const fecha = toDateStr(orden.fecha_entrega);
  const hora = toTimeStr(orden.hora_entrega) || String(orden.hora_entrega).slice(0, 8);
  const fechaPrometida = Date.parse(`${fecha}T${hora}Z`);
  const referencia = orden.mora_detenida_at ? parseFechaHoraNegocio(orden.mora_detenida_at) : parseFechaHoraNegocio(fechaReferencia);
  if (!Number.isFinite(fechaPrometida) || !Number.isFinite(referencia)) return 0;
  const fechaAjustada = fechaPrometida + toNumber(orden.mora_pausa_segundos) * 1000;
  const diaPrometido = Math.floor(fechaAjustada / 86400000);
  const diaActual = Math.floor(referencia / 86400000);
  return Math.max(0, diaActual - diaPrometido - 2);
};

const calcularPausaMoraDesdeHoy = (fechaEntrega, horaEntrega, fechaReferencia = obtenerFechaHoraNegocioMySQL()) => {
  if (!fechaEntrega || !horaEntrega) return 0;
  const fechaPrometida = Date.parse(`${toDateStr(fechaEntrega)}T${toTimeStr(horaEntrega) || String(horaEntrega).slice(0, 8)}Z`);
  const referencia = parseFechaHoraNegocio(fechaReferencia);
  if (!Number.isFinite(fechaPrometida) || !Number.isFinite(referencia)) {
    throw new AppError("No se pudo calcular el reinicio de la mora con las fechas de la orden.", 409);
  }
  const inicioDiaReferencia = Math.floor(referencia / 86400000) * 86400000;
  return Math.max(0, Math.ceil((inicioDiaReferencia - 2 * 86400000 - fechaPrometida) / 1000));
};

const sincronizarCargosMoraConn = async (conn, orden) => {
  const diasEsperados = contarDiasMora(orden);
  const [cargosMora] = await conn.query(
    "SELECT id FROM orden_cargos_extra WHERE orden_id = ? AND descripcion LIKE 'Mora por entrega tardía%' ORDER BY fecha ASC, id ASC FOR UPDATE",
    [orden.id],
  );
  const diferencia = diasEsperados - cargosMora.length;
  if (diferencia < 0) {
    const idsPorEliminar = cargosMora
      .slice(diasEsperados)
      .map((cargo) => cargo.id);
    for (let inicio = 0; inicio < idsPorEliminar.length; inicio += 1000) {
      const lote = idsPorEliminar.slice(inicio, inicio + 1000);
      await conn.execute(
        `DELETE FROM orden_cargos_extra WHERE id IN (${lote.map(() => "?").join(",")})`,
        lote,
      );
    }
  } else if (diferencia > 0) {
    const fechaCargo = obtenerFechaHoraNegocioMySQL();
    for (let inicio = 0; inicio < diferencia; inicio += 500) {
      const cantidad = Math.min(500, diferencia - inicio);
      const valores = Array.from({ length: cantidad }, () => [
        randomUUID(),
        orden.id,
        "Mora por entrega tardía (día)",
        0.5,
        fechaCargo,
      ]);
      const placeholders = valores
        .map(() => "(?,?,?,?,?)")
        .join(",");
      await conn.execute(
        `INSERT INTO orden_cargos_extra (id, orden_id, descripcion, monto, fecha) VALUES ${placeholders}`,
        valores.flat(),
      );
    }
  }
  if (diferencia === 0 && toNumber(orden.mora_dias_cobrados) === diasEsperados) return;

  const [cargos] = await conn.query("SELECT monto FROM orden_cargos_extra WHERE orden_id = ?", [orden.id]);
  const { total, cambio } = recalcularTotales(toNumber(orden.subtotal), orden, cargos.reduce((suma, cargo) => suma + toNumber(cargo.monto), 0));
  const estadoPago = toNumber(orden.monto_recibido) >= total
    ? "pagado"
    : diasEsperados > 0 ? "porCobrar" : toNumber(orden.monto_recibido) > 0 ? "anticipo" : "porCobrar";
  await conn.execute("UPDATE ordenes SET fecha_entrega_activa = IF(fecha_entrega IS NULL, fecha_entrega_activa, 1), mora_dias_cobrados = ?, total = ?, cambio = ?, estado_pago = ? WHERE id = ?", [diasEsperados, total, cambio, estadoPago, orden.id]);
  await registrarMovimientoConn(conn, orden.id, `Mora recalculada: ${diasEsperados} día(s), $${(diasEsperados * 0.5).toFixed(2)}`, "Sistema");
};

const obtenerOrdenActualizadaMoraConn = async (conn, id) => {
  const [[row]] = await conn.query("SELECT * FROM ordenes WHERE id = ?", [id]);
  if (!row) throw new AppError("Orden no encontrada.", 404);
  const [cargosRows] = await conn.query(
    "SELECT * FROM orden_cargos_extra WHERE orden_id = ? ORDER BY fecha ASC",
    [id],
  );
  const [movimientosRows] = await conn.query(
    "SELECT * FROM orden_movimientos WHERE orden_id = ? ORDER BY fecha DESC",
    [id],
  );
  return {
    ...mapOrdenBase(row),
    cargosExtra: cargosRows.map((cargo) => ({
      id: cargo.id,
      descripcion: cargo.descripcion,
      monto: toNumber(cargo.monto),
      fecha: toISO(cargo.fecha),
    })),
    movimientos: movimientosRows.map((movimientoRow) => {
      const movimiento = obtenerMovimientoLegado(
        movimientoRow.texto,
        movimientoRow.usuario_nombre,
        movimientoRow.usuario_id,
      );
      return {
        id: movimientoRow.id,
        texto: movimiento.texto,
        fecha: toISO(movimientoRow.fecha),
        usuarioId: movimientoRow.usuario_id || null,
        usuarioNombre: movimiento.usuarioNombre,
      };
    }),
  };
};

const adquirirBloqueoMora = async (conn, clave, esperaSegundos) => {
  const [[resultado]] = await conn.query(
    "SELECT GET_LOCK(?, ?) AS adquirido",
    [clave, esperaSegundos],
  );
  if (Number(resultado?.adquirido) !== 1) {
    throw new AppError(
      "La mora de esta orden está siendo actualizada por otra operación. Espera unos segundos y vuelve a intentarlo.",
      409,
    );
  }
};

const liberarBloqueoMora = async (conn, clave) => {
  try {
    await conn.query("SELECT RELEASE_LOCK(?)", [clave]);
  } catch (error) {
    console.error("No se pudo liberar el bloqueo de mora en MySQL; se cierra la conexión del pool.", error.message);
    conn.destroy();
    return false;
  }
  return true;
};

const prepararConexionMora = async (conn, id) => {
  await conn.query("SET SESSION innodb_lock_wait_timeout = 8");
  await adquirirBloqueoMora(conn, `lavanderia:mora:${id}`, 3);
};

const liberarConexionMora = async (conn, id) => {
  const bloqueoLiberado = await liberarBloqueoMora(conn, `lavanderia:mora:${id}`);
  if (!bloqueoLiberado) return;
  try {
    await conn.query("SET SESSION innodb_lock_wait_timeout = DEFAULT");
    conn.release();
  } catch (error) {
    console.error("No se pudo restaurar el timeout de bloqueo de MySQL; se cierra la conexión del pool.", error.message);
    conn.destroy();
  }
};

const actualizarMoraOrden = async (id) => {
  const conn = await pool.getConnection();
  try {
    await prepararConexionMora(conn, id);
    await conn.beginTransaction();
    const [[orden]] = await conn.query("SELECT * FROM ordenes WHERE id = ? FOR UPDATE", [id]);
    if (
      orden?.mora_activa &&
      !orden.mora_detenida_at &&
      orden.fecha_entrega &&
      orden.hora_entrega &&
      !["entregado", "cerrada", "cancelada", "Cerrada-Cancelada"].includes(
        orden.estado,
      )
    ) {
      if (orden.fecha_entrega && !orden.fecha_entrega_activa) {
        await conn.execute(
          "UPDATE ordenes SET fecha_entrega_activa = 1 WHERE id = ?",
          [id],
        );
      }
      await sincronizarCargosMoraConn(conn, orden);
    }
    await conn.commit();
  } catch (error) { await conn.rollback(); throw error; }
  finally { await liberarConexionMora(conn, id); }
};

const recalcularMoraOrden = async (id) => {
  await actualizarMoraOrden(id);
  return obtenerOrdenPorId(id);
};

// Ensambla una orden completa (items + insumos + fotos + cargos + anticipos + movimientos)
const obtenerOrdenCompleta = async (id, ejecutor = pool) => {
  const [[row]] = await ejecutor.query("SELECT * FROM ordenes WHERE id = ?", [
    id,
  ]);
  if (!row) return null;

  const [
    [itemsRows],
    [fotosRows],
    [cargosRows],
    [anticiposRows],
    [movimientosRows],
    [turnoAbiertoRows],
  ] = await Promise.all([
    ejecutor.query("SELECT * FROM orden_items WHERE orden_id = ?", [id]),
    ejecutor.query(
      "SELECT * FROM orden_fotos WHERE orden_id = ? ORDER BY posicion ASC",
      [id],
    ),
    ejecutor.query(
      "SELECT * FROM orden_cargos_extra WHERE orden_id = ? ORDER BY fecha ASC",
      [id],
    ),
    ejecutor.query(
      "SELECT * FROM orden_anticipos WHERE orden_id = ? ORDER BY fecha ASC",
      [id],
    ),
    ejecutor.query(
      "SELECT * FROM orden_movimientos WHERE orden_id = ? ORDER BY fecha DESC",
      [id],
    ),
    ejecutor.query(
      "SELECT turno_id FROM turno_caja_actual WHERE id = 1 AND abierto = 1 AND turno_id <> ''",
    ),
  ]);

  const itemIds = itemsRows.map((r) => r.id);
  const placeholdersTurnos = [...new Set(
    [row.turno_id, ...anticiposRows.map((anticipo) => anticipo.turno_id)]
      .filter(Boolean),
  )];
  const consultasSecundarias = [];
  if (itemIds.length) {
    consultasSecundarias.push(
      ejecutor.query(
        `SELECT * FROM orden_item_insumos WHERE orden_item_id IN (${itemIds.map(() => "?").join(",")})`,
        itemIds,
      ),
    );
  } else {
    consultasSecundarias.push(Promise.resolve([[]]));
  }
  if (placeholdersTurnos.length) {
    consultasSecundarias.push(
      ejecutor.query(
        `SELECT turno_id, resumen FROM cierres_caja WHERE turno_id IN (${placeholdersTurnos.map(() => "?").join(",")})`,
        placeholdersTurnos,
      ),
    );
  } else {
    consultasSecundarias.push(Promise.resolve([[]]));
  }
  const [[insumosRows], [cierresRows]] = await Promise.all(consultasSecundarias);

  // Una caja es válida si conserva su cierre o si sigue abierta. De ese modo,
  // solo se señalan referencias a cajas eliminadas, no al turno en curso.
  const turnosConCierre = new Set(cierresRows.map((row) => row.turno_id));
  for (const turno of turnoAbiertoRows) turnosConCierre.add(turno.turno_id);
  const referenciasCierres = obtenerReferenciasDeCierres(cierresRows);

  const items = itemsRows.map((item) => ({
    id: item.producto_id,
    nombre: item.nombre,
    precio: toNumber(item.precio),
    unidad: item.unidad,
    cantidad: toNumber(item.cantidad),
    nota: item.nota || "",
    insumos: insumosRows
      .filter((i) => i.orden_item_id === item.id)
      .map((i) => ({
        productoId: i.producto_id,
        cantidad: toNumber(i.cantidad),
      })),
  }));

  const esEntregaCerrada =
    row.estado === "entregado" ||
    row.estado === "cerrada" ||
    row.estado === "Cerrada-Cancelada";
  const turnoHuerfano =
    esEntregaCerrada &&
    Boolean(row.turno_id) &&
    (!turnosConCierre.has(row.turno_id) ||
      (!turnoAbiertoRows.some((turno) => turno.turno_id === row.turno_id) &&
        !ordenEstaEnCierre(referenciasCierres.get(row.turno_id), row)));

  return {
    ...mapOrdenBase(row),
    items,
    fotos: fotosRows.map((f) => f.url),
    cargosExtra: cargosRows.map((c) => ({
      id: c.id,
      descripcion: c.descripcion,
      monto: toNumber(c.monto),
      fecha: toISO(c.fecha),
    })),
    anticipos: anticiposRows.map((a) => ({
      id: a.id,
      monto: toNumber(a.monto),
      fecha: toISO(a.fecha),
      turnoId: a.turno_id,
      cierreHuerfano:
        Boolean(a.turno_id) &&
        (!turnosConCierre.has(a.turno_id) ||
          (!turnoAbiertoRows.some((turno) => turno.turno_id === a.turno_id) &&
            !referenciasCierres.get(a.turno_id)?.anticipos.has(a.id))),
    })),
    turnoHuerfano,
    movimientos: movimientosRows.map((m) => {
      const movimiento = obtenerMovimientoLegado(
        m.texto,
        m.usuario_nombre,
        m.usuario_id,
      );
      return {
        id: m.id,
        texto: movimiento.texto,
        fecha: toISO(m.fecha),
        usuarioId: m.usuario_id || null,
        usuarioNombre: movimiento.usuarioNombre,
      };
    }),
  };
};

const registrarMovimientoConn = async (
  conn,
  ordenId,
  texto,
  usuario = "Sistema",
  forzarRegistro = false,
) => {
  const usuarioNormalizado = normalizarUsuario(usuario);
  const textoLimpio = typeof texto === "string" ? texto.trim() : "";
  if (!textoLimpio) return;

  // El acceso de desarrollador es un acceso especial de prueba; no debe dejar
  // auditoría de movimientos en las órdenes.
  if (
    !forzarRegistro &&
    (usuarioNormalizado.id === "dev-mode" ||
      usuarioNormalizado.nombre === "Desarrollador")
  ) {
    const fechaLocalMySQL = obtenerFechaHoraNegocioMySQL();
    await conn.execute("UPDATE ordenes SET updated_at = ? WHERE id = ?", [
      fechaLocalMySQL,
      ordenId,
    ]);
    return;
  }

  const fechaLocalMySQL = obtenerFechaHoraNegocioMySQL();

  await conn.execute(
    "INSERT INTO orden_movimientos (id, orden_id, texto, usuario_id, usuario_nombre, fecha) VALUES (?,?,?,?,?,?)",
    [
      randomUUID(),
      ordenId,
      textoLimpio,
      usuarioNormalizado.id,
      usuarioNormalizado.nombre,
      fechaLocalMySQL,
    ],
  );
  await conn.execute("UPDATE ordenes SET updated_at = ? WHERE id = ?", [
    fechaLocalMySQL,
    ordenId,
  ]);
};

const actualizarCierreConAnticipo = async (
  conn,
  turnoId,
  orden,
  anticipoId,
  monto,
  fecha,
  concepto,
  estadoPago,
  esEntrega = false,
) => {
  const [[cierre]] = await conn.query(
    "SELECT id, numero_caja, resumen FROM cierres_caja WHERE turno_id = ? ORDER BY cerrado_at DESC LIMIT 1 FOR UPDATE",
    [turnoId],
  );
  if (!cierre) return null;

  let resumen = cierre.resumen;
  if (typeof resumen === "string") {
    try {
      resumen = JSON.parse(resumen);
    } catch {
      resumen = {};
    }
  }
  resumen = resumen && typeof resumen === "object" ? resumen : {};
  resumen.totales = resumen.totales || {};
  resumen.conteos = resumen.conteos || {};
  resumen.ordenes = Array.isArray(resumen.ordenes) ? resumen.ordenes : [];
  resumen.movimientos = Array.isArray(resumen.movimientos)
    ? resumen.movimientos
    : [];

  const montoAnticipo = Number(monto.toFixed(2));
  const fechaBase = fecha || resumen.horaInicio || resumen.cerradoAt;
  const fechaHistorica =
    fechaBase && !Number.isNaN(new Date(fechaBase).getTime())
      ? new Date(fechaBase)
      : new Date();
  const ordenResumen = resumen.ordenes.find((item) => item?.id === orden.id);
  const yaContabaComoEntrega = ordenResumen?.esReferencia === false;
  const anticipoResumen = {
    id: anticipoId,
    monto: montoAnticipo,
    fecha: toISO(fechaBase),
    turnoId,
  };
  if (ordenResumen) {
    ordenResumen.montoRecibido = Number(orden.monto_recibido);
    ordenResumen.estado = orden.estado;
    ordenResumen.estadoPago = estadoPago || "anticipo";
    ordenResumen.total = toNumber(orden.total);
    if (esEntrega) ordenResumen.esReferencia = false;
    ordenResumen.cobradoEnTurno = Number(
      (Number(ordenResumen.cobradoEnTurno || 0) + montoAnticipo).toFixed(2),
    );
    ordenResumen.updatedAt = new Date().toISOString();
    ordenResumen.anticipos = Array.isArray(ordenResumen.anticipos)
      ? ordenResumen.anticipos
      : [];
    if (anticipoId) ordenResumen.anticipos.push(anticipoResumen);
  } else {
    resumen.ordenes.push({
      id: orden.id,
      numero: formatearNumero(orden.secuencia),
      nombreCliente: orden.nombre_cliente,
      total: toNumber(orden.total),
      montoRecibido: toNumber(orden.monto_recibido),
      cobradoEnTurno: montoAnticipo,
      esReferencia: !esEntrega,
      estado: orden.estado,
      estadoPago: estadoPago || orden.estado_pago,
      createdAt: toISO(orden.created_at),
      updatedAt: new Date().toISOString(),
      anticipos: anticipoId ? [anticipoResumen] : [],
    });
  }

  if (esEntrega && !yaContabaComoEntrega) {
    resumen.conteos.ordenes = Number(resumen.conteos.ordenes || 0) + 1;
  }

  const conceptoMovimiento =
    concepto || `Anticipo de la orden ${formatearNumero(orden.secuencia)}`;
  const movimientoEntregaYaExiste =
    esEntrega &&
    resumen.movimientos.some(
      (movimiento) =>
        movimiento?.tipo === "cierre" &&
        Number(movimiento.monto) === 0 &&
        movimiento.concepto === conceptoMovimiento,
    );
  if (!movimientoEntregaYaExiste) {
    resumen.movimientos.push({
      id: anticipoId || randomUUID(),
      tipo: "cierre",
      monto: montoAnticipo,
      concepto: conceptoMovimiento,
      creadoAt: toISO(fechaBase),
      turnoId,
      numeroCaja: cierre.numero_caja,
      usuario: "Sistema",
    });
  }

  const totales = resumen.totales;
  totales.cobrado = Number(
    (toNumber(totales.cobrado) + montoAnticipo).toFixed(2),
  );
  totales.ventas = totales.cobrado;
  totales.recaudado = Number(
    (
      totales.cobrado -
      toNumber(totales.cancelaciones) -
      toNumber(totales.gastos)
    ).toFixed(2),
  );
  totales.gananciaNeta = totales.recaudado;
  totales.saldoEsperado = Number(
    (
      toNumber(resumen.apertura) +
      totales.recaudado -
      toNumber(totales.depositos)
    ).toFixed(2),
  );
  totales.diferencia = Number(
    (toNumber(resumen.saldoCierre) - totales.saldoEsperado).toFixed(2),
  );

  await conn.execute("UPDATE cierres_caja SET resumen = ? WHERE id = ?", [
    JSON.stringify(resumen),
    cierre.id,
  ]);
  return cierre.numero_caja;
};

const quitarEntregaDeCierre = async (conn, turnoId, orden) => {
  if (!turnoId) return null;
  const [[cierre]] = await conn.query(
    "SELECT id, numero_caja, resumen FROM cierres_caja WHERE turno_id = ? ORDER BY cerrado_at DESC LIMIT 1 FOR UPDATE",
    [turnoId],
  );
  if (!cierre) return null;

  let resumen = cierre.resumen;
  if (typeof resumen === "string") {
    try {
      resumen = JSON.parse(resumen);
    } catch {
      resumen = {};
    }
  }
  resumen = resumen && typeof resumen === "object" ? resumen : {};
  resumen.ordenes = Array.isArray(resumen.ordenes) ? resumen.ordenes : [];
  resumen.movimientos = Array.isArray(resumen.movimientos)
    ? resumen.movimientos
    : [];
  resumen.conteos = resumen.conteos || {};

  const conceptoEntrega = `Entrega antigua de la orden ${formatearNumero(orden.secuencia)}`;
  const movimientosAntes = resumen.movimientos.length;
  resumen.movimientos = resumen.movimientos.filter(
    (movimiento) =>
      !(
        movimiento?.tipo === "cierre" &&
        Number(movimiento.monto) === 0 &&
        movimiento.concepto === conceptoEntrega
      ),
  );
  let cambio = resumen.movimientos.length !== movimientosAntes;

  const indiceOrden = resumen.ordenes.findIndex((item) => item?.id === orden.id);
  if (indiceOrden >= 0 && resumen.ordenes[indiceOrden].esReferencia !== true) {
    const ordenResumen = resumen.ordenes[indiceOrden];
    const tieneCobros =
      toNumber(ordenResumen.cobradoEnTurno) > 0 ||
      (Array.isArray(ordenResumen.anticipos) && ordenResumen.anticipos.length > 0);
    if (tieneCobros) {
      ordenResumen.esReferencia = true;
    } else {
      resumen.ordenes.splice(indiceOrden, 1);
    }
    resumen.conteos.ordenes = Math.max(
      0,
      Number(resumen.conteos.ordenes || 0) - 1,
    );
    cambio = true;
  }

  if (cambio) {
    await conn.execute("UPDATE cierres_caja SET resumen = ? WHERE id = ?", [
      JSON.stringify(resumen),
      cierre.id,
    ]);
  }
  return cierre.numero_caja;
};

const formatearReferenciaCaja = (_turnoId, numeroCaja) =>
  numeroCaja == null ? "Caja #—" : `Caja #${numeroCaja}`;

const actualizarCierreAlEliminarAnticipo = async (
  conn,
  anticipo,
  orden,
  usuario,
) => {
  if (!anticipo?.turno_id) return;

  const [[cierre]] = await conn.query(
    "SELECT id, numero_caja, resumen FROM cierres_caja WHERE turno_id = ? ORDER BY cerrado_at DESC LIMIT 1 FOR UPDATE",
    [anticipo.turno_id],
  );
  if (!cierre) return;

  let resumen = cierre.resumen;
  if (typeof resumen === "string") {
    try {
      resumen = JSON.parse(resumen);
    } catch {
      resumen = {};
    }
  }
  resumen = resumen && typeof resumen === "object" ? resumen : {};
  resumen.ordenes = Array.isArray(resumen.ordenes) ? resumen.ordenes : [];
  resumen.totales = resumen.totales || {};
  resumen.movimientos = Array.isArray(resumen.movimientos)
    ? resumen.movimientos
    : [];

  const ordenResumen = resumen.ordenes.find((item) => item?.id === orden.id);
  const anticipoResumen = ordenResumen?.anticipos?.find(
    (item) => item?.id === anticipo.id,
  );
  if (!ordenResumen || !anticipoResumen) return;

  const montoRemovido = Number(
    toNumber(anticipoResumen.monto ?? anticipo.monto).toFixed(2),
  );
  ordenResumen.anticipos = ordenResumen.anticipos.filter(
    (item) => item?.id !== anticipo.id,
  );
  ordenResumen.cobradoEnTurno = Number(
    Math.max(0, toNumber(ordenResumen.cobradoEnTurno) - montoRemovido).toFixed(
      2,
    ),
  );
  ordenResumen.updatedAt = new Date().toISOString();

  const cobrado = Number(
    Math.max(0, toNumber(resumen.totales.cobrado) - montoRemovido).toFixed(2),
  );
  const recaudado = Number(
    (
      cobrado -
      toNumber(resumen.totales.cancelaciones) -
      toNumber(resumen.totales.gastos)
    ).toFixed(2),
  );
  const saldoEsperado = Number(
    (
      toNumber(resumen.apertura) +
      recaudado -
      toNumber(resumen.totales.depositos)
    ).toFixed(2),
  );
  resumen.totales.cobrado = cobrado;
  resumen.totales.ventas = cobrado;
  resumen.totales.recaudado = recaudado;
  resumen.totales.gananciaNeta = recaudado;
  resumen.totales.saldoEsperado = saldoEsperado;
  resumen.totales.diferencia = Number(
    (toNumber(resumen.saldoCierre) - saldoEsperado).toFixed(2),
  );
  resumen.movimientos = resumen.movimientos.filter(
    (movimiento) => movimiento?.id !== anticipo.id,
  );

  const usuarioNormalizado = normalizarUsuario(usuario);
  const concepto = `Se eliminó el anticipo de $${montoRemovido.toFixed(2)} de la orden ${formatearNumero(orden.secuencia)} del cierre`;
  const movimientoId = randomUUID();
  resumen.movimientos.push({
    id: movimientoId,
    tipo: "cierre",
    monto: 0,
    concepto,
    creadoAt: new Date().toISOString(),
    turnoId: anticipo.turno_id,
    numeroCaja: cierre.numero_caja,
    usuario: usuarioNormalizado.nombre,
  });

  await conn.execute("UPDATE cierres_caja SET resumen = ? WHERE id = ?", [
    JSON.stringify(resumen),
    cierre.id,
  ]);

  const fechaLocalMySQL = obtenerFechaHoraNegocioMySQL();

  await conn.execute(
    `INSERT INTO movimientos_caja (id, tipo, monto, concepto, turno_id, numero_caja, usuario, creado_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      movimientoId,
      "cierre",
      0,
      concepto,
      anticipo.turno_id,
      cierre.numero_caja,
      usuarioNormalizado.nombre,
      fechaLocalMySQL,
    ],
  );
};

const recalcularTotales = (subtotal, orden, totalCargos) => {
  const descuentoAplicado = Math.min(
    Math.max(0, obtenerDescuentoAplicado(orden)),
    subtotal,
  );
  const baseConDescuento = Math.max(0, subtotal - descuentoAplicado);
  const total = Number((baseConDescuento + totalCargos).toFixed(2));
  const cambio = Math.max(
    0,
    Number((toNumber(orden.monto_recibido) - total).toFixed(2)),
  );
  return { total, cambio };
};

// ---------- API pública ----------

const obtenerOrdenes = async (reintento = false) => {
  try {
    const [ordenRows] = await pool.query(
      "SELECT * FROM ordenes ORDER BY secuencia DESC LIMIT 500",
    );
    if (!ordenRows.length) return [];

    const ordenIds = ordenRows.map((orden) => orden.id);
    const placeholdersOrdenes = ordenIds.map(() => "?").join(",");
    const [
      itemsRows,
      fotosRows,
      cargosRows,
      anticiposRows,
      movimientosRows,
      turnoAbiertoRows,
    ] = await Promise.all([
      pool.query(
        `SELECT * FROM orden_items WHERE orden_id IN (${placeholdersOrdenes})`,
        ordenIds,
      ),
      pool.query(
        `SELECT * FROM orden_fotos WHERE orden_id IN (${placeholdersOrdenes}) ORDER BY posicion ASC`,
        ordenIds,
      ),
      pool.query(
        `SELECT * FROM orden_cargos_extra WHERE orden_id IN (${placeholdersOrdenes}) ORDER BY fecha ASC`,
        ordenIds,
      ),
      pool.query(
        `SELECT * FROM orden_anticipos WHERE orden_id IN (${placeholdersOrdenes}) ORDER BY fecha ASC`,
        ordenIds,
      ),
      pool.query(
        `SELECT * FROM orden_movimientos WHERE orden_id IN (${placeholdersOrdenes}) ORDER BY fecha DESC`,
        ordenIds,
      ),
      pool.query(
        "SELECT turno_id FROM turno_caja_actual WHERE id = 1 AND abierto = 1 AND turno_id <> ''",
      ),
    ]).then((resultados) => resultados.map(([filas]) => filas));

    const itemIds = itemsRows.map((item) => item.id);
    const insumosRows = itemIds.length
      ? (
          await pool.query(
            `SELECT * FROM orden_item_insumos WHERE orden_item_id IN (${itemIds.map(() => "?").join(",")})`,
            itemIds,
          )
        )[0]
      : [];
    const turnoIds = [
      ...new Set(
        [
          ...ordenRows.map((orden) => orden.turno_id),
          ...anticiposRows.map((anticipo) => anticipo.turno_id),
        ].filter(Boolean),
      ),
    ];
    const cierresRows = turnoIds.length
      ? (
          await pool.query(
            `SELECT turno_id, resumen FROM cierres_caja WHERE turno_id IN (${turnoIds.map(() => "?").join(",")})`,
            turnoIds,
          )
        )[0]
      : [];

    // Incluye el turno abierto: todavía no tiene cierre, pero su ID es válido.
    const turnosConCierre = new Set(cierresRows.map((row) => row.turno_id));
    for (const turno of turnoAbiertoRows) turnosConCierre.add(turno.turno_id);
    const referenciasCierres = obtenerReferenciasDeCierres(cierresRows);
    const turnosAbiertos = new Set(
      turnoAbiertoRows.map((turno) => turno.turno_id),
    );

    const porOrden = (filas, campo = "orden_id") => {
      const grupos = new Map();
      for (const fila of filas) {
        const clave = fila[campo];
        if (!grupos.has(clave)) grupos.set(clave, []);
        grupos.get(clave).push(fila);
      }
      return grupos;
    };
    const itemsPorOrden = porOrden(itemsRows);
    const fotosPorOrden = porOrden(fotosRows);
    const cargosPorOrden = porOrden(cargosRows);
    const anticiposPorOrden = porOrden(anticiposRows);
    const movimientosPorOrden = porOrden(movimientosRows);
    const insumosPorItem = porOrden(insumosRows, "orden_item_id");

    return ordenRows.map((row) => {
      const items = (itemsPorOrden.get(row.id) || []).map((item) => ({
        id: item.producto_id,
        nombre: item.nombre,
        precio: toNumber(item.precio),
        unidad: item.unidad,
        cantidad: toNumber(item.cantidad),
        nota: item.nota || "",
        insumos: (insumosPorItem.get(item.id) || []).map((insumo) => ({
          productoId: insumo.producto_id,
          cantidad: toNumber(insumo.cantidad),
        })),
      }));
      const esEntregaCerrada =
        row.estado === "entregado" ||
        row.estado === "cerrada" ||
        row.estado === "Cerrada-Cancelada";
      const turnoHuerfano =
        esEntregaCerrada &&
        Boolean(row.turno_id) &&
        (!turnosConCierre.has(row.turno_id) ||
          (!turnosAbiertos.has(row.turno_id) &&
            !ordenEstaEnCierre(referenciasCierres.get(row.turno_id), row)));
      return {
        ...mapOrdenBase(row),
        items,
        fotos: (fotosPorOrden.get(row.id) || []).map((foto) => foto.url),
        cargosExtra: (cargosPorOrden.get(row.id) || []).map((cargo) => ({
          id: cargo.id,
          descripcion: cargo.descripcion,
          monto: toNumber(cargo.monto),
          fecha: toISO(cargo.fecha),
        })),
        anticipos: (anticiposPorOrden.get(row.id) || []).map((anticipo) => ({
          id: anticipo.id,
          monto: toNumber(anticipo.monto),
          fecha: toISO(anticipo.fecha),
          turnoId: anticipo.turno_id,
          cierreHuerfano:
            Boolean(anticipo.turno_id) &&
            (!turnosConCierre.has(anticipo.turno_id) ||
              (!turnosAbiertos.has(anticipo.turno_id) &&
                !referenciasCierres
                  .get(anticipo.turno_id)
                  ?.anticipos.has(anticipo.id))),
        })),
        turnoHuerfano,
        movimientos: (movimientosPorOrden.get(row.id) || []).map(
          (movimientoRow) => {
            const movimiento = obtenerMovimientoLegado(
              movimientoRow.texto,
              movimientoRow.usuario_nombre,
              movimientoRow.usuario_id,
            );
            return {
              id: movimientoRow.id,
              texto: movimiento.texto,
              fecha: toISO(movimientoRow.fecha),
              usuarioId: movimientoRow.usuario_id || null,
              usuarioNombre: movimiento.usuarioNombre,
            };
          },
        ),
      };
    });
  } catch (error) {
    const erroresDeConexion = [
      "PROTOCOL_CONNECTION_LOST",
      "ECONNRESET",
      "ETIMEDOUT",
    ];
    if (!reintento && erroresDeConexion.includes(error.code)) {
      console.warn(
        "Conexión MySQL interrumpida al listar órdenes; reintentando una vez.",
      );
      return obtenerOrdenes(true);
    }
    throw error;
  }
};

let actualizacionMorasEnCurso = false;

const actualizarMorasPendientes = async () => {
  if (actualizacionMorasEnCurso) return;
  actualizacionMorasEnCurso = true;
  let conn;
  const claveBloqueo = "lavanderia:actualizar-moras";
  let bloqueoAdquirido = false;
  let liberarConexion = true;
  try {
    conn = await pool.getConnection();
    const [[resultado]] = await conn.query(
      "SELECT GET_LOCK(?, 0) AS adquirido",
      [claveBloqueo],
    );
    if (Number(resultado?.adquirido) !== 1) return;
    bloqueoAdquirido = true;

    const ahora = obtenerFechaHoraNegocioMySQL();
    const [ordenesConMora] = await conn.query(
      `SELECT o.id FROM ordenes o
        LEFT JOIN (
          SELECT orden_id, COUNT(*) AS cantidad
          FROM orden_cargos_extra
          WHERE descripcion LIKE 'Mora por entrega tardía%'
            AND descripcion NOT LIKE 'Mora antigua por entrega tardía%'
          GROUP BY orden_id
        ) cargos_mora ON cargos_mora.orden_id = o.id
        WHERE o.mora_activa = 1 AND o.fecha_entrega IS NOT NULL AND o.hora_entrega IS NOT NULL
          AND o.mora_detenida_at IS NULL AND o.estado NOT IN ('entregado','cerrada','cancelada')
          AND (
            GREATEST(0, DATEDIFF(DATE(?), DATE(DATE_ADD(CONCAT(o.fecha_entrega, ' ', o.hora_entrega), INTERVAL o.mora_pausa_segundos SECOND))) - 2)
              <> COALESCE(cargos_mora.cantidad, 0)
            OR GREATEST(0, DATEDIFF(DATE(?), DATE(DATE_ADD(CONCAT(o.fecha_entrega, ' ', o.hora_entrega), INTERVAL o.mora_pausa_segundos SECOND))) - 2)
              <> o.mora_dias_cobrados
          )`,
      [ahora, ahora],
    );

    for (const orden of ordenesConMora) {
      try {
        await actualizarMoraOrden(orden.id);
      } catch (error) {
        console.error(`No se pudo actualizar la mora de la orden ${orden.id}:`, error.message);
      }
    }
  } finally {
    if (conn && bloqueoAdquirido) {
      liberarConexion = await liberarBloqueoMora(conn, claveBloqueo);
    }
    if (conn && liberarConexion) conn.release();
    actualizacionMorasEnCurso = false;
  }
};

const obtenerOrdenPorId = async (id) => {
  const orden = await obtenerOrdenCompleta(id);
  if (!orden) throw new AppError("Orden no encontrada.", 404);
  return orden;
};

const obtenerEstadoOrden = async (id) => {
  const [[orden]] = await pool.query(
    "SELECT estado FROM ordenes WHERE id = ?",
    [id],
  );
  if (!orden) throw new AppError("Orden no encontrada.", 404);
  return orden.estado;
};

const detenerMoraOrden = async (id, usuario = "Sistema") => {
  const conn = await pool.getConnection();
  try {
    await prepararConexionMora(conn, id);
    await conn.beginTransaction();
    const [[orden]] = await conn.query("SELECT * FROM ordenes WHERE id = ? FOR UPDATE", [id]);
    if (!orden) throw new AppError("Orden no encontrada.", 404);
    if (!orden.mora_activa) throw new AppError("La mora no está activada para esta orden.", 409);
    if (!orden.mora_detenida_at) {
      await conn.execute("UPDATE ordenes SET mora_detenida_at = ? WHERE id = ?", [obtenerFechaHoraNegocioMySQL(), id]);
      await registrarMovimientoConn(conn, id, "Se detuvo la acumulación de mora", usuario);
    }
    const ordenActualizada = await obtenerOrdenActualizadaMoraConn(conn, id);
    await conn.commit();
    return ordenActualizada;
  } catch (error) { await conn.rollback(); throw error; }
  finally { await liberarConexionMora(conn, id); }
};

const reanudarMoraOrden = async (id, usuario = "Sistema") => {
  const conn = await pool.getConnection();
  try {
    await prepararConexionMora(conn, id);
    await conn.beginTransaction();
    const [[orden]] = await conn.query("SELECT * FROM ordenes WHERE id = ? FOR UPDATE", [id]);
    if (!orden) throw new AppError("Orden no encontrada.", 404);
    if (!orden.mora_activa) throw new AppError("La mora no está activada para esta orden.", 409);
    if (!orden.mora_detenida_at) throw new AppError("La mora de esta orden no está detenida.", 409);
    if (["entregado", "cerrada", "cancelada", "Cerrada-Cancelada"].includes(orden.estado)) throw new AppError("No se puede reanudar la mora de una orden finalizada.", 409);
    const segundosDetenida = Math.max(0, Math.floor((parseFechaHoraNegocio(obtenerFechaHoraNegocioMySQL()) - parseFechaHoraNegocio(orden.mora_detenida_at)) / 1000));
    await conn.execute("UPDATE ordenes SET mora_detenida_at = NULL, mora_pausa_segundos = mora_pausa_segundos + ? WHERE id = ?", [segundosDetenida, id]);
    await registrarMovimientoConn(conn, id, "⚠️ Se reanudó la acumulación de mora", usuario);
    const ordenActualizada = await obtenerOrdenActualizadaMoraConn(conn, id);
    await conn.commit();
    return ordenActualizada;
  } catch (error) { await conn.rollback(); throw error; }
  finally { await liberarConexionMora(conn, id); }
};

const eliminarMoraOrden = async (id, usuario = "Sistema", suspenderFuturas = true) => {
  const conn = await pool.getConnection();
  try {
    await prepararConexionMora(conn, id);
    await conn.beginTransaction();
    const [[orden]] = await conn.query("SELECT * FROM ordenes WHERE id = ? FOR UPDATE", [id]);
    if (!orden) throw new AppError("Orden no encontrada.", 404);
    if (["entregado", "cerrada", "cancelada", "Cerrada-Cancelada"].includes(orden.estado)) throw new AppError("No se puede eliminar la mora de una orden finalizada.", 409);
    const [cargosMora] = await conn.query(
      `SELECT id FROM orden_cargos_extra
       WHERE orden_id = ?
         AND (descripcion LIKE 'Mora por entrega tardía%' OR descripcion LIKE 'Mora antigua por entrega tardía%')
       FOR UPDATE`,
      [id],
    );
    await conn.execute(
      `DELETE FROM orden_cargos_extra
       WHERE orden_id = ?
         AND (descripcion LIKE 'Mora por entrega tardía%' OR descripcion LIKE 'Mora antigua por entrega tardía%')`,
      [id],
    );
    const [cargosRestantes] = await conn.query("SELECT monto FROM orden_cargos_extra WHERE orden_id = ?", [id]);
    const { total, cambio } = recalcularTotales(toNumber(orden.subtotal), orden, cargosRestantes.reduce((suma, cargo) => suma + toNumber(cargo.monto), 0));
    const estadoPago = toNumber(orden.monto_recibido) >= total ? "pagado" : toNumber(orden.monto_recibido) > 0 ? "anticipo" : "porCobrar";
    let moraPausaSegundos = 0;
    if (!suspenderFuturas) {
      moraPausaSegundos = calcularPausaMoraDesdeHoy(
        orden.fecha_entrega,
        orden.hora_entrega,
      );
    }
    await conn.execute(
      "UPDATE ordenes SET mora_activa = ?, mora_detenida_at = NULL, mora_pausa_segundos = ?, mora_dias_cobrados = 0, mora_dias_antiguos_pendientes = ?, total = ?, cambio = ?, estado_pago = ? WHERE id = ?",
      [
        suspenderFuturas ? 0 : 1,
        moraPausaSegundos,
        suspenderFuturas
          ? 0
          : Number(orden.mora_dias_antiguos_pendientes || 0) +
            cargosMora.length,
        total,
        cambio,
        estadoPago,
        id,
      ],
    );
    const accionMoraFutura = suspenderFuturas ? "y se suspendió la mora futura" : "y se reinició el conteo para futuros retrasos";
    await registrarMovimientoConn(conn, id, `Mora eliminada: ${cargosMora.length} cargo(s), -$${(cargosMora.length * 0.5).toFixed(2)} ${accionMoraFutura}`, usuario);
    const ordenActualizada = await obtenerOrdenActualizadaMoraConn(conn, id);
    await conn.commit();
    return ordenActualizada;
  } catch (error) { await conn.rollback(); throw error; }
  finally { await liberarConexionMora(conn, id); }
};

const aplicarMoraAntiguaOrden = async (id, usuario = "Sistema") => {
  const conn = await pool.getConnection();
  try {
    await prepararConexionMora(conn, id);
    await conn.beginTransaction();
    const [[orden]] = await conn.query(
      "SELECT * FROM ordenes WHERE id = ? FOR UPDATE",
      [id],
    );
    if (!orden) throw new AppError("Orden no encontrada.", 404);
    if (["entregado", "cerrada", "cancelada", "Cerrada-Cancelada"].includes(orden.estado)) {
      throw new AppError("No se puede aplicar mora a una orden finalizada.", 409);
    }
    if (!orden.mora_activa || orden.mora_detenida_at) {
      throw new AppError("La mora antigua solo se puede aplicar si la mora futura está activa.", 409);
    }
    const diasAntiguos = Number(orden.mora_dias_antiguos_pendientes || 0);
    if (!Number.isSafeInteger(diasAntiguos) || diasAntiguos <= 0) {
      throw new AppError("La orden no tiene mora antigua pendiente de aplicar.", 409);
    }

    const fechaCargo = obtenerFechaHoraNegocioMySQL();
    for (let inicio = 0; inicio < diasAntiguos; inicio += 500) {
      const cantidad = Math.min(500, diasAntiguos - inicio);
      const valores = Array.from({ length: cantidad }, () => [
        randomUUID(),
        id,
        "Mora antigua por entrega tardía (día)",
        0.5,
        fechaCargo,
      ]);
      await conn.execute(
        `INSERT INTO orden_cargos_extra (id, orden_id, descripcion, monto, fecha) VALUES ${valores
          .map(() => "(?,?,?,?,?)")
          .join(",")}`,
        valores.flat(),
      );
    }

    const [cargos] = await conn.query(
      "SELECT monto FROM orden_cargos_extra WHERE orden_id = ?",
      [id],
    );
    const { total, cambio } = recalcularTotales(
      toNumber(orden.subtotal),
      orden,
      cargos.reduce((suma, cargo) => suma + toNumber(cargo.monto), 0),
    );
    const estadoPago =
      toNumber(orden.monto_recibido) >= total
        ? "pagado"
        : toNumber(orden.monto_recibido) > 0
          ? "anticipo"
          : "porCobrar";
    await conn.execute(
      "UPDATE ordenes SET mora_dias_antiguos_pendientes = 0, total = ?, cambio = ?, estado_pago = ? WHERE id = ?",
      [total, cambio, estadoPago, id],
    );
    await registrarMovimientoConn(
      conn,
      id,
      `Mora antigua aplicada: ${diasAntiguos} día(s), $${(diasAntiguos * 0.5).toFixed(2)}`,
      usuario,
    );
    const ordenActualizada = await obtenerOrdenActualizadaMoraConn(conn, id);
    await conn.commit();
    return ordenActualizada;
  } catch (error) { await conn.rollback(); throw error; }
  finally { await liberarConexionMora(conn, id); }
};

const aplicarMoraOrden = async (id, usuario = "Sistema") => {
  const conn = await pool.getConnection();
  try {
    await prepararConexionMora(conn, id);
    await conn.beginTransaction();
    const [[orden]] = await conn.query("SELECT * FROM ordenes WHERE id = ? FOR UPDATE", [id]);
    if (!orden) throw new AppError("Orden no encontrada.", 404);
    if (["entregado", "cerrada", "cancelada", "Cerrada-Cancelada"].includes(orden.estado)) throw new AppError("No se puede aplicar mora a una orden finalizada.", 409);
    if (!orden.fecha_entrega || !orden.hora_entrega) throw new AppError("Asigna fecha y hora de entrega antes de aplicar la mora.", 409);
    if (orden.mora_activa) throw new AppError("La mora ya está activada para esta orden.", 409);
    await conn.execute("UPDATE ordenes SET mora_activa = 1, mora_detenida_at = NULL, mora_pausa_segundos = 0 WHERE id = ?", [id]);
    await registrarMovimientoConn(conn, id, "⚠️ Se aplicó mora a la orden", usuario);
    const resultado = await obtenerOrdenActualizadaMoraConn(conn, id);
    await conn.commit();
    return resultado;
  } catch (error) { await conn.rollback(); throw error; }
  finally { await liberarConexionMora(conn, id); }
};

const obtenerOrdenesPorTerminos = async ({
  numeros = [],
  nombre = "",
  buscarTelefono = false,
} = {}) => {
  const numerosTexto = numeros
    .map((numero) => String(numero).trim())
    .filter((numero) => /^\d{1,15}$/.test(numero));
  const secuencias = numerosTexto
    .map((numero) => Number(String(numero).replace(/^0+(?=\d)/, "")))
    .filter((numero) => Number.isSafeInteger(numero) && numero > 0);
  const nombreLimpio = numerosTexto.length
    ? ""
    : String(nombre).trim().slice(0, 80);
  const condiciones = [];
  const parametros = [];

  if (secuencias.length) {
    condiciones.push(`secuencia IN (${secuencias.map(() => "?").join(",")})`);
    parametros.push(...secuencias);
  }
  if (numerosTexto.length && buscarTelefono) {
    condiciones.push(`telefono LIKE ?`);
    parametros.push(`%${numerosTexto[0]}%`);
  }
  if (nombreLimpio.length >= 3) {
    condiciones.push("nombre_cliente LIKE ?");
    parametros.push(`%${nombreLimpio}%`);
  }
  if (!condiciones.length) return [];

  const [filas] = await pool.query(
    `SELECT id FROM ordenes WHERE ${condiciones.join(" OR ")}
     ORDER BY CASE WHEN secuencia IN (${secuencias.length ? secuencias.map(() => "?").join(",") : "NULL"}) THEN 0 ELSE 1 END,
              secuencia DESC
     LIMIT 5`,
    [...parametros, ...secuencias],
  );

  return Promise.all(filas.map((fila) => obtenerOrdenCompleta(fila.id)));
};

const validarCanjeCuponQr = async (conn, datos) => {
  const promocionId = String(datos.promocionQrId || "").trim();
  if (!promocionId) return null;

  const [[promocion]] = await conn.query(
    "SELECT * FROM promociones WHERE id = ? FOR UPDATE",
    [promocionId],
  );
  if (!promocion || !toBool(promocion.generar_qr)) {
    throw new AppError(
      "El código no corresponde a una promoción QR válida.",
      400,
    );
  }
  if (!toBool(promocion.vigente)) {
    throw new AppError("La promoción está inactiva.", 409);
  }

  const hoy = obtenerFechaHoraNegocioMySQL().slice(0, 10);
  const fechaInicio = toDateStr(promocion.fecha_inicio);
  const fechaFin = toDateStr(promocion.fecha_fin);
  if (fechaFin < hoy) throw new AppError("Promoción expirada", 409);
  if (fechaInicio > hoy) {
    throw new AppError("Esta promoción todavía no está disponible.", 409);
  }

  let diasAplicables = promocion.dias_especificos;
  if (typeof diasAplicables === "string") {
    try {
      diasAplicables = JSON.parse(diasAplicables);
    } catch {
      diasAplicables = [];
    }
  }
  const diaEnIngles = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    timeZone: "America/Guatemala",
  })
    .format(new Date())
    .toLowerCase();
  const diasSemana = {
    monday: "lunes",
    tuesday: "martes",
    wednesday: "miercoles",
    thursday: "jueves",
    friday: "viernes",
    saturday: "sabado",
    sunday: "domingo",
  };
  if (
    Array.isArray(diasAplicables) &&
    diasAplicables.length > 0 &&
    !diasAplicables.includes(diasSemana[diaEnIngles])
  ) {
    throw new AppError("Esta promoción no aplica hoy.", 409);
  }

  const clienteTelefono =
    `${datos.codigoPais || ""}${datos.telefono || ""}`.replace(/\D/g, "");
  if (!clienteTelefono) {
    throw new AppError(
      "Se necesita el teléfono del cliente para validar el cupón.",
      400,
    );
  }
  const [[cliente]] = await conn.query(
    "SELECT total_ordenes FROM clientes WHERE celular = ? LIMIT 1",
    [clienteTelefono],
  );
  const totalOrdenesCliente = Number(cliente?.total_ordenes || 0);
  if (promocion.tipo_cliente_aplica === "registrados" && !cliente) {
    throw new AppError(
      "Esta promoción es exclusiva para clientes registrados.",
      409,
    );
  }
  if (
    promocion.tipo_cliente_aplica === "recurrentes" &&
    (!cliente ||
      totalOrdenesCliente <= 5 ||
      (promocion.min_ordenes &&
        totalOrdenesCliente < Number(promocion.min_ordenes)))
  ) {
    throw new AppError(
      "El cliente no cumple los requisitos de esta promoción.",
      409,
    );
  }

  const maxUsos =
    promocion.max_usos_por_cliente == null
      ? null
      : Number(promocion.max_usos_por_cliente);
  if (maxUsos != null) {
    const [[resultado]] = await conn.query(
      `SELECT COUNT(*) AS usos
       FROM promocion_usos_qr uso
       INNER JOIN ordenes orden ON orden.id = uso.orden_id
       WHERE uso.promocion_id = ? AND uso.cliente_telefono = ?
         AND orden.estado NOT IN ('cancelada', 'Cerrada-Cancelada')`,
      [promocionId, clienteTelefono],
    );
    const usos = Number(resultado?.usos || 0);
    if (usos >= maxUsos) {
      throw new AppError(
        "El cliente excedió el máximo de usos permitido para este cupón.",
        409,
      );
    }
  }

  return { promocionId, clienteTelefono };
};

const crearOrden = async (datos, usuario = "Sistema") => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const canjeCuponQr = await validarCanjeCuponQr(conn, datos);

    const id = randomUUID();
    const subtotal = calcularSubtotal(datos.items || []);
    const descuentoTotal = calcularDescuentoTotal(
      datos.descuento,
      datos.descuentoManual,
      datos.descuentoPromocion,
    );
    const total = Math.max(
      0,
      Number((subtotal - Math.min(descuentoTotal, subtotal)).toFixed(2)),
    );
    const metodoPago = datos.metodoPago || "efectivo";
    const montoSolicitado = Math.max(
      0,
      toNumber(
        metodoPago === "tarjeta"
          ? datos.tarjetaMonto
          : metodoPago === "transferencia"
            ? datos.transferenciaMonto
            : datos.montoRecibido,
      ),
    );
    const montoRecibido = Math.min(montoSolicitado, total);
    const cambio = Math.max(
      0,
      Number((montoSolicitado - montoRecibido).toFixed(2)),
    );
    const estadoPago =
      montoRecibido >= total && total > 0
        ? "pagado"
        : montoRecibido > 0
          ? "anticipo"
          : "porCobrar";
    const puedeUsarTurnoSolicitado = ["administrador", "admin"].includes(
      String(usuario?.rol || "").toLowerCase(),
    );
    let turnoId = await obtenerTurnoAbiertoId();
    if (montoRecibido > 0) {
      if (puedeUsarTurnoSolicitado && datos.turnoId) {
        const [cierres] = await conn.execute(
          "SELECT id FROM cierres_caja WHERE turno_id = ? LIMIT 1",
          [datos.turnoId],
        );
        const turnoActualId = await obtenerTurnoAbiertoId();
        if (datos.turnoId !== turnoActualId && cierres.length === 0) {
          throw new AppError(
            "La caja seleccionada no existe o no está cerrada.",
            400,
          );
        }
        turnoId = datos.turnoId;
      } else if (!turnoId) {
        turnoId = await obtenerTurnoAbiertoId();
      }
    }
    if (montoRecibido > 0 && !turnoId) {
      throw new AppError(
        "No hay un turno de caja abierto. Abre un turno para registrar cobros.",
        409,
      );
    }

    const fechaLocalMySQL = obtenerFechaHoraNegocioMySQL();

    await conn.execute(
      `INSERT INTO ordenes (
        id, estado, turno_id, nombre_cliente, codigo_pais, telefono, correo,
        guardar_directorio, envio_domicilio, direccion_entrega, fecha_entrega_activa, mora_activa, fecha_entrega, hora_entrega,
        estado_pago, metodo_pago, monto_recibido, descuento, descuento_manual, descuento_promocion,
        subtotal, total, cambio, cantidad_prendas, detalles_prendas, nota_interna, motivo_cancelacion,
        tarjeta_monto, tarjeta_referencia, transferencia_monto, transferencia_comprobante, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id, // El UUID generado arriba
        "pendiente",
        turnoId || "",
        (datos.nombreCliente || "").trim(),
        datos.codigoPais || "+503",
        (datos.telefono || "").trim(),
        (datos.correo || "").trim(),
        datos.guardarDirectorio ? 1 : 0,
        datos.envioDomicilio ? 1 : 0,
        datos.envioDomicilio ? (datos.direccionEntrega || "").trim() : null,
        datos.fechaEntregaActiva ? 1 : 0,
        datos.moraActiva === undefined ? 1 : datos.moraActiva ? 1 : 0,
        datos.fechaEntregaActiva && datos.fechaEntrega
          ? datos.fechaEntrega
          : null,
        datos.fechaEntregaActiva && datos.horaEntrega
          ? datos.horaEntrega
          : null,
        estadoPago,
        metodoPago,
        montoRecibido,
        descuentoTotal,
        Number(datos.descuentoManual || 0),
        Number(datos.descuentoPromocion || 0),
        subtotal,
        total,
        cambio,
        Number(datos.cantidadPrendas || 0),
        (datos.detallesPrendas || "").trim(),
        "",
        null,
        datos.tarjetaMonto ? Number(datos.tarjetaMonto) : null,
        datos.tarjetaReferencia || null,
        datos.transferenciaMonto ? Number(datos.transferenciaMonto) : null,
        datos.transferenciaComprobante || null,
        fechaLocalMySQL,
      ],
    );

    if (canjeCuponQr) {
      await conn.execute(
        `INSERT INTO promocion_usos_qr
          (id, promocion_id, orden_id, cliente_telefono)
         VALUES (?, ?, ?, ?)`,
        [
          randomUUID(),
          canjeCuponQr.promocionId,
          id,
          canjeCuponQr.clienteTelefono,
        ],
      );
    }

    const anticipoId = montoRecibido > 0 ? randomUUID() : null;
    let fechaAnticipo = obtenerFechaHoraNegocioMySQL();
    if (montoRecibido > 0 && turnoId && datos.turnoId) {
      const [[cierreFecha]] = await conn.query(
        "SELECT resumen FROM cierres_caja WHERE turno_id = ? ORDER BY cerrado_at DESC LIMIT 1",
        [turnoId],
      );
      if (cierreFecha?.resumen) {
        let resumenFecha = cierreFecha.resumen;
        if (typeof resumenFecha === "string") {
          try {
            resumenFecha = JSON.parse(resumenFecha);
          } catch {
            resumenFecha = {};
          }
        }
        const fechaBase = resumenFecha?.horaInicio || resumenFecha?.cerradoAt;
        if (fechaBase && !Number.isNaN(new Date(fechaBase).getTime())) {
          fechaAnticipo = obtenerFechaHoraNegocioMySQL(new Date(fechaBase));
        }
      }
    }
    if (montoRecibido > 0) {
      await conn.execute(
        "INSERT INTO orden_anticipos (id, orden_id, turno_id, monto, fecha) VALUES (?,?,?,?,?)",
        [anticipoId, id, turnoId, montoRecibido, fechaAnticipo],
      );
    }

    // Recolectar todos los insumos para descontar del inventario
    const consumosInventario = [];
    for (const item of datos.items || []) {
      const itemId = randomUUID();
      await conn.execute(
        `INSERT INTO orden_items (id, orden_id, producto_id, nombre, precio, unidad, cantidad, nota)
         VALUES (?,?,?,?,?,?,?,?)`,
        [
          itemId,
          id,
          item.id,
          item.nombre,
          Number(item.precio),
          item.unidad,
          Number(item.cantidad),
          item.nota || "",
        ],
      );

      if (Array.isArray(item.insumos)) {
        for (const insumo of item.insumos) {
          const [[producto]] = await conn.query(
            "SELECT unidad_medida FROM inventario_productos WHERE id = ?",
            [insumo.productoId],
          );
          const cantidadPorServicio = convertirConsumoAUnidadStock(
            Number(insumo.cantidad),
            insumo.unidadConsumo,
            producto?.unidad_medida || "pieza",
          );
          await conn.execute(
            `INSERT INTO orden_item_insumos (id, orden_item_id, producto_id, cantidad)
             VALUES (?,?,?,?)`,
            [randomUUID(), itemId, insumo.productoId, cantidadPorServicio],
          );
          // Agregar al listado de consumos, multiplicando por la cantidad del item
          consumosInventario.push({
            productoId: insumo.productoId,
            cantidad: cantidadPorServicio * Number(item.cantidad),
          });
        }
      }
    }

    const fotos = datos.fotos ?? [];
    for (let i = 0; i < fotos.length; i++) {
      await conn.execute(
        "INSERT INTO orden_fotos (id, orden_id, posicion, url) VALUES (?,?,?,?)",
        [randomUUID(), id, i, fotos[i]],
      );
    }

    await registrarMovimientoConn(
      conn,
      id,
      `Creada por ${(datos.nombreCliente || "").trim()}`,
      usuario,
    );

    if (montoRecibido > 0) {
      await registrarMovimientoConn(
        conn,
        id,
        `Se registró ${estadoPago === "pagado" ? "el pago" : "un anticipo"} de $${montoRecibido.toFixed(2)} en ${metodoPago}. Total recibido: $${montoRecibido.toFixed(2)}`,
        usuario,
      );
    }

    const detallesPrendas = (datos.detallesPrendas || "").trim();
    if (detallesPrendas) {
      await registrarMovimientoConn(
        conn,
        id,
        `Nota sobre las prendas: ${detallesPrendas}`,
        usuario,
      );
    }

    const direccionEntrega = (datos.direccionEntrega || "").trim();
    if (datos.envioDomicilio && direccionEntrega) {
      await registrarMovimientoConn(
        conn,
        id,
        `Dirección de entrega: ${direccionEntrega}`,
        usuario,
      );
    }

    // Descontar del inventario los insumos utilizados
    if (consumosInventario.length > 0) {
      await descontarInventario(consumosInventario, {
        permitirNegativo: false,
      });
    }

    if (montoRecibido > 0 && turnoId && datos.turnoId) {
      const [[ordenCreada]] = await conn.query(
        "SELECT * FROM ordenes WHERE id = ? FOR UPDATE",
        [id],
      );
      await actualizarCierreConAnticipo(
        conn,
        turnoId,
        ordenCreada,
        anticipoId,
        montoRecibido,
        null,
        `Anticipo de la orden ${formatearNumero(ordenCreada.secuencia)}`,
        estadoPago,
      );
    }

    await conn.commit();
    return await obtenerOrdenCompleta(id);
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
};

const guardarTareasOrdenConn = async (conn, id, orden, tareas, usuario) => {
  const usuarioActual = normalizarUsuario(usuario);
  const rolUsuario = String(usuarioActual.rol || "").trim().toLowerCase();
  if (!["administrador", "admin", "cajero"].includes(rolUsuario)) {
    throw new AppError(
      "Solo cajeros y administradores pueden asignar tareas de una orden.",
      403,
    );
  }

  const numeroOrden = formatearNumero(orden.secuencia);
  const [itemsOrden] = await conn.query(
    "SELECT nombre, cantidad, unidad FROM orden_items WHERE orden_id = ? ORDER BY id ASC",
    [id],
  );
  const nombreCliente =
    String(orden.nombre_cliente || "").trim() || "Sin nombre registrado";
  const telefono = [orden.codigo_pais, orden.telefono]
    .map((valor) => String(valor || "").trim())
    .filter(Boolean)
    .join(" ");
  const correo = String(orden.correo || "").trim();
  const contacto = [telefono, correo].filter(Boolean).join(" · ") || "No registrado";
  const serviciosSolicitados = itemsOrden.length
    ? itemsOrden
        .map((item) => {
          const cantidad = toNumber(item.cantidad);
          const unidad = String(item.unidad || "").trim();
          return `${item.nombre} × ${cantidad}${unidad ? ` ${unidad}` : ""}`;
        })
        .join(", ")
    : "Sin servicios registrados";
  const descripcionTarea = [
    `Cliente: ${nombreCliente}`,
    `Contacto: ${contacto}`,
    `Servicios solicitados: ${serviciosSolicitados}`,
    `[ORDEN:${numeroOrden}]`,
  ].join("\n");
  const [[creador]] = await conn.query(
    "SELECT id FROM usuarios_equipo WHERE id = ? LIMIT 1",
    [usuarioActual.id || ""],
  );
  for (const tarea of tareas) {
    const titulo = String(tarea?.titulo ?? "").trim();
    const asignadaAId = String(tarea?.asignadaAId ?? "").trim();
    if (!titulo || titulo.length > 120 || !asignadaAId) {
      throw new AppError(
        "Cada tarea necesita un título y un usuario asignado válido.",
        400,
      );
    }

    const [[asignadaA]] = await conn.query(
      "SELECT id, nombre, rol FROM usuarios_equipo WHERE id = ? AND activo = 1 LIMIT 1",
      [asignadaAId],
    );
    if (!asignadaA) {
      throw new AppError(
        "El usuario seleccionado no existe o está inactivo.",
        400,
      );
    }
    if (
      ["administrador", "admin"].includes(
        String(asignadaA.rol || "").trim().toLowerCase(),
      )
    ) {
      throw new AppError(
        "Las tareas de una orden no se pueden asignar a administradores.",
        400,
      );
    }

    await conn.execute(
      `INSERT INTO tareas
        (id, titulo, descripcion, emoji, prioridad, asignada_a_id, asignada_a_nombre, creada_por_id, creada_por_nombre)
       VALUES (?, ?, ?, ?, 'media', ?, ?, ?, ?)`,
      [
        randomUUID(),
        `${titulo} en la orden ${numeroOrden}`,
        descripcionTarea,
        "📋",
        asignadaA.id,
        asignadaA.nombre,
        creador?.id || null,
        usuarioActual.nombre || "Sistema",
      ],
    );
    await registrarMovimientoConn(
      conn,
      id,
      `${usuarioActual.nombre || "Sistema"} asignó la tarea «${titulo}» de la orden ${numeroOrden} a ${asignadaA.nombre}.`,
      usuario,
    );
  }
};

const asignarTareasAOrden = async (id, tareas, usuario) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[orden]] = await conn.query(
      "SELECT * FROM ordenes WHERE id = ? FOR UPDATE",
      [id],
    );
    if (!orden) throw new AppError("Orden no encontrada.", 404);
    if (!["pendiente", "en_proceso"].includes(orden.estado)) {
      throw new AppError(
        "Solo se pueden asignar tareas a una orden pendiente o en proceso.",
        409,
      );
    }
    if (!Array.isArray(tareas) || tareas.length === 0) {
      throw new AppError("Debes indicar al menos una tarea para asignar.", 400);
    }

    await guardarTareasOrdenConn(conn, id, orden, tareas, usuario);
    await conn.commit();
    return await obtenerOrdenCompleta(id);
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
};

const obtenerTareasOrden = async (id) => {
  const [[orden]] = await pool.query(
    "SELECT id, secuencia FROM ordenes WHERE id = ? LIMIT 1",
    [id],
  );
  if (!orden) throw new AppError("Orden no encontrada.", 404);

  const [tareas] = await pool.query(
    `SELECT id, titulo, descripcion, emoji, asignada_a_id, asignada_a_nombre, completada
     FROM tareas
     WHERE descripcion LIKE ?
     ORDER BY creada_en ASC, id ASC`,
    [`%[ORDEN:${formatearNumero(orden.secuencia)}]%`],
  );
  return tareas.map((tarea) => ({
    id: String(tarea.id),
    titulo: tarea.titulo,
    descripcion: tarea.descripcion || "",
    emoji: tarea.emoji || "📋",
    asignadaAId: String(tarea.asignada_a_id || ""),
    asignadaA: tarea.asignada_a_nombre || "Sin asignar",
    completada: !!tarea.completada,
  }));
};

const obtenerTareasPendientesOrden = async (id) => {
  const [[orden]] = await pool.query(
    "SELECT id, secuencia FROM ordenes WHERE id = ? LIMIT 1",
    [id],
  );
  if (!orden) throw new AppError("Orden no encontrada.", 404);

  const [tareas] = await pool.query(
    `SELECT id, titulo, asignada_a_nombre
     FROM tareas
     WHERE completada = 0 AND descripcion LIKE ?
     ORDER BY creada_en ASC, id ASC`,
    [`%[ORDEN:${formatearNumero(orden.secuencia)}]%`],
  );
  return {
    cantidad: tareas.length,
    tareas: tareas.map((tarea) => ({
      id: String(tarea.id),
      titulo: tarea.titulo,
      asignadaA: tarea.asignada_a_nombre || "Sin asignar",
    })),
  };
};

const actualizarEstado = async (
  id,
  estado,
  usuario = "Sistema",
  cambios = {},
) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[orden]] = await conn.query(
      "SELECT * FROM ordenes WHERE id = ? FOR UPDATE",
      [id],
    );
    if (!orden) throw new AppError("Orden no encontrada.", 404);

    let tareasPendientesOrden = [];
    let tareasOrdenParaEliminar = [];
    let motivoConfirmacionTareas = "";
    if (estado === "listo" && orden.estado === "en_proceso") {
      const [tareasOrden] = await conn.query(
        `SELECT id, titulo, asignada_a_nombre, completada
         FROM tareas
         WHERE descripcion LIKE ?
         FOR UPDATE`,
        [`%[ORDEN:${formatearNumero(orden.secuencia)}]%`],
      );
      tareasOrdenParaEliminar = tareasOrden;
      const tareasPendientes = tareasOrden.filter(
        (tarea) => Number(tarea.completada) !== 1,
      );
      if (
        tareasPendientes.length > 0 &&
        cambios.confirmarTareasPendientes !== true
      ) {
        throw new AppError(
          "Hay tareas de esta orden pendientes de completar.",
          409,
        );
      }
      if (tareasPendientes.length > 0) {
        motivoConfirmacionTareas =
          typeof cambios.motivoConfirmacionTareas === "string"
            ? cambios.motivoConfirmacionTareas.replace(/\s+/g, " ").trim()
            : "";
        if (!motivoConfirmacionTareas) {
          throw new AppError(
            "Debes indicar el motivo para confirmar las tareas pendientes.",
            400,
          );
        }
        if (motivoConfirmacionTareas.length > 500) {
          throw new AppError(
            "El motivo para confirmar las tareas no puede exceder 500 caracteres.",
            400,
          );
        }
      }
      tareasPendientesOrden = tareasPendientes;
    }

    if (orden.estado === "cancelada" && estado !== "cancelada") {
      await descontarInventarioOrden(conn, id);
    }

    const sets = ["estado = ?"];
    const values = [estado];

    if (Object.prototype.hasOwnProperty.call(cambios, "cantidadPrendas")) {
      sets.push("cantidad_prendas = ?");
      values.push(Math.max(0, Number(cambios.cantidadPrendas || 0)));
    }

    if (typeof cambios.notaInterna === "string") {
      const notaLimpia = cambios.notaInterna.trim();
      if (notaLimpia) {
        const notaAnterior =
          typeof orden.nota_interna === "string"
            ? orden.nota_interna.trim()
            : "";
        const notaFinal = notaAnterior
          ? `${notaAnterior}\n\n${notaLimpia}`
          : notaLimpia;
        sets.push("nota_interna = ?");
        values.push(notaFinal);
      }
    }

    let cajaTexto = "";
    let fechaTurnoSeleccionado = null;
    let turnoActualCaja = null;
    let turnoEfectivo = null;
    let numeroCajaEfectiva = null;
    let numeroCajaAnterior = null;
    let esCambioCajaEntrega = false;
    if (estado === "entregado" || estado === "cerrada") {
      fechaTurnoSeleccionado = cambios.turnoId
        ? await obtenerFechaDelTurno(conn, cambios.turnoId)
        : null;
      const entregadoAtValor = construirFechaConHora(
        fechaTurnoSeleccionado || cambios.fechaEntregado,
      );
      const pad = (valor) => String(valor).padStart(2, "0");
      const ahora = new Date();
      const fechaLocalMySQL = `${ahora.getFullYear()}-${pad(ahora.getMonth() + 1)}-${pad(ahora.getDate())} ${pad(ahora.getHours())}:${pad(ahora.getMinutes())}:${pad(ahora.getSeconds())}`;
      if (orden.estado !== "entregado") {
        sets.push("entregado_at = COALESCE(?, ?)");
        values.push(entregadoAtValor, fechaLocalMySQL);
      }
      turnoActualCaja = await obtenerTurno();
      const turnoAbiertoId = turnoActualCaja.abierto
        ? turnoActualCaja.id
        : null;
      turnoEfectivo = cambios.turnoId || turnoAbiertoId;
      if (estado === "entregado" && !turnoEfectivo) {
        throw new AppError(
          "No hay una caja seleccionada para registrar la entrega.",
          409,
        );
      }

      // La orden entregada debe quedar asociada a la caja que luego la archivará.
      // Antes solo se guardaba turno_id para entregas antiguas seleccionadas por admin.
      if (cambios.turnoId || (estado === "entregado" && turnoAbiertoId)) {
        sets.push("turno_id = ?");
        values.push(turnoEfectivo);
      }

      if (turnoEfectivo && turnoEfectivo === turnoAbiertoId) {
        numeroCajaEfectiva = turnoActualCaja.numeroCaja;
        cajaTexto = ` en Caja #${numeroCajaEfectiva}`;
      } else if (turnoEfectivo) {
        const [[cierreCaja]] = await conn.query(
          "SELECT numero_caja FROM cierres_caja WHERE turno_id = ? ORDER BY cerrado_at DESC LIMIT 1",
          [turnoEfectivo],
        );
        numeroCajaEfectiva = cierreCaja?.numero_caja ?? null;
        cajaTexto = numeroCajaEfectiva ? ` en Caja #${numeroCajaEfectiva}` : "";
      }

      const yaEstabaEntregadaEnTurnoSeleccionado =
        orden.estado === "entregado" &&
        (estado === "entregado" ||
          (estado === "cerrada" && Boolean(cambios.turnoId)));
      esCambioCajaEntrega =
        yaEstabaEntregadaEnTurnoSeleccionado &&
        orden.turno_id !== turnoEfectivo;
      if (esCambioCajaEntrega && orden.turno_id) {
        numeroCajaAnterior = await quitarEntregaDeCierre(
          conn,
          orden.turno_id,
          orden,
        );
        if (
          numeroCajaAnterior == null &&
          turnoActualCaja.abierto &&
          orden.turno_id === turnoActualCaja.id
        ) {
          numeroCajaAnterior = turnoActualCaja.numeroCaja;
        }
      }
    }

    values.push(id);
    await conn.execute(
      `UPDATE ordenes SET ${sets.join(", ")} WHERE id = ?`,
      values,
    );

    if (estado === "cerrada" && cambios.turnoId) {
      await actualizarCierreConAnticipo(
        conn,
        cambios.turnoId,
        { ...orden, estado: "cerrada" },
        null,
        0,
        construirFechaConHora(fechaTurnoSeleccionado || cambios.fechaEntregado),
        `Entrega antigua de la orden ${formatearNumero(orden.secuencia)}`,
        "pagado",
        true,
      );
    }

    const textoCambioEstado =
      `Estado cambiado a ${estado === "cerrada" && cambios.turnoId ? "entregado" : estado}${cajaTexto}`;
    const textoMovimientoCaja = esCambioCajaEntrega
      ? numeroCajaAnterior != null && numeroCajaEfectiva != null
        ? `Entrega trasladada de Caja #${numeroCajaAnterior} a Caja #${numeroCajaEfectiva}`
        : `Caja de entrega actualizada a Caja #${numeroCajaEfectiva ?? "?"}`
      : "";
    const textoMovimientoAdicional =
      typeof cambios.textoMovimiento === "string" &&
      cambios.textoMovimiento.trim()
        ? cambios.textoMovimiento.trim()
        : "";
    if (
      !(orden.estado === "entregado" &&
        estado === "entregado" &&
        !esCambioCajaEntrega)
    ) {
      if (orden.estado !== estado || !esCambioCajaEntrega) {
        await registrarMovimientoConn(conn, id, textoCambioEstado, usuario);
      }
      if (
        textoMovimientoCaja &&
        textoMovimientoCaja !== textoCambioEstado
      ) {
        await registrarMovimientoConn(conn, id, textoMovimientoCaja, usuario);
      }
      if (
        textoMovimientoAdicional &&
        textoMovimientoAdicional !== textoCambioEstado &&
        textoMovimientoAdicional !== textoMovimientoCaja
      ) {
        await registrarMovimientoConn(conn, id, textoMovimientoAdicional, usuario);
      }
    }

    if (tareasPendientesOrden.length > 0) {
      const usuarioActual = normalizarUsuario(usuario);
      const [[usuarioEquipo]] = await conn.query(
        "SELECT id FROM usuarios_equipo WHERE id = ? LIMIT 1",
        [usuarioActual.id || ""],
      );
      const completadaEn = new Date();
      for (const tarea of tareasPendientesOrden) {
        await conn.execute(
          `UPDATE tareas SET
            completada = 1,
            completada_en = ?,
            completada_por_id = ?,
            completada_por_nombre = ?
           WHERE id = ? AND completada = 0`,
          [
            completadaEn,
            usuarioEquipo?.id || null,
            usuarioActual.nombre || "Sistema",
            tarea.id,
          ],
        );
        await registrarMovimientoConn(
          conn,
          id,
          `${usuarioActual.nombre || "Sistema"} confirmó como completada la tarea «${tarea.titulo}» asignada a ${tarea.asignada_a_nombre || "Sin asignar"} por motivo de: ${motivoConfirmacionTareas}.`,
          usuario,
        );
      }
    }

    for (const tarea of tareasOrdenParaEliminar) {
      await conn.execute("DELETE FROM tareas WHERE id = ?", [tarea.id]);
    }

    if (
      estado === "en_proceso" &&
      orden.estado === "pendiente" &&
      Array.isArray(cambios.tareasAsignadas)
    ) {
      const tareas = cambios.tareasAsignadas;
      if (tareas.length > 0) {
        await guardarTareasOrdenConn(conn, id, orden, tareas, usuario);
      }
      if (tareas.length === 0 && cambios.noAsignarTareas === true) {
        const numeroOrden = formatearNumero(orden.secuencia);
        const usuarioActual = normalizarUsuario(usuario);
        await registrarMovimientoConn(
          conn,
          id,
          `${usuarioActual.nombre || "Sistema"} decidió no asignar tareas a la orden ${numeroOrden}.`,
          usuario,
        );
      }
    }

    await conn.commit();
    return await obtenerOrdenCompleta(id);
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
};

const actualizarPago = async (
  id,
  estadoPago,
  usuario = "Sistema",
  turnoIdSolicitado,
) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[orden]] = await conn.query(
      "SELECT * FROM ordenes WHERE id = ? FOR UPDATE",
      [id],
    );
    if (!orden) throw new AppError("Orden no encontrada.", 404);

    if (estadoPago === "porCobrar") {
      const [[ultimoCobro]] = await conn.query(
        "SELECT id, monto FROM orden_anticipos WHERE orden_id = ? ORDER BY fecha DESC, id DESC LIMIT 1 FOR UPDATE",
        [id],
      );

      if (ultimoCobro) {
        await conn.execute("DELETE FROM orden_anticipos WHERE id = ?", [
          ultimoCobro.id,
        ]);
        await actualizarCierreAlEliminarAnticipo(
          conn,
          ultimoCobro,
          orden,
          usuario,
        );
      }

      const [[resumenCobros]] = await conn.query(
        "SELECT COALESCE(SUM(monto), 0) AS monto_recibido FROM orden_anticipos WHERE orden_id = ?",
        [id],
      );
      const montoRecibido = Number(
        toNumber(resumenCobros?.monto_recibido).toFixed(2),
      );
      const nuevoEstadoPago = montoRecibido > 0 ? "anticipo" : "porCobrar";
      const [[ultimoCobroRestante]] = await conn.query(
        "SELECT turno_id FROM orden_anticipos WHERE orden_id = ? ORDER BY fecha DESC, id DESC LIMIT 1",
        [id],
      );

      await conn.execute(
        "UPDATE ordenes SET estado_pago = ?, monto_recibido = ?, cambio = 0, turno_id = ? WHERE id = ?",
        [
          nuevoEstadoPago,
          montoRecibido,
          ultimoCobroRestante?.turno_id || orden.turno_id,
          id,
        ],
      );
      await registrarMovimientoConn(
        conn,
        id,
        `${ultimoCobro ? `Se eliminó el último cobro de $${toNumber(ultimoCobro.monto).toFixed(2)}. ` : ""}Pago revertido a ${nuevoEstadoPago}`,
        usuario,
      );

      await conn.commit();
      return await obtenerOrdenCompleta(id);
    }

    const total = toNumber(orden.total);
    const montoActual = toNumber(orden.monto_recibido);
    const saldoPendiente = Math.max(
      0,
      Number((total - montoActual).toFixed(2)),
    );
    const turnoActualId =
      estadoPago === "pagado"
        ? turnoIdSolicitado || orden.turno_id || (await obtenerTurnoAbiertoId())
        : null;
    let numeroCaja = null;

    if (turnoActualId) {
      const fechaTurnoPago = await obtenerFechaDelTurno(conn, turnoActualId);
      const ahoraNegocio = obtenerFechaHoraNegocioMySQL();
      const fechaPago = fechaTurnoPago
        ? `${fechaTurnoPago} ${ahoraNegocio.slice(11)}`
        : null;
      const fechaLocalMySQL = ahoraNegocio;
      let anticipoId = null;
      if (saldoPendiente > 0) {
        anticipoId = randomUUID();
        await conn.execute(
          "INSERT INTO orden_anticipos (id, orden_id, turno_id, monto, fecha) VALUES (?,?,?,?,COALESCE(?, ?))",
          [
            anticipoId,
            id,
            turnoActualId,
            saldoPendiente,
            fechaPago,
            fechaLocalMySQL,
          ],
        );
      }

      await conn.execute(
        "UPDATE ordenes SET estado_pago = ?, monto_recibido = ?, cambio = ?, turno_id = ? WHERE id = ?",
        [
          estadoPago,
          Math.max(total, montoActual),
          Math.max(
            0,
            Number((Math.max(total, montoActual) - total).toFixed(2)),
          ),
          turnoActualId,
          id,
        ],
      );
      if (saldoPendiente > 0) {
        numeroCaja = await actualizarCierreConAnticipo(
          conn,
          turnoActualId,
          { ...orden, monto_recibido: Math.max(total, montoActual) },
          anticipoId,
          saldoPendiente,
          fechaPago,
        );
      }
    } else {
      await conn.execute("UPDATE ordenes SET estado_pago = ? WHERE id = ?", [
        estadoPago,
        id,
      ]);
    }
    await registrarMovimientoConn(
      conn,
      id,
      `Pago actualizado a ${estadoPago}${turnoActualId && saldoPendiente > 0 ? ` por $${saldoPendiente.toFixed(2)} en ${formatearReferenciaCaja(turnoActualId, numeroCaja)}` : ""}`,
      usuario,
    );

    await conn.commit();
    return await obtenerOrdenCompleta(id);
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
};

const registrarAnticipo = async (
  id,
  monto,
  usuario = "Sistema",
  turnoId,
  fechaPersonalizada,
) => {
  const montoValido = Number.isFinite(monto) ? Math.max(0, Number(monto)) : 0;
  if (montoValido <= 0) return await obtenerOrdenPorId(id);
  if (!turnoId) {
    throw new AppError(
      "No hay un turno de caja abierto. Abre un turno para registrar cobros.",
      409,
    );
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[orden]] = await conn.query(
      "SELECT * FROM ordenes WHERE id = ? FOR UPDATE",
      [id],
    );
    if (!orden) throw new AppError("Orden no encontrada.", 404);

    const total = toNumber(orden.total);
    const saldoPendiente = Math.max(
      0,
      Number((total - toNumber(orden.monto_recibido)).toFixed(2)),
    );
    const montoAplicado = Math.min(montoValido, saldoPendiente);
    const cambioEntregado = Number((montoValido - montoAplicado).toFixed(2));
    const nuevoMontoRecibido = Number(
      (toNumber(orden.monto_recibido) + montoAplicado).toFixed(2),
    );
    const nuevoCambio = Math.max(
      0,
      Number((toNumber(orden.cambio) + cambioEntregado).toFixed(2)),
    );
    const nuevoEstadoPago = nuevoMontoRecibido >= total ? "pagado" : "anticipo";
    const ordenCerrada =
      orden.estado === "cerrada" || orden.estado === "Cerrada-Cancelada";
    const turnoActualId =
      nuevoEstadoPago === "pagado"
        ? ordenCerrada
          ? orden.turno_id || turnoId
          : turnoId
        : null;
    let numeroCaja = null;

    if (turnoActualId) {
      await conn.execute(
        "UPDATE ordenes SET monto_recibido = ?, cambio = ?, estado_pago = ?, turno_id = ? WHERE id = ?",
        [nuevoMontoRecibido, nuevoCambio, nuevoEstadoPago, turnoActualId, id],
      );
    } else {
      await conn.execute(
        "UPDATE ordenes SET monto_recibido = ?, cambio = ?, estado_pago = ? WHERE id = ?",
        [nuevoMontoRecibido, nuevoCambio, nuevoEstadoPago, id],
      );
    }
    if (montoAplicado > 0) {
      const anticipoId = randomUUID();
      const ahoraNegocio = obtenerFechaHoraNegocioMySQL();
      const fechaAnticipoValor =
        typeof fechaPersonalizada === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(fechaPersonalizada)
          ? `${fechaPersonalizada} ${ahoraNegocio.slice(11)}`
          : null;
      const fechaLocalMySQL = ahoraNegocio;
      await conn.execute(
        "INSERT INTO orden_anticipos (id, orden_id, turno_id, monto, fecha) VALUES (?,?,?,?, COALESCE(?, ?))",
        [
          anticipoId,
          id,
          turnoId,
          montoAplicado,
          fechaAnticipoValor,
          fechaLocalMySQL,
        ],
      );
      numeroCaja = await actualizarCierreConAnticipo(
        conn,
        turnoId,
        { ...orden, monto_recibido: nuevoMontoRecibido },
        anticipoId,
        montoAplicado,
        fechaAnticipoValor,
        undefined,
        nuevoEstadoPago,
      );
    }
    await registrarMovimientoConn(
      conn,
      id,
      `${nuevoEstadoPago === "pagado" ? "Se registró el pago final" : "Se registró un anticipo"} de $${montoAplicado.toFixed(2)} para la orden ${formatearNumero(orden.secuencia)} en ${formatearReferenciaCaja(turnoId, numeroCaja)}${fechaPersonalizada ? ` con fecha ${fechaPersonalizada}` : ""}. Total recibido: $${nuevoMontoRecibido.toFixed(2)}${cambioEntregado > 0 ? `. Cambio entregado: $${cambioEntregado.toFixed(2)}` : ""}`,
      usuario,
    );

    await conn.commit();
    return await obtenerOrdenCompleta(id);
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
};

const eliminarAnticipo = async (id, idAnticipo, usuario = "Sistema") => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[orden]] = await conn.query(
      "SELECT * FROM ordenes WHERE id = ? FOR UPDATE",
      [id],
    );
    if (!orden) throw new AppError("Orden no encontrada.", 404);

    const [[anticipo]] = await conn.query(
      "SELECT * FROM orden_anticipos WHERE id = ? AND orden_id = ? FOR UPDATE",
      [idAnticipo, id],
    );
    if (!anticipo) throw new AppError("Anticipo no encontrado.", 404);

    const nuevoMontoRecibido = Math.max(
      0,
      Number(
        (toNumber(orden.monto_recibido) - toNumber(anticipo.monto)).toFixed(2),
      ),
    );
    const total = toNumber(orden.total);
    const nuevoCambio = Math.max(
      0,
      Number((nuevoMontoRecibido - total).toFixed(2)),
    );
    const nuevoEstadoPago =
      nuevoMontoRecibido <= 0
        ? "porCobrar"
        : nuevoMontoRecibido >= total
          ? "pagado"
          : "anticipo";

    await conn.execute("DELETE FROM orden_anticipos WHERE id = ?", [
      idAnticipo,
    ]);
    await actualizarCierreAlEliminarAnticipo(conn, anticipo, orden, usuario);
    await conn.execute(
      "UPDATE ordenes SET monto_recibido = ?, cambio = ?, estado_pago = ? WHERE id = ?",
      [nuevoMontoRecibido, nuevoCambio, nuevoEstadoPago, id],
    );
    await registrarMovimientoConn(
      conn,
      id,
      `Se eliminó un anticipo de $${toNumber(anticipo.monto).toFixed(2)}`,
      usuario,
    );

    await conn.commit();
    return await obtenerOrdenCompleta(id);
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
};

const agregarCargoExtra = async (
  id,
  descripcion,
  monto,
  usuario = "Sistema",
) => {
  const montoValido = Number.isFinite(monto) ? Math.max(0, Number(monto)) : 0;
  if (montoValido <= 0) return await obtenerOrdenPorId(id);

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[orden]] = await conn.query(
      "SELECT * FROM ordenes WHERE id = ? FOR UPDATE",
      [id],
    );
    if (!orden) throw new AppError("Orden no encontrada.", 404);

    const descripcionLimpia = (descripcion || "").trim() || "Cargo extra";

    const pad = (valor) => String(valor).padStart(2, "0");
    const ahora = new Date();
    const fechaLocalMySQL = `${ahora.getFullYear()}-${pad(ahora.getMonth() + 1)}-${pad(ahora.getDate())} ${pad(ahora.getHours())}:${pad(ahora.getMinutes())}:${pad(ahora.getSeconds())}`;

    await conn.execute(
      "INSERT INTO orden_cargos_extra (id, orden_id, descripcion, monto, fecha) VALUES (?,?,?,?,?)",
      [randomUUID(), id, descripcionLimpia, montoValido, fechaLocalMySQL],
    );

    const [cargos] = await conn.query(
      "SELECT monto FROM orden_cargos_extra WHERE orden_id = ?",
      [id],
    );
    const totalCargos = cargos.reduce((acc, c) => acc + toNumber(c.monto), 0);
    const { total, cambio } = recalcularTotales(
      toNumber(orden.subtotal),
      orden,
      totalCargos,
    );

    await conn.execute(
      "UPDATE ordenes SET total = ?, cambio = ? WHERE id = ?",
      [total, cambio, id],
    );
    await registrarMovimientoConn(
      conn,
      id,
      `Se agregó cargo extra "${descripcionLimpia}" de $${montoValido.toFixed(2)}`,
      usuario,
    );

    await conn.commit();
    return await obtenerOrdenCompleta(id);
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
};

const eliminarCargoExtra = async (id, idCargo, usuario = "Sistema") => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[orden]] = await conn.query(
      "SELECT * FROM ordenes WHERE id = ? FOR UPDATE",
      [id],
    );
    if (!orden) throw new AppError("Orden no encontrada.", 404);

    const [[cargo]] = await conn.query(
      "SELECT * FROM orden_cargos_extra WHERE id = ? AND orden_id = ?",
      [idCargo, id],
    );
    if (!cargo) throw new AppError("Cargo extra no encontrado.", 404);

    await conn.execute("DELETE FROM orden_cargos_extra WHERE id = ?", [
      idCargo,
    ]);

    const [cargos] = await conn.query(
      "SELECT monto FROM orden_cargos_extra WHERE orden_id = ?",
      [id],
    );
    const totalCargos = cargos.reduce((acc, c) => acc + toNumber(c.monto), 0);
    const { total, cambio } = recalcularTotales(
      toNumber(orden.subtotal),
      orden,
      totalCargos,
    );

    await conn.execute(
      "UPDATE ordenes SET total = ?, cambio = ? WHERE id = ?",
      [total, cambio, id],
    );
    await registrarMovimientoConn(
      conn,
      id,
      `Se eliminó el cargo extra "${cargo.descripcion}" de $${toNumber(cargo.monto).toFixed(2)}`,
      usuario,
    );

    await conn.commit();
    return await obtenerOrdenCompleta(id);
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
};

const agregarItemAOrden = async (id, itemCatalogo, usuario = "Sistema") => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[orden]] = await conn.query(
      "SELECT * FROM ordenes WHERE id = ? FOR UPDATE",
      [id],
    );
    if (!orden) throw new AppError("Orden no encontrada.", 404);

    const cantidad = Number(itemCatalogo.cantidad ?? 1);
    if (!Number.isInteger(cantidad) || cantidad <= 0) {
      throw new AppError(
        "La cantidad del servicio debe ser un entero mayor que 0.",
        400,
      );
    }

    const [[existente]] = await conn.query(
      "SELECT * FROM orden_items WHERE orden_id = ? AND producto_id = ?",
      [id, itemCatalogo.id],
    );

    if (existente) {
      await conn.execute(
        "UPDATE orden_items SET cantidad = cantidad + ? WHERE id = ?",
        [cantidad, existente.id],
      );
    } else {
      await conn.execute(
        `INSERT INTO orden_items (id, orden_id, producto_id, nombre, precio, unidad, cantidad, nota)
         VALUES (?,?,?,?,?,?,?,'')`,
        [
          randomUUID(),
          id,
          itemCatalogo.id,
          itemCatalogo.nombre,
          Number(itemCatalogo.precio),
          itemCatalogo.unidad,
          cantidad,
        ],
      );
    }

    const [itemsRows] = await conn.query(
      "SELECT precio, cantidad FROM orden_items WHERE orden_id = ?",
      [id],
    );
    const subtotal = itemsRows.reduce(
      (acc, i) => acc + toNumber(i.precio) * toNumber(i.cantidad),
      0,
    );

    const [cargos] = await conn.query(
      "SELECT monto FROM orden_cargos_extra WHERE orden_id = ?",
      [id],
    );
    const totalCargos = cargos.reduce((acc, c) => acc + toNumber(c.monto), 0);
    const { total, cambio } = recalcularTotales(subtotal, orden, totalCargos);

    await conn.execute(
      "UPDATE ordenes SET subtotal = ?, total = ?, cambio = ? WHERE id = ?",
      [subtotal, total, cambio, id],
    );
    await registrarMovimientoConn(
      conn,
      id,
      `Se agregó "${itemCatalogo.nombre}" a la orden`,
      usuario,
    );

    await conn.commit();
    return await obtenerOrdenCompleta(id);
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
};

const eliminarItemDeOrden = async (
  id,
  productoId,
  razon,
  usuario = "Sistema",
) => {
  const razonLimpia = (razon || "").trim();
  if (!razonLimpia) throw new AppError("El motivo es obligatorio.", 400);

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[orden]] = await conn.query(
      "SELECT * FROM ordenes WHERE id = ? FOR UPDATE",
      [id],
    );
    if (!orden) throw new AppError("Orden no encontrada.", 404);
    if (["cerrada", "Cerrada-Cancelada"].includes(orden.estado)) {
      throw new AppError(
        "No se pueden eliminar servicios de una orden cerrada.",
        409,
      );
    }

    const [[item]] = await conn.query(
      "SELECT * FROM orden_items WHERE orden_id = ? AND producto_id = ?",
      [id, productoId],
    );
    if (!item) throw new AppError("Item no encontrado en la orden.", 404);

    await conn.execute("DELETE FROM orden_items WHERE id = ?", [item.id]);

    const [itemsRows] = await conn.query(
      "SELECT precio, cantidad FROM orden_items WHERE orden_id = ?",
      [id],
    );
    const subtotal = itemsRows.reduce(
      (acc, i) => acc + toNumber(i.precio) * toNumber(i.cantidad),
      0,
    );

    const [cargos] = await conn.query(
      "SELECT monto FROM orden_cargos_extra WHERE orden_id = ?",
      [id],
    );
    const totalCargos = cargos.reduce((acc, c) => acc + toNumber(c.monto), 0);
    const { total, cambio } = recalcularTotales(subtotal, orden, totalCargos);

    await conn.execute(
      "UPDATE ordenes SET subtotal = ?, total = ?, cambio = ? WHERE id = ?",
      [subtotal, total, cambio, id],
    );
    await registrarMovimientoConn(
      conn,
      id,
      `Se quitó "${item.nombre}" (${toNumber(item.cantidad)} x $${toNumber(
        item.precio,
      ).toFixed(2)}). Motivo: ${razonLimpia}`,
      usuario,
    );

    await conn.commit();
    return await obtenerOrdenCompleta(id);
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
};

const eliminarFoto = async (id, index, usuario = "Sistema") => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[orden]] = await conn.query(
      "SELECT id FROM ordenes WHERE id = ? FOR UPDATE",
      [id],
    );
    if (!orden) throw new AppError("Orden no encontrada.", 404);

    const [fotos] = await conn.query(
      "SELECT id FROM orden_fotos WHERE orden_id = ? ORDER BY posicion ASC",
      [id],
    );
    const foto = fotos[index];
    if (!foto) throw new AppError("Foto no encontrada.", 404);

    await conn.execute("DELETE FROM orden_fotos WHERE id = ?", [foto.id]);
    await registrarMovimientoConn(conn, id, "Se eliminó una foto", usuario);

    await conn.commit();
    return await obtenerOrdenCompleta(id);
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
};

const cancelarOrden = async (id, motivo, usuario = "Sistema") => {
  const motivoLimpio = (motivo || "").trim();
  if (!motivoLimpio)
    throw new AppError("El motivo de cancelación es obligatorio.", 400);

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[turno]] = await conn.query(
      "SELECT turno_id, abierto FROM turno_caja_actual WHERE id = 1 FOR UPDATE",
    );
    if (!turno?.abierto || !turno.turno_id) {
      throw new AppError(
        "No se puede cancelar una orden sin un turno de caja abierto.",
        409,
      );
    }

    const [[orden]] = await conn.query(
      "SELECT id, estado FROM ordenes WHERE id = ? FOR UPDATE",
      [id],
    );
    if (!orden) throw new AppError("Orden no encontrada.", 404);
    if (["cancelada", "Cerrada-Cancelada"].includes(orden.estado)) {
      throw new AppError("La orden ya está cancelada.", 400);
    }
    if (orden.estado === "cerrada") {
      throw new AppError("No se puede cancelar una orden cerrada.", 409);
    }

    await revertirInventarioOrden(conn, id);
    await conn.execute("DELETE FROM orden_anticipos WHERE orden_id = ?", [id]);
    await conn.execute(
      "UPDATE ordenes SET estado = 'cancelada', estado_pago = 'porCobrar', monto_recibido = 0, cambio = 0, motivo_cancelacion = ?, turno_id = ? WHERE id = ?",
      [motivoLimpio, turno.turno_id, id],
    );
    await registrarMovimientoConn(
      conn,
      id,
      `Orden cancelada. Motivo: ${motivoLimpio}`,
      usuario,
    );

    await conn.commit();
    return await obtenerOrdenCompleta(id);
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
};

const limpiarOrdenDeCierres = async (conn, orden) => {
  const referenciaOrden = formatearNumero(orden.secuencia);
  const [cierres] = await conn.query(
    `SELECT id, resumen
       FROM cierres_caja
      WHERE JSON_SEARCH(resumen, 'one', ?, NULL, '$.ordenes[*].id') IS NOT NULL
         OR JSON_SEARCH(resumen, 'one', ?, NULL, '$.movimientos[*].concepto') IS NOT NULL`,
    [String(orden.id), `%${referenciaOrden}%`],
  );

  for (const cierre of cierres) {
    let resumen = cierre.resumen;
    if (typeof resumen === "string") {
      try {
        resumen = JSON.parse(resumen);
      } catch {
        resumen = {};
      }
    }
    resumen = resumen && typeof resumen === "object" ? resumen : {};
    resumen.ordenes = Array.isArray(resumen.ordenes) ? resumen.ordenes : [];
    resumen.totales = resumen.totales || {};
    resumen.conteos = resumen.conteos || {};
    resumen.movimientos = Array.isArray(resumen.movimientos)
      ? resumen.movimientos
      : [];

    const ordenResumen = resumen.ordenes.find((item) => item?.id === orden.id);
    const movimientosPago = resumen.movimientos.filter(
      (movimiento) =>
        movimiento?.tipo === "cierre" &&
        toNumber(movimiento.monto) > 0 &&
        String(movimiento.concepto || "").includes(referenciaOrden),
    );
    if (!ordenResumen && movimientosPago.length === 0) continue;

    const cobradoRemovido = ordenResumen
      ? toNumber(ordenResumen.cobradoEnTurno)
      : movimientosPago.reduce(
          (total, movimiento) => total + toNumber(movimiento.monto),
          0,
        );
    const cobrado = Number(
      Math.max(0, toNumber(resumen.totales.cobrado) - cobradoRemovido).toFixed(
        2,
      ),
    );
    const recaudado = Number(
      (
        cobrado -
        toNumber(resumen.totales.cancelaciones) -
        toNumber(resumen.totales.gastos)
      ).toFixed(2),
    );
    const saldoEsperado = Number(
      (
        toNumber(resumen.apertura) +
        recaudado -
        toNumber(resumen.totales.depositos)
      ).toFixed(2),
    );

    resumen.ordenes = resumen.ordenes.filter((item) => item?.id !== orden.id);
    resumen.movimientos = resumen.movimientos.filter(
      (movimiento) =>
        !(
          movimiento?.tipo === "cierre" &&
          toNumber(movimiento.monto) > 0 &&
          String(movimiento.concepto || "").includes(referenciaOrden)
        ),
    );
    resumen.totales.cobrado = cobrado;
    resumen.totales.ventas = cobrado;
    resumen.totales.recaudado = recaudado;
    resumen.totales.gananciaNeta = recaudado;
    resumen.totales.saldoEsperado = saldoEsperado;
    resumen.totales.diferencia = Number(
      (toNumber(resumen.saldoCierre) - saldoEsperado).toFixed(2),
    );
    if (ordenResumen) {
      if (!esCanceladaCerrada) {
        resumen.conteos.ordenes = Math.max(
          0,
          Number(resumen.conteos.ordenes || 0) - 1,
        );
      }
    }

    await conn.execute("UPDATE cierres_caja SET resumen = ? WHERE id = ?", [
      JSON.stringify(resumen),
      cierre.id,
    ]);
  }

  await conn.execute(
    "DELETE FROM movimientos_caja WHERE tipo = 'cierre' AND monto > 0 AND concepto LIKE ?",
    [`%${referenciaOrden}%`],
  );
};

const eliminarOrden = async (id) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query("SET SESSION innodb_lock_wait_timeout = 15");
    const [[orden]] = await conn.query(
      "SELECT * FROM ordenes WHERE id = ? FOR UPDATE",
      [id],
    );
    if (!orden) throw new AppError("Orden no encontrada.", 404);

    if (orden.estado !== "cancelada") {
      await revertirInventarioOrden(conn, id);
    }

    await limpiarOrdenDeCierres(conn, orden);
    await conn.execute(
      `DELETE insumo FROM orden_item_insumos insumo
        INNER JOIN orden_items item ON item.id = insumo.orden_item_id
       WHERE item.orden_id = ?`,
      [id],
    );
    await conn.execute("DELETE FROM orden_items WHERE orden_id = ?", [id]);
    await conn.execute("DELETE FROM orden_fotos WHERE orden_id = ?", [id]);
    await conn.execute("DELETE FROM orden_cargos_extra WHERE orden_id = ?", [
      id,
    ]);
    await conn.execute("DELETE FROM orden_anticipos WHERE orden_id = ?", [id]);
    await conn.execute("DELETE FROM orden_movimientos WHERE orden_id = ?", [
      id,
    ]);
    await conn.execute("DELETE FROM ordenes WHERE id = ?", [id]);
    await conn.commit();
    return true;
  } catch (error) {
    await conn.rollback().catch(() => {});
    if (error.code === "ER_LOCK_WAIT_TIMEOUT") {
      throw new AppError(
        "La orden está siendo modificada por otra operación. Intenta eliminarla de nuevo.",
        409,
      );
    }
    throw error;
  } finally {
    await conn
      .query("SET SESSION innodb_lock_wait_timeout = DEFAULT")
      .catch(() => {});
    conn.release();
  }
};

// Patch genérico para datos editables de la orden.
// No se expone aquí nada que afecte montos (total, subtotal, estado, etc.) para
// evitar que el cliente pueda desincronizar los totales calculados en el servidor.
const actualizarCamposOrden = async (id, cambios, usuario = "Sistema") => {
  const conn = await pool.getConnection();
  let transaccionConfirmada = false;
  let conexionLiberada = false;
  try {
    await conn.beginTransaction();
    const [[orden]] = await conn.query(
      "SELECT * FROM ordenes WHERE id = ? FOR UPDATE",
      [id],
    );
    if (!orden) throw new AppError("Orden no encontrada.", 404);

    const [fotosAnteriores] = await conn.query(
      "SELECT url FROM orden_fotos WHERE orden_id = ? ORDER BY posicion ASC",
      [id],
    );
    const notaAnterior = orden.nota_interna || "";
    const nombreClienteAnterior = orden.nombre_cliente || "";
    const correoAnterior = orden.correo || "";
    const telefonoAnterior = orden.telefono || "";
    const codigoPaisAnterior = orden.codigo_pais || "";
    const cantidadPrendasAnterior = toNumber(orden.cantidad_prendas);
    const sets = [];
    const values = [];

    if (typeof cambios.notaInterna === "string") {
      sets.push("nota_interna = ?");
      values.push(cambios.notaInterna);
    }

    if (typeof cambios.fechaCreacion === "string") {
      const fechaCreacion = construirFechaConHora(
        cambios.fechaCreacion,
        orden.created_at,
      );
      if (!fechaCreacion)
        throw new AppError("La fecha de creación no es válida.", 400);
      sets.push("created_at = ?");
      values.push(fechaCreacion);
    }

    if (typeof cambios.fechaEntrega === "string") {
      const fechaEntrega = cambios.fechaEntrega.trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaEntrega)) {
        throw new AppError("La fecha de entrega no es válida.", 400);
      }
      sets.push("fecha_entrega = ?");
      values.push(fechaEntrega);
      sets.push("fecha_entrega_activa = 1");
    }

    if (typeof cambios.horaEntrega === "string") {
      const horaEntrega = cambios.horaEntrega.trim();
      if (!/^\d{2}:\d{2}$/.test(horaEntrega)) {
        throw new AppError(
          "La hora de entrega no es válida. Debe ser formato HH:MM.",
          400,
        );
      }
      sets.push("hora_entrega = ?");
      values.push(horaEntrega);
    }

    if (typeof cambios.nombreCliente === "string") {
      sets.push("nombre_cliente = ?");
      values.push(cambios.nombreCliente.trim());
    }
    if (typeof cambios.codigoPais === "string") {
      sets.push("codigo_pais = ?");
      values.push(`+${cambios.codigoPais.replace(/\D/g, "")}`);
    }
    if (typeof cambios.correo === "string") {
      sets.push("correo = ?");
      values.push(cambios.correo.trim().toLowerCase());
    }
    if (typeof cambios.telefono === "string") {
      sets.push("telefono = ?");
      values.push(cambios.telefono.replace(/\D/g, ""));
    }

    let cantidadPrendasNueva = null;
    if (cambios.cantidadPrendas !== undefined) {
      cantidadPrendasNueva = Math.max(0, Number(cambios.cantidadPrendas || 0));
      sets.push("cantidad_prendas = ?");
      values.push(cantidadPrendasNueva);
    }

    if (sets.length) {
      values.push(id);
      await conn.execute(
        `UPDATE ordenes SET ${sets.join(", ")} WHERE id = ?`,
        values,
      );
    }

    if (Array.isArray(cambios.fotos)) {
      await conn.execute("DELETE FROM orden_fotos WHERE orden_id = ?", [id]);
      for (let i = 0; i < cambios.fotos.length; i++) {
        await conn.execute(
          "INSERT INTO orden_fotos (id, orden_id, posicion, url) VALUES (?,?,?,?)",
          [randomUUID(), id, i, cambios.fotos[i]],
        );
      }
    }

    const notaCambio =
      typeof cambios.notaInterna === "string" &&
      cambios.notaInterna !== notaAnterior;
    const fotosCambio =
      Array.isArray(cambios.fotos) &&
      JSON.stringify(cambios.fotos) !==
        JSON.stringify(fotosAnteriores.map((foto) => foto.url));

    if (notaCambio) {
      await registrarMovimientoConn(
        conn,
        id,
        "Nota interna actualizada",
        usuario,
      );
    }
    if (fotosCambio) {
      await registrarMovimientoConn(
        conn,
        id,
        "Fotos de la orden actualizadas",
        usuario,
      );
    }

    if (
      typeof cambios.fechaCreacion === "string" ||
      typeof cambios.fechaEntrega === "string"
    ) {
      await registrarMovimientoConn(
        conn,
        id,
        "Fechas de la orden actualizadas",
        usuario,
      );
    }

    if (
      cantidadPrendasNueva !== null &&
      cantidadPrendasNueva !== cantidadPrendasAnterior
    ) {
      await registrarMovimientoConn(
        conn,
        id,
        `Cantidad de prendas actualizada: ${cantidadPrendasAnterior} → ${cantidadPrendasNueva}`,
        usuario,
      );
    }

    const nombreClienteNuevo =
      typeof cambios.nombreCliente === "string"
        ? cambios.nombreCliente.trim()
        : null;
    const correoNuevo =
      typeof cambios.correo === "string"
        ? cambios.correo.trim().toLowerCase()
        : null;
    const telefonoNuevo =
      typeof cambios.telefono === "string"
        ? cambios.telefono.replace(/\D/g, "")
        : null;
    const codigoPaisNuevo =
      typeof cambios.codigoPais === "string"
        ? `+${cambios.codigoPais.replace(/\D/g, "")}`
        : null;

    if (
      (nombreClienteNuevo !== null &&
        nombreClienteNuevo !== nombreClienteAnterior) ||
      (correoNuevo !== null && correoNuevo !== correoAnterior) ||
      (telefonoNuevo !== null && telefonoNuevo !== telefonoAnterior) ||
      (codigoPaisNuevo !== null && codigoPaisNuevo !== codigoPaisAnterior)
    ) {
      await registrarMovimientoConn(
        conn,
        id,
        construirTextoCambioCliente({
          nombreClienteAnterior,
          nombreClienteNuevo: nombreClienteNuevo ?? "",
          correoAnterior,
          correoNuevo: correoNuevo ?? "",
          codigoPaisAnterior,
          codigoPaisNuevo: codigoPaisNuevo ?? codigoPaisAnterior,
          telefonoAnterior,
          telefonoNuevo: telefonoNuevo ?? "",
        }),
        usuario,
      );
    }

    if (sets.length || Array.isArray(cambios.fotos)) {
      const pad = (valor) => String(valor).padStart(2, "0");
      const ahora = new Date();
      const fechaLocalMySQL = `${ahora.getFullYear()}-${pad(ahora.getMonth() + 1)}-${pad(ahora.getDate())} ${pad(ahora.getHours())}:${pad(ahora.getMinutes())}:${pad(ahora.getSeconds())}`;
      await conn.execute("UPDATE ordenes SET updated_at = ? WHERE id = ?", [
        fechaLocalMySQL,
        id,
      ]);
    }

    await conn.commit();
    transaccionConfirmada = true;
    conn.release();
    conexionLiberada = true;
    return await obtenerOrdenCompleta(id);
  } catch (error) {
    if (!transaccionConfirmada) await conn.rollback();
    throw error;
  } finally {
    if (!conexionLiberada) conn.release();
  }
};

const registrarMovimiento = async (id, texto, usuario = "Sistema") => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[orden]] = await conn.query(
      "SELECT id FROM ordenes WHERE id = ? FOR UPDATE",
      [id],
    );
    if (!orden) throw new AppError("Orden no encontrada.", 404);

    await registrarMovimientoConn(conn, id, texto, usuario);

    await conn.commit();
    return await obtenerOrdenCompleta(id);
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
};

const restaurarOrden = async (id, usuario = "Sistema") => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[orden]] = await conn.query(
      "SELECT * FROM ordenes WHERE id = ? FOR UPDATE",
      [id],
    );
    if (!orden) throw new AppError("Orden no encontrada.", 404);
    const esCanceladaCerrada = orden.estado === "Cerrada-Cancelada";
    if (orden.estado !== "cerrada" && !esCanceladaCerrada) {
      throw new AppError(
        "Solo se pueden restaurar órdenes cerradas o cerradas-canceladas.",
        400,
      );
    }

    let pagosDelCierre = [];
    if (orden.turno_id && !esCanceladaCerrada) {
      const [pagos] = await conn.query(
        "SELECT id, monto FROM orden_anticipos WHERE orden_id = ? AND turno_id = ? FOR UPDATE",
        [id, orden.turno_id],
      );
      pagosDelCierre = pagos;
    }

    const montoPagosRemovidos = pagosDelCierre.reduce(
      (total, pago) => total + toNumber(pago.monto),
      0,
    );
    if (pagosDelCierre.length) {
      await conn.execute(
        "DELETE FROM orden_anticipos WHERE orden_id = ? AND turno_id = ?",
        [id, orden.turno_id],
      );
    }

    const [[cobrosRestantes]] = await conn.query(
      "SELECT COALESCE(SUM(monto), 0) AS monto_recibido FROM orden_anticipos WHERE orden_id = ?",
      [id],
    );
    const montoRecibidoRestante = Number(
      toNumber(cobrosRestantes?.monto_recibido).toFixed(2),
    );
    const estadoPagoRestante =
      montoRecibidoRestante >= toNumber(orden.total)
        ? "pagado"
        : montoRecibidoRestante > 0
          ? "anticipo"
          : "porCobrar";
    const cambioRestante = Math.max(
      0,
      Number((montoRecibidoRestante - toNumber(orden.total)).toFixed(2)),
    );
    const [[ultimoCobroRestante]] = await conn.query(
      "SELECT turno_id FROM orden_anticipos WHERE orden_id = ? ORDER BY fecha DESC, id DESC LIMIT 1",
      [id],
    );

    let cierre = null;
    let ordenResumenCierre = null;
    if (orden.turno_id) {
      const [cierres] = await conn.query(
        "SELECT id, numero_caja, resumen FROM cierres_caja WHERE turno_id = ? ORDER BY cerrado_at DESC LIMIT 1 FOR UPDATE",
        [orden.turno_id],
      );
      cierre = cierres[0] || null;

      if (cierre) {
        let resumen = cierre.resumen;
        if (typeof resumen === "string") {
          try {
            resumen = JSON.parse(resumen);
          } catch {
            resumen = {};
          }
        }
        resumen = resumen && typeof resumen === "object" ? resumen : {};
        resumen.ordenes = Array.isArray(resumen.ordenes) ? resumen.ordenes : [];
        resumen.totales = resumen.totales || {};
        resumen.conteos = resumen.conteos || {};
        resumen.movimientos = Array.isArray(resumen.movimientos)
          ? resumen.movimientos
          : [];
        const numeroOrdenNormalizado = normalizarNumeroOrden(
          formatearNumero(orden.secuencia),
        );
        const indiceOrdenCierre = resumen.ordenes.findIndex(
          (item) =>
            item?.id === id ||
            normalizarNumeroOrden(item?.numero) === numeroOrdenNormalizado ||
            normalizarNumeroOrden(item?.secuencia) === numeroOrdenNormalizado,
        );
        ordenResumenCierre =
          indiceOrdenCierre >= 0 ? resumen.ordenes[indiceOrdenCierre] : null;

        if (ordenResumenCierre) {
          const cobradoRemovido = esCanceladaCerrada
            ? 0
            : Number(
                ordenResumenCierre.cobradoEnTurno ??
                  (ordenResumenCierre.estadoPago === "pagado"
                    ? ordenResumenCierre.total
                    : ordenResumenCierre.montoRecibido) ??
                  0,
              );
          const cobradoActual = toNumber(resumen.totales.cobrado);
          const cobrado = Number(
            Math.max(0, cobradoActual - cobradoRemovido).toFixed(2),
          );
          if (esCanceladaCerrada) {
            resumen.totales.cancelaciones = Math.max(
              0,
              Number(
                (
                  toNumber(resumen.totales.cancelaciones) -
                  toNumber(ordenResumenCierre.total ?? orden.total)
                ).toFixed(2),
              ),
            );
            resumen.conteos.canceladas = Math.max(
              0,
              Number(resumen.conteos.canceladas || 0) - 1,
            );
          }
          const recaudado = Number(
            (
              cobrado -
              toNumber(resumen.totales.cancelaciones) -
              toNumber(resumen.totales.gastos)
            ).toFixed(2),
          );
          const saldoEsperado = Number(
            (
              toNumber(resumen.apertura) +
              recaudado -
              toNumber(resumen.totales.depositos)
            ).toFixed(2),
          );

          resumen.ordenes = resumen.ordenes.filter(
            (_item, indice) => indice !== indiceOrdenCierre,
          );
          resumen.totales.cobrado = cobrado;
          resumen.totales.ventas = cobrado;
          resumen.totales.recaudado = recaudado;
          resumen.totales.gananciaNeta = recaudado;
          resumen.totales.saldoEsperado = saldoEsperado;
          resumen.totales.diferencia = Number(
            (toNumber(resumen.saldoCierre) - saldoEsperado).toFixed(2),
          );
          resumen.conteos.ordenes = Math.max(
            0,
            Number(resumen.conteos.ordenes || 0) - 1,
          );

          const referenciaOrden = formatearNumero(orden.secuencia);
          resumen.movimientos = resumen.movimientos.filter(
            (movimiento) =>
              !(
                movimiento?.tipo === "cierre" &&
                toNumber(movimiento.monto) > 0 &&
                String(movimiento.concepto || "").includes(referenciaOrden)
              ),
          );
        }

        cierre.resumen = resumen;
      }
    }

    if (esCanceladaCerrada) {
      await descontarInventarioOrden(conn, id);
    }

    // Restaurar la orden y conservar solo pagos que pertenecen a otros turnos.
    const pad = (valor) => String(valor).padStart(2, "0");
    const ahora = new Date();
    const fechaLocalMySQL = `${ahora.getFullYear()}-${pad(ahora.getMonth() + 1)}-${pad(ahora.getDate())} ${pad(ahora.getHours())}:${pad(ahora.getMinutes())}:${pad(ahora.getSeconds())}`;

    await conn.execute(
      "UPDATE ordenes SET estado = ?, estado_pago = ?, monto_recibido = ?, cambio = ?, motivo_cancelacion = CASE WHEN ? THEN NULL ELSE motivo_cancelacion END, turno_id = ?, updated_at = ? WHERE id = ?",
      [
        "pendiente",
        estadoPagoRestante,
        montoRecibidoRestante,
        cambioRestante,
        esCanceladaCerrada,
        ultimoCobroRestante?.turno_id || "",
        fechaLocalMySQL,
        id,
      ],
    );

    // Registrar movimiento de auditoría en orden_movimientos
    await registrarMovimientoConn(
      conn,
      id,
      esCanceladaCerrada
        ? "Orden restaurada de cerrada-cancelada a pendiente (se revirtió la cancelación)."
        : `Orden restaurada de cerrada a pendiente (se eliminaron $${montoPagosRemovidos.toFixed(2)} de pagos del cierre)`,
      usuario,
    );

    // Si la orden tenía un cierre asociado, persistir el snapshot actualizado y la auditoría.
    if (cierre) {
      const usuarioNormalizado = normalizarUsuario(usuario);
      const concepto = `Restauración de orden ${formatearNumero(orden.secuencia)} (${orden.nombre_cliente}) - removida del cierre`;
      const movimientoId = randomUUID();

      if (ordenResumenCierre) {
        cierre.resumen.movimientos.push({
          id: movimientoId,
          tipo: "cierre",
          monto: 0,
          concepto,
          creadoAt: new Date().toISOString(),
          turnoId: orden.turno_id,
          numeroCaja: cierre.numero_caja,
          usuario: usuarioNormalizado.nombre,
        });
        await conn.execute("UPDATE cierres_caja SET resumen = ? WHERE id = ?", [
          JSON.stringify(cierre.resumen),
          cierre.id,
        ]);
      }

      // Registrar auditoría también en movimientos_caja.
      if (cierre) {
        await conn.execute(
          "DELETE FROM movimientos_caja WHERE turno_id = ? AND tipo = 'cierre' AND monto > 0 AND concepto LIKE ?",
          [orden.turno_id, `%${formatearNumero(orden.secuencia)}%`],
        );

        const pad = (valor) => String(valor).padStart(2, "0");
        const ahora = new Date();
        const fechaLocalMySQL = `${ahora.getFullYear()}-${pad(ahora.getMonth() + 1)}-${pad(ahora.getDate())} ${pad(ahora.getHours())}:${pad(ahora.getMinutes())}:${pad(ahora.getSeconds())}`;

        await conn.execute(
          `INSERT INTO movimientos_caja (id, tipo, monto, concepto, turno_id, numero_caja, usuario, creado_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            movimientoId,
            "cierre",
            0,
            concepto,
            orden.turno_id,
            cierre.numero_caja,
            usuarioNormalizado.nombre,
            fechaLocalMySQL,
          ],
        );
      }
    }

    await conn.commit();
    return await obtenerOrdenCompleta(id);
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
};

const aplicarDescuentoOrden = async (id, tipo, valor, usuario = "Sistema") => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [[orden]] = await conn.query(
      "SELECT * FROM ordenes WHERE id = ? FOR UPDATE",
      [id],
    );
    if (!orden) throw new AppError("Orden no encontrada.", 404);

    if (orden.estado === "cerrada" || orden.estado === "Cerrada-Cancelada") {
      throw new AppError(
        "No se puede aplicar descuento a una orden cerrada.",
        400,
      );
    }

    const subtotal = toNumber(orden.subtotal);
    let descuentoAplicado = 0;

    if (tipo === "porcentaje") {
      const porcentaje = Math.max(0, Math.min(100, Number(valor)));
      descuentoAplicado = Number((subtotal * (porcentaje / 100)).toFixed(2));
    } else if (tipo === "monto") {
      descuentoAplicado = Math.max(0, Math.min(subtotal, Number(valor)));
    } else {
      throw new AppError(
        "Tipo de descuento inválido. Use 'porcentaje' o 'monto'.",
        400,
      );
    }

    const total = Math.max(
      0,
      Number((subtotal - descuentoAplicado).toFixed(2)),
    );
    const montoRecibido = toNumber(orden.monto_recibido);
    const cambio = Math.max(0, Number((montoRecibido - total).toFixed(2)));

    const estadoPago =
      montoRecibido >= total && total > 0
        ? "pagado"
        : montoRecibido > 0
          ? "anticipo"
          : "porCobrar";

    const pad = (valor) => String(valor).padStart(2, "0");
    const ahora = new Date();
    const fechaLocalMySQL = `${ahora.getFullYear()}-${pad(ahora.getMonth() + 1)}-${pad(ahora.getDate())} ${pad(ahora.getHours())}:${pad(ahora.getMinutes())}:${pad(ahora.getSeconds())}`;

    await conn.execute(
      `UPDATE ordenes 
       SET descuento = ?, descuento_manual = ?, total = ?, cambio = ?, estado_pago = ?, updated_at = ? 
       WHERE id = ?`,
      [
        descuentoAplicado,
        descuentoAplicado,
        total,
        cambio,
        estadoPago,
        fechaLocalMySQL,
        id,
      ],
    );

    const textoTipo =
      tipo === "porcentaje" ? `${valor}%` : `$${Number(valor).toFixed(2)}`;
    await registrarMovimientoConn(
      conn,
      id,
      `Descuento aplicado: ${textoTipo} (-$${descuentoAplicado.toFixed(2)})`,
      usuario,
      true,
    );

    await conn.commit();
    return await obtenerOrdenCompleta(id);
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
};

module.exports = {
  formatearNumero,
  obtenerOrdenes,
  obtenerOrdenesPorTerminos,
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
  registrarMovimientoConn,
  actualizarCamposOrden,
  construirTextoCambioCliente,
  aplicarDescuentoOrden,
  obtenerFechaHoraNegocioMySQL,
  contarDiasMora,
  calcularPausaMoraDesdeHoy,
};
