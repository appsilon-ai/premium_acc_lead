import { MEDIA_ALIASES, REQUESTED_MEDIA, normalizeAdvertiserUrl, consumerEmailDomain, isConsumerEmail } from './lead-input-policy-20261214-v1.js';

const MEDIA_LOGOS=Object.freeze({
  Meta:'/lp/meta/assets/media-slider-v2/meta-tight-v2.png',
  Google:'/lp/meta/assets/media-slider-v2/google-tight-v2.png',
  NAVER:'/lp/meta/assets/media-slider-v2/naver-tight-v2.png',
  Kakao:'/lp/meta/assets/media-slider-v2/kakao-tight-v2.png',
  TikTok:'/lp/meta/assets/media-slider-v2/tiktok-tight-v2.png',
  YouTube:'/logos/supplied-v8/youtube.png',
  '당근':'/logos/media-cutout-v1/danggeun.png',
  Toss:'/logos/supplied-v8/toss-ads.png',
  X:'/logos/supplied-v8/x-ads.png',
  LinkedIn:'/logos/supplied-v8/linkedin.png',
  'Apple Search Ads':'/logos/supplied-v8/apple-search-ads-v1.png',
});

function mediaTileMarkup(media){
  const hasLogo=Boolean(MEDIA_LOGOS[media]);
  const visual=hasLogo
    ?`<img class="requested-media-logo" data-media="${media}" src="${MEDIA_LOGOS[media]}" alt="" loading="eager" decoding="async">`
    :'<span class="requested-media-other" aria-hidden="true">+</span>';
  const nameClass=`requested-media-name${hasLogo?' requested-media-name--sr':''}`;
  return `<label class="requested-media-option"><input type="checkbox" name="requestedMedia" value="${media}"><span class="requested-media-tile">${visual}<span class="${nameClass}">${media}</span><span class="requested-media-check" aria-hidden="true">✓</span></span></label>`;
}

