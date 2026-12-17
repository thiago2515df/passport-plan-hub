create table if not exists public.seller_signup_limits (
  email_hash text not null,
  requested_at timestamptz not null default statement_timestamp()
);
alter table public.seller_signup_limits enable row level security;
revoke all on table public.seller_signup_limits from public, anon, authenticated;
grant select, insert, delete on table public.seller_signup_limits to service_role;
create index if not exists seller_signup_limits_requested_at_idx on public.seller_signup_limits(requested_at);

create or replace function public.consume_seller_signup_slot(_email text)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  current_at timestamptz := statement_timestamp();
  fingerprint text := encode(sha256(convert_to(lower(trim(_email)), 'UTF8')), 'hex');
begin
  if _email is null or length(_email) > 200 then return false; end if;
  perform pg_advisory_xact_lock(692435071);
  delete from public.seller_signup_limits where requested_at <= current_at - interval '1 hour';
  if (select count(*) from public.seller_signup_limits) >= 20
     or (select count(*) from public.seller_signup_limits where email_hash=fingerprint) >= 3 then
    return false;
  end if;
  insert into public.seller_signup_limits(email_hash,requested_at) values (fingerprint,current_at);
  return true;
end;
$$;
revoke execute on function public.consume_seller_signup_slot(text) from public, anon, authenticated;
grant execute on function public.consume_seller_signup_slot(text) to service_role;
