// @ts-check
// Änderungsfeed für das Polling: GET /api/changes?since=N liefert, was ANDERE Instanzen seit dem
// Cursor N geändert haben (nur entity, id, op, nie Inhalte, Urheber oder parent).
// Kann der Feed den Stand nicht lückenlos fortschreiben, antwortet er mit reset: true und der
// Client lädt komplett neu.
import { ValidationError } from '../../src/data/errors.js';
import { isUuid } from '../../src/data/schema.js';

const SINCE_RE = /^\d{1,9}$/;
const MAX_ROWS = 500;

/** @typedef {{ entity: string, id: string, op: 'i' | 'u' | 'd', parent?: string | null }} LogRow */
/** @typedef {{ entity: string, id: string, op: 'upsert' | 'delete' }} Change */

/**
 * Fasst Log-Zeilen (nach seq sortiert) zu einem Eintrag je (entity, id) zusammen, in der Reihenfolge
 * der ersten Nennung. Anhangs-Zeilen zählen als Änderung ihres Tasks und überschreiben nie dessen
 * Löschung (die Kaskade protokolliert Anhänge auch nach dem Task).
 * @param {readonly LogRow[]} rows @returns {Change[]}
 */
export function collapse(rows) {
  /** @type {Map<string, Change>} */
  const changes = new Map();
  for (const { entity, id, op, parent } of rows) {
    if (entity === 'attachments') {
      if (parent && !changes.has(`tasks:${parent}`)) changes.set(`tasks:${parent}`, { entity: 'tasks', id: parent, op: 'upsert' });
      continue;
    }
    changes.set(`${entity}:${id}`, { entity, id, op: op === 'd' ? 'delete' : 'upsert' });
  }
  return [...changes.values()];
}

/**
 * Cursor und Zeilen aus EINEM Stand lesen, damit zwischen beiden nichts dazukommt.
 *
 * Der Feed verlässt sich auf den globalen Schreib-Lock (Advisory-Lock in PgEngine): Nur er sorgt dafür,
 * dass seq in Commit-Reihenfolge und damit lückenlos sichtbar wird. Ohne ihn könnte eine kleinere seq
 * nach einer größeren erscheinen und beim Client fehlen. Beleg: server/test/change-log.db.test.mjs,
 * „Lock-Invariante: 6 parallele Transaktionen bilden zusammenhängende seq-Blöcke je by“.
 * Der Cursor bleibt int (SINCE_RE: höchstens 9 Ziffern): Bei 7 Tagen Aufbewahrung und Teamgröße wird
 * 10^9 nicht erreicht.
 *
 * Nach dem Aufräumen (db/purge.mjs) steht das höchste gelöschte seq in change_log_floor; so fällt der
 * Cursor bei leerem Protokoll nicht auf 0.
 * Der Boden ist zugleich das genaue Reset-Kriterium: Gelöscht wird nur seq <= floor. min(seq) taugt
 * dafür nicht, weil zurückgerollte Schreib-Transaktionen Sequenzwerte verbrauchen (bigserial) und so
 * oberhalb des Bodens Lücken entstehen, ohne dass dem Client etwas fehlt (14-WR-01).
 * @param {any} sql @param {number | null} since @param {string | null} me
 */
function readFeed(sql, since, me) {
  return sql.begin('isolation level repeatable read read only', async (/** @type {any} */ tx) => {
    const [{ cursor, floor }] = await tx`select coalesce(max(seq), (select seq from change_log_floor))::int as cursor,
      (select seq from change_log_floor)::int as floor from change_log`;
    if (since === null) return { cursor, changes: [] };
    const reset = { cursor, changes: [], reset: true };
    // Cursor aus der Zukunft (DB neu aufgesetzt) oder unterhalb des Bodens (Zeilen schon aufgeräumt)
    if (since > cursor || since < floor) return reset;
    // is distinct from: Zeilen ohne Urheber (by null) bleiben sichtbar. Ohne gültige Instanz wird
    // nichts gefiltert (by is distinct from null würde genau die Zeilen ohne Urheber verwerfen).
    const rows = await tx`select entity, id, op, parent from change_log
      where seq > ${since} and (${me}::text is null or by is distinct from ${me}) order by seq limit 501`;
    return rows.length > MAX_ROWS ? reset : { cursor, changes: collapse(rows) };
  });
}

/** @param {any} app @param {{ sql: any }} deps */
export function registerChangesRoute(app, { sql }) {
  app.get('/api/changes', async (/** @type {any} */ c) => {
    const raw = c.req.query('since');
    if (raw !== undefined && !SINCE_RE.test(raw)) throw new ValidationError([{ field: 'since', code: 'invalid' }]);
    const header = c.req.header('x-join-instance');
    const me = isUuid(header) ? header : null;
    return c.json(await readFeed(sql, raw === undefined ? null : Number(raw), me));
  });
}
