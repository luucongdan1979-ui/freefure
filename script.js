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

// Tách nền viền ngoài (hỗ trợ nền trắng nv1.png và nền đen nv2.png)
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
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(50, now + 0.12);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.start(now);
      osc.stop(now + 0.13);
    } else if (type === 'skill') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(460, now);
      osc.frequency.exponentialRampToValueAtTime(1180, now + 0.19);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.start(now);
      osc.stop(now + 0.21);
    } else if (type === 'ulti') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(105, now);
      osc.frequency.exponentialRampToValueAtTime(1650, now + 0.46);
      gain.gain.setValueAtTime(0.26, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
      osc.start(now);
      osc.stop(now + 0.6);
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

const GROUND_Y = 466;
let mode = 'menu';
let timeLeft = 99;
let shakeTime = 0;
let hitStop = 0;
let bannerTimer = 0;
let animClock = 0;
let keys = {};
let touch = { left: false, right: false, up: false, dash: false };

let projectiles = [];
let clones = [];
let particles = [];
let slashFx = [];
let punchBursts = [];
let afterimages = [];
let lightningFx = [];
let smokePuffs = [];
let floatingTexts = [];
let queuedShots = [];
let cutscene = { active: false, timer: 0, duration: 1.35, owner: null, skillName: '' };

function makeFighter(charKey, x, facing, isBot) {
  return {
    char: charKey, isBot, x, y: GROUND_Y, vx: 0, vy: 0, facing,
    hp: 100, maxHp: 100, chakra: 35, maxChakra: 100,
    grounded: true, state: 'idle', stateTimer: 0, stateDuration: 0.2,
    comboStep: 0, comboReset: 0, hitDone: false,
    dashCd: 0, s1Cd: 0, s2Cd: 0, aiTimer: 0.5, hitFlash: 0,
    ultiPunchTimer: 0, afterimageTimer: 0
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
  afterimages = [];
  lightningFx = [];
  smokePuffs = [];
  floatingTexts = [];
  queuedShots = [];
  cutscene.active = false;
  hitStop = 0;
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
      vy: Math.sin(a) * spd - 70,
      life: 0.25 + Math.random() * 0.32,
      maxLife: 0.57,
      r: 2.5 + Math.random() * 5.2,
      color
    });
  }
}

function spawnSmoke(x, y, count = 6) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = Math.random() * 28;
    smokePuffs.push({
      x: x + Math.cos(a) * d,
      y: y + Math.sin(a) * d * 0.7,
      vx: Math.cos(a) * 35,
      vy: -25 - Math.random() * 35,
      r: 14 + Math.random() * 14,
      life: 0.38,
      maxLife: 0.38
    });
  }
}

function spawnLightning(x, y, color = '#38bdf8', count = 3) {
  for (let c = 0; c < count; c++) {
    const pts = [{ x, y }];
    let cx = x, cy = y;
    for (let s = 0; s < 5; s++) {
      cx += (Math.random() - 0.5) * 74;
      cy += (Math.random() - 0.5) * 74;
      pts.push({ x: cx, y: cy });
    }
    lightningFx.push({ pts, color, life: 0.24, maxLife: 0.24 });
  }
}

function getOpponent(f) {
  return f === player ? bot : player;
}

