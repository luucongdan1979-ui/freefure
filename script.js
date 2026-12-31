// =====================================================================
// SIGMA HƯNG - MÀN 1 (TRƯỜNG HỌC) & MÀN 2 (BỆNH VIỆN BỎ HOANG KINH DỊ)
// =====================================================================

const CELL = 4.8;
const WALL_H = 4.2;
const PLAYER_EYE_H = 1.65;
const MILK_COOLDOWN = 10.0;

let currentStage = 1;

const ROOM_THEMES = {
  lobby:     { floor: 0x3b4656, wall: 0x5c6b80, trim: 0x1e293b, light: 0xfff3dc, accent: 0x38bdf8, ceiling: 0x1b2330 },
  classroom: { floor: 0x41524b, wall: 0x627a70, trim: 0x1f3a2e, light: 0xf8fafc, accent: 0x4ade80, ceiling: 0x1d2924 },
  lab:       { floor: 0x25334a, wall: 0x3c5273, trim: 0x0f2942, light: 0xdbeafe, accent: 0x22d3ee, ceiling: 0x111a2b },
  library:   { floor: 0x4d3b2d, wall: 0x6e5440, trim: 0x2c1e14, light: 0xfde68a, accent: 0xf59e0b, ceiling: 0x241912 },
  storage:   { floor: 0x44464d, wall: 0x5e626b, trim: 0xd97706, light: 0xfef3c7, accent: 0xfacc15, ceiling: 0x232529 },
  exit:      { floor: 0x253d34, wall: 0x3b6152, trim: 0x16a34a, light: 0xdcfce7, accent: 0x22c55e, ceiling: 0x12241d },
  hosp_corridor: { floor: 0x242b29, wall: 0x4b5449, trim: 0x1d353a, light: 0x9fb3b8, accent: 0x38bdf8, ceiling: 0x161c1a },
  hosp_ward:     { floor: 0x202725, wall: 0x424d41, trim: 0x14332d, light: 0x86efac, accent: 0x2dd4bf, ceiling: 0x131917 },
  hosp_triage:   { floor: 0x272c2a, wall: 0x51574c, trim: 0x2b3338, light: 0xcbd5e1, accent: 0xf59e0b, ceiling: 0x181d1b },
  hosp_exit:     { floor: 0x1d2b25, wall: 0x364a3e, trim: 0x15803d, light: 0x4ade80, accent: 0x22c55e, ceiling: 0x0f1915 },
};

const STAGE_ROOMS = {
  1: [
    { id: 1, name: "Sảnh Chính",   theme: "lobby",     gr: 0, gc: 0, locked: false, hasKey: true,  isExit: false },
    { id: 2, name: "Phòng Học A",  theme: "classroom", gr: 0, gc: 1, locked: true,  hasKey: true,  isExit: false },
    { id: 3, name: "Phòng Tin 1",  theme: "lab",       gr: 0, gc: 2, locked: false, hasKey: true,  isExit: false },
    { id: 4, name: "Thư Viện",     theme: "library",   gr: 1, gc: 2, locked: true,  hasKey: true,  isExit: false },
    { id: 5, name: "Kho Thiết Bị", theme: "storage",   gr: 1, gc: 1, locked: false, hasKey: false, isExit: false },
    { id: 6, name: "Lối Thoát",    theme: "exit",      gr: 1, gc: 0, locked: true,  hasKey: false, isExit: true  },
  ],
  2: [
    { id: 1, name: "Hành Lang Tiếp Nhận", theme: "hosp_corridor", gr: 0, gc: 0, locked: false, hasKey: true,  isExit: false },
    { id: 2, name: "Buồng Bệnh 01",     theme: "hosp_ward",     gr: 0, gc: 1, locked: true,  hasKey: true,  isExit: false },
    { id: 3, name: "Khu Chờ & Cáng",    theme: "hosp_triage",   gr: 0, gc: 2, locked: false, hasKey: true,  isExit: false },
    { id: 4, name: "Hành Lang Rêu",     theme: "hosp_corridor", gr: 1, gc: 2, locked: true,  hasKey: true,  isExit: false },
    { id: 5, name: "Buồng Cách Ly",     theme: "hosp_ward",     gr: 1, gc: 1, locked: false, hasKey: false, isExit: false },
    { id: 6, name: "Phòng Cứu Hộ Cuối", theme: "hosp_exit",     gr: 1, gc: 0, locked: true,  hasKey: false, isExit: true  },
  ],
};

function getRooms() {
  return STAGE_ROOMS[currentStage] || STAGE_ROOMS[1];
}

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

function makeKey3D() {
  const g = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({
    color: 0xfacc15, emissive: 0x854d0e, emissiveIntensity: 0.45, metalness: 0.88, roughness: 0.22,
  });
  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.055, 12, 24), gold); bow.position.set(-0.28, 0, 0);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.56, 12), gold);
  shaft.rotation.z = Math.PI / 2; shaft.position.set(0.18, 0, 0);
  const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.17, 0.06), gold); t1.position.set(0.32, -0.1, 0);
  const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.06), gold); t2.position.set(0.43, -0.12, 0);
  g.add(bow, shaft, t1, t2);
  g.rotation.z = 0.25;
  return g;
}

