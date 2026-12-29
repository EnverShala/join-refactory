// @ts-check
// Nur für Tests und Werkzeuge; bewusst außerhalb des Startgraphen (Phase 14, D-11).
import { MemoryEngine } from '../../data/memory-engine.js';
import { ACCOUNT_DEFS, Registry } from './registry.js';

/** Konto-Registry über der Memory-Engine. */
export function createMemoryRegistry() {
  return new Registry(new MemoryEngine(/** @type {any} */ (ACCOUNT_DEFS)));
}
