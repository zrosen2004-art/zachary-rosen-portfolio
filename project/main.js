/* =========================================================================
   ZACHARY ROSEN — PORTFOLIO · interactions (non-3D)
   3D scenes live in scenes.js
   ========================================================================= */
(function () {
  'use strict';
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function motionOff() {
    return reduceMotion || document.documentElement.getAttribute('data-motion') === 'off';
  }

  /* ---------- Scroll reveal ---------- */
  var reveals = Array.prototype.slice.call(document.querySelectorAll('.reveal'));
  if ('IntersectionObserver' in window) {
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

  /* ---------- Hero entrance ---------- */
  window.addEventListener('load', function () {
    var hs = document.querySelectorAll('[data-hero]');
    hs.forEach(function (el, i) {
      el.style.transform = 'translateY(110%)';
      el.style.transition = 'transform 1s cubic-bezier(0.16,1,0.3,1)';
      el.style.transitionDelay = (0.08 + i * 0.12) + 's';
      requestAnimationFrame(function () {
        requestAnimationFrame(function () { el.style.transform = 'translateY(0)'; });
      });
    });
  });

  /* ---------- Progress bar + nav state ---------- */
  var bar = document.getElementById('scrollbar');
  var nav = document.getElementById('nav');
  var heroH = function () { var h = document.getElementById('top'); return h ? h.offsetHeight : 600; };
  function onScroll() {
    var st = window.pageYOffset || document.documentElement.scrollTop;
    var docH = document.documentElement.scrollHeight - window.innerHeight;
    if (bar) bar.style.width = (docH > 0 ? (st / docH) * 100 : 0) + '%';
    if (nav) nav.classList.toggle('solid', st > heroH() - 90);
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

  /* ---------- Marquee drift ---------- */
  var track = document.getElementById('marquee');
  if (track) {
    var mx = 0, halfW = 0, last = 0;
    function measure() { halfW = track.scrollWidth / 2; }
    measure();
    window.addEventListener('resize', measure);
    function tick(ts) {
      if (!last) last = ts;
      var dt = ts - last; last = ts;
      if (!motionOff()) {
        mx -= dt * 0.035;
        if (halfW && -mx >= halfW) mx += halfW;
        track.style.transform = 'translateX(' + mx + 'px)';
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  /* ---------- Social: reel image cycling + story bars ---------- */
  var reel = document.getElementById('reel');
  if (reel) {
    var imgs = Array.prototype.slice.call(reel.querySelectorAll('img'));
    var bars = Array.prototype.slice.call(reel.querySelectorAll('.reel__bars i'));
    var cur = 0;
    if (imgs.length > 1 && !motionOff()) {
      setInterval(function () {
        cur = (cur + 1) % imgs.length;
        imgs.forEach(function (im, i) { im.classList.toggle('on', i === cur); });
        bars.forEach(function (b, i) {
          b.classList.toggle('done', i < cur);
          b.classList.toggle('now', i === cur);
        });
      }, 2600);
    }
  }

  /* ---------- Social: play insights bars when visible ---------- */
  var insights = document.querySelector('.insights');
  if (insights && 'IntersectionObserver' in window) {
    var io2 = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { insights.classList.add('play'); io2.disconnect(); }
      });
    }, { threshold: 0.4 });
    io2.observe(insights);
  }
})();
