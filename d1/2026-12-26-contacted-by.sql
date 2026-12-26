-- Run once on a database made before 26 Dec 2026 15:00.
alter table leads add column contacted_by text;
create trigger if not exists leads_contacted_by after update of contacted_by on leads when old.contacted_by is not new.contacted_by begin
  insert into lead_history (lead_id, field, old, new) values (new.id, 'contacted_by', old.contacted_by, new.contacted_by);
end;
