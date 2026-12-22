// @ts-check
// Object-URL-Lebenszyklus (D-10): jede erzeugte URL wird widerrufen.

export class ObjectUrlScope {
  /** @type {Set<string>} */
  #urls = new Set();
  #api;
  created = 0;
  revoked = 0;

  /** @param {{createObjectURL: (b: Blob) => string, revokeObjectURL: (u: string) => void}} [api] */
  constructor(api = globalThis.URL) {
    this.#api = api;
  }

  /** @param {Blob} blob */
  create(blob) {
    const url = this.#api.createObjectURL(blob);
    this.#urls.add(url);
    this.created++;
    return url;
  }

  /** @param {string} url */
  revoke(url) {
    if (!this.#urls.delete(url)) return;
    this.#api.revokeObjectURL(url);
    this.revoked++;
  }

  revokeAll() {
    for (const url of [...this.#urls]) this.revoke(url);
  }

  get size() {
    return this.#urls.size;
  }
}
