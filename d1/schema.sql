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
  score      integer,                  -- tiredness, from tools/find-tired.mjs
  booking    text,                     -- booking system they use now: a chance to offer apptmint
  why        text,
  contact    text,
  email      text,
  phone      text,
  stage      text not null default 'New' check (stage in ('New', 'Contacted', 'Estimate sent', 'Won', 'Lost')),
  price      real,
  follow_up  text,                     -- YYYY-MM-DD
  notes      text not null default '',
  source     text not null default 'Added by hand',
  created_at text not null default (datetime('now')),
  updated_at text not null default (datetime('now'))
);
