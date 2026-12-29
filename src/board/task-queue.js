// @ts-check
// Promise-Kette je Task-ID: Schreibvorgänge derselben Karte laufen nacheinander, damit jeder die
// version aus der vorigen Antwort mitsenden kann (SYNC-03). Verschiedene Karten blockieren sich nicht.

export function createTaskQueue() {
  /** @type {Map<string, { tail: Promise<unknown>, count: number }>} */
  const chains = new Map();

  /**
   * @template T
   * @param {string} id
   * @param {() => Promise<T>} fn
   * @returns {Promise<T>}
   */
  function run(id, fn) {
    const entry = chains.get(id) ?? { tail: Promise.resolve(), count: 0 };
    chains.set(id, entry);
    entry.count++;
    const start = () => fn();
    // Abziehen, bevor das Ergebnis beim Aufrufer ankommt: pending() zählt dann nur die übrigen Aufträge.
    const result = entry.tail.then(start, start).finally(() => {
      if (--entry.count === 0) chains.delete(id);
    });
    entry.tail = result;
    return result;
  }

  /** Laufende und wartende Aufträge. @param {string} id */
  const pending = (id) => chains.get(id)?.count ?? 0;

  return { run, pending };
}
