// @ts-check
// Kontakt-Aktionen mit Self-Schutz (D-11, CON-03/04).
import { selfContactId } from '../self-contact.js';

/** @param {any} repo @param {string} id @param {any} [account] @returns {Promise<boolean>} */
export async function isSelf(repo, id, account) {
  return (await selfContactId(repo, account)) === id;
}

/**
 * Mit `version` löscht der Aufruf nur den gesehenen Stand, sonst ConflictError (D-23).
 * @param {any} repo @param {string} id @param {{ version?: number, account?: any }} [opts]
 */
export async function deleteContact(repo, id, { version, account } = {}) {
  if (await isSelf(repo, id, account)) {
    throw Object.assign(new Error('Eigener Kontakt kann nicht gelöscht werden'), { code: 'SELF_CONTACT' });
  }
  return repo.contacts.delete(id, { version });
}

export const SELF_NAME_MAX = 60;

/**
 * Update mit Self-Schutz (WR-06): beim eigenen Kontakt bleibt die E-Mail die Konto-E-Mail,
 * der Name ist wie im Konto auf 60 Zeichen begrenzt.
 * @param {any} repo @param {string} id @param {Record<string, any>} patch @param {{ account?: any }} [opts]
 */
export async function updateContact(repo, id, patch, { account } = {}) {
  if (!(await isSelf(repo, id, account))) return repo.contacts.update(id, patch);
  const rest = { ...patch };
  delete rest.email;
  if (typeof rest.name === 'string') rest.name = [...rest.name].slice(0, SELF_NAME_MAX).join('');
  return repo.contacts.update(id, rest);
}

/** @param {any} repo @param {any} snapshot */
export function undoDelete(repo, snapshot) {
  return repo.contacts.restoreDeleted(snapshot);
}
