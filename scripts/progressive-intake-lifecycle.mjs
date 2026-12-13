// Pure planner and injected coordinator. No production adapter or scheduler is enabled here.
export function privacyPlan(row,{now=Date.now(),requestVerified=false}={}){
 if(row.legal_hold)return {action:'hold',reason:'documented_legal_hold'};
 const expired=Number.isFinite(Date.parse(row.retention_until))&&Date.parse(row.retention_until)<=now;
 if(!expired&&!requestVerified)return {action:'retain'};
 return {action:'erase',key:row.submission_key,studioId:row.studio_id||null,
   targets:['studio_lead_and_contact_sync','notification_outbox_and_provider_records','landing_backup_and_response','backup_restore_tombstone'],
   reason:expired?'consent_retention_expired':'verified_subject_request'};
}
export async function executePrivacyPlan(plan,adapters,{approved=false}={}){
 if(plan.action!=='erase'||!approved)return {executed:false,plan};
 // A design-only gate: every owning service must provide an approved, idempotent adapter.
 for(const target of plan.targets)if(typeof adapters[target]!=='function')throw new Error('missing_privacy_adapter:'+target);
 // Shared deletion hold prevents ingestion/recovery resurrecting a record across services.
 if(typeof adapters.acquireDeletionHold!=='function')throw new Error('missing_deletion_hold');
 const hold=await adapters.acquireDeletionHold(plan.key);if(!hold?.ok)throw new Error('deletion_hold_failed');
 const receipts=[];
 for(const target of plan.targets){const receipt=await adapters[target](plan);if(!receipt?.ok)throw new Error('privacy_incomplete:'+target);receipts.push({target,id:receipt.id});}
 return {executed:true,receipts};
}
export function recoverySummary(rows,now=Date.now()){
 return rows.filter(r=>r.state!=='complete'||r.patch_pending||r.needs_reconciliation).map(r=>({key:r.submission_key,state:r.state,
   error:r.last_error||null,requiresHuman:!!r.needs_reconciliation||!!r.patch_pending,
   overdue:now-Date.parse(r.created_at)>=60*60*1000}));
}
