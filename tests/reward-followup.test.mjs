import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
import '../assets/reward-policy.js';
const api=globalThis.PartnerRewardPolicy;
for(const file of ['index.html','lp/meta/index.html','lp/metabonus/index.html','preview.html','preview-v1.1.0.html'])test(file+' uses canonical calculator and parses every inline script',()=>{
 const html=fs.readFileSync(new URL('../'+file,import.meta.url),'utf8');assert.ok(html.includes('data-reward-calculator'));assert.ok(html.includes('/assets/reward-policy.js'));assert.ok(!html.includes('budget*.027'));assert.ok(!html.includes('part * 0.027'));
 let count=0;for(const section of html.split('<script').slice(1)){const end=section.indexOf('>');const attrs=section.slice(0,end);const script=section.slice(end+1,section.indexOf('</script>'));if(!attrs.includes('application/ld+json')){new vm.Script(script,{filename:file});count++}}assert.ok(count>3);
});
test('every advertised media has an explicit policy state, unknown does not become zero',()=>{
 assert.equal(Object.keys(api.policies).length,22);for(const policy of Object.values(api.policies)){assert.ok(['verified','unverified'].includes(policy.status));if(policy.status==='unverified')assert.equal(api.calculate({media:policy.id,qualifiedSpend:1e9}).amount,null)}assert.equal(api.calculate({media:'not-a-media'}).amount,null);
});
test('fee saving is separate, conservative and inapplicable to domestic or unchanged cards',()=>{
 assert.equal(api.feeSavings({media:'meta',monthlySpendKrw:50000000,invoiceTransition:true}).amount,30000000);
 assert.equal(api.feeSavings({media:'naver',monthlySpendKrw:50000000,invoiceTransition:true}).amount,null);
 assert.equal(api.feeSavings({media:'tiktok',monthlySpendKrw:50000000,invoiceTransition:false}).amount,null);
 assert.equal(api.feeSavings({media:'meta',monthlySpendKrw:-1,invoiceTransition:true}).amount,null);
});
test('metabonus contact capture precedes optional profile, retains required email and consent',()=>{
 const html=fs.readFileSync(new URL('../lp/metabonus/index.html',import.meta.url),'utf8');const js=fs.readFileSync(new URL('../assets/metabonus-form.js',import.meta.url),'utf8');assert.ok(html.includes("fields:['budget']"));assert.ok(html.includes("fields:['name','phone','email']"));assert.ok(html.includes("fields:['company','industry','url']"));assert.ok(html.includes('소개서·제안서 받아볼 비즈니스 이메일'));assert.ok(html.includes('name="consent" required'));assert.ok(js.includes("enriching?'PATCH':'POST'"));assert.ok(js.includes('getRandomValues(new Uint8Array(32))'));assert.ok(js.includes('selectedMedia:mediaSelections'));assert.ok(js.includes('landingExperiment:'));assert.ok(!html.includes('media-marquee-shell media-marquee-transparent'));
});
test('calculator note contrast exceeds 4.5 on white',()=>{
 const channel=x=>{const c=parseInt(x,16)/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4};const lum=.2126*channel('47')+.7152*channel('55')+.0722*channel('69');assert.ok(1.05/(lum+.05)>=4.5);
});

test('eight verified tables match exact inclusive and exclusive contract boundaries',()=>{
 assert.equal(Object.values(api.policies).filter(p=>p.status==='verified').length,11);
 assert.equal(Object.values(api.policies).filter(p=>p.status==='unverified').length,11);
 const fixtures={meta:[[69999,.5],[70000,1.5],[250000,1.5],[250001,2],[750000,2],[750001,2.5],[1000000,2.5],[1000001,2.7]],x:[[70000,1.5],[1000001,3]],bing:[[69999,1],[1000000,2.5],[1000001,3]],tiktok:[[299999999,5.5],[300000000,7.5],[1000000000,7.5],[1000000001,9],[2000000000,9],[2000000001,9.5]],toss:[[49999999,12],[50000000,13],[150000000,13],[150000001,14.5],[300000001,15.5],[600000001,17]],daangn:[[29999999,10],[30000000,11],[60000001,12],[100000001,12.5],[199999999,12.5],[200000000,13]],naver:[[30000000,12.5],[60000001,13],[100000001,14],[200000000,14],[200000001,14.25]],kakao:[[29999999,12],[200000000,14],[200000001,14.25]]};
 for(const [media,rows] of Object.entries(fixtures)){const p=api.policies[media];for(const [qualifiedSpend,percent] of rows){const result=api.calculate({media,qualifiedSpend,currency:p.currency,periodMonths:p.periodMonths});assert.equal(result.rate,percent/100,media+' '+qualifiedSpend);assert.equal(result.status,'conditional_estimate')}}
});

