// Log-Audit (D-13): Ein echter Server durchläuft Konto, Import, 500-Pfad und Rate-Limit. In stdout,
// stderr und console darf dabei nichts Personenbezogenes landen.
// @ts-check
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { format } from 'node:util';
import { buildExport } from '../../src/data/export.js';
import { keysBetween } from '../../src/data/fractional-index.js';
import { createApp } from '../app.mjs';
import { loadConfig } from '../config.mjs';
import { createCombinedServer } from '../main.mjs';
import { createCountingHasher, SAME_ORIGIN } from './helpers/auth.mjs';
import { createTestDb, dbSkipReason } from './helpers/test-db.mjs';

const RUN = randomBytes(6).toString('hex');
const EMAIL = `audit-${RUN}@example.org`;
const PASSWORD = `Audit-Passwort-${RUN}`;
const WRONG_PASSWORD = `Falsches-Passwort-${RUN}`;
const CODE = `audit-code-${RUN}`;
const NAME = `Auditperson-${RUN}`;
const TASK_TITLE = `AUDIT-BODY-${RUN}`;

const SECRETS = [EMAIL, PASSWORD, WRONG_PASSWORD, CODE, NAME, 'AUDIT-BODY-', 'geheim'];
const ADDRESSES = [
  ['IPv4', /\b\d{1,3}(\.\d{1,3}){3}\b/],
  ['IPv6-Loopback', /::1\b/],
  ['IPv4-mapped', /::ffff:/i],
  ['IPv6-Kette', /\b[0-9a-f]{1,4}(:[0-9a-f]{1,4}){3,7}\b/i],
];

/** Fängt console und beide Prozessströme ab, solange fn läuft. @param {() => Promise<void>} fn */
async function capture(fn) {
  /** @type {string[]} */
  const chunks = [];
  const con = /** @type {any} */ (console);
  const streams = /** @type {any[]} */ ([process.stdout, process.stderr]);
  const methods = ['log', 'info', 'warn', 'error', 'debug'];
  const originals = methods.map((m) => con[m]);
  const writes = [process.stdout.write, process.stderr.write];
  methods.forEach((m) => { con[m] = (/** @type {any[]} */ ...args) => { chunks.push(`${format(...args)}\n`); }; });
  streams.forEach((stream, i) => {
    stream.write = (/** @type {any} */ chunk, /** @type {any[]} */ ...rest) => {
      // node --test meldet seine Ereignisse binär (V8-Serialisierung) über stdout: durchreichen,
      // sonst gehen Testergebnisse verloren und der Mitschnitt enthält Runner-Daten
      if (chunk?.[0] === 0xff && chunk[1] === 0x0f) return writes[i].call(stream, chunk, ...rest);
      chunks.push(Buffer.from(chunk).toString('utf8'));
      rest.find((a) => typeof a === 'function')?.();
      return true;
    };
  });
  try {
    await fn();
  } finally {
    methods.forEach((m, i) => { con[m] = originals[i]; });
    streams.forEach((s, i) => { s.write = writes[i]; });
  }
  return chunks.join('');
}

/** Kleine Export-Datei mit einem Task, dessen Titel nie im Log stehen darf. */
async function exportFile() {
  const at = '2026-01-02T03:04:05.000Z';
  const stamp = (/** @type {object} */ extra) => ({ id: randomUUID(), version: 1, createdAt: at, updatedAt: at, ...extra });
  const [order] = keysBetween(null, null, 1);
  const column = stamp({ title: 'Audit', isDone: false, wipLimit: null, order });
  const task = stamp({
    title: TASK_TITLE, description: '', columnId: column.id, order, priority: 'medium', dueDate: null,
    labelIds: [], assigneeIds: [], subtasks: [], archived: false,
  });
  return JSON.stringify(await buildExport({ columns: [column], labels: [], contacts: [], tasks: [task], attachments: [], meta: {} }));
}

