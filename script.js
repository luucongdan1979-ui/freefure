// =====================================================================
// SIGMA HƯNG - MÀN 1 (GIỮ NGUYÊN ĐỒ VẬT) + MÀN 2 (BỆNH VIỆN BỎ HOANG)
// + MONSTER 3D EXTRUDE THEO HÌNH HIEN.PNG + PREVIEW PHÒNG/QUÁI + RPG UI
// =====================================================================

const CELL = 4.8;
const WALL_H = 4.2;
const PLAYER_EYE_H = 1.65;
const MILK_COOLDOWN = 10.0;

let currentStage = 1;
let stage2Unlocked = false;
let selectedStageForPreview = 1;

const ROOM_THEMES = {
  lobby:     { floor: 0x3b4656, wall: 0x5c6b80, trim: 0x1e293b, light: 0xfff3dc, accent: 0x38bdf8, ceiling: 0x1b2330 },
  classroom: { floor: 0x41524b, wall: 0x627a70, trim: 0x1f3a2e, light: 0xf8fafc, accent: 0x4ade80, ceiling: 0x1d2924 },
  lab:       { floor: 0x25334a, wall: 0x3c5273, trim: 0x0f2942, light: 0xdbeafe, accent: 0x22d3ee, ceiling: 0x111a2b },
  library:   { floor: 0x4d3b2d, wall: 0x6e5440, trim: 0x2c1e14, light: 0xfde68a, accent: 0xf59e0b, ceiling: 0x241912 },
  storage:   { floor: 0x44464d, wall: 0x5e626b, trim: 0xd97706, light: 0xfef3c7, accent: 0xfacc15, ceiling: 0x232529 },
  exit:      { floor: 0x253d34, wall: 0x3b6152, trim: 0x16a34a, light: 0xdcfce7, accent: 0x22c55e, ceiling: 0x12241d },
};

const HOSPITAL_THEMES = {
  corridor:  { floor: 0x2b312d, wall: 0x5e665c, trim: 0x1f2d23, light: 0xcbe3d4, accent: 0x4d7c0f, ceiling: 0x161b18, moss: 0x3f6212 },
  triage:    { floor: 0x2d3431, wall: 0x666e64, trim: 0x24332a, light: 0xd9f99d, accent: 0x65a30d, ceiling: 0x171d19, moss: 0x365314 },
  ward:      { floor: 0x28302c, wall: 0x576156, trim: 0x1d2b22, light: 0xbef264, accent: 0x4d7c0f, ceiling: 0x141916, moss: 0x3f6212 },
  pharmacy:  { floor: 0x2a332f, wall: 0x5d675d, trim: 0x1e2e26, light: 0xa7f3d0, accent: 0x15803d, ceiling: 0x151b18, moss: 0x166534 },
  surgery:   { floor: 0x242d2b, wall: 0x4e5954, trim: 0x172622, light: 0x99f6e4, accent: 0x0f766e, ceiling: 0x111715, moss: 0x14532d },
  morgueExit:{ floor: 0x2b2523, wall: 0x524944, trim: 0x3f1d1d, light: 0xfca5a5, accent: 0xdc2626, ceiling: 0x171110, moss: 0x3f6212 },
};

const STAGE1_ROOMS = [
  { id: 1, name: "Sảnh Chính",   theme: "lobby",     gr: 0, gc: 0, locked: false, hasKey: true,  isExit: false },
  { id: 2, name: "Phòng Học A",  theme: "classroom", gr: 0, gc: 1, locked: true,  hasKey: true,  isExit: false },
  { id: 3, name: "Phòng Tin 1",  theme: "lab",       gr: 0, gc: 2, locked: false, hasKey: true,  isExit: false },
  { id: 4, name: "Thư Viện",     theme: "library",   gr: 1, gc: 2, locked: true,  hasKey: true,  isExit: false },
  { id: 5, name: "Kho Thiết Bị", theme: "storage",   gr: 1, gc: 1, locked: false, hasKey: false, isExit: false },
  { id: 6, name: "Lối Thoát",    theme: "exit",      gr: 1, gc: 0, locked: true,  hasKey: false, isExit: true  },
];

// Màn 2: 6 khu bệnh viện nối qua dãy lan can; 1 số cửa mở, 1 số khóa, CỬA CUỐI BẮT BUỘC KHÓA để thoát
const STAGE2_ROOMS = [
  { id: 1, name: "Lan Can Tiếp Đón", theme: "corridor",   gr: 0, gc: 0, locked: false, hasKey: true,  isExit: false },
  { id: 2, name: "Phòng Cấp Cứu",    theme: "triage",     gr: 0, gc: 1, locked: true,  hasKey: true,  isExit: false },
  { id: 3, name: "Khu Điều Trị B",    theme: "ward",       gr: 0, gc: 2, locked: false, hasKey: true,  isExit: false },
  { id: 4, name: "Dược Phòng Rêu",    theme: "pharmacy",   gr: 1, gc: 2, locked: true,  hasKey: true,  isExit: false },
  { id: 5, name: "Phòng Mổ Bỏ Hoang", theme: "surgery",    gr: 1, gc: 1, locked: false, hasKey: false, isExit: false },
  { id: 6, name: "Cửa Thoát Khóa",    theme: "morgueExit", gr: 1, gc: 0, locked: true,  hasKey: false, isExit: true  },
];

let activeRooms = STAGE1_ROOMS;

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

// Tùy chọn nạp GLB nếu có file trong thư mục, tự fallback về procedural 3D chi tiết
const gltfLoader = (typeof THREE.GLTFLoader === "function") ? new THREE.GLTFLoader() : null;
const glbCache = new Map();

function tryAttachExternalGLB(holder, fileName, scale = 1) {
  if (!gltfLoader || !fileName) return;
  if (glbCache.has(fileName)) {
    const cached = glbCache.get(fileName);
    if (cached) {
      holder.clear();
      const clone = cached.clone(true);
      clone.scale.setScalar(scale);
      holder.add(clone);
    }
    return;
  }
  glbCache.set(fileName, null);
  gltfLoader.load(
    `assets/${fileName}`,
    (gltf) => {
      glbCache.set(fileName, gltf.scene);
      holder.clear();
      const clone = gltf.scene.clone(true);
      clone.scale.setScalar(scale);
      holder.add(clone);
    },
    undefined,
    () => {}
  );
}

