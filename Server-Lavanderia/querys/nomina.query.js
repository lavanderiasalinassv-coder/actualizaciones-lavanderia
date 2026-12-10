const { randomUUID } = require("crypto");
const { pool } = require("../database/MySQLConexion");
const { AppError } = require("../utils/errors");

const ZONA_NEGOCIO = "America/Guatemala";
const ERROR_SIN_TURNO =
  "Se necesita un turno abierto para poder Reportar el pago";

const parsearJSON = (valor, porDefecto) => {
  if (valor == null) return porDefecto;
  if (typeof valor !== "string") return valor;
  try {
    return JSON.parse(valor);
  } catch {
    return porDefecto;
  }
};

const fechaNegocio = (ahora = new Date()) => {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA_NEGOCIO,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(ahora);
  const valores = Object.fromEntries(partes.map(({ type, value }) => [type, value]));
  return `${valores.year}-${valores.month}-${valores.day}`;
};

const normalizarProgramacionPago = (programacionPago) => {
  if (
    !programacionPago ||
    typeof programacionPago !== "object" ||
    Array.isArray(programacionPago)
  ) {
    throw new AppError("Se esperaba un mapa de programación de pago.", 400);
  }

  const normalizada = {};
  for (const [empleadoId, programacion] of Object.entries(programacionPago)) {
    if (!empleadoId.trim() || !programacion || typeof programacion !== "object") {
      throw new AppError("La programación de pago del empleado es inválida.", 400);
    }

    if (programacion.frecuencia === "semanal") {
      if (!Number.isInteger(programacion.diaSemana) || programacion.diaSemana < 0 || programacion.diaSemana > 6) {
        throw new AppError("El día semanal debe ser un número entre 0 y 6.", 400);
      }
      normalizada[empleadoId] = {
        frecuencia: "semanal",
        diaSemana: programacion.diaSemana,
      };
    } else if (programacion.frecuencia === "quincenal") {
      normalizada[empleadoId] = { frecuencia: "quincenal" };
    } else if (programacion.frecuencia === "mensual") {
      if (!Number.isInteger(programacion.diaMes) || programacion.diaMes < 1 || programacion.diaMes > 31) {
        throw new AppError("El día mensual debe ser un número entre 1 y 31.", 400);
      }
      normalizada[empleadoId] = {
        frecuencia: "mensual",
        diaMes: programacion.diaMes,
      };
    } else {
      throw new AppError("La frecuencia de pago es inválida.", 400);
    }
  }
  return normalizada;
};