(()=>{try{
  const form=document.getElementById('meta-lead-form');
  const primary=document.getElementById('primary-media');
  const urlInput=document.getElementById('url');
  const emailInput=document.getElementById('email');
  if(!form||!primary||!urlInput)return;

  const mediaField=primary.closest('.bonus-form-field');
  const mediaLabel=mediaField?.querySelector('.bonus-field-label');
  const selectControl=primary.closest('.step-control');
  const budgetLabel=form.querySelector('label[for="budget"]');
  const adProfileStep=mediaField?.closest('.bonus-form-step');
  const stepQuestion=adProfileStep?.querySelector(':scope>.step-question');
  const stepHelp=adProfileStep?.querySelector(':scope>.step-help');
  const group=document.createElement('div');
  group.className='requested-media-grid';
  group.setAttribute('role','group');
  group.innerHTML=REQUESTED_MEDIA.map(mediaTileMarkup).join('');
  for(const logo of group.querySelectorAll('.requested-media-logo')){
    logo.addEventListener('error',()=>{
      logo.hidden=true;
      logo.nextElementSibling?.classList.remove('requested-media-name--sr');
    },{once:true});
  }
  const groupError=document.createElement('p');
  groupError.className='requested-media-error';
  groupError.id='requested-media-error';
  groupError.setAttribute('role','alert');
  group.setAttribute('aria-describedby',groupError.id);
  if(mediaLabel){mediaLabel.removeAttribute('for');mediaLabel.id='requested-media-label';mediaLabel.innerHTML='신청하고 싶은 광고 매체를 모두 선택해주세요. <span>(복수 선택)</span>';group.setAttribute('aria-labelledby',mediaLabel.id)}
  if(budgetLabel)budgetLabel.textContent='선택한 매체 전체의 한 달 평균 광고비는 얼마인가요?';
  if(stepQuestion)stepQuestion.textContent='어떤 매체 혜택이 궁금하세요?';
  if(stepHelp)stepHelp.remove();
  mediaField?.classList.add('requested-media-field');
  if(selectControl)selectControl.hidden=true;
  selectControl?.before(group,groupError);

  const selected=()=>[...group.querySelectorAll('input:checked')].map(input=>input.value);
  function syncPrimaryOptions(preferred=''){
    const values=selected();
    const current=preferred||primary.value;
    primary.innerHTML='<option value="">선택해주세요</option>'+values.map(media=>`<option value="${media}">${media}</option>`).join('');
    if(values.includes(current))primary.value=current;
    else if(values.length)primary.value=values[0];
    else primary.value='';
    primary.setCustomValidity(values.length?'':'신청할 광고 매체를 한 개 이상 선택해주세요.');
    groupError.textContent='';
    group.querySelectorAll('input').forEach(input=>input.removeAttribute('aria-invalid'));
    primary.dispatchEvent(new Event('change',{bubbles:true}));
  }
  group.addEventListener('change',()=>syncPrimaryOptions());
  syncPrimaryOptions();

  function urlMessage(result){
    return result.error==='generic'||result.error==='placeholder'
      ?'회사·브랜드의 실제 웹사이트 또는 앱스토어 상세 링크를 입력해주세요. 포털·매체 홈페이지는 사용할 수 없습니다.'
      :'올바른 웹사이트 또는 앱스토어 주소를 입력해주세요.';
  }
  function validateUrl(commit=false){
    const result=normalizeAdvertiserUrl(urlInput.value);
    const message=result.ok?'':urlMessage(result);
    urlInput.setCustomValidity(message);
    if(result.ok&&commit)urlInput.value=result.value;
    return result.ok?null:{control:urlInput,message};
  }
  urlInput.addEventListener('input',()=>urlInput.setCustomValidity(''));
  urlInput.addEventListener('blur',()=>validateUrl(true));

  function mediaInvalid(){
    if(selected().length)return null;
    const control=group.querySelector('input');
    groupError.textContent='신청할 광고 매체를 한 개 이상 선택해주세요.';
    control?.setAttribute('aria-invalid','true');
    return{control,message:groupError.textContent};
  }
  function customInvalid(step){
    if(step?.dataset.formStep==='ad-profile')return mediaInvalid();
    if(step?.contains(urlInput))return validateUrl(true);
    return null;
  }
  function selectMedia(value,{setPrimary=true}={}){
    const mapped=MEDIA_ALIASES.get(value)||value;
    const target=[...group.querySelectorAll('input')].find(input=>input.value===mapped)||[...group.querySelectorAll('input')].find(input=>input.value==='기타');
    if(target&&!target.checked){target.checked=true;syncPrimaryOptions(setPrimary?target.value:'')}
    else if(target&&setPrimary&&selected().includes(target.value)){syncPrimaryOptions(target.value)}
  }
  function reset(){
    group.querySelectorAll('input').forEach(input=>{input.checked=false;input.removeAttribute('aria-invalid')});
    groupError.textContent='';urlInput.setCustomValidity('');syncPrimaryOptions();
  }
  function showCustomInvalid(step,invalid){
    const stepError=step?.querySelector(':scope>.step-error');
    if(stepError)stepError.textContent=invalid.message;
    invalid.control?.focus({preventScroll:true});
  }
  form.querySelector('.wizard-next')?.addEventListener('click',event=>{
    const step=form.querySelector('.bonus-form-step:not([hidden])');
    const invalid=customInvalid(step);
    if(!invalid)return;
    event.preventDefault();event.stopImmediatePropagation();showCustomInvalid(step,invalid);
  },true);
  form.querySelector('.wizard-back')?.addEventListener('click',()=>setTimeout(()=>group.querySelector('input')?.focus({preventScroll:true}),100));
  form.addEventListener('submit',event=>{
    const step=form.querySelector('.bonus-form-step:not([hidden])');
    const invalid=customInvalid(step);
    if(!invalid)return;
    event.preventDefault();event.stopImmediatePropagation();showCustomInvalid(step,invalid);
  },true);
  function confirmConsumerEmail(){
    if(!emailInput)return true;
    const value=String(emailInput.value||'').trim().toLowerCase();
    if(!value||!isConsumerEmail(value)||emailInput.dataset.warnedEmail===value)return true;
    const domain=consumerEmailDomain(value);
    const ok=window.confirm(`회사 이메일이 아닌 상용 이메일(${domain})을 입력하셨습니다.\n소개서나 리워드 지급 안내가 누락될 수 있습니다.\n이 이메일 주소로 계속 진행할까요?`);
    if(ok)emailInput.dataset.warnedEmail=value;
    else emailInput.focus({preventScroll:true});
    return ok;
  }
  if(emailInput){
    emailInput.addEventListener('change',()=>{
      if(emailInput.checkValidity())confirmConsumerEmail();
    });
    emailInput.addEventListener('input',()=>{
      const value=String(emailInput.value||'').trim().toLowerCase();
      if(emailInput.dataset.warnedEmail!==value)delete emailInput.dataset.warnedEmail;
    });
    form.addEventListener('submit',event=>{
      if(!emailInput.value||!emailInput.checkValidity())return;
      if(confirmConsumerEmail())return;
      event.preventDefault();event.stopImmediatePropagation();
    },true);
  }
  const normalizeMediaName=value=>MEDIA_ALIASES.get(value)||value;
  window.twoStepLeadControls={requestedMedia:selected,normalizeMediaName,normalizeUrl:normalizeAdvertiserUrl,customInvalid,selectMedia,reset,isConsumerEmail,consumerEmailDomain};
}catch(error){window.twoStepLeadControlsInitError={name:error?.name||'Error',message:error?.message||String(error)};console.error('[two-step-lead-controls] init failed',error)}})();
