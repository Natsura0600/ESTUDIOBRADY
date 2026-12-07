import { handler, send, readBody, query, httpError, siteBase } from "./_lib/http.js";
import { requireAdmin, isAdmin } from "./_lib/auth.js";
import { getSite, saveSite, getNotices, getIndex } from "./_lib/db.js";
import { CATEGORIES, defaultSite, defaultNotices, defaultPosts, postMeta } from "./_lib/defaults.js";

const today = () => new Date().toISOString().slice(0, 10);


export function visibleNotices(list) {
  const t = today();
  return list
    .filter((n) => n.active !== false && (!n.until || n.until >= t))
    .sort((a, b) => (b.pinned - a.pinned) || String(b.date).localeCompare(String(a.date)));
}

export function sortPosts(list) {
  return [...list].sort((a, b) => (b.pinned - a.pinned) || String(b.date).localeCompare(String(a.date)));
}

export default handler({
  // Todo lo que necesita el sitio público en una sola llamada.
  GET: async (req, res) => {
    const admin = isAdmin(req);
    let site, notices, index, storageError;
    try {
      [site, notices, index] = await Promise.all([getSite(), getNotices(), getIndex()]);
    } catch (e) {
      // El panel tiene que ver el error real (para no pisar datos con el contenido base).
      if (admin) throw e;
      // El público ve el contenido base aunque R2 falle.
      console.error("R2 no disponible, se usa el contenido base:", e?.name || e?.message);
      site = defaultSite(); notices = defaultNotices(); index = defaultPosts().map(postMeta);
      storageError = true;
    }
    const q = query(req);
    const fresh = q.fresh || admin || storageError;
    const published = sortPosts(index.filter((p) => p.published));

    // /sitemap.xml y /robots.txt (vercel.json los redirige acá): se arman solos con las notas publicadas.
    if (q.format === "sitemap" || q.format === "robots") {
      const base = siteBase(req);
      res.statusCode = 200;
      res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
      if (q.format === "robots") {
        res.setHeader("Content-Type", "text/plain; charset=utf-8");
        return res.end(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nAllow: /api/media\n\nSitemap: ${base}/sitemap.xml\n`);
      }
      const x = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
      const url = (loc, lastmod, prio) => `<url><loc>${x(loc)}</loc>${lastmod ? `<lastmod>${String(lastmod).slice(0, 10)}</lastmod>` : ""}<priority>${prio}</priority></url>`;
      const newest = published[0]?.date;
      const urls = [url(`${base}/`, newest, "1.0"), url(`${base}/foro`, newest, "0.8"),
        ...published.map((p) => url(`${base}/post?s=${encodeURIComponent(p.slug)}`, p.date, "0.6"))];
      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      return res.end(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`);
    }

    // Cada página pide solo las notas que muestra (?posts=3 en la portada, ?posts=0 en una nota)
    // y solo con los campos que usan las tarjetas.
    const limit = q.posts !== undefined && /^\d+$/.test(q.posts) ? Number(q.posts) : Infinity;
    const card = ({ id, slug, title, category, author, date, cover, pinned, excerpt, commentCount }) =>
      ({ id, slug, title, category, author, date, cover, pinned, excerpt, commentCount });
    send(
      res,
      200,
      {
        site,
        notices: visibleNotices(notices),
        posts: published.slice(0, limit).map(card),
        total: published.length,
        categories: CATEGORIES,
      },
      { "Cache-Control": fresh ? "no-store" : "public, s-maxage=10, stale-while-revalidate=60" }
    );
  },
  PUT: async (req, res) => {
    requireAdmin(req);
    const body = await readBody(req);
    if (!body || typeof body !== "object" || !body.brand) throw httpError(400, "Datos inválidos");
    const json = JSON.stringify(body);
    if (json.length > 400_000) throw httpError(413, "El contenido es demasiado grande");
    await saveSite(body);
    send(res, 200, { ok: true });
  },
});
