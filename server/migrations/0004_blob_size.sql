-- 0004: Blob-Bytes an LIMITS.attachmentBytes (5 MiB) binden (Defense-in-Depth).
-- attachments_size_max aus 0003 prüft nur die deklarierte Spalte size; die Bytes in
-- attachment_blobs.data waren unbegrenzt. Gleichheit von size und Bytes prüft die
-- Engine (über zwei Tabellen ginge es nur per Trigger). Verstöße melden 23514 und
-- werden zu VALIDATION.
alter table attachment_blobs add constraint attachment_blobs_size_max
  check (octet_length(data) <= 5242880);
