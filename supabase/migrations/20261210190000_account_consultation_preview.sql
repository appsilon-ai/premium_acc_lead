create table if not exists public.account_consultation_previews (
  preview_hash text primary key,
  ip_hash text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours')
);

create index if not exists account_consultation_previews_ip_idx
  on public.account_consultation_previews (ip_hash, created_at desc);

create index if not exists account_consultation_previews_created_at_idx
  on public.account_consultation_previews (created_at desc);

alter table public.account_consultation_previews enable row level security;
revoke all on public.account_consultation_previews from public, anon, authenticated;
grant all on public.account_consultation_previews to service_role;

create or replace function public.consume_account_consultation_preview(
  p_preview_hash text,
  p_ip_hash text
)
returns table (
  out_allowed boolean,
  out_status text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ip_count integer;
  v_global_count integer;
begin
  delete from public.account_consultation_previews
   where expires_at <= now() - interval '7 days';

  perform pg_advisory_xact_lock(hashtextextended('account-consultation-preview-global', 0));
  perform pg_advisory_xact_lock(hashtextextended(p_ip_hash, 0));
  perform pg_advisory_xact_lock(hashtextextended(p_preview_hash, 0));

  if exists (
    select 1
      from public.account_consultation_previews
     where preview_hash = p_preview_hash
       and expires_at > now()
  ) then
    return query select false, 'preview_used'::text;
    return;
  end if;

  select count(*)::integer into v_ip_count
    from public.account_consultation_previews
   where ip_hash = p_ip_hash
     and created_at >= now() - interval '24 hours';

  select count(*)::integer into v_global_count
    from public.account_consultation_previews
   where created_at >= now() - interval '24 hours';

  if v_ip_count >= 20 or v_global_count >= 500 then
    return query select false, 'rate_limited'::text;
    return;
  end if;

  insert into public.account_consultation_previews (preview_hash, ip_hash)
  values (p_preview_hash, p_ip_hash)
  on conflict (preview_hash) do update
    set ip_hash = excluded.ip_hash,
        created_at = now(),
        expires_at = now() + interval '24 hours';

  return query select true, 'allowed'::text;
end;
$$;

revoke all on function public.consume_account_consultation_preview(text, text)
  from public, anon, authenticated;
grant execute on function public.consume_account_consultation_preview(text, text)
  to service_role;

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
   where (s.contact_hash = p_contact_hash or s.phone_hash = p_phone_hash)
     and s.expires_at <= now()
     and s.status in ('lead_pending', 'active', 'handoff', 'lead_failed');

  select s.* into v_row
    from public.account_consultation_sessions as s
   where (s.contact_hash = p_contact_hash or s.phone_hash = p_phone_hash)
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

revoke all on function public.start_account_consultation_session(uuid, text, text, text, text, text, uuid)
  from public, anon, authenticated;
grant execute on function public.start_account_consultation_session(uuid, text, text, text, text, text, uuid)
  to service_role;
