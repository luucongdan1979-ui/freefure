// =====================================================================
// SIGMA HƯNG 3D - PHIÊN BẢN MỞ RỘNG ĐẦY ĐỦ
// + FIX TRIỆT ĐỂ LỖI ĐẢO NGƯỢC CĂN NHÀ / GÓC NHÌN / MINIMAP
// + MÀN 1: TRƯỜNG HỌC (6 PHÒNG CHI TIẾT)
// + MÀN 2: BỆNH VIỆN BỎ HOANG ĐỘC LẬP (DÃY LAN CAN NỐI 6 PHÒNG)
//   - Có phòng mở sẵn, phòng khóa để vào lấy chìa khóa mở cửa
//   - Phòng Cách Ly Cuối (Phòng 6) BẮT BUỘC KHÓA để trốn thoát
//   - Tự dựng 10+ model 3D đồ bỏ hoang riêng biệt, không dùng bố cục Màn 1
// + QUÁI 3D SILHOUETTE DÀY THEO ĐÚNG VIỀN ẢNH hien.png
// =====================================================================

const CELL = 4.8;
const WALL_H = 4.2;
const PLAYER_EYE_H = 1.65;
const MILK_COOLDOWN = 10.0;
const STORAGE_KEY_UNLOCK_S2 = "sigma_hung_stage2_unlocked";

// =====================================================================
// CHỦ ĐỀ MÀU SẮC MÀN 1
// =====================================================================
const ROOM_THEMES = {
  lobby:     { floor: 0x3b4656, wall: 0x5c6b80, trim: 0x1e293b, light: 0xfff3dc, accent: 0x38bdf8, ceiling: 0x1b2330 },
  classroom: { floor: 0x41524b, wall: 0x627a70, trim: 0x1f3a2e, light: 0xf8fafc, accent: 0x4ade80, ceiling: 0x1d2924 },
  lab:       { floor: 0x25334a, wall: 0x3c5273, trim: 0x0f2942, light: 0xdbeafe, accent: 0x22d3ee, ceiling: 0x111a2b },
  library:   { floor: 0x4d3b2d, wall: 0x6e5440, trim: 0x2c1e14, light: 0xfde68a, accent: 0xf59e0b, ceiling: 0x241912 },
  storage:   { floor: 0x44464d, wall: 0x5e626b, trim: 0xd97706, light: 0xfef3c7, accent: 0xfacc15, ceiling: 0x232529 },
  exit:      { floor: 0x253d34, wall: 0x3b6152, trim: 0x16a34a, light: 0xdcfce7, accent: 0x22c55e, ceiling: 0x12241d },
};

const STAGE_1_ROOMS = [
  { id: 1, name: "Sảnh Chính",   theme: "lobby",     gr: 0, gc: 0, locked: false, hasKey: true,  isExit: false },
  { id: 2, name: "Phòng Học A",  theme: "classroom", gr: 0, gc: 1, locked: true,  hasKey: true,  isExit: false },
  { id: 3, name: "Phòng Tin 1",  theme: "lab",       gr: 0, gc: 2, locked: false, hasKey: true,  isExit: false },
  { id: 4, name: "Thư Viện",     theme: "library",   gr: 1, gc: 2, locked: true,  hasKey: true,  isExit: false },
  { id: 5, name: "Kho Thiết Bị", theme: "storage",   gr: 1, gc: 1, locked: false, hasKey: false, isExit: false },
  { id: 6, name: "Lối Thoát",    theme: "exit",      gr: 1, gc: 0, locked: true,  hasKey: false, isExit: true  },
];

// =====================================================================
// CẤU TRÚC ĐỘC LẬP MÀN 2: DÃY LAN CAN BỆNH VIỆN BỎ HOANG
// Hành lang dài chạy dọc trục Z từ -48 đến +48, rộng 6.4
// 6 phòng nối ra 2 bên hành lang qua dãy lan can. Phòng cuối bắt buộc khóa!
// =====================================================================
const HOSP_CORRIDOR_W = 6.4;
const HOSP_CORRIDOR_LEN = 96;
const HOSP_ROOM_W = 9.4;
const HOSP_ROOM_D = 8.6;

const HOSPITAL_ROOMS = [
  { id: 1, name: "Sảnh Cấp Cứu",       side: -1, zCenter: -34, locked: false, hasKey: true,  isExit: false, keyPos: { x: -8.6, z: -35.8 } },
  { id: 2, name: "Phòng Chờ Rêu Mốc",  side:  1, zCenter: -20, locked: true,  hasKey: true,  isExit: false, keyPos: { x:  8.8, z: -21.2 } },
  { id: 3, name: "Buồng Bệnh 302",     side: -1, zCenter:  -6, locked: false, hasKey: true,  isExit: false, keyPos: { x: -8.2, z:  -7.5 } },
  { id: 4, name: "Phòng Mổ Bỏ Hoang",  side:  1, zCenter:   8, locked: true,  hasKey: true,  isExit: false, keyPos: { x:  8.5, z:   9.6 } },
  { id: 5, name: "Kho Dược & Khí Oxy", side: -1, zCenter:  22, locked: false, hasKey: true,  isExit: false, keyPos: { x: -8.0, z:  23.4 } },
  { id: 6, name: "Phòng Cách Ly Cuối", side:  1, zCenter:  36, locked: true,  hasKey: false, isExit: true,  keyPos: null },
];

let currentStage = 1;
let stage2Unlocked = false;
try {
  stage2Unlocked = localStorage.getItem(STORAGE_KEY_UNLOCK_S2) === "1";
} catch (_) {}

let activeRooms = STAGE_1_ROOMS;

const ROOM_R = 8;
const ROOM_C = 8;
const ROWS = ROOM_R * 2;
const COLS = ROOM_C * 3;

const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(1));
const elevatedProps = [];
const propColliders = [];
const wallColliders = []; // Va chạm tường trực tiếp cho Màn 2
const keys = [];
const doors = [];
const animatedMeshes = [];
let exitPos = null;
let playerSpawn = { x: 0, z: 0 };
let monsterSpawn = { x: 0, z: 0 };

