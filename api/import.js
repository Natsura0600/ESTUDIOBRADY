// /api/import — trae las novedades del sitio anterior (WordPress) al portal de Noticias.
// Solo para el panel. Se llama por pasos y se puede retomar en cualquier momento:
//
//   GET                         → estado de la importación
//   POST {action:"posts"}       → trae la siguiente tanda de 100 notas
//   POST {action:"images"}      → copia a R2 algunas imágenes pendientes del sitio viejo
//   POST {action:"links"}       → enlaces internos al sitio viejo → enlaces a las notas nuevas
//   POST {action:"remove-samples"} → borra las notas de ejemplo (p1–p4)
//   POST {action:"reset"}       → vuelve a empezar (no borra lo ya importado)

import { handler, send, readBody, httpError } from "./_lib/http.js";
import { requireAdmin } from "./_lib/auth.js";
import { getIndex, getPostById, getDeleted, savePostsBulk, removePostFromIndex, KEYS } from "./_lib/db.js";
import { deleteObject } from "./_lib/store.js";
import { WP_API, RateLimited, loadState, saveState, wpGet, wpToPost, isOldSiteUrl, copyImage } from "./_lib/wpimport.js";

const PER_PAGE = 100;
const IMAGES_PER_CALL = 8;
const SAMPLE_IDS = ["p1", "p2", "p3", "p4"];

function addLog(st, msg) {
  st.log = [`${new Date().toISOString()} ${msg}`, ...(st.log || [])].slice(0, 30);
}

const imgRe = /!\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/g;

// Cuenta lo que falta copiar (portadas + imágenes dentro de las notas) sin leer cada nota.
async function pendingImages() {
  const idx = await getIndex();
  return idx.filter((p) => p.id.startsWith("wp") && (isOldSiteUrl(p.cover) || p.hasOldImages)).length;
}

async function status() {
  const st = await loadState();
  const idx = await getIndex();
  const imported = idx.filter((p) => p.id.startsWith("wp")).length;
  return {
    ...st,
    imported,
    pendingImages: await pendingImages(),
    samples: idx.filter((p) => SAMPLE_IDS.includes(p.id)).map((p) => ({ id: p.id, title: p.title })),
    now: Date.now(),
  };
}

