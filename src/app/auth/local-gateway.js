// @ts-check
// Lokale Auth-Simulation (D-04, D-06, D-08, D-11). Kein Sicherheitsversprechen, v2 ersetzt durch Server.
import { dbName, openRepository, seedDefaultColumns } from '../../data/index.js';
import { RepositoryError, ERROR_CODES } from '../../data/errors.js';
import { createId } from '../../data/schema.js';
import { getLocale, t } from '../i18n.js';
import { AUTH_CODES, AuthError } from './gateway.js';
import { KDF, PBKDF2_ITERATIONS, PW_MAX, hashPassword, isValidPassword, newSalt, pwLen, verifyPassword } from './password.js';
import { clearBackupPrefs } from '../backup-prefs.js';
import { openRegistry } from './registry.js';
import { clearSession, readSession, writeSession } from './session.js';

const GUEST_ID = 'guest';
const DUMMY_SALT = new Uint8Array(16);

/** @param {string} email */
const normEmail = (email) => String(email).trim().normalize('NFC').toLowerCase();

/** @param {any} r */
const toAccount = (r) => ({ id: r.id, name: r.name, email: r.email, isGuest: false });

/**
 * Default-Spalten und Self-Kontakt in eine frische Konto-DB schreiben.
 * @param {any} repo @param {string[]} titles @param {{ name: string, email: string }} record
 */
async function seedAccountRepo(repo, titles, record) {
  await seedDefaultColumns(repo, titles);
  const contact = await repo.contacts.create({ name: record.name, email: record.email });
  await repo.meta.set('selfContactId', contact.id);
}

const defaultTitles = () => ['column.default.todo', 'column.default.inProgress', 'column.default.awaitFeedback', 'column.default.done'].map((k) => t(k));
const browserOpenRepo = (/** @type {string} */ id) => openRepository(id, { channel: false, requestPersistence: false });

/**
 * Lokale Board-DB eines Server-Kontos beim ersten Login anlegen (Brücke bis Phase 11, danach entfällt der Seed).
 * Idempotent: ist selfContactId schon gesetzt, passiert nichts.
 * @param {{ id: string, name: string, email: string }} account
 * @param {{ openRepo?: (id: string) => Promise<any>, titles?: () => string[] }} [deps]
 * @returns {Promise<boolean>} true, wenn gesät wurde
 */
export async function seedLocalAccount(account, { openRepo = browserOpenRepo, titles = defaultTitles } = {}) {
  const repo = await openRepo(account.id);
  try {
    if (await repo.meta.get('selfContactId')) return false;
    await seedAccountRepo(repo, titles(), account);
    return true;
  } finally {
    repo.close();
  }
}

export class LocalAuthGateway {
  /**
   * @param {{ registry: import('./registry.js').Registry, openRepo: (id: string) => Promise<any>, storage?: any, iterations?: number, titles: () => string[], guestName?: () => string, getLocale?: () => string, deleteDb?: (name: string, opts?: { onWaiting?: () => void }) => Promise<void> }} deps
   */
  constructor({ registry, openRepo, storage, iterations = PBKDF2_ITERATIONS, titles, guestName = () => 'Guest', getLocale: locale = () => 'de', deleteDb }) {
    this.registry = registry;
    this.openRepo = openRepo;
    this.storage = storage;
    this.iterations = iterations;
    this.titles = titles;
    this.guestName = guestName;
    this.locale = locale;
    this.deleteDb = deleteDb;
  }

