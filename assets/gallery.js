/* Barton Home — photo grids ([data-photos]): thumbnails on the all-photos page rise in as they scroll into view;
   on any page a click on a photo opens a full-screen viewer (arrows, keyboard, swipe, Back button closes it). */
(function () {
  'use strict';
  // every photo grid on the page (rooms of a project, or the all-photos page) forms one sequence
  var links = [].slice.call(document.querySelectorAll('[data-photos] a'));
  if (!links.length) return;
  var thumbs = links.filter(function (a) { return a.closest('.photo-grid'); });
  var root = document.documentElement;
  var gsap = window.gsap;
  var motion = gsap && window.ScrollTrigger && !root.classList.contains('reduced');

  // Thumbnails rise in batches as they enter the screen
  if (motion && thumbs.length) {
    gsap.set(thumbs, { opacity: 0, y: 48 });
    ScrollTrigger.batch(thumbs, {
      start: 'top 94%', once: true,
      onEnter: function (batch) { gsap.to(batch, { opacity: 1, y: 0, duration: 1.2, ease: 'expo.out', stagger: .07, overwrite: true }); }
    });
  }

  // ---------- Viewer ----------
  var box, img, cap, count, closeBtn, prevBtn, nextBtn;
  var index = 0, open = false, lastFocus = null, pushed = false, token = 0;

  function build() {
    box = document.createElement('div');
    box.className = 'lightbox';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Просмотр фотографий');
    box.innerHTML =
      '<p class="lb-count" aria-live="polite"></p>' +
      '<button class="lb-close" type="button" aria-label="Закрыть"><i></i><i></i></button>' +
      '<figure class="lb-figure"><img class="lb-img" alt=""><figcaption class="lb-cap"></figcaption></figure>' +
      '<button class="round prev lb-prev" type="button" aria-label="Предыдущее фото"><span class="arrow" aria-hidden="true"></span></button>' +
      '<button class="round next lb-next" type="button" aria-label="Следующее фото"><span class="arrow" aria-hidden="true"></span></button>';
    document.body.appendChild(box);
    img = box.querySelector('.lb-img');
    cap = box.querySelector('.lb-cap');
    count = box.querySelector('.lb-count');
    closeBtn = box.querySelector('.lb-close');
    prevBtn = box.querySelector('.lb-prev');
    nextBtn = box.querySelector('.lb-next');
    closeBtn.addEventListener('click', function () { close(); });
    prevBtn.addEventListener('click', function () { step(-1); });
    nextBtn.addEventListener('click', function () { step(1); });
    // click on the dark area (not on the photo or buttons) closes
    box.addEventListener('click', function (e) { if (e.target === box || e.target.classList.contains('lb-figure')) close(); });
    var x0 = null, y0 = null;
    box.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    box.addEventListener('touchend', function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
      else if (dy > 90 && Math.abs(dy) > Math.abs(dx)) close();
      x0 = null;
    });
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function show(i, dir) {
    index = (i + links.length) % links.length;
    var a = links[index], thumb = a.querySelector('img');
    var my = ++token;
    count.textContent = pad(index + 1) + ' / ' + links.length;
    cap.textContent = thumb.alt;
    var next = new Image();
    next.src = a.href;
    var ready = next.decode ? next.decode() : Promise.resolve();
    ready.catch(function () {}).then(function () {
      if (my !== token) return;              // the visitor already moved on
      img.src = a.href;
      img.alt = thumb.alt;
      if (gsap && !root.classList.contains('reduced')) {
        gsap.fromTo(img, { opacity: 0, x: (dir || 0) * 40, scale: dir ? 1 : .985 },
          { opacity: 1, x: 0, scale: 1, duration: .7, ease: 'expo.out', overwrite: true });
      }
    });
    // warm up the neighbours
    [index + 1, index - 1].forEach(function (k) { new Image().src = links[(k + links.length) % links.length].href; });
  }

  function step(d) { if (open) show(index + d, d); }

  function openAt(i) {
    if (!box) build();
    lastFocus = document.activeElement;
    open = true;
    img.removeAttribute('src');
    box.classList.add('is-open');
    root.classList.add('lb-lock');
    if (window.BartonLenis) window.BartonLenis.stop();
    show(i, 0);
    closeBtn.focus({ preventScroll: true });
    if (!pushed) { history.pushState({ lightbox: true }, ''); pushed = true; }
  }

  function close(fromHistory) {
    if (!open) return;
    open = false;
    box.classList.remove('is-open');
    root.classList.remove('lb-lock');
    if (window.BartonLenis) window.BartonLenis.start();
    if (lastFocus) lastFocus.focus({ preventScroll: true });
    if (pushed) { pushed = false; if (!fromHistory) history.back(); }
  }

  window.addEventListener('popstate', function () { if (open) { pushed = false; close(true); } });

  links.forEach(function (a, i) {
    a.addEventListener('click', function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return; // let "open in new tab" work
      e.preventDefault();
      openAt(i);
    });
  });

  document.addEventListener('keydown', function (e) {
    if (!open) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
    else if (e.key === 'Tab') {               // keep focus inside the viewer
      var f = [closeBtn, prevBtn, nextBtn], k = f.indexOf(document.activeElement);
      e.preventDefault();
      f[(k + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
  });
})();
