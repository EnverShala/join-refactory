// @ts-check
// Auth-Schnittstelle (D-06). Die lokale Simulation und spaeter ein HTTP-Gateway implementieren sie.

export const AUTH_CODES = Object.freeze({
  EMAIL_TAKEN: 'EMAIL_TAKEN',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  STORAGE: 'STORAGE',
  INVALID_INPUT: 'INVALID_INPUT',
});

export class AuthError extends Error {
  /** @param {string} code @param {{ cause?: unknown }} [options] */
  constructor(code, { cause } = {}) {
    super(`auth failed (${code})`, cause === undefined ? undefined : { cause });
    this.name = 'AuthError';
    this.code = code;
  }
}

/**
 * @typedef {{ id: string, name: string, email: string, isGuest: boolean }} Account
 * @typedef {{
 *   signUp(input: { name: string, email: string, password: string }): Promise<Account>,
 *   logIn(input: { email: string, password: string, remember?: boolean }): Promise<Account>,
 *   logInGuest(): Promise<Account>,
 *   logOut(): Promise<void>,
 *   currentAccount(): Promise<Account | null>,
 *   renameCurrent(name: string): Promise<Account>,
 * }} AuthGateway
 */
