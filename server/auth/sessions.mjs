// Sitzungsspeicher: nur sha256(token) liegt in der DB. Gleitende Ablaufzeit, hart begrenzt
// durch absolute_expires_at (im SQL per least erzwungen, zusätzlich Check-Constraint).
import { createHash, randomBytes } from 'node:crypto';

const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;
const TOUCH_INTERVAL_MS = 5 * 60 * 1000;
const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;

/** @param {string} token */
const hashToken = (token) => createHash('sha256').update(token).digest();

/**
 * @param {{ sql: any, now?: () => Date, ttlHours?: number, rememberDays?: number }} deps
 */
export function createSessionStore({ sql, now = () => new Date(), ttlHours = 12, rememberDays = 30 }) {
  const ttlMs = (remember) => (remember ? rememberDays * DAY : ttlHours * HOUR);

  async function insert(q, userId, remember) {
    const token = randomBytes(32).toString('base64url');
    const t = now();
    const abs = new Date(t.getTime() + rememberDays * DAY);
    const exp = new Date(Math.min(t.getTime() + ttlMs(remember), abs.getTime()));
    await q`insert into sessions (token_hash, user_id, created_at, last_seen, expires_at, absolute_expires_at, remember)
      values (${hashToken(token)}, ${userId}, ${t}, ${t}, ${exp}, ${abs}, ${remember})`;
    return token;
  }

  return {
    hashToken,

    /** @param {string} userId @param {{ remember?: boolean }} [opts] */
    create(userId, { remember = false } = {}) {
      return insert(sql, userId, remember);
    },

    /** @param {unknown} token */
    async lookup(token) {
      if (typeof token !== 'string' || !TOKEN_RE.test(token)) return null;
      const h = hashToken(token);
      const t = now();
      const [r] = await sql`select s.user_id, s.remember, s.last_seen, u.name, u.email, u.contact_id
        from sessions s join users u on u.id = s.user_id
        where s.token_hash = ${h} and s.expires_at > ${t} and s.absolute_expires_at > ${t}`;
      if (!r) return null;
      return {
        userId: r.user_id,
        user: { id: r.user_id, name: r.name, email: r.email, contactId: r.contact_id },
        remember: r.remember,
        lastSeen: r.last_seen,
        tokenHash: h,
      };
    },

    /** Verlängert nur, wenn last_seen älter als 5 Minuten ist. @param {{ tokenHash: Buffer, remember: boolean, lastSeen: Date }} session */
    async touch(session) {
      const t = now();
      if (t.getTime() - new Date(session.lastSeen).getTime() < TOUCH_INTERVAL_MS) return false;
      const exp = new Date(t.getTime() + ttlMs(session.remember));
      const r = await sql`update sessions set last_seen = ${t}, expires_at = least(absolute_expires_at, ${exp})
        where token_hash = ${session.tokenHash}`;
      return r.count > 0;
    },

    /** @param {unknown} token */
    async delete(token) {
      if (typeof token !== 'string' || !TOKEN_RE.test(token)) return 0;
      const r = await sql`delete from sessions where token_hash = ${hashToken(token)}`;
      return r.count;
    },

    /** @param {string} userId @param {Buffer} keepTokenHash */
    async deleteOtherSessions(userId, keepTokenHash) {
      const r = await sql`delete from sessions where user_id = ${userId} and token_hash <> ${keepTokenHash}`;
      return r.count;
    },

    /** Neue Sitzung anlegen, alte löschen (Session-Fixation-Schutz). */
    rotate(oldToken, userId, { remember = false } = {}) {
      return sql.begin(async (tx) => {
        if (typeof oldToken === 'string' && TOKEN_RE.test(oldToken)) {
          await tx`delete from sessions where token_hash = ${hashToken(oldToken)}`;
        }
        return insert(tx, userId, remember);
      });
    },

    async purgeExpired() {
      const t = now();
      const r = await sql`delete from sessions where expires_at <= ${t} or absolute_expires_at <= ${t}`;
      return r.count;
    },
  };
}
