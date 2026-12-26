-- Enquiries from the contact and scoping forms (13 Dec 2026). Read with:
-- npx wrangler d1 execute doticrosst --remote --command "select * from enquiries order by id desc"
create table if not exists enquiries (
  id         integer primary key autoincrement,
  form       text not null,
  name       text,
  email      text,
  fields     text not null,            -- every answer, as JSON
  created_at text not null default (datetime('now'))
);
-- The CRM at /crm/ (26 Dec 2026): every business we might rebuild, found by us or sent in through the website.
create table if not exists leads (
  id         integer primary key autoincrement,
  site       text unique,              -- hostname without www; null when they gave no website
  business   text not null,
  city       text,
  website    text,
  platform   text,
  score      integer,                  -- 0 not working, 1 poor or old, 10 current (tools/check-site.mjs); null = not known
  booking    text,                     -- booking system they use now: a chance to offer apptmint
  why        text,
  contact    text,
  email      text,
  phone      text,
  instagram  text,
  facebook   text,
  tiktok     text,
  stage      text not null default 'New', -- one of STAGES in src/crm.js, which checks it
  price      real,                     -- upfront fee
  monthly    real,                     -- monthly fee
  follow_up  text,                     -- YYYY-MM-DD
  contacted_on text,                   -- YYYY-MM-DD, the day we first got in touch
  contacted_by text,                   -- Phone, Email, Visit and so on
  shops      integer,                  -- places of business, when we know
  legal      text,                     -- Limited company, Probably limited, Sole trader; empty = not known
  company    text,                     -- name and number at Companies House
  address    text,                     -- the main shop, for posting letters
  domain     text,                     -- for a site that does not work: 'lapsed', or the day its registration ends
  checked_on text,                     -- when the score was last worked out
  notes      text not null default '',
  source     text not null default 'Added by hand',
  created_at text not null default (datetime('now')),
  updated_at text not null default (datetime('now'))
);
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
create trigger if not exists leads_contacted_by after update of contacted_by on leads when old.contacted_by is not new.contacted_by begin
  insert into lead_history (lead_id, field, old, new) values (new.id, 'contacted_by', old.contacted_by, new.contacted_by);
end;
create trigger if not exists leads_shops after update of shops on leads when old.shops is not new.shops begin
  insert into lead_history (lead_id, field, old, new) values (new.id, 'shops', old.shops, new.shops);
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
-- How many Google lookups were made each month, so the free allowance is never passed. No Google data is kept.
create table if not exists google_lookups (month text primary key, n integer not null);
create trigger if not exists leads_legal after update of legal on leads when old.legal is not new.legal begin
  insert into lead_history (lead_id, field, old, new) values (new.id, 'legal', old.legal, new.legal);
end;
create trigger if not exists leads_company after update of company on leads when old.company is not new.company begin
  insert into lead_history (lead_id, field, old, new) values (new.id, 'company', old.company, new.company);
end;
create trigger if not exists leads_address after update of address on leads when old.address is not new.address begin
  insert into lead_history (lead_id, field, old, new) values (new.id, 'address', old.address, new.address);
end;
