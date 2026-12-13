import { createClient } from '@supabase/supabase-js';
import { Resend } from 'resend';
import crypto from 'node:crypto';

const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const clean = (value, max=200) => typeof value === 'string' ? value.trim().slice(0,max) : '';
const escape = value => String(value || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const restrictedPattern = /casino|betting|gambl|porn|adult|토토|카지노|성인|야동|대부|사채|현금화|replica|짝퉁|다단계|코인리딩/i;
export function validateContact(body) {
  const name=clean(body.name,100), email=clean(body.email).toLowerCase(), phone=clean(body.phone,30).replace(/\D/g,''), budget=clean(body.budget,12);
  if(!name || !/^\S+@\S+\.\S+$/.test(email) || !/^\d{10,15}$/.test(phone) || !/^\d+$/.test(budget) || Number(budget)>999999999 || body.consent!==true) return null;
  return {name,email,phone,budget};
}
export function validateEnrichment(body) {
  const company=clean(body.company), raw=clean(body.url,1000);
  const allowedIndustries=['이커머스','게임·앱','패션·뷰티','F&B','교육','B2B','콘텐츠·미디어','기타'];
  const industry=body.industry==='미입력'?'':clean(body.industry,100);
  if(industry&&!allowedIndustries.includes(industry))return null;
  let url='';
  if(raw){try{const parsed=new URL(raw);if(!['https:','http:'].includes(parsed.protocol)||parsed.username||parsed.password) return null;url=parsed.href}catch{return null}}
  return {...(company?{company}:{}),...(industry?{industry}:{}),...(url?{urls:[url],url}:{}),...(url?{restricted:restrictedPattern.test(url),restricted_reasons:restrictedPattern.test(url)?[{reason:'restricted_keyword_review'}]:[]}: {})};
}
function trustedPage(value){try{const u=new URL(value);return ['partneragency.net','www.partneragency.net','localhost','127.0.0.1'].includes(u.hostname)&&u.pathname.replace(/\/+$/,'')==='/lp/metabonus'}catch{return false}}
export function createProgressiveHandler({db,mail,request=fetch,env=process.env,recoveryKey=null}) {
  const table=()=>db.from('progressive_lead_intakes');
  const studio=async(method,payload)=>{
    if(!env.MARKETING_STUDIO_LEAD_URL||!env.MARKETING_STUDIO_LEAD_TOKEN)throw new Error('studio_unconfigured');
    const response=await request(env.MARKETING_STUDIO_LEAD_URL,{method,headers:{'Content-Type':'application/json',Authorization:'Bearer '+env.MARKETING_STUDIO_LEAD_TOKEN},body:JSON.stringify(payload),signal:AbortSignal.timeout(6000)});
    const result=await response.json();if(!response.ok||result.ok!==true)throw new Error('studio_unavailable');return result;
  };
  return async function handler(req,res){
    res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
    if(!['POST','PATCH'].includes(req.method))return res.status(405).json({error:'method_not_allowed'});
    const body=req.body||{};
    const origin=String(req.headers.origin||'');
    if(!['https://partneragency.net','https://www.partneragency.net',...(env.NODE_ENV==='test'?['http://localhost:3000']:[])].includes(origin))return res.status(403).json({error:'origin_not_allowed'});
    if(body.website)return res.status(400).json({error:'invalid_submission'});
    if(JSON.stringify(body).length>16000)return res.status(413).json({error:'payload_too_large'});
    const key=clean(body.submissionKey,128), capability=clean(body.updateCapability,128);
    if(!/^[a-zA-Z0-9:_-]{16,128}$/.test(key)||!/^[a-f0-9]{64}$/.test(capability))return res.status(400).json({error:'invalid_capability'});
    const capabilityHash=hash(capability);
    const operatorRecovery=recoveryKey===key;
    try {
      if(req.method==='PATCH'){
        const {data:row,error}=await table().select('*').eq('submission_key',key).maybeSingle();
        if(error)throw error;
        if(!row||row.capability_hash!==capabilityHash||Date.parse(row.expires_at)<=Date.now())return res.status(403).json({error:'invalid_capability'});
        if(row.deletion_requested_at||row.legal_hold||Date.parse(row.retention_until)<=Date.now())return res.status(409).json({error:'intake_on_hold'});
        if(row.state!=='complete')return res.status(409).json({error:'intake_pending'});
        const patch=validateEnrichment(body);if(!patch)return res.status(400).json({error:'invalid_url'});
        if(!Object.keys(patch).length)return res.status(200).json({success:true,unchanged:true});
        const patchHash=hash(JSON.stringify(patch));
        if(row.patch_pending&&(row.patch_pending.hash!==patchHash||Date.now()-Date.parse(row.updated_at)<60000))return res.status(409).json({error:'enrichment_pending'});
        const version=(row.version||0)+1;
        const pending={hash:patchHash,patch};
        const {data:claimed,error:claimError}=await table().update({version,patch_pending:pending,updated_at:new Date().toISOString()}).eq('submission_key',key).eq('version',row.version||0).select('submission_key');
        if(claimError)throw claimError;if(!claimed?.length)return res.status(409).json({error:'enrichment_pending'});
        // A failed checkpoint keeps the same pending patch for safe replay, never a new conflicting patch.
        const {url:localUrl,restricted_reasons:localReasons,...upstreamPatch}=patch;
        const result=await studio('PATCH',{submission_key:key,source_repo:'premium_acc_lead',...upstreamPatch});
        const payload={...row.payload,...patch};
        const {data:saved,error:saveError}=await table().update({payload,patch_pending:null,version:version+1,screening_status:patch.urls?'review_required':row.screening_status,updated_at:new Date().toISOString()}).eq('submission_key',key).eq('version',version).select('submission_key');
        if(saveError)throw saveError;if(!saved?.length)return res.status(409).json({error:'enrichment_pending'});
        return res.status(200).json({success:true,restricted:result.restricted===true||patch.restricted===true});
      }
      const contact=validateContact(body);
      if(!contact||body.intakeStage!=='contact'||!trustedPage(body.pageUrl))return res.status(400).json({error:'invalid_contact'});
      const fingerprint=hash(JSON.stringify(contact));
      const selectedMedia=Array.isArray(body.selectedMedia)?body.selectedMedia.slice(0,30).map(v=>({media:clean(v.media,100),monthlyBudgetManwon:Number(v.monthlyBudgetManwon)||0})):[];
      const payload={...contact,company:'',industry:'',urls:[],url:'',restricted:false,restricted_reasons:[],lead_priority:'PENDING_REVIEW',intake_stage:'contact',consent:true,source_repo:'premium_acc_lead',submission_key:key,page_url:clean(body.pageUrl,1000),source:clean(body.source,500),utm:clean(body.utm,500),services:Array.isArray(body.services)?body.services.slice(0,30).map(v=>clean(v,100)):['Meta'],selectedMedia,serviceType:['계정 임대만'],payment:['카드 해외 결제'],notes:'연락처 접수 완료 · 회사/업종/URL 미입력 · 업종 심사 대기 · 실험: '+clean(body.landingExperiment,80)+' / '+clean(body.landingVariant,30)+' · 희망 매체(만원): '+selectedMedia.map(v=>v.media+' '+v.monthlyBudgetManwon).join(', '),consent_notice_version:'privacy-policy-2years-20261213',original_attribution:{ip:clean(String(req.headers['x-forwarded-for']||'').split(',')[0],100),ua:clean(req.headers['user-agent'],500),fbp:clean(body.fbp,300),fbc:clean(body.fbc,300)},submitted_at:new Date().toISOString()};
      const {data:existing,error:existingError}=await table().select('*').eq('submission_key',key).maybeSingle();if(existingError)throw existingError;
      if(existing&&(existing.deletion_requested_at||existing.legal_hold||Date.parse(existing.retention_until)<=Date.now()))return res.status(409).json({error:'intake_on_hold'});
      if(operatorRecovery&&!existing)return res.status(404).json({error:'intake_not_found'});
      if(!existing){
        const ip=clean(String(req.headers['x-forwarded-for']||'').split(',')[0],100)||'unknown';
        const {data:quota,error:quotaError}=await db.rpc('consume_progressive_intake_quota',{p_ip_hash:hash(ip),p_contact_hash:hash(contact.email)});
        if(quotaError)throw quotaError;if(quota!==true)return res.status(429).json({error:'intake_rate_limited',retryAfter:3600});
      }
      let deliveries={};
      const {error:claimError}=await table().insert({submission_key:key,capability_hash:capabilityHash,payload_hash:fingerprint,payload});
      if(claimError){
        if(claimError.code!=='23505')throw claimError;
        const {data:row,error}=await table().select('*').eq('submission_key',key).maybeSingle();if(error)throw error;
        if(!row||(!operatorRecovery&&row.capability_hash!==capabilityHash)||row.payload_hash!==fingerprint)return res.status(409).json({error:'submission_conflict'});
        if(row.state==='complete')return res.status(200).json({...row.response,duplicate:true});
        if(row.state==='processing'&&Date.now()-Date.parse(row.updated_at)<60000)return res.status(409).json({error:'intake_pending'});
        const {data:lock,error:lockError}=await table().update({state:'processing',version:(row.version||0)+1,updated_at:new Date().toISOString()}).eq('submission_key',key).eq('version',row.version||0).select('submission_key');
        if(lockError)throw lockError;if(!lock?.length)return res.status(409).json({error:'intake_pending'});
        Object.assign(payload,row.payload);
        deliveries=row.deliveries||{};
      }
      // Durable per-channel acceptance markers outlive the provider's 24h dedupe window.
      const deliver=async(channel,body)=>{
        const previous=deliveries[channel];
        if(previous?.providerId)return;
        if(previous?.startedAt && Date.now()-Date.parse(previous.startedAt)>=23*60*60*1000)throw new Error('delivery_reconciliation_required');
        if(!previous){deliveries[channel]={startedAt:new Date().toISOString()};const {error}=await table().update({deliveries}).eq('submission_key',key);if(error)throw error;}
        const sent=await mail.emails.send(body,{idempotencyKey:'progressive-'+channel+'-'+key});
        if(sent.error||!sent.data?.id)throw new Error(channel+'_delivery_incomplete');
        deliveries[channel]={...deliveries[channel],providerId:sent.data.id,acceptedAt:new Date().toISOString()};
        const {error}=await table().update({deliveries}).eq('submission_key',key);if(error)throw error;
      };
      try {
        const failures=[];
        const attempt=async(channel,fn)=>{try{await fn()}catch(error){failures.push(channel+':'+error.message)}};
        let result={id:existing?.studio_id,receipt:existing?.response?.receipt};
        if(!result.id)await attempt('studio',async()=>{result=await studio('POST',payload);if(!result.id)throw new Error('studio_missing_id');const {error}=await table().update({studio_id:result.id}).eq('submission_key',key);if(error)throw error});
        const from=env.FROM_EMAIL;
        const common='<p>담당자: '+escape(payload.name)+'</p><p>월 광고비: '+escape(payload.budget)+'만원</p><p>회사·업종·광고 주소는 선택 입력이며, 적용 가능 여부는 검토 후 안내합니다.</p>';

        if(!from||!env.SALES_NOTIFY_EMAIL)failures.push('email:email_unconfigured');else{
          await attempt('customer',async()=>{await deliver('customer',{from:'APPSILON <'+from+'>',to:payload.email,subject:'[APPSILON] 무료 진단 신청이 접수되었습니다',html:'<h2>신청 접수 완료</h2>'+common+'<p>평일 24시간 이내 담당자가 연락드립니다. 소개서·제안서는 담당자 확인 후 안내합니다.</p>'});});
          await attempt('sales',async()=>{await deliver('sales',{from:'APPSILON <'+from+'>',to:env.SALES_NOTIFY_EMAIL,replyTo:payload.email,subject:'[신규 리드 · 심사 대기] '+payload.name,html:common+'<p>전화: '+escape(payload.phone)+'</p><p>이메일: '+escape(payload.email)+'</p><p>'+escape(payload.notes)+'</p><p>유입: '+escape(payload.source)+' '+escape(payload.utm)+'</p>'});});
        }
        if(failures.length){const reason=failures.join(';').slice(0,500);const {error}=await table().update({state:'retryable',last_error:reason,needs_reconciliation:reason.includes('reconciliation_required'),next_attempt_at:new Date(Date.now()+3600000).toISOString(),updated_at:new Date().toISOString()}).eq('submission_key',key);if(error)throw error;return res.status(503).json({error:'intake_recovery_pending',receiptKey:key});}
        // Stable event ID preserves browser/server deduplication on recoverable retries.
        if(env.META_PIXEL_ID&&env.META_CAPI_ACCESS_TOKEN&&!deliveries.conversion){
          deliveries.conversion={startedAt:new Date().toISOString(),status:'attempted'};
          const {error:conversionClaimError}=await table().update({deliveries}).eq('submission_key',key);if(conversionClaimError)throw conversionClaimError;
          const amount=Number(payload.budget),value=amount>=10000?1000:amount>=5000?200:amount>=1000?50:10;
          const user_data={em:[hash(payload.email)],ph:[hash(payload.phone)],client_ip_address:payload.original_attribution?.ip,client_user_agent:payload.original_attribution?.ua};
          for(const id of ['fbp','fbc'])if(payload.original_attribution?.[id])user_data[id]=payload.original_attribution[id];
          const conversion=await request('https://graph.facebook.com/v24.0/'+env.META_PIXEL_ID+'/events?access_token='+env.META_CAPI_ACCESS_TOKEN,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data:[{event_name:'Lead',event_id:'lead:'+key,event_time:Math.floor(Date.now()/1000),action_source:'website',event_source_url:payload.page_url,user_data,custom_data:{value,currency:'KRW',budget_manwon:amount}}]}),signal:AbortSignal.timeout(4000)});
          deliveries.conversion.status=conversion.ok?'accepted':'failed';
          const {error:conversionSaveError}=await table().update({deliveries}).eq('submission_key',key);if(conversionSaveError)throw conversionSaveError;
        }
        const response={success:true,duplicate:false,restricted:false,screeningPending:true,receipt:result.receipt||null};
        const conversionUnconfirmed=!!deliveries.conversion&&deliveries.conversion.status!=='accepted';
        const {error}=await table().update({state:'complete',studio_id:result.id,response,last_error:conversionUnconfirmed?'conversion_reconciliation_required':null,needs_reconciliation:conversionUnconfirmed,next_attempt_at:null,updated_at:new Date().toISOString()}).eq('submission_key',key);if(error)throw error;
        return res.status(200).json(response);
      }catch(error){await table().update({state:'retryable',last_error:String(error.message).slice(0,500),needs_reconciliation:true,next_attempt_at:new Date(Date.now()+3600000).toISOString(),updated_at:new Date().toISOString()}).eq('submission_key',key);throw error}
    }catch(error){console.error('[PROGRESSIVE_LEAD] request incomplete:',error.message);return res.status(503).json({error:'intake_temporarily_unavailable'})}
  };
}
let liveHandler;
export default async function handler(req,res){
  if(process.env.PROGRESSIVE_INTAKE_ENABLED!=='true')return res.status(503).json({error:'intake_not_enabled'});
  liveHandler ||= createProgressiveHandler({db:createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}}),mail:new Resend(process.env.RESEND_API_KEY)});
  return liveHandler(req,res);
}