// =====================================================================
// TẠO QUÁI 3D SILHOUETTE TỪ FILE hien.png (HÌNH ĐẾN ĐÂU DÀY ĐẾN ĐÓ)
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
        const a = imgData[idx + 3];
        if (a > 90) {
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
// TEXTURE & CHÌA KHÓA 3D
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

  if (mossy) {
    for (let i = 0; i < 54; i++) {
      const x = ((i * 73) % 240) + 8;
      const y = ((i * 137) % 240) + 8;
      const r = 10 + (i % 28);
      const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
      grad.addColorStop(0, i % 3 === 0 ? "rgba(42, 77, 29, 0.62)" : "rgba(18, 25, 18, 0.5)");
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

  for (let i = 0; i < 32; i++) {
    const x = (i * 29) % 256;
    const w = 6 + (i % 14);
    const h = 95 + ((i * 19) % 160);
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "rgba(10, 16, 10, 0.52)");
    g.addColorStop(1, "rgba(10, 16, 10, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, w, h);
  }

  if (mossy) {
    for (let i = 0; i < 48; i++) {
      const x = (i * 59) % 256;
      const y = 128 + ((i * 37) % 124);
      const r = 12 + (i % 28);
      const rg = ctx.createRadialGradient(x, y, 2, x, y, r);
      rg.addColorStop(0, i % 2 === 0 ? "rgba(56, 98, 34, 0.78)" : "rgba(25, 43, 22, 0.72)");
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
  ctx.fillStyle = "#161c19";
  ctx.fillRect(0, 0, 256, 256);

  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const x = c * 64 + 3;
      const y = r * 64 + 3;
      const isLit = (r + c) % 5 === 0;
      ctx.fillStyle = isLit ? "#9fb3a8" : (r * 7 + c) % 3 === 0 ? "#253322" : "#2f3733";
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
// HỆ THỐNG MODEL 3D ĐỒ BỎ HOANG TỰ DỰNG RIÊNG CHO BỆNH VIỆN (MÀN 2)
// =====================================================================
const HOSP_MATS = {
  rust:    new THREE.MeshStandardMaterial({ color: 0x6b3420, roughness: 0.92, metalness: 0.25 }),
  steel:   new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.65, metalness: 0.55 }),
  dark:    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85, metalness: 0.4 }),
  tarp:    new THREE.MeshStandardMaterial({ color: 0x2b594b, roughness: 0.9, side: THREE.DoubleSide }),
  moss:    new THREE.MeshStandardMaterial({ color: 0x3b5d1e, roughness: 0.96 }),
  rail:    new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.55, metalness: 0.35 }),
  oxy:     new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.5, metalness: 0.45 }),
  cabinet: new THREE.MeshStandardMaterial({ color: 0x9aa5a0, roughness: 0.82 }),
  blood:   new THREE.MeshStandardMaterial({ color: 0x5c1414, roughness: 0.7 }),
  bulb:    new THREE.MeshBasicMaterial({ color: 0xd9f99d }),
};

function addBox(g, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  g.add(m);
  return m;
}

function buildHospitalRailingSegment3D(length = 4.8) {
  const g = new THREE.Group();
  addBox(g, length, 0.12, 0.14, HOSP_MATS.rail, 0, 1.12, 0);
  addBox(g, length, 0.08, 0.1, HOSP_MATS.steel, 0, 0.52, 0);
  addBox(g, length, 0.09, 0.16, HOSP_MATS.moss, 0, 1.13, 0.02);
  const posts = Math.max(3, Math.floor(length / 1.1));
  for (let i = 0; i <= posts; i++) {
    const px = -length / 2 + (i / posts) * length;
    addBox(g, 0.08, 1.14, 0.08, HOSP_MATS.rust, px, 0.57, 0);
  }
  return g;
}

function buildAbandonedStretcher3D() {
  const g = new THREE.Group();
  addBox(g, 2.2, 0.09, 0.88, HOSP_MATS.rust, 0, 0.55, 0, 0.04, 0, -0.05);
  addBox(g, 2.0, 0.16, 0.78, HOSP_MATS.tarp, 0, 0.68, 0, 0.08, 0.06, -0.04);
  [[-0.9, -0.35], [0.9, -0.35], [-0.9, 0.35], [0.9, 0.35]].forEach(([x, z], idx) => {
    const len = idx === 2 ? 0.32 : 0.55;
    addBox(g, 0.07, len, 0.07, HOSP_MATS.dark, x, len / 2, z);
  });
  return g;
}

function buildBrokenWheelchair3D() {
  const g = new THREE.Group();
  addBox(g, 0.64, 0.08, 0.6, HOSP_MATS.dark, 0, 0.45, 0, 0.15, 0, 0.32);
  addBox(g, 0.64, 0.62, 0.08, HOSP_MATS.rust, 0, 0.78, -0.28, 0.15, 0, 0.32);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.04, 10, 20), HOSP_MATS.dark);
  wheel.rotation.y = Math.PI / 2;
  wheel.position.set(0.38, 0.34, 0);
  g.add(wheel);
  return g;
}

function buildRustedHospitalBed3D() {
  const g = new THREE.Group();
  addBox(g, 1.2, 0.12, 2.25, HOSP_MATS.rust, 0, 0.52, 0);
  addBox(g, 1.02, 0.14, 1.55, HOSP_MATS.tarp, 0, 0.64, 0.25, 0, 0.08, 0);
  addBox(g, 1.24, 1.05, 0.09, HOSP_MATS.steel, 0, 0.98, -1.08);
  [[-0.54, -1.0], [0.54, -1.0], [-0.54, 1.0], [0.54, 1.0]].forEach(([x, z]) => {
    addBox(g, 0.08, 0.52, 0.08, HOSP_MATS.dark, x, 0.26, z);
  });
  return g;
}

function buildBrokenMedicineCabinet3D() {
  const g = new THREE.Group();
  addBox(g, 1.1, 1.75, 0.52, HOSP_MATS.cabinet, 0, 0.88, 0);
  addBox(g, 0.52, 1.55, 0.06, HOSP_MATS.rust, -0.35, 0.88, 0.38, 0, -0.55, 0);
  addBox(g, 0.22, 0.22, 0.22, HOSP_MATS.blood, 0.18, 1.86, 0.04);
  return g;
}

function buildBentIvStand3D() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.08, 14), HOSP_MATS.dark);
  base.position.y = 0.04;
  g.add(base);
  addBox(g, 0.05, 1.85, 0.05, HOSP_MATS.steel, 0.08, 0.92, 0, 0, 0, -0.16);
  addBox(g, 0.24, 0.34, 0.08, HOSP_MATS.oxy, 0.24, 1.72, 0, 0, 0, -0.2);
  return g;
}

function buildOxygenTanks3D() {
  const g = new THREE.Group();
  [-0.22, 0.22].forEach((x, i) => {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.35, 16), HOSP_MATS.oxy);
    tank.position.set(x, 0.18, 0);
    tank.rotation.z = Math.PI / 2 + (i ? 0.06 : -0.04);
    g.add(tank);
  });
  return g;
}

function buildFlickeringTubeLight3D() {
  const g = new THREE.Group();
  addBox(g, 1.6, 0.08, 0.22, HOSP_MATS.dark, 0, 3.65, 0, 0, 0, 0.14);
  const tube = addBox(g, 1.45, 0.07, 0.1, HOSP_MATS.bulb, 0, 3.55, 0, 0, 0, 0.14);
  animatedMeshes.push({ mesh: tube, type: "blink", offset: Math.random() * 10 });
  return g;
}

function buildTrashPile3D() {
  const g = new THREE.Group();
  addBox(g, 0.85, 0.52, 0.72, HOSP_MATS.rust, -0.2, 0.26, 0.1, 0, 0.4, 0);
  addBox(g, 0.65, 0.42, 0.6, HOSP_MATS.moss, 0.35, 0.21, -0.2, 0, -0.3, 0);
  const puddle = new THREE.Mesh(
    new THREE.CircleGeometry(1.15, 20),
    new THREE.MeshStandardMaterial({ color: 0x1e2d24, roughness: 0.15, metalness: 0.6 })
  );
  puddle.rotation.x = -Math.PI / 2;
  puddle.position.y = 0.02;
  g.add(puddle);
  return g;
}

