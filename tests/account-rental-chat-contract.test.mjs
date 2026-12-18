import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {FORBIDDEN_SHARED_KNOWLEDGE_PATTERNS} from '../scripts/shared-consultation-knowledge-policy.mjs';
import {
  assertSharedConsultationKnowledgeCurrent,
  embedSharedConsultationKnowledge,
  extractSharedConsultationKnowledge,
} from '../scripts/sync-shared-consultation-knowledge.mjs';

const root = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const meta = await readFile(new URL('../lp/meta/index.html', import.meta.url), 'utf8');
const metabonus = await readFile(new URL('../lp/metabonus/index.html', import.meta.url), 'utf8');
const chat = await readFile(new URL('../assets/account-rental-chat.js', import.meta.url), 'utf8');
const css = await readFile(new URL('../assets/account-rental-chat.css', import.meta.url), 'utf8');
const api = await readFile(new URL('../api/account-consultation.js', import.meta.url), 'utf8');
const knowledgeSync = await readFile(new URL('../scripts/sync-shared-consultation-knowledge.mjs', import.meta.url), 'utf8');
const packageJson = await readFile(new URL('../package.json', import.meta.url), 'utf8');
const vercelIgnore = await readFile(new URL('../.vercelignore', import.meta.url), 'utf8');
const migration = await readFile(new URL('../supabase/migrations/20261209050000_account_consultation_sessions.sql', import.meta.url), 'utf8');
const recoveryMigration = await readFile(new URL('../supabase/migrations/20261209183000_account_consultation_contact_resume.sql', import.meta.url), 'utf8');
const previewMigration = await readFile(new URL('../supabase/migrations/20261210190000_account_consultation_preview.sql', import.meta.url), 'utf8');

test('all public surfaces load the shared AI consultation widget', () => {
  for (const html of [root, meta, metabonus]) {
    assert.match(html, /\/assets\/account-rental-chat\.css/);
    assert.match(html, /\/assets\/account-rental-chat\.js/);
    assert.match(html, /후불은 사전 서면 승인과 월 예산의 150% 이상 SGI 보증보험/);
    assert.match(html, /소유권은 이전되지/);
    assert.match(html, /특정 비율.*보장하지/);
  }
});

