// @ts-check
import { bootPage } from '../app/boot-page.js';
import { openRepository } from '../data/index.js';
import { ensureDefaultLabels } from '../app/default-labels.js';
import { t } from '../app/i18n.js';
import { initBoard } from '../board/controller.js';

bootPage({
  guard: 'protected',
  async onReady({ account }) {
    const repo = await openRepository(account.id);
    await ensureDefaultLabels(repo, ['feature', 'bug', 'technical', 'design'].map((k) => t(`label.default.${k}`)));
    window.joinBoard = await initBoard({ repo, root: document });
  },
}).catch((err) => console.error(err));
