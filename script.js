// =====================================================================
// SIGMA HƯNG 3D - MÀN 1 (TRƯỜNG HỌC) & MÀN 2 (DÃY LAN CAN BỆNH VIỆN)
// + FIX ĐẢO NGƯỢC ĐỒ VẬT / HƯỚNG XOAY / CAMERA / CỬA
// + ĐỒ VẬT 3D CHI TIẾT ĐẦY ĐỦ CHO CẢ MÀN 1 & MÀN 2
// =====================================================================

const CELL = 4.8;
const WALL_H = 4.2;
const PLAYER_EYE_H = 1.65;
const MILK_COOLDOWN = 10.0;
const STORAGE_KEY_UNLOCK_S2 = "sigma_hung_stage2_unlocked";

const ROOM_THEMES = {
  lobby:     { floor: 0x3b4656, wall: 0x5c6b80, trim: 0x1e293b, light: 0xfff3dc, accent: 0x38bdf8, ceiling: 0x1b2330 },
  classroom: { floor: 0x41524b, wall: 0x627a70, trim: 0x1f3a2e, light: 0xf8fafc, accent: 0x4ade80, ceiling: 0x1d2924 },
  lab:       { floor: 0x25334a, wall: 0x3c5273, trim: 0x0f2942, light: 0xdbeafe, accent: 0x22d3ee, ceiling: 0x111a2b },
  library:   { floor: 0x4d3b2d, wall: 0x6e5440, trim: 0x2c1e14, light: 0xfde68a, accent: 0xf59e0b, ceiling: 0x241912 },
  storage:   { floor: 0x44464d, wall: 0x5e626b, trim: 0xd97706, light: 0xfef3c7, accent: 0xfacc15, ceiling: 0x232529 },
  exit:      { floor: 0x253d34, wall: 0x3b6152, trim: 0x16a34a, light: 0xdcfce7, accent: 0x22c55e, ceiling: 0x12241d },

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
  { id: 1, name: "Sảnh Cấp Cứu",    theme: "hosp_corridor", gr: 0, gc: 0, locked: false, hasKey: true,  isExit: false },
  { id: 2, name: "Buồng Chờ 101",   theme: "hosp_triage",   gr: 0, gc: 1, locked: false, hasKey: true,  isExit: false },
  { id: 3, name: "Buồng Bệnh 204",  theme: "hosp_ward",     gr: 0, gc: 2, locked: true,  hasKey: true,  isExit: false },
  { id: 4, name: "Phòng Mổ Cũ",     theme: "hosp_surgery",  gr: 0, gc: 3, locked: false, hasKey: true,  isExit: false },
  { id: 5, name: "Kho Dược & Oxy",  theme: "hosp_pharmacy", gr: 0, gc: 4, locked: true,  hasKey: true,  isExit: false },
  { id: 6, name: "Phòng Cách Ly",   theme: "hosp_final",    gr: 0, gc: 5, locked: true,  hasKey: false, isExit: true  },
];

let currentStage = 1;
let stage2Unlocked = false;
try {
  stage2Unlocked = localStorage.getItem(STORAGE_KEY_UNLOCK_S2) === "1";
} catch (_) {}

let activeRooms = STAGE_1_ROOMS;
let ROOM_R = 8;
let ROOM_C = 8;
let ROWS = ROOM_R * 2;
let COLS = ROOM_C * 3;

let grid = Array.from({ length: ROWS }, () => Array(COLS).fill(1));
const elevatedProps = [];
const propColliders = [];
const keys = [];
const doors = [];
const animatedMeshes = [];
let exitPos = null;
let spawnPos = null;

// =====================================================================
// QUÁI 3D SILHOUETTE TỪ hien.png
// =====================================================================
const texLoader = new THREE.TextureLoader();
const hienTex = texLoader.load("hien.png");
let monsterExtrudeTemplate = null;
const monsterExtrudeInstances = [];

function createSilhouetteExtrudedMesh(image, width = 1.9, height = 2.9, depth = 0.65, layers = 14) {
  const group = new THREE.Group();
  const c = document.createElement("canvas");
  const sw = 48;
  const sh = 64;
  c.width = sw;
  c.height = sh;
  const ctx = c.getContext("2d");

  try {
    ctx.drawImage(image, 0, 0, sw, sh);
    const imgData = ctx.getImageData(0, 0, sw, sh).data;

    const frontMat = new THREE.MeshStandardMaterial({
      map: hienTex,
      transparent: true,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.45,
      metalness: 0.1,
    });

    const stepX = width / sw;
    const stepY = height / sh;
    const voxelGeo = new THREE.BoxGeometry(stepX * 1.08, stepY * 1.08, depth);

    const solidPixels = [];
    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        const idx = (y * sw + x) * 4;
        if (imgData[idx + 3] > 90) {
          solidPixels.push({
            x: (x / sw - 0.5) * width,
            y: (0.5 - y / sh) * height,
            r: imgData[idx],
            g: imgData[idx + 1],
            b: imgData[idx + 2],
          });
        }
      }
    }

    if (solidPixels.length > 0) {
      const inst = new THREE.InstancedMesh(
        voxelGeo,
        new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.18 }),
        solidPixels.length
      );
      const dummy = new THREE.Object3D();
      const color = new THREE.Color();

      solidPixels.forEach((p, i) => {
        dummy.position.set(p.x, p.y, 0);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
        color.setRGB((p.r / 255) * 0.85, (p.g / 255) * 0.85, (p.b / 255) * 0.85);
        inst.setColorAt(i, color);
      });
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      group.add(inst);

      const frontPlane = new THREE.Mesh(new THREE.PlaneGeometry(width, height), frontMat);
      frontPlane.position.z = depth * 0.5 + 0.008;
      group.add(frontPlane);

      const backPlane = new THREE.Mesh(new THREE.PlaneGeometry(width, height), frontMat);
      backPlane.rotation.y = Math.PI;
      backPlane.position.z = -depth * 0.5 - 0.008;
      group.add(backPlane);

      return group;
    }
  } catch (_) {}

  for (let i = 0; i < layers; i++) {
    const z = -depth / 2 + (i / Math.max(1, layers - 1)) * depth;
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshStandardMaterial({
        map: hienTex,
        transparent: true,
        alphaTest: 0.25,
        side: THREE.DoubleSide,
        color: i === 0 || i === layers - 1 ? 0xffffff : 0xd1d5db,
      })
    );
    plane.position.z = z;
    group.add(plane);
  }
  return group;
}

function buildFallbackMonsterPlane(width = 1.9, height = 2.9, depth = 0.45) {
  const g = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const z = -depth / 2 + (i / 7) * depth;
    const p = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshStandardMaterial({
        map: hienTex,
        transparent: true,
        alphaTest: 0.2,
        side: THREE.DoubleSide,
        color: i === 0 || i === 7 ? 0xffffff : 0x9ca3af,
      })
    );
    p.position.z = z;
    g.add(p);
  }
  return g;
}

function createMonster3DInstance(width = 1.9, height = 2.9, depth = 0.62) {
  const holder = new THREE.Group();
  if (monsterExtrudeTemplate) {
    const clone = monsterExtrudeTemplate.clone();
    clone.scale.set(width / 1.9, height / 2.9, depth / 0.62);
    holder.add(clone);
  } else {
    holder.add(buildFallbackMonsterPlane(width, height, depth));
  }
  monsterExtrudeInstances.push({ holder, width, height, depth });
  return holder;
}