function addHospitalProp(mesh, x, y, z, rotY = 0, { blockW = 0, blockD = 0, standTopY = 0 } = {}) {
  mesh.position.set(x, y, z);
  mesh.rotation.y = rotY;
  scene.add(mesh);
  if (blockW > 0 && blockD > 0) {
    propColliders.push({ minX: x - blockW / 2, maxX: x + blockW / 2, minZ: z - blockD / 2, maxZ: z + blockD / 2, blockWalk: true });
    if (standTopY > 0) {
      elevatedProps.push({ minX: x - blockW / 2, maxX: x + blockW / 2, minZ: z - blockD / 2, maxZ: z + blockD / 2, topY: standTopY });
    }
  }
}

function addWorldWallCollider(cx, cz, w, d) {
  wallColliders.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2 });
}

// =====================================================================
// DỰNG MÀN 2: DÃY LAN CAN BỆNH VIỆN BỎ HOANG ĐỘC LẬP
// =====================================================================
function buildHospitalWing() {
  wallColliders.length = 0;
  elevatedProps.length = 0;
  propColliders.length = 0;
  keys.length = 0;
  doors.length = 0;
  animatedMeshes.length = 0;

  const floorTex = makeTileTexture(0x263029, 0x1a241d, 0x4d7c0f, true);
  floorTex.repeat.set(3, 18);
  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.94 });
  const wallMat = new THREE.MeshStandardMaterial({ map: makeGrimyWallTexture(0x566153, true), roughness: 0.95 });
  const ceilMat = new THREE.MeshStandardMaterial({ map: makeCeilingGridTexture(), roughness: 0.95, side: THREE.DoubleSide });

  // Sàn & trần hành lang chính
  const corrFloor = new THREE.Mesh(new THREE.PlaneGeometry(HOSP_CORRIDOR_W, HOSP_CORRIDOR_LEN), floorMat);
  corrFloor.rotation.x = -Math.PI / 2;
  scene.add(corrFloor);

  const corrCeil = new THREE.Mesh(new THREE.PlaneGeometry(HOSP_CORRIDOR_W, HOSP_CORRIDOR_LEN), ceilMat);
  corrCeil.rotation.x = Math.PI / 2;
  corrCeil.position.y = WALL_H;
  scene.add(corrCeil);

  // Tường 2 đầu hành lang
  const endWallGeo = new THREE.BoxGeometry(HOSP_CORRIDOR_W + 1, WALL_H, 0.8);
  const wStart = new THREE.Mesh(endWallGeo, wallMat);
  wStart.position.set(0, WALL_H / 2, -HOSP_CORRIDOR_LEN / 2);
  scene.add(wStart);
  const wEnd = new THREE.Mesh(endWallGeo, wallMat);
  wEnd.position.set(0, WALL_H / 2, HOSP_CORRIDOR_LEN / 2);
  scene.add(wEnd);
  addWorldWallCollider(0, -HOSP_CORRIDOR_LEN / 2, HOSP_CORRIDOR_W + 1, 0.8);
  addWorldWallCollider(0, HOSP_CORRIDOR_LEN / 2, HOSP_CORRIDOR_W + 1, 0.8);

  // Dãy lan can dọc hai bên hành lang nối các phòng
  for (let z = -44; z <= 44; z += 4.8) {
    const railL = buildHospitalRailingSegment3D(4.8);
    railL.position.set(-HOSP_CORRIDOR_W / 2, 0, z);
    railL.rotation.y = Math.PI / 2;
    scene.add(railL);

    const railR = buildHospitalRailingSegment3D(4.8);
    railR.position.set(HOSP_CORRIDOR_W / 2, 0, z);
    railR.rotation.y = -Math.PI / 2;
    scene.add(railR);

    const colL = new THREE.Mesh(new THREE.BoxGeometry(0.45, WALL_H, 0.45), HOSP_MATS.moss);
    colL.position.set(-HOSP_CORRIDOR_W / 2, WALL_H / 2, z - 2.4);
    scene.add(colL);
    const colR = colL.clone();
    colR.position.x = HOSP_CORRIDOR_W / 2;
    scene.add(colR);

    if (Math.abs(z) % 9.6 < 0.5) {
      const light = new THREE.PointLight(0xb7d1b0, 0.55, 16);
      light.position.set(0, WALL_H - 0.5, z);
      scene.add(light);
      addHospitalProp(buildFlickeringTubeLight3D(), 0, 0, z, 0);
    }
  }

  // Dựng 6 phòng bệnh viện nhô ra 2 bên hành lang
  for (const hr of HOSPITAL_ROOMS) {
    const xCenter = hr.side * (HOSP_CORRIDOR_W / 2 + HOSP_ROOM_W / 2);
    const zCenter = hr.zCenter;

    const rFloor = new THREE.Mesh(new THREE.PlaneGeometry(HOSP_ROOM_W, HOSP_ROOM_D), floorMat);
    rFloor.rotation.x = -Math.PI / 2;
    rFloor.position.set(xCenter, 0.01, zCenter);
    scene.add(rFloor);

    const rCeil = new THREE.Mesh(new THREE.PlaneGeometry(HOSP_ROOM_W, HOSP_ROOM_D), ceilMat);
    rCeil.rotation.x = Math.PI / 2;
    rCeil.position.set(xCenter, WALL_H, zCenter);
    scene.add(rCeil);

    const backW = new THREE.Mesh(new THREE.BoxGeometry(0.6, WALL_H, HOSP_ROOM_D), wallMat);
    backW.position.set(xCenter + hr.side * (HOSP_ROOM_W / 2), WALL_H / 2, zCenter);
    scene.add(backW);
    addWorldWallCollider(xCenter + hr.side * (HOSP_ROOM_W / 2), zCenter, 0.6, HOSP_ROOM_D);

    const sideW1 = new THREE.Mesh(new THREE.BoxGeometry(HOSP_ROOM_W, WALL_H, 0.6), wallMat);
    sideW1.position.set(xCenter, WALL_H / 2, zCenter - HOSP_ROOM_D / 2);
    scene.add(sideW1);
    addWorldWallCollider(xCenter, zCenter - HOSP_ROOM_D / 2, HOSP_ROOM_W, 0.6);

    const sideW2 = sideW1.clone();
    sideW2.position.z = zCenter + HOSP_ROOM_D / 2;
    scene.add(sideW2);
    addWorldWallCollider(xCenter, zCenter + HOSP_ROOM_D / 2, HOSP_ROOM_W, 0.6);

    // Cửa phòng (khóa / mở xen kẽ; phòng 6 bắt buộc khóa)
    const doorX = hr.side * (HOSP_CORRIDOR_W / 2 + 0.15);
    const doorMat = new THREE.MeshStandardMaterial({ color: hr.locked ? 0x7f1d1d : 0x14532d, roughness: 0.7 });
    const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.2, 2.8), doorMat);
    doorMesh.position.set(doorX, 1.6, zCenter);
    scene.add(doorMesh);

    const doorObj = {
      roomId: hr.id,
      locked: hr.locked,
      x: doorX,
      z: zCenter,
      mesh: doorMesh,
      pivot: null,
      statusMat: null,
    };
    if (!hr.locked) {
      doorMesh.rotation.y = Math.PI * 0.48;
      doorMesh.position.x += hr.side > 0 ? 1.05 : -1.05;
    }
    doors.push(doorObj);

    // Bố trí nhiều đồ bỏ hoang 3D trong mỗi phòng
    addHospitalProp(buildRustedHospitalBed3D(), xCenter + hr.side * 1.9, 0, zCenter - 2.2, hr.side * 0.25, { blockW: 1.3, blockD: 2.2, standTopY: 0.8 });
    addHospitalProp(buildAbandonedStretcher3D(), xCenter + hr.side * 1.4, 0, zCenter + 2.3, -hr.side * 0.3, { blockW: 2.0, blockD: 0.9, standTopY: 0.8 });
    addHospitalProp(buildBrokenMedicineCabinet3D(), xCenter + hr.side * 3.7, 0, zCenter - 0.5, hr.side > 0 ? -Math.PI / 2 : Math.PI / 2, { blockW: 1.1, blockD: 0.7 });
    addHospitalProp(buildBentIvStand3D(), xCenter + hr.side * 0.3, 0, zCenter - 2.6, 0);
    addHospitalProp(buildOxygenTanks3D(), xCenter + hr.side * 3.3, 0, zCenter + 2.6, 0.4);
    addHospitalProp(buildBrokenWheelchair3D(), xCenter - hr.side * 0.9, 0, zCenter + 2.5, 0.8, { blockW: 0.8, blockD: 0.8 });
    addHospitalProp(buildTrashPile3D(), xCenter + hr.side * 2.5, 0, zCenter + 0.5, 0.2);

    if (hr.hasKey && hr.keyPos) {
      keys.push({ roomId: hr.id, collected: false, x: hr.keyPos.x, z: hr.keyPos.z });
    }
    if (hr.isExit) {
      exitPos = { x: xCenter + hr.side * 2.6, z: zCenter };
      const beacon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.6, 0.6, WALL_H, 16, 1, true),
        new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.38, side: THREE.DoubleSide })
      );
      beacon.position.set(exitPos.x, WALL_H / 2, exitPos.z);
      scene.add(beacon);
      animatedMeshes.push({ mesh: beacon, type: "spin" });
    }
  }

  playerSpawn = { x: 0, z: -40 };
  monsterSpawn = { x: 0, z: 28 };
}

