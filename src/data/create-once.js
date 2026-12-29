// @ts-check
// Idempotentes Anlegen (Review WR-04): Die id entsteht einmal je Dialogsitzung bzw. je Bild.
// Kam eine Anlage trotz Timeout oder Verbindungsabbruch an, meldet die Wiederholung mit derselben
// id CONFLICT exists. Dann gilt der Datensatz als angelegt, statt ein Duplikat zu erzeugen.

/** @param {unknown} error */
export const isExists = (error) => /** @type {any} */ (error)?.code === 'CONFLICT' && /** @type {any} */ (error)?.reason === 'exists';

/**
 * Legt mit fester id an; existiert die id schon, liefert es den gespeicherten Datensatz.
 * @param {{ create: (input: any) => Promise<any>, get: (id: string) => Promise<any> }} api
 * @param {Record<string, any>} input
 * @param {string} id
 */
export async function createOnce(api, input, id) {
  try {
    return await api.create({ ...input, id });
  } catch (error) {
    if (isExists(error)) return api.get(id);
    throw error;
  }
}
