// @ts-check
// Datenaktionen (DAT-03), DOM-frei.
import { defaultColumnSpecs } from '../data/index.js';

/**
 * "Alle Daten löschen": leert das Konto und legt Standardspalten (und beim Konto den Self-Kontakt) neu an.
 * Leeren, Spalten und Self-Kontakt laufen in EINEM Tx (WR-10): bricht er ab, bleibt der alte Stand.
 * Der Gast behält demoSeeded (clearAll), deshalb kein Demo-Re-Seed. Labels sät
 * ensureDefaultLabels beim nächsten Board-Besuch neu (Research R5).
 * @param {any} repo
 * @param {{ account: { id: string, name: string, email: string, isGuest: boolean }, titles: string[] }} input
 */
export async function resetAccountData(repo, { account, titles }) {
  await repo.clearAll({
    columns: defaultColumnSpecs(titles),
    selfContact: account.isGuest ? undefined : { name: account.name, email: account.email },
  });
}