const hienImgObj = new Image();
hienImgObj.crossOrigin = "anonymous";
hienImgObj.onload = () => {
  monsterExtrudeTemplate = createSilhouetteExtrudedMesh(hienImgObj, 1.9, 2.9, 0.62, 14);
  for (const item of monsterExtrudeInstances) {
    while (item.holder.children.length > 0) item.holder.remove(item.holder.children[0]);
    const clone = monsterExtrudeTemplate.clone();
    clone.scale.set(item.width / 1.9, item.height / 2.9, item.depth / 0.62);
    item.holder.add(clone);
  }
};
hienImgObj.src = "hien.png";

// =====================================================================
// TEXTURE & ĐỒ VẬT 3D CHI TIẾT (KHÔI PHỤC ĐẦY ĐỦ MÀN 1 & MÀN 2)
// =====================================================================
function makeKey3D() {
  const g = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0x854d0e,
    emissiveIntensity: 0.55,
    metalness: 0.88,
    roughness: 0.2,
  });
  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.055, 12, 24), gold);
  bow.position.set(-0.28, 0, 0);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.56, 12), gold);
  shaft.rotation.z = Math.PI / 2;
  shaft.position.set(0.18, 0, 0);
  const tooth1 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.17, 0.06), gold);
  tooth1.position.set(0.32, -0.1, 0);
  const tooth2 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.06), gold);
  tooth2.position.set(0.43, -0.12, 0);
  g.add(bow, shaft, tooth1, tooth2);
  g.rotation.z = 0.25;
  return g;
}

function makeTileTexture(baseHex, lineHex, accentHex, mossy = false, repeatX = ROOM_C, repeatY = ROOM_R) {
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
    for (let i = 0; i < 56; i++) {
      const x = ((i * 73) % 240) + 8;
      const y = ((i * 137) % 240) + 8;
      const r = 10 + (i % 26);
      const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
      grad.addColorStop(0, i % 3 === 0 ? "rgba(42, 77, 29, 0.62)" : "rgba(20, 28, 20, 0.5)");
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
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

function makeGrimyWallTexture(baseHex, mossy = false) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#" + baseHex.toString(16).padStart(6, "0");
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 30; i++) {
    const x = (i * 31) % 256;
    const w = 6 + (i % 14);
    const h = 95 + ((i * 19) % 160);
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "rgba(12, 18, 12, 0.52)");
    g.addColorStop(1, "rgba(12, 18, 12, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, w, h);
  }

  if (mossy) {
    for (let i = 0; i < 46; i++) {
      const x = (i * 59) % 256;
      const y = 130 + ((i * 37) % 120);
      const r = 12 + (i % 26);
      const rg = ctx.createRadialGradient(x, y, 2, x, y, r);
      rg.addColorStop(0, i % 2 === 0 ? "rgba(56, 98, 34, 0.76)" : "rgba(25, 43, 22, 0.7)");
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
      ctx.fillStyle = (r + c) % 5 === 0 ? "#9fb3a8" : ((r * 7 + c) % 3 === 0 ? "#253322" : "#2f3733");
      ctx.fillRect(x, y, 58, 58);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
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

function makeDetailedProp(type) {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x9a6434, roughness: 0.72 });
  const darkWood = new THREE.MeshStandardMaterial({ color: 0x54341c, roughness: 0.82 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.55, roughness: 0.4 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.65, roughness: 0.35 });
  const screenMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const mossMat = new THREE.MeshStandardMaterial({ color: 0x365314, roughness: 0.95 });
  const rustMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.9 });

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
  } else if (type === "hosp_iv_pole") {
    const chrome = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.82, roughness: 0.28 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.08, 10), chrome);
    pole.position.y = 1.06;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.08, 12), darkMetal);
    base.position.y = 0.08;
    const bag = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.34, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xdbeafe, transparent: true, opacity: 0.72 })
    );
    bag.position.set(0.16, 1.84, 0);
    g.add(pole, base, bag);
  } else if (type === "hosp_oxygen_rack") {
    const tankMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, metalness: 0.6, roughness: 0.4 });
    [-0.24, 0.24].forEach((x) => {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.45, 14), tankMat);
      tank.position.set(x, 0.75, 0);
      g.add(tank);
    });
    addPart(0.82, 0.1, 0.55, rustMat, 0, 0.25, 0);
    addPart(0.82, 0.1, 0.55, rustMat, 0, 1.05, 0);
  } else if (type === "hosp_pipe") {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, CELL * 2.2, 12), rustMat);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.y = WALL_H - 0.52;
    g.add(pipe);
  } else if (type === "hosp_lamp_flicker") {
    addPart(1.6, 0.1, 0.36, darkMetal, 0, WALL_H - 0.22, 0);
    const tube = addPart(1.42, 0.08, 0.22, new THREE.MeshBasicMaterial({ color: 0xd9f99d }), 0, WALL_H - 0.29, 0);
    animatedMeshes.push({ mesh: tube, type: "blink", offset: 1.7 });
  } else if (type === "hosp_bio_bin") {
    const bin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.32, 0.88, 14),
      new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.75 })
    );
    bin.position.y = 0.44;
    addPart(0.8, 0.08, 0.8, new THREE.MeshBasicMaterial({ color: 0xef4444 }), 0, 0.9, 0);
    g.add(bin);
  } else if (type === "hosp_railing_seg") {
    const railBar = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.5, metalness: 0.35 });
    const railTrim = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.65 });
    addPart(CELL, 0.14, 0.14, railTrim, 0, 1.14, 0);
    addPart(CELL, 0.07, 0.16, railBar, 0, 1.14, 0.02);
    addPart(CELL, 0.07, 0.1, metal, 0, 0.56, 0);
    [-2.0, -1.0, 0, 1.0, 2.0].forEach((x) => {
      addPart(0.07, 1.14, 0.07, darkMetal, x, 0.57, 0);
    });
    addPart(1.1, 0.16, 0.18, mossMat, 0.55, 1.14, 0.03);
  } else if (type === "chaucay") {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.33, 0.66, 16), new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.8 }));
    pot.position.y = 0.33;
    g.add(pot);
    addPart(0.98, 0.08, 0.98, darkWood, 0, 0.64, 0);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.78 });
    const leafLight = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.72 });
    const l1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 0), leafMat); l1.position.set(0, 1.12, 0);
    const l2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), leafLight); l2.position.set(0.28, 1.38, 0.14);
    const l3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), leafMat); l3.position.set(-0.26, 1.28, -0.18);
    g.add(l1, l2, l3);
  } else if (type === "thungrac") {
    const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.29, 0.76, 16), metal);
    bin.position.y = 0.38;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.04, 10, 20), darkMetal);
    rim.rotation.x = Math.PI / 2; rim.position.y = 0.76;
    g.add(bin, rim);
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
    addPart(0.68, 0.1, 0.62, darkWood, 0, 0.6, 0.65);
  } else if (type === "dongho") {
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.14, 24), darkMetal); rim.rotation.x = Math.PI / 2; rim.position.y = 2.6;
    const face = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.16, 24), new THREE.MeshStandardMaterial({ color: 0xf8fafc })); face.rotation.x = Math.PI / 2; face.position.y = 2.6;
    g.add(rim, face);
  } else if (type === "bangden") {
    addPart(3.55, 1.42, 0.16, new THREE.MeshStandardMaterial({ color: 0x064e3b, roughness: 0.9 }), 0, 2.15, 0);
    addPart(3.68, 0.12, 0.28, darkWood, 0, 1.42, 0.06);
    addPart(3.68, 0.1, 0.24, darkWood, 0, 2.88, 0.04);
  } else if (type === "kesach") {
    addPart(2.36, 2.5, 0.12, darkWood, 0, 1.25, -0.35);
    [0.12, 0.76, 1.4, 2.04, 2.5].forEach((y) => addPart(2.4, 0.09, 0.78, darkWood, 0, y, 0));
    [-1.15, 1.15].forEach((x) => addPart(0.12, 2.5, 0.78, darkWood, x, 1.25, 0));
    const bookColors = [0xef4444, 0x3b82f6, 0x22c55e, 0xf59e0b, 0xa855f7, 0xec4899];
    [0.2, 0.84, 1.48, 2.12].forEach((y, rowIdx) => {
      for (let i = -4; i <= 4; i++) {
        const hBook = 0.36 + ((i * 7 + rowIdx * 3) % 4) * 0.04;
        addPart(0.18, hBook, 0.44, new THREE.MeshStandardMaterial({ color: bookColors[(i + rowIdx + 6) % bookColors.length] }), i * 0.22, y + hBook / 2, 0.04);
      }
    });
  } else if (type === "banthuvien") {
    addPart(2.65, 0.14, 1.28, wood, 0, 1.1, 0);
    [[-1.18, -0.52], [1.18, -0.52], [-1.18, 0.52], [1.18, 0.52]].forEach(([x, z]) => addPart(0.14, 1.06, 0.14, darkWood, x, 0.53, z));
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
  } else if (type === "xeday") {
    addPart(1.02, 0.1, 0.92, metal, 0, 0.26, 0);
    addPart(1.02, 0.08, 0.92, metal, 0, 0.86, 0);
    addPart(0.1, 1.38, 0.1, darkMetal, -0.44, 0.94, -0.36);
    addPart(0.1, 1.38, 0.1, darkMetal, 0.44, 0.94, -0.36);
  } else if (type === "dochuachay") {
    addPart(1.18, 1.35, 0.5, new THREE.MeshStandardMaterial({ color: 0x991b1b }), 0, 1.25, 0);
    addPart(1.02, 0.92, 0.06, new THREE.MeshBasicMaterial({ color: 0xfef2f2 }), 0, 1.25, 0.26);
  } else if (type === "bien" || type === "denthothat") {
    const sign = addPart(1.85, 0.52, 0.22, new THREE.MeshBasicMaterial({ color: 0x16a34a }), 0, 2.92, 0);
    animatedMeshes.push({ mesh: sign, type: "pulse" });
  } else if (type === "canhbao") {
    addPart(0.68, 0.12, 0.68, darkMetal, 0, 0.06, 0);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.18, 14), new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xb45309 }));
    b.position.y = 0.68; g.add(b);
  } else if (type === "hangrao") {
    addPart(2.25, 0.22, 0.22, new THREE.MeshStandardMaterial({ map: makeHazardTexture(), roughness: 0.6 }), 0, 0.96, 0);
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
    addPart(0.36, 0.15, 0.26, new THREE.MeshBasicMaterial({ color: 0xfde68a }), 0.05, 0.59, 0);
  } else if (type === "thungphi") {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 1.2, 18), new THREE.MeshStandardMaterial({ color: 0xb91c1c, metalness: 0.45, roughness: 0.48 }));
    drum.position.y = 0.6; g.add(drum);
  } else if (type === "pallet") {
    addPart(1.85, 0.16, 1.44, wood, 0, 0.08, 0);
    addPart(1.56, 0.88, 1.18, new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.84 }), 0, 0.6, 0);
  } else if (type === "tuhoso") {
    addPart(1.3, 1.85, 0.68, metal, 0, 0.925, 0);
    [0.42, 0.88, 1.34, 1.72].forEach((y) => addPart(1.16, 0.32, 0.06, darkMetal, 0, y, 0.35));
  } else if (type === "manhinhphu") {
    addPart(1.45, 0.82, 0.1, darkMetal, 0, 2.25, 0);
    addPart(1.34, 0.72, 0.04, new THREE.MeshBasicMaterial({ color: 0x0ea5e9 }), 0, 2.25, 0.05);
  } else {
    addPart(1.4, 1.0, 1.0, wood, 0, 0.5, 0);
  }

  return g;
}