function makeTileTexture(baseHex, lineHex, accentHex, mossGrime = false) {
  const canvas = document.createElement("canvas"); canvas.width = 256; canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#" + baseHex.toString(16).padStart(6, "0"); ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = "rgba(255,255,255,0.03)"; ctx.fillRect(0, 0, 128, 128); ctx.fillRect(128, 128, 128, 128);
  ctx.strokeStyle = "#" + lineHex.toString(16).padStart(6, "0"); ctx.lineWidth = 4; ctx.strokeRect(2, 2, 252, 252);
  ctx.strokeStyle = "rgba(255,255,255,0.07)"; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(128, 0); ctx.lineTo(128, 256); ctx.moveTo(0, 128); ctx.lineTo(256, 128); ctx.stroke();

  if (mossGrime) {
    for (let i = 0; i < 48; i++) {
      const x = (i * 53 + 19) % 256, y = (i * 97 + 11) % 256, rad = 6 + (i % 20);
      const grad = ctx.createRadialGradient(x, y, 1, x, y, rad);
      grad.addColorStop(0, i % 3 === 0 ? "rgba(38, 74, 43, 0.55)" : "rgba(18, 24, 20, 0.42)");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.fillStyle = "#" + accentHex.toString(16).padStart(6, "0"); ctx.globalAlpha = mossGrime ? 0.1 : 0.22;
  ctx.fillRect(122, 122, 12, 12); ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(ROOM_C, ROOM_R);
  return tex;
}

function makeMossWallTexture(baseHex, mossHex) {
  const canvas = document.createElement("canvas"); canvas.width = 256; canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#" + baseHex.toString(16).padStart(6, "0"); ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 34; i++) {
    const x = (i * 37 + 7) % 256, h = 80 + ((i * 61) % 175);
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "rgba(15, 23, 18, 0.65)"); grad.addColorStop(1, "rgba(15, 23, 18, 0)");
    ctx.fillStyle = grad; ctx.fillRect(x, 0, 7 + (i % 15), h);
  }
  const mossGrad = ctx.createLinearGradient(0, 150, 0, 256);
  mossGrad.addColorStop(0, "rgba(35, 76, 40, 0)"); mossGrad.addColorStop(1, "rgba(35, 76, 40, 0.72)");
  ctx.fillStyle = mossGrad; ctx.fillRect(0, 150, 256, 106);

  ctx.fillStyle = "#" + mossHex.toString(16).padStart(6, "0"); ctx.globalAlpha = 0.34;
  for (let i = 0; i < 24; i++) {
    ctx.beginPath(); ctx.arc((i * 59) % 256, (i * 83) % 256, 8 + (i % 26), 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeCeilingGridTexture() {
  const canvas = document.createElement("canvas"); canvas.width = 256; canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#222926"; ctx.fillRect(0, 0, 256, 256); ctx.strokeStyle = "#0b0f0d"; ctx.lineWidth = 4;
  for (let i = 0; i <= 256; i += 32) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 3);
  return tex;
}

function makeHazardTexture() {
  const canvas = document.createElement("canvas"); canvas.width = 128; canvas.height = 32;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#eab308"; ctx.fillRect(0, 0, 128, 32); ctx.fillStyle = "#111827";
  for (let x = -32; x < 160; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 32); ctx.lineTo(x + 12, 32); ctx.lineTo(x + 24, 0); ctx.lineTo(x + 12, 0);
    ctx.closePath(); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(6, 1);
  return tex;
}

function makeDetailedProp(type) {
  const g = new THREE.Group();
  const isHosp = currentStage === 2;
  const wood = new THREE.MeshStandardMaterial({ color: isHosp ? 0x5c4632 : 0x9a6434, roughness: 0.85 });
  const darkWood = new THREE.MeshStandardMaterial({ color: isHosp ? 0x2f251b : 0x54341c, roughness: 0.9 });
  const metal = new THREE.MeshStandardMaterial({ color: isHosp ? 0x3b494a : 0x334155, metalness: 0.5, roughness: 0.55 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.65, roughness: 0.45 });
  const mossMat = new THREE.MeshStandardMaterial({ color: 0x2d5a32, roughness: 0.95 });
  const screenMat = new THREE.MeshBasicMaterial({ color: isHosp ? 0x22d3ee : 0x38bdf8 });

  const addPart = (w, h, d, mat, x, y, z, rx = 0, ry = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); m.rotation.set(rx, ry, 0); g.add(m); return m;
  };

  if (type === "banletan") {
    addPart(2.9, 1.12, 1.16, wood, 0, 0.56, 0); addPart(2.98, 0.1, 1.26, darkWood, 0, 1.17, 0);
    addPart(0.92, 0.52, 0.08, darkMetal, -0.55, 1.49, -0.26); addPart(0.82, 0.42, 0.04, screenMat, -0.55, 1.49, -0.21);
  } else if (type === "ghecho") {
    const seatMat = new THREE.MeshStandardMaterial({ color: isHosp ? 0x294b4d : 0x1e3a8a, roughness: 0.9 });
    addPart(2.3, 0.12, 0.68, seatMat, 0, 0.56, 0); addPart(2.3, 0.52, 0.1, seatMat, 0, 0.88, -0.29);
    [-1.02, 1.02].forEach((x) => { addPart(0.1, 0.56, 0.66, metal, x, 0.28, 0); addPart(0.08, 0.28, 0.58, darkMetal, x, 0.74, 0.02); });
    if (isHosp) addPart(0.55, 0.08, 0.35, mossMat, -0.5, 0.63, 0.05);
  } else if (type === "chaucay") {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.33, 0.66, 16), new THREE.MeshStandardMaterial({ color: 0x6b341c, roughness: 0.88 }));
    pot.position.y = 0.33; g.add(pot);
    const leafMat = new THREE.MeshStandardMaterial({ color: isHosp ? 0x274e2d : 0x16a34a, roughness: 0.85 });
    const l1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 0), leafMat); l1.position.set(0, 1.12, 0);
    const l2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), mossMat); l2.position.set(0.28, 1.38, 0.14);
    g.add(l1, l2);
  } else if (type === "thungrac") {
    const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.29, 0.76, 16), metal); bin.position.y = 0.38; g.add(bin);
  } else if (type === "banco") {
    addPart(2.3, 0.12, 1.08, wood, 0, 1.08, 0);
    [[-1.02, -0.45], [1.02, -0.45], [-1.02, 0.45], [1.02, 0.45]].forEach(([x, z]) => addPart(0.1, 1.06, 0.1, metal, x, 0.53, z));
  } else if (type === "gheco") {
    addPart(0.76, 0.1, 0.72, darkWood, 0, 0.56, 0); addPart(0.76, 0.58, 0.1, darkWood, 0, 0.88, -0.32);
  } else if (type === "banghehs") {
    addPart(1.9, 0.1, 0.78, wood, 0, 0.98, -0.25); addPart(1.9, 0.1, 0.64, wood, 0, 0.55, 0.42);
  } else if (type === "banghemaytinh") {
    addPart(2.2, 0.12, 0.98, wood, 0, 1.1, -0.15); addPart(0.88, 0.52, 0.07, darkMetal, 0, 1.44, -0.38); addPart(0.79, 0.44, 0.03, screenMat, 0, 1.44, -0.34);
  } else if (type === "dongho") {
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.14, 24), darkMetal); rim.rotation.x = Math.PI / 2; rim.position.y = 2.6;
    const face = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.16, 24), new THREE.MeshStandardMaterial({ color: 0x94a3b8 })); face.rotation.x = Math.PI / 2; face.position.y = 2.6;
    g.add(rim, face);
  } else if (type === "bangden") {
    addPart(3.55, 1.42, 0.16, new THREE.MeshStandardMaterial({ color: 0x064e3b, roughness: 0.9 }), 0, 2.15, 0);
  } else if (type === "kesach") {
    addPart(2.36, 2.5, 0.12, darkWood, 0, 1.25, -0.35);
    [0.12, 0.76, 1.4, 2.04, 2.5].forEach((y) => addPart(2.4, 0.09, 0.78, darkWood, 0, y, 0));
    if (isHosp) addPart(0.9, 0.28, 0.35, mossMat, -0.6, 2.18, 0.2);
  } else if (type === "banthuvien") {
    addPart(2.65, 0.14, 1.28, wood, 0, 1.1, 0);
  } else if (type === "ghebac") {
    addPart(1.06, 0.12, 0.96, metal, 0, 0.86, 0); addPart(1.06, 0.1, 0.96, metal, 0, 0.45, 0.15);
  } else if (type === "den") {
    addPart(1.9, 0.1, 0.62, metal, 0, WALL_H - 0.1, 0);
    addPart(1.74, 0.08, 0.46, new THREE.MeshBasicMaterial({ color: isHosp ? 0x99f6e4 : 0xf8fafc }), 0, WALL_H - 0.18, 0);
  } else if (type === "thunggo") {
    addPart(1.38, 1.24, 1.38, wood, 0, 0.62, 0);
    if (isHosp) addPart(0.7, 0.18, 0.4, mossMat, 0.25, 1.26, 0.1);
  } else if (type === "thang") {
    const warn = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.55 });
    [-0.46, 0.46].forEach((x) => { addPart(0.08, 1.88, 0.08, warn, x, 0.94, -0.25, 0.18); addPart(0.08, 1.88, 0.08, warn, x, 0.94, 0.25, -0.18); });
  } else if (type === "kesat") {
    [0.12, 0.72, 1.32, 1.92, 2.42].forEach((y) => addPart(2.38, 0.08, 0.98, metal, 0, y, 0));
    [-1.14, 1.14].forEach((x) => addPart(0.09, 2.46, 0.09, darkMetal, x, 1.23, 0));
  } else if (type === "xeday") {
    addPart(1.25, 0.1, 2.1, metal, 0, 0.72, 0);
    addPart(1.12, 0.16, 1.95, new THREE.MeshStandardMaterial({ color: isHosp ? 0x1e3a3a : 0xe2e8f0, roughness: 0.85 }), 0, 0.84, 0);
    if (isHosp) addPart(1.05, 0.12, 1.5, mossMat, 0, 0.92, -0.1);
    [[-0.52, -0.82], [0.52, -0.82], [-0.52, 0.82], [0.52, 0.82]].forEach(([x, z]) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 12), darkMetal);
      wheel.rotation.z = Math.PI / 2; wheel.position.set(x, 0.12, z); g.add(wheel);
    });
  } else if (type === "dochuachay") {
    addPart(1.18, 1.35, 0.5, new THREE.MeshStandardMaterial({ color: 0x7f1d1d }), 0, 1.25, 0);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.68, 12), new THREE.MeshStandardMaterial({ color: 0xb91c1c }));
    tank.position.set(0, 0.52, 0.35); g.add(tank);
  } else if (type === "bien") {
    addPart(2.2, 0.68, 0.24, new THREE.MeshBasicMaterial({ color: 0x15803d }), 0, 2.95, 0);
  } else if (type === "canhbao") {
    addPart(0.68, 0.12, 0.68, darkMetal, 0, 0.06, 0);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.18, 14), new THREE.MeshStandardMaterial({ color: 0xd97706, emissive: 0x78350f }));
    b.position.y = 0.68; g.add(b);
  } else if (type === "hangrao") {
    addPart(2.25, 0.22, 0.22, new THREE.MeshStandardMaterial({ map: makeHazardTexture(), roughness: 0.7 }), 0, 0.96, 0);
    [-0.96, 0.96].forEach((x) => addPart(0.14, 1.12, 0.14, darkMetal, x, 0.56, 0));
  } else if (type === "tuhoso") {
    addPart(1.3, 1.85, 0.68, metal, 0, 0.925, 0);
    [0.42, 0.88, 1.34, 1.72].forEach((y) => addPart(1.16, 0.32, 0.06, darkMetal, 0, y, 0.35));
  } else if (type === "manhinhphu") {
    addPart(1.45, 0.82, 0.1, darkMetal, 0, 2.25, 0);
    addPart(1.34, 0.72, 0.04, screenMat, 0, 2.25, 0.05);
    addPart(0.12, 1.65, 0.12, metal, 0, 0.82, -0.02);
  } else if (type === "thungphi") {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 1.2, 18), new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.75 }));
    drum.position.y = 0.6; g.add(drum);
  } else {
    addPart(1.4, 1.0, 1.0, wood, 0, 0.5, 0);
  }
  return g;
}