function applyDamage(attacker, target, dmg, knockX, color, isHeavy = false) {
  const rounded = Math.max(1, Math.round(dmg));
  target.hp = Math.max(0, target.hp - dmg);
  target.hitFlash = 0.16;
  target.x = Math.min(915, Math.max(45, target.x + attacker.facing * knockX));
  attacker.chakra = Math.min(attacker.maxChakra, attacker.chakra + dmg * 0.45);
  shakeTime = Math.max(shakeTime, isHeavy ? 0.44 : 0.16);
  if (isHeavy) hitStop = 0.065;
  playSfx(isHeavy ? 'ulti' : 'hit');

  floatingTexts.push({
    x: target.x + (Math.random() - 0.5) * 24,
    y: target.y - 118,
    text: isHeavy ? `-${rounded}!` : `-${rounded}`,
    color: isHeavy ? '#fde047' : '#ffffff',
    life: isHeavy ? 0.72 : 0.52,
    maxLife: isHeavy ? 0.72 : 0.52,
    scale: isHeavy ? 1.35 : 1
  });

  addParticles(target.x, target.y - 68, color, isHeavy ? 42 : 18, isHeavy ? 500 : 320);
  slashFx.push({
    x: target.x + attacker.facing * 12,
    y: target.y - 68,
    color,
    life: isHeavy ? 0.3 : 0.2,
    maxLife: isHeavy ? 0.3 : 0.2,
    angle: (Math.random() - 0.5) * 1.4,
    radius: isHeavy ? 78 : 48
  });

  if (isHeavy) {
    punchBursts.push({ x: target.x, y: target.y - 68, color, life: 0.5, maxLife: 0.5, rings: 3 });
    spawnLightning(target.x, target.y - 68, attacker.char === 'sasuke' ? '#60a5fa' : '#bae6fd', 5);
  }
  if (target.hp <= 0) {
    endMatch(attacker === player ? `${CHAR_DATA[attacker.char].name} CHIẾN THẮNG!` : 'BOT CHIẾN THẮNG!');
  }
}