function addProp(scene, type, x, z, { w = 1.6, d = 1.0, rotY = 0, standable = false, standY = 1.15, blockWalk = true }) {
  const holder = new THREE.Group();
  const fb = makeDetailedProp(type);
  fb.position.set(x, 0, z);
  fb.rotation.order = "YXZ";
  fb.rotation.y = rotY;
  holder.add(fb);
  scene.add(holder);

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
  if (currentStage === 2) {
    const gc = Math.max(0, Math.min(STAGE_2_ROOMS.length - 1, Math.floor(c / ROOM_C)));
    return STAGE_2_ROOMS[gc];
  }
  const gr = Math.floor(r / ROOM_R);
  const gc = Math.floor(c / ROOM_C);
  return activeRooms.find((rm) => rm.gr === gr && rm.gc === gc) || activeRooms[0];
}

function buildLayout() {
  elevatedProps.length = 0;
  propColliders.length = 0;
  keys.length = 0;
  doors.length = 0;
  animatedMeshes.length = 0;

  if (currentStage === 2) {
    activeRooms = STAGE_2_ROOMS;
    ROOM_R = 8;
    ROOM_C = 7;
    ROWS = ROOM_R;
    COLS = ROOM_C * STAGE_2_ROOMS.length;
    grid = Array.from({ length: ROWS }, () => Array(COLS).fill(1));

    for (let i = 0; i < activeRooms.length; i++) {
      const room = activeRooms[i];
      const bc = i * ROOM_C;

      for (let r = 1; r < ROWS - 1; r++) {
        for (let c = bc; c < bc + ROOM_C; c++) {
          if (i === 0 && c === bc) continue;
          if (i === activeRooms.length - 1 && c === bc + ROOM_C - 1) continue;
          grid[r][c] = 0;
        }
      }

      if (i > 0) {
        for (let r = 0; r < ROWS; r++) {
          grid[r][bc] = (r === 3 || r === 4) ? 0 : 1;
        }
        const dp = gridToWorld(3.5, bc - 0.5);
        doors.push({ roomId: room.id, locked: room.locked, x: dp.x, z: dp.z, rotY: Math.PI / 2, pivot: null, statusMat: null });
      }

      if (room.hasKey) {
        const kp = gridToWorld(i % 2 === 0 ? 1 : 6, bc + 3);
        keys.push({ roomId: room.id, collected: false, x: kp.x, z: kp.z });
      }
      if (room.isExit) {
        exitPos = gridToWorld(3.5, bc + ROOM_C - 2);
      }
    }
    spawnPos = gridToWorld(3.5, 1.5);
    return;
  }

  activeRooms = STAGE_1_ROOMS;
  ROOM_R = 8;
  ROOM_C = 8;
  ROWS = ROOM_R * 2;
  COLS = ROOM_C * 3;
  grid = Array.from({ length: ROWS }, () => Array(COLS).fill(1));

  for (const room of activeRooms) {
    const br = room.gr * ROOM_R;
    const bc = room.gc * ROOM_C;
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
    else if (b.gr === a.gr + 1) { dr = brA + ROOM_R - 1; dc = bcA + 4; grid[dr][dc] = 0; grid[brB][dc] = 0; rotY = 0; }
    const dp = gridToWorld(dr, dc);
    doors.push({ roomId: b.id, locked: b.locked, x: dp.x, z: dp.z, rotY, pivot: null, statusMat: null });
  }
  spawnPos = gridToWorld(4, 2);
}

