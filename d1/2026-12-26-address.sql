-- Run once on a database made before 26 Dec 2026 23:00. The main shop, for posting letters.
alter table leads add column address text;
create trigger if not exists leads_address after update of address on leads when old.address is not new.address begin
  insert into lead_history (lead_id, field, old, new) values (new.id, 'address', old.address, new.address);
end;