// =====================================================================
// TẠO QUÁI 3D ĐÙN KHỐI THEO HÌNH DÁNG HIEN.PNG (KHÔNG PHẢI HỘP CHỮ NHẬT)
// =====================================================================
function createContourExtrudeMonster(img, { width = 2.1, height = 3.1, depth = 0.65, faceTint = 0xffffff, edgeColor = 0x1a1f24 } = {}) {
  const group = new THREE.Group();
  const canvas = document.createElement("canvas");
  const W = 96;
  const H = 128;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(img, 0, 0, W, H);
  const data = ctx.getImageData(0, 0, W, H).data;

  // Tìm mask silhouette của quái (alpha > 35 hoặc không phải nền trắng/đen thuần quá sáng)
  const mask = new Uint8Array(W * H);
  let hasAlpha = false;
  for (let i = 0; i < W * H; i++) {
    if (data[i * 4 + 3] < 240) { hasAlpha = true; break; }
  }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const idx = (y * W + x) * 4;
      const r = data[idx], g = data[idx + 1], b = data[idx + 2], a = data[idx + 3];
      const lum = (r + g + b) / 3;
      const active = hasAlpha ? a > 40 : (a > 40 && lum < 246);
      mask[y * W + x] = active ? 1 : 0;
    }
  }

  // Tạo các dải khối đùn độ dày động theo mật độ ảnh (phần giữa dày hơn, rìa mỏng hơn)
  const edgeMat = new THREE.MeshStandardMaterial({
    color: edgeColor,
    roughness: 0.72,
    metalness: 0.18,
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.encoding = THREE.SRGBColorSpace;

  const cellW = width / W;
  const cellH = height / H;

  // Gom từng hàng ngang thành các đoạn liền mạch để tối ưu số mesh mà vẫn bám sát silhouette
  const segments = [];
  for (let y = 0; y < H; y++) {
    let x = 0;
    while (x < W) {
      while (x < W && !mask[y * W + x]) x++;
      if (x >= W) break;
      const startX = x;
      while (x < W && mask[y * W + x]) x++;
      const endX = x;
      segments.push({ y, startX, endX });
    }
  }

  if (segments.length > 0) {
    const segGeo = new THREE.BoxGeometry(1, 1, 1);
    const inst = new THREE.InstancedMesh(segGeo, edgeMat, segments.length);
    const dummy = new THREE.Object3D();

    segments.forEach((seg, idx) => {
      const span = seg.endX - seg.startX;
      const centerX = ((seg.startX + seg.endX) / 2 - W / 2) * cellW;
      const centerY = (H / 2 - seg.y - 0.5) * cellH;
      const normY = 1 - Math.abs((seg.y / H) * 2 - 1);
      const segDepth = Math.max(0.14, depth * (0.45 + 0.55 * Math.min(1, span / 24) * (0.65 + 0.35 * normY)));

      dummy.position.set(centerX, centerY, 0);
      dummy.scale.set(Math.max(cellW, span * cellW * 1.04), cellH * 1.18, segDepth);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  }

  // Mặt trước & mặt sau cắt theo alpha/silhouette của hien.png
  const faceMat = new THREE.MeshStandardMaterial({
    map: tex,
    color: faceTint,
    alphaTest: 0.15,
    transparent: true,
    side: THREE.DoubleSide,
    roughness: 0.5,
  });

  const frontPlane = new THREE.Mesh(new THREE.PlaneGeometry(width, height), faceMat);
  frontPlane.position.z = depth * 0.52;
  group.add(frontPlane);

  const backPlane = new THREE.Mesh(new THREE.PlaneGeometry(width, height), faceMat);
  backPlane.rotation.y = Math.PI;
  backPlane.position.z = -depth * 0.52;
  group.add(backPlane);

  return group;
}

// =====================================================================
// TEXTURES CHO MÀN 1 & MÀN 2 (RÊU BÁM, VẾT Ố, BÊ TÔNG BỆNH VIỆN)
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

  if (mossy) {
    // Vết ố ẩm mốc + rêu bám loang lổ
    for (let i = 0; i < 24; i++) {
      const mx = (i * 53) % 256;
      const my = (i * 97) % 256;
      const rad = 14 + (i % 26);
      const grad = ctx.createRadialGradient(mx, my, 2, mx, my, rad);
      grad.addColorStop(0, i % 3 === 0 ? "rgba(63, 98, 18, 0.55)" : "rgba(28, 25, 23, 0.45)");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(mx, my, rad, 0, Math.PI * 2);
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

function makeHospitalWallTexture(baseHex, mossHex) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#" + baseHex.toString(16).padStart(6, "0");
  ctx.fillRect(0, 0, 256, 256);

  // Vệt nước chảy dọc từ trần xuống + rêu bám chân tường
  for (let i = 0; i < 18; i++) {
    const x = (i * 31) % 256;
    const h = 70 + (i % 5) * 32;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "rgba(15, 23, 18, 0.48)");
    g.addColorStop(1, "rgba(15, 23, 18, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 12 + (i % 10), h);
  }

  const mossColor = "#" + mossHex.toString(16).padStart(6, "0");
  for (let i = 0; i < 20; i++) {
    const x = (i * 47) % 256;
    const y = 175 + (i % 4) * 20;
    const r = 16 + (i % 22);
    const rg = ctx.createRadialGradient(x, y, 2, x, y, r);
    rg.addColorStop(0, mossColor);
    rg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Vết nứt
  ctx.strokeStyle = "rgba(10, 14, 12, 0.65)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(40, 20); ctx.lineTo(65, 78); ctx.lineTo(52, 130); ctx.lineTo(84, 185);
  ctx.moveTo(190, 60); ctx.lineTo(166, 120); ctx.lineTo(182, 170);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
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
    ctx.moveTo(x, 32); ctx.lineTo(x + 12, 32); ctx.lineTo(x + 24, 0); ctx.lineTo(x + 12, 0);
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
// ĐỒ VẬT MÀN 1 (GIỮ NGUYÊN) + ĐỒ VẬT BỆNH VIỆN BỎ HOANG MÀN 2 (RẤT CHI TIẾT)
// =====================================================================
function makeDetailedProp(type) {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x9a6434, roughness: 0.72 });
  const darkWood = new THREE.MeshStandardMaterial({ color: 0x54341c, roughness: 0.82 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.55, roughness: 0.4 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.65, roughness: 0.35 });
  const screenMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const mossMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.95 });
  const rustMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.88, metalness: 0.25 });

  const addPart = (w, h, d, mat, x, y, z, rx = 0, ry = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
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
  } else if (type === "chaucay") {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.33, 0.66, 16), new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.8 }));
    pot.position.y = 0.33;
    g.add(pot);
    addPart(0.98, 0.08, 0.98, darkWood, 0, 0.64, 0);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.78 });
    const l1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 0), leafMat); l1.position.set(0, 1.12, 0);
    const l2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), mossMat); l2.position.set(0.28, 1.38, 0.14);
    g.add(l1, l2);
  } else if (type === "thungrac") {
    const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.29, 0.76, 16), metal); bin.position.y = 0.38; g.add(bin);
  } else if (type === "banco") {
    addPart(2.3, 0.12, 1.08, wood, 0, 1.08, 0);
    [[-1.02, -0.45], [1.02, -0.45], [-1.02, 0.45], [1.02, 0.45]].forEach(([x, z]) => addPart(0.1, 1.06, 0.1, metal, x, 0.53, z));
  } else if (type === "gheco") {
    addPart(0.76, 0.1, 0.72, darkWood, 0, 0.56, 0);
    addPart(0.76, 0.58, 0.1, darkWood, 0, 0.88, -0.32);
    [[-0.31, -0.28], [0.31, -0.28], [-0.31, 0.28], [0.31, 0.28]].forEach(([x, z]) => addPart(0.08, 0.54, 0.08, metal, x, 0.27, z));
  } else if (type === "banghehs") {
    addPart(1.9, 0.1, 0.78, wood, 0, 0.98, -0.25);
    addPart(1.9, 0.1, 0.64, wood, 0, 0.55, 0.42);
    [[-0.84, -0.25], [0.84, -0.25]].forEach(([x, z]) => addPart(0.1, 0.96, 0.74, metal, x, 0.48, z));
  } else if (type === "banghemaytinh") {
    addPart(2.2, 0.12, 0.98, wood, 0, 1.1, -0.15);
    addPart(0.88, 0.52, 0.07, darkMetal, 0, 1.44, -0.38);
    addPart(0.79, 0.44, 0.03, screenMat, 0, 1.44, -0.34);
    addPart(0.68, 0.1, 0.62, darkWood, 0, 0.6, 0.65);
  } else if (type === "dongho") {
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.14, 24), darkMetal); rim.rotation.x = Math.PI / 2; rim.position.y = 2.6;
    const face = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.16, 24), new THREE.MeshStandardMaterial({ color: 0xf8fafc })); face.rotation.x = Math.PI / 2; face.position.y = 2.6;
    g.add(rim, face);
  } else if (type === "bangden") {
    addPart(3.55, 1.42, 0.16, new THREE.MeshStandardMaterial({ color: 0x064e3b }), 0, 2.15, 0);
  } else if (type === "kesach") {
    addPart(2.36, 2.5, 0.12, darkWood, 0, 1.25, -0.35);
    [0.12, 0.76, 1.4, 2.04, 2.5].forEach((y) => addPart(2.4, 0.09, 0.78, darkWood, 0, y, 0));
  } else if (type === "banthuvien") {
    addPart(2.65, 0.14, 1.28, wood, 0, 1.1, 0);
    [[-1.18, -0.52], [1.18, -0.52], [-1.18, 0.52], [1.18, 0.52]].forEach(([x, z]) => addPart(0.14, 1.06, 0.14, darkWood, x, 0.53, z));
  } else if (type === "ghebac") {
    addPart(1.06, 0.12, 0.96, metal, 0, 0.86, 0);
    [[-0.46, -0.38], [0.46, -0.38], [-0.46, 0.38], [0.46, 0.38]].forEach(([x, z]) => addPart(0.09, 0.86, 0.09, metal, x, 0.43, z));
  } else if (type === "den") {
    addPart(1.9, 0.1, 0.62, metal, 0, WALL_H - 0.1, 0);
    const bulb = addPart(1.74, 0.08, 0.46, new THREE.MeshBasicMaterial({ color: 0xd9f99d }), 0, WALL_H - 0.18, 0);
    animatedMeshes.push({ mesh: bulb, type: "flicker", offset: Math.random() * 10 });
  } else if (type === "thunggo") {
    addPart(1.38, 1.24, 1.38, new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.85 }), 0, 0.62, 0);
  } else if (type === "thang") {
    const warn = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.55 });
    [-0.46, 0.46].forEach((x) => addPart(0.08, 1.88, 0.08, warn, x, 0.94, 0));
  } else if (type === "kesat") {
    [0.12, 0.72, 1.32, 1.92, 2.42].forEach((y) => addPart(2.38, 0.08, 0.98, rustMat, 0, y, 0));
  } else if (type === "xeday") {
    // Xe đẩy y tế / xe lăn bệnh viện chi tiết
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, metalness: 0.45, roughness: 0.65 });
    addPart(0.95, 0.12, 0.92, frameMat, 0, 0.52, 0);
    addPart(0.92, 0.68, 0.12, frameMat, 0, 0.88, -0.4);
    addPart(0.84, 0.07, 0.14, darkMetal, 0, 1.26, -0.42);
    [-0.46, 0.46].forEach((x) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 18), darkMetal);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.34, 0.04);
      g.add(wheel);
      const smallW = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.07, 12), darkMetal);
      smallW.rotation.z = Math.PI / 2;
      smallW.position.set(x, 0.14, 0.44);
      g.add(smallW);
    });
  } else if (type === "dochuachay") {
    addPart(1.18, 1.35, 0.5, new THREE.MeshStandardMaterial({ color: 0x7f1d1d }), 0, 1.25, 0);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.68, 12), new THREE.MeshStandardMaterial({ color: 0xb91c1c }));
    tank.position.set(0, 0.52, 0.35);
    g.add(tank);
  } else if (type === "bien") {
    addPart(2.2, 0.68, 0.24, new THREE.MeshBasicMaterial({ color: 0x16a34a }), 0, 2.95, 0);
  } else if (type === "canhbao") {
    addPart(0.68, 0.12, 0.68, darkMetal, 0, 0.06, 0);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.18, 14), new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xb45309 }));
    b.position.y = 0.68;
    g.add(b);
  } else if (type === "hangrao") {
    const hazardMat = new THREE.MeshStandardMaterial({ map: makeHazardTexture(), roughness: 0.6 });
    addPart(2.25, 0.22, 0.22, hazardMat, 0, 0.96, 0);
    [-0.96, 0.96].forEach((x) => addPart(0.14, 1.12, 0.14, darkMetal, x, 0.56, 0));
  } else if (type === "tham") {
    addPart(2.9, 0.04, 1.88, new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.95 }), 0, 0.02, 0);
  } else if (type === "cotden") {
    addPart(0.52, 0.26, 0.52, darkMetal, 0, 0.13, 0);
    addPart(0.14, 2.95, 0.14, metal, 0, 1.52, 0);
    const bulb = addPart(0.38, 0.38, 0.38, new THREE.MeshBasicMaterial({ color: 0xfef08a }), 0, 3.06, 0);
    animatedMeshes.push({ mesh: bulb, type: "pulse" });
  } else if (type === "serverrack") {
    addPart(1.32, 2.45, 1.08, darkMetal, 0, 1.225, 0);
  } else if (type === "denban") {
    addPart(0.42, 0.08, 0.42, darkMetal, 0, 0.04, 0);
    addPart(0.36, 0.15, 0.26, new THREE.MeshBasicMaterial({ color: 0xfde68a }), 0.05, 0.59, 0);
  } else if (type === "thungphi") {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 1.2, 18), rustMat); drum.position.y = 0.6; g.add(drum);
  } else if (type === "pallet") {
    addPart(1.85, 0.16, 1.44, wood, 0, 0.08, 0);
    addPart(1.56, 0.88, 1.18, new THREE.MeshStandardMaterial({ color: 0xca8a04 }), 0, 0.6, 0);
  } else if (type === "denthothat") {
    const sign = addPart(1.55, 0.44, 0.18, new THREE.MeshBasicMaterial({ color: 0xdc2626 }), 0, 2.86, 0);
    animatedMeshes.push({ mesh: sign, type: "pulse" });
  } else if (type === "tuhoso") {
    addPart(1.3, 1.85, 0.68, metal, 0, 0.925, 0);
  } else if (type === "manhinhphu") {
    addPart(1.45, 0.82, 0.1, darkMetal, 0, 2.25, 0);
    addPart(1.34, 0.72, 0.04, new THREE.MeshBasicMaterial({ color: 0x22c55e }), 0, 2.25, 0.05);
  } else if (type === "bangca") {
    // Băng ca phủ bạt xanh/xám + khung sắt rỉ
    addPart(2.45, 0.14, 1.05, metal, 0, 0.78, 0);
    [[-1.08, -0.44], [1.08, -0.44], [-1.08, 0.44], [1.08, 0.44]].forEach(([x, z]) => addPart(0.08, 0.76, 0.08, darkMetal, x, 0.38, z));
    const tarpMat = new THREE.MeshStandardMaterial({ color: 0x1e6f5c, roughness: 0.75 });
    addPart(2.38, 0.24, 1.0, tarpMat, 0, 0.96, 0);
    const bodyBump = new THREE.Mesh(new THREE.CapsuleGeometry ? new THREE.CylinderGeometry(0.24, 0.26, 1.65, 12) : new THREE.BoxGeometry(1.65, 0.32, 0.52), tarpMat);
    if (bodyBump.geometry.type === "CylinderGeometry") bodyBump.rotation.z = Math.PI / 2;
    bodyBump.position.set(-0.08, 1.16, 0);
    g.add(bodyBump);
  } else if (type === "rembenhvien") {
    const curtainMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, side: THREE.DoubleSide, roughness: 0.9 });
    for (let i = -3; i <= 3; i++) {
      addPart(0.32, 2.55, 0.14, curtainMat, i * 0.34, 1.45, Math.sin(i) * 0.08);
    }
    addPart(2.6, 0.07, 0.12, metal, 0, 2.75, 0);
  } else if (type === "binhoxy") {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.55, 16), new THREE.MeshStandardMaterial({ color: 0x0369a1, metalness: 0.5, roughness: 0.35 }));
    tank.position.set(0, 0.9, 0);
    g.add(tank);
    addPart(0.62, 0.12, 0.62, darkMetal, 0, 0.08, 0);
  } else if (type === "cotbenhvien") {
    addPart(0.76, WALL_H, 0.76, new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 }), 0, WALL_H / 2, 0);
    addPart(0.84, 1.25, 0.84, mossMat, 0, 0.62, 0);
  } else if (type === "ghecho_bv") {
    const seat = new THREE.MeshStandardMaterial({ color: 0x115e59, roughness: 0.85 });
    addPart(2.55, 0.12, 0.68, seat, 0, 0.58, 0);
    addPart(2.55, 0.55, 0.1, seat, 0, 0.9, -0.28);
    [-1.12, 1.12].forEach((x) => addPart(0.1, 0.58, 0.62, metal, x, 0.29, 0));
  } else if (type === "ray_lan_can") {
    // Dãy lan can tay vịn bệnh viện nối các khu
    const rail = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.5, metalness: 0.3 });
    addPart(3.8, 0.14, 0.12, rail, 0, 1.18, 0);
    addPart(3.8, 0.08, 0.15, new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }), 0, 1.25, 0);
    [-1.75, 0, 1.75].forEach((x) => addPart(0.1, 0.16, 0.18, darkMetal, x, 1.18, -0.06));
  } else {
    addPart(1.4, 1.0, 1.0, wood, 0, 0.5, 0);
  }

  return g;
}

