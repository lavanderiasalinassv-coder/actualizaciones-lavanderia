const test = require("node:test");
const assert = require("node:assert/strict");

const dbPath = require.resolve("../database/MySQLConexion");
require.cache[dbPath] = {
  exports: { pool: {} },
};

const { coincideClienteOrden } = require("../querys/lealtad.query.js");

test("vincula la tarjeta con la orden usando el correo y el id del cliente", () => {
  assert.equal(
    coincideClienteOrden(
      { correo: " Cliente@ejemplo.com " },
      {
        cliente_id: "cliente-123",
        cliente_id_verificado: "cliente-123",
        correo: "cliente@ejemplo.com",
      },
    ),
    true,
  );
});

test("rechaza la tarjeta cuando el id del cliente no coincide", () => {
  assert.equal(
    coincideClienteOrden(
      { correo: "cliente@ejemplo.com" },
      {
        cliente_id: "cliente-123",
        cliente_id_verificado: "cliente-456",
        correo: "cliente@ejemplo.com",
      },
    ),
    false,
  );
});

test("rechaza la tarjeta cuando el correo de la orden es diferente", () => {
  assert.equal(
    coincideClienteOrden(
      { correo: "otro@ejemplo.com" },
      {
        cliente_id: "cliente-123",
        cliente_id_verificado: "cliente-123",
        correo: "cliente@ejemplo.com",
      },
    ),
    false,
  );
});
