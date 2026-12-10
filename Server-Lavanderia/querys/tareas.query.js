const { randomUUID } = require("crypto");
const { pool } = require("../database/MySQLConexion");
const { AppError } = require("../utils/errors");
const { formatearNumero, registrarMovimientoConn } = require("./orden.query");

const PRIORIDADES_VALIDAS = ["baja", "media", "alta"];
const EMOJI_POR_DEFECTO = "📋";

/* ───────────────── Helpers ───────────────── */

const normalizarTexto = (valor) => {
  if (typeof valor !== "string") return "";
  return valor.trim();
};

const registrarMovimientoTareaOrden = async (
  conn,
  tarea,
  completada,
  nota,
  usuarioActual,
) => {
  const coincidencia =
    /\[ORDEN:#?(\d+)\]/.exec(tarea.descripcion || "") ||
    /en la orden #?(\d+)\s*$/i.exec(tarea.titulo || "");
  if (!coincidencia) return;

  const secuencia = Number(coincidencia[1]);
  if (!Number.isSafeInteger(secuencia)) return;

  const [[orden]] = await conn.query(
    "SELECT id, secuencia FROM ordenes WHERE secuencia = ? LIMIT 1",
    [secuencia],
  );
  if (!orden) return;

  const nombreUsuario = normalizarTexto(usuarioActual?.nombre) || "Usuario";
  const nombreTarea =
    normalizarTexto(tarea.titulo)
      .replace(/^Tarea de\s+/i, "")
      .replace(/\s+en la orden #?\d+\s*$/i, "") || "tarea";
  const accion = completada ? "completó la tarea de" : "reactivó la tarea de";
  const textoNota = completada && nota ? ` 📝 Nota: ${nota}` : "";
  const textoMovimiento =
    `${nombreUsuario} ${accion} ${nombreTarea} ` +
    `en la orden ${formatearNumero(orden.secuencia)}.${textoNota}`;

  await registrarMovimientoConn(
    conn,
    orden.id,
    textoMovimiento,
    usuarioActual || "Sistema",
    true,
  );
};

const mapRowTarea = (row) => ({
  id: row.id,
  titulo: row.titulo,
  descripcion: row.descripcion ?? "",
  emoji: row.emoji,
  prioridad: row.prioridad,
  asignadaAId: row.asignada_a_id,
  asignadaANombre: row.asignada_a_nombre,
  creadaPorId: row.creada_por_id,
  creadaPorNombre: row.creada_por_nombre,
  creadaEn:
    row.creada_en instanceof Date ? row.creada_en.toISOString() : row.creada_en,
  completada: !!row.completada,
  completadaEn: row.completada_en
    ? row.completada_en instanceof Date
      ? row.completada_en.toISOString()
      : row.completada_en
    : null,
  completadaPorId: row.completada_por_id,
  completadaPorNombre: row.completada_por_nombre,
});

const obtenerUsuarioEquipo = async (usuarioId) => {
  if (!normalizarTexto(usuarioId)) return null;

  const [rows] = await pool.query(
    "SELECT id, nombre FROM usuarios_equipo WHERE id = ? AND activo = 1 LIMIT 1",
    [usuarioId],
  );

  return rows.length ? rows[0] : null;
};

const obtenerIdUsuarioEquipoExistente = async (usuarioId, executor = pool) => {
  const id = normalizarTexto(usuarioId);
  if (!id) return null;

  const [rows] = await executor.query(
    "SELECT id FROM usuarios_equipo WHERE id = ? LIMIT 1",
    [id],
  );

  return rows.length ? rows[0].id : null;
};

const puedeGestionarTodasLasTareas = (usuario) => {
  const rol = normalizarTexto(usuario?.rol).toLowerCase();
  const nombre = normalizarTexto(usuario?.nombre).toLowerCase();
  return (
    rol === "administrador" ||
    rol === "admin" ||
    rol === "developer" ||
    rol === "desarrollador" ||
    nombre === "desarrollador"
  );
};

/* ───────────────── Lectura ───────────────── */

// Los usuarios normales solo ven las tareas asignadas a su cuenta.
const obtenerTareas = async ({ usuarioId, esAdmin }) => {
  const sql = esAdmin
    ? "SELECT * FROM tareas ORDER BY completada ASC, creada_en DESC"
    : usuarioId
      ? "SELECT * FROM tareas WHERE asignada_a_id = ? ORDER BY completada ASC, creada_en DESC"
      : "SELECT * FROM tareas WHERE 1 = 0";
  const params = esAdmin || !usuarioId ? [] : [usuarioId];

  const [rows] = await pool.query(sql, params);
  return rows.map(mapRowTarea);
};

const obtenerTareaPorId = async (id) => {
  const [rows] = await pool.query("SELECT * FROM tareas WHERE id = ?", [id]);
  return rows.length ? mapRowTarea(rows[0]) : null;
};

/* ───────────────── Escritura ───────────────── */

const crearTarea = async (datos, usuarioActual) => {
  const titulo = normalizarTexto(datos.titulo);
  if (!titulo) {
    throw new AppError("La tarea necesita un título.", 400);
  }

  const prioridad = PRIORIDADES_VALIDAS.includes(datos.prioridad)
    ? datos.prioridad
    : "media";

  const esAdminActual = puedeGestionarTodasLasTareas(usuarioActual);
  const asignadaAId = esAdminActual
    ? normalizarTexto(datos.asignadaAId)
    : usuarioActual?.id;

  const asignadaA = await obtenerUsuarioEquipo(asignadaAId);
  if (!asignadaA) {
    throw new AppError(
      "Selecciona un usuario válido para asignar la tarea.",
      400,
    );
  }

  const id = randomUUID();
  const creadaPorId = await obtenerIdUsuarioEquipoExistente(usuarioActual?.id);
  const creadaPorNombre = normalizarTexto(usuarioActual?.nombre) || "Sistema";

  await pool.query(
    `INSERT INTO tareas
      (id, titulo, descripcion, emoji, prioridad, asignada_a_id, asignada_a_nombre, creada_por_id, creada_por_nombre)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      titulo,
      normalizarTexto(datos.descripcion),
      normalizarTexto(datos.emoji) || EMOJI_POR_DEFECTO,
      prioridad,
      asignadaA.id,
      asignadaA.nombre,
      creadaPorId,
      creadaPorNombre,
    ],
  );

  return obtenerTareaPorId(id);
};

const completarTarea = async (id, completada, nota, usuarioActual) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[tareaRow]] = await conn.query(
      "SELECT * FROM tareas WHERE id = ? FOR UPDATE",
      [id],
    );
    if (!tareaRow) {
      throw new AppError("No se encontró la tarea.", 404);
    }

    const tarea = mapRowTarea(tareaRow);
    const esAdminActual = puedeGestionarTodasLasTareas(usuarioActual);
    const puedeEditar =
      esAdminActual ||
      !usuarioActual?.id ||
      tarea.asignadaAId === usuarioActual.id;
    if (!puedeEditar) {
      throw new AppError("No puedes modificar esta tarea.", 403);
    }

    const notaLimpia = normalizarTexto(nota);
    let descripcionActualizada = null;
    if (completada && notaLimpia) {
      const autorNota = normalizarTexto(usuarioActual?.nombre) || "Usuario";
      const fechaNota = new Date().toLocaleString("es-ES", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
      const bloqueNota = `Nota de cierre (${fechaNota} · ${autorNota}): ${notaLimpia}`;
      const descripcionBase = normalizarTexto(tarea.descripcion || "");
      descripcionActualizada = descripcionBase
        ? `${descripcionBase}\n\n${bloqueNota}`
        : bloqueNota;
    }

    const completadaPorId = completada
      ? await obtenerIdUsuarioEquipoExistente(usuarioActual?.id, conn)
      : null;
    await conn.execute(
      `UPDATE tareas SET
        completada = ?,
        completada_en = ?,
        completada_por_id = ?,
        completada_por_nombre = ?
        ,descripcion = COALESCE(?, descripcion)
       WHERE id = ?`,
      [
        completada ? 1 : 0,
        completada ? new Date() : null,
        completadaPorId,
        completada ? normalizarTexto(usuarioActual?.nombre) || null : null,
        descripcionActualizada,
        id,
      ],
    );

    await registrarMovimientoTareaOrden(
      conn,
      tarea,
      completada,
      notaLimpia,
      usuarioActual,
    );
    await conn.commit();
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }

  return obtenerTareaPorId(id);
};

const reasignarTarea = async (id, asignadaAId, usuarioActual) => {
  if (!puedeGestionarTodasLasTareas(usuarioActual)) {
    throw new AppError("Solo el administrador puede reasignar tareas.", 403);
  }

  const tarea = await obtenerTareaPorId(id);
  if (!tarea) {
    throw new AppError("No se encontró la tarea.", 404);
  }

  const asignadaA = await obtenerUsuarioEquipo(asignadaAId);
  if (!asignadaA) {
    throw new AppError(
      "El usuario seleccionado no existe o está inactivo.",
      400,
    );
  }

  await pool.query(
    "UPDATE tareas SET asignada_a_id = ?, asignada_a_nombre = ? WHERE id = ?",
    [asignadaA.id, asignadaA.nombre, id],
  );

  return obtenerTareaPorId(id);
};

const actualizarTarea = async (id, cambios, usuarioActual) => {
  if (!puedeGestionarTodasLasTareas(usuarioActual)) {
    throw new AppError("Solo el administrador puede editar tareas.", 403);
  }

  const tarea = await obtenerTareaPorId(id);
  if (!tarea) {
    throw new AppError("No se encontrÃ³ la tarea.", 404);
  }

  const titulo = normalizarTexto(cambios?.titulo);
  const descripcion = normalizarTexto(cambios?.descripcion);
  const asignadaAId = normalizarTexto(cambios?.asignadaAId);
  if (!titulo) {
    throw new AppError("La tarea necesita un tÃ­tulo.", 400);
  }

  const asignadaA = await obtenerUsuarioEquipo(asignadaAId);
  if (!asignadaA) {
    throw new AppError(
      "El usuario seleccionado no existe o estÃ¡ inactivo.",
      400,
    );
  }

  await pool.query(
    `UPDATE tareas
     SET titulo = ?, descripcion = ?, asignada_a_id = ?, asignada_a_nombre = ?
     WHERE id = ?`,
    [titulo, descripcion, asignadaA.id, asignadaA.nombre, id],
  );

  return obtenerTareaPorId(id);
};

const eliminarTarea = async (id, usuarioActual) => {
  if (!puedeGestionarTodasLasTareas(usuarioActual)) {
    throw new AppError("Solo el administrador puede eliminar tareas.", 403);
  }

  const [result] = await pool.query("DELETE FROM tareas WHERE id = ?", [id]);

  if (result.affectedRows === 0) {
    throw new AppError("No se encontró la tarea.", 404);
  }
};

const limpiarCompletadas = async (usuarioActual) => {
  if (!puedeGestionarTodasLasTareas(usuarioActual)) {
    throw new AppError(
      "Solo el administrador puede limpiar tareas completadas.",
      403,
    );
  }

  await pool.query("DELETE FROM tareas WHERE completada = 1");

  return obtenerTareas({ usuarioId: null, esAdmin: true });
};

module.exports = {
  obtenerTareas,
  puedeGestionarTodasLasTareas,
  obtenerTareaPorId,
  crearTarea,
  completarTarea,
  reasignarTarea,
  actualizarTarea,
  eliminarTarea,
  limpiarCompletadas,
};
