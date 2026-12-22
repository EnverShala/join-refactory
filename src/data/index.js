// @ts-check
// Einstieg in die Datenschicht. Kein Top-Level-Zugriff auf Browser-Globals (Node-importierbar).
import { MemoryEngine } from './memory-engine.js';
import { Repository } from './repository.js';
import { STORE_DEFS } from './schema.js';

/** Repository über der Memory-Engine; BroadcastChannel nur auf ausdrücklichen Wunsch. @param {{ channel?: any, now?: () => string, uuid?: () => string }} [options] */
export function createMemoryRepository({ channel = null, now, uuid } = {}) {
  return new Repository(new MemoryEngine(STORE_DEFS), { channel, now, uuid });
}
