import fs from "node:fs/promises";
import path from "node:path";
import { handler, send, readBody, query, httpError, clean, uid, slugify, siteBase } from "./_lib/http.js";
import { requireAdmin, isAdmin } from "./_lib/auth.js";
import { getIndex, getPostById, getPostBySlug, getSite, savePost, removePostFromIndex, KEYS } from "./_lib/db.js";
import { deleteObject } from "./_lib/store.js";
import { CATEGORIES, defaultPosts, postMeta } from "./_lib/defaults.js";

// /post?s=… (vercel.json lo manda acá): devuelve post.html con el título, el resumen y la
// imagen de la nota ya escritos, para que WhatsApp, LinkedIn, Facebook y Google los vean
// sin ejecutar JavaScript.
const h = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
async function renderPostPage(req, res, slug) {
  const tpl = await fs.readFile(path.join(process.cwd(), "api", "_lib", "post-template.html"), "utf8");
  const base = siteBase(req);
  let post = null, brand = "Estudio Brady";
  try {
    const [p, site] = await Promise.all([slug ? getPostBySlug(slug) : null, getSite()]);
    post = p && p.published !== false ? p : null;
    brand = site?.brand?.name || brand;
  } catch (e) { console.error("No se pudo leer la nota para las metaetiquetas:", e.message); }
  const abs = (u) => (!u ? "" : /^https?:\/\//.test(u) ? u : base + u);
  const url = post ? `${base}/post?s=${encodeURIComponent(post.slug)}` : `${base}/foro`;
  const title = post ? `${post.title} | ${brand}` : `Nota no encontrada | ${brand}`;
  const desc = post?.excerpt || "Noticias de la actualidad impositiva y laboral, por Estudio Brady.";
  const img = abs(post?.cover && !/estudiobrady\.com/.test(post.cover) ? post.cover : "/assets/img/og.png");
  const ld = post ? {
    "@context": "https://schema.org", "@type": "NewsArticle", headline: post.title.slice(0, 110), description: desc,
    datePublished: post.date, dateModified: post.date, image: [img], mainEntityOfPage: url,
    author: { "@type": "Organization", name: brand }, publisher: { "@type": "Organization", name: brand, logo: { "@type": "ImageObject", url: `${base}/assets/img/og.png` } },
  } : null;
  const meta = `<title>${h(title)}</title>
<meta name="description" content="${h(desc)}">
<link rel="canonical" href="${h(url)}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="${h(brand)}">
<meta property="og:locale" content="es_AR">
<meta property="og:title" content="${h(post ? post.title : title)}">
<meta property="og:description" content="${h(desc)}">
<meta property="og:url" content="${h(url)}">
<meta property="og:image" content="${h(img)}">
<meta name="twitter:card" content="summary_large_image">${post ? "" : '\n<meta name="robots" content="noindex">'}${ld ? `\n<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>` : ""}`;
  const html = tpl.replace(/<title>[\s\S]*?<\/title>\s*<meta name="description"[^>]*>/, meta);
  res.statusCode = post ? 200 : 404;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=600");
  res.end(html);
}

export default handler({
  GET: async (req, res) => {
    const { slug, id, s, render } = query(req);
    if (render) return renderPostPage(req, res, s);
    const admin = isAdmin(req);

    if (!slug && !id) {
      requireAdmin(req);
      const idx = await getIndex();
      return send(res, 200, { posts: idx }, { "Cache-Control": "no-store" });
    }

    let post, fallback = false;
    try {
      post = id ? await getPostById(id) : await getPostBySlug(slug);
    } catch (e) {
      if (admin) throw e;
      fallback = true;
      post = defaultPosts().find((p) => p.slug === slug || p.id === id) || null;
    }
    if (!post || (!post.published && !admin)) throw httpError(404, "Publicación no encontrada");

    const out = admin
      ? post
      : { ...post, comments: (post.comments || []).filter((c) => c.status === "approved").map(({ email, ...c }) => c) };

    // Relacionadas: misma categoría primero.
    const idx = (fallback ? defaultPosts().map(postMeta) : await getIndex().catch(() => defaultPosts().map(postMeta)))
      .filter((p) => p.published && p.id !== post.id);
    const related = [...idx.filter((p) => p.category === post.category), ...idx.filter((p) => p.category !== post.category)]
      .slice(0, 3)
      .map(({ pendingCount, ...p }) => p);

    send(res, 200, { post: out, related }, { "Cache-Control": admin ? "no-store" : "public, s-maxage=10, stale-while-revalidate=120" });
  },

  POST: async (req, res) => {
    requireAdmin(req);
    const b = await readBody(req);
    const title = clean(b.title, 180);
    if (!title) throw httpError(400, "El título es obligatorio");

    const existing = b.id ? await getPostById(b.id) : null;
    const idx = await getIndex();
    let slug = slugify(b.slug || title) || uid(6);
    if (idx.some((p) => p.slug === slug && p.id !== b.id)) slug = `${slug}-${uid(4).toLowerCase()}`;

    const post = {
      id: existing?.id || uid(10),
      slug,
      title,
      category: CATEGORIES.includes(b.category) ? b.category : CATEGORIES[0],
      author: clean(b.author, 80),
      date: clean(b.date, 40) || existing?.date || new Date().toISOString(),
      cover: clean(b.cover, 400),
      pinned: Boolean(b.pinned),
      published: b.published !== false,
      excerpt: clean(b.excerpt, 400),
      body: clean(b.body, 60000),
      comments: existing?.comments || [],
    };
    const meta = await savePost(post);
    send(res, 200, { ok: true, post: meta });
  },

  DELETE: async (req, res) => {
    requireAdmin(req);
    const { id } = query(req);
    if (!id) throw httpError(400, "Falta el id");
    await removePostFromIndex(id);
    await deleteObject(KEYS.post(id));
    send(res, 200, { ok: true });
  },
});
