// Zero-Dep-Dev-Server: Allowlist, Sicherheits-Header, kein Pfad-Traversal.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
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

// Auch Quelle für scripts/build-release.mjs
export const ALLOW = [
  /^\/(index|styleguide|login|signup|dashboard|board|contacts|settings|help|privacy)\.html$/,
  /^\/(imprint|privacy|accessibility|help)\.(de|en)\.html$/,
  /^\/(favicon\.ico|manifest\.webmanifest)$/,
  /^\/(public|src|styles|legal)\//,
];

// Statische, sprachfeste Seiten: /<name> wird per Accept-Language auf <name>.<de|en>.html aufgeloest.
const NEGOTIATED = ['imprint', 'privacy', 'accessibility', 'help'];
const NAMES = NEGOTIATED.join('|');
const RE_BARE = new RegExp(`^/(${NAMES})$`);
const RE_LANG = new RegExp(`^/(${NAMES})\\.(de|en)$`);
const RE_LEGACY = new RegExp(`^/(${NAMES})\\.html$`);

// Waehlt de oder en aus Accept-Language (q-Werte beachtet, Standard de). Lineares Parsen, Header gekuerzt.
export function pickLang(header) {
  if (typeof header !== 'string') return 'de';
  let best = null;
  let bestQ = 0;
  for (const part of header.slice(0, 256).split(',')) {
    const [tag, ...params] = part.trim().split(';');
    let q = 1;
    for (const prm of params) {
      const kv = prm.trim().split('=');
      if (kv[0].trim().toLowerCase() === 'q') {
        q = Number(kv[1]);
        if (!Number.isFinite(q) || q < 0 || q > 1) q = 0;
      }
    }
    const primary = tag.trim().toLowerCase().split('-')[0];
    if (q > bestQ && (primary === 'de' || primary === 'en')) {
      best = primary;
      bestQ = q;
    }
  }
  return best ?? 'de';
}

export const HEADERS = {
  'content-security-policy': CSP,
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'cache-control': 'no-store',
};

export function createStaticHandler({ root = process.cwd() } = {}) {
  const ROOT = resolve(root);
  return async (req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { ...HEADERS, allow: 'GET, HEAD', 'content-type': 'text/plain; charset=utf-8' }).end('405');
      return;
    }
    try {
      const url = new URL(req.url, 'http://x');
      let p = decodeURIComponent(url.pathname);
      const extra = {};
      let m;
      let rewritten = false;
      // Sprachfassungen greifen erst, wenn <name>.de.html existiert (Uebergang bis alle Seiten vorliegen).
      const ready = (n) => existsSync(join(ROOT, `${n}.de.html`));
      if ((m = RE_LEGACY.exec(p)) && ready(m[1])) {
        // Altlink /<name>.html -> /<name>
        res.writeHead(301, { ...HEADERS, location: p.slice(0, -5) + url.search }).end();
        return;
      }
      if ((m = RE_BARE.exec(p)) && ready(m[1])) {
        const lang = pickLang(req.headers['accept-language']);
        p = `/${m[1]}.${lang}.html`;
        extra.vary = 'Accept-Language';
        extra['content-language'] = lang;
        rewritten = true;
      } else if ((m = RE_LANG.exec(p)) && ready(m[1])) {
        p += '.html';
        extra['content-language'] = m[2];
        rewritten = true;
      }
      // Saubere URLs: /<name>.html -> 301 auf /<name> (index.html -> /)
      if (!rewritten && p.endsWith('.html') && ALLOW.some((re) => re.test(p))) {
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
      res.writeHead(200, { ...HEADERS, ...extra, 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
      res.end(req.method === 'HEAD' ? undefined : body);
    } catch {
      res.writeHead(404, { ...HEADERS, 'content-type': 'text/plain; charset=utf-8' }).end('404');
    }
  };
}

export function createAppServer(opts = {}) {
  return createServer(createStaticHandler(opts));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 4173);
  createAppServer().listen(port, '127.0.0.1', () => console.log(`serve: http://127.0.0.1:${port}/`));
}
