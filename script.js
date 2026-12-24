const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// === TẢI FILE ẢNH Ở THƯ MỤC GỐC REPO ===
const assets = {
  bg: loadImg('./bg_konoha.png'),
  sasukeSprite: loadImg('./nv1.png'),
  narutoSprite: loadImg('./nv2.png'),
  sasukeCutscene: loadImg('./gay.png'),
  narutoCutscene: loadImg('./naruto_cutscene.png')
};

function loadImg(src) {
  const img = new Image();
  img.src = src;
  return img;
}

// Tách nền viền ngoài (hỗ trợ cả nền trắng của nv1.png và nền đen của nv2.png)
function removeEdgeBg(img, mode) {
  try {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    if (!w || !h) return null;

    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const octx = off.getContext('2d');
    octx.drawImage(img, 0, 0);

    const imgData = octx.getImageData(0, 0, w, h);
    const px = imgData.data;
    const visited = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let head = 0;
    let tail = 0;

    const isBg = (idx) => {
      const r = px[idx], g = px[idx + 1], b = px[idx + 2];
      if (mode === 'white') return r > 232 && g > 232 && b > 232;
      return r < 22 && g < 22 && b < 22;
    };

    const pushIfBg = (x, y) => {
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      const p = y * w + x;
      if (visited[p]) return;
      visited[p] = 1;
      if (isBg(p * 4)) queue[tail++] = p;
    };

    for (let x = 0; x < w; x++) {
      pushIfBg(x, 0);
      pushIfBg(x, h - 1);
    }
    for (let y = 0; y < h; y++) {
      pushIfBg(0, y);
      pushIfBg(w - 1, y);
    }

    while (head < tail) {
      const p = queue[head++];
      px[p * 4 + 3] = 0;
      const x = p % w;
      const y = (p - x) / w;
      pushIfBg(x - 1, y);
      pushIfBg(x + 1, y);
      pushIfBg(x, y - 1);
      pushIfBg(x, y + 1);
    }

    octx.putImageData(imgData, 0, 0);
    return off;
  } catch (_) {
    return null;
  }
}

let cleanSasukeSprite = null;
let cleanNarutoSprite = null;
assets.sasukeSprite.addEventListener('load', () => {
  cleanSasukeSprite = removeEdgeBg(assets.sasukeSprite, 'white');
});
assets.narutoSprite.addEventListener('load', () => {
  cleanNarutoSprite = removeEdgeBg(assets.narutoSprite, 'black');
});

// === ÂM THANH TỔNG HỢP (Web Audio API) ===
let soundEnabled = true;
let audioCtx = null;

function playSfx(type) {
  if (!soundEnabled) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (type === 'hit') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.12);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.start(now);
      osc.stop(now + 0.13);
    } else if (type === 'skill') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(480, now);
      osc.frequency.exponentialRampToValueAtTime(1060, now + 0.18);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      osc.start(now);
      osc.stop(now + 0.2);
    } else if (type === 'ulti') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.exponentialRampToValueAtTime(1550, now + 0.45);
      gain.gain.setValueAtTime(0.26, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.56);
      osc.start(now);
      osc.stop(now + 0.58);
    }
  } catch (_) {}
}

function toggleSound() {
  soundEnabled = !soundEnabled;
  const btn = document.getElementById('sound-btn');
  if (btn) btn.textContent = `Âm thanh: ${soundEnabled ? 'BẬT' : 'TẮT'}`;
}

// === CẤU HÌNH NHÂN VẬT ===
const CHAR_DATA = {
  naruto: { name: 'NARUTO UZUMAKI', s1: 'Ảnh Phân Thân', s2: 'Phi Tiêu Chakra', ulti: 'Đại Rasengan' },
  sasuke: { name: 'SASUKE UCHIHA', s1: 'Hào Hỏa Cầu', s2: 'Sư Tử Liên Đạn', ulti: 'Chidori' }
};

const GROUND_Y = 474;
let mode = 'menu';
let timeLeft = 99;
let shakeTime = 0;
let bannerTimer = 0;
let animClock = 0;
let keys = {};
let touch = { left: false, right: false, up: false, dash: false };

let projectiles = [];
let clones = [];
let particles = [];
let slashFx = [];
let punchBursts = [];
let queuedShots = [];
let cutscene = { active: false, timer: 0, duration: 1.35, owner: null, skillName: '' };