function buildWorld(scene) {
  const isHospital = currentStage === 2;
  const ceilTex = isHospital ? makeCeilingGridTexture() : null;

  if (isHospital) {
    const totalW = COLS * CELL, totalD = ROWS * CELL;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(totalW, totalD),
      new THREE.MeshStandardMaterial({ map: makeTileTexture(0x2a322d, 0x1a241d, 0x4d7c0f, true, COLS, ROWS), roughness: 0.92 })
    );
    floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.01, 0); scene.add(floor);

    const ceil = new THREE.Mesh(
      new THREE.PlaneGeometry(totalW, totalD),
      new THREE.MeshStandardMaterial({ map: ceilTex, roughness: 0.92, side: THREE.DoubleSide })
    );
    ceil.rotation.x = Math.PI / 2; ceil.position.set(0, WALL_H + 0.02, 0); scene.add(ceil);

    for (let c = 0; c < COLS; c++) {
      const pTop = gridToWorld(1.2, c);
      const pBot = gridToWorld(ROWS - 1.2, c);
      addProp(scene, "hosp_railing_seg", pTop.x, pTop.z, { w: CELL, d: 0.25, blockWalk: false });
      addProp(scene, "hosp_railing_seg", pBot.x, pBot.z, { w: CELL, d: 0.25, blockWalk: false });
      if (c % 3 === 0) {
        const mid = gridToWorld(3.5, c);
        addProp(scene, "hosp_lamp_flicker", mid.x, mid.z, { w: 1.6, d: 0.4, blockWalk: false });
        addProp(scene, "hosp_pipe", mid.x, mid.z - 2.4, { w: 1.0, d: 0.3, blockWalk: false });
      }
    }
  } else {
    const roomW = ROOM_C * CELL, roomD = ROOM_R * CELL;
    for (const room of activeRooms) {
      const theme = ROOM_THEMES[room.theme] || ROOM_THEMES.lobby;
      const center = gridToWorld(room.gr * ROOM_R + ROOM_R / 2 - 0.5, room.gc * ROOM_C + ROOM_C / 2 - 0.5);
      const floorMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(roomW, roomD),
        new THREE.MeshStandardMaterial({ map: makeTileTexture(theme.floor, theme.trim, theme.accent, false, ROOM_C, ROOM_R), roughness: 0.76 })
      );
      floorMesh.rotation.x = -Math.PI / 2; floorMesh.position.set(center.x, 0.01, center.z); scene.add(floorMesh);

      const ceiling = new THREE.Mesh(
        new THREE.PlaneGeometry(roomW, roomD),
        new THREE.MeshStandardMaterial({ color: theme.ceiling, roughness: 0.92, side: THREE.DoubleSide })
      );
      ceiling.rotation.x = Math.PI / 2; ceiling.position.set(center.x, WALL_H + 0.02, center.z); scene.add(ceiling);

      const light = new THREE.PointLight(theme.light, 0.82, CELL * 7.2);
      light.position.set(center.x, WALL_H - 0.55, center.z); scene.add(light);
    }
  }

  const wallGeo = new THREE.BoxGeometry(CELL, WALL_H, CELL);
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
    }
  }

  if (exitPos) {
    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.55, WALL_H, 18, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
    );
    beacon.position.set(exitPos.x, WALL_H / 2, exitPos.z);
    scene.add(beacon);
    animatedMeshes.push({ mesh: beacon, type: "spin" });
  }
}

function populateProps(scene) {
  if (currentStage === 2) {
    for (let i = 0; i < activeRooms.length; i++) {
      const room = activeRooms[i];
      const bc = i * ROOM_C;
      const pTop = gridToWorld(1.8, bc + 2);
      const pBot = gridToWorld(6.0, bc + 4);
      const pMid = gridToWorld(3.5, bc + 3);

      addProp(scene, "hosp_pillar", pTop.x - 1.4, pTop.z, { w: 1.0, d: 1.0 });
      addProp(scene, "hosp_bed", pTop.x + 1.2, pTop.z, { w: 1.25, d: 2.2, standable: true, standY: 0.95 });
      addProp(scene, "hosp_iv_pole", pTop.x + 2.2, pTop.z + 0.5, { w: 0.6, d: 0.6, blockWalk: false });
      addProp(scene, "hosp_curtain", pTop.x + 1.2, pTop.z + 1.2, { w: 2.5, d: 0.3, blockWalk: false });
      addProp(scene, "hosp_teddy", pTop.x + 1.1, pTop.z + 0.8, { w: 0.5, d: 0.5, blockWalk: false });
      addProp(scene, "hosp_stretcher", pBot.x - 1.2, pBot.z, { w: 2.1, d: 1.0, standable: true, standY: 0.98 });
      addProp(scene, "hosp_wheelchair", pMid.x, pMid.z + 1.5, { w: 0.9, d: 0.9 });
      addProp(scene, "hosp_oxygen_rack", pBot.x + 1.6, pBot.z, { w: 0.9, d: 0.7 });
      addProp(scene, "hosp_monitor", pTop.x + 3.2, pTop.z, { w: 0.9, d: 0.8 });
      addProp(scene, "hosp_cabinet", pBot.x + 2.4, pBot.z - 0.8, { w: 0.9, d: 0.7, standable: true, standY: 1.08 });
      addProp(scene, "hosp_bio_bin", pMid.x - 1.8, pMid.z - 1.4, { w: 0.75, d: 0.75, blockWalk: false });
      addProp(scene, "hosp_bench", pBot.x, pBot.z - 1.5, { w: 2.6, d: 0.7, standable: true, standY: 0.72 });
      addProp(scene, "canhbao", pMid.x + 1.4, pMid.z, { w: 0.6, d: 0.6, blockWalk: false });

      if (room.isExit) {
        addProp(scene, "bien", exitPos.x, exitPos.z - 1.1, { w: 2.2, d: 0.35, blockWalk: false });
        addProp(scene, "denthothat", exitPos.x, exitPos.z + 1.2, { w: 1.6, d: 0.3, blockWalk: false });
        addProp(scene, "hangrao", exitPos.x - 1.5, exitPos.z + 1.1, { w: 2.1, d: 0.35 });
      }
    }
    return;
  }

  for (const room of activeRooms) {
    const br = room.gr * ROOM_R, bc = room.gc * ROOM_C;
    const pA = gridToWorld(br + 2, bc + 2), pB = gridToWorld(br + 5, bc + 2);
    const pC = gridToWorld(br + 5, bc + 5), pD = gridToWorld(br + 2, bc + 6);
    const center = gridToWorld(br + 4, bc + 4);

    addProp(scene, "den", center.x, center.z, { w: 1.8, d: 0.6, blockWalk: false });
    if (room.theme === "lobby") {
      addProp(scene, "tham", center.x, center.z + 1.2, { w: 2.9, d: 1.9, blockWalk: false });
      addProp(scene, "banletan", pA.x, pA.z, { w: 2.9, d: 1.2, standable: true, standY: 1.24 });
      addProp(scene, "tuhoso", pA.x - 1.5, pA.z - 0.9, { w: 1.3, d: 0.7 });
      addProp(scene, "ghecho", pB.x, pB.z, { w: 2.3, d: 0.8, standable: true, standY: 0.72 });
      addProp(scene, "chaucay", pC.x, pC.z, { w: 1.0, d: 1.0 });
      addProp(scene, "cotden", pD.x - 1.2, pD.z, { w: 0.6, d: 0.6 });
      addProp(scene, "thungrac", pD.x, pD.z, { w: 0.7, d: 0.7, blockWalk: false });
      addProp(scene, "dongho", center.x, br + 1.2, { w: 0.9, d: 0.25, blockWalk: false });
    } else if (room.theme === "classroom") {
      addProp(scene, "banco", pA.x, pA.z, { w: 2.3, d: 1.1, standable: true, standY: 1.16 });
      addProp(scene, "gheco", pA.x, pA.z + 1.3, { w: 0.9, d: 0.9, standable: true, standY: 0.62 });
      addProp(scene, "banghehs", pB.x, pB.z, { w: 1.9, d: 1.3, standable: true, standY: 1.04 });
      addProp(scene, "banghehs", pC.x, pC.z, { w: 1.9, d: 1.3, standable: true, standY: 1.04 });
      addProp(scene, "kesach", pD.x, pD.z, { w: 2.1, d: 0.8 });
      addProp(scene, "bangden", center.x, br + 1.2, { w: 3.5, d: 0.25, blockWalk: false });
    } else if (room.theme === "lab") {
      addProp(scene, "banghemaytinh", pA.x, pA.z, { w: 2.2, d: 1.5, standable: true, standY: 1.18 });
      addProp(scene, "banghemaytinh", pB.x, pB.z, { w: 2.2, d: 1.5, standable: true, standY: 1.18 });
      addProp(scene, "serverrack", pD.x, pD.z, { w: 1.3, d: 1.05 });
      addProp(scene, "serverrack", pD.x, pD.z + 1.45, { w: 1.3, d: 1.05 });
      addProp(scene, "manhinhphu", center.x, br + 1.25, { w: 1.5, d: 0.25, blockWalk: false });
    } else if (room.theme === "library") {
      addProp(scene, "kesach", pA.x, pA.z, { w: 2.4, d: 0.9 });
      addProp(scene, "kesach", pA.x + 2.5, pA.z, { w: 2.4, d: 0.9 });
      addProp(scene, "banthuvien", pB.x, pB.z, { w: 2.65, d: 1.3, standable: true, standY: 1.18 });
      addProp(scene, "denban", pB.x, pB.z, { w: 0.5, d: 0.5, blockWalk: false });
      addProp(scene, "ghebac", pB.x - 1.3, pB.z + 0.6, { w: 1.1, d: 1.0, standable: true, standY: 0.9 });
    } else if (room.theme === "storage") {
      addProp(scene, "kesat", pA.x, pA.z, { w: 2.4, d: 1.0 });
      addProp(scene, "pallet", pA.x + 1.8, pA.z, { w: 1.85, d: 1.4, standable: true, standY: 1.04 });
      addProp(scene, "thunggo", pB.x, pB.z, { w: 1.4, d: 1.4, standable: true, standY: 1.26 });
      addProp(scene, "thungphi", pB.x + 1.3, pB.z, { w: 1.0, d: 1.0, standable: true, standY: 1.2 });
      addProp(scene, "thang", pC.x, pC.z, { w: 1.2, d: 1.2, standable: true, standY: 1.56 });
      addProp(scene, "xeday", pD.x, pD.z, { w: 1.2, d: 1.0, blockWalk: false });
    } else {
      addProp(scene, "bien", exitPos.x, exitPos.z - 0.85, { w: 2.25, d: 0.4, blockWalk: false });
      addProp(scene, "denthothat", exitPos.x, exitPos.z + 1.35, { w: 1.6, d: 0.3, blockWalk: false });
      addProp(scene, "dochuachay", exitPos.x - 1.85, exitPos.z + 0.95, { w: 1.2, d: 0.6, blockWalk: false });
      addProp(scene, "hangrao", pA.x, pA.z + 0.6, { w: 2.25, d: 0.5 });
    }
  }
}

