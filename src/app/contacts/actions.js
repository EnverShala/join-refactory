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

/** @param {any} repo @param {any} snapshot */
export function undoDelete(repo, snapshot) {
  return repo.contacts.restoreDeleted(snapshot);
}
