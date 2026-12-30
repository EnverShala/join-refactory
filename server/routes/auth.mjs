// Auth-Routen unter /api/auth. Antworten nennen nie Hash, Registrierungscode oder IP.
import { createHash, timingSafeEqual } from 'node:crypto';
import { PW_MAX, isValidPassword, pwLen } from '../../src/app/auth/password.js';
import { ConflictError, NotFoundError } from '../../src/data/errors.js';
import { LIMITS } from '../../src/data/schema.js';
import { normEmail } from '../auth/email.mjs';
import { PgEngine } from '../db/pg-engine.mjs';
import { apiError, readJson } from '../middleware/errors.mjs';
import { makeRequestRepo } from './entities.mjs';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const sha = (s) => createHash('sha256').update(String(s)).digest();
const isObj = (b) => b !== null && typeof b === 'object' && !Array.isArray(b);
// Der Name wird auch Kontaktname: zusätzlich dessen Grenze (UTF-16-Einheiten) einhalten
const validName = (n) => typeof n === 'string' && n.trim().length > 0 && pwLen(n.trim()) <= 60
  && n.trim().length <= LIMITS.contactName;
const validEmail = (e) => typeof e === 'string' && e.trim().length <= 254 && EMAIL_RE.test(e.trim());
const toUser = (r) => ({ id: r.id, name: r.name, email: r.email, contactId: r.contact_id ?? null });
// PgEngine meldet Unique-Verletzungen als ConflictError, der Postgres-Fehler steckt in `cause`
const isEmailTaken = (err) => err?.cause?.code === '23505' && err.cause.constraint_name === 'users_email_norm_key';

/**
 * Spiegelt den neuen Kontonamen in den verknüpften Kontakt (D-05) und setzt users.name in derselben Tx.
 * Verglichen wird mit dem KONTAKTNAMEN: Der Client speichert den eigenen Kontakt zuerst und ruft erst
 * danach PATCH me (contacts/controller.js). Ein Vergleich mit users.name schriebe ihn ein zweites Mal.
 * @param {any} c @param {any} deps @param {string} userId @param {string} contactId @param {string} name
 * @returns {Promise<any>} die neue users-Zeile, null wenn am Kontakt nichts zu schreiben ist
 */
async function renameOwnContact(c, deps, userId, contactId, name) {
  let row = null;
  const inTx = async (tx, result, mode) => {
    if (mode !== 'readwrite') return;
    [row] = await tx`update users set name = ${name} where id = ${userId} returning id, name, email, contact_id`;
  };
  const { repo } = makeRequestRepo(c, deps, { inTx });
  // Ändert jemand den Kontakt zwischen Lesen und Schreiben, wird neu verglichen
  for (let attempt = 1; ; attempt++) {
    try {
      const contact = await repo.contacts.get(contactId);
      if (contact.name === name) return null;
      await repo.contacts.update(contactId, { name, version: contact.version });
      return row;
    } catch (err) {
      if (err instanceof NotFoundError) return null; // zwischenzeitlich gelöscht
      if (!(err instanceof ConflictError) || attempt >= 3) throw err;
    }
  }
}

/**
 * Löscht Konto und eigenen Kontakt in EINER Transaktion (D-14). Der Kontakt läuft über das Repository
 * (Advisory-Lock, change_log, Zuweisungen aus allen Tasks), bewusst ohne Undo-Sicherung. Sitzungen,
 * eigene undo_log-Einträge und imports folgen der users-Zeile per Kaskade.
 * @param {any} c @param {any} deps @param {string} userId
 */
