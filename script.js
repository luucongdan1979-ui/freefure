// =====================================================================
// SIGMA HƯNG - MÀN 1 (TRƯỜNG HỌC) & MÀN 2 (BỆNH VIỆN BỎ HOANG)
// =====================================================================

const CELL = 4.8;
const WALL_H = 4.2;
const PLAYER_EYE_H = 1.65;
const MILK_COOLDOWN = 10.0;

const ROOM_THEMES = {
  lobby:      { floor: 0x3b4656, wall: 0x5c6b80, trim: 0x1e293b, light: 0xfff3dc, accent: 0x38bdf8, ceiling: 0x1b2330 },
  classroom:  { floor: 0x41524b, wall: 0x627a70, trim: 0x1f3a2e, light: 0xf8fafc, accent: 0x4ade80, ceiling: 0x1d2924 },
  lab:        { floor: 0x25334a, wall: 0x3c5273, trim: 0x0f2942, light: 0xdbeafe, accent: 0x22d3ee, ceiling: 0x111a2b },
  library:    { floor: 0x4d3b2d, wall: 0x6e5440, trim: 0x2c1e14, light: 0xfde68a, accent: 0xf59e0b, ceiling: 0x241912 },
  storage:    { floor: 0x44464d, wall: 0x5e626b, trim: 0xd97706, light: 0xfef3c7, accent: 0xfacc15, ceiling: 0x232529 },
  exit:       { floor: 0x253d34, wall: 0x3b6152, trim: 0x16a34a, light: 0xdcfce7, accent: 0x22c55e, ceiling: 0x12241d },

  // Màn 2: Bệnh viện bỏ hoang rêu bám, ẩm mốc, ám ảnh
  hosp_corridor: { floor: 0x2c332f, wall: 0x6b6f63, trim: 0x2a3b2c, light: 0xcbd5c0, accent: 0x4d7c0f, ceiling: 0x1b201d },
  hosp_triage:   { floor: 0x2a322e, wall: 0x636b5e, trim: 0x263829, light: 0xd1fae5, accent: 0x3f6212, ceiling: 0x181d1a },
  hosp_ward:     { floor: 0x27302c, wall: 0x5b6457, trim: 0x1e3326, light: 0xbef264, accent: 0x365314, ceiling: 0x151b18 },
  hosp_surgery:  { floor: 0x252d2a, wall: 0x525d54, trim: 0x1a2e25, light: 0x99f6e4, accent: 0x0f766e, ceiling: 0x121816 },
  hosp_pharmacy: { floor: 0x2e312b, wall: 0x676959, trim: 0x313a26, light: 0xfef08a, accent: 0x65a30d, ceiling: 0x1b1e19 },
  hosp_final:    { floor: 0x232926, wall: 0x495249, trim: 0x14532d, light: 0x86efac, accent: 0x22c55e, ceiling: 0x0f1713 },
};

const STAGE_1_ROOMS = [
  { id: 1, name: "Sảnh Chính",   theme: "lobby",     gr: 0, gc: 0, locked: false, hasKey: true,  isExit: false },
  { id: 2, name: "Phòng Học A",  theme: "classroom", gr: 0, gc: 1, locked: true,  hasKey: true,  isExit: false },
  { id: 3, name: "Phòng Tin 1",  theme: "lab",       gr: 0, gc: 2, locked: false, hasKey: true,  isExit: false },
  { id: 4, name: "Thư Viện",     theme: "library",   gr: 1, gc: 2, locked: true,  hasKey: true,  isExit: false },
  { id: 5, name: "Kho Thiết Bị", theme: "storage",   gr: 1, gc: 1, locked: false, hasKey: false, isExit: false },
  { id: 6, name: "Lối Thoát",    theme: "exit",      gr: 1, gc: 0, locked: true,  hasKey: false, isExit: true  },
];

const STAGE_2_ROOMS = [
  { id: 1, name: "Hành Lang Cấp Cứu", theme: "hosp_corridor", gr: 0, gc: 0, locked: false, hasKey: true,  isExit: false },
  { id: 2, name: "Khu Chờ Rêu Mốc",   theme: "hosp_triage",   gr: 0, gc: 1, locked: false, hasKey: true,  isExit: false },
  { id: 3, name: "Buồng Bệnh 302",    theme: "hosp_ward",     gr: 0, gc: 2, locked: true,  hasKey: true,  isExit: false },
  { id: 4, name: "Phòng Mổ Bỏ Hoang", theme: "hosp_surgery",  gr: 1, gc: 2, locked: false, hasKey: true,  isExit: false },
  { id: 5, name: "Kho Dược & Oxy",    theme: "hosp_pharmacy", gr: 1, gc: 1, locked: true,  hasKey: false, isExit: false },
  { id: 6, name: "Phòng Cách Ly Cuối",theme: "hosp_final",    gr: 1, gc: 0, locked: true,  hasKey: false, isExit: true  },
];

let currentStage = 1;
let activeRooms = STAGE_1_ROOMS;

const ROOM_R = 8;
const ROOM_C = 8;
const ROWS = ROOM_R * 2;
const COLS = ROOM_C * 3;

const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(1));
const elevatedProps = [];
const propColliders = [];
const keys = [];
const doors = [];
const animatedMeshes = [];
let exitPos = null;

// =====================================================================
// HỆ THỐNG ÂM THANH (sigmaboy.mp3, oi.mp3 LẶP, win.mp3, loser.mp3, an.mp3)
// =====================================================================
let audioMuted = false;

function createAudio(src, loop = false, volume = 0.85) {
  const a = new Audio(src);
  a.loop = loop;
  a.volume = volume;
  a.preload = "auto";
  return a;
}

const sfxChase = createAudio("sigmaboy.mp3", true, 0.72);
const sfxMilkLoop = createAudio("oi.mp3", true, 0.92);
const sfxWin = createAudio("win.mp3", false, 0.95);
const sfxLose = createAudio("loser.mp3", false, 0.95);
const sfxCaught = createAudio("an.mp3", false, 1.0);

function syncMuteState() {
  const all = [sfxChase, sfxMilkLoop, sfxWin, sfxLose, sfxCaught];
  for (const a of all) a.muted = audioMuted;
  const btn = document.getElementById("btn-audio-toggle");
  if (btn) {
    btn.classList.toggle("muted", audioMuted);
    btn.textContent = audioMuted ? "🔇" : "🔊";
    btn.title = audioMuted ? "Âm thanh: TẮT" : "Âm thanh: BẬT";
  }
}

function stopAllGameAudio() {
  [sfxChase, sfxMilkLoop, sfxWin, sfxLose, sfxCaught].forEach((a) => {
    try {
      a.pause();
      a.currentTime = 0;
    } catch (_) {}
  });
}

function playOneShotAudio(audio) {
  if (audioMuted || !audio) return;
  try {
    audio.currentTime = 0;
    audio.play().catch(() => {});
  } catch (_) {}
}

function updateChaseAndMilkAudio() {
  if (!gameRunning || audioMuted) {
    try { sfxChase.pause(); } catch (_) {}
    try { sfxMilkLoop.pause(); } catch (_) {}
    return;
  }

  if (monster.milkActiveTimer > 0) {
    try { sfxChase.pause(); } catch (_) {}
    if (sfxMilkLoop.paused) {
      sfxMilkLoop.play().catch(() => {});
    }
  } else {
    try {
      sfxMilkLoop.pause();
      sfxMilkLoop.currentTime = 0;
    } catch (_) {}
    if (sfxChase.paused) {
      sfxChase.play().catch(() => {});
    }
  }
}

// =====================================================================
// TEXTURE TẠO RÊU BÁM, Ố MỐC, TRẦN LƯỚI BỆNH VIỆN
// =====================================================================
function makeKey3D() {
  const g = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0x854d0e,
    emissiveIntensity: 0.5,
    metalness: 0.88,
    roughness: 0.22,
  });

  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.055, 12, 24), gold);
  bow.position.set(-0.28, 0, 0);
  g.add(bow);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.56, 12), gold);
  shaft.rotation.z = Math.PI / 2;
  shaft.position.set(0.18, 0, 0);
  g.add(shaft);

  const tooth1 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.17, 0.06), gold);
  tooth1.position.set(0.32, -0.1, 0);
  g.add(tooth1);

  const tooth2 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.06), gold);
  tooth2.position.set(0.43, -0.12, 0);
  g.add(tooth2);

  g.rotation.z = 0.25;
  return g;
}

function makeTileTexture(baseHex, lineHex, accentHex, mossy = false) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#" + baseHex.toString(16).padStart(6, "0");
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = "rgba(255,255,255,0.04)";
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillRect(128, 128, 128, 128);

  ctx.strokeStyle = "#" + lineHex.toString(16).padStart(6, "0");
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 252);

  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(128, 0); ctx.lineTo(128, 256);
  ctx.moveTo(0, 128); ctx.lineTo(256, 128);
  ctx.stroke();

  if (mossy) {
    for (let i = 0; i < 42; i++) {
      const x = ((i * 73) % 240) + 8;
      const y = ((i * 137) % 240) + 8;
      const r = 10 + (i % 24);
      const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
      grad.addColorStop(0, i % 3 === 0 ? "rgba(42, 77, 29, 0.56)" : "rgba(26, 32, 24, 0.45)");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = "#" + accentHex.toString(16).padStart(6, "0");
    ctx.globalAlpha = 0.22;
    ctx.fillRect(122, 122, 12, 12);
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(ROOM_C, ROOM_R);
  return tex;
}

function makeGrimyWallTexture(baseHex, mossy = false) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#" + baseHex.toString(16).padStart(6, "0");
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 26; i++) {
    const x = (i * 31) % 256;
    const w = 6 + (i % 14);
    const h = 90 + (i * 19) % 160;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "rgba(15, 20, 14, 0.45)");
    g.addColorStop(1, "rgba(15, 20, 14, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, w, h);
  }

  if (mossy) {
    for (let i = 0; i < 36; i++) {
      const x = (i * 59) % 256;
      const y = 140 + ((i * 37) % 112);
      const r = 12 + (i % 26);
      const rg = ctx.createRadialGradient(x, y, 2, x, y, r);
      rg.addColorStop(0, i % 2 === 0 ? "rgba(56, 98, 34, 0.72)" : "rgba(25, 43, 22, 0.65)");
      rg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeCeilingGridTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#1b211e";
  ctx.fillRect(0, 0, 256, 256);

  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const x = c * 64 + 3;
      const y = r * 64 + 3;
      const isLit = (r + c) % 5 === 0;
      ctx.fillStyle = isLit ? "#9fb3a8" : ((r * 7 + c) % 3 === 0 ? "#253322" : "#2f3733");
      ctx.fillRect(x, y, 58, 58);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function makeHazardTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 32;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#eab308";
  ctx.fillRect(0, 0, 128, 32);
  ctx.fillStyle = "#111827";
  for (let x = -32; x < 160; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 32);
    ctx.lineTo(x + 12, 32);
    ctx.lineTo(x + 24, 0);
    ctx.lineTo(x + 12, 0);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  return tex;
}

// =====================================================================
// QUÁI VẬT 3D ĐỤC THEO VIỀN ALPHA CỦA hien.png (KHÔNG PHẢI HÌNH CHỮ NHẬT)
// =====================================================================
let cachedMonsterContourGeometry = null;

function buildMonsterContourGeometryFromImage(img) {
  const maxDim = 128;
  const ratio = Math.min(maxDim / (img.width || 128), maxDim / (img.height || 128), 1);
  const w = Math.max(24, Math.round((img.width || 128) * ratio));
  const h = Math.max(24, Math.round((img.height || 128) * ratio));

  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;

  const isOpaque = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    return data[(y * w + x) * 4 + 3] > 35;
  };

  // Thu thập các điểm biên theo góc quanh tâm để tạo đa giác ôm sát ảnh
  const cx = w * 0.5;
  const cy = h * 0.5;
  const sectors = 72;
  const pts = [];

  for (let i = 0; i < sectors; i++) {
    const ang = (i / sectors) * Math.PI * 2;
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const maxR = Math.hypot(w, h) * 0.55;
    let hitR = 0;
    for (let r = maxR; r >= 2; r -= 1.2) {
      const px = Math.round(cx + dx * r);
      const py = Math.round(cy + dy * r);
      if (isOpaque(px, py)) {
        hitR = r;
        break;
      }
    }
    if (hitR <= 2) hitR = Math.min(w, h) * 0.35;
    const nx = ((cx + dx * hitR) / w - 0.5) * 2.0;
    const ny = (0.5 - (cy + dy * hitR) / h) * 2.6;
    pts.push(new THREE.Vector2(nx, ny));
  }

  const shape = new THREE.Shape(pts);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  geom.center();

  // Chuẩn hóa UV theo bounding box để map đúng ảnh hien.png lên mặt trước/sau
  geom.computeBoundingBox();
  const bb = geom.boundingBox;
  const posAttr = geom.attributes.position;
  const uvArr = new Float32Array(posAttr.count * 2);
  const spanX = Math.max(0.001, bb.max.x - bb.min.x);
  const spanY = Math.max(0.001, bb.max.y - bb.min.y);
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    uvArr[i * 2] = (x - bb.min.x) / spanX;
    uvArr[i * 2 + 1] = (y - bb.min.y) / spanY;
  }
  geom.setAttribute("uv", new THREE.BufferAttribute(uvArr, 2));
  geom.computeVertexNormals();
  return geom;
}

function createCutoutMonster3D(tex, scaleX = 1.0, scaleY = 1.0, scaleZ = 1.0) {
  const group = new THREE.Group();
  const img = tex && tex.image;

  if (img && img.complete && img.width > 0) {
    if (!cachedMonsterContourGeometry) {
      cachedMonsterContourGeometry = buildMonsterContourGeometryFromImage(img);
    }
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      alphaTest: 0.25,
      transparent: true,
      roughness: 0.45,
      metalness: 0.12,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(cachedMonsterContourGeometry, mat);
    mesh.scale.set(scaleX, scaleY, scaleZ);
    group.add(mesh);
  } else {
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9 * scaleX, 2.9 * scaleY),
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        alphaTest: 0.25,
        side: THREE.DoubleSide,
      })
    );
    group.add(plane);
  }
  return group;
}

