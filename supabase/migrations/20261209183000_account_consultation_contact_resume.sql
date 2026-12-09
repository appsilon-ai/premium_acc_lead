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
