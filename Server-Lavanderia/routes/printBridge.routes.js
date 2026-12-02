const express = require("express");
const crypto = require("crypto");
const { pool } = require("../database/MySQLConexion");

const router = express.Router();
let tablasListas = null;
const asegurarTablas = () => {
  if (!tablasListas) tablasListas = Promise.all([pool.query(`CREATE TABLE IF NOT EXISTS print_bridge_jobs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  station_id VARCHAR(80) NOT NULL,
  html MEDIUMTEXT NOT NULL,
  paper_width_mm DECIMAL(5,2) NOT NULL,
  status ENUM('pending','claimed','done','failed') NOT NULL DEFAULT 'pending',
  error_message VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  claimed_at TIMESTAMP NULL,
  completed_at TIMESTAMP NULL,
  INDEX idx_print_bridge_station_status (station_id, status, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`), pool.query(`CREATE TABLE IF NOT EXISTS print_bridge_stations (
  station_id VARCHAR(80) NOT NULL PRIMARY KEY,
  token_hash CHAR(64) NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)]).catch((error) => { tablasListas = null; throw error; });
  return tablasListas;
};

const tokenValido = async (req, stationId) => {
  const token = String(req.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token || !stationId) return false;
  const [rows] = await pool.execute("SELECT token_hash FROM print_bridge_stations WHERE station_id = ?", [stationId]);
  if (!rows.length) return false;
  const recibidoHash = crypto.createHash("sha256").update(token).digest("hex");
  const esperadoHash = String(rows[0].token_hash);
  return recibidoHash.length === esperadoHash.length && crypto.timingSafeEqual(Buffer.from(recibidoHash), Buffer.from(esperadoHash));
};

router.use(async (_req, _res, next) => {
  try { await asegurarTablas(); next(); } catch (error) { next(error); }
});

router.post("/station/register", async (req, res) => {
  const { stationId, token } = req.body || {};
  if (typeof stationId !== "string" || stationId.length < 8 || stationId.length > 80 || typeof token !== "string" || token.length < 32 || token.length > 200) {
    return res.status(400).json({ message: "Los datos de emparejamiento no son válidos." });
  }
  try {
    const hash = crypto.createHash("sha256").update(token).digest("hex");
    await pool.execute("INSERT IGNORE INTO print_bridge_stations (station_id, token_hash) VALUES (?, ?)", [stationId, hash]);
    const [rows] = await pool.execute("SELECT token_hash FROM print_bridge_stations WHERE station_id = ?", [stationId]);
    const guardado = String(rows[0]?.token_hash || "");
    if (guardado !== hash) return res.status(409).json({ message: "La estación ya está emparejada con otra clave." });
    return res.json({ ok: true });
  } catch (_error) { return res.status(500).json({ message: "No se pudo registrar esta PC." }); }
});

router.get("/station/:stationId/status", async (req, res) => {
  const stationId = String(req.params.stationId || "");
  if (!await tokenValido(req, stationId)) return res.status(401).json({ message: "No se encontró esa PC o la clave no coincide." });
  return res.json({ ok: true, stationId });
});

router.post("/jobs", async (req, res) => {
  const { stationId, html, paperWidthMm } = req.body || {};
  if (!await tokenValido(req, stationId)) return res.status(401).json({ message: "Puente de impresión no autorizado." });
  const width = Number(paperWidthMm);
  if (typeof stationId !== "string" || stationId.length < 8 || stationId.length > 80 || typeof html !== "string" || !html || html.length > 5_000_000 || !Number.isFinite(width) || width < 35 || width > 110) {
    return res.status(400).json({ message: "Los datos del trabajo de impresión no son válidos." });
  }
  try {
    const [result] = await pool.execute("INSERT INTO print_bridge_jobs (station_id, html, paper_width_mm) VALUES (?, ?, ?)", [stationId, html, width]);
    return res.status(201).json({ ok: true, jobId: String(result.insertId) });
  } catch (error) {
    console.error("No se pudo agregar el trabajo a la cola de impresión:", error.message);
    return res.status(500).json({ message: "No se pudo enviar el ticket a la PC." });
  }
});

router.get("/jobs/next/:stationId", async (req, res) => {
  const stationId = String(req.params.stationId || "");
  if (!await tokenValido(req, stationId)) return res.status(401).json({ message: "Puente de impresión no autorizado." });
  if (stationId.length < 8 || stationId.length > 80) return res.status(400).json({ message: "Estación no válida." });
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await connection.execute("UPDATE print_bridge_jobs SET status = 'pending', claimed_at = NULL WHERE station_id = ? AND status = 'claimed' AND claimed_at < DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 2 MINUTE)", [stationId]);
    const [jobs] = await connection.execute("SELECT id, html, paper_width_mm FROM print_bridge_jobs WHERE station_id = ? AND status = 'pending' ORDER BY id LIMIT 1 FOR UPDATE", [stationId]);
    if (!jobs.length) {
      await connection.commit();
      return res.json({ job: null });
    }
    const job = jobs[0];
    await connection.execute("UPDATE print_bridge_jobs SET status = 'claimed', claimed_at = CURRENT_TIMESTAMP WHERE id = ?", [job.id]);
    await connection.commit();
    return res.json({ job: { id: String(job.id), html: job.html, paperWidthMm: Number(job.paper_width_mm) } });
  } catch (error) {
    await connection.rollback().catch(() => {});
    return res.status(500).json({ message: "No se pudo consultar la cola de impresión." });
  } finally { connection.release(); }
});

router.post("/jobs/:id/complete", async (req, res) => {
  const { stationId, success, error } = req.body || {};
  if (!await tokenValido(req, stationId)) return res.status(401).json({ message: "Puente de impresión no autorizado." });
  const status = success ? "done" : "failed";
  try {
    const [result] = await pool.execute("UPDATE print_bridge_jobs SET status = ?, error_message = ?, completed_at = CURRENT_TIMESTAMP WHERE id = ? AND station_id = ? AND status = 'claimed'", [status, success ? null : String(error || "Error al imprimir").slice(0, 500), req.params.id, stationId]);
    if (!result.affectedRows) return res.status(404).json({ message: "El trabajo ya no está disponible." });
    return res.json({ ok: true });
  } catch (_error) { return res.status(500).json({ message: "No se pudo actualizar el trabajo." }); }
});

module.exports = router;