// =====================================================================
// ĐỒ VẬT CHI TIẾT MÀN 1 + MÀN 2 BỆNH VIỆN BỎ HOANG
// =====================================================================
function makeDetailedProp(type) {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x9a6434, roughness: 0.72 });
  const darkWood = new THREE.MeshStandardMaterial({ color: 0x54341c, roughness: 0.82 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.55, roughness: 0.4 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.65, roughness: 0.35 });
  const screenMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const mossMat = new THREE.MeshStandardMaterial({ color: 0x365314, roughness: 0.95 });

  const addPart = (w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    g.add(m);
    return m;
  };

  if (type === "banletan") {
    addPart(2.9, 1.12, 1.16, wood, 0, 0.56, 0);
    addPart(2.98, 0.1, 1.26, darkWood, 0, 1.17, 0);
    addPart(2.75, 0.08, 0.12, new THREE.MeshBasicMaterial({ color: 0x38bdf8 }), 0, 0.92, 0.6);
    addPart(0.92, 0.52, 0.08, darkMetal, -0.55, 1.49, -0.26);
    addPart(0.82, 0.42, 0.04, screenMat, -0.55, 1.49, -0.21);
    addPart(0.55, 0.04, 0.22, darkMetal, -0.55, 1.24, 0.05);
    addPart(0.24, 0.18, 0.34, new THREE.MeshStandardMaterial({ color: 0xf8fafc }), 0.78, 1.31, 0.08);
  } else if (type === "ghecho") {
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.85 });
    addPart(2.3, 0.12, 0.68, seatMat, 0, 0.56, 0);
    addPart(2.3, 0.52, 0.1, seatMat, 0, 0.88, -0.29);
    addPart(2.36, 0.08, 0.14, metal, 0, 0.48, 0);
    [-1.02, 1.02].forEach((x) => {
      addPart(0.1, 0.56, 0.66, metal, x, 0.28, 0);
      addPart(0.08, 0.28, 0.58, darkMetal, x, 0.74, 0.02);
    });
  } else if (type === "hosp_bench") {
    const teal = new THREE.MeshStandardMaterial({ color: 0x264e52, roughness: 0.86 });
    const chrome = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.65, roughness: 0.42 });
    addPart(2.75, 0.1, 0.64, teal, 0, 0.54, 0);
    addPart(2.75, 0.48, 0.09, teal, 0, 0.84, -0.28);
    addPart(2.8, 0.07, 0.12, chrome, 0, 0.47, 0);
    [-1.18, 0, 1.18].forEach((x) => {
      addPart(0.09, 0.48, 0.62, chrome, x, 0.24, 0);
      addPart(0.08, 0.28, 0.56, darkMetal, x, 0.72, 0.02);
    });
    addPart(0.65, 0.06, 0.35, mossMat, -0.8, 0.6, 0.05);
  } else if (type === "hosp_stretcher") {
    const tarpMat = new THREE.MeshStandardMaterial({ color: 0x2b6e5c, roughness: 0.78 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.55, roughness: 0.5 });
    addPart(2.15, 0.1, 0.92, frameMat, 0, 0.66, 0);
    addPart(2.05, 0.28, 0.84, tarpMat, 0, 0.84, 0);
    addPart(1.3, 0.16, 0.62, tarpMat, -0.1, 1.0, 0.05, 0.08, 0.14, 0.06);
    [[-0.92, -0.38], [0.92, -0.38], [-0.92, 0.38], [0.92, 0.38]].forEach(([x, z]) => {
      addPart(0.08, 0.66, 0.08, frameMat, x, 0.33, z);
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12), darkMetal);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.11, z);
      g.add(wheel);
    });
  } else if (type === "hosp_wheelchair") {
    const seat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });
    addPart(0.68, 0.08, 0.64, seat, 0, 0.54, 0);
    addPart(0.68, 0.66, 0.08, seat, 0, 0.89, -0.3);
    addPart(0.62, 0.06, 0.14, metal, 0, 0.24, 0.36);
    [-0.36, 0.36].forEach((x) => {
      addPart(0.06, 1.08, 0.06, metal, x, 0.54, -0.34);
      const bigWheel = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.04, 10, 22), darkMetal);
      bigWheel.rotation.y = Math.PI / 2;
      bigWheel.position.set(x * 1.15, 0.38, -0.05);
      g.add(bigWheel);
      const smallWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.07, 12), darkMetal);
      smallWheel.rotation.z = Math.PI / 2;
      smallWheel.position.set(x, 0.1, 0.34);
      g.add(smallWheel);
    });
  } else if (type === "hosp_curtain") {
    const curtainMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.85, side: THREE.DoubleSide });
    const rodMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.35 });
    addPart(2.7, 0.07, 0.07, rodMat, 0, 2.75, 0);
    for (let i = -5; i <= 5; i++) {
      addPart(0.24, 2.25, 0.12 + (Math.abs(i) % 2) * 0.06, curtainMat, i * 0.23, 1.55, (i % 2) * 0.04);
    }
    [-1.32, 1.32].forEach((x) => addPart(0.07, 2.75, 0.07, rodMat, x, 1.375, 0));
  } else if (type === "hosp_monitor") {
    const cartMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.65 });
    addPart(0.76, 0.08, 0.76, darkMetal, 0, 0.1, 0);
    addPart(0.1, 1.15, 0.1, cartMat, 0, 0.65, 0);
    addPart(0.84, 0.08, 0.68, cartMat, 0, 1.22, 0.04);
    addPart(0.68, 0.48, 0.12, darkMetal, 0, 1.58, -0.06);
    addPart(0.58, 0.38, 0.04, new THREE.MeshBasicMaterial({ color: 0x22c55e }), 0, 1.58, 0.01);
    const oxy = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.17, 1.35, 16),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.5, roughness: 0.4 })
    );
    oxy.position.set(0.45, 1.9, -0.15);
    g.add(oxy);
  } else if (type === "hosp_bed") {
    const frame = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.4, roughness: 0.6 });
    const sheet = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9 });
    addPart(1.18, 0.14, 2.25, frame, 0, 0.55, 0);
    addPart(1.06, 0.22, 2.1, sheet, 0, 0.72, 0);
    addPart(0.76, 0.18, 0.48, new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }), 0, 0.92, -0.78);
    addPart(1.22, 1.05, 0.1, frame, 0, 0.95, -1.1);
    addPart(1.22, 0.65, 0.1, frame, 0, 0.75, 1.1);
  } else if (type === "hosp_cabinet") {
    const cabMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72 });
    addPart(0.82, 1.05, 0.64, cabMat, 0, 0.54, 0);
    [0.26, 0.54, 0.82].forEach((y) => {
      addPart(0.74, 0.22, 0.04, new THREE.MeshStandardMaterial({ color: 0x94a3b8 }), 0, y, 0.33);
      addPart(0.22, 0.04, 0.06, metal, 0, y + 0.04, 0.36);
    });
    addPart(0.14, 0.18, 0.14, new THREE.MeshStandardMaterial({ color: 0xdc2626 }), -0.16, 1.16, 0.06);
    addPart(0.12, 0.14, 0.12, new THREE.MeshStandardMaterial({ color: 0xf8fafc }), 0.14, 1.14, -0.04);
  } else if (type === "hosp_teddy") {
    const fur = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.95 });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 14), fur);
    head.position.set(0, 0.64, 0);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 14), fur);
    body.scale.set(1, 1.15, 0.9);
    body.position.set(0, 0.28, 0);
    const earL = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), fur);
    earL.position.set(-0.2, 0.84, 0);
    const earR = earL.clone();
    earR.position.set(0.2, 0.84, 0);
    g.add(head, body, earL, earR);
  } else if (type === "hosp_pillar") {
    const concrete = new THREE.MeshStandardMaterial({ color: 0x5c6358, roughness: 0.92 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.42, 1.12), mossMat);
    base.position.y = 0.21;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, WALL_H - 0.72, 18), concrete);
    shaft.position.y = WALL_H / 2;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.34, 1.06), concrete);
    cap.position.y = WALL_H - 0.17;
    const mossRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.08, 8, 20), mossMat);
    mossRing.rotation.x = Math.PI / 2;
    mossRing.position.y = 1.05;
    g.add(base, shaft, cap, mossRing);
  } else if (type === "hosp_railing") {
    const railBar = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.55, metalness: 0.25 });
    const railTrim = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65 });
    addPart(4.65, 0.16, 0.16, railTrim, 0, 1.18, 0);
    addPart(4.65, 0.08, 0.18, railBar, 0, 1.18, 0.01);
    [-2.1, -0.7, 0.7, 2.1].forEach((x) => {
      addPart(0.08, 0.16, 0.22, darkMetal, x, 1.18, -0.06);
    });
    addPart(1.2, 0.18, 0.2, mossMat, 0.6, 1.18, 0.03);
  } else if (type === "chaucay") {
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.33, 0.66, 16),
      new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.8 })
    );
    pot.position.y = 0.33;
    g.add(pot);
    addPart(0.98, 0.08, 0.98, darkWood, 0, 0.64, 0);
    const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.08, 14), new THREE.MeshStandardMaterial({ color: 0x291d14 }));
    soil.position.y = 0.64;
    g.add(soil);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.78 });
    const leafLight = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.72 });
    const l1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 0), leafMat);
    l1.position.set(0, 1.12, 0);
    const l2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), leafLight);
    l2.position.set(0.28, 1.38, 0.14);
    const l3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), leafMat);
    l3.position.set(-0.26, 1.28, -0.18);
    g.add(l1, l2, l3);
  } else if (type === "thungrac") {
    const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.29, 0.76, 16), metal);
    bin.position.y = 0.38;
    g.add(bin);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.04, 10, 20), darkMetal);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.76;
    g.add(rim);
  } else if (type === "banco") {
    addPart(2.3, 0.12, 1.08, wood, 0, 1.08, 0);
    addPart(2.34, 0.05, 1.12, darkWood, 0, 1.15, 0);
    [[-1.02, -0.45], [1.02, -0.45], [-1.02, 0.45], [1.02, 0.45]].forEach(([x, z]) => addPart(0.1, 1.06, 0.1, metal, x, 0.53, z));
    addPart(0.85, 0.08, 0.55, new THREE.MeshStandardMaterial({ color: 0xf8fafc }), -0.45, 1.21, 0);
  } else if (type === "gheco") {
    addPart(0.76, 0.1, 0.72, darkWood, 0, 0.56, 0);
    addPart(0.76, 0.58, 0.1, darkWood, 0, 0.88, -0.32);
    [[-0.31, -0.28], [0.31, -0.28], [-0.31, 0.28], [0.31, 0.28]].forEach(([x, z]) => addPart(0.08, 0.54, 0.08, metal, x, 0.27, z));
  } else if (type === "banghehs") {
    addPart(1.9, 0.1, 0.78, wood, 0, 0.98, -0.25);
    addPart(1.9, 0.1, 0.64, wood, 0, 0.55, 0.42);
    [[-0.84, -0.25], [0.84, -0.25]].forEach(([x, z]) => addPart(0.1, 0.96, 0.74, metal, x, 0.48, z));
    [[-0.84, 0.42], [0.84, 0.42]].forEach(([x, z]) => addPart(0.08, 0.52, 0.56, metal, x, 0.26, z));
  } else if (type === "banghemaytinh") {
    addPart(2.2, 0.12, 0.98, wood, 0, 1.1, -0.15);
    [[-1.0, -0.54], [1.0, -0.54], [-1.0, 0.24], [1.0, 0.24]].forEach(([x, z]) => addPart(0.1, 1.06, 0.1, metal, x, 0.53, z));
    addPart(0.88, 0.52, 0.07, darkMetal, 0, 1.44, -0.38);
    addPart(0.79, 0.44, 0.03, screenMat, 0, 1.44, -0.34);
    addPart(0.56, 0.03, 0.2, darkMetal, 0, 1.18, -0.05);
    addPart(0.32, 0.56, 0.52, darkMetal, 0.78, 1.44, -0.24);
    addPart(0.06, 0.06, 0.06, new THREE.MeshBasicMaterial({ color: 0x22c55e }), 0.78, 1.64, 0.03);
    addPart(0.68, 0.1, 0.62, darkWood, 0, 0.6, 0.65);
  } else if (type === "dongho") {
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.14, 24), darkMetal);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 2.6;
    const face = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.16, 24), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
    face.rotation.x = Math.PI / 2;
    face.position.y = 2.6;
    g.add(rim, face);
    addPart(0.04, 0.26, 0.04, darkMetal, 0, 2.72, 0.09);
    addPart(0.2, 0.04, 0.04, new THREE.MeshBasicMaterial({ color: 0xef4444 }), 0.1, 2.6, 0.1);
  } else if (type === "bangden") {
    addPart(3.55, 1.42, 0.16, new THREE.MeshStandardMaterial({ color: 0x064e3b, roughness: 0.9 }), 0, 2.15, 0);
    addPart(3.68, 0.12, 0.28, darkWood, 0, 1.42, 0.06);
    addPart(3.68, 0.1, 0.24, darkWood, 0, 2.88, 0.04);
    addPart(0.65, 0.07, 0.12, new THREE.MeshStandardMaterial({ color: 0xf8fafc }), -0.7, 1.51, 0.14);
  } else if (type === "kesach") {
    addPart(2.36, 2.5, 0.12, darkWood, 0, 1.25, -0.35);
    [0.12, 0.76, 1.4, 2.04, 2.5].forEach((y) => addPart(2.4, 0.09, 0.78, darkWood, 0, y, 0));
    [-1.15, 1.15].forEach((x) => addPart(0.12, 2.5, 0.78, darkWood, x, 1.25, 0));
    const bookColors = [0xef4444, 0x3b82f6, 0x22c55e, 0xf59e0b, 0xa855f7, 0xec4899];
    [0.2, 0.84, 1.48, 2.12].forEach((y, rowIdx) => {
      for (let i = -4; i <= 4; i++) {
        const hBook = 0.36 + ((i * 7 + rowIdx * 3) % 4) * 0.04;
        addPart(
          0.18, hBook, 0.44,
          new THREE.MeshStandardMaterial({ color: bookColors[(i + rowIdx + 6) % bookColors.length] }),
          i * 0.22, y + hBook / 2, 0.04
        );
      }
    });
  } else if (type === "banthuvien") {
    addPart(2.65, 0.14, 1.28, wood, 0, 1.1, 0);
    [[-1.18, -0.52], [1.18, -0.52], [-1.18, 0.52], [1.18, 0.52]].forEach(([x, z]) => addPart(0.14, 1.06, 0.14, darkWood, x, 0.53, z));
    addPart(0.55, 0.09, 0.42, new THREE.MeshStandardMaterial({ color: 0x3b82f6 }), -0.75, 1.21, 0.1);
  } else if (type === "ghebac") {
    addPart(1.06, 0.12, 0.96, metal, 0, 0.86, 0);
    addPart(1.06, 0.1, 0.96, metal, 0, 0.45, 0.15);
    [[-0.46, -0.38], [0.46, -0.38], [-0.46, 0.38], [0.46, 0.38]].forEach(([x, z]) => addPart(0.09, 0.86, 0.09, metal, x, 0.43, z));
  } else if (type === "den") {
    addPart(1.9, 0.1, 0.62, metal, 0, WALL_H - 0.1, 0);
    addPart(1.74, 0.08, 0.46, new THREE.MeshBasicMaterial({ color: 0xdbeafe }), 0, WALL_H - 0.18, 0);
  } else if (type === "thunggo") {
    addPart(1.38, 1.24, 1.38, new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.85 }), 0, 0.62, 0);
    addPart(1.44, 0.14, 0.08, darkWood, 0, 0.35, 0.7);
    addPart(1.44, 0.14, 0.08, darkWood, 0, 0.92, 0.7);
    addPart(1.44, 0.14, 0.08, darkWood, 0, 0.62, -0.7);
  } else if (type === "thang") {
    const warn = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.55 });
    [-0.46, 0.46].forEach((x) => {
      addPart(0.08, 1.88, 0.08, warn, x, 0.94, -0.25, 0.18);
      addPart(0.08, 1.88, 0.08, warn, x, 0.94, 0.25, -0.18);
    });
    [0.5, 1.0, 1.5].forEach((y) => addPart(0.96, 0.07, 0.14, warn, 0, y, -0.12));
  } else if (type === "kesat") {
    [0.12, 0.72, 1.32, 1.92, 2.42].forEach((y) => addPart(2.38, 0.08, 0.98, metal, 0, y, 0));
    [[-1.14, -0.44], [1.14, -0.44], [-1.14, 0.44], [1.14, 0.44]].forEach(([x, z]) => addPart(0.09, 2.46, 0.09, darkMetal, x, 1.23, z));
    addPart(0.65, 0.42, 0.52, new THREE.MeshStandardMaterial({ color: 0x0284c7 }), -0.65, 0.96, 0);
  } else if (type === "xeday") {
    addPart(1.02, 0.1, 0.92, metal, 0, 0.26, 0);
    addPart(1.02, 0.08, 0.92, metal, 0, 0.86, 0);
    addPart(0.1, 1.38, 0.1, darkMetal, -0.44, 0.94, -0.36);
    addPart(0.1, 1.38, 0.1, darkMetal, 0.44, 0.94, -0.36);
    [[-0.44, -0.36], [0.44, -0.36], [-0.44, 0.36], [0.44, 0.36]].forEach(([x, z]) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 12), darkMetal);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.12, z);
      g.add(wheel);
    });
  } else if (type === "dochuachay") {
    addPart(1.18, 1.35, 0.5, new THREE.MeshStandardMaterial({ color: 0x991b1b }), 0, 1.25, 0);
    addPart(1.02, 0.92, 0.06, new THREE.MeshBasicMaterial({ color: 0xfef2f2 }), 0, 1.25, 0.26);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.68, 12), new THREE.MeshStandardMaterial({ color: 0xdc2626 }));
    tank.position.set(0, 0.52, 0.35);
    g.add(tank);
  } else if (type === "bien") {
    addPart(2.2, 0.68, 0.24, new THREE.MeshBasicMaterial({ color: 0x16a34a }), 0, 2.95, 0);
    addPart(2.3, 0.08, 0.28, darkMetal, 0, 3.31, 0);
  } else if (type === "canhbao") {
    const base = addPart(0.68, 0.12, 0.68, darkMetal, 0, 0.06, 0);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.18, 14), new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xb45309 }));
    b.position.y = 0.68;
    g.add(base, b);
  } else if (type === "hangrao") {
    const hazardMat = new THREE.MeshStandardMaterial({ map: makeHazardTexture(), roughness: 0.6 });
    addPart(2.25, 0.22, 0.22, hazardMat, 0, 0.96, 0);
    [-0.96, 0.96].forEach((x) => addPart(0.14, 1.12, 0.14, darkMetal, x, 0.56, 0));
  } else if (type === "tham") {
    addPart(2.9, 0.04, 1.88, new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.95 }), 0, 0.02, 0);
    addPart(3.04, 0.03, 2.02, new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.9 }), 0, 0.015, 0);
  } else if (type === "cotden") {
    addPart(0.52, 0.26, 0.52, darkMetal, 0, 0.13, 0);
    addPart(0.14, 2.95, 0.14, metal, 0, 1.52, 0);
    const bulb = addPart(0.38, 0.38, 0.38, new THREE.MeshBasicMaterial({ color: 0xfef08a }), 0, 3.06, 0);
    animatedMeshes.push({ mesh: bulb, type: "pulse" });
  } else if (type === "serverrack") {
    addPart(1.32, 2.45, 1.08, darkMetal, 0, 1.225, 0);
    for (let i = 0; i < 6; i++) {
      const led = addPart(0.18, 0.08, 0.05, new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x22d3ee : 0x4ade80 }), -0.36 + i * 0.14, 0.55 + i * 0.28, 0.55);
      animatedMeshes.push({ mesh: led, type: "blink", offset: i });
    }
  } else if (type === "denban") {
    addPart(0.42, 0.08, 0.42, darkMetal, 0, 0.04, 0);
    addPart(0.06, 0.56, 0.06, metal, 0, 0.31, 0);
    addPart(0.36, 0.15, 0.26, new THREE.MeshBasicMaterial({ color: 0xfde68a }), 0.05, 0.59, 0);
  } else if (type === "thungphi") {
    const drumMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, metalness: 0.45, roughness: 0.48 });
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 1.2, 18), drumMat);
    drum.position.y = 0.6;
    g.add(drum);
    addPart(1.02, 0.08, 1.02, darkMetal, 0, 0.35, 0);
    addPart(1.02, 0.08, 1.02, darkMetal, 0, 0.92, 0);
  } else if (type === "pallet") {
    addPart(1.85, 0.16, 1.44, wood, 0, 0.08, 0);
    addPart(1.56, 0.88, 1.18, new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.84 }), 0, 0.6, 0);
  } else if (type === "denthothat") {
    const sign = addPart(1.55, 0.44, 0.18, new THREE.MeshBasicMaterial({ color: 0x16a34a }), 0, 2.86, 0);
    animatedMeshes.push({ mesh: sign, type: "pulse" });
  } else if (type === "tuhoso") {
    addPart(1.3, 1.85, 0.68, metal, 0, 0.925, 0);
    [0.42, 0.88, 1.34, 1.72].forEach((y) => {
      addPart(1.16, 0.32, 0.06, darkMetal, 0, y, 0.35);
      addPart(0.28, 0.05, 0.05, new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.8 }), 0, y, 0.39);
    });
  } else if (type === "manhinhphu") {
    addPart(1.45, 0.82, 0.1, darkMetal, 0, 2.25, 0);
    addPart(1.34, 0.72, 0.04, new THREE.MeshBasicMaterial({ color: 0x0ea5e9 }), 0, 2.25, 0.05);
    addPart(0.12, 0.5, 0.12, metal, 0, 1.65, -0.02);
  } else {
    addPart(1.4, 1.0, 1.0, wood, 0, 0.5, 0);
  }

  return g;
}

