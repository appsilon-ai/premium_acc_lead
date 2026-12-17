(()=>{
  if(document.documentElement.dataset.accountRentalChatInitialized==='true')return;
  document.documentElement.dataset.accountRentalChatInitialized='true';
  const knowledge=[
    {id:'operation',q:'광고 운영은 누가 하나요?'},
    {id:'migration',q:'기존 캠페인과 자산을 이전할 수 있나요?'},
    {id:'postpaid',q:'후불로 결제할 수 있나요?'},
    {id:'reward',q:'리워드는 어떻게 정산하나요?'},
    {id:'tax',q:'세금계산서와 회계 처리는 어떻게 되나요?'}
  ];
  const history=[];
  let started=false;
  let previewUsed=false;
  let busy=false;
  let handoffOnly=false;
  let handoffNoticeShown=false;
  const track=(event,intent)=>{window.dataLayer=window.dataLayer||[];window.dataLayer.push({event,event_source:'account_rental_ai_chat',intent_code:intent})};
  const shell=document.createElement('div');
  shell.innerHTML='<button class="ar-chat-toggle" type="button" aria-label="AI 상담 즉시 답변, 계정 상담 도우미 열기" aria-expanded="false" aria-controls="ar-chat-panel"><span class="ar-ai-orb ar-ai-orb--launcher" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span><span class="ar-chat-toggle__label"><strong>AI 상담</strong><small>즉시 답변</small></span><span class="ar-chat-toggle__dock-label">AI채팅문의</span></button><section class="ar-chat" id="ar-chat-panel" role="dialog" aria-modal="false" aria-labelledby="ar-chat-title" data-clarity-mask="true" data-hj-suppress hidden><header class="ar-chat__head"><div class="ar-chat__head-copy"><div class="ar-chat__title-row"><strong id="ar-chat-title">계정 상담 도우미</strong><span class="ar-chat__status"><i aria-hidden="true"></i>AI 즉시 답변</span></div><span class="ar-chat__subtitle">첫 질문은 연락처 없이 바로 답변해 드립니다.</span></div><button class="ar-chat__close" type="button" aria-label="상담창 닫기">×</button></header><div class="ar-chat__conversation"><div class="ar-chat__body" aria-live="polite"><div class="ar-chat__message">가장 궁금한 내용 하나를 먼저 물어보세요. 첫 답변을 확인한 뒤 이름과 전화번호만 입력하면 상담을 이어갈 수 있습니다.</div><div class="ar-chat__quick"></div></div><form class="ar-chat__gate" data-clarity-mask="true" data-hj-suppress hidden><div class="ar-chat__gate-copy"><strong>답변을 더 이어가시겠어요?</strong><span>이름과 전화번호를 남기면 최대 8개 질문까지 이어서 답변해 드립니다.</span></div><label>이름<input name="name" autocomplete="name" maxlength="100" placeholder="홍길동" required></label><label>전화번호<input name="phone" type="tel" autocomplete="tel" inputmode="tel" maxlength="20" placeholder="010-0000-0000" required></label><label class="ar-chat__honeypot" aria-hidden="true">웹사이트<input name="website" tabindex="-1" autocomplete="off"></label><label class="ar-chat__consent"><input name="consent" type="checkbox" required><span><a href="/#privacy-policy" target="_blank" rel="noopener">개인정보 수집·이용 안내</a>에 동의하고 상담을 접수합니다.</span></label><p class="ar-chat__error" role="alert"></p><button type="submit">상담 이어가기</button><a class="ar-chat__gate-handoff" href="#apply" hidden>기존 상담 폼으로 접수하기</a></form><form class="ar-chat__form"><label class="sr-only" for="ar-chat-input" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)">질문 입력</label><input id="ar-chat-input" maxlength="500" autocomplete="off" placeholder="예: 광고비가 2억이면 충전 조건이 어떻게 되나요?"><button type="submit">질문</button></form><a class="ar-chat__handoff" href="#" hidden>상담 접수 상태 확인</a><p class="ar-chat__notice">질문은 AI 답변 생성을 위해 국외에서 일시 처리될 수 있으나 저장하지 않습니다. 전화번호·계정 ID 등 개인정보는 질문에 입력하지 마세요.</p></div></section>';
  // Official Kakao Channel chat artwork; plain link needs no SDK or customer data.
  const kakaoLink=className=>{
    const link=document.createElement('a');
    link.className=className;
    link.href='https://pf.kakao.com/_myBxan/chat';
    link.target='_blank';
    link.rel='noopener noreferrer';
    link.setAttribute('aria-label','카카오톡 채널 채팅 (새 창)');
    const image=document.createElement('img');
    image.src='/assets/kakao-channel-chat.png';
    image.width=104;image.height=48;
    image.alt='카카오톡 채널 채팅';
    link.append(image);
    return link;
  };
  const launchers=document.createElement('div');
  launchers.className='ar-contact-launchers';
  launchers.dataset.release='kakao-chat-pair-v1';
  launchers.append(shell.querySelector('.ar-chat-toggle'),kakaoLink('ar-kakao-chat'));
  const kakaoOption=document.createElement('div');
  kakaoOption.className='ar-chat__kakao-option';
  kakaoOption.append(kakaoLink('ar-kakao-chat ar-kakao-chat--panel'));
  const kakaoNote=document.createElement('span');
  kakaoNote.textContent='카카오톡으로 문의할 수 있습니다. AI 대화는 자동 전달되지 않습니다.';
  kakaoOption.append(kakaoNote);
  shell.querySelector('.ar-chat__head').after(kakaoOption);
  document.body.append(launchers,...shell.children);
  // Mobile: dock AI + Kakao inside the page's existing fixed lead CTA bar instead of floating over content.
  const dockHost=document.querySelector('.sticky-mobile, .sticky-cta');
  const dockQuery=dockHost?matchMedia(dockHost.classList.contains('sticky-mobile')?'(max-width:700px)':'(max-width:640px)'):null;
  launchers.dataset.dock='bottom-bar-dock-v2';
  const dockToggle=launchers.querySelector('.ar-chat-toggle');
  const dockKakao=launchers.querySelector('.ar-kakao-chat');
  const kakaoDockLabel=document.createElement('span');
  kakaoDockLabel.className='ar-kakao-chat__dock';
  kakaoDockLabel.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 3.2C6.6 3.2 2.2 6.6 2.2 10.9c0 2.8 1.9 5.2 4.7 6.6l-1 3.6c-.1.3.3.6.6.4l4.2-2.8c.4 0 .9.1 1.3.1 5.4 0 9.8-3.4 9.8-7.8S17.4 3.2 12 3.2z"/></svg><span>카카오문의</span>';
  dockKakao.append(kakaoDockLabel);
  const syncDock=()=>{
    const docked=Boolean(dockQuery&&dockQuery.matches);
    // Meta landings (.sticky-cta): 문의하기 → AI채팅문의 → 카카오문의, three equal buttons.
    const ctaRow=docked&&dockHost.classList.contains('sticky-cta');
    if(ctaRow&&dockHost.lastElementChild!==launchers)dockHost.append(launchers);
    else if(docked&&!ctaRow&&launchers.parentElement!==dockHost)dockHost.prepend(launchers);
    else if(!docked&&launchers.parentElement!==document.body)document.body.append(launchers);
    launchers.classList.toggle('is-docked',docked);
    launchers.classList.toggle('is-cta-row',ctaRow);
    dockToggle.setAttribute('aria-label',ctaRow?'AI채팅문의, 계정 상담 도우미 열기':'AI 상담 즉시 답변, 계정 상담 도우미 열기');
    dockKakao.setAttribute('aria-label',ctaRow?'카카오문의, 카카오톡 채널 채팅 (새 창)':'카카오톡 채널 채팅 (새 창)');
    if(dockHost)dockHost.classList.toggle('has-ar-dock',docked);
    document.documentElement.classList.toggle('ar-bottom-dock',docked);
  };
  syncDock();
  if(dockQuery)dockQuery.addEventListener('change',syncDock);
  const toggle=document.querySelector('.ar-chat-toggle');
  const panel=document.querySelector('.ar-chat');
  const close=document.querySelector('.ar-chat__close');
  const gate=document.querySelector('.ar-chat__gate');
  const gateError=document.querySelector('.ar-chat__error');
  const gateHandoff=document.querySelector('.ar-chat__gate-handoff');
  const conversation=document.querySelector('.ar-chat__conversation');
  const body=document.querySelector('.ar-chat__body');
  const quick=document.querySelector('.ar-chat__quick');
  const form=document.querySelector('.ar-chat__form');
  const input=document.querySelector('#ar-chat-input');
  const askButton=form.querySelector('button');
  const handoff=document.querySelector('.ar-chat__handoff');
  const showConversation=()=>{gate.hidden=true;conversation.hidden=false;conversation.classList.remove('is-gated');form.hidden=false;quick.hidden=false;handoff.hidden=!started};
  const showGate=()=>{conversation.hidden=false;gate.hidden=false;conversation.classList.add('is-gated');form.hidden=true;quick.hidden=true;handoff.hidden=true;setTimeout(()=>gate.querySelector('input')?.focus(),80)};
  const prefillLeadForms=contact=>{
    document.querySelectorAll('form.lead, form.lead-form, #meta-lead-form').forEach(leadForm=>{
      if(leadForm===gate)return;
      ['name','phone'].forEach(key=>{
        const field=leadForm.elements?.namedItem(key);
        if(!field||typeof field.value!=='string')return;
        field.setAttribute('data-clarity-mask','true');
        field.setAttribute('data-hj-suppress','');
        if(field.value.trim())return;
        field.value=contact[key];
      });
    });
  };
  prefillLeadForms({name:'',phone:''});
  knowledge.forEach(item=>{const button=document.createElement('button');button.type='button';button.dataset.intent=item.id;button.textContent=item.q;quick.append(button)});
  const scrollToLatest=()=>{body.scrollTop=body.scrollHeight};
  const add=text=>{const message=document.createElement('div');message.className='ar-chat__message';message.textContent=text;body.append(message);scrollToLatest();return message};
  const addUserMessage=text=>{const message=add(text);message.classList.add('ar-chat__message--user');return message};
  const answerDelay=text=>Math.min(4000,Math.max(1000,1000+String(text||'').trim().length*8));
  const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const waitForAnswer=async(text,startedAt)=>{const remaining=answerDelay(text)-(Date.now()-startedAt);if(remaining>0)await pause(remaining)};
  const addThinking=()=>{
    const message=document.createElement('div');
    message.className='ar-chat__message ar-chat__message--thinking';
    body.setAttribute('aria-busy','true');
    message.innerHTML='<span class="ar-ai-orb ar-ai-orb--thinking" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span><span>답변을 입력 중입니다<span class="ar-chat__typing" aria-hidden="true">...</span></span>';
    body.append(message);scrollToLatest();return message;
  };
  const resolveThinking=(message,text)=>{body.setAttribute('aria-busy','false');message.className='ar-chat__message';message.textContent=text;scrollToLatest()};
  const setBusy=value=>{busy=value;input.disabled=value||handoffOnly;askButton.disabled=value||handoffOnly;quick.querySelectorAll('button').forEach(button=>{button.disabled=value||handoffOnly});askButton.textContent=value?'답변 중':'질문'};
  const enableHandoff=message=>{handoffOnly=true;setBusy(false);input.placeholder='상담 접수가 완료되었습니다';if(message)add(message);track('ai_chat_handoff','human_handoff')};
  const api=async payload=>{
    const response=await fetch('/api/account-consultation',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
    const result=await response.json().catch(()=>({}));
    if(!response.ok){const error=new Error(result.error||'request_failed');error.code=result.error;error.status=response.status;throw error}
    return result;
  };
  const errorCopy=code=>({
    invalid_contact:'이름과 전화번호를 정확히 입력해 주세요.',
    consent_required:'개인정보 수집·이용 동의가 필요합니다.',
    bot_detected:'자동화된 반복 접수가 감지됐습니다. 정상적인 상담이 필요하면 아래 상담 접수 버튼을 이용해 주세요.',
    contact_in_use:'이미 진행 중인 온라인 상담이 있습니다. 다른 브라우저에서는 아래 상담 폼을 이용해 주세요.',
    rate_limited:'채팅 상담 입장 한도에 도달했습니다. 아래 상담 폼을 이용해 주세요.',
    consultation_paused:'온라인 상담이 잠시 중단됐습니다. 아래 상담 폼을 이용해 주세요.',
    lead_intake_unavailable:'상담 접수가 완료되지 않았습니다. 아래 상담 폼을 이용해 주세요.',
    preview_used:'첫 무료 답변을 이미 확인했습니다. 이름과 전화번호를 입력하면 상담을 이어갈 수 있습니다.',
    ai_unavailable:'AI 답변 연결이 지연되고 있습니다. 이름과 전화번호를 남기면 상담사가 안내드립니다.',
    internal_error:'AI 답변 연결이 지연되고 있습니다. 이름과 전화번호를 남기면 상담사가 안내드립니다.',
    invalid_question:'질문을 두 글자 이상 입력해 주세요. 상담을 원하면 이름과 전화번호를 남겨 주세요.'
  }[code]||'연결이 잠시 지연되고 있습니다. 잠시 후 다시 시도해 주세요.');
  gate.addEventListener('submit',async event=>{
    event.preventDefault();
    if(busy)return;
    const data=new FormData(gate);
    const name=String(data.get('name')||'').trim();
    const phone=String(data.get('phone')||'').trim();
    gateError.textContent='';gateHandoff.hidden=true;
    busy=true;
    const submit=gate.querySelector('button[type="submit"]');submit.disabled=true;submit.textContent='접수 중';
    try{
      const result=await api({action:'start',name,phone,website:String(data.get('website')||''),consent:data.get('consent')==='on',pageUrl:location.href});
      prefillLeadForms({name,phone});
      gate.reset();started=true;showConversation();track('ai_chat_started','lead_captured');
      if(result.handoff){enableHandoff(result.resumed?'기존 상담 접수 상태로 돌아왔습니다. 접수하신 연락처로 상담사가 안내드리겠습니다.':'온라인 질문 한도에 도달했습니다. 더 자세한 내용은 상담사를 통해 안내받아 주세요. 접수하신 연락처로 상담을 이어가겠습니다.')}
      else{if(result.resumed)add('기존 상담방으로 돌아왔습니다. 이어서 질문해 주세요.');if(!matchMedia('(max-width:640px)').matches)input.focus()}
    }catch(error){gateError.textContent=errorCopy(error.code);if(['lead_intake_unavailable','contact_in_use','rate_limited','consultation_paused'].includes(error.code))gateHandoff.hidden=false}
    finally{busy=false;submit.disabled=false;submit.textContent='상담 이어가기'}
  });
  const answer=async(value,intent='freeform')=>{
    const question=value.trim();
    if(busy||handoffOnly||!question)return;
    if(!started&&previewUsed){showGate();return}
    setBusy(true);
    input.value='';
    const userMessage=addUserMessage(question);
    const thinking=addThinking();
    const typingStartedAt=Date.now();
    const showAnswer=async text=>{await waitForAnswer(text,typingStartedAt);resolveThinking(thinking,text)};
    try{
      const result=await api(started?{action:'ask',question,history}:{action:'preview',question});
      const answerText=result.answer||'정확한 확인을 위해 상담사가 안내드리겠습니다.';
      await showAnswer(answerText);
      if(started&&result.questionForHistory&&result.questionSignature&&result.answerSignature){history.push({role:'user',content:result.questionForHistory,signature:result.questionSignature},{role:'assistant',content:result.answer||'',signature:result.answerSignature});if(history.length>6)history.splice(0,history.length-6)}
      track(started?'ai_chat_answered':'ai_chat_preview_answered',intent);
      if(!started){previewUsed=true;add('답변을 더 이어가려면 이름과 전화번호만 입력해 주세요.');showGate();track('ai_chat_gate_shown','after_first_answer');return}
      if(result.handoff&&!result.limitReached&&!handoffNoticeShown){handoffNoticeShown=true;add('고객별 확인이 필요한 내용은 이미 접수된 연락처로 상담사가 안내드리겠습니다.')}
      if(result.limitReached)enableHandoff();
    }catch(error){
      if(!started){
        previewUsed=true;thinking.remove();body.setAttribute('aria-busy','false');gateError.textContent=errorCopy(error.code);showGate();
        if(['rate_limited','consultation_paused','ai_unavailable','internal_error','request_failed'].includes(error.code))gateHandoff.hidden=false;
        track('ai_chat_gate_shown',error.code||'unknown');
      }
      else if(error.status===401){
        thinking.remove();userMessage.remove();body.setAttribute('aria-busy','false');
        history.splice(0);started=false;handoffOnly=false;showGate();gateError.textContent='세션이 만료됐습니다. 연락처를 다시 확인해 주세요.';
      }else if(error.code==='consultation_paused'){await showAnswer('온라인 답변이 잠시 중단됐습니다. 아래 상담 폼으로 접수해 주세요.');enableHandoff()}
      else if(error.code==='question_in_progress')await showAnswer('다른 창에서 답변을 준비 중입니다. 답변이 끝난 뒤 다시 질문해 주세요.');
      else if(error.code==='question_rate_limited'){await showAnswer('온라인 답변 재시도 한도에 도달했습니다. 이미 접수된 연락처로 상담사가 안내드리겠습니다.');enableHandoff()}
      else await showAnswer('지금은 AI 답변 연결이 지연되고 있습니다. 질문 수는 차감되지 않았습니다. 잠시 후 다시 질문해 주세요.');
      track('ai_chat_unavailable',error.code||'unknown');
    }finally{setBusy(false)}
  };
  const open=()=>{if(started)showConversation();panel.hidden=false;toggle.setAttribute('aria-expanded','true');if(started&&!matchMedia('(max-width:640px)').matches)input.focus();track('ai_chat_opened','open')};
  const shut=()=>{panel.hidden=true;toggle.setAttribute('aria-expanded','false');toggle.focus()};
  toggle.addEventListener('click',()=>panel.hidden?open():shut());
  close.addEventListener('click',shut);
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!panel.hidden)shut()});
  quick.addEventListener('click',event=>{const button=event.target.closest('button[data-intent]');if(!button)return;const item=knowledge.find(entry=>entry.id===button.dataset.intent);answer(item.q,item.id)});
  form.addEventListener('submit',event=>{event.preventDefault();answer(input.value)});
  handoff.addEventListener('click',event=>{event.preventDefault();if(!handoffNoticeShown){handoffNoticeShown=true;add('상담 접수가 완료되어 있습니다. 입력한 연락처로 담당자가 자세히 안내드리겠습니다.')}track('ai_chat_handoff_click','human_handoff')});
  gateHandoff.addEventListener('click',event=>{const target=document.querySelector('#apply, .lead, .lead-form');if(target){event.preventDefault();shut();target.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'})}});
  const resumeSession=async()=>{
    try{
      const result=await api({action:'resume'});
      started=true;showConversation();
      if(result.handoff){enableHandoff('기존 상담 접수 상태로 돌아왔습니다. 접수하신 연락처로 상담사가 안내드리겠습니다.');return}
      add('기존 상담으로 돌아왔습니다. 이어서 질문해 주세요.');
    }catch(error){
      if(error.status!==401)track('ai_chat_resume_unavailable',error.code||'unknown');
    }
  };
  const syncPageVisibility=()=>document.documentElement.classList.toggle('ar-page-hidden',document.hidden);
  syncPageVisibility();
  document.addEventListener('visibilitychange',syncPageVisibility);
  resumeSession();
})();
