import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {verifySuppliedLogoBounds} from './browser/supplied-logo-bounds.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
for(const route of ['preview.html','preview-v1.1.0.html']) test(route+' preserves existing scripts, forms, anchors and copy',()=>{
 const current=read(route),baseline=execFileSync('git',['show','dfbcdde2db6c727a0e49c674090a6cc6fe358ade:'+route],{encoding:'utf8'});
 const normalize=h=>{const a=h.indexOf('<aside class="calc" id="calc"'),b=h.indexOf('</aside>',a);h=h.slice(0,a)+'CALCULATOR'+h.slice(b+8);const c=h.indexOf("  let calcMode = 'overseas';"),d=h.indexOf('  // URL 입력 초기 카운터 셋업',c);if(c>=0)h=h.slice(0,c)+h.slice(d);for(const value of ['<link rel="stylesheet" href="/assets/reward-calculator.css">','<script src="/assets/reward-policy.js" defer></script>','<script src="/assets/reward-calculator.js" defer></script>'])h=h.replace(value,'');return h;};
 const s=normalize(current),old=normalize(baseline);
 assert.match(current,/data-reward-calculator/);
 for(const re of [/<script[\s\S]*?<\/script>/g,/<form[\s\S]*?<\/form>/g,/<a\b[^>]*>/g,/<meta\b[^>]*>/g]) assert.deepEqual(s.match(re),old.match(re));
 const text=h=>h.replace(/<style[\s\S]*?<\/style>/g,'').replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim();
 assert.equal(text(s),text(old));
 for(const key of ['toss-ads','youtube','x-ads','twitter-ads','linkedin','reddit','snapchat']) assert.ok(s.includes('/logos/supplied-v8/'+key+'.png'));
 assert.doesNotMatch(s,/src="logos\/(?:toss-ads|youtube|x|linkedin|reddit|snapchat)\.svg"/);
 assert.equal((s.match(/class="supplied-x-pair"/g)||[]).length,2);
 assert.ok(s.includes('.media-logo-tile::after{white-space:normal;width:max-content;max-width:100%;box-sizing:border-box;text-align:center}'));
});

test('bounds detect scrollbar-obscured overflow below innerWidth',()=>{
 const root={clientWidth:345,scrollWidth:359};
 const w={innerWidth:360,document:{documentElement:root,querySelectorAll:()=>[]}};
 assert.deepEqual(verifySuppliedLogoBounds(w).bad.map(x=>x.msg),['page overflow']);
 root.scrollWidth=345;
 assert.deepEqual(verifySuppliedLogoBounds(w).bad,[]);
});