test('chat answers one question before asking only for name and phone', () => {
  assert.match(chat, /name="name"/);
  assert.match(chat, /name="phone"/);
  assert.doesNotMatch(chat, /name="email"/);
  assert.match(chat, /name="consent"/);
  assert.match(chat, /첫 질문은 연락처 없이 바로 답변/);
  assert.match(chat, /action:'preview'/);
  assert.match(chat, /previewUsed=true/);
  assert.match(chat, /ai_chat_gate_shown/);
  assert.match(chat, /이름과 전화번호만 입력/);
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
  assert.match(chat, /const userMessage=addUserMessage\(question\)/);
  assert.match(chat, /userMessage\.remove\(\)/);
  assert.match(chat, /answer\(item\.q,item\.id\)/);
  assert.match(chat, /form\.addEventListener\('submit',[^\n]+answer\(input\.value\)/);
  assert.match(chat, /답변을 입력 중입니다/);
  assert.match(chat, /resolveThinking/);
});

test('chat reuses verified contact details without locking the lead form and resumes signed sessions', () => {
  assert.match(chat, /prefillLeadForms/);
  assert.match(chat, /form\.lead, form\.lead-form, #meta-lead-form/);
  assert.match(chat, /field\.value=contact\[key\]/);
  assert.match(chat, /field\.setAttribute\('data-clarity-mask','true'\)/);
  assert.match(chat, /field\.setAttribute\('data-hj-suppress',''\)/);
  assert.match(chat, /prefillLeadForms\(\{name:'',phone:''\}\)/);
  assert.doesNotMatch(chat, /dispatchEvent\(new Event\('(?:input|change)'/);
  assert.doesNotMatch(chat, /readOnly|disabled=true[^\n]*(?:name|phone|email)/);
  assert.match(chat, /action:'resume'/);
  assert.match(chat, /기존 상담으로 돌아왔습니다/);
  assert.match(chat, /if\(started\)showConversation\(\)/);
  assert.match(chat, /accountRentalChatInitialized/);
  assert.doesNotMatch(chat, /localStorage|sessionStorage|indexedDB/);
  assert.match(api, /\.select\('status,question_count,expires_at'\)/);
  assert.match(api, /\['active', 'handoff'\]\.includes\(data\.status\)/);
  assert.match(api, /if \(body\.action === 'resume'\)/);
  assert.match(chat, /기존 상담방으로 돌아왔습니다/);
  assert.match(api, /resumed: row\.out_created === false/);
  assert.match(previewMigration, /p_existing_session_id is distinct from v_row\.id/);
  assert.match(previewMigration, /'contact_in_use'::text/);
});

test('suggested questions stay compact instead of rendering as oversized pills', () => {
  assert.match(css, /\.ar-chat__quick\{[^}]*gap:6px[^}]*margin:2px 0 10px/);
  assert.match(css, /\.ar-chat__quick button\{[^}]*min-height:44px[^}]*padding:6px 11px/);
  assert.match(css, /\.ar-chat__quick button\{[^}]*border-radius:11px/);
  assert.match(css, /\.ar-chat__quick button\{[^}]*font-size:12px/);
  assert.match(css, /\.ar-chat__quick button\{[^}]*overflow-wrap:anywhere[^}]*word-break:keep-all/);
  assert.match(css, /\.ar-chat__quick button:focus-visible\{outline-offset:2px\}/);
  assert.doesNotMatch(css, /\.ar-chat__quick button\{[^}]*border-radius:999px/);
});

test('typed and suggested questions use the same right-aligned blue speech bubble without exposing remaining counts', () => {
  assert.match(chat, /const addUserMessage=text=>/);
  assert.match(chat, /const userMessage=addUserMessage\(question\)/);
  assert.match(chat, /answer\(item\.q,item\.id\)/);
  assert.match(css, /\.ar-chat__body\{[^}]*display:flex[^}]*flex-direction:column/);
  assert.match(css, /\.ar-chat__message--user\{[^}]*align-self:flex-end[^}]*margin-left:auto[^}]*background:#155eef[^}]*color:#fff/);
  assert.match(css, /\.ar-chat__message--user::after\{[^}]*right:-8px[^}]*background:#155eef[^}]*clip-path:polygon/);
  assert.doesNotMatch(chat, /남은 온라인 질문|온라인 답변 8개를 모두 사용|result\.remaining/);
  assert.match(chat, /기존 상담(?:방)?으로 돌아왔습니다\. 이어서 질문해 주세요\./);
});

test('answers show a growing and shrinking typing indicator for a length-based 1 to 4 second window', () => {
  assert.match(chat, /답변을 입력 중입니다<span class="ar-chat__typing" aria-hidden="true">\.\.\.<\/span>/);
  assert.match(chat, /const answerDelay=text=>Math\.min\(4000,Math\.max\(1000,1000\+String\(text\|\|''\)\.trim\(\)\.length\*8\)\)/);
  assert.match(chat, /const waitForAnswer=async\(text,startedAt\)=>/);
  assert.match(chat, /const typingStartedAt=Date\.now\(\)/);
  assert.match(chat, /await waitForAnswer\(text,typingStartedAt\)/);
  assert.match(chat, /await showAnswer\(answerText\)/);
  assert.match(css, /\.ar-chat__typing\{[^}]*width:1ch[^}]*overflow:hidden[^}]*animation:ar-typing-ellipsis 1\.2s steps\(2,end\) infinite/);
  assert.match(css, /@keyframes ar-typing-ellipsis\{0%,100%\{width:1ch\}50%\{width:3ch\}\}/);
  assert.doesNotMatch(css, /@keyframes ar-typing-dot/);
});

