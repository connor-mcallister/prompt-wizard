import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(fileURLToPath(new URL('../extension/', import.meta.url)));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml' };
export async function handleRequest(req, res) {
  try {
    const requested = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const target = path.resolve(root, `.${requested === '/' ? '/wizard.html' : requested}`);
    if (!target.startsWith(root + path.sep) && target !== root) {
      res.writeHead(403).end('Forbidden'); return;
    }
    const content = await fs.readFile(target);
    res.writeHead(200, { 'Content-Type': types[path.extname(target)] || 'application/octet-stream', 'Cache-Control': 'no-store', 'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'" });
    res.end(content);
  } catch { res.writeHead(404).end('Not found'); }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  http.createServer(handleRequest).listen(4173, '127.0.0.1', () => process.stdout.write('AI Librarian preview: http://127.0.0.1:4173\nPreview has no Chrome capture APIs. Prompts remain in this page memory.\n'));
}
