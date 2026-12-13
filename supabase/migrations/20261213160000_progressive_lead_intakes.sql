-- REVIEW REQUIRED: apply before enabling metabonus progressive intake. No production execution by this PR.
-- Dedicated durable backup/idempotency ledger; legacy leads and clients remain unchanged.
create table public.progressive_lead_intakes (
 submission_key text primary key check (submission_key ~ '^[a-zA-Z0-9:_-]{16,128}$'),
 capability_hash text not null,
 payload_hash text not null,
 version bigint not null default 0,
 patch_pending jsonb,
 last_error text,
 needs_reconciliation boolean not null default false,
 next_attempt_at timestamptz,
 legal_hold boolean not null default false,
 legal_hold_reason text,
 deletion_requested_at timestamptz,
 retention_until timestamptz not null default (now()+interval '2 years'),
 payload jsonb not null,
 studio_id text,
 response jsonb,
 deliveries jsonb not null default '{}'::jsonb,
 state text not null default 'processing' check (state in ('processing','retryable','complete')),
 screening_status text not null default 'pending' check (screening_status in ('pending','review_required','screened')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 expires_at timestamptz not null default (now()+interval '24 hours')
);
alter table public.progressive_lead_intakes enable row level security;
revoke all on public.progressive_lead_intakes from public, anon, authenticated;
grant all on public.progressive_lead_intakes to service_role;
comment on table public.progressive_lead_intakes is 'Contact-first lead backup; bearer capability hash only. PII retention: consent date + 2 years per index.html privacy notice; statutory preservation exceptions and deletion requests follow existing leads policy. expires_at limits enrichment only, not record retention.';

create index progressive_intake_recovery_idx on public.progressive_lead_intakes(state, updated_at);
create index progressive_intake_retention_idx on public.progressive_lead_intakes(retention_until) where legal_hold = false;

-- Short-lived hashed counters, no contact/IP plaintext. No cron is created.
create table public.progressive_intake_quota (
 bucket text primary key,
 expires_at timestamptz not null,
 uses integer not null default 0
);
alter table public.progressive_intake_quota enable row level security;
revoke all on public.progressive_intake_quota from public, anon, authenticated;
grant all on public.progressive_intake_quota to service_role;
create or replace function public.consume_progressive_intake_quota(p_ip_hash text,p_contact_hash text)
returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
declare
 k text; n integer; i integer;
 keys text[] := array['global:'||to_char(now(),'YYYYMMDDHH24'), 'ip:'||p_ip_hash||':'||to_char(now(),'YYYYMMDDHH24'), 'contact:'||p_contact_hash||':'||to_char(now(),'YYYYMMDD')];
 caps integer[] := array[100,5,2];
begin
 if p_ip_hash !~ '^[a-f0-9]{64}$' or p_contact_hash !~ '^[a-f0-9]{64}$' then return false; end if;
 perform pg_advisory_xact_lock(612131601);
 delete from public.progressive_intake_quota where expires_at<now();
 for i in 1..3 loop
   select uses into n from public.progressive_intake_quota where bucket=keys[i];
   if coalesce(n,0)>=caps[i] then return false; end if;
 end loop;
 for i in 1..3 loop
   insert into public.progressive_intake_quota(bucket,expires_at,uses) values(keys[i],date_trunc('day',now())+interval '2 days',1)
   on conflict(bucket) do update set uses=progressive_intake_quota.uses+1;
 end loop;
 return true;
end;
$$;
revoke all on function public.consume_progressive_intake_quota(text,text) from public,anon,authenticated;
grant execute on function public.consume_progressive_intake_quota(text,text) to service_role;