function addProp(scene, fileName, type, x, z, { w = 1.6, d = 1.0, rotY = 0, standable = false, standY = 1.15, blockWalk = true }) {
  const holder = new THREE.Group();
  holder.position.set(x, 0, z);
  holder.rotation.y = rotY;
  scene.add(holder);

  const fb = makeDetailedProp(type);
  holder.add(fb);
  tryAttachExternalGLB(holder, fileName, 1);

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

function buildMazeRooms(stage = 1) {
  currentStage = stage;
  activeRooms = stage === 2 ? STAGE2_ROOMS : STAGE1_ROOMS;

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
    doors.push({ roomId: b.id, locked: b.locked, isFinalExit: Boolean(b.isExit), x: dp.x, z: dp.z, rotY, pivot: null, statusMat: null });
  }
}

function buildStylishRooms(scene, stage = 1) {
  const roomW = ROOM_C * CELL;
  const roomD = ROOM_R * CELL;
  const isHospital = stage === 2;

  for (const room of activeRooms) {
    const theme = isHospital
      ? (HOSPITAL_THEMES[room.theme] || HOSPITAL_THEMES.corridor)
      : (ROOM_THEMES[room.theme] || ROOM_THEMES.lobby);
    const center = gridToWorld(room.gr * ROOM_R + ROOM_R / 2 - 0.5, room.gc * ROOM_C + ROOM_C / 2 - 0.5);

    const floorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(roomW, roomD),
      new THREE.MeshStandardMaterial({
        map: makeTileTexture(theme.floor, theme.trim, theme.accent, isHospital),
        roughness: isHospital ? 0.9 : 0.76,
      })
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(center.x, 0.01, center.z);
    scene.add(floorMesh);

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(roomW, roomD),
      new THREE.MeshStandardMaterial({ color: theme.ceiling, roughness: 0.94, side: THREE.DoubleSide })
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(center.x, WALL_H + 0.02, center.z);
    scene.add(ceiling);

    [-roomD * 0.25, 0, roomD * 0.25].forEach((offsetZ) => {
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(roomW * 0.96, 0.24, 0.34),
        new THREE.MeshStandardMaterial({ color: theme.trim, roughness: 0.78 })
      );
      beam.position.set(center.x, WALL_H - 0.12, center.z + offsetZ);
      scene.add(beam);
    });

    const light = new THREE.PointLight(theme.light, isHospital ? 0.58 : 0.78, CELL * 7.2);
    light.position.set(center.x, WALL_H - 0.55, center.z);
    scene.add(light);

    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(roomW * 0.48, 0.06, 0.18),
      new THREE.MeshBasicMaterial({ color: isHospital ? 0x84cc16 : theme.accent })
    );
    strip.position.set(center.x, WALL_H - 0.06, center.z);
    scene.add(strip);

    // Dãy lan can nối dọc hành lang bệnh viện ở Màn 2
    if (isHospital) {
      const railGeo = new THREE.BoxGeometry(roomW * 0.86, 0.14, 0.12);
      const railMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.65, metalness: 0.25 });
      const railFront = new THREE.Mesh(railGeo, railMat);
      railFront.position.set(center.x, 1.18, center.z - roomD * 0.38);
      scene.add(railFront);
      const railBack = new THREE.Mesh(railGeo, railMat);
      railBack.position.set(center.x, 1.18, center.z + roomD * 0.38);
      scene.add(railBack);
    }
  }

  const wallGeo = new THREE.BoxGeometry(CELL, WALL_H, CELL);
  const baseTrimGeo = new THREE.BoxGeometry(CELL * 1.03, 0.34, CELL * 1.03);
  const midBandGeo = new THREE.BoxGeometry(CELL * 1.015, 0.14, CELL * 1.015);
  const crownGeo = new THREE.BoxGeometry(CELL * 1.03, 0.22, CELL * 1.03);

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (grid[r][c] !== 1) continue;
      const room = getRoomAtGrid(r, c);
      const theme = isHospital
        ? (HOSPITAL_THEMES[room.theme] || HOSPITAL_THEMES.corridor)
        : (ROOM_THEMES[room.theme] || ROOM_THEMES.lobby);
      const pos = gridToWorld(r, c);

      const wallMat = isHospital
        ? new THREE.MeshStandardMaterial({ map: makeHospitalWallTexture(theme.wall, theme.moss || 0x3f6212), roughness: 0.92 })
        : new THREE.MeshStandardMaterial({ color: theme.wall, roughness: 0.82 });

      const w = new THREE.Mesh(wallGeo, wallMat);
      w.position.set(pos.x, WALL_H / 2, pos.z);
      scene.add(w);

      const baseTrim = new THREE.Mesh(baseTrimGeo, new THREE.MeshStandardMaterial({ color: isHospital ? 0x365314 : theme.trim, roughness: 0.82 }));
      baseTrim.position.set(pos.x, 0.17, pos.z);
      scene.add(baseTrim);

      const midBand = new THREE.Mesh(midBandGeo, new THREE.MeshStandardMaterial({ color: isHospital ? 0x2563eb : theme.accent, roughness: 0.65 }));
      midBand.position.set(pos.x, 1.18, pos.z);
      scene.add(midBand);

      const crown = new THREE.Mesh(crownGeo, new THREE.MeshStandardMaterial({ color: theme.trim, roughness: 0.75 }));
      crown.position.set(pos.x, WALL_H - 0.1, pos.z);
      scene.add(crown);
    }
  }

  if (exitPos) {
    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.5, WALL_H, 18, 1, true),
      new THREE.MeshBasicMaterial({ color: isHospital ? 0xef4444 : 0x22c55e, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
    );
    beacon.position.set(exitPos.x, WALL_H / 2, exitPos.z);
    scene.add(beacon);
    animatedMeshes.push({ mesh: beacon, type: "spin" });

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.08, 10, 28),
      new THREE.MeshBasicMaterial({ color: isHospital ? 0xf87171 : 0x4ade80 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(exitPos.x, 0.08, exitPos.z);
    scene.add(ring);
  }
}

