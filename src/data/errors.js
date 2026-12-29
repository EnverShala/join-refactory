// @ts-check
// Typisierte Repository-Fehler mit stabilem `code` (Unterscheidung per code, nicht per instanceof).

export const ERROR_CODES = Object.freeze({
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  VALIDATION: 'VALIDATION',
  QUOTA: 'QUOTA',
  STORAGE_UNAVAILABLE: 'STORAGE_UNAVAILABLE',
});

export class RepositoryError extends Error {
  /**
   * @param {string} code
   * @param {string} message
   * @param {{ cause?: unknown }} [options]
   */
  constructor(code, message, { cause } = {}) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = new.target.name;
    this.code = code;
  }
}

export class NotFoundError extends RepositoryError {
  /** @param {string} entity @param {string} id */
  constructor(entity, id) {
    super(ERROR_CODES.NOT_FOUND, `${entity} ${id} not found`);
    this.entity = entity;
    this.id = id;
  }
}

export class ConflictError extends RepositoryError {
  /**
   * @param {string} entity
   * @param {string} id
   * @param {{ currentVersion?: number, reason?: 'version'|'exists'|'not_empty'|'neighbor'|'constraint'|'gone'|'linked'|'duplicate' }} [options]
   */
  constructor(entity, id, { currentVersion, reason = 'version' } = {}) {
    super(ERROR_CODES.CONFLICT, `${entity} ${id} conflict (${reason})`);
    this.entity = entity;
    this.id = id;
    this.currentVersion = currentVersion;
    this.reason = reason;
  }
}

export class ValidationError extends RepositoryError {
  /** @param {Array<{ field: string, code: string }>} fields */
  constructor(fields) {
    super(ERROR_CODES.VALIDATION, `validation failed: ${fields.map((f) => `${f.field}:${f.code}`).join(', ')}`);
    this.fields = fields;
  }
}

export class QuotaError extends RepositoryError {
  /** @param {{ cause?: unknown }} [options] */
  constructor({ cause } = {}) {
    super(ERROR_CODES.QUOTA, 'storage quota exceeded', { cause });
  }
}

export class StorageUnavailableError extends RepositoryError {
  /**
   * @param {'unavailable'|'closed'|'version-downgrade'|'blob-unsupported'|'internal'} [reason]
   * @param {{ cause?: unknown }} [options]
   */
  constructor(reason = 'unavailable', { cause } = {}) {
    super(ERROR_CODES.STORAGE_UNAVAILABLE, `storage unavailable (${reason})`, { cause });
    this.reason = reason;
  }
}
