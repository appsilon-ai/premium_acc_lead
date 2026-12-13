// Operator-only CLI. Default is read-only. Uses existing environment credentials; prints no PII.
import {createClient} from '@supabase/supabase-js';
import {Resend} from 'resend';
import {createProgressiveHandler} from '../api/lead-progressive.js';
import {privacyPlan,recoverySummary} from './progressive-intake-lifecycle.mjs';
const db=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}});
const [action='list',key,approval]=process.argv.slice(2);
if(action==='list'){
 const {data,error}=await db.from('progressive_lead_intakes').select('submission_key,state,last_error,needs_reconciliation,patch_pending,created_at').or('state.neq.complete,needs_reconciliation.eq.true,patch_pending.not.is.null').order('created_at').limit(100);
 if(error)throw error;console.log(JSON.stringify(recoverySummary(data)));
}else if(['retry','privacy-plan'].includes(action)){
 const {data:row,error}=await db.from('progressive_lead_intakes').select('*').eq('submission_key',key).single();if(error)throw error;
 if(action==='privacy-plan')console.log(JSON.stringify(privacyPlan(row)));
 else{
  if(approval!=='--approved-retry')throw new Error('explicit operator approval required');
  if(row.deletion_requested_at||row.legal_hold||row.patch_pending||row.needs_reconciliation)throw new Error('manual reconciliation required; no retry sent');
  const handler=createProgressiveHandler({db,mail:new Resend(process.env.RESEND_API_KEY),recoveryKey:key});
  const res={setHeader(){},status(code){this.code=code;return this},json(body){console.log(JSON.stringify({status:this.code,error:body.error||null,success:body.success===true}));return this}};
  await handler({method:'POST',headers:{origin:'https://partneragency.net'},body:{...row.payload,pageUrl:row.payload.page_url,intakeStage:'contact',submissionKey:key,updateCapability:'0'.repeat(64)}},res);
 }
}else throw new Error('supported: list | retry KEY --approved-retry | privacy-plan KEY');
