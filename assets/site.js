/* Barton Home — motion */
(function () {
  'use strict';
  var root = document.documentElement;
  var reduced = root.classList.contains('reduced');
  var header = document.querySelector('[data-header]');
  var menu = document.getElementById('menu');
  var toggle = document.querySelector('.menu-toggle');
  var lenis = null;

  /* ---------- Mobile menu (works with or without GSAP) ---------- */
  function setMenu(open) {
    if (!menu || !toggle) return;
    toggle.setAttribute('aria-expanded', String(open));
    root.classList.toggle('menu-open', open);
    if (open) {
      closeDrops();
      menu.hidden = false;
      if (lenis) lenis.stop();
      if (window.gsap && !reduced) {
        gsap.fromTo(menu, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: .9, ease: 'expo.inOut' });
        gsap.fromTo(menu.querySelectorAll('nav a span, .menu-foot'), { yPercent: 110, opacity: 0 },
          { yPercent: 0, opacity: 1, duration: 1, ease: 'expo.out', stagger: .05, delay: .35 });
      }
      var first = menu.querySelector('a');
      if (first) first.focus({ preventScroll: true });
    } else {
      if (lenis) lenis.start();
      if (window.gsap && !reduced) {
        gsap.to(menu, { clipPath: 'inset(0 0 100% 0)', duration: .7, ease: 'expo.inOut', onComplete: function () { menu.hidden = true; } });
      } else {
        menu.hidden = true;
      }
    }
  }
  if (toggle) {
    toggle.addEventListener('click', function () { setMenu(toggle.getAttribute('aria-expanded') !== 'true'); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') { setMenu(false); toggle.focus(); }
    });
    matchMedia('(min-width: 66.01rem)').addEventListener('change', function (e) { if (e.matches) setMenu(false); });
  }

  /* ---------- Header tone: black bar over dark blocks, white bar over light ones ----------
     The block right under the bar decides. Its text colour says what it is: light text
     sits on a dark background (also on photos and video), dark text on a light one. */
  function luminance(css) {
    var m = css.match(/[\d.]+/g);
    if (!m || m.length < 3) return 1;
    var c = m.slice(0, 3).map(Number);
    if (css.indexOf('color(') === 0) c = c.map(function (v) { return v * 255; });
    return (.2126 * c[0] + .7152 * c[1] + .0722 * c[2]) / 255;
  }
  function updateTone() {
    if (!header) return;
    var y = header.offsetHeight + 2, x = window.innerWidth * .5;
    var stack = document.elementsFromPoint ? document.elementsFromPoint(x, y) : [document.elementFromPoint(x, y)];
    var el = null;
    for (var i = 0; i < stack.length; i++) {
      if (stack[i] && !header.contains(stack[i]) && stack[i] !== root) { el = stack[i]; break; }
    }
    var block = (el && el.closest('main > *, body > *')) || document.body;
    var tone = luminance(getComputedStyle(block).color) > .5 ? 'dark' : 'light';
    if (header.getAttribute('data-tone') !== tone) header.setAttribute('data-tone', tone);
  }

  /* ---------- "Проекты" dropdown ----------
     With a mouse it opens on hover (CSS). On touch screens a tap on "Проекты" opens and
     closes the list instead of leaving the page; "Все проекты" at the end leads to the portfolio. */
  var drops = Array.prototype.slice.call(document.querySelectorAll('[data-drop]'));
  var noHover = matchMedia('(hover: none)');
  function setDrop(drop, open) {
    drop.classList.toggle('is-open', open);
    var t = drop.querySelector('.drop-trigger');
    if (t) t.setAttribute('aria-expanded', String(open));
  }
  function closeDrops() { drops.forEach(function (d) { if (d.classList.contains('is-open')) setDrop(d, false); }); }
  drops.forEach(function (drop) {
    var trigger = drop.querySelector('.drop-trigger');
    if (!trigger) return;
    trigger.addEventListener('click', function (e) {
      if (!noHover.matches) return;
      e.preventDefault();
      setDrop(drop, !drop.classList.contains('is-open'));
    });
    drop.addEventListener('mouseenter', function () { if (!noHover.matches) trigger.setAttribute('aria-expanded', 'true'); });
    drop.addEventListener('mouseleave', function () { if (!noHover.matches) trigger.setAttribute('aria-expanded', 'false'); });
  });
  document.addEventListener('click', function (e) {
    if (!e.target.closest('[data-drop]')) closeDrops();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var inside = document.activeElement && document.activeElement.closest('[data-drop]');
    closeDrops();
    if (inside) { var t = inside.querySelector('.drop-trigger'); if (t) t.blur(); }
  });

  var toneQueued = false;
  function onScrollTone() {
    if (toneQueued) return;
    toneQueued = true;
    requestAnimationFrame(function () {
      toneQueued = false;
      updateTone();
      if (header && header.classList.contains('is-hidden')) closeDrops();
    });
  }
  window.addEventListener('scroll', onScrollTone, { passive: true });
  window.addEventListener('resize', onScrollTone);
  window.addEventListener('load', updateTone);
  updateTone();

  /* ---------- Slider core (shared by animated and reduced modes) ---------- */
  function initSlider(el, animated) {
    var slides = Array.prototype.slice.call(el.querySelectorAll('.slide'));
    var current = 0, busy = false, timer = null, running = null;
    var counter = el.querySelector('[data-current]');
    var bar = el.querySelector('.slider-progress i');
    var DURATION = 7;
    var inView = true, hovered = false;

    slides.forEach(function (s, i) {
      s.classList.toggle('is-active', i === 0);
      s.inert = i !== 0;
    });

    function pad(n) { return (n < 10 ? '0' : '') + n; }

    function startProgress() {
      if (!animated || !bar) return;
      if (timer) timer.kill();
      timer = gsap.fromTo(bar, { scaleX: 0 }, { scaleX: 1, duration: DURATION, ease: 'none', onComplete: function () { go(1); } });
      if (!inView || hovered) timer.pause();
    }

    function go(dir, target) {
      if (slides.length < 2) return;
      // a press during a change finishes that change at once instead of being lost
      if (busy && running) running.progress(1);
      if (busy) return;
      var next = typeof target === 'number' ? target : (current + dir + slides.length) % slides.length;
      if (next === current) return;
      var from = slides[current], to = slides[next];
      if (counter) counter.textContent = pad(next + 1);
      to.inert = false; from.inert = true;

      if (!animated) {
        from.classList.remove('is-active'); to.classList.add('is-active'); current = next; return;
      }
      busy = true;
      var sign = dir < 0 ? -1 : 1;
      var toImg = to.querySelector('.slide-media img');
      var fromImg = from.querySelector('.slide-media img');
      var toCard = to.querySelectorAll('.slide-card > *');
      var fromCard = from.querySelector('.slide-card');
      to.classList.add('is-active');
      gsap.set(to, { zIndex: 2, visibility: 'visible' });
      gsap.set(from, { zIndex: 1 });

      var tl = running = gsap.timeline({
        defaults: { ease: 'expo.inOut' },
        onComplete: function () {
          from.classList.remove('is-active');
          gsap.set(from, { clearProps: 'zIndex,visibility' });
          gsap.set(to, { clearProps: 'zIndex,clipPath' });
          gsap.set(fromCard, { clearProps: 'all' });
          gsap.set(fromImg, { xPercent: 0, x: 0 });
          current = next; busy = false; running = null; startProgress();
        }
      });
      tl.fromTo(to, { clipPath: sign > 0 ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0%)', duration: 1.5 }, 0)
        .fromTo(toImg, { xPercent: 18 * sign, scale: 1.25 }, { xPercent: 0, scale: 1.05, duration: 1.9, ease: 'expo.out' }, 0)
        .to(fromImg, { xPercent: -22 * sign, duration: 1.5 }, 0)
        .to(fromCard, { y: -30, opacity: 0, duration: .6, ease: 'power2.in' }, 0)
        .fromTo(toCard, { y: 50, opacity: 0 }, { y: 0, opacity: 1, duration: 1.2, ease: 'expo.out', stagger: .08 }, .75);
      if (bar) tl.to(bar, { scaleX: 0, duration: .5, ease: 'power2.inOut' }, 0);
      if (timer) timer.kill();
    }

    var prev = el.querySelector('.prev'), nextBtn = el.querySelector('.next');
    if (prev) prev.addEventListener('click', function () { go(-1); });
    if (nextBtn) nextBtn.addEventListener('click', function () { go(1); });
    el.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    });

    /* Swipe. Touch events, not pointer events: phones cancel a pointer as soon as the page
       starts to scroll, which lost most swipes. The picture follows the finger; a short flick
       is enough; a swipe that starts on the button does not open the project. */
    var sx = 0, sy = 0, st = 0, dx = 0, axis = null, swiped = false;
    function dragParts() {
      var s = slides[current];
      return { img: s.querySelector('.slide-media img'), card: s.querySelector('.slide-card') };
    }
    function follow(d) {
      if (!animated || busy) return;
      var p = dragParts();
      gsap.set(p.img, { x: d * .45 });
      gsap.set(p.card, { x: d * .2, opacity: 1 - Math.min(Math.abs(d) / 600, .4) });
    }
    function settle() {
      if (!animated) return;
      var p = dragParts();
      gsap.to(p.img, { x: 0, duration: .7, ease: 'expo.out' });
      gsap.to(p.card, { x: 0, opacity: 1, duration: .7, ease: 'expo.out' });
    }
    function release() {
      if (axis !== 'x') { axis = null; return; }
      axis = null;
      var v = Math.abs(dx) / Math.max(Date.now() - st, 1);   // px per ms
      if (Math.abs(dx) > 60 || (Math.abs(dx) > 24 && v > .35)) go(dx < 0 ? 1 : -1);
      else settle();
    }
    el.addEventListener('touchstart', function (e) {
      if (e.touches.length > 1) { axis = 'y'; return; }
      sx = e.touches[0].clientX; sy = e.touches[0].clientY; st = Date.now(); dx = 0; axis = null; swiped = false;
    }, { passive: true });
    el.addEventListener('touchmove', function (e) {
      if (axis === 'y' || e.touches.length > 1) return;
      var mx = e.touches[0].clientX - sx, my = e.touches[0].clientY - sy;
      if (!axis) {
        if (Math.abs(mx) < 8 && Math.abs(my) < 8) return;
        axis = Math.abs(mx) > Math.abs(my) ? 'x' : 'y';
        if (axis === 'y') return;
        swiped = true;
      }
      if (e.cancelable) e.preventDefault();        // keep the page still while the slider is dragged
      dx = mx; follow(dx);
    }, { passive: false });
    el.addEventListener('touchend', release);
    el.addEventListener('touchcancel', function () { if (axis === 'x') settle(); axis = null; });
    // a drag that began on the button must not also open the project
    el.addEventListener('click', function (e) {
      if (swiped) { swiped = false; e.preventDefault(); e.stopPropagation(); }
    }, true);

    // Mouse drag on desktop
    var mx0 = null, my0 = null;
    el.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.target.closest('a, button')) return;
      mx0 = e.clientX; my0 = e.clientY;
    });
    el.addEventListener('pointerup', function (e) {
      if (mx0 === null) return;
      var ddx = e.clientX - mx0, ddy = e.clientY - my0;
      mx0 = null;
      if (Math.abs(ddx) > 50 && Math.abs(ddx) > Math.abs(ddy)) go(ddx < 0 ? 1 : -1);
    });

    if (animated) {
      el.addEventListener('mouseenter', function () { hovered = true; if (timer) timer.pause(); });
      el.addEventListener('mouseleave', function () { hovered = false; if (timer && inView) timer.resume(); });
      el.addEventListener('focusin', function () { hovered = true; if (timer) timer.pause(); });
      el.addEventListener('focusout', function () { hovered = false; if (timer && inView) timer.resume(); });
      ScrollTrigger.create({
        trigger: el, start: 'top 70%', end: 'bottom 30%',
        onToggle: function (self) {
          inView = self.isActive;
          if (!timer) { if (inView) startProgress(); return; }
          if (inView && !hovered) timer.resume(); else timer.pause();
        }
      });
      inView = false;
      // Slight scale on resting image so the slide-in parallax has room
      slides.forEach(function (s) { gsap.set(s.querySelector('.slide-media img'), { scale: 1.05 }); });
    }
  }

  /* ---------- Reduced motion or missing libraries: still site ----------
     With "reduce motion" nothing zooms, slides or drifts, but the films still play
     and the logo intro still draws itself; it fades out instead of flying to the header. */
  function softIntro() {
    var hero = document.querySelector('.hero');
    var brand = header && header.querySelector('.brand');
    var useIntro = hero && document.body.classList.contains('home') && !location.hash &&
      window.gsap && window.BartonIntro && window.BartonIntro.supported();
    if (!useIntro) return;
    var shade = hero.querySelector('.hero-media').children;
    var copy = hero.querySelector('.hero-copy');
    gsap.set(shade, { filter: 'brightness(.3)' });
    gsap.set(copy, { opacity: 0 });
    if (brand) gsap.set(brand, { opacity: 0 });
    var started = window.BartonIntro.play({
      still: true,
      onReveal: function () {
        gsap.to(shade, { filter: 'brightness(1)', duration: 2.2, ease: 'power2.inOut' });
        gsap.to(copy, { opacity: 1, duration: 1.6, ease: 'power2.out' });
      },
      onLand: function () { if (brand) gsap.to(brand, { opacity: 1, duration: .9 }); }
    });
    if (!started) gsap.set([shade, copy, brand].filter(Boolean), { clearProps: 'filter,opacity' });
  }
  if (reduced || !window.gsap || !window.ScrollTrigger || !window.SplitText) {
    root.classList.remove('js');
    root.classList.add('ready');
    document.querySelectorAll('[data-slider]').forEach(function (el) { initSlider(el, false); });
    var v = document.querySelector('.hero-media video');
    if (v && v.play) { var vp = v.play(); if (vp && vp.catch) vp.catch(function () {}); }
    if (reduced) softIntro();
    return;
  }

  gsap.registerPlugin(ScrollTrigger, SplitText);
  root.classList.add('ready');

  /* ---------- Smooth scroll ---------- */
  if (window.Lenis) {
    lenis = new Lenis({ lerp: .085, wheelMultiplier: .9, anchors: { offset: -60 } });
    window.BartonLenis = lenis;
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
    gsap.ticker.lagSmoothing(0);
  }

  /* ---------- Header: hide on the way down, return on the way up ---------- */
  if (header) {
    ScrollTrigger.create({
      start: 0, end: 'max',
      onUpdate: function (self) {
        var y = self.scroll();
        updateTone();
        if (root.classList.contains('menu-open')) return;
        header.classList.toggle('is-hidden', self.direction === 1 && y > window.innerHeight * .5);
      },
      onRefresh: updateTone
    });
  }

  /* ---------- Text: masked line reveal ---------- */
  function splitLines(el, opts) {
    return SplitText.create(el, {
      type: 'lines', mask: 'lines', linesClass: 'line', autoSplit: true,
      onSplit: function (self) {
        gsap.set(el, { visibility: 'visible' });
        return opts(self);
      }
    });
  }

  function scrollReveals() {
    document.querySelectorAll('[data-split]:not([data-split="intro"])').forEach(function (el) {
      splitLines(el, function (self) {
        return gsap.from(self.lines, {
          yPercent: 115, rotate: 1.5, duration: 1.5, ease: 'expo.out', stagger: .1,
          scrollTrigger: { trigger: el, start: 'top 88%', once: true }
        });
      });
    });

    // Statement: words light up as you read
    document.querySelectorAll('[data-statement]').forEach(function (el) {
      SplitText.create(el, {
        type: 'words', autoSplit: true,
        onSplit: function (self) {
          return gsap.fromTo(self.words, { opacity: .14 }, {
            opacity: 1, ease: 'none', stagger: .08,
            scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 50%', scrub: .6 }
          });
        }
      });
    });

    // Simple rise for supporting text, buttons, rows
    document.querySelectorAll('[data-rise]').forEach(function (el) {
      gsap.from(el, { y: 60, opacity: 0, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
    });
    document.querySelectorAll('[data-rise-group]').forEach(function (el) {
      gsap.from(el.children, { y: 60, opacity: 0, duration: 1.4, ease: 'expo.out', stagger: .12, scrollTrigger: { trigger: el, start: 'top 85%', once: true } });
    });
    document.querySelectorAll('[data-lines] > *').forEach(function (row) {
      gsap.fromTo(row, { '--line': 0 }, { '--line': 1, duration: 1.6, ease: 'expo.inOut', scrollTrigger: { trigger: row, start: 'top 92%', once: true } });
    });
  }

  /* ---------- Images: grow into place and float inside their frame ---------- */
  function imageMotion() {
    document.querySelectorAll('[data-reveal]').forEach(function (frame) {
      gsap.fromTo(frame, { clipPath: 'inset(14% 9% 14% 9%)' }, {
        clipPath: 'inset(0% 0% 0% 0%)', ease: 'none',
        scrollTrigger: { trigger: frame, start: 'top 98%', end: 'top 35%', scrub: .8 }
      });
    });
    document.querySelectorAll('[data-parallax]').forEach(function (img) {
      var frame = img.parentElement;
      var amount = parseFloat(img.getAttribute('data-parallax')) || 10;
      gsap.fromTo(img, { yPercent: -amount, scale: 1.12 }, {
        yPercent: amount, scale: 1, ease: 'none',
        scrollTrigger: { trigger: frame, start: 'top bottom', end: 'bottom top', scrub: true }
      });
    });
    // Glass cards float up over their image
    document.querySelectorAll('[data-float]').forEach(function (card) {
      gsap.fromTo(card, { y: 160, opacity: 0 }, {
        y: 0, opacity: 1, ease: 'power2.out',
        scrollTrigger: { trigger: card.closest('section, .tile, .feature') || card, start: 'top 85%', end: 'top 25%', scrub: 1 }
      });
    });
    // Columns that drift at different speeds
    ScrollTrigger.matchMedia({
      '(min-width: 45.01rem)': function () {
        document.querySelectorAll('[data-speed]').forEach(function (el) {
          var k = parseFloat(el.getAttribute('data-speed')) || 0;
          gsap.fromTo(el, { y: 120 * k }, { y: -120 * k, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } });
        });
      }
    });
  }

  /* ---------- Hero ---------- */
  function heroIntro(withIntro) {
    var hero = document.querySelector('.hero');
    if (!hero) return null;
    var media = hero.querySelector('.hero-media');
    var video = hero.querySelector('video');
    var title = hero.querySelector('[data-split="intro"]');
    var rest = hero.querySelectorAll('.hero-lead, .hero .button, .hero-cue');
    var tl = gsap.timeline({ paused: true, defaults: { ease: 'expo.out' } });
    var tTitle = 1.25, tRest = 1.8;

    gsap.set(rest, { opacity: 0, y: 40 });
    if (withIntro) {
      // The film runs from the first second, dimmed under the logo intro
      if (video) video.play().catch(function () {});
      gsap.set(media.children, { filter: 'brightness(.3)', scale: 1.15 });
      gsap.to(media.children, { scale: 1, duration: 8, ease: 'power1.out' });
      tl.to(media.children, { filter: 'brightness(1)', duration: 2.4, ease: 'power2.inOut' }, 0);
      if (header) tl.fromTo(header, { opacity: 0 }, { opacity: 1, duration: 1.4, ease: 'power2.out' }, .1);
      tTitle = .5; tRest = 1;
    } else {
      tl.add(function () { if (video) { video.currentTime = 0; video.play().catch(function () {}); } }, 0)
        .fromTo(media, { clipPath: 'inset(49.6% 0% 49.6% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 2.2, ease: 'expo.inOut' }, 0)
        .fromTo(media.children, { scale: 1.35, filter: 'brightness(.25)' }, { scale: 1, filter: 'brightness(1)', duration: 3.4 }, .2);
      if (header) tl.fromTo(header, { opacity: 0, y: -30 }, { opacity: 1, y: 0, duration: 1.6, clearProps: 'transform' }, 1.3);
    }

    if (title) {
      splitLines(title, function (self) {
        var t = gsap.from(self.lines, { yPercent: 115, rotate: 2, duration: 1.8, ease: 'expo.out', stagger: .14, paused: true });
        tl.add(function () { t.play(); }, tTitle);
        return t;
      });
    }
    tl.to(rest, { opacity: 1, y: 0, duration: 1.6, stagger: .12 }, tRest);

    // Scroll: video sinks slower than the page, copy lifts away
    gsap.to(media, { yPercent: 28, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to(hero.querySelector('.hero-copy'), { yPercent: -40, opacity: 0, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom 20%', scrub: true } });
    return tl;
  }

  /* ---------- Page entrance ---------- */
  function revealPage(after, useIntro) {
    var isHome = document.body.classList.contains('home');
    // Home: the logo intro plays over the dimmed film, then flies into the header
    if (isHome && after && useIntro) {
      var brand = header && header.querySelector('.brand');
      if (brand) gsap.set(brand, { opacity: 0 });
      var started = window.BartonIntro.play({
        target: header && header.querySelector('.brand-word'),
        onReveal: function () { after.play(); },
        onLand: function () { if (brand) gsap.to(brand, { opacity: 1, duration: .35 }); }
      });
      if (started) return;
      if (brand) gsap.set(brand, { opacity: 1 });
    }
    var pageHeader = isHome ? null : header;
    var tl = gsap.timeline();
    if (pageHeader) tl.fromTo(pageHeader, { opacity: 0, y: -20 }, { opacity: 1, y: 0, duration: 1.2, ease: 'expo.out', clearProps: 'transform' }, .1);
    if (after) tl.add(function () { after.play(); }, 0);
    var pageImg = document.querySelector('.project-hero, main > .frame-wide');
    if (pageImg && !document.body.classList.contains('home')) {
      tl.fromTo(pageImg, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.4, ease: 'expo.inOut' }, .05);
    }
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.target && a.target !== '_self') return;
    var url = new URL(a.href, location.href);
    if (url.protocol !== location.protocol || url.host !== location.host) return;
    if (!/\.html$/.test(url.pathname)) return;
    var samePage = url.pathname === location.pathname;
    if (samePage && url.hash) {
      if (lenis) { e.preventDefault(); setMenu(false); lenis.scrollTo(url.hash, { offset: -60, duration: 1.6 }); }
      return;
    }
    setMenu(false);
  });


  /* ---------- Boot ---------- */
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(function () {
    document.querySelectorAll('[data-slider]').forEach(function (el) { initSlider(el, true); });
    var useIntro = document.body.classList.contains('home') && window.BartonIntro && window.BartonIntro.supported() && !location.hash;
    var intro = heroIntro(useIntro);
    scrollReveals();
    imageMotion();
    if (header && !document.body.classList.contains('home')) gsap.set(header, { opacity: 0 });
    revealPage(intro, useIntro);
    // Hash on arrival
    if (location.hash && lenis) setTimeout(function () { lenis.scrollTo(location.hash, { offset: -60, immediate: true }); ScrollTrigger.refresh(); }, 60);
    window.addEventListener('load', function () { ScrollTrigger.refresh(); });
    // an opened service step changes the page height
    document.addEventListener('toggle', function (e) { if (e.target.tagName === 'DETAILS') ScrollTrigger.refresh(); }, true);
  });
})();