function buildDoorFrame(d, theme) {
  const frame = new THREE.Group();
  frame.position.set(d.x, 0, d.z);
  frame.rotation.order = "YXZ";
  frame.rotation.y = d.rotY;

  const statusMat = new THREE.MeshBasicMaterial({ color: d.locked ? 0xef4444 : 0x22c55e });
  const openW = 2.52, openH = 3.36;

  const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.16, 0.8), statusMat);
  beacon.position.set(0, openH + 0.22, 0);
  frame.add(beacon);

  const pivot = new THREE.Group();
  pivot.position.set(-openW / 2, 0, 0);
  frame.add(pivot);

  const leaf = new THREE.Mesh(
    new THREE.BoxGeometry(openW, openH, 0.26),
    new THREE.MeshStandardMaterial({ color: currentStage === 2 ? 0x5c3c24 : 0x475569, roughness: 0.72 })
  );
  leaf.position.set(openW / 2, openH / 2, 0);
  pivot.add(leaf);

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
// SCENE, CAMERA, INPUT, MINIMAP & LOOP
// =====================================================================
let scene, camera, renderer, monsterMesh, milkWaveMesh;
let gameRunning = false, previewActive = false, previewTimer = 0;
const PREVIEW_DURATION = 5.0;

let pointerLocked = false, lastTime = performance.now(), animClock = 0;
let dismissRotateHint = false, previewResizeFn = null;

const minimapCanvas = document.getElementById("minimap-canvas");
const minimapCtx = minimapCanvas ? minimapCanvas.getContext("2d") : null;
const hpBarFill = document.getElementById("hp-bar-fill");
const hpEl = document.getElementById("hp-val");
const keysEl = document.getElementById("keys-val");
const objectiveEl = document.getElementById("stage-objective");

const player = { x: 0, y: PLAYER_EYE_H, z: 0, vy: 0, yaw: 0, pitch: 0, hp: 100, keysCount: 0, grounded: true, baseSpeed: 5.6, sprintSpeed: 9.0 };
const monster = { x: 0, y: 1.6, z: 0, speed: 6.25, skillTimer: MILK_COOLDOWN, milkActiveTimer: 0, milkTickTimer: 0 };

const input = {};
let isDragging = false, prevX = 0;
const touchState = { moveX: 0, moveY: 0, sprintToggle: false, openPulse: 0, joyId: null, lookId: null, lastLookX: 0, lastLookY: 0 };

const rotateHintEl = document.getElementById("rotate-hint");
const previewOverlayEl = document.getElementById("preview-overlay");
const previewLabelEl = document.getElementById("preview-label");
const canvasEl = () => renderer && renderer.domElement;

function isTouchDevice() { return window.matchMedia("(hover: none) and (pointer: coarse)").matches; }
function isPortrait() { return window.innerHeight > window.innerWidth * 1.05; }
function requestGamePointerLock() {
  const el = canvasEl();
  if (!gameRunning || previewActive || !el || !el.requestPointerLock || isTouchDevice()) return;
  try { el.requestPointerLock(); } catch (_) {}
}
function releaseGamePointerLock() {
  try { if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock(); } catch (_) {}
}
function syncCrosshair() {
  const ch = document.getElementById("crosshair");
  if (ch) ch.classList.toggle("hidden", !(gameRunning && !previewActive && pointerLocked));
}
document.addEventListener("pointerlockchange", () => {
  pointerLocked = Boolean(document.pointerLockElement && document.pointerLockElement === canvasEl());
  syncCrosshair();
});

