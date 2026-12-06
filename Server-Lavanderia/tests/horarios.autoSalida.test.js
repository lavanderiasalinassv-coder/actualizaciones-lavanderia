const test = require("node:test");
const assert = require("node:assert/strict");

let registros;
let actualizacion;

const conexion = {
  beginTransaction: async () => {},
  commit: async () => {},
  rollback: async () => {},
  release: () => {},
  query: async (sql, parametros) => {
    if (sql.includes("FROM horarios_registros")) return [registros];
    if (sql.includes("UPDATE horarios_registros")) {
      actualizacion = parametros;
      return [{ affectedRows: 1 }];
    }
    throw new Error(`Consulta inesperada: ${sql}`);
  },
};

const pool = { getConnection: async () => conexion };
const dbPath = require.resolve("../database/MySQLConexion");
require.cache[dbPath] = { exports: { pool } };
const { cerrarAsistenciasFueraHorario } = require("../querys/horarios.query");

test("does not close a shift until one minute after its scheduled end", async () => {
  registros = [{
    id: "registro-1",
    fecha: "2026-02-20",
    hora_entrada: new Date("2026-02-20T15:00:00.000Z"),
    hora_fin: "17:00",
    segmentos: JSON.stringify([{ inicio: "2026-02-20T15:00:00.000Z", fin: null }]),
  }];
  actualizacion = undefined;

  const cerradas = await cerrarAsistenciasFueraHorario(
    new Date("2026-02-20T23:01:00.000Z"),
  );

  assert.equal(cerradas, 0);
  assert.equal(actualizacion, undefined);
});

test("closes the open segment at the scheduled end after the grace minute", async () => {
  registros = [{
    id: "registro-1",
    fecha: "2026-02-20",
    hora_entrada: new Date("2026-02-20T15:00:00.000Z"),
    hora_fin: "17:00",
    segmentos: JSON.stringify([{ inicio: "2026-02-20T15:00:00.000Z", fin: null }]),
  }];
  actualizacion = undefined;

  const cerradas = await cerrarAsistenciasFueraHorario(
    new Date("2026-02-20T23:01:01.000Z"),
  );

  assert.equal(cerradas, 1);
  assert.equal(actualizacion[0].toISOString(), "2026-02-20T23:00:00.000Z");
  assert.equal(actualizacion[2], "registro-1");
  assert.deepEqual(JSON.parse(actualizacion[1]), [{
    inicio: "2026-02-20T15:00:00.000Z",
    fin: "2026-02-20T23:00:00.000Z",
  }]);
});
