-- 0007: Undo-Token sind einmalig (Review WR-01). Beim Einlösen wird used_at gesetzt, Snapshot und
-- Bytes werden verworfen. Der Eintrag bleibt bis zum TTL-Ablauf stehen, damit ein zweiter Aufruf
-- CONFLICT exists statt NOT_FOUND liefert.
alter table undo_log add column used_at timestamptz;
