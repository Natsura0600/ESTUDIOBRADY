// Importación de las novedades del sitio anterior (WordPress en estudiobrady.com).
//
// El sitio viejo tiene el certificado SSL vencido y limita mucho los pedidos
// (responde 429 con Retry-After de hasta 1 hora). Por eso:
//   - se acepta el certificado vencido SOLO para ese dominio,
//   - se trae de a 100 notas por pedido (unos 5 pedidos para todo el archivo),
//   - el progreso queda guardado en R2 y se puede retomar en cualquier momento.

import https from "node:https";
import http from "node:http";
import { getJSON, putJSON, putObject } from "./store.js";
import { slugify } from "./http.js";

// WP_IMPORT_BASE solo existe para probar en la computadora con un WordPress simulado.
const BASE = (!process.env.VERCEL && process.env.WP_IMPORT_BASE) || "https://estudiobrady.com";
export const WP_HOSTS = ["estudiobrady.com", "www.estudiobrady.com", new URL(BASE).hostname];
export const WP_API = `${BASE}/wp-json/wp/v2`;
export const STATE_KEY = "import/wp-state.json";
const UA = "Mozilla/5.0 (compatible; EstudioBradyImporter/1.0; +https://estudiobrady.vercel.app)";
const insecureAgent = new https.Agent({ rejectUnauthorized: false, keepAlive: false });

export const loadState = () => getJSON(STATE_KEY, () => ({ nextPage: 1, totalPages: null, total: null, imported: 0, done: false, retryAt: 0, log: [] }));
export const saveState = (s) => putJSON(STATE_KEY, s);

export class RateLimited extends Error {
  constructor(seconds) { super(`El sitio anterior pidió esperar ${Math.round(seconds / 60)} min.`); this.retryAfter = seconds; }
}

// GET a un recurso del sitio viejo, tolerando su certificado vencido.
export function wpGet(url, { binary = false, timeout = 60000, maxBytes = 8 * 1024 * 1024 } = {}) {
  const u = new URL(url);
  if (!WP_HOSTS.includes(u.hostname)) return Promise.reject(new Error("Dominio no permitido para importar"));
  const lib = u.protocol === "http:" ? http : https;
  return new Promise((resolve, reject) => {
    const req = lib.get(u, { agent: u.protocol === "https:" ? insecureAgent : undefined, headers: { "User-Agent": UA, Accept: binary ? "image/*,*/*" : "application/json" }, timeout }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        return resolve(wpGet(new URL(res.headers.location, u).href, { binary, timeout, maxBytes }));
      }
      if (res.statusCode === 429 || res.statusCode === 503) {
        res.resume();
        return reject(new RateLimited(Math.min(Number(res.headers["retry-after"]) || 600, 3 * 3600)));
      }
      const chunks = [];
      let size = 0;
      res.on("data", (c) => { size += c.length; if (size > maxBytes) { req.destroy(new Error("Archivo demasiado grande")); } else chunks.push(c); });
      res.on("end", () => {
        const body = Buffer.concat(chunks);
        if (res.statusCode !== 200) return reject(new Error(`El sitio anterior respondió ${res.statusCode}`));
        resolve({ body: binary ? body : body.toString("utf8"), headers: res.headers });
      });
      res.on("error", reject);
    });
    req.on("timeout", () => req.destroy(new Error("El sitio anterior tardó demasiado en responder")));
    req.on("error", reject);
  });
}

// ---------------------------------------------------------------- HTML → texto del sitio
const NAMED = { nbsp: " ", amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", laquo: "«", raquo: "»", ndash: "–", mdash: "—", hellip: "…", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", bull: "•", middot: "·", deg: "°", ordm: "º", ordf: "ª", euro: "€", iexcl: "¡", iquest: "¿", aacute: "á", eacute: "é", iacute: "í", oacute: "ó", uacute: "ú", Aacute: "Á", Eacute: "É", Iacute: "Í", Oacute: "Ó", Uacute: "Ú", ntilde: "ñ", Ntilde: "Ñ", uuml: "ü", Uuml: "Ü", copy: "©", reg: "®", times: "×", percnt: "%" };
export const decode = (s) =>
  String(s || "")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n) => (n in NAMED ? NAMED[n] : m));

