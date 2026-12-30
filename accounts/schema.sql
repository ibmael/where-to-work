create table if not exists users (
  id bigint generated always as identity primary key,
  email text not null unique check (email = lower(email)),
  password text not null,
  created_at timestamptz not null default now()
);

-- Only a hash of the cookie is kept, so a copy of this table cannot sign anyone in.
create table if not exists sessions (
  token_hash text primary key,
  user_id bigint not null references users on delete cascade,
  expires_at timestamptz not null
);
create index if not exists sessions_user on sessions (user_id);

create table if not exists applications (
  user_id bigint not null references users on delete cascade,
  slug text not null,
  company text not null,
  source text not null,
  status text not null default 'Applied',
  sent_on date not null,
  replied_on date,
  follow_up_on date,
  primary key (user_id, slug)
);

create table if not exists attempts (
  key text primary key,
  count integer not null,
  since timestamptz not null default now()
);

-- Kept apart from users, so that reading an account never carries the file with it.
create table if not exists cvs (
  user_id bigint primary key references users on delete cascade,
  name text not null,
  data bytea not null check (octet_length(data) <= 3145728),
  updated_at timestamptz not null default now()
);

-- What a job tracker knows beyond a visitor's own record. `place` is the company on the map, when there is one.
alter table applications add column if not exists place text not null default '';
alter table applications add column if not exists email text not null default '';
alter table applications add column if not exists subject text not null default '';
alter table applications add column if not exists reply text not null default '';
alter table applications add column if not exists next_step text not null default '';

-- When the interview is.
alter table applications add column if not exists meets_at timestamptz;

-- The companies a visitor marked, the same on the site and in the phone app.
create table if not exists saved (
  user_id bigint not null references users on delete cascade,
  slug text not null,
  saved_at timestamptz not null default now(),
  primary key (user_id, slug)
);

-- The visitor's own work, written in their letters. Empty for someone who has none.
alter table users add column if not exists portfolio text not null default '';

-- Whether the address was shown to be theirs. Accounts from before codes were sent keep working.
alter table users add column if not exists proved boolean not null default true;

-- Which addresses a letter went to, and when the first one did. It outlives the application, so that nobody writes twice without knowing.
create table if not exists letters (
  user_id bigint not null references users on delete cascade,
  email text not null check (email = lower(email)),
  first_on date not null,
  kept_at timestamptz not null default now(),
  primary key (user_id, email)
);
insert into letters (user_id, email, first_on)
  select user_id, lower(email), min(sent_on) from applications where email <> '' and source ilike '%email%' group by 1, 2
  on conflict do nothing;
