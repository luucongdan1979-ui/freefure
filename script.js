// =====================================================================
// SIGMA HƯNG - MÀN 1 (TRƯỜNG HỌC) & MÀN 2 (BỆNH VIỆN BỎ HOANG)
// =====================================================================

const CELL = 4.8;
const WALL_H = 4.2;
const PLAYER_EYE_H = 1.65;
const MILK_COOLDOWN = 10.0;
const MILK_DURATION = 5.0;

const ROOM_THEMES = {
  lobby:      { floor: 0x3b4656, wall: 0x5c6b80, trim: 0x1e293b, light: 0xfff3dc, accent: 0x38bdf8, ceiling: 0x1b2330 },
  classroom:  { floor: 0x41524b, wall: 0x627a70, trim: 0x1f3a2e, light: 0xf8fafc, accent: 0x4ade80, ceiling: 0x1d2924 },
  lab:        { floor: 0x25334a, wall: 0x3c5273, trim: 0x0f2942, light: 0xdbeafe, accent: 0x22d3ee, ceiling: 0x111a2b },
  library:    { floor: 0x4d3b2d, wall: 0x6e5440, trim: 0x2c1e14, light: 0xfde68a, accent: 0xf59e0b, ceiling: 0x241912 },
  storage:    { floor: 0x44464d, wall: 0x5e626b, trim: 0xd97706, light: 0xfef3c7, accent: 0xfacc15, ceiling: 0x232529 },
  exit:       { floor: 0x253d34, wall: 0x3b6152, trim: 0x16a34a, light: 0xdcfce7, accent: 0x22c55e, ceiling: 0x12241d },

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
// HỆ THỐNG ÂM THANH (sigmaboy.mp3, oi.mp3 lặp, win.mp3, loser.mp3, an.mp3)
// =====================================================================
const audioFiles = {
  chase: new Audio("sigmaboy.mp3"),
  milk: new Audio("oi.mp3"),
  win: new Audio("win.mp3"),
  lose: new Audio("loser.mp3"),
  caught: new Audio("an.mp3"),
};
audioFiles.chase.loop = true;
audioFiles.milk.loop = true;
audioFiles.win.loop = false;
audioFiles.lose.loop = false;
audioFiles.caught.loop = false;

let audioMuted = false;

function stopLoopingAudio() {
  audioFiles.chase.pause();
  audioFiles.chase.currentTime = 0;
  audioFiles.milk.pause();
  audioFiles.milk.currentTime = 0;
}

function playOneShotAudio(key) {
  if (audioMuted) return;
  const snd = audioFiles[key];
  if (!snd) return;
  try {
    snd.currentTime = 0;
    snd.play().catch(() => {});
  } catch (_) {}
}

function syncAudioButtons() {
  const menuBtn = document.getElementById("btn-audio-menu");
  const hudBtn = document.getElementById("btn-audio-hud");
  if (menuBtn) {
    menuBtn.textContent = audioMuted ? "🔇 ÂM THANH: TẮT" : "🔊 ÂM THANH: BẬT";
    menuBtn.classList.toggle("muted", audioMuted);
  }
  if (hudBtn) {
    hudBtn.textContent = audioMuted ? "🔇" : "🔊";
    hudBtn.classList.toggle("muted", audioMuted);
  }
}

function toggleAudioMute() {
  audioMuted = !audioMuted;
  if (audioMuted) {
    stopLoopingAudio();
  }
  syncAudioButtons();
}

function updateGameplayAudio() {
  if (!gameRunning || audioMuted) {
    stopLoopingAudio();
    return;
  }
  if (monster.milkActiveTimer > 0) {
    if (audioFiles.chase.paused === false) audioFiles.chase.pause();
    if (audioFiles.milk.paused) audioFiles.milk.play().catch(() => {});
  } else {
    if (audioFiles.milk.paused === false) {
      audioFiles.milk.pause();
      audioFiles.milk.currentTime = 0;
    }
    const dist = Math.hypot(player.x - monster.x, player.z - monster.z);
    if (dist < 28) {
      if (audioFiles.chase.paused) audioFiles.chase.play().catch(() => {});
    } else if (!audioFiles.chase.paused) {
      audioFiles.chase.pause();
    }
  }
}

document.getElementById("btn-audio-menu")?.addEventListener("click", toggleAudioMute);
document.getElementById("btn-audio-hud")?.addEventListener("click", toggleAudioMute);

// =====================================================================
// QUÁI VẬT 3D CẮT THEO BIÊN DẠNG ẢNH hien.png (KHÔNG PHẢI HỘP CHỮ NHẬT)
// =====================================================================
const texLoader = new THREE.TextureLoader();
const hienTex = texLoader.load("hien.png");
let cutoutSilhouetteGeo = null;
let cutoutSilhouetteReady = false;

function buildSilhouetteGeometryFromImage(img, callback) {
  const w = 128;
  const h = 160;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;

  // Dựng lưới voxel/box mỏng chỉ tại các pixel có alpha > 40 để tạo 3D đúng biên dạng ảnh
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  let vOffset = 0;

  const scaleX = 2.1 / w;
  const scaleY = 3.0 / h;
  const depth = 0.24;

  const hasPixel = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    return data[(y * w + x) * 4 + 3] > 40;
  };

  const pushFace = (verts, n, uvQuad) => {
    for (let i = 0; i < 4; i++) {
      positions.push(verts[i][0], verts[i][1], verts[i][2]);
      normals.push(n[0], n[1], n[2]);
      uvs.push(uvQuad[i][0], uvQuad[i][1]);
    }
    indices.push(vOffset, vOffset + 1, vOffset + 2, vOffset, vOffset + 2, vOffset + 3);
    vOffset += 4;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!hasPixel(x, y)) continue;
      const x0 = (x - w / 2) * scaleX;
      const x1 = x0 + scaleX;
      const y1 = (h / 2 - y) * scaleY;
      const y0 = y1 - scaleY;
      const u0 = x / w;
      const u1 = (x + 1) / w;
      const vTop = 1 - y / h;
      const vBot = 1 - (y + 1) / h;

      // Mặt trước & sau
      pushFace([[x0, y0, depth / 2], [x1, y0, depth / 2], [x1, y1, depth / 2], [x0, y1, depth / 2]], [0, 0, 1], [[u0, vBot], [u1, vBot], [u1, vTop], [u0, vTop]]);
      pushFace([[x1, y0, -depth / 2], [x0, y0, -depth / 2], [x0, y1, -depth / 2], [x1, y1, -depth / 2]], [0, 0, -1], [[u1, vBot], [u0, vBot], [u0, vTop], [u1, vTop]]);

      // Cạnh viền khi pixel kề trống
      if (!hasPixel(x - 1, y)) pushFace([[x0, y0, -depth / 2], [x0, y0, depth / 2], [x0, y1, depth / 2], [x0, y1, -depth / 2]], [-1, 0, 0], [[u0, vBot], [u0, vBot], [u0, vTop], [u0, vTop]]);
      if (!hasPixel(x + 1, y)) pushFace([[x1, y0, depth / 2], [x1, y0, -depth / 2], [x1, y1, -depth / 2], [x1, y1, depth / 2]], [1, 0, 0], [[u1, vBot], [u1, vBot], [u1, vTop], [u1, vTop]]);
      if (!hasPixel(x, y - 1)) pushFace([[x0, y1, depth / 2], [x1, y1, depth / 2], [x1, y1, -depth / 2], [x0, y1, -depth / 2]], [0, 1, 0], [[u0, vTop], [u1, vTop], [u1, vTop], [u0, vTop]]);
      if (!hasPixel(x, y + 1)) pushFace([[x0, y0, -depth / 2], [x1, y0, -depth / 2], [x1, y0, depth / 2], [x0, y0, depth / 2]], [0, -1, 0], [[u0, vBot], [u1, vBot], [u1, vBot], [u0, vBot]]);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  callback(geo);
}

