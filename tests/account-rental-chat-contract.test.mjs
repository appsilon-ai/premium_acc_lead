import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const root = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const meta = await readFile(new URL('../lp/meta/index.html', import.meta.url), 'utf8');
const chat = await readFile(new URL('../assets/account-rental-chat.js', import.meta.url), 'utf8');
const css = await readFile(new URL('../assets/account-rental-chat.css', import.meta.url), 'utf8');
const api = await readFile(new URL('../api/account-consultation.js', import.meta.url), 'utf8');
const migration = await readFile(new URL('../supabase/migrations/20261209050000_account_consultation_sessions.sql', import.meta.url), 'utf8');

test('both public surfaces load the shared AI consultation widget', () => {
  for (const html of [root, meta]) {
    assert.match(html, /\/assets\/account-rental-chat\.css/);
    assert.match(html, /\/assets\/account-rental-chat\.js/);
    assert.match(html, /후불은 사전 서면 승인과 월 예산의 150% 이상 SGI 보증보험/);
    assert.match(html, /소유권은 이전되지/);
    assert.match(html, /특정 비율.*보장하지/);
  }
});

test('chat requires verified contact fields and keeps analytics free of customer input', () => {
  assert.match(chat, /name="name"/);
  assert.match(chat, /name="phone"/);
  assert.match(chat, /name="email"/);
  assert.match(chat, /name="consent"/);
  assert.match(chat, /회사 도메인 이메일/);
  assert.match(chat, /\/api\/account-consultation/);
  assert.doesNotMatch(chat, /localStorage|sessionStorage|indexedDB/);
  assert.doesNotMatch(chat, /query_text|question_text|message_text|input_value/);
  assert.match(chat, /intent_code:intent/);
  assert.match(chat, /질문은 AI 답변 생성을 위해 국외에서 일시 처리될 수 있으나 저장하지 않습니다/);
  assert.match(chat, /class="ar-chat__gate-handoff" href="#apply" hidden/);
  assert.match(chat, /lead_intake_unavailable/);
  assert.match(chat, /gateHandoff\.hidden=false/);
  assert.match(chat, /data-clarity-mask="true"/);
  assert.match(chat, /data-hj-suppress/);
  assert.doesNotMatch(chat, /add\(question\)|textContent=question/);
  assert.match(chat, /질문을 확인했어요/);
});

test('chat applies current contract and policy guardrails', () => {
  for (const phrase of ['USD 15,000','₩150,000,000','150% 이상 SGI','소유권은 이전되지','우회할 목적으로 제공하지','특정 비율은 보장하지']) {
    assert.ok(`${chat}\n${api}`.includes(phrase), `missing guardrail: ${phrase}`);
  }
  for (const forbidden of ['₩50,000,000','USD 200','CPM 10% 절감','심사가 무조건 빨라','3%에서 10% 보장']) {
    assert.ok(!`${chat}\n${api}`.includes(forbidden), `legacy claim leaked into chat: ${forbidden}`);
  }
});

test('server enforces eight questions, signed sessions, rate limits, and zero-retention AI calls', () => {
  assert.match(api, /const MAX_QUESTIONS = 8/);
  assert.match(api, /HttpOnly; Secure; SameSite=Strict/);
  assert.match(api, /consume_account_consultation_question/);
  assert.match(api, /refund_account_consultation_question/);
  assert.match(api, /contentSignature/);
  assert.match(api, /PROMPT_ABUSE_PATTERN/);
  assert.match(api, /AbortSignal\.timeout\(20000\)/);
  assert.match(api, /store: false/);
  assert.match(api, /zeroDataRetention: true/);
  assert.match(api, /x-vercel-oidc-token/);
  assert.match(api, /FREE_EMAIL_DOMAINS/);
  assert.match(api, /DISPOSABLE_EMAIL_DOMAINS/);
  assert.match(api, /resolveMx/);
  assert.match(api, /abuseIpBucket/);
  assert.match(api, /상담사를 통해 안내받아 주세요/);
  assert.match(api, /CONSULTATION_AI_ENABLED === 'false'/);
  assert.doesNotMatch(api, /console\.(?:log|error)\([^\n]*(?:question|body\.question)/);
});

test('database question quota is atomic and inaccessible to public roles', () => {
  assert.match(migration, /question_count < 8/);
  assert.match(migration, /question_count = question_count \+ 1/);
  assert.match(migration, /status = 'handoff'/);
  assert.match(migration, /enable row level security/);
  assert.match(migration, /revoke all on public\.account_consultation_sessions from public, anon, authenticated/);
  assert.match(migration, /pg_advisory_xact_lock/);
  assert.match(migration, /account_consultation_sessions_live_contact_uidx/);
  assert.match(migration, /v_ip_count >= 5/);
  assert.match(migration, /v_phone_count >= 2/);
  assert.match(migration, /v_global_count >= 100/);
  assert.match(migration, /s\.status <> 'blocked'/);
  assert.doesNotMatch(migration, /v_domain_count/);
  assert.match(migration, /request_count < 12/);
  assert.match(migration, /question_in_flight = false/);
  assert.match(migration, /question_started_at timestamptz/);
  assert.match(migration, /question_started_at < now\(\) - interval '60 seconds'/);
  assert.match(migration, /p_existing_session_id is distinct from v_row\.id/);
  assert.match(migration, /grant execute on function public\.consume_account_consultation_question\(uuid\)\s+to service_role/);
  assert.match(migration, /finalize_account_consultation_question/);
  assert.match(migration, /refund_account_consultation_question/);
});

test('ninth question triggers handoff while transient AI failures refund quota', () => {
  assert.match(api, /limitReached: true/);
  assert.match(chat, /if\(result\.limitReached\)enableHandoff\(\)/);
  assert.doesNotMatch(chat, /result\.handoff&&result\.remaining===0/);
  assert.match(api, /await refundQuestion\(sessionId\)/);
  assert.match(chat, /질문 수는 차감되지 않았습니다/);
  assert.doesNotMatch(api, /if \(body\.action === 'ask'\) \{[\s\S]{0,200}refundQuestion/);
});

test('lead intake failures remain resumable and never claim a nonexistent submission', () => {
  assert.match(api, /setSessionCookie\(res, session\.id\);[\s\S]{0,900}sendLead/);
  assert.match(api, /error: 'contact_in_use'/);
  assert.match(chat, /상담 접수가 완료되지 않았습니다/);
  assert.match(chat, /온라인 상담 시작 한도에 도달했습니다/);
  assert.match(chat, /온라인 답변 재시도 한도에 도달했습니다/);
  assert.match(chat, /\['lead_intake_unavailable','contact_in_use','rate_limited','consultation_paused'\]/);
  assert.doesNotMatch(chat, /rate_limited:'[^']*접수한 연락처/);
  assert.doesNotMatch(api, /!session\.lead_id \|\| session\.status/);
});

test('all browser history is accepted only with a server signature', () => {
  assert.match(api, /validContentSignature\(sessionId, role, content, item\?\.signature\)/);
  assert.match(chat, /signature:result\.questionSignature/);
  assert.match(chat, /signature:result\.answerSignature/);
  assert.match(api, /cleanHistory\(body\.history, sessionId\)/);
});

test('widget is usable at 390px without undersized controls', () => {
  assert.match(css, /width:min\(390px,calc\(100vw - 24px\)\)/);
  assert.match(css, /min-height:48px/);
  assert.match(css, /width:calc\(100vw - 24px\)/);
});
