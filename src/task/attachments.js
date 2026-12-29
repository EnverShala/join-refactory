// @ts-check
// Anhang-Editor (TSK-02, D-09): sequenzielle Verarbeitung, Persistenz erst beim Speichern (Pattern 7).
import { h, icon } from '../ui/dom.js';
import { t } from '../app/i18n.js';
import { announce } from '../ui/announcer.js';
import { processImage, ImageError, MAX_IMAGES } from './image-pipeline.js';
import { openLightbox } from './lightbox.js';
import { createId } from '../data/schema.js';
import { isExists } from '../data/create-once.js';

/** @typedef {{ name: string, code: 'size' | 'type' | 'limit' | 'save' }} AttachmentFailure */

/**
 * Abgelehntes Speichern -> Endung von attach.error.* (SYNC-08). Nur Serverfehler werden aufgeschlüsselt:
 * lokal heißt QUOTA "Speicher voll", nicht "Datei zu groß".
 * @param {any} error @returns {AttachmentFailure['code']}
 */
function failureCode(error) {
  if (!error?.remote) return 'save';
  if (error.code === 'QUOTA') return 'size';
  const codes = (error.fields ?? []).map((/** @type {{ code: string }} */ f) => f.code);
  if (codes.some((/** @type {string} */ c) => c === 'too_long' || c === 'too_large' || c === 'size')) return 'size';
  if (codes.some((/** @type {string} */ c) => c === 'enum' || c === 'type' || c === 'invalid_type')) return 'type';
  return codes.includes('too_many') ? 'limit' : 'save';
}

/**
 * @param {{ repo: any, taskId: string | null, mode: 'view' | 'form', scope: import('./object-url-scope.js').ObjectUrlScope, host: HTMLElement }} o
 */
export function createAttachmentEditor({ repo, taskId, mode, scope, host }) {
  /** uploadId: feste id für das Hochladen neuer Bilder (idempotente Wiederholung). */
  /** @type {{ id: string | null, uploadId?: string, name: string, blob: Blob, url: string }[]} */
  let items = [];
  /** @type {string[]} */
  /** @type {{ id: string, name: string }[]} */
  const removed = [];
  let pending = 0;
  /** ids beim Laden, unabhängig von noch nicht gespeicherten Änderungen. @type {string[] | null} */
  let loadedIds = null;
  const form = mode === 'form';
  const list = h('ul', { class: 'attachments-list' });
  const empty = h('p', { class: 'attach-empty' }, t('attach.empty'));
  const status = h('ul', { class: 'attach-status', role: 'status' });
  host.replaceChildren(h('h3', {}, t('task.field.attachments')), empty, list);

  function render() {
    empty.hidden = items.length > 0;
    list.hidden = items.length === 0;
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
    if (it.id) removed.push({ id: it.id, name: it.name });
    announce(t('attach.removed', { name: it.name }));
    render();
  }

  async function load() {
    if (taskId) {
      const records = await repo.attachments.list({ taskId });
      loadedIds = records.map((/** @type {any} */ r) => r.id);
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

  let queue = Promise.resolve();

  /** @param {File[]} files */
  async function addFiles(files) {
    status.replaceChildren();
    for (const file of files) {
      const row = line(t('attach.processing', { name: file.name }));
      row.setAttribute('aria-busy', 'true');
      try {
        const out = await processImage(file, { existingCount: items.length, pendingCount: 0 });
        // Erneute Prüfung nach dem await, damit das Limit nie überschritten wird (WR-03).
        if (items.length >= MAX_IMAGES) throw new ImageError('limit');
        items.push({ id: null, uploadId: createId(), name: out.name, blob: out.blob, url: scope.create(out.blob) });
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
      // Batches serialisieren, damit parallele Auswahlen MAX_IMAGES nicht umgehen (WR-03).
      const run = queue.then(() => addFiles(files));
      queue = run.catch(() => {});
      try { await run; } finally { pending--; }
    });
    host.append(h('div', {}, input, label), h('p', { class: 'hint', id: 'attach-help' }, t('attach.help')), status);
  }

  return {
    load,
    loadedIds: () => loadedIds,
    isDirty: () => removed.length > 0 || items.some((i) => !i.id),
    isBusy: () => pending > 0,
    /** Ausgewählte, noch nicht hochgeladene Bilder (auch solche in Verarbeitung). */
    hasNewImages: () => pending > 0 || items.some((i) => !i.id),
    max: MAX_IMAGES,
    /** @param {string} id @returns {Promise<AttachmentFailure[]>} fehlgeschlagene Dateien */
    async commit(id) {
      /** @type {AttachmentFailure[]} */
      const failed = [];
      const fail = (/** @type {string} */ name, /** @type {any} */ error) => {
        // Sitzungsablauf meldet die Anmeldung selbst (AUTH-14).
        if (error?.code !== 'UNAUTHENTICATED') failed.push({ name, code: failureCode(error) });
      };
      for (const r of [...removed]) {
        try {
          await repo.attachments.delete(r.id);
          removed.splice(removed.indexOf(r), 1);
        } catch (error) {
          // Schon fremd gelöscht: Ziel erreicht.
          if (repo.remote && /** @type {any} */ (error)?.code === 'NOT_FOUND') removed.splice(removed.indexOf(r), 1);
          else fail(r.name, error);
        }
      }
      for (const it of items.filter((x) => !x.id)) {
        // Feste id je Bild: Eine Wiederholung nach Timeout erzeugt kein zweites Bild.
        const uploadId = it.uploadId ?? createId();
        try {
          await repo.attachments.create({ id: uploadId, taskId: id, name: it.name, blob: it.blob });
          it.id = uploadId;
        } catch (error) {
          if (isExists(error)) it.id = uploadId;
          else fail(it.name, error);
        }
      }
      return failed;
    },
    destroy: () => scope.revokeAll(),
  };
}
