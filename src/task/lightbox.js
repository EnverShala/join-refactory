// @ts-check
// Lightbox (D-10): eigenes <dialog>, Pfeiltasten, Download, Löschen im Edit-Modus, Object-URLs werden widerrufen.
import { h, icon } from '../ui/dom.js';
import { t } from '../app/i18n.js';
import { announce } from '../ui/announcer.js';
import { openDialog } from '../ui/dialog.js';
import { ObjectUrlScope } from './object-url-scope.js';
import { sanitizeFileName } from './image-pipeline.js';

/**
 * @param {{ items: { name: string, blob: Blob }[], index: number, canDelete?: boolean,
 *   onDelete?: (index: number) => void, trigger?: HTMLElement }} o
 */
export function openLightbox({ items, index, canDelete = false, onDelete, trigger }) {
  const dialog = /** @type {HTMLDialogElement} */ (document.getElementById('lightbox'));
  if (!dialog || !items.length) return;
  dialog.classList.add('dialog');
  const scope = new ObjectUrlScope();
  const list = [...items];
  let i = Math.min(Math.max(0, index), list.length - 1);
  let url = '';

  const img = /** @type {HTMLImageElement} */ (h('img', { alt: '' }));
  const counter = h('p', { 'aria-hidden': 'true' });
  const prev = h('button', { type: 'button', class: 'btn', 'data-variant': 'secondary', 'data-icon-only': true, 'aria-label': t('lightbox.prev') }, icon('chevron-left'));
  const next = h('button', { type: 'button', class: 'btn', 'data-variant': 'secondary', 'data-icon-only': true, 'aria-label': t('lightbox.next') }, icon('chevron-right'));
  const dl = h('a', { class: 'btn', 'data-variant': 'secondary' }, icon('download'), t('lightbox.download'));
  const del = canDelete ? h('button', { type: 'button', class: 'btn', 'data-variant': 'danger' }, icon('trash-2'), t('lightbox.delete')) : null;
  const close = h('button', { type: 'button', class: 'btn', 'data-variant': 'ghost', 'data-dialog-close': '' }, icon('x'), t('task.close'));
  dialog.replaceChildren(h('div', { class: 'lightbox-body' },
    h('div', { class: 'lightbox-stage' }, prev, img, next),
    h('div', { class: 'lightbox-bar' }, counter, dl, del, close)));

  function show(/** @type {boolean} */ say) {
    const item = list[i];
    if (url) scope.revoke(url);
    url = scope.create(item.blob);
    img.src = url;
    img.alt = item.name;
    dl.setAttribute('href', url);
    dl.setAttribute('download', sanitizeFileName(item.name, item.blob.type));
    const pos = t('lightbox.position', { n: i + 1, m: list.length });
    counter.textContent = pos;
    /** @type {HTMLButtonElement} */ (prev).disabled = i === 0;
    /** @type {HTMLButtonElement} */ (next).disabled = i === list.length - 1;
    if (say) announce(`${t('lightbox.label')}: ${pos}`);
  }
  const go = (/** @type {number} */ d) => {
    const n = i + d;
    if (n < 0 || n >= list.length) return;
    i = n;
    show(true);
  };
  prev.addEventListener('click', () => go(-1));
  next.addEventListener('click', () => go(1));
  // Listener am dauerhaften #lightbox-Element beim Schließen abmelden (CR-02).
  const ac = new AbortController();
  dialog.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); } else if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
  }, { signal: ac.signal });
  del?.addEventListener('click', () => {
    onDelete?.(i);
    list.splice(i, 1);
    if (!list.length) { dialog.close(); return; }
    i = Math.min(i, list.length - 1);
    show(true);
  });
  dialog.addEventListener('close', () => {
    ac.abort();
    scope.revokeAll();
    img.removeAttribute('src');
    dialog.replaceChildren();
    if (trigger?.isConnected) trigger.focus();
  }, { once: true });

  show(false);
  openDialog(dialog, trigger);
  /** @type {HTMLElement} */ (next.hasAttribute('disabled') ? close : next).focus();
}
