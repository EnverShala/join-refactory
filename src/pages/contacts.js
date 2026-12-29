// @ts-check
import { bootPage } from '../app/boot-page.js';
import { openPageRepository } from '../app/page-repo.js';
import { initContacts } from '../app/contacts/controller.js';

bootPage({
  guard: 'protected',
  async onReady({ account, gateway }) {
    const repo = await openPageRepository(account);
    await initContacts({ repo, gateway, root: document });
  },
}).catch((err) => console.error(err));
