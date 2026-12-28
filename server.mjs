import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'dist');
const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || '127.0.0.1';
const contentPages = new Set([
  'about', 'how-to-play', 'pricing', 'privacy', 'terms', 'refund', 'contact',
  'ar', 'tr', 'fr', 'es', 'pt', 'ru', 'de', 'id',
]);
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.webmanifest': 'application/manifest+json',
};

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', `http://127.0.0.1:${port}`);
    const pathname = decodeURIComponent(url.pathname);
    const clean = pathname.replace(/^\/+|\/+$/g, '');
    const rel = pathname.replace(/^\/+/, '');
    const requested = path.resolve(root, rel);
    if (!requested.startsWith(root + path.sep) && requested !== root) {
      res.writeHead(403, { 'content-type': 'text/plain' });
      res.end('Forbidden');
      return;
    }
    let file = requested;
    if (!clean) file = path.join(root, 'index.html');
    else if (contentPages.has(clean)) file = path.join(root, `${clean}.html`);
    let stat = null;
    try { stat = await fs.stat(file); } catch { /* missing */ }
    if (stat?.isDirectory()) {
      file = path.join(file, 'index.html');
      try { stat = await fs.stat(file); } catch { stat = null; }
    }
    if (!stat?.isFile()) {
      // Unknown paths fall back to the game shell; internal links in the content pages all have concrete files.
      file = path.join(root, 'index.html');
    }
    const body = await fs.readFile(file);
    const ext = path.extname(file).toLowerCase();
    const isHtml = ext === '.html';
    res.writeHead(200, {
      'content-type': types[ext] || 'application/octet-stream',
      'cache-control': isHtml ? 'no-cache' : 'public, max-age=3600',
      'x-content-type-options': 'nosniff',
    });
    res.end(body);
  } catch (err) {
    res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Server error: ' + (err instanceof Error ? err.message : String(err)));
  }
});
server.listen(port, host, () => console.log(`WormAbsi local recreation listening at http://${host}:${port}`));
