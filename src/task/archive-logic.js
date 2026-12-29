// @ts-check
// Archiv-Logik (TSK-06, D-12), DOM-frei. Archivierungszeit = updatedAt (kein archivedAt, Pitfall 8).

/** @param {any} e */
const isConflict = (e) => e?.name === 'ConflictError' || e?.code === 'CONFLICT';

/** @param {any} repo @param {{ id: string, version: number }} task */
export async function archiveTask(repo, task) {
  return repo.tasks.update(task.id, { version: task.version, archived: true });
}

/**
 * Archiviert alle nicht archivierten Tasks der Erledigt-Spalte einzeln (Konflikte werden gezählt, Pitfall 7).
 * @param {any} repo @param {string} doneColumnId
 * @returns {Promise<{ ok: string[], failed: number }>}
 */
export async function archiveAllDone(repo, doneColumnId) {
  const tasks = (await repo.tasks.list({ columnId: doneColumnId })).filter((/** @type {any} */ x) => !x.archived);
  /** @type {string[]} */
  const ok = [];
  let failed = 0;
  for (const task of tasks) {
    try {
      await archiveTask(repo, task);
      ok.push(task.id);
    } catch (e) {
      if (!isConflict(e)) throw e;
      failed += 1;
    }
  }
  return { ok, failed };
}

/**
 * Undo: archived=false mit frisch gelesener version.
 * @param {any} repo @param {string[]} ids @returns {Promise<number>} Anzahl inzwischen gelöschter Tasks
 */
export async function unarchive(repo, ids) {
  let gone = 0;
  for (const id of ids) {
    try {
      const cur = await repo.tasks.get(id);
      await repo.tasks.update(id, { version: cur.version, archived: false });
    } catch (e) {
      if (e?.name !== 'NotFoundError' && e?.code !== 'NOT_FOUND') throw e;
      gone += 1;
    }
  }
  return gone;
}

/** Wiederherstellen ans Ende der Erledigt-Spalte. @param {any} repo @param {{ id: string }} task @param {string} doneColumnId */
export async function restoreTask(repo, task, doneColumnId) {
  const cur = await repo.tasks.get(task.id);
  const active = (await repo.tasks.list({ columnId: doneColumnId }))
    .filter((/** @type {any} */ x) => !x.archived && x.id !== task.id)
    .sort((/** @type {any} */ a, /** @type {any} */ b) => (a.order < b.order ? -1 : a.order > b.order ? 1 : 0));
  const last = active.at(-1);
  const un = await repo.tasks.update(cur.id, { version: cur.version, archived: false });
  return repo.moveTask(cur.id, { columnId: doneColumnId, ...(last ? { afterId: last.id } : {}), version: un?.version ?? cur.version + 1 });
}

/** @param {any[]} tasks */
export function sortArchived(tasks) {
  return [...tasks].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0));
}