function spawnCloneBarrage(owner, opp) {
  spawnSmoke(owner.x, owner.y - 52, 6);
  const offsets = [
    { dx: -58, delay: 0.05 },
    { dx: 58, delay: 0.21 },
    { dx: 0, delay: 0.37 }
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
  const specs = [
    { dy: -24, vy: -90, speed: 790 },
    { dy: 0, vy: 0, speed: 880 },
    { dy: 24, vy: 90, speed: 790 }
  ];
  specs.forEach((s, idx) => {
    queuedShots.push({
      delay: idx * 0.065,
      owner,
      kind: 'shuriken',
      dy: s.dy,
      vy: s.vy,
      speed: s.speed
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
    f.stateDuration = 0.18;
    f.vx = f.facing * 780;
    f.afterimageTimer = 0.01;
    spawnSmoke(f.x, f.y - 48, 4);
    return;
  }

  if (type === 'atk' && f.stateTimer <= 0.08) {
    f.comboStep = (f.comboStep % 3) + 1;
    f.comboReset = 0.72;
    f.state = f.comboStep === 1 ? 'punch' : (f.comboStep === 2 ? 'kick' : 'finisher');
    f.stateTimer = f.comboStep === 3 ? 0.35 : 0.22;
    f.stateDuration = f.stateTimer;
    f.vx = f.facing * (f.comboStep === 3 ? 290 : 125);
    f.hitDone = false;
    playSfx('hit');
    return;
  }

  if (type === 's1' && f.s1Cd <= 0 && f.chakra >= 22) {
    f.chakra -= 22;
    f.s1Cd = 3.2;
    f.state = 's1';
    f.stateTimer = 0.52;
    f.stateDuration = 0.52;
    f.vx = 0;
    playSfx('skill');
    if (!f.isBot) showBanner(`${CHAR_DATA[f.char].s1}!`, 0.95);

    if (f.char === 'naruto') {
      spawnCloneBarrage(f, opp);
    } else {
      addParticles(f.x + f.facing * 36, f.y - 76, '#fb923c', 16, 240);
      projectiles.push({
        owner: f, kind: 'fireball',
        x: f.x + f.facing * 52, y: f.y - 76,
        vx: f.facing * 620, vy: 0, radius: 34, dmg: 16,
        color: '#f97316', life: 2.2, trail: []
      });
    }
  }

  if (type === 's2' && f.s2Cd <= 0 && f.chakra >= 25) {
    f.chakra -= 25;
    f.s2Cd = 3.8;
    f.state = 's2';
    f.stateTimer = 0.38;
    f.stateDuration = 0.38;
    playSfx('skill');
    if (!f.isBot) showBanner(`${CHAR_DATA[f.char].s2}!`, 0.95);

    if (f.char === 'naruto') {
      queueShurikenVolley(f);
    } else {
      f.vx = f.facing * 750;
      f.stateTimer = 0.48;
      f.stateDuration = 0.48;
      f.afterimageTimer = 0.01;
      f.hitDone = false;
    }
  }

  if (type === 'ulti' && f.chakra >= 100) {
    f.chakra = 0;
    const info = CHAR_DATA[f.char];
    cutscene = { active: true, timer: 1.35, duration: 1.35, owner: f, skillName: info.ulti.toUpperCase() };
    f.state = 'ulti';
    f.stateTimer = 1.8;
    f.stateDuration = 1.8;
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

    if (Math.abs(f.vx) > 260) {
      f.afterimageTimer -= dt;
      if (f.afterimageTimer <= 0) {
        f.afterimageTimer = 0.04;
        afterimages.push({
          char: f.char, x: f.x, y: f.y, facing: f.facing,
          state: f.state, life: 0.24, maxLife: 0.24
        });
      }
    }

    if (!f.hitDone && (f.state === 'punch' || f.state === 'kick' || f.state === 'finisher' || (f.char === 'sasuke' && f.state === 's2'))) {
      const range = f.state === 'finisher' ? 138 : 116;
      if (Math.abs(f.x - opp.x) < range && Math.abs(f.y - opp.y) < 92) {
        f.hitDone = true;
        const dmg = f.state === 'finisher' ? 13 : (f.state === 's2' ? 18 : 7.5);
        const knock = f.state === 'finisher' ? 62 : 24;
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

  if (hitStop > 0) {
    hitStop = Math.max(0, hitStop - dt);
    return;
  }

  if (cutscene.active) {
    cutscene.timer -= dt;
    if (cutscene.timer <= 0) {
      const owner = cutscene.owner;
      const opp = getOpponent(owner);
      cutscene.active = false;
      afterimages.push({
        char: owner.char, x: owner.x, y: owner.y, facing: owner.facing,
        state: 'ulti', life: 0.35, maxLife: 0.35
      });
      owner.facing = opp.x >= owner.x ? 1 : -1;
      owner.x = opp.x - owner.facing * 56;
      owner.ultiPunchTimer = 0.65;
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
        x: f.x + f.facing * 48, y: f.y - 74 + q.dy,
        vx: f.facing * q.speed, vy: q.vy,
        radius: 20, dmg: 7.5, color: '#38bdf8',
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
      spawnSmoke(c.x, c.y - 56, 6);
    }
    c.facing = c.target.x >= c.x ? 1 : -1;
    c.hitCooldown = Math.max(0, c.hitCooldown - dt);
    if (c.hitsLeft > 0 && c.hitCooldown <= 0) {
      c.hitsLeft--;
      c.hitCooldown = 0.22;
      c.punchTimer = 0.2;
      c.x += c.facing * 24;
      applyDamage(c.owner, c.target, 7.5, 14, '#facc15', false);
    }
    c.punchTimer = Math.max(0, c.punchTimer - dt);
    if (c.life <= 0) {
      spawnSmoke(c.x, c.y - 56, 4);
      clones.splice(i, 1);
    }
  }

  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    const opp = getOpponent(p.owner);
    p.trail.push({ x: p.x, y: p.y });
    if (p.trail.length > 10) p.trail.shift();
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    p.spin = (p.spin || 0) + 30 * dt;

    if (p.kind === 'fireball' && Math.random() < 0.72) {
      particles.push({
        x: p.x - Math.sign(p.vx) * 20,
        y: p.y + (Math.random() - 0.5) * 30,
        vx: -p.vx * 0.22 + (Math.random() - 0.5) * 90,
        vy: (Math.random() - 0.5) * 95,
        life: 0.24, maxLife: 0.24, r: 4.5 + Math.random() * 5.5, color: '#fde047'
      });
    }

    if (Math.abs(p.x - opp.x) < p.radius + 32 && Math.abs(p.y - (opp.y - 68)) < p.radius + 48) {
      applyDamage(p.owner, opp, p.dmg, 30, p.color, p.kind === 'fireball');
      if (p.kind === 'fireball') {
        punchBursts.push({ x: opp.x, y: opp.y - 68, color: '#fb923c', life: 0.36, maxLife: 0.36, rings: 2 });
      }
      projectiles.splice(i, 1);
      continue;
    }
    if (p.life <= 0 || p.x < -80 || p.x > 1040) projectiles.splice(i, 1);
  }

  for (let i = afterimages.length - 1; i >= 0; i--) {
    if ((afterimages[i].life -= dt) <= 0) afterimages.splice(i, 1);
  }
  for (let i = smokePuffs.length - 1; i >= 0; i--) {
    const s = smokePuffs[i];
    s.x += s.vx * dt; s.y += s.vy * dt; s.r += 24 * dt;
    if ((s.life -= dt) <= 0) smokePuffs.splice(i, 1);
  }
  for (let i = lightningFx.length - 1; i >= 0; i--) {
    if ((lightningFx[i].life -= dt) <= 0) lightningFx.splice(i, 1);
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
  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    const ft = floatingTexts[i];
    ft.y -= 56 * dt;
    if ((ft.life -= dt) <= 0) floatingTexts.splice(i, 1);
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

// 7 khung hình: 0 chạy, 1 đấm, 2 đá, 3 chiêu 1, 4 chiêu 2, 5 ulti, 6 đứng yên
function mapFrame7(f) {
  const s = f.state;
  if (s === 'run' || s === 'dash') return 0;
  if (s === 'punch') return 1;
  if (s === 'kick' || s === 'finisher') return 2;
  if (s === 's1') return 3;
  if (s === 's2') return 4;
  if (s === 'ulti') return 5;
  return 6;
}

function drawFighter(f, alpha = 1, tint = null) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(f.x, f.y);

  // Bóng chân bám đất khớp vị trí
  if (!tint) {
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 42, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.scale(f.facing, 1);

  const spriteSrc = f.char === 'sasuke'
    ? (cleanSasukeSprite || (assets.sasukeSprite.complete && assets.sasukeSprite.naturalWidth > 0 ? assets.sasukeSprite : null))
    : (cleanNarutoSprite || (assets.narutoSprite.complete && assets.narutoSprite.naturalWidth > 0 ? assets.narutoSprite : null));

  if (spriteSrc) {
    const fw = spriteSrc.width / 7;
    const fh = spriteSrc.height;
    const frameIdx = mapFrame7(f);
    const sx = frameIdx * fw;

    // Giữ đúng tỷ lệ khung hình để không bị bẹp
    const targetH = f.state === 'run' || f.state === 'dash' ? 128 : 148;
    const scale = targetH / Math.max(1, fh);
    const drawW = fw * scale;
    const drawH = fh * scale;
    const bob = f.state === 'idle' ? Math.sin(animClock * 6) * 2.5 : 0;

    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(spriteSrc, sx, 0, fw, fh, -drawW / 2, -drawH + 8 + bob, drawW, drawH);

    if (tint) {
      ctx.fillStyle = tint;
      ctx.fillRect(-drawW / 2, -drawH + 8 + bob, drawW, drawH);
    }
  } else {
    ctx.fillStyle = f.char === 'sasuke' ? '#1d4ed8' : '#f97316';
    ctx.fillRect(-20, -96, 40, 68);
  }

  if (f.ultiPunchTimer > 0) {
    ctx.save();
    ctx.shadowColor = f.char === 'sasuke' ? '#60a5fa' : '#38bdf8';
    ctx.shadowBlur = 34;
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(48, -68, 28 + Math.sin(animClock * 42) * 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = f.char === 'sasuke' ? '#3b82f6' : '#f59e0b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(48, -68, 38 + Math.cos(animClock * 36) * 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (f.hitFlash > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(-36, -138, 72, 138);
  }
  ctx.restore();
}

function draw() {
  ctx.save();
  if (shakeTime > 0) {
    const m = shakeTime * 28;
    ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
  }

  if (assets.bg.complete && assets.bg.naturalWidth > 0) {
    ctx.drawImage(assets.bg, 0, 0, canvas.width, canvas.height);
  } else {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  // Dư ảnh khi lướt / lao chiêu
  for (const a of afterimages) {
    const t = Math.max(0, a.life / a.maxLife);
    drawFighter(a, t * 0.48, a.char === 'sasuke' ? 'rgba(96,165,250,0.34)' : 'rgba(250,204,21,0.3)');
  }

  // Khói phân thân
  for (const s of smokePuffs) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, (s.life / s.maxLife) * 0.74);
    ctx.fillStyle = '#f1f5f9';
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // 3 phân thân đấm liên hoàn
  for (const c of clones) {
    if (c.delay > 0) continue;
    drawFighter({
      char: c.owner.char, x: c.x, y: c.y, facing: c.facing,
      state: c.punchTimer > 0 ? 'punch' : 'idle', hitFlash: 0, ultiPunchTimer: 0
    }, 0.74);
  }

  drawFighter(bot, 1);
  drawFighter(player, 1);

  // Vệt sáng + Phi Tiêu Chakra / Hào Hỏa Cầu
  for (const p of projectiles) {
    if (p.trail.length > 1) {
      ctx.save();
      ctx.strokeStyle = p.kind === 'fireball' ? '#fb923c' : '#7dd3fc';
      ctx.lineWidth = p.kind === 'shuriken' ? 7 : 22;
      ctx.globalAlpha = 0.52;
      ctx.lineCap = 'round';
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
    ctx.shadowBlur = 26;
    if (p.kind === 'shuriken') {
      for (let k = 0; k < 4; k++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, -p.radius); ctx.lineTo(8, -6); ctx.lineTo(0, 0);
        ctx.fill();
      }
      ctx.fillStyle = '#f0f9ff';
      ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath(); ctx.arc(0, 0, p.radius * 0.55, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // Sóng xung kích đa lớp
  for (const b of punchBursts) {
    const t = 1 - b.life / b.maxLife;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - t);
    ctx.strokeStyle = b.color;
    for (let r = 0; r < (b.rings || 1); r++) {
      ctx.lineWidth = Math.max(1.5, (8 - r * 2.5) * (1 - t));
      ctx.beginPath();
      ctx.arc(b.x, b.y, 24 + t * (95 + r * 36), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Tia sét / xung điện
  for (const l of lightningFx) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, l.life / l.maxLife);
    ctx.strokeStyle = l.color;
    ctx.shadowColor = l.color;
    ctx.shadowBlur = 16;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(l.pts[0].x, l.pts[0].y);
    for (let i = 1; i < l.pts.length; i++) ctx.lineTo(l.pts[i].x, l.pts[i].y);
    ctx.stroke();
    ctx.restore();
  }

  // Vệt chém cong
  for (const s of slashFx) {
    const t = 1 - s.life / s.maxLife;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - t);
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 6.5 * (1 - t * 0.6);
    ctx.beginPath();
    ctx.arc(0, 0, s.radius || 48, -1.15, 1.15);
    ctx.stroke();
    ctx.restore();
  }

  for (const pt of particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Chữ sát thương nổi
  for (const ft of floatingTexts) {
    const alpha = Math.max(0, ft.life / ft.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `900 ${Math.round(20 * ft.scale)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.9)';
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }

  // Cutscene chiêu cuối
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