function makeFighter(charKey, x, facing, isBot) {
  return {
    char: charKey, isBot, x, y: GROUND_Y, vx: 0, vy: 0, facing,
    hp: 100, maxHp: 100, chakra: 35, maxChakra: 100,
    grounded: true, state: 'idle', stateTimer: 0,
    comboStep: 0, comboReset: 0, hitDone: false,
    dashCd: 0, s1Cd: 0, s2Cd: 0, aiTimer: 0.5, hitFlash: 0,
    ultiPunchTimer: 0
  };
}

let player = makeFighter('naruto', 240, 1, false);
let bot = makeFighter('sasuke', 720, -1, true);

function showBanner(text, duration = 1.1) {
  const el = document.getElementById('skill-banner');
  if (!el) return;
  el.textContent = text;
  el.classList.add('show');
  bannerTimer = duration;
}

function openPicker() {
  mode = 'menu';
  document.getElementById('overlay').classList.remove('hidden');
  document.getElementById('overlay-title').textContent = 'ĐẠI CHIẾN NHẪN GIẢ';
  document.getElementById('overlay-sub').textContent = 'Chọn nhân vật thời trẻ để đấu với Bot tại Làng Lá';
  document.getElementById('picker-cards').classList.remove('hidden');
  document.getElementById('retry-btn').classList.add('hidden');
}

function startMatch(pChar) {
  const bChar = pChar === 'naruto' ? 'sasuke' : 'naruto';
  player = makeFighter(pChar, 240, 1, false);
  bot = makeFighter(bChar, 720, -1, true);
  projectiles = [];
  clones = [];
  particles = [];
  slashFx = [];
  punchBursts = [];
  queuedShots = [];
  cutscene.active = false;
  timeLeft = 99;
  mode = 'fight';

  document.getElementById('p1-name').textContent = `${CHAR_DATA[pChar].name} (P1)`;
  document.getElementById('bot-name').textContent = `${CHAR_DATA[bChar].name} (BOT)`;
  document.getElementById('lbl-s1').textContent = CHAR_DATA[pChar].s1;
  document.getElementById('lbl-s2').textContent = CHAR_DATA[pChar].s2;
  document.getElementById('lbl-ulti').textContent = CHAR_DATA[pChar].ulti;
  document.getElementById('overlay').classList.add('hidden');
  showBanner('CHIẾN ĐẤU BẮT ĐẦU!', 1.2);
}

function restartMatch() {
  startMatch(player.char);
}

function endMatch(msg) {
  mode = 'over';
  document.getElementById('overlay-title').textContent = msg;
  document.getElementById('overlay-sub').textContent = 'Nhấn Đấu lại để tái đấu ngay.';
  document.getElementById('picker-cards').classList.add('hidden');
  document.getElementById('retry-btn').classList.remove('hidden');
  document.getElementById('overlay').classList.remove('hidden');
}

function setTouch(k, v) {
  touch[k] = v;
  if (k === 'dash' && v && mode === 'fight') useSkill(player, 'dash');
}

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  keys[k] = true;
  if (mode !== 'fight') return;
  if (k === 'j') useSkill(player, 'atk');
  if (k === 'u') useSkill(player, 's1');
  if (k === 'i') useSkill(player, 's2');
  if (k === 'o') useSkill(player, 'ulti');
  if (k === 'l') useSkill(player, 'dash');
  if ((k === 'w' || k === 'arrowup' || k === ' ') && player.grounded && !cutscene.active) {
    player.vy = -660;
    player.grounded = false;
  }
});
window.addEventListener('keyup', (e) => {
  keys[e.key.toLowerCase()] = false;
});

function addParticles(x, y, color, count = 12, speed = 280) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const spd = (0.25 + Math.random() * 0.75) * speed;
    particles.push({
      x, y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - 60,
      life: 0.25 + Math.random() * 0.3,
      maxLife: 0.55,
      r: 2.5 + Math.random() * 5,
      color
    });
  }
}

function getOpponent(f) {
  return f === player ? bot : player;
}

