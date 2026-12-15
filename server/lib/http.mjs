import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';

// ---------- HTTP ----------
export function send(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  });
  res.end(JSON.stringify(body));
}
export function readBody(req, limit = 200_000) {
  return new Promise((resolve, reject) => {
    let raw = '';
    let total = 0;
    let tooBig = false;
    req.on('data', (c) => {
      total += c.length;
      // Zu große Anfragen noch bis zum Ende lesen (verwerfen), damit die App eine verständliche
      // Antwort bekommt statt eines Verbindungsabbruchs. Erst bei absurden Größen hart abbrechen.
      if (total > limit * 20) { reject(new Error('zu groß')); req.destroy(); return; }
      if (tooBig) return;
      raw += c;
      if (raw.length > limit) { tooBig = true; raw = ''; }
    });
    req.on('end', () => {
      if (tooBig) return reject(new Error('zu groß'));
      try { resolve(raw ? JSON.parse(raw) : {}); } catch { reject(new Error('ungültiges JSON')); }
    });
  });
}

// Schutz der Web-App: kein fremdes JavaScript, keine Einbettung in fremde Seiten.
// Damit wäre selbst bei einer XSS-Lücke das Ausleiten des Anmelde-Tokens an fremde Server deutlich erschwert.
// connect-src erlaubt https/http, weil die App mit dem selbst eingetragenen Gruppenserver spricht.
export const SECURITY_HEADERS = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' https: http:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon', '.ttf': 'font/ttf', '.woff': 'font/woff', '.woff2': 'font/woff2', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
/** Liefert die gebaute Web-App (dist/) aus; unbekannte Pfade → index.html (Single-Page-App). */
export function serveStatic(req, res, path, DIST) {
  if (!existsSync(DIST)) {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('FiF Trainer Server läuft. (Web-App nicht gebaut: npx expo export --platform web)');
  }
  let p = normalize(join(DIST, decodeURIComponent(path)));
  if (!p.startsWith(DIST) || !existsSync(p) || statSync(p).isDirectory()) p = join(DIST, 'index.html');
  const html = extname(p) === '.html';
  res.writeHead(200, {
    'Content-Type': MIME[extname(p)] ?? 'application/octet-stream',
    // Gebaute Dateien tragen einen Hash im Namen → dürfen lange zwischengespeichert werden; index.html nie.
    'Cache-Control': html ? 'no-cache' : /\/_expo\/static\//.test(p) ? 'public, max-age=31536000, immutable' : 'public, max-age=3600',
    ...SECURITY_HEADERS,
  });
  createReadStream(p).pipe(res);
}
