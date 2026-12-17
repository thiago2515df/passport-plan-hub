-- Maintain proposal retention independently of page traffic when scheduled.
alter table public.proposals add column if not exists retention_archived_at timestamptz;

create or replace function public.maintain_proposal_retention(_code text default null)
returns void
language plpgsql
set search_path = ''
as $$
declare
  checked_at timestamptz := statement_timestamp();
  candidate record;
begin
  -- Use the creation timestamp even if the draft was sent later.
  update public.proposals as p
     set status = 'archived', retention_archived_at = checked_at
   where p.status in ('created', 'awaiting')
     and p.created_at <= checked_at - interval '24 hours'
     and (_code is null or p.code = _code);

  -- Give existing archives and cancellations a full window on first adoption.
  update public.proposals as p
     set retention_archived_at = checked_at
   where p.status in ('archived', 'cancelled')
     and p.retention_archived_at is null
     and (_code is null or p.code = _code);

  -- Serialize each purge with status changes; both deletes share a transaction.
  for candidate in
    select p.code from public.proposals as p
     where p.status in ('archived', 'cancelled')
       and p.retention_archived_at <= checked_at - interval '120 hours'
       and (_code is null or p.code = _code)
     order by p.code
     for update
  loop
    delete from public.proposal_acceptances as a where a.code = candidate.code;
    delete from public.proposals as p where p.code = candidate.code
      and p.status in ('archived', 'cancelled')
      and p.retention_archived_at <= checked_at - interval '120 hours';
  end loop;
end;
$$;
revoke execute on function public.maintain_proposal_retention(text) from public, anon, authenticated;
grant execute on function public.maintain_proposal_retention(text) to service_role;

-- A new archive should not inherit the expiry of a previous archive.
create or replace function public.reset_proposal_archive_clock()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status not in ('archived', 'cancelled') then
    new.retention_archived_at := null;
  elsif old.status not in ('archived', 'cancelled') and new.retention_archived_at is null then
    new.retention_archived_at := statement_timestamp();
  end if;
  return new;
end;
$$;
drop trigger if exists proposals_reset_archive_clock on public.proposals;
create trigger proposals_reset_archive_clock
before update of status on public.proposals
for each row execute function public.reset_proposal_archive_clock();