function applyDamage(attacker, target, dmg, knockX, color, isHeavy = false) {
  target.hp = Math.max(0, target.hp - dmg);
  target.hitFlash = 0.16;
  target.x = Math.min(915, Math.max(45, target.x + attacker.facing * knockX));
  attacker.chakra = Math.min(attacker.maxChakra, attacker.chakra + dmg * 0.45);
  shakeTime = Math.max(shakeTime, isHeavy ? 0.38 : 0.16);
  playSfx(isHeavy ? 'ulti' : 'hit');
  addParticles(target.x, target.y - 62, color, isHeavy ? 34 : 16, isHeavy ? 460 : 320);
  slashFx.push({ x: target.x, y: target.y - 62, color, life: 0.2, maxLife: 0.2, angle: (Math.random() - 0.5) * 1.4 });
  if (isHeavy) {
    punchBursts.push({ x: target.x, y: target.y - 62, color, life: 0.42, maxLife: 0.42 });
  }
  if (target.hp <= 0) {
    endMatch(attacker === player ? `${CHAR_DATA[attacker.char].name} CHIẾN THẮNG!` : 'BOT CHIẾN THẮNG!');
  }
}

function spawnCloneBarrage(owner, opp) {
  const offsets = [
    { dx: -52, delay: 0.05 },
    { dx: 52, delay: 0.22 },
    { dx: 0, delay: 0.38 }
  ];
  offsets.forEach((o, idx) => {
    const cx = Math.min(910, Math.max(50, opp.x + o.dx));
    clones.push({
      owner,
      target: opp,
      x: cx,
      y: GROUND_Y,
      facing: cx <= opp.x ? 1 : -1,
      delay: o.delay,
      punchTimer: 0,
      life: 1.05,
      hitsLeft: idx === 2 ? 2 : 1,
      hitCooldown: 0,
      smokeSpawned: false
    });
  });
}

function queueShurikenVolley(owner) {
  const offsets = [-14, 0, 14];
  offsets.forEach((dy, idx) => {
    queuedShots.push({
      delay: idx * 0.085,
      owner,
      kind: 'shuriken',
      dy,
      speed: 790 + idx * 45
    });
  });
}

function useSkill(f, type) {
  if (mode !== 'fight' || cutscene.active) return;
  const opp = getOpponent(f);

  if (type === 'dash' && f.dashCd <= 0) {
    f.dashCd = 1.05;
    f.state = 'dash';
    f.stateTimer = 0.18;
    f.vx = f.facing * 780;
    addParticles(f.x, f.y - 45, '#e2e8f0', 8, 160);
    return;
  }

  if (type === 'atk' && f.stateTimer <= 0.08) {
    f.comboStep = (f.comboStep % 3) + 1;
    f.comboReset = 0.72;
    f.state = f.comboStep === 1 ? 'punch' : (f.comboStep === 2 ? 'kick' : 'finisher');
    f.stateTimer = f.comboStep === 3 ? 0.35 : 0.22;
    f.vx = f.facing * (f.comboStep === 3 ? 280 : 120);
    f.hitDone = false;
    playSfx('hit');
    return;
  }

  if (type === 's1' && f.s1Cd <= 0 && f.chakra >= 22) {
    f.chakra -= 22;
    f.s1Cd = 3.2;
    f.state = 's1';
    f.stateTimer = 0.52;
    f.vx = 0;
    playSfx('skill');
    if (!f.isBot) showBanner(`${CHAR_DATA[f.char].s1}!`, 0.95);

    if (f.char === 'naruto') {
      spawnCloneBarrage(f, opp);
    } else {
      projectiles.push({
        owner: f, kind: 'fireball',
        x: f.x + f.facing * 52, y: f.y - 68,
        vx: f.facing * 590, vy: 0, radius: 30, dmg: 16,
        color: '#f97316', life: 2.2, trail: []
      });
    }
  }

  if (type === 's2' && f.s2Cd <= 0 && f.chakra >= 25) {
    f.chakra -= 25;
    f.s2Cd = 3.8;
    f.state = 's2';
    f.stateTimer = 0.38;
    playSfx('skill');
    if (!f.isBot) showBanner(`${CHAR_DATA[f.char].s2}!`, 0.95);

    if (f.char === 'naruto') {
      queueShurikenVolley(f);
    } else {
      f.vx = f.facing * 720;
      f.stateTimer = 0.48;
      f.hitDone = false;
    }
  }

  if (type === 'ulti' && f.chakra >= 100) {
    f.chakra = 0;
    const info = CHAR_DATA[f.char];
    cutscene = { active: true, timer: 1.35, duration: 1.35, owner: f, skillName: info.ulti.toUpperCase() };
    f.state = 'ulti';
    f.stateTimer = 1.8;
    playSfx('ulti');
    showBanner(`CUTSCENE: ${info.ulti.toUpperCase()}!`, 1.4);
  }
}