test('chat applies current contract and policy guardrails', () => {
  for (const phrase of ['USD 15,000','₩150,000,000','150% 이상 SGI','소유권은 이전되지','우회할 목적으로 제공하지','특정 비율은 보장하지']) {
    assert.ok(`${chat}\n${api}`.includes(phrase), `missing guardrail: ${phrase}`);
  }
  for (const forbidden of ['₩50,000,000','USD 200','CPM 10% 절감','심사가 무조건 빨라','3%에서 10% 보장']) {
    assert.ok(!`${chat}\n${api}`.includes(forbidden), `legacy claim leaked into chat: ${forbidden}`);
  }
  assert.match(api, /계정 전환 후 상당수 고객사에서 CPM이 낮아졌고/);
  assert.match(api, /같은 1,000회 노출을 확보하는 비용이 약 7%~12% 낮게 확인/);
  assert.match(api, /CPM 기준의 개별 사례 관찰 결과/);
  assert.match(api, /총 광고비나 매출·전환 비용이 자동으로 줄어든다는 뜻은 아니다/);
  assert.match(api, /계정 운영 이력·정책 준수 상태·최적화 상태와 소재·랜딩·입찰·측정 구조 등의 영향을 함께 받는다/);
  assert.match(api, /동일한 절감률, 빠른 심사 또는 우선 노출을 보장하지 않는다/);
  assert.match(api, /현재 기본 운영 절차상 후불 결제는 매월 실제 사용액을 기준으로 익월 5일 이내 세금계산서를 발행/);
  assert.match(api, /선불 결제는 충전 요청 시점에 세금계산서를 발행/);
  assert.match(api, /TikTok은 고객이 사용하던 광고계정과 결제수단을 그대로 유지하면서 캐시백만 적용하는 방식도 가능/);
  assert.match(api, /국내 매체는 해외 카드 결제 비용 절감이 아니라 대행사 캐시백 조건을 안내/);
  assert.match(api, /특정 고객사·브랜드의 광고 목적에 맞는 전용 계정/);
  assert.match(api, /계약 조건과 매체 정책 범위에서 계약기간 동안 다른 고객과 공유하지 않는 해당 고객사 전용으로 사용하도록 보장/);
  assert.match(api, /계정 소유권이 아니라 제한적 이용권이 해당 고객사에 부여/);
  assert.match(api, /매체 정책과 기술적으로 이전 가능한 범위에서 고객사 계정으로 이관하거나 내보내기를 지원/);
  assert.match(api, /모든 데이터의 자동 이전은 보장하지 않는다/);
  assert.match(api, /Meta 계정 지원은 월 평균 광고비 ₩15,000,000 이상 고객사만 가능/);
  assert.match(api, /월 최저 광고비 조건은 Meta에만 적용하며 다른 매체에는 같은 금액 하한이 없다/);
  assert.match(api, /국내 매체 리워드·캐시백은 월 단위, 해외 매체는 분기 단위로 정산하며 Google은 예외적으로 반기 단위로 정산/);
  assert.match(api, /매체가 실제 지급한 리워드 중 고객사에 귀속되는 금액은 유효 광고 실적을 기준으로 산정/);
  assert.match(api, /광고 크레딧 또는 현금 형태로 고객사 광고계정이나 지정 계좌에 지급/);
  assert.match(api, /리워드 정산에 관한 일반 질문에는 위 내용을 3문장 이내로 설명/);
  assert.match(api, /고객이 Meta 리워드·캐시백의 금액·비율·혜택을 물으면 최저 하한 수치는 고객 답변에 노출하지 않는다/);
  assert.match(api, /조건 충족 시 별도로 적용될 수 있는 최대 8%의 프로모션 리워드/);
  assert.match(api, /분기 유효 광고 실적 기준 최대 2\.7%까지 추가로 실제 지급·적립되는 Meta 리워드\(비누진\)/);
  assert.match(api, /①과 ②를 합한 혜택은 최대 10\.7%이며 이용료는 별도다\. ③ 프로모션 리워드는 이 합산에 포함하지 않는다/);
  assert.match(api, /실적 구간별 요율·구간 범위·하한 수치는 고객 답변에 노출하지 않는다/);
  assert.match(api, /결제 비용 기준 5\.4~8\.0%\(최소 5\.4% 이상\)의 절감 효과를 기대/);
  assert.doesNotMatch(api, /총 5% 이상|약 5%~8%|약 5~8%|Meta 최대 2\.7%\(실적 구간별\)/);
  assert.match(api, /신용카드 결제 비용 절감은 해외 매체의 해외 카드 결제에만 해당/);
  assert.match(api, /국내 매체는 대행사 계약과 유효 광고 실적에 따른 캐시백 혜택/);
  assert.match(api, /TikTok은 고객이 사용하던 광고계정과 결제수단을 그대로 유지/);
  assert.match(api, /Visa·Mastercard·American Express·UnionPay/);
  assert.match(api, /국제 카드 브랜드 수수료, 카드사의 해외 결제 이용 수수료, 환전 비용/);
  assert.match(api, /원화 결제는 통상 두 차례, USD 결제는 통상 한 차례/);
  assert.match(api, /카드·DCC 적용 여부에 따라 이 비용은 광고비의 약 5\.4~8\.0%에 이를 수 있다/);
  assert.match(api, /캐시백은 전체 광고비 절감 효과 중 한 항목일 뿐 총 절감 효과와 같은 뜻이 아니/);
  assert.match(api, /각 수치는 보장하지 않으며/);
  assert.match(api, /revealsHiddenRewardFloor/);
  assert.doesNotMatch(api, /Meta 0\.5%~2\.7%|계약상 Meta 리워드 범위 0\.5%/);
  assert.match(api, /curatedAnswerFor\(question\)/);
});

