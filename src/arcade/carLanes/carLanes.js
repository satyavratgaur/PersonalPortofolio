// Car Lanes, ported from https://satyavratgaur.github.io/car-lanes/ (game.js).
//
// The original game owned the whole page: it looked up DOM nodes for the score,
// listened to keys on `document` and sized itself to the window. This module
// keeps the rules, feel and art, but draws into an offscreen canvas at a fixed
// resolution so the canvas can be used as the arcade cabinet's screen texture.
// Score and high score are drawn on the canvas, input comes in through
// `input()`, and time only advances when `step()` is called, so the cabinet
// can pause the game when the visitor steps away.

// Keyboard keys and the game action each one sends to input().
export const CAR_LANES_KEYS = {
  ArrowLeft: 'left',
  a: 'left',
  A: 'left',
  ArrowRight: 'right',
  d: 'right',
  D: 'right',
  ArrowUp: 'boost',
  ' ': 'start',
};

const WIDTH = 480;
const HEIGHT = 800;
const STEP_MS = 1000 / 60; // the original was tuned per 60fps frame
const CAR_SIZE = WIDTH / 6;
const SNACK_SIZE = WIDTH / 8;
const CAR_Y = HEIGHT - HEIGHT / 6;
const LANE_WIDTH = WIDTH / 2;
const LEFT_LANE_X = LANE_WIDTH / 2;
const RIGHT_LANE_X = LANE_WIDTH + LANE_WIDTH / 2;
const ANIMATION_DURATION = 100;
const SPAWN_DISTANCE = HEIGHT * 0.6;
const SPEED_INCREASE_INTERVAL = 3000;
const SPEED_BOOST_MULTIPLIER = 1.5;
const EXPLOSION_DURATION = 800;
const HUD_HEIGHT = 56;
const STORAGE_KEY = 'carLanesHighScore'; // same key as the standalone game

const TRAIL_COLOR = '#FFFF00';

class Particle {
  constructor(x, y, vx, vy, color, size, lifetime, gravity = 0, rotation = 0, rotationSpeed = 0) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.color = color;
    this.size = size;
    this.opacity = 1;
    this.age = 0;
    this.lifetime = lifetime;
    this.gravity = gravity;
    this.rotation = rotation;
    this.rotationSpeed = rotationSpeed;
  }

  update(dt) {
    this.x += this.vx;
    this.y += this.vy;
    if (this.gravity !== 0) this.vy += this.gravity;
    if (this.rotationSpeed !== 0) this.rotation += this.rotationSpeed;
    this.age += dt;
    this.opacity = Math.max(0, 1 - this.age / this.lifetime);
  }

  draw(ctx) {
    if (this.opacity <= 0) return;
    ctx.save();
    ctx.globalAlpha = this.opacity;
    ctx.fillStyle = this.color;
    if (this.rotation !== 0) {
      ctx.translate(this.x, this.y);
      ctx.rotate(this.rotation);
      ctx.fillRect(-this.size / 2, -this.size / 2, this.size, this.size);
    } else {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

class ParticleSystem {
  constructor() {
    this.particles = [];
    this.maxParticles = 500;
  }

  add(p) {
    if (this.particles.length < this.maxParticles) this.particles.push(p);
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      this.particles[i].update(dt);
      if (this.particles[i].age >= this.particles[i].lifetime) this.particles.splice(i, 1);
    }
  }

  trail(x, y, intensity = 1) {
    const size = 3 + intensity * 2;
    const lifetime = 300 + Math.random() * 300;
    this.add(new Particle(x, y, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.5, TRAIL_COLOR, size, lifetime));
  }

  explosion(x, y) {
    const colors = ['#FF0000', '#FF6600', '#FFAA00'];
    const count = 20 + Math.floor(Math.random() * 10);
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count;
      const speed = 2 + Math.random() * 3;
      this.add(
        new Particle(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed,
          colors[Math.floor(Math.random() * colors.length)], 4 + Math.random() * 6, 500 + Math.random() * 300)
      );
    }
  }

  sparkles(x, y) {
    const colors = ['#00FF00', '#00FFAA', '#FFFF00'];
    const count = 10 + Math.floor(Math.random() * 5);
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count;
      this.add(
        new Particle(x, y, Math.cos(angle) * 0.5, -2 - Math.random() * 2,
          colors[Math.floor(Math.random() * colors.length)], 3 + Math.random() * 3, 400 + Math.random() * 200)
      );
    }
  }

  confetti() {
    const colors = ['#790ECB', '#00FF00', '#FFFF00', '#FF00FF', '#00FFFF'];
    const count = 50 + Math.floor(Math.random() * 30);
    for (let i = 0; i < count; i++) {
      this.add(
        new Particle(Math.random() * WIDTH, -20, (Math.random() - 0.5) * 2, 1 + Math.random() * 2,
          colors[Math.floor(Math.random() * colors.length)], 4 + Math.random() * 4, 2000 + Math.random() * 1000,
          0.1, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.2)
      );
    }
  }
}

