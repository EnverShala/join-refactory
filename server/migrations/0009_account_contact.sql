-- 0009: Eigener Kontakt je Konto (Phase 13, D-01) und Import-Idempotenz (D-09)
-- Der Runner führt die Datei in einer Transaktion aus. Kein Abgleich mit vorhandenen
-- Kontakten per E-Mail: sonst könnte ein Konto einen fremden Kontakt übernehmen.

-- Verwaiste Werte entschärfen, bevor der Fremdschlüssel greift.
update users set contact_id = null
 where contact_id is not null and contact_id not in (select id from contacts);

-- Nachtrag: je Bestandskonto ein neuer Kontakt. missing wird zweimal referenziert
-- und deshalb materialisiert, beide Zugriffe sehen also dieselben neuen UUIDs.
with missing as (
  select id as user_id, gen_random_uuid() as contact_id, name, email from users where contact_id is null
), ins as (
  insert into contacts (id, name, email, phone, version, created_at, updated_at)
  select contact_id, name, email, '', 1,
         date_trunc('milliseconds', now()), date_trunc('milliseconds', now())
    from missing
)
update users u set contact_id = m.contact_id from missing m where u.id = m.user_id;

alter table users add constraint users_contact_fk
  foreign key (contact_id) references contacts (id) on delete set null;
create unique index users_contact_id_key on users (contact_id);

-- Bereits angewendete Importe (importId vom Client); Aufräumen nach created_at.
create table imports (
  id uuid primary key,
  user_id uuid not null references users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index imports_created_at on imports (created_at);
