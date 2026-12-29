// @ts-check
import { bootPage } from '../app/boot-page.js';
import { openPageRepository, primeSync } from '../app/page-repo.js';
import { takeDraft } from '../app/session-expiry.js';
import { initContacts } from '../app/contacts/controller.js';

bootPage({
  guard: 'protected',
  async onReady({ account, gateway }) {
    const repo = await openPageRepository(account);
    const sync = await primeSync(repo, 'contacts');
    const contacts = await initContacts({ repo, gateway, account, root: document });
    if (sync) {
      sync.attach(contacts);
      window.joinSync = sync;
      try {
        const { initSyncStatus } = await import('../app/sync-status.js');
        initSyncStatus({ sync, scope: 'contacts', root: document });
      } catch (e) {
        console.error(e);
      }
    }
    const draft = takeDraft({ accountId: account.id, path: location.pathname });
    if (draft?.kind === 'contact') await contacts.restoreDraft(draft);
  },
}).catch((err) => console.error(err));
