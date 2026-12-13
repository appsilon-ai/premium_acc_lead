# Progressive intake: operational contract / release HOLD

## Disabled until approved
api/lead-progressive defaults to503 intake_not_enabled unless PROGRESSIVE_INTAKE_ENABLED=true. Do NOT set this until Studio, schema, privacy adapters and independent review pass. This flag is not set by this PR. No production SQL/deletion/email/recovery command was executed.

## Durable failure handling
- Initial ledger insert precedes all outbound work. Studio, customer acknowledgment and sales notification are independent channels; a Studio/customer failure cannot suppress the sales channel. Retry identity is never rotated just because the24h enrichment capability expires.
- Each mail has startedAt and accepted providerId; the original payload, consent notice version, timestamp and attribution are immutable on retry. Email content now includes selected media/experiment/source notes for sales.
- Reuse same provider idempotency key only before23h from first attempt. Beyond that, a send without confirmed providerId is ambiguous: persist reconciliation-required and never automatically resend. Provider-accepted/checkpoint-failed test covers this boundary.
- CAS version claims serialize POST recovery and PATCH. A pending PATCH retains its exact hash/delta; competing payloads return409. Same delta may be retried after60s (outbound timeout6s; function max30s). A successful upstream PATCH followed by local save failure remains pending and is replayed idempotently before committing locally. No contact/attribution edits.
- CAPI is at-most-once per durable event claim. Failed/ambiguous attempts remain operator-visible even after contact state completes. This intentionally prioritizes no duplicate event over guaranteed conversion delivery; GTM event_id→Meta eventID pairing still needs owner verification, not proven by mocks.

## Existing owned monitoring path, unchanged schedule
Existing api/keepalive daily Vercel cron and ALERT_NOTIFY_EMAIL recipients are reused. When feature enabled, count incomplete/reconciliation/pending-patch records older than1h and include count + recovery instruction in the existing daily email subject/body. No new cron/scheduler or recipient was created. Daily monitoring alone is NOT a guaranteed within24h response SLA; operations owner must confirm their business-hour queue triage meets the public contact promise before enablement.

Operator CLI uses existing runtime env (never copied to external worktree). scripts/progressive-intake-ops.mjs defaults to read-only list (100 oldest open rows, no payload PII). privacy-plan KEY is read-only. retry KEY --approved-retry requires an explicitly approved operator invocation; uses original key/contact and existing channel markers even after24h. It rejects legal/deletion holds, pending PATCH, and reconciliation-required work. Do not invoke a write command solely for QA.

### Manual reconciliation procedure
1. Locate exact submission key in ledger and deterministic provider key progressive-customer-KEY or progressive-sales-KEY. Inspect provider acceptance history by event key, target, exact body and send window; do not substitute another email merely sharing a subject.
2. Provider accepted: retain the provider receipt as evidence; authorized operator performs a reviewed CAS update setting the existing channel providerId/acceptedAt, never clearing its original startedAt. Check all remaining channel errors before clearing needs_reconciliation. No blanket reset/requeue SQL.
3. Confirmed not sent: only after provider evidence rules out acceptance, request approval for a new attempt record/key and a bounded reissue. Current code deliberately does not expose automatic reset for this case.
4. Unknown: retain reconciliation hold and contact sales through the existing operational escalation channel. Never replay beyond provider dedupe expiry without evidence.
5. Pending PATCH: replay the exact recorded patch via a controlled operator path after confirming Studio state; do not accept a conflicting change until settled. Current CLI intentionally refuses this case; root must approve a bounded reconciliation adapter instead of direct unaudited SQL.

## PII lifecycle design (P0 still gated on actual adapters)
Source: existing index.html privacy-policy: consent+2years, prompt destruction afterward except legal preservation, verified subject deletion requests. Ledger retention_until is calendar2years from initial consent;24h expires_at only limits enrichment. Legal hold requires documented reason, scope, review date in the owning privacy system, not indefinite blanket retention.

scripts/progressive-intake-lifecycle.mjs implements a pure plan and dependency-injected coordinator tested with synthetic adapters only. No production delete adapter or cleanup scheduler is introduced. It requires all four owners and an exclusive cross-service deletion hold before execution:
1. Studio lead plus linked Google contact-sync/contact deletion or approved exceptions.
2. Notification outbox/provider records with processor-retention reconciliation.
3. Landing ledger payload, response, attribution, capabilities, delivery metadata and any existing leads backup.
4. Backup/restore deletion tombstone so an older restore cannot resurrect erased PII; expire backups according to existing approved processor policy, not an invented duration.

All stages must return durable idempotent receipts. Partial failure stays held, reruns are idempotent; never report erased from a local-only success. Legal holds prevent deletion and outgoing recovery/enrichment. The coordinator fails closed with a named missing adapter; it does NOT claim an existing cross-service deletion API was found. No such lead lifecycle endpoint was located in the checked repositories. Root/privacy owner must supply or authorize concrete adapters and tested deletion-hold integration. PROGRESSIVE_INTAKE_ENABLED remains off until that integration exists. Hash-only quota buckets are bounded to at most2days and purged by quota acquisition; no contact/IP plaintext there.

## Schema additions requiring new review
One ledger plus one short-lived hashed quota table and service-role-only quota RPC. Version/pending PATCH; error/reconciliation/next-attempt; retention/legal/deletion fields; state/retention indexes. Quota RPC serializes IP/hour5, email/day2, global/hour100 with transaction advisory lock, rejects before all outbound channels, fails closed if RPC unavailable. Existing same-key retries do not consume a new-contact quota. Thresholds are conservative operational defaults, not approved SLA/capacity; owner review required. SQL static/fake-interface tests are not a real PostgreSQL concurrency/grants test. Run approved isolated staging schema tests before production approval. Migration refuses a preexisting table instead of silently accepting an incompatible schema.

## Exact Studio handoff (no upstream writes performed here)
Existing doc-only worktree /Volumes/External SSD/openclaw-repos/workspace-worktrees/studio-metabonus-progressive; branch feat/metabonus-progressive-intake; base d1cb6981b45284b79eb023ba36b501b20d5ebd28. Only untracked docs/metabonus-progressive-intake.md exists. Paused child retains ownership; no unavailable-control retries, no competing nested agent, no duplicate worktree.
Root may explicitly assume this implementation while keeping the child paused/nonwriting, or transfer ownership before resuming it. Do not have both write simultaneously.
- Implement apps/studio/app/api/leads/ingest/route.ts backwards-compatible contact POST opt-in + strict same-record PATCH per its contract doc.
- Contact mode: genuine absent company as empty string, required name/phone/email/budget/consent, source_repo premium_acc_lead and exact metabonus scope, durable unique submission_key.
- PATCH only company, allowed industry, urls, restricted; no erasure/contact/source/status changes; no create, email, receipt or conversion. Original attribution immutable; URL means review required, not approval.
- Landing owns progressive customer acknowledgment, sales email and CAPI. Studio must explicitly suppress equivalent receipt/notifications/conversion for this opt-in mode (legacy behavior unchanged), otherwise duplicate outbound side effects remain a P0.
- Tests: empty-company contact insert; unknown fields/invalid scope/industry denied; same-key replay returns same ID; concurrent replay; PATCH idempotency and version conflicts; disjoint updates merge; restricted/pending review; original source/UTM preserved; no PATCH/opt-in duplicate side effects; legacy full intake parity. No Studio migration currently proposed.
