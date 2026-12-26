-- Run once on a database made before 26 Dec 2026 22:00.
-- legal: Limited company, Probably limited, Sole trader or empty (src/crm.js checks it). company: the name and number at Companies House.
alter table leads add column legal text;
alter table leads add column company text;
create trigger if not exists leads_legal after update of legal on leads when old.legal is not new.legal begin
  insert into lead_history (lead_id, field, old, new) values (new.id, 'legal', old.legal, new.legal);
end;
create trigger if not exists leads_company after update of company on leads when old.company is not new.company begin
  insert into lead_history (lead_id, field, old, new) values (new.id, 'company', old.company, new.company);
end;
