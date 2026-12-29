// @ts-check
// Idempotentes Anlegen (Review WR-04): Die id entsteht einmal je Dialogsitzung bzw. je Bild.
// Kam eine Anlage trotz Timeout oder Verbindungsabbruch an, meldet die Wiederholung mit derselben
// id CONFLICT exists. Dann gilt der Datensatz als angelegt, statt ein Duplikat zu erzeugen.
// Eingaben seit dem ersten Versuch gehen nicht verloren (Review-Iteration 2, WR-01): Sie werden als
// versioniertes Update auf den gespeicherten Stand nachgeschrieben, kein stilles Verwerfen.

/** @param {unknown} error */
export const isExists = (error) => /** @type {any} */ (error)?.code === 'CONFLICT' && /** @type {any} */ (error)?.reason === 'exists';

/**
 * Legt mit fester id an. Existiert die id schon, wird der aktuelle Eingabestand mit der Version des
 * gespeicherten Datensatzes als Update nachgezogen (entfällt, wenn sich nichts geändert hat).
 * Ein Versionskonflikt dabei wird weitergereicht.
 * @param {{ create: (input: any) => Promise<any>, get: (id: string) => Promise<any>, update: (id: string, patch: any) => Promise<any> }} api
 * @param {Record<string, any>} input
 * @param {string} id
 * @param {{ immutable?: string[], onExists?: (stored: any) => void }} [options]
 *   immutable: Felder, die ein Update nicht ändern darf (z. B. columnId bei Tasks, Verschieben läuft über move).
 *   onExists: wird mit dem gespeicherten Datensatz aufgerufen, bevor das Update läuft.
 */
export async function createOnce(api, input, id, { immutable = [], onExists } = {}) {
  try {
    return await api.create({ ...input, id });
  } catch (error) {
    if (!isExists(error)) throw error;
    const stored = await api.get(id);
    onExists?.(stored);
    /** @type {Record<string, any>} */
    const patch = { ...input };
    for (const key of ['id', 'version', ...immutable]) delete patch[key];
    // Unverändert seit dem ersten Versuch: kein Update, keine unnötige Versionserhöhung.
    if (Object.keys(patch).every((key) => JSON.stringify(patch[key]) === JSON.stringify(stored?.[key]))) return stored;
    return api.update(id, { ...patch, version: stored.version });
  }
}