export default handler({
  GET: async (req, res) => {
    requireAdmin(req);
    send(res, 200, await status(), { "Cache-Control": "no-store" });
  },

  POST: async (req, res) => {
    requireAdmin(req);
    const { action } = await readBody(req);
    const st = await loadState();

    if (action === "reset") {
      await saveState({ nextPage: 1, totalPages: null, total: null, done: false, retryAt: 0, log: [] });
      return send(res, 200, await status());
    }

    if (action === "remove-samples") {
      for (const id of SAMPLE_IDS) {
        if (await getPostById(id)) {
          await removePostFromIndex(id);
          await deleteObject(KEYS.post(id)).catch(() => {});
        }
      }
      addLog(st, "Notas de ejemplo eliminadas");
      await saveState(st);
      return send(res, 200, await status());
    }

    if (action === "posts") {
      if (st.done) return send(res, 200, await status());
      if (st.retryAt > Date.now()) return send(res, 200, await status());
      try {
        const url = `${WP_API}/posts?per_page=${PER_PAGE}&page=${st.nextPage}&orderby=date&order=desc&_embed=wp:featuredmedia,wp:term`;
        const { body, headers } = await wpGet(url, { timeout: 120000, maxBytes: 40 * 1024 * 1024 });
        const list = JSON.parse(body);
        st.total = Number(headers["x-wp-total"]) || st.total;
        st.totalPages = Number(headers["x-wp-totalpages"]) || st.totalPages;
        const [idx, deleted] = await Promise.all([getIndex(), getDeleted()]);
        const ids = new Set([...idx.map((p) => p.id), ...deleted]); // las borradas a mano no se vuelven a traer
        const slugs = new Set(idx.map((p) => p.slug));
        const fresh = [];
        for (const x of list) {
          if (ids.has(`wp${x.id}`)) continue; // ya importada: no se pisa (pudo editarse en el panel)
          const post = wpToPost(x, slugs);
          post.hasOldImages = [...post.body.matchAll(imgRe)].some((m) => isOldSiteUrl(m[1]));
          slugs.add(post.slug);
          fresh.push(post);
        }
        if (fresh.length) await savePostsBulk(fresh);
        addLog(st, `Página ${st.nextPage}${st.totalPages ? ` de ${st.totalPages}` : ""}: ${fresh.length} notas nuevas`);
        st.retryAt = 0;
        if (!list.length || (st.totalPages && st.nextPage >= st.totalPages)) st.done = true;
        else st.nextPage += 1;
      } catch (e) {
        if (e instanceof RateLimited) {
          st.retryAt = Date.now() + e.retryAfter * 1000;
          addLog(st, `El sitio anterior limitó los pedidos: se retoma en ${Math.max(1, Math.ceil(e.retryAfter / 60))} min`);
        } else {
          addLog(st, `Error: ${e.message}`);
          await saveState(st);
          throw httpError(502, `No se pudo leer el sitio anterior: ${e.message}`);
        }
      }
      await saveState(st);
      return send(res, 200, await status());
    }

    if (action === "images") {
      if (st.retryAt > Date.now()) return send(res, 200, await status());
      const idx = await getIndex();
      const todo = idx.filter((p) => p.id.startsWith("wp") && (isOldSiteUrl(p.cover) || p.hasOldImages));
      let budget = IMAGES_PER_CALL;
      const changed = [];
      try {
        for (const meta of todo) {
          if (budget <= 0) break;
          const post = await getPostById(meta.id);
          if (!post) continue;
          if (isOldSiteUrl(post.cover)) {
            try { post.cover = await copyImage(post.cover, post.id); }
            catch (e) { if (e instanceof RateLimited) throw e; post.cover = ""; addLog(st, `Sin portada para “${post.title}”: ${e.message}`); }
            budget--;
          }
          for (const m of [...post.body.matchAll(imgRe)]) {
            if (budget <= 0) break;
            if (!isOldSiteUrl(m[1])) continue;
            let nu = "";
            try { nu = await copyImage(m[1], `${post.id}-in`); }
            catch (e) { if (e instanceof RateLimited) throw e; addLog(st, `Imagen omitida en “${post.title}”: ${e.message}`); }
            post.body = nu ? post.body.split(m[1]).join(nu) : post.body.split(m[0]).join("");
            budget--;
          }
          post.hasOldImages = [...post.body.matchAll(imgRe)].some((m) => isOldSiteUrl(m[1]));
          changed.push(post);
        }
      } catch (e) {
        if (!(e instanceof RateLimited)) throw e;
        st.retryAt = Date.now() + e.retryAfter * 1000;
        addLog(st, `El sitio anterior limitó las imágenes: se retoma en ${Math.max(1, Math.ceil(e.retryAfter / 60))} min`);
      }
      if (changed.length) await savePostsBulk(changed);
      await saveState(st);
      return send(res, 200, await status());
    }

    if (action === "links") {
      // Enlaces de una nota a otra del sitio viejo → enlace a la nota importada.
      const idx = await getIndex();
      const bySlug = new Map();
      for (const p of idx) if (p.id.startsWith("wp")) bySlug.set(p.slug, p.slug);
      const linkRe = /\]\((https?:\/\/(?:www\.)?estudiobrady\.com\/([a-z0-9-]+)\/?)\)/gi;
      const changed = [];
      for (const meta of idx.filter((p) => p.id.startsWith("wp"))) {
        const post = await getPostById(meta.id);
        if (!post) continue;
        let n = 0;
        post.body = post.body.replace(linkRe, (m, url, slug) => (bySlug.has(slug) ? (n++, `](/post?s=${slug})`) : m));
        if (n) changed.push(post);
      }
      if (changed.length) await savePostsBulk(changed);
      addLog(st, `Enlaces internos actualizados en ${changed.length} notas`);
      st.linksDone = true;
      await saveState(st);
      return send(res, 200, await status());
    }

    throw httpError(400, "Acción desconocida");
  },
});
