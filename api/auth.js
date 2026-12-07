import crypto from "node:crypto";
import { handler, send, readBody } from "./_lib/http.js";
import { checkPassword, sessionCookie, clearCookie, isAdmin } from "./_lib/auth.js";
import { storageMode, storageStatus, getJSON, putJSON } from "./_lib/store.js";

// Límite de intentos: 5 contraseñas incorrectas en 15 minutos desde la misma conexión
// bloquean el ingreso por 15 minutos. Se guarda en una carpeta privada de R2.
const KEY = "private/login-attempts.json";
const MAX_FAILS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const LOCK_MS = 15 * 60 * 1000;

// La IP se guarda resumida (hash), no tal cual.
function clientId(req) {
  const ip = String(req.headers["x-forwarded-for"] || req.headers["x-real-ip"] || req.socket?.remoteAddress || "?").split(",")[0].trim();
  return crypto.createHash("sha256").update("ec-login:" + ip).digest("base64url").slice(0, 16);
}

async function loadAttempts() {
  const now = Date.now();
  const all = await getJSON(KEY, {}).catch(() => ({}));
  for (const [k, v] of Object.entries(all)) if (now - v.first > WINDOW_MS && (!v.until || v.until < now)) delete all[k];
  return all;
}

export default handler({
  GET: async (req, res) => {
    const admin = isAdmin(req);
    const out = { admin, storage: storageMode };
    if (admin) out.status = await storageStatus();
    send(res, 200, out, { "Cache-Control": "no-store" });
  },
  POST: async (req, res) => {
    const { password } = await readBody(req);
    const id = clientId(req);
    const now = Date.now();
    const attempts = await loadAttempts();
    const mine = attempts[id];
    if (mine?.until > now) {
      const min = Math.ceil((mine.until - now) / 60000);
      return send(res, 429, { error: `Demasiados intentos. Probá de nuevo en ${min} minuto${min === 1 ? "" : "s"}.` }, { "Retry-After": String(Math.ceil((mine.until - now) / 1000)) });
    }
    if (!checkPassword(password)) {
      const rec = mine && now - mine.first <= WINDOW_MS ? mine : { n: 0, first: now };
      rec.n += 1;
      if (rec.n >= MAX_FAILS) rec.until = now + LOCK_MS;
      attempts[id] = rec;
      await putJSON(KEY, attempts).catch(() => {});
      await new Promise((r) => setTimeout(r, 700)); // además, cada intento fallido tarda
      const left = MAX_FAILS - rec.n;
      return send(res, rec.until ? 429 : 401, {
        error: rec.until ? "Demasiados intentos. Probá de nuevo en 15 minutos." : `Contraseña incorrecta${left <= 2 ? ` (te quedan ${left} intento${left === 1 ? "" : "s"})` : ""}`,
      });
    }
    if (mine) { delete attempts[id]; await putJSON(KEY, attempts).catch(() => {}); }
    send(res, 200, { ok: true }, { "Set-Cookie": sessionCookie(), "Cache-Control": "no-store" });
  },
  DELETE: async (req, res) => send(res, 200, { ok: true }, { "Set-Cookie": clearCookie() }),
});
