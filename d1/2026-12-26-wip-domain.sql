-- Run once on a database made before 26 Dec 2026 16:00.
-- The old stage column only allowed five stages. src/crm.js checks the stage, so the new column has no list of its own.
alter table leads add column domain text;
drop trigger if exists leads_stage;
alter table leads add column stage_new text not null default 'New';
update leads set stage_new = stage;
alter table leads drop column stage;
alter table leads rename column stage_new to stage;
create trigger if not exists leads_stage after update of stage on leads when old.stage is not new.stage begin
  insert into lead_history (lead_id, field, old, new) values (new.id, 'stage', old.stage, new.stage);
end;