function addProp(scene, _fileName, type, x, z, { w = 1.6, d = 1.0, rotY = 0, standable = false, standY = 1.15, blockWalk = true }) {
  const holder = new THREE.Group();
  scene.add(holder);

  const fb = makeDetailedProp(type);
  fb.position.set(x, 0, z);
  fb.rotation.y = rotY;
  holder.add(fb);

  if (standable) {
    elevatedProps.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, topY: standY });
  }
  if (blockWalk) {
    propColliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, blockWalk: true });
  }
}

function gridToWorld(r, c) {
  return { x: (c - COLS / 2 + 0.5) * CELL, z: (r - ROWS / 2 + 0.5) * CELL };
}

function worldToGrid(x, z) {
  return { c: Math.floor(x / CELL + COLS / 2), r: Math.floor(z / CELL + ROWS / 2) };
}

function getRoomAtGrid(r, c) {
  const gr = Math.floor(r / ROOM_R);
  const gc = Math.floor(c / ROOM_C);
  return activeRooms.find((rm) => rm.gr === gr && rm.gc === gc) || activeRooms[0];
}

function buildMaze6Rooms() {
  activeRooms = currentStage === 2 ? STAGE_2_ROOMS : STAGE_1_ROOMS;

  for (let r = 0; r < ROWS; r++) grid[r].fill(1);
  elevatedProps.length = 0;
  propColliders.length = 0;
  keys.length = 0;
  doors.length = 0;
  animatedMeshes.length = 0;

  for (const room of activeRooms) {
    const br = room.gr * ROOM_R;
    const bc = room.gc * ROOM_C;

    for (let r = br + 1; r < br + ROOM_R - 1; r++) {
      for (let c = bc + 1; c < bc + ROOM_C - 1; c++) {
        grid[r][c] = 0;
      }
    }

    if (!room.isExit) {
      if (room.id % 2 === 1) {
        grid[br + 2][bc + 4] = 1;
        grid[br + 3][bc + 4] = 1;
      } else {
        grid[br + 4][bc + 2] = 1;
        grid[br + 4][bc + 3] = 1;
      }
    }

    if (room.hasKey) {
      const kp = gridToWorld(br + 1, bc + ROOM_C - 2);
      keys.push({ roomId: room.id, collected: false, x: kp.x, z: kp.z });
    }
    if (room.isExit) {
      exitPos = gridToWorld(br + 4, bc + 4);
    }
  }

  for (let i = 0; i < activeRooms.length - 1; i++) {
    const a = activeRooms[i];
    const b = activeRooms[i + 1];
    const brA = a.gr * ROOM_R, bcA = a.gc * ROOM_C;
    const brB = b.gr * ROOM_R, bcB = b.gc * ROOM_C;

    let dr, dc, rotY = 0;
    if (b.gc === a.gc + 1) {
      dr = brA + 4; dc = bcA + ROOM_C - 1;
      grid[dr][dc] = 0; grid[dr][bcB] = 0;
      rotY = Math.PI / 2;
    } else if (b.gc === a.gc - 1) {
      dr = brA + 4; dc = bcA;
      grid[dr][dc] = 0; grid[dr][bcB + ROOM_C - 1] = 0;
      rotY = Math.PI / 2;
    } else if (b.gr === a.gr + 1) {
      dr = brA + ROOM_R - 1; dc = bcA + 4;
      grid[dr][dc] = 0; grid[brB][dc] = 0;
      rotY = 0;
    }

    const dp = gridToWorld(dr, dc);
    doors.push({ roomId: b.id, locked: b.locked, x: dp.x, z: dp.z, rotY, pivot: null, statusMat: null });
  }
}

function buildStylishRooms(scene) {
  const roomW = ROOM_C * CELL;
  const roomD = ROOM_R * CELL;
  const isHospital = currentStage === 2;
  const ceilTex = isHospital ? makeCeilingGridTexture() : null;

  for (const room of activeRooms) {
    const theme = ROOM_THEMES[room.theme] || ROOM_THEMES.lobby;
    const center = gridToWorld(room.gr * ROOM_R + ROOM_R / 2 - 0.5, room.gc * ROOM_C + ROOM_C / 2 - 0.5);

    const floorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(roomW, roomD),
      new THREE.MeshStandardMaterial({
        map: makeTileTexture(theme.floor, theme.trim, theme.accent, isHospital),
        roughness: isHospital ? 0.92 : 0.76,
      })
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(center.x, 0.01, center.z);
    scene.add(floorMesh);

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(roomW, roomD),
      new THREE.MeshStandardMaterial({
        color: isHospital ? 0xffffff : theme.ceiling,
        map: ceilTex || null,
        roughness: 0.92,
        side: THREE.DoubleSide,
      })
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(center.x, WALL_H + 0.02, center.z);
    scene.add(ceiling);

    [-roomD * 0.25, 0, roomD * 0.25].forEach((offsetZ) => {
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(roomW * 0.96, 0.24, 0.34),
        new THREE.MeshStandardMaterial({ color: theme.trim, roughness: 0.85 })
      );
      beam.position.set(center.x, WALL_H - 0.12, center.z + offsetZ);
      scene.add(beam);
    });

    const light = new THREE.PointLight(theme.light, isHospital ? 0.52 : 0.78, CELL * 7.2);
    light.position.set(center.x, WALL_H - 0.55, center.z);
    scene.add(light);

    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(roomW * 0.48, 0.06, 0.18),
      new THREE.MeshBasicMaterial({ color: isHospital ? 0x65a30d : theme.accent })
    );
    strip.position.set(center.x, WALL_H - 0.06, center.z);
    scene.add(strip);
  }

  const wallGeo = new THREE.BoxGeometry(CELL, WALL_H, CELL);
  const baseTrimGeo = new THREE.BoxGeometry(CELL * 1.03, 0.34, CELL * 1.03);
  const midBandGeo = new THREE.BoxGeometry(CELL * 1.015, 0.14, CELL * 1.015);
  const crownGeo = new THREE.BoxGeometry(CELL * 1.03, 0.22, CELL * 1.03);

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (grid[r][c] !== 1) continue;
      const room = getRoomAtGrid(r, c);
      const theme = ROOM_THEMES[room.theme] || ROOM_THEMES.lobby;
      const pos = gridToWorld(r, c);

      const wallMat = isHospital
        ? new THREE.MeshStandardMaterial({ map: makeGrimyWallTexture(theme.wall, true), roughness: 0.94 })
        : new THREE.MeshStandardMaterial({ color: theme.wall, roughness: 0.82 });

      const w = new THREE.Mesh(wallGeo, wallMat);
      w.position.set(pos.x, WALL_H / 2, pos.z);
      scene.add(w);

      const baseTrim = new THREE.Mesh(
        baseTrimGeo,
        new THREE.MeshStandardMaterial({ color: isHospital ? 0x2f4328 : theme.trim, roughness: 0.88 })
      );
      baseTrim.position.set(pos.x, 0.17, pos.z);
      scene.add(baseTrim);

      const midBand = new THREE.Mesh(
        midBandGeo,
        new THREE.MeshStandardMaterial({ color: isHospital ? 0x3b82f6 : theme.accent, roughness: 0.65 })
      );
      midBand.position.set(pos.x, 1.18, pos.z);
      scene.add(midBand);

      const crown = new THREE.Mesh(crownGeo, new THREE.MeshStandardMaterial({ color: theme.trim, roughness: 0.82 }));
      crown.position.set(pos.x, WALL_H - 0.11, pos.z);
      scene.add(crown);
    }
  }

  if (exitPos) {
    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.5, WALL_H, 18, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
    );
    beacon.position.set(exitPos.x, WALL_H / 2, exitPos.z);
    scene.add(beacon);
    animatedMeshes.push({ mesh: beacon, type: "spin" });

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.08, 10, 28),
      new THREE.MeshBasicMaterial({ color: 0x4ade80 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(exitPos.x, 0.08, exitPos.z);
    scene.add(ring);
  }
}

