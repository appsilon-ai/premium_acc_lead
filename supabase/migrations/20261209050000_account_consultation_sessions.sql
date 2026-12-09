create table if not exists public.account_consultation_sessions (
  id uuid primary key default gen_random_uuid(),
  contact_hash text not null,
  phone_hash text not null,
  email_domain_hash text not null,
  ip_hash text not null,
  lead_submission_key text not null unique,
  lead_id text,
  status text not null default 'lead_pending'
    check (status in ('lead_pending', 'active', 'handoff', 'lead_failed', 'blocked')),
  question_count smallint not null default 0
    check (question_count between 0 and 8),
  request_count smallint not null default 0
    check (request_count between 0 and 12),
  question_in_flight boolean not null default false,
  question_started_at timestamptz,
  expires_at timestamptz not null default (now() + interval '24 hours'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists account_consultation_sessions_contact_idx
  on public.account_consultation_sessions (contact_hash, created_at desc);

create index if not exists account_consultation_sessions_ip_idx
  on public.account_consultation_sessions (ip_hash, created_at desc);

create index if not exists account_consultation_sessions_phone_idx
  on public.account_consultation_sessions (phone_hash, created_at desc);

create index if not exists account_consultation_sessions_domain_idx
  on public.account_consultation_sessions (email_domain_hash, created_at desc);

create unique index if not exists account_consultation_sessions_live_contact_uidx
  on public.account_consultation_sessions (contact_hash)
  where status in ('lead_pending', 'active', 'handoff', 'lead_failed');

alter table public.account_consultation_sessions enable row level security;
revoke all on public.account_consultation_sessions from public, anon, authenticated;
grant all on public.account_consultation_sessions to service_role;

create or replace function public.start_account_consultation_session(
  p_session_id uuid,
  p_contact_hash text,
  p_phone_hash text,
  p_email_domain_hash text,
  p_ip_hash text,
  p_submission_key text,
  p_existing_session_id uuid default null
)
returns table (
  out_session_id uuid,
  out_question_count integer,
  out_status text,
  out_lead_id text,
  out_created boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.account_consultation_sessions%rowtype;
  v_ip_count integer;
  v_contact_count integer;
  v_phone_count integer;
  v_global_count integer;
begin
  perform pg_advisory_xact_lock(hashtextextended('account-consultation-global-start', 0));
  perform pg_advisory_xact_lock(hashtextextended(p_ip_hash, 0));
  perform pg_advisory_xact_lock(hashtextextended(p_contact_hash, 0));
  perform pg_advisory_xact_lock(hashtextextended(p_phone_hash, 0));

  update public.account_consultation_sessions as s
     set status = 'blocked', updated_at = now()
   where s.contact_hash = p_contact_hash
     and s.expires_at <= now()
     and s.status in ('lead_pending', 'active', 'handoff', 'lead_failed');

  select s.* into v_row
    from public.account_consultation_sessions as s
   where s.contact_hash = p_contact_hash
     and s.expires_at > now()
     and s.status in ('lead_pending', 'active', 'handoff', 'lead_failed')
   order by s.created_at desc
   limit 1
   for update;

  if found then
    if p_existing_session_id is distinct from v_row.id then
      return query select null::uuid,
        v_row.question_count::integer,
        'contact_in_use'::text,
        null::text,
        false;
      return;
    end if;
    return query select v_row.id, v_row.question_count::integer, v_row.status, v_row.lead_id, false;
    return;
  end if;

  select count(*)::integer into v_ip_count
    from public.account_consultation_sessions as s
   where s.ip_hash = p_ip_hash and s.created_at >= now() - interval '24 hours';
  select count(*)::integer into v_contact_count
    from public.account_consultation_sessions as s
   where s.contact_hash = p_contact_hash and s.created_at >= now() - interval '24 hours';
  select count(*)::integer into v_phone_count
    from public.account_consultation_sessions as s
   where s.phone_hash = p_phone_hash and s.created_at >= now() - interval '24 hours';
  select count(*)::integer into v_global_count
    from public.account_consultation_sessions as s
   where s.created_at >= now() - interval '24 hours'
     and s.status <> 'blocked';
  if v_ip_count >= 5 or v_contact_count >= 2 or v_phone_count >= 2 or v_global_count >= 100 then
    return query select null::uuid, 0, 'rate_limited'::text, null::text, false;
    return;
  end if;

  insert into public.account_consultation_sessions (
    id, contact_hash, phone_hash, email_domain_hash, ip_hash, lead_submission_key
  ) values (
    p_session_id, p_contact_hash, p_phone_hash, p_email_domain_hash, p_ip_hash, p_submission_key
  )
  returning * into v_row;

  return query select v_row.id, v_row.question_count::integer, v_row.status, v_row.lead_id, true;
end;
$$;

create or replace function public.consume_account_consultation_question(
  p_session_id uuid
)
returns table (
  out_allowed boolean,
  out_question_count integer,
  out_remaining integer,
  out_session_status text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  current_row public.account_consultation_sessions%rowtype;
begin
  update public.account_consultation_sessions as s
     set question_count = greatest(0, s.question_count - 1),
         question_in_flight = false,
         question_started_at = null,
         updated_at = now()
   where s.id = p_session_id
     and s.status = 'active'
     and s.question_in_flight = true
     and (s.question_started_at is null or s.question_started_at < now() - interval '60 seconds');

  update public.account_consultation_sessions
     set question_count = question_count + 1,
         request_count = request_count + 1,
         question_in_flight = true,
         question_started_at = now(),
         updated_at = now()
   where id = p_session_id
     and status = 'active'
     and expires_at > now()
     and question_count < 8
     and request_count < 12
     and question_in_flight = false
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
   for update;

  if not found then
    return query select false, 0, 0, 'invalid'::text;
    return;
  end if;

  if current_row.expires_at <= now() then
    return query select false,
      current_row.question_count::integer,
      greatest(0, 8 - current_row.question_count)::integer,
      'invalid'::text;
    return;
  end if;

  if current_row.question_in_flight then
    return query select false,
      current_row.question_count::integer,
      greatest(0, 8 - current_row.question_count)::integer,
      'busy'::text;
    return;
  end if;

  if current_row.request_count >= 12 and current_row.question_count < 8 then
    return query select false,
      current_row.question_count::integer,
      greatest(0, 8 - current_row.question_count)::integer,
      'rate_limited'::text;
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

create or replace function public.finalize_account_consultation_question(p_session_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.account_consultation_sessions as s
     set question_in_flight = false,
         question_started_at = null,
         updated_at = now()
   where s.id = p_session_id
     and s.expires_at > now()
     and s.status = 'active'
     and s.question_in_flight = true;
$$;

create or replace function public.refund_account_consultation_question(p_session_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.account_consultation_sessions as s
     set question_count = greatest(0, s.question_count - 1),
         question_in_flight = false,
         question_started_at = null,
         updated_at = now()
   where s.id = p_session_id
     and s.expires_at > now()
     and s.question_count > 0
     and s.status = 'active'
     and s.question_in_flight = true;
$$;

revoke all on function public.start_account_consultation_session(uuid, text, text, text, text, text, uuid)
  from public, anon, authenticated;
grant execute on function public.start_account_consultation_session(uuid, text, text, text, text, text, uuid)
  to service_role;
revoke all on function public.consume_account_consultation_question(uuid)
  from public, anon, authenticated;
grant execute on function public.consume_account_consultation_question(uuid)
  to service_role;
revoke all on function public.finalize_account_consultation_question(uuid)
  from public, anon, authenticated;
grant execute on function public.finalize_account_consultation_question(uuid)
  to service_role;
revoke all on function public.refund_account_consultation_question(uuid)
  from public, anon, authenticated;
grant execute on function public.refund_account_consultation_question(uuid)
  to service_role;