function createMonsterCutoutGroup() {
  const g = new THREE.Group();
  const frontMat = new THREE.MeshStandardMaterial({
    map: hienTex,
    transparent: true,
    alphaTest: 0.25,
    side: THREE.DoubleSide,
    roughness: 0.5,
  });

  if (cutoutSilhouetteReady && cutoutSilhouetteGeo) {
    const mesh = new THREE.Mesh(cutoutSilhouetteGeo, frontMat);
    g.add(mesh);
  } else {
    // Fallback tạm trước khi ảnh tải xong
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 3.0), frontMat);
    g.add(plane);
  }
  return g;
}

if (hienTex.image && hienTex.image.complete) {
  buildSilhouetteGeometryFromImage(hienTex.image, (geo) => {
    cutoutSilhouetteGeo = geo;
    cutoutSilhouetteReady = true;
  });
} else {
  hienTex.addEventListener("load", () => {
    buildSilhouetteGeometryFromImage(hienTex.image, (geo) => {
      cutoutSilhouetteGeo = geo;
      cutoutSilhouetteReady = true;
      rebuildMonsterVisuals();
    });
  });
}

// =====================================================================
// TEXTURE & ĐỒ VẬT CHI TIẾT
// =====================================================================
function makeKey3D() {
  const g = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x854d0e, emissiveIntensity: 0.5, metalness: 0.88, roughness: 0.22 });
  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.055, 12, 24), gold);
  bow.position.set(-0.28, 0, 0);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.56, 12), gold);
  shaft.rotation.z = Math.PI / 2;
  shaft.position.set(0.18, 0, 0);
  const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.17, 0.06), gold);
  t1.position.set(0.32, -0.1, 0);
  const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.06), gold);
  t2.position.set(0.43, -0.12, 0);
  g.add(bow, shaft, t1, t2);
  g.rotation.z = 0.25;
  return g;
}

function makeTileTexture(baseHex, lineHex, accentHex, mossy = false) {
  const canvas = document.createElement("canvas");
  canvas.width = 256; canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#" + baseHex.toString(16).padStart(6, "0");
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = "#" + lineHex.toString(16).padStart(6, "0");
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 252);
  if (mossy) {
    for (let i = 0; i < 42; i++) {
      const x = ((i * 73) % 240) + 8;
      const y = ((i * 137) % 240) + 8;
      const r = 10 + (i % 24);
      const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
      grad.addColorStop(0, "rgba(42, 77, 29, 0.55)");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(ROOM_C, ROOM_R);
  return tex;
}

function makeGrimyWallTexture(baseHex) {
  const canvas = document.createElement("canvas");
  canvas.width = 256; canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#" + baseHex.toString(16).padStart(6, "0");
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 24; i++) {
    const x = (i * 31) % 256;
    const g = ctx.createLinearGradient(0, 0, 0, 220);
    g.addColorStop(0, "rgba(15, 20, 14, 0.45)");
    g.addColorStop(1, "rgba(15, 20, 14, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 10, 220);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeCeilingGridTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 256; canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#1b211e"; ctx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      ctx.fillStyle = (r + c) % 5 === 0 ? "#9fb3a8" : "#2f3733";
      ctx.fillRect(c * 64 + 3, r * 64 + 3, 58, 58);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function makeHazardTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128; canvas.height = 32;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#eab308"; ctx.fillRect(0, 0, 128, 32);
  ctx.fillStyle = "#111827";
  for (let x = -32; x < 160; x += 24) {
    ctx.beginPath(); ctx.moveTo(x, 32); ctx.lineTo(x + 12, 32); ctx.lineTo(x + 24, 0); ctx.lineTo(x + 12, 0); ctx.closePath(); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  return tex;
}

function makeDetailedProp(type) {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x9a6434, roughness: 0.72 });
  const darkWood = new THREE.MeshStandardMaterial({ color: 0x54341c, roughness: 0.82 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.55, roughness: 0.4 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.65, roughness: 0.35 });
  const mossMat = new THREE.MeshStandardMaterial({ color: 0x365314, roughness: 0.95 });
  const screenMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  const addPart = (w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m;
  };

  if (type === "banletan") {
    addPart(2.9, 1.12, 1.16, wood, 0, 0.56, 0);
    addPart(0.92, 0.52, 0.08, darkMetal, -0.55, 1.49, -0.26);
    addPart(0.82, 0.42, 0.04, screenMat, -0.55, 1.49, -0.21);
  } else if (type === "ghecho" || type === "hosp_bench") {
    const seatMat = new THREE.MeshStandardMaterial({ color: type === "hosp_bench" ? 0x264e52 : 0x1e3a8a, roughness: 0.85 });
    addPart(2.4, 0.12, 0.68, seatMat, 0, 0.56, 0);
    addPart(2.4, 0.52, 0.1, seatMat, 0, 0.88, -0.29);
    [-1.02, 1.02].forEach((x) => addPart(0.1, 0.56, 0.66, metal, x, 0.28, 0));
  } else if (type === "hosp_stretcher") {
    addPart(2.15, 0.1, 0.92, metal, 0, 0.66, 0);
    addPart(2.05, 0.28, 0.84, new THREE.MeshStandardMaterial({ color: 0x2b6e5c }), 0, 0.84, 0);
  } else if (type === "hosp_wheelchair") {
    addPart(0.68, 0.08, 0.64, darkMetal, 0, 0.54, 0);
    addPart(0.68, 0.66, 0.08, darkMetal, 0, 0.89, -0.3);
  } else if (type === "hosp_curtain") {
    const cMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, side: THREE.DoubleSide });
    for (let i = -5; i <= 5; i++) addPart(0.24, 2.25, 0.12, cMat, i * 0.23, 1.55, 0);
  } else if (type === "hosp_monitor") {
    addPart(0.76, 1.2, 0.72, new THREE.MeshStandardMaterial({ color: 0xcbd5e1 }), 0, 0.65, 0);
    addPart(0.58, 0.38, 0.04, new THREE.MeshBasicMaterial({ color: 0x22c55e }), 0, 1.55, 0.36);
  } else if (type === "hosp_bed") {
    addPart(1.18, 0.14, 2.25, metal, 0, 0.55, 0);
    addPart(1.06, 0.22, 2.1, new THREE.MeshStandardMaterial({ color: 0x94a3b8 }), 0, 0.72, 0);
  } else if (type === "hosp_cabinet" || type === "tuhoso") {
    addPart(1.0, 1.65, 0.68, new THREE.MeshStandardMaterial({ color: 0xcbd5e1 }), 0, 0.825, 0);
  } else if (type === "hosp_teddy") {
    const fur = new THREE.MeshStandardMaterial({ color: 0x7f1d1d });
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), fur); h.position.y = 0.64;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 12), fur); b.position.y = 0.28;
    g.add(h, b);
  } else if (type === "hosp_pillar") {
    addPart(1.12, 0.42, 1.12, mossMat, 0, 0.21, 0);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, WALL_H - 0.72, 16), new THREE.MeshStandardMaterial({ color: 0x5c6358 }));
    shaft.position.y = WALL_H / 2; g.add(shaft);
  } else if (type === "hosp_railing") {
    addPart(4.65, 0.16, 0.16, new THREE.MeshStandardMaterial({ color: 0x3b82f6 }), 0, 1.18, 0);
  } else if (type === "chaucay") {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.32, 0.66, 14), new THREE.MeshStandardMaterial({ color: 0x9a3412 }));
    pot.position.y = 0.33;
    const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 0), new THREE.MeshStandardMaterial({ color: 0x16a34a }));
    leaf.position.y = 1.12; g.add(pot, leaf);
  } else if (type === "thungrac") {
    const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.29, 0.76, 14), metal);
    bin.position.y = 0.38; g.add(bin);
  } else if (type === "banco" || type === "banthuvien" || type === "banghemaytinh") {
    addPart(2.3, 0.12, 1.1, wood, 0, 1.08, 0);
    [[-1, -0.45], [1, -0.45], [-1, 0.45], [1, 0.45]].forEach(([x, z]) => addPart(0.1, 1.06, 0.1, metal, x, 0.53, z));
    if (type === "banghemaytinh") addPart(0.82, 0.45, 0.06, screenMat, 0, 1.4, -0.3);
  } else if (type === "gheco" || type === "ghebac") {
    addPart(0.76, 0.1, 0.72, darkWood, 0, 0.56, 0);
    addPart(0.76, 0.58, 0.1, darkWood, 0, 0.88, -0.32);
  } else if (type === "banghehs") {
    addPart(1.9, 0.1, 0.78, wood, 0, 0.98, -0.25);
    addPart(1.9, 0.1, 0.64, wood, 0, 0.55, 0.42);
  } else if (type === "kesach" || type === "kesat") {
    addPart(2.36, 2.4, 0.78, type === "kesach" ? darkWood : metal, 0, 1.2, 0);
  } else if (type === "thunggo" || type === "pallet") {
    addPart(1.38, 1.15, 1.38, new THREE.MeshStandardMaterial({ color: 0xa16207 }), 0, 0.58, 0);
  } else if (type === "thungphi") {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 1.2, 16), new THREE.MeshStandardMaterial({ color: 0xb91c1c }));
    drum.position.y = 0.6; g.add(drum);
  } else if (type === "serverrack") {
    addPart(1.32, 2.45, 1.08, darkMetal, 0, 1.225, 0);
    const led = addPart(0.22, 0.1, 0.06, new THREE.MeshBasicMaterial({ color: 0x22d3ee }), 0, 1.4, 0.56);
    animatedMeshes.push({ mesh: led, type: "blink", offset: 1 });
  } else if (type === "dochuachay") {
    addPart(1.18, 1.35, 0.5, new THREE.MeshStandardMaterial({ color: 0x991b1b }), 0, 1.25, 0);
  } else if (type === "hangrao") {
    addPart(2.25, 0.22, 0.22, new THREE.MeshStandardMaterial({ map: makeHazardTexture() }), 0, 0.96, 0);
  } else if (type === "canhbao") {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.18, 12), new THREE.MeshStandardMaterial({ color: 0xf59e0b }));
    b.position.y = 0.6; g.add(b);
  } else if (type === "cotden") {
    addPart(0.14, 2.95, 0.14, metal, 0, 1.52, 0);
    const bulb = addPart(0.38, 0.38, 0.38, new THREE.MeshBasicMaterial({ color: 0xfef08a }), 0, 3.06, 0);
    animatedMeshes.push({ mesh: bulb, type: "pulse" });
  } else if (type === "den") {
    addPart(1.8, 0.1, 0.5, new THREE.MeshBasicMaterial({ color: 0xdbeafe }), 0, WALL_H - 0.14, 0);
  } else {
    addPart(1.3, 1.0, 1.0, wood, 0, 0.5, 0);
  }
  return g;
}

