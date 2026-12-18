create table if not exists setting(key text primary key, value text not null default '');
insert into setting values('film_cap','5'),('fee_programming','500'),('fee_film','1000'),('pay_programming',''),('pay_film',''),('tg_programming',''),('tg_film','') on conflict do nothing;
create table if not exists registration(id uuid primary key default gen_random_uuid(), track text not null, kind text not null, status text not null default 'Pending Review', team_name text, verification_link text not null, access_code_hash text not null, created_at timestamptz default now(), reviewed_at timestamptz, reviewed_by text);
create unique index if not exists u_link on registration(lower(verification_link)); -- links are never reusable, even if rejected
create table if not exists prog_group(id uuid primary key default gen_random_uuid(), name text not null, active boolean default true, created_at timestamptz default now());
create unique index if not exists u_gname on prog_group(lower(name)) where active;
create table if not exists member(id uuid primary key default gen_random_uuid(), registration_id uuid not null references registration on delete cascade, group_id uuid references prog_group, full_name text not null, phone text not null, email text, github text, skillset text[], active boolean default true);
-- "active" is false for rejected/cancelled registrations, so partial indexes free their email/phone/GitHub (a cross-table partial index is impossible in Postgres)
create unique index if not exists u_email on member(lower(email)) where active and email is not null;
create unique index if not exists u_gh on member(lower(github)) where active and github is not null;
create unique index if not exists u_phone on member(phone) where active and email is not null; -- programming only (film members have no email)
create table if not exists group_request(id uuid primary key default gen_random_uuid(), from_registration uuid not null references registration, to_registration uuid references registration, to_group uuid references prog_group, proposed_group_name text, status text not null default 'Pending', created_at timestamptz default now(), answered_at timestamptz);
create index if not exists i_gr on group_request(status, from_registration);
create table if not exists audit_log(id uuid primary key default gen_random_uuid(), actor text, action text, target text, created_at timestamptz default now());
