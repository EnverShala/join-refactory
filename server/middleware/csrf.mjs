// CSRF-Schutz fail-closed: Sec-Fetch-Site entscheidet allein, sonst Origin-Host gegen Host-Header.
// Danach Content-Type-Pflicht (application/json) mit konfigurierbaren Ausnahmen je Pfadpräfix.
import { apiError } from './errors.mjs';

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);
const JSON_RE = /^application\/json\s*(;|$)/i;

const mediaType = (v) => (v ?? '').split(';')[0].trim().toLowerCase();

/** @param {{ trustProxy?: boolean, contentTypeExceptions?: { pathPrefix: string, types: string[] }[] }} [opts] */
export function createCsrf({ trustProxy = false, contentTypeExceptions = [] } = {}) {
  return async function csrf(c, next) {
    if (SAFE.has(c.req.method)) return next();

    const site = c.req.header('sec-fetch-site');
    if (site !== undefined) {
      if (site !== 'same-origin') return apiError(c, 403, 'CSRF');
    } else {
      const origin = c.req.header('origin');
      let originHost;
      try { originHost = origin ? new URL(origin).host : null; } catch { originHost = null; }
      const expected = new Set();
      const host = c.req.header('host');
      if (host) expected.add(host.toLowerCase());
      if (trustProxy) {
        const xfh = c.req.header('x-forwarded-host');
        if (xfh) expected.add(xfh.split(',')[0].trim().toLowerCase());
      }
      if (!originHost || !expected.has(originHost.toLowerCase())) return apiError(c, 403, 'CSRF');
    }

    const ct = c.req.header('content-type') ?? '';
    if (!JSON_RE.test(ct)) {
      const mt = mediaType(ct);
      const allowed = contentTypeExceptions.some((e) => c.req.path.startsWith(e.pathPrefix) && e.types.includes(mt));
      if (!allowed) return apiError(c, 415, 'UNSUPPORTED_MEDIA_TYPE');
    }
    return next();
  };
}
