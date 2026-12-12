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

  function init() {
    setupStoryNav();
    setupCarousel();
    setupProcessTabs();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
