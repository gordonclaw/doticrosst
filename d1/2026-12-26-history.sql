-- Run once on the live database (d1/schema.sql already has these for a new one).
alter table leads add column contacted_on text;
alter table leads add column checked_on text;
alter table leads add column monthly real;
alter table leads add column instagram text;
alter table leads add column facebook text;
alter table leads add column tiktok text;
-- Machine-found booking names are worked out again by npm run score; nobody had typed one in yet.
update leads set booking = null, score = null where updated_at = created_at and site is not null and booking <> 'Fresha listing' and platform is not 'no own website';
update leads set booking = 'Fresha' where booking = 'Fresha listing';
update leads set booking = upper(substr(booking, 1, 1)) || substr(booking, 2) where booking is not null;
-- Audit trail: the database itself writes a row for every change, whoever or whatever makes it.
create table if not exists lead_history (
  id      integer primary key autoincrement,
  lead_id integer not null references leads (id),
  at      text not null default (datetime('now')),   -- UTC
  field   text not null,
  old     text,
  new     text
);
create index if not exists lead_history_lead on lead_history (lead_id, id);
create trigger if not exists leads_added after insert on leads begin
  insert into lead_history (lead_id, field, new) values (new.id, 'added', new.source);
end;
create trigger if not exists leads_stage after update of stage on leads when old.stage is not new.stage begin
  insert into lead_history (lead_id, field, old, new) values (new.id, 'stage', old.stage, new.stage);
end;
create trigger if not exists leads_contacted_on after update of contacted_on on leads when old.contacted_on is not new.contacted_on begin
  insert into lead_history (lead_id, field, old, new) values (new.id, 'contacted_on', old.contacted_on, new.contacted_on);
end;
create trigger if not exists leads_price after update of price on leads when old.price is not new.price begin
  insert into lead_history (lead_id, field, old, new) values (new.id, 'price', old.price, new.price);
end;
create trigger if not exists leads_monthly after update of monthly on leads when old.monthly is not new.monthly begin
  insert into lead_history (lead_id, field, old, new) values (new.id, 'monthly', old.monthly, new.monthly);
end;
create trigger if not exists leads_follow_up after update of follow_up on leads when old.follow_up is not new.follow_up begin
  insert into lead_history (lead_id, field, old, new) values (new.id, 'follow_up', old.follow_up, new.follow_up);
end;
create trigger if not exists leads_notes after update of notes on leads when old.notes is not new.notes begin
  insert into lead_history (lead_id, field, old, new) values (new.id, 'notes', old.notes, new.notes);
end;
create trigger if not exists leads_business after update of business on leads when old.business is not new.business begin
  insert into lead_history (lead_id, field, old, new) values (new.id, 'business', old.business, new.business);
end;
create trigger if not exists leads_website after update of website on leads when old.website is not new.website begin
  insert into lead_history (lead_id, field, old, new) values (new.id, 'website', old.website, new.website);
end;
create trigger if not exists leads_contact after update of contact on leads when old.contact is not new.contact begin
  insert into lead_history (lead_id, field, old, new) values (new.id, 'contact', old.contact, new.contact);
end;
create trigger if not exists leads_phone after update of phone on leads when old.phone is not new.phone begin
  insert into lead_history (lead_id, field, old, new) values (new.id, 'phone', old.phone, new.phone);
end;
create trigger if not exists leads_instagram after update of instagram on leads when old.instagram is not new.instagram begin
  insert into lead_history (lead_id, field, old, new) values (new.id, 'instagram', old.instagram, new.instagram);
end;
create trigger if not exists leads_facebook after update of facebook on leads when old.facebook is not new.facebook begin
  insert into lead_history (lead_id, field, old, new) values (new.id, 'facebook', old.facebook, new.facebook);
end;
create trigger if not exists leads_tiktok after update of tiktok on leads when old.tiktok is not new.tiktok begin
  insert into lead_history (lead_id, field, old, new) values (new.id, 'tiktok', old.tiktok, new.tiktok);
end;
create trigger if not exists leads_email after update of email on leads when old.email is not new.email begin
  insert into lead_history (lead_id, field, old, new) values (new.id, 'email', old.email, new.email);
end;
create trigger if not exists leads_city after update of city on leads when old.city is not new.city begin
  insert into lead_history (lead_id, field, old, new) values (new.id, 'city', old.city, new.city);
end;
create trigger if not exists leads_booking after update of booking on leads when old.booking is not new.booking begin
  insert into lead_history (lead_id, field, old, new) values (new.id, 'booking', old.booking, new.booking);
end;
create trigger if not exists leads_score after update of score on leads when old.score is not new.score begin
  insert into lead_history (lead_id, field, old, new) values (new.id, 'score', old.score, new.score);
end;
insert into lead_history (lead_id, at, field, new) select id, created_at, 'added', source from leads;