function populateExtraDenseFurniture6Rooms(scene) {
  for (const room of activeRooms) {
    const br = room.gr * ROOM_R;
    const bc = room.gc * ROOM_C;
    const center = gridToWorld(br + 4, bc + 4);
    const corners = [
      gridToWorld(br + 1.4, bc + 1.4),
      gridToWorld(br + 1.4, bc + 6.4),
      gridToWorld(br + 6.4, bc + 1.4),
      gridToWorld(br + 6.4, bc + 6.4),
    ];

    if (currentStage === 2) {
      addProp(scene, "hosp_pillar.glb", "hosp_pillar", corners[0].x, corners[0].z, { w: 1.0, d: 1.0 });
      addProp(scene, "hosp_pillar.glb", "hosp_pillar", corners[1].x, corners[1].z, { w: 1.0, d: 1.0 });
      addProp(scene, "hosp_pillar.glb", "hosp_pillar", corners[2].x, corners[2].z, { w: 1.0, d: 1.0 });
      addProp(scene, "hosp_pillar.glb", "hosp_pillar", corners[3].x, corners[3].z, { w: 1.0, d: 1.0 });
      addProp(scene, "hosp_monitor.glb", "hosp_monitor", center.x - 2.3, center.z - 2.1, { w: 0.9, d: 0.8, blockWalk: false });
      addProp(scene, "hosp_cabinet.glb", "hosp_cabinet", center.x + 2.4, center.z - 1.9, { w: 0.85, d: 0.65, blockWalk: false });
      addProp(scene, "thungphi.glb", "thungphi", center.x - 2.6, center.z + 2.1, { w: 0.95, d: 0.95, blockWalk: false });
      addProp(scene, "hosp_teddy.glb", "hosp_teddy", center.x + 1.1, center.z + 2.2, { w: 0.5, d: 0.5, blockWalk: false });
    } else {
      addProp(scene, "chaucay.glb", "chaucay", corners[0].x, corners[0].z, { w: 0.9, d: 0.9, blockWalk: false });
      addProp(scene, "chaucay.glb", "chaucay", corners[1].x, corners[1].z, { w: 0.9, d: 0.9, blockWalk: false });
      addProp(scene, "thungrac.glb", "thungrac", corners[2].x, corners[2].z, { w: 0.7, d: 0.7, blockWalk: false });
      addProp(scene, "thunggo.glb", "thunggo", corners[3].x, corners[3].z, { w: 1.2, d: 1.2, blockWalk: false });
      addProp(scene, "denban.glb", "denban", center.x - 1.8, center.z - 2.0, { w: 0.5, d: 0.5, blockWalk: false });
      addProp(scene, "canhbao.glb", "canhbao", center.x + 2.1, center.z - 1.8, { w: 0.75, d: 0.75, blockWalk: false });
      addProp(scene, "kesach.glb", "kesach", center.x - 2.5, center.z + 1.9, { w: 2.1, d: 0.7, rotY: Math.PI / 2, blockWalk: false });
      addProp(scene, "cotden.glb", "cotden", center.x + 2.3, center.z + 2.1, { w: 0.55, d: 0.55, blockWalk: false });
    }
  }
}

function populateFurniture6Rooms(scene) {
  for (const room of activeRooms) {
    const br = room.gr * ROOM_R;
    const bc = room.gc * ROOM_C;
    const pA = gridToWorld(br + 2, bc + 2);
    const pB = gridToWorld(br + 5, bc + 2);
    const pC = gridToWorld(br + 5, bc + 5);
    const pD = gridToWorld(br + 2, bc + 6);
    const center = gridToWorld(br + 4, bc + 4);

    addProp(scene, "den.glb", "den", center.x, center.z, { w: 1.8, d: 0.6, blockWalk: false });

    if (currentStage === 2) {
      addProp(scene, "hosp_pillar.glb", "hosp_pillar", pA.x - 1.9, pA.z - 1.5, { w: 1.05, d: 1.05 });
      addProp(scene, "hosp_pillar.glb", "hosp_pillar", pD.x + 1.4, pD.z + 1.6, { w: 1.05, d: 1.05 });

      const railZ = gridToWorld(br + 6, bc + 4).z;
      addProp(scene, "hosp_railing.glb", "hosp_railing", center.x, railZ, { w: 4.5, d: 0.3, blockWalk: false });
      addProp(scene, "hosp_railing.glb", "hosp_railing", center.x - 4.8, center.z, { w: 0.3, d: 4.5, rotY: Math.PI / 2, blockWalk: false });

      addProp(scene, "hosp_bench.glb", "hosp_bench", pB.x, pB.z, { w: 2.75, d: 0.78, standable: true, standY: 0.72 });
      addProp(scene, "hosp_bench.glb", "hosp_bench", pC.x, pC.z + 1.25, { w: 2.75, d: 0.78, rotY: Math.PI, standable: true, standY: 0.72 });
      addProp(scene, "hosp_wheelchair.glb", "hosp_wheelchair", center.x - 0.6, center.z + 0.6, { w: 0.95, d: 0.95 });
      addProp(scene, "hosp_cabinet.glb", "hosp_cabinet", pA.x + 1.4, pA.z, { w: 0.9, d: 0.7, standable: true, standY: 1.12 });
      addProp(scene, "hosp_monitor.glb", "hosp_monitor", pA.x + 2.5, pA.z + 0.2, { w: 0.95, d: 0.85 });
      addProp(scene, "dochuachay.glb", "dochuachay", pA.x + 3.1, pA.z + 0.9, { w: 1.1, d: 0.6, blockWalk: false });

      if (room.theme === "hosp_corridor" || room.theme === "hosp_triage") {
        addProp(scene, "hosp_curtain.glb", "hosp_curtain", pD.x - 1.2, pD.z + 0.4, { w: 2.6, d: 0.35, blockWalk: false });
        addProp(scene, "hosp_stretcher.glb", "hosp_stretcher", pD.x - 0.8, pD.z + 1.6, { w: 2.1, d: 1.05, standable: true, standY: 1.05 });
        addProp(scene, "hosp_teddy.glb", "hosp_teddy", pA.x + 1.4, pA.z + 0.95, { w: 0.5, d: 0.5, blockWalk: false });
        addProp(scene, "canhbao.glb", "canhbao", center.x + 1.4, center.z - 0.4, { w: 0.7, d: 0.7, blockWalk: false });
      } else if (room.theme === "hosp_ward") {
        addProp(scene, "hosp_bed.glb", "hosp_bed", pA.x, pA.z + 1.3, { w: 1.25, d: 2.2, standable: true, standY: 0.96 });
        addProp(scene, "hosp_bed.glb", "hosp_bed", pC.x, pC.z - 0.6, { w: 1.25, d: 2.2, standable: true, standY: 0.96 });
        addProp(scene, "hosp_curtain.glb", "hosp_curtain", pC.x - 1.2, pC.z - 0.6, { w: 2.5, d: 0.3, rotY: Math.PI / 2, blockWalk: false });
        addProp(scene, "hosp_teddy.glb", "hosp_teddy", pA.x, pA.z + 1.1, { w: 0.5, d: 0.5, blockWalk: false });
        addProp(scene, "xeday.glb", "xeday", pD.x, pD.z, { w: 1.1, d: 0.9, blockWalk: false });
      } else if (room.theme === "hosp_surgery") {
        addProp(scene, "hosp_stretcher.glb", "hosp_stretcher", center.x, center.z, { w: 2.15, d: 1.05, standable: true, standY: 1.08 });
        addProp(scene, "hosp_stretcher.glb", "hosp_stretcher", pA.x, pA.z + 1.5, { w: 2.15, d: 1.05, standable: true, standY: 1.08 });
        addProp(scene, "hosp_monitor.glb", "hosp_monitor", pC.x, pC.z, { w: 0.95, d: 0.85 });
        addProp(scene, "thungphi.glb", "thungphi", pD.x, pD.z, { w: 1.0, d: 1.0, standable: true, standY: 1.2 });
        addProp(scene, "hangrao.glb", "hangrao", pB.x, pB.z + 1.2, { w: 2.2, d: 0.4 });
      } else if (room.theme === "hosp_pharmacy") {
        addProp(scene, "kesat.glb", "kesat", pA.x, pA.z + 1.4, { w: 2.35, d: 0.95 });
        addProp(scene, "kesat.glb", "kesat", pC.x, pC.z - 0.8, { w: 2.35, d: 0.95 });
        addProp(scene, "pallet.glb", "pallet", pD.x, pD.z, { w: 1.85, d: 1.4, standable: true, standY: 1.04 });
        addProp(scene, "thunggo.glb", "thunggo", pB.x + 1.3, pB.z, { w: 1.35, d: 1.35, standable: true, standY: 1.24 });
        addProp(scene, "hosp_cabinet.glb", "hosp_cabinet", pC.x + 1.4, pC.z, { w: 0.9, d: 0.7, standable: true, standY: 1.12 });
      } else {
        addProp(scene, "bien.glb", "bien", exitPos.x, exitPos.z - 0.85, { w: 2.25, d: 0.4, blockWalk: false });
        addProp(scene, "denthothat.glb", "denthothat", exitPos.x, exitPos.z + 1.35, { w: 1.6, d: 0.3, blockWalk: false });
        addProp(scene, "hosp_stretcher.glb", "hosp_stretcher", exitPos.x - 2.1, exitPos.z, { w: 2.1, d: 1.0, standable: true, standY: 1.05 });
        addProp(scene, "hosp_monitor.glb", "hosp_monitor", exitPos.x + 2.1, exitPos.z - 0.4, { w: 0.95, d: 0.85 });
        addProp(scene, "hangrao.glb", "hangrao", pA.x, pA.z + 0.6, { w: 2.25, d: 0.5 });
      }
      populateExtraDenseFurniture6Rooms(scene);
      return;
    }

    if (room.theme === "lobby") {
      addProp(scene, "tham.glb", "tham", center.x, center.z + 1.2, { w: 2.9, d: 1.9, blockWalk: false });
      addProp(scene, "banletan.glb", "banletan", pA.x, pA.z, { w: 2.9, d: 1.2, standable: true, standY: 1.24 });
      addProp(scene, "tuhoso.glb", "tuhoso", pA.x - 1.5, pA.z - 0.9, { w: 1.3, d: 0.7 });
      addProp(scene, "ghecho.glb", "ghecho", pB.x, pB.z, { w: 2.3, d: 0.8, standable: true, standY: 0.72 });
      addProp(scene, "ghecho.glb", "ghecho", pB.x, pB.z + 1.35, { w: 2.3, d: 0.8, standable: true, standY: 0.72 });
      addProp(scene, "chaucay.glb", "chaucay", pC.x, pC.z, { w: 1.0, d: 1.0 });
      addProp(scene, "chaucay.glb", "chaucay", pB.x + 1.4, pB.z + 0.9, { w: 0.9, d: 0.9 });
      addProp(scene, "cotden.glb", "cotden", pD.x - 1.2, pD.z, { w: 0.6, d: 0.6 });
      addProp(scene, "thungrac.glb", "thungrac", pD.x, pD.z, { w: 0.7, d: 0.7, blockWalk: false });
      addProp(scene, "dongho.glb", "dongho", center.x, br + 1.2, { w: 0.9, d: 0.25, blockWalk: false });
      addProp(scene, "canhbao.glb", "canhbao", center.x - 1.6, center.z + 0.4, { w: 0.8, d: 0.8, blockWalk: false });
    } else if (room.theme === "classroom") {
      addProp(scene, "banco.glb", "banco", pA.x, pA.z, { w: 2.3, d: 1.1, standable: true, standY: 1.16 });
      addProp(scene, "gheco.glb", "gheco", pA.x, pA.z + 1.3, { w: 0.9, d: 0.9, standable: true, standY: 0.62 });
      addProp(scene, "banghehs.glb", "banghehs", pB.x, pB.z, { w: 1.9, d: 1.3, standable: true, standY: 1.04 });
      addProp(scene, "banghehs.glb", "banghehs", pC.x, pC.z, { w: 1.9, d: 1.3, standable: true, standY: 1.04 });
      addProp(scene, "banghehs.glb", "banghehs", pC.x, pC.z - 1.4, { w: 1.9, d: 1.3, standable: true, standY: 1.04 });
      addProp(scene, "kesach.glb", "kesach", pD.x, pD.z, { w: 2.1, d: 0.8 });
      addProp(scene, "tuhoso.glb", "tuhoso", pB.x - 1.4, pB.z, { w: 1.2, d: 0.7 });
      addProp(scene, "bangden.glb", "bangden", center.x, br + 1.2, { w: 3.5, d: 0.25, blockWalk: false });
      addProp(scene, "dongho.glb", "dongho", pD.x, pD.z - 1.2, { w: 0.8, d: 0.25, blockWalk: false });
      addProp(scene, "thungrac.glb", "thungrac", pC.x + 1.5, pC.z, { w: 0.7, d: 0.7, blockWalk: false });
      addProp(scene, "chaucay.glb", "chaucay", pA.x - 1.3, pA.z - 0.5, { w: 0.9, d: 0.9 });
    } else if (room.theme === "lab") {
      addProp(scene, "banghemaytinh.glb", "banghemaytinh", pA.x, pA.z, { w: 2.2, d: 1.5, standable: true, standY: 1.18 });
      addProp(scene, "banghemaytinh.glb", "banghemaytinh", pB.x, pB.z, { w: 2.2, d: 1.5, standable: true, standY: 1.18 });
      addProp(scene, "banghemaytinh.glb", "banghemaytinh", pC.x, pC.z, { w: 2.2, d: 1.5, standable: true, standY: 1.18 });
      addProp(scene, "serverrack.glb", "serverrack", pD.x, pD.z, { w: 1.3, d: 1.05 });
      addProp(scene, "serverrack.glb", "serverrack", pD.x, pD.z + 1.45, { w: 1.3, d: 1.05 });
      addProp(scene, "serverrack.glb", "serverrack", pD.x - 1.45, pD.z + 1.45, { w: 1.3, d: 1.05 });
      addProp(scene, "manhinhphu.glb", "manhinhphu", center.x, br + 1.25, { w: 1.5, d: 0.25, blockWalk: false });
      addProp(scene, "ghecho.glb", "ghecho", pD.x - 1.5, pD.z, { w: 2.0, d: 0.8, standable: true, standY: 0.72 });
      addProp(scene, "thungrac.glb", "thungrac", pA.x + 1.5, pA.z, { w: 0.7, d: 0.7, blockWalk: false });
      addProp(scene, "xeday.glb", "xeday", pC.x + 1.4, pC.z - 0.6, { w: 1.1, d: 0.9, blockWalk: false });
    } else if (room.theme === "library") {
      addProp(scene, "kesach.glb", "kesach", pA.x, pA.z, { w: 2.4, d: 0.9 });
      addProp(scene, "kesach.glb", "kesach", pA.x + 2.5, pA.z, { w: 2.4, d: 0.9, rotY: Math.PI });
      addProp(scene, "kesach.glb", "kesach", pA.x, pA.z + 1.65, { w: 2.4, d: 0.9 });
      addProp(scene, "kesach.glb", "kesach", pA.x + 2.5, pA.z + 1.65, { w: 2.4, d: 0.9, rotY: Math.PI });
      addProp(scene, "kesach.glb", "kesach", pC.x, pC.z, { w: 2.4, d: 0.9, rotY: Math.PI / 2 });
      addProp(scene, "kesach.glb", "kesach", pC.x + 1.35, pC.z, { w: 2.4, d: 0.9, rotY: -Math.PI / 2 });
      addProp(scene, "kesach.glb", "kesach", pD.x, pD.z, { w: 2.4, d: 0.9 });
      addProp(scene, "banthuvien.glb", "banthuvien", pB.x, pB.z, { w: 2.65, d: 1.3, standable: true, standY: 1.18 });
      addProp(scene, "denban.glb", "denban", pB.x, pB.z, { w: 0.5, d: 0.5, blockWalk: false });
      addProp(scene, "ghebac.glb", "ghebac", pB.x - 1.3, pB.z + 0.6, { w: 1.1, d: 1.0, standable: true, standY: 0.9 });
      addProp(scene, "chaucay.glb", "chaucay", pD.x - 1.5, pD.z, { w: 1.0, d: 1.0 });
      addProp(scene, "xeday.glb", "xeday", pB.x + 1.4, pB.z - 0.6, { w: 1.1, d: 0.9, blockWalk: false });
      addProp(scene, "thungrac.glb", "thungrac", pB.x + 1.7, pB.z + 0.8, { w: 0.7, d: 0.7, blockWalk: false });
    } else if (room.theme === "storage") {
      addProp(scene, "kesat.glb", "kesat", pA.x, pA.z, { w: 2.4, d: 1.0 });
      addProp(scene, "kesat.glb", "kesat", pA.x, pA.z + 1.5, { w: 2.4, d: 1.0 });
      addProp(scene, "pallet.glb", "pallet", pA.x + 1.8, pA.z, { w: 1.85, d: 1.4, standable: true, standY: 1.04 });
      addProp(scene, "thunggo.glb", "thunggo", pB.x, pB.z, { w: 1.4, d: 1.4, standable: true, standY: 1.26 });
      addProp(scene, "thungphi.glb", "thungphi", pB.x + 1.3, pB.z, { w: 1.0, d: 1.0, standable: true, standY: 1.2 });
      addProp(scene, "thungphi.glb", "thungphi", pC.x + 1.3, pC.z - 0.8, { w: 1.0, d: 1.0, standable: true, standY: 1.2 });
      addProp(scene, "thang.glb", "thang", pC.x, pC.z, { w: 1.2, d: 1.2, standable: true, standY: 1.56 });
      addProp(scene, "xeday.glb", "xeday", pD.x, pD.z, { w: 1.2, d: 1.0, blockWalk: false });
      addProp(scene, "dochuachay.glb", "dochuachay", center.x + 1.7, center.z, { w: 1.2, d: 0.6, blockWalk: false });
      addProp(scene, "canhbao.glb", "canhbao", pC.x - 1.2, pC.z + 0.6, { w: 0.8, d: 0.8, blockWalk: false });
    } else if (room.theme === "exit") {
      addProp(scene, "bien.glb", "bien", exitPos.x, exitPos.z - 0.85, { w: 2.25, d: 0.4, blockWalk: false });
      addProp(scene, "denthothat.glb", "denthothat", exitPos.x, exitPos.z + 1.35, { w: 1.6, d: 0.3, blockWalk: false });
      addProp(scene, "cotden.glb", "cotden", exitPos.x - 1.85, exitPos.z - 0.35, { w: 0.6, d: 0.6 });
      addProp(scene, "cotden.glb", "cotden", exitPos.x + 1.85, exitPos.z - 0.35, { w: 0.6, d: 0.6 });
      addProp(scene, "dochuachay.glb", "dochuachay", exitPos.x - 1.85, exitPos.z + 0.95, { w: 1.2, d: 0.6, blockWalk: false });
      addProp(scene, "hangrao.glb", "hangrao", pA.x, pA.z + 0.6, { w: 2.25, d: 0.5 });
      addProp(scene, "canhbao.glb", "canhbao", pA.x + 1.35, pA.z - 0.4, { w: 0.8, d: 0.8, blockWalk: false });
      addProp(scene, "xeday.glb", "xeday", pD.x, pD.z - 0.5, { w: 1.2, d: 1.0, blockWalk: false });
      addProp(scene, "thungphi.glb", "thungphi", pC.x, pC.z, { w: 1.0, d: 1.0, standable: true, standY: 1.2 });
    }
  }
  populateExtraDenseFurniture6Rooms(scene);
}