function addProp(scene, type, x, z, { w = 1.5, d = 1.0, rotY = 0, standable = false, standY = 1.1, blockWalk = true } = {}) {
  const m = makeDetailedProp(type);
  m.position.set(x, 0, z);
  m.rotation.y = rotY;
  scene.add(m);
  if (standable) elevatedProps.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, topY: standY });
  if (blockWalk) propColliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, blockWalk: true });
}

function gridToWorld(r, c) { return { x: (c - COLS / 2 + 0.5) * CELL, z: (r - ROWS / 2 + 0.5) * CELL }; }
function worldToGrid(x, z) { return { c: Math.floor(x / CELL + COLS / 2), r: Math.floor(z / CELL + ROWS / 2) }; }
function getRoomAtGrid(r, c) {
  const gr = Math.floor(r / ROOM_R), gc = Math.floor(c / ROOM_C);
  return activeRooms.find((rm) => rm.gr === gr && rm.gc === gc) || activeRooms[0];
}

function buildMaze6Rooms() {
  activeRooms = currentStage === 2 ? STAGE_2_ROOMS : STAGE_1_ROOMS;
  for (let r = 0; r < ROWS; r++) grid[r].fill(1);
  elevatedProps.length = 0; propColliders.length = 0; keys.length = 0; doors.length = 0; animatedMeshes.length = 0;

  for (const room of activeRooms) {
    const br = room.gr * ROOM_R, bc = room.gc * ROOM_C;
    for (let r = br + 1; r < br + ROOM_R - 1; r++) {
      for (let c = bc + 1; c < bc + ROOM_C - 1; c++) grid[r][c] = 0;
    }
    if (!room.isExit) {
      if (room.id % 2 === 1) { grid[br + 2][bc + 4] = 1; grid[br + 3][bc + 4] = 1; }
      else { grid[br + 4][bc + 2] = 1; grid[br + 4][bc + 3] = 1; }
    }
    if (room.hasKey) {
      const kp = gridToWorld(br + 1, bc + ROOM_C - 2);
      keys.push({ roomId: room.id, collected: false, x: kp.x, z: kp.z });
    }
    if (room.isExit) exitPos = gridToWorld(br + 4, bc + 4);
  }

  for (let i = 0; i < activeRooms.length - 1; i++) {
    const a = activeRooms[i], b = activeRooms[i + 1];
    const brA = a.gr * ROOM_R, bcA = a.gc * ROOM_C, brB = b.gr * ROOM_R, bcB = b.gc * ROOM_C;
    let dr, dc, rotY = 0;
    if (b.gc === a.gc + 1) { dr = brA + 4; dc = bcA + ROOM_C - 1; grid[dr][dc] = 0; grid[dr][bcB] = 0; rotY = Math.PI / 2; }
    else if (b.gc === a.gc - 1) { dr = brA + 4; dc = bcA; grid[dr][dc] = 0; grid[dr][bcB + ROOM_C - 1] = 0; rotY = Math.PI / 2; }
    else { dr = brA + ROOM_R - 1; dc = bcA + 4; grid[dr][dc] = 0; grid[brB][dc] = 0; rotY = 0; }
    const dp = gridToWorld(dr, dc);
    doors.push({ roomId: b.id, locked: b.locked, x: dp.x, z: dp.z, rotY, pivot: null, statusMat: null });
  }
}

