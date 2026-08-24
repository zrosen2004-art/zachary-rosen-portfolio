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
  var heroH = function () { return hero ? hero.offsetHeight : 600; };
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

  /* ---------- Marquee drift ---------- */
  var track = document.getElementById('marquee');
  if (track) {
    var mx = 0, halfW = 0, last = 0;
    var measure = function () { halfW = track.scrollWidth / 2; };
    measure();
    window.addEventListener('resize', measure);
    var tick = function (ts) {
      if (!last) last = ts;
      var dt = ts - last; last = ts;
      if (!motionOff()) {
        mx -= dt * 0.035;
        if (halfW && -mx >= halfW) mx += halfW;
        track.style.transform = 'translateX(' + mx + 'px)';
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
})();
