import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadConfig, ConfigError, DEFAULTS, redactUrl } from '../config.mjs';
import { LIMITS } from '../../src/data/schema.js';

const URL_OK = 'postgres://u:pw@127.0.0.1:55432/join';
const base = { DATABASE_URL: URL_OK, REGISTRATION: 'open' };

function fehler(env) {
  try {
    loadConfig(env);
  } catch (e) {
    assert.ok(e instanceof ConfigError, 'ConfigError erwartet');
    return e;
  }
  assert.fail('ConfigError erwartet');
}

test('Defaults bei minimaler Umgebung, Objekt eingefroren', () => {
  const c = loadConfig(base);
  assert.equal(c.databaseUrl, URL_OK);
  assert.equal(c.port, 4174);
  assert.equal(c.host, '127.0.0.1');
  assert.equal(c.registration, 'open');
  assert.equal(c.registrationCode, null);
  assert.equal(c.sessionTtlHours, 12);
  assert.equal(c.sessionRememberDays, 30);
  assert.equal(c.uploadMaxBytes, 5242880);
  assert.equal(c.uploadMaxPerTask, 10);
  assert.equal(c.cookieSecure, false);
  assert.equal(c.trustProxy, false);
  assert.equal(c.dbPoolMax, 10);
  assert.equal(c.changeLogRetentionDays, 7);
  assert.ok(Object.isFrozen(c));
});

test('Leere Umgebung sammelt alle Pflichtfehler gleichzeitig', () => {
  const e = fehler({});
  assert.ok(e.errors.some((m) => m.includes('DATABASE_URL')));
  assert.ok(e.errors.some((m) => m.includes('REGISTRATION_CODE')));
  assert.equal(e.name, 'ConfigError');
  assert.equal(e.message, e.errors.join('\n'));
});

test('DATABASE_URL mit falschem Protokoll oder Unsinn ist Fehler', () => {
  for (const v of ['mysql://x', 'kein-url']) {
    const e = fehler({ ...base, DATABASE_URL: v });
    const m = e.errors.find((x) => x.includes('DATABASE_URL'));
    assert.ok(m, v);
    assert.ok(m.includes('postgres://'), v);
  }
  assert.equal(loadConfig({ ...base, DATABASE_URL: 'postgresql://u:p@h:1/d' }).databaseUrl, 'postgresql://u:p@h:1/d');
});

test('Ungültiger REGISTRATION-Wert nennt die erlaubten Werte', () => {
  const e = fehler({ ...base, REGISTRATION: 'offen' });
  assert.ok(e.errors.some((m) => m.includes('REGISTRATION') && m.includes('open|code|closed')));
});

test('REGISTRATION=code verlangt mindestens 12 Zeichen', () => {
  const e = fehler({ ...base, REGISTRATION: 'code', REGISTRATION_CODE: 'kurz' });
  assert.ok(e.errors.some((m) => m.includes('mindestens 12 Zeichen')));
  const c = loadConfig({ ...base, REGISTRATION: 'code', REGISTRATION_CODE: 'abcdefghijkl' });
  assert.equal(c.registrationCode, 'abcdefghijkl');
});

test('REGISTRATION-Default ist code (fail-safe)', () => {
  const e = fehler({ DATABASE_URL: URL_OK });
  assert.ok(e.errors.some((m) => m.includes('REGISTRATION_CODE')));
});

test('REGISTRATION=open ignoriert gesetzten Code mit Warnung', () => {
  const c = loadConfig({ ...base, REGISTRATION_CODE: 'abcdefghijkl' });
  assert.equal(c.registrationCode, null);
  assert.ok(c.warnings.some((w) => w.includes('REGISTRATION_CODE wird ignoriert')));
});

test('Zahlen ausserhalb des Bereichs sind Fehler', () => {
  const faelle = [
    ['PORT', '0'], ['PORT', '70000'], ['PORT', 'abc'],
    ['SESSION_TTL_HOURS', '0'], ['SESSION_TTL_HOURS', '721'],
    ['SESSION_REMEMBER_DAYS', '366'],
    ['UPLOAD_MAX_BYTES', '0'], ['UPLOAD_MAX_BYTES', '52428801'],
    ['UPLOAD_MAX_PER_TASK', '101'],
    ['DB_POOL_MAX', '0'], ['DB_POOL_MAX', '101'],
    ['CHANGE_LOG_RETENTION_DAYS', '0'], ['CHANGE_LOG_RETENTION_DAYS', '366'], ['CHANGE_LOG_RETENTION_DAYS', 'abc'],
  ];
  for (const [k, v] of faelle) {
    const e = fehler({ ...base, [k]: v });
    assert.ok(e.errors.some((m) => m.startsWith(k)), `${k}=${v}`);
  }
});

test('Zahlen müssen ganze Dezimalzahlen sein', () => {
  for (const v of ['1.5', '1e3', '-1', ' ', '0x10']) {
    if (v.trim() === '') continue;
    const e = fehler({ ...base, PORT: v });
    assert.ok(e.errors.some((m) => m.startsWith('PORT')), v);
  }
});