function buildStylishRooms(scene) {
  const roomW = ROOM_C * CELL, roomD = ROOM_R * CELL;
  const isHospital = currentStage === 2;
  const ceilTex = isHospital ? makeCeilingGridTexture() : null;

  for (const room of activeRooms) {
    const theme = ROOM_THEMES[room.theme] || ROOM_THEMES.lobby;
    const center = gridToWorld(room.gr * ROOM_R + ROOM_R / 2 - 0.5, room.gc * ROOM_C + ROOM_C / 2 - 0.5);

    const floorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(roomW, roomD),
      new THREE.MeshStandardMaterial({ map: makeTileTexture(theme.floor, theme.trim, theme.accent, isHospital), roughness: 0.85 })
    );
    floorMesh.rotation.x = -Math.PI / 2; floorMesh.position.set(center.x, 0.01, center.z); scene.add(floorMesh);

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(roomW, roomD),
      new THREE.MeshStandardMaterial({ color: isHospital ? 0xffffff : theme.ceiling, map: ceilTex || null, side: THREE.DoubleSide })
    );
    ceiling.rotation.x = Math.PI / 2; ceiling.position.set(center.x, WALL_H + 0.02, center.z); scene.add(ceiling);

    const light = new THREE.PointLight(theme.light, isHospital ? 0.55 : 0.8, CELL * 7.2);
    light.position.set(center.x, WALL_H - 0.55, center.z); scene.add(light);
  }

  const wallGeo = new THREE.BoxGeometry(CELL, WALL_H, CELL);
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (grid[r][c] !== 1) continue;
      const room = getRoomAtGrid(r, c);
      const theme = ROOM_THEMES[room.theme] || ROOM_THEMES.lobby;
      const pos = gridToWorld(r, c);
      const mat = isHospital
        ? new THREE.MeshStandardMaterial({ map: makeGrimyWallTexture(theme.wall), roughness: 0.92 })
        : new THREE.MeshStandardMaterial({ color: theme.wall, roughness: 0.82 });
      const w = new THREE.Mesh(wallGeo, mat);
      w.position.set(pos.x, WALL_H / 2, pos.z); scene.add(w);
    }
  }

  if (exitPos) {
    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.55, WALL_H, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.38, side: THREE.DoubleSide })
    );
    beacon.position.set(exitPos.x, WALL_H / 2, exitPos.z); scene.add(beacon);
    animatedMeshes.push({ mesh: beacon, type: "spin" });
  }
}

// NHỒI ĐỒ VẬT CỰC NHIỀU CHO CẢ 2 MÀN
function populateFurniture6Rooms(scene) {
  const isHospital = currentStage === 2;
  for (const room of activeRooms) {
    const br = room.gr * ROOM_R, bc = room.gc * ROOM_C;
    const pA = gridToWorld(br + 2, bc + 2);
    const pB = gridToWorld(br + 5, bc + 2);
    const pC = gridToWorld(br + 5, bc + 5);
    const pD = gridToWorld(br + 2, bc + 6);
    const center = gridToWorld(br + 4, bc + 4);

    addProp(scene, "den", center.x, center.z, { blockWalk: false });

    // Vành đai đồ vật sát biên phòng (chừa ô chìa khóa & cửa)
    for (let k = 2; k <= 5; k++) {
      const topP = gridToWorld(br + 1, bc + k);
      const botP = gridToWorld(br + 6, bc + k);
      if (k !== 6) {
        addProp(scene, isHospital ? "hosp_cabinet" : "kesach", topP.x, topP.z - 1.35, { w: 1.1, d: 0.65, standable: true, standY: 1.05 });
      }
      if (k !== 4) {
        addProp(scene, isHospital ? "hosp_bench" : "ghecho", botP.x, botP.z + 1.35, { w: 2.2, d: 0.7, standable: true, standY: 0.72 });
      }
    }

    if (isHospital) {
      addProp(scene, "hosp_pillar", pA.x - 1.8, pA.z - 1.4);
      addProp(scene, "hosp_pillar", pD.x + 1.4, pD.z + 1.5);
      addProp(scene, "hosp_railing", center.x, gridToWorld(br + 6, bc + 4).z, { blockWalk: false });
      addProp(scene, "hosp_bench", pB.x, pB.z, { w: 2.5, d: 0.75, standable: true, standY: 0.75 });
      addProp(scene, "hosp_bench", pC.x, pC.z + 1.1, { w: 2.5, d: 0.75, rotY: Math.PI, standable: true, standY: 0.75 });
      addProp(scene, "hosp_stretcher", pA.x + 1.5, pA.z + 1.2, { w: 2.1, d: 1.0, standable: true, standY: 1.02 });
      addProp(scene, "hosp_stretcher", pC.x - 1.4, pC.z - 1.1, { w: 2.1, d: 1.0, rotY: 0.6, standable: true, standY: 1.02 });
      addProp(scene, "hosp_wheelchair", center.x - 0.8, center.z + 0.7, { w: 0.9, d: 0.9 });
      addProp(scene, "hosp_monitor", pD.x - 0.9, pD.z + 1.0, { w: 0.9, d: 0.8 });
      addProp(scene, "hosp_bed", pB.x + 1.7, pB.z - 0.8, { w: 1.25, d: 2.1, standable: true, standY: 0.95 });
      addProp(scene, "hosp_curtain", pD.x - 1.2, pD.z + 0.3, { blockWalk: false });
      addProp(scene, "hosp_teddy", pA.x + 0.9, pA.z + 0.4, { blockWalk: false });
      addProp(scene, "thungphi", pC.x + 1.5, pC.z, { w: 1.0, d: 1.0, standable: true, standY: 1.2 });
      addProp(scene, "dochuachay", pA.x + 2.8, pA.z + 0.8, { blockWalk: false });
      addProp(scene, "canhbao", center.x + 1.3, center.z - 0.5, { blockWalk: false });
      addProp(scene, "hangrao", pB.x, pB.z + 1.5, { w: 2.2, d: 0.4 });
    } else {
      addProp(scene, "banletan", pA.x, pA.z, { w: 2.8, d: 1.2, standable: true, standY: 1.2 });
      addProp(scene, "banco", pA.x + 2.4, pA.z + 1.2, { w: 2.3, d: 1.1, standable: true, standY: 1.15 });
      addProp(scene, "banghehs", pB.x, pB.z, { w: 1.9, d: 1.3, standable: true, standY: 1.04 });
      addProp(scene, "banghehs", pB.x + 2.0, pB.z + 0.7, { w: 1.9, d: 1.3, standable: true, standY: 1.04 });
      addProp(scene, "banghemaytinh", pC.x, pC.z, { w: 2.2, d: 1.4, standable: true, standY: 1.18 });
      addProp(scene, "serverrack", pD.x, pD.z, { w: 1.3, d: 1.05 });
      addProp(scene, "serverrack", pD.x, pD.z + 1.45, { w: 1.3, d: 1.05 });
      addProp(scene, "kesach", pB.x - 1.4, pB.z + 1.3, { w: 2.3, d: 0.85 });
      addProp(scene, "banthuvien", pC.x + 1.5, pC.z - 1.1, { w: 2.5, d: 1.2, standable: true, standY: 1.18 });
      addProp(scene, "thunggo", pA.x - 1.5, pA.z + 1.5, { w: 1.4, d: 1.4, standable: true, standY: 1.25 });
      addProp(scene, "pallet", pC.x - 1.6, pC.z + 1.2, { w: 1.85, d: 1.4, standable: true, standY: 1.05 });
      addProp(scene, "thungphi", pD.x - 1.6, pD.z + 0.9, { w: 1.0, d: 1.0, standable: true, standY: 1.2 });
      addProp(scene, "chaucay", pC.x + 0.2, pC.z + 1.4, { w: 0.95, d: 0.95 });
      addProp(scene, "chaucay", pA.x + 1.1, pA.z - 1.4, { w: 0.95, d: 0.95 });
      addProp(scene, "cotden", pD.x + 1.4, pD.z - 0.8, { w: 0.6, d: 0.6 });
      addProp(scene, "thungrac", pB.x + 1.2, pB.z - 1.2, { blockWalk: false });
      addProp(scene, "dochuachay", center.x + 1.6, center.z, { blockWalk: false });
      addProp(scene, "canhbao", center.x - 1.5, center.z + 0.6, { blockWalk: false });
      addProp(scene, "hangrao", pA.x, pA.z + 2.1, { w: 2.2, d: 0.4 });
    }
  }
}