async function requestLandscapeLock() {
  try {
    if (document.documentElement.requestFullscreen && !document.fullscreenElement) await document.documentElement.requestFullscreen().catch(() => {});
    if (screen.orientation && screen.orientation.lock) await screen.orientation.lock("landscape").catch(() => {});
  } catch (_) {}
}
function syncRotateHint() {
  if (rotateHintEl) rotateHintEl.classList.toggle("hidden", !(gameRunning && isTouchDevice() && isPortrait() && !dismissRotateHint));
}
function resetMobileInputs() {
  touchState.moveX = 0; touchState.moveY = 0; touchState.joyId = null; touchState.lookId = null; touchState.openPulse = 0;
  input["Space"] = false; input["KeyF"] = false;
  const knob = document.getElementById("joy-knob");
  if (knob) knob.style.transform = "translate(-50%, -50%)";
}
function initMobileControls() {
  const joyZone = document.getElementById("joy-zone"), joyKnob = document.getElementById("joy-knob");
  const btnSprint = document.getElementById("btn-sprint"), btnJump = document.getElementById("btn-jump"), btnOpen = document.getElementById("btn-open");
  if (!joyZone) return;
  const maxR = 36;
  const updateJoy = (touch) => {
    const rect = joyZone.getBoundingClientRect();
    let dx = touch.clientX - (rect.left + rect.width / 2), dy = touch.clientY - (rect.top + rect.height / 2);
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
    joyKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    touchState.moveX = dx / maxR; touchState.moveY = dy / maxR;
  };
  joyZone.addEventListener("touchstart", (e) => { if (!gameRunning || previewActive) return; e.preventDefault(); const t = e.changedTouches[0]; touchState.joyId = t.identifier; updateJoy(t); }, { passive: false });
  joyZone.addEventListener("touchmove", (e) => { if (!gameRunning || previewActive || touchState.joyId === null) return; e.preventDefault(); const t = Array.from(e.changedTouches).find((x) => x.identifier === touchState.joyId); if (t) updateJoy(t); }, { passive: false });
  const endJoy = () => { touchState.joyId = null; touchState.moveX = 0; touchState.moveY = 0; joyKnob.style.transform = "translate(-50%, -50%)"; };
  joyZone.addEventListener("touchend", endJoy); joyZone.addEventListener("touchcancel", endJoy);

  window.addEventListener("touchstart", (e) => {
    if (!gameRunning || previewActive || !isTouchDevice() || touchState.lookId !== null) return;
    for (const t of Array.from(e.changedTouches)) {
      if (t.identifier === touchState.joyId || (t.target && t.target.closest("#joy-zone, .mobile-actions, #hud, #preview-overlay"))) continue;
      touchState.lookId = t.identifier; touchState.lastLookX = t.clientX; touchState.lastLookY = t.clientY; break;
    }
  }, { passive: true });
  window.addEventListener("touchmove", (e) => {
    if (!gameRunning || previewActive || !isTouchDevice() || touchState.lookId === null) return;
    const t = Array.from(e.changedTouches).find((x) => x.identifier === touchState.lookId);
    if (!t) return;
    player.yaw -= (t.clientX - touchState.lastLookX) * 0.0075;
    player.pitch = Math.max(-1.1, Math.min(1.1, player.pitch - (t.clientY - touchState.lastLookY) * 0.006));
    touchState.lastLookX = t.clientX; touchState.lastLookY = t.clientY;
  }, { passive: true });
  const endLook = () => { touchState.lookId = null; };
  window.addEventListener("touchend", endLook); window.addEventListener("touchcancel", endLook);

  btnSprint?.addEventListener("click", () => { touchState.sprintToggle = !touchState.sprintToggle; btnSprint.classList.toggle("active", touchState.sprintToggle); });
  btnJump?.addEventListener("touchstart", (e) => { e.preventDefault(); input["Space"] = true; }, { passive: false });
  btnJump?.addEventListener("touchend", () => { input["Space"] = false; });
  btnOpen?.addEventListener("touchstart", (e) => { e.preventDefault(); touchState.openPulse = 0.35; input["KeyF"] = true; }, { passive: false });
  btnOpen?.addEventListener("touchend", () => { input["KeyF"] = false; });
}

const menuScreen = document.getElementById("menu-screen"), endScreen = document.getElementById("end-screen");
const hud = document.getElementById("hud"), milkAlert = document.getElementById("milk-alert"), toastEl = document.getElementById("toast");

function showMenuView(viewId) {
  document.querySelectorAll(".menu-view").forEach((v) => v.classList.remove("active"));
  document.getElementById(viewId)?.classList.add("active");
  if (viewId === "menu-monster" && previewResizeFn) setTimeout(previewResizeFn, 40);
}
function showToast(msg) {
  toastEl.textContent = msg; toastEl.classList.remove("hidden");
  clearTimeout(showToast._t); showToast._t = setTimeout(() => toastEl.classList.add("hidden"), 2500);
}
function syncStagePickerUI() {
  const s2Card = document.getElementById("stage-2-card"), s2Badge = document.getElementById("stage-2-badge");
  if (s2Card && s2Badge) {
    s2Card.classList.toggle("locked", !stage2Unlocked);
    s2Badge.textContent = stage2Unlocked ? "ĐÃ MỞ" : "🔒 ĐÃ KHÓA";
    s2Badge.classList.toggle("unlocked", stage2Unlocked);
  }
  if (!stage2Unlocked && currentStage === 2) currentStage = 1;
  document.querySelectorAll(".stage-card").forEach((c) => c.classList.toggle("active", Number(c.dataset.stage) === currentStage));
  const descEl = document.getElementById("stage-desc");
  if (descEl) {
    descEl.textContent = currentStage === 2
      ? "Dãy lan can bệnh viện bỏ hoang nối 6 buồng (có phòng mở, phòng khóa). Phòng Cách Ly cuối bắt buộc khóa!"
      : "Màn 1 Trường Học 6 phòng. Nhặt chìa khóa, mở cửa, nhảy lên bàn/tủ né sóng sữa và tới Lối Thoát.";
  }
}

document.getElementById("btn-open-play")?.addEventListener("click", () => { syncStagePickerUI(); showMenuView("menu-stages"); });
document.getElementById("btn-open-monster")?.addEventListener("click", () => showMenuView("menu-monster"));
document.getElementById("btn-back-home-1")?.addEventListener("click", () => showMenuView("menu-home"));
document.getElementById("btn-back-home-2")?.addEventListener("click", () => showMenuView("menu-home"));
document.querySelectorAll(".stage-card").forEach((card) => {
  card.addEventListener("click", () => {
    const st = Number(card.dataset.stage);
    if (st === 2 && !stage2Unlocked) { showToast("Hoàn thành Màn 1 để mở khóa Màn 2!"); return; }
    currentStage = st; syncStagePickerUI();
  });
});

function initMonsterPreview() {
  const wrap = document.getElementById("monster-3d-preview");
  if (!wrap) return;
  const pScene = new THREE.Scene();
  const w0 = wrap.clientWidth || 440, h0 = wrap.clientHeight || 240;
  const pCam = new THREE.PerspectiveCamera(42, w0 / h0, 0.1, 50);
  pCam.position.set(0, 0.2, 4.4);
  const pRen = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  pRen.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); pRen.setSize(w0, h0);
  wrap.innerHTML = ""; wrap.appendChild(pRen.domElement);
  pScene.add(new THREE.AmbientLight(0xffffff, 1.1));
  const keyLight = new THREE.DirectionalLight(0xfef08a, 1.25); keyLight.position.set(3, 4, 5); pScene.add(keyLight);
  const monsterObj = createMonster3DInstance(1.85, 2.7, 0.58); pScene.add(monsterObj);
  previewResizeFn = () => {
    const w = wrap.clientWidth, h = wrap.clientHeight;
    if (!w || !h) return;
    pCam.aspect = w / h; pCam.updateProjectionMatrix(); pRen.setSize(w, h);
  };
  (function loop() { requestAnimationFrame(loop); monsterObj.rotation.y += 0.018; pRen.render(pScene, pCam); })();
}