const crearTablaProgramacionPago = async (conexion) => {
  await conexion.query(
    `CREATE TABLE IF NOT EXISTS horarios_programacion_pago (
      empleado_id varchar(36) NOT NULL,
      frecuencia enum('semanal','quincenal','mensual') NOT NULL,
      dia_semana tinyint unsigned DEFAULT NULL,
      dia_mes tinyint unsigned DEFAULT NULL,
      PRIMARY KEY (empleado_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  );
};

const obtenerProgramacionPago = async (conexion) => {
  let rows;
  try {
    [rows] = await conexion.query(
      "SELECT empleado_id, frecuencia, dia_semana, dia_mes FROM horarios_programacion_pago",
    );
  } catch (error) {
    if (error.code !== "ER_NO_SUCH_TABLE") throw error;
    await crearTablaProgramacionPago(conexion);
    [rows] = await conexion.query(
      "SELECT empleado_id, frecuencia, dia_semana, dia_mes FROM horarios_programacion_pago",
    );
  }
  const programacionPago = {};
  for (const row of rows) {
    programacionPago[row.empleado_id] = {
      frecuencia: row.frecuencia,
      ...(row.dia_semana == null ? {} : { diaSemana: Number(row.dia_semana) }),
      ...(row.dia_mes == null ? {} : { diaMes: Number(row.dia_mes) }),
    };
  }
  return programacionPago;
};

const guardarProgramacionPago = async (programacionPago) => {
  const normalizada = normalizarProgramacionPago(programacionPago);
  const conexion = await pool.getConnection();
  try {
    await crearTablaProgramacionPago(conexion);
    await conexion.beginTransaction();
    await conexion.query("DELETE FROM horarios_programacion_pago");
    for (const [empleadoId, programacion] of Object.entries(normalizada)) {
      await conexion.query(
        `INSERT INTO horarios_programacion_pago
          (empleado_id, frecuencia, dia_semana, dia_mes)
         VALUES (?, ?, ?, ?)`,
        [
          empleadoId,
          programacion.frecuencia,
          programacion.diaSemana ?? null,
          programacion.diaMes ?? null,
        ],
      );
    }
    await conexion.commit();
    return normalizada;
  } catch (error) {
    await conexion.rollback();
    throw error;
  } finally {
    conexion.release();
  }
};

const fechaDePago = (programacion, fecha) => {
  const [year, month, day] = fecha.split("-").map(Number);
  if (programacion.frecuencia === "semanal") {
    return new Date(Date.UTC(year, month - 1, day)).getUTCDay() === programacion.diaSemana;
  }
  if (programacion.frecuencia === "quincenal") {
    const ultimoDia = new Date(Date.UTC(year, month, 0)).getUTCDate();
    return day === 15 || day === ultimoDia;
  }
  if (programacion.frecuencia === "mensual") {
    const ultimoDia = new Date(Date.UTC(year, month, 0)).getUTCDate();
    return day === Math.min(programacion.diaMes, ultimoDia);
  }
  return false;
};

const fechaRegistro = (valor) => {
  if (valor instanceof Date) return valor.toISOString().slice(0, 10);
  return String(valor ?? "").slice(0, 10);
};

const fechaHoraTurno = (fecha, hora) => {
  if (!hora) return null;
  const normalizada = String(hora).slice(0, 5);
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(normalizada)) return null;
  return new Date(`${fecha}T${normalizada}:00-06:00`);
};

const calcularHorasRegistro = (registro, ahora = new Date()) => {
  const fecha = fechaRegistro(registro.fecha);
  const segmentos = parsearJSON(registro.segmentos, []);
  const tramos = Array.isArray(segmentos) && segmentos.length
    ? segmentos
    : registro.hora_entrada
      ? [{ inicio: registro.hora_entrada, fin: registro.hora_salida }]
      : [];
  const continuos = [];
  for (const segmento of tramos) {
    if (!segmento?.inicio) continue;
    const anterior = continuos[continuos.length - 1];
    const inicio = new Date(segmento.inicio).getTime();
    const finAnterior = anterior?.fin ? new Date(anterior.fin).getTime() : NaN;
    if (anterior?.fin && inicio - finAnterior >= 0 && inicio - finAnterior < 60_000) {
      anterior.fin = segmento.fin;
    } else {
      continuos.push({ inicio: segmento.inicio, fin: segmento.fin });
    }
  }

  const turnoDisponible = registro.hora_fin && !registro.libre;
  const finTurno = turnoDisponible && !registro.horas_extra
    ? fechaHoraTurno(fecha, registro.hora_fin)
    : null;
  const inicioTurno = turnoDisponible
    ? fechaHoraTurno(fecha, registro.hora_inicio)
    : null;
  const finTurnoProgramado = turnoDisponible
    ? fechaHoraTurno(fecha, registro.hora_fin)
    : null;
  const inicioAlmuerzo = turnoDisponible && registro.hora_almuerzo_inicio && registro.hora_almuerzo_fin
    ? fechaHoraTurno(fecha, registro.hora_almuerzo_inicio)
    : null;
  const finAlmuerzo = turnoDisponible && registro.hora_almuerzo_inicio && registro.hora_almuerzo_fin
    ? fechaHoraTurno(fecha, registro.hora_almuerzo_fin)
    : null;
  const inicioAlmuerzoMs = inicioAlmuerzo && inicioTurno && finTurnoProgramado &&
    inicioAlmuerzo < finTurnoProgramado
    ? Math.max(inicioAlmuerzo.getTime(), inicioTurno.getTime())
    : null;
  const finAlmuerzoMs = finAlmuerzo && finTurnoProgramado && inicioAlmuerzoMs !== null
    ? Math.min(finAlmuerzo.getTime(), finTurnoProgramado.getTime())
    : null;

  const horasConectadas = continuos.reduce((total, segmento) => {
    const inicio = new Date(segmento.inicio);
    const finSegmento = segmento.fin ? new Date(segmento.fin) : ahora;
    const fin = finTurno && !Number.isNaN(finTurno.getTime()) && finTurno < finSegmento
      ? finTurno
      : finSegmento;
    const milisegundos = fin.getTime() - inicio.getTime();
    const almuerzoConectado = inicioAlmuerzoMs !== null && finAlmuerzoMs !== null &&
      finAlmuerzoMs > inicioAlmuerzoMs
      ? Math.max(0, Math.min(fin.getTime(), finAlmuerzoMs) - Math.max(inicio.getTime(), inicioAlmuerzoMs))
      : 0;
    return total + Math.max(milisegundos - almuerzoConectado, 0) / 3_600_000;
  }, 0);

  const horasEfectivas = registro.horas_ajustadas == null
    ? horasConectadas
    : Math.min(Math.max(0, Number(registro.horas_ajustadas)), horasConectadas);
  return Math.max(0, horasEfectivas);
};

const redondear = (numero, decimales = 6) => {
  const factor = 10 ** decimales;
  return Math.round((numero + Number.EPSILON) * factor) / factor;
};

const mapPago = (
  pago,
  movimiento,
  repetido = false,
  saldoPendiente = Number(pago.saldo_pendiente ?? 0),
) => ({
  pago: {
    id: pago.id,
    empleadoId: pago.empleado_id,
    fecha: new Date(pago.fecha).toISOString(),
    monto: Number(pago.monto),
    horas: Number(pago.horas),
    registrosIds: parsearJSON(pago.registros_ids, []),
    fechasPagadas: parsearJSON(pago.fechas_pagadas, []),
    tipo: pago.tipo,
  },
  movimiento: movimiento
    ? {
        id: movimiento.id,
        tipo: movimiento.tipo,
        monto: Number(movimiento.monto),
        concepto: movimiento.concepto,
        turnoId: movimiento.turno_id,
        numeroCaja: Number(movimiento.numero_caja),
        usuario: movimiento.usuario,
        creadoAt: new Date(movimiento.creado_at).toISOString(),
      }
    : null,
  repetido,
  saldoPendiente: Number(saldoPendiente),
});

const obtenerPagoExistente = async (conexion, solicitudId, bloquear = false) => {
  const [rows] = await conexion.query(
    `SELECT p.*, m.id AS movimiento_id, m.tipo AS movimiento_tipo,
            m.monto AS movimiento_monto, m.concepto AS movimiento_concepto,
            m.turno_id AS movimiento_turno_id, m.numero_caja AS movimiento_numero_caja,
            m.usuario AS movimiento_usuario, m.creado_at AS movimiento_creado_at
     FROM horarios_pagos p
     LEFT JOIN movimientos_caja m ON m.id = p.movimiento_id
     WHERE p.solicitud_id = ? LIMIT 1${bloquear ? " FOR UPDATE" : ""}`,
    [solicitudId],
  );
  if (!rows.length) return null;
  const row = rows[0];
  return mapPago(
    row,
    row.movimiento_id
      ? {
          id: row.movimiento_id,
          tipo: row.movimiento_tipo,
          monto: row.movimiento_monto,
          concepto: row.movimiento_concepto,
          turno_id: row.movimiento_turno_id,
          numero_caja: row.movimiento_numero_caja,
          usuario: row.movimiento_usuario,
          creado_at: row.movimiento_creado_at,
        }
      : null,
    true,
    Number(row.saldo_pendiente ?? 0),
  );
};

const registrarPagoNomina = async ({
  solicitudId,
  empleadoId,
  tipo,
  monto,
  usuario,
  ahora = new Date(),
}) => {
  if (typeof solicitudId !== "string" || !solicitudId.trim() || solicitudId.length > 36) {
    throw new AppError("solicitudId es obligatorio y debe tener hasta 36 caracteres.", 400);
  }
  if (typeof empleadoId !== "string" || !empleadoId.trim()) {
    throw new AppError("empleadoId es obligatorio.", 400);
  }
  if (!["nomina", "adelanto"].includes(tipo)) {
    throw new AppError("tipo debe ser 'nomina' o 'adelanto'.", 400);
  }

  const conexion = await pool.getConnection();
  try {
    if (tipo === "nomina") await crearTablaProgramacionPago(conexion);
    await conexion.beginTransaction();
    const existenteAntesDeBloquear = await obtenerPagoExistente(conexion, solicitudId);
    if (existenteAntesDeBloquear) {
      await conexion.commit();
      return existenteAntesDeBloquear;
    }

    const [[turno]] = await conexion.query(
      "SELECT turno_id, numero_caja, abierto FROM turno_caja_actual WHERE id = 1 FOR UPDATE",
    );
    if (!turno || !turno.abierto || !turno.turno_id) {
      throw new AppError(ERROR_SIN_TURNO, 409);
    }

    const existenteTrasBloquear = await obtenerPagoExistente(
      conexion,
      solicitudId,
      true,
    );
    if (existenteTrasBloquear) {
      await conexion.commit();
      return existenteTrasBloquear;
    }

    const [[empleado]] = await conexion.query(
      "SELECT nombre FROM usuarios_equipo WHERE id = ? LIMIT 1",
      [empleadoId],
    );
    const empleadoNombre = String(empleado?.nombre ?? "").trim();
    if (!empleadoNombre) {
      throw new AppError("No se encontró el nombre del empleado para registrar el gasto de nómina.", 404);
    }

    let programacion;
    if (tipo === "nomina") {
      const [[programacionRow]] = await conexion.query(
        `SELECT frecuencia, dia_semana, dia_mes
         FROM horarios_programacion_pago WHERE empleado_id = ? FOR UPDATE`,
        [empleadoId],
      );
      if (!programacionRow) {
        throw new AppError("Configura la programación de pago de este empleado antes de pagar su nómina.", 409);
      }
      programacion = {
        frecuencia: programacionRow.frecuencia,
        diaSemana: programacionRow.dia_semana == null ? undefined : Number(programacionRow.dia_semana),
        diaMes: programacionRow.dia_mes == null ? undefined : Number(programacionRow.dia_mes),
      };
      const fechaActual = fechaNegocio(ahora);
      if (!fechaDePago(programacion, fechaActual)) {
        throw new AppError("Hoy no corresponde el pago regular programado para este empleado.", 409);
      }
      const [pagosPeriodo] = await conexion.query(
        `SELECT id FROM horarios_pagos
         WHERE empleado_id = ? AND tipo = 'nomina' AND periodo_clave = ?
         LIMIT 1 FOR UPDATE`,
        [empleadoId, fechaActual],
      );
      if (pagosPeriodo.length) {
        throw new AppError("El pago regular de este empleado ya fue registrado para hoy.", 409);
      }
    }

    const [[pagoHora]] = await conexion.query(
      "SELECT monto FROM horarios_pago_por_hora WHERE empleado_id = ? FOR UPDATE",
      [empleadoId],
    );
    const tarifa = Number(pagoHora?.monto ?? 0);
    if (!Number.isFinite(tarifa) || tarifa <= 0) {
      throw new AppError("Configura un pago por hora mayor que cero para este empleado.", 409);
    }

    const [registros] = await conexion.query(
      `SELECT r.*, t.hora_inicio, t.hora_fin, t.hora_almuerzo_inicio,
              t.hora_almuerzo_fin, t.libre, t.horas_extra
       FROM horarios_registros r
       LEFT JOIN horarios_turnos t
         ON t.empleado_id = r.empleado_id AND t.fecha = r.fecha
       WHERE r.empleado_id = ? AND r.pagado = 0
       ORDER BY r.fecha ASC, COALESCE(r.hora_entrada, r.creado_en) ASC, r.id ASC
       FOR UPDATE`,
      [empleadoId],
    );
    const pendientes = registros.map((registro) => {
      const horasEfectivas = calcularHorasRegistro(registro, ahora);
      const horasPagadas = Math.min(
        horasEfectivas,
        Math.max(0, Number(registro.horas_pagadas ?? 0)),
      );
      const horasPendientes = Math.max(0, horasEfectivas - horasPagadas);
      return {
        registro,
        horasEfectivas,
        horasPagadas,
        horasPendientes,
        centavosPendientes: Math.round(horasPendientes * tarifa * 100),
      };
    }).filter((item) => item.centavosPendientes > 0);
    const saldoDisponible = pendientes.reduce((total, item) => total + item.centavosPendientes, 0);
    if (saldoDisponible <= 0) {
      throw new AppError("No hay horas pendientes de pago para este empleado.", 409);
    }

    const centavosSolicitados = tipo === "nomina"
      ? saldoDisponible
      : Math.round(Number(monto) * 100);
    if (tipo === "adelanto" && (!Number.isFinite(centavosSolicitados) || centavosSolicitados <= 0)) {
      throw new AppError("monto debe ser mayor que cero para registrar un adelanto.", 400);
    }
    const centavosPagar = Math.min(centavosSolicitados, saldoDisponible);
    let centavosRestantes = centavosPagar;
    let horasPagadasTotal = 0;
    const registrosIds = [];
    const fechasPagadas = [];

    for (const item of pendientes) {
      if (centavosRestantes <= 0) break;
      const centavosDeRegistro = Math.min(
        centavosRestantes,
        item.centavosPendientes,
      );
      const horasAdicionales = centavosDeRegistro === item.centavosPendientes
        ? item.horasPendientes
        : (centavosDeRegistro / 100) / tarifa;
      const horasPagadas = Math.min(
        item.horasEfectivas,
        redondear(item.horasPagadas + horasAdicionales),
      );
      const pagado = horasPagadas + 0.0000005 >= item.horasEfectivas;
      await conexion.query(
        `UPDATE horarios_registros
         SET horas_pagadas = ?, pagado = ?
         WHERE id = ? AND empleado_id = ?`,
        [horasPagadas, pagado ? 1 : 0, item.registro.id, empleadoId],
      );
      horasPagadasTotal += horasPagadas - item.horasPagadas;
      centavosRestantes -= centavosDeRegistro;
      registrosIds.push(item.registro.id);
      fechasPagadas.push(fechaRegistro(item.registro.fecha));
    }

    const pagoId = randomUUID();
    const movimientoId = randomUUID();
    const fechaActual = fechaNegocio(ahora);
    const montoPagado = centavosPagar / 100;
    const concepto = `Tipo: Nómina - ${tipo === "nomina" ? "Pago regular" : "Adelanto"} de ${empleadoNombre}`;
    const usuarioLimpio = String(usuario || "").trim() || "Sistema de nómina";
    await conexion.query(
      `INSERT INTO movimientos_caja
        (id, tipo, monto, concepto, turno_id, numero_caja, usuario, comprobante_url)
       VALUES (?, 'gasto', ?, ?, ?, ?, ?, NULL)`,
      [
        movimientoId,
        montoPagado,
        concepto,
        turno.turno_id,
        turno.numero_caja,
        usuarioLimpio,
      ],
    );
    await conexion.query(
      `INSERT INTO horarios_pagos
        (id, empleado_id, fecha, monto, horas, registros_ids, fechas_pagadas,
         tipo, movimiento_id, solicitud_id, periodo_clave, saldo_pendiente)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        pagoId,
        empleadoId,
        ahora,
        montoPagado,
        redondear(horasPagadasTotal, 4),
        JSON.stringify(registrosIds),
        JSON.stringify([...new Set(fechasPagadas)]),
        tipo,
        movimientoId,
        solicitudId,
        tipo === "nomina" ? fechaActual : null,
        Number(((saldoDisponible - centavosPagar) / 100).toFixed(2)),
      ],
    );
    const pago = {
      id: pagoId,
      empleado_id: empleadoId,
      fecha: ahora,
      monto: montoPagado,
      horas: redondear(horasPagadasTotal, 4),
      registros_ids: JSON.stringify(registrosIds),
      fechas_pagadas: JSON.stringify([...new Set(fechasPagadas)]),
      tipo,
      saldo_pendiente: Number(((saldoDisponible - centavosPagar) / 100).toFixed(2)),
    };
    const movimiento = {
      id: movimientoId,
      tipo: "gasto",
      monto: montoPagado,
      concepto,
      turno_id: turno.turno_id,
      numero_caja: turno.numero_caja,
      usuario: usuarioLimpio,
      creado_at: ahora,
    };

    await conexion.commit();
    return mapPago(
      pago,
      movimiento,
      false,
      Number(((saldoDisponible - centavosPagar) / 100).toFixed(2)),
    );
  } catch (error) {
    await conexion.rollback();
    if (error?.code === "ER_DUP_ENTRY") {
      const existente = await obtenerPagoExistente(conexion, String(solicitudId));
      if (existente) return existente;
    }
    throw error;
  } finally {
    conexion.release();
  }
};

module.exports = {
  ERROR_SIN_TURNO,
  fechaNegocio,
  normalizarProgramacionPago,
  obtenerProgramacionPago,
  guardarProgramacionPago,
  fechaDePago,
  calcularHorasRegistro,
  registrarPagoNomina,
};