function populateFurnitureStage1(scene) {
  for (const room of STAGE1_ROOMS) {
    const br = room.gr * ROOM_R;
    const bc = room.gc * ROOM_C;
    const pA = gridToWorld(br + 2, bc + 2);
    const pB = gridToWorld(br + 5, bc + 2);
    const pC = gridToWorld(br + 5, bc + 5);
    const pD = gridToWorld(br + 2, bc + 6);
    const center = gridToWorld(br + 4, bc + 4);

    addProp(scene, "den.glb", "den", center.x, center.z, { w: 1.8, d: 0.6, blockWalk: false });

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
}

function populateFurnitureHospital(scene) {
  for (const room of STAGE2_ROOMS) {
    const br = room.gr * ROOM_R;
    const bc = room.gc * ROOM_C;
    const pA = gridToWorld(br + 2, bc + 2);
    const pB = gridToWorld(br + 5, bc + 2);
    const pC = gridToWorld(br + 5, bc + 5);
    const pD = gridToWorld(br + 2, bc + 6);
    const center = gridToWorld(br + 4, bc + 4);

    // Đèn trần bệnh viện + cột trụ rêu bám dọc hành lang
    addProp(scene, "den.glb", "den", center.x, center.z, { w: 1.8, d: 0.6, blockWalk: false });
    addProp(scene, "cotbenhvien.glb", "cotbenhvien", pA.x - 1.8, pA.z - 1.4, { w: 0.8, d: 0.8 });
    addProp(scene, "cotbenhvien.glb", "cotbenhvien", pC.x + 1.8, pC.z + 1.4, { w: 0.8, d: 0.8 });
    addProp(scene, "ray_lan_can.glb", "ray_lan_can", center.x, br + 1.05, { w: 3.6, d: 0.3, blockWalk: false });
    addProp(scene, "ray_lan_can.glb", "ray_lan_can", center.x, br + ROOM_R - 1.05, { w: 3.6, d: 0.3, blockWalk: false });

    // Dãy ghế chờ hai bên hành lang giống ảnh bệnh viện bỏ hoang
    addProp(scene, "ghecho_bv.glb", "ghecho_bv", pB.x, pB.z, { w: 2.5, d: 0.8, standable: true, standY: 0.72 });
    addProp(scene, "ghecho_bv.glb", "ghecho_bv", pB.x, pB.z + 1.35, { w: 2.5, d: 0.8, standable: true, standY: 0.72 });
    addProp(scene, "ghecho_bv.glb", "ghecho_bv", pD.x, pD.z + 0.9, { w: 2.5, d: 0.8, standable: true, standY: 0.72, rotY: Math.PI });

    // Băng ca, xe lăn, rèm xanh, bình oxy, máy theo dõi
    addProp(scene, "bangca.glb", "bangca", pA.x, pA.z, { w: 2.45, d: 1.1, standable: true, standY: 1.32, rotY: 0.22 });
    addProp(scene, "bangca.glb", "bangca", pC.x, pC.z, { w: 2.45, d: 1.1, standable: true, standY: 1.32, rotY: -0.35 });
    addProp(scene, "xeday.glb", "xeday", center.x - 0.8, center.z + 0.5, { w: 1.15, d: 1.0, rotY: 0.65 });
    addProp(scene, "rembenhvien.glb", "rembenhvien", pA.x - 1.3, pA.z + 1.5, { w: 2.4, d: 0.4, rotY: Math.PI / 2 });
    addProp(scene, "binhoxy.glb", "binhoxy", pD.x - 1.1, pD.z, { w: 0.7, d: 0.7 });
    addProp(scene, "manhinhphu.glb", "manhinhphu", pD.x, pD.z - 1.1, { w: 1.5, d: 0.3, blockWalk: false });
    addProp(scene, "dochuachay.glb", "dochuachay", pB.x + 1.6, pB.z, { w: 1.1, d: 0.6, blockWalk: false });
    addProp(scene, "thungphi.glb", "thungphi", pC.x + 1.4, pC.z - 0.7, { w: 1.0, d: 1.0, standable: true, standY: 1.2 });
    addProp(scene, "kesat.glb", "kesat", pD.x + 1.2, pD.z + 1.4, { w: 2.2, d: 0.9 });
    addProp(scene, "canhbao.glb", "canhbao", center.x + 1.5, center.z - 0.6, { w: 0.8, d: 0.8, blockWalk: false });

    if (room.isExit) {
      addProp(scene, "denthothat.glb", "denthothat", exitPos.x, exitPos.z + 1.35, { w: 1.6, d: 0.3, blockWalk: false });
      addProp(scene, "hangrao.glb", "hangrao", pA.x, pA.z + 0.6, { w: 2.25, d: 0.5 });
      addProp(scene, "binhoxy.glb", "binhoxy", exitPos.x - 1.75, exitPos.z + 0.9, { w: 0.7, d: 0.7 });
      addProp(scene, "bangca.glb", "bangca", pB.x, pB.z - 0.4, { w: 2.4, d: 1.1, standable: true, standY: 1.32 });
    }
  }
}

function buildSealedDoorFrame(d, theme) {
  const frame = new THREE.Group();
  frame.position.set(d.x, 0, d.z);
  frame.rotation.y = d.rotY;

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.55, roughness: 0.4 });
  const sealMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.9 });
  const fillerMat = new THREE.MeshStandardMaterial({ color: theme.wall, roughness: 0.86 });
  const trimMat = new THREE.MeshStandardMaterial({ color: theme.trim, roughness: 0.65 });
  const handleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.22 });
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

  const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.16, 0.84), statusMat);
  beacon.position.set(0, openH + 0.2, 0);
  frame.add(beacon);

  const pivot = new THREE.Group();
  pivot.position.set(-openW / 2, 0, 0);
  frame.add(pivot);

  const leaf = new THREE.Mesh(new THREE.BoxGeometry(openW + 0.02, openH, 0.28), new THREE.MeshStandardMaterial({ color: 0x5c4028, roughness: 0.75 }));
  leaf.position.set(openW / 2, openH / 2, 0);
  pivot.add(leaf);

  const panel = new THREE.Mesh(new THREE.BoxGeometry(openW - 0.34, openH - 0.4, 0.08), trimMat);
  panel.position.set(openW / 2, openH / 2, 0.15);
  pivot.add(panel);

  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.12), handleMat);
  handle.position.set(openW - 0.35, 1.5, 0.24);
  pivot.add(handle);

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
// SCENE, PREVIEW PHÒNG + QUÁI, MONSTER 3D, CONTROLS & LOOP
// =====================================================================
let scene, camera, renderer, monsterMesh, milkWaveMesh;
let gameRunning = false;
let pointerLocked = false;
let lastTime = performance.now();
let animClock = 0;
let dismissRotateHint = false;
let previewResizeFn = null;
let stagePreviewAnimId = null;

