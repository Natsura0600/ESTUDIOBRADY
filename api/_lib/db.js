// Acceso a "colecciones" guardadas como JSON en R2.
//
//   site.json             → textos, planes, equipo, contacto, ubicación...
//   notices.json          → avisos informativos
//   posts/index.json      → listado liviano del foro
//   posts/<id>.json       → publicación completa + comentarios
//   messages.json         → consultas del formulario de contacto
//   uploads/<archivo>     → imágenes subidas desde el panel

import { getJSON, putJSON } from "./store.js";
import { defaultSite, defaultNotices, defaultPosts, postMeta } from "./defaults.js";
import { applyContentFixes, normalizeCategory } from "./migrations.js";

export const KEYS = {
  site: "site.json",
  notices: "notices.json",
  index: "posts/index.json",
  post: (id) => `posts/${id}.json`,
  messages: "messages.json",
  deleted: "posts/deleted.json",
};

// Mezcla superficial para que, si se agregan campos nuevos al sitio en el
// futuro, no rompa un site.json viejo.
function withDefaults(saved) {
  const base = defaultSite();
  if (!saved) return base;
  const out = { ...base, ...saved };
  for (const k of Object.keys(base)) {
    if (base[k] && typeof base[k] === "object" && !Array.isArray(base[k]) && saved[k]) {
      out[k] = { ...base[k], ...saved[k] };
    }
  }
  return out;
}

export async function getSite() {
  return applyContentFixes(withDefaults(await getJSON(KEYS.site, null)), defaultSite());
}
export const saveSite = (s) => putJSON(KEYS.site, s);

export const getNotices = () => getJSON(KEYS.notices, defaultNotices);
export const saveNotices = (n) => putJSON(KEYS.notices, n);

// Notas borradas: quedan anotadas para que ninguna escritura vieja (por ejemplo,
// una importación en curso) ni una nueva importación las vuelva a publicar.
// p1–p4 son las notas de ejemplo de la primera versión del sitio: retiradas para siempre.
const RETIRED = ["p1", "p2", "p3", "p4"];
export async function getDeleted() {
  return new Set([...RETIRED, ...(await getJSON(KEYS.deleted, []))]);
}

const clean = (idx, deleted) =>
  idx.filter((p) => p && !deleted.has(p.id)).map((p) => ({ ...p, category: normalizeCategory(p.category) }));

export async function getIndex() {
  const [idx, deleted] = await Promise.all([getJSON(KEYS.index, null), getDeleted()]);
  return clean(idx || [], deleted);
}

export async function getPostById(id) {
  if ((await getDeleted()).has(id)) return null;
  const post = await getJSON(KEYS.post(id), null);
  return post ? { ...post, category: normalizeCategory(post.category) } : null;
}

export async function getPostBySlug(slug) {
  const idx = await getIndex();
  const meta = idx.find((p) => p.slug === slug || p.id === slug);
  return meta ? getPostById(meta.id) : null;
}

// Lee el índice justo antes de escribirlo (nunca uno leído segundos antes),
// aplica el cambio y descarta las notas borradas.
async function updateIndex(change) {
  const [idx, deleted] = await Promise.all([getJSON(KEYS.index, null), getDeleted()]);
  const out = clean(change(clean(idx || [], deleted)), deleted);
  await putJSON(KEYS.index, out);
  return out;
}

// Guarda muchas notas de una vez (importación): primero los archivos, después el índice.
export async function savePostsBulk(posts) {
  for (let i = 0; i < posts.length; i += 10) {
    await Promise.all(posts.slice(i, i + 10).map((p) => putJSON(KEYS.post(p.id), p)));
  }
  return updateIndex((idx) => {
    const byId = new Map(idx.map((p) => [p.id, p]));
    for (const p of posts) byId.set(p.id, postMeta(p));
    return [...byId.values()];
  });
}

export async function savePost(post) {
  await putJSON(KEYS.post(post.id), post);
  const meta = postMeta(post);
  await updateIndex((idx) => {
    const i = idx.findIndex((p) => p.id === post.id);
    if (i >= 0) idx[i] = meta;
    else idx.unshift(meta);
    return idx;
  });
  return meta;
}

export async function removePostFromIndex(id) {
  const list = await getJSON(KEYS.deleted, []);
  if (!list.includes(id)) await putJSON(KEYS.deleted, [...list, id].slice(-5000));
  await updateIndex((idx) => idx.filter((p) => p.id !== id));
}

export const getMessages = () => getJSON(KEYS.messages, []);
export const saveMessages = (m) => putJSON(KEYS.messages, m);
