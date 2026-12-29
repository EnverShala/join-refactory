// @ts-check
// Auth-Schnittstelle (D-06). Die lokale Simulation und spaeter ein HTTP-Gateway implementieren sie.

export const AUTH_CODES = Object.freeze({
  EMAIL_TAKEN: 'EMAIL_TAKEN',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  STORAGE: 'STORAGE',
  INVALID_INPUT: 'INVALID_INPUT',
  RATE_LIMITED: 'RATE_LIMITED',
  REGISTRATION_CODE_INVALID: 'REGISTRATION_CODE_INVALID',
  REGISTRATION_CLOSED: 'REGISTRATION_CLOSED',
  BUSY: 'BUSY',
  INVALID_PASSWORD: 'INVALID_PASSWORD',
  UNAUTHENTICATED: 'UNAUTHENTICATED',
  // NETWORK: Server nicht erreichbar oder Gateway-Fehler. SERVER: unerwartete Serverantwort.
  NETWORK: 'NETWORK',
  SERVER: 'SERVER',
});

export class AuthError extends Error {
  /** @param {string} code @param {{ cause?: unknown, retryAfter?: number }} [options] */
  constructor(code, { cause, retryAfter } = {}) {
    super(`auth failed (${code})`, cause === undefined ? undefined : { cause });
    this.name = 'AuthError';
    this.code = code;
    if (retryAfter !== undefined) this.retryAfter = retryAfter;
  }
}

/**
 * @typedef {{ id: string, name: string, email: string, isGuest: boolean, mode?: string, contactId?: string | null }} Account
 * @typedef {{
 *   signUp(input: { name: string, email: string, password: string }): Promise<Account>,
 *   logIn(input: { email: string, password: string, remember?: boolean }): Promise<Account>,
 *   logInGuest(): Promise<Account>,
 *   logOut(): Promise<void>,
 *   currentAccount(): Promise<Account | null>,
 *   renameCurrent(name: string): Promise<Account>,
 *   changePassword?(oldPassword: string, newPassword: string): Promise<void>,
 * }} AuthGateway
 */
