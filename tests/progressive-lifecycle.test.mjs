import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
import {privacyPlan,executePrivacyPlan,recoverySummary} from '../scripts/progressive-intake-lifecycle.mjs';
import '../assets/reward-policy.js';
const api=globalThis.PartnerRewardPolicy;
test('exact USD half-cent rounding regressions and every rate arithmetic',()=>{
 for(const [media,spend] of [['meta',803],['x',401.5],['bing',401.5]])assert.equal(api.calculate({media,qualifiedSpend:spend,currency:'USD',periodMonths:3}).amount,4.02);
 for(const p of Object.values(api.policies).filter(p=>p.status==='verified'))for(const t of p.tiers){const spend=t.min+(t.minExclusive?1:0);const result=api.calculate({media:p.id,qualifiedSpend:spend,currency:p.currency,periodMonths:p.periodMonths});const numerator=BigInt(spend)*BigInt(t.rateBps);const expected=p.currency==='KRW'?Number(numerator/10000n):Number((numerator*100n+5000n)/10000n)/100;assert.equal(result.amount,expected,p.id+' '+spend)}
 assert.equal(api.calculate({media:'meta',qualifiedSpend:803.001,currency:'USD',periodMonths:3}).amount,4.02);
});
test('expired saved and pending browser drafts keep the same identity on reload',()=>{
 const source=fs.readFileSync(new URL('../assets/metabonus-form.js',import.meta.url),'utf8');const start=source.indexOf("const draftKey=");const end=source.indexOf('function saveDraft()',start);
 for(const saved of [false,true]){const draft={key:'stable-submission-key',capability:'a'.repeat(64),expiresAt:1,saved};const context={sessionStorage:{getItem:()=>JSON.stringify(draft)},Date,crypto:{randomUUID(){throw Error('must not rotate')},getRandomValues(){throw Error('must not rotate')}},leadSaved:false};vm.runInNewContext(source.slice(start,end)+';globalThis.result={submissionKey,updateCapability,enrichmentExpired,leadSaved};',context);assert.equal(context.result.submissionKey,draft.key);assert.equal(context.result.enrichmentExpired,true);assert.equal(context.result.leadSaved,saved)}
});
test('privacy lifecycle covers expiry verified requests legal hold all replicas and fail-closed adapters',async()=>{
 const row={submission_key:'key',studio_id:'id',retention_until:'2026-01-01'};assert.equal(privacyPlan({...row,legal_hold:true}).action,'hold');assert.equal(privacyPlan({...row,retention_until:'2099-01-01'}).action,'retain');const plan=privacyPlan(row);assert.equal(plan.action,'erase');assert.equal(privacyPlan({...row,retention_until:'2099-01-01'},{requestVerified:true}).reason,'verified_subject_request');
 assert.equal((await executePrivacyPlan(plan,{})).executed,false);await assert.rejects(executePrivacyPlan(plan,{}, {approved:true}),/missing_privacy_adapter/);
 const called=[];const adapters=Object.fromEntries(plan.targets.map(t=>[t,async()=>{called.push(t);return {ok:true,id:t}}]));adapters.acquireDeletionHold=async()=>({ok:true});assert.equal((await executePrivacyPlan(plan,adapters,{approved:true})).executed,true);assert.deepEqual(called,plan.targets);
 adapters.notification_outbox_and_provider_records=async()=>({ok:false});await assert.rejects(executePrivacyPlan(plan,adapters,{approved:true}),/privacy_incomplete/);
});
test('operator recovery summary exposes overdue work without payload PII',()=>{const summary=recoverySummary([{submission_key:'key',state:'retryable',created_at:'2000-01-01',payload:{email:'secret'},last_error:'studio_failed',needs_reconciliation:true}]);assert.equal(summary[0].overdue,true);assert.equal(summary[0].requiresHuman,true);assert.equal(JSON.stringify(summary).includes('secret'),false)});