// =====================================================================
// ĐỒ VẬT CHI TIẾT MÀN 1 (TRƯỜNG HỌC)
// =====================================================================
function makeDetailedProp(type) {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x9a6434, roughness: 0.72 });
  const darkWood = new THREE.MeshStandardMaterial({ color: 0x54341c, roughness: 0.82 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.55, roughness: 0.4 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.65, roughness: 0.35 });
  const screenMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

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
  } else if (type === "ghecho") {
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.85 });
    addPart(2.3, 0.12, 0.68, seatMat, 0, 0.56, 0);
    addPart(2.3, 0.52, 0.1, seatMat, 0, 0.88, -0.29);
    [-1.02, 1.02].forEach((x) => addPart(0.1, 0.56, 0.66, metal, x, 0.28, 0));
  } else if (type === "banco") {
    addPart(2.3, 0.12, 1.08, wood, 0, 1.08, 0);
    [[-1.02, -0.45], [1.02, -0.45], [-1.02, 0.45], [1.02, 0.45]].forEach(([x, z]) => addPart(0.1, 1.06, 0.1, metal, x, 0.53, z));
  } else if (type === "banghehs") {
    addPart(1.9, 0.1, 0.78, wood, 0, 0.98, -0.25);
    addPart(1.9, 0.1, 0.64, wood, 0, 0.55, 0.42);
    [[-0.84, -0.25], [0.84, -0.25]].forEach(([x, z]) => addPart(0.1, 0.96, 0.74, metal, x, 0.48, z));
  } else if (type === "banghemaytinh") {
    addPart(2.2, 0.12, 0.98, wood, 0, 1.1, -0.15);
    addPart(0.88, 0.52, 0.07, darkMetal, 0, 1.44, -0.38);
    addPart(0.79, 0.44, 0.03, screenMat, 0, 1.44, -0.34);
  } else if (type === "kesach") {
    addPart(2.36, 2.5, 0.12, darkWood, 0, 1.25, -0.35);
    [0.12, 0.76, 1.4, 2.04, 2.5].forEach((y) => addPart(2.4, 0.09, 0.78, darkWood, 0, y, 0));
  } else if (type === "thunggo") {
    addPart(1.38, 1.24, 1.38, new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.85 }), 0, 0.62, 0);
  } else if (type === "thungphi") {
    const drum = new THREE.Mesh(
      new THREE.CylinderGeometry(0.48, 0.48, 1.2, 18),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, metalness: 0.45, roughness: 0.48 })
    );
    drum.position.y = 0.6;
    g.add(drum);
  } else if (type === "pallet") {
    addPart(1.85, 0.16, 1.44, wood, 0, 0.08, 0);
    addPart(1.56, 0.88, 1.18, new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.84 }), 0, 0.6, 0);
  } else if (type === "hangrao") {
    addPart(2.25, 0.22, 0.22, new THREE.MeshStandardMaterial({ map: makeHazardTexture() }), 0, 0.96, 0);
    [-0.96, 0.96].forEach((x) => addPart(0.14, 1.12, 0.14, darkMetal, x, 0.56, 0));
  } else {
    addPart(1.3, 0.95, 0.95, wood, 0, 0.48, 0);
  }
  return g;
}

function addProp(scene, _fileName, type, x, z, { w = 1.6, d = 1.0, rotY = 0, standable = false, standY = 1.15, blockWalk = true }) {
  const fb = makeDetailedProp(type);
  fb.position.set(x, 0, z);
  fb.rotation.y = rotY;
  scene.add(fb);
  if (standable) elevatedProps.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, topY: standY });
  if (blockWalk) propColliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, blockWalk: true });
}

function gridToWorld(r, c) {
  return { x: (c - COLS / 2 + 0.5) * CELL, z: (r - ROWS / 2 + 0.5) * CELL };
}
function worldToGrid(x, z) {
  return { c: Math.floor(x / CELL + COLS / 2), r: Math.floor(z / CELL + ROWS / 2) };
}
function getRoomAtGrid(r, c) {
  const gr = Math.floor(r / ROOM_R), gc = Math.floor(c / ROOM_C);
  return activeRooms.find((rm) => rm.gr === gr && rm.gc === gc) || activeRooms[0];
}

