import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { consumerEmailDomain, isConsumerEmail } from '../assets/lead-input-policy-20261214-v1.js';

const metaHtml = await readFile(new URL('../lp/meta/index.html', import.meta.url), 'utf8');
const bonusHtml = await readFile(new URL('../lp/metabonus/index.html', import.meta.url), 'utf8');
const controlsJs = await readFile(new URL('../assets/two-step-lead-controls.js', import.meta.url), 'utf8');

test('consumer email domains are detected case-insensitively and company domains are allowed', () => {
  for (const email of [
    'user@naver.com',
    'USER@GMAIL.COM',
    'test@yahoo.com',
    'user@daum.net',
    'user@kakao.com',
    'user@hanmail.net',
    ' user@outlook.com ',
  ]) {
    assert.equal(isConsumerEmail(email), true, email);
  }
  for (const email of ['user@company.co.kr', 'user@appsil.co', 'user@brand.io', '', 'no-at-sign']) {
    assert.equal(isConsumerEmail(email), false, email);
  }
  assert.equal(consumerEmailDomain('User@Naver.Com.'), 'naver.com');
});

test('meta and metabonus ask for a reward notification email and warn once for consumer email', () => {
  for (const page of [metaHtml, bonusHtml]) {
    assert.match(page, /리워드 지급알림 이메일 주소를 적어주세요\./);
    assert.doesNotMatch(page, /소개서와 혜택 안내를 받아볼 회사 이메일 주소를 적어주세요\./);
    assert.match(page, /two-step-lead-controls\.js\?v=20261221-1/);
  }
  assert.match(controlsJs, /window\.confirm\(`회사 이메일이 아닌 상용 이메일/);
  assert.match(controlsJs, /소개서나 리워드 지급 안내가 누락될 수 있습니다/);
  assert.match(controlsJs, /emailInput\.dataset\.warnedEmail===value/);
  assert.match(controlsJs, /form\.addEventListener\('submit',event=>\{[\s\S]*?confirmConsumerEmail\(\)/);
});
