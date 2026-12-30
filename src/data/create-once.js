// @ts-check
// Idempotentes Anlegen (Review WR-04): Die id entsteht einmal je Dialogsitzung bzw. je Bild.
// Kam eine Anlage trotz Timeout oder Verbindungsabbruch an, meldet die Wiederholung mit derselben
// id CONFLICT exists. Dann gilt der Datensatz als angelegt, statt ein Duplikat zu erzeugen.
// Eingaben seit dem ersten Versuch gehen nicht verloren (Review-Iteration 2, WR-01): Sie werden als
// versioniertes Update auf den gespeicherten Stand nachgeschrieben, kein stilles Verwerfen.
// Basis des Updates ist die Version, die der Aufrufer kennt (Review-Iteration 3, WR-01): ohne bekannten
// Stand die eigene Anlage (1), nach einer Konfliktmeldung der dann geladene Stand. Eine fremde Änderung
// dazwischen ergibt so CONFLICT statt eines stillen Überschreibens.
import { ConflictError } from './errors.js';

/** @param {unknown} error */
export const isExists = (error) => /** @type {any} */ (error)?.code === 'CONFLICT' && /** @type {any} */ (error)?.reason === 'exists';

/**
 * Meldung zu einem späten Fehler (abgelöster Dialog, 12-IN-14): Ist die Aufgabe gelöscht, führt "öffne sie
 * und versuche es noch einmal" ins Leere. Fehlt nur eine Spalte oder ein Label, gibt es die Aufgabe noch.
 * @param {unknown} error
 * @returns {'server.gone.task' | 'task.error.late'}
 */
export function lateMessageKey(error) {
  const err = /** @type {any} */ (error);
  // Serverantworten ohne entity liefern '' (wire.js).
  const gone = (err?.code === 'NOT_FOUND' && (!err.entity || err.entity === 'tasks'))
    || (err?.code === 'CONFLICT' && err.reason === 'gone');
  return gone ? 'server.gone.task' : 'task.error.late';
}

/**
 * Fremd gelöscht → ConflictError reason 'gone' (IN-11), nie neu anlegen. Andere Fehler bleiben unverändert.
 * @param {unknown} error
 * @param {string} id
 */
function asGone(error, id) {
  const err = /** @type {any} */ (error);
  if (err?.code !== 'NOT_FOUND' && err?.name !== 'NotFoundError') return error;
  return Object.assign(new ConflictError(err.entity ?? 'record', id, { reason: 'gone' }), { cause: error });
}

/**
 * Legt mit fester id an. Existiert die id schon, wird der aktuelle Eingabestand mit der Basisversion
 * des Aufrufers als Update nachgezogen (entfällt, wenn sich nichts geändert hat).
 * Ist der gespeicherte Stand neuer als die Basis, wirft das Update einen Versionskonflikt, der
 * weitergereicht wird.
 * Wurde der Datensatz inzwischen fremd gelöscht (beim Lesen oder Nachziehen), wirft createOnce einen
 * ConflictError mit reason 'gone'.
 * @param {{ create: (input: any) => Promise<any>, get: (id: string) => Promise<any>, update: (id: string, patch: any) => Promise<any> }} api
 * @param {Record<string, any>} input
 * @param {string} id
 * @param {{ immutable?: string[], onExists?: (stored: any) => void, baseVersion?: number }} [options]
 *   immutable: Felder, die ein Update nicht ändern darf (z. B. columnId bei Tasks, Verschieben läuft über move).
 *   onExists: wird mit dem gespeicherten Datensatz aufgerufen, bevor das Update läuft.
 *   baseVersion: zuletzt bekannte Version, Standard 1 (die eigene Anlage).
 */
export async function createOnce(api, input, id, { immutable = [], onExists, baseVersion = 1 } = {}) {
  try {
    return await api.create({ ...input, id });
  } catch (error) {
    if (!isExists(error)) throw error;
    const stored = await api.get(id).catch((/** @type {unknown} */ e) => { throw asGone(e, id); });
    onExists?.(stored);
    /** @type {Record<string, any>} */
    const patch = { ...input };
    for (const key of ['id', 'version', ...immutable]) delete patch[key];
    // Unverändert seit dem ersten Versuch: kein Update, keine unnötige Versionserhöhung.
    if (Object.keys(patch).every((key) => JSON.stringify(patch[key]) === JSON.stringify(stored?.[key]))) return stored;
    // Nie stored.version: Das würde fremde Änderungen seit der Anlage kommentarlos überschreiben.
    return api.update(id, { ...patch, version: baseVersion }).catch((/** @type {unknown} */ e) => { throw asGone(e, id); });
  }
}
