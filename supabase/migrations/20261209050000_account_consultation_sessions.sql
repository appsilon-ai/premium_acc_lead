create table if not exists public.account_consultation_sessions (
  id uuid primary key default gen_random_uuid(),
  contact_hash text not null,
  ip_hash text not null,
  lead_submission_key text not null unique,
  lead_id text,
  status text not null default 'lead_pending'
    check (status in ('lead_pending', 'active', 'handoff', 'lead_failed', 'blocked')),
  question_count smallint not null default 0
    check (question_count between 0 and 8),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists account_consultation_sessions_contact_idx
  on public.account_consultation_sessions (contact_hash, created_at desc);

create index if not exists account_consultation_sessions_ip_idx
  on public.account_consultation_sessions (ip_hash, created_at desc);

alter table public.account_consultation_sessions enable row level security;
revoke all on public.account_consultation_sessions from public, anon, authenticated;
grant all on public.account_consultation_sessions to service_role;

create or replace function public.consume_account_consultation_question(
  p_session_id uuid,
  p_ip_hash text
)
returns table (
  allowed boolean,
  question_count integer,
  remaining integer,
  session_status text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  current_row public.account_consultation_sessions%rowtype;
begin
  update public.account_consultation_sessions
     set question_count = question_count + 1,
         updated_at = now()
   where id = p_session_id
     and ip_hash = p_ip_hash
     and status = 'active'
     and expires_at > now()
     and question_count < 8
  returning * into current_row;

  if found then
    return query select true,
      current_row.question_count::integer,
      (8 - current_row.question_count)::integer,
      current_row.status;
    return;
  end if;

  select * into current_row
    from public.account_consultation_sessions
   where id = p_session_id
     and ip_hash = p_ip_hash
   for update;

  if not found then
    return query select false, 0, 0, 'invalid'::text;
    return;
  end if;

  if current_row.question_count >= 8 and current_row.status = 'active' then
    update public.account_consultation_sessions
       set status = 'handoff', updated_at = now()
     where id = current_row.id;
    current_row.status := 'handoff';
  end if;

  return query select false,
    current_row.question_count::integer,
    greatest(0, 8 - current_row.question_count)::integer,
    current_row.status;
end;
$$;

revoke all on function public.consume_account_consultation_question(uuid, text)
  from public, anon, authenticated;
grant execute on function public.consume_account_consultation_question(uuid, text)
  to service_role;
