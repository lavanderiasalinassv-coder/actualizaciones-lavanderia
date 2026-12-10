const { randomUUID } = require("crypto");
const { pool } = require("../database/MySQLConexion");
const { AppError } = require("../utils/errors");
const { obtenerProgramacionPago } = require("./nomina.query");

/* ───────────────── Helpers de mapeo ───────────────── */

const parsearJSON = (valor, porDefecto) => {
  if (valor == null) return porDefecto;
  if (typeof valor !== "string") return valor;
  try {
    return JSON.parse(valor);
  } catch {
    return porDefecto;
  }
};

const soloFecha = (valor) => {
  if (!valor) return null;
  const d = valor instanceof Date ? valor : new Date(valor);
  return d.toISOString().slice(0, 10);
};

const mapRegistro = (row) => ({
  id: row.id,
  empleadoId: row.empleado_id,
  fecha: soloFecha(row.fecha),
  horaEntrada: row.hora_entrada
    ? new Date(row.hora_entrada).toISOString()
    : null,
  horaSalida: row.hora_salida ? new Date(row.hora_salida).toISOString() : null,
  pagado: !!row.pagado,
  horasPagadas: Number(row.horas_pagadas ?? 0),
  horasAjustadas:
    row.horas_ajustadas === null || row.horas_ajustadas === undefined
      ? undefined
      : Number(row.horas_ajustadas),
  salidaAutomatica: !!row.salida_automatica,
  segmentos: parsearJSON(row.segmentos, []),
});

const mapTurno = (row) => ({
  id: row.id,
  empleadoId: row.empleado_id,
  fecha: soloFecha(row.fecha),
  horaInicio: row.hora_inicio,
  horaFin: row.hora_fin,
  nota: row.nota ?? undefined,
  libre: !!row.libre,
  horaAlmuerzoInicio: row.hora_almuerzo_inicio,
  horaAlmuerzoFin: row.hora_almuerzo_fin,
  horasExtra: !!row.horas_extra,
});

const mapPago = (row) => ({
  id: row.id,
  empleadoId: row.empleado_id,
  fecha: new Date(row.fecha).toISOString(),
  monto: Number(row.monto),
  horas: Number(row.horas),
  registrosIds: parsearJSON(row.registros_ids, []),
  fechasPagadas: parsearJSON(row.fechas_pagadas, []),
  tipo: row.tipo ?? "nomina",
});

const mapNotificacion = (row) => ({
  id: row.id,
  destinatario: row.destinatario,
  empleadoId: row.empleado_id,
  empleadoNombre: row.empleado_nombre,
  tipo: row.tipo,
  fecha: soloFecha(row.fecha),
  hora: row.hora,
  mensaje: row.mensaje,
  minutos: row.minutos ?? undefined,
  programada: !!row.programada,
  leida: !!row.leida,
  creadaAt: new Date(row.creada_at).toISOString(),
});

/* ───────────────── Estado completo (carga inicial) ───────────────── */

const ERRORES_CONEXION_TRANSITORIOS = new Set([
  "ETIMEDOUT",
  "ECONNRESET",
  "ECONNREFUSED",
  "PROTOCOL_CONNECTION_LOST",
]);

const esperarReintentoConexion = (intento) =>
  new Promise((resolve) => setTimeout(resolve, 350 * intento));