function buildSealedDoorFrame(d, theme) {
  const frame = new THREE.Group();
  frame.position.set(d.x, 0, d.z); frame.rotation.y = d.rotY;
  const openW = 2.52, openH = 3.36;
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.55, roughness: 0.4 });
  const fillerMat = new THREE.MeshStandardMaterial({ color: theme.wall, roughness: 0.82 });
  const statusMat = new THREE.MeshBasicMaterial({ color: d.locked ? 0xef4444 : 0x22c55e });

  [-1, 1].forEach((side) => {
    const sideFillW = (CELL - openW) / 2 + 0.18;
    const filler = new THREE.Mesh(new THREE.BoxGeometry(sideFillW, WALL_H, CELL * 1.02), fillerMat);
    filler.position.set(side * (openW / 2 + sideFillW / 2 - 0.08), WALL_H / 2, 0); frame.add(filler);
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.18, openH + 0.14, 0.72), frameMat);
    jamb.position.set(side * (openW / 2 + 0.05), (openH + 0.14) / 2, 0); frame.add(jamb);
  });

  const headerH = WALL_H - openH + 0.08;
  const header = new THREE.Mesh(new THREE.BoxGeometry(CELL * 1.04, headerH, CELL * 1.02), fillerMat);
  header.position.set(0, openH + headerH / 2 - 0.04, 0); frame.add(header);

  const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.14, 0.82), statusMat);
  beacon.position.set(0, openH + 0.2, 0); frame.add(beacon);

  const pivot = new THREE.Group();
  pivot.position.set(-openW / 2, 0, 0); frame.add(pivot);
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(openW + 0.02, openH, 0.28), new THREE.MeshStandardMaterial({ color: currentStage === 2 ? 0x5c3c24 : 0x475569 }));
  leaf.position.set(openW / 2, openH / 2, 0); pivot.add(leaf);

  d.pivot = pivot; d.statusMat = statusMat;
  applyDoorVisualState(d);
  return frame;
}

function applyDoorVisualState(d) {
  if (!d.pivot) return;
  d.pivot.rotation.y = d.locked ? 0 : Math.PI * 0.52;
  if (d.statusMat) d.statusMat.color.setHex(d.locked ? 0xef4444 : 0x22c55e);
}

// =====================================================================
// SCENE, PREVIEW PHÒNG + QUÁI, MONSTER 3D & GAME LOOP
// =====================================================================
let scene, camera, renderer, monsterMesh, milkWaveMesh;
let gameRunning = false;
let pointerLocked = false;
let lastTime = performance.now();
let animClock = 0;
let dismissRotateHint = false;
let previewResizeFn = null;
let stagePreviewResizeFn = null;
let previewMonsterGroup = null;
let stagePreviewMonsterGroup = null;

const hpBarFill = document.getElementById("hp-bar-fill");
const hpEl = document.getElementById("hp-val");
const keysEl = document.getElementById("keys-val");

const player = { x: 0, y: PLAYER_EYE_H, z: 0, vy: 0, yaw: 0, pitch: 0, hp: 100, keysCount: 0, grounded: true, baseSpeed: 5.5, sprintSpeed: 8.9 };
const monster = { x: 0, y: 1.55, z: 0, speed: 6.25, skillTimer: MILK_COOLDOWN, milkActiveTimer: 0, milkTickTimer: 0 };

const input = {};
let isDragging = false;
let prevX = 0;

const touchState = { moveX: 0, moveY: 0, sprintToggle: false, openPulse: 0, joyId: null, lookId: null, lastLookX: 0, lastLookY: 0 };
const rotateHintEl = document.getElementById("rotate-hint");
const canvasEl = () => renderer && renderer.domElement;

function isTouchDevice() { return window.matchMedia("(hover: none) and (pointer: coarse)").matches; }
function isPortrait() { return window.innerHeight > window.innerWidth * 1.05; }
function isPointerLockSupported() { const el = canvasEl(); return Boolean(el && el.requestPointerLock && !isTouchDevice()); }
function requestGamePointerLock() { if (!gameRunning || !isPointerLockSupported()) return; try { canvasEl().requestPointerLock(); } catch (_) {} }
function releaseGamePointerLock() { try { if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock(); } catch (_) {} }
function syncCrosshair() { const ch = document.getElementById("crosshair"); if (ch) ch.classList.toggle("hidden", !(gameRunning && pointerLocked)); }

document.addEventListener("pointerlockchange", () => { pointerLocked = Boolean(document.pointerLockElement && document.pointerLockElement === canvasEl()); syncCrosshair(); });
document.addEventListener("pointerlockerror", () => { pointerLocked = false; syncCrosshair(); });

async function requestLandscapeLock() {
  try {
    if (document.documentElement.requestFullscreen && !document.fullscreenElement) await document.documentElement.requestFullscreen().catch(() => {});
    if (screen.orientation && screen.orientation.lock) await screen.orientation.lock("landscape").catch(() => {});
  } catch (_) {}
}