const loadHighScore = () => {
  try {
    const parsed = parseInt(localStorage.getItem(STORAGE_KEY), 10);
    return Number.isNaN(parsed) || parsed < 0 ? 0 : parsed;
  } catch (e) {
    return 0;
  }
};

const saveHighScore = (score) => {
  try {
    localStorage.setItem(STORAGE_KEY, String(score));
  } catch (e) {
    // storage disabled: the score just isn't kept
  }
};

const easeInOutQuad = (t) => (t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t);

// Audio is created on the first start, not on load, so the 600 KB of mp3s
// never count against the arcade's load time.
const createAudio = () => {
  let music = null;
  let gameOver = null;
  let muted = false;
  const ensure = () => {
    if (music) return;
    music = new Audio('/arcade/car-lanes-music.mp3');
    music.loop = true;
    music.volume = 0.5;
    gameOver = new Audio('/arcade/car-lanes-gameover.mp3');
    gameOver.volume = 0.7;
    music.muted = gameOver.muted = muted;
  };
  const play = (el) => el && el.play().catch(() => {});
  return {
    startMusic(fromTop) {
      ensure();
      if (fromTop) music.currentTime = 0;
      play(music);
    },
    pauseMusic() {
      if (music) music.pause();
    },
    gameOver() {
      ensure();
      music.pause();
      gameOver.currentTime = 0;
      play(gameOver);
    },
    setMuted(value) {
      muted = value;
      if (music) music.muted = gameOver.muted = value;
    },
    dispose() {
      if (music) {
        music.pause();
        music.src = '';
        gameOver.pause();
        gameOver.src = '';
      }
    },
  };
};

