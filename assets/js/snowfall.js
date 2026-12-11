/*!
 * snowfall.js — a drop-in falling-snow overlay for any web page.
 *
 * Re-implemented as plain JavaScript from the behaviour of the snow canvas on
 * 1waves.gd (a React component there): a fixed full-screen <canvas> that does
 * not catch clicks, round translucent flakes that sway on a sine wave, wind
 * from horizontal mouse movement, a "shake" burst, and a "vanish" mode where
 * the flakes speed up and fall away. No dependencies.
 *
 * QUICK START (auto-starts):
 *   <script src="snowfall.js" defer></script>
 *
 * Options as data- attributes on that same script tag:
 *   data-amount="0.5"            density, 0.25 (light) .. 3 (blizzard)
 *   data-color="rgba(255,255,255,0.85)"
 *   data-outline="rgba(10,22,40,0.25)"  thin ring so flakes show on light backgrounds ("" = none)
 *   data-z-index="45"
 *   data-max-dpr="2"
 *   data-mouse-wind="true"       mouse movement blows the snow
 *   data-reduced-motion="respect"   "respect" = no snow when the visitor asks for reduced motion; "ignore"
 *   data-autostart="false"       load it but don't start; call Snowfall.start() yourself
 *
 * JAVASCRIPT API (window.Snowfall):
 *   Snowfall.start({ amount: 1, color: "#fff" })  start, or update options while running
 *   Snowfall.stop()          snow stops spawning and the flakes on screen fall away
 *   Snowfall.destroy()       remove the canvas and listeners at once
 *   Snowfall.shake()         a burst of 260 fast flakes ("shake the snow globe")
 *   Snowfall.vanish(true)    flakes speed up and leave; vanish(false) to bring them back
 *   Snowfall.setAmount(1.5)
 *   Snowfall.isRunning()
 */
(function (root) {
  "use strict";
  if (root.Snowfall) return;

  var DEFAULTS = {
    amount: 0.5,
    color: "rgba(255,255,255,0.85)",
    outline: "",
    zIndex: 45,
    maxDpr: 2,
    mouseWind: true,
    reducedMotion: "respect",
  };

  var opts = assign({}, DEFAULTS);
  var canvas = null, ctx = null, w = 0, h = 0;
  var flakes = [];
  var raf = 0;
  var continuous = false;
  var vanishing = false;
  var wind = 0, lastX = null;

  function assign(t) {
    for (var i = 1; i < arguments.length; i++) {
      var s = arguments[i];
      if (s) for (var k in s) if (s[k] !== undefined) t[k] = s[k];
    }
    return t;
  }

  function clampAmount(a) {
    a = parseFloat(a);
    return isFinite(a) ? Math.max(0.25, Math.min(3, a)) : DEFAULTS.amount;
  }

  function resize() {
    var dpr = Math.min(root.devicePixelRatio || 1, opts.maxDpr);
    w = root.innerWidth;
    h = root.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function makeFlake(burst, y) {
    var vy = burst ? 1.5 + 2.5 * Math.random() : 0.4 + 0.8 * Math.random();
    return {
      x: Math.random() * w,
      y: y != null ? y : -10,
      r: burst ? 1.5 + 2.5 * Math.random() : 1 + 2 * Math.random(),
      vy: vy,
      vy0: vy,
      drift: 0.3 + 0.8 * Math.random(),
      phase: Math.random() * Math.PI * 2,
      burst: burst,
    };
  }

  function onMouseMove(e) {
    if (lastX !== null) wind = Math.max(-4, Math.min(4, wind + (e.clientX - lastX) * 0.04));
    lastX = e.clientX;
  }

  function frame() {
    wind *= 0.96;
    var target = continuous ? Math.round((w / 14) * opts.amount) : 0;
    var count = 0;
    for (var i = 0; i < flakes.length; i++) if (!flakes[i].burst) count++;
    if (count < target && Math.random() < 0.3 * opts.amount) flakes.push(makeFlake(false));

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = opts.color;
    if (opts.outline) {
      ctx.strokeStyle = opts.outline;
      ctx.lineWidth = 0.75;
    }

    for (var f = flakes.length - 1; f >= 0; f--) {
      var p = flakes[f];
      p.phase += 0.01;
      if (vanishing) p.vy = Math.min(p.vy * 1.08, 30);
      else p.vy += (p.vy0 - p.vy) * 0.1;
      p.y += p.vy;
      p.x += Math.sin(p.phase) * p.drift + wind * p.r * 0.5;
      if (p.x < -10) p.x = w + 10;
      else if (p.x > w + 10) p.x = -10;
      if (p.y > h + 10) {
        if (!p.burst && continuous && count <= target) {
          p.y = -10;
          p.x = Math.random() * w;
        } else {
          if (!p.burst) count--;
          flakes.splice(f, 1);
          continue;
        }
      }
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      if (opts.outline) ctx.stroke();
    }

    raf = flakes.length || continuous ? root.requestAnimationFrame(frame) : 0;
  }

  function loop() {
    if (!raf) raf = root.requestAnimationFrame(frame);
  }

  function mount() {
    if (canvas) return;
    canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    canvas.className = "snowfall-canvas";
    canvas.style.cssText =
      "position:fixed;inset:0;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:" + opts.zIndex;
    document.body.appendChild(canvas);
    ctx = canvas.getContext("2d");
    resize();
    root.addEventListener("resize", resize);
    if (opts.mouseWind) root.addEventListener("mousemove", onMouseMove, { passive: true });
  }

  function reducedMotion() {
    return (
      opts.reducedMotion === "respect" &&
      root.matchMedia &&
      root.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  var api = {
    start: function (o) {
      if (o) {
        assign(opts, o);
        opts.amount = clampAmount(opts.amount);
      }
      if (reducedMotion()) return api;
      mount();
      canvas.style.zIndex = opts.zIndex;
      continuous = true;
      loop();
      return api;
    },
    stop: function () {
      continuous = false;
      return api;
    },
    destroy: function () {
      continuous = false;
      if (raf) root.cancelAnimationFrame(raf);
      raf = 0;
      flakes = [];
      root.removeEventListener("resize", resize);
      root.removeEventListener("mousemove", onMouseMove);
      if (canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas);
      canvas = ctx = null;
      return api;
    },
    shake: function () {
      if (reducedMotion()) return api;
      mount();
      for (var i = 0; i < 260; i++) flakes.push(makeFlake(true, -Math.random() * h * 0.6));
      loop();
      return api;
    },
    vanish: function (on) {
      vanishing = on !== false;
      return api;
    },
    setAmount: function (a) {
      opts.amount = clampAmount(a);
      return api;
    },
    isRunning: function () {
      return continuous;
    },
  };
  root.Snowfall = api;

  // Auto-start from the <script> tag's data- attributes.
  var tag = document.currentScript;
  var d = (tag && tag.dataset) || {};
  var fromTag = {
    amount: d.amount,
    color: d.color,
    outline: d.outline,
    zIndex: d.zIndex,
    maxDpr: d.maxDpr ? parseFloat(d.maxDpr) : undefined,
    mouseWind: d.mouseWind ? d.mouseWind !== "false" : undefined,
    reducedMotion: d.reducedMotion,
  };
  assign(opts, fromTag);
  opts.amount = clampAmount(opts.amount);

  if (d.autostart !== "false") {
    if (document.body) api.start();
    else document.addEventListener("DOMContentLoaded", function () { api.start(); });
  }
})(window);