const minimapCanvas = document.getElementById("minimap-canvas");
const minimapCtx = minimapCanvas ? minimapCanvas.getContext("2d") : null;
const hpBarFill = document.getElementById("hp-bar-fill");
const hpEl = document.getElementById("hp-val");
const keysEl = document.getElementById("keys-val");

const texLoader = new THREE.TextureLoader();
const hienTex = texLoader.load("hien.png");
let hienImageLoaded = null;

const imgProbe = new Image();
imgProbe.crossOrigin = "anonymous";
imgProbe.onload = () => {
  hienImageLoaded = imgProbe;
  rebuildMonsterPreviews();
};
imgProbe.src = "hien.png";

const player = {
  x: 0, y: PLAYER_EYE_H, z: 0, vy: 0, yaw: 0, pitch: 0,
  hp: 100, keysCount: 0, grounded: true,
  baseSpeed: 5.5, sprintSpeed: 8.9,
};

const monster = {
  x: 0, y: 1.65, z: 0,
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
  if (gameRunning && isTouchDevice() && isPortrait() && !dismissRotateHint) rotateHintEl.classList.remove("hidden");
  else rotateHintEl.classList.add("hidden");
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
    Boolean(target && target.closest("#joy-zone, .mobile-actions, .hp-bar-wrap, #minimap-wrap, #mc-inventory, .toast, #rotate-hint"));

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
const previewScreen = document.getElementById("preview-screen");
const endScreen = document.getElementById("end-screen");
const hud = document.getElementById("hud");
const milkAlert = document.getElementById("milk-alert");
const toastEl = document.getElementById("toast");

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove("hidden");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toastEl.classList.add("hidden"), 2400);
}

