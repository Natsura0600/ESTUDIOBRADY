// /api/cv — Recursos Humanos: postulaciones con CV adjunto.
//
//   POST   (público)  → guarda la postulación y el archivo en R2 (cv/…, privado)
//   GET    (panel)    → lista; con ?id= descarga el CV
//   PATCH  (panel)    → marcar leída / no leída
//   DELETE (panel)    → borra la postulación y su archivo
//
// Los CV nunca se sirven al público: /api/media solo entrega uploads/.

import { handler, send, readBody, query, httpError, clean, uid } from "./_lib/http.js";
import { requireAdmin } from "./_lib/auth.js";
import { getJSON, putJSON, getObject, putObject, deleteObject } from "./_lib/store.js";
import { getSite } from "./_lib/db.js";

const INDEX = "cv/index.json";
const MAX_BYTES = 3 * 1024 * 1024; // el límite de Vercel por pedido es 4,5 MB (en base64 ocupa ~4 MB)
const MAX_ITEMS = 300;
const TYPES = {
  "application/pdf": "pdf",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
};

const list = () => getJSON(INDEX, []);
const fileKey = (c) => `cv/${c.id}.${c.ext}`;

export default handler({
  POST: async (req, res) => {
    const b = await readBody(req);
    if (b.website) return send(res, 200, { ok: true }); // honeypot anti-spam
    // Anti-robots: nadie completa el formulario en menos de 2,5 s desde que abrió la página.
    if (!(Number(b.elapsed) >= 2500)) throw httpError(429, "Esperá unos segundos antes de enviar.");

    const name = clean(b.name, 80);
    const email = clean(b.email, 120);
    const phone = clean(b.phone, 40);
    if (name.length < 2) throw httpError(400, "Ingresá tu nombre y apellido.");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw httpError(400, "Ingresá un email válido.");

    const cfg = (await getSite()).careers || {};
    if (cfg.enabled === false) throw httpError(403, "En este momento no estamos recibiendo CV.");
    const areas = (cfg.areas || []).map((a) => String(a).trim()).filter(Boolean);
    const area = clean(b.area, 60);
    if (areas.length && !areas.includes(area)) throw httpError(400, "Elegí un área de la lista.");

    const f = b.file || {};
    const ext = TYPES[f.type];
    if (!ext) throw httpError(400, "Adjuntá tu CV en PDF o Word.");
    const buf = Buffer.from(String(f.data || ""), "base64");
    if (!buf.length) throw httpError(400, "El archivo está vacío.");
    if (buf.length > MAX_BYTES) throw httpError(413, "El CV supera los 3 MB. Probá exportarlo en PDF más liviano.");
    // Verificación mínima del contenido: PDF empieza con %PDF, DOCX es un ZIP (PK), DOC es OLE.
    const head = buf.subarray(0, 4).toString("hex");
    const okSig = { pdf: head.startsWith("25504446"), docx: head.startsWith("504b"), doc: head.startsWith("d0cf11e0") }[ext];
    if (!okSig) throw httpError(400, "El archivo no parece un PDF o Word válido.");

    const items = await list();
    if (items.filter((c) => !c.read).length >= 150) throw httpError(429, "Recibimos muchas postulaciones. Probá de nuevo en unos días.");

    const cv = {
      id: uid(10),
      name,
      email,
      phone,
      area,
      message: clean(b.message, 1500),
      fileName: clean(f.name, 120).replace(/[^\w.\- áéíóúñÁÉÍÓÚÑ()]/g, "_") || `cv.${ext}`,
      ext,
      contentType: f.type,
      size: buf.length,
      date: new Date().toISOString(),
      read: false,
    };
    await putObject(fileKey(cv), buf, cv.contentType);
    items.unshift(cv);
    // Si se supera el máximo, se descartan las más viejas junto con su archivo.
    const dropped = items.splice(MAX_ITEMS);
    await putJSON(INDEX, items);
    await Promise.all(dropped.map((c) => deleteObject(fileKey(c)).catch(() => {})));
    send(res, 200, { ok: true });
  },

  GET: async (req, res) => {
    requireAdmin(req);
    const { id } = query(req);
    const items = await list();
    if (!id) return send(res, 200, { cvs: items }, { "Cache-Control": "no-store" });

    const cv = items.find((c) => c.id === id);
    if (!cv) throw httpError(404, "Postulación no encontrada");
    const obj = await getObject(fileKey(cv));
    if (!obj) throw httpError(404, "El archivo ya no está disponible");
    res.statusCode = 200;
    res.setHeader("Content-Type", cv.contentType);
    res.setHeader("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(cv.fileName)}`);
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.end(obj.body);
  },

  PATCH: async (req, res) => {
    requireAdmin(req);
    const { id, read } = await readBody(req);
    const items = await list();
    const cv = items.find((c) => c.id === id);
    if (cv) cv.read = Boolean(read);
    await putJSON(INDEX, items);
    send(res, 200, { ok: true });
  },

  DELETE: async (req, res) => {
    requireAdmin(req);
    const { id } = query(req);
    const items = await list();
    const cv = items.find((c) => c.id === id);
    if (!cv) throw httpError(404, "Postulación no encontrada");
    await deleteObject(fileKey(cv)).catch(() => {});
    await putJSON(INDEX, items.filter((c) => c.id !== id));
    send(res, 200, { ok: true });
  },
});
