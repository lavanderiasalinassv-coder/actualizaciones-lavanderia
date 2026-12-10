const test = require("node:test");
const assert = require("node:assert/strict");

let turnoAbierto = true;
let programacion = null;
let registros = [];
let actualizaciones = [];
let movimientoInsertado = null;
let pagoInsertado = null;
let pagoExistente = null;
let pagoDelPeriodoExistente = false;
let existeTablaProgramacion = true;

const conexion = {
  beginTransaction: async () => {},
  commit: async () => {},
  rollback: async () => {},
  release: () => {},
  query: async (sql, parametros = []) => {
    if (sql.includes("CREATE TABLE IF NOT EXISTS horarios_programacion_pago")) {
      existeTablaProgramacion = true;
      return [{ affectedRows: 0 }];
    }
    if (sql.includes("WHERE p.solicitud_id = ?")) {
      return [pagoExistente ? [pagoExistente] : []];
    }
    if (sql.includes("FROM turno_caja_actual")) {
      return [turnoAbierto ? [{
        turno_id: "turno-abierto",
        numero_caja: 4,
        abierto: 1,
      }] : []];
    }
    if (sql.includes("FROM usuarios_equipo WHERE id = ?")) {
      return [[{ nombre: "Brayan" }]];
    }
    if (sql.includes("FROM horarios_programacion_pago")) {
      if (!existeTablaProgramacion) {
        throw Object.assign(new Error("Missing horarios_programacion_pago"), {
          code: "ER_NO_SUCH_TABLE",
        });
      }
      return [programacion ? [programacion] : []];
    }
    if (sql.includes("FROM horarios_pagos") && sql.includes("periodo_clave")) {
      return [pagoDelPeriodoExistente ? [{ id: "pago-anterior" }] : []];
    }
    if (sql.includes("FROM horarios_pago_por_hora")) {
      return [[{ monto: "20.00" }]];
    }
    if (sql.includes("FROM horarios_registros r")) return [registros];
    if (sql.includes("UPDATE horarios_registros")) {
      actualizaciones.push(parametros);
      return [{ affectedRows: 1 }];
    }
    if (sql.includes("INSERT INTO movimientos_caja")) {
      movimientoInsertado = parametros;
      pagoExistente = {
        ...(pagoExistente || {}),
        movimiento_id: parametros[0],
        movimiento_tipo: "gasto",
        movimiento_monto: parametros[1],
        movimiento_concepto: parametros[2],
        movimiento_turno_id: parametros[3],
        movimiento_numero_caja: parametros[4],
        movimiento_usuario: parametros[5],
        movimiento_creado_at: fechaPago,
      };
      return [{ affectedRows: 1 }];
    }
    if (sql.includes("INSERT INTO horarios_pagos")) {
      pagoInsertado = parametros;
      pagoExistente = {
        ...(pagoExistente || {}),
        id: parametros[0],
        empleado_id: parametros[1],
        fecha: parametros[2],
        monto: parametros[3],
        horas: parametros[4],
        registros_ids: parametros[5],
        fechas_pagadas: parametros[6],
        tipo: parametros[7],
        solicitud_id: parametros[9],
        saldo_pendiente: parametros[11],
      };
      return [{ affectedRows: 1 }];
    }
    throw new Error(`Consulta inesperada: ${sql}`);
  },
};

const dbPath = require.resolve("../database/MySQLConexion");
require.cache[dbPath] = {
  exports: { pool: { getConnection: async () => conexion } },
};

const {
  calcularHorasRegistro,
  fechaDePago,
  normalizarProgramacionPago,
  obtenerProgramacionPago,
  registrarPagoNomina,
} = require("../querys/nomina.query");

const fechaPago = new Date("2026-03-10T18:00:00.000Z");