function buildSealedDoorFrame(d, theme) {
  const frame = new THREE.Group();
  frame.position.set(d.x, 0, d.z);
  frame.rotation.y = d.rotY;

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.55, roughness: 0.4 });
  const sealMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.9 });
  const fillerMat = new THREE.MeshStandardMaterial({ color: theme.wall, roughness: 0.82 });
  const trimMat = new THREE.MeshStandardMaterial({ color: theme.trim, roughness: 0.6 });
  const handleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.22 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8, emissive: 0x0369a1, emissiveIntensity: 0.35,
    transparent: true, opacity: 0.55, roughness: 0.15,
  });
  const statusMat = new THREE.MeshBasicMaterial({ color: d.locked ? 0xef4444 : 0x22c55e });

  const openW = 2.52;
  const openH = 3.36;

  const sideFillW = (CELL - openW) / 2 + 0.18;
  [-1, 1].forEach((side) => {
    const filler = new THREE.Mesh(new THREE.BoxGeometry(sideFillW, WALL_H, CELL * 1.02), fillerMat);
    filler.position.set(side * (openW / 2 + sideFillW / 2 - 0.08), WALL_H / 2, 0);
    frame.add(filler);

    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.18, openH + 0.14, 0.72), frameMat);
    jamb.position.set(side * (openW / 2 + 0.05), (openH + 0.14) / 2, 0);
    frame.add(jamb);

    const seal = new THREE.Mesh(new THREE.BoxGeometry(0.06, openH + 0.02, 0.34), sealMat);
    seal.position.set(side * (openW / 2 - 0.01), openH / 2, 0);
    frame.add(seal);
  });

  const headerH = WALL_H - openH + 0.08;
  const header = new THREE.Mesh(new THREE.BoxGeometry(CELL * 1.04, headerH, CELL * 1.02), fillerMat);
  header.position.set(0, openH + headerH / 2 - 0.04, 0);
  frame.add(header);

  const lintel = new THREE.Mesh(new THREE.BoxGeometry(openW + 0.36, 0.2, 0.76), frameMat);
  lintel.position.set(0, openH + 0.06, 0);
  frame.add(lintel);

  const topSeal = new THREE.Mesh(new THREE.BoxGeometry(openW + 0.04, 0.06, 0.34), sealMat);
  topSeal.position.set(0, openH - 0.02, 0);
  frame.add(topSeal);

  const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.14, 0.82), statusMat);
  beacon.position.set(0, openH + 0.2, 0);
  frame.add(beacon);

  const threshold = new THREE.Mesh(new THREE.BoxGeometry(openW + 0.26, 0.06, 0.74), frameMat);
  threshold.position.set(0, 0.03, 0);
  frame.add(threshold);

  const pivot = new THREE.Group();
  pivot.position.set(-openW / 2, 0, 0);
  frame.add(pivot);

  const leafW = openW + 0.02;
  const leafH = openH;
  const leaf = new THREE.Mesh(
    new THREE.BoxGeometry(leafW, leafH, 0.28),
    new THREE.MeshStandardMaterial({ color: currentStage === 2 ? 0x5c3c24 : 0x475569, metalness: 0.35, roughness: 0.7 })
  );
  leaf.position.set(leafW / 2 - 0.01, leafH / 2, 0);
  pivot.add(leaf);

  [-0.15, 0.15].forEach((zOff) => {
    const outerPanel = new THREE.Mesh(new THREE.BoxGeometry(leafW - 0.34, leafH - 0.4, 0.04), trimMat);
    outerPanel.position.set(leafW / 2 - 0.01, leafH / 2, zOff);
    pivot.add(outerPanel);

    const upperFrame = new THREE.Mesh(new THREE.BoxGeometry(leafW - 0.62, 1.2, 0.05), frameMat);
    upperFrame.position.set(leafW / 2 - 0.01, 2.28, zOff);
    pivot.add(upperFrame);

    const windowPane = new THREE.Mesh(new THREE.BoxGeometry(leafW - 0.92, 0.88, 0.06), glassMat);
    windowPane.position.set(leafW / 2 - 0.01, 2.28, zOff);
    pivot.add(windowPane);

    const lowerPanel = new THREE.Mesh(new THREE.BoxGeometry(leafW - 0.62, 1.0, 0.05), frameMat);
    lowerPanel.position.set(leafW / 2 - 0.01, 0.92, zOff);
    pivot.add(lowerPanel);
  });

  [0.55, 1.65, 2.75].forEach((y) => {
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 10), handleMat);
    hinge.position.set(0.02, y, 0.16);
    pivot.add(hinge);
  });

  [-0.2, 0.2].forEach((zOff) => {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.46, 0.05), frameMat);
    plate.position.set(leafW - 0.3, 1.48, zOff);
    pivot.add(plate);

    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.07, 0.08), handleMat);
    handle.position.set(leafW - 0.38, 1.54, zOff + (zOff > 0 ? 0.05 : -0.05));
    pivot.add(handle);
  });

  d.pivot = pivot;
  d.statusMat = statusMat;
  applyDoorVisualState(d);
  return frame;
}

function applyDoorVisualState(d) {
  if (!d.pivot) return;
  d.pivot.rotation.y = d.locked ? 0 : Math.PI * 0.52;
  if (d.statusMat) d.statusMat.color.setHex(d.locked ? 0xef4444 : 0x22c55e);
}

// =====================================================================
// Scene, Pointer Lock, Orientation, Mobile Controls, Previews & Loop
// =====================================================================
let scene, camera, renderer, monsterMesh, milkWaveMesh;
let gameRunning = false;
let introPreviewActive = false;
let pointerLocked = false;
let lastTime = performance.now();
let animClock = 0;
let dismissRotateHint = false;
let previewResizeFn = null;
let stagePreviewResizeFn = null;
let introPreviewTimer = null;
let introPreviewCleanup = null;

const minimapCanvas = document.getElementById("minimap-canvas");
const minimapCtx = minimapCanvas ? minimapCanvas.getContext("2d") : null;
const hpBarFill = document.getElementById("hp-bar-fill");
const hpEl = document.getElementById("hp-val");
const keysEl = document.getElementById("keys-val");

const texLoader = new THREE.TextureLoader();
const hienTex = texLoader.load("hien.png", () => {
  cachedMonsterContourGeometry = null;
});

const player = {
  x: 0, y: PLAYER_EYE_H, z: 0, vy: 0, yaw: 0, pitch: 0,
  hp: 100, keysCount: 0, grounded: true,
  baseSpeed: 5.5, sprintSpeed: 8.9,
};

const monster = {
  x: 0, y: 1.6, z: 0,
  speed: 6.25,
  skillTimer: MILK_COOLDOWN,
  milkActiveTimer: 0,
  milkTickTimer: 0,
};

const input = {};
let isDragging = false;
let prevX = 0;

const touchState = {
  moveX: 0, moveY: 0, sprintToggle: false, openPulse: 0,
  joyId: null, lookId: null, lastLookX: 0, lastLookY: 0,
};

const rotateHintEl = document.getElementById("rotate-hint");
const canvasEl = () => renderer && renderer.domElement;

function isTouchDevice() {
  return window.matchMedia("(hover: none) and (pointer: coarse)").matches;
}

function isPortrait() {
  return window.innerHeight > window.innerWidth * 1.05;
}

function isPointerLockSupported() {
  const el = canvasEl();
  return Boolean(el && el.requestPointerLock && !isTouchDevice());
}

function requestGamePointerLock() {
  if (!gameRunning || !isPointerLockSupported()) return;
  try { canvasEl().requestPointerLock(); } catch (_) {}
}

function releaseGamePointerLock() {
  try {
    if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
  } catch (_) {}
}

function syncCrosshair() {
  const ch = document.getElementById("crosshair");
  if (!ch) return;
  ch.classList.toggle("hidden", !(gameRunning && pointerLocked));
}

document.addEventListener("pointerlockchange", () => {
  pointerLocked = Boolean(document.pointerLockElement && document.pointerLockElement === canvasEl());
  syncCrosshair();
});

document.addEventListener("pointerlockerror", () => {
  pointerLocked = false;
  syncCrosshair();
});

async function requestLandscapeLock() {
  try {
    if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
      await document.documentElement.requestFullscreen().catch(() => {});
    }
    if (screen.orientation && screen.orientation.lock) {
      await screen.orientation.lock("landscape").catch(() => {});
    }
  } catch (_) {}
}

function syncRotateHint() {
  if (!rotateHintEl) return;
  if (gameRunning && isTouchDevice() && isPortrait() && !dismissRotateHint) {
    rotateHintEl.classList.remove("hidden");
  } else {
    rotateHintEl.classList.add("hidden");
  }
}

function resetMobileInputs() {
  touchState.moveX = 0; touchState.moveY = 0; touchState.joyId = null; touchState.lookId = null; touchState.openPulse = 0;
  input["Space"] = false; input["KeyF"] = false;
  const knob = document.getElementById("joy-knob");
  if (knob) knob.style.transform = "translate(-50%, -50%)";
}

