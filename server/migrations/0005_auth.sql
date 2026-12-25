-- 0005: Authentifizierung (Phase 10): Nutzer und Sitzungen.
-- gen_random_uuid() ist seit PostgreSQL 13 im Kern, keine Extension nötig.
-- sessions speichert nur sha256(token); ein DB-Leck liefert keine nutzbaren Cookies.
-- users.contact_id bewusst ohne Fremdschlüssel: die Verknüpfung zu contacts folgt in Phase 13.
create table users (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  email text not null,
  email_norm text not null,
  password_hash text not null,
  contact_id uuid null,
  created_at timestamptz not null default now(),
  constraint users_email_norm_key unique (email_norm)
);

create table sessions (
  token_hash bytea primary key,
  user_id uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  expires_at timestamptz not null,
  absolute_expires_at timestamptz not null,
  remember boolean not null default false,
  check (expires_at <= absolute_expires_at)
);
create index sessions_user_id on sessions (user_id);
create index sessions_expires_at on sessions (expires_at);
