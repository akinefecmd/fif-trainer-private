import { createHash, pbkdf2Sync, timingSafeEqual } from 'node:crypto';

// Passwörter, Token-Hashes und Bremse gegen Durchprobieren.

export function eq(a, b) {
  const x = Buffer.from(String(a).toUpperCase()), y = Buffer.from(String(b).toUpperCase());
  return x.length === y.length && timingSafeEqual(x, y);
}
export function passwordHash(password, salt) {
  return pbkdf2Sync(password, salt, 100000, 32, 'sha256').toString('hex');
}
export function verifyPersonalPassword(password, u) {
  if (!u.personalPasswordSalt || !u.personalPasswordHash) return false;
  const actual = Buffer.from(passwordHash(password, u.personalPasswordSalt), 'hex');
  const expected = Buffer.from(u.personalPasswordHash, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
export const hashToken = (t) => createHash('sha256').update(String(t)).digest('hex');

// Bremse gegen Durchprobieren der Codes.
// Gezählt werden nur FEHLGESCHLAGENE Versuche – sonst sperrt sich eine ganze Klasse im selben WLAN
// gegenseitig aus. Hinter Render/Caddy ist remoteAddress die Proxy-Adresse; dann zählt der letzte
// Eintrag in X-Forwarded-For (den hängt der Proxy selbst an, er ist nicht fälschbar).
const TRUST_PROXY = !!process.env.RENDER || process.env.TRUST_PROXY === '1';
export const tries = new Map();
const WINDOW = 10 * 60000;
export function clientIp(req) {
  if (TRUST_PROXY) {
    const xff = String(req.headers['x-forwarded-for'] ?? '').split(',').map((s) => s.trim()).filter(Boolean);
    if (xff.length) return xff[xff.length - 1];
  }
  return req.socket.remoteAddress ?? '-';
}
export function recent(key) {
  const now = Date.now();
  const t = (tries.get(key) ?? []).filter((x) => now - x < WINDOW);
  if (t.length) tries.set(key, t); else tries.delete(key);
  return t;
}
/** true, wenn für diese Adresse oder diesen Namen schon zu viele Fehlversuche vorliegen. */
export function limited(req, name = '') {
  return recent('ip:' + clientIp(req)).length >= 20 || (!!name && recent('name:' + name.toLowerCase()).length >= 10);
}
export function failed(req, name = '') {
  for (const key of ['ip:' + clientIp(req), ...(name ? ['name:' + name.toLowerCase()] : [])]) tries.set(key, [...recent(key), Date.now()]);
}
setInterval(() => { for (const k of [...tries.keys()]) recent(k); }, WINDOW).unref();