const obtenerEstado = async () => {
  for (let intento = 1; intento <= 2; intento += 1) {
    let conexion;
    let destruirConexion = false;
    try {
      conexion = await pool.getConnection();
      const [registros] = await conexion.query(
        "SELECT * FROM horarios_registros",
      );
      const [turnos] = await conexion.query(
        "SELECT * FROM horarios_turnos",
      );
      const [pagos] = await conexion.query(
        "SELECT * FROM horarios_pagos ORDER BY fecha DESC",
      );
      const [notificaciones] = await conexion.query(
        "SELECT * FROM horarios_notificaciones ORDER BY creada_at DESC",
      );
      const [pagoPorHoraRows] = await conexion.query(
        "SELECT empleado_id, monto FROM horarios_pago_por_hora",
      );
      const [configRows] = await conexion.query(
        "SELECT periodo_pago FROM horarios_config WHERE id = 1",
      );
      const programacionPago = await obtenerProgramacionPago(conexion);

      const pagoPorHora = {};
      pagoPorHoraRows.forEach((row) => {
        pagoPorHora[row.empleado_id] = Number(row.monto);
      });

      return {
        registros: registros.map(mapRegistro),
        turnos: turnos.map(mapTurno),
        pagos: pagos.map(mapPago),
        notificaciones: notificaciones.map(mapNotificacion),
        pagoPorHora,
        programacionPago,
        periodoPago: configRows[0]?.periodo_pago ?? "semanal",
      };
    } catch (error) {
      const transitorio = ERRORES_CONEXION_TRANSITORIOS.has(error?.code);
      destruirConexion = Boolean(error?.fatal || transitorio);
      if (!transitorio || intento === 2) throw error;
      await esperarReintentoConexion(intento);
    } finally {
      if (conexion) {
        if (destruirConexion) {
          conexion.destroy();
        } else {
          conexion.release();
        }
      }
    }
  }

  throw new Error("No se pudo cargar el estado de horarios.");
};

const cerrarAsistenciasFueraHorario = async (ahora = new Date()) => {
  const conexion = await pool.getConnection();
  let cerradas = 0;
  try {
    await conexion.beginTransaction();
    const [filas] = await conexion.query(
      `SELECT r.id, r.fecha, r.hora_entrada, r.segmentos,
              t.hora_fin, t.horas_extra, t.libre
       FROM horarios_registros r
       INNER JOIN horarios_turnos t
         ON t.empleado_id = r.empleado_id AND t.fecha = r.fecha
       WHERE r.hora_salida IS NULL
         AND t.horas_extra = 0
         AND t.libre = 0
       FOR UPDATE`,
    );

    for (const fila of filas) {
      const fecha = soloFecha(fila.fecha);
      const horaFin = String(fila.hora_fin ?? "");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha ?? "") || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(horaFin)) {
        continue;
      }

      const finTurno = new Date(`${fecha}T${horaFin}:00-06:00`);
      if (ahora.getTime() <= finTurno.getTime() + 60_000) continue;

      const segmentos = parsearJSON(fila.segmentos, []);
      const segmentosNormalizados = Array.isArray(segmentos) ? segmentos : [];
      const inicioLegado = fila.hora_entrada
        ? new Date(fila.hora_entrada).toISOString()
        : null;
      const tramos = segmentosNormalizados.length
        ? segmentosNormalizados
        : inicioLegado
          ? [{ inicio: inicioLegado, fin: null }]
          : [];
      const indiceAbierto = tramos.findLastIndex
        ? tramos.findLastIndex((segmento) => !segmento?.fin)
        : (() => {
            for (let indice = tramos.length - 1; indice >= 0; indice -= 1) {
              if (!tramos[indice]?.fin) return indice;
            }
            return -1;
          })();
      if (indiceAbierto < 0 || !tramos[indiceAbierto]?.inicio) continue;

      const inicioTramo = new Date(tramos[indiceAbierto].inicio);
      if (Number.isNaN(inicioTramo.getTime())) continue;

      const horaCierre = new Date(
        Math.max(finTurno.getTime(), inicioTramo.getTime()),
      );
      tramos[indiceAbierto].fin = horaCierre.toISOString();
      await conexion.query(
        `UPDATE horarios_registros
         SET hora_salida = ?, salida_automatica = 1, segmentos = ?
         WHERE id = ? AND hora_salida IS NULL`,
        [horaCierre, JSON.stringify(tramos), fila.id],
      );
      cerradas += 1;
    }

    await conexion.commit();
    return cerradas;
  } catch (error) {
    await conexion.rollback();
    throw error;
  } finally {
    conexion.release();
  }
};

/* ───────────────── Reemplazo total por recurso ─────────────────
   Mismo patrón que localStorage: cada guardado sustituye TODO el
   arreglo. Se usa transacción para no dejar datos a medias. */

