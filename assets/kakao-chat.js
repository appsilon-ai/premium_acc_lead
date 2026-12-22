(()=>{
  if(document.documentElement.dataset.kakaoChatInitialized==='true')return;
  document.documentElement.dataset.kakaoChatInitialized='true';
  // Official Kakao Channel chat artwork; plain link needs no SDK or customer data.
  const link=document.createElement('a');
  link.className='ar-kakao-chat';
  link.href='https://pf.kakao.com/_myBxan/chat';
  link.target='_blank';
  link.rel='noopener noreferrer';
  link.setAttribute('aria-label','카카오톡 채널 채팅 (새 창)');
  const image=document.createElement('img');
  image.src='/assets/kakao-channel-chat.png';
  image.width=104;image.height=48;
  image.alt='카카오톡 채널 채팅';
  link.append(image);
  const dockLabel=document.createElement('span');
  dockLabel.className='ar-kakao-chat__dock';
  dockLabel.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 3.2C6.6 3.2 2.2 6.6 2.2 10.9c0 2.8 1.9 5.2 4.7 6.6l-1 3.6c-.1.3.3.6.6.4l4.2-2.8c.4 0 .9.1 1.3.1 5.4 0 9.8-3.4 9.8-7.8S17.4 3.2 12 3.2z"/></svg><span>카카오문의</span>';
  link.append(dockLabel);
  const launchers=document.createElement('div');
  launchers.className='ar-contact-launchers';
  launchers.dataset.release='kakao-only-v1';
  launchers.append(link);
  document.body.append(launchers);
  // Mobile: dock the Kakao link inside the page's existing fixed lead CTA bar instead of floating over content.
  const dockHost=document.querySelector('.sticky-mobile, .sticky-cta');
  const dockQuery=dockHost?matchMedia(dockHost.classList.contains('sticky-mobile')?'(max-width:700px)':'(max-width:640px)'):null;
  launchers.dataset.dock='bottom-bar-dock-v2';
  const syncDock=()=>{
    const docked=Boolean(dockQuery&&dockQuery.matches);
    const ctaRow=docked&&dockHost.classList.contains('sticky-cta');
    if(ctaRow&&dockHost.lastElementChild!==launchers)dockHost.append(launchers);
    else if(docked&&!ctaRow&&launchers.parentElement!==dockHost)dockHost.prepend(launchers);
    else if(!docked&&launchers.parentElement!==document.body)document.body.append(launchers);
    launchers.classList.toggle('is-docked',docked);
    launchers.classList.toggle('is-cta-row',ctaRow);
    link.setAttribute('aria-label',ctaRow?'카카오문의, 카카오톡 채널 채팅 (새 창)':'카카오톡 채널 채팅 (새 창)');
    if(dockHost)dockHost.classList.toggle('has-ar-dock',docked);
    document.documentElement.classList.toggle('ar-bottom-dock',docked);
  };
  syncDock();
  if(dockQuery)dockQuery.addEventListener('change',syncDock);
})();
