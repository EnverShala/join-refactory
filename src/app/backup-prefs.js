// @ts-check
// Export-Merker und Erinnerungsregel (DAT-03, R6): kontoscharf, DOM-frei.

export const LAST_EXPORT_PREFIX = 'join.lastExport.';
export const REMINDER_PREFIX = 'join.exportReminder.';
export const REMIND_AFTER_DAYS = 30;
const DAY_MS = 86_400_000;

/** @typedef {{ getItem(k: string): string | null, setItem(k: string, v: string): void, removeItem(k: string): void }} StorageLike */

/** @param {StorageLike | null | undefined} store @param {string} key */
function read(store, key) {
  try {
    const v = store?.getItem(key);
    return v && !Number.isNaN(Date.parse(v)) ? v : null;
  } catch {
    return null;
  }
}

/** @param {StorageLike | null | undefined} store @param {string} key @param {string} value */
function write(store, key, value) {
  try {
    store?.setItem(key, value);
  } catch {
    // Speicher gesperrt oder voll
  }
}

/** @param {StorageLike | null | undefined} store @param {string} accountId */
export const readLastExport = (store, accountId) => read(store, LAST_EXPORT_PREFIX + accountId);

/** @param {StorageLike | null | undefined} store @param {string} accountId @param {string} iso */
export const writeLastExport = (store, accountId, iso) => write(store, LAST_EXPORT_PREFIX + accountId, iso);

/** @param {StorageLike | null | undefined} store @param {string} accountId */
export const readSnooze = (store, accountId) => read(store, REMINDER_PREFIX + accountId);

/** Ruhezeit: 30 Tage ab jetzt. @param {StorageLike | null | undefined} store @param {string} accountId @param {Date} [now] */
export function snoozeReminder(store, accountId, now = new Date()) {
  write(store, REMINDER_PREFIX + accountId, new Date(now.getTime() + REMIND_AFTER_DAYS * DAY_MS).toISOString());
}

/** @param {StorageLike | null | undefined} store @param {string} accountId */
export function clearBackupPrefs(store, accountId) {
  for (const key of [LAST_EXPORT_PREFIX + accountId, REMINDER_PREFIX + accountId]) {
    try {
      store?.removeItem(key);
    } catch {
      // gesperrt
    }
  }
}

/**
 * @param {{ lastExport: string | null, snoozedUntil: string | null, now: Date, taskCount: number }} input
 * @returns {{ show: boolean, days: number | null }}
 */
export function shouldRemind({ lastExport, snoozedUntil, now, taskCount }) {
  const t = now.getTime();
  const snooze = snoozedUntil ? Date.parse(snoozedUntil) : NaN;
  if (!Number.isNaN(snooze) && snooze > t) return { show: false, days: null };
  if (!(taskCount >= 1)) return { show: false, days: null };
  const last = lastExport ? Date.parse(lastExport) : NaN;
  if (Number.isNaN(last)) return { show: true, days: null };
  const days = Math.floor((t - last) / DAY_MS);
  return days >= REMIND_AFTER_DAYS ? { show: true, days } : { show: false, days };
}
