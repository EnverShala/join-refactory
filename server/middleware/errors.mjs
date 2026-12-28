// Einheitliches Fehlerformat { error: { code } }. Nie err.message ausgeben oder loggen (DSGVO).
import { HTTPException } from 'hono/http-exception';
import { errorToWire } from '../../src/data/wire.js';
import { mapPgError } from '../db/pg-errors.mjs';

/** @param {any} c @param {number} status @param {string} code @param {Record<string, string>} [headers] */
export function apiError(c, status, code, headers) {
  return c.json({ error: { code } }, status, headers);
}

export const notFound = (c) => apiError(c, 404, 'NOT_FOUND');

export const onError = (err, c) => {
  if (err instanceof HTTPException) return err.getResponse();
  // Repository- und Postgres-Fehler im Wire-Format; alles Unbekannte wird 500 INTERNAL ohne Details
  const { status, body } = errorToWire(mapPgError(err));
  return c.json(body, /** @type {any} */ (status));
};

/** Liest den JSON-Body; ungültiges JSON ergibt 400 INVALID_JSON. @param {any} c */
export async function readJson(c) {
  try {
    return await c.req.json();
  } catch {
    throw new HTTPException(400, { res: apiError(c, 400, 'INVALID_JSON') });
  }
}