function buildMaze6Rooms() {
  activeRooms = STAGE_1_ROOMS;
  for (let r = 0; r < ROWS; r++) grid[r].fill(1);
  elevatedProps.length = 0;
  propColliders.length = 0;
  wallColliders.length = 0;
  keys.length = 0;
  doors.length = 0;
  animatedMeshes.length = 0;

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
    const brA = a.gr * ROOM_R, bcA = a.gc * ROOM_C;
    const brB = b.gr * ROOM_R, bcB = b.gc * ROOM_C;
    let dr, dc, rotY = 0;
    if (b.gc === a.gc + 1) { dr = brA + 4; dc = bcA + ROOM_C - 1; grid[dr][dc] = 0; grid[dr][bcB] = 0; rotY = Math.PI / 2; }
    else if (b.gc === a.gc - 1) { dr = brA + 4; dc = bcA; grid[dr][dc] = 0; grid[dr][bcB + ROOM_C - 1] = 0; rotY = Math.PI / 2; }
    else if (b.gr === a.gr + 1) { dr = brA + ROOM_R - 1; dc = bcA + 4; grid[dr][dc] = 0; grid[brB][dc] = 0; rotY = 0; }
    const dp = gridToWorld(dr, dc);
    doors.push({ roomId: b.id, locked: b.locked, x: dp.x, z: dp.z, rotY, pivot: null, statusMat: null, mesh: null });
  }

  const sp = gridToWorld(4, 2);
  playerSpawn = { x: sp.x, z: sp.z };
  const mp = gridToWorld(6, 6);
  monsterSpawn = { x: mp.x, z: mp.z };
}

function buildStylishRooms(scene) {
  const roomW = ROOM_C * CELL, roomD = ROOM_R * CELL;
  for (const room of activeRooms) {
    const theme = ROOM_THEMES[room.theme] || ROOM_THEMES.lobby;
    const center = gridToWorld(room.gr * ROOM_R + ROOM_R / 2 - 0.5, room.gc * ROOM_C + ROOM_C / 2 - 0.5);
    const floorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(roomW, roomD),
      new THREE.MeshStandardMaterial({ map: makeTileTexture(theme.floor, theme.trim, theme.accent, false), roughness: 0.76 })
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(center.x, 0.01, center.z);
    scene.add(floorMesh);

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(roomW, roomD),
      new THREE.MeshStandardMaterial({ color: theme.ceiling, roughness: 0.92, side: THREE.DoubleSide })
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(center.x, WALL_H + 0.02, center.z);
    scene.add(ceiling);

    const light = new THREE.PointLight(theme.light, 0.78, CELL * 7.2);
    light.position.set(center.x, WALL_H - 0.55, center.z);
    scene.add(light);
  }

  const wallGeo = new THREE.BoxGeometry(CELL, WALL_H, CELL);
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (grid[r][c] !== 1) continue;
      const room = getRoomAtGrid(r, c);
      const theme = ROOM_THEMES[room.theme] || ROOM_THEMES.lobby;
      const pos = gridToWorld(r, c);
      const w = new THREE.Mesh(wallGeo, new THREE.MeshStandardMaterial({ color: theme.wall, roughness: 0.82 }));
      w.position.set(pos.x, WALL_H / 2, pos.z);
      scene.add(w);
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
  }
}

function populateFurniture6Rooms(scene) {
  for (const room of activeRooms) {
    const br = room.gr * ROOM_R, bc = room.gc * ROOM_C;
    const pA = gridToWorld(br + 2, bc + 2);
    const pB = gridToWorld(br + 5, bc + 2);
    const pC = gridToWorld(br + 5, bc + 5);
    const pD = gridToWorld(br + 2, bc + 6);

    if (room.theme === "lobby") {
      addProp(scene, "", "banletan", pA.x, pA.z, { w: 2.9, d: 1.2, standable: true, standY: 1.24 });
      addProp(scene, "", "ghecho", pB.x, pB.z, { w: 2.3, d: 0.8, standable: true, standY: 0.72 });
    } else if (room.theme === "classroom") {
      addProp(scene, "", "banco", pA.x, pA.z, { w: 2.3, d: 1.1, standable: true, standY: 1.16 });
      addProp(scene, "", "banghehs", pB.x, pB.z, { w: 1.9, d: 1.3, standable: true, standY: 1.04 });
      addProp(scene, "", "banghehs", pC.x, pC.z, { w: 1.9, d: 1.3, standable: true, standY: 1.04 });
    } else if (room.theme === "lab") {
      addProp(scene, "", "banghemaytinh", pA.x, pA.z, { w: 2.2, d: 1.5, standable: true, standY: 1.18 });
      addProp(scene, "", "banghemaytinh", pB.x, pB.z, { w: 2.2, d: 1.5, standable: true, standY: 1.18 });
    } else if (room.theme === "library") {
      addProp(scene, "", "kesach", pA.x, pA.z, { w: 2.4, d: 0.9 });
      addProp(scene, "", "kesach", pC.x, pC.z, { w: 2.4, d: 0.9 });
    } else if (room.theme === "storage") {
      addProp(scene, "", "thunggo", pB.x, pB.z, { w: 1.4, d: 1.4, standable: true, standY: 1.26 });
      addProp(scene, "", "pallet", pD.x, pD.z, { w: 1.85, d: 1.4, standable: true, standY: 1.04 });
    } else if (room.theme === "exit") {
      addProp(scene, "", "hangrao", pA.x, pA.z, { w: 2.25, d: 0.5 });
      addProp(scene, "", "thungphi", pC.x, pC.z, { w: 1.0, d: 1.0, standable: true, standY: 1.2 });
    }
  }
}

function buildSealedDoorFrame(d, theme) {
  const frame = new THREE.Group();
  frame.position.set(d.x, 0, d.z);
  frame.rotation.y = d.rotY;

  const statusMat = new THREE.MeshBasicMaterial({ color: d.locked ? 0xef4444 : 0x22c55e });
  const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.16, 0.85), statusMat);
  beacon.position.set(0, 3.55, 0);
  frame.add(beacon);

  const pivot = new THREE.Group();
  pivot.position.set(-1.26, 0, 0);
  frame.add(pivot);

  const leaf = new THREE.Mesh(
    new THREE.BoxGeometry(2.54, 3.36, 0.28),
    new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.35, roughness: 0.7 })
  );
  leaf.position.set(1.27, 1.68, 0);
  pivot.add(leaf);

  d.pivot = pivot;
  d.statusMat = statusMat;
  applyDoorVisualState(d);
  return frame;
}

function applyDoorVisualState(d) {
  if (d.pivot) {
    d.pivot.rotation.y = d.locked ? 0 : Math.PI * 0.52;
  } else if (d.mesh && !d.locked) {
    d.mesh.rotation.y = Math.PI * 0.48;
    d.mesh.position.x += d.mesh.position.x > 0 ? 1.05 : -1.05;
    d.mesh.material.color.setHex(0x16a34a);
  }
  if (d.statusMat) d.statusMat.color.setHex(d.locked ? 0xef4444 : 0x22c55e);
}