function addProp(scene, _fileName, type, x, z, { w = 1.6, d = 1.0, rotY = 0, standable = false, standY = 1.15, blockWalk = true }) {
  const holder = new THREE.Group(); scene.add(holder);
  const fb = makeDetailedProp(type); fb.position.set(x, 0, z); fb.rotation.y = rotY; holder.add(fb);
  if (standable) elevatedProps.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, topY: standY });
  if (blockWalk) propColliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, blockWalk: true });
}

function gridToWorld(r, c) { return { x: (c - COLS / 2 + 0.5) * CELL, z: (r - ROWS / 2 + 0.5) * CELL }; }
function worldToGrid(x, z) { return { c: Math.floor(x / CELL + COLS / 2), r: Math.floor(z / CELL + ROWS / 2) }; }
function getRoomAtGrid(r, c) {
  const rooms = getRooms();
  const gr = Math.floor(r / ROOM_R), gc = Math.floor(c / ROOM_C);
  return rooms.find((rm) => rm.gr === gr && rm.gc === gc) || rooms[0];
}

function buildMaze6Rooms() {
  const rooms = getRooms();
  for (let r = 0; r < ROWS; r++) grid[r].fill(1);
  elevatedProps.length = 0; propColliders.length = 0; keys.length = 0; doors.length = 0; animatedMeshes.length = 0;

  if (currentStage === 2) {
    for (let r = 1; r < ROWS - 1; r++) { grid[r][3] = 0; grid[r][4] = 0; grid[r][19] = 0; grid[r][20] = 0; }
    for (let c = 3; c <= 20; c++) { grid[2][c] = 0; grid[3][c] = 0; grid[7][c] = 0; grid[8][c] = 0; grid[12][c] = 0; grid[13][c] = 0; }
    [[4, 6, 6, 10], [4, 6, 13, 17], [9, 11, 6, 11], [9, 11, 14, 18], [14, 14, 6, 18]].forEach(([r0, r1, c0, c1]) => {
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) grid[r][c] = 0;
    });
    [[3, 17], [5, 15], [10, 16], [13, 9]].forEach(([r, c], i) => {
      const p = gridToWorld(r, c);
      keys.push({ roomId: i + 1, collected: false, x: p.x, z: p.z });
    });
    [
      { id: 1, r: 3, c: 6,  rotY: Math.PI / 2, locked: false, isExit: false },
      { id: 2, r: 3, c: 12, rotY: Math.PI / 2, locked: true,  isExit: false },
      { id: 4, r: 8, c: 19, rotY: 0,           locked: true,  isExit: false },
      { id: 5, r: 12, c: 10, rotY: 0,          locked: false, isExit: false },
      { id: 6, r: 13, c: 6,  rotY: Math.PI / 2, locked: true,  isExit: true  },
    ].forEach((ds) => {
      const p = gridToWorld(ds.r, ds.c);
      doors.push({ roomId: ds.id, locked: ds.locked, isExit: ds.isExit, x: p.x, z: p.z, rotY: ds.rotY, pivot: null, statusMat: null });
    });
    exitPos = gridToWorld(14, 4);
    return;
  }

  for (const room of rooms) {
    const br = room.gr * ROOM_R, bc = room.gc * ROOM_C;
    for (let r = br + 1; r < br + ROOM_R - 1; r++) for (let c = bc + 1; c < bc + ROOM_C - 1; c++) grid[r][c] = 0;
    if (!room.isExit) {
      if (room.id % 2 === 1) { grid[br + 2][bc + 4] = 1; grid[br + 3][bc + 4] = 1; }
      else { grid[br + 4][bc + 2] = 1; grid[br + 4][bc + 3] = 1; }
    }
    if (room.hasKey) { const kp = gridToWorld(br + 1, bc + ROOM_C - 2); keys.push({ roomId: room.id, collected: false, x: kp.x, z: kp.z }); }
    if (room.isExit) exitPos = gridToWorld(br + 4, bc + 4);
  }
  for (let i = 0; i < rooms.length - 1; i++) {
    const a = rooms[i], b = rooms[i + 1];
    const brA = a.gr * ROOM_R, bcA = a.gc * ROOM_C, brB = b.gr * ROOM_R, bcB = b.gc * ROOM_C;
    let dr, dc, rotY = 0;
    if (b.gc === a.gc + 1) { dr = brA + 4; dc = bcA + ROOM_C - 1; grid[dr][dc] = 0; grid[dr][bcB] = 0; rotY = Math.PI / 2; }
    else if (b.gc === a.gc - 1) { dr = brA + 4; dc = bcA; grid[dr][dc] = 0; grid[dr][bcB + ROOM_C - 1] = 0; rotY = Math.PI / 2; }
    else if (b.gr === a.gr + 1) { dr = brA + ROOM_R - 1; dc = bcA + 4; grid[dr][dc] = 0; grid[brB][dc] = 0; rotY = 0; }
    const dp = gridToWorld(dr, dc);
    doors.push({ roomId: b.id, locked: b.locked, isExit: Boolean(b.isExit), x: dp.x, z: dp.z, rotY, pivot: null, statusMat: null });
  }
}

