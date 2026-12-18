import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../service-guide.html',import.meta.url),'utf8');
test('customer guide is complete and safe to crawl without tracking',()=>{
assert.equal((html.match(/<article id="faq-/g)||[]).length,38);
assert.equal((html.match(/<section id="section-/g)||[]).length,13);
assert.match(html,/name="robots" content="noindex,follow"/);
const officialHomeLink='<p class="footer-home">공식 홈페이지 <a href="https://www.appsilon.co.kr" target="_blank" rel="noopener" aria-label="APPSILON 공식 홈페이지 appsilon.co.kr" data-appsilon-home="footer_text">appsilon.co.kr</a></p>';
assert.equal(html.split(officialHomeLink).length-1,1);
assert.doesNotMatch(html.replace(officialHomeLink,''),new RegExp('<script|<iframe|<form|https?:|KB-S|call-[0-9]|REVIEW DRAFT|KANANA_IMPORT|SOURCE_POLICY|내부 기준|C:P|/Users/','i'));
assert.match(html,/정확히 USD 1,000,000이면 2.5%이며 초과 시 2.7%/);
assert.match(html,/종료 후 10영업일 이내 고객 소유 데이터의 제공 가능 범위와 형식/);
assert.match(html,/리워드의 원화환산 환율·기준과 세무 처리는 재무 담당자의 확인/);
assert.match(html,/고객별 확정 계약/);
const cfg=JSON.parse(readFileSync(new URL('../vercel.json',import.meta.url),'utf8'));
assert.equal(cfg.headers.find(x=>x.source==='/service-guide').headers.find(x=>x.key==='X-Robots-Tag').value,'noindex, follow');
});