export function createCarLanes() {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  const audio = createAudio();
  const particles = new ParticleSystem();

  let gameState = 'start'; // 'start' | 'playing' | 'exploding' | 'gameOver'
  let score = 0;
  let highScore = loadHighScore();
  let isNewHighScore = false;
  let currentLane = 'left';
  let targetLane = 'left';
  let carX = LEFT_LANE_X;
  let carY = CAR_Y;
  let animationProgress = 0;
  let isAnimating = false;
  let snacks = [];
  let baseSpeed = 2.5;
  let currentSpeed = baseSpeed;
  let lastSpawnY = SPAWN_DISTANCE;
  let lastSpeedIncreaseTime = 0;
  let isSpeedBoosting = false;
  let explosionStartTime = 0;
  let clock = 0; // game time in ms, only advances while stepped
  let accumulator = 0;
  let blink = 0;

  const reset = () => {
    score = 0;
    currentLane = targetLane = 'left';
    carX = LEFT_LANE_X;
    carY = CAR_Y;
    animationProgress = 0;
    isAnimating = false;
    snacks = [];
    baseSpeed = currentSpeed = 2.5;
    isSpeedBoosting = false;
    explosionStartTime = 0;
    isNewHighScore = false;
    lastSpawnY = SPAWN_DISTANCE;
    lastSpeedIncreaseTime = clock;
  };

  const start = () => {
    const restarting = gameState === 'gameOver';
    reset();
    gameState = 'playing';
    audio.startMusic(restarting);
  };

  const endGame = () => {
    gameState = 'gameOver';
    if (score > highScore) {
      isNewHighScore = true;
      highScore = score;
      saveHighScore(score);
      particles.confetti();
    } else {
      isNewHighScore = false;
    }
  };

  const switchLane = (lane) => {
    if (lane !== currentLane) {
      targetLane = lane;
      isAnimating = true;
      animationProgress = 0;
    }
  };

  const setBoost = (on) => {
    if (on === isSpeedBoosting) return;
    isSpeedBoosting = on;
    currentSpeed = on ? currentSpeed * SPEED_BOOST_MULTIPLIER : currentSpeed / SPEED_BOOST_MULTIPLIER;
  };

  // action: 'left' | 'right' | 'boost' | 'start'; down: pressed or released
  const input = (action, down = true) => {
    if (action === 'start' && down) {
      if (gameState === 'start' || gameState === 'gameOver') start();
      return;
    }
    if (action === 'boost') {
      if (gameState === 'playing' || !down) setBoost(down);
      return;
    }
    if (!down || gameState !== 'playing' || isAnimating) return;
    if (action === 'left' || action === 'right') switchLane(action);
  };

  const spawnSnack = () => {
    const lane = Math.random() < 0.5 ? 'left' : 'right';
    const type = Math.random() < 0.6 ? 'green' : 'red';
    snacks.push({ lane, type, x: lane === 'left' ? LEFT_LANE_X : RIGHT_LANE_X, y: -SNACK_SIZE, size: SNACK_SIZE, collected: false });
  };

  const tick = () => {
    clock += STEP_MS;
    blink += STEP_MS;

    if (isAnimating) {
      animationProgress += STEP_MS / ANIMATION_DURATION;
      if (animationProgress >= 1) {
        animationProgress = 1;
        isAnimating = false;
        currentLane = targetLane;
        carY = CAR_Y;
      }
      const startX = currentLane === 'left' ? LEFT_LANE_X : RIGHT_LANE_X;
      const endX = targetLane === 'left' ? LEFT_LANE_X : RIGHT_LANE_X;
      carX = startX + (endX - startX) * easeInOutQuad(animationProgress);
      if (isAnimating) carY = CAR_Y - Math.sin(animationProgress * Math.PI) * 30;
    }

    if (gameState === 'exploding') {
      particles.update(STEP_MS);
      if (clock - explosionStartTime >= EXPLOSION_DURATION) endGame();
      return;
    }
    if (gameState === 'gameOver') {
      particles.update(STEP_MS);
      return;
    }
    if (gameState !== 'playing') return;

    lastSpawnY += currentSpeed;
    if (lastSpawnY >= SPAWN_DISTANCE) {
      spawnSnack();
      lastSpawnY = 0;
    }

    if (clock - lastSpeedIncreaseTime >= SPEED_INCREASE_INTERVAL) {
      baseSpeed += 0.3;
      currentSpeed = isSpeedBoosting ? baseSpeed * SPEED_BOOST_MULTIPLIER : baseSpeed;
      lastSpeedIncreaseTime = clock;
    }

    const speedRatio = currentSpeed / baseSpeed;
    const trailY = carY + CAR_SIZE / 2 + 10;
    particles.trail(carX, trailY, speedRatio);
    particles.trail(carX - 8, trailY, speedRatio);
    particles.trail(carX + 8, trailY, speedRatio);
    particles.trail(carX - 4, trailY + 3, speedRatio);
    particles.trail(carX + 4, trailY + 3, speedRatio);
    particles.update(STEP_MS);

    for (let i = snacks.length - 1; i >= 0; i--) {
      const s = snacks[i];
      s.y += currentSpeed;
      const dx = s.x - carX;
      const dy = s.y - carY;
      if (!s.collected && Math.sqrt(dx * dx + dy * dy) < s.size / 2 + CAR_SIZE / 2) {
        if (s.type === 'green') {
          score += 1;
          s.collected = true;
          particles.sparkles(s.x, s.y);
          snacks.splice(i, 1);
          continue;
        }
        particles.explosion(s.x, s.y);
        gameState = 'exploding';
        explosionStartTime = clock;
        audio.gameOver();
      }
      if (s.y > HEIGHT + SNACK_SIZE) {
        if (s.type === 'green' && !s.collected && gameState === 'playing') {
          // missing a green circle ends the run, as in the original
          audio.gameOver();
          endGame();
        }
        snacks.splice(i, 1);
      }
    }
  };

  // Advance by real elapsed time in fixed 60fps steps, so the game plays the
  // same on 60Hz and 120Hz displays.
  const step = (deltaMs) => {
    accumulator += Math.min(deltaMs, 250);
    while (accumulator >= STEP_MS) {
      tick();
      accumulator -= STEP_MS;
    }
  };

  // ---- drawing ------------------------------------------------------------

  const roundRectPath = (x, y, w, h, r) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };

  const drawRoad = () => {
    ctx.fillStyle = '#2A2A2A';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.setLineDash([20, 15]);
    // the dashes scroll with the road so the car feels like it's moving
    ctx.lineDashOffset = gameState === 'playing' ? -((clock * currentSpeed * 0.06) % 35) : 0;
    ctx.beginPath();
    ctx.moveTo(WIDTH / 2, 0);
    ctx.lineTo(WIDTH / 2, HEIGHT);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
  };

  const drawCar = (x, y) => {
    const w = CAR_SIZE * 0.72;
    const h = CAR_SIZE;
    ctx.fillStyle = '#0A0A0A';
    ctx.fillRect(x - w / 2 - 4, y - h * 0.34, 5, h * 0.22);
    ctx.fillRect(x + w / 2 - 1, y - h * 0.34, 5, h * 0.22);
    ctx.fillRect(x - w / 2 - 4, y + h * 0.12, 5, h * 0.22);
    ctx.fillRect(x + w / 2 - 1, y + h * 0.12, 5, h * 0.22);
    ctx.fillStyle = '#790ECB';
    roundRectPath(x - w / 2, y - h / 2, w, h, 10);
    ctx.fill();
    ctx.fillStyle = '#B87FF0';
    roundRectPath(x - w * 0.32, y - h * 0.26, w * 0.64, h * 0.34, 6);
    ctx.fill();
    ctx.fillStyle = '#FFD700';
    ctx.fillRect(x - w * 0.32, y - h / 2 + 3, w * 0.18, 5);
    ctx.fillRect(x + w * 0.14, y - h / 2 + 3, w * 0.18, 5);
  };

  const drawSnack = (s) => {
    if (s.type === 'green') {
      ctx.fillStyle = '#00FF00';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#FF0000';
      ctx.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
    }
  };

  const text = (str, y, font, color) => {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.fillText(str, WIDTH / 2, y);
  };

  const drawHud = () => {
    ctx.fillStyle = 'rgba(10, 10, 10, 0.75)';
    ctx.fillRect(0, 0, WIDTH, HUD_HEIGHT);
    ctx.font = 'bold 26px Arial';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(`Score: ${score}`, 16, 37);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#B87FF0';
    ctx.fillText(`High: ${highScore}`, WIDTH - 16, 37);
  };

  const showPrompt = () => Math.floor(blink / 600) % 2 === 0;

  const drawStartScreen = () => {
    ctx.fillStyle = 'rgba(10, 10, 10, 0.9)';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.textAlign = 'center';
    const c = HEIGHT / 2;
    text('Car Lanes', c - 120, 'bold 64px Arial', '#790ECB');
    text('How to Play:', c - 40, '24px Arial', '#FFFFFF');
    text('🟢 Collect green circles', c, '20px Arial', '#00FF00');
    text('🟥 Avoid red squares', c + 35, '20px Arial', '#FF0000');
    text('← → to switch lanes, ↑ to boost', c + 85, '22px Arial', '#FFFFFF');
    if (showPrompt()) text('Press SPACE to Start', c + 150, 'bold 30px Arial', '#B87FF0');
  };

  const drawGameOverScreen = () => {
    ctx.fillStyle = 'rgba(10, 10, 10, 0.9)';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.textAlign = 'center';
    const c = HEIGHT / 2;
    text('Car Lanes', c - 150, 'bold 64px Arial', '#790ECB');
    if (isNewHighScore) text('🎉 New High Score! 🎉', c - 80, 'bold 34px Arial', '#FFD700');
    text('Game Over!', c - 10, 'bold 48px Arial', '#FF0000');
    text(`Final Score: ${score}`, c + 50, '32px Arial', '#FFFFFF');
    text('Collect 🟢 green circles', c + 100, '20px Arial', '#8A8A8A');
    text('Avoid 🟥 red squares', c + 130, '20px Arial', '#8A8A8A');
    if (showPrompt()) text('Press SPACE to Restart', c + 190, 'bold 30px Arial', '#B87FF0');
  };

  const draw = () => {
    drawRoad();
    for (const p of particles.particles) if (p.color === TRAIL_COLOR) p.draw(ctx);
    ctx.save();
    snacks.forEach(drawSnack);
    drawCar(carX, carY);
    ctx.restore();
    for (const p of particles.particles) if (p.color !== TRAIL_COLOR) p.draw(ctx);
    if (gameState === 'start') drawStartScreen();
    else if (gameState === 'gameOver') drawGameOverScreen();
    drawHud();
  };

  // Called when the visitor steps away from the cabinet.
  const pause = () => {
    setBoost(false);
    audio.pauseMusic();
  };

  const resume = () => {
    if (gameState === 'playing') audio.startMusic(false);
  };

  draw();

  return {
    canvas,
    width: WIDTH,
    height: HEIGHT,
    step,
    draw,
    input,
    pause,
    resume,
    setMuted: audio.setMuted,
    getState: () => gameState,
    dispose: audio.dispose,
  };
}
