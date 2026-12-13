(()=>{
  const experimentId='meta_bonus_v1';
  const cookieName='meta_lp_variant_v1';
  const isBonus=location.pathname.replace(/\/+$/,'')==='/lp/metabonus';
  const currentVariant=isBonus?'bonus':'control';
  const params=new URLSearchParams(location.search);
  const experimentActive=params.get('experiment')===experimentId;
  const readCookie=name=>{
    const prefix=name+'=';
    const item=document.cookie.split(';').map(value=>value.trim()).find(value=>value.startsWith(prefix));
    return item?decodeURIComponent(item.slice(prefix.length)):'';
  };
  let assigned=readCookie(cookieName);
  let newlyAssigned=false;
  let enrolled=experimentActive||['control','bonus'].includes(assigned);
  if(enrolled){
    if(!['control','bonus'].includes(assigned)){
      const random=new Uint32Array(1);
      crypto.getRandomValues(random);
      assigned=random[0]%2===0?'control':'bonus';
      document.cookie=`${cookieName}=${assigned}; Path=/; Max-Age=2592000; SameSite=Lax; Secure`;
      if(readCookie(cookieName)===assigned)newlyAssigned=true;
      else{assigned='';enrolled=false}
    }
    if(enrolled){
      const target=assigned==='bonus'?'/lp/metabonus':'/lp/meta';
      if(newlyAssigned||location.pathname.replace(/\/+$/,'')!==target){
        location.replace(target+location.search+location.hash);
        return;
      }
    }
  }

  const experimentVariant=enrolled?assigned:'none';
  window.metaLandingExperiment={
    id:experimentVariant==='none'?'none':experimentId,
    variant:experimentVariant,
  };
  document.documentElement.classList.add('meta-lp-consolidated');
  if(isBonus)document.documentElement.classList.add('meta-bonus');

  const push=(event,params={})=>{
    window.dataLayer=window.dataLayer||[];
    window.dataLayer.push({
      event,
      event_source:'meta_lp_experiment',
      landing_experiment:window.metaLandingExperiment.id,
      landing_variant:window.metaLandingExperiment.variant,
      ...params,
    });
  };

  document.addEventListener('DOMContentLoaded',()=>{
    ['media','case'].forEach(id=>{
      const section=document.getElementById(id);
      if(section){section.hidden=true;section.setAttribute('aria-hidden','true')}
    });
    const heroPretitle=document.querySelector('.hero-pretitle');
    if(heroPretitle)heroPretitle.remove();
    const heroTitle=document.querySelector('.hero h1');
    if(heroTitle){
      heroTitle.textContent=isBonus
        ?'해외매체 광고비에 숨겨진 해외결제 비용, 5~8% 더 내고 쓰실건가요?'
        :'Meta, Google 해외매체 카드결제 수수료로 최소 5.4%가 낭비됩니다.';
      const subtitle=heroTitle.nextElementSibling?.classList.contains('hero-subtitle')
        ? heroTitle.nextElementSibling
        : document.createElement('p');
      if(!subtitle.classList.contains('hero-subtitle'))subtitle.className='hero-subtitle';
      subtitle.textContent=isBonus
        ?'못 챙긴 보너스도 신청하세요'
        :'인보이스 계정으로 바꾸면 해외 결제 비용을 줄이고, 매체별 리워드도 받을 수 있어요.';
      subtitle.classList.toggle('hero-subtitle-underline',isBonus);
      if(!subtitle.isConnected)heroTitle.after(subtitle);
    }
    if(isBonus){
      const subtitle=document.querySelector('.hero-subtitle');
      if(subtitle){const link=document.createElement('a');link.href='#apply';link.textContent=subtitle.textContent;subtitle.replaceChildren(link)}
      const tabs=document.querySelector('.hero-calculator-tabs');
      if(tabs){const title=document.createElement('h2');title.className='hero-calculator-heading';title.textContent='매체별 결제 비용과 리워드 계산';tabs.replaceWith(title)}
      document.querySelectorAll('#supported-media .media-marquee, #media-catalog .media-marquee').forEach(node=>node.remove());
      document.querySelectorAll('.media-request-btn').forEach(button=>button.textContent='이 매체로 진단받기');
      const structure=document.getElementById('structure');
      if(structure){
        structure.hidden=false;structure.removeAttribute('aria-hidden');
        const benefits=structure.querySelector('.benefit-grid');
        if(benefits){const notes=document.createElement('ul');notes.className='comparison-notes';[
          '지금 쓰는 계정과 자산 상태를 먼저 보고, 이전 가능한 범위를 안내합니다.',
          '고객사 소유 픽셀·CAPI·도메인의 권한은 유지하며, 연결·이전 범위는 정책과 현재 권한을 확인합니다.',
          '세금계산서 등 국내 증빙은 계약·거래 실질·실제 정산 내역을 기준으로 발행합니다.'
        ].forEach(text=>{const li=document.createElement('li');li.textContent=text;notes.append(li)});benefits.replaceWith(notes)}
      }
    }
    const heroCalculatorButton=document.getElementById('cta-hero-calculator');
    if(heroCalculatorButton)heroCalculatorButton.remove();
    const heroDiagnosisButton=document.getElementById('cta-hero-structure');
    if(heroDiagnosisButton)heroDiagnosisButton.classList.remove('btn-secondary');
    const heroCardCta=document.querySelector('.hero-card-cta');
    if(heroCardCta){
      const receiptLink=document.createElement('a');
      receiptLink.className='hero-receipt-link';
      receiptLink.href='#calculator';
      receiptLink.textContent='카드로 내면 얼마나 더 나가나요? ›';
      heroCardCta.after(receiptLink);
    }

    document.querySelectorAll('.hero-savings-inquiry').forEach(item=>item.remove());
    const disclaimer=document.querySelector('.result-disclaimer');
    if(disclaimer){
      const original=disclaimer.textContent;
      const details=document.createElement('details');
      details.className='result-conditions';
      details.innerHTML='<summary>조건 자세히</summary><p></p>';
      details.querySelector('p').textContent=original;
      disclaimer.replaceWith(details);
    }

    const receiptTitle=document.querySelector('.receipt-stage-head h2');
    if(receiptTitle)receiptTitle.innerHTML='해외매체 카드결제 = <em>5~8% 손실</em>';

    const mediaTabs=document.querySelector('.media-catalog-tabs');
    if(mediaTabs){
      ['popular','domestic','overseas'].forEach(key=>{
        const tab=mediaTabs.querySelector(`[data-media-tab="${key}"]`);
        if(tab)mediaTabs.append(tab);
      });
    }

    const structureHead=document.querySelector('#structure .section-head');
    if(structureHead)structureHead.innerHTML='<h2>카드계정 vs 대행사인보이스</h2><p>해외 카드 결제 비용과 운영 조건을 한 표에서 비교하세요.</p>';

    const applyPoints=document.querySelector('.apply-points');
    if(applyPoints)applyPoints.innerHTML='<span class="apply-point">연간 절감 가능액</span><span class="apply-point">받을 수 있는 리워드</span><span class="apply-point">평일 24시간 안에 연락</span>';
    const diagnosisSummary=document.querySelector('.diagnosis-summary');
    if(diagnosisSummary)diagnosisSummary.remove();

    const faqTitle=document.querySelector('.faq-intro h2');
    if(faqTitle)faqTitle.textContent='가장 많이 묻는 질문 TOP 6';
    const faqIntro=document.querySelector('.faq-intro p');
    if(faqIntro)faqIntro.remove();
    const faqItems=[...document.querySelectorAll('.faq details')];
    const conciseFaqAnswers={
      0:'아니요, 계정을 팔거나 넘기는 구조는 아닙니다. 계약 기간 동안 고객사만 쓰는 전용 계정을 발급해 드리고, 소유권은 APPSILON 또는 매체에 있습니다. 계약이 끝나면 옮길 수 있는 데이터는 이관하거나 내보낼 수 있도록 도와드려요.',
      1:'일반형은 고객사가 직접 운영하고, 관리형은 APPSILON의 운영·기술 지원이 함께 제공됩니다. 필요한 지원 범위를 확인한 뒤 맞는 유형을 안내해 드려요.',
      2:'먼저 현재 계정과 자산 상태를 확인합니다. 매체 정책과 기술적으로 옮길 수 있는 캠페인·소재·측정 데이터의 범위와 순서를 안내해 드리며, 모든 데이터의 자동 이전을 보장하지는 않습니다.',
      4:'Meta 일반형은 계정별·달력월별 유효 광고 실적이 USD 15,000 미만이면 USD 150, 이상이면 월 충전 합계의 1%입니다. 두 이용료를 중복 부과하지 않으며 VAT와 최초 세팅비는 별도입니다.',
      6:'국내 매체는 월 단위, 해외 매체는 분기 단위로 정산하고 Google은 반기 단위로 정산합니다. 실제 지급액은 유효 광고 실적과 매체가 실제 지급한 금액을 기준으로 하며 광고 크레딧이나 현금으로 지급합니다.',
      9:'후불 결제는 실제 사용액을 기준으로 익월 5일 이내, 선불 결제는 충전 요청 시점에 세금계산서를 발행하는 것이 현재 기본 절차입니다. 매체와 계약별 지원 방식이 다를 수 있어 최종 증빙은 계약서와 실제 정산 내역을 기준으로 확인합니다.',
    };
    Object.entries(conciseFaqAnswers).forEach(([index,answer])=>{
      const paragraph=faqItems[Number(index)]?.querySelector('p');
      if(paragraph)paragraph.textContent=answer;
    });
    [3,5,7,8,10,11].forEach(index=>{
      const item=faqItems[index];
      if(item){item.hidden=true;item.setAttribute('aria-hidden','true')}
    });

    const contactMail=document.querySelector('.contact-mail');
    const footer=document.querySelector('.footer-meta');
    if(contactMail&&footer)footer.append(contactMail);

    if(window.metaLandingExperiment.id!==experimentId)return;
    push('lp_experiment_assignment',{assignment_source:experimentActive?'entry_query':'sticky_cookie'});

    const reached=new Set();
    const scrollMilestones=[25,50,75,90];
    const reportScroll=()=>{
      const max=document.documentElement.scrollHeight-innerHeight;
      const percent=max>0?Math.round(scrollY/max*100):100;
      scrollMilestones.forEach(milestone=>{
        if(percent>=milestone&&!reached.has(milestone)){
          reached.add(milestone);
          push('lp_scroll_depth',{scroll_percent:milestone});
        }
      });
    };
    addEventListener('scroll',reportScroll,{passive:true});
    reportScroll();

    let activeSeconds=0;
    const activeMilestones=new Set();
    const activeTimer=setInterval(()=>{
      if(document.visibilityState!=='visible')return;
      activeSeconds+=5;
      [15,30,60].forEach(seconds=>{
        if(activeSeconds>=seconds&&!activeMilestones.has(seconds)){
          activeMilestones.add(seconds);
          push('lp_engaged_time',{active_seconds:seconds});
        }
      });
      if(activeSeconds>=60)clearInterval(activeTimer);
    },5000);

    const calculator=document.querySelector('#budget-range');
    if(calculator)calculator.addEventListener('input',()=>push('lp_calculator_interaction'),{once:true});
  });
})();
