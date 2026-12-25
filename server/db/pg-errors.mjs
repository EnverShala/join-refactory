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
const QUOTA = Object.freeze(new Set(['53100']));
const UNAVAILABLE = Object.freeze(new Set([
  '57P01', '57P02', '57P03', '53300', '40001', '40P01',
  // lock_not_available, query_canceled, idle_in_transaction_session_timeout (WR-01)
  '55P03', '57014', '25P03',
  'ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'EPIPE',
  'CONNECT_TIMEOUT', 'CONNECTION_CLOSED', 'CONNECTION_DESTROYED', 'CONNECTION_ENDED',
]));

/** @param {unknown} code */
const isUnavailableCode = (code) =>
  typeof code === 'string' && (UNAVAILABLE.has(code) || (code.length === 5 && code.startsWith('08')));

/**
 * @param {any} e
 * @returns {any} Repository-Fehler oder unveränderter Eingabefehler
 */
export function mapPgError(e) {
  if (e instanceof RepositoryError) return e;
  if (!e || typeof e !== 'object') return e;
  const code = e.code;
  if (typeof code === 'string') {
    if (CONFLICT.has(code)) {
      return Object.assign(new ConflictError('constraint', '', { reason: 'constraint' }), { cause: e });
    }
    if (INVALID.has(code) || (code.length === 5 && code.startsWith('22'))) {
      return Object.assign(new ValidationError([{ field: '_', code: 'invalid' }]), { cause: e });
    }
    if (QUOTA.has(code)) return new QuotaError({ cause: e });
    if (isUnavailableCode(code)) return new StorageUnavailableError('unavailable', { cause: e });
  }
  if (Array.isArray(e.errors) && e.errors.some((x) => isUnavailableCode(x?.code))) {
    return new StorageUnavailableError('unavailable', { cause: e });
  }
  return e;
}
