// Undo-Speicher für Löschungen: Snapshot als jsonb, Bytes der Anhänge in undo_blobs, TTL 24 h.
// Einträge sind an den löschenden Nutzer gebunden. Die Bytes stammen aus dem Snapshot,
// weil attachment_blobs zum Zeitpunkt des inTx-Hooks bereits gelöscht ist.
import { isUuid } from '../../src/data/schema.js';

export const UNDO_TTL_HOURS = 24;

/** Die Anhänge eines Snapshots (bei entity 'attachments' ist der Datensatz selbst der Anhang). */
const attachmentsOf = (entity, snapshot) => (entity === 'attachments' ? [snapshot.record] : (snapshot.attachments ?? []));

const withoutBlob = (record) => {
  const copy = { ...record };
  delete copy.blob;
  return copy;
};

/**
 * Schreibt einen Undo-Eintrag in der laufenden Lösch-Transaktion.
 * @param {any} tx postgres.js-Transaktion
 * @param {{ userId: string, entity: string, snapshot: any }} entry
 * @returns {Promise<string>} undoId
 */
export async function writeUndo(tx, { userId, entity, snapshot }) {
  const clean = {
    ...snapshot,
    record: entity === 'attachments' ? withoutBlob(snapshot.record) : snapshot.record,
    attachments: (snapshot.attachments ?? []).map(withoutBlob),
  };
  const [{ id }] = await tx`insert into undo_log (user_id, entity, record_id, snapshot)
    values (${userId}, ${entity}, ${snapshot.record.id}, ${tx.json(clean)}) returning id`;
  for (const a of attachmentsOf(entity, snapshot)) {
    const data = Buffer.from(await a.blob.arrayBuffer());
    await tx`insert into undo_blobs (undo_id, attachment_id, data) values (${id}, ${a.id}, ${data})`;
  }
  return id;
}

/**
 * Lädt den Snapshot mit rekonstruierten Blobs. null bei unbekanntem, fremdem, nicht passendem,
 * bereits eingelöstem oder abgelaufenem Eintrag.
 * @param {any} sql
 * @param {{ undoId: string, userId: string, entity: string, recordId: string }} key
 * @returns {Promise<any | null>}
 */
export async function loadUndo(sql, { undoId, userId, entity, recordId }) {
  // Ungültige IDs nie an Postgres geben (22P02 statt "nicht gefunden").
  if (![undoId, userId, recordId].every(isUuid)) return null;
  const [row] = await sql`select snapshot from undo_log
    where id = ${undoId} and user_id = ${userId} and entity = ${entity} and record_id = ${recordId}
      and used_at is null and created_at > now() - make_interval(hours => ${UNDO_TTL_HOURS})`;
  if (!row) return null;
  const blobs = await sql`select attachment_id, data from undo_blobs where undo_id = ${undoId}`;
  const data = new Map(blobs.map((b) => [b.attachment_id, b.data]));
  const { snapshot } = row;
  for (const a of attachmentsOf(entity, snapshot)) {
    // Zwischen beiden Abfragen bereinigt: Eintrag gilt als abgelaufen.
    if (!data.has(a.id)) return null;
    a.blob = new Blob([data.get(a.id)], { type: a.type });
  }
  return snapshot;
}

/**
 * Löst einen Eintrag in der laufenden Restore-Transaktion ein: used_at setzen, Snapshot und Bytes
 * verwerfen. false, wenn ihn eine parallele Anfrage schon eingelöst hat (dann zurückrollen).
 * @param {any} tx postgres.js-Transaktion
 * @param {{ undoId: string, userId: string }} key
 * @returns {Promise<boolean>}
 */
export async function consumeUndo(tx, { undoId, userId }) {
  const res = await tx`update undo_log set used_at = now(), snapshot = '{}'::jsonb
    where id = ${undoId} and user_id = ${userId} and used_at is null`;
  if (res.count === 0) return false;
  await tx`delete from undo_blobs where undo_id = ${undoId}`;
  return true;
}

/**
 * true, wenn der (passende, nicht abgelaufene) Eintrag bereits eingelöst wurde.
 * @param {any} sql
 * @param {{ undoId: string, userId: string, entity: string, recordId: string }} key
 * @returns {Promise<boolean>}
 */
export async function isUndoUsed(sql, { undoId, userId, entity, recordId }) {
  if (![undoId, userId, recordId].every(isUuid)) return false;
  const rows = await sql`select 1 from undo_log
    where id = ${undoId} and user_id = ${userId} and entity = ${entity} and record_id = ${recordId}
      and used_at is not null and created_at > now() - make_interval(hours => ${UNDO_TTL_HOURS})`;
  return rows.length > 0;
}

/**
 * Löscht abgelaufene Einträge; undo_blobs folgen per Kaskade.
 * @param {any} sql
 * @returns {Promise<number>} Anzahl gelöschter Einträge
 */
export async function purgeUndo(sql) {
  const res = await sql`delete from undo_log
    where created_at <= now() - make_interval(hours => ${UNDO_TTL_HOURS})`;
  return res.count;
}
