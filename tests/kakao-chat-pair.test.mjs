import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const js=await readFile(new URL('../assets/kakao-chat.js',import.meta.url),'utf8');
const css=await readFile(new URL('../assets/kakao-chat.css',import.meta.url),'utf8');
test('Kakao uses the exact chat link without SDK, tracking or transcript parameters',()=>{
  assert.ok(js.includes("link.href='https://pf.kakao.com/_myBxan/chat'"));
  assert.ok(js.includes("link.rel='noopener noreferrer'"));
  assert.ok(js.includes("link.target='_blank'"));
  assert.ok(js.includes('카카오톡 채널 채팅'));
  assert.doesNotMatch(js,/Kakao\.init|followChannel|friendadd/);
  assert.doesNotMatch(js,/account-consultation|ai_chat_|ar-chat-toggle|ar-chat__/);
});
test('landing pages expose only the Kakao launcher and lead CTA, not the AI chat bubble',async()=>{
  for(const path of ['../index.html','../lp/meta/index.html','../lp/metabonus/index.html']){
    const html=await readFile(new URL(path,import.meta.url),'utf8');
    assert.match(html,/\/assets\/kakao-chat\.js/,path);
    assert.match(html,/\/assets\/kakao-chat\.css/,path);
    assert.doesNotMatch(html,/account-rental-chat|ar-chat-toggle|ar-chat__|account-consultation/i,path);
  }
});
test('official chat artwork is byte-exact and native-size PNG',async()=>{
  const png=await readFile(new URL('../assets/kakao-channel-chat.png',import.meta.url));
  assert.equal(createHash('sha256').update(png).digest('hex'),'d85c9db73eb62933db04867d719de39ffd062b50626daf20afb0a804644d4d32');
  assert.equal(png.readUInt32BE(16),104);assert.equal(png.readUInt32BE(20),48);
});
test('mobile docks the Kakao link inside the existing fixed lead CTA bar on every landing',()=>{
  assert.match(js,/document\.querySelector\('\.sticky-mobile, \.sticky-cta'\)/);
  assert.match(js,/sticky-mobile'\)\?'\(max-width:700px\)':'\(max-width:640px\)'/);
  assert.match(js,/dockHost\.prepend\(launchers\)/);
  assert.match(js,/document\.body\.append\(launchers\)/);
  assert.match(js,/launchers\.dataset\.dock='bottom-bar-dock-v2'/);
  assert.match(js,/dockQuery\.addEventListener\('change',syncDock\)/);
  assert.match(css,/\.ar-contact-launchers\.is-docked\{position:static;/);
  assert.match(css,/\.ar-contact-launchers\.is-docked \.ar-kakao-chat img\{width:auto;height:44px\}/);
  assert.match(css,/\.sticky-mobile\.has-ar-dock,\.sticky-cta\.has-ar-dock\{[^}]*safe-area-inset-bottom[^}]*transform:none/);
  assert.match(css,/has-ar-dock>\.btn\{flex:1 1 auto;[^}]*min-height:48px/);
});
test('Meta landing dock keeps 카카오문의 and 문의하기 with equal button tracks',async()=>{
  assert.match(js,/const ctaRow=docked&&dockHost\.classList\.contains\('sticky-cta'\)/);
  assert.match(js,/if\(ctaRow&&dockHost\.lastElementChild!==launchers\)dockHost\.append\(launchers\)/);
  assert.match(js,/<span>카카오문의<\/span>/);
  assert.match(js,/'카카오문의, 카카오톡 채널 채팅 \(새 창\)'/);
  assert.match(css,/\.sticky-cta\.has-ar-dock \.ar-contact-launchers\.is-cta-row\{display:contents\}/);
  assert.match(css,/\.sticky-cta\.has-ar-dock>\.btn,\.sticky-cta\.has-ar-dock \.ar-contact-launchers\.is-cta-row \.ar-kakao-chat\{flex:1 1 0;[^}]*height:42px;[^}]*border-radius:12px/);
  assert.match(css,/\.sticky-cta\.has-ar-dock>\.btn\{order:2\}/);
  assert.match(css,/\.sticky-cta\.has-ar-dock \.ar-contact-launchers\.is-cta-row \.ar-kakao-chat\{order:1\}/);
  assert.match(css,/is-cta-row \.ar-kakao-chat\{[^}]*background:#fee500/);
  assert.doesNotMatch(css,/ar-chat-toggle/);
  for(const path of ['../lp/meta/index.html','../lp/metabonus/index.html']){
    const html=await readFile(new URL(path,import.meta.url),'utf8');
    assert.match(html,/id="cta-sticky-diagnosis" data-cta-position="sticky" href="[^"]+#apply">문의하기<\/a><\/div>/,path);
  }
});
