// @ts-check
// Deferred Delete mit Undo (TSK-05, D-11). Genau ein Pending-Eintrag, kein DOM.

/** @param {any} repo */
export function createDeleteQueue(repo) {
  /** @type {{ id: string, version: number } | null} */
  let pending = null;
  /** @type {Set<string>} */
  const hidden = new Set();
  return {
    /** @param {string} id */
    isHidden: (id) => hidden.has(id),
    pendingId: () => pending?.id ?? null,
    /** @param {{ id: string, version: number }} task */
    async schedule(task) {
      // Ein fehlgeschlagener Commit der vorherigen Löschung darf die neue nicht verhindern (WR-01).
      let failure = null;
      try { await this.commit(); } catch (e) { failure = e; }
      pending = { id: task.id, version: task.version };
      hidden.add(task.id);
      if (failure) throw failure;
    },
    /** @param {string} [expectedId] nur rückgängig machen, wenn dieser Task noch pending ist @returns {string | null} */
    undo(expectedId) {
      if (!pending || (expectedId !== undefined && pending.id !== expectedId)) return null;
      const { id } = pending;
      hidden.delete(id);
      pending = null;
      return id;
    },
    async commit() {
      if (!pending) return;
      const { id, version } = pending;
      pending = null;
      try {
        // Kein await davor: Beim Commit auf pagehide muss DELETE noch synchron starten.
        await repo.tasks.delete(id, { version });
      } catch (e) {
        const err = /** @type {any} */ (e);
        // Im Servermodus heißt NOT_FOUND "von jemand anderem gelöscht" und wird gemeldet (SYNC-07).
        if (repo.remote || (err?.code !== 'NOT_FOUND' && err?.name !== 'NotFoundError')) throw e;
      } finally {
        hidden.delete(id);
      }
    },
  };
}
