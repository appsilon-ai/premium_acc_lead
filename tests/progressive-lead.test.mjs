import test from 'node:test';
import assert from 'node:assert/strict';
import {createProgressiveHandler,validateContact,validateEnrichment} from '../api/lead-progressive.js';
const contact={name:'QA fixture',email:'fixture@example.test',phone:'01000000000',budget:'1500',consent:true,intakeStage:'contact',pageUrl:'https://partneragency.net/lp/metabonus',submissionKey:'test-submission-key-0001',updateCapability:'a'.repeat(64),selectedMedia:[{media:'TikTok',monthlyBudgetManwon:1500}],services:['TikTok'],utm:'?utm_source=test'};
function fixture(options={}){
 const rows=new Map(),calls=[],emails=[];
 const db={async rpc(){return {data:options.quota!==false,error:null}},from(){let op='select',value,filters=[];const q={select(){return q},eq(k,v){filters.push([k,v]);return q},insert(v){op='insert';value=v;return q},update(v){op='update';value=v;return q},maybeSingle(){return q},then(resolve,reject){try{let result;if(options.failUpdate?.(op,value))return Promise.resolve({error:{message:'checkpoint_failed'}}).then(resolve,reject);if(op==='insert'){if(rows.has(value.submission_key))result={error:{code:'23505'}};else{rows.set(value.submission_key,{...structuredClone(value),version:0,created_at:new Date().toISOString(),state:'processing',screening_status:'pending',updated_at:new Date().toISOString(),expires_at:new Date(Date.now()+86400000).toISOString()});result={error:null}}}else{const matches=[...rows.values()].filter(r=>filters.every(([k,v])=>r[k]===v));if(op==='update'){matches.forEach(r=>Object.assign(r,structuredClone(value)));result={data:matches,error:null}}else result={data:matches[0]?structuredClone(matches[0]):null,error:null}}return Promise.resolve(result).then(resolve,reject)}catch(e){return Promise.reject(e).then(resolve,reject)}}};return q}};
 const handler=createProgressiveHandler({db,env:{MARKETING_STUDIO_LEAD_URL:'https://studio.test/ingest',MARKETING_STUDIO_LEAD_TOKEN:'test',FROM_EMAIL:'from@example.test',SALES_NOTIFY_EMAIL:'sales@example.test',...options.env},recoveryKey:options.recoveryKey,mail:{emails:{async send(body,sendOptions){emails.push({body,options:sendOptions});if(options.mail)return await options.mail(body,sendOptions);return {data:{id:'test'}}}}},request:async(url,requestOptions)=>{calls.push({method:requestOptions.method,body:JSON.parse(requestOptions.body)});if(options.request)return await options.request(url,requestOptions);return new Response(JSON.stringify({ok:true,id:'same-lead'}),{status:200})}});
 const invoke=async(body=contact,method='POST')=>{const res={statusCode:200,setHeader(){},status(v){this.statusCode=v;return this},json(v){this.body=v;return this}};await handler({method,headers:{origin:'https://partneragency.net','x-forwarded-for':'203.0.113.1','user-agent':'fixture'},body},res);return res};
 return {rows,calls,emails,invoke,db};
}
test('required business email and consent; optional profile does not block contact capture',()=>{assert.ok(validateContact(contact));assert.equal(validateContact({...contact,email:''}),null);assert.equal(validateContact({...contact,consent:false}),null);assert.equal(validateContact({...contact,budget:'1.5'}),null);assert.deepEqual(validateEnrichment({company:'',industry:'',url:''}),{});assert.equal(validateEnrichment({url:'javascript:alert(1)'}),null)});
test('contact persists once, replay has no duplicate notifications, capability required to enrich',async()=>{
 const f=fixture();const first=await f.invoke();assert.equal(first.statusCode,200);assert.equal(f.rows.size,1);assert.equal(f.calls[0].body.company,'');assert.equal(f.calls[0].body.intake_stage,'contact');assert.deepEqual(f.calls[0].body.selectedMedia,contact.selectedMedia);assert.equal(f.emails.length,2);
 const replay=await f.invoke();assert.equal(replay.body.duplicate,true);assert.equal(f.calls.length,1);assert.equal(f.emails.length,2);
 const forged=await f.invoke({...contact,updateCapability:'b'.repeat(64),company:'bad'},'PATCH');assert.equal(forged.statusCode,403);assert.equal(f.calls.length,1);
 const patch=await f.invoke({...contact,company:'Actual company',industry:'B2B',url:'https://example.test',email:'attacker@example.test',studio_id:'other-lead'},'PATCH');assert.equal(patch.statusCode,200);assert.equal(f.calls.length,2);assert.equal(f.calls[1].body.submission_key,contact.submissionKey);assert.equal(f.calls[1].body.email,undefined);assert.equal(f.calls[1].body.studio_id,undefined);assert.equal(f.rows.get(contact.submissionKey).payload.email,contact.email);assert.equal(f.rows.get(contact.submissionKey).payload.utm,contact.utm);assert.equal(f.emails.length,2);
});
test('expired capability and mismatched retry contact fail closed',async()=>{const f=fixture();await f.invoke();assert.equal((await f.invoke({...contact,email:'different@example.test'})).statusCode,409);f.rows.get(contact.submissionKey).expires_at=new Date(0).toISOString();assert.equal((await f.invoke({...contact,company:'new'},'PATCH')).statusCode,403)});

