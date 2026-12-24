const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// === TẢI FILE ẢNH TỪ THƯ MỤC assets/ ===
const assets = {
  bg: loadImg('./assets/bg_konoha.png'),
  narutoSprite: loadImg('./assets/naruto_sprites.png'),
  narutoCutscene: loadImg('./assets/naruto_cutscene.png')
};

function loadImg(src) {
  const img = new Image();
  img.src = src;
  return img;
}

// Tách nền trắng bám viền ngoài của naruto_sprites.png (giữ nguyên ánh sáng/mắt/áo bên trong)
let cleanNarutoSprite = null;
assets.narutoSprite.addEventListener('load', () => {
  try {
    const w = assets.narutoSprite.naturalWidth;
    const h = assets.narutoSprite.naturalHeight;
    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const octx = off.getContext('2d');
    octx.drawImage(assets.narutoSprite, 0, 0);

    const imgData = octx.getImageData(0, 0, w, h);
    const px = imgData.data;
    const visited = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let head = 0;
    let tail = 0;

    const isNearWhite = (idx) => px[idx] > 235 && px[idx + 1] > 235 && px[idx + 2] > 235;
    const pushIfBg = (x, y) => {
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      const p = y * w + x;
      if (visited[p]) return;
      visited[p] = 1;
      if (isNearWhite(p * 4)) queue[tail++] = p;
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
    cleanNarutoSprite = off;
  } catch (_) {
    cleanNarutoSprite = null;
  }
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
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.12);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.start(now);
      osc.stop(now + 0.13);
    } else if (type === 'skill') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(920, now + 0.18);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      osc.start(now);
      osc.stop(now + 0.2);
    } else if (type === 'ulti') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(120, now);
      osc.frequency.exponentialRampToValueAtTime(1400, now + 0.45);
      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc.start(now);
      osc.stop(now + 0.56);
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

const GROUND_Y = 468;
let mode = 'menu';
let timeLeft = 99;
let shakeTime = 0;
let bannerTimer = 0;
let keys = {};
let touch = { left: false, right: false, up: false, dash: false };

let projectiles = [];
let clones = [];
let particles = [];
let slashFx = [];
let cutscene = { active: false, timer: 0, duration: 1.35, owner: null, skillName: '' };

function makeFighter(charKey, x, facing, isBot) {
  return {
    char: charKey, isBot, x, y: GROUND_Y, vx: 0, vy: 0, facing,
    hp: 100, maxHp: 100, chakra: 35, maxChakra: 100,
    grounded: true, state: 'idle', stateTimer: 0,
    comboStep: 0, comboReset: 0, hitDone: false,
    dashCd: 0, s1Cd: 0, s2Cd: 0, aiTimer: 0.5, hitFlash: 0
  };
}

let player = makeFighter('naruto', 230, 1, false);
let bot = makeFighter('sasuke', 730, -1, true);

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
  player = makeFighter(pChar, 230, 1, false);
  bot = makeFighter(bChar, 730, -1, true);
  projectiles = [];
  clones = [];
  particles = [];
  slashFx = [];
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

function applyDamage(attacker, target, dmg, knockX, color) {
  target.hp = Math.max(0, target.hp - dmg);
  target.hitFlash = 0.16;
  target.x = Math.min(915, Math.max(45, target.x + attacker.facing * knockX));
  attacker.chakra = Math.min(attacker.maxChakra, attacker.chakra + dmg * 0.45);
  shakeTime = Math.max(shakeTime, 0.16);
  playSfx('hit');
  addParticles(target.x, target.y - 72, color, 16, 340);
  slashFx.push({ x: target.x, y: target.y - 72, color, life: 0.18, maxLife: 0.18 });
  if (target.hp <= 0) {
    endMatch(attacker === player ? `${CHAR_DATA[attacker.char].name} CHIẾN THẮNG!` : 'BOT CHIẾN THẮNG!');
  }
}