const reiniciar = () => {
  turnoAbierto = true;
  programacion = null;
  registros = [
    {
      id: "registro-mas-antiguo",
      empleado_id: "empleado-1",
      fecha: "2026-03-01",
      hora_entrada: null,
      hora_salida: null,
      horas_pagadas: 0,
      pagado: 0,
      horas_ajustadas: null,
      segmentos: JSON.stringify([{
        inicio: "2026-03-01T15:00:00.000Z",
        fin: "2026-03-01T16:00:00.000Z",
      }]),
    },
    {
      id: "registro-siguiente",
      empleado_id: "empleado-1",
      fecha: "2026-03-02",
      hora_entrada: null,
      hora_salida: null,
      horas_pagadas: 0,
      pagado: 0,
      horas_ajustadas: null,
      segmentos: JSON.stringify([{
        inicio: "2026-03-02T15:00:00.000Z",
        fin: "2026-03-02T17:00:00.000Z",
      }]),
    },
  ];
  actualizaciones = [];
  movimientoInsertado = null;
  pagoInsertado = null;
  pagoExistente = null;
  pagoDelPeriodoExistente = false;
};

test("validates employee schedules and resolves payday date rules", () => {
  assert.deepEqual(normalizarProgramacionPago({
    "empleado-1": { frecuencia: "semanal", diaSemana: 2 },
    "empleado-2": { frecuencia: "quincenal" },
    "empleado-3": { frecuencia: "mensual", diaMes: 31 },
  }), {
    "empleado-1": { frecuencia: "semanal", diaSemana: 2 },
    "empleado-2": { frecuencia: "quincenal" },
    "empleado-3": { frecuencia: "mensual", diaMes: 31 },
  });
  assert.throws(
    () => normalizarProgramacionPago({
      "empleado-1": { frecuencia: "semanal", diaSemana: 7 },
    }),
    /entre 0 y 6/,
  );
  assert.equal(fechaDePago({ frecuencia: "quincenal" }, "2026-02-15"), true);
  assert.equal(fechaDePago({ frecuencia: "quincenal" }, "2026-02-28"), true);
  assert.equal(fechaDePago({ frecuencia: "quincenal" }, "2026-02-27"), false);
  assert.equal(fechaDePago({ frecuencia: "mensual", diaMes: 31 }, "2026-02-28"), true);
  assert.equal(fechaDePago({ frecuencia: "mensual", diaMes: 29 }, "2026-02-28"), true);
});

test("calculates schedule-adjusted hours and deducts connected lunch time", () => {
  const horas = calcularHorasRegistro({
    fecha: "2026-03-01",
    hora_inicio: "08:00",
    hora_fin: "12:00",
    hora_almuerzo_inicio: "09:00",
    hora_almuerzo_fin: "10:00",
    libre: 0,
    horas_extra: 0,
    segmentos: JSON.stringify([{
      inicio: "2026-03-01T14:00:00.000Z",
      fin: "2026-03-01T18:00:00.000Z",
    }]),
  }, fechaPago);
  assert.equal(horas, 3);
});

test("records an advance atomically and allocates partial hours oldest-first", async () => {
  reiniciar();
  const resultado = await registrarPagoNomina({
    solicitudId: "solicitud-adelanto-1",
    empleadoId: "empleado-1",
    tipo: "adelanto",
    monto: 30,
    usuario: "Administrador",
    ahora: fechaPago,
  });

  assert.equal(resultado.pago.tipo, "adelanto");
  assert.equal(resultado.pago.monto, 30);
  assert.equal(resultado.pago.horas, 1.5);
  assert.deepEqual(resultado.pago.registrosIds, [
    "registro-mas-antiguo",
    "registro-siguiente",
  ]);
  assert.equal(resultado.saldoPendiente, 30);
  assert.equal(actualizaciones.length, 2);
  assert.equal(actualizaciones[0][0], 1);
  assert.equal(actualizaciones[0][1], 1);
  assert.equal(actualizaciones[1][0], 0.5);
  assert.equal(actualizaciones[1][1], 0);
  assert.equal(movimientoInsertado[1], 30);
  assert.match(movimientoInsertado[2], /^Tipo: Nómina - Adelanto/);
  assert.match(movimientoInsertado[2], /de Brayan$/);
  assert.doesNotMatch(movimientoInsertado[2], /empleado-1/);
  assert.equal(movimientoInsertado[3], "turno-abierto");
  assert.equal(pagoInsertado[7], "adelanto");
  assert.equal(pagoInsertado[9], "solicitud-adelanto-1");

  turnoAbierto = false;
  const repetido = await registrarPagoNomina({
    solicitudId: "solicitud-adelanto-1",
    empleadoId: "empleado-1",
    tipo: "adelanto",
    monto: 30,
    ahora: fechaPago,
  });
  assert.equal(repetido.repetido, true);
  assert.equal(repetido.pago.id, resultado.pago.id);
  assert.equal(repetido.saldoPendiente, 30);
});

