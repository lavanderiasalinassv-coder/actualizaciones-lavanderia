const MODELO_IMAGEN_PREDETERMINADO = "gemini-nano-banana-2.1";
const MAX_PROMPT = 2000;
const MAX_IMAGEN_GENERADA = 8 * 1024 * 1024;

const generarImagen = async (req, res) => {
  const prompt = String(req.body?.prompt || "").trim();
  if (!prompt) {
    return res.status(400).json({ error: "Describe la imagen que quieres crear." });
  }
  if (prompt.length > MAX_PROMPT) {
    return res.status(400).json({ error: "La descripción de la imagen es demasiado larga." });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(503).json({ error: "La generación de imágenes no está configurada en el servidor." });
  }

  const controlador = new AbortController();
  const timeout = setTimeout(() => controlador.abort(), 120000);
  try {
    const respuesta = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/interactions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
          "Api-Revision": "2026-05-20",
        },
        signal: controlador.signal,
        body: JSON.stringify({
          model: process.env.GEMINI_IMAGE_MODEL || MODELO_IMAGEN_PREDETERMINADO,
          input: [{ type: "text", text: prompt }],
        }),
      },
    );
    const datos = await respuesta.json();
    if (!respuesta.ok) {
      console.error(
        "Gemini rechazó la generación de imagen:",
        datos?.error?.message || respuesta.status,
      );
      return res.status(respuesta.status === 429 ? 503 : 502).json({
        error: datos?.error?.message || "No se pudo generar la imagen. Inténtalo de nuevo.",
      });
    }

    const imagenDirecta = datos?.output_image;
    const imagen =
      typeof imagenDirecta?.data === "string"
        ? imagenDirecta
        : [...(Array.isArray(datos?.output) ? datos.output : [])]
            .reverse()
            .find((item) => item?.type === "image" && typeof item.data === "string");
    const mimeType = imagen?.mime_type || imagen?.mimeType || "image/png";
    const data = imagen?.data;
    if (
      !["image/png", "image/jpeg", "image/webp"].includes(mimeType) ||
      typeof data !== "string" ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(data)
    ) {
      return res.status(502).json({
        error: "El modelo no devolvió una imagen. Prueba con otra descripción.",
      });
    }

    const buffer = Buffer.from(data, "base64");
    if (!buffer.length || buffer.length > MAX_IMAGEN_GENERADA) {
      return res.status(502).json({
        error: "La imagen generada no tiene un tamaño válido.",
      });
    }
    res.setHeader("Content-Type", mimeType);
    res.setHeader("Cache-Control", "no-store");
    return res.send(buffer);
  } catch (error) {
    if (error?.name === "AbortError") {
      return res.status(504).json({ error: "La generación tardó demasiado. Inténtalo de nuevo." });
    }
    console.error("No se pudo completar la generación de imagen:", error.message);
    return res.status(502).json({ error: "No se pudo conectar con el servicio de imágenes." });
  } finally {
    clearTimeout(timeout);
  }
};

module.exports = { generarImagen };
