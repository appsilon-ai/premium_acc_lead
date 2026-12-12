(function () {
  'use strict';

  function emit(eventName, payload) {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(Object.assign({ event: eventName }, payload || {}));
  }

  function setupStoryNav() {
    var nav = document.querySelector('.home-story-nav');
    var topNav = document.querySelector('nav.top');
    if (!nav) return;
    var strip = nav.querySelector('.home-story-nav__strip');
    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var links = Array.prototype.slice.call(nav.querySelectorAll('.home-story-nav__link'));
    var entries = links.map(function (link) {
      return { link: link, target: document.querySelector(link.getAttribute('href')) };
    }).filter(function (entry) { return entry.target; });
    if (!strip || !entries.length) return;

    function syncTop() {
      if (!topNav) return;
      document.documentElement.style.setProperty('--home-story-top', Math.ceil(topNav.getBoundingClientRect().height) + 'px');
    }

    function centerLink(link, smooth) {
      var left = link.offsetLeft - (strip.clientWidth - link.offsetWidth) / 2;
      strip.scrollTo({ left: Math.max(0, left), behavior: smooth && !reduceMotion ? 'smooth' : 'auto' });
    }

    function setActive(link, shouldCenter) {
      entries.forEach(function (entry) {
        var active = entry.link === link;
        entry.link.classList.toggle('is-active', active);
        if (active) entry.link.setAttribute('aria-current', 'location');
        else entry.link.removeAttribute('aria-current');
      });
      if (shouldCenter) centerLink(link, true);
    }

    links.forEach(function (link) {
      link.addEventListener('click', function () {
        setActive(link, true);
        emit('home_story_nav_click', { target: link.getAttribute('href') });
      });
    });

    var ticking = false;
    function updateFromScroll() {
      ticking = false;
      var threshold = nav.getBoundingClientRect().bottom + 96;
      var current = entries[0];
      entries.forEach(function (entry) {
        if (entry.target.getBoundingClientRect().top <= threshold) current = entry;
      });
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
        current = entries[entries.length - 1];
      }
      setActive(current.link, false);
    }
    function requestUpdate() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(updateFromScroll);
    }

    syncTop();
    window.addEventListener('resize', function () { syncTop(); requestUpdate(); }, { passive: true });
    window.addEventListener('scroll', requestUpdate, { passive: true });
    requestUpdate();
  }

  function setupCarousel() {
    var carousel = document.querySelector('.home-result-carousel');
    if (!carousel) return;
    var viewport = carousel.querySelector('.home-result-carousel__viewport');
    var track = carousel.querySelector('.home-result-carousel__track');
    var slides = Array.prototype.slice.call(carousel.querySelectorAll('.home-result-carousel__slide'));
    var dots = Array.prototype.slice.call(carousel.querySelectorAll('[data-carousel-dot]'));
    var status = carousel.querySelector('.home-result-carousel__status');
    var previous = carousel.querySelector('[data-carousel-prev]');
    var next = carousel.querySelector('[data-carousel-next]');
    if (!viewport || !track || slides.length < 2) return;
    var index = 0;
    var pointerStart = null;

    function show(nextIndex, source, announce) {
      index = (nextIndex + slides.length) % slides.length;
      track.style.transform = 'translate3d(' + (-index * 100) + '%,0,0)';
      slides.forEach(function (slide, slideIndex) {
        slide.setAttribute('aria-hidden', slideIndex === index ? 'false' : 'true');
      });
      dots.forEach(function (dot, dotIndex) {
        var active = dotIndex === index;
        dot.classList.toggle('is-active', active);
        dot.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      if (status) status.textContent = '사례 ' + (index + 1) + ' / ' + slides.length;
      if (announce) emit('home_case_change', { case_index: index + 1, source: source });
    }

    previous.addEventListener('click', function () { show(index - 1, 'previous', true); });
    next.addEventListener('click', function () { show(index + 1, 'next', true); });
    dots.forEach(function (dot) {
      dot.addEventListener('click', function () { show(Number(dot.getAttribute('data-carousel-dot')), 'dot', true); });
    });

    viewport.addEventListener('pointerdown', function (event) {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      pointerStart = { x: event.clientX, y: event.clientY };
    });
    viewport.addEventListener('pointerup', function (event) {
      if (!pointerStart) return;
      var dx = event.clientX - pointerStart.x;
      var dy = event.clientY - pointerStart.y;
      pointerStart = null;
      if (Math.abs(dx) < 45 || Math.abs(dx) <= Math.abs(dy)) return;
      show(index + (dx < 0 ? 1 : -1), 'swipe', true);
    });
    viewport.addEventListener('pointercancel', function () { pointerStart = null; });
    show(0, 'initial', false);
  }

  function setupProcessTabs() {
    var tablist = document.querySelector('.home-process__tabs');
    if (!tablist) return;
    var tabs = Array.prototype.slice.call(tablist.querySelectorAll('[role="tab"]'));
    var panels = tabs.map(function (tab) { return document.getElementById(tab.getAttribute('aria-controls')); });

    function activate(index, focus, announce) {
      tabs.forEach(function (tab, tabIndex) {
        var selected = tabIndex === index;
        tab.setAttribute('aria-selected', selected ? 'true' : 'false');
        tab.tabIndex = selected ? 0 : -1;
        if (panels[tabIndex]) panels[tabIndex].hidden = !selected;
      });
      if (focus) tabs[index].focus();
      if (announce) emit('home_process_tab_change', { step: index + 1, label: tabs[index].textContent.trim() });
    }

    tabs.forEach(function (tab, index) {
      tab.addEventListener('click', function () { activate(index, false, true); });
      tab.addEventListener('keydown', function (event) {
        var nextIndex = null;
        if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
        if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
        if (event.key === 'Home') nextIndex = 0;
        if (event.key === 'End') nextIndex = tabs.length - 1;
        if (nextIndex === null) return;
        event.preventDefault();
        activate(nextIndex, true, true);
      });
    });
    activate(0, false, false);
  }

  function buildHorizontalSlider(track, itemSelector, label, eventName) {
    if (!track || track.dataset.sliderReady === 'true') return null;
    var items = Array.prototype.slice.call(track.querySelectorAll(itemSelector));
    if (items.length < 2) return null;
    track.dataset.sliderReady = 'true';
    track.setAttribute('role', 'region');
    track.setAttribute('aria-label', label);
    track.tabIndex = 0;

    var controls = document.createElement('div');
    controls.className = 'renew-slider-controls';
    var previous = document.createElement('button');
    previous.className = 'renew-slider-button';
    previous.type = 'button';
    previous.setAttribute('aria-label', label + ' 이전');
    previous.textContent = '←';
    var status = document.createElement('span');
    status.className = 'renew-slider-status';
    var announcer = document.createElement('span');
    announcer.className = 'renew-slider-announcer';
    announcer.setAttribute('aria-live', 'polite');
    announcer.setAttribute('aria-atomic', 'true');
    var next = document.createElement('button');
    next.className = 'renew-slider-button';
    next.type = 'button';
    next.setAttribute('aria-label', label + ' 다음');
    next.textContent = '→';
    controls.appendChild(previous);
    controls.appendChild(status);
    controls.appendChild(announcer);
    controls.appendChild(next);
    track.insertAdjacentElement('afterend', controls);

    var index = 0;
    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    items.forEach(function (item, itemIndex) {
      var position = (itemIndex + 1) + ' / ' + items.length;
      var ownName = item.getAttribute('aria-label') || item.dataset.name;
      if (!ownName) {
        var namedElement = item.querySelector('h2,h3,h4,strong,b,img[alt]');
        ownName = namedElement && (namedElement.getAttribute('alt') || namedElement.textContent.trim());
      }
      if (item.matches('a,button')) {
        item.setAttribute('aria-label', (ownName || label) + ' · ' + position);
      } else {
        item.setAttribute('role', 'group');
        item.setAttribute('aria-roledescription', '슬라이드');
        item.setAttribute('aria-label', (ownName || label) + ' · ' + position);
      }
    });

    function updateStatus(announce) {
      status.textContent = (index + 1) + ' / ' + items.length;
      if (announce) {
        announcer.textContent = label + ' ' + (index + 1) + ' / ' + items.length;
        emit(eventName, { item_index: index + 1, direction: announce });
      }
    }

    function goTo(nextIndex, source) {
      index = (nextIndex + items.length) % items.length;
      var item = items[index];
      var firstOffset = items[0].offsetLeft;
      track.scrollTo({ left: Math.max(0, item.offsetLeft - firstOffset), behavior: reduceMotion ? 'auto' : 'smooth' });
      updateStatus(source);
    }

    function getStops() {
      var firstOffset = items[0].offsetLeft;
      var maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
      return items.reduce(function (stops, item, itemIndex) {
        var left = Math.min(maxScroll, Math.max(0, item.offsetLeft - firstOffset));
        if (!stops.length || Math.abs(stops[stops.length - 1].left - left) > 2) {
          stops.push({ itemIndex: itemIndex, left: left });
        }
        return stops;
      }, []);
    }

    function goBy(direction, source) {
      var stops = getStops();
      var currentStop = 0;
      var closestDistance = Infinity;
      stops.forEach(function (stop, stopIndex) {
        var distance = Math.abs(track.scrollLeft - stop.left);
        if (distance < closestDistance) {
          closestDistance = distance;
          currentStop = stopIndex;
        }
      });
      var nextStop = (currentStop + direction + stops.length) % stops.length;
      goTo(stops[nextStop].itemIndex, source);
    }

    previous.addEventListener('click', function () { goBy(-1, 'previous'); });
    next.addEventListener('click', function () { goBy(1, 'next'); });
    track.addEventListener('keydown', function (event) {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      goBy(event.key === 'ArrowRight' ? 1 : -1, 'keyboard');
    });
    var ticking = false;
    track.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(function () {
        ticking = false;
        var trackLeft = track.getBoundingClientRect().left;
        var closestDistance = Infinity;
        items.forEach(function (item, itemIndex) {
          var distance = Math.abs(item.getBoundingClientRect().left - trackLeft);
          if (distance < closestDistance) {
            closestDistance = distance;
            index = itemIndex;
          }
        });
        updateStatus(false);
      });
    }, { passive: true });
    updateStatus(false);
    return { goTo: goTo, items: items };
  }

  function setupContentSliders() {
    buildHorizontalSlider(document.querySelector('.meta-benefit-grid'), '.meta-benefit-card', '광고계정 혜택', 'home_benefit_change');
    buildHorizontalSlider(document.querySelector('.media-logos-grid'), '.media-logo-tile', '지원 매체 로고', 'home_media_logo_change');
    var mediaSlider = buildHorizontalSlider(document.querySelector('.media-detail-grid'), '.media-detail', '매체별 상세 혜택', 'home_media_detail_change');
    if (!mediaSlider) return;
    var logoLinks = Array.prototype.slice.call(document.querySelectorAll('.media-logo-tile[href^="#m-"]'));
    logoLinks.forEach(function (link) {
      link.addEventListener('click', function () {
        var targetId = link.getAttribute('href').slice(1);
        var targetIndex = mediaSlider.items.findIndex(function (item) { return item.id === targetId; });
        if (targetIndex < 0) return;
        mediaSlider.goTo(targetIndex, 'logo');
      });
    });
  }

  function setupFeeTabs() {
    var section = document.getElementById('fee-truth');
    if (!section) return;
    var panels = [
      section.querySelector('.card-statement-wrap'),
      section.querySelector('.fee-flow-explainer'),
      section.querySelector('.other-cards-warning')
    ];
    if (panels.some(function (panel) { return !panel; })) return;
    var labels = ['실제 청구 내역', '수수료 발생 단계', '카드사별 차이'];
    var tablist = document.createElement('div');
    tablist.className = 'fee-story-tabs';
    tablist.setAttribute('role', 'tablist');
    tablist.setAttribute('aria-label', '해외 카드 결제 비용 설명');
    var tabs = labels.map(function (label, index) {
      var tab = document.createElement('button');
      var panelId = 'fee-story-panel-' + (index + 1);
      tab.id = 'fee-story-tab-' + (index + 1);
      tab.className = 'fee-story-tab';
      tab.type = 'button';
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', panelId);
      tab.textContent = label;
      panels[index].id = panelId;
      panels[index].dataset.feePanel = String(index + 1);
      panels[index].setAttribute('role', 'tabpanel');
      panels[index].setAttribute('aria-labelledby', tab.id);
      tablist.appendChild(tab);
      return tab;
    });
    panels[0].insertAdjacentElement('beforebegin', tablist);

    function activate(index, focus, announce) {
      tabs.forEach(function (tab, tabIndex) {
        var selected = tabIndex === index;
        tab.setAttribute('aria-selected', selected ? 'true' : 'false');
        tab.tabIndex = selected ? 0 : -1;
        panels[tabIndex].hidden = !selected;
      });
      if (focus) tabs[index].focus();
      if (announce) emit('home_fee_tab_change', { tab_index: index + 1, label: labels[index] });
    }
    tabs.forEach(function (tab, index) {
      tab.addEventListener('click', function () { activate(index, false, true); });
      tab.addEventListener('keydown', function (event) {
        var nextIndex = null;
        if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
        if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
        if (event.key === 'Home') nextIndex = 0;
        if (event.key === 'End') nextIndex = tabs.length - 1;
        if (nextIndex === null) return;
        event.preventDefault();
        activate(nextIndex, true, true);
      });
    });
    activate(0, false, false);
  }

  function setupSolutionTabs() {
    var section = document.getElementById('how');
    if (!section) return;
    var panels = Array.prototype.slice.call(section.querySelectorAll('.sfb'));
    if (panels.length !== 2) return;
    var labels = ['카드 결제', '파트너 인보이스'];
    var tablist = document.createElement('div');
    tablist.className = 'solution-story-tabs';
    tablist.setAttribute('role', 'tablist');
    tablist.setAttribute('aria-label', '광고비 결제 방식 비교');
    var tabs = labels.map(function (label, index) {
      var tab = document.createElement('button');
      tab.id = 'solution-story-tab-' + (index + 1);
      tab.className = 'solution-story-tab';
      tab.type = 'button';
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', 'solution-story-panel-' + (index + 1));
      tab.textContent = label;
      panels[index].id = 'solution-story-panel-' + (index + 1);
      panels[index].dataset.solutionPanel = String(index + 1);
      panels[index].setAttribute('role', 'tabpanel');
      panels[index].setAttribute('aria-labelledby', tab.id);
      tablist.appendChild(tab);
      return tab;
    });
    var grid = section.querySelector('.solution-grid');
    grid.insertAdjacentElement('beforebegin', tablist);

    function activate(index, focus, announce) {
      tabs.forEach(function (tab, tabIndex) {
        var selected = tabIndex === index;
        tab.setAttribute('aria-selected', selected ? 'true' : 'false');
        tab.tabIndex = selected ? 0 : -1;
        panels[tabIndex].hidden = !selected;
      });
      if (focus) tabs[index].focus();
      if (announce) emit('home_solution_tab_change', { tab_index: index + 1, label: labels[index] });
    }
    tabs.forEach(function (tab, index) {
      tab.addEventListener('click', function () { activate(index, false, true); });
      tab.addEventListener('keydown', function (event) {
        var nextIndex = null;
        if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
        if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
        if (event.key === 'Home') nextIndex = 0;
        if (event.key === 'End') nextIndex = tabs.length - 1;
        if (nextIndex === null) return;
        event.preventDefault();
        activate(nextIndex, true, true);
      });
    });
    activate(0, false, false);
  }

  function setupCompareDisclosure() {
    var section = document.querySelector('.compare');
    var heading = section && section.querySelector('.section-head');
    if (!section || !heading) return;
    var button = document.createElement('button');
    button.className = 'compare-disclosure';
    button.type = 'button';
    button.setAttribute('aria-expanded', 'false');
    button.innerHTML = '<span><strong>일반 계정과 파트너 계정, 8개 항목 비교</strong><span>수수료·정산·지원 범위를 한 번에 확인</span></span><b aria-hidden="true">+</b>';
    heading.insertAdjacentElement('afterend', button);
    button.addEventListener('click', function () {
      var expanded = section.classList.toggle('is-expanded');
      button.setAttribute('aria-expanded', expanded ? 'true' : 'false');
      button.querySelector('strong').textContent = expanded ? '상세 비교 접기' : '일반 계정과 파트너 계정, 8개 항목 비교';
      emit('home_compare_toggle', { expanded: expanded });
    });
  }

  function setupReceiptDisclosure() {
    var receipt = document.getElementById('receipt');
    if (!receipt) return;
    var rows = Array.prototype.slice.call(receipt.querySelectorAll('.receipt-row.fee,.receipt-row.subtotal'));
    var input = receipt.querySelector('.receipt-row.input');
    if (!rows.length || !input) return;
    var details = document.createElement('div');
    details.id = 'receipt-cost-details';
    details.className = 'receipt-cost-details';
    rows[0].insertAdjacentElement('beforebegin', details);
    rows.forEach(function (row) { details.appendChild(row); });
    details.hidden = true;
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'receipt-cost-toggle';
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', details.id);
    button.innerHTML = '<span>추가 결제 비용 4개 항목 보기</span><b aria-hidden="true">+</b>';
    input.insertAdjacentElement('afterend', button);
    button.addEventListener('click', function () {
      var expanded = button.getAttribute('aria-expanded') !== 'true';
      button.setAttribute('aria-expanded', expanded ? 'true' : 'false');
      button.querySelector('span').textContent = expanded ? '추가 결제 비용 항목 접기' : '추가 결제 비용 4개 항목 보기';
      details.hidden = !expanded;
    });
  }

  function setupScrollReveal() {
    var targets = Array.prototype.slice.call(document.querySelectorAll('.meta-benefits,#fee-truth,#how,.stats-section,#cases,#supported-media,#home-process,.compare,#apply,#service-guide'));
    if (!('IntersectionObserver' in window) || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      targets.forEach(function (target) { target.classList.add('is-visible'); });
      return;
    }
    targets.forEach(function (target) { target.classList.add('home-reveal'); });
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -8% 0px' });
    targets.forEach(function (target) { observer.observe(target); });
  }

  function restoreInitialHashPosition() {
    if (!window.location.hash) return;
    var targetId;
    try {
      targetId = decodeURIComponent(window.location.hash.slice(1));
    } catch (error) {
      targetId = window.location.hash.slice(1);
    }
    var target = document.getElementById(targetId);
    if (!target) return;
    window.requestAnimationFrame(function () {
      window.requestAnimationFrame(function () {
        var marginTop = parseFloat(window.getComputedStyle(target).scrollMarginTop) || 0;
        var top = window.scrollY + target.getBoundingClientRect().top - marginTop;
        window.scrollTo({ top: Math.max(0, top), left: window.scrollX, behavior: 'auto' });
      });
    });
  }

  function init() {
    document.documentElement.classList.add('home-story-enhanced');
    setupStoryNav();
    setupCarousel();
    setupProcessTabs();
    setupContentSliders();
    setupFeeTabs();
    setupSolutionTabs();
    setupReceiptDisclosure();
    setupCompareDisclosure();
    setupScrollReveal();
    restoreInitialHashPosition();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