test('invalid reward basis never fabricates numeric payouts',()=>{
 for(const qualifiedSpend of [-1,NaN,Infinity,'100000',undefined])assert.equal(api.calculate({media:'meta',qualifiedSpend,currency:'USD',periodMonths:3}).amount,null);
 assert.equal(api.calculate({media:'meta',qualifiedSpend:100000,currency:'KRW',periodMonths:3}).amount,null);
 assert.equal(api.calculate({media:'meta',qualifiedSpend:100000,currency:'USD',periodMonths:1}).amount,null);
 assert.equal(api.calculate({media:'google',qualifiedSpend:100000,currency:'USD',periodMonths:3}).amount,null);
 assert.equal(api.calculate({media:'naver',qualifiedSpend:101,currency:'KRW',periodMonths:1}).amount,12);
 assert.equal(api.calculate({media:'meta',qualifiedSpend:101,currency:'USD',periodMonths:3}).amount,.51);
});

test('TikTok Korea KRW contract does not inherit overseas card savings',()=>{assert.equal(api.feeSavings({media:'tiktok',monthlySpendKrw:50000000,invoiceTransition:true}).amount,null)});

test('TikTok Korea quarterly customer total crosses tiers once without duplicate accounts',()=>{
 const basis={media:'tiktok',currency:'KRW',periodMonths:3};const accounts=[{accountId:'a',qualifiedSpend:150000000},{accountId:'b',qualifiedSpend:150000000}];const result=api.calculate({...basis,accountSpends:accounts});assert.equal(result.rate,.075);assert.equal(result.amount,22500000);
 assert.equal(api.calculate({...basis,accountSpends:[...accounts,accounts[0]]}).amount,null);
 assert.equal(api.calculate({...basis,qualifiedSpend:300000000,accountSpends:accounts}).amount,null);
 assert.equal(api.calculate({...basis,accountSpends:[{accountId:'a',qualifiedSpend:1000000000},{accountId:'b',qualifiedSpend:1}]}).rate,.09);
 assert.match(api.policies.tiktok.scope,/고객사 전체 계정/);assert.doesNotMatch(api.policies.tiktok.scope,/합산단위.*확인/);
});

test('owner-approved KT Focus Mediameet pay15 percent per campaign within60 days',()=>{for(const media of ['kt','focus','mediameet']){const p=api.policies[media];assert.equal(p.periodMonths,null);assert.equal(p.periodKind,'campaign');assert.match(p.scope,/캠페인/);assert.equal(p.payoutTiming,'집행 후 60일 이내');assert.match(p.source,/사용자 명시/);assert.equal(api.calculate({media,qualifiedSpend:123456789,currency:'KRW',periodMonths:null}).amount,18518518);assert.equal(api.calculate({media,qualifiedSpend:123456789,currency:'KRW',periodMonths:1}).amount,null);assert.equal(api.feeSavings({media,monthlySpendKrw:10000000,invoiceTransition:true}).amount,null)}});

test('all five public calculators share campaign labels and never manufacture a payout date',()=>{
 const js=fs.readFileSync(new URL('../assets/reward-calculator.js',import.meta.url),'utf8');assert.ok(js.includes('해당 캠페인 유효 광고 실적'));assert.ok(js.includes('p.payoutTiming'));assert.ok(js.includes('고객사 전체 계정의 분기 유효 광고 실적 합계'));
 for(const file of ['index.html','lp/meta/index.html','lp/metabonus/index.html','preview.html','preview-v1.1.0.html'])assert.ok(fs.readFileSync(new URL('../'+file,import.meta.url),'utf8').includes('/assets/reward-calculator.js'));
 for(const media of ['kt','focus','mediameet'])assert.equal(api.calculate({media,currency:'KRW',periodMonths:null,accountSpends:[{accountId:'campaign1',qualifiedSpend:1000000},{accountId:'campaign2',qualifiedSpend:2000000}]}).amount,null);
});