async function removeAccount(c, deps, userId) {
  const deleteUser = (tx) => tx`delete from users where id = ${userId}`;
  const [me] = await deps.sql`select contact_id from users where id = ${userId}`;
  const contactId = me?.contact_id;
  if (contactId) {
    const inTx = async (tx, result, mode) => {
      if (mode !== 'readwrite') return;
      // Personenbezug aus dem Undo-Speicher entfernen. Fremde Task-Snapshots behalten die übrigen
      // Zuweisungen, sonst scheitert deren "Rückgängig" am fehlenden Kontakt. undo_blobs kaskadieren.
      await tx`delete from undo_log where entity = 'contacts' and record_id = ${contactId}`;
      await tx`update undo_log
        set snapshot = jsonb_set(snapshot, '{record,assigneeIds}', (snapshot #> '{record,assigneeIds}') - ${contactId}::text)
        where entity = 'tasks' and (snapshot #> '{record,assigneeIds}') ? ${contactId}::text`;
      await deleteUser(tx);
    };
    const { repo } = makeRequestRepo(c, deps, { inTx });
    try {
      await repo.contacts.delete(contactId);
      return;
    } catch (err) {
      if (!(err instanceof NotFoundError)) throw err; // eine parallele Löschung war schneller
    }
  }
  // Ohne Kontakt genügt die users-Zeile, unter demselben Schreib-Lock
  await new PgEngine(deps.sql, { inTx: deleteUser }).tx(['contacts'], 'readwrite', async () => {});
}

