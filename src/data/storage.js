// @ts-check
// Persistenter Speicher (D-10): persist() wird einmal pro Konto angefragt, nie awaited.

/** @typedef {{ persisted?: () => Promise<boolean>, persist?: () => Promise<boolean>, estimate?: () => Promise<{ usage?: number, quota?: number }> }} StorageLike */

/**
 * Liefert den Speicherstatus und wirft nie.
 * @param {any} [repo]
 * @param {{ storage?: StorageLike }} [opts]
 */
export async function storageStatus(repo, { storage = /** @type {any} */ (globalThis).navigator?.storage } = {}) {
  const out = { supported: false, persisted: false, usage: /** @type {number|null} */ (null), quota: /** @type {number|null} */ (null), requested: false, granted: /** @type {boolean|null} */ (null) };
  if (storage) {
    out.supported = true;
    try { out.persisted = !!(await storage.persisted?.()); } catch { /* bleibt false */ }
    try {
      const est = await storage.estimate?.();
      out.usage = typeof est?.usage === 'number' ? est.usage : null;
      out.quota = typeof est?.quota === 'number' ? est.quota : null;
    } catch { /* bleibt null */ }
  }
  if (repo) {
    try {
      const m = await repo.meta.get('persist');
      out.requested = m?.requested === true;
      out.granted = typeof m?.granted === 'boolean' ? m.granted : null;
    } catch { /* ohne Merker */ }
  }
  return out;
}

/**
 * Fragt persistenten Speicher einmalig an (idempotent über meta.persist). Wartet nie auf persist().
 * @param {any} repo
 * @param {{ storage?: StorageLike }} [opts]
 */
export async function requestPersistence(repo, { storage = /** @type {any} */ (globalThis).navigator?.storage } = {}) {
  try {
    if (await repo.meta.get('persist')) return;
    const base = { requested: true, at: new Date().toISOString() };
    // Merker zuerst: Firefox soll den Dialog nicht bei jedem Start erneut zeigen (Pitfall 9).
    await repo.meta.set('persist', { ...base, granted: null });
    let already = false;
    try { already = !!(await storage?.persisted?.()); } catch { /* unbekannt */ }
    if (already) {
      await repo.meta.set('persist', { ...base, granted: true });
      return;
    }
    const pending = storage?.persist?.();
    pending?.then((granted) => repo.meta.set('persist', { ...base, granted: !!granted })).catch(() => {});
  } catch { /* Persistenz-Anfrage lässt nie einen Schreibvorgang scheitern */ }
}

/**
 * Hängt die Anfrage an das erste lokale Schreiben.
 * @param {any} repo
 * @param {{ storage?: StorageLike }} [opts]
 */
export function attachPersistence(repo, opts) {
  /** @param {Event} e */
  const onChange = (e) => {
    if (/** @type {CustomEvent} */ (e).detail?.remote !== false) return;
    repo.removeEventListener('change', onChange);
    requestPersistence(repo, opts);
  };
  repo.addEventListener('change', onChange);
}