const stripTags = (s) => decode(String(s || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

export function htmlToMd(html) {
  let s = String(html || "");
  s = s.replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|iframe|noscript|form|button)[\s\S]*?<\/\1>/gi, "")
    .replace(/\[\/?(vc_|et_pb_|fusion_|wpex|caption|gallery|embed|av_)[a-z_]*[^\]]*\]/gi, ""); // shortcodes de maquetadores que hayan quedado sin procesar
  // Imágenes
  s = s.replace(/<img\b[^>]*>/gi, (tag) => {
    const src = (tag.match(/\ssrc=["']([^"']+)["']/i) || [])[1];
    const alt = (tag.match(/\salt=["']([^"']*)["']/i) || [])[1] || "";
    return src ? `\n\n![${decode(alt).replace(/[[\]]/g, "")}](${src.replace(/\s/g, "%20")})\n\n` : "";
  });
  // Enlaces
  s = s.replace(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_, href, inner) => {
    const text = stripTags(inner);
    if (!text) return inner;
    if (!/^(https?:|mailto:|\/)/i.test(href)) return text;
    return `[${text.replace(/[[\]]/g, "")}](${href.replace(/\s/g, "%20")})`;
  });
  // Énfasis
  s = s.replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_, t, inner) => (stripTags(inner) ? `**${inner.trim()}**` : inner))
    .replace(/<(em|i)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_, t, inner) => (stripTags(inner) ? `*${inner.trim()}*` : inner));
  // Títulos
  s = s.replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (_, n, inner) => `\n\n${Number(n) <= 2 ? "##" : "###"} ${stripTags(inner.replace(/\*\*/g, ""))}\n\n`);
  // Listas (las anidadas se aplanan)
  s = s.replace(/<(ul|ol)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_, kind, inner) => {
    let i = 0;
    const items = [...inner.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].map((m) => {
      const t = m[1].replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, " ");
      return `${kind.toLowerCase() === "ol" ? `${++i}.` : "-"} ${decode(t).replace(/\s+/g, " ").trim()}`;
    }).filter((l) => l.replace(/^(-|\d+\.)\s*/, ""));
    return `\n\n${items.join("\n")}\n\n`;
  });
  // Tablas → una línea por fila
  s = s.replace(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi, (_, row) => {
    const cells = [...row.matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((m) => stripTags(m[1])).filter(Boolean);
    return cells.length ? `- ${cells.join(" · ")}\n` : "";
  });
  s = s.replace(/<table\b[^>]*>/gi, "\n\n").replace(/<\/?(tbody|thead|tfoot)\b[^>]*>/gi, "");
  // Citas y separadores
  s = s.replace(/<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>/gi, (_, inner) => `\n\n> ${stripTags(inner.replace(/<br\s*\/?>/gi, " "))}\n\n`)
    .replace(/<hr\b[^>]*>/gi, "\n\n---\n\n");
  // Párrafos y saltos
  s = s.replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|section|article|figure|figcaption|table)>/gi, "\n\n").replace(/<[^>]+>/g, "");
  s = decode(s)
    .replace(/ /g, " ")
    .split("\n").map((l) => l.replace(/[ \t]+/g, " ").trim()).join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/\*\*\s*\*\*/g, "")
    .trim();
  // El sitio viejo usa párrafos en negrita como subtítulos: se convierten en subtítulos reales.
  s = s.replace(/^\*\*([^*\n]{3,140})\*\*$/gm, (_, t) => `### ${t.trim()}`);
  return s;
}

// ---------------------------------------------------------------- categorías
// El sitio viejo usa casi siempre "Novedades"; se asigna la categoría del sitio
// nuevo según el tema de la nota (primero el título, después el resumen).
const RULES = [
  ["Vencimientos", /vencimiento|calendario (fiscal|impositivo)|agenda (fiscal|impositiva)|pr[óo]rroga/i],
  ["Monotributo", /monotribut|r[ée]gimen simplificado/i],
  ["Laboral y sueldos", /sueldo|salari|laboral|emplead|aguinaldo|\bsac\b|\bart\b|paritari|convenio colectivo|cargas sociales|jubilaci|previsional|anses|vacaciones|indemniz|trabajador|f\.?\s?931|registraci[óo]n laboral/i],
  ["Sociedades", /sociedad|\bs\.?a\.?s\b|\bigj\b|\bdppj\b|estatuto|asamblea|accionista|estados contables|balance|beneficiario final/i],
  ["Impuestos", /impuest|\barca\b|\bafip\b|\biva\b|ganancias|bienes personales|ingresos brutos|\barba\b|\bagip\b|percepci|retenci|blanqueo|tribut|fiscal|factura|multa|moratoria|plan de pagos|d[ée]bitos y cr[ée]ditos|sellos/i],
];
export function pickCategory(title, excerpt, wpTerms = []) {
  for (const t of wpTerms) {
    const name = String(t).toLowerCase();
    for (const [cat] of RULES) if (name.includes(cat.toLowerCase().split(" ")[0])) return cat;
  }
  for (const text of [title, excerpt]) for (const [cat, re] of RULES) if (re.test(text || "")) return cat;
  return "Actualidad";
}