function syncRotateHint() {
  if (!rotateHintEl) return;
  rotateHintEl.classList.toggle("hidden", !(gameRunning && isTouchDevice() && isPortrait() && !dismissRotateHint));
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
  const isUiControl = (target) => Boolean(target && target.closest("#joy-zone, .mobile-actions, .hp-bar-wrap, #mc-inventory, .toast, #rotate-hint, .audio-toggle-btn"));

  const updateJoystick = (touch) => {
    const rect = joyZone.getBoundingClientRect();
    let dx = touch.clientX - (rect.left + rect.width / 2);
    let dy = touch.clientY - (rect.top + rect.height / 2);
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
    joyKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    touchState.moveX = dx / maxR; touchState.moveY = dy / maxR;
  };

  joyZone.addEventListener("touchstart", (e) => { if (!gameRunning || !isTouchDevice()) return; e.preventDefault(); const t = e.changedTouches[0]; touchState.joyId = t.identifier; updateJoystick(t); }, { passive: false });
  joyZone.addEventListener("touchmove", (e) => { if (!gameRunning || !isTouchDevice() || touchState.joyId === null) return; e.preventDefault(); const t = Array.from(e.changedTouches).find((x) => x.identifier === touchState.joyId); if (t) updateJoystick(t); }, { passive: false });
  const endJoy = (e) => { if (!Array.from(e.changedTouches).some((x) => x.identifier === touchState.joyId)) return; touchState.joyId = null; touchState.moveX = 0; touchState.moveY = 0; joyKnob.style.transform = "translate(-50%, -50%)"; };
  joyZone.addEventListener("touchend", endJoy); joyZone.addEventListener("touchcancel", endJoy);

  window.addEventListener("touchstart", (e) => {
    if (!gameRunning || !isTouchDevice() || touchState.lookId !== null) return;
    for (const t of Array.from(e.changedTouches)) {
      if (t.identifier === touchState.joyId || isUiControl(t.target)) continue;
      touchState.lookId = t.identifier; touchState.lastLookX = t.clientX; touchState.lastLookY = t.clientY; break;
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
  const endLook = (e) => { if (Array.from(e.changedTouches).some((x) => x.identifier === touchState.lookId)) touchState.lookId = null; };
  window.addEventListener("touchend", endLook); window.addEventListener("touchcancel", endLook);

  btnSprint?.addEventListener("click", () => { touchState.sprintToggle = !touchState.sprintToggle; btnSprint.classList.toggle("active", touchState.sprintToggle); });
  btnJump?.addEventListener("touchstart", (e) => { e.preventDefault(); input["Space"] = true; }, { passive: false });
  btnJump?.addEventListener("touchend", () => { input["Space"] = false; });
  btnOpen?.addEventListener("touchstart", (e) => { e.preventDefault(); touchState.openPulse = 0.35; input["KeyF"] = true; }, { passive: false });
  btnOpen?.addEventListener("touchend", () => { input["KeyF"] = false; });
}

const menuScreen = document.getElementById("menu-screen");
const endScreen = document.getElementById("end-screen");
const hud = document.getElementById("hud");
const milkAlert = document.getElementById("milk-alert");
const toastEl = document.getElementById("toast");
const mainMenuActions = document.querySelector(".menu-main-actions");
const playStagePanel = document.getElementById("play-stage-panel");
const monsterPanel = document.getElementById("monster-panel");

function showToast(msg) {
  toastEl.textContent = msg; toastEl.classList.remove("hidden");
  clearTimeout(showToast._t); showToast._t = setTimeout(() => toastEl.classList.add("hidden"), 2400);
}

function syncStagePickerUI() {
  document.querySelectorAll(".stage-btn").forEach((b) => b.classList.toggle("active", Number(b.dataset.stage) === currentStage));
  const playBtn = document.getElementById("btn-play");
  const descEl = document.getElementById("stage-desc");
  if (currentStage === 2) {
    if (playBtn) playBtn.textContent = "BẮT ĐẦU MÀN 2";
    if (descEl) descEl.textContent = "Preview Màn 2 (Bệnh Viện Bỏ Hoang) & quái vật. Rêu bám dày đặc, tìm chìa khóa mở cửa cuối.";
  } else {
    if (playBtn) playBtn.textContent = "BẮT ĐẦU MÀN 1";
    if (descEl) descEl.textContent = "Preview Màn 1 (Trường Học) & quái vật. Tìm chìa khóa mở cửa, nhảy lên bàn/tủ để né sóng sữa.";
  }
  buildStagePreviewScene();
}

function rebuildMonsterVisuals() {
  if (scene && monsterMesh) {
    const pos = monsterMesh.position.clone();
    const rot = monsterMesh.rotation.clone();
    scene.remove(monsterMesh);
    monsterMesh = createMonsterCutoutGroup();
    monsterMesh.position.copy(pos);
    monsterMesh.rotation.copy(rot);
    scene.add(monsterMesh);
  }
  if (previewMonsterGroup && previewMonsterGroup.parent) {
    const parent = previewMonsterGroup.parent;
    parent.remove(previewMonsterGroup);
    previewMonsterGroup = createMonsterCutoutGroup();
    previewMonsterGroup.scale.setScalar(0.85);
    parent.add(previewMonsterGroup);
  }
  if (stagePreviewMonsterGroup && stagePreviewMonsterGroup.parent) {
    const parent = stagePreviewMonsterGroup.parent;
    const pos = stagePreviewMonsterGroup.position.clone();
    parent.remove(stagePreviewMonsterGroup);
    stagePreviewMonsterGroup = createMonsterCutoutGroup();
    stagePreviewMonsterGroup.scale.setScalar(0.75);
    stagePreviewMonsterGroup.position.copy(pos);
    parent.add(stagePreviewMonsterGroup);
  }
}

function initMonsterPreview() {
  const wrap = document.getElementById("monster-3d-preview");
  if (!wrap) return;
  const pScene = new THREE.Scene();
  const w0 = wrap.clientWidth || 480, h0 = wrap.clientHeight || 225;
  const pCam = new THREE.PerspectiveCamera(42, w0 / h0, 0.1, 50);
  pCam.position.set(0, 0.2, 4.4);
  const pRen = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  pRen.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  pRen.setSize(w0, h0);
  wrap.innerHTML = ""; wrap.appendChild(pRen.domElement);

  pScene.add(new THREE.AmbientLight(0xffffff, 1.1));
  const dir = new THREE.DirectionalLight(0xe0f2fe, 1.1); dir.position.set(3, 4, 5); pScene.add(dir);

  const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.25, 0.16, 32), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
  ped.position.y = -1.52; pScene.add(ped);

  previewMonsterGroup = createMonsterCutoutGroup();
  previewMonsterGroup.scale.setScalar(0.85);
  pScene.add(previewMonsterGroup);

  previewResizeFn = () => {
    const w = wrap.clientWidth, h = wrap.clientHeight;
    if (!w || !h) return;
    pCam.aspect = w / h; pCam.updateProjectionMatrix(); pRen.setSize(w, h);
  };

  (function loop() {
    requestAnimationFrame(loop);
    if (previewMonsterGroup) {
      previewMonsterGroup.rotation.y += 0.018;
      previewMonsterGroup.position.y = Math.sin(performance.now() * 0.003) * 0.07;
    }
    pRen.render(pScene, pCam);
  })();
}

let stagePreviewRenderer = null, stagePreviewScene = null, stagePreviewCamera = null, stagePreviewLoopStarted = false;

function buildStagePreviewScene() {
  const wrap = document.getElementById("stage-preview-wrap");
  if (!wrap) return;
  const w0 = wrap.clientWidth || 480, h0 = wrap.clientHeight || 225;

  if (!stagePreviewRenderer) {
    stagePreviewScene = new THREE.Scene();
    stagePreviewCamera = new THREE.PerspectiveCamera(48, w0 / h0, 0.1, 80);
    stagePreviewRenderer = new THREE.WebGLRenderer({ antialias: true });
    stagePreviewRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    stagePreviewRenderer.setSize(w0, h0);
    wrap.innerHTML = ""; wrap.appendChild(stagePreviewRenderer.domElement);
    stagePreviewResizeFn = () => {
      const w = wrap.clientWidth, h = wrap.clientHeight;
      if (!w || !h) return;
      stagePreviewCamera.aspect = w / h; stagePreviewCamera.updateProjectionMatrix(); stagePreviewRenderer.setSize(w, h);
    };
  }

  while (stagePreviewScene.children.length > 0) stagePreviewScene.remove(stagePreviewScene.children[0]);
  const isHospital = currentStage === 2;
  const theme = isHospital ? ROOM_THEMES.hosp_ward : ROOM_THEMES.classroom;
  stagePreviewScene.background = new THREE.Color(isHospital ? 0x101813 : 0x111a2b);

  stagePreviewScene.add(new THREE.AmbientLight(0xffffff, 0.95));
  const dir = new THREE.DirectionalLight(theme.light, 1.0); dir.position.set(6, 9, 7); stagePreviewScene.add(dir);

  const floor = new THREE.Mesh(new THREE.BoxGeometry(10, 0.3, 8), new THREE.MeshStandardMaterial({ color: theme.floor }));
  floor.position.y = -0.15; stagePreviewScene.add(floor);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(10, 3.6, 0.35), new THREE.MeshStandardMaterial({ color: theme.wall }));
  backWall.position.set(0, 1.8, -3.8); stagePreviewScene.add(backWall);

  const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.6, 8), new THREE.MeshStandardMaterial({ color: theme.trim }));
  sideWall.position.set(-4.8, 1.8, 0); stagePreviewScene.add(sideWall);

  const propA = makeDetailedProp(isHospital ? "hosp_bed" : "banco");
  propA.position.set(-2.2, 0, -0.6); stagePreviewScene.add(propA);
  const propB = makeDetailedProp(isHospital ? "hosp_monitor" : "serverrack");
  propB.position.set(2.5, 0, -1.5); stagePreviewScene.add(propB);

  stagePreviewMonsterGroup = createMonsterCutoutGroup();
  stagePreviewMonsterGroup.scale.setScalar(0.72);
  stagePreviewMonsterGroup.position.set(0.3, 1.05, 0.3);
  stagePreviewScene.add(stagePreviewMonsterGroup);

  stagePreviewCamera.position.set(0.4, 3.1, 7.6);
  stagePreviewCamera.lookAt(0, 1.1, -0.4);

  if (!stagePreviewLoopStarted) {
    stagePreviewLoopStarted = true;
    (function loop() {
      requestAnimationFrame(loop);
      if (stagePreviewMonsterGroup) {
        stagePreviewMonsterGroup.rotation.y = Math.sin(performance.now() * 0.0014) * 0.45;
      }
      stagePreviewRenderer.render(stagePreviewScene, stagePreviewCamera);
    })();
  }
}

