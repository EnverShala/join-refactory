// @ts-check
// Konflikte beim Speichern eines Kontakts (D-10, UI-SPEC §7a). Wird erst bei Bedarf per import() geladen (D-11).
import { createId } from '../../data/schema.js';
import { ConflictError } from '../../data/errors.js';
import { notify } from '../../ui/notify.js';
import { isBusy } from '../../ui/busy.js';
import { t } from '../i18n.js';

/**
 * Dialog und Eingaben bleiben; erst neu laden, dann melden.
 * Die Basis-Version bleibt: Erneutes Speichern ohne Wahl überschreibt nie (D-10).
 * @param {any} ctx Dialogzustand des Kontakt-Controllers
 * @param {any} err Konflikt oder NOT_FOUND
 * @param {number} session
 */
export async function handleSaveConflict(ctx, err, session) {
  await ctx.reloadBehindDialog();
  if (!(err instanceof ConflictError)) {
    ctx.say(session, t('server.gone.contact'));
    return;
  }
  const current = ctx.isCurrent(session);
  if (err.reason === 'gone') {
    // Nur bewusstes erneutes Speichern legt neu an, unter neuer id (IN-11).
    if (current) {
      ctx.previousPendingId = ctx.pendingId;
      ctx.pendingId = createId();
      ctx.pendingBase = 1;
    }
    ctx.say(session, t('server.gone.contact'));
  } else if (current && err.reason === 'linked') {
    // Inzwischen mit einem Konto verknüpft (13-IN-09): Serverwert zurück, übrige Eingaben bleiben.
    const contact = ctx.contacts.find((/** @type {any} */ c) => c.id === ctx.editingId);
    if (contact) {
      ctx.linked.add(contact.id);
      ctx.lockFields(true, false);
      /** @type {any} */ (ctx.form.elements).email.value = contact.email;
    }
    notify(t('contacts.error.linkedSave'), { title: t('conflict.title') });
  } else if (current && err.reason === 'version' && (ctx.editingId || ctx.contacts.some((/** @type {any} */ c) => c.id === ctx.pendingId))) {
    ctx.conflictVersion = err.currentVersion ?? null;
    notify(t('server.conflict.contact'), {
      title: t('conflict.title'),
      actions: [
        { label: t('conflict.reapply'), onSelect: () => reapply(ctx) },
        { label: t('conflict.load'), onSelect: () => loadCurrent(ctx) },
      ],
    });
  } else ctx.say(session, t('server.conflict.generic'));
}

/** Bewusstes Überschreiben: die aktuellen Formularwerte auf dem fremden Stand speichern. @param {any} ctx */
async function reapply(ctx) {
  const session = ctx.formSession;
  let version = ctx.conflictVersion;
  if (version === null) {
    try {
      version = (await ctx.repo.contacts.get(ctx.editingId ?? ctx.pendingId)).version;
    } catch (err) {
      const anyErr = /** @type {any} */ (err);
      if (anyErr instanceof ConflictError || anyErr?.code === 'NOT_FOUND') await handleSaveConflict(ctx, err, session).catch((error) => ctx.sayFailure(error, session));
      else ctx.sayFailure(err, session);
      return;
    }
  }
  if (session !== ctx.formSession || !ctx.dialog.open || isBusy(ctx.submitBtn)) return;
  if (ctx.editingId) ctx.baseVersion = version;
  else ctx.pendingBase = version;
  await ctx.save();
}

/** Eingaben durch den Serverstand ersetzen. @param {any} ctx */
export async function loadCurrent(ctx) {
  const session = ctx.formSession;
  let current;
  try {
    current = await ctx.repo.contacts.get(ctx.editingId ?? ctx.pendingId);
  } catch (err) {
    if (/** @type {any} */ (err)?.code === 'NOT_FOUND') ctx.say(session, t('server.gone.contact'), { role: 'status' });
    else ctx.sayFailure(err, session);
    return;
  }
  if (!ctx.isCurrent(session)) return;
  ctx.editingId = current.id;
  ctx.pendingId = '';
  ctx.baseVersion = current.version;
  ctx.fillForm(current);
  /** @type {any} */ (ctx.form.elements).name.focus();
  notify(t('conflict.loaded'), { role: 'status' });
}