// ---------------------------------------------------------------- nota de WordPress → nota del sitio
export function wpToPost(x, existingSlugs) {
  const title = stripTags(x.title?.rendered) || "Sin título";
  const excerptRaw = stripTags(x.excerpt?.rendered).replace(/\s*(\[(…|&hellip;|\.\.\.)\]|Leer m[áa]s.*)$/i, "").trim();
  const body = htmlToMd(x.content?.rendered);
  const full = excerptRaw || stripTags(x.content?.rendered);
  const excerpt = full.length > 280 ? full.slice(0, 280).replace(/\s+\S*$/, "") + "…" : full;
  const fm = x._embedded?.["wp:featuredmedia"]?.[0];
  const terms = (x._embedded?.["wp:term"] || []).flat().filter((t) => t?.taxonomy === "category").map((t) => decode(t.name));
  let slug = slugify(x.slug ? decode(decodeURIComponent(x.slug)) : title) || `nota-${x.id}`;
  if (existingSlugs.has(slug)) slug = `${slug}-${x.id}`;
  // WordPress guarda la fecha local (Argentina, UTC-3) sin zona horaria.
  const date = x.date_gmt ? new Date(x.date_gmt + "Z").toISOString() : new Date(String(x.date) + "-03:00").toISOString();
  return {
    id: `wp${x.id}`,
    slug,
    title,
    category: pickCategory(title, excerptRaw, terms),
    author: "Estudio Brady",
    date,
    cover: fm?.source_url && fm.media_type !== "file" ? fm.source_url : "",
    pinned: false,
    published: true,
    excerpt,
    body,
    comments: [],
    source: { wpId: x.id, link: x.link || "" },
  };
}

// ---------------------------------------------------------------- imágenes
export const isOldSiteUrl = (u) => {
  try { return WP_HOSTS.includes(new URL(u).hostname); } catch { return false; }
};
const EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };

async function compress(buf) {
  try {
    const { default: sharp } = await import("sharp");
    return await sharp(buf, { failOn: "none" }).rotate().resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
  } catch (e) {
    console.error("No se pudo comprimir la imagen:", e.message);
    return null;
  }
}

// Copia una imagen del sitio viejo a R2 y devuelve la URL nueva (/api/media?k=…).
export async function copyImage(url, prefix) {
  const { body, headers } = await wpGet(url, { binary: true, timeout: 45000 });
  const type = String(headers["content-type"] || "").split(";")[0].trim();
  const ext = EXT[type] || (url.match(/\.(jpe?g|png|webp|gif)(\?|$)/i)?.[1] || "").toLowerCase().replace("jpeg", "jpg");
  if (!ext) throw new Error("No es una imagen");
  const name = (url.split("/").pop() || "img").split("?")[0].replace(/\.[a-z]+$/i, "").replace(/[^\w-]+/g, "-").slice(0, 60);
  // Las imágenes del sitio viejo pesan hasta 600 KB: se achican a 1600 px de ancho y se pasan a WebP.
  // Si algo falla al comprimir, se guarda la original (mejor pesada que perdida).
  const small = ext === "gif" ? null : await compress(body);
  const out = small && small.length < body.length ? { buf: small, ext: "webp", type: "image/webp" } : { buf: body, ext, type: type || `image/${ext === "jpg" ? "jpeg" : ext}` };
  const key = `uploads/${prefix}-${name}.${out.ext}`;
  await putObject(key, out.buf, out.type);
  return `/api/media?k=${encodeURIComponent(key)}`;
}