test('Grenzwerte werden akzeptiert', () => {
  const c = loadConfig({
    ...base, PORT: '65535', SESSION_TTL_HOURS: '720', SESSION_REMEMBER_DAYS: '365',
    UPLOAD_MAX_BYTES: '52428800', UPLOAD_MAX_PER_TASK: '100', DB_POOL_MAX: '100',
  });
  assert.equal(c.port, 65535);
  assert.equal(c.uploadMaxBytes, 52428800);
  assert.equal(c.dbPoolMax, 100);
});

test('CHANGE_LOG_RETENTION_DAYS: gültiger Wert, Grenzen und verständliche Meldung', () => {
  for (const v of ['1', '30', '365']) {
    assert.equal(loadConfig({ ...base, CHANGE_LOG_RETENTION_DAYS: v }).changeLogRetentionDays, Number(v));
  }
  const e = fehler({ ...base, CHANGE_LOG_RETENTION_DAYS: 'abc' });
  assert.deepEqual(e.errors, ['CHANGE_LOG_RETENTION_DAYS: ganze Zahl zwischen 1 und 365 erwartet (Beispiel: 7)']);
});

test('COOKIE_SECURE und TRUST_PROXY sind true/false', () => {
  const c = loadConfig({ ...base, COOKIE_SECURE: 'true', TRUST_PROXY: 'true' });
  assert.equal(c.cookieSecure, true);
  assert.equal(c.trustProxy, true);
  const e = fehler({ ...base, COOKIE_SECURE: 'ja' });
  assert.ok(e.errors.some((m) => m.includes('COOKIE_SECURE')));
});

test('Leerstrings zählen wie nicht gesetzt', () => {
  const c = loadConfig({ ...base, PORT: '', HOST: '  ', COOKIE_SECURE: '' });
  assert.equal(c.port, 4174);
  assert.equal(c.host, '127.0.0.1');
  const e = fehler({ DATABASE_URL: '', REGISTRATION: 'open' });
  assert.ok(e.errors.some((m) => m.includes('DATABASE_URL')));
});

test('Fehlermeldungen enthalten weder Passwort noch Team-Code', () => {
  const e = fehler({
    DATABASE_URL: 'mysql://join:geheimesPW@host/db',
    REGISTRATION: 'code',
    REGISTRATION_CODE: 'kurzGEHEIM',
    PORT: 'abc',
  });
  assert.ok(!e.message.includes('geheimesPW'));
  assert.ok(!e.message.includes('kurzGEHEIM'));
  const e2 = fehler({ DATABASE_URL: 'postgres://join:geheimesPW@', REGISTRATION: 'bogus' });
  assert.ok(!e2.message.includes('geheimesPW'));
});

test('redactUrl entfernt Userinfo', () => {
  assert.equal(redactUrl('postgres://join:geheim@127.0.0.1:55432/join'), 'postgres://127.0.0.1:55432/join');
  assert.equal(redactUrl('kein-url'), '<ungültige URL>');
});

test('DEFAULTS ist eingefroren und UPLOAD_MAX_BYTES passt zu LIMITS.attachmentBytes', () => {
  assert.ok(Object.isFrozen(DEFAULTS));
  assert.equal(DEFAULTS.UPLOAD_MAX_BYTES, String(LIMITS.attachmentBytes));
});

async function parseEnvExample() {
  const text = await readFile(new URL('../../.env.example', import.meta.url), 'utf8');
  const out = {};
  for (const line of text.split('\n')) {
    const l = line.trim();
    if (!l || l.startsWith('#')) continue;
    const i = l.indexOf('=');
    out[l.slice(0, i)] = l.slice(i + 1);
  }
  return out;
}

test('.env.example stimmt mit DEFAULTS überein (REGISTRATION dokumentiert abweichend)', async () => {
  const env = await parseEnvExample();
  for (const [k, v] of Object.entries(DEFAULTS)) {
    assert.ok(k in env, `${k} fehlt in .env.example`);
    if (k === 'REGISTRATION') {
      assert.equal(env[k], 'open');
      assert.equal(v, 'code');
    } else {
      assert.equal(env[k], v, k);
    }
  }
});

test('.env.example enthält nur Platzhalter, keine Zufallsgeheimnisse', async () => {
  const env = await parseEnvExample();
  assert.ok(env.DATABASE_URL.includes('change-me'));
  assert.ok(env.POSTGRES_PASSWORD.includes('change-me'));
  assert.ok(env.REGISTRATION_CODE.includes('change-me'));
  for (const [k, v] of Object.entries(env)) {
    assert.ok(!/^[A-Za-z0-9+/]{24,}={0,2}$/.test(v), `${k} wirkt wie ein Geheimnis`);
  }
});

test('.env.example ist ladbar mit loadConfig', async () => {
  const env = await parseEnvExample();
  const c = loadConfig(env);
  assert.equal(c.registration, 'open');
  assert.equal(c.port, 4174);
});
