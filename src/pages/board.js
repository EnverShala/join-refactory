// @ts-check
import { bootPage } from '../app/boot-page.js';
import { openRepository } from '../data/index.js';
import { ensureDefaultLabels } from '../app/default-labels.js';
import { t } from '../app/i18n.js';
import { initBoard } from '../board/controller.js';
import { initKeyboardMove } from '../board/keyboard-move.js';
import { initMoveMenu } from '../board/move-menu.js';
import { initDnd } from '../board/dnd.js';
import { initColumns } from '../board/columns.js';
import { initTaskDialog } from '../task/dialog.js';
import { initLabelsDialog } from '../board/labels-dialog.js';
import { initArchive } from '../task/archive.js';

bootPage({
  guard: 'protected',
  async onReady({ account }) {
    const repo = await openRepository(account.id);
    await ensureDefaultLabels(repo, ['feature', 'bug', 'technical', 'design'].map((k) => t(`label.default.${k}`)));
    window.joinBoard = await initBoard({ repo, root: document });
    initKeyboardMove({ board: /** @type {HTMLElement} */ (document.querySelector('.board')), controller: window.joinBoard });
    initDnd({ board: /** @type {HTMLElement} */ (document.querySelector('.board')), controller: window.joinBoard });
    initColumns({ board: /** @type {HTMLElement} */ (document.querySelector('.board')), controller: window.joinBoard, repo });
    window.joinBoard.moveMenu = initMoveMenu({ board: /** @type {HTMLElement} */ (document.querySelector('.board')), controller: window.joinBoard });
    const labelsDialog = initLabelsDialog({ repo });
    const headBtn = document.querySelector('.board-controls [data-action="manage-labels"]');
    headBtn?.addEventListener('click', () => { labelsDialog.open(/** @type {HTMLElement} */ (headBtn)).catch((e) => console.error(e)); });
    const taskDialog = initTaskDialog({ repo, board: window.joinBoard, labelsDialog });
    const archive = initArchive({ repo, board: window.joinBoard });
    await taskDialog.syncFromUrl();
    await archive.syncFromUrl();
  },
}).catch((err) => console.error(err));
