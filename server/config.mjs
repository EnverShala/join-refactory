// Konfiguration aus Umgebungsvariablen (SRV-06). Reine Funktion, keine Seiteneffekte.
// Fehlermeldungen enthalten nie den Wert von DATABASE_URL oder REGISTRATION_CODE.

export const DEFAULTS = Object.freeze({
  PORT: '4174',
  HOST: '127.0.0.1',
  REGISTRATION: 'code',
  SESSION_TTL_HOURS: '12',
  SESSION_REMEMBER_DAYS: '30',
  UPLOAD_MAX_BYTES: '5242880',
  UPLOAD_MAX_PER_TASK: '10',
  COOKIE_SECURE: 'false',
  TRUST_PROXY: 'false',
  DB_POOL_MAX: '10',
  CHANGE_LOG_RETENTION_DAYS: '7',
});

const MIN_CODE_LENGTH = 12;
const REGISTRATION_MODES = ['open', 'code', 'closed'];

export class ConfigError extends Error {
  /** @param {string[]} errors */
  constructor(errors) {
    super(errors.join('\n'));
    this.name = 'ConfigError';
    this.errors = errors;
  }
}

/**
 * Gibt eine URL ohne Benutzerinfo zurück.
 * @param {string} url
 * @returns {string}
 */
export function redactUrl(url) {
  try {
    const u = new URL(url);
    return `${u.protocol}//${u.host}${u.pathname}`;
  } catch {
    return '<ungültige URL>';
  }
}

/**
 * @param {Record<string, string | undefined>} [env]
 */
export function loadConfig(env = process.env) {
  /** @type {string[]} */
  const errors = [];
  /** @type {string[]} */
  const warnings = [];

  /** @param {string} key */
  const str = (key) => {
    const v = env[key];
    if (typeof v !== 'string') return undefined;
    const t = v.trim();
    return t === '' ? undefined : t;
  };

  /** @param {string} key @param {number} min @param {number} max */
  const int = (key, min, max) => {
    const raw = str(key) ?? DEFAULTS[/** @type {keyof typeof DEFAULTS} */ (key)];
    if (/^\d+$/.test(raw)) {
      const n = Number(raw);
      if (n >= min && n <= max) return n;
    }
    errors.push(`${key}: ganze Zahl zwischen ${min} und ${max} erwartet (Beispiel: ${DEFAULTS[/** @type {keyof typeof DEFAULTS} */ (key)]})`);
    return Number(DEFAULTS[/** @type {keyof typeof DEFAULTS} */ (key)]);
  };

  /** @param {string} key */
  const bool = (key) => {
    const raw = str(key) ?? DEFAULTS[/** @type {keyof typeof DEFAULTS} */ (key)];
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    errors.push(`${key}: true oder false erwartet`);
    return false;
  };

  const urlHint = 'DATABASE_URL fehlt oder ist ungültig (erwartet postgres://benutzer:passwort@host:port/datenbank, siehe .env.example)';
  let databaseUrl = str('DATABASE_URL') ?? '';
  let urlOk = false;
  if (databaseUrl) {
    try {
      const u = new URL(databaseUrl);
      urlOk = u.protocol === 'postgres:' || u.protocol === 'postgresql:';
    } catch {
      urlOk = false;
    }
  }
  if (!urlOk) {
    errors.push(urlHint);
    databaseUrl = '';
  }

  const port = int('PORT', 1, 65535);
  const host = str('HOST') ?? DEFAULTS.HOST;

  let registration = /** @type {'open'|'code'|'closed'} */ (DEFAULTS.REGISTRATION);
  const regRaw = str('REGISTRATION') ?? DEFAULTS.REGISTRATION;
  if (REGISTRATION_MODES.includes(regRaw)) {
    registration = /** @type {'open'|'code'|'closed'} */ (regRaw);
  } else {
    errors.push(`REGISTRATION: ungültiger Wert, erlaubt ist ${REGISTRATION_MODES.join('|')}`);
  }

  /** @type {string | null} */
  let registrationCode = null;
  const codeRaw = str('REGISTRATION_CODE');
  if (registration === 'code') {
    if (codeRaw === undefined) {
      errors.push(`REGISTRATION_CODE fehlt (bei REGISTRATION=code Pflicht, mindestens ${MIN_CODE_LENGTH} Zeichen)`);
    } else if (codeRaw.length < MIN_CODE_LENGTH) {
      errors.push(`REGISTRATION_CODE: mindestens ${MIN_CODE_LENGTH} Zeichen erforderlich`);
    } else {
      registrationCode = codeRaw;
    }
  } else if (codeRaw !== undefined) {
    warnings.push(`REGISTRATION_CODE wird ignoriert, da REGISTRATION=${registration}`);
  }

  const sessionTtlHours = int('SESSION_TTL_HOURS', 1, 720);
  const sessionRememberDays = int('SESSION_REMEMBER_DAYS', 1, 365);
  const uploadMaxBytes = int('UPLOAD_MAX_BYTES', 1, 52428800);
  const uploadMaxPerTask = int('UPLOAD_MAX_PER_TASK', 1, 100);
  const cookieSecure = bool('COOKIE_SECURE');
  const trustProxy = bool('TRUST_PROXY');
  const dbPoolMax = int('DB_POOL_MAX', 1, 100);
  const changeLogRetentionDays = int('CHANGE_LOG_RETENTION_DAYS', 1, 365);

  if (errors.length) throw new ConfigError(errors);

  return Object.freeze({
    databaseUrl,
    port,
    host,
    registration,
    registrationCode,
    sessionTtlHours,
    sessionRememberDays,
    uploadMaxBytes,
    uploadMaxPerTask,
    cookieSecure,
    trustProxy,
    dbPoolMax,
    changeLogRetentionDays,
    warnings: Object.freeze(warnings),
  });
}
