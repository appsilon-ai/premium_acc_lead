(()=>{
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const report=(event,params={})=>{
    window.dataLayer=window.dataLayer||[];
    window.dataLayer.push({event,event_source:'meta_story_ui',...params});
  };
  const centerInStrip=(strip,item)=>{
    const left=item.offsetLeft-(strip.clientWidth-item.offsetWidth)/2;
    strip.scrollTo({left:Math.max(0,left),behavior:reducedMotion?'auto':'smooth'});
  };

  function initScrollNavigation(){
    const nav=document.querySelector('.story-scroll-nav');
    if(!nav)return;
    const links=[...nav.querySelectorAll('.story-scroll-link')];
    const targets=links.map(link=>document.querySelector(link.getAttribute('href'))).filter(Boolean);
    let activeId='';
    const setActive=(id,center=true)=>{
      if(!id||id===activeId)return;
      activeId=id;
      links.forEach(link=>{
        const active=link.getAttribute('href')===`#${id}`;
        link.classList.toggle('is-active',active);
        if(active){
          link.setAttribute('aria-current','location');
          if(center)centerInStrip(nav.querySelector('.story-scroll-inner'),link);
        }else link.removeAttribute('aria-current');
      });
    };
    links.forEach(link=>link.addEventListener('click',()=>{
      const target=document.querySelector(link.getAttribute('href'));
      if(!target)return;
      setActive(target.id);
      report('story_nav_click',{section:target.id});
    }));
    const observer=new IntersectionObserver(entries=>{
      const visible=entries.filter(entry=>entry.isIntersecting).sort((a,b)=>b.intersectionRatio-a.intersectionRatio)[0];
      if(visible)setActive(visible.target.id);
    },{rootMargin:'-18% 0px -64% 0px',threshold:[0,.08,.2,.4,.65]});
    targets.forEach(target=>observer.observe(target));
    setActive(targets.find(target=>target.getBoundingClientRect().bottom>80)?.id||targets[0]?.id,false);
  }

  function initTestimonialSlider(){
    const slider=document.querySelector('.testimonial-slider');
    if(!slider)return;
    const track=slider.querySelector('.testimonial-grid');
    const slides=[...track.querySelectorAll('.testimonial-card')];
    const prev=slider.querySelector('.testimonial-slider-prev');
    const next=slider.querySelector('.testimonial-slider-next');
    const dots=[...slider.querySelectorAll('.testimonial-slider-dot')];
    const status=slider.querySelector('.testimonial-slider-status');
    let index=0;
    let touchStartX=0;
    let touchStartY=0;
    const render=(source='init')=>{
      track.style.transform=`translate3d(-${index*100}%,0,0)`;
      slides.forEach((slide,slideIndex)=>{
        const active=slideIndex===index;
        slide.setAttribute('aria-hidden',String(!active));
        slide.classList.toggle('is-active',active);
      });
      dots.forEach((dot,dotIndex)=>dot.setAttribute('aria-current',String(dotIndex===index)));
      status.textContent=`${index+1} / ${slides.length}`;
      if(source!=='init')report('testimonial_slide',{slide:index+1,source});
    };
    const move=(nextIndex,source)=>{
      index=(nextIndex+slides.length)%slides.length;
      render(source);
    };
    prev.addEventListener('click',()=>move(index-1,'previous'));
    next.addEventListener('click',()=>move(index+1,'next'));
    dots.forEach((dot,dotIndex)=>dot.addEventListener('click',()=>move(dotIndex,'dot')));
    slider.addEventListener('keydown',event=>{
      if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
      event.preventDefault();
      if(event.key==='Home')move(0,'keyboard');
      else if(event.key==='End')move(slides.length-1,'keyboard');
      else move(index+(event.key==='ArrowRight'?1:-1),'keyboard');
    });
    slider.addEventListener('touchstart',event=>{
      touchStartX=event.changedTouches[0].clientX;
      touchStartY=event.changedTouches[0].clientY;
    },{passive:true});
    slider.addEventListener('touchend',event=>{
      const distanceX=event.changedTouches[0].clientX-touchStartX;
      const distanceY=event.changedTouches[0].clientY-touchStartY;
      if(Math.abs(distanceX)>45&&Math.abs(distanceX)>Math.abs(distanceY))move(index+(distanceX<0?1:-1),'swipe');
    },{passive:true});
    render();
  }

  function initProcessTabs(){
    const tablist=document.querySelector('.process-tabs');
    if(!tablist)return;
    const tabs=[...tablist.querySelectorAll('[role="tab"]')];
    const panels=[...document.querySelectorAll('.process-panel')];
    const select=(tab,source='click')=>{
      tabs.forEach(item=>{
        const active=item===tab;
        item.setAttribute('aria-selected',String(active));
        item.tabIndex=active?0:-1;
      });
      panels.forEach(panel=>{
        const active=panel.id===tab.getAttribute('aria-controls');
        panel.hidden=!active;
        panel.classList.toggle('is-active',active);
      });
      if(source!=='init'){
        centerInStrip(tablist,tab);
        report('process_tab_select',{step:tab.dataset.processTab,source});
      }
    };
    tabs.forEach((tab,index)=>{
      tab.addEventListener('click',()=>select(tab));
      tab.addEventListener('keydown',event=>{
        if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
        event.preventDefault();
        let nextIndex=index;
        if(event.key==='Home')nextIndex=0;
        else if(event.key==='End')nextIndex=tabs.length-1;
        else nextIndex=(index+(event.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;
        tabs[nextIndex].focus();
        select(tabs[nextIndex],'keyboard');
      });
    });
    const active=tabs.find(tab=>tab.getAttribute('aria-selected')==='true')||tabs[0];
    select(active,'init');
  }

  document.addEventListener('DOMContentLoaded',()=>{
    initScrollNavigation();
    initTestimonialSlider();
    initProcessTabs();
  });
})();
