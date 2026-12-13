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