  /** @template T @param {() => Promise<T>} fn @returns {Promise<T>} */
  async #guard(fn) {
    try {
      return await fn();
    } catch (e) {
      if (e instanceof RepositoryError && e.code === ERROR_CODES.STORAGE_UNAVAILABLE) throw new AuthError(AUTH_CODES.STORAGE, { cause: e });
      throw e;
    }
  }

  #stores() {
    return this.storage ? { local: this.storage.local, session: this.storage.session } : {};
  }

  /** @param {{ name: string, email: string, password: string }} input */
  signUp({ name, email, password }) {
    return this.#guard(async () => {
      const nameOk = typeof name === 'string' && name.trim().length > 0 && [...name.trim()].length <= 60;
      const emailOk = typeof email === 'string' && email.trim().length > 0;
      if (!nameOk || !emailOk || !isValidPassword(password)) throw new AuthError(AUTH_CODES.INVALID_INPUT);
      const salt = newSalt();
      const hash = await hashPassword(password, salt, this.iterations);
      const record = {
        id: createId(),
        name: name.trim(),
        email: email.trim(),
        emailNorm: normEmail(email),
        salt,
        hash,
        iterations: this.iterations,
        kdf: KDF,
        createdAt: new Date().toISOString(),
      };
      // Rest eines abgebrochenen Konto-Löschens mit derselben E-Mail zuerst aufräumen (WR-03)
      const stale = await this.registry.findByEmail(record.emailNorm);
      if (stale?.deleting) await this.#purge(stale.id);
      await this.registry.create(record);
      try {
        const repo = await this.openRepo(record.id);
        try {
          await seedAccountRepo(repo, this.titles(), record);
        } finally {
          repo.close();
        }
      } catch (e) {
        // Kompensation: kein verwaistes Konto ohne Spalten/Self-Kontakt hinterlassen (WR-01)
        await this.registry.remove(record.id).catch(() => {});
        if (this.deleteDb) await this.deleteDb(dbName(record.id)).catch(() => {});
        throw e;
      }
      if (!writeSession({ accountId: record.id }, { remember: false, ...this.#stores() })) throw new AuthError(AUTH_CODES.STORAGE);
      return toAccount(record);
    });
  }

  /** @param {{ email: string, password: string, remember?: boolean }} input */
  logIn({ email, password, remember = false }) {
    return this.#guard(async () => {
      const ok = isValidPassword(password);
      let rec = ok ? await this.registry.findByEmail(normEmail(email)) : undefined;
      if (rec?.deleting) {
        // abgebrochenes Konto-Löschen abschließen, Konto gilt als nicht vorhanden (WR-03)
        await this.#purge(rec.id).catch(() => {});
        rec = undefined;
      }
      if (!rec) {
        // einheitliche Dauer: Dummy-Ableitung
        if (typeof password === 'string' && pwLen(password) <= PW_MAX) await hashPassword(password, DUMMY_SALT, this.iterations);
        throw new AuthError(AUTH_CODES.INVALID_CREDENTIALS);
      }
      if (!(await verifyPassword(password, rec))) throw new AuthError(AUTH_CODES.INVALID_CREDENTIALS);
      if (!writeSession({ accountId: rec.id }, { remember, ...this.#stores() })) throw new AuthError(AUTH_CODES.STORAGE);
      return toAccount(rec);
    });
  }

  /** Löschung eines markierten Kontos abschließen: erst DB, dann Registry. @param {string} id */
  async #purge(id) {
    if (this.deleteDb) await this.deleteDb(dbName(id));
    await this.registry.remove(id);
  }

  async #seedGuest() {
    const repo = await this.openRepo(GUEST_ID);
    try {
      const { seedDemo } = await import('../demo/seed.js');
      const run = () => seedDemo(repo, { locale: this.locale(), titles: this.titles() });
      // Web Lock gegen Doppel-Seed in mehreren Tabs (T-03-15)
      try {
        if (typeof navigator !== 'undefined' && navigator.locks) await navigator.locks.request('join-seed-guest', run);
        else await run();
      } catch (e) {
        // Nur ein nachweislicher Teil-Seed (demoSeeded fehlt) darf die Gast-DB zuruecksetzen (WR-03)
        const seeded = await repo.meta.get('demoSeeded').catch(() => true);
        throw Object.assign(new Error('guest seed failed', { cause: e }), { resettable: !seeded });
      }
    } finally {
      repo.close();
    }
  }

  async logInGuest() {
    try {
      await this.#seedGuest();
    } catch (first) {
      // Oeffnen fehlgeschlagen oder bereits gesaet: Gastdaten nie loeschen (WR-03)
      if (!(/** @type {any} */ (first)?.resettable) || !this.deleteDb) throw new AuthError(AUTH_CODES.STORAGE, { cause: first });
      // Teil-Seed: Gast-DB löschen und einmal wiederholen (T-03-16)
      try {
        await this.deleteDb(dbName(GUEST_ID));
        await this.#seedGuest();
      } catch (e) {
        throw new AuthError(AUTH_CODES.STORAGE, { cause: e });
      }
    }
    if (!writeSession({ accountId: GUEST_ID }, { remember: false, ...this.#stores() })) throw new AuthError(AUTH_CODES.STORAGE);
    return { id: GUEST_ID, name: this.guestName(), email: '', isGuest: true };
  }

  async logOut() {
    clearSession(this.#stores());
  }

  async currentAccount() {
    const marker = readSession(this.#stores());
    if (!marker) return null;
    if (marker.accountId === GUEST_ID) return { id: GUEST_ID, name: this.guestName(), email: '', isGuest: true };
    const rec = await this.#guard(() => this.registry.get(marker.accountId));
    if (!rec || rec.deleting) {
      clearSession(this.#stores());
      return null;
    }
    return toAccount(rec);
  }

  /**
   * Konto samt Daten löschen. Konto-ID nur aus der Session (T-07-09).
   * Reihenfolge DB -> Registry -> Session. Die DB-Löschung wird nicht per Timeout abgebrochen
   * (ein IDBOpenDBRequest lässt sich nicht zurücknehmen), sondern wartet auf blockierende Tabs;
   * onWaiting meldet das an die UI. Nur ein echter onerror bricht ab, dann ist die DB unverändert.
   * Scheitert die Registry, bleibt die Session und eine Wiederholung ist möglich.
   * Vorab markiert ein Tombstone das Konto als "wird gelöscht" (WR-03): ein paralleler Tab, der neu lädt,
   * findet dann kein Konto mehr und legt keine verwaiste join-<id>-DB an.
   * @param {{ onWaiting?: () => void }} [opts]
   */
  async deleteAccount({ onWaiting } = {}) {
    const marker = readSession(this.#stores());
    if (!marker) throw new AuthError(AUTH_CODES.INVALID_CREDENTIALS);
    if (!this.deleteDb) throw new AuthError(AUTH_CODES.STORAGE);
    const id = marker.accountId;
    if (id !== GUEST_ID) await this.#guard(() => this.registry.setDeleting(id, true));
    try {
      await this.deleteDb(dbName(id), { onWaiting });
    } catch (cause) {
      if (id !== GUEST_ID) await this.registry.setDeleting(id, false).catch(() => {});
      throw new AuthError(AUTH_CODES.STORAGE, { cause });
    }
    if (id !== GUEST_ID) await this.#guard(() => this.registry.remove(id));
    clearSession(this.#stores());
    clearBackupPrefs(this.storage ? this.storage.local : globalThis.localStorage, id);
  }

  /** @param {string} name */
  async renameCurrent(name) {
    const marker = readSession(this.#stores());
    if (!marker) throw new AuthError(AUTH_CODES.INVALID_CREDENTIALS);
    if (marker.accountId === GUEST_ID) return { id: GUEST_ID, name: this.guestName(), email: '', isGuest: true };
    const rec = await this.#guard(() => this.registry.rename(marker.accountId, name.trim()));
    if (!rec) throw new AuthError(AUTH_CODES.INVALID_CREDENTIALS);
    return toAccount(rec);
  }
}

/**
 * deleteDatabase mit Warten (T-07-10). Ein laufender deleteDatabase-Request lässt sich nicht abbrechen:
 * er löscht die DB, sobald blockierende Verbindungen zu sind. Deshalb kein Reject per Timeout (WR-02),
 * sondern bei onblocked oder nach `timeout` ms einmal onWaiting (UI: "wartet auf andere Tabs") und
 * weiter auf onsuccess/onerror warten.
 * @param {string} name
 * @param {{ timeout?: number, idb?: IDBFactory, onWaiting?: () => void }} [opts]
 * @returns {Promise<void>}
 */
export function deleteDatabaseWait(name, { timeout = 5000, idb = globalThis.indexedDB, onWaiting } = {}) {
  return new Promise((res, rej) => {
    const r = idb.deleteDatabase(name);
    let notified = false;
    const wait = () => {
      if (notified) return;
      notified = true;
      console.warn('deleteDatabase blockiert, warte');
      onWaiting?.();
    };
    const timer = setTimeout(wait, timeout);
    r.onsuccess = () => { clearTimeout(timer); res(); };
    r.onerror = () => { clearTimeout(timer); rej(r.error); };
    r.onblocked = wait;
  });
}

/** Browser-Variante. */
export async function createAuthGateway() {
  const registry = await openRegistry();
  return new LocalAuthGateway({
    registry,
    openRepo: browserOpenRepo,
    getLocale,
    deleteDb: (name, opts) => deleteDatabaseWait(name, opts),
    titles: defaultTitles,
  });
}
