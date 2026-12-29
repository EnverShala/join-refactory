-- 0010: Härtung (Phase 14): imports-PK je Nutzer (13-IN-07), Kontaktnamen nach UTF-16 kürzen (13-IN-04),
-- Boden des Änderungsprotokolls (D-15). Der Runner führt die Datei in einer Transaktion aus.

-- 13-IN-07: Die importId kommt vom Client. Mit dem Schlüssel (user_id, id) kann kein Konto
-- den Import eines anderen vorwegnehmen.
alter table imports drop constraint imports_pkey;
alter table imports add primary key (user_id, id);

-- 13-IN-04: LIMITS.contactName (80) zählt wie JavaScript in UTF-16-Einheiten. char_length zählt
-- Codepoints; jedes Zeichen oberhalb der BMP (ascii > 65535) belegt in UTF-16 zwei Einheiten.
create function pg_temp.utf16_length(s text) returns integer language sql immutable as $$
  select char_length(s) + (select count(*)::int from regexp_matches(s, '[\U00010000-\U0010FFFF]', 'g'))
$$;

-- Längster Anfang von s mit höchstens max UTF-16-Einheiten; ganze Zeichen, also nie ein halbes Surrogatpaar.
create function pg_temp.utf16_left(s text, max integer) returns text language plpgsql immutable as $$
declare
  units integer := 0;
  chars integer := 0;
begin
  while chars < char_length(s) loop
    units := units + case when ascii(substr(s, chars + 1, 1)) > 65535 then 2 else 1 end;
    exit when units > max;
    chars := chars + 1;
  end loop;
  return left(s, chars);
end
$$;

-- Nur zu lange Namen; version + 1 und der change_log-Trigger machen die Änderung für offene Clients sichtbar.
-- Leerraum am Ende fällt weg, weil die Namensprüfung in src/data/schema.js ihn ohnehin abschneidet.
update contacts
   set name = regexp_replace(pg_temp.utf16_left(name, 80), '\s+$', ''),
       version = version + 1,
       updated_at = date_trunc('milliseconds', now())
 where pg_temp.utf16_length(name) > 80;

-- D-15: höchstes gelöschtes seq; Cursor = coalesce(max(seq), floor). Genau eine Zeile.
create table change_log_floor (
  id boolean primary key default true check (id),
  seq bigint not null default 0
);
insert into change_log_floor default values;