document.getElementById("btn-open-play").addEventListener("click", () => {
  mainMenuActions.classList.add("hidden");
  monsterPanel.classList.add("hidden");
  playStagePanel.classList.remove("hidden");
  syncStagePickerUI();
  setTimeout(() => { if (stagePreviewResizeFn) stagePreviewResizeFn(); }, 30);
});

document.getElementById("btn-open-monster").addEventListener("click", () => {
  mainMenuActions.classList.add("hidden");
  playStagePanel.classList.add("hidden");
  monsterPanel.classList.remove("hidden");
  setTimeout(() => { if (previewResizeFn) previewResizeFn(); }, 30);
});

document.getElementById("btn-back-main-menu").addEventListener("click", () => {
  playStagePanel.classList.add("hidden");
  mainMenuActions.classList.remove("hidden");
});

document.getElementById("btn-back-from-monster").addEventListener("click", () => {
  monsterPanel.classList.add("hidden");
  mainMenuActions.classList.remove("hidden");
});

document.querySelectorAll(".stage-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    currentStage = Number(btn.dataset.stage) === 2 ? 2 : 1;
    syncStagePickerUI();
  });
});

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
  container.innerHTML = ""; container.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(isHospital ? 0xd9e4d2 : 0xffffff, isHospital ? 0.52 : 0.68));
  const dir = new THREE.DirectionalLight(isHospital ? 0xb7d1b0 : 0xf8fafc, 0.7);
  dir.position.set(30, 50, 30); scene.add(dir);

  buildStylishRooms(scene);
  populateFurniture6Rooms(scene);

  for (const k of keys) {
    const holder = new THREE.Group(); holder.position.set(k.x, 1.25, k.z); holder.add(makeKey3D()); scene.add(holder); k.holder = holder;
  }
  for (const d of doors) {
    const g = worldToGrid(d.x, d.z); const room = getRoomAtGrid(g.r, g.c);
    scene.add(buildSealedDoorFrame(d, ROOM_THEMES[room.theme] || ROOM_THEMES.lobby));
  }

  monsterMesh = createMonsterCutoutGroup();
  scene.add(monsterMesh);

  milkWaveMesh = new THREE.Mesh(new THREE.BoxGeometry(COLS * CELL, 1.0, ROWS * CELL), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.72 }));
  milkWaveMesh.position.set(0, -5, 0); scene.add(milkWaveMesh);

  const sp = gridToWorld(4, 2);
  player.x = sp.x; player.z = sp.z; player.y = PLAYER_EYE_H; player.vy = 0; player.pitch = 0; player.hp = 100; player.keysCount = 0;
  const mp = gridToWorld(6, 6);
  monster.x = mp.x; monster.z = mp.z; monster.y = 1.55; monster.speed = isHospital ? 6.55 : 6.25;
  monster.skillTimer = MILK_COOLDOWN; monster.milkActiveTimer = 0;

  updateHud();
}

function getPropHeightAt(x, z) {
  let h = 0;
  for (const p of elevatedProps) {
    if (x >= p.minX - 0.52 && x <= p.maxX + 0.52 && z >= p.minZ - 0.52 && z <= p.maxZ + 0.52 && p.topY > h) h = p.topY;
  }
  return h;
}

function isBlocked(x, z, footY = 0) {
  const g = worldToGrid(x, z);
  if (g.r < 0 || g.c < 0 || g.r >= ROWS || g.c >= COLS || grid[g.r][g.c] === 1) return true;
  for (const d of doors) if (d.locked && Math.hypot(x - d.x, z - d.z) < 1.8) return true;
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
  milkAlert.style.animation = "none"; void milkAlert.offsetWidth;
  milkAlert.style.animation = "milkPopFade 1s ease-out forwards";
  setTimeout(() => milkAlert.classList.add("hidden"), 1000);
  monster.milkActiveTimer = MILK_DURATION;
  monster.milkTickTimer = 0;
  showToast("PHUN SỮA! Nhảy lên bàn/tủ/băng ca ngay!");
}

function updateHud() {
  const hp = Math.max(0, Math.min(100, player.hp));
  if (hpEl) hpEl.textContent = Math.ceil(hp);
  if (hpBarFill) hpBarFill.style.width = `${hp}%`;
  if (keysEl) keysEl.textContent = player.keysCount;
  const keySlot = document.getElementById("mc-key-slot");
  if (keySlot) keySlot.classList.toggle("has-key", player.keysCount > 0);
}

function endGame(won, msg, caughtByMonster = false) {
  gameRunning = false;
  pointerLocked = false;
  releaseGamePointerLock();
  syncCrosshair();
  resetMobileInputs();
  syncRotateHint();
  stopLoopingAudio();

  if (won) playOneShotAudio("win");
  else if (caughtByMonster) playOneShotAudio("caught");
  else playOneShotAudio("lose");

  hud.classList.add("hidden");
  endScreen.classList.remove("hidden");
  document.getElementById("end-title").textContent = won ? "Thoát thành công!" : "Bị hạ gục!";
  document.getElementById("end-desc").textContent = msg;
  document.getElementById("btn-next-stage")?.classList.toggle("hidden", !(won && currentStage === 1));
}

