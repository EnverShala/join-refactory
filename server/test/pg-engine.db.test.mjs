import { after, afterEach, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import postgres from 'postgres';
import { MemoryEngine } from '../../src/data/memory-engine.js';
import { PgEngine, WRITE_LOCK } from '../db/pg-engine.mjs';
import { createTestDb, dbSkipReason } from './helpers/test-db.mjs';
import { makeRepoFactory, resetDb } from './helpers/pg-repo.mjs';

const TS = '2026-01-02T03:04:05.678Z';
const col = (o = {}) => ({
  id: randomUUID(), title: 'C', order: 'a0', isDone: false, wipLimit: null, version: 1, createdAt: TS, updatedAt: TS, ...o,
});
const task = (columnId, o = {}) => ({
  id: randomUUID(), title: 'T', description: '', columnId, order: 'a0', priority: 'medium', dueDate: null,
  archived: false, labelIds: [], assigneeIds: [], subtasks: [], version: 1, createdAt: TS, updatedAt: TS, ...o,
});
const att = (taskId, bytes, o = {}) => ({
  id: randomUUID(), taskId, name: 'a.png', type: 'image/png', size: bytes.length,
  blob: new Blob([Uint8Array.from(bytes)], { type: 'image/png' }), version: 1, createdAt: TS, updatedAt: TS, ...o,
});
const isCode = (code) => (e) => e?.code === code;

describe('PgEngine: Randfälle gegen Postgres', { skip: await dbSkipReason() }, () => {
  let db;
  let factory;
  let sql;
  let repo;
  let engine;
  before(async () => {
    db = await createTestDb();
    sql = db.sql;
    factory = makeRepoFactory(sql);
  });
  after(async () => {
    await db?.drop();
  });
  beforeEach(async () => {
    await resetDb(sql);
    repo = factory.create({ by: 'edge' });
    engine = new PgEngine(sql, { by: 'edge' });
  });
  afterEach(() => factory.closeAll());

  const doneIds = async () => (await repo.columns.list()).filter((c) => c.isDone).map((c) => c.id);
  const logCount = async () => (await sql`select count(*)::int as n from change_log`)[0].n;

  describe('Erledigt-Invariante', () => {
    test('setDoneColumn: neue Erledigt-Spalte hinter der alten und davor, ohne CONFLICT', async () => {
      const a = await repo.columns.create({ title: 'A' });
      const b = await repo.columns.create({ title: 'B' });
      await repo.setDoneColumn(a.id);
      await repo.setDoneColumn(b.id); // neue hinter alter
      assert.deepEqual(await doneIds(), [b.id]);
      await repo.setDoneColumn(a.id); // neue vor alter
      assert.deepEqual(await doneIds(), [a.id]);
    });

    test('setDoneColumn(null): keine Erledigt-Spalte mehr', async () => {
      const a = await repo.columns.create({ title: 'A' });
      await repo.setDoneColumn(a.id);
      await repo.setDoneColumn(null);
      assert.deepEqual(await doneIds(), []);
    });

    test('setDoneColumn: create/update/restoreDeleted erzeugen nie zwei Erledigt-Spalten (WR-04)', async () => {
      const a = await repo.columns.create({ title: 'A', isDone: true });
      const b = await repo.columns.create({ title: 'B', isDone: true });
      assert.deepEqual(await doneIds(), [b.id]);
      const a2 = (await repo.columns.list()).find((c) => c.id === a.id);
      await repo.columns.update(a.id, { version: a2.version, isDone: true });
      assert.deepEqual(await doneIds(), [a.id]);
      const aNow = (await repo.columns.list()).find((c) => c.id === a.id);
      const snap = await repo.columns.delete(a.id, { version: aNow.version });
      await repo.setDoneColumn(b.id);
      await repo.columns.restoreDeleted(snap);
      assert.deepEqual(await doneIds(), [b.id]);
    });

    test('zwei Erledigt-Spalten in einer Tx: CONFLICT beim Commit, nichts bleibt zurück', async () => {
      const c1 = col({ isDone: true, order: 'a0' });
      const c2 = col({ isDone: true, order: 'a1' });
      await assert.rejects(
        () => engine.tx(['columns'], 'readwrite', async (s) => {
          await s.columns.put(c1);
          await s.columns.put(c2);
        }),
        (e) => e?.code === 'CONFLICT' && e?.reason === 'constraint',
      );
      assert.equal((await sql`select count(*)::int as n from columns`)[0].n, 0);
    });

    test('replaceAll mit zwei Erledigt-Spalten: CONFLICT, vorheriger Bestand unverändert', async () => {
      const keep = await repo.columns.create({ title: 'Bleibt' });
      const parsed = {
        columns: [col({ isDone: true, order: 'a0' }), col({ isDone: true, order: 'a1' })],
        labels: [], contacts: [], tasks: [], attachments: [], meta: {},
      };
      // Beobachtet: das Repository prüft nicht vorab, die deferrable Constraint meldet CONFLICT beim Commit.
      await assert.rejects(() => repo.replaceAll(parsed), isCode('CONFLICT'));
      assert.deepEqual((await repo.columns.list()).map((c) => c.id), [keep.id]);
    });
  });

  describe('Reset-Pfade und meta', () => {
    const origin = async () => (await sql`select value from meta where key = 'schema_origin'`)[0]?.value;

    test('clearAll und replaceAll lassen schema_origin bestehen, exportSnapshot zeigt es nicht', async () => {
      await repo.columns.create({ title: 'A' });
      await repo.clearAll();
      assert.equal(await origin(), 'join-v2');
      await repo.replaceAll({ columns: [col()], labels: [], contacts: [], tasks: [], attachments: [], meta: { x: 1 } });
      assert.equal(await origin(), 'join-v2');
      const snap = await repo.exportSnapshot();
      assert.equal('schema_origin' in snap.meta, false);
      assert.equal(snap.meta.x, 1);
      assert.equal(snap.columns.length, 1);
    });

    test('Engine blendet schema_origin aus und verbietet Schreiben darauf', async () => {
      await engine.tx(['meta'], 'readonly', async (s) => {
        assert.equal(await s.meta.get('schema_origin'), undefined);
        assert.equal((await s.meta.getAll()).some((r) => r.key === 'schema_origin'), false);
      });
      await assert.rejects(() => engine.tx(['meta'], 'readwrite', (s) => s.meta.put({ key: 'schema_origin', value: 'x' })), /reserved meta key/);
      await assert.rejects(() => engine.tx(['meta'], 'readwrite', (s) => s.meta.delete('schema_origin')), /reserved meta key/);
      assert.equal(await origin(), 'join-v2');
    });

    test('meta-Werte mit beliebigem JSON round-trippen', async () => {
      const values = { n: null, o: { a: [1, 'x', null] }, z: 42, s: 'text', b: false };
      await engine.tx(['meta'], 'readwrite', async (s) => {
        for (const [key, value] of Object.entries(values)) await s.meta.put({ key, value });
      });
      await engine.tx(['meta'], 'readonly', async (s) => {
        for (const [key, value] of Object.entries(values)) assert.deepEqual((await s.meta.get(key)).value, value, key);
      });
    });

    test('Repository: persist/demoSeeded überleben clearAll', async () => {
      await engine.tx(['meta'], 'readwrite', async (s) => {
        await s.meta.put({ key: 'persist', value: { at: TS } });
        await s.meta.put({ key: 'demoSeeded', value: true });
      });
      await repo.clearAll();
      await engine.tx(['meta'], 'readonly', async (s) => {
        assert.deepEqual((await s.meta.get('persist')).value, { at: TS });
        assert.equal((await s.meta.get('demoSeeded')).value, true);
      });
    });
  });

  describe('Rollback und Transaktionsregeln', () => {
    test('Fehler in fn rollt zurück: Zeile fehlt, change_log unverändert, Originalfehler', async () => {
      const before = await logCount();
      const boom = new Error('boom');
      await assert.rejects(
        () => engine.tx(['columns'], 'readwrite', async (s) => {
          await s.columns.put(col());
          throw boom;
        }),
        (e) => e === boom,
      );
      assert.equal((await sql`select count(*)::int as n from columns`)[0].n, 0);
      assert.equal(await logCount(), before);
    });

    test('readonly-Tx: Schreiben wirft, fremder Store und Index und Store werden abgelehnt', async () => {
      await assert.rejects(() => engine.tx(['columns'], 'readonly', (s) => s.columns.put(col())), /readonly transaction/);
      await assert.rejects(() => engine.tx(['columns'], 'readonly', (s) => s.columns.delete('x')), /readonly transaction/);
      await assert.rejects(() => engine.tx(['columns'], 'readonly', (s) => s.columns.clear()), /readonly transaction/);
      await assert.rejects(() => engine.tx(['columns'], 'readonly', async (s) => s.tasks), /not in transaction/);
      await assert.rejects(() => engine.tx(['columns'], 'readonly', (s) => s.columns.getAllByIndex('nope')), /unknown index/);
      await assert.rejects(() => engine.tx(['nope'], 'readonly', async () => 1), /unknown store/);
    });
  });

  describe('Parität zu MemoryEngine', () => {
    test('getAll und alle Indizes liefern dieselbe ID-Reihenfolge', async () => {
      const cols = ['B0', 'a0', 'Z1', 'b1'].map((order) => col({ order }));
      const [c0, c1] = cols;
      const tasks = [
        task(c0.id, { order: 'a0' }), task(c0.id, { order: 'a0' }), task(c0.id, { order: 'B1' }),
        task(c1.id, { order: 'Z0' }), task(c1.id, { order: 'a5' }), task(c1.id, { order: 'a5' }),
      ];
      const atts = [att(tasks[0].id, [1]), att(tasks[0].id, [2]), att(tasks[3].id, [3]), att(tasks[3].id, [4])];
      const mem = new MemoryEngine();
      const stores = ['columns', 'tasks', 'attachments'];
      const fill = async (e) => e.tx(stores, 'readwrite', async (s) => {
        for (const c of cols) await s.columns.put(c);
        for (const t of tasks) await s.tasks.put(t);
        for (const a of atts) await s.attachments.put(a);
      });
      await fill(mem);
      await fill(engine);
      const ids = (rows) => rows.map((r) => r.id);
      const probe = (e) => e.tx(stores, 'readonly', async (s) => ({
        columns: ids(await s.columns.getAll()),
        tasks: ids(await s.tasks.getAll()),
        attachments: ids(await s.attachments.getAll()),
        byOrder: ids(await s.columns.getAllByIndex('byOrder')),
        byOrderEq: ids(await s.columns.getAllByIndex('byOrder', 'a0')),
        byColumn: ids(await s.tasks.getAllByIndex('byColumn')),
        byColumnEq0: ids(await s.tasks.getAllByIndex('byColumn', c0.id)),
        byColumnEq1: ids(await s.tasks.getAllByIndex('byColumn', c1.id)),
        byTask: ids(await s.attachments.getAllByIndex('byTask')),
        byTaskEq: ids(await s.attachments.getAllByIndex('byTask', tasks[3].id)),
      }));
      assert.deepEqual(await probe(engine), await probe(mem));
      mem.close();
    });

    test('meta.getAll sortiert nach Code-Units, nicht nach Locale (WR-04)', async () => {
      const keys = ['alpha', 'Zeta', 'beta', 'Beta', '_x', '1', 'ä', 'a'];
      const mem = new MemoryEngine();
      const fill = (e) => e.tx(['meta'], 'readwrite', async (s) => {
        for (const key of keys) await s.meta.put({ key, value: key });
      });
      await fill(mem);
      await fill(engine);
      const probe = (e) => e.tx(['meta'], 'readonly', async (s) => (await s.meta.getAll()).map((r) => r.key));
      const got = await probe(engine);
      assert.deepEqual(got, await probe(mem));
      assert.ok(got.indexOf('Zeta') < got.indexOf('alpha'));
      mem.close();
    });

    test('get/delete mit undefined/null: kein fremder Datensatz, kein Treiberfehler (CR-01)', async () => {
      const c = col();
      await engine.tx(['columns', 'meta'], 'readwrite', async (s) => {
        await s.columns.put(c);
        await s.meta.put({ key: 'demoSeeded', value: true });
      });
      await engine.tx(['columns', 'meta'], 'readonly', async (s) => {
        for (const k of [undefined, null]) {
          assert.equal(await s.columns.get(k), undefined);
          assert.equal(await s.meta.get(k), undefined);
        }
      });
      await engine.tx(['columns', 'meta'], 'readwrite', async (s) => {
        await s.columns.delete(undefined);
        await s.meta.delete(null);
      });
      assert.equal(await repo.meta.get(undefined), undefined);
      assert.equal(await repo.meta.get('demoSeeded'), true);
      assert.deepEqual((await repo.columns.list()).map((x) => x.id), [c.id]);
    });

    test('Schlüssel mit falschem Typ: wie MemoryEngine, Tx läuft weiter (WR-03)', async () => {
      const c = col();
      const t = task(c.id);
      const a = att(t.id, [1]);
      const stores = ['columns', 'tasks', 'attachments', 'meta'];
      const mem = new MemoryEngine();
      const fill = (e) => e.tx(stores, 'readwrite', async (s) => {
        await s.columns.put(c);
        await s.tasks.put(t);
        await s.attachments.put(a);
        await s.meta.put({ key: 'k', value: 1 });
      });
      await fill(mem);
      await fill(engine);
      const probe = (e) => e.tx(stores, 'readwrite', async (s) => {
        const out = {
          getX: await s.columns.get('x'),
          getUpper: await s.columns.get(c.id.toUpperCase()),
          getNum: await s.tasks.get(42),
          metaNum: await s.meta.get(1),
          byColumnX: (await s.tasks.getAllByIndex('byColumn', 'x')).length,
          byTaskUpper: (await s.attachments.getAllByIndex('byTask', t.id.toUpperCase())).length,
          byOrderNum: (await s.columns.getAllByIndex('byOrder', 5)).length,
        };
        await s.columns.delete('x');
        await s.tasks.delete(t.id.toUpperCase());
        // Folgeabfrage in derselben Tx funktioniert, die Daten sind unverändert.
        out.after = (await s.tasks.get(t.id))?.id;
        return out;
      });
      assert.deepEqual(await probe(engine), await probe(mem));
      assert.equal((await probe(engine)).after, t.id);
      mem.close();
    });

    test('Text-Schlüssel mit Lone Surrogate oder NUL treffen nichts, Tx läuft weiter (WR-01, Iteration 2)', async () => {
      const c = col();
      const stores = ['columns', 'meta'];
      const mem = new MemoryEngine();
      const fill = (e) => e.tx(stores, 'readwrite', async (s) => {
        await s.columns.put(c);
        await s.meta.put({ key: '\uFFFD', value: 'ersatz' });
      });
      await fill(mem);
      await fill(engine);
      const probe = (e) => e.tx(stores, 'readwrite', async (s) => {
        const out = {
          getHigh: await s.meta.get('\ud800'),
          getNul: await s.meta.get('a\0b'),
          byOrderNul: (await s.columns.getAllByIndex('byOrder', 'a\0')).length,
          byOrderLone: (await s.columns.getAllByIndex('byOrder', 'a0\ud800')).length,
        };
        await s.meta.delete('\udc00');
        await s.meta.delete('a\0');
        // Folgeabfragen in derselben Tx funktionieren, '\uFFFD' steht noch.
        out.after = await s.meta.get('\uFFFD');
        out.metaAll = await s.meta.getAll();
        out.byOrder = (await s.columns.getAllByIndex('byOrder', 'a0')).map((x) => x.id);
        return out;
      });
      const got = await probe(engine);
      assert.deepEqual(got, await probe(mem));
      assert.equal(got.getHigh, undefined);
      assert.deepEqual(got.after, { key: '\uFFFD', value: 'ersatz' });
      assert.deepEqual(got.byOrder, [c.id]);
      mem.close();
    });
  });

  describe('Round-Trip', () => {
    test('Spalten, Tasks, Kontakte und Zeitstempel bleiben exakt erhalten', async () => {
      const c1 = col({ wipLimit: 99 });
      const c2 = col({ wipLimit: null, order: 'a1' });
      const lab = [randomUUID(), randomUUID(), randomUUID()];
      const subs = [{ id: randomUUID(), title: 'S1', done: false }, { id: randomUUID(), title: 'S2', done: true }];
      const ts = '2026-12-31T23:59:59.999Z';
      const tasks = [
        task(c1.id, { dueDate: '0100-03-05', labelIds: lab, assigneeIds: [lab[2], lab[0]], subtasks: subs, createdAt: ts, updatedAt: ts }),
        task(c1.id, { dueDate: '9999-12-31', order: 'a1' }),
        task(c2.id, { dueDate: null }),
      ];
      const contact = { id: randomUUID(), name: 'N', email: '', phone: '', version: 1, createdAt: TS, updatedAt: TS };
      await engine.tx(['columns', 'tasks', 'contacts'], 'readwrite', async (s) => {
        await s.columns.put(c1);
        await s.columns.put(c2);
        for (const t of tasks) await s.tasks.put(t);
        await s.contacts.put(contact);
      });
      await engine.tx(['columns', 'tasks', 'contacts'], 'readonly', async (s) => {
        assert.deepEqual(await s.columns.get(c1.id), c1);
        assert.deepEqual(await s.columns.get(c2.id), c2);
        for (const t of tasks) assert.deepEqual(await s.tasks.get(t.id), t);
        assert.deepEqual(await s.contacts.get(contact.id), contact);
      });
    });

    test('Blob: Bytes, Typ und Größe bleiben erhalten, Löschen und Kaskade entfernen Blob-Zeilen', async () => {
      const c = col();
      const t = task(c.id);
      const bytes = [1, 2, 3, 0, 255, 128, 7, 9];
      const a = att(t.id, bytes);
      const a2 = att(t.id, [5, 5]);
      await engine.tx(['columns', 'tasks', 'attachments'], 'readwrite', async (s) => {
        await s.columns.put(c);
        await s.tasks.put(t);
        await s.attachments.put(a);
        await s.attachments.put(a2);
      });
      await engine.tx(['attachments'], 'readonly', async (s) => {
        const got = await s.attachments.get(a.id);
        assert.equal(got.blob.type, 'image/png');
        assert.equal(got.blob.size, bytes.length);
        assert.equal(got.size, bytes.length);
        assert.deepEqual([...new Uint8Array(await got.blob.arrayBuffer())], bytes);
      });
      const blobs = async () => (await sql`select count(*)::int as n from attachment_blobs`)[0].n;
      assert.equal(await blobs(), 2);
      await engine.tx(['attachments'], 'readwrite', (s) => s.attachments.delete(a.id));
      assert.equal(await blobs(), 1);
      await engine.tx(['tasks'], 'readwrite', (s) => s.tasks.delete(t.id));
      assert.equal(await blobs(), 0);
      assert.equal((await sql`select count(*)::int as n from attachments`)[0].n, 0);
    });
  });

  describe('Fehlerabbildung', () => {
    test('NUL-Zeichen im Task-Titel ergibt VALIDATION', async () => {
      const c = await repo.columns.create({ title: 'C' });
      await assert.rejects(() => repo.tasks.create({ title: 'a\u0000b', columnId: c.id }), isCode('VALIDATION'));
    });

    test('NUL-Zeichen im Subtask-Titel ergibt VALIDATION', async () => {
      const c = await repo.columns.create({ title: 'C' });
      await assert.rejects(
        () => repo.tasks.create({ title: 'T', columnId: c.id, subtasks: [{ title: 'x\u0000y' }] }),
        isCode('VALIDATION'),
      );
    });

    test('NUL-Zeichen direkt in der Engine ergibt VALIDATION (Tabelle und jsonb)', async () => {
      const c = col();
      await assert.rejects(() => engine.tx(['columns'], 'readwrite', (s) => s.columns.put({ ...c, title: 'a\u0000b' })), isCode('VALIDATION'));
      await engine.tx(['columns'], 'readwrite', (s) => s.columns.put(c));
      await assert.rejects(
        () => engine.tx(['tasks'], 'readwrite', (s) => s.tasks.put(task(c.id, { subtasks: [{ id: randomUUID(), title: 'x\u0000', done: false }] }))),
        isCode('VALIDATION'),
      );
    });

    test('DB erzwingt Anhangstyp, -größe, sort_key und Label-Farbe auch an der Validierung vorbei (WR-06)', async () => {
      const c = col();
      const t = task(c.id);
      await engine.tx(['columns', 'tasks'], 'readwrite', async (s) => {
        await s.columns.put(c);
        await s.tasks.put(t);
      });
      const label = { id: randomUUID(), name: 'L', color: 'cyan', version: 1, createdAt: TS, updatedAt: TS };
      const bad = [
        ['attachments', att(t.id, [1], { type: 'image/svg+xml' })],
        ['attachments', att(t.id, [1], { type: 'text/html' })],
        ['attachments', att(t.id, [1], { size: 5 * 1024 * 1024 + 1 })],
        ['columns', col({ order: 'a-0' })],
        ['columns', col({ order: 'ä0' })],
        ['tasks', task(c.id, { order: 'a'.repeat(65) })],
        ['labels', { ...label, color: 'magenta' }],
      ];
      for (const [store, record] of bad) {
        await assert.rejects(() => engine.tx([store], 'readwrite', (s) => s[store].put(record)), isCode('VALIDATION'), `${store} ${JSON.stringify(record.type ?? record.order ?? record.color ?? record.size)}`);
      }
      await engine.tx(['labels', 'attachments'], 'readwrite', async (s) => {
        await s.labels.put(label);
        await s.attachments.put(att(t.id, [1], { type: 'image/webp' }));
      });
      assert.equal((await sql`select count(*)::int as n from attachments`)[0].n, 1);
    });

    test('Blob-Bytes sind an size und an 5 MiB gebunden (WR-02, Iteration 2)', async () => {
      const c = col();
      const t = task(c.id);
      await engine.tx(['columns', 'tasks'], 'readwrite', async (s) => {
        await s.columns.put(c);
        await s.tasks.put(t);
      });
      const big = new Uint8Array(6 * 1024 * 1024);
      const bigBlob = new Blob([big], { type: 'image/png' });
      const bad = [
        ['size kleiner als Bytes', att(t.id, [1, 2], { size: 1 })],
        ['size größer als Bytes', att(t.id, [1], { size: 2 })],
        ['6 MiB mit size 1', att(t.id, [1], { size: 1, blob: bigBlob })],
        ['6 MiB mit passender size', att(t.id, [1], { size: big.length, blob: bigBlob })],
        ['ohne Blob', att(t.id, [1], { blob: undefined })],
      ];
      for (const [label, record] of bad) {
        await assert.rejects(() => engine.tx(['attachments'], 'readwrite', (s) => s.attachments.put(record)), isCode('VALIDATION'), label);
      }
      assert.equal((await sql`select count(*)::int as n from attachments`)[0].n, 0);
      assert.equal((await sql`select count(*)::int as n from attachment_blobs`)[0].n, 0);
      // Die DB begrenzt die Bytes auch ohne Engine (attachment_blobs_size_max, 0004).
      const ok = att(t.id, [1]);
      await engine.tx(['attachments'], 'readwrite', (s) => s.attachments.put(ok));
      await assert.rejects(
        () => sql`update attachment_blobs set data = ${Buffer.from(big)} where attachment_id = ${ok.id}`,
        (e) => e?.code === '23514' && e?.constraint_name === 'attachment_blobs_size_max',
      );
    });

    test('Lone Surrogates ergeben überall VALIDATION statt stiller Ersetzung (WR-05)', async () => {
      const c = col();
      await engine.tx(['columns'], 'readwrite', (s) => s.columns.put(c));
      const bad = [
        ['columns', { ...col(), title: 'a\ud800b' }],
        ['tasks', task(c.id, { description: '\udc00' })],
        ['tasks', task(c.id, { subtasks: [{ id: randomUUID(), title: 'x\ud83d', done: false }] })],
        ['meta', { key: 'k', value: { s: '\ud800' } }],
      ];
      for (const [store, record] of bad) {
        await assert.rejects(() => engine.tx([store], 'readwrite', (s) => s[store].put(record)), isCode('VALIDATION'), store);
      }
      await assert.rejects(() => repo.tasks.create({ title: 'a\ud800', columnId: c.id }), isCode('VALIDATION'));
      // Gepaarte Surrogate (Emoji) bleiben exakt erhalten.
      const ok = task(c.id, { title: 'Emoji \u{1F600}', subtasks: [{ id: randomUUID(), title: '\u{1F44D}', done: true }] });
      await engine.tx(['tasks'], 'readwrite', (s) => s.tasks.put(ok));
      await engine.tx(['tasks'], 'readonly', async (s) => assert.deepEqual(await s.tasks.get(ok.id), ok));
      assert.equal((await sql`select count(*)::int as n from tasks`)[0].n, 1);
    });

    test('belegter Write-Lock: lock_timeout greift und ergibt STORAGE_UNAVAILABLE (WR-01)', async () => {
      /** @type {() => void} */
      let release = () => {};
      const held = new Promise((r) => { release = r; });
      /** @type {() => void} */
      let locked = () => {};
      const isLocked = new Promise((r) => { locked = r; });
      const holder = sql.begin(async (tx) => {
        await tx`select pg_advisory_xact_lock(${WRITE_LOCK}::bigint)`;
        locked();
        await held;
      });
      try {
        await isLocked;
        const quick = new PgEngine(sql, { by: 'edge', lockTimeoutMs: 150 });
        const started = Date.now();
        await assert.rejects(() => quick.tx(['columns'], 'readwrite', (s) => s.columns.put(col())), isCode('STORAGE_UNAVAILABLE'));
        assert.ok(Date.now() - started < 5000, 'Timeout greift deutlich vor dem Standardwert');
      } finally {
        release();
        await holder;
      }
      // Nach Freigabe schreibt die Engine normal; die Timeouts waren transaktionslokal.
      await engine.tx(['columns'], 'readwrite', (s) => s.columns.put(col()));
      const [{ lt }] = await sql`select current_setting('lock_timeout') as lt`;
      assert.equal(lt, '0');
    });

    test('unerreichbare DB ergibt STORAGE_UNAVAILABLE', async () => {
      const dead = postgres('postgres://x:y@127.0.0.1:1/x', { max: 1, connect_timeout: 2 });
      try {
        const e = new PgEngine(dead);
        await assert.rejects(() => e.tx(['columns'], 'readonly', (s) => s.columns.getAll()), isCode('STORAGE_UNAVAILABLE'));
        await assert.rejects(() => e.tx(['columns'], 'readwrite', (s) => s.columns.getAll()), isCode('STORAGE_UNAVAILABLE'));
      } finally {
        await dead.end({ timeout: 1 });
      }
    });
  });
});

test('Timeout-Optionen außerhalb 1..2147483647 ms ergeben RangeError im Konstruktor (IN-10)', () => {
  for (const bad of [0, -1, 1.5, 1e12, 2_147_483_648, '100', null]) {
    assert.throws(() => new PgEngine({}, { lockTimeoutMs: /** @type {any} */ (bad) }), RangeError, String(bad));
  }
  assert.throws(() => new PgEngine({}, { statementTimeoutMs: 1e12 }), /statementTimeoutMs/);
  assert.throws(() => new PgEngine({}, { idleInTxTimeoutMs: 0 }), /idleInTxTimeoutMs/);
  assert.doesNotThrow(() => new PgEngine({}, { lockTimeoutMs: 2_147_483_647, statementTimeoutMs: 1 }));
  assert.doesNotThrow(() => new PgEngine({}));
});

describe('PgEngine: inTx-Hook', { skip: await dbSkipReason() }, () => {
  let db;
  let sql;
  before(async () => {
    db = await createTestDb();
    sql = db.sql;
  });
  after(async () => {
    await db?.drop();
  });
  beforeEach(() => resetDb(sql));

  const columnCount = async () => (await sql`select count(*)::int as n from columns`)[0].n;

  test('wird in readwrite und readonly nach fn mit result und mode aufgerufen', async () => {
    const calls = [];
    const engine = new PgEngine(sql, { inTx: async (_tx, result, mode) => { calls.push([result, mode]); } });
    const c = col();
    const w = await engine.tx(['columns'], 'readwrite', async (s) => {
      await s.columns.put(c);
      calls.push('fn');
      return 'geschrieben';
    });
    const r = await engine.tx(['columns'], 'readonly', async () => 'gelesen');
    assert.equal(w, 'geschrieben');
    assert.equal(r, 'gelesen');
    assert.deepEqual(calls, ['fn', ['geschrieben', 'readwrite'], ['gelesen', 'readonly']]);
  });

  test('Fehler im Hook rollt die Schreib-Tx vollständig zurück', async () => {
    const boom = new Error('hook kaputt');
    const engine = new PgEngine(sql, { inTx: async () => { throw boom; } });
    await assert.rejects(() => engine.tx(['columns'], 'readwrite', (s) => s.columns.put(col())), (e) => e === boom);
    assert.equal(await columnCount(), 0);
    assert.equal((await sql`select count(*)::int as n from change_log`)[0].n, 0);
  });

  test('SQL-Fehler im Hook läuft durch mapPgError und rollt zurück', async () => {
    const engine = new PgEngine(sql, { inTx: async (tx) => { await tx`select ${'a\u0000b'}::text`; } });
    await assert.rejects(() => engine.tx(['columns'], 'readwrite', (s) => s.columns.put(col())), isCode('VALIDATION'));
    assert.equal(await columnCount(), 0);
  });

  test('Queries des Hooks laufen in derselben Tx', async () => {
    let seen;
    const engine = new PgEngine(sql, {
      inTx: async (tx) => { [seen] = await tx`select count(*)::int as n from columns`; },
    });
    await engine.tx(['columns'], 'readwrite', (s) => s.columns.put(col()));
    assert.equal(seen.n, 1);
  });

  test('readonly-Hook sieht denselben Snapshot wie fn', async () => {
    const writer = new PgEngine(sql);
    await writer.tx(['columns'], 'readwrite', (s) => s.columns.put(col()));
    let seq;
    let inHook;
    const engine = new PgEngine(sql, {
      inTx: async (tx) => {
        [{ seq }] = await tx`select coalesce(max(seq), 0)::int as seq from change_log`;
        [{ n: inHook }] = await tx`select count(*)::int as n from columns`;
      },
    });
    await engine.tx(['columns'], 'readonly', async (s) => {
      await s.columns.getAll();
      await writer.tx(['columns'], 'readwrite', (w) => w.columns.put(col({ order: 'a1' })));
    });
    assert.equal(typeof seq, 'number');
    assert.equal(seq, 1);
    assert.equal(inHook, 1);
    assert.equal(await columnCount(), 2);
  });
});