function initMobileControls() {
  const joyZone = document.getElementById("joy-zone");
  const joyKnob = document.getElementById("joy-knob");
  const btnSprint = document.getElementById("btn-sprint");
  const btnJump = document.getElementById("btn-jump");
  const btnOpen = document.getElementById("btn-open");
  if (!joyZone) return;

  const maxR = 36;
  const isUiControl = (target) =>
    Boolean(target && target.closest("#joy-zone, .mobile-actions, .hp-bar-wrap, .hud-audio-wrap, #mc-inventory, .toast, #rotate-hint"));

  const updateJoystick = (touch) => {
    const rect = joyZone.getBoundingClientRect();
    let dx = touch.clientX - (rect.left + rect.width / 2);
    let dy = touch.clientY - (rect.top + rect.height / 2);
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
    joyKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    touchState.moveX = dx / maxR;
    touchState.moveY = dy / maxR;
  };

  joyZone.addEventListener("touchstart", (e) => {
    if (!gameRunning || !isTouchDevice()) return;
    e.preventDefault();
    const t = e.changedTouches[0];
    touchState.joyId = t.identifier;
    updateJoystick(t);
  }, { passive: false });

  joyZone.addEventListener("touchmove", (e) => {
    if (!gameRunning || !isTouchDevice() || touchState.joyId === null) return;
    e.preventDefault();
    const t = Array.from(e.changedTouches).find((x) => x.identifier === touchState.joyId);
    if (t) updateJoystick(t);
  }, { passive: false });

  const endJoy = (e) => {
    if (!Array.from(e.changedTouches).some((x) => x.identifier === touchState.joyId)) return;
    touchState.joyId = null; touchState.moveX = 0; touchState.moveY = 0;
    joyKnob.style.transform = "translate(-50%, -50%)";
  };
  joyZone.addEventListener("touchend", endJoy);
  joyZone.addEventListener("touchcancel", endJoy);

  window.addEventListener("touchstart", (e) => {
    if (!gameRunning || !isTouchDevice() || touchState.lookId !== null) return;
    for (const t of Array.from(e.changedTouches)) {
      if (t.identifier === touchState.joyId || isUiControl(t.target)) continue;
      touchState.lookId = t.identifier; touchState.lastLookX = t.clientX; touchState.lastLookY = t.clientY;
      break;
    }
  }, { passive: true });

  window.addEventListener("touchmove", (e) => {
    if (!gameRunning || !isTouchDevice() || touchState.lookId === null) return;
    const t = Array.from(e.changedTouches).find((x) => x.identifier === touchState.lookId);
    if (!t) return;
    player.yaw -= (t.clientX - touchState.lastLookX) * 0.008;
    player.pitch = Math.max(-1.05, Math.min(1.05, player.pitch - (t.clientY - touchState.lastLookY) * 0.006));
    touchState.lastLookX = t.clientX; touchState.lastLookY = t.clientY;
  }, { passive: true });

  const endLook = (e) => {
    if (Array.from(e.changedTouches).some((x) => x.identifier === touchState.lookId)) touchState.lookId = null;
  };
  window.addEventListener("touchend", endLook);
  window.addEventListener("touchcancel", endLook);

  btnSprint?.addEventListener("click", () => {
    touchState.sprintToggle = !touchState.sprintToggle;
    btnSprint.classList.toggle("active", touchState.sprintToggle);
  });
  btnJump?.addEventListener("touchstart", (e) => { e.preventDefault(); input["Space"] = true; }, { passive: false });
  btnJump?.addEventListener("touchend", () => { input["Space"] = false; });
  btnJump?.addEventListener("touchcancel", () => { input["Space"] = false; });
  btnOpen?.addEventListener("touchstart", (e) => { e.preventDefault(); touchState.openPulse = 0.35; input["KeyF"] = true; }, { passive: false });
  btnOpen?.addEventListener("touchend", () => { input["KeyF"] = false; });
}

const menuScreen = document.getElementById("menu-screen");
const endScreen = document.getElementById("end-screen");
const hud = document.getElementById("hud");
const milkAlert = document.getElementById("milk-alert");
const toastEl = document.getElementById("toast");
const introOverlay = document.getElementById("intro-preview-overlay");

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove("hidden");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toastEl.classList.add("hidden"), 2400);
}

function buildMiniRoomPreviewScene(containerEl, stageNum, includeMonster = true) {
  if (!containerEl) return null;
  containerEl.innerHTML = "";
  const w0 = containerEl.clientWidth || 480;
  const h0 = containerEl.clientHeight || 200;

  const pScene = new THREE.Scene();
  const isHosp = stageNum === 2;
  const theme = isHosp ? ROOM_THEMES.hosp_ward : ROOM_THEMES.classroom;
  pScene.background = new THREE.Color(isHosp ? 0x0b120e : 0x0a1322);

  const pCam = new THREE.PerspectiveCamera(48, w0 / h0, 0.1, 80);
  pCam.position.set(0, 5.2, 8.2);
  pCam.lookAt(0, 0.8, 0);

  const pRen = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  pRen.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  pRen.setSize(w0, h0);
  containerEl.appendChild(pRen.domElement);

  pScene.add(new THREE.AmbientLight(0xffffff, 0.95));
  const dl = new THREE.DirectionalLight(0xffffff, 0.9);
  dl.position.set(6, 10, 8);
  pScene.add(dl);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(9.6, 9.6),
    new THREE.MeshStandardMaterial({ color: theme.floor, roughness: 0.85 })
  );
  floor.rotation.x = -Math.PI / 2;
  pScene.add(floor);

  const wallMat = new THREE.MeshStandardMaterial({ color: theme.wall, roughness: 0.82 });
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(9.6, 3.6, 0.4), wallMat);
  backWall.position.set(0, 1.8, -4.6);
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.6, 9.6), wallMat);
  leftWall.position.set(-4.6, 1.8, 0);
  pScene.add(backWall, leftWall);

  const propA = makeDetailedProp(isHosp ? "hosp_bed" : "banco");
  propA.position.set(-2.2, 0, -1.0);
  pScene.add(propA);

  const propB = makeDetailedProp(isHosp ? "hosp_monitor" : "kesach");
  propB.position.set(2.4, 0, -1.6);
  pScene.add(propB);

  const propC = makeDetailedProp(isHosp ? "hosp_wheelchair" : "chaucay");
  propC.position.set(2.1, 0, 1.8);
  pScene.add(propC);

  let monsterObj = null;
  if (includeMonster) {
    monsterObj = createCutoutMonster3D(hienTex, 1.15, 1.15, 1.0);
    monsterObj.position.set(0.1, 1.55, 0.6);
    pScene.add(monsterObj);
  }

  let disposed = false;
  let rafId = 0;
  const tick = () => {
    if (disposed) return;
    rafId = requestAnimationFrame(tick);
    const t = performance.now() * 0.0012;
    pCam.position.x = Math.sin(t) * 6.8;
    pCam.position.z = Math.cos(t) * 6.8;
    pCam.lookAt(0, 1.0, 0);
    if (monsterObj) {
      monsterObj.lookAt(pCam.position.x, 1.55, pCam.position.z);
      monsterObj.position.y = 1.55 + Math.sin(t * 2.4) * 0.14;
    }
    pRen.render(pScene, pCam);
  };
  tick();

  return {
    resize: () => {
      if (disposed) return;
      const nw = containerEl.clientWidth;
      const nh = containerEl.clientHeight;
      if (!nw || !nh) return;
      pCam.aspect = nw / nh;
      pCam.updateProjectionMatrix();
      pRen.setSize(nw, nh);
    },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      pRen.dispose();
    },
  };
}

function refreshStageRoomPreview() {
  if (stagePreviewCleanup) {
    stagePreviewCleanup();
    stagePreviewCleanup = null;
  }
  const wrap = document.getElementById("stage-room-preview");
  const label = document.getElementById("room-preview-label");
  if (label) {
    label.textContent = currentStage === 2
      ? "Preview Căn Phòng Màn 2 (Bệnh Viện) + Quái"
      : "Preview Căn Phòng Màn 1 (Trường Học) + Quái";
  }
  const ctrl = buildMiniRoomPreviewScene(wrap, currentStage, true);
  if (ctrl) {
    stagePreviewResizeFn = ctrl.resize;
    stagePreviewCleanup = ctrl.dispose;
  }
}

let stagePreviewCleanup = null;

function syncStagePickerUI() {
  document.querySelectorAll(".stage-btn").forEach((b) => {
    b.classList.toggle("active", Number(b.dataset.stage) === currentStage);
  });
  const playBtn = document.getElementById("btn-play");
  const descEl = document.getElementById("stage-desc");
  if (currentStage === 2) {
    if (playBtn) playBtn.textContent = "Bắt Đầu MÀN 2";
    if (descEl) {
      descEl.textContent = "Bệnh viện bỏ hoang rêu bám, có phòng mở sẵn và phòng khóa. Thu thập chìa khóa mở cửa cuối để chiến thắng!";
    }
  } else {
    if (playBtn) playBtn.textContent = "Bắt Đầu MÀN 1";
    if (descEl) {
      descEl.textContent = "Tìm chìa khóa mở cửa, né làn sóng sữa bằng cách nhảy lên bàn/tủ/bậc và đi tới Lối Thoát.";
    }
  }
  refreshStageRoomPreview();
}

document.querySelectorAll(".stage-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    currentStage = Number(btn.dataset.stage) === 2 ? 2 : 1;
    syncStagePickerUI();
  });
});

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-content").forEach((c) => c.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
    if (btn.dataset.tab === "monster" && previewResizeFn) setTimeout(previewResizeFn, 30);
    if (btn.dataset.tab === "play" && stagePreviewResizeFn) setTimeout(stagePreviewResizeFn, 30);
  });
});

document.getElementById("btn-audio-toggle")?.addEventListener("click", () => {
  audioMuted = !audioMuted;
  syncMuteState();
  updateChaseAndMilkAudio();
});

function initMonsterPreview() {
  const wrap = document.getElementById("monster-3d-preview");
  if (!wrap) return;

  const pScene = new THREE.Scene();
  const w0 = wrap.clientWidth || 480;
  const h0 = wrap.clientHeight || 270;

  const pCam = new THREE.PerspectiveCamera(42, w0 / h0, 0.1, 50);
  pCam.position.set(0, 0.25, 4.6);

  const pRen = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  pRen.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  pRen.setSize(w0, h0);
  wrap.innerHTML = "";
  wrap.appendChild(pRen.domElement);

  pScene.add(new THREE.AmbientLight(0xffffff, 1.0));
  const keyLight = new THREE.DirectionalLight(0xe0f2fe, 1.15);
  keyLight.position.set(3, 4, 5);
  pScene.add(keyLight);

  const rimLight = new THREE.PointLight(0x38bdf8, 0.9, 12);
  rimLight.position.set(-2.5, 1.5, -2.5);
  pScene.add(rimLight);

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.28, 0.18, 32),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.35 })
  );
  base.position.y = -1.38;
  pScene.add(base);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.16, 0.04, 12, 40),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -1.28;
  pScene.add(ring);

  const cutoutMonster = createCutoutMonster3D(hienTex, 1.12, 1.12, 1.0);
  pScene.add(cutoutMonster);

  previewResizeFn = () => {
    const w = wrap.clientWidth;
    const h = wrap.clientHeight;
    if (!w || !h) return;
    pCam.aspect = w / h;
    pCam.updateProjectionMatrix();
    pRen.setSize(w, h);
  };

  (function loop() {
    requestAnimationFrame(loop);
    cutoutMonster.rotation.y += 0.018;
    cutoutMonster.position.y = Math.sin(performance.now() * 0.003) * 0.08;
    pRen.render(pScene, pCam);
  })();
}

function initGameScene() {
  buildMaze6Rooms();

  scene = new THREE.Scene();
  const isHospital = currentStage === 2;
  const bgHex = isHospital ? 0x0c120e : 0x0b101b;
  scene.background = new THREE.Color(bgHex);
  scene.fog = new THREE.FogExp2(bgHex, isHospital ? 0.036 : 0.02);

  camera = new THREE.PerspectiveCamera(75, window.innerWidth / Math.max(1, window.innerHeight), 0.1, 220);
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  const container = document.getElementById("game-container");
  container.innerHTML = "";
  container.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(isHospital ? 0xd9e4d2 : 0xffffff, isHospital ? 0.52 : 0.68));
  const dir = new THREE.DirectionalLight(isHospital ? 0xb7d1b0 : 0xf8fafc, isHospital ? 0.58 : 0.72);
  dir.position.set(30, 50, 30);
  scene.add(dir);

  buildStylishRooms(scene);
  populateFurniture6Rooms(scene);

  for (const k of keys) {
    const holder = new THREE.Group();
    holder.position.set(k.x, 1.25, k.z);
    holder.add(makeKey3D());
    scene.add(holder);
    k.holder = holder;
  }

  for (const d of doors) {
    const g = worldToGrid(d.x, d.z);
    const room = getRoomAtGrid(g.r, g.c);
    const theme = ROOM_THEMES[room.theme] || ROOM_THEMES.lobby;
    scene.add(buildSealedDoorFrame(d, theme));
  }

  // Quái vật 3D đục theo ảnh hien.png (không còn hình chữ nhật)
  monsterMesh = createCutoutMonster3D(hienTex, 1.35, 1.35, 1.0);
  scene.add(monsterMesh);

  milkWaveMesh = new THREE.Mesh(
    new THREE.BoxGeometry(COLS * CELL, 1.0, ROWS * CELL),
    new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.72 })
  );
  milkWaveMesh.position.set(0, -5, 0);
  scene.add(milkWaveMesh);

  const sp = gridToWorld(4, 2);
  player.x = sp.x; player.z = sp.z; player.y = PLAYER_EYE_H; player.vy = 0; player.pitch = 0;
  player.hp = 100; player.keysCount = 0;

  const mp = gridToWorld(6, 6);
  monster.x = mp.x; monster.z = mp.z; monster.y = 1.6;
  monster.speed = isHospital ? 6.55 : 6.25;
  monster.skillTimer = MILK_COOLDOWN; monster.milkActiveTimer = 0;

  updateHud();
}

function getPropHeightAt(x, z) {
  let h = 0;
  for (const p of elevatedProps) {
    if (x >= p.minX - 0.52 && x <= p.maxX + 0.52 && z >= p.minZ - 0.52 && z <= p.maxZ + 0.52) {
      if (p.topY > h) h = p.topY;
    }
  }
  return h;
}

function isBlocked(x, z, footY = 0) {
  const g = worldToGrid(x, z);
  if (g.r < 0 || g.c < 0 || g.r >= ROWS || g.c >= COLS) return true;
  if (grid[g.r][g.c] === 1) return true;
  for (const d of doors) {
    if (d.locked && Math.hypot(x - d.x, z - d.z) < 1.8) return true;
  }
  for (const p of propColliders) {
    if (!p.blockWalk) continue;
    if (x >= p.minX - 0.35 && x <= p.maxX + 0.35 && z >= p.minZ - 0.35 && z <= p.maxZ + 0.35) {
      const elev = elevatedProps.find((e) => e.minX === p.minX && e.maxX === p.maxX && e.minZ === p.minZ && e.maxZ === p.maxZ);
      if (elev && footY >= elev.topY - 0.28) continue;
      return true;
    }
  }
  return false;
}

function moveWithSlide(entity, dx, dz, footY = 0) {
  if (!isBlocked(entity.x + dx, entity.z, footY)) entity.x += dx;
  if (!isBlocked(entity.x, entity.z + dz, footY)) entity.z += dz;
}