// =====================================================================
// HỆ QUY CHIẾU CHUẨN — FIX LỖI ĐẢO NGƯỢC KHI XOAY & DI CHUYỂN
// =====================================================================
function getForwardVector(yaw) {
  return { x: -Math.sin(yaw), z: -Math.cos(yaw) };
}
function getRightVector(yaw) {
  return { x: Math.cos(yaw), z: -Math.sin(yaw) };
}

function isBlocked(x, z, footY = 0) {
  if (currentStage === 2) {
    if (Math.abs(x) > 12.6 || Math.abs(z) > HOSP_CORRIDOR_LEN / 2 - 0.5) return true;
    if (Math.abs(x) > HOSP_CORRIDOR_W / 2 - 0.15) {
      const inRoom = HOSPITAL_ROOMS.some(
        (hr) => Math.abs(z - hr.zCenter) < HOSP_ROOM_D / 2 - 0.2 &&
          (hr.side > 0 ? x >= HOSP_CORRIDOR_W / 2 - 0.2 : x <= -HOSP_CORRIDOR_W / 2 + 0.2)
      );
      if (!inRoom) return true;
    }
    for (const w of wallColliders) {
      if (x >= w.minX - 0.36 && x <= w.maxX + 0.36 && z >= w.minZ - 0.36 && z <= w.maxZ + 0.36) return true;
    }
    for (const d of doors) {
      if (d.locked && Math.hypot(x - d.x, z - d.z) < 1.9) return true;
    }
    for (const p of propColliders) {
      if (!p.blockWalk) continue;
      if (x >= p.minX - 0.32 && x <= p.maxX + 0.32 && z >= p.minZ - 0.32 && z <= p.maxZ + 0.32) {
        const elev = elevatedProps.find((e) => e.minX === p.minX && e.maxX === p.maxX && e.minZ === p.minZ && e.maxZ === p.maxZ);
        if (elev && footY >= elev.topY - 0.28) continue;
        return true;
      }
    }
    return false;
  }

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

// =====================================================================
// Scene, Intro Preview, Minimap, Pointer Lock, Mobile & Game Loop
// =====================================================================
let scene, camera, renderer, monsterMesh, milkWaveMesh;
let gameRunning = false;
let previewActive = false;
let previewTimer = 0;
const PREVIEW_DURATION = 5.5;

let pointerLocked = false;
let lastTime = performance.now();
let animClock = 0;
let dismissRotateHint = false;
let previewResizeFn = null;

const minimapCanvas = document.getElementById("minimap-canvas");
const minimapCtx = minimapCanvas ? minimapCanvas.getContext("2d") : null;
const hpBarFill = document.getElementById("hp-bar-fill");
const hpEl = document.getElementById("hp-val");
const keysEl = document.getElementById("keys-val");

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
const previewOverlayEl = document.getElementById("preview-overlay");
const previewLabelEl = document.getElementById("preview-label");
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
  if (!gameRunning || previewActive || !isPointerLockSupported()) return;
  try { canvasEl().requestPointerLock(); } catch (_) {}
}
function releaseGamePointerLock() {
  try { if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock(); } catch (_) {}
}
function syncCrosshair() {
  const ch = document.getElementById("crosshair");
  if (!ch) return;
  ch.classList.toggle("hidden", !(gameRunning && !previewActive && pointerLocked));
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
  const isUiControl = (target) =>
    Boolean(target && target.closest("#joy-zone, .mobile-actions, .hp-bar-wrap, #minimap-wrap, #mc-inventory, .toast, #rotate-hint, #preview-overlay"));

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
    if (!gameRunning || previewActive || !isTouchDevice()) return;
    e.preventDefault();
    const t = e.changedTouches[0];
    touchState.joyId = t.identifier;
    updateJoystick(t);
  }, { passive: false });

  joyZone.addEventListener("touchmove", (e) => {
    if (!gameRunning || previewActive || !isTouchDevice() || touchState.joyId === null) return;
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
    if (!gameRunning || previewActive || !isTouchDevice() || touchState.lookId !== null) return;
    for (const t of Array.from(e.changedTouches)) {
      if (t.identifier === touchState.joyId || isUiControl(t.target)) continue;
      touchState.lookId = t.identifier; touchState.lastLookX = t.clientX; touchState.lastLookY = t.clientY;
      break;
    }
  }, { passive: true });

  window.addEventListener("touchmove", (e) => {
    if (!gameRunning || previewActive || !isTouchDevice() || touchState.lookId === null) return;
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

function showMenuView(viewId) {
  document.querySelectorAll(".menu-view").forEach((v) => v.classList.remove("active"));
  const target = document.getElementById(viewId);
  if (target) target.classList.add("active");
  if (viewId === "menu-monster" && previewResizeFn) setTimeout(previewResizeFn, 40);
}

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove("hidden");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toastEl.classList.add("hidden"), 2500);
}

function syncStagePickerUI() {
  const s2Card = document.getElementById("stage-2-card");
  const s2Badge = document.getElementById("stage-2-badge");
  if (s2Card && s2Badge) {
    s2Card.classList.toggle("locked", !stage2Unlocked);
    s2Badge.textContent = stage2Unlocked ? "ĐÃ MỞ" : "🔒 ĐÃ KHÓA";
    s2Badge.classList.toggle("unlocked", stage2Unlocked);
  }
  if (!stage2Unlocked && currentStage === 2) currentStage = 1;

  document.querySelectorAll(".stage-card").forEach((c) => {
    c.classList.toggle("active", Number(c.dataset.stage) === currentStage);
  });

  const descEl = document.getElementById("stage-desc");
  if (descEl) {
    descEl.textContent =
      currentStage === 2
        ? "Dãy lan can bệnh viện bỏ hoang nối 6 phòng (có phòng mở, phòng khóa). Phòng cuối bắt buộc khóa!"
        : "6 phòng học tối tăm. Thu thập chìa khóa mở cửa, nhảy lên bàn/tủ né sóng sữa và tới Lối Thoát!";
  }
}

document.getElementById("btn-open-play")?.addEventListener("click", () => {
  syncStagePickerUI();
  showMenuView("menu-stages");
});
document.getElementById("btn-open-monster")?.addEventListener("click", () => {
  showMenuView("menu-monster");
});
document.getElementById("btn-back-home-1")?.addEventListener("click", () => showMenuView("menu-home"));
document.getElementById("btn-back-home-2")?.addEventListener("click", () => showMenuView("menu-home"));

document.querySelectorAll(".stage-card").forEach((card) => {
  card.addEventListener("click", () => {
    const st = Number(card.dataset.stage);
    if (st === 2 && !stage2Unlocked) {
      showToast("Hoàn thành Màn 1 để mở khóa Màn 2!");
      return;
    }
    currentStage = st;
    syncStagePickerUI();
  });
});

