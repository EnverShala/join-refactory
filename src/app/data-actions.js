// @ts-check
// Datenaktionen (DAT-03), DOM-frei.
import { seedDefaultColumns } from '../data/index.js';

/**
 * "Alle Daten löschen": leert das Konto und legt Standardspalten (und beim Konto den Self-Kontakt) neu an.
 * Der Gast behält demoSeeded (clearAll), deshalb kein Demo-Re-Seed. Labels sät
 * ensureDefaultLabels beim nächsten Board-Besuch neu (Research R5).
 * @param {any} repo
 * @param {{ account: { id: string, name: string, email: string, isGuest: boolean }, titles: string[] }} input
 */
export async function resetAccountData(repo, { account, titles }) {
  await repo.clearAll();
  await seedDefaultColumns(repo, titles);
  if (!account.isGuest) {
    const contact = await repo.contacts.create({ name: account.name, email: account.email });
    await repo.meta.set('selfContactId', contact.id);
  }
}