test('durable delivery markers suppress old accepted emails and quarantine ambiguous sends after 23h',async()=>{
 const f=fixture();await f.invoke();const row=f.rows.get(contact.submissionKey);assert.ok(row.deliveries.customer.providerId);assert.ok(row.deliveries.sales.providerId);
 row.state='retryable';row.updated_at=new Date(0).toISOString();row.deliveries.customer.startedAt=new Date(0).toISOString();row.deliveries.sales.startedAt=new Date(0).toISOString();assert.equal((await f.invoke()).statusCode,200);assert.equal(f.emails.length,2);
 row.state='retryable';delete row.deliveries.sales.providerId;assert.equal((await f.invoke()).statusCode,503);assert.equal(f.emails.length,2);
});

test('quota and honeypot reject new submissions before outbound calls',async()=>{
 const f=fixture({quota:false});assert.equal((await f.invoke()).statusCode,429);assert.equal(f.rows.size,0);assert.equal(f.calls.length,0);assert.equal(f.emails.length,0);
 const g=fixture();assert.equal((await g.invoke({...contact,website:'bot'})).statusCode,400);assert.equal(g.rows.size,0);
});
test('Studio outage does not suppress safe customer and sales channels',async()=>{
 let down=true;const f=fixture({request:async()=>{if(down)throw Error('upstream_down');return new Response(JSON.stringify({ok:true,id:'same-lead'}))}});
 assert.equal((await f.invoke()).statusCode,503);assert.equal(f.emails.length,2);assert.match(f.rows.get(contact.submissionKey).last_error,/studio/);
 down=false;assert.equal((await f.invoke()).statusCode,200);assert.equal(f.emails.length,2);assert.equal(f.rows.size,1);
});
test('customer failure does not block sales; original consent and attribution remain durable',async()=>{
 const f=fixture({mail:async body=>body.to===contact.email?{error:{message:'failed'}}:{data:{id:'sales-ok'}}});
 assert.equal((await f.invoke({...contact,fbp:'original-id'})).statusCode,503);const row=f.rows.get(contact.submissionKey);
 assert.equal(row.deliveries.sales.providerId,'sales-ok');assert.equal(row.payload.original_attribution.fbp,'original-id');assert.ok(row.payload.consent_notice_version);assert.match(f.emails[1].body.html,/TikTok/);
});
test('concurrent disjoint PATCH serializes with CAS and retry merges both fields',async()=>{
 const f=fixture();await f.invoke();const results=await Promise.all([f.invoke({...contact,company:'A'},'PATCH'),f.invoke({...contact,url:'https://example.test'},'PATCH')]);
 assert.deepEqual(results.map(r=>r.statusCode).sort(),[200,409]);
 const retry=results[0].statusCode===409?{company:'A'}:{url:'https://example.test'};assert.equal((await f.invoke({...contact,...retry},'PATCH')).statusCode,200);
 const row=f.rows.get(contact.submissionKey);assert.equal(row.payload.company,'A');assert.equal(row.payload.url,'https://example.test/');assert.equal(row.patch_pending,null);assert.equal(f.emails.length,2);
});
test('upstream PATCH success with local checkpoint failure preserves pending patch for exact replay',async()=>{
 let fail=false;const f=fixture({failUpdate:(op,value)=>op==='update'&&fail&&value?.patch_pending===null});await f.invoke();fail=true;
 assert.equal((await f.invoke({...contact,company:'A'},'PATCH')).statusCode,503);let row=f.rows.get(contact.submissionKey);assert.ok(row.patch_pending);
 assert.equal((await f.invoke({...contact,company:'B'},'PATCH')).statusCode,409);row.updated_at=new Date(0).toISOString();fail=false;
 assert.equal((await f.invoke({...contact,company:'A'},'PATCH')).statusCode,200);assert.equal(row.payload.company,'A');
});
test('accepted email followed by durable-checkpoint failure never blindly resends after window',async()=>{
 let fail=true;const f=fixture({failUpdate:(op,value)=>fail&&op==='update'&&!!value?.deliveries?.customer?.providerId});
 assert.equal((await f.invoke()).statusCode,503);const row=f.rows.get(contact.submissionKey);assert.ok(row.deliveries.customer.startedAt);assert.equal(row.deliveries.customer.providerId,undefined);
 row.deliveries.customer.startedAt=new Date(0).toISOString();row.updated_at=new Date(0).toISOString();fail=false;const count=f.emails.filter(e=>e.body.to===contact.email).length;
 assert.equal((await f.invoke()).statusCode,503);assert.equal(f.emails.filter(e=>e.body.to===contact.email).length,count);assert.equal(row.needs_reconciliation,true);
});
test('retention and subject-deletion holds prohibit recovery and enrichment',async()=>{
 const f=fixture();await f.invoke();f.rows.get(contact.submissionKey).deletion_requested_at=new Date().toISOString();assert.equal((await f.invoke()).statusCode,409);assert.equal((await f.invoke({...contact,company:'A'},'PATCH')).statusCode,409);
});