function triggerMilkSkill() {
  milkAlert.classList.remove("hidden");
  milkAlert.style.animation = "none";
  void milkAlert.offsetWidth;
  milkAlert.style.animation = "milkPopFade 1s ease-out forwards";
  setTimeout(() => milkAlert.classList.add("hidden"), 1000);
  monster.milkActiveTimer = 5.0;
  monster.milkTickTimer = 0;
  updateChaseAndMilkAudio();
  showToast("PHUN SỮA! Nhảy lên bàn/tủ/băng ca ngay!");
}

function drawMinimap() {
  if (!minimapCtx || !minimapCanvas || !gameRunning) return;
  const w = minimapCanvas.width;
  const h = minimapCanvas.height;
  const cellW = w / COLS;
  const cellH = h / ROWS;

  minimapCtx.clearRect(0, 0, w, h);
  minimapCtx.fillStyle = "#071018";
  minimapCtx.fillRect(0, 0, w, h);

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (grid[r][c] === 0) {
        minimapCtx.fillStyle = currentStage === 2 ? "rgba(132, 204, 22, 0.22)" : "rgba(148, 163, 184, 0.24)";
        minimapCtx.fillRect(c * cellW, r * cellH, cellW + 0.3, cellH + 0.3);
      }
    }
  }

  const toMap = (wx, wz) => ({
    x: (wx / CELL + COLS / 2) * cellW,
    y: (wz / CELL + ROWS / 2) * cellH,
  });

  for (const d of doors) {
    const p = toMap(d.x, d.z);
    minimapCtx.fillStyle = d.locked ? "#ef4444" : "#22c55e";
    minimapCtx.fillRect(p.x - 2, p.y - 2, 4, 4);
  }
  for (const k of keys) {
    if (k.collected) continue;
    const p = toMap(k.x, k.z);
    minimapCtx.fillStyle = "#facc15";
    minimapCtx.beginPath();
    minimapCtx.arc(p.x, p.y, 2.3, 0, Math.PI * 2);
    minimapCtx.fill();
  }
  if (exitPos) {
    const p = toMap(exitPos.x, exitPos.z);
    minimapCtx.strokeStyle = "#4ade80";
    minimapCtx.lineWidth = 1.5;
    minimapCtx.beginPath();
    minimapCtx.arc(p.x, p.y, 3.6, 0, Math.PI * 2);
    minimapCtx.stroke();
  }

  const mp = toMap(monster.x, monster.z);
  minimapCtx.fillStyle = "#f43f5e";
  minimapCtx.beginPath();
  minimapCtx.arc(mp.x, mp.y, 3.2, 0, Math.PI * 2);
  minimapCtx.fill();

  const pp = toMap(player.x, player.z);
  minimapCtx.save();
  minimapCtx.translate(pp.x, pp.y);
  minimapCtx.rotate(-player.yaw);
  minimapCtx.fillStyle = "#38bdf8";
  minimapCtx.beginPath();
  minimapCtx.moveTo(0, -4.5);
  minimapCtx.lineTo(3.3, 3.5);
  minimapCtx.lineTo(-3.3, 3.5);
  minimapCtx.closePath();
  minimapCtx.fill();
  minimapCtx.restore();
}

function updateHud() {
  const hp = Math.max(0, Math.min(100, player.hp));
  if (hpEl) hpEl.textContent = Math.ceil(hp);
  if (hpBarFill) hpBarFill.style.width = `${hp}%`;

  if (keysEl) keysEl.textContent = player.keysCount;
  const keySlot = document.getElementById("mc-key-slot");
  if (keySlot) keySlot.classList.toggle("has-key", player.keysCount > 0);

  drawMinimap();
}

function endGame(won, msg, caughtByMonster = false) {
  gameRunning = false;
  pointerLocked = false;
  releaseGamePointerLock();
  syncCrosshair();
  resetMobileInputs();
  syncRotateHint();
  stopAllGameAudio();

  if (won) {
    playOneShotAudio(sfxWin);
  } else if (caughtByMonster) {
    playOneShotAudio(sfxCaught);
  } else {
    playOneShotAudio(sfxLose);
  }

  hud.classList.add("hidden");
  endScreen.classList.remove("hidden");
  document.getElementById("end-title").textContent = won ? "Thoát thành công!" : "Bị hạ gục!";
  document.getElementById("end-desc").textContent = msg;

  const nextBtn = document.getElementById("btn-next-stage");
  if (nextBtn) {
    nextBtn.classList.toggle("hidden", !(won && currentStage === 1));
  }
}

function update(dt) {
  animClock += dt;
  for (const item of animatedMeshes) {
    if (item.type === "spin") item.mesh.rotation.y += dt * 1.6;
    else if (item.type === "pulse") {
      const s = 0.92 + Math.sin(animClock * 4.5) * 0.12;
      item.mesh.scale.set(s, s, s);
    } else if (item.type === "blink") {
      item.mesh.visible = Math.sin(animClock * 7 + (item.offset || 0)) > -0.2;
    }
  }
  if (!gameRunning) return;

  if (touchState.openPulse > 0) touchState.openPulse = Math.max(0, touchState.openPulse - dt);
  if (input["KeyQ"]) player.yaw += 2.2 * dt;
  if (input["KeyE"]) player.yaw -= 2.2 * dt;

  const speed = (input["ShiftLeft"] || input["ShiftRight"] || touchState.sprintToggle) ? player.sprintSpeed : player.baseSpeed;
  let f = isTouchDevice() ? -touchState.moveY : 0;
  let s = isTouchDevice() ? touchState.moveX : 0;
  if (input["KeyW"] || input["ArrowUp"]) f += 1;
  if (input["KeyS"] || input["ArrowDown"]) f -= 1;
  if (input["KeyD"] || input["ArrowRight"]) s += 1;
  if (input["KeyA"] || input["ArrowLeft"]) s -= 1;

  const currentFootY = Math.max(0, player.y - PLAYER_EYE_H);
  if (f || s) {
    const len = Math.hypot(f, s);
    f /= len; s /= len;
    const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
    moveWithSlide(player, (-sin * f + cos * s) * speed * dt, (-cos * f - sin * s) * speed * dt, currentFootY);
  }

  const eyeFloor = PLAYER_EYE_H + getPropHeightAt(player.x, player.z);
  if (player.y > eyeFloor + 0.05) player.grounded = false;
  if (input["Space"] && player.grounded) { player.vy = 7.6; player.grounded = false; }
  player.vy -= 18 * dt;
  player.y += player.vy * dt;
  if (player.y <= eyeFloor && player.vy <= 0) { player.y = eyeFloor; player.vy = 0; player.grounded = true; }

  camera.position.set(player.x, player.y, player.z);
  camera.rotation.order = "YXZ";
  camera.rotation.y = player.yaw;
  camera.rotation.x = player.pitch;

  for (const k of keys) {
    if (k.collected) continue;
    k.holder.rotation.y += dt * 2.5;
    if (Math.hypot(player.x - k.x, player.z - k.z) < 2.2) {
      k.collected = true; k.holder.visible = false; player.keysCount++;
      showToast(`Đã nhặt chìa khóa Phòng ${k.roomId}!`);
    }
  }

  for (const d of doors) {
    if (d.locked && player.keysCount > 0 && Math.hypot(player.x - d.x, player.z - d.z) < 2.9) {
      if (input["KeyF"] || touchState.openPulse > 0 || Math.hypot(player.x - d.x, player.z - d.z) < 1.95) {
        d.locked = false; player.keysCount--;
        applyDoorVisualState(d);
        showToast(d.roomId === 6 ? "Đã mở khóa cửa cuối! Tiến vào chiến thắng!" : `Đã mở khóa cửa Phòng ${d.roomId}!`);
      }
    }
  }

  if (exitPos && Math.hypot(player.x - exitPos.x, player.z - exitPos.z) < 2.6) {
    const finalDoor = doors[doors.length - 1];
    if (currentStage === 2 && finalDoor && finalDoor.locked) {
      showToast("Cửa phòng cuối đang khóa! Hãy lấy chìa khóa để mở.");
    } else {
      endGame(
        true,
        currentStage === 2
          ? "Chiến thắng Màn 2! Bạn đã mở cửa cuối và thoát khỏi Bệnh Viện Bỏ Hoang!"
          : "Bạn đã vượt qua Màn 1 (6 phòng) và thoát khỏi SigMa Hưng!",
        false
      );
      return;
    }
  }

  if (monster.milkActiveTimer <= 0) {
    monster.skillTimer -= dt;
    if (monster.skillTimer <= 0) { triggerMilkSkill(); monster.skillTimer = MILK_COOLDOWN; }
  }

  if (monster.milkActiveTimer > 0) {
    monster.milkActiveTimer -= dt;
    milkWaveMesh.position.y = 0.45;
    monster.milkTickTimer += dt;
    if (monster.milkTickTimer >= 1.0) {
      monster.milkTickTimer -= 1.0;
      const onProp = getPropHeightAt(player.x, player.z) >= 0.55 && player.y >= 2.15;
      if (!onProp) { player.hp -= 5; showToast("Dính sóng sữa! -5 HP"); }
    }
    if (monster.milkActiveTimer <= 0) {
      updateChaseAndMilkAudio();
    }
  } else {
    milkWaveMesh.position.y = -5;
  }

  const dxm = player.x - monster.x;
  const dzm = player.z - monster.z;
  const distM = Math.hypot(dxm, dzm) || 1;
  moveWithSlide(monster, (dxm / distM) * monster.speed * dt, (dzm / distM) * monster.speed * dt, 0);
  monsterMesh.position.set(monster.x, monster.y, monster.z);
  monsterMesh.lookAt(player.x, monster.y, player.z);

  if (distM < 1.35) { endGame(false, "SigMa Hưng đã bắt được bạn!", true); return; }
  if (player.hp <= 0) { endGame(false, "Bạn đã hết máu vì làn sóng sữa!", false); return; }

  updateChaseAndMilkAudio();
  updateHud();
}

function animate() {
  requestAnimationFrame(animate);
  const now = performance.now();
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  update(dt);
  if (renderer && scene && camera) renderer.render(scene, camera);
}

function finishIntroPreviewAndPlay() {
  clearTimeout(introPreviewTimer);
  if (introPreviewCleanup) {
    introPreviewCleanup();
    introPreviewCleanup = null;
  }
  introPreviewActive = false;
  introOverlay?.classList.add("hidden");
  hud.classList.remove("hidden");
  gameRunning = true;
  lastTime = performance.now();
  if (!isTouchDevice()) requestGamePointerLock();
  syncRotateHint();
  syncCrosshair();
  updateChaseAndMilkAudio();
  showToast(currentStage === 2 ? "Màn 2: Bệnh Viện Bỏ Hoang — Tìm chìa khóa mở cửa cuối!" : "Màn 1: Tìm chìa khóa tới Lối Thoát!");
}

async function startCurrentStage() {
  stopAllGameAudio();
  menuScreen.classList.add("hidden");
  endScreen.classList.add("hidden");
  hud.classList.add("hidden");
  resetMobileInputs();
  initGameScene();
  if (isTouchDevice()) await requestLandscapeLock();

  // Hiện đoạn preview căn phòng màn đó + quái vật trước khi điều khiển
  introPreviewActive = true;
  const wrap = document.getElementById("intro-preview-canvas-wrap");
  const titleEl = document.getElementById("intro-preview-title");
  if (titleEl) {
    titleEl.textContent = currentStage === 2
      ? "Preview Màn 2: Bệnh Viện Bỏ Hoang & Quái Vật"
      : "Preview Màn 1: Trường Học & Quái Vật";
  }
  if (introPreviewCleanup) {
    introPreviewCleanup();
    introPreviewCleanup = null;
  }
  const ctrl = buildMiniRoomPreviewScene(wrap, currentStage, true);
  if (ctrl) introPreviewCleanup = ctrl.dispose;
  introOverlay?.classList.remove("hidden");

  clearTimeout(introPreviewTimer);
  introPreviewTimer = setTimeout(() => {
    if (introPreviewActive) finishIntroPreviewAndPlay();
  }, 2600);
}

document.getElementById("btn-skip-intro")?.addEventListener("click", finishIntroPreviewAndPlay);
document.getElementById("btn-play").addEventListener("click", startCurrentStage);

document.getElementById("btn-next-stage")?.addEventListener("click", async () => {
  currentStage = 2;
  syncStagePickerUI();
  await startCurrentStage();
});

document.getElementById("btn-try-landscape")?.addEventListener("click", async () => { await requestLandscapeLock(); syncRotateHint(); });
document.getElementById("btn-dismiss-rotate")?.addEventListener("click", () => { dismissRotateHint = true; syncRotateHint(); });
document.getElementById("btn-back-menu").addEventListener("click", () => {
  stopAllGameAudio();
  releaseGamePointerLock();
  endScreen.classList.add("hidden");
  menuScreen.classList.remove("hidden");
  refreshStageRoomPreview();
});

window.addEventListener("keydown", (e) => { input[e.code] = true; });
window.addEventListener("keyup", (e) => { input[e.code] = false; });
window.addEventListener("mousedown", (e) => {
  if (!gameRunning || isTouchDevice()) return;
  if (e.target && e.target.closest("button, .menu-card, #rotate-hint, .hp-bar-wrap, .hud-audio-wrap, #mc-inventory")) return;
  isDragging = true; prevX = e.clientX;
  if (!pointerLocked) requestGamePointerLock();
});
window.addEventListener("mouseup", () => { isDragging = false; });
window.addEventListener("mousemove", (e) => {
  if (!gameRunning) return;
  if (pointerLocked) {
    player.yaw -= e.movementX * 0.0024;
    player.pitch = Math.max(-1.35, Math.min(1.35, player.pitch - e.movementY * 0.0024));
    return;
  }
  if (!isDragging) return;
  player.yaw -= (e.clientX - prevX) * 0.0055;
  prevX = e.clientX;
});

