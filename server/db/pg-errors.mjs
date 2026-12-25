// Abbildung von Postgres-/Treiberfehlern auf Repository-Fehler mit stabilem `code`.
// Hinweis für Phase 11: `cause` enthält SQL-Interna und darf nie an Clients gelangen.
import {
  RepositoryError,
  ConflictError,
  ValidationError,
  QuotaError,
  StorageUnavailableError,
} from '../../src/data/errors.js';

const CONFLICT = Object.freeze(new Set(['23505', '23503', '23P01']));
const INVALID = Object.freeze(new Set(['23514', '23502']));
// disk_full, program_limit_exceeded (z. B. zu großer Wert)
const QUOTA = Object.freeze(new Set(['53100', '54000']));
const UNAVAILABLE = Object.freeze(new Set([
  '57P01', '57P02', '57P03', '53300', '40001', '40P01',
  // lock_not_available, query_canceled, idle_in_transaction_session_timeout (WR-01)
  '55P03', '57014', '25P03',
  // out_of_memory (vorübergehend auf dem Server)
  '53200',
  'ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'EPIPE',
  'CONNECT_TIMEOUT', 'CONNECTION_CLOSED', 'CONNECTION_DESTROYED', 'CONNECTION_ENDED',
]));

// Treiberfehler, die auf einen ungültigen Wert im Datensatz zurückgehen (z. B. fehlendes Feld).
const DRIVER_INVALID = Object.freeze(new Set(['UNDEFINED_VALUE', 'NUL_CHARACTER']));

/** @param {unknown} code */
const isUnavailableCode = (code) =>
  typeof code === 'string' && (UNAVAILABLE.has(code) || (code.length === 5 && code.startsWith('08')));

// SQLSTATE: genau fünf Zeichen aus 0-9/A-Z (z. B. 42P01, XX000).
const SQLSTATE_RE = /^[0-9A-Z]{5}$/;
// Treiber- und Systemcodes von postgres.js/Node (z. B. MAX_PARAMETERS_EXCEEDED, EPIPE).
// Node-Programmierfehler (ERR_INVALID_ARG_TYPE …) bleiben bewusst außen vor.
const DRIVER_CODE_RE = /^[A-Z][A-Z0-9_]+$/;

/**
 * true für Fehler aus Postgres oder dem Treiber (WR-02). Plain-JS-Fehler ohne `code`
 * (TypeError, eigene `new Error(...)`) gelten als Programmierfehler und bleiben unverändert.
 * @param {any} e
 */
const isPgLike = (e) => {
  const code = e.code;
  if (typeof code !== 'string') return false;
  if (e.name === 'PostgresError' || 'severity' in e) return true;
  return SQLSTATE_RE.test(code) || (DRIVER_CODE_RE.test(code) && !code.startsWith('ERR_'));
};

/**
 * Bildet jeden Postgres-/Treiberfehler auf einen Repository-Fehler mit stabilem `code` ab,
 * damit keine SQL-Interna (query, where, table_name …) als Rohfehler nach oben gelangen.
 * Transiente Fehler tragen reason `unavailable`, sonstige nicht abgebildete `internal`.
 * @param {any} e
 * @returns {any} Repository-Fehler oder unveränderter Programmierfehler
 */
export function mapPgError(e) {
  if (e instanceof RepositoryError) return e;
  if (!e || typeof e !== 'object') return e;
  const code = e.code;
  if (typeof code === 'string') {
    if (CONFLICT.has(code)) {
      return Object.assign(new ConflictError('constraint', '', { reason: 'constraint' }), { cause: e });
    }
    if (INVALID.has(code) || DRIVER_INVALID.has(code) || (code.length === 5 && code.startsWith('22'))) {
      return Object.assign(new ValidationError([{ field: '_', code: 'invalid' }]), { cause: e });
    }
    if (QUOTA.has(code)) return new QuotaError({ cause: e });
    if (isUnavailableCode(code)) return new StorageUnavailableError('unavailable', { cause: e });
  }
  if (Array.isArray(e.errors) && e.errors.some((x) => isUnavailableCode(x?.code))) {
    return new StorageUnavailableError('unavailable', { cause: e });
  }
  if (isPgLike(e)) return new StorageUnavailableError('internal', { cause: e });
  return e;
}
