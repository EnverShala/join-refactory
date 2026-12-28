// REST-Routen über dem unveränderten Repository: Entitäten, Sonderrouten, Snapshot und Undo.

/** Geteilte Meta-Schlüssel. Nutzerbezogene Werte gehören nie in das geteilte Meta. */
export const DEFAULT_META_KEYS = Object.freeze({
  read: Object.freeze(['seeded', 'labelsSeeded']),
  write: Object.freeze(['labelsSeeded']),
});

/** @param {any} app @param {any} deps */
export function registerEntityRoutes(app, deps) {}
