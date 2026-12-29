// @ts-check
// DOM-freie Logik der Synchronisierung: Puffer, Ansage-Drossel, Texte.

/** @typedef {{ entity: string, id: string, op: string }} Change */

/** Sammelt Änderungen bis zur Übernahme, je Element (entity:id) genau einmal. */
export function createChangeBuffer() {
  /** @type {Map<string, Change>} */
  let items = new Map();
  let pendingReset = false;

  return {
    /**
     * Innerhalb einer Runde bleibt delete bestehen, über Runden hinweg gewinnt die letzte Nennung.
     * @param {{ changes: Change[], reset?: boolean }} round
     */
    add({ changes, reset }) {
      if (reset) pendingReset = true;
      const deleted = new Set();
      for (const change of changes) {
        const key = `${change.entity}:${change.id}`;
        if (deleted.has(key)) continue;
        if (change.op === 'delete') deleted.add(key);
        items.set(key, change);
      }
    },
    /** Liefert alles Gesammelte und leert den Puffer. */
    take() {
      /** @type {Map<string, { ids: string[], deleted: string[] }>} */
      const byEntity = new Map();
      for (const { entity, id, op } of items.values()) {
        const group = byEntity.get(entity) ?? { ids: [], deleted: [] };
        byEntity.set(entity, group);
        (op === 'delete' ? group.deleted : group.ids).push(id);
      }
      const result = { byEntity, reset: pendingReset, count: items.size };
      items = new Map();
      pendingReset = false;
      return result;
    },
    get size() {
      return items.size;
    },
  };
}

/**
 * Höchstens eine Sammelansage je Abstand; dazwischen wird aufsummiert.
 * @param {{ now?: () => number, gapMs?: number }} [options]
 */
export function createAnnounceThrottle({ now = Date.now, gapMs = 15000 } = {}) {
  /** @type {Set<string>} */
  const pending = new Set();
  /** @type {number | null} */
  let lastAt = null;

  /** Restliche Sperrzeit. */
  const waitMs = () => (lastAt === null ? 0 : Math.max(0, gapMs - (now() - lastAt)));

  return {
    /** @param {string[]} keys */
    record(keys) {
      for (const key of keys) pending.add(key);
    },
    /** Anzahl für die Ansage; 0, solange gesperrt oder nichts ansteht. */
    flush() {
      if (!pending.size || waitMs() > 0) return 0;
      const count = pending.size;
      pending.clear();
      lastAt = now();
      return count;
    },
    waitMs,
  };
}

/**
 * Fokusmeldung und Summe als ein Text, weil die Ansage nur einen Warteplatz hat.
 * @param {{ focusMessage?: string, count: number, scope: 'board' | 'contacts' | 'dashboard', plural: (key: string, n: number) => string }} options
 */
export function composeAnnouncement({ focusMessage = '', count, scope, plural }) {
  const summary = count > 0 ? plural(`sync.announce.${scope}`, count) : '';
  return [focusMessage, summary].filter(Boolean).join(' ');
}

/**
 * Zeit seit dem letzten erfolgreichen Abruf.
 * @param {number} lastMs @param {number} nowMs
 * @param {{ t: (key: string) => string, locale: string }} options
 */
export function formatLastUpdated(lastMs, nowMs, { t, locale }) {
  const minutes = Math.floor((nowMs - lastMs) / 60000);
  if (minutes < 1) return t('sync.time.now');
  const format = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  return minutes < 60 ? format.format(-minutes, 'minute') : format.format(-Math.floor(minutes / 60), 'hour');
}
