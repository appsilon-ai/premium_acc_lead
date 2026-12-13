# PartnerAgency follow-up — draft independent review

Base origin/main 4cdce75. Branch followup/all-media-reward-20261213. No production SQL, merge, deployment, real lead submission, or outbound test email.

## Scope matrix
| Surface | Changes |
|---|---|
| /, /lp/meta, /lp/metabonus, /preview, /preview-v1.1.0 | One canonical media-specific calculator; old flat maximum/pool calculations removed; fee savings separate from reward |
| /lp/metabonus only | Budget → name/phone/business email/consent → optional company/industry/URL; gray hero preserved, duplicate row removed, CTA and compact comparison notes; 5.4% receipt example vs 5~8% range and conservative 5% calculator |
| Shared chat | Metabonus defaults to three anonymous answers; other surfaces retain one; explicit contact intent may request contact early |
| Backend | New progressive endpoint + private ledger; old lead endpoint unchanged; existing atomic preview RPC reused |
| Public previews | Existing calculator only, no unrelated redesign, redirect or deletion. Preservation tests normalize exactly calculator differences and compare remaining scripts/forms/anchors/copy to baseline |

## Reward sources and behavior
Binding source: APPSILON 광고계정 이용 및 리워드 지급 계약서 통합본 v1.9, 2026-12-08. Read-only audit: workspace/output/partneragency-followup-20261213/reward-audit.md. Original extracted source: workspace/output/company-knowledge/account-rental-contract-v1.9-20261208/extracted/original.txt; SHA256 a973af31584ce3d85f7225697328270b1222379591ad36a9f3ef665ee5165c2f.

Eight numeric tables: Meta lines245–263; X286–304; Bing390–408; TikTok Korea306–322; Toss325–345; 당근346–369; NAVER/Kakao370–388. Fourteen remaining advertised media are explicitly unverified, not zero or a borrowed maximum. Exact boundary fixtures cover all eight. Meta USD1m exactly=2.5%, >1m=2.7%; Daangn KRW200m inclusive=13%. Whole-period single rate, not progressive tiers.
USD qualifying spend directly entered; no invented FX. Monthly budget is separate fee-savings input, never automatically annualized into reward eligibility. TikTok is Korea, one-account scenario only; aggregate unit/eligibility pending confirmation, no cross-account aggregation. Official Meta promo and Toss first-month promo are excluded from base cash payout. Gross reward, fees and annual conditional savings are not combined as net benefit. Fees/setting/VAT disclosures remain explicit.

## Intake and delivery safety
Same submission key and 256-bit random browser capability persisted in sessionStorage (no contact PII there), SHA256 capability server-side, 24h update expiry. Durable insert/unique key and timestamp compare-and-swap prevent concurrent retries. Contact mismatch rejects key reuse. Optional enrichment allows company, bounded industry list and HTTP(S) URL only; never updates contact/attribution/conversion. URL known means review_required, never automatically approved. Selected media/budgets and attribution remain in payload and human-readable notes.
Per-email durable startedAt/providerId/acceptedAt markers skip previously accepted sends even after 24h. Same provider idempotency key is reused only within 23h of first attempt. Older ambiguous sends fail closed with delivery_reconciliation_required: operator must inspect provider acceptance before any retry; no blind resend. Conversion has a durable at-most-once attempt marker and stable browser/server event ID. Tradeoff: ambiguous conversion is not auto-retried. Intake failure remains in durable ledger and same-page retry is available; no new background scheduler introduced.

## Studio dependency — incomplete
Existing child session agent:main:subagent:0312658b-1f07-46b1-9fc3-31b477599d05, run b266a1b5-03f8-49eb-b7e8-590512451bcc, is paused after documenting contract only. Worktree studio-metabonus-progressive; branch feat/metabonus-progressive-intake. No duplicated worktree or upstream implementation performed here. Current catalog.search('sessions_send') returns process, Wix reportIssueToWix, sessions_list, sessions_spawn, sessions_search, sessions, Clarity listSessionRecordings, sessions_history — no sessions_send callable. Parent resume was rejected by ownership policy. This is a concrete coordination blocker.
Contract: POST /api/leads/ingest opts in intake_stage=contact, source_repo=premium_acc_lead, exact metabonus page, valid contact and consent; company genuinely empty. PATCH same endpoint/auth, submission_key/source_repo plus company/industry/urls/restricted only. No upsert/new notifications/receipts/conversions. Landing strips local url/restricted_reasons. Requires upstream implementation and cross-repo tests before release.

## Exact SQL approval scope — do not apply yet
supabase/migrations/20261213160000_progressive_lead_intakes.sql creates one table public.progressive_lead_intakes: unique submission key; capability hash; contact fingerprint and payload; Studio ID; response; delivery checkpoints; processing/retryable/complete; pending/review state; created/updated timestamps; 24h capability expiry. RLS enabled, public/anon/authenticated revoked, service_role only. No existing table/data changes. Studio requires no SQL.
PII retention source: existing public index.html privacy-policy says consent date + TWO YEARS, prompt destruction after expiry unless legally required, deletion requests supported. Apply same lifecycle to this ledger; capability expires_at is NOT retention. No invented retention duration or cleanup scheduler. Before enabling, existing retention/deletion owner must include this new table; implementation of existing purge path has not been located, so operational lifecycle remains a release gate.
Order: independent review → Studio backwards-compatible release → explicit migration approval/application/verification → landing release. Rollback: disable progressive path/restore prior landing/API; retain ledger for reconciliation, never drop customer data automatically.

## Verification
125 node tests pass: handler fixtures, quota/intent, eight reward tables plus invalid currency/period/spend, five inline HTML scripts, preview preservation, PNG/logo contracts. Syntax and git diff checks passed. Fake DB/email/fetch only; no real recipient or lead.
Browser localhost navigation was policy-blocked; attempted local server also failed because port8765 was already in use. No bypass, no owned server left running. Need established Vercel project branch preview for 390px/desktop screenshot and intercepted form/chat checks. Review remains draft until browser QA, Studio integration and retention lifecycle gate are resolved.