test('CAPI uses original immutable identifiers and records non-2xx without retry duplication',async()=>{
 const f=fixture({env:{META_PIXEL_ID:'fixture',META_CAPI_ACCESS_TOKEN:'fixture'},request:async url=>url.includes('graph.facebook.com')?new Response('{}',{status:500}):new Response(JSON.stringify({ok:true,id:'same-lead'}))});
 assert.equal((await f.invoke({...contact,fbp:'original-fbp',fbc:'original-fbc'})).statusCode,200);let row=f.rows.get(contact.submissionKey);assert.equal(row.deliveries.conversion.status,'failed');assert.equal(row.needs_reconciliation,true);
 const event=f.calls.find(c=>c.body.data)?.body.data[0];assert.equal(event.event_id,'lead:'+contact.submissionKey);assert.equal(event.user_data.fbp,'original-fbp');assert.equal(event.user_data.client_user_agent,'fixture');
 await f.invoke({...contact,fbp:'forged-retry'});assert.equal(f.calls.filter(c=>c.body.data).length,1);
});
test('CAPI timeout after claim retains reconciliation state; retry never resends event',async()=>{
 const f=fixture({env:{META_PIXEL_ID:'fixture',META_CAPI_ACCESS_TOKEN:'fixture'},request:async url=>{if(url.includes('graph.facebook.com'))throw Error('timeout');return new Response(JSON.stringify({ok:true,id:'same-lead'}))}});
 assert.equal((await f.invoke()).statusCode,503);assert.equal(f.rows.get(contact.submissionKey).deliveries.conversion.status,'attempted');assert.equal((await f.invoke()).statusCode,200);assert.equal(f.calls.filter(c=>c.body.data).length,1);assert.equal(f.rows.get(contact.submissionKey).needs_reconciliation,true);
});

test('operator recovers abandoned >24h intake with original key and no email replay',async()=>{
 const f=fixture({request:async()=>{throw Error('studio_down')}});await f.invoke();const row=f.rows.get(contact.submissionKey);row.updated_at=new Date(0).toISOString();row.expires_at=new Date(0).toISOString();
 const recovery=createProgressiveHandler({db:f.db,recoveryKey:contact.submissionKey,env:{MARKETING_STUDIO_LEAD_URL:'https://studio.test/ingest',MARKETING_STUDIO_LEAD_TOKEN:'test',FROM_EMAIL:'from@example.test',SALES_NOTIFY_EMAIL:'sales@example.test'},mail:{emails:{send(){throw Error('must not resend accepted email')}}},request:async()=>new Response(JSON.stringify({ok:true,id:'recovered-original'}))});
 const res={setHeader(){},status(code){this.statusCode=code;return this},json(body){this.body=body;return this}};await recovery({method:'POST',headers:{origin:'https://partneragency.net'},body:{...contact,updateCapability:'0'.repeat(64)}},res);
 assert.equal(res.statusCode,200);assert.equal(f.rows.size,1);assert.equal(row.studio_id,'recovered-original');assert.equal(f.emails.length,2);
});
test('conflicting concurrent profile writes cannot both report success',async()=>{const f=fixture();await f.invoke();const results=await Promise.all([f.invoke({...contact,company:'A'},'PATCH'),f.invoke({...contact,company:'B'},'PATCH')]);assert.deepEqual(results.map(r=>r.statusCode).sort(),[200,409]);assert.equal(f.rows.get(contact.submissionKey).payload.company,results[0].statusCode===200?'A':'B')});
