// @ts-check
// ServerAuthGateway: Anmeldung über /api/auth/*. Der Server-Login schreibt nur den UUID-Marker mit
// mode 'server'; Boarddaten liegen auf dem Server. Der Sitzungstoken bleibt im HttpOnly-Cookie.
import { AUTH_CODES, AuthError } from './gateway.js';
import { clearSession, readSession, writeSession } from './session.js';

const GUEST_ID = 'guest';
const KNOWN = new Set(Object.values(AUTH_CODES));
const GATEWAY_STATUS = new Set([502, 503, 504]);

/** @param {unknown} raw Code aus der Antwort @param {number} status */
function errorCode(raw, status) {
  if (typeof raw === 'string' && KNOWN.has(raw)) {
    return raw === AUTH_CODES.RATE_LIMITED && status !== 429 ? AUTH_CODES.SERVER : raw;
  }
  return GATEWAY_STATUS.has(status) ? AUTH_CODES.NETWORK : AUTH_CODES.SERVER;
}

/** @param {any} u */
const toAccount = (u) => ({ id: String(u.id), name: String(u.name), email: String(u.email), isGuest: false, mode: 'server', contactId: u.contactId ?? null });

export class ServerAuthGateway {
  #expired = false;

  /**
   * @param {{ fetchImpl?: typeof fetch, local: any, onUnauthenticated?: () => void, session?: { writeSession: typeof writeSession, clearSession: typeof clearSession, readSession: typeof readSession } }} deps
   */
  constructor({ fetchImpl = globalThis.fetch?.bind(globalThis), local, onUnauthenticated, session = { writeSession, clearSession, readSession } }) {
    this.fetchImpl = fetchImpl;
    this.local = local;
    /** Sitzungsablauf; auch nachträglich setzbar. Der Handler wechselt die Seite und löscht den Marker selbst. */
    this.onUnauthenticated = onUnauthenticated;
    this.session = session;
    this.guestName = () => 'Guest';
  }

  get guestName() {
    return this._guestName;
  }

  set guestName(fn) {
    this._guestName = fn;
    if (this.local) this.local.guestName = fn;
  }

  /**
   * Einziger Request-Pfad. POST/PATCH senden immer JSON (CSRF-Middleware verlangt application/json).
   * @param {string} method @param {string} path @param {unknown} [body]
   * Mit onUnauthenticated bleibt ein Aufruf bei abgelaufener Sitzung offen (niemand soll einen Fehler melden).
   * @returns {Promise<{ status: number, data: any }>}
   */
  async request(method, path, body) {
    /** @type {RequestInit} */
    const init = { method, credentials: 'same-origin', headers: { accept: 'application/json' } };
    if (method !== 'GET') {
      init.headers = { accept: 'application/json', 'content-type': 'application/json' };
      init.body = JSON.stringify(body ?? {});
    }
    let res;
    try {
      res = await this.fetchImpl(path, init);
    } catch (cause) {
      throw new AuthError(AUTH_CODES.NETWORK, { cause });
    }
    let data = null;
    if (res.status !== 204) data = await res.json().catch(() => null);
    if (res.status === 401 && method === 'GET' && path === '/api/auth/me') return { status: 401, data: null };
    if (!res.ok) {
      const code = errorCode(data?.error?.code, res.status);
      if (code === AUTH_CODES.UNAUTHENTICATED) {
        // Nur der Sitzungsablauf, nicht INVALID_CREDENTIALS. Beim Logout heißt es "bereits abgemeldet".
        if (this.onUnauthenticated && path !== '/api/auth/logout') {
          if (!this.#expired) {
            this.#expired = true;
            this.onUnauthenticated();
          }
          return new Promise(() => {});
        }
        this.session.clearSession();
      }
      const ra = Number(res.headers?.get?.('retry-after'));
      throw new AuthError(code, {
        retryAfter: Number.isFinite(ra) && ra > 0 ? ra : undefined,
      });
    }
    return { status: res.status, data };
  }

  /** @param {any} user @param {boolean} remember */
  async #establish(user, remember) {
    const account = toAccount(user);
    if (!this.session.writeSession({ accountId: account.id, mode: 'server' }, { remember })) throw new AuthError(AUTH_CODES.STORAGE);
    return account;
  }

  /** @param {{ name: string, email: string, password: string, code?: string }} input */
  async signUp(input) {
    const { data } = await this.request('POST', '/api/auth/signup', input);
    return this.#establish(data.user, false);
  }

  /** @param {{ email: string, password: string, remember?: boolean }} input */
  async logIn({ email, password, remember = false }) {
    const { data } = await this.request('POST', '/api/auth/login', { email, password, remember });
    return this.#establish(data.user, remember);
  }

  logInGuest() {
    return this.local.logInGuest();
  }

  /**
   * Der Marker fällt nur, wenn die Serversitzung sicher beendet ist (Erfolg oder bereits ungültig).
   * Bei anderen Fehlern bleibt er, damit ein erneuter Versuch die Sitzung wirklich beendet.
   */
  async logOut() {
    const marker = this.session.readSession();
    if (marker && marker.accountId !== GUEST_ID) {
      try {
        await this.request('POST', '/api/auth/logout', {});
      } catch (err) {
        if (/** @type {any} */ (err)?.code !== AUTH_CODES.UNAUTHENTICATED) throw err;
      }
    }
    this.session.clearSession();
  }

  async currentAccount() {
    const marker = this.session.readSession();
    if (!marker) return null;
    if (marker.accountId === GUEST_ID) return this.local.currentAccount();
    const { status, data } = await this.request('GET', '/api/auth/me');
    if (status === 401) {
      this.session.clearSession();
      return null;
    }
    return toAccount(data.user);
  }

  /** @param {string} name */
  async renameCurrent(name) {
    const marker = this.session.readSession();
    if (marker?.accountId === GUEST_ID) return this.local.renameCurrent(name);
    const { data } = await this.request('PATCH', '/api/auth/me', { name });
    return toAccount(data.user);
  }

  /** @param {string} oldPassword @param {string} newPassword */
  async changePassword(oldPassword, newPassword) {
    await this.request('POST', '/api/auth/password', { oldPassword, newPassword });
  }

  /** @param {string} password */
  async deleteServerAccount(password) {
    await this.request('POST', '/api/auth/delete-account', { password });
    this.session.clearSession();
  }

  /**
   * Nur für den Gast. Server-Konten: deleteServerAccount.
   * @param {any} [opts]
   */
  async deleteAccount(opts) {
    const marker = this.session.readSession();
    if (marker && marker.accountId !== GUEST_ID) throw new AuthError(AUTH_CODES.SERVER);
    return this.local.deleteAccount(opts);
  }
}
