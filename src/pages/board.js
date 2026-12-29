// @ts-check
import { bootPage } from '../app/boot-page.js';
import { openPageRepository, primeSync } from '../app/page-repo.js';
import { takeDraft } from '../app/session-expiry.js';
import { ensureDefaultLabels } from '../app/default-labels.js';
import { t } from '../app/i18n.js';
import { initBoard } from '../board/controller.js';
import { initKeyboardMove } from '../board/keyboard-move.js';
import { initMoveMenu } from '../board/move-menu.js';
import { initDnd } from '../board/dnd.js';
import { initColumns } from '../board/columns.js';
import { initTaskDialog } from '../task/dialog.js';
import { initLabelsDialog } from '../board/labels-dialog.js';
import { initToolbar } from '../board/toolbar.js';
import { initArchive } from '../task/archive.js';

bootPage({
  guard: 'protected',
  async onReady({ account }) {
    const repo = await openPageRepository(account);
    // Start-Cursor vor dem ersten Laden, damit dazwischen nichts verloren geht (D-03).
    const sync = await primeSync(repo, 'board');
    await ensureDefaultLabels(repo, ['feature', 'bug', 'technical', 'design'].map((k) => t(`label.default.${k}`)));
    window.joinBoard = await initBoard({ repo, root: document });
    initKeyboardMove({ board: /** @type {HTMLElement} */ (document.querySelector('.board')), controller: window.joinBoard });
    initDnd({ board: /** @type {HTMLElement} */ (document.querySelector('.board')), controller: window.joinBoard });
    initColumns({ board: /** @type {HTMLElement} */ (document.querySelector('.board')), controller: window.joinBoard, repo });
    window.joinBoard.moveMenu = initMoveMenu({ board: /** @type {HTMLElement} */ (document.querySelector('.board')), controller: window.joinBoard });
    const labelsDialog = initLabelsDialog({ repo });
    const headBtn = document.querySelector('.board-toolbar [data-action="manage-labels"]');
    headBtn?.addEventListener('click', () => { labelsDialog.open(/** @type {HTMLElement} */ (headBtn)).catch((e) => console.error(e)); });
    await initToolbar({ repo, controller: window.joinBoard }).ready;
    const taskDialog = initTaskDialog({ repo, board: window.joinBoard, account, labelsDialog });
    const archive = initArchive({ repo, board: window.joinBoard });
    if (sync) {
      const view = window.joinBoard;
      sync.attach({
        reloadAll: view.reloadAll, highlightRemote: view.highlightRemote, takeFocusMessage: view.takeFocusMessage,
        setApplyGate: view.setApplyGate, retryPending: view.retryPending, settled: view.settled,
        isBusy: () => view.mover.isBusy(),
      });
      window.joinSync = sync;
      try {
        const { initSyncStatus } = await import('../app/sync-status.js');
        initSyncStatus({ sync, scope: 'board', root: document, isBusy: () => view.mover.isBusy() });
      } catch (e) {
        console.error(e);
      }
    }
    const draft = takeDraft({ accountId: account.id, path: location.pathname });
    // Der Entwurf ersetzt den URL-Abgleich: Sonst meldet openTask eine gelöschte Aufgabe ein zweites Mal.
    if (draft?.kind === 'task') await taskDialog.restoreDraft(draft);
    else await taskDialog.syncFromUrl();
    await archive.syncFromUrl();
  },
}).catch((err) => console.error(err));
