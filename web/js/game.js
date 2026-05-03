/* ============================================
   Super Mario Phoenix — Mini Runner Demo
   Ultra-smooth, fixed-timestep canvas game.
   Uses real sprites from the Godot project.
   ============================================ */
(function () {
  'use strict';

  const canvas = document.getElementById('gameCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.imageSmoothingEnabled = false;

  // ---- Logical (pixel-art) resolution. Render to this, scale to display. ----
  const VW = 800;
  const VH = 240;

  // Crisp DPR-aware sizing without breaking pixel-art look
  function resizeCanvas() {
    const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2));
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.floor(rect.width * dpr);
    canvas.height = Math.floor(rect.height * dpr);
    ctx.imageSmoothingEnabled = false;
  }
  window.addEventListener('resize', resizeCanvas);

  // ---- Sprite assets (sheet metadata matches the source PNGs) ----
  const sprites = {};
  function img(src) {
    const i = new Image();
    i.src = src;
    return i;
  }
  sprites.mario  = img('/assets/sprites/MarioBig.png');     // 256x96, 4 cols x 3 rows, 64x32 frame -> use row 0 (run cycle)
  sprites.goomba = img('/assets/sprites/Goomba.png');       // 192x64, 3 frames @ 64x64
  sprites.coin   = img('/assets/sprites/StaticCoin.png');   // 64x112, 7 frames @ 64x16 vertical
  sprites.sky    = img('/assets/sprites/DaySky.png');

  // Frame definitions
  const MARIO = {
    fw: 64, fh: 32, // frame size on the source sheet
    runRow: 0,
    runFrames: [0, 1, 2, 3], // run cycle
    standFrame: 0,
    jumpFrame: 1,
  };
  const GOOMBA = { fw: 64, fh: 64, walkFrames: [0, 1] };
  const COIN   = { fw: 64, fh: 16, frames: 7 };

  // ---- Audio ----
  const sfx = {
    coin: new Audio('/assets/audio/Coin.wav'),
    jump: new Audio('/assets/audio/jump.wav'),
    up:   new Audio('/assets/audio/1up.wav'),
  };
  Object.values(sfx).forEach((a) => { a.volume = 0.4; a.preload = 'auto'; });
  function play(name) {
    try {
      const a = sfx[name];
      if (!a) return;
      a.currentTime = 0;
      a.play().catch(() => {});
    } catch (_) {}
  }

  // ---- Game state ----
  const GROUND_Y = VH - 32;     // top of ground strip
  const GRAVITY  = 0.55;
  const JUMP_VY  = -10.2;
  const RUN_SPD  = 3.0;

  const state = {
    running: false,
    over: false,
    score: 0,
    coins: 0,
    time: 400,
    timeAccum: 0,
    distance: 0,
    speed: 3.5,
    bgX: 0,
    groundX: 0,
    player: {
      x: 80, y: GROUND_Y - 32,
      vx: 0, vy: 0, w: 32, h: 32,
      onGround: true, facing: 1,
      animTime: 0, animFrame: 0,
    },
    enemies: [],   // {x,y,w,h,animTime,animFrame, alive}
    coins: [],     // {x,y,w,h,animTime,animFrame, taken}
    coinCount: 0,
    spawnEnemyT: 1.6,
    spawnCoinT: 0.9,
    keys: { left: false, right: false, jump: false },
  };

  // ---- HUD ----
  const hudScore = document.getElementById('hudScore');
  const hudCoins = document.getElementById('hudCoins');
  const hudTime  = document.getElementById('hudTime');
  function pad(n, len) { return String(n).padStart(len, '0'); }
  function updateHUD() {
    hudScore && (hudScore.textContent = pad(state.score, 6));
    hudCoins && (hudCoins.textContent = pad(state.coinCount, 2));
    hudTime  && (hudTime.textContent  = pad(Math.max(0, Math.floor(state.time)), 3));
  }

  // ---- Input ----
  const keyDown = {};
  function bindKey(code, prop, down) {
    state.keys[prop] = down;
    keyDown[code] = down;
  }
  window.addEventListener('keydown', (e) => {
    switch (e.code) {
      case 'ArrowLeft':  case 'KeyA': bindKey(e.code, 'left',  true);  e.preventDefault(); break;
      case 'ArrowRight': case 'KeyD': bindKey(e.code, 'right', true);  e.preventDefault(); break;
      case 'Space': case 'ArrowUp': case 'KeyW':
        bindKey(e.code, 'jump', true);
        if (!state.running && !state.over) startGame();
        e.preventDefault();
        break;
      case 'KeyR':
        if (state.over) startGame();
        break;
    }
  }, { passive: false });
  window.addEventListener('keyup', (e) => {
    switch (e.code) {
      case 'ArrowLeft':  case 'KeyA': bindKey(e.code, 'left',  false); break;
      case 'ArrowRight': case 'KeyD': bindKey(e.code, 'right', false); break;
      case 'Space': case 'ArrowUp': case 'KeyW': bindKey(e.code, 'jump', false); break;
    }
  });

  // Touch buttons
  function bindTouch(id, prop) {
    const el = document.getElementById(id);
    if (!el) return;
    const on  = (e) => { e.preventDefault(); state.keys[prop] = true;  if (prop === 'jump' && !state.running && !state.over) startGame(); };
    const off = (e) => { e.preventDefault(); state.keys[prop] = false; };
    el.addEventListener('touchstart', on,  { passive: false });
    el.addEventListener('touchend',   off, { passive: false });
    el.addEventListener('touchcancel',off, { passive: false });
    el.addEventListener('mousedown',  on);
    el.addEventListener('mouseup',    off);
    el.addEventListener('mouseleave', off);
  }
  bindTouch('tcLeft',  'left');
  bindTouch('tcRight', 'right');
  bindTouch('tcJump',  'jump');

  // Tap-to-jump on the canvas itself (mobile friendly)
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (!state.running && !state.over) { startGame(); return; }
    state.keys.jump = true;
    setTimeout(() => (state.keys.jump = false), 120);
  });

  // ---- Overlay / start ----
  const overlay = document.getElementById('gameOverlay');
  const startBtn = document.getElementById('startBtn');

  function showOverlay(html) {
    if (!overlay) return;
    overlay.classList.remove('hidden');
    if (html) overlay.firstElementChild.innerHTML = html;
  }
  function hideOverlay() {
    overlay && overlay.classList.add('hidden');
  }

  function resetWorld() {
    state.score = 0;
    state.coinCount = 0;
    state.time = 400;
    state.timeAccum = 0;
    state.distance = 0;
    state.speed = 3.5;
    state.bgX = 0;
    state.groundX = 0;
    state.enemies.length = 0;
    state.coins.length = 0;
    state.spawnEnemyT = 1.6;
    state.spawnCoinT = 0.9;
    const p = state.player;
    p.x = 80; p.y = GROUND_Y - 32;
    p.vx = 0; p.vy = 0; p.onGround = true;
    p.animTime = 0; p.animFrame = 0; p.facing = 1;
    updateHUD();
  }

  function startGame() {
    resetWorld();
    state.running = true;
    state.over = false;
    hideOverlay();
    play('jump');
  }

  function endGame() {
    state.running = false;
    state.over = true;
    showOverlay(
      `<h3>Game Over</h3>
       <p class="muted">Score: ${pad(state.score, 6)} · Coins: ${pad(state.coinCount, 2)}</p>
       <button class="btn btn-primary" id="restartBtn">↻ Play Again</button>`
    );
    setTimeout(() => {
      const r = document.getElementById('restartBtn');
      r && r.addEventListener('click', startGame);
    }, 0);
  }

  startBtn && startBtn.addEventListener('click', startGame);

  // ---- Spawning ----
  function spawnEnemy() {
    state.enemies.push({
      x: VW + 20,
      y: GROUND_Y - 28,
      w: 28, h: 28,
      animTime: 0, animFrame: 0, alive: true,
    });
  }
  function spawnCoin() {
    const high = Math.random() < 0.4;
    state.coins.push({
      x: VW + 30 + Math.random() * 40,
      y: high ? GROUND_Y - 90 : GROUND_Y - 40,
      w: 18, h: 24,
      animTime: 0, animFrame: 0, taken: false,
    });
  }

  // ---- AABB ----
  function hit(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  // ---- Update (fixed-step) ----
  function update(dt) {
    if (!state.running) return;

    // Time tick
    state.timeAccum += dt;
    if (state.timeAccum >= 0.4) {
      state.time -= 1;
      state.timeAccum = 0;
      if (state.time <= 0) { endGame(); return; }
    }

    // Speed scales gently with distance for that "ramp up" feel
    state.speed = 3.4 + Math.min(2.6, state.distance / 1200);

    const p = state.player;

    // Horizontal control (player can nudge but world auto-scrolls)
    const ax = (state.keys.right ? 1 : 0) - (state.keys.left ? 1 : 0);
    const targetVx = ax * RUN_SPD;
    p.vx += (targetVx - p.vx) * 0.25;

    // Jump
    if (state.keys.jump && p.onGround) {
      p.vy = JUMP_VY;
      p.onGround = false;
      play('jump');
    }
    // variable jump height
    if (!state.keys.jump && p.vy < -4) p.vy += 0.45;

    // Gravity
    p.vy += GRAVITY;
    if (p.vy > 14) p.vy = 14;

    // Apply
    p.x += p.vx;
    p.y += p.vy;

    // Keep player on screen horizontally (with margin)
    if (p.x < 24) p.x = 24;
    if (p.x > VW - 60) p.x = VW - 60;

    // Ground collision
    if (p.y + p.h >= GROUND_Y) {
      p.y = GROUND_Y - p.h;
      p.vy = 0;
      p.onGround = true;
    }

    // Animation
    p.animTime += dt;
    if (p.animTime > 0.09) {
      p.animTime = 0;
      p.animFrame = (p.animFrame + 1) % MARIO.runFrames.length;
    }
    if (Math.abs(p.vx) > 0.4) p.facing = p.vx > 0 ? 1 : -1;

    // World scroll & distance
    state.distance += state.speed;
    state.bgX     = (state.bgX     + state.speed * 0.25) % 256;
    state.groundX = (state.groundX + state.speed)        % 32;

    // Spawn timers
    state.spawnEnemyT -= dt;
    if (state.spawnEnemyT <= 0) {
      spawnEnemy();
      state.spawnEnemyT = 1.2 + Math.random() * 1.6;
    }
    state.spawnCoinT -= dt;
    if (state.spawnCoinT <= 0) {
      spawnCoin();
      state.spawnCoinT = 0.7 + Math.random() * 1.1;
    }

    // Enemies
    for (const e of state.enemies) {
      e.x -= state.speed;
      e.animTime += dt;
      if (e.animTime > 0.15) {
        e.animTime = 0;
        e.animFrame = (e.animFrame + 1) % GOOMBA.walkFrames.length;
      }
      if (e.alive && hit(p, e)) {
        // Stomp if falling
        if (p.vy > 1 && p.y + p.h - e.y < 16) {
          e.alive = false;
          p.vy = JUMP_VY * 0.6;
          state.score += 100;
          play('jump');
        } else {
          endGame();
          return;
        }
      }
    }
    state.enemies = state.enemies.filter((e) => e.x > -40 && e.alive);

    // Coins
    for (const c of state.coins) {
      c.x -= state.speed;
      c.animTime += dt;
      if (c.animTime > 0.08) {
        c.animTime = 0;
        c.animFrame = (c.animFrame + 1) % COIN.frames;
      }
      if (!c.taken && hit(p, c)) {
        c.taken = true;
        state.coinCount += 1;
        state.score += 200;
        play('coin');
        if (state.coinCount > 0 && state.coinCount % 10 === 0) {
          state.score += 1000;
          play('up');
        }
      }
    }
    state.coins = state.coins.filter((c) => c.x > -40 && !c.taken);

    // Distance score
    state.score += 1;
    updateHUD();
  }

  // ---- Render ----
  function render() {
    const W = canvas.width;
    const H = canvas.height;
    const sx = W / VW;
    const sy = H / VH;

    // Clear with sky color
    ctx.fillStyle = '#5c94fc';
    ctx.fillRect(0, 0, W, H);

    // Parallax sky/clouds (using DaySky tile)
    if (sprites.sky.complete && sprites.sky.naturalWidth) {
      const tileW = 256;
      const drawW = tileW * sx;
      const drawH = (VH - 32) * sy;
      let x = -state.bgX * sx;
      while (x < W) {
        ctx.drawImage(sprites.sky, 0, 0, 512, 512, x, 0, drawW, drawH);
        x += drawW;
      }
    }

    // Hills (cheap drawn shapes for depth)
    ctx.fillStyle = '#00a800';
    for (let i = 0; i < 4; i++) {
      const hx = ((i * 240) - (state.bgX * 0.6) % 240) * sx;
      const hy = (GROUND_Y - 30) * sy;
      ctx.beginPath();
      ctx.ellipse(hx, hy, 110 * sx, 50 * sy, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ground
    ctx.fillStyle = '#c84c0c';
    ctx.fillRect(0, GROUND_Y * sy, W, (VH - GROUND_Y) * sy);
    ctx.fillStyle = 'rgba(0,0,0,.18)';
    for (let x = -state.groundX; x < VW; x += 32) {
      ctx.fillRect(x * sx, GROUND_Y * sy, 2 * sx, (VH - GROUND_Y) * sy);
    }
    ctx.fillStyle = '#000';
    ctx.fillRect(0, GROUND_Y * sy, W, 2 * sy);

    // Coins
    if (sprites.coin.complete) {
      for (const c of state.coins) {
        const fy = c.animFrame * COIN.fh;
        ctx.drawImage(
          sprites.coin,
          0, fy, COIN.fw, COIN.fh,
          c.x * sx, c.y * sy, c.w * sx, c.h * sy
        );
      }
    }

    // Enemies (Goomba)
    if (sprites.goomba.complete) {
      for (const e of state.enemies) {
        const fx = GOOMBA.walkFrames[e.animFrame] * GOOMBA.fw;
        ctx.drawImage(
          sprites.goomba,
          fx, 0, GOOMBA.fw, GOOMBA.fh,
          e.x * sx, e.y * sy, e.w * sx, e.h * sy
        );
      }
    }

    // Player (Mario, run cycle row 0)
    if (sprites.mario.complete) {
      const p = state.player;
      const frame = p.onGround ? MARIO.runFrames[p.animFrame] : MARIO.jumpFrame;
      const fx = frame * MARIO.fw;
      const fy = MARIO.runRow * MARIO.fh;
      const dw = p.w * sx;
      const dh = (p.h + 4) * sy;
      const dx = p.x * sx;
      const dy = (p.y - 4) * sy;

      if (p.facing < 0) {
        ctx.save();
        ctx.translate(dx + dw, dy);
        ctx.scale(-1, 1);
        ctx.drawImage(sprites.mario, fx, fy, MARIO.fw, MARIO.fh, 0, 0, dw, dh);
        ctx.restore();
      } else {
        ctx.drawImage(sprites.mario, fx, fy, MARIO.fw, MARIO.fh, dx, dy, dw, dh);
      }
    }
  }

  // ---- Fixed-timestep loop with smooth interpolation ----
  let last = performance.now();
  let acc = 0;
  const STEP = 1 / 60;

  function frame(now) {
    const delta = Math.min(0.1, (now - last) / 1000); // clamp for tab-switch
    last = now;
    acc += delta;
    while (acc >= STEP) {
      update(STEP);
      acc -= STEP;
    }
    render();
    requestAnimationFrame(frame);
  }

  // Start render loop after the preloader finishes (assets already cached)
  function boot() {
    resizeCanvas();
    requestAnimationFrame((t) => { last = t; requestAnimationFrame(frame); });
    updateHUD();
  }

  if (document.body.classList.contains('loaded')) boot();
  else document.addEventListener('phoenix:ready', boot, { once: true });

  // Pause when tab is hidden — saves battery, prevents catch-up lag
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      // do nothing — fixed-step clamp handles it
    } else {
      last = performance.now();
      acc = 0;
    }
  });
})();
