-- REVIEW REQUIRED: apply before enabling metabonus progressive intake. No production execution by this PR.
-- Dedicated durable backup/idempotency ledger; legacy leads and clients remain unchanged.
create table if not exists public.progressive_lead_intakes (
 submission_key text primary key check (submission_key ~ '^[a-zA-Z0-9:_-]{16,128}$'),
 capability_hash text not null,
 payload_hash text not null,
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