/** @param {any} app @param {any} deps */
export function registerAuthRoutes(app, deps) {
  const { sql, config, store, cookie, hasher, limiter, limits, getIp } = deps;
  const limited = (c, r) => apiError(c, 429, 'RATE_LIMITED', { 'Retry-After': String(r.retryAfter) });
  // Fehlerpfad nach dem Reservieren: je nach Ursache andere Reservierungen zurücknehmen
  const failed = (c, err, { onBusy = [], onError = [] }) => {
    const isBusy = err?.code === 'BUSY';
    for (const r of isBusy ? onBusy : onError) r.release();
    if (isBusy) return apiError(c, 503, 'BUSY');
    throw err;
  };
  // In-flight-Grenze (WR-05): 4 gleichzeitige Ableitungen je IP bzw. /64 statt 1, damit Teams hinter
  // gemeinsamem NAT nicht behindert werden; zwei Quellen belegen höchstens 8 der 34 Hasher-Plätze.
  const withSlot = async (c, ip, fn) => {
    const slot = limiter.acquire(`hash:ip:${ip}`, limits.inflightIp);
    if (!slot.ok) return apiError(c, 503, 'BUSY', { 'Retry-After': '1' });
    try {
      return await fn();
    } finally {
      slot.release();
    }
  };

  app.get('/api/auth/config', (c) => c.json({ registration: config.registration }));

  app.post('/api/auth/signup', async (c) => {
    const body = await readJson(c);
    if (config.registration === 'closed') return apiError(c, 403, 'REGISTRATION_CLOSED');
    if (!isObj(body)) return apiError(c, 400, 'INVALID_INPUT');
    const ip = getIp(c);
    return withSlot(c, ip, async () => {
      if (config.registration === 'code') {
        // Es zählen nur falsche Codes: vorab reservieren, bei gültigem Code zurücknehmen
        const codeRes = limiter.reserve(`signup-code:ip:${ip}`, limits.signupCodeIp);
        if (codeRes.limited) return limited(c, codeRes);
        const given = typeof body.code === 'string' ? body.code : '';
        if (!timingSafeEqual(sha(given), sha(config.registrationCode ?? ''))) return apiError(c, 403, 'REGISTRATION_CODE_INVALID');
        codeRes.release();
      }
      const { name, email, password } = body;
      if (!validName(name) || !validEmail(email) || !isValidPassword(password)) return apiError(c, 400, 'INVALID_INPUT');
      const norm = normEmail(email);
      // Billig zuerst: Limits vor der teuren Hash-Ableitung; jede bearbeitete Registrierung zählt,
      // Hasher-BUSY und Serverfehler nicht (siehe catch)
      const ipRes = limiter.reserve(`signup:ip:${ip}`, limits.signupIp);
      if (ipRes.limited) return limited(c, ipRes);
      const mailRes = limiter.reserve(`signup:email:${norm}`, limits.signupEmail);
      if (mailRes.limited) {
        ipRes.release();
        return limited(c, mailRes);
      }
      try {
        const hash = await hasher.hashPassword(password);
        let row;
        // Konto und eigener Kontakt in EINER Transaktion (D-02): der Kontakt läuft über das Repository
        // (Advisory-Lock, change_log), das Konto entsteht im Hook vor dem Commit. Wirft der Insert, wird
        // auch der Kontakt zurückgerollt. Vorhandene Kontakte mit gleicher E-Mail bleiben unberührt.
        const inTx = async (tx, contact, mode) => {
          if (mode !== 'readwrite') return;
          [row] = await tx`insert into users (name, email, email_norm, password_hash, contact_id)
            values (${name.trim()}, ${email.trim()}, ${norm}, ${hash}, ${contact.id})
            returning id, name, email, contact_id`;
        };
        try {
          const { repo } = makeRequestRepo(c, deps, { inTx });
          await repo.contacts.create({ name: name.trim(), email: email.trim() });
        } catch (err) {
          // Enumeration über EMAIL_TAKEN bewusst akzeptiert (CONTEXT), begrenzt durch die Signup-Limits
          if (isEmailTaken(err)) return apiError(c, 409, 'EMAIL_TAKEN');
          throw err;
        }
        const token = await store.rotate(cookie.read(c), row.id);
        cookie.set(c, token);
        return c.json({ user: toUser(row) }, 201);
      } catch (err) {
        // Wie beim Login (WR-05): BUSY gibt die E-Mail frei, Serverfehler geben beide frei.
        // EMAIL_TAKEN ist ein regulärer Rückgabepfad und zählt weiterhin.
        return failed(c, err, { onBusy: [mailRes], onError: [ipRes, mailRes] });
      }
    });
  });

  // Der Versuch wird vor der Ableitung reserviert, nicht erst danach gezählt: sonst passieren
  // parallele Anfragen alle die Prüfung (TOCTOU, CR-01). Bei Hasher-BUSY bleibt nur die IP-
  // Reservierung (WR-05), die E-Mail wird frei, damit Lastspitzen keine Konten 15 Minuten sperren.
  // Die In-flight-Grenze greift vor der Reservierung: Abgewiesene kosten nichts und zählen nicht.
  app.post('/api/auth/login', async (c) => {
    const body = await readJson(c);
    if (!isObj(body) || typeof body.email !== 'string' || typeof body.password !== 'string') return apiError(c, 400, 'INVALID_INPUT');
    const norm = normEmail(body.email);
    const ip = getIp(c);
    return withSlot(c, ip, async () => {
      const ipRes = limiter.reserve(`login:ip:${ip}`, limits.loginIp);
      if (ipRes.limited) return limited(c, ipRes);
      const mailKey = `login:email:${norm}`;
      const mailRes = limiter.reserve(mailKey, limits.loginEmail);
      if (mailRes.limited) {
        ipRes.release();
        return limited(c, mailRes);
      }
      try {
        const [u] = await sql`select id, name, email, contact_id, password_hash from users where email_norm = ${norm}`;
        let ok = false;
        if (u && pwLen(body.password) <= PW_MAX) ok = await hasher.verifyPassword(body.password, u.password_hash);
        else await hasher.verifyDummy(body.password); // genau eine Ableitung auch bei unbekanntem Nutzer oder zu langem Passwort
        if (!ok) return apiError(c, 401, 'INVALID_CREDENTIALS');
        // Erfolg zählt nicht dauerhaft gegen die IP
        ipRes.release();
        limiter.reset(mailKey);
        if (hasher.needsRehash(u.password_hash)) {
          const fresh = await hasher.hashPassword(body.password);
          await sql`update users set password_hash = ${fresh} where id = ${u.id}`;
        }
        const remember = body.remember === true;
        const token = await store.rotate(cookie.read(c), u.id, { remember });
        cookie.set(c, token, { remember });
        return c.json({ user: toUser(u) });
      } catch (err) {
        return failed(c, err, { onBusy: [mailRes], onError: [ipRes, mailRes] });
      }
    });
  });

  // Öffentlich (PUBLIC_ROUTES): antwortet auch ohne gültige Sitzung mit 204 und Clear-Site-Data.
  app.post('/api/auth/logout', async (c) => {
    await store.delete(cookie.read(c));
    cookie.clear(c);
    // Zwischengespeicherte Anhänge auf geteilten Rechnern nicht liegen lassen (Datensparsamkeit)
    c.header('clear-site-data', '"cache"');
    return c.body(null, 204);
  });

  app.get('/api/auth/me', (c) => c.json({ user: c.get('user') }));

  app.patch('/api/auth/me', async (c) => {
    const body = await readJson(c);
    if (!isObj(body) || !validName(body.name)) return apiError(c, 400, 'INVALID_INPUT');
    // Ziel ausschließlich aus der Sitzung, nie aus dem Body; die E-Mail bleibt unveränderlich
    const { id } = c.get('user');
    const name = body.name.trim();
    const [me] = await sql`select contact_id from users where id = ${id}`;
    // Das Konto kann seit der Sitzungsprüfung gelöscht worden sein (13-IN-02)
    if (!me) return apiError(c, 401, 'UNAUTHENTICATED');
    let row = me.contact_id ? await renameOwnContact(c, deps, id, me.contact_id, name) : null;
    row ??= (await sql`update users set name = ${name} where id = ${id} returning id, name, email, contact_id`)[0];
    if (!row) return apiError(c, 401, 'UNAUTHENTICATED');
    return c.json({ user: toUser(row) });
  });

  app.post('/api/auth/password', async (c) => {
    const body = await readJson(c);
    if (!isObj(body) || typeof body.oldPassword !== 'string' || !isValidPassword(body.newPassword)) return apiError(c, 400, 'INVALID_INPUT');
    const user = c.get('user');
    const session = c.get('session');
    const ip = getIp(c);
    return withSlot(c, ip, async () => {
      // Wie beim Login vor der Ableitung reservieren; beide Routen teilen sich die Limits
      const ipRes = limiter.reserve(`login:ip:${ip}`, limits.loginIp);
      if (ipRes.limited) return limited(c, ipRes);
      const mailRes = limiter.reserve(`login:email:${normEmail(user.email)}`, limits.loginEmail);
      if (mailRes.limited) {
        ipRes.release();
        return limited(c, mailRes);
      }
      try {
        const [u] = await sql`select password_hash from users where id = ${user.id}`;
        const ok = u && pwLen(body.oldPassword) <= PW_MAX && await hasher.verifyPassword(body.oldPassword, u.password_hash);
        if (!ok) return apiError(c, 403, 'INVALID_CREDENTIALS');
        ipRes.release();
        mailRes.release();
        const hash = await hasher.hashPassword(body.newPassword);
        await sql.begin(async (tx) => {
          await tx`update users set password_hash = ${hash} where id = ${user.id}`;
          await tx`delete from sessions where user_id = ${user.id} and token_hash <> ${session.tokenHash}`;
        });
        const token = await store.rotate(cookie.read(c), user.id, { remember: session.remember });
        cookie.set(c, token, { remember: session.remember });
        return c.body(null, 204);
      } catch (err) {
        return failed(c, err, { onBusy: [mailRes], onError: [ipRes, mailRes] });
      }
    });
  });
  app.post('/api/auth/delete-account', async (c) => {
    const body = await readJson(c);
    if (!isObj(body) || typeof body.password !== 'string') return apiError(c, 400, 'INVALID_INPUT');
    // Ziel ausschließlich aus der Sitzung, nie aus dem Body
    const user = c.get('user');
    const ip = getIp(c);
    return withSlot(c, ip, async () => {
      // Dieselben Limits wie Login und Passwortwechsel, sonst wäre hier Raten möglich
      const ipRes = limiter.reserve(`login:ip:${ip}`, limits.loginIp);
      if (ipRes.limited) return limited(c, ipRes);
      const mailRes = limiter.reserve(`login:email:${normEmail(user.email)}`, limits.loginEmail);
      if (mailRes.limited) {
        ipRes.release();
        return limited(c, mailRes);
      }
      try {
        const [u] = await sql`select password_hash from users where id = ${user.id}`;
        const ok = u && pwLen(body.password) <= PW_MAX && await hasher.verifyPassword(body.password, u.password_hash);
        // 403 statt 401: ein Tippfehler darf den Client nicht in den Sitzungsablauf schicken
        if (!ok) return apiError(c, 403, 'INVALID_PASSWORD');
        ipRes.release();
        mailRes.release();
        await removeAccount(c, deps, user.id);
        cookie.clear(c);
        c.header('clear-site-data', '"cache"');
        return c.body(null, 204);
      } catch (err) {
        return failed(c, err, { onBusy: [mailRes], onError: [ipRes, mailRes] });
      }
    });
  });
}
