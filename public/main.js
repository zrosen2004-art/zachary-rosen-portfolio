/* =========================================================================
   ZACHARY ROSEN — PORTFOLIO · interactions (non-3D)
   3D scenes live in scenes.js
   ========================================================================= */
(function () {
  'use strict';

  /* Links to the old single-page anchors are already out in the world.
     Each project now has its own URL, so send them there instead of
     dropping people on a home page that no longer has that section. */
  var LEGACY = {
    p01: 'foundations-of-form', p02: 'ladder-climber', p03: 'observational-drawing',
    p04: 'empire-shade', p05: 'lithophane-lamp', p06: 'led-stadium',
    p07: 'modular-seating', p08: 'type-in-motion', p09: 'clawed-hopper',
    p10: 'hopper-mechanism', p11: 'brasilia-cathedral', p12: 'long-span-roof',
    /* the three IDEA 160 sections are one project now, so all three land there */
    p13: 'foundations-of-form', p14: 'foundations-of-form'
  };
  if (/^\/(index\.html)?$/.test(location.pathname)) {
    var legacyMatch = location.hash.match(/^#(p(?:0[1-9]|1[0-4]))$/);
    if (legacyMatch && LEGACY[legacyMatch[1]]) {
      location.replace('/work/' + LEGACY[legacyMatch[1]]);
      return;
    }
  }
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function motionOff() {
    return reduceMotion || document.documentElement.getAttribute('data-motion') === 'off';
  }

  /* ---------- Scroll reveal ----------
     Browsers with animation-timeline handle this in CSS; skip the observer
     entirely there rather than running both. */
  var cssScrollDriven = window.CSS && CSS.supports && CSS.supports('animation-timeline', 'view()');
  var reveals = cssScrollDriven ? [] : Array.prototype.slice.call(document.querySelectorAll('.reveal'));
  if (cssScrollDriven) {
    /* nothing to do: CSS drives it */
  } else if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add('in'); });
  }

  /* ---------- Hero entrance ----------
     The title starts masked below the line in CSS; adding .ready lets it slide
     up. Driven off first paint (not window.load) so a slow image never leaves
     the name hidden, and never makes it jump after it is already on screen. */
  var hero = document.getElementById('top');
  if (hero) {
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { hero.classList.add('ready'); });
    });
  }

  /* ---------- Progress bar + nav state ---------- */
  var bar = document.getElementById('scrollbar');
  var nav = document.getElementById('nav');
  /* Project and about pages have no hero behind the nav, so it is a solid bar
     from the first pixel; on the home page it only solidifies past the hero. */
  if (nav && !hero) nav.classList.add('solid');
  function onScroll() {
    var st = window.pageYOffset || document.documentElement.scrollTop;
    var docH = document.documentElement.scrollHeight - window.innerHeight;
    if (bar) bar.style.width = (docH > 0 ? (st / docH) * 100 : 0) + '%';
    if (nav && hero) nav.classList.toggle('solid', st > hero.offsetHeight - 90);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Parallax featured images ---------- */
  var parallaxEls = Array.prototype.slice.call(document.querySelectorAll('[data-parallax] .pimg'));
  var ticking = false;
  function parallax() {
    ticking = false;
    if (motionOff()) { parallaxEls.forEach(function (img) { img.style.transform = 'translateY(0)'; }); return; }
    var vh = window.innerHeight;
    parallaxEls.forEach(function (img) {
      var rect = img.parentElement.getBoundingClientRect();
      if (rect.bottom < -200 || rect.top > vh + 200) return;
      var progress = (rect.top + rect.height / 2 - vh / 2) / vh; // -1..1
      var shift = Math.max(-1, Math.min(1, progress)) * -7; // % of extra height
      img.style.transform = 'translateY(' + shift + '%)';
    });
  }
  function requestParallax() { if (!ticking) { ticking = true; requestAnimationFrame(parallax); } }
  window.addEventListener('scroll', requestParallax, { passive: true });
  window.addEventListener('resize', requestParallax);
  parallax();

  /* ---------- Self-hosted clips: play only while on screen ----------
     preload="none" until visible, so the clip costs nothing to visitors who
     never scroll to it, and never autoplays under prefers-reduced-motion. */
  var clips = Array.prototype.slice.call(document.querySelectorAll('.frame.clip video'));
  if (clips.length && 'IntersectionObserver' in window) {
    var vio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var v = e.target;
        if (e.isIntersecting && !motionOff()) {
          if (v.preload === 'none') { v.preload = 'auto'; v.load(); }
          var p = v.play();
          if (p && p.catch) p.catch(function () {});
        } else if (!v.paused) {
          v.pause();
        }
      });
    }, { threshold: 0.25 });
    clips.forEach(function (v) { vio.observe(v); });
  }

})();
