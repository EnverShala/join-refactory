// Zero-Dep-Dev-Server: Allowlist, Sicherheits-Header, kein Pfad-Traversal.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CSP } from '../tools/csp.mjs';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
};

const ALLOW = [
  /^\/(index|styleguide|login|signup|dashboard|board|contacts|help|settings|privacy|imprint)\.html$/,
  /^\/(favicon\.ico|manifest\.webmanifest)$/,
  /^\/(public|src|styles|legal)\//,
];

const HEADERS = {
  'content-security-policy': CSP,
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'cache-control': 'no-store',
};

export function createAppServer({ root = process.cwd() } = {}) {
  const ROOT = resolve(root);
  return createServer(async (req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { ...HEADERS, allow: 'GET, HEAD', 'content-type': 'text/plain; charset=utf-8' }).end('405');
      return;
    }
    try {
      const url = new URL(req.url, 'http://x');
      let p = decodeURIComponent(url.pathname);
      // Saubere URLs: /<name>.html -> 301 auf /<name> (index.html -> /)
      if (p.endsWith('.html') && ALLOW.some((re) => re.test(p))) {
        const clean = p === '/index.html' ? '/' : p.slice(0, -5);
        res.writeHead(301, { ...HEADERS, location: clean + url.search }).end();
        return;
      }
      // Extensionslose Pfade (/styleguide) auf <name>.html im Root aufloesen
      if (p === '/') p = '/index.html';
      else if (!extname(p) && !p.endsWith('/')) p += '.html';
      const file = normalize(join(ROOT, p));
      // Allowlist gegen den normalisierten Pfad pruefen (sonst umgeht /public/..%2f die Liste).
      const rel = '/' + file.slice(ROOT.length + 1).split(sep).join('/');
      if (!file.startsWith(ROOT + sep) || !ALLOW.some((re) => re.test(rel))) throw new Error('nf');
      if (!(await stat(file)).isFile()) throw new Error('nf');
      const body = await readFile(file);
      res.writeHead(200, { ...HEADERS, 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
      res.end(req.method === 'HEAD' ? undefined : body);
    } catch {
      res.writeHead(404, { ...HEADERS, 'content-type': 'text/plain; charset=utf-8' }).end('404');
    }
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 4173);
  createAppServer().listen(port, '127.0.0.1', () => console.log(`serve: http://127.0.0.1:${port}/`));
}