window.addEventListener("resize", () => {
  syncRotateHint();
  if (previewResizeFn) previewResizeFn();
  if (stagePreviewResizeFn) stagePreviewResizeFn();
  if (!renderer || !camera) return;
  camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

window.addEventListener("orientationchange", () => {
  setTimeout(() => {
    syncRotateHint();
    if (previewResizeFn) previewResizeFn();
    if (stagePreviewResizeFn) stagePreviewResizeFn();
  }, 180);
});

syncMuteState();
syncStagePickerUI();
initMonsterPreview();
animate();
initMobileControls();
// =====================================================================
// MỞ RỘNG MÀN 2: HÀNH LANG NỐI PHÒNG, QUÁI PHƯƠNG TIỂU CƯỜNG (phuong.png)
// 3D DÀY HƠN, SKILL PHUN CỨT (kit.png) 4 GIÂY, ÂM THANH ma.mp3 & poop.mp3
// =====================================================================

const sfxStage2Chase = createAudio("ma.mp3", true, 0.78);
const sfxStage2PoopLoop = createAudio("poop.mp3", true, 0.95);
sfxStage2Chase.muted = audioMuted;
sfxStage2PoopLoop.muted = audioMuted;

const phuongTex = texLoader.load("phuong.png", () => {
  cachedStage2MonsterContourGeometry = null;
});
let cachedStage2MonsterContourGeometry = null;

let stage2MonsterMesh = null;
let stage2PoopTimer = 0;
let stage2PoopActiveTimer = 0;
let stage2PoopTickTimer = 0;
let stage2CorridorBuilt = false;

function buildStage2ContourGeometryFromImage(img) {
  const maxDim = 128;
  const ratio = Math.min(maxDim / (img.width || 128), maxDim / (img.height || 128), 1);
  const w = Math.max(24, Math.round((img.width || 128) * ratio));
  const h = Math.max(24, Math.round((img.height || 128) * ratio));

  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;

  const isOpaque = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    return data[(y * w + x) * 4 + 3] > 35;
  };

  const cx = w * 0.5;
  const cy = h * 0.5;
  const sectors = 72;
  const pts = [];

  for (let i = 0; i < sectors; i++) {
    const ang = (i / sectors) * Math.PI * 2;
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const maxR = Math.hypot(w, h) * 0.55;
    let hitR = 0;
    for (let r = maxR; r >= 2; r -= 1.2) {
      const px = Math.round(cx + dx * r);
      const py = Math.round(cy + dy * r);
      if (isOpaque(px, py)) {
        hitR = r;
        break;
      }
    }
    if (hitR <= 2) hitR = Math.min(w, h) * 0.35;
    const nx = ((cx + dx * hitR) / w - 0.5) * 2.0;
    const ny = (0.5 - (cy + dy * hitR) / h) * 2.6;
    pts.push(new THREE.Vector2(nx, ny));
  }

  const shape = new THREE.Shape(pts);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.85,
    bevelEnabled: true,
    bevelThickness: 0.22,
    bevelSize: 0.16,
    bevelSegments: 3,
  });
  geom.center();

  geom.computeBoundingBox();
  const bb = geom.boundingBox;
  const posAttr = geom.attributes.position;
  const uvArr = new Float32Array(posAttr.count * 2);
  const spanX = Math.max(0.001, bb.max.x - bb.min.x);
  const spanY = Math.max(0.001, bb.max.y - bb.min.y);
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    uvArr[i * 2] = (x - bb.min.x) / spanX;
    uvArr[i * 2 + 1] = (y - bb.min.y) / spanY;
  }
  geom.setAttribute("uv", new THREE.BufferAttribute(uvArr, 2));
  geom.computeVertexNormals();
  return geom;
}

function createThickStage2Monster3D(tex, scaleX = 1.4, scaleY = 1.4, scaleZ = 1.4) {
  const group = new THREE.Group();
  const img = tex && tex.image;

  if (img && img.complete && img.width > 0) {
    if (!cachedStage2MonsterContourGeometry) {
      cachedStage2MonsterContourGeometry = buildStage2ContourGeometryFromImage(img);
    }
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      alphaTest: 0.25,
      transparent: true,
      roughness: 0.42,
      metalness: 0.15,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(cachedStage2MonsterContourGeometry, mat);
    mesh.scale.set(scaleX, scaleY, scaleZ);
    group.add(mesh);
  } else {
    const fallback = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.05, 2.8, 18),
      new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.7 })
    );
    group.add(fallback);
  }
  return group;
}

function spawnPoopScreenOverlay(durationSec = 4.0) {
  const overlay = document.getElementById("poop-overlay");
  if (!overlay) return;
  overlay.innerHTML = "";
  overlay.classList.remove("hidden");

  const count = 46;
  for (let i = 0; i < count; i++) {
    const el = document.createElement("div");
    el.className = "poop-splat";
    const size = 68 + Math.round(Math.random() * 96);
    const left = Math.random() * 100;
    const top = Math.random() * 100;
    const rot = Math.round((Math.random() - 0.5) * 70);
    const op = (0.86 + Math.random() * 0.14).toFixed(2);
    el.style.width = `${size}px`;
    el.style.height = `${size}px`;
    el.style.left = `${left}%`;
    el.style.top = `${top}%`;
    el.style.setProperty("--rot", `${rot}deg`);
    el.style.setProperty("--op", op);
    el.style.animationDelay = `${(Math.random() * 0.45).toFixed(2)}s`;
    overlay.appendChild(el);
  }

  clearTimeout(spawnPoopScreenOverlay._t);
  spawnPoopScreenOverlay._t = setTimeout(() => {
    overlay.classList.add("hidden");
    overlay.innerHTML = "";
  }, durationSec * 1000);
}

function clearPoopScreenOverlay() {
  clearTimeout(spawnPoopScreenOverlay._t);
  const overlay = document.getElementById("poop-overlay");
  if (overlay) {
    overlay.classList.add("hidden");
    overlay.innerHTML = "";
  }
}

const _origCreateCutoutMonster3D = createCutoutMonster3D;
createCutoutMonster3D = function(tex, scaleX = 1.0, scaleY = 1.0, scaleZ = 1.0) {
  return _origCreateCutoutMonster3D(tex, scaleX, scaleY, scaleZ * 2.2);
};

const _origInitGameScene = initGameScene;
initGameScene = function() {
  _origInitGameScene();
  stage2CorridorBuilt = false;
  stage2PoopTimer = 11.0;
  stage2PoopActiveTimer = 0;
  stage2PoopTickTimer = 0;
  clearPoopScreenOverlay();

  try { sfxStage2Chase.pause(); sfxStage2Chase.currentTime = 0; } catch (_) {}
  try { sfxStage2PoopLoop.pause(); sfxStage2PoopLoop.currentTime = 0; } catch (_) {}

  if (currentStage === 2 && scene) {
    for (let c = 1; c < COLS - 1; c++) {
      grid[ROOM_R - 1][c] = 0;
      grid[ROOM_R][c] = 0;
    }
    stage2CorridorBuilt = true;

    stage2MonsterMesh = createThickStage2Monster3D(phuongTex, 1.42, 1.42, 1.55);
    const p2 = gridToWorld(ROOM_R, Math.floor(COLS / 2));
    stage2MonsterMesh.position.set(p2.x, 1.65, p2.z);
    scene.add(stage2MonsterMesh);
  } else {
    stage2MonsterMesh = null;
  }
};

const _origUpdateChaseAndMilkAudio = updateChaseAndMilkAudio;
updateChaseAndMilkAudio = function() {
  if (!gameRunning || audioMuted) {
    try { sfxStage2Chase.pause(); } catch (_) {}
    try { sfxStage2PoopLoop.pause(); } catch (_) {}
    _origUpdateChaseAndMilkAudio();
    return;
  }

  if (currentStage === 2) {
    try { sfxChase.pause(); sfxChase.currentTime = 0; } catch (_) {}

    if (stage2PoopActiveTimer > 0) {
      try { sfxMilkLoop.pause(); sfxMilkLoop.currentTime = 0; } catch (_) {}
      try { sfxStage2Chase.pause(); } catch (_) {}
      if (sfxStage2PoopLoop.paused) sfxStage2PoopLoop.play().catch(() => {});
    } else if (monster.milkActiveTimer > 0) {
      try { sfxStage2PoopLoop.pause(); sfxStage2PoopLoop.currentTime = 0; } catch (_) {}
      try { sfxStage2Chase.pause(); } catch (_) {}
      if (sfxMilkLoop.paused) sfxMilkLoop.play().catch(() => {});
    } else {
      try { sfxStage2PoopLoop.pause(); sfxStage2PoopLoop.currentTime = 0; } catch (_) {}
      try { sfxMilkLoop.pause(); sfxMilkLoop.currentTime = 0; } catch (_) {}
      if (sfxStage2Chase.paused) sfxStage2Chase.play().catch(() => {});
    }
    return;
  }

  try { sfxStage2Chase.pause(); sfxStage2Chase.currentTime = 0; } catch (_) {}
  try { sfxStage2PoopLoop.pause(); sfxStage2PoopLoop.currentTime = 0; } catch (_) {}
  _origUpdateChaseAndMilkAudio();
};

const _origStopAllGameAudio = stopAllGameAudio;
stopAllGameAudio = function() {
  _origStopAllGameAudio();
  [sfxStage2Chase, sfxStage2PoopLoop].forEach((a) => {
    try { a.pause(); a.currentTime = 0; } catch (_) {}
  });
  clearPoopScreenOverlay();
};

const _origSyncMuteState = syncMuteState;
syncMuteState = function() {
  _origSyncMuteState();
  sfxStage2Chase.muted = audioMuted;
  sfxStage2PoopLoop.muted = audioMuted;
};

const _origUpdate = update;
update = function(dt) {
  _origUpdate(dt);
  if (!gameRunning || currentStage !== 2 || !stage2MonsterMesh) return;

  if (stage2PoopActiveTimer <= 0) {
    stage2PoopTimer -= dt;
    if (stage2PoopTimer <= 0) {
      stage2PoopTimer = 14.0;
      stage2PoopActiveTimer = 4.0;
      stage2PoopTickTimer = 0;
      spawnPoopScreenOverlay(4.0);
      showToast("PHƯƠNG TIỂU CƯỜNG PHUN CỨT ĐẦY MÀN (4s)!");
      updateChaseAndMilkAudio();
    }
  } else {
    stage2PoopActiveTimer -= dt;
    stage2PoopTickTimer += dt;
    if (stage2PoopTickTimer >= 1.2) {
      stage2PoopTickTimer -= 1.2;
      player.hp -= 3;
    }
    if (stage2PoopActiveTimer <= 0) {
      clearPoopScreenOverlay();
      updateChaseAndMilkAudio();
    }
  }

  const pos = stage2MonsterMesh.position;
  const dx = player.x - pos.x;
  const dz = player.z - pos.z;
  const dist = Math.hypot(dx, dz) || 1;
  const ent = { x: pos.x, z: pos.z };
  moveWithSlide(ent, (dx / dist) * 5.2 * dt, (dz / dist) * 5.2 * dt, 0);
  stage2MonsterMesh.position.set(ent.x, 1.65 + Math.sin(animClock * 5) * 0.12, ent.z);
  stage2MonsterMesh.lookAt(player.x, stage2MonsterMesh.position.y, player.z);

  if (dist < 1.35) {
    endGame(false, "Phương Tiểu Cường đã bắt được bạn!", true);
  }
};
// === PATCH HIỆU ỨNG PHUN CỨT KIT.PNG PHỦ KÍN 4 GIÂY ===
function spawnPoopScreenOverlay(durationSec = 4.0) {
  const overlay = document.getElementById("poop-overlay");
  if (!overlay) return;
  overlay.innerHTML = "";
  overlay.classList.remove("hidden", "poop-fading");

  const frag = document.createDocumentFragment();

  const cols = Math.max(7, Math.ceil(window.innerWidth / 115));
  const rows = Math.max(5, Math.ceil(window.innerHeight / 105));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const el = document.createElement("div");
      el.className = "poop-splat";
      const size = 112 + Math.round(Math.random() * 54);
      const left = ((c + 0.5) / cols) * 100 + (Math.random() - 0.5) * 4.5;
      const top = ((r + 0.5) / rows) * 100 + (Math.random() - 0.5) * 5.5;
      const rot = Math.round((Math.random() - 0.5) * 60);
      const op = (0.93 + Math.random() * 0.07).toFixed(2);
      el.style.width = `${size}px`;
      el.style.height = `${size}px`;
      el.style.left = `${left.toFixed(2)}%`;
      el.style.top = `${top.toFixed(2)}%`;
      el.style.setProperty("--rot", `${rot}deg`);
      el.style.setProperty("--op", op);
      el.style.animationDelay = `${((r * cols + c) * 0.012).toFixed(2)}s`;
      frag.appendChild(el);
    }
  }

  const extraCount = 58;
  for (let i = 0; i < extraCount; i++) {
    const el = document.createElement("div");
    el.className = "poop-splat";
    const size = 64 + Math.round(Math.random() * 98);
    const left = Math.random() * 100;
    const top = Math.random() * 100;
    const rot = Math.round((Math.random() - 0.5) * 85);
    const op = (0.9 + Math.random() * 0.1).toFixed(2);
    el.style.width = `${size}px`;
    el.style.height = `${size}px`;
    el.style.left = `${left.toFixed(2)}%`;
    el.style.top = `${top.toFixed(2)}%`;
    el.style.setProperty("--rot", `${rot}deg`);
    el.style.setProperty("--op", op);
    el.style.animationDelay = `${(Math.random() * 0.4).toFixed(2)}s`;
    frag.appendChild(el);
  }

  const badge = document.createElement("div");
  badge.className = "poop-countdown";
  badge.id = "poop-countdown";
  badge.textContent = `PHUN CỨT! ${durationSec.toFixed(1)}s`;
  frag.appendChild(badge);

  overlay.appendChild(frag);

  clearTimeout(spawnPoopScreenOverlay._t);
  clearTimeout(spawnPoopScreenOverlay._fadeT);
  clearInterval(spawnPoopScreenOverlay._iv);

  const startedAt = performance.now();
  spawnPoopScreenOverlay._iv = setInterval(() => {
    const remain = Math.max(0, durationSec - (performance.now() - startedAt) / 1000);
    const b = document.getElementById("poop-countdown");
    if (b) b.textContent = `PHUN CỨT! ${remain.toFixed(1)}s`;
    if (remain <= 0) {
      clearInterval(spawnPoopScreenOverlay._iv);
      spawnPoopScreenOverlay._iv = null;
    }
  }, 100);

  spawnPoopScreenOverlay._fadeT = setTimeout(() => {
    overlay.classList.add("poop-fading");
  }, Math.max(0, (durationSec - 0.35) * 1000));

  spawnPoopScreenOverlay._t = setTimeout(() => {
    clearPoopScreenOverlay();
  }, durationSec * 1000);
}

function clearPoopScreenOverlay() {
  clearTimeout(spawnPoopScreenOverlay._t);
  clearTimeout(spawnPoopScreenOverlay._fadeT);
  clearInterval(spawnPoopScreenOverlay._iv);
  spawnPoopScreenOverlay._iv = null;
  const overlay = document.getElementById("poop-overlay");
  if (overlay) {
    overlay.classList.add("hidden");
    overlay.classList.remove("poop-fading");
    overlay.innerHTML = "";
  }
}
