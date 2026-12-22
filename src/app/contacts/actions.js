// @ts-check
// Kontakt-Aktionen mit Self-Schutz (D-11, CON-03/04).

/** @param {any} repo @param {string} id @returns {Promise<boolean>} */
export async function isSelf(repo, id) {
  return (await repo.meta.get('selfContactId')) === id;
}

/** @param {any} repo @param {string} id */
export async function deleteContact(repo, id) {
  if (await isSelf(repo, id)) {
    throw Object.assign(new Error('Eigener Kontakt kann nicht gelöscht werden'), { code: 'SELF_CONTACT' });
  }
  return repo.contacts.delete(id);
}

export const SELF_NAME_MAX = 60;

/**
 * Update mit Self-Schutz (WR-06): beim eigenen Kontakt bleibt die E-Mail die Konto-E-Mail,
 * der Name ist wie im Konto auf 60 Zeichen begrenzt.
 * @param {any} repo @param {string} id @param {Record<string, any>} patch
 */
export async function updateContact(repo, id, patch) {
  if (!(await isSelf(repo, id))) return repo.contacts.update(id, patch);
  const rest = { ...patch };
  delete rest.email;
  if (typeof rest.name === 'string') rest.name = [...rest.name].slice(0, SELF_NAME_MAX).join('');
  return repo.contacts.update(id, rest);
}

/** @param {any} repo @param {any} snapshot */
export function undoDelete(repo, snapshot) {
  return repo.contacts.restoreDeleted(snapshot);
}