function buildStylishRooms(scene) {
  const isHosp = currentStage === 2;
  const roomW = ROOM_C * CELL, roomD = ROOM_R * CELL;

  if (isHosp) {
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(COLS * CELL, ROWS * CELL),
      new THREE.MeshStandardMaterial({ map: makeTileTexture(0x232927, 0x111513, 0x2d5a32, true), roughness: 0.94 })
    );
    floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.01, 0); scene.add(floor);

    const ceil = new THREE.Mesh(
      new THREE.PlaneGeometry(COLS * CELL, ROWS * CELL),
      new THREE.MeshStandardMaterial({ map: makeCeilingGridTexture(), roughness: 0.95, side: THREE.DoubleSide })
    );
    ceil.rotation.x = Math.PI / 2; ceil.position.set(0, WALL_H + 0.02, 0); scene.add(ceil);
  } else {
    for (const room of getRooms()) {
      const theme = ROOM_THEMES[room.theme] || ROOM_THEMES.lobby;
      const center = gridToWorld(room.gr * ROOM_R + ROOM_R / 2 - 0.5, room.gc * ROOM_C + ROOM_C / 2 - 0.5);
      const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(roomW, roomD), new THREE.MeshStandardMaterial({ map: makeTileTexture(theme.floor, theme.trim, theme.accent), roughness: 0.76 }));
      floorMesh.rotation.x = -Math.PI / 2; floorMesh.position.set(center.x, 0.01, center.z); scene.add(floorMesh);
      const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(roomW, roomD), new THREE.MeshStandardMaterial({ color: theme.ceiling, roughness: 0.9, side: THREE.DoubleSide }));
      ceiling.rotation.x = Math.PI / 2; ceiling.position.set(center.x, WALL_H + 0.02, center.z); scene.add(ceiling);
      const light = new THREE.PointLight(theme.light, 0.78, CELL * 7.2); light.position.set(center.x, WALL_H - 0.55, center.z); scene.add(light);
    }
  }

  const wallGeo = new THREE.BoxGeometry(CELL, WALL_H, CELL);
  const hospWallMat = new THREE.MeshStandardMaterial({ map: makeMossWallTexture(0x565c52, 0x2a4f30), roughness: 0.95 });
  const hospRailMat = new THREE.MeshStandardMaterial({ color: 0x5c8496, roughness: 0.55, metalness: 0.3 });
  const hospMossMat = new THREE.MeshStandardMaterial({ color: 0x264b2b, roughness: 0.96 });

  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (grid[r][c] !== 1) continue;
    const pos = gridToWorld(r, c);
    if (isHosp) {
      const w = new THREE.Mesh(wallGeo, hospWallMat); w.position.set(pos.x, WALL_H / 2, pos.z); scene.add(w);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(CELL * 1.03, 0.16, CELL * 1.05), hospRailMat);
      rail.position.set(pos.x, 1.18, pos.z); scene.add(rail);
      const moss = new THREE.Mesh(new THREE.BoxGeometry(CELL * 1.04, 0.38, CELL * 1.04), hospMossMat);
      moss.position.set(pos.x, 0.19, pos.z); scene.add(moss);
    } else {
      const room = getRoomAtGrid(r, c), theme = ROOM_THEMES[room.theme] || ROOM_THEMES.lobby;
      const w = new THREE.Mesh(wallGeo, new THREE.MeshStandardMaterial({ color: theme.wall, roughness: 0.82 })); w.position.set(pos.x, WALL_H / 2, pos.z); scene.add(w);
      const midBand = new THREE.Mesh(new THREE.BoxGeometry(CELL * 1.015, 0.12, CELL * 1.015), new THREE.MeshStandardMaterial({ color: theme.accent, roughness: 0.5 })); midBand.position.set(pos.x, 1.15, pos.z); scene.add(midBand);
    }
  }

  if (isHosp) {
    [3, 8, 13].forEach((r) => [5, 11, 17].forEach((c) => {
      const p = gridToWorld(r, c);
      const l = new THREE.PointLight(0x99f6e4, 0.42, CELL * 5.0); l.position.set(p.x, WALL_H - 0.35, p.z); scene.add(l);
    }));
  }

  if (exitPos) {
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, WALL_H, 18, 1, true), new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.38, side: THREE.DoubleSide }));
    beacon.position.set(exitPos.x, WALL_H / 2, exitPos.z); scene.add(beacon); animatedMeshes.push({ mesh: beacon, type: "spin" });
  }
}

