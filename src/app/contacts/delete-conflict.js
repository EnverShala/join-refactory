// @ts-check
// Versionskonflikt beim Kontakt-Löschen (D-23, UI-SPEC §8). Wird erst bei Bedarf per import() geladen.
import { h, icon } from '../../ui/dom.js';
import { openDialog } from '../../ui/dialog.js';
import { notify } from '../../ui/notify.js';
import { t } from '../i18n.js';

const ID = 'contact-delete-dialog';

/** Reaktion auf Schließen ohne Aktion (Button, Esc); nach programmatischem Schließen leer. */
/** @type {(() => void) | null} */
let dismissed = null;

/** @param {Document} root */
function build(root) {
  const dialog = h('dialog', { class: 'dialog', id: ID, 'aria-labelledby': `${ID}-title` },
    h('div', { class: 'dialog-header' },
      h('h2', { id: `${ID}-title` }),
      h('button', { type: 'button', class: 'btn', 'data-variant': 'ghost', 'data-icon-only': true, 'data-dialog-close': '' }, icon('x'))),
    h('div', { class: 'dialog-body' }, h('p', {})));
  dialog.addEventListener('close', () => {
    const run = dismissed;
    dismissed = null;
    run?.();
  });
  root.body.append(dialog);
  return dialog;
}

/**
 * Öffnet den Dialog oder erneuert bei offenem Dialog Stand und Hinweis. Gelöscht wird hier nichts.
 * @param {object} options
 * @param {Document} options.root
 * @param {{ name: string, email?: string }} options.contact aktueller Serverstand
 * @param {number} options.currentVersion nur "Trotzdem löschen" nutzt sie
 * @param {() => (void | Promise<void>)} options.onLoad
 * @param {(version: number) => (void | Promise<void>)} options.onDeleteAnyway
 * @param {() => void} options.onDismiss
 * @returns {() => void} schließt den Dialog, ohne onDismiss auszulösen
 */
export function openDeleteConflict({ root, contact, currentVersion, onLoad, onDeleteAnyway, onDismiss }) {
  const dialog = /** @type {HTMLDialogElement} */ (root.getElementById(ID) ?? build(root));
  const set = (/** @type {string} */ selector) => /** @type {HTMLElement} */ (dialog.querySelector(selector));
  set('h2').textContent = t('contacts.deleteConflict.title');
  set('[data-dialog-close]').setAttribute('aria-label', t('dialog.close'));
  // Nutzerdaten ausschließlich als Textknoten (T-13-52).
  set('.dialog-body > p').replaceChildren(contact.name, h('br'), contact.email ?? '');
  dismissed = onDismiss;
  if (!dialog.open) openDialog(dialog);
  notify(t('server.delete.contactConflict'), {
    title: t('conflict.deleteTitle'),
    actions: [
      { label: t('conflict.load'), onSelect: onLoad },
      { label: t('conflict.deleteAnyway'), onSelect: () => onDeleteAnyway(currentVersion), tone: 'danger' },
    ],
  });
  return () => {
    dismissed = null;
    if (dialog.open) dialog.close();
  };
}
