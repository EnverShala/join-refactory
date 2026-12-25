-- 0003: Sicherheitsrelevante Invarianten aus src/data/schema.js als Defense-in-Depth.
-- replaceAll schreibt ohne eigene Validierung direkt in die Engine; ein fehlerhafter
-- oder umgangener Import- bzw. Server-Pfad darf trotzdem keine aktiven Inhalte
-- (SVG/HTML) ablegen. Verstöße melden 23514 und werden zu VALIDATION.

-- ATTACHMENT_TYPES und LIMITS.attachmentBytes (5 MiB)
alter table attachments add constraint attachments_type
  check (type in ('image/png', 'image/jpeg', 'image/webp', 'image/gif'));
alter table attachments add constraint attachments_size_max check (size <= 5242880);

-- LIMITS.orderKey und Zeichensatz von keyBetween; unter collate "C" sortieren
-- Nicht-ASCII-Zeichen sonst anders, als der Ordnungsschlüssel erwartet.
alter table columns add constraint columns_sort_key check (sort_key ~ '^[0-9A-Za-z]{1,64}$');
alter table tasks add constraint tasks_sort_key check (sort_key ~ '^[0-9A-Za-z]{1,64}$');

-- LABEL_COLORS
alter table labels add constraint labels_color
  check (color in ('cyan', 'teal', 'green', 'amber', 'orange', 'red', 'pink', 'violet', 'blue', 'slate'));
