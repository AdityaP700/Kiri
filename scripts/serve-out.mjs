// Serves out/ with the headers from security-headers.json, the way a real host should.
// usage: node scripts/serve-out.mjs [port] [folder]
import { createServer } from 'node:http';
import { readFileSync, createReadStream, statSync } from 'node:fs';
import path from 'node:path';

const port = Number(process.argv[2] ?? 4173);
const root = path.resolve(process.argv[3] ?? 'out');
const { headers } = JSON.parse(readFileSync(new URL('../security-headers.json', import.meta.url), 'utf8'));
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.wasm': 'application/wasm', '.onnx': 'application/octet-stream',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.mp4': 'video/mp4',
};
const isFile = f => { try { return statSync(f).isFile(); } catch { return false; } };

createServer((req, res) => {
  for (const [name, value] of Object.entries(headers)) res.setHeader(name, value);
  if (req.method !== 'GET' && req.method !== 'HEAD') return void res.writeHead(405).end();
  let file;
  try { file = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)); } catch { return void res.writeHead(400).end(); }
  if (path.relative(root, file).startsWith('..')) return void res.writeHead(403).end();
  if (!isFile(file)) file = [path.join(file, 'index.html'), file + '.html'].find(isFile);
  let status = 200;
  if (!file) { status = 404; file = path.join(root, '404.html'); if (!isFile(file)) return void res.writeHead(404).end(); }
  const hashed = file.includes(`${path.sep}_next${path.sep}static${path.sep}`);
  res.writeHead(status, {
    'Content-Type': types[path.extname(file)] ?? 'application/octet-stream',
    'Content-Length': statSync(file).size,
    'Cache-Control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache',
  });
  if (req.method === 'HEAD') return void res.end();
  createReadStream(file).pipe(res);
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port} serving ${root}`));