function initGameScene() {
  buildLayout();
  scene = new THREE.Scene();
  const isHospital = currentStage === 2;
  const bgHex = isHospital ? 0x0c120e : 0x0b101b;
  scene.background = new THREE.Color(bgHex);
  scene.fog = new THREE.FogExp2(bgHex, isHospital ? 0.028 : 0.02);

  camera = new THREE.PerspectiveCamera(75, window.innerWidth / Math.max(1, window.innerHeight), 0.1, 260);
  camera.rotation.order = "YXZ";
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  const container = document.getElementById("game-container");
  container.innerHTML = ""; container.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(isHospital ? 0xd9e4d2 : 0xffffff, isHospital ? 0.62 : 0.72));
  const dir = new THREE.DirectionalLight(isHospital ? 0xb7d1b0 : 0xf8fafc, isHospital ? 0.68 : 0.75);
  dir.position.set(30, 50, 30); scene.add(dir);

  buildWorld(scene);
  populateProps(scene);

  for (const k of keys) {
    const holder = new THREE.Group(); holder.position.set(k.x, 1.25, k.z); holder.add(makeKey3D()); scene.add(holder); k.holder = holder;
  }
  for (const d of doors) {
    const g = worldToGrid(d.x, d.z);
    const room = getRoomAtGrid(g.r, g.c);
    scene.add(buildDoorFrame(d, ROOM_THEMES[room.theme] || ROOM_THEMES.lobby));
  }

  monsterMesh = createMonster3DInstance(1.9, 3.0, 0.65); scene.add(monsterMesh);
  milkWaveMesh = new THREE.Mesh(
    new THREE.BoxGeometry(COLS * CELL + 20, 1.0, ROWS * CELL + 20),
    new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.72 })
  );
  milkWaveMesh.position.set(0, -5, 0); scene.add(milkWaveMesh);

  player.x = spawnPos.x; player.z = spawnPos.z; player.y = PLAYER_EYE_H; player.vy = 0; player.yaw = 0; player.pitch = 0; player.hp = 100; player.keysCount = 0;
  camera.up.set(0, 1, 0); camera.position.set(player.x, player.y, player.z); camera.rotation.set(0, player.yaw, 0, "YXZ");

  const mp = gridToWorld(3.5, Math.min(COLS - 3, 12));
  monster.x = mp.x; monster.z = mp.z; monster.y = 1.55; monster.speed = isHospital ? 6.5 : 6.25; monster.skillTimer = MILK_COOLDOWN; monster.milkActiveTimer = 0;

  if (objectiveEl) {
    objectiveEl.textContent = isHospital
      ? "Màn 2: Đi dọc dãy lan can, lấy chìa khóa mở Phòng Cách Ly cuối!"
      : "Màn 1: Tìm chìa khóa mở cửa tới Lối Thoát!";
  }
  updateHud();
}

function finishIntroPreview() {
  previewActive = false; previewOverlayEl?.classList.add("hidden"); hud.classList.remove("hidden");
  camera.up.set(0, 1, 0); camera.rotation.order = "YXZ"; camera.rotation.set(player.pitch, player.yaw, 0, "YXZ");
  if (!isTouchDevice()) requestGamePointerLock();
  syncCrosshair();
}
document.getElementById("btn-skip-preview")?.addEventListener("click", finishIntroPreview);

