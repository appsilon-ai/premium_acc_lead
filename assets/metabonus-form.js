(()=>{
const leadForm=document.getElementById('meta-lead-form');
const formSteps=[...leadForm.querySelectorAll('[data-form-step]')];
const honeypot=document.createElement('input');honeypot.name='website';honeypot.tabIndex=-1;honeypot.autocomplete='off';honeypot.setAttribute('aria-hidden','true');honeypot.style.display='none';leadForm.append(honeypot);
const stepCount=document.getElementById('form-step-count');
const wizardBack=leadForm.querySelector('.wizard-back'),wizardNext=leadForm.querySelector('.wizard-next');
const status=document.getElementById('form-status');
let currentFormStep=0,leadSaved=false,submitting=false;
const draftKey='metabonus_intake_capability_v1';
let draft;try{draft=JSON.parse(sessionStorage.getItem(draftKey)||'null')}catch{}
if(!draft||typeof draft.key!=='string'||typeof draft.capability!=='string')draft={key:crypto.randomUUID(),capability:Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join(''),expiresAt:Date.now()+86400000,saved:false};
const submissionKey=draft.key,updateCapability=draft.capability;leadSaved=draft.saved===true;
const enrichmentExpired=draft.expiresAt<=Date.now();
function saveDraft(){try{sessionStorage.setItem(draftKey,JSON.stringify(draft))}catch{}}
saveDraft();
function setFormStep(index,focus=false){
 currentFormStep=index;formSteps.forEach((step,i)=>step.hidden=i!==index);stepCount.textContent=(index+1)+' / 3';
 leadForm.querySelector('.form-progress').setAttribute('aria-valuenow',String(index+1));leadForm.querySelector('.form-progress-bar').style.width=((index+1)/3*100)+'%';
 wizardBack.hidden=index===0||leadSaved;wizardNext.hidden=index!==0;
 if(focus)formSteps[index].querySelector('input,select')?.focus({preventScroll:true});
 track('form_step_view',{step:formSteps[index].dataset.formStep,step_number:index+1});
}
function validateFormStep(index){const invalid=[...formSteps[index].querySelectorAll('input,select')].find(c=>!c.checkValidity());if(invalid){invalid.reportValidity();return false}return true}
wizardNext.addEventListener('click',()=>{if(validateFormStep(0))setFormStep(1,true)});
wizardBack.addEventListener('click',()=>setFormStep(0,true));
leadForm.querySelector('.wizard-skip').addEventListener('click',()=>{formSteps[2].hidden=true;status.className='form-status is-success';status.textContent='신청은 접수되었습니다. 평일 24시간 이내 담당자가 연락드립니다.'});
leadForm.addEventListener('submit',async event=>{
 event.preventDefault();if(submitting)return;
 if(currentFormStep===0){if(validateFormStep(0))setFormStep(1,true);return}
 if(!validateFormStep(currentFormStep)||(!leadSaved&&!validateFormStep(0)))return;
 const fd=new FormData(leadForm),button=event.submitter||formSteps[currentFormStep].querySelector('button[type="submit"]');
 const mediaSelections=window.getMediaSelections?window.getMediaSelections():[];
 const metaIds=metaBrowserIdentifiers();
 const payload=leadSaved?{submissionKey,updateCapability,company:fd.get('company'),industry:fd.get('industry'),url:fd.get('url')}:{
 landingExperiment:window.metaLandingExperiment?.id||'none',landingVariant:window.metaLandingExperiment?.variant||'none',intakeStage:'contact',website:String(fd.get('website')||''),consent:fd.get('consent')==='on',submissionKey,updateCapability,name:fd.get('name'),phone:fd.get('phone'),email:fd.get('email'),budget:String(fd.get('budget')||''),
 selectedMedia:mediaSelections,services:mediaSelections.length?mediaSelections.map(item=>item.media):['Meta'],pageUrl:location.href,source:document.referrer||'direct',utm:location.search,fbp:metaIds.fbp,fbc:metaIds.fbc};
 const enriching=leadSaved;submitting=true;button.disabled=true;status.textContent='저장 중입니다.';
 try{
 const response=await fetch('/api/lead-progressive',{method:enriching?'PATCH':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
 const result=await response.json();if(!response.ok||result.success!==true)throw new Error(result.error||'request_failed');
 status.className='form-status is-success';
 if(enriching){status.textContent='추가 정보가 저장되었습니다. 적용 가능 여부는 검토 후 안내드립니다.';button.textContent='저장 완료';return}
 leadSaved=true;draft.saved=true;saveDraft();setFormStep(2,true);status.textContent='진단 신청이 접수되었습니다. 추가 정보는 선택사항입니다.';
 if(!result.duplicate){const amount=Number(payload.budget);track('form_submit_success',{budget_tier:amount>=10000?'over1e':amount>=5000?'5k-1e':amount>=1000?'1k-5k':'under1k',budget_manwon:amount,value:amount>=10000?1000:amount>=5000?200:amount>=1000?50:10,currency:'KRW',event_id:'lead:'+submissionKey})}
 }catch(error){status.className='form-status is-error';status.textContent=enriching?'신청 접수는 유지됩니다. 추가 정보 저장만 다시 시도해 주세요.':'접수 확인이 지연되고 있습니다. 같은 화면에서 잠시 후 다시 시도해 주세요.';button.disabled=false;track('form_submit_error',{stage:enriching?'enrich':'contact'})}
 finally{submitting=false}
});
setFormStep(leadSaved?2:0);
if(leadSaved&&enrichmentExpired){formSteps[2].hidden=true;status.textContent='기존 신청 접수는 유지됩니다. 추가 정보 입력 기한이 지나 담당자에게 문의해 주세요.';}
})();