const insertarEnLotes = async (conexion, consulta, filas) => {
  const tamanoLote = 100;
  for (let indice = 0; indice < filas.length; indice += tamanoLote) {
    await conexion.query(consulta, [filas.slice(indice, indice + tamanoLote)]);
  }
};

const reemplazarRegistros = async (registros) => {
  const conexion = await pool.getConnection();
  try {
    await conexion.beginTransaction();
    const [registrosExistentes] = await conexion.query(
      "SELECT * FROM horarios_registros FOR UPDATE",
    );
    const estadoPagosExistente = new Map(
      registrosExistentes.map((registro) => [registro.id, registro]),
    );
    const idsEnviados = new Set(registros.map((registro) => registro.id));
    const registrosProtegidos = registrosExistentes
      .filter((registro) =>
        !idsEnviados.has(registro.id) &&
        (registro.pagado || Number(registro.horas_pagadas) > 0),
      )
      .map((registro) => ({
        id: registro.id,
        empleadoId: registro.empleado_id,
        fecha: soloFecha(registro.fecha),
        horaEntrada: registro.hora_entrada,
        horaSalida: registro.hora_salida,
        pagado: !!registro.pagado,
        horasPagadas: Number(registro.horas_pagadas ?? 0),
        horasAjustadas: registro.horas_ajustadas == null
          ? undefined
          : Number(registro.horas_ajustadas),
        salidaAutomatica: !!registro.salida_automatica,
        segmentos: parsearJSON(registro.segmentos, []),
      }));
    const registrosAguardar = [...registros, ...registrosProtegidos];
    await conexion.query("DELETE FROM horarios_registros");

    await insertarEnLotes(
      conexion,
      `INSERT INTO horarios_registros
        (id, empleado_id, fecha, hora_entrada, hora_salida, pagado, horas_pagadas, horas_ajustadas, salida_automatica, segmentos)
       VALUES ?`,
      registrosAguardar.map((r) => [
        r.id ?? randomUUID(),
        r.empleadoId,
        r.fecha,
        r.horaEntrada ? new Date(r.horaEntrada) : null,
        r.horaSalida ? new Date(r.horaSalida) : null,
        r.pagado || estadoPagosExistente.get(r.id)?.pagado ? 1 : 0,
        Math.max(
          Number(r.horasPagadas) || 0,
          Number(estadoPagosExistente.get(r.id)?.horas_pagadas) || 0,
        ),
        typeof r.horasAjustadas === "number" &&
        Number.isFinite(r.horasAjustadas)
          ? Math.max(0, r.horasAjustadas)
          : null,
        r.salidaAutomatica ? 1 : 0,
        JSON.stringify(r.segmentos ?? []),
      ]),
    );

    await conexion.commit();
  } catch (error) {
    await conexion.rollback();
    throw error;
  } finally {
    conexion.release();
  }

  return registros;
};

const reemplazarTurnos = async (turnos) => {
  const conexion = await pool.getConnection();
  try {
    await conexion.beginTransaction();
    await conexion.query("DELETE FROM horarios_turnos");

    for (const t of turnos) {
      await conexion.query(
        `INSERT INTO horarios_turnos
          (id, empleado_id, fecha, hora_inicio, hora_fin, nota, libre, hora_almuerzo_inicio, hora_almuerzo_fin, horas_extra)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          t.id ?? randomUUID(),
          t.empleadoId,
          t.fecha,
          t.horaInicio,
          t.horaFin,
          t.nota ?? null,
          t.libre ? 1 : 0,
          t.horaAlmuerzoInicio ?? null,
          t.horaAlmuerzoFin ?? null,
          t.horasExtra ? 1 : 0,
        ],
      );
    }

    await conexion.commit();
  } catch (error) {
    await conexion.rollback();
    throw error;
  } finally {
    conexion.release();
  }

  return turnos;
};

const eliminarTurnoPorId = async (id) => {
  const [resultado] = await pool.query(
    "DELETE FROM horarios_turnos WHERE id = ?",
    [id],
  );
  return resultado.affectedRows > 0;
};

const reemplazarPagos = async (pagos) => {
  const conexion = await pool.getConnection();
  try {
    await conexion.beginTransaction();
    const [nominaRows] = await conexion.query(
      "SELECT id FROM horarios_pagos WHERE movimiento_id IS NOT NULL FOR UPDATE",
    );
    const pagosNominaIds = new Set(nominaRows.map((row) => row.id));
    await conexion.query(
      "DELETE FROM horarios_pagos WHERE movimiento_id IS NULL",
    );

    for (const p of pagos) {
      if (p.id && pagosNominaIds.has(p.id)) continue;
      await conexion.query(
        `INSERT INTO horarios_pagos
          (id, empleado_id, fecha, monto, horas, registros_ids, fechas_pagadas, tipo)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          p.id ?? randomUUID(),
          p.empleadoId,
          new Date(p.fecha),
          p.monto,
          p.horas,
          JSON.stringify(p.registrosIds ?? []),
          JSON.stringify(p.fechasPagadas ?? []),
          p.tipo === "adelanto" ? "adelanto" : "nomina",
        ],
      );
    }

    await conexion.commit();
  } catch (error) {
    await conexion.rollback();
    throw error;
  } finally {
    conexion.release();
  }

  return pagos;
};