function initMonsterPreview() {
  const wrap = document.getElementById("monster-3d-preview");
  if (!wrap) return;

  const pScene = new THREE.Scene();
  const w0 = wrap.clientWidth || 440;
  const h0 = wrap.clientHeight || 240;

  const pCam = new THREE.PerspectiveCamera(42, w0 / h0, 0.1, 50);
  pCam.position.set(0, 0.2, 4.4);

  const pRen = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  pRen.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  pRen.setSize(w0, h0);
  wrap.innerHTML = "";
  wrap.appendChild(pRen.domElement);

  pScene.add(new THREE.AmbientLight(0xffffff, 1.05));
  const keyLight = new THREE.DirectionalLight(0xfef08a, 1.25);
  keyLight.position.set(3, 4, 5);
  pScene.add(keyLight);

  const rimLight = new THREE.PointLight(0xf97316, 1.1, 14);
  rimLight.position.set(-2.5, 1.5, -2.5);
  pScene.add(rimLight);

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.28, 0.18, 32),
    new THREE.MeshStandardMaterial({ color: 0x451a03, metalness: 0.5, roughness: 0.4 })
  );
  base.position.y = -1.42;
  pScene.add(base);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.16, 0.045, 12, 40),
    new THREE.MeshBasicMaterial({ color: 0xfacc15 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -1.32;
  pScene.add(ring);

  const monsterObj = createMonster3DInstance(1.85, 2.7, 0.58);
  monsterObj.position.y = 0.08;
  pScene.add(monsterObj);

  previewResizeFn = () => {
    const w = wrap.clientWidth, h = wrap.clientHeight;
    if (!w || !h) return;
    pCam.aspect = w / h;
    pCam.updateProjectionMatrix();
    pRen.setSize(w, h);
  };

  (function loop() {
    requestAnimationFrame(loop);
    monsterObj.rotation.y += 0.018;
    monsterObj.position.y = 0.08 + Math.sin(performance.now() * 0.003) * 0.06;
    pRen.render(pScene, pCam);
  })();
}

function initGameScene() {
  scene = new THREE.Scene();
  const isHospital = currentStage === 2;
  const bgHex = isHospital ? 0x0b110d : 0x0b101b;
  scene.background = new THREE.Color(bgHex);
  scene.fog = new THREE.FogExp2(bgHex, isHospital ? 0.028 : 0.02);

  camera = new THREE.PerspectiveCamera(75, window.innerWidth / Math.max(1, window.innerHeight), 0.1, 220);
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  const container = document.getElementById("game-container");
  container.innerHTML = "";
  container.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(isHospital ? 0xd9e4d2 : 0xffffff, isHospital ? 0.58 : 0.68));
  const dir = new THREE.DirectionalLight(isHospital ? 0xb7d1b0 : 0xf8fafc, isHospital ? 0.62 : 0.72);
  dir.position.set(30, 50, 30);
  scene.add(dir);

  if (isHospital) {
    buildHospitalWing();
  } else {
    buildMaze6Rooms();
    buildStylishRooms(scene);
    populateFurniture6Rooms(scene);
    for (const d of doors) {
      const g = worldToGrid(d.x, d.z);
      const room = getRoomAtGrid(g.r, g.c);
      const theme = ROOM_THEMES[room.theme] || ROOM_THEMES.lobby;
      scene.add(buildSealedDoorFrame(d, theme));
    }
  }

  for (const k of keys) {
    const holder = new THREE.Group();
    holder.position.set(k.x, 1.25, k.z);
    holder.add(makeKey3D());
    scene.add(holder);
    k.holder = holder;
  }

  monsterMesh = createMonster3DInstance(1.9, 3.0, 0.65);
  scene.add(monsterMesh);

  milkWaveMesh = new THREE.Mesh(
    new THREE.BoxGeometry(isHospital ? 40 : COLS * CELL, 1.0, isHospital ? 120 : ROWS * CELL),
    new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.72 })
  );
  milkWaveMesh.position.set(0, -5, 0);
  scene.add(milkWaveMesh);

  player.x = playerSpawn.x;
  player.z = playerSpawn.z;
  player.y = PLAYER_EYE_H;
  player.vy = 0;
  player.pitch = 0;
  player.yaw = isHospital ? Math.PI : 0; // Nhìn dọc hành lang về phía +Z
  player.hp = 100;
  player.keysCount = 0;

  monster.x = monsterSpawn.x;
  monster.z = monsterSpawn.z;
  monster.y = 1.55;
  monster.speed = isHospital ? 6.5 : 6.25;
  monster.skillTimer = MILK_COOLDOWN;
  monster.milkActiveTimer = 0;

  updateHud();
}

function finishIntroPreview() {
  previewActive = false;
  previewOverlayEl?.classList.add("hidden");
  hud.classList.remove("hidden");
  camera.rotation.order = "YXZ";
  if (!isTouchDevice()) requestGamePointerLock();
  syncCrosshair();
  showToast(currentStage === 2 ? "Bệnh Viện Bỏ Hoang — Lấy chìa khóa mở phòng cuối!" : "Màn 1 — Tìm chìa khóa tới Lối Thoát!");
}

document.getElementById("btn-skip-preview")?.addEventListener("click", finishIntroPreview);

function getPropHeightAt(x, z) {
  let h = 0;
  for (const p of elevatedProps) {
    if (x >= p.minX - 0.52 && x <= p.maxX + 0.52 && z >= p.minZ - 0.52 && z <= p.maxZ + 0.52) {
      if (p.topY > h) h = p.topY;
    }
  }
  return h;
}

function triggerMilkSkill() {
  milkAlert.classList.remove("hidden");
  milkAlert.style.animation = "none";
  void milkAlert.offsetWidth;
  milkAlert.style.animation = "milkPopFade 1s ease-out forwards";
  setTimeout(() => milkAlert.classList.add("hidden"), 1000);
  monster.milkActiveTimer = 5.0;
  monster.milkTickTimer = 0;
  showToast("PHUN SỮA! Nhảy lên giường/băng ca/bàn ngay!");
}

