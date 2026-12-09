const test = require("node:test");
const assert = require("node:assert/strict");

const consultas = [];
const conexion = {
  beginTransaction: async () => {},
  commit: async () => {},
  rollback: async () => {},
  release: () => {},
  query: async (sql, parametros) => {
    consultas.push({ sql, parametros });
    return [[]];
  },
};

const dbPath = require.resolve("../database/MySQLConexion");
require.cache[dbPath] = {
  exports: {
    pool: {
      getConnection: async () => conexion,
    },
  },
};

const {
  reemplazarRegistros,
  reemplazarNotificaciones,
} = require("../querys/horarios.query");

test("guarda registros por lotes de hasta 100 filas", async () => {
  consultas.length = 0;
  const registros = Array.from({ length: 205 }, (_, indice) => ({
    id: `registro-${indice}`,
    empleadoId: "empleado-1",
    fecha: "2026-12-01",
    horaEntrada: null,
    horaSalida: null,
    pagado: false,
    salidaAutomatica: false,
    segmentos: [],
  }));

  await reemplazarRegistros(registros);

  const inserciones = consultas.filter(({ sql }) =>
    sql.includes("INSERT INTO horarios_registros"),
  );
  assert.deepEqual(inserciones.map(({ parametros }) => parametros[0].length), [
    100,
    100,
    5,
  ]);
  assert.equal(inserciones[0].parametros[0][0][0], "registro-0");
  assert.equal(inserciones[2].parametros[0][4][0], "registro-204");
});

test("guarda notificaciones por lotes de hasta 100 filas", async () => {
  consultas.length = 0;
  const notificaciones = Array.from({ length: 101 }, (_, indice) => ({
    id: `notificacion-${indice}`,
    destinatario: "administrador",
    empleadoId: "empleado-1",
    empleadoNombre: "Empleado",
    tipo: "pausa",
    fecha: "2026-12-01",
    hora: "2026-12-01T18:00:00.000Z",
    mensaje: "Pausa registrada",
    programada: true,
    leida: false,
    creadaAt: "2026-12-01T18:00:00.000Z",
  }));

  await reemplazarNotificaciones(notificaciones);

  const inserciones = consultas.filter(({ sql }) =>
    sql.includes("INSERT INTO horarios_notificaciones"),
  );
  assert.deepEqual(inserciones.map(({ parametros }) => parametros[0].length), [
    100,
    1,
  ]);
  assert.equal(inserciones[1].parametros[0][0][0], "notificacion-100");
  assert.equal(inserciones[1].parametros[0][0][9], 1);
});