function updateFighter(f, dt) {
  const opp = getOpponent(f);
  f.dashCd = Math.max(0, f.dashCd - dt);
  f.s1Cd = Math.max(0, f.s1Cd - dt);
  f.s2Cd = Math.max(0, f.s2Cd - dt);
  f.hitFlash = Math.max(0, f.hitFlash - dt);
  f.ultiPunchTimer = Math.max(0, f.ultiPunchTimer - dt);
  f.chakra = Math.min(f.maxChakra, f.chakra + 8.0 * dt);
  if (f.comboReset > 0 && (f.comboReset -= dt) <= 0) f.comboStep = 0;

  if (f.stateTimer > 0) {
    f.stateTimer -= dt;
    f.x += f.vx * dt;
    f.vx *= Math.pow(0.08, dt);

    if (!f.hitDone && (f.state === 'punch' || f.state === 'kick' || f.state === 'finisher' || (f.char === 'sasuke' && f.state === 's2'))) {
      const range = f.state === 'finisher' ? 136 : 114;
      if (Math.abs(f.x - opp.x) < range && Math.abs(f.y - opp.y) < 88) {
        f.hitDone = true;
        const dmg = f.state === 'finisher' ? 13 : (f.state === 's2' ? 18 : 7.5);
        const knock = f.state === 'finisher' ? 60 : 24;
        applyDamage(f, opp, dmg, knock, f.char === 'naruto' ? '#fde047' : '#60a5fa', f.state === 'finisher');
      }
    }
    if (f.stateTimer <= 0) f.state = 'idle';
  } else if (!f.isBot) {
    let dir = 0;
    if (keys['a'] || keys['arrowleft'] || touch.left) dir -= 1;
    if (keys['d'] || keys['arrowright'] || touch.right) dir += 1;
    if (touch.up && f.grounded) {
      f.vy = -660;
      f.grounded = false;
    }
    if (dir !== 0) {
      f.facing = dir;
      f.x += dir * 320 * dt;
      f.state = 'run';
    } else {
      f.facing = opp.x >= f.x ? 1 : -1;
      f.state = 'idle';
    }
  } else {
    const dist = opp.x - f.x;
    f.facing = dist >= 0 ? 1 : -1;
    f.aiTimer -= dt;
    if (f.chakra >= 100 && Math.abs(dist) < 350) {
      useSkill(f, 'ulti');
    } else if (Math.abs(dist) > 125) {
      f.x += f.facing * 215 * dt;
      f.state = 'run';
      if (f.aiTimer <= 0 && Math.random() < 0.48) {
        useSkill(f, Math.random() < 0.55 ? 's1' : 's2');
        f.aiTimer = 1.25;
      }
    } else if (f.aiTimer <= 0) {
      const r = Math.random();
      if (r < 0.55) useSkill(f, 'atk');
      else if (r < 0.8) useSkill(f, 's2');
      else useSkill(f, 'dash');
      f.aiTimer = 0.55 + Math.random() * 0.45;
    }
  }

  f.vy += 1880 * dt;
  f.y += f.vy * dt;
  if (f.y >= GROUND_Y) {
    f.y = GROUND_Y;
    f.vy = 0;
    f.grounded = true;
  }
  f.x = Math.min(915, Math.max(45, f.x));
}