function update(dt) {
  animClock += dt;
  for (const item of animatedMeshes) {
    if (item.type === "spin") item.mesh.rotation.y += dt * 1.6;
    else if (item.type === "pulse") { const s = 0.92 + Math.sin(animClock * 4.5) * 0.12; item.mesh.scale.set(s, s, s); }
    else if (item.type === "blink") item.mesh.visible = Math.sin(animClock * 7 + (item.offset || 0)) > -0.2;
  }
  if (!gameRunning) return;

  if (touchState.openPulse > 0) touchState.openPulse = Math.max(0, touchState.openPulse - dt);
  if (input["KeyQ"]) player.yaw += 2.2 * dt;
  if (input["KeyE"]) player.yaw -= 2.2 * dt;

  const speed = (input["ShiftLeft"] || input["ShiftRight"] || touchState.sprintToggle) ? player.sprintSpeed : player.baseSpeed;
  let f = isTouchDevice() ? -touchState.moveY : 0, s = isTouchDevice() ? touchState.moveX : 0;
  if (input["KeyW"] || input["ArrowUp"]) f += 1;
  if (input["KeyS"] || input["ArrowDown"]) f -= 1;
  if (input["KeyD"] || input["ArrowRight"]) s += 1;
  if (input["KeyA"] || input["ArrowLeft"]) s -= 1;

  const currentFootY = Math.max(0, player.y - PLAYER_EYE_H);
  if (f || s) {
    const len = Math.hypot(f, s); f /= len; s /= len;
    const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
    moveWithSlide(player, (-sin * f + cos * s) * speed * dt, (-cos * f - sin * s) * speed * dt, currentFootY);
  }

  const eyeFloor = PLAYER_EYE_H + getPropHeightAt(player.x, player.z);
  if (player.y > eyeFloor + 0.05) player.grounded = false;
  if (input["Space"] && player.grounded) { player.vy = 7.6; player.grounded = false; }
  player.vy -= 18 * dt; player.y += player.vy * dt;
  if (player.y <= eyeFloor && player.vy <= 0) { player.y = eyeFloor; player.vy = 0; player.grounded = true; }

  camera.position.set(player.x, player.y, player.z);
  camera.rotation.order = "YXZ"; camera.rotation.y = player.yaw; camera.rotation.x = player.pitch;

  for (const k of keys) {
    if (k.collected) continue;
    k.holder.rotation.y += dt * 2.5;
    if (Math.hypot(player.x - k.x, player.z - k.z) < 2.2) { k.collected = true; k.holder.visible = false; player.keysCount++; showToast(`Đã nhặt chìa khóa Phòng ${k.roomId}!`); }
  }

  for (const d of doors) {
    if (d.locked && player.keysCount > 0 && Math.hypot(player.x - d.x, player.z - d.z) < 2.9) {
      if (input["KeyF"] || touchState.openPulse > 0 || Math.hypot(player.x - d.x, player.z - d.z) < 1.95) {
        d.locked = false; player.keysCount--; applyDoorVisualState(d);
        showToast(d.roomId === 6 ? "Đã mở khóa cửa cuối!" : `Đã mở khóa cửa Phòng ${d.roomId}!`);
      }
    }
  }

  if (exitPos && Math.hypot(player.x - exitPos.x, player.z - exitPos.z) < 2.6) {
    const finalDoor = doors[doors.length - 1];
    if (currentStage === 2 && finalDoor && finalDoor.locked) showToast("Cửa phòng cuối đang khóa!");
    else { endGame(true, currentStage === 2 ? "Chiến thắng Màn 2!" : "Bạn đã vượt qua Màn 1!"); return; }
  }

  if (monster.milkActiveTimer <= 0) {
    monster.skillTimer -= dt;
    if (monster.skillTimer <= 0) { triggerMilkSkill(); monster.skillTimer = MILK_COOLDOWN; }
  }

  if (monster.milkActiveTimer > 0) {
    monster.milkActiveTimer = Math.max(0, monster.milkActiveTimer - dt);
    milkWaveMesh.position.y = 0.45;
    monster.milkTickTimer += dt;
    if (monster.milkTickTimer >= 1.0) {
      monster.milkTickTimer -= 1.0;
      const onProp = getPropHeightAt(player.x, player.z) >= 0.55 && player.y >= 2.15;
      if (!onProp) { player.hp -= 5; showToast("Dính sóng sữa! -5 HP"); }
    }
  } else {
    milkWaveMesh.position.y = -5;
  }

  const dxm = player.x - monster.x, dzm = player.z - monster.z;
  const distM = Math.hypot(dxm, dzm) || 1;
  moveWithSlide(monster, (dxm / distM) * monster.speed * dt, (dzm / distM) * monster.speed * dt, 0);
  monsterMesh.position.set(monster.x, monster.y, monster.z);
  monsterMesh.lookAt(player.x, monster.y, player.z);

  updateGameplayAudio();

  if (distM < 1.35) { endGame(false, "SigMa Hưng đã bắt được bạn!", true); return; }
  if (player.hp <= 0) { endGame(false, "Bạn đã hết máu vì làn sóng sữa!", false); return; }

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

async function startCurrentStage() {
  menuScreen.classList.add("hidden"); endScreen.classList.add("hidden"); hud.classList.remove("hidden");
  resetMobileInputs(); initGameScene(); gameRunning = true; lastTime = performance.now();
  if (isTouchDevice()) await requestLandscapeLock(); else requestGamePointerLock();
  syncRotateHint(); syncCrosshair();
  showToast(currentStage === 2 ? "Màn 2: Bệnh Viện Bỏ Hoang" : "Màn 1: Trường Học");
}

document.getElementById("btn-play").addEventListener("click", startCurrentStage);
document.getElementById("btn-next-stage")?.addEventListener("click", async () => { currentStage = 2; syncStagePickerUI(); await startCurrentStage(); });
document.getElementById("btn-try-landscape")?.addEventListener("click", async () => { await requestLandscapeLock(); syncRotateHint(); });
document.getElementById("btn-dismiss-rotate")?.addEventListener("click", () => { dismissRotateHint = true; syncRotateHint(); });
document.getElementById("btn-back-menu").addEventListener("click", () => {
  stopLoopingAudio(); releaseGamePointerLock(); endScreen.classList.add("hidden"); menuScreen.classList.remove("hidden");
});

window.addEventListener("keydown", (e) => { input[e.code] = true; });
window.addEventListener("keyup", (e) => { input[e.code] = false; });
window.addEventListener("mousedown", (e) => {
  if (!gameRunning || isTouchDevice()) return;
  if (e.target && e.target.closest("button, .ui-panel, #rotate-hint, .hp-bar-wrap, #mc-inventory, .audio-toggle-btn")) return;
  isDragging = true; prevX = e.clientX; if (!pointerLocked) requestGamePointerLock();
});
window.addEventListener("mouseup", () => { isDragging = false; });
window.addEventListener("mousemove", (e) => {
  if (!gameRunning) return;
  if (pointerLocked) { player.yaw -= e.movementX * 0.0024; player.pitch = Math.max(-1.35, Math.min(1.35, player.pitch - e.movementY * 0.0024)); return; }
  if (!isDragging) return;
  player.yaw -= (e.clientX - prevX) * 0.0055; prevX = e.clientX;
});

window.addEventListener("resize", () => {
  syncRotateHint();
  if (previewResizeFn) previewResizeFn();
  if (stagePreviewResizeFn) stagePreviewResizeFn();
  if (!renderer || !camera) return;
  camera.aspect = window.innerWidth / Math.max(1, window.innerHeight); camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight);
});

window.addEventListener("orientationchange", () => {
  setTimeout(() => { syncRotateHint(); if (previewResizeFn) previewResizeFn(); if (stagePreviewResizeFn) stagePreviewResizeFn(); }, 180);
});

syncAudioButtons();
initMonsterPreview();
buildStagePreviewScene();
animate();
initMobileControls();
