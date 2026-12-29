// @ts-check
// Gemeinsames Fehler-Wire-Format für Server und Client: { error: { code, ... } }.
// DOM-frei. Ins Format gelangen nur die Felder der Allowlist, nie Fehlertexte, Ursachen oder Stacks.

import {
  ERROR_CODES, RepositoryError, NotFoundError, ConflictError, ValidationError,
  QuotaError, StorageUnavailableError,
} from './errors.js';

const UNAUTHENTICATED = 'UNAUTHENTICATED';
const INTERNAL = 'INTERNAL';
const MAX_FIELDS = 50;

export const WIRE_STATUS = Object.freeze({
  [ERROR_CODES.NOT_FOUND]: 404,
  [ERROR_CODES.CONFLICT]: 409,
  [ERROR_CODES.VALIDATION]: 422,
  [ERROR_CODES.QUOTA]: 413,
  [UNAUTHENTICATED]: 401,
  [ERROR_CODES.STORAGE_UNAVAILABLE]: 503,
  [INTERNAL]: 500,
});

/** Rückfall, wenn die Antwort keinen bekannten Code trägt (z. B. Proxy-Fehlerseite). */
const CODE_BY_STATUS = Object.freeze({
  401: UNAUTHENTICATED,
  404: ERROR_CODES.NOT_FOUND,
  409: ERROR_CODES.CONFLICT,
  413: ERROR_CODES.QUOTA,
  422: ERROR_CODES.VALIDATION,
  502: ERROR_CODES.STORAGE_UNAVAILABLE,
  503: ERROR_CODES.STORAGE_UNAVAILABLE,
  504: ERROR_CODES.STORAGE_UNAVAILABLE,
});

const REASONS = Object.freeze(/** @type {const} */ (['version', 'exists', 'not_empty', 'neighbor', 'constraint', 'linked', 'duplicate']));

/** Eigene Wire-Codes für Konflikte, die kein Versionskonflikt sind (D-05, D-09): Code -> reason. */
const CONFLICT_CODES = Object.freeze({ CONTACT_LINKED: 'linked', IMPORT_DUPLICATE: 'duplicate' });

/** Keine oder abgelaufene Sitzung (HTTP 401). */
export class UnauthenticatedError extends RepositoryError {
  constructor() {
    super(UNAUTHENTICATED, 'not authenticated');
  }
}

/** @param {unknown} v */
const isString = (v) => typeof v === 'string';

/** Nur Einträge { field: string, code: string }, höchstens MAX_FIELDS. @param {unknown} fields */
function cleanFields(fields) {
  if (!Array.isArray(fields)) return [];
  return fields
    .filter((f) => isString(f?.field) && isString(f?.code))
    .slice(0, MAX_FIELDS)
    .map((f) => ({ field: f.field, code: f.code }));
}

const internal = () => ({ status: WIRE_STATUS[INTERNAL], body: { error: { code: INTERNAL } } });

/**
 * Server: Fehler -> Status und Body. Alles Unbekannte wird 500 INTERNAL ohne Details.
 * @param {unknown} err
 * @returns {{ status: number, body: { error: Record<string, unknown> } }}
 */
export function errorToWire(err) {
  if (!(err instanceof RepositoryError)) return internal();
  const e = /** @type {any} */ (err);
  if (!Object.hasOwn(WIRE_STATUS, e.code) || e.code === INTERNAL) return internal();
  if (e.code === ERROR_CODES.STORAGE_UNAVAILABLE && e.reason !== 'unavailable') return internal();

  /** @type {Record<string, unknown>} */
  const error = { code: e.code };
  if (isString(e.entity)) error.entity = e.entity;
  if (isString(e.id)) error.id = e.id;
  if (isString(e.reason)) error.reason = e.reason;
  if (Number.isInteger(e.currentVersion)) error.currentVersion = e.currentVersion;
  if (Array.isArray(e.fields)) error.fields = cleanFields(e.fields);
  if (e.code === ERROR_CODES.CONFLICT) {
    error.code = Object.entries(CONFLICT_CODES).find(([, reason]) => reason === e.reason)?.[0] ?? e.code;
  }
  return { status: WIRE_STATUS[e.code], body: { error } };
}

/** @param {string | undefined} code @param {any} error */
function build(code, error) {
  const entity = isString(error.entity) ? error.entity : '';
  const id = isString(error.id) ? error.id : '';
  switch (code) {
    case ERROR_CODES.NOT_FOUND:
      return new NotFoundError(entity, id);
    case ERROR_CODES.CONFLICT:
      return new ConflictError(entity, id, {
        reason: REASONS.includes(error.reason) ? error.reason : 'version',
        currentVersion: Number.isInteger(error.currentVersion) ? error.currentVersion : undefined,
      });
    case ERROR_CODES.VALIDATION:
      return new ValidationError(cleanFields(error.fields));
    case ERROR_CODES.QUOTA:
      return new QuotaError();
    case UNAUTHENTICATED:
      return new UnauthenticatedError();
    case ERROR_CODES.STORAGE_UNAVAILABLE:
      return new StorageUnavailableError('unavailable');
    default:
      return new StorageUnavailableError('internal');
  }
}

/**
 * Markiert Fehler, die aus der Verbindung zum Server stammen.
 * @template {RepositoryError} T
 * @param {T} err
 * @returns {T & { remote: true }}
 */
const remote = (err) => Object.assign(err, { remote: /** @type {const} */ (true) });

/**
 * Client: Status und gelesener Body -> Instanz der passenden Fehlerklasse.
 * @param {number} status
 * @param {unknown} body
 */
export function wireToError(status, body) {
  const error = /** @type {any} */ (body)?.error ?? {};
  if (isString(error.code) && Object.hasOwn(CONFLICT_CODES, error.code)) {
    const reason = /** @type {Record<string, string>} */ (CONFLICT_CODES)[error.code];
    return remote(build(ERROR_CODES.CONFLICT, { ...error, reason }));
  }
  const known = isString(error.code) && Object.hasOwn(WIRE_STATUS, error.code);
  const byStatus = /** @type {Record<number, string>} */ (CODE_BY_STATUS)[status];
  return remote(build(known ? error.code : byStatus, error));
}

/** Server nicht erreichbar oder Zeitüberschreitung. Kein Rückfall auf lokale Daten. @param {unknown} cause */
export function networkError(cause) {
  return remote(new StorageUnavailableError('unavailable', { cause }));
}
