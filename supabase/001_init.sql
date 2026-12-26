-- Mawzoon: run once in Supabase > SQL Editor. Safe to run again.
-- The tables hold random codes and sealed text only. Nobody can touch them directly: every read and write goes through the functions below.
create table if not exists public.mawzoon_doctor (id int primary key default 1 check (id = 1), salt text not null, auth bytea not null);
create table if not exists public.mawzoon_patient (
  code text primary key check (code ~ '^[A-Za-z0-9_-]{22}$'),
  meta text not null check (length(meta) < 4000), plan text not null check (length(plan) < 8000), log text check (length(log) < 200000),
  rev int not null default 0, at timestamptz not null default clock_timestamp());
create index if not exists mawzoon_patient_at on public.mawzoon_patient (at);
alter table public.mawzoon_doctor enable row level security;
alter table public.mawzoon_patient enable row level security;
revoke all on public.mawzoon_doctor, public.mawzoon_patient from public, anon, authenticated;

create or replace function public.mawzoon_check(p_auth text) returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.mawzoon_doctor where auth = pg_catalog.sha256(pg_catalog.convert_to(p_auth, 'UTF8'))) then raise exception 'wrong passphrase'; end if;
end $$;
-- patient: only with the full code from the barcode, only their own row, and never the doctor's plan
create or replace function public.mawzoon_pt_get(p_code text) returns json language sql stable security definer set search_path = '' as $$
  select pg_catalog.json_build_object('plan', plan, 'log', log, 'rev', rev) from public.mawzoon_patient where code = p_code $$;
create or replace function public.mawzoon_pt_put(p_code text, p_log text, p_rev int) returns json language plpgsql security definer set search_path = '' as $$
declare r int;
begin
  update public.mawzoon_patient set log = p_log, rev = rev + 1, at = pg_catalog.clock_timestamp() where code = p_code and rev = p_rev returning rev into r;
  if found then return pg_catalog.json_build_object('ok', true, 'rev', r); end if;
  select rev into r from public.mawzoon_patient where code = p_code;
  if not found then raise exception 'unknown code'; end if;
  return pg_catalog.json_build_object('ok', false, 'rev', r);
end $$;
-- the keepalive job's one question: it touches a table so the free project is not paused, and tells nobody anything
create or replace function public.mawzoon_ping() returns int language sql stable security definer set search_path = '' as $$ select 1 from public.mawzoon_doctor limit 1 $$;
-- doctor
create or replace function public.mawzoon_doc_salt() returns text language sql stable security definer set search_path = '' as $$ select salt from public.mawzoon_doctor $$;
create or replace function public.mawzoon_doc_init(p_salt text, p_auth text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.mawzoon_doctor) then raise exception 'already set'; end if;
  insert into public.mawzoon_doctor (salt, auth) values (p_salt, pg_catalog.sha256(pg_catalog.convert_to(p_auth, 'UTF8'))); return true;
end $$;
create or replace function public.mawzoon_doc_list(p_auth text, p_since timestamptz) returns json language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.mawzoon_check(p_auth);
  return (select pg_catalog.json_build_object('now', pg_catalog.max(p.at), 'rows', coalesce(pg_catalog.json_agg(p), '[]'::json)) from public.mawzoon_patient p where p_since is null or p.at > p_since);
end $$;
create or replace function public.mawzoon_doc_put(p_auth text, p_code text, p_meta text, p_plan text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform public.mawzoon_check(p_auth);
  insert into public.mawzoon_patient (code, meta, plan) values (p_code, p_meta, p_plan)
  on conflict (code) do update set meta = excluded.meta, plan = excluded.plan, at = pg_catalog.clock_timestamp(); return true;
end $$;
create or replace function public.mawzoon_doc_del(p_auth text, p_code text) returns boolean language plpgsql security definer set search_path = '' as $$
begin perform public.mawzoon_check(p_auth); delete from public.mawzoon_patient where code = p_code; return true; end $$;
create or replace function public.mawzoon_doc_restore(p_auth text, p_rows json) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform public.mawzoon_check(p_auth);
  insert into public.mawzoon_patient (code, meta, plan, log, rev) select x.code, x.meta, x.plan, x.log, coalesce(x.rev, 0) from pg_catalog.json_to_recordset(p_rows) as x(code text, meta text, plan text, log text, rev int)
  on conflict (code) do nothing; return true;
end $$;
revoke all on function public.mawzoon_check(text) from public, anon, authenticated;
grant execute on function public.mawzoon_ping() to anon;
revoke all on function public.mawzoon_pt_get(text), public.mawzoon_pt_put(text, text, int), public.mawzoon_doc_salt(), public.mawzoon_doc_init(text, text), public.mawzoon_doc_list(text, timestamptz), public.mawzoon_doc_put(text, text, text, text), public.mawzoon_doc_del(text, text), public.mawzoon_doc_restore(text, json) from public, authenticated;
grant execute on function public.mawzoon_pt_get(text), public.mawzoon_pt_put(text, text, int), public.mawzoon_doc_salt(), public.mawzoon_doc_init(text, text), public.mawzoon_doc_list(text, timestamptz), public.mawzoon_doc_put(text, text, text, text), public.mawzoon_doc_del(text, text), public.mawzoon_doc_restore(text, json) to anon;