function drawMinimap() {
  if (!minimapCtx || !minimapCanvas || !gameRunning || previewActive) return;
  const w = minimapCanvas.width, h = minimapCanvas.height;
  minimapCtx.clearRect(0, 0, w, h);
  minimapCtx.fillStyle = "#160a03";
  minimapCtx.fillRect(0, 0, w, h);

  let toMap;
  if (currentStage === 2) {
    toMap = (wx, wz) => ({
      x: ((wz + 48) / 96) * w,
      y: ((wx + 14) / 28) * h,
    });
    // Vẽ hành lang chính
    minimapCtx.fillStyle = "rgba(132, 204, 22, 0.25)";
    const c1 = toMap(-3.2, -48), c2 = toMap(3.2, 48);
    minimapCtx.fillRect(c1.x, c1.y, c2.x - c1.x, c2.y - c1.y);
    // Vẽ 6 phòng
    for (const hr of HOSPITAL_ROOMS) {
      const rx1 = hr.side > 0 ? 3.2 : -12.6;
      const rx2 = hr.side > 0 ? 12.6 : -3.2;
      const p1 = toMap(rx1, hr.zCenter - HOSP_ROOM_D / 2);
      const p2 = toMap(rx2, hr.zCenter + HOSP_ROOM_D / 2);
      minimapCtx.fillRect(p1.x, p1.y, p2.x - p1.x, p2.y - p1.y);
    }
  } else {
    const cellW = w / COLS, cellH = h / ROWS;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (grid[r][c] === 0) {
          minimapCtx.fillStyle = "rgba(253, 224, 71, 0.22)";
          minimapCtx.fillRect(c * cellW, r * cellH, cellW + 0.3, cellH + 0.3);
        }
      }
    }
    toMap = (wx, wz) => ({ x: (wx / CELL + COLS / 2) * cellW, y: (wz / CELL + ROWS / 2) * cellH });
  }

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

  // Mũi tên người chơi đồng bộ đúng hướng nhìn thực tế
  const pp = toMap(player.x, player.z);
  const fwd = getForwardVector(player.yaw);
  const mapAngle = currentStage === 2 ? Math.atan2(fwd.x, fwd.z) : Math.atan2(fwd.z, fwd.x);
  minimapCtx.save();
  minimapCtx.translate(pp.x, pp.y);
  minimapCtx.rotate(mapAngle);
  minimapCtx.fillStyle = "#38bdf8";
  minimapCtx.beginPath();
  minimapCtx.moveTo(4.5, 0);
  minimapCtx.lineTo(-3.5, 3.2);
  minimapCtx.lineTo(-3.5, -3.2);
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
  previewActive = false;
  pointerLocked = false;
  releaseGamePointerLock();
  syncCrosshair();
  resetMobileInputs();
  syncRotateHint();
  previewOverlayEl?.classList.add("hidden");
  hud.classList.add("hidden");
  endScreen.classList.remove("hidden");

  const ribbon = document.getElementById("end-ribbon");
  const title = document.getElementById("end-title");
  if (ribbon) {
    ribbon.classList.toggle("winner", won);
    ribbon.classList.toggle("loser", !won);
  }
  if (title) title.textContent = won ? "WINNER" : "LOSER";
  document.getElementById("end-desc").textContent = msg;

  if (won && currentStage === 1) {
    stage2Unlocked = true;
    try { localStorage.setItem(STORAGE_KEY_UNLOCK_S2, "1"); } catch (_) {}
    syncStagePickerUI();
  }

  const nextBtn = document.getElementById("btn-next-stage");
  if (nextBtn) nextBtn.classList.toggle("hidden", !(won && currentStage === 1));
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

  if (previewActive) {
    previewTimer += dt;
    const t = Math.min(1, previewTimer / PREVIEW_DURATION);
    monsterMesh.position.set(monster.x, monster.y, monster.z);
    monsterMesh.rotation.y += dt * 1.8;

    if (t < 0.55) {
      const k = t / 0.55;
      if (previewLabelEl) {
        previewLabelEl.textContent = currentStage === 2 ? "XEM TRƯỚC: DÃY LAN CAN BỆNH VIỆN..." : "XEM TRƯỚC: MÀN 1 TRƯỜNG HỌC...";
      }
      if (currentStage === 2) {
        camera.position.set(0, 2.5, -38 + k * 56);
        camera.lookAt(0, 1.5, -18 + k * 56);
      } else {
        const angle = k * Math.PI * 0.85;
        const roomCenter = gridToWorld(4, 10);
        camera.position.set(roomCenter.x + Math.cos(angle) * 20, 3.2, roomCenter.z + Math.sin(angle) * 14);
        camera.lookAt(roomCenter.x, 1.5, roomCenter.z);
      }
    } else {
      const k = (t - 0.55) / 0.45;
      if (previewLabelEl) previewLabelEl.textContent = "CẢNH BÁO: SIGMA HƯNG ĐÃ XUẤT HIỆN!";
      const orbit = k * Math.PI * 1.2;
      camera.position.set(monster.x + Math.sin(orbit) * 4.8, 2.1, monster.z + Math.cos(orbit) * 4.8);
      camera.lookAt(monster.x, 1.65, monster.z);
    }

    if (previewTimer >= PREVIEW_DURATION) finishIntroPreview();
    return;
  }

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
    const fwd = getForwardVector(player.yaw);
    const right = getRightVector(player.yaw);
    moveWithSlide(player, (fwd.x * f + right.x * s) * speed * dt, (fwd.z * f + right.z * s) * speed * dt, currentFootY);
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
    if (finalDoor && finalDoor.locked) {
      showToast("Cửa phòng cuối đang khóa! Hãy lấy chìa khóa để mở.");
    } else {
      endGame(
        true,
        currentStage === 2
          ? "Bạn đã mở cửa cuối và thoát khỏi Dãy Lan Can Bệnh Viện Bỏ Hoang!"
          : "Bạn đã hoàn thành Màn 1 và MỞ KHÓA Màn 2: Bệnh Viện Bỏ Hoang!"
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

async function startCurrentStage() {
  menuScreen.classList.add("hidden");
  endScreen.classList.add("hidden");
  hud.classList.add("hidden");
  previewOverlayEl?.classList.remove("hidden");

  resetMobileInputs();
  initGameScene();
  gameRunning = true;
  previewActive = true;
  previewTimer = 0;
  lastTime = performance.now();

  if (isTouchDevice()) await requestLandscapeLock();
  syncRotateHint();
  syncCrosshair();
}

document.getElementById("btn-start-game")?.addEventListener("click", startCurrentStage);
document.getElementById("btn-replay")?.addEventListener("click", startCurrentStage);
document.getElementById("btn-next-stage")?.addEventListener("click", async () => {
  currentStage = 2;
  syncStagePickerUI();
  await startCurrentStage();
});
document.getElementById("btn-try-landscape")?.addEventListener("click", async () => { await requestLandscapeLock(); syncRotateHint(); });
document.getElementById("btn-dismiss-rotate")?.addEventListener("click", () => { dismissRotateHint = true; syncRotateHint(); });
document.getElementById("btn-back-menu")?.addEventListener("click", () => {
  releaseGamePointerLock();
  endScreen.classList.add("hidden");
  menuScreen.classList.remove("hidden");
  showMenuView("menu-home");
});

window.addEventListener("keydown", (e) => { input[e.code] = true; });
window.addEventListener("keyup", (e) => { input[e.code] = false; });
window.addEventListener("mousedown", (e) => {
  if (!gameRunning || previewActive || isTouchDevice()) return;
  if (e.target && e.target.closest("button, .f-panel, #rotate-hint, .hp-bar-wrap, #minimap-wrap, #mc-inventory, #preview-overlay")) return;
  isDragging = true; prevX = e.clientX;
  if (!pointerLocked) requestGamePointerLock();
});
window.addEventListener("mouseup", () => { isDragging = false; });
window.addEventListener("mousemove", (e) => {
  if (!gameRunning || previewActive) return;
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

syncStagePickerUI();
initMonsterPreview();
animate();
initMobileControls();
