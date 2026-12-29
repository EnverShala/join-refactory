-- 0008: change_log.parent, damit Anhangs-Änderungen im Feed als Task-Änderung erscheinen (Phase 12).
alter table change_log add column parent uuid;

create function log_attachment_change() returns trigger language plpgsql as $$
begin
  insert into change_log (entity, id, op, by, parent)
  values (
    'attachments',
    case when tg_op = 'DELETE' then old.id else new.id end,
    lower(left(tg_op, 1)),
    nullif(current_setting('join.by', true), ''),
    case when tg_op = 'DELETE' then old.task_id else new.task_id end
  );
  return null;
end
$$;

drop trigger attachments_log on attachments;
create trigger attachments_log after insert or update or delete on attachments for each row execute function log_attachment_change();