test('public chat reuses bounded shared consultation knowledge without leaking private operations', () => {
  assert.match(api, /SHARED_CONSULTATION_KNOWLEDGE/);
  assert.match(api, /사이트 계약·혜택 정본과 공통 상담 지식이 충돌하면 사이트 계약·혜택 정본을 우선/);
  assert.match(api, /공통 상담 지식은 자격 확인, 설명 순서, 안전 경계, 필요한 추가 질문, 상담사 연결에만 사용/);
  const serializedHash = api.match(/SHARED_CONSULTATION_KNOWLEDGE_SHA256 = (["'][a-f0-9]{64}["'])/)?.[1];
  const serializedKnowledge = api.match(/SHARED_CONSULTATION_KNOWLEDGE = ("(?:[^"\\]|\\.)*")/)?.[1];
  assert.ok(serializedHash && serializedKnowledge, 'generated knowledge constants are missing');
  const sharedKnowledge = JSON.parse(serializedKnowledge);
  assert.equal(JSON.parse(serializedHash), createHash('sha256').update(sharedKnowledge).digest('hex'));
  assert.match(api, /\$\{SHARED_CONSULTATION_KNOWLEDGE\}/);
  for (const phrase of [
    '광고계정 이용·관리 지원',
    '직접 운영형',
    '현재 결제 방식',
    '결제 비용 절감, 카드 혜택, 매체 리워드, 대행사 캐시백',
    '픽셀·데이터셋·전환 API',
    '비밀번호, 로그인 정보, 인증번호, 복구코드',
    '앱 광고 문의는 광고계정 세팅',
    '당일 시작이나 긴급 집행 요청',
  ]) assert.match(sharedKnowledge, new RegExp(phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  for (const forbidden of FORBIDDEN_SHARED_KNOWLEDGE_PATTERNS) {
    assert.doesNotMatch(sharedKnowledge, forbidden);
  }
  assert.match(knowledgeSync, /shared-account-consultation:start/);
  assert.match(knowledgeSync, /unsafe shared knowledge matched/);
  assert.match(knowledgeSync, /lastIndexOf\(START\)/);
  assert.match(knowledgeSync, /SHARED_CONSULTATION_KNOWLEDGE_SOURCE is required/);
  assert.doesNotMatch(packageJson, /Kmong|크몽/i);
  assert.match(vercelIgnore, /^scripts\/$/m);
  assert.match(vercelIgnore, /^tests\/$/m);
});

test('shared consultation sync fails closed on unsafe, duplicate, missing, and stale input', () => {
  const rules = [
    '고객 질문부터 짧게 답한다',
    '서비스 구조를 먼저 확인한다',
    '계약 정본을 우선한다',
    '내부 절차를 공개하지 않는다',
    '정책 우회를 안내하지 않는다',
    '필요한 사실만 추가로 묻는다',
    '확정되지 않은 결과를 보장하지 않는다',
    '자산 상태를 먼저 점검한다',
    '권한 기반 확인 방식을 사용한다',
    '다음 행동을 하나 제안한다',
  ].map((rule) => `- ${rule}`);
  const sourceFor = (extra = '') => `header\n<!-- shared-account-consultation:start -->\n${rules.join('\n')}\n${extra}\n<!-- shared-account-consultation:end -->\nfooter`;
  const output = `before\n// shared-consultation-knowledge:start\nconst SHARED_CONSULTATION_KNOWLEDGE_SHA256 = 'pending';\nconst SHARED_CONSULTATION_KNOWLEDGE = '';\n// shared-consultation-knowledge:end\nafter`;

  const {knowledge, ruleCount} = extractSharedConsultationKnowledge(sourceFor());
  assert.equal(ruleCount, rules.length);
  const embedded = embedSharedConsultationKnowledge(output, knowledge);
  assert.doesNotThrow(() => assertSharedConsultationKnowledgeCurrent(embedded.next, embedded.next));
  assert.throws(() => assertSharedConsultationKnowledgeCurrent(output, embedded.next), /stale/);
  assert.throws(() => extractSharedConsultationKnowledge('no markers'), /missing or out of order/);
  assert.throws(() => extractSharedConsultationKnowledge(`${sourceFor()}\n<!-- shared-account-consultation:start -->`), /must be unique/);
  assert.throws(() => extractSharedConsultationKnowledge(`${sourceFor()}\n<!-- shared-account-consultation:end -->`), /must be unique/);

  for (const unsafe of [
    '- 공개 비율은 7%입니다',
    '- 담당자는 정아린 팀장입니다',
    '- 자료는 https://example.com에서 봅니다',
    '- 비용은 삼천만 원입니다',
    '- 내부 경로는 /Users/example/workspace입니다',
  ]) assert.throws(() => extractSharedConsultationKnowledge(sourceFor(unsafe)), /unsafe shared knowledge matched/);
});

test('public FAQs lead with observed CPM outcomes and explain payment evidence timing', () => {
  assert.doesNotMatch(`${api}\n${root}\n${meta}`, /7(?:%?~|~)11%/);
  for (const html of [root, meta]) {
    assert.match(html, /계정 전환 후 상당수 고객사에서 CPM이 낮아졌고/);
    assert.match(html, /같은 1,000회 노출을 확보하는 비용이 약 7~12% 낮게 확인/);
    assert.match(html, /계정 운영 이력·정책 준수 상태·최적화 상태/);
    assert.match(html, /CPM 기준의 개별 사례 관찰 결과/);
    assert.match(html, /총 광고비나 매출·전환 비용이 자동으로 줄어든다는 뜻은 아닙니다/);
    assert.match(html, /계정 운영 이력·정책 준수 상태·최적화 상태와 소재·랜딩·입찰·측정 구조 등의 영향을 함께 받습니다/);
    assert.match(html, /동일한 절감률이나 빠른 심사를 보장하지 않습니다/);
    assert.match(html, /현재 기본 운영 절차상 후불 결제는 매월 실제 사용액을 기준으로 익월 5일 이내 세금계산서를 발행/);
    assert.match(html, /선불 결제는 충전 요청 시점에 세금계산서를 발행/);
    assert.match(html, /TikTok은 사용하던 광고계정과 결제수단을 그대로 유지하면서 캐시백만 적용하는 방식도 가능/);
    assert.match(html, /국내 매체는 해외 카드 결제 비용 절감이 아니라 대행사 캐시백 조건을 안내/);
    assert.match(html, /계약상 고정 발행일을 보장하는 문구가 아니며/);
    assert.match(html, /최종 증빙 기준은 계약·거래 실질·실제 정산 내역을 우선/);
    assert.match(html, /특정 고객사·브랜드의 광고 목적에 맞는 전용 계정/);
    assert.match(html, /계약 조건과 매체 정책 범위에서 계약기간 동안 다른 고객과 공유하지 않는 해당 고객사 전용으로 사용하도록 보장/);
    assert.match(html, /고객사에는 제한적 이용권이 부여/);
    assert.match(html, /매체 정책과 기술적으로 이전 가능한 범위에서 고객사 계정으로 이관하거나 내보내기를 지원/);
    assert.match(html, /모든 데이터의 자동 이전은 보장하지 않습니다/);
    assert.match(html, /국내 매체 리워드·캐시백은 월 단위, 해외 매체는 분기 단위로 정산되며 Google은 예외적으로 반기 단위로 정산됩니다/);
    assert.match(html, /광고비가 낮아질 수 있다는 걸 들었는데, 광고비가 정말 낮아지나요/);
    assert.doesNotMatch(html, /계정의 신뢰도/);
    assert.doesNotMatch(html, /자체 전용 계정/);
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
  assert.match(api, /consume_account_consultation_preview/);
  assert.match(api, /ar_chat_preview=/);
  assert.match(api, /email: email \|\| null/);
  assert.doesNotMatch(api, /FREE_EMAIL_DOMAINS|DISPOSABLE_EMAIL_DOMAINS|resolveMx/);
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
  assert.match(previewMigration, /create table if not exists public\.account_consultation_previews/);
  assert.match(previewMigration, /enable row level security/);
  assert.match(previewMigration, /v_ip_count >= 20 or v_global_count >= 500/);
  assert.match(previewMigration, /'preview_used'::text/);
  const previewTable = previewMigration.match(/create table if not exists public\.account_consultation_previews \([\s\S]*?\n\);/)?.[0] || '';
  assert.doesNotMatch(previewTable, /question|answer|content/);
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
  assert.match(chat, /채팅 상담 입장 한도에 도달했습니다/);
  assert.match(chat, /온라인 답변 재시도 한도에 도달했습니다/);
  assert.match(chat, /\['lead_intake_unavailable','contact_in_use','rate_limited','consultation_paused'\]/);
  assert.doesNotMatch(chat, /rate_limited:'[^']*접수한 연락처/);
  assert.doesNotMatch(api, /!session\.lead_id \|\| session\.status/);
});

test('preview failures still expose the low-friction contact gate without claiming an existing lead', () => {
  assert.match(chat, /if\(!started\)\{\s*previewUsed=true;thinking\.remove\(\)/);
  assert.match(chat, /\['rate_limited','consultation_paused','ai_unavailable','internal_error','request_failed'\]/);
  assert.match(chat, /AI 답변 연결이 지연되고 있습니다\. 이름과 전화번호를 남기면 상담사가 안내드립니다\./);
  assert.match(chat, /invalid_question:'질문을 두 글자 이상 입력해 주세요\./);
  assert.match(chat, /온라인 답변이 잠시 중단됐습니다\. 아래 상담 폼으로 접수해 주세요\./);
  assert.doesNotMatch(chat, /온라인 답변이 잠시 중단됐습니다\. 이미 접수된 연락처/);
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

test('widget uses low-friction consultation copy and a compact professional launcher', () => {
  assert.match(chat, /가장 궁금한 내용 하나를 먼저 물어보세요/);
  assert.match(chat, /<strong>답변을 더 이어가시겠어요\?<\/strong>/);
  assert.match(chat, /<button type="submit">상담 이어가기<\/button>/);
  assert.doesNotMatch(chat, /자연스러운 질문에 최신 계약 기준으로 답해요/);
  assert.doesNotMatch(chat, /상담을 시작하기 전에 연락처를 확인할게요/);
  assert.doesNotMatch(chat, /상담 시작하기/);
  assert.match(chat, /ar-ai-orb--launcher/);
  assert.match(chat, /<strong>AI 상담<\/strong><small>즉시 답변<\/small>/);
  assert.match(chat, /AI 즉시 답변/);
  assert.match(chat, /aria-label="AI 상담 즉시 답변, 계정 상담 도우미 열기"/);
  assert.match(chat, /body\.setAttribute\('aria-busy','true'\)/);
  assert.match(chat, /body\.setAttribute\('aria-busy','false'\)/);
  assert.doesNotMatch(chat, /setAttribute\('role','status'\)/);
  assert.match(chat, /syncPageVisibility\(\);/);
  assert.match(chat, /visibilitychange',syncPageVisibility/);
  assert.match(css, /\.ar-chat-toggle\{[^}]*min-height:44px/);
  assert.match(css, /linear-gradient\(135deg,#0b1d3a 0%,#155eef 100%\)/);
  assert.match(css, /\.ar-ai-orb--launcher\{width:26px;height:26px/);
  assert.match(css, /@keyframes ar-orb-spin/);
  assert.match(css, /@keyframes ar-typing-ellipsis/);
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)/);
  assert.match(css, /\.ar-ai-orb,.ar-ai-orb i,.ar-chat__status i,.ar-chat__typing\{animation:none\}/);
  assert.match(css, /@media\(hover:hover\)/);
  assert.match(css, /\.ar-page-hidden \.ar-ai-orb/);
  assert.doesNotMatch(css, /filter:drop-shadow/);
  assert.doesNotMatch(chat, /Meta AI/);
});
