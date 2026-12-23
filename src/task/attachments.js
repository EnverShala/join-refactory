// @ts-check
// Anhang-Editor (TSK-02, D-09): sequenzielle Verarbeitung, Persistenz erst beim Speichern (Pattern 7).
import { h, icon } from '../ui/dom.js';
import { t } from '../app/i18n.js';
import { announce } from '../ui/announcer.js';
import { processImage, ImageError, MAX_IMAGES } from './image-pipeline.js';
import { openLightbox } from './lightbox.js';

/**
 * @param {{ repo: any, taskId: string | null, mode: 'view' | 'form', scope: import('./object-url-scope.js').ObjectUrlScope, host: HTMLElement }} o
 */
export function createAttachmentEditor({ repo, taskId, mode, scope, host }) {
  /** @type {{ id: string | null, name: string, blob: Blob, url: string }[]} */
  let items = [];
  /** @type {string[]} */
  const removedIds = [];
  let pending = 0;
  const form = mode === 'form';
  const list = h('ul', { class: 'attachments-list' });
  const status = h('ul', { class: 'attach-status', role: 'status' });
  host.replaceChildren(h('h3', {}, t('task.field.attachments')), list);

  function render() {
    list.replaceChildren(...items.map((it, n) => {
      const btn = h('button', { type: 'button', class: 'thumb', 'aria-label': t('attach.thumb', { n: n + 1, m: items.length, name: it.name }) },
        h('img', { src: it.url, alt: '' }));
      btn.addEventListener('click', () => openLightbox({
        items, index: items.indexOf(it), canDelete: form, trigger: btn,
        onDelete: (idx) => { remove(items[idx]); },
      }));
      const rm = form ? h('button', { type: 'button', class: 'btn thumb-remove', 'data-variant': 'secondary', 'data-icon-only': true,
        'aria-label': t('attach.remove', { name: it.name }) }, icon('x')) : null;
      rm?.addEventListener('click', () => {
        remove(it);
        /** @type {HTMLElement | null} */ (list.querySelector('.thumb') ?? host.querySelector('label'))?.focus();
      });
      return h('li', { class: 'thumb-item' }, btn, rm);
    }));
  }

  /** @param {{ id: string | null, name: string, url: string }} it */
  function remove(it) {
    items = items.filter((x) => x !== it);
    scope.revoke(it.url);
    if (it.id) removedIds.push(it.id);
    announce(t('attach.removed', { name: it.name }));
    render();
  }

  async function load() {
    if (taskId) {
      const records = await repo.attachments.list({ taskId });
      items = records.map((/** @type {any} */ r) => ({ id: r.id, name: r.name, blob: r.blob, url: scope.create(r.blob) }));
    }
    render();
  }

  /** @param {string} text @param {boolean} [error] */
  function line(text, error = false) {
    const li = h('li', error ? { class: 'is-error' } : {}, text);
    status.append(li);
    return li;
  }

  /** @param {File[]} files */
  async function addFiles(files) {
    status.replaceChildren();
    for (const file of files) {
      const row = line(t('attach.processing', { name: file.name }));
      row.setAttribute('aria-busy', 'true');
      try {
        const out = await processImage(file, { existingCount: items.length, pendingCount: 0 });
        items.push({ id: null, name: out.name, blob: out.blob, url: scope.create(out.blob) });
        row.removeAttribute('aria-busy');
        row.textContent = t('attach.added', { name: out.name }) + (out.wasGif ? ` ${t('attach.gif')}` : '');
        announce(row.textContent);
        render();
      } catch (error) {
        row.removeAttribute('aria-busy');
        row.className = 'is-error';
        const code = error instanceof ImageError ? error.code : 'decode';
        const key = { type: 'type', too_large: 'size', limit: 'limit', too_many_pixels: 'decode', decode: 'decode', encode: 'decode' }[/** @type {'type'} */ (code)] ?? 'decode';
        row.textContent = t(`attach.error.${key}`, { name: file.name });
        announce(row.textContent);
      }
    }
  }

  if (form) {
    const input = /** @type {HTMLInputElement} */ (h('input', { type: 'file', id: 'attach-input', class: 'attach-input', accept: 'image/jpeg,image/png,image/webp,image/gif', multiple: true, 'aria-describedby': 'attach-help' }));
    const label = h('label', { class: 'btn', 'data-variant': 'secondary', for: 'attach-input' }, icon('image-plus'), t('attach.add'));
    input.addEventListener('change', async () => {
      const files = [...(input.files ?? [])];
      input.value = '';
      pending++;
      try { await addFiles(files); } finally { pending--; }
    });
    host.append(h('div', {}, input, label), h('p', { class: 'hint', id: 'attach-help' }, t('attach.help')), status);
  }

  return {
    load,
    isDirty: () => removedIds.length > 0 || items.some((i) => !i.id),
    isBusy: () => pending > 0,
    max: MAX_IMAGES,
    /** @param {string} id @returns {Promise<string[]>} Namen fehlgeschlagener Dateien */
    async commit(id) {
      const failed = [];
      for (const rid of removedIds) {
        try { await repo.attachments.delete(rid); } catch { failed.push(rid); }
      }
      for (const it of items.filter((x) => !x.id)) {
        try { await repo.attachments.create({ taskId: id, name: it.name, blob: it.blob }); } catch { failed.push(it.name); }
      }
      return failed;
    },
    destroy: () => scope.revokeAll(),
  };
}
