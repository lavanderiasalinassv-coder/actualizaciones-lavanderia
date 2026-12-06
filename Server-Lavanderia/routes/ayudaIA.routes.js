const { Router } = require("express");
const multer = require("multer");
const { responderAyuda } = require("../controllers/ayudaIA.controller");
const { generarImagen } = require("../controllers/imagenIA.controller");
const {
  obtenerConfiguracion,
  obtenerPredeterminados,
  actualizarConfiguracion,
} = require("../controllers/modelosIA.controller");

const router = Router();
const recibirAdjunto = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 5, fieldSize: 100000 },
}).single("archivo");

const validarAdjunto = (req, res, next) => {
  recibirAdjunto(req, res, (error) => {
    if (!error) return next();
    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({ error: "El archivo supera el límite de 5 MB." });
    }
    if (error instanceof multer.MulterError && error.code === "LIMIT_UNEXPECTED_FILE") {
      return res.status(400).json({ error: "Adjunta un solo archivo por mensaje." });
    }
    if (error instanceof multer.MulterError) {
      return res.status(400).json({ error: "No se pudo procesar el archivo adjunto." });
    }
    return next(error);
  });
};

router.post("/ayuda-ia", validarAdjunto, responderAyuda);
router.post("/ayuda-ia/imagen", generarImagen);

router.get("/configuracion-modelos", obtenerConfiguracion);
router.get("/configuracion-modelos/defaults", obtenerPredeterminados);
router.put("/configuracion-modelos", actualizarConfiguracion);

module.exports = router;
