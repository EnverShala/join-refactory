-- 0006: Undo für Löschungen (Phase 11): Snapshot je Löschung, Bytes der Anhänge, TTL 24 h.
-- gen_random_uuid() ist seit PostgreSQL 13 im Kern (wie in 0005).
-- Bewusst ohne change_log-Trigger: Undo-Kopien sind keine Board-Änderungen.
create table undo_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  entity text not null check (entity in ('tasks', 'columns', 'labels', 'contacts', 'attachments')),
  record_id uuid not null,
  snapshot jsonb not null,
  created_at timestamptz not null default now()
);
create index undo_log_created_at on undo_log (created_at);

create table undo_blobs (
  undo_id uuid not null references undo_log(id) on delete cascade,
  attachment_id uuid not null,
  data bytea not null,
  primary key (undo_id, attachment_id)
);