function update(dt) {
  animClock += dt;
  if (bannerTimer > 0 && (bannerTimer -= dt) <= 0) {
    const el = document.getElementById('skill-banner');
    if (el) el.classList.remove('show');
  }
  shakeTime = Math.max(0, shakeTime - dt);
  if (mode !== 'fight') return;

  if (cutscene.active) {
    cutscene.timer -= dt;
    if (cutscene.timer <= 0) {
      const owner = cutscene.owner;
      const opp = getOpponent(owner);
      cutscene.active = false;
      owner.facing = opp.x >= owner.x ? 1 : -1;
      owner.x = opp.x - owner.facing * 56;
      owner.ultiPunchTimer = 0.55;
      const col = owner.char === 'naruto' ? '#38bdf8' : '#60a5fa';
      applyDamage(owner, opp, 32, 88, col, true);
    }
    return;
  }

  timeLeft = Math.max(0, timeLeft - dt);
  if (timeLeft <= 0) {
    endMatch(player.hp >= bot.hp ? `${CHAR_DATA[player.char].name} THẮNG ĐIỂM!` : 'BOT THẮNG ĐIỂM!');
    return;
  }

  updateFighter(player, dt);
  updateFighter(bot, dt);

  for (let i = queuedShots.length - 1; i >= 0; i--) {
    const q = queuedShots[i];
    q.delay -= dt;
    if (q.delay <= 0) {
      const f = q.owner;
      projectiles.push({
        owner: f, kind: q.kind,
        x: f.x + f.facing * 48, y: f.y - 68 + q.dy,
        vx: f.facing * q.speed, vy: q.dy * 0.75,
        radius: 18, dmg: 7.5, color: '#38bdf8',
        life: 1.8, spin: 0, trail: []
      });
      queuedShots.splice(i, 1);
    }
  }

  for (let i = clones.length - 1; i >= 0; i--) {
    const c = clones[i];
    c.life -= dt;
    if (c.delay > 0) { c.delay -= dt; continue; }
    if (!c.smokeSpawned) {
      c.smokeSpawned = true;
      addParticles(c.x, c.y - 52, '#f8fafc', 12, 180);
    }
    c.facing = c.target.x >= c.x ? 1 : -1;
    c.hitCooldown = Math.max(0, c.hitCooldown - dt);
    if (c.hitsLeft > 0 && c.hitCooldown <= 0) {
      c.hitsLeft--;
      c.hitCooldown = 0.24;
      c.punchTimer = 0.2;
      c.x += c.facing * 24;
      applyDamage(c.owner, c.target, 7.5, 14, '#facc15', false);
    }
    c.punchTimer = Math.max(0, c.punchTimer - dt);
    if (c.life <= 0) {
      addParticles(c.x, c.y - 52, '#e2e8f0', 10, 140);
      clones.splice(i, 1);
    }
  }

  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    const opp = getOpponent(p.owner);
    p.trail.push({ x: p.x, y: p.y });
    if (p.trail.length > 7) p.trail.shift();
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    p.spin = (p.spin || 0) + 24 * dt;
    if (Math.abs(p.x - opp.x) < p.radius + 32 && Math.abs(p.y - (opp.y - 62)) < p.radius + 46) {
      applyDamage(p.owner, opp, p.dmg, 30, p.color, p.kind === 'fireball');
      projectiles.splice(i, 1);
      continue;
    }
    if (p.life <= 0 || p.x < -80 || p.x > 1040) projectiles.splice(i, 1);
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 420 * dt;
    if ((pt.life -= dt) <= 0) particles.splice(i, 1);
  }
  for (let i = slashFx.length - 1; i >= 0; i--) {
    if ((slashFx[i].life -= dt) <= 0) slashFx.splice(i, 1);
  }
  for (let i = punchBursts.length - 1; i >= 0; i--) {
    if ((punchBursts[i].life -= dt) <= 0) punchBursts.splice(i, 1);
  }
  syncHud();
}

function syncHud() {
  document.getElementById('p1-hp').style.width = `${(player.hp / player.maxHp) * 100}%`;
  document.getElementById('p1-hp-txt').textContent = Math.ceil(player.hp);
  document.getElementById('p1-chakra').style.width = `${(player.chakra / player.maxChakra) * 100}%`;
  document.getElementById('bot-hp').style.width = `${(bot.hp / bot.maxHp) * 100}%`;
  document.getElementById('bot-hp-txt').textContent = Math.ceil(bot.hp);
  document.getElementById('bot-chakra').style.width = `${(bot.chakra / bot.maxChakra) * 100}%`;
  document.getElementById('timer').textContent = Math.ceil(timeLeft);
  document.getElementById('cd-s1').textContent = player.s1Cd > 0 ? ` ${player.s1Cd.toFixed(1)}s` : '';
  document.getElementById('cd-s2').textContent = player.s2Cd > 0 ? ` ${player.s2Cd.toFixed(1)}s` : '';
  const ultiReady = player.chakra >= 100;
  document.getElementById('cd-ulti').textContent = ultiReady ? ' READY' : ` ${Math.floor(player.chakra)}%`;
  document.getElementById('btn-ulti').classList.toggle('ready-flash', ultiReady);
}

// 7 khung hình trên nv1.png và nv2.png: 0 chạy, 1 đấm, 2 đá, 3 chiêu 1, 4 chiêu 2, 5 ulti, 6 đứng yên
function mapFrame7(state) {
  if (state === 'run' || state === 'dash') return 0;
  if (state === 'punch') return 1;
  if (state === 'kick' || state === 'finisher') return 2;
  if (state === 's1') return 3;
  if (state === 's2') return 4;
  if (state === 'ulti') return 5;
  return 6;
}

