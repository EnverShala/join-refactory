// @ts-check
import { bootPage } from '../app/boot-page.js';
import { openRepository } from '../data/index.js';
import { initContacts } from '../app/contacts/controller.js';

bootPage({
  guard: 'protected',
  async onReady({ account, gateway }) {
    const repo = await openRepository(account.id);
    await initContacts({ repo, gateway, root: document });
  },
}).catch((err) => console.error(err));
