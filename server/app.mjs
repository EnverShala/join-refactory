// Hono-API (Phase 8: nur /api/health). Sicherheitsheader kommen aus scripts/serve.mjs (CSP-Single-Source).
import { Hono } from 'hono';
import { HEADERS } from '../scripts/serve.mjs';

/**
 * @param {{ sql: (strings: TemplateStringsArray, ...values: unknown[]) => Promise<unknown>, config: object }} deps
 */
export function createApp({ sql, config }) {
  const app = new Hono();
  void config; // wird erst ab Phase 10 gebraucht (Auth, Registrierung)

  const withHeaders = (res) => {
    for (const [k, v] of Object.entries(HEADERS)) res.headers.set(k, v);
    return res;
  };

  app.use('*', async (c, next) => {
    await next();
    withHeaders(c.res);
  });

  app.get('/api/health', async (c) => {
    try {
      await sql`select 1`;
      return c.json({ status: 'ok' });
    } catch {
      return c.json({ error: 'db_unavailable' }, 503);
    }
  });

  app.notFound((c) => withHeaders(c.json({ error: 'not_found' }, 404)));
  // Nie err.message ausgeben oder loggen (DSGVO, keine Interna nach außen)
  app.onError((_err, c) => withHeaders(c.json({ error: 'internal' }, 500)));

  return app;
}
