-- 0002: Entitäten, change_log, Trigger (Phase 9)
-- meta.value wird jsonb, schema_origin bleibt der JSON-String "join-v2".
alter table meta alter column value type jsonb using to_jsonb(value);

create table columns (
  id uuid primary key,
  title text not null,
  sort_key text collate "C" not null,
  is_done boolean not null default false,
  wip_limit integer check (wip_limit between 1 and 99),
  version integer not null check (version >= 1),
  created_at timestamptz not null,
  updated_at timestamptz not null
);
create index columns_sort on columns (sort_key, id);
-- Höchstens eine Erledigt-Spalte, geprüft erst beim Commit. Bewusst eine
-- deferrable Exclusion-Constraint statt eines partiellen Indexes: setDoneColumn
-- schreibt die Spalten einzeln und kennt Zwischenzustände mit zwei Erledigt-Spalten.
alter table columns add constraint columns_one_done exclude (is_done with =) where (is_done) deferrable initially deferred;

create table labels (
  id uuid primary key,
  name text not null,
  color text not null,
  version integer not null check (version >= 1),
  created_at timestamptz not null,
  updated_at timestamptz not null
);

create table contacts (
  id uuid primary key,
  name text not null,
  email text not null default '',
  phone text not null default '',
  version integer not null check (version >= 1),
  created_at timestamptz not null,
  updated_at timestamptz not null
);

create table tasks (
  id uuid primary key,
  title text not null,
  description text not null default '',
  column_id uuid not null references columns (id),
  sort_key text collate "C" not null,
  priority text not null check (priority in ('urgent', 'medium', 'low')),
  due_date date,
  archived boolean not null default false,
  label_ids uuid[] not null default '{}',
  assignee_ids uuid[] not null default '{}',
  subtasks jsonb not null default '[]',
  version integer not null check (version >= 1),
  created_at timestamptz not null,
  updated_at timestamptz not null
);
-- Absichtlich ohne Eindeutigkeit auf (column_id, sort_key): gleiche Schlüssel werden neu nummeriert.
create index tasks_column_sort on tasks (column_id, sort_key, id);

create table attachments (
  id uuid primary key,
  task_id uuid not null references tasks (id) on delete cascade,
  name text not null,
  type text not null,
  size integer not null check (size >= 0),
  version integer not null check (version >= 1),
  created_at timestamptz not null,
  updated_at timestamptz not null
);
create index attachments_task on attachments (task_id, id);

create table attachment_blobs (
  attachment_id uuid primary key references attachments (id) on delete cascade,
  data bytea not null
);

-- Änderungsprotokoll ohne Inhalte (Datensparsamkeit).
create table change_log (
  seq bigserial primary key,
  entity text not null,
  id uuid not null,
  op char(1) not null check (op in ('i', 'u', 'd')),
  by text,
  at timestamptz not null default now()
);

create function log_change() returns trigger language plpgsql as $$
begin
  insert into change_log (entity, id, op, by)
  values (
    tg_table_name,
    case when tg_op = 'DELETE' then old.id else new.id end,
    lower(left(tg_op, 1)),
    nullif(current_setting('join.by', true), '')
  );
  return null;
end
$$;

create trigger columns_log after insert or update or delete on columns for each row execute function log_change();
create trigger labels_log after insert or update or delete on labels for each row execute function log_change();
create trigger contacts_log after insert or update or delete on contacts for each row execute function log_change();
create trigger tasks_log after insert or update or delete on tasks for each row execute function log_change();
create trigger attachments_log after insert or update or delete on attachments for each row execute function log_change();