function syncStageUnlockUI() {
  const s2Btn = document.getElementById("stage-2-btn");
  const s2Badge = document.getElementById("stage-2-badge");
  const s2Desc = document.getElementById("stage-2-desc");
  if (!s2Btn) return;

  if (stage2Unlocked) {
    s2Btn.classList.remove("locked");
    if (s2Badge) s2Badge.textContent = "MÀN 2";
    if (s2Desc) s2Desc.textContent = "Lan can rêu bám • Cửa cuối khóa";
  } else {
    s2Btn.classList.add("locked");
    if (s2Badge) s2Badge.textContent = "🔒 MÀN 2";
    if (s2Desc) s2Desc.textContent = "Hoàn thành Màn 1 để mở khóa";
  }
}

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-content").forEach((c) => c.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
    if (btn.dataset.tab === "monster" && previewResizeFn) setTimeout(previewResizeFn, 30);
  });
});

document.getElementById("stage-1-btn").addEventListener("click", () => {
  selectedStageForPreview = 1;
  document.getElementById("stage-1-btn").classList.add("selected");
  document.getElementById("stage-2-btn").classList.remove("selected");
});

document.getElementById("stage-2-btn").addEventListener("click", () => {
  if (!stage2Unlocked) {
    showToast("Màn 2 đang khóa! Hoàn thành Màn 1 hoặc bấm Mở khóa Test.");
    return;
  }
  selectedStageForPreview = 2;
  document.getElementById("stage-2-btn").classList.add("selected");
  document.getElementById("stage-1-btn").classList.remove("selected");
});

document.getElementById("btn-unlock-stage2").addEventListener("click", () => {
  stage2Unlocked = true;
  syncStageUnlockUI();
  selectedStageForPreview = 2;
  document.getElementById("stage-2-btn").classList.add("selected");
  document.getElementById("stage-1-btn").classList.remove("selected");
  showToast("Đã mở khóa Màn 2: Bệnh Viện Bỏ Hoang!");
});

let menuMonsterGroup = null;
let menuMonsterScene = null;

function buildMonsterDisplay(opts) {
  if (hienImageLoaded) {
    return createContourExtrudeMonster(hienImageLoaded, opts);
  }
  const fallback = new THREE.Mesh(
    new THREE.BoxGeometry(opts.width || 1.9, opts.height || 2.8, 0.35),
    new THREE.MeshStandardMaterial({ map: hienTex, transparent: true, alphaTest: 0.2, side: THREE.DoubleSide })
  );
  return fallback;
}

function rebuildMonsterPreviews() {
  if (menuMonsterScene && menuMonsterGroup) {
    menuMonsterScene.remove(menuMonsterGroup);
    menuMonsterGroup = buildMonsterDisplay({ width: 2.15, height: 3.0, depth: 0.72, edgeColor: 0x334155 });
    menuMonsterScene.add(menuMonsterGroup);
  }
}

