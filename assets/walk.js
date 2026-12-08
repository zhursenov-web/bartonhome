/* Barton Home — "walk through the house": a looping film that plays by itself while it is on screen.
   Room buttons jump to a room; the pause button stops it (and it stays stopped until pressed again).
   It also plays with "reduce motion" on: it is a calm, contained film with its own pause button. */
(function () {
  'use strict';
  var section = document.querySelector('[data-walk]');
  if (!section) return;
  var video = section.querySelector('video');
  var buttons = [].slice.call(section.querySelectorAll('[data-t]'));
  var toggle = section.querySelector('.walk-toggle');
  var bar = section.querySelector('.walk-progress i');
  var loaded = false, inView = false, userPaused = false;

  function load() {
    if (loaded) return; loaded = true;
    video.preload = 'auto'; video.load();
  }
  function setToggle() {
    var playing = !video.paused;
    toggle.classList.toggle('is-playing', playing);
    toggle.setAttribute('aria-label', playing ? 'Остановить видео' : 'Запустить видео');
  }
  function play() {
    load();
    var p = video.play(); if (p && p.catch) p.catch(function () {});
  }
  function sync() {
    if (inView && !userPaused) play(); else video.pause();
  }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (e) { if (e[0].isIntersecting) load(); }, { rootMargin: '100% 0px' }).observe(section);
    new IntersectionObserver(function (e) { inView = e[0].isIntersecting; sync(); }, { threshold: .35 }).observe(section);
  } else { load(); }

  video.addEventListener('play', setToggle);
  video.addEventListener('pause', setToggle);
  toggle.addEventListener('click', function () {
    userPaused = !video.paused;
    if (userPaused) video.pause(); else play();
  });

  buttons.forEach(function (b) {
    b.addEventListener('click', function () {
      load();
      var go = function () { video.currentTime = +b.dataset.t; };
      if (video.readyState >= 1) go(); else video.addEventListener('loadedmetadata', go, { once: true });
      userPaused = false; play();
    });
  });

  // progress line and the current room
  (function tick() {
    var d = video.duration, t = video.currentTime;
    if (d) {
      if (bar) bar.style.transform = 'scaleX(' + (t / d) + ')';
      var k = 0;
      buttons.forEach(function (b, i) { if (t >= +b.dataset.t - .5) k = i; });
      buttons.forEach(function (b, i) {
        var on = i === k;
        if (b.classList.contains('is-active') !== on) {
          b.classList.toggle('is-active', on);
          if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
        }
      });
    }
    requestAnimationFrame(tick);
  })();
  setToggle();
})();
