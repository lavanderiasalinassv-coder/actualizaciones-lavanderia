const test = require("node:test");
const assert = require("node:assert/strict");

const dbPath = require.resolve("../database/MySQLConexion");
require.cache[dbPath] = {
  exports: { pool: { query: async () => [[]] } },
};

const queryPath = require.resolve("../querys/apariencia.query");
const aparienciaQuery = require(queryPath);
const rutasPredeterminadas = aparienciaQuery.RUTAS_ACCESO_PRINCIPAL_PREDETERMINADAS;

require.cache[queryPath].exports = {
  ...aparienciaQuery,
  obtenerApariencia: async () => ({
    appShellImagen: "",
    loginImagen: "",
  }),
  guardarApariencia: async (cambios) => ({
    appShellImagen: "",
    loginImagen: "",
    ...cambios,
  }),
};

const { actualizarConfiguracion } = require("../controllers/apariencia.controller");

test("accepts the default principal access order, including tasks", async () => {
  assert.ok(rutasPredeterminadas.includes("/tabs/tareas"));

  const res = {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };

  await actualizarConfiguracion({
    body: {
      principalAccesosOrden: rutasPredeterminadas,
      principalPanelesInvertidos: false,
      fontFamily: "system",
      loginLayout: "classic",
      loginTheme: "nocturne",
      saliAssistantPosition: "right",
    },
  }, res);

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body.principalAccesosOrden, rutasPredeterminadas);
});
