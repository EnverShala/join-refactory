// Hono-API mit Querschnitt-Schutz (CSRF, Sitzung, Default-deny, Body-Limit). Sicherheitsheader kommen aus scripts/serve.mjs (CSP-Single-Source).
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { HEADERS } from '../scripts/serve.mjs';
import { createSessionStore } from './auth/sessions.mjs';
import { createSessionCookie } from './auth/cookie.mjs';
import { createPasswordHasher } from './auth/password.mjs';
import { registerAuthRoutes } from './routes/auth.mjs';
import { DEFAULT_META_KEYS, registerEntityRoutes } from './routes/entities.mjs';
import { registerAttachmentRoutes, uploadLimit } from './routes/attachments.mjs';
import { registerChangesRoute } from './routes/changes.mjs';
import { createImportGate, registerImportRoutes } from './routes/import.mjs';
import { EXPORT_LIMITS, magicMatches } from '../src/data/export.js';
import { ATTACHMENT_TYPES } from '../src/data/schema.js';
import { apiError, notFound, onError } from './middleware/errors.mjs';
import { createCsrf } from './middleware/csrf.mjs';
import { AUTH_LIMITS, createRateLimiter, getClientIp } from './middleware/rate-limit.mjs';
import { createSessionMiddleware, createDefaultDeny } from './middleware/session.mjs';

export const HEALTH_TIMEOUT_MS = 2000;
export const ENTITY_BODY_LIMIT = 256 * 1024;
// '/*' trifft in Hono auch den Basispfad. Anhänge bekommen ein eigenes Limit.
// Reserve über der Anhangsgröße; die exakte Grenze prüft die Upload-Route nach dem Einlesen.
const UPLOAD_LIMIT_RESERVE = 1024;
const ENTITY_PATHS = ['/api/tasks/*', '/api/columns/*', '/api/labels/*', '/api/contacts/*', '/api/meta/*'];

/** Lehnt nach ms Millisekunden ab; der Timer wird in jedem Fall aufgeräumt. */
function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('timeout')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/**
 * @param {{ sql: any, config: any, healthTimeoutMs?: number, now?: () => Date, getIp?: (c: any) => string, limits?: object, limiter?: any, hasher?: any, store?: any, csrfContentTypeExceptions?: { pathPrefix: string, types: string[] }[], verifyImage?: (bytes: Uint8Array, type: string) => boolean, metaKeys?: { read: readonly string[], write: readonly string[] }, contractRoutes?: boolean }} deps
 */
export function createApp({ sql, config, healthTimeoutMs = HEALTH_TIMEOUT_MS, now, getIp, limits, limiter, hasher, store: injectedStore, csrfContentTypeExceptions = [], verifyImage = magicMatches, metaKeys = DEFAULT_META_KEYS, contractRoutes = false }) {
  const app = new Hono();
  const store = injectedStore ?? createSessionStore({ sql, now, ttlHours: config.sessionTtlHours, rememberDays: config.sessionRememberDays });
  const cookie = createSessionCookie(config);
  // Abhängigkeiten für registerAuthRoutes(app, deps) in Plan 03
  app.deps = {
    sql, config, store, cookie, now, verifyImage, metaKeys,
    // restore-record übernimmt id, version und Zeitstempel vom Client: nur für Test-/Contract-Instanzen
    contractRoutes: contractRoutes === true,
    hasher: hasher ?? createPasswordHasher(),
    limiter: limiter ?? createRateLimiter(),
    limits: { ...AUTH_LIMITS, ...limits },
    getIp: getIp ?? ((c) => getClientIp(c, { trustProxy: config.trustProxy })),
  };

  const withHeaders = (res) => {
    // Von der Route gesetzte Header (z. B. Cache-Control für Anhänge) bleiben erhalten
    for (const [k, v] of Object.entries(HEADERS)) if (!res.headers.has(k)) res.headers.set(k, v);
    return res;
  };

  app.use('*', async (c, next) => {
    await next();
    withHeaders(c.res);
  });

  // Roher Bild-Upload ist die einzige feste Ausnahme von der JSON-Pflicht
  const contentTypeExceptions = [{ pathPrefix: '/api/attachments', types: ATTACHMENT_TYPES }, ...csrfContentTypeExceptions];
  app.use('/api/*', createCsrf({ trustProxy: config.trustProxy, contentTypeExceptions }));
  // Sitzung und Default-deny vor den Body-Limits: Beide lesen keinen Body. Ohne Sitzung endet ein
  // geschützter Request mit 401, bevor bodyLimit einen (chunked) Body puffert. Signup und Login
  // bleiben öffentlich und laufen danach durch das kleine Auth-Limit.
  app.use('/api/*', createSessionMiddleware({ store, cookie }));
  app.use('/api/*', createDefaultDeny());
  // Kleines Limit nur für Auth-Routen; die Upload-Route setzt ihr eigenes Limit
  app.use('/api/auth/*', bodyLimit({ maxSize: 16 * 1024, onError: (c) => apiError(c, 413, 'PAYLOAD_TOO_LARGE') }));
  for (const path of ENTITY_PATHS) app.use(path, bodyLimit({ maxSize: ENTITY_BODY_LIMIT, onError: (c) => apiError(c, 413, 'QUOTA') }));
  // Vor dem Import-Limit: bodyLimit puffert Bodys ohne Content-Length selbst (Review WR-02)
  app.use('/api/import', createImportGate(app.deps));
  // Import-Datei samt Base64-Bildern; die Reserve deckt wie beim Upload nur Rundungsreste
  app.use('/api/import', bodyLimit({ maxSize: EXPORT_LIMITS.fileBytes + 1024, onError: (c) => apiError(c, 413, 'QUOTA') }));
  app.use('/api/attachments', bodyLimit({ maxSize: uploadLimit(config) + UPLOAD_LIMIT_RESERVE, onError: (c) => apiError(c, 413, 'QUOTA') }));
  app.use('/api/attachments/:id', bodyLimit({ maxSize: ENTITY_BODY_LIMIT, onError: (c) => apiError(c, 413, 'QUOTA') }));
  app.use('/api/attachments/:id/restore', bodyLimit({ maxSize: ENTITY_BODY_LIMIT, onError: (c) => apiError(c, 413, 'QUOTA') }));

  // Mit Zeitlimit: bei erschöpftem Pool oder hängender Verbindung 503 statt offenem Request
  app.get('/api/health', async (c) => {
    try {
      await withTimeout(sql`select 1`, healthTimeoutMs);
      return c.json({ status: 'ok' });
    } catch {
      return apiError(c, 503, 'DB_UNAVAILABLE');
    }
  });

  registerAuthRoutes(app, app.deps);
  registerEntityRoutes(app, app.deps);
  registerChangesRoute(app, app.deps);
  registerAttachmentRoutes(app, app.deps);
  registerImportRoutes(app, app.deps);

  app.notFound((c) => withHeaders(notFound(c)));
  app.onError((err, c) => withHeaders(onError(err, c)));

  return app;
}
