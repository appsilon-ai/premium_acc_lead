import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const root = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const meta = await readFile(new URL('../lp/meta/index.html', import.meta.url), 'utf8');
const chat = await readFile(new URL('../assets/account-rental-chat.js', import.meta.url), 'utf8');
const css = await readFile(new URL('../assets/account-rental-chat.css', import.meta.url), 'utf8');

test('both public surfaces load the shared FAQ consultation widget', () => {
  for (const html of [root, meta]) {
    assert.match(html, /\/assets\/account-rental-chat\.css/);
    assert.match(html, /\/assets\/account-rental-chat\.js/);
    assert.match(html, /후불은 사전 서면 승인과 월 예산의 150% 이상 SGI 보증보험/);
    assert.match(html, /소유권은 이전되지/);
    assert.match(html, /특정 비율.*보장하지/);
  }
});

test('chat answers stay local and analytics contain intent codes only', () => {
  assert.doesNotMatch(chat, /\bfetch\s*\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|indexedDB/);
  assert.doesNotMatch(chat, /query_text|question_text|message_text|input_value/);
  assert.match(chat, /intent_code:intent/);
  assert.match(chat, /입력 원문은 화면에 다시 표시하지 않고 저장·전송하지 않습니다/);
  assert.match(chat, /data-clarity-mask="true"/);
  assert.match(chat, /data-hj-suppress/);
  assert.doesNotMatch(chat, /add\(value,true\)/);
  assert.match(chat, /add\(scored\.item\.q,true\)/);
});

test('chat applies current contract and policy guardrails', () => {
  for (const phrase of ['USD 15,000','₩150,000,000','150% 이상 SGI','소유권은 이전되지','우회할 목적으로 제공하지','특정 비율은 보장하지']) {
    assert.ok(chat.includes(phrase), `missing guardrail: ${phrase}`);
  }
  for (const forbidden of ['₩50,000,000','USD 200','CPM 10% 절감','심사가 무조건 빨라','3%에서 10% 보장']) {
    assert.ok(!chat.includes(forbidden), `legacy claim leaked into chat: ${forbidden}`);
  }
});

test('widget is usable at 390px without undersized controls', () => {
  assert.match(css, /width:min\(390px,calc\(100vw - 24px\)\)/);
  assert.match(css, /min-height:48px/);
  assert.match(css, /width:calc\(100vw - 24px\)/);
});