function initMonsterPreview() {
  const wrap = document.getElementById("monster-3d-preview");
  if (!wrap) return;

  const pScene = new THREE.Scene();
  const w0 = wrap.clientWidth || 480;
  const h0 = wrap.clientHeight || 260;

  const pCam = new THREE.PerspectiveCamera(42, w0 / h0, 0.1, 50);
  pCam.position.set(0, 0.2, 5.2);

  const pRen = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  pRen.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  pRen.setSize(w0, h0);
  wrap.innerHTML = "";
  wrap.appendChild(pRen.domElement);

  pScene.add(new THREE.AmbientLight(0xffffff, 1.05));
  const keyLight = new THREE.DirectionalLight(0xfef08a, 1.25);
  keyLight.position.set(3, 4, 5);
  pScene.add(keyLight);

  const rimLight = new THREE.PointLight(0x38bdf8, 1.0, 12);
  rimLight.position.set(-2.5, 1.5, -2.5);
  pScene.add(rimLight);

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(1.25, 1.38, 0.2, 32),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.35 })
  );
  base.position.y = -1.68;
  pScene.add(base);

  menuMonsterScene = pScene;
  menuMonsterGroup = buildMonsterDisplay({ width: 2.15, height: 3.0, depth: 0.72, edgeColor: 0x334155 });
  pScene.add(menuMonsterGroup);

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
    if (menuMonsterGroup) {
      menuMonsterGroup.rotation.y += 0.018;
      menuMonsterGroup.position.y = Math.sin(performance.now() * 0.003) * 0.08;
    }
    pRen.render(pScene, pCam);
  })();
}

function openStagePreview(stage) {
  if (stage === 2 && !stage2Unlocked) {
    showToast("Cần hoàn thành Màn 1 trước khi vào Màn 2!");
    return;
  }
  selectedStageForPreview = stage;
  menuScreen.classList.add("hidden");
  previewScreen.classList.remove("hidden");

  const isHospital = stage === 2;
  document.getElementById("preview-stage-title").textContent = isHospital ? "PREVIEW MÀN 2 • BỆNH VIỆN" : "PREVIEW MÀN 1 • 6 PHÒNG";
  document.getElementById("preview-stage-sub").textContent = isHospital
    ? "Lan can rêu bám nối các phòng • Nhặt chìa mở cửa • Cửa phòng cuối khóa bắt buộc"
    : "Giữ nguyên đồ vật gốc • Nhặt chìa mở cửa • Nhảy lên bàn/tủ né sóng sữa";
  document.getElementById("preview-brief").textContent = isHospital
    ? "Cảnh báo: Hành lang bệnh viện phủ rêu, nhiều băng ca/xe lăn/cột trụ. Phải lấy chìa khóa mở các phòng khóa và mở cửa cuối để chiến thắng."
    : "Mục tiêu: Tìm chìa khóa mở cửa, nhảy lên bàn/tủ/bậc khi PHUN SỮA, tiến tới Lối Thoát để mở khóa Màn 2.";

  if (stagePreviewAnimId) cancelAnimationFrame(stagePreviewAnimId);

  const roomWrap = document.getElementById("room-3d-preview");
  const monWrap = document.getElementById("stage-monster-preview");
  roomWrap.innerHTML = "";
  monWrap.innerHTML = "";

  // Preview phòng 3D
  const rScene = new THREE.Scene();
  rScene.background = new THREE.Color(isHospital ? 0x111815 : 0x0d1626);
  const rCam = new THREE.PerspectiveCamera(48, (roomWrap.clientWidth || 360) / (roomWrap.clientHeight || 220), 0.1, 60);
  rCam.position.set(7.5, 5.2, 8.2);
  rCam.lookAt(0, 1.1, 0);

  const rRen = new THREE.WebGLRenderer({ antialias: true });
  rRen.setSize(roomWrap.clientWidth || 360, roomWrap.clientHeight || 220);
  roomWrap.appendChild(rRen.domElement);

  rScene.add(new THREE.AmbientLight(0xffffff, 0.85));
  const rDir = new THREE.DirectionalLight(isHospital ? 0xbef264 : 0xe0f2fe, 0.9);
  rDir.position.set(8, 12, 8);
  rScene.add(rDir);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 14),
    new THREE.MeshStandardMaterial({ map: makeTileTexture(isHospital ? 0x2b312d : 0x3b4656, 0x1f2d23, 0x65a30d, isHospital), roughness: 0.88 })
  );
  floor.rotation.x = -Math.PI / 2;
  rScene.add(floor);

  const wallMat = new THREE.MeshStandardMaterial({
    map: isHospital ? makeHospitalWallTexture(0x5e665c, 0x3f6212) : null,
    color: isHospital ? 0xffffff : 0x5c6b80,
    roughness: 0.88,
  });
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(14, 4.2, 0.5), wallMat);
  backWall.position.set(0, 2.1, -6.5);
  rScene.add(backWall);
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 4.2, 14), wallMat);
  leftWall.position.set(-6.5, 2.1, 0);
  rScene.add(leftWall);

  if (isHospital) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(11, 0.14, 0.14), new THREE.MeshStandardMaterial({ color: 0x2563eb }));
    rail.position.set(0, 1.2, -5.9);
    rScene.add(rail);
    const bed = makeDetailedProp("bangca");
    bed.position.set(-2.2, 0, -2.5);
    rScene.add(bed);
    const cart = makeDetailedProp("xeday");
    cart.position.set(2.4, 0, -1.6);
    rScene.add(cart);
    const pillar = makeDetailedProp("cotbenhvien");
    pillar.position.set(3.5, 0, -5.5);
    rScene.add(pillar);
  } else {
    const desk = makeDetailedProp("banletan");
    desk.position.set(-1.6, 0, -2.2);
    rScene.add(desk);
    const plant = makeDetailedProp("chaucay");
    plant.position.set(2.6, 0, -2.6);
    rScene.add(plant);
  }

  // Preview quái 3D
  const mScene = new THREE.Scene();
  mScene.background = new THREE.Color(0x09101a);
  const mCam = new THREE.PerspectiveCamera(42, (monWrap.clientWidth || 240) / (monWrap.clientHeight || 220), 0.1, 50);
  mCam.position.set(0, 0.2, 5.1);

  const mRen = new THREE.WebGLRenderer({ antialias: true });
  mRen.setSize(monWrap.clientWidth || 240, monWrap.clientHeight || 220);
  monWrap.appendChild(mRen.domElement);

  mScene.add(new THREE.AmbientLight(0xffffff, 1.05));
  const mDir = new THREE.DirectionalLight(0xfef08a, 1.2);
  mDir.position.set(3, 5, 4);
  mScene.add(mDir);

  const mObj = buildMonsterDisplay({ width: 2.1, height: 2.95, depth: 0.7, edgeColor: isHospital ? 0x3f6212 : 0x334155 });
  mScene.add(mObj);

  const renderPreview = () => {
    stagePreviewAnimId = requestAnimationFrame(renderPreview);
    mObj.rotation.y += 0.02;
    rRen.render(rScene, rCam);
    mRen.render(mScene, mCam);
  };
  renderPreview();
}

