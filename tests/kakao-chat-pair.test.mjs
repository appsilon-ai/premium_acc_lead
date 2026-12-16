import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const js=await readFile(new URL('../assets/account-rental-chat.js',import.meta.url),'utf8');
const css=await readFile(new URL('../assets/account-rental-chat.css',import.meta.url),'utf8');
test('Kakao uses the exact chat link without SDK, tracking or transcript parameters',()=>{
  assert.ok(js.includes("link.href='https://pf.kakao.com/_myBxan/chat'"));
  assert.ok(js.includes("link.rel='noopener noreferrer'"));
  assert.ok(js.includes("link.target='_blank'"));
  assert.ok(js.includes('AI 대화는 자동 전달되지 않습니다.'));
  assert.ok(js.includes("launchers.append(shell.querySelector('.ar-chat-toggle'),kakaoLink('ar-kakao-chat'))"));
  assert.ok(js.includes("kakaoLink('ar-kakao-chat ar-kakao-chat--panel')"));
  assert.doesNotMatch(js,/Kakao.init|followChannel|friendadd/);
});
test('desktop stack and mobile pair reserve existing lead CTA space through 700px',()=>{
  assert.match(css,/ar-contact-launchers\{[^}]*flex-direction:column/);
  assert.match(css,/@media\(max-width:700px\)\{\.ar-contact-launchers\{[^}]*88px[^}]*safe-area-inset-bottom[^}]*flex-direction:row/);
  assert.match(css,/ar-kakao-chat img\{[^}]*width:104px;height:48px/);
  assert.match(css,/ar-kakao-chat:focus-visible/);
  assert.match(css,/\.ar-chat\{padding:0;/);
});
test('official chat artwork is byte-exact and native-size PNG',async()=>{
  const png=await readFile(new URL('../assets/kakao-channel-chat.png',import.meta.url));
  assert.equal(createHash('sha256').update(png).digest('hex'),'d85c9db73eb62933db04867d719de39ffd062b50626daf20afb0a804644d4d32');
  assert.equal(png.readUInt32BE(16),104);assert.equal(png.readUInt32BE(20),48);
});
