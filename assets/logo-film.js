/* Barton Home — logo film: a pre-rendered reveal (video with transparency) over the dimmed hero,
   a soft halo in sync with the film, then the mark flies into the header logo.
   Same interface as before: window.BartonIntro.supported() / play({ target, onReveal, onLand }) */
(function () {
  'use strict';
  // Where the word BARTON sits in the film frame (fractions of width/height, measured from the last frame)
  var BOX = window.BARTON_FILM_BOX || { x: .225, y: .2906, w: .5516, h: .1844 };
  var HALO_AT = 3.45;   // halo peak, seconds into the film
  var REVEAL_AT = 4.9;  // hero copy and full-brightness film start
  var FLY_AT = 5.05;    // mark leaves for the header
  var LAND_AT = 6.25;

  /* Apple's engine (Safari, and every browser on iPhone/iPad: Chrome, Firefox, Edge there are WebKit too)
     shows WebM without its transparency, and the iPhone ignored the alpha of our HEVC film as well
     (a grey box). So Apple gets a plain H.264 film with the picture in the top half and its alpha mask
     in the bottom half, put together on a WebGL canvas. Everyone else keeps the VP9 film with alpha. */
  var STACKED = 'assets/logo-reveal-stacked.mp4';
  var glOK = null;
  function canGL() {
    if (glOK === null) {
      try { glOK = !!document.createElement('canvas').getContext('webgl'); } catch (e) { glOK = false; }
    }
    return glOK;
  }
  function source() {
    var v = document.createElement('video');
    var ua = navigator.userAgent;
    var webkit = /AppleWebKit/.test(ua) && !/Chrome\/|Chromium\/|Android/.test(ua);
    if (webkit) return canGL() && v.canPlayType('video/mp4') ? STACKED : null;
    if (v.canPlayType('video/webm; codecs="vp9"')) return 'assets/logo-reveal.webm';
    return null;
  }
  function supported() { return !!source() && !!window.gsap; }

  // Draws the stacked film onto a canvas: colour from the top half (premultiplied), alpha from the bottom
  function stackedCanvas(video) {
    var canvas = document.createElement('canvas');
    canvas.width = 1280; canvas.height = 640;
    var gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return null;
    function shader(type, src) { var sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh); return sh; }
    var prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER,
      'attribute vec2 p; varying vec2 uv; void main() { uv = vec2((p.x + 1.) * .5, (1. - p.y) * .5); gl_Position = vec4(p, 0., 1.); }'));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER,
      'precision mediump float; uniform sampler2D t; varying vec2 uv;' +
      'void main() { float a = texture2D(t, vec2(uv.x, .5 + uv.y * .5)).r;' +
      ' vec3 c = texture2D(t, vec2(uv.x, uv.y * .5)).rgb; gl_FragColor = vec4(min(c, vec3(a)), a); }'));
    gl.linkProgram(prog); gl.useProgram(prog);
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); });
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    var running = true;
    function draw() {
      if (video.readyState >= 2) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    }
    function loop() {
      if (!running) return;
      draw();
      if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(loop); else requestAnimationFrame(loop);
    }
    video.addEventListener('playing', function () { loop(); }, { once: true });
    canvas.stop = function () { running = false; };
    return canvas;
  }

  function play(opts) {
    var gsap = window.gsap;
    var src = source();
    if (!src) return false;
    opts = opts || {};
    var onReveal = opts.onReveal || function () {};
    var onLand = opts.onLand || function () {};
    var target = opts.target;
    var still = !!opts.still;   // reduced motion: no flight to the header, the mark fades where it is

    var wrap = document.createElement('div');
    wrap.className = 'intro';
    wrap.setAttribute('aria-hidden', 'true');
    var halo = document.createElement('div');
    halo.className = 'intro-halo';
    var film = document.createElement('video');
    film.muted = true; film.playsInline = true; film.preload = 'auto';
    film.setAttribute('muted', ''); film.setAttribute('playsinline', '');
    film.src = src;
    var view = film;              // what is shown on screen: the film itself, or the canvas it is drawn on
    if (src === STACKED) {
      view = stackedCanvas(film);
      if (!view) return false;
      // the source film stays in the page, tiny and nearly transparent: iPhone pauses videos it considers hidden
      film.className = 'intro-source';
    }
    view.className = 'intro-film';
    var skip = document.createElement('button');
    skip.type = 'button'; skip.className = 'intro-skip'; skip.textContent = 'Пропустить';
    wrap.appendChild(halo); wrap.appendChild(view); if (view !== film) wrap.appendChild(film); wrap.appendChild(skip);
    document.body.appendChild(wrap);

    function layout() {
      var vw = innerWidth, vh = innerHeight;
      var share = vw < 720 ? .5 : .22;                 // the word's share of the screen width
      var w = vw * share / BOX.w, h = w / 2;
      var cy = vh * .45;                                 // word centre, slightly above the middle
      var top = cy - (BOX.y + BOX.h / 2) * h;
      view.style.width = w + 'px'; view.style.height = h + 'px';
      view.style.left = (vw - w) / 2 + 'px'; view.style.top = top + 'px';
      var hw = vw * share * 1.7;
      halo.style.width = hw + 'px'; halo.style.height = hw * .62 + 'px';
      halo.style.left = (vw - hw) / 2 + 'px'; halo.style.top = cy - hw * .62 * .58 + 'px';
    }
    layout();
    addEventListener('resize', layout);

    var done = false, revealed = false, landed = false, tl = null;
    function reveal() { if (!revealed) { revealed = true; onReveal(); } }
    function land() { if (!landed) { landed = true; onLand(); } }
    function finish(fast) {
      if (done) return; done = true;
      if (tl) tl.kill();
      reveal(); land();
      gsap.to(wrap, { opacity: 0, duration: fast ? .5 : still ? 1 : .35, ease: 'power1.out', onComplete: cleanup });
    }
    function cleanup() {
      removeEventListener('resize', layout);
      removeEventListener('wheel', onSkip); removeEventListener('touchstart', onSkip); removeEventListener('keydown', onKey);
      if (view.stop) view.stop();
      film.pause(); film.removeAttribute('src'); film.load();
      wrap.remove();
    }
    function fly() {
      if (!target) return;
      var fr = view.getBoundingClientRect();
      var wx = fr.left + BOX.x * fr.width, wy = fr.top + BOX.y * fr.height;
      var ww = BOX.w * fr.width, wh = BOX.h * fr.height;
      var r = target.getBoundingClientRect();
      var ox = wx + ww / 2 - fr.left, oy = wy + wh / 2 - fr.top;
      gsap.set(view, { transformOrigin: ox + 'px ' + oy + 'px' });
      gsap.to(view, {
        x: (r.left + r.width / 2) - (wx + ww / 2), y: (r.top + r.height / 2) - (wy + wh / 2),
        scale: r.width / ww, duration: 1.2, ease: 'expo.inOut'
      });
      gsap.to(halo, { opacity: 0, duration: .5 });
    }

    function start() {
      if (tl || done) return;
      tl = gsap.timeline()
        .to(halo, { opacity: .95, scale: 1, duration: .7, ease: 'power2.out' }, HALO_AT - .65)
        .to(halo, { opacity: 0, scale: 1.08, duration: 1.5, ease: 'power2.inOut' }, HALO_AT + .25)
        .add(reveal, REVEAL_AT);
      if (still) tl.add(function () { finish(false); }, FLY_AT);
      else tl.add(fly, FLY_AT).add(function () { finish(false); }, LAND_AT);
    }
    gsap.set(halo, { opacity: 0, scale: .85 });
    film.addEventListener('playing', start, { once: true });
    film.addEventListener('error', function () { finish(true); });
    var p = film.play();
    if (p && p.catch) p.catch(function () { finish(true); });
    // If the film cannot start soon, do not hold the page hostage
    setTimeout(function () { if (!tl) finish(true); }, 4000);

    function onSkip() { finish(true); }
    function onKey(e) { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') finish(true); }
    skip.addEventListener('click', onSkip);
    addEventListener('wheel', onSkip, { passive: true });
    addEventListener('touchstart', onSkip, { passive: true });
    addEventListener('keydown', onKey);
    return true;
  }

  window.BartonIntro = { supported: supported, play: play };
})();