function populateFurniture6Rooms(scene) {
  if (currentStage === 2) {
    [3, 8, 13].forEach((r, idx) => {
      const pL = gridToWorld(r, 3), pR = gridToWorld(r, 20);
      addProp(scene, "ghecho.glb", "ghecho", pL.x, pL.z, { w: 2.3, d: 0.85, rotY: Math.PI / 2, standable: true, standY: 0.72 });
      addProp(scene, "ghecho.glb", "ghecho", pR.x, pR.z, { w: 2.3, d: 0.85, rotY: -Math.PI / 2, standable: true, standY: 0.72 });
      addProp(scene, "den.glb", "den", pL.x + 2.0, pL.z, { w: 1.8, d: 0.6, blockWalk: false });
      addProp(scene, "dochuachay.glb", "dochuachay", pR.x - 1.2, pR.z, { w: 1.1, d: 0.55, blockWalk: false });
      if (idx === 0) {
        const m = gridToWorld(r, 8);
        addProp(scene, "xeday.glb", "xeday", m.x, m.z, { w: 1.3, d: 2.0, standable: true, standY: 1.02 });
        addProp(scene, "manhinhphu.glb", "manhinhphu", m.x, m.z - 1.4, { w: 1.4, d: 0.3, blockWalk: false });
        addProp(scene, "canhbao.glb", "canhbao", m.x - 1.5, m.z, { w: 0.7, d: 0.7, blockWalk: false });
      }
      if (idx === 1) {
        const c = gridToWorld(r, 15);
        addProp(scene, "xeday.glb", "xeday", c.x, c.z, { w: 1.3, d: 2.0, rotY: 0.35, standable: true, standY: 1.02 });
        addProp(scene, "thungrac.glb", "thungrac", c.x - 1.8, c.z + 0.9, { w: 0.72, d: 0.72 });
      }
    });

    [
      [5, 8, "xeday", true], [5, 10, "tuhoso", false], [5, 14, "kesat", false], [5, 16, "thunggo", true],
      [10, 7, "xeday", true], [10, 9, "thungphi", true], [10, 15, "kesach", false], [10, 17, "canhbao", false],
      [14, 9, "hangrao", true], [14, 12, "ghecho", true], [14, 15, "thang", true],
    ].forEach(([r, c, type, stand]) => {
      const p = gridToWorld(r, c);
      addProp(scene, `${type}.glb`, type, p.x, p.z, { w: 2.0, d: 1.0, standable: stand, standY: 1.02, blockWalk: type !== "canhbao" });
    });

    addProp(scene, "bien.glb", "bien", exitPos.x, exitPos.z - 1.3, { w: 2.3, d: 0.35, blockWalk: false });
    addProp(scene, "canhbao.glb", "canhbao", exitPos.x + 1.4, exitPos.z - 1.0, { w: 0.7, d: 0.7, blockWalk: false });
    return;
  }

  for (const room of getRooms()) {
    const br = room.gr * ROOM_R, bc = room.gc * ROOM_C;
    const pA = gridToWorld(br + 2, bc + 2), pB = gridToWorld(br + 5, bc + 2), pC = gridToWorld(br + 5, bc + 5), pD = gridToWorld(br + 2, bc + 6);
    const center = gridToWorld(br + 4, bc + 4);
    addProp(scene, "den.glb", "den", center.x, center.z, { w: 1.8, d: 0.6, blockWalk: false });
    if (room.theme === "lobby") {
      addProp(scene, "banletan.glb", "banletan", pA.x, pA.z, { w: 2.9, d: 1.2, standable: true, standY: 1.24 });
      addProp(scene, "ghecho.glb", "ghecho", pB.x, pB.z, { w: 2.3, d: 0.8, standable: true, standY: 0.72 });
      addProp(scene, "chaucay.glb", "chaucay", pC.x, pC.z, { w: 1.0, d: 1.0 });
      addProp(scene, "thungrac.glb", "thungrac", pD.x, pD.z, { w: 0.7, d: 0.7, blockWalk: false });
    } else if (room.theme === "classroom") {
      addProp(scene, "banco.glb", "banco", pA.x, pA.z, { w: 2.3, d: 1.1, standable: true, standY: 1.16 });
      addProp(scene, "banghehs.glb", "banghehs", pB.x, pB.z, { w: 1.9, d: 1.3, standable: true, standY: 1.04 });
      addProp(scene, "bangden.glb", "bangden", center.x, br + 1.2, { w: 3.5, d: 0.25, blockWalk: false });
      addProp(scene, "kesach.glb", "kesach", pD.x, pD.z, { w: 2.1, d: 0.8 });
    } else if (room.theme === "lab") {
      addProp(scene, "banghemaytinh.glb", "banghemaytinh", pA.x, pA.z, { w: 2.2, d: 1.5, standable: true, standY: 1.18 });
      addProp(scene, "manhinhphu.glb", "manhinhphu", center.x, br + 1.25, { w: 1.5, d: 0.25, blockWalk: false });
      addProp(scene, "kesat.glb", "kesat", pD.x, pD.z, { w: 2.2, d: 0.9 });
    } else if (room.theme === "library") {
      addProp(scene, "kesach.glb", "kesach", pA.x, pA.z, { w: 2.4, d: 0.9 });
      addProp(scene, "banthuvien.glb", "banthuvien", pB.x, pB.z, { w: 2.65, d: 1.3, standable: true, standY: 1.18 });
      addProp(scene, "ghebac.glb", "ghebac", pC.x, pC.z, { w: 1.1, d: 1.0, standable: true, standY: 0.9 });
    } else if (room.theme === "storage") {
      addProp(scene, "kesat.glb", "kesat", pA.x, pA.z, { w: 2.4, d: 1.0 });
      addProp(scene, "thunggo.glb", "thunggo", pB.x, pB.z, { w: 1.4, d: 1.4, standable: true, standY: 1.26 });
      addProp(scene, "thang.glb", "thang", pC.x, pC.z, { w: 1.2, d: 1.2, standable: true, standY: 1.56 });
    } else if (room.theme === "exit") {
      addProp(scene, "bien.glb", "bien", exitPos.x, exitPos.z - 0.85, { w: 2.25, d: 0.4, blockWalk: false });
      addProp(scene, "hangrao.glb", "hangrao", pA.x, pA.z + 0.6, { w: 2.25, d: 0.5 });
      addProp(scene, "dochuachay.glb", "dochuachay", pC.x, pC.z, { w: 1.2, d: 0.6, blockWalk: false });
    }
  }
}

function buildSealedDoorFrame(d, theme) {
  const frame = new THREE.Group(); frame.position.set(d.x, 0, d.z); frame.rotation.y = d.rotY;
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.55, roughness: 0.4 });
  const fillerMat = new THREE.MeshStandardMaterial({ color: theme.wall, roughness: 0.85 });
  const statusMat = new THREE.MeshBasicMaterial({ color: d.locked ? 0xef4444 : 0x22c55e });
  const openW = 2.52, openH = 3.36, sideFillW = (CELL - openW) / 2 + 0.18;

  [-1, 1].forEach((side) => {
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

  const pivot = new THREE.Group(); pivot.position.set(-openW / 2, 0, 0); frame.add(pivot);
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(openW + 0.02, openH, 0.28), new THREE.MeshStandardMaterial({ color: d.isExit ? 0x14532d : 0x475569, roughness: 0.6 }));
  leaf.position.set(openW / 2, openH / 2, 0); pivot.add(leaf);

  d.pivot = pivot; d.statusMat = statusMat; applyDoorVisualState(d);
  return frame;
}

function applyDoorVisualState(d) {
  if (!d.pivot) return;
  d.pivot.rotation.y = d.locked ? 0 : Math.PI * 0.52;
  if (d.statusMat) d.statusMat.color.setHex(d.locked ? 0xef4444 : 0x22c55e);
}

// =====================================================================
// SCENE, HUD, CONTROLS & LOOP
// =====================================================================
let scene, camera, renderer, monsterMesh, milkWaveMesh;
let gameRunning = false, pointerLocked = false, lastTime = performance.now(), animClock = 0, dismissRotateHint = false, previewResizeFn = null;

const minimapCanvas = document.getElementById("minimap-canvas"), minimapCtx = minimapCanvas ? minimapCanvas.getContext("2d") : null;
const hpBarFill = document.getElementById("hp-bar-fill"), hpEl = document.getElementById("hp-val"), keysEl = document.getElementById("keys-val");
const texLoader = new THREE.TextureLoader(), hienTex = texLoader.load("hien.png");

const player = { x: 0, y: PLAYER_EYE_H, z: 0, vy: 0, yaw: 0, pitch: 0, hp: 100, keysCount: 0, grounded: true, baseSpeed: 5.5, sprintSpeed: 8.9 };
const monster = { x: 0, y: 1.6, z: 0, speed: 6.25, skillTimer: MILK_COOLDOWN, milkActiveTimer: 0, milkTickTimer: 0 };

const input = {};
let isDragging = false, prevX = 0;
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

function syncRotateHint() { if (rotateHintEl) rotateHintEl.classList.toggle("hidden", !(gameRunning && isTouchDevice() && isPortrait() && !dismissRotateHint)); }
function resetMobileInputs() { touchState.moveX = 0; touchState.moveY = 0; touchState.joyId = null; touchState.lookId = null; touchState.openPulse = 0; input["Space"] = false; input["KeyF"] = false; const knob = document.getElementById("joy-knob"); if (knob) knob.style.transform = "translate(-50%, -50%)"; }