function drawFighter(f, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(f.x, f.y);

  // Bóng chân bám đất
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 36, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.scale(f.facing, 1);

  const spriteSrc = f.char === 'sasuke'
    ? (cleanSasukeSprite || (assets.sasukeSprite.complete && assets.sasukeSprite.naturalWidth > 0 ? assets.sasukeSprite : null))
    : (cleanNarutoSprite || (assets.narutoSprite.complete && assets.narutoSprite.naturalWidth > 0 ? assets.narutoSprite : null));

  if (spriteSrc) {
    const fw = spriteSrc.width / 7;
    const fh = spriteSrc.height;
    const drawW = 152;
    const drawH = Math.min(164, (fh / fw) * drawW);
    const bob = f.state === 'idle' ? Math.sin(animClock * 6) * 2 : 0;
    ctx.drawImage(spriteSrc, mapFrame7(f.state) * fw, 0, fw, fh, -drawW / 2, -drawH + 10 + bob, drawW, drawH);
  } else {
    ctx.fillStyle = f.char === 'sasuke' ? '#1d4ed8' : '#f97316';
    ctx.fillRect(-20, -96, 40, 68);
  }

  if (f.ultiPunchTimer > 0) {
    ctx.save();
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 26;
    ctx.fillStyle = '#bae6fd';
    ctx.beginPath();
    ctx.arc(46, -64, 24 + Math.sin(animClock * 40) * 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (f.hitFlash > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(-32, -128, 64, 128);
  }
  ctx.restore();
}

function draw() {
  ctx.save();
  if (shakeTime > 0) {
    const m = shakeTime * 26;
    ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
  }

  if (assets.bg.complete && assets.bg.naturalWidth > 0) {
    ctx.drawImage(assets.bg, 0, 0, canvas.width, canvas.height);
  } else {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  for (const c of clones) {
    if (c.delay > 0) continue;
    drawFighter({
      char: c.owner.char, x: c.x, y: c.y, facing: c.facing,
      state: c.punchTimer > 0 ? 'punch' : 'idle', hitFlash: 0, ultiPunchTimer: 0
    }, 0.72);
  }

  drawFighter(bot, 1);
  drawFighter(player, 1);

  for (const p of projectiles) {
    if (p.trail.length > 1) {
      ctx.save();
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.kind === 'shuriken' ? 6 : 16;
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.moveTo(p.trail[0].x, p.trail[0].y);
      for (let i = 1; i < p.trail.length; i++) ctx.lineTo(p.trail[i].x, p.trail[i].y);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.spin || 0);
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 22;
    if (p.kind === 'shuriken') {
      for (let k = 0; k < 4; k++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, -p.radius); ctx.lineTo(7, -6); ctx.lineTo(0, 0);
        ctx.fill();
      }
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  for (const b of punchBursts) {
    const t = 1 - b.life / b.maxLife;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - t);
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 8 * (1 - t);
    ctx.beginPath(); ctx.arc(b.x, b.y, 26 + t * 95, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  for (const s of slashFx) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
    ctx.strokeStyle = s.color; ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(s.x - 45, s.y - 35 + s.angle * 20);
    ctx.lineTo(s.x + 45, s.y + 35 - s.angle * 20);
    ctx.stroke();
    ctx.restore();
  }

  for (const pt of particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (cutscene.active) {
    ctx.fillStyle = '#020617';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const csImg = cutscene.owner && cutscene.owner.char === 'sasuke' ? assets.sasukeCutscene : assets.narutoCutscene;
    if (csImg && csImg.complete && csImg.naturalWidth > 0) {
      ctx.drawImage(csImg, 0, 0, canvas.width, canvas.height);
    } else {
      const rad = ctx.createRadialGradient(canvas.width / 2, canvas.height / 2, 20, canvas.width / 2, canvas.height / 2, 420);
      rad.addColorStop(0, '#e0f2fe'); rad.addColorStop(0.4, '#2563eb'); rad.addColorStop(1, '#020617');
      ctx.fillStyle = rad; ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2;
    for (let i = 0; i < 18; i++) {
      const y = (i * 32 + performance.now() * 0.25) % canvas.height;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(0, 0, canvas.width, 62);
    ctx.fillRect(0, canvas.height - 68, canvas.width, 68);
    ctx.fillStyle = '#fde047';
    ctx.font = '900 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`CHIÊU CUỐI: ${cutscene.skillName}!`, canvas.width / 2, canvas.height - 22);
  }
  ctx.restore();
}

let lastTs = 0;
function loop(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016);
  lastTs = ts;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