function getPropHeightAt(x, z) {
  let h = 0;
  for (const p of elevatedProps) {
    if (x >= p.minX - 0.52 && x <= p.maxX + 0.52 && z >= p.minZ - 0.52 && z <= p.maxZ + 0.52 && p.topY > h) h = p.topY;
  }
  return h;
}
function isBlocked(x, z, footY = 0) {
  const rMargin = 0.45;
  for (const [px, pz] of [[x - rMargin, z - rMargin], [x + rMargin, z - rMargin], [x - rMargin, z + rMargin], [x + rMargin, z + rMargin]]) {
    const g = worldToGrid(px, pz);
    if (g.r < 0 || g.c < 0 || g.r >= ROWS || g.c >= COLS || grid[g.r][g.c] === 1) return true;
  }
  for (const d of doors) { if (d.locked && Math.hypot(x - d.x, z - d.z) < 1.75) return true; }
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
  milkAlert.classList.remove("hidden"); milkAlert.style.animation = "none"; void milkAlert.offsetWidth; milkAlert.style.animation = "milkPopFade 1s ease-out forwards";
  setTimeout(() => milkAlert.classList.add("hidden"), 1000);
  monster.milkActiveTimer = 5.0; monster.milkTickTimer = 0;
  showToast("PHUN SỮA! Nhảy lên bàn/giường/băng ca ngay!");
}
function drawMinimap() {
  if (!minimapCtx || !minimapCanvas || !gameRunning || previewActive) return;
  const w = minimapCanvas.width, h = minimapCanvas.height, cellW = w / COLS, cellH = h / ROWS;
  minimapCtx.clearRect(0, 0, w, h); minimapCtx.fillStyle = "#160a03"; minimapCtx.fillRect(0, 0, w, h);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (grid[r][c] === 0) {
      minimapCtx.fillStyle = currentStage === 2 ? "rgba(132, 204, 22, 0.28)" : "rgba(253, 224, 71, 0.22)";
      minimapCtx.fillRect(c * cellW, r * cellH, cellW + 0.3, cellH + 0.3);
    }
  }
  const toMap = (wx, wz) => ({ x: (wx / CELL + COLS / 2) * cellW, y: (wz / CELL + ROWS / 2) * cellH });
  for (const d of doors) { const p = toMap(d.x, d.z); minimapCtx.fillStyle = d.locked ? "#ef4444" : "#22c55e"; minimapCtx.fillRect(p.x - 2, p.y - 2, 4, 4); }
  for (const k of keys) { if (k.collected) continue; const p = toMap(k.x, k.z); minimapCtx.fillStyle = "#facc15"; minimapCtx.beginPath(); minimapCtx.arc(p.x, p.y, 2.5, 0, Math.PI * 2); minimapCtx.fill(); }
  if (exitPos) { const p = toMap(exitPos.x, exitPos.z); minimapCtx.strokeStyle = "#4ade80"; minimapCtx.lineWidth = 1.6; minimapCtx.beginPath(); minimapCtx.arc(p.x, p.y, 4, 0, Math.PI * 2); minimapCtx.stroke(); }
  const mp = toMap(monster.x, monster.z); minimapCtx.fillStyle = "#f43f5e"; minimapCtx.beginPath(); minimapCtx.arc(mp.x, mp.y, 3.2, 0, Math.PI * 2); minimapCtx.fill();
  const pp = toMap(player.x, player.z);
  minimapCtx.save(); minimapCtx.translate(pp.x, pp.y); minimapCtx.rotate(-player.yaw); minimapCtx.fillStyle = "#38bdf8";
  minimapCtx.beginPath(); minimapCtx.moveTo(0, -4.5); minimapCtx.lineTo(3.3, 3.5); minimapCtx.lineTo(-3.3, 3.5); minimapCtx.closePath(); minimapCtx.fill(); minimapCtx.restore();
}
function updateHud() {
  const hp = Math.max(0, Math.min(100, player.hp));
  if (hpEl) hpEl.textContent = Math.ceil(hp);
  if (hpBarFill) hpBarFill.style.width = `${hp}%`;
  if (keysEl) keysEl.textContent = player.keysCount;
  document.getElementById("mc-key-slot")?.classList.toggle("has-key", player.keysCount > 0);
  drawMinimap();
}
function endGame(won, msg) {
  gameRunning = false; previewActive = false; pointerLocked = false; releaseGamePointerLock(); syncCrosshair(); resetMobileInputs(); syncRotateHint();
  previewOverlayEl?.classList.add("hidden"); hud.classList.add("hidden"); endScreen.classList.remove("hidden");
  const ribbon = document.getElementById("end-ribbon"), title = document.getElementById("end-title");
  ribbon?.classList.toggle("winner", won); ribbon?.classList.toggle("loser", !won);
  if (title) title.textContent = won ? "WINNER" : "LOSER";
  document.getElementById("end-desc").textContent = msg;
  if (won && currentStage === 1) { stage2Unlocked = true; try { localStorage.setItem(STORAGE_KEY_UNLOCK_S2, "1"); } catch (_) {} syncStagePickerUI(); }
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

  if (previewActive) {
    previewTimer += dt; const t = Math.min(1, previewTimer / PREVIEW_DURATION);
    monsterMesh.position.set(monster.x, monster.y, monster.z); monsterMesh.rotation.y += dt * 1.8;
    camera.up.set(0, 1, 0);
    if (t < 0.55) {
      if (previewLabelEl) previewLabelEl.textContent = currentStage === 2 ? "XEM TRƯỚC: DÃY LAN CAN BỆNH VIỆN..." : "XEM TRƯỚC: MÀN 1 TRƯỜNG HỌC...";
      const focus = gridToWorld(3.5, Math.floor(COLS * 0.45));
      camera.position.set(focus.x - 10, 3.0, focus.z + 9); camera.lookAt(focus.x, 1.5, focus.z);
    } else {
      if (previewLabelEl) previewLabelEl.textContent = "CẢNH BÁO: SIGMA HƯNG ĐÃ XUẤT HIỆN!";
      const orbit = ((t - 0.55) / 0.45) * Math.PI * 1.2;
      camera.position.set(monster.x + Math.sin(orbit) * 4.8, 2.1, monster.z + Math.cos(orbit) * 4.8); camera.lookAt(monster.x, 1.65, monster.z);
    }
    if (previewTimer >= PREVIEW_DURATION) finishIntroPreview();
    return;
  }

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

  camera.up.set(0, 1, 0); camera.position.set(player.x, player.y, player.z);
  camera.rotation.order = "YXZ"; camera.rotation.y = player.yaw; camera.rotation.x = player.pitch; camera.rotation.z = 0;

  for (const k of keys) {
    if (k.collected) continue;
    k.holder.rotation.y += dt * 2.5;
    if (Math.hypot(player.x - k.x, player.z - k.z) < 2.2) { k.collected = true; k.holder.visible = false; player.keysCount++; showToast(`Đã nhặt chìa khóa Phòng ${k.roomId}!`); }
  }
  for (const d of doors) {
    if (d.locked && player.keysCount > 0 && Math.hypot(player.x - d.x, player.z - d.z) < 3.0) {
      if (input["KeyF"] || touchState.openPulse > 0 || Math.hypot(player.x - d.x, player.z - d.z) < 2.0) {
        d.locked = false; player.keysCount--; applyDoorVisualState(d);
        showToast(d.roomId === 6 ? "Đã mở khóa Phòng Cách Ly cuối!" : `Đã mở khóa cửa Phòng ${d.roomId}!`);
      }
    }
  }
  if (exitPos && Math.hypot(player.x - exitPos.x, player.z - exitPos.z) < 2.6) {
    const finalDoor = doors[doors.length - 1];
    if (finalDoor && finalDoor.locked) showToast("Phòng Cách Ly cuối đang khóa! Hãy lấy chìa khóa để mở.");
    else { endGame(true, currentStage === 2 ? "Bạn đã mở khóa Phòng Cách Ly và thoát khỏi Dãy Lan Can Bệnh Viện Bỏ Hoang!" : "Bạn đã hoàn thành Màn 1 và MỞ KHÓA Màn 2: Bệnh Viện Bỏ Hoang!"); return; }
  }

  if (monster.milkActiveTimer <= 0) { monster.skillTimer -= dt; if (monster.skillTimer <= 0) { triggerMilkSkill(); monster.skillTimer = MILK_COOLDOWN; } }
  if (monster.milkActiveTimer > 0) {
    monster.milkActiveTimer -= dt; milkWaveMesh.position.y = 0.45; monster.milkTickTimer += dt;
    if (monster.milkTickTimer >= 1.0) {
      monster.milkTickTimer -= 1.0;
      const onProp = getPropHeightAt(player.x, player.z) >= 0.55 && player.y >= 2.15;
      if (!onProp) { player.hp -= 5; showToast("Dính sóng sữa! -5 HP"); }
    }
  } else milkWaveMesh.position.y = -5;

  const dxm = player.x - monster.x, dzm = player.z - monster.z, distM = Math.hypot(dxm, dzm) || 1;
  moveWithSlide(monster, (dxm / distM) * monster.speed * dt, (dzm / distM) * monster.speed * dt, 0);
  monsterMesh.position.set(monster.x, monster.y, monster.z); monsterMesh.lookAt(player.x, monster.y, player.z);

  if (distM < 1.35) { endGame(false, "SigMa Hưng đã bắt được bạn!"); return; }
  if (player.hp <= 0) { endGame(false, "Bạn đã hết máu vì làn sóng sữa!"); return; }
  updateHud();
}

function animate() {
  requestAnimationFrame(animate);
  const now = performance.now(), dt = Math.min((now - lastTime) / 1000, 0.05); lastTime = now;
  update(dt);
  if (renderer && scene && camera) renderer.render(scene, camera);
}

async function startCurrentStage() {
  menuScreen.classList.add("hidden"); endScreen.classList.add("hidden"); hud.classList.add("hidden"); previewOverlayEl?.classList.remove("hidden");
  resetMobileInputs(); initGameScene(); gameRunning = true; previewActive = true; previewTimer = 0; lastTime = performance.now();
  if (isTouchDevice()) await requestLandscapeLock();
  syncRotateHint(); syncCrosshair();
}

document.getElementById("btn-start-game")?.addEventListener("click", startCurrentStage);
document.getElementById("btn-replay")?.addEventListener("click", startCurrentStage);
document.getElementById("btn-next-stage")?.addEventListener("click", async () => { currentStage = 2; syncStagePickerUI(); await startCurrentStage(); });
document.getElementById("btn-try-landscape")?.addEventListener("click", async () => { await requestLandscapeLock(); syncRotateHint(); });
document.getElementById("btn-dismiss-rotate")?.addEventListener("click", () => { dismissRotateHint = true; syncRotateHint(); });
document.getElementById("btn-back-menu")?.addEventListener("click", () => { releaseGamePointerLock(); endScreen.classList.add("hidden"); menuScreen.classList.remove("hidden"); showMenuView("menu-home"); });

window.addEventListener("keydown", (e) => { input[e.code] = true; });
window.addEventListener("keyup", (e) => { input[e.code] = false; });
window.addEventListener("mousedown", (e) => {
  if (!gameRunning || previewActive || isTouchDevice()) return;
  if (e.target && e.target.closest("button, #hud, #preview-overlay")) return;
  isDragging = true; prevX = e.clientX;
  if (!pointerLocked) requestGamePointerLock();
});
window.addEventListener("mouseup", () => { isDragging = false; });
window.addEventListener("mousemove", (e) => {
  if (!gameRunning || previewActive) return;
  if (pointerLocked) { player.yaw -= e.movementX * 0.0024; player.pitch = Math.max(-1.35, Math.min(1.35, player.pitch - e.movementY * 0.0024)); return; }
  if (!isDragging) return;
  player.yaw -= (e.clientX - prevX) * 0.0055; prevX = e.clientX;
});
window.addEventListener("resize", () => {
  syncRotateHint(); if (previewResizeFn) previewResizeFn();
  if (!renderer || !camera) return;
  camera.aspect = window.innerWidth / Math.max(1, window.innerHeight); camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight);
});

syncStagePickerUI();
initMonsterPreview();
animate();
initMobileControls();
