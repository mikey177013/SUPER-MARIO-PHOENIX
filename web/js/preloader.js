/* ============================================
   Super Mario Phoenix — Preloader
   Loads all critical assets before revealing site
   ============================================ */
(function () {
  'use strict';

  const ASSETS = [
    '/assets/icon.png',
    '/assets/sprites/MarioBig.png',
    '/assets/sprites/MarioFire.png',
    '/assets/sprites/LuigiBig.png',
    '/assets/sprites/Goomba.png',
    '/assets/sprites/KoopaTroopa.png',
    '/assets/sprites/StaticCoin.png',
    '/assets/sprites/SuperMushroom.png',
    '/assets/sprites/SuperStar.png',
    '/assets/sprites/FireFlower.png',
    '/assets/sprites/1UP.png',
    '/assets/sprites/DaySky.png',
    '/assets/audio/Coin.wav',
    '/assets/audio/jump.wav',
    '/assets/audio/select.wav',
    '/assets/audio/1up.wav',
  ];

  const TIPS = [
    'Tip: Press SPACE to jump',
    'Tip: Stomp Goombas, never touch them sideways!',
    'Tip: Coins give you points — and an extra life every 100',
    'Tip: Stars make you invincible',
    'Tip: Fire Flowers let you throw fireballs',
    'Tip: Hold the run button for extra speed',
    'Made with Godot Engine — by sano.senxpai',
  ];

  const fillEl = document.getElementById('preBarFill');
  const statusEl = document.getElementById('preStatus');
  const tipEl = document.getElementById('preTip');
  const preloaderEl = document.getElementById('preloader');

  let loaded = 0;
  const total = ASSETS.length;
  const startTs = performance.now();
  const minDuration = 900; // give the user a moment to enjoy the splash

  function setProgress(p) {
    const pct = Math.max(0, Math.min(100, Math.round(p * 100)));
    if (fillEl) fillEl.style.width = pct + '%';
    if (statusEl) statusEl.textContent = `Loading assets… ${pct}%`;
  }

  function rotateTip() {
    if (!tipEl) return;
    let i = 0;
    setInterval(() => {
      i = (i + 1) % TIPS.length;
      tipEl.style.opacity = '0';
      setTimeout(() => {
        tipEl.textContent = TIPS[i];
        tipEl.style.opacity = '0.85';
      }, 200);
    }, 2200);
  }
  rotateTip();

  function loadImage(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = img.onerror = () => resolve(src);
      img.src = src;
    });
  }

  function loadAudio(src) {
    return new Promise((resolve) => {
      const a = new Audio();
      const done = () => resolve(src);
      a.addEventListener('canplaythrough', done, { once: true });
      a.addEventListener('error', done, { once: true });
      // safety timeout — never let one stalled file hold the page
      setTimeout(done, 4000);
      a.preload = 'auto';
      a.src = src;
    });
  }

  function loadOne(src) {
    const lower = src.toLowerCase();
    const p = (lower.endsWith('.wav') || lower.endsWith('.mp3') || lower.endsWith('.ogg'))
      ? loadAudio(src)
      : loadImage(src);
    return p.then((s) => {
      loaded++;
      setProgress(loaded / total);
      return s;
    });
  }

  function finish() {
    const elapsed = performance.now() - startTs;
    const wait = Math.max(0, minDuration - elapsed);
    setTimeout(() => {
      setProgress(1);
      if (statusEl) statusEl.textContent = 'Ready! ▶';
      setTimeout(() => {
        if (preloaderEl) preloaderEl.classList.add('done');
        document.body.classList.add('loaded');
        // Notify any waiting modules
        document.dispatchEvent(new Event('phoenix:ready'));
      }, 280);
    }, wait);
  }

  // Kick off loading immediately, even before DOMContentLoaded
  Promise.all(ASSETS.map(loadOne))
    .then(finish)
    .catch(finish);

  // Hard fallback: never let preloader linger > 12s
  setTimeout(() => {
    if (preloaderEl && !preloaderEl.classList.contains('done')) finish();
  }, 12000);
})();
