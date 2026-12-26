-- Run once on a database made before 26 Dec 2026 17:00.
alter table leads add column shops integer;
create trigger if not exists leads_shops after update of shops on leads when old.shops is not new.shops begin
  insert into lead_history (lead_id, field, old, new) values (new.id, 'shops', old.shops, new.shops);
end;
-- How many Google lookups were made each month, so the free allowance is never passed. No Google data is kept.
create table if not exists google_lookups (month text primary key, n integer not null);
-- Branches counted on OpenStreetMap, 26 Dec 2026.
update leads set shops = 7 where business = 'Boombarbers';
update leads set shops = 6 where business = 'Medusa';
update leads set shops = 5 where business = 'Rainbow Room International';
update leads set shops = 4 where business = 'Charlie Miller';
update leads set shops = 3 where business = 'Cheynes';
update leads set shops = 2 where business in ('Brazen', 'Neil Maclean', 'Veen Barbers');