describe('Log-Audit', { skip: await dbSkipReason() }, () => {
  /** @type {any} */ let db;
  /** @type {any} */ let server;
  let base = '';
  let breakVerify = false;

  before(async () => {
    db = await createTestDb();
    const config = loadConfig({
      DATABASE_URL: 'postgres://u:p@127.0.0.1:1/x',
      REGISTRATION: 'code',
      REGISTRATION_CODE: CODE,
      COOKIE_SECURE: 'false',
    });
    const fast = createCountingHasher();
    const hasher = Object.assign(Object.create(fast), {
      verifyPassword: async (/** @type {string} */ password, /** @type {string} */ hash) => {
        // Die Meldung trägt absichtlich Personenbezug: Genau er darf nicht im Log erscheinen
        if (breakVerify) throw new Error(`geheim ${EMAIL} ${password}`);
        return fast.verifyPassword(password, hash);
      },
    });
    const limits = { loginEmail: { limit: 3, windowMs: 60_000 } };
    // Ohne getIp: So laufen getConnInfo und der Fehlerpfad von @hono/node-server wie im Betrieb mit
    server = createCombinedServer({ app: createApp({ sql: db.sql, config, hasher, limits }) });
    await new Promise((ok) => server.listen(0, '127.0.0.1', () => ok(undefined)));
    base = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    server?.closeAllConnections();
    if (server) await new Promise((ok) => server.close(ok));
    await db?.drop();
  });

  let cookie = '';
  /** @param {string} path @param {unknown} body @param {number} expected */
  async function send(path, body, expected) {
    const res = await fetch(`${base}${path}`, {
      method: 'POST',
      headers: { ...SAME_ORIGIN, origin: base, ...(cookie && { cookie }) },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });
    const text = await res.text();
    assert.equal(res.status, expected, `${path}: ${text}`);
    const session = res.headers.getSetCookie().find((c) => c.startsWith('join_session='))?.split(';')[0];
    if (session) cookie = session === 'join_session=' ? '' : session;
  }

  test('stdout, stderr und console bleiben ohne Personenbezug', async () => {
    const file = await exportFile();
    const login = (/** @type {string} */ password, /** @type {number} */ status) =>
      send('/api/auth/login', { email: EMAIL, password }, status);

    const output = await capture(async () => {
      await send('/api/auth/signup', { name: NAME, email: EMAIL, password: PASSWORD, code: `falsch-${CODE}` }, 403);
      await send('/api/auth/signup', { name: NAME, email: EMAIL, password: PASSWORD, code: CODE }, 201);
      await login(WRONG_PASSWORD, 401);
      await login(PASSWORD, 200);
      await send(`/api/import?importId=${randomUUID()}`, file, 200);
      await send(`/api/import?importId=${randomUUID()}`, `{"kaputt":"${TASK_TITLE}"`, 422);
      await send('/api/auth/delete-account', { password: WRONG_PASSWORD }, 403);
      breakVerify = true;
      await login(PASSWORD, 500);
      breakVerify = false;
      await send('/api/auth/delete-account', { password: PASSWORD }, 204);
      // Konto ist weg. Limit 3 je E-Mail, ein Platz ist durch das falsche Passwort beim Löschen belegt
      for (let i = 0; i < 2; i++) await login(WRONG_PASSWORD, 401);
      await login(WRONG_PASSWORD, 429);
    });

    // Gegenprobe: Ohne diese Zeile würde auch ein wirkungsloser Mitschnitt bestehen
    const internal = output.split('\n').filter((line) => line.startsWith('500 POST /api/auth/login'));
    assert.equal(internal.length, 1, output);
    for (const secret of SECRETS) assert.ok(!output.includes(secret), `Log enthält ${secret}`);
    for (const [label, pattern] of ADDRESSES) assert.doesNotMatch(output, /** @type {RegExp} */ (pattern), String(label));
  });
});

const SERVER_DIR = fileURLToPath(new URL('..', import.meta.url));

/** Alle .mjs des Servers ohne Tests und Abhängigkeiten. @param {string} dir @returns {string[]} */
const sources = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  if (entry.isDirectory()) return ['test', 'node_modules'].includes(entry.name) ? [] : sources(join(dir, entry.name));
  return entry.name.endsWith('.mjs') ? [join(dir, entry.name)] : [];
});

const LOGGER = /hono\/logger|\blogger\(/;
const PERSONAL = /\.message\b|\.stack\b|\breq\.url\b|\breq\.json\b|\breq\.text\b|\bremote\b|\bip\b/;
// Benannte Ausnahmen, beide mit selbst formulierten Meldungen ohne Personenbezug:
const ALLOWED = [
  // MigrationError nennt nur Dateiname und Prüfsumme; migrate läuft von Hand
  ['db/migrate-cli.mjs', 'console.error(`migrate fehlgeschlagen: ${err.message}`);'],
  // Startfehler (StartError, MigrationError) vor dem ersten Request, Zugangsdaten sind geschwärzt
  ['main.mjs', 'console.error(err.message);'],
];

test('server/ bindet keinen Request-Logger ein und loggt keine Request-Daten', () => {
  const files = sources(SERVER_DIR);
  assert.ok(files.length > 10, `zu wenige Quellen gefunden: ${files.length}`);
  const findings = [];
  for (const path of files) {
    const name = relative(SERVER_DIR, path).replaceAll('\\', '/');
    readFileSync(path, 'utf8').split(/\r?\n/).forEach((raw, i) => {
      const line = raw.trim();
      const personal = line.includes('console.') && PERSONAL.test(line)
        && !ALLOWED.some(([file, text]) => file === name && text === line);
      if (LOGGER.test(line) || personal) findings.push(`${name}:${i + 1}: ${line}`);
    });
  }
  assert.deepEqual(findings, []);
});
