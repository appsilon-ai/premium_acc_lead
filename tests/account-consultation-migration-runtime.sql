\set ON_ERROR_STOP on

begin;

do $$
declare
  v_id uuid := '11111111-1111-4111-8111-111111111111';
  v_start record;
  v_usage record;
  v_attempt integer;
begin
  select * into v_start
    from public.start_account_consultation_session(
      v_id, 'contact-runtime', 'phone-runtime', 'domain-runtime', 'ip-runtime',
      'chat:11111111-1111-4111-8111-111111111111', null
    );
  if v_start.out_session_id is distinct from v_id or not v_start.out_created then
    raise exception 'initial session was not created: %', row_to_json(v_start);
  end if;

  select * into v_start
    from public.start_account_consultation_session(
      '22222222-2222-4222-8222-222222222222',
      'contact-runtime', 'phone-runtime', 'domain-runtime', 'ip-runtime',
      'chat:22222222-2222-4222-8222-222222222222', null
    );
  if v_start.out_status <> 'contact_in_use' or v_start.out_session_id is not null then
    raise exception 'unsigned contact takeover was not blocked: %', row_to_json(v_start);
  end if;

  select * into v_start
    from public.start_account_consultation_session(
      '33333333-3333-4333-8333-333333333333',
      'contact-runtime', 'phone-runtime', 'domain-runtime', 'ip-other',
      'chat:33333333-3333-4333-8333-333333333333', v_id
    );
  if v_start.out_session_id is distinct from v_id or v_start.out_created then
    raise exception 'signed session was not reused: %', row_to_json(v_start);
  end if;

  update public.account_consultation_sessions
     set status = 'active'
   where id = v_id;

  select * into v_usage from public.consume_account_consultation_question(v_id);
  if not v_usage.out_allowed or v_usage.out_question_count <> 1 then
    raise exception 'first question was not consumed: %', row_to_json(v_usage);
  end if;

  select * into v_usage from public.consume_account_consultation_question(v_id);
  if v_usage.out_allowed or v_usage.out_session_status <> 'busy' then
    raise exception 'parallel question was not blocked: %', row_to_json(v_usage);
  end if;

  update public.account_consultation_sessions
     set question_started_at = now() - interval '61 seconds'
   where id = v_id;
  select * into v_usage from public.consume_account_consultation_question(v_id);
  if not v_usage.out_allowed or v_usage.out_question_count <> 1 then
    raise exception 'stale in-flight question was not recovered: %', row_to_json(v_usage);
  end if;
  perform public.finalize_account_consultation_question(v_id);

  update public.account_consultation_sessions
     set question_count = 0,
         request_count = 0,
         question_in_flight = false,
         question_started_at = null,
         status = 'active'
   where id = v_id;
  for v_attempt in 1..8 loop
    select * into v_usage from public.consume_account_consultation_question(v_id);
    if not v_usage.out_allowed or v_usage.out_question_count <> v_attempt then
      raise exception 'question % should be allowed: %', v_attempt, row_to_json(v_usage);
    end if;
    perform public.finalize_account_consultation_question(v_id);
  end loop;
  select * into v_usage from public.consume_account_consultation_question(v_id);
  if v_usage.out_allowed or v_usage.out_session_status <> 'handoff' or v_usage.out_question_count <> 8 then
    raise exception 'ninth question did not hand off: %', row_to_json(v_usage);
  end if;

  update public.account_consultation_sessions
     set question_count = 0,
         request_count = 0,
         question_in_flight = false,
         question_started_at = null,
         status = 'active'
   where id = v_id;
  for v_attempt in 1..12 loop
    select * into v_usage from public.consume_account_consultation_question(v_id);
    if not v_usage.out_allowed then
      raise exception 'refundable attempt % should be allowed: %', v_attempt, row_to_json(v_usage);
    end if;
    perform public.refund_account_consultation_question(v_id);
  end loop;
  select * into v_usage from public.consume_account_consultation_question(v_id);
  if v_usage.out_allowed or v_usage.out_session_status <> 'rate_limited' then
    raise exception 'thirteenth attempt was not rate limited: %', row_to_json(v_usage);
  end if;

  insert into public.account_consultation_sessions (
    contact_hash, phone_hash, email_domain_hash, ip_hash, lead_submission_key, status
  )
  select 'global-contact-' || n,
         'global-phone-' || n,
         'global-domain-' || n,
         'global-ip-' || n,
         'chat:global-' || n,
         'lead_pending'
    from generate_series(1, 100) as n;
  select * into v_start
    from public.start_account_consultation_session(
      '44444444-4444-4444-8444-444444444444',
      'contact-global-cap', 'phone-global-cap', 'domain-global-cap', 'ip-global-cap',
      'chat:44444444-4444-4444-8444-444444444444', null
    );
  if v_start.out_status <> 'rate_limited' or v_start.out_session_id is not null then
    raise exception 'global daily start cap was not enforced: %', row_to_json(v_start);
  end if;
end;
$$;

rollback;