function initMobileControls() {
  const joyZone = document.getElementById("joy-zone"), joyKnob = document.getElementById("joy-knob");
  const btnSprint = document.getElementById("btn-sprint"), btnJump = document.getElementById("btn-jump"), btnOpen = document.getElementById("btn-open");
  if (!joyZone) return;
  const maxR = 36;
  const isUiControl = (t) => Boolean(t && t.closest("#joy-zone, .mobile-actions, .hp-bar-wrap, #minimap-wrap, #mc-inventory, .toast, #rotate-hint"));
  const updateJoystick = (t) => {
    const r = joyZone.getBoundingClientRect(); let dx = t.clientX - (r.left + r.width / 2), dy = t.clientY - (r.top + r.height / 2);
    const d = Math.hypot(dx, dy); if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
    joyKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`; touchState.moveX = dx / maxR; touchState.moveY = dy / maxR;
  };
  joyZone.addEventListener("touchstart", (e) => { if (!gameRunning || !isTouchDevice()) return; e.preventDefault(); const t = e.changedTouches[0]; touchState.joyId = t.identifier; updateJoystick(t); }, { passive: false });
  joyZone.addEventListener("touchmove", (e) => { if (!gameRunning || !isTouchDevice() || touchState.joyId === null) return; e.preventDefault(); const t = Array.from(e.changedTouches).find((x) => x.identifier === touchState.joyId); if (t) updateJoystick(t); }, { passive: false });
  const endJoy = (e) => { if (!Array.from(e.changedTouches).some((x) => x.identifier === touchState.joyId)) return; touchState.joyId = null; touchState.moveX = 0; touchState.moveY = 0; joyKnob.style.transform = "translate(-50%, -50%)"; };
  joyZone.addEventListener("touchend", endJoy); joyZone.addEventListener("touchcancel", endJoy);
  window.addEventListener("touchstart", (e) => { if (!gameRunning || !isTouchDevice() || touchState.lookId !== null) return; for (const t of Array.from(e.changedTouches)) { if (t.identifier === touchState.joyId || isUiControl(t.target)) continue; touchState.lookId = t.identifier; touchState.lastLookX = t.clientX; touchState.lastLookY = t.clientY; break; } }, { passive: true });
  window.addEventListener("touchmove", (e) => { if (!gameRunning || !isTouchDevice() || touchState.lookId === null) return; const t = Array.from(e.changedTouches).find((x) => x.identifier === touchState.lookId); if (!t) return; player.yaw -= (t.clientX - touchState.lastLookX) * 0.008; player.pitch = Math.max(-1.05, Math.min(1.05, player.pitch - (t.clientY - touchState.lastLookY) * 0.006)); touchState.lastLookX = t.clientX; touchState.lastLookY = t.clientY; }, { passive: true });
  const endLook = (e) => { if (Array.from(e.changedTouches).some((x) => x.identifier === touchState.lookId)) touchState.lookId = null; };
  window.addEventListener("touchend", endLook); window.addEventListener("touchcancel", endLook);
  btnSprint?.addEventListener("click", () => { touchState.sprintToggle = !touchState.sprintToggle; btnSprint.classList.toggle("active", touchState.sprintToggle); });
  btnJump?.addEventListener("touchstart", (e) => { e.preventDefault(); input["Space"] = true; }, { passive: false });
  btnJump?.addEventListener("touchend", () => { input["Space"] = false; });
  btnOpen?.addEventListener("touchstart", (e) => { e.preventDefault(); touchState.openPulse = 0.35; input["KeyF"] = true; }, { passive: false });
  btnOpen?.addEventListener("touchend", () => { input["KeyF"] = false; });
}

const menuScreen = document.getElementById("menu-screen"), endScreen = document.getElementById("end-screen"), hud = document.getElementById("hud"), milkAlert = document.getElementById("milk-alert"), toastEl = document.getElementById("toast");
function showToast(msg) { toastEl.textContent = msg; toastEl.classList.remove("hidden"); clearTimeout(showToast._t); showToast._t = setTimeout(() => toastEl.classList.add("hidden"), 2400); }

document.querySelectorAll(".tab-btn:not(.stage-btn)").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn:not(.stage-btn)").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-content").forEach((c) => c.classList.remove("active"));
    btn.classList.add("active"); document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
    if (btn.dataset.tab === "monster" && previewResizeFn) setTimeout(previewResizeFn, 30);
  });
});

function setStage(num) {
  currentStage = num === 2 ? 2 : 1;
  document.querySelectorAll(".stage-btn").forEach((b) => b.classList.toggle("active", Number(b.dataset.stage) === currentStage));
  const btnPlay = document.getElementById("btn-play");
  const desc = document.getElementById("stage-desc");
  if (currentStage === 2) {
    if (btnPlay) btnPlay.textContent = "Bắt Đầu Màn 2 • Bệnh Viện";
    if (desc) desc.textContent = "Hành lang bệnh viện bỏ hoang rêu bám, nối lan can. Nhặt chìa khóa mở cửa và mở cửa phòng cuối khóa chặt để chiến thắng.";
  } else {
    if (btnPlay) btnPlay.textContent = "Bắt Đầu Màn 1 • Trường Học";
    if (desc) desc.textContent = "Tìm chìa khóa mở cửa, né làn sóng sữa bằng cách nhảy lên bàn/tủ/bậc và đi tới Lối Thoát.";
  }
}
document.querySelectorAll(".stage-btn").forEach((btn) => btn.addEventListener("click", () => setStage(Number(btn.dataset.stage))));

function initMonsterPreview() {
  const wrap = document.getElementById("monster-3d-preview"); if (!wrap) return;
  const pScene = new THREE.Scene(), w0 = wrap.clientWidth || 480, h0 = wrap.clientHeight || 240;
  const pCam = new THREE.PerspectiveCamera(42, w0 / h0, 0.1, 50); pCam.position.set(0, 0.25, 4.6);
  const pRen = new THREE.WebGLRenderer({ antialias: true, alpha: true }); pRen.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); pRen.setSize(w0, h0);
  wrap.innerHTML = ""; wrap.appendChild(pRen.domElement);
  pScene.add(new THREE.AmbientLight(0xffffff, 1.0));
  const slab = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.55, 0.85), [
    new THREE.MeshStandardMaterial({ color: 0x1e293b }), new THREE.MeshStandardMaterial({ color: 0x1e293b }),
    new THREE.MeshStandardMaterial({ color: 0x1e293b }), new THREE.MeshStandardMaterial({ color: 0x1e293b }),
    new THREE.MeshStandardMaterial({ map: hienTex }), new THREE.MeshStandardMaterial({ map: hienTex }),
  ]);
  pScene.add(slab);
  previewResizeFn = () => { const w = wrap.clientWidth, h = wrap.clientHeight; if (!w || !h) return; pCam.aspect = w / h; pCam.updateProjectionMatrix(); pRen.setSize(w, h); };
  (function loop() { requestAnimationFrame(loop); slab.rotation.y += 0.016; pRen.render(pScene, pCam); })();
}

function initGameScene() {
  buildMaze6Rooms();
  scene = new THREE.Scene();
  const isHosp = currentStage === 2;
  const bg = isHosp ? 0x0f1513 : 0x0b101b;
  scene.background = new THREE.Color(bg);
  scene.fog = new THREE.FogExp2(bg, isHosp ? 0.036 : 0.02);

  camera = new THREE.PerspectiveCamera(75, window.innerWidth / Math.max(1, window.innerHeight), 0.1, 220);
  renderer = new THREE.WebGLRenderer({ antialias: true }); renderer.setSize(window.innerWidth, window.innerHeight);
  const container = document.getElementById("game-container"); container.innerHTML = ""; container.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(isHosp ? 0x9fb8ad : 0xffffff, isHosp ? 0.45 : 0.68));
  const dir = new THREE.DirectionalLight(isHosp ? 0xcbd5e1 : 0xf8fafc, 0.62); dir.position.set(30, 50, 30); scene.add(dir);

  buildStylishRooms(scene); populateFurniture6Rooms(scene);

  for (const k of keys) { const h = new THREE.Group(); h.position.set(k.x, 1.25, k.z); h.add(makeKey3D()); scene.add(h); k.holder = h; }
  for (const d of doors) { const g = worldToGrid(d.x, d.z); const room = getRoomAtGrid(g.r, g.c); scene.add(buildSealedDoorFrame(d, ROOM_THEMES[room.theme] || ROOM_THEMES.lobby)); }

  monsterMesh = new THREE.Mesh(new THREE.BoxGeometry(1.85, 3.1, 0.95), [
    new THREE.MeshStandardMaterial({ color: 0x111827 }), new THREE.MeshStandardMaterial({ color: 0x111827 }),
    new THREE.MeshStandardMaterial({ color: 0x111827 }), new THREE.MeshStandardMaterial({ color: 0x111827 }),
    new THREE.MeshStandardMaterial({ map: hienTex }), new THREE.MeshStandardMaterial({ map: hienTex }),
  ]);
  scene.add(monsterMesh);

  milkWaveMesh = new THREE.Mesh(new THREE.BoxGeometry(COLS * CELL, 1.0, ROWS * CELL), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.72 }));
  milkWaveMesh.position.set(0, -5, 0); scene.add(milkWaveMesh);

  const sp = isHosp ? gridToWorld(3, 4) : gridToWorld(4, 2);
  player.x = sp.x; player.z = sp.z; player.y = PLAYER_EYE_H; player.vy = 0; player.pitch = 0; player.hp = 100; player.keysCount = 0;
  const mp = isHosp ? gridToWorld(12, 19) : gridToWorld(6, 6);
  monster.x = mp.x; monster.z = mp.z; monster.y = 1.6; monster.speed = isHosp ? 6.65 : 6.25;
  monster.skillTimer = MILK_COOLDOWN; monster.milkActiveTimer = 0;
  updateHud();
}

function getPropHeightAt(x, z) {
  let h = 0;
  for (const p of elevatedProps) if (x >= p.minX - 0.52 && x <= p.maxX + 0.52 && z >= p.minZ - 0.52 && z <= p.maxZ + 0.52 && p.topY > h) h = p.topY;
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
  milkAlert.classList.remove("hidden"); milkAlert.style.animation = "none"; void milkAlert.offsetWidth; milkAlert.style.animation = "milkPopFade 1s ease-out forwards";
  setTimeout(() => milkAlert.classList.add("hidden"), 1000);
  monster.milkActiveTimer = 5.0; monster.milkTickTimer = 0;
  showToast("PHUN SỮA! Nhảy lên bàn/ghế/cáng ngay!");
}

function drawMinimap() {
  if (!minimapCtx || !minimapCanvas || !gameRunning) return;
  const w = minimapCanvas.width, h = minimapCanvas.height, cw = w / COLS, ch = h / ROWS;
  minimapCtx.clearRect(0, 0, w, h); minimapCtx.fillStyle = "#071018"; minimapCtx.fillRect(0, 0, w, h);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (grid[r][c] === 0) { minimapCtx.fillStyle = "rgba(148, 163, 184, 0.24)"; minimapCtx.fillRect(c * cw, r * ch, cw + 0.3, ch + 0.3); }
  const toMap = (wx, wz) => ({ x: (wx / CELL + COLS / 2) * cw, y: (wz / CELL + ROWS / 2) * ch });
  for (const d of doors) { const p = toMap(d.x, d.z); minimapCtx.fillStyle = d.locked ? "#ef4444" : "#22c55e"; minimapCtx.fillRect(p.x - 2, p.y - 2, 4, 4); }
  for (const k of keys) { if (k.collected) continue; const p = toMap(k.x, k.z); minimapCtx.fillStyle = "#facc15"; minimapCtx.beginPath(); minimapCtx.arc(p.x, p.y, 2.3, 0, Math.PI * 2); minimapCtx.fill(); }
  if (exitPos) { const p = toMap(exitPos.x, exitPos.z); minimapCtx.strokeStyle = "#4ade80"; minimapCtx.lineWidth = 1.5; minimapCtx.beginPath(); minimapCtx.arc(p.x, p.y, 3.6, 0, Math.PI * 2); minimapCtx.stroke(); }
  const mp = toMap(monster.x, monster.z); minimapCtx.fillStyle = "#f43f5e"; minimapCtx.beginPath(); minimapCtx.arc(mp.x, mp.y, 3.2, 0, Math.PI * 2); minimapCtx.fill();
  const pp = toMap(player.x, player.z); minimapCtx.save(); minimapCtx.translate(pp.x, pp.y); minimapCtx.rotate(-player.yaw); minimapCtx.fillStyle = "#38bdf8";
  minimapCtx.beginPath(); minimapCtx.moveTo(0, -4.5); minimapCtx.lineTo(3.3, 3.5); minimapCtx.lineTo(-3.3, 3.5); minimapCtx.closePath(); minimapCtx.fill(); minimapCtx.restore();
}

function updateHud() {
  const hp = Math.max(0, Math.min(100, player.hp));
  if (hpEl) hpEl.textContent = Math.ceil(hp); if (hpBarFill) hpBarFill.style.width = `${hp}%`;
  if (keysEl) keysEl.textContent = player.keysCount;
  const keySlot = document.getElementById("mc-key-slot"); if (keySlot) keySlot.classList.toggle("has-key", player.keysCount > 0);
  drawMinimap();
}

function endGame(won, msg) {
  gameRunning = false; pointerLocked = false; releaseGamePointerLock(); syncCrosshair(); resetMobileInputs(); syncRotateHint();
  hud.classList.add("hidden"); endScreen.classList.remove("hidden");
  document.getElementById("end-title").textContent = won ? (currentStage === 2 ? "Chiến Thắng Màn 2!" : "Qua Màn 1!") : "Bị hạ gục!";
  document.getElementById("end-desc").textContent = msg;
  const btnNext = document.getElementById("btn-next-stage"); if (btnNext) btnNext.classList.toggle("hidden", !(won && currentStage === 1));
}

function update(dt) {
  animClock += dt;
  for (const item of animatedMeshes) if (item.type === "spin") item.mesh.rotation.y += dt * 1.6;
  if (!gameRunning) return;
  if (touchState.openPulse > 0) touchState.openPulse = Math.max(0, touchState.openPulse - dt);
  if (input["KeyQ"]) player.yaw += 2.2 * dt; if (input["KeyE"]) player.yaw -= 2.2 * dt;

  const speed = (input["ShiftLeft"] || input["ShiftRight"] || touchState.sprintToggle) ? player.sprintSpeed : player.baseSpeed;
  let f = isTouchDevice() ? -touchState.moveY : 0, s = isTouchDevice() ? touchState.moveX : 0;
  if (input["KeyW"] || input["ArrowUp"]) f += 1; if (input["KeyS"] || input["ArrowDown"]) f -= 1;
  if (input["KeyD"] || input["ArrowRight"]) s += 1; if (input["KeyA"] || input["ArrowLeft"]) s -= 1;
  const footY = Math.max(0, player.y - PLAYER_EYE_H);
  if (f || s) { const l = Math.hypot(f, s); f /= l; s /= l; const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw); moveWithSlide(player, (-sin * f + cos * s) * speed * dt, (-cos * f - sin * s) * speed * dt, footY); }
  const eyeFloor = PLAYER_EYE_H + getPropHeightAt(player.x, player.z);
  if (player.y > eyeFloor + 0.05) player.grounded = false;
  if (input["Space"] && player.grounded) { player.vy = 7.6; player.grounded = false; }
  player.vy -= 18 * dt; player.y += player.vy * dt;
  if (player.y <= eyeFloor && player.vy <= 0) { player.y = eyeFloor; player.vy = 0; player.grounded = true; }
  camera.position.set(player.x, player.y, player.z); camera.rotation.order = "YXZ"; camera.rotation.y = player.yaw; camera.rotation.x = player.pitch;

  for (const k of keys) if (!k.collected) { k.holder.rotation.y += dt * 2.5; if (Math.hypot(player.x - k.x, player.z - k.z) < 2.2) { k.collected = true; k.holder.visible = false; player.keysCount++; showToast(`Đã nhặt chìa khóa #${k.roomId}!`); } }

  for (const d of doors) {
    if (!d.locked) continue;
    const dist = Math.hypot(player.x - d.x, player.z - d.z);
    if (dist < 2.9 && (input["KeyF"] || touchState.openPulse > 0 || dist < 1.95)) {
      if (player.keysCount > 0) {
        d.locked = false; player.keysCount--; applyDoorVisualState(d);
        showToast(d.isExit ? "Đã mở cửa phòng cuối! Tiến vào để thắng!" : "Đã mở khóa cửa!");
      } else if (dist < 1.95 && !d._warned) {
        d._warned = true; showToast("Cửa đang khóa — cần chìa khóa!"); setTimeout(() => { d._warned = false; }, 1600);
      }
    }
  }

  if (exitPos && Math.hypot(player.x - exitPos.x, player.z - exitPos.z) < 2.6) {
    const exitDoor = doors.find((d) => d.isExit);
    if (exitDoor && exitDoor.locked) {
      if (!exitDoor._exitWarn) { exitDoor._exitWarn = true; showToast("Cửa phòng cuối đang khóa! Tìm chìa khóa để mở."); setTimeout(() => { exitDoor._exitWarn = false; }, 1800); }
    } else {
      endGame(true, currentStage === 2 ? "Bạn đã mở cửa phòng cuối và chiến thắng Màn 2 • Bệnh Viện Bỏ Hoang!" : "Bạn đã vượt qua Màn 1!");
      return;
    }
  }

  if (monster.milkActiveTimer <= 0) { monster.skillTimer -= dt; if (monster.skillTimer <= 0) { triggerMilkSkill(); monster.skillTimer = MILK_COOLDOWN; } }
  if (monster.milkActiveTimer > 0) {
    monster.milkActiveTimer -= dt; milkWaveMesh.position.y = 0.45; monster.milkTickTimer += dt;
    if (monster.milkTickTimer >= 1.0) { monster.milkTickTimer -= 1.0; if (!(getPropHeightAt(player.x, player.z) >= 0.55 && player.y >= 2.15)) { player.hp -= 5; showToast("Dính sóng sữa! -5 HP"); } }
  } else milkWaveMesh.position.y = -5;

  const dxm = player.x - monster.x, dzm = player.z - monster.z, distM = Math.hypot(dxm, dzm) || 1;
  moveWithSlide(monster, (dxm / distM) * monster.speed * dt, (dzm / distM) * monster.speed * dt, 0);
  monsterMesh.position.set(monster.x, monster.y, monster.z); monsterMesh.lookAt(player.x, monster.y, player.z);
  if (distM < 1.35) { endGame(false, "SigMa Hưng đã bắt được bạn!"); return; }
  if (player.hp <= 0) { endGame(false, "Bạn đã hết máu vì làn sóng sữa!"); return; }
  updateHud();
}

function animate() { requestAnimationFrame(animate); const now = performance.now(), dt = Math.min((now - lastTime) / 1000, 0.05); lastTime = now; update(dt); if (renderer && scene && camera) renderer.render(scene, camera); }

async function startStage() {
  menuScreen.classList.add("hidden"); endScreen.classList.add("hidden"); hud.classList.remove("hidden");
  resetMobileInputs(); initGameScene(); gameRunning = true; lastTime = performance.now();
  if (isTouchDevice()) await requestLandscapeLock(); else requestGamePointerLock();
  syncRotateHint(); syncCrosshair();
}

document.getElementById("btn-play").addEventListener("click", startStage);
document.getElementById("btn-next-stage")?.addEventListener("click", () => { setStage(2); startStage(); });
document.getElementById("btn-try-landscape")?.addEventListener("click", async () => { await requestLandscapeLock(); syncRotateHint(); });
document.getElementById("btn-dismiss-rotate")?.addEventListener("click", () => { dismissRotateHint = true; syncRotateHint(); });
document.getElementById("btn-back-menu").addEventListener("click", () => { releaseGamePointerLock(); endScreen.classList.add("hidden"); menuScreen.classList.remove("hidden"); });

window.addEventListener("keydown", (e) => { input[e.code] = true; });
window.addEventListener("keyup", (e) => { input[e.code] = false; });
window.addEventListener("mousedown", (e) => { if (!gameRunning || isTouchDevice()) return; if (e.target && e.target.closest("button, .menu-card, #rotate-hint, .hp-bar-wrap, #minimap-wrap, #mc-inventory")) return; isDragging = true; prevX = e.clientX; if (!pointerLocked) requestGamePointerLock(); });
window.addEventListener("mouseup", () => { isDragging = false; });
window.addEventListener("mousemove", (e) => { if (!gameRunning) return; if (pointerLocked) { player.yaw -= e.movementX * 0.0024; player.pitch = Math.max(-1.35, Math.min(1.35, player.pitch - e.movementY * 0.0024)); return; } if (!isDragging) return; player.yaw -= (e.clientX - prevX) * 0.0055; prevX = e.clientX; });

window.addEventListener("resize", () => { syncRotateHint(); if (previewResizeFn) previewResizeFn(); if (!renderer || !camera) return; camera.aspect = window.innerWidth / Math.max(1, window.innerHeight); camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); });
window.addEventListener("orientationchange", () => { setTimeout(() => { syncRotateHint(); if (previewResizeFn) previewResizeFn(); }, 180); });

setStage(1); initMonsterPreview(); animate(); initMobileControls();