test("requires an open cash shift with the exact reported-payout error", async () => {
  reiniciar();
  turnoAbierto = false;
  await assert.rejects(
    registrarPagoNomina({
      solicitudId: "solicitud-sin-turno",
      empleadoId: "empleado-1",
      tipo: "adelanto",
      monto: 10,
      ahora: fechaPago,
    }),
    { message: "Se necesita un turno abierto para poder Reportar el pago" },
  );
  assert.equal(movimientoInsertado, null);
  assert.equal(pagoInsertado, null);
});

test("caps an advance at the employee's total accrued unpaid balance", async () => {
  reiniciar();
  const resultado = await registrarPagoNomina({
    solicitudId: "solicitud-adelanto-capado",
    empleadoId: "empleado-1",
    tipo: "adelanto",
    monto: 100,
    ahora: fechaPago,
  });
  assert.equal(resultado.pago.monto, 60);
  assert.equal(resultado.saldoPendiente, 0);
  assert.deepEqual(actualizaciones.map((actualizacion) => actualizacion[1]), [
    1,
    1,
  ]);
});

test("blocks a regular payout until its employee schedule is configured", async () => {
  reiniciar();
  await assert.rejects(
    registrarPagoNomina({
      solicitudId: "solicitud-nomina-sin-programacion",
      empleadoId: "empleado-1",
      tipo: "nomina",
      ahora: fechaPago,
    }),
    /Configura la programación de pago/,
  );
  assert.equal(movimientoInsertado, null);
  assert.equal(pagoInsertado, null);
});

test("pays regular payroll only on schedule and rejects a second payment that day", async () => {
  reiniciar();
  programacion = {
    frecuencia: "mensual",
    dia_semana: null,
    dia_mes: 10,
  };
  const resultado = await registrarPagoNomina({
    solicitudId: "solicitud-nomina-1",
    empleadoId: "empleado-1",
    tipo: "nomina",
    ahora: fechaPago,
  });
  assert.equal(resultado.pago.tipo, "nomina");
  assert.equal(resultado.pago.monto, 60);
  assert.equal(resultado.saldoPendiente, 0);
  assert.match(movimientoInsertado[2], /de Brayan$/);
  assert.equal(pagoInsertado[10], "2026-03-10");

  reiniciar();
  programacion = {
    frecuencia: "mensual",
    dia_semana: null,
    dia_mes: 10,
  };
  pagoDelPeriodoExistente = true;
  await assert.rejects(
    registrarPagoNomina({
      solicitudId: "solicitud-nomina-otra",
      empleadoId: "empleado-1",
      tipo: "nomina",
      ahora: fechaPago,
    }),
    /ya fue registrado para hoy/,
  );
  assert.equal(movimientoInsertado, null);
});

test("creates the missing payroll schedule table before loading the state", async () => {
  existeTablaProgramacion = false;
  programacion = null;

  assert.deepEqual(await obtenerProgramacionPago(conexion), {});
  assert.equal(existeTablaProgramacion, true);
});