function useSkill(f, type) {
  if (mode !== 'fight' || cutscene.active) return;
  const opp = getOpponent(f);

  if (type === 'dash' && f.dashCd <= 0) {
    f.dashCd = 1.1;
    f.state = 'dash';
    f.stateTimer = 0.18;
    f.vx = f.facing * 760;
    addParticles(f.x, f.y - 50, '#e2e8f0', 8, 160);
    return;
  }
  if (type === 'atk' && f.stateTimer <= 0.08) {
    f.comboStep = (f.comboStep % 3) + 1;
    f.comboReset = 0.7;
    f.state = f.comboStep === 1 ? 'punch' : (f.comboStep === 2 ? 'kick' : 'finisher');
    f.stateTimer = f.comboStep === 3 ? 0.34 : 0.22;
    f.hitDone = false;
    playSfx('hit');
    return;
  }
  if (type === 's1' && f.s1Cd <= 0 && f.chakra >= 22) {
    f.chakra -= 22;
    f.s1Cd = 3.2;
    f.state = 's1';
    f.stateTimer = 0.42;
    playSfx('skill');
    if (!f.isBot) showBanner(`${CHAR_DATA[f.char].s1}!`, 0.9);
    if (f.char === 'naruto') {
      clones.push({ owner: f, x: f.x + f.facing * 45, y: GROUND_Y, facing: f.facing, life: 1.5, hit: false });
      addParticles(f.x + f.facing * 45, GROUND_Y - 60, '#f8fafc', 18, 220);
    } else {
      projectiles.push({ owner: f, kind: 'fireball', x: f.x + f.facing * 52, y: f.y - 84, vx: f.facing * 560, radius: 28, dmg: 16, color: '#f97316', life: 2.2 });
    }
  }
  if (type === 's2' && f.s2Cd <= 0 && f.chakra >= 25) {
    f.chakra -= 25;
    f.s2Cd = 4.0;
    f.state = 's2';
    f.stateTimer = 0.36;
    playSfx('skill');
    if (!f.isBot) showBanner(`${CHAR_DATA[f.char].s2}!`, 0.9);
    if (f.char === 'naruto') {
      projectiles.push({ owner: f, kind: 'shuriken', x: f.x + f.facing * 55, y: f.y - 78, vx: f.facing * 720, radius: 17, dmg: 14, color: '#38bdf8', life: 2.0, spin: 0 });
    } else {
      f.vx = f.facing * 680;
      f.stateTimer = 0.45;
      f.hitDone = false;
    }
  }
  if (type === 'ulti' && f.chakra >= 100) {
    f.chakra = 0;
    const info = CHAR_DATA[f.char];
    cutscene = { active: true, timer: 1.35, duration: 1.35, owner: f, skillName: info.ulti.toUpperCase() };
    f.state = 'ulti';
    f.stateTimer = 1.6;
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
  f.chakra = Math.min(f.maxChakra, f.chakra + 7.5 * dt);
  if (f.comboReset > 0 && (f.comboReset -= dt) <= 0) f.comboStep = 0;

  if (f.stateTimer > 0) {
    f.stateTimer -= dt;
    f.x += f.vx * dt;
    f.vx *= Math.pow(0.08, dt);
    if (!f.hitDone && (f.state === 'punch' || f.state === 'kick' || f.state === 'finisher' || (f.char === 'sasuke' && f.state === 's2'))) {
      const range = f.state === 'finisher' ? 132 : 112;
      if (Math.abs(f.x - opp.x) < range && Math.abs(f.y - opp.y) < 85) {
        f.hitDone = true;
        const dmg = f.state === 'finisher' ? 12 : (f.state === 's2' ? 17 : 7);
        const knock = f.state === 'finisher' ? 58 : 24;
        applyDamage(f, opp, dmg, knock, f.char === 'naruto' ? '#fde047' : '#60a5fa');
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
    if (f.chakra >= 100 && Math.abs(dist) < 340) {
      useSkill(f, 'ulti');
    } else if (Math.abs(dist) > 125) {
      f.x += f.facing * 215 * dt;
      f.state = 'run';
      if (f.aiTimer <= 0 && Math.random() < 0.45) {
        useSkill(f, Math.random() < 0.55 ? 's1' : 's2');
        f.aiTimer = 1.2;
      }
    } else if (f.aiTimer <= 0) {
      const r = Math.random();
      if (r < 0.55) useSkill(f, 'atk');
      else if (r < 0.8) useSkill(f, 's2');
      else useSkill(f, 'dash');
      f.aiTimer = 0.55 + Math.random() * 0.45;
    }
  }

  f.vy += 1850 * dt;
  f.y += f.vy * dt;
  if (f.y >= GROUND_Y) {
    f.y = GROUND_Y;
    f.vy = 0;
    f.grounded = true;
  }
  f.x = Math.min(915, Math.max(45, f.x));
}

function update(dt) {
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
      owner.x = opp.x - owner.facing * 52;
      const col = owner.char === 'naruto' ? '#38bdf8' : '#93c5fd';
      applyDamage(owner, opp, 30, 82, col);
      addParticles(opp.x, opp.y - 75, col, 38, 480);
      shakeTime = 0.45;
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

  for (let i = clones.length - 1; i >= 0; i--) {
    const c = clones[i];
    const opp = getOpponent(c.owner);
    c.x += c.facing * 430 * dt;
    c.life -= dt;
    if (!c.hit && Math.abs(c.x - opp.x) < 62) {
      c.hit = true;
      applyDamage(c.owner, opp, 11, 22, '#facc15');
    }
    if (c.life <= 0) clones.splice(i, 1);
  }

  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    const opp = getOpponent(p.owner);
    p.x += p.vx * dt;
    p.life -= dt;
    p.spin = (p.spin || 0) + 18 * dt;
    if (Math.abs(p.x - opp.x) < p.radius + 32 && Math.abs(p.y - (opp.y - 72)) < p.radius + 45) {
      applyDamage(p.owner, opp, p.dmg, 36, p.color);
      projectiles.splice(i, 1);
      continue;
    }
    if (p.life <= 0 || p.x < -80 || p.x > 1040) projectiles.splice(i, 1);
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    if ((pt.life -= dt) <= 0) particles.splice(i, 1);
  }
  for (let i = slashFx.length - 1; i >= 0; i--) {
    if ((slashFx[i].life -= dt) <= 0) slashFx.splice(i, 1);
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

function mapNarutoFrame(state) {
  if (state === 'punch') return 1;
  if (state === 'kick' || state === 'finisher') return 2;
  if (state === 's1') return 3;
  if (state === 's2') return 4;
  if (state === 'ulti') return 5;
  return 0;
}

function drawFighter(f, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(f.x, f.y);
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 42, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.scale(f.facing, 1);

  const spriteSrc = cleanNarutoSprite || (assets.narutoSprite.complete && assets.narutoSprite.naturalWidth > 0 ? assets.narutoSprite : null);
  if (f.char === 'naruto' && spriteSrc) {
    const fw = spriteSrc.width / 6;
    const fh = spriteSrc.height;
    const drawW = 195;
    const drawH = (fh / fw) * drawW;
    ctx.drawImage(spriteSrc, mapNarutoFrame(f.state) * fw, 0, fw, fh, -drawW / 2, -drawH + 16, drawW, drawH);
  } else {
    const isNaruto = f.char === 'naruto';
    ctx.fillStyle = isNaruto ? '#f97316' : '#1d4ed8';
    ctx.fillRect(-20, -96, 40, 68);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-20, -96, 40, 20);
    ctx.fillStyle = '#fed7aa';
    ctx.beginPath();
    ctx.arc(0, -114, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isNaruto ? '#facc15' : '#020617';
    ctx.beginPath();
    ctx.arc(0, -120, 20, Math.PI, Math.PI * 2);
    ctx.fill();
    if (f.state === 'punch' || f.state === 'finisher') {
      ctx.fillStyle = '#fed7aa';
      ctx.fillRect(14, -84, 38, 12);
    }
    if (f.char === 'sasuke' && f.state === 'ulti') {
      ctx.fillStyle = '#38bdf8';
      ctx.shadowColor = '#60a5fa';
      ctx.shadowBlur = 22;
      ctx.beginPath();
      ctx.arc(38, -76, 20, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (f.hitFlash > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(-35, -135, 70, 135);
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
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, '#0284c7');
    grad.addColorStop(0.75, '#bae6fd');
    grad.addColorStop(1, '#a16207');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  for (const c of clones) drawFighter({ char: c.owner.char, x: c.x, y: c.y, facing: c.facing, state: 'punch', hitFlash: 0 }, 0.65);
  drawFighter(bot, 1);
  drawFighter(player, 1);

  for (const p of projectiles) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.spin || 0);
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 18;
    if (p.kind === 'shuriken') {
      for (let k = 0; k < 4; k++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, -p.radius);
        ctx.lineTo(6, -6);
        ctx.lineTo(0, 0);
        ctx.fill();
      }
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  for (const s of slashFx) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(s.x - 45, s.y - 35);
    ctx.lineTo(s.x + 45, s.y + 35);
    ctx.stroke();
    ctx.restore();
  }
  for (const pt of particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (cutscene.active) {
    ctx.fillStyle = '#020617';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (cutscene.owner && cutscene.owner.char === 'naruto' && assets.narutoCutscene.complete && assets.narutoCutscene.naturalWidth > 0) {
      ctx.drawImage(assets.narutoCutscene, 0, 0, canvas.width, canvas.height);
    } else {
      const rad = ctx.createRadialGradient(canvas.width / 2, canvas.height / 2, 20, canvas.width / 2, canvas.height / 2, 420);
      rad.addColorStop(0, '#e0f2fe');
      rad.addColorStop(0.4, '#2563eb');
      rad.addColorStop(1, '#020617');
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 18; i++) {
      const y = (i * 32 + performance.now() * 0.25) % canvas.height;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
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