function initGameScene(stage = 1) {
  buildMazeRooms(stage);

  const isHospital = stage === 2;
  scene = new THREE.Scene();
  scene.background = new THREE.Color(isHospital ? 0x0c1310 : 0x0b101b);
  scene.fog = new THREE.FogExp2(isHospital ? 0x0c1310 : 0x0b101b, isHospital ? 0.032 : 0.02);

  camera = new THREE.PerspectiveCamera(75, window.innerWidth / Math.max(1, window.innerHeight), 0.1, 220);
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  const container = document.getElementById("game-container");
  container.innerHTML = "";
  container.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(isHospital ? 0xd9f99d : 0xffffff, isHospital ? 0.52 : 0.68));
  const dir = new THREE.DirectionalLight(isHospital ? 0xbef264 : 0xf8fafc, isHospital ? 0.58 : 0.72);
  dir.position.set(30, 50, 30);
  scene.add(dir);

  buildStylishRooms(scene, stage);
  if (isHospital) populateFurnitureHospital(scene);
  else populateFurnitureStage1(scene);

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
    const theme = isHospital
      ? (HOSPITAL_THEMES[room.theme] || HOSPITAL_THEMES.corridor)
      : (ROOM_THEMES[room.theme] || ROOM_THEMES.lobby);
    scene.add(buildSealedDoorFrame(d, theme));
  }

  monsterMesh = buildMonsterDisplay({
    width: 2.1,
    height: 3.15,
    depth: 0.75,
    edgeColor: isHospital ? 0x365314 : 0x111827,
  });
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
  monster.x = mp.x; monster.z = mp.z; monster.y = 1.65;
  monster.skillTimer = MILK_COOLDOWN; monster.milkActiveTimer = 0;

  const stageTag = document.getElementById("stage-hud-tag");
  if (stageTag) stageTag.textContent = isHospital ? "MÀN 2 • BỆNH VIỆN" : "MÀN 1 • 6 PHÒNG";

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
  showToast("PHUN SỮA! Nhảy lên bàn/băng ca/ghế ngay!");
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
        minimapCtx.fillStyle = currentStage === 2 ? "rgba(132, 204, 22, 0.24)" : "rgba(148, 163, 184, 0.24)";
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

function endGame(won, msg) {
  gameRunning = false;
  pointerLocked = false;
  releaseGamePointerLock();
  syncCrosshair();
  resetMobileInputs();
  syncRotateHint();
  hud.classList.add("hidden");
  endScreen.classList.remove("hidden");

  const ribbon = document.getElementById("end-ribbon");
  ribbon.textContent = won ? "WINNER" : "LOSER";
  ribbon.classList.toggle("loser-ribbon", !won);

  document.getElementById("end-title").textContent = won ? "Thoát thành công!" : "Bị hạ gục!";
  document.getElementById("end-desc").textContent = msg;

  const nextBtn = document.getElementById("btn-next-stage");
  if (won && currentStage === 1) {
    stage2Unlocked = true;
    syncStageUnlockUI();
    nextBtn.classList.remove("hidden");
  } else {
    nextBtn.classList.add("hidden");
  }
}

function update(dt) {
  animClock += dt;
  for (const item of animatedMeshes) {
    if (item.type === "spin") item.mesh.rotation.y += dt * 1.6;
    else if (item.type === "pulse") {
      const s = 0.92 + Math.sin(animClock * 4.5) * 0.12;
      item.mesh.scale.set(s, s, s);
    } else if (item.type === "flicker") {
      item.mesh.visible = Math.sin(animClock * 17 + (item.offset || 0)) > -0.55;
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
        showToast(d.isFinalExit ? "Đã mở khóa Cửa Cuối Bệnh Viện!" : `Đã mở khóa cửa Phòng ${d.roomId}!`);
      }
    }
  }

  if (exitPos && Math.hypot(player.x - exitPos.x, player.z - exitPos.z) < 2.6) {
    const finalDoor = doors.find((d) => d.isFinalExit);
    if (finalDoor && finalDoor.locked) {
      showToast("Cửa cuối đang khóa! Cần chìa khóa để mở cửa chiến thắng!");
    } else {
      if (currentStage === 1) {
        endGame(true, "Bạn đã vượt qua Màn 1! Màn 2 (Bệnh Viện Bỏ Hoang) đã được mở khóa.");
      } else {
        endGame(true, "WINNER! Bạn đã mở khóa cửa cuối và sống sót rời khỏi Bệnh Viện Bỏ Hoang!");
      }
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
  } else {
    milkWaveMesh.position.y = -5;
  }

  const dxm = player.x - monster.x;
  const dzm = player.z - monster.z;
  const distM = Math.hypot(dxm, dzm) || 1;
  moveWithSlide(monster, (dxm / distM) * monster.speed * dt, (dzm / distM) * monster.speed * dt, 0);
  monsterMesh.position.set(monster.x, monster.y, monster.z);
  monsterMesh.lookAt(player.x, monster.y, player.z);

  if (distM < 1.35) { endGame(false, "SigMa Hưng đã bắt được bạn!"); return; }
  if (player.hp <= 0) { endGame(false, "Bạn đã hết máu vì làn sóng sữa!"); return; }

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

async function startStageGameplay(stage) {
  if (stagePreviewAnimId) { cancelAnimationFrame(stagePreviewAnimId); stagePreviewAnimId = null; }
  menuScreen.classList.add("hidden");
  previewScreen.classList.add("hidden");
  endScreen.classList.add("hidden");
  hud.classList.remove("hidden");
  resetMobileInputs();
  initGameScene(stage);
  gameRunning = true;
  lastTime = performance.now();
  if (isTouchDevice()) await requestLandscapeLock();
  else requestGamePointerLock();
  syncRotateHint();
  syncCrosshair();
}

document.getElementById("btn-open-preview").addEventListener("click", () => openStagePreview(selectedStageForPreview));
document.getElementById("btn-preview-back").addEventListener("click", () => {
  if (stagePreviewAnimId) { cancelAnimationFrame(stagePreviewAnimId); stagePreviewAnimId = null; }
  previewScreen.classList.add("hidden");
  menuScreen.classList.remove("hidden");
});
document.getElementById("btn-start-stage").addEventListener("click", () => startStageGameplay(selectedStageForPreview));

document.getElementById("btn-next-stage").addEventListener("click", () => openStagePreview(2));
document.getElementById("btn-retry-stage").addEventListener("click", () => startStageGameplay(currentStage));

document.getElementById("btn-try-landscape")?.addEventListener("click", async () => { await requestLandscapeLock(); syncRotateHint(); });
document.getElementById("btn-dismiss-rotate")?.addEventListener("click", () => { dismissRotateHint = true; syncRotateHint(); });
document.getElementById("btn-back-menu").addEventListener("click", () => {
  releaseGamePointerLock();
  endScreen.classList.add("hidden");
  menuScreen.classList.remove("hidden");
  syncStageUnlockUI();
});

window.addEventListener("keydown", (e) => { input[e.code] = true; });
window.addEventListener("keyup", (e) => { input[e.code] = false; });
window.addEventListener("mousedown", (e) => {
  if (!gameRunning || isTouchDevice()) return;
  if (e.target && e.target.closest("button, .menu-card, #rotate-hint, .hp-bar-wrap, #minimap-wrap, #mc-inventory")) return;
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
  if (!renderer || !camera) return;
  camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

window.addEventListener("orientationchange", () => {
  setTimeout(() => { syncRotateHint(); if (previewResizeFn) previewResizeFn(); }, 180);
});

syncStageUnlockUI();
initMonsterPreview();
animate();
initMobileControls();
