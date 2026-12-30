// @ts-check
// Aufräumen abgelaufener Daten (D-15, D-17): Sitzungen, Undo-Einträge, Import-Merker, Änderungsprotokoll.
import { purgeUndo } from './undo-store.mjs';

/**
 * Löscht Import-Merker, die älter als 24 Stunden sind.
 * @param {any} sql
 * @returns {Promise<number>} Anzahl gelöschter Zeilen
 */
export async function purgeImports(sql) {
  const res = await sql`delete from imports where created_at < now() - interval '24 hours'`;
  return res.count;
}

/**
 * Löscht Einträge des Änderungsprotokolls, die älter als `days` Tage sind, und merkt sich in derselben
 * Transaktion das höchste gelöschte seq als Boden (change_log_floor). Ohne den Boden fiele der Cursor
 * nach dem Leeren des Protokolls auf 0 zurück.
 * Gelöscht wird über seq <= maxSeq statt erneut über at: at ist der Beginn der Transaktion und steigt
 * nicht zwingend mit seq. So passen Boden und Löschmenge exakt zusammen. Oberhalb des Bodens können
 * trotzdem Lücken liegen (zurückgerollte Transaktionen verbrauchen seq-Werte); der Feed prüft deshalb
 * gegen den Boden, nicht gegen min(seq).
 * @param {any} sql
 * @param {number} days
 * @returns {Promise<number>} Anzahl gelöschter Zeilen
 */
export function purgeChangeLog(sql, days) {
  return sql.begin(async (/** @type {any} */ tx) => {
    const [{ maxSeq }] = await tx`select max(seq) as "maxSeq" from change_log
      where at < now() - make_interval(days => ${days})`;
    if (maxSeq === null) return 0;
    const res = await tx`delete from change_log where seq <= ${maxSeq}`;
    await tx`update change_log_floor set seq = greatest(seq, ${maxSeq})`;
    return res.count;
  });
}

/**
 * Alle Aufräumjobs parallel. Ein Fehler bricht die anderen nicht ab; gemeldet wird nur ein fester Text,
 * damit keine Daten aus Fehlermeldungen ins Log gelangen.
 * @param {{ sql: any, store: { purgeExpired: () => Promise<number> }, config: { changeLogRetentionDays: number } }} deps
 * @returns {Promise<{ sessions: number | null, undo: number | null, imports: number | null, changeLog: number | null }>}
 *   Anzahl gelöschter Einträge je Job, null bei Fehler
 */
export async function runPurge({ sql, store, config }) {
  /** @param {() => Promise<number>} job @param {string} message */
  const run = async (job, message) => {
    try {
      return await job();
    } catch {
      console.error(message);
      return null;
    }
  };
  const [sessions, undo, imports, changeLog] = await Promise.all([
    run(() => store.purgeExpired(), 'Sitzungs-Aufräumen fehlgeschlagen.'),
    run(() => purgeUndo(sql), 'Undo-Aufräumen fehlgeschlagen.'),
    run(() => purgeImports(sql), 'Import-Aufräumen fehlgeschlagen.'),
    run(() => purgeChangeLog(sql, config.changeLogRetentionDays), 'Änderungsprotokoll-Aufräumen fehlgeschlagen.'),
  ]);
  return { sessions, undo, imports, changeLog };
}