const reemplazarNotificaciones = async (notificaciones) => {
  const conexion = await pool.getConnection();
  try {
    await conexion.beginTransaction();
    await conexion.query("DELETE FROM horarios_notificaciones");

    await insertarEnLotes(
      conexion,
      `INSERT INTO horarios_notificaciones
        (id, destinatario, empleado_id, empleado_nombre, tipo, fecha, hora, mensaje, minutos, programada, leida, creada_at)
       VALUES ?`,
      notificaciones.map((n) => [
        n.id ?? randomUUID(),
        n.destinatario,
        n.empleadoId,
        n.empleadoNombre,
        n.tipo,
        n.fecha,
        n.hora,
        n.mensaje,
        n.minutos ?? null,
        n.programada ? 1 : 0,
        n.leida ? 1 : 0,
        new Date(n.creadaAt),
      ]),
    );

    await conexion.commit();
  } catch (error) {
    await conexion.rollback();
    throw error;
  } finally {
    conexion.release();
  }

  return notificaciones;
};

const reemplazarPagoPorHora = async (pagoPorHora) => {
  const conexion = await pool.getConnection();
  try {
    await conexion.beginTransaction();
    await conexion.query("DELETE FROM horarios_pago_por_hora");

    for (const [empleadoId, monto] of Object.entries(pagoPorHora ?? {})) {
      await conexion.query(
        "INSERT INTO horarios_pago_por_hora (empleado_id, monto) VALUES (?, ?)",
        [empleadoId, Number(monto) || 0],
      );
    }

    await conexion.commit();
  } catch (error) {
    await conexion.rollback();
    throw error;
  } finally {
    conexion.release();
  }

  return pagoPorHora;
};

const actualizarPeriodoPago = async (periodo) => {
  if (!["semanal", "quincenal"].includes(periodo)) {
    throw new AppError("Periodo de pago inválido.", 400);
  }
  await pool.query("UPDATE horarios_config SET periodo_pago = ? WHERE id = 1", [
    periodo,
  ]);
  return periodo;
};

const obtenerTurnoDeFecha = async (empleadoId, fecha) => {
  const [rows] = await pool.query(
    "SELECT hora_inicio, hora_fin, libre, horas_extra FROM horarios_turnos WHERE empleado_id = ? AND fecha = ? LIMIT 1",
    [empleadoId, fecha],
  );

  if (!rows.length) return null;

  const row = rows[0];
  return {
    horaInicio: row.hora_inicio,
    horaFin: row.hora_fin,
    libre: !!row.libre,
    horasExtra: !!row.horas_extra,
  };
};
module.exports = {
  obtenerEstado,
  cerrarAsistenciasFueraHorario,
  reemplazarRegistros,
  reemplazarTurnos,
  eliminarTurnoPorId,
  reemplazarPagos,
  reemplazarNotificaciones,
  reemplazarPagoPorHora,
  actualizarPeriodoPago,
  obtenerTurnoDeFecha,
};
