-- 0001: Grundgerüst. Entitäten-Schema folgt in Phase 9 (PgEngine).
create table meta (key text primary key, value text not null);
insert into meta (key, value) values ('schema_origin', 'join-v2');
