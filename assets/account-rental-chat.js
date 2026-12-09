(()=>{
  const knowledge=[
    {id:'structure',keys:['소유권','임대','구매','계정이란','계정 이용'],q:'계정을 사거나 소유권을 넘겨받나요?',a:'아니요. 승인된 광고계정을 이용하고 결제·충전·운영 지원을 받는 구조이며 소유권은 이전되지 않습니다. 적용 계정과 매체는 계약 별표 3으로 확정합니다.'},
    {id:'operation',keys:['운영','대행','직접','관리형','일반형'],q:'광고 운영은 누가 하나요?',a:'일반형은 고객사가 직접 운영하고 APPSILON이 계정·결제·충전을 지원합니다. 관리형은 운영·기술 지원이 추가됩니다. 필요한 범위를 계약 전에 선택합니다.'},
    {id:'migration',keys:['이전','캠페인','픽셀','데이터','자산'],q:'기존 캠페인과 자산을 이전할 수 있나요?',a:'현재 캠페인·자산·권한·정책 상태를 먼저 점검합니다. 무중단 이전이나 모든 자산의 자동 이전을 보장하지 않으며, 확인 뒤 가능한 범위와 순서를 안내합니다.'},
    {id:'postpaid',keys:['후불','보증보험','SGI','선불','선납'],q:'후불로 결제할 수 있나요?',a:'선납이 원칙입니다. 후불은 사전 서면 승인과 월 예산의 150% 이상 SGI 보증보험이 필요합니다. 원하는 한도와 월 예산을 확인한 뒤 안내합니다.'},
    {id:'fee',keys:['이용료','수수료','비용','가격','얼마','세팅비'],q:'Meta 일반형 이용료는 얼마인가요?',a:'계정별·달력월별 유효 광고 실적이 USD 15,000 미만이면 USD 150, 이상이면 월 충전 합계의 1%이며 중복 부과하지 않습니다. VAT와 최초 세팅비는 별도입니다.'},
    {id:'funding',keys:['환율','환전','충전','전신매도','횟수'],q:'환율과 무료 충전 횟수는 어떻게 정하나요?',a:'외화 충전은 입금 확인 시점 하나은행 최초 고시 전신매도율을 적용합니다. 달력월·고객사·해외매체별 합계가 ₩150,000,000 미만이면 4회, 이상이면 6회 무료이며 초과 건은 USD 20 상당입니다.'},
    {id:'reward',keys:['리워드','보너스','페이백','혜택','퍼센트'],q:'리워드는 고정으로 받을 수 있나요?',a:'아니요. 매체가 실제 지급한 금액과 계약 별표 2·3, 유효 광고 실적에 따라 정산합니다. 프로그램 선정, 보너스, 특정 비율은 보장하지 않습니다.'},
    {id:'performance',keys:['CPM','심사','등급','트러스트','성과','노출'],q:'계정 등급이 높으면 CPM이나 심사가 좋아지나요?',a:'보장하지 않습니다. 계정·자산·소재·랜딩·업종·정책 이력에 따라 달라지며 빠른 심사, 우선 노출, 고정 CPM 절감률을 약속하지 않습니다.'},
    {id:'policy',keys:['정지','제한','우회','제재','인증'],q:'정지된 계정을 새 계정으로 우회할 수 있나요?',a:'제재·인증·보안정책을 우회할 목적으로 제공하지 않습니다. 자산·소재·랜딩·결제를 검토하며 승인·해제·성과는 보장하지 않습니다.'},
    {id:'tax',keys:['세금','계산서','회계','증빙','부가세','VAT'],q:'세금계산서와 회계 처리는 어떻게 되나요?',a:'VAT·광고비·이용료 구분과 증빙 발행 시점은 서비스·계약·실제 정산 내역에 따라 확인합니다. 상담 도우미는 세무 판단을 대신하지 않으며 담당자가 발행 기준을 확인합니다.'},
    {id:'platform',keys:['구글','틱톡','네이버','카카오','매체','플랫폼','Meta 외'],q:'Meta 외 매체도 지원하나요?',a:'가능한 매체와 리워드 기준은 계약 별표 2·3으로 확인합니다. 매체별 정산 주기와 실적 구간이 달라 동일 조건을 미리 약속하지 않습니다.'},
    {id:'refund',keys:['환불','잔액','예치금','해지','종료'],q:'잔여 예치금은 환불되나요?',a:'잔여 예치금은 이월할 수 있고 종료 후 공제액을 정산한 뒤 30일 이내 환불합니다. 외화는 USD 반환이 원칙이며 건별 USD 20 전신료가 공제됩니다.'}
  ];
  const track=(event,intent)=>{window.dataLayer=window.dataLayer||[];window.dataLayer.push({event,event_source:'account_rental_faq_chat',intent_code:intent})};
  const shell=document.createElement('div');
  shell.innerHTML='<button class="ar-chat-toggle" type="button" aria-expanded="false" aria-controls="ar-chat-panel">계정 상담 도우미</button><section class="ar-chat" id="ar-chat-panel" role="dialog" aria-modal="false" aria-labelledby="ar-chat-title" data-clarity-mask="true" data-hj-suppress hidden><header class="ar-chat__head"><div><strong id="ar-chat-title">계정 상담 도우미</strong><span>검증된 최신 FAQ에서 답해요</span></div><button class="ar-chat__close" type="button" aria-label="상담창 닫기">×</button></header><div class="ar-chat__body" aria-live="polite"><div class="ar-chat__message">궁금한 내용을 선택하거나 짧게 입력해 주세요. 조건에 따라 달라지는 내용은 담당자가 확인해 드려요.</div><div class="ar-chat__quick"></div></div><form class="ar-chat__form"><label class="sr-only" for="ar-chat-input" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)">질문 입력</label><input id="ar-chat-input" maxlength="200" autocomplete="off" placeholder="예: 후불 결제가 가능한가요?"><button type="submit">질문</button></form><a class="ar-chat__handoff" href="#apply">담당자에게 상담 신청</a><p class="ar-chat__notice">입력 원문은 화면에 다시 표시하지 않고 저장·전송하지 않습니다.</p></section>';
  document.body.append(...shell.children);
  const toggle=document.querySelector('.ar-chat-toggle');const panel=document.querySelector('.ar-chat');const close=document.querySelector('.ar-chat__close');const body=document.querySelector('.ar-chat__body');const quick=document.querySelector('.ar-chat__quick');const form=document.querySelector('.ar-chat__form');const input=document.querySelector('#ar-chat-input');const handoff=document.querySelector('.ar-chat__handoff');
  ['operation','migration','postpaid','reward','tax'].forEach(id=>{const item=knowledge.find(entry=>entry.id===id);const button=document.createElement('button');button.type='button';button.dataset.intent=id;button.textContent=item.q;quick.append(button)});
  const add=(text,user=false)=>{const message=document.createElement('div');message.className='ar-chat__message'+(user?' ar-chat__message--user':'');message.textContent=text;body.append(message);body.scrollTop=body.scrollHeight};
  const answer=value=>{const normalized=value.trim().toLowerCase();if(!normalized)return;const scored=knowledge.map(item=>({item,score:item.keys.reduce((sum,key)=>sum+(normalized.includes(key.toLowerCase())?1:0),0)})).sort((a,b)=>b.score-a.score)[0];if(!scored||scored.score===0){add('검증된 FAQ에서 정확히 일치하는 답을 찾지 못했어요. 개인정보나 계정 정보를 입력하지 말고 담당자 상담을 신청해 주세요.');track('faq_chat_unmatched','unmatched');return}add(scored.item.q,true);add(scored.item.a);track('faq_chat_answered',scored.item.id)};
  const open=()=>{panel.hidden=false;toggle.setAttribute('aria-expanded','true');if(!matchMedia('(max-width:640px)').matches)input.focus();track('faq_chat_opened','open')};
  const shut=()=>{panel.hidden=true;toggle.setAttribute('aria-expanded','false');toggle.focus()};
  toggle.addEventListener('click',()=>panel.hidden?open():shut());close.addEventListener('click',shut);document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!panel.hidden)shut()});
  quick.addEventListener('click',event=>{const button=event.target.closest('button[data-intent]');if(!button)return;const item=knowledge.find(entry=>entry.id===button.dataset.intent);answer(item.q)});
  form.addEventListener('submit',event=>{event.preventDefault();const value=input.value;input.value='';answer(value)});
  handoff.addEventListener('click',event=>{const target=document.querySelector('#apply, .lead, .lead-form');if(target){event.preventDefault();shut();target.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'})}track('faq_chat_handoff','human_handoff')});
})();
