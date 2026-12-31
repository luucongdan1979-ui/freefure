// =====================================================================
// SIGMA HƯNG - MÀN 1 (TRƯỜNG HỌC) & MÀN 2 (BỆNH VIỆN BỎ HOANG)
// =====================================================================

const CELL = 4.8;
const WALL_H = 4.2;
const PLAYER_EYE_H = 1.65;
const MILK_COOLDOWN = 10.0;

let currentStage = 1;

const ROOM_THEMES = {
  // Màn 1: Trường học
  lobby:     { floor: 0x3b4656, wall: 0x5c6b80, trim: 0x1e293b, light: 0xfff3dc, accent: 0x38bdf8, ceiling: 0x1b2330 },
  classroom: { floor: 0x41524b, wall: 0x627a70, trim: 0x1f3a2e, light: 0xf8fafc, accent: 0x4ade80, ceiling: 0x1d2924 },
  lab:       { floor: 0x25334a, wall: 0x3c5273, trim: 0x0f2942, light: 0xdbeafe, accent: 0x22d3ee, ceiling: 0x111a2b },
  library:   { floor: 0x4d3b2d, wall: 0x6e5440, trim: 0x2c1e14, light: 0xfde68a, accent: 0xf59e0b, ceiling: 0x241912 },
  storage:   { floor: 0x44464d, wall: 0x5e626b, trim: 0xd97706, light: 0xfef3c7, accent: 0xfacc15, ceiling: 0x232529 },
  exit:      { floor: 0x253d34, wall: 0x3b6152, trim: 0x16a34a, light: 0xdcfce7, accent: 0x22c55e, ceiling: 0x12241d },

  // Màn 2: Bệnh viện bỏ hoang
  hosp_reception: { floor: 0x465459, wall: 0x6b7f87, trim: 0x0f766e, light: 0xe6fffb, accent: 0x2dd4bf, ceiling: 0x1a272c },
  hosp_ward:      { floor: 0x4c5856, wall: 0x728481, trim: 0x1e3a3a, light: 0xf0fdfa, accent: 0x38bdf8, ceiling: 0x1c2625 },
  hosp_surgery:   { floor: 0x354754, wall: 0x546e80, trim: 0x0284c7, light: 0xe0f2fe, accent: 0x7dd3fc, ceiling: 0x13202b },
  hosp_pharmacy:  { floor: 0x3c524a, wall: 0x59786d, trim: 0x15803d, light: 0xdcfce7, accent: 0x4ade80, ceiling: 0x15241e },
  hosp_morgue:    { floor: 0x3b404a, wall: 0x565e6b, trim: 0x475569, light: 0xe2e8f0, accent: 0x94a3b8, ceiling: 0x161920 },
  hosp_exit:      { floor: 0x254238, wall: 0x3d6b5a, trim: 0x16a34a, light: 0xdcfce7, accent: 0x22c55e, ceiling: 0x11241d },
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
    { id: 1, name: "Sảnh Cấp Cứu", theme: "hosp_reception", gr: 0, gc: 0, locked: false, hasKey: true,  isExit: false },
    { id: 2, name: "Khu Điều Trị",  theme: "hosp_ward",      gr: 0, gc: 1, locked: true,  hasKey: true,  isExit: false },
    { id: 3, name: "Phòng Mổ",      theme: "hosp_surgery",   gr: 0, gc: 2, locked: false, hasKey: true,  isExit: false },
    { id: 4, name: "Kho Dược",      theme: "hosp_pharmacy",  gr: 1, gc: 2, locked: true,  hasKey: true,  isExit: false },
    { id: 5, name: "Hành Lang Lạnh",theme: "hosp_morgue",    gr: 1, gc: 1, locked: false, hasKey: false, isExit: false },
    { id: 6, name: "Cổng Cứu Hộ",   theme: "hosp_exit",      gr: 1, gc: 0, locked: true,  hasKey: false, isExit: true  },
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
    color: 0xfacc15,
    emissive: 0x854d0e,
    emissiveIntensity: 0.45,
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

function makeTileTexture(baseHex, lineHex, accentHex) {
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

  ctx.fillStyle = "#" + accentHex.toString(16).padStart(6, "0");
  ctx.globalAlpha = 0.22;
  ctx.fillRect(122, 122, 12, 12);
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(ROOM_C, ROOM_R);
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
  const steel = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.25 });
  const whiteMed = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55 });
  const redCross = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x7f1d1d, roughness: 0.4 });
  const tealMed = new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.5 });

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
    const l1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 0), leafMat);
    l1.position.set(0, 1.12, 0);
    g.add(l1);
  } else if (type === "thungrac") {
    const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.29, 0.76, 16), metal);
    bin.position.y = 0.38;
    g.add(bin);
  } else if (type === "banco") {
    addPart(2.3, 0.12, 1.08, wood, 0, 1.08, 0);
    [[-1.02, -0.45], [1.02, -0.45], [-1.02, 0.45], [1.02, 0.45]].forEach(([x, z]) => addPart(0.1, 1.06, 0.1, metal, x, 0.53, z));
  } else if (type === "gheco") {
    addPart(0.76, 0.1, 0.72, darkWood, 0, 0.56, 0);
    addPart(0.76, 0.58, 0.1, darkWood, 0, 0.88, -0.32);
  } else if (type === "banghehs") {
    addPart(1.9, 0.1, 0.78, wood, 0, 0.98, -0.25);
    addPart(1.9, 0.1, 0.64, wood, 0, 0.55, 0.42);
  } else if (type === "banghemaytinh") {
    addPart(2.2, 0.12, 0.98, wood, 0, 1.1, -0.15);
    addPart(0.88, 0.52, 0.07, darkMetal, 0, 1.44, -0.38);
    addPart(0.79, 0.44, 0.03, screenMat, 0, 1.44, -0.34);
  } else if (type === "dongho") {
    const face = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.16, 24), whiteMed);
    face.rotation.x = Math.PI / 2;
    face.position.y = 2.6;
    g.add(face);
  } else if (type === "bangden") {
    addPart(3.55, 1.42, 0.16, new THREE.MeshStandardMaterial({ color: 0x064e3b }), 0, 2.15, 0);
  } else if (type === "kesach") {
    addPart(2.36, 2.5, 0.12, darkWood, 0, 1.25, -0.35);
    [0.12, 0.76, 1.4, 2.04, 2.5].forEach((y) => addPart(2.4, 0.09, 0.78, darkWood, 0, y, 0));
  } else if (type === "banthuvien") {
    addPart(2.65, 0.14, 1.28, wood, 0, 1.1, 0);
  } else if (type === "ghebac") {
    addPart(1.06, 0.12, 0.96, metal, 0, 0.86, 0);
  } else if (type === "den") {
    addPart(1.9, 0.1, 0.62, metal, 0, WALL_H - 0.1, 0);
    addPart(1.74, 0.08, 0.46, new THREE.MeshBasicMaterial({ color: 0xf8fafc }), 0, WALL_H - 0.18, 0);
  } else if (type === "thunggo") {
    addPart(1.38, 1.24, 1.38, new THREE.MeshStandardMaterial({ color: 0xa16207 }), 0, 0.62, 0);
  } else if (type === "thang") {
    addPart(0.96, 1.88, 0.25, new THREE.MeshStandardMaterial({ color: 0xd97706 }), 0, 0.94, 0);
  } else if (type === "kesat") {
    [0.12, 0.72, 1.32, 1.92, 2.42].forEach((y) => addPart(2.38, 0.08, 0.98, steel, 0, y, 0));
  } else if (type === "xeday") {
    addPart(1.02, 0.1, 0.92, steel, 0, 0.26, 0);
    addPart(1.02, 0.08, 0.92, steel, 0, 0.86, 0);
  } else if (type === "dochuachay") {
    addPart(1.18, 1.35, 0.5, redCross, 0, 1.25, 0);
  } else if (type === "bien") {
    addPart(2.2, 0.68, 0.24, new THREE.MeshBasicMaterial({ color: 0x16a34a }), 0, 2.95, 0);
  } else if (type === "canhbao") {
    addPart(0.46, 1.18, 0.46, new THREE.MeshStandardMaterial({ color: 0xf59e0b }), 0, 0.59, 0);
  } else if (type === "hangrao") {
    addPart(2.25, 0.22, 0.22, new THREE.MeshStandardMaterial({ map: makeHazardTexture() }), 0, 0.96, 0);
  } else if (type === "tham") {
    addPart(2.9, 0.04, 1.88, new THREE.MeshStandardMaterial({ color: 0x1d4ed8 }), 0, 0.02, 0);
  } else if (type === "cotden") {
    addPart(0.14, 2.95, 0.14, metal, 0, 1.52, 0);
    const bulb = addPart(0.38, 0.38, 0.38, new THREE.MeshBasicMaterial({ color: 0xfef08a }), 0, 3.06, 0);
    animatedMeshes.push({ mesh: bulb, type: "pulse" });
  } else if (type === "serverrack") {
    addPart(1.32, 2.45, 1.08, darkMetal, 0, 1.225, 0);
  } else if (type === "denban") {
    addPart(0.36, 0.15, 0.26, new THREE.MeshBasicMaterial({ color: 0xfde68a }), 0, 0.59, 0);
  } else if (type === "thungphi") {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 1.2, 18), redCross);
    drum.position.y = 0.6;
    g.add(drum);
  } else if (type === "pallet") {
    addPart(1.85, 0.16, 1.44, wood, 0, 0.08, 0);
    addPart(1.56, 0.88, 1.18, new THREE.MeshStandardMaterial({ color: 0xca8a04 }), 0, 0.6, 0);
  } else if (type === "denthothat") {
    const sign = addPart(1.55, 0.44, 0.18, new THREE.MeshBasicMaterial({ color: 0x16a34a }), 0, 2.86, 0);
    animatedMeshes.push({ mesh: sign, type: "pulse" });
  } else if (type === "tuhoso") {
    addPart(1.3, 1.85, 0.68, steel, 0, 0.925, 0);
  } else if (type === "manhinhphu") {
    addPart(1.45, 0.82, 0.1, darkMetal, 0, 2.25, 0);
    addPart(1.34, 0.72, 0.04, new THREE.MeshBasicMaterial({ color: 0x0ea5e9 }), 0, 2.25, 0.05);

  // ---------------- ĐỒ VẬT BỆNH VIỆN (MÀN 2) ----------------
  } else if (type === "giuongbenh") {
    addPart(2.45, 0.18, 1.18, whiteMed, 0, 0.78, 0);
    addPart(0.18, 1.32, 1.24, tealMed, -1.16, 0.66, 0);
    addPart(0.14, 0.95, 1.22, steel, 1.18, 0.48, 0);
    addPart(0.62, 0.16, 0.92, new THREE.MeshStandardMaterial({ color: 0xf8fafc }), -0.78, 0.94, 0);
    addPart(1.25, 0.1, 1.12, new THREE.MeshStandardMaterial({ color: 0x0f766e }), 0.35, 0.9, 0);
    [-1.05, 1.05].forEach((x) => {
      addPart(2.1, 0.24, 0.06, steel, 0, 1.04, x * 0.55);
      addPart(0.1, 0.72, 0.1, darkMetal, x, 0.36, -0.45);
      addPart(0.1, 0.72, 0.1, darkMetal, x, 0.36, 0.45);
    });
  } else if (type === "xecapcuu") {
    addPart(2.15, 0.16, 0.96, whiteMed, 0, 0.88, 0);
    addPart(0.55, 0.14, 0.82, new THREE.MeshStandardMaterial({ color: 0xf8fafc }), -0.72, 1.02, 0);
    addPart(0.1, 0.82, 0.1, steel, -0.92, 0.41, -0.38);
    addPart(0.1, 0.82, 0.1, steel, 0.92, 0.41, -0.38);
    addPart(0.1, 0.82, 0.1, steel, -0.92, 0.41, 0.38);
    addPart(0.1, 0.82, 0.1, steel, 0.92, 0.41, 0.38);
    addPart(0.45, 0.24, 0.24, redCross, 0.55, 1.06, 0);
  } else if (type === "tuthuoc") {
    addPart(2.2, 2.45, 0.76, whiteMed, 0, 1.225, 0);
    addPart(0.14, 2.48, 0.8, tealMed, 0, 1.24, 0);
    addPart(0.68, 0.22, 0.08, redCross, 0, 2.02, 0.4);
    addPart(0.22, 0.68, 0.08, redCross, 0, 2.02, 0.4);
    addPart(1.9, 0.65, 0.06, new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.5 }), 0, 1.15, 0.39);
  } else if (type === "denphauthuat") {
    addPart(0.16, 1.6, 0.16, steel, 0, WALL_H - 0.8, 0);
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.85, 0.36, 20), whiteMed);
    dome.position.y = WALL_H - 1.55;
    const glow = new THREE.Mesh(new THREE.CircleGeometry(0.95, 20), new THREE.MeshBasicMaterial({ color: 0xe0f2fe }));
    glow.rotation.x = Math.PI / 2;
    glow.position.y = WALL_H - 1.74;
    g.add(dome, glow);
    animatedMeshes.push({ mesh: glow, type: "pulse" });
  } else if (type === "giatruyendich") {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 12), steel);
    pole.position.y = 1.2;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 0.12, 16), darkMetal);
    base.position.y = 0.06;
    const bag = addPart(0.26, 0.42, 0.16, new THREE.MeshBasicMaterial({ color: 0x38bdf8 }), 0.22, 2.05, 0);
    g.add(pole, base, bag);
  } else if (type === "maymonitor") {
    addPart(0.92, 0.68, 0.32, darkMetal, 0, 1.65, 0);
    const scr = addPart(0.78, 0.52, 0.05, new THREE.MeshBasicMaterial({ color: 0x22c55e }), 0, 1.65, 0.17);
    animatedMeshes.push({ mesh: scr, type: "blink", offset: 2 });
    addPart(0.18, 1.4, 0.18, steel, 0, 0.7, 0);
  } else if (type === "binho") {
    addPart(1.15, 1.05, 1.15, whiteMed, 0, 0.525, 0);
    addPart(1.22, 0.14, 1.22, redCross, 0, 0.82, 0);
  } else if (type === "bangchu") {
    addPart(2.4, 0.58, 0.2, new THREE.MeshBasicMaterial({ color: 0x0f766e }), 0, 2.95, 0);
    addPart(0.44, 0.14, 0.24, redCross, -0.88, 2.95, 0.03);
    addPart(0.14, 0.44, 0.24, redCross, -0.88, 2.95, 0.03);
  } else if (type === "banmo") {
    addPart(2.7, 0.16, 1.28, steel, 0, 0.96, 0);
    addPart(0.2, 0.92, 1.08, darkMetal, 0, 0.46, 0);
  } else if (type === "ketiettrung") {
    addPart(1.6, 2.25, 1.15, steel, 0, 1.125, 0);
    addPart(1.3, 0.24, 0.08, new THREE.MeshBasicMaterial({ color: 0x2dd4bf }), 0, 1.85, 0.59);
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
  const rooms = getRooms();
  const gr = Math.floor(r / ROOM_R);
  const gc = Math.floor(c / ROOM_C);
  return rooms.find((rm) => rm.gr === gr && rm.gc === gc) || rooms[0];
}

function buildMaze6Rooms() {
  const rooms = getRooms();
  for (let r = 0; r < ROWS; r++) grid[r].fill(1);
  elevatedProps.length = 0;
  propColliders.length = 0;
  keys.length = 0;
  doors.length = 0;
  animatedMeshes.length = 0;

  for (const room of rooms) {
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

  for (let i = 0; i < rooms.length - 1; i++) {
    const a = rooms[i];
    const b = rooms[i + 1];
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
  const rooms = getRooms();
  const roomW = ROOM_C * CELL;
  const roomD = ROOM_R * CELL;

  for (const room of rooms) {
    const theme = ROOM_THEMES[room.theme] || ROOM_THEMES.lobby;
    const center = gridToWorld(room.gr * ROOM_R + ROOM_R / 2 - 0.5, room.gc * ROOM_C + ROOM_C / 2 - 0.5);

    const floorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(roomW, roomD),
      new THREE.MeshStandardMaterial({ map: makeTileTexture(theme.floor, theme.trim, theme.accent), roughness: 0.76 })
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(center.x, 0.01, center.z);
    scene.add(floorMesh);

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(roomW, roomD),
      new THREE.MeshStandardMaterial({ color: theme.ceiling, roughness: 0.9, side: THREE.DoubleSide })
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(center.x, WALL_H + 0.02, center.z);
    scene.add(ceiling);

    [-roomD * 0.25, 0, roomD * 0.25].forEach((offsetZ) => {
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(roomW * 0.96, 0.24, 0.34),
        new THREE.MeshStandardMaterial({ color: theme.trim, roughness: 0.7 })
      );
      beam.position.set(center.x, WALL_H - 0.12, center.z + offsetZ);
      scene.add(beam);
    });

    const light = new THREE.PointLight(theme.light, 0.78, CELL * 7.2);
    light.position.set(center.x, WALL_H - 0.55, center.z);
    scene.add(light);

    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(roomW * 0.48, 0.06, 0.18),
      new THREE.MeshBasicMaterial({ color: theme.accent })
    );
    strip.position.set(center.x, WALL_H - 0.06, center.z);
    scene.add(strip);
  }

  const wallGeo = new THREE.BoxGeometry(CELL, WALL_H, CELL);
  const baseTrimGeo = new THREE.BoxGeometry(CELL * 1.03, 0.32, CELL * 1.03);
  const midBandGeo = new THREE.BoxGeometry(CELL * 1.015, 0.12, CELL * 1.015);
  const crownGeo = new THREE.BoxGeometry(CELL * 1.03, 0.2, CELL * 1.03);

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (grid[r][c] !== 1) continue;
      const room = getRoomAtGrid(r, c);
      const theme = ROOM_THEMES[room.theme] || ROOM_THEMES.lobby;
      const pos = gridToWorld(r, c);

      const w = new THREE.Mesh(wallGeo, new THREE.MeshStandardMaterial({ color: theme.wall, roughness: 0.82 }));
      w.position.set(pos.x, WALL_H / 2, pos.z);
      scene.add(w);

      const baseTrim = new THREE.Mesh(baseTrimGeo, new THREE.MeshStandardMaterial({ color: theme.trim, roughness: 0.62 }));
      baseTrim.position.set(pos.x, 0.16, pos.z);
      scene.add(baseTrim);

      const midBand = new THREE.Mesh(midBandGeo, new THREE.MeshStandardMaterial({ color: theme.accent, roughness: 0.5 }));
      midBand.position.set(pos.x, 1.15, pos.z);
      scene.add(midBand);

      const crown = new THREE.Mesh(crownGeo, new THREE.MeshStandardMaterial({ color: theme.trim, roughness: 0.65 }));
      crown.position.set(pos.x, WALL_H - 0.1, pos.z);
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

function populateFurniture6Rooms(scene) {
  const rooms = getRooms();
  for (const room of rooms) {
    const br = room.gr * ROOM_R;
    const bc = room.gc * ROOM_C;
    const pA = gridToWorld(br + 2, bc + 2);
    const pB = gridToWorld(br + 5, bc + 2);
    const pC = gridToWorld(br + 5, bc + 5);
    const pD = gridToWorld(br + 2, bc + 6);
    const center = gridToWorld(br + 4, bc + 4);

    addProp(scene, "den.glb", "den", center.x, center.z, { w: 1.8, d: 0.6, blockWalk: false });

    if (currentStage === 2) {
      if (room.theme === "hosp_reception") {
        addProp(scene, "bangchu.glb", "bangchu", center.x, br + 1.2, { w: 2.4, d: 0.3, blockWalk: false });
        addProp(scene, "banletan.glb", "banletan", pA.x, pA.z, { w: 2.9, d: 1.2, standable: true, standY: 1.24 });
        addProp(scene, "xecapcuu.glb", "xecapcuu", pB.x, pB.z, { w: 2.2, d: 1.0, standable: true, standY: 1.02 });
        addProp(scene, "xecapcuu.glb", "xecapcuu", pB.x, pB.z + 1.5, { w: 2.2, d: 1.0, standable: true, standY: 1.02 });
        addProp(scene, "giatruyendich.glb", "giatruyendich", pC.x, pC.z, { w: 0.9, d: 0.9 });
        addProp(scene, "tuthuoc.glb", "tuthuoc", pD.x, pD.z, { w: 2.2, d: 0.8 });
        addProp(scene, "dochuachay.glb", "dochuachay", center.x + 1.6, center.z, { w: 1.1, d: 0.6, blockWalk: false });
        addProp(scene, "binho.glb", "binho", pA.x - 1.6, pA.z - 0.8, { w: 1.15, d: 1.15, standable: true, standY: 1.05 });
      } else if (room.theme === "hosp_ward") {
        addProp(scene, "giuongbenh.glb", "giuongbenh", pA.x, pA.z, { w: 2.45, d: 1.2, standable: true, standY: 1.05 });
        addProp(scene, "giuongbenh.glb", "giuongbenh", pA.x, pA.z + 1.85, { w: 2.45, d: 1.2, standable: true, standY: 1.05 });
        addProp(scene, "giuongbenh.glb", "giuongbenh", pB.x, pB.z, { w: 2.45, d: 1.2, standable: true, standY: 1.05 });
        addProp(scene, "giatruyendich.glb", "giatruyendich", pC.x, pC.z, { w: 0.9, d: 0.9 });
        addProp(scene, "maymonitor.glb", "maymonitor", pC.x + 1.3, pC.z - 0.7, { w: 1.0, d: 0.7 });
        addProp(scene, "tuthuoc.glb", "tuthuoc", pD.x, pD.z, { w: 2.2, d: 0.8 });
        addProp(scene, "binho.glb", "binho", pB.x + 1.6, pB.z + 0.6, { w: 1.15, d: 1.15, standable: true, standY: 1.05 });
      } else if (room.theme === "hosp_surgery") {
        addProp(scene, "denphauthuat.glb", "denphauthuat", center.x, center.z, { w: 1.8, d: 1.8, blockWalk: false });
        addProp(scene, "banmo.glb", "banmo", pA.x, pA.z, { w: 2.7, d: 1.3, standable: true, standY: 1.06 });
        addProp(scene, "banmo.glb", "banmo", pB.x, pB.z, { w: 2.7, d: 1.3, standable: true, standY: 1.06 });
        addProp(scene, "ketiettrung.glb", "ketiettrung", pC.x, pC.z, { w: 1.6, d: 1.2 });
        addProp(scene, "maymonitor.glb", "maymonitor", pD.x, pD.z, { w: 1.0, d: 0.7 });
        addProp(scene, "giatruyendich.glb", "giatruyendich", pD.x - 1.3, pD.z + 1.1, { w: 0.9, d: 0.9 });
        addProp(scene, "binho.glb", "binho", pC.x + 1.5, pC.z - 0.5, { w: 1.15, d: 1.15, standable: true, standY: 1.05 });
      } else if (room.theme === "hosp_pharmacy") {
        addProp(scene, "tuthuoc.glb", "tuthuoc", pA.x, pA.z, { w: 2.2, d: 0.8 });
        addProp(scene, "tuthuoc.glb", "tuthuoc", pA.x + 2.3, pA.z, { w: 2.2, d: 0.8, rotY: Math.PI });
        addProp(scene, "tuthuoc.glb", "tuthuoc", pA.x, pA.z + 1.65, { w: 2.2, d: 0.8 });
        addProp(scene, "tuthuoc.glb", "tuthuoc", pA.x + 2.3, pA.z + 1.65, { w: 2.2, d: 0.8, rotY: Math.PI });
        addProp(scene, "xeday.glb", "xeday", pB.x, pB.z, { w: 1.1, d: 0.9, blockWalk: false });
        addProp(scene, "binho.glb", "binho", pC.x, pC.z, { w: 1.15, d: 1.15, standable: true, standY: 1.05 });
        addProp(scene, "ketiettrung.glb", "ketiettrung", pD.x, pD.z, { w: 1.6, d: 1.2 });
      } else if (room.theme === "hosp_morgue") {
        addProp(scene, "giuongbenh.glb", "giuongbenh", pA.x, pA.z, { w: 2.45, d: 1.2, standable: true, standY: 1.05 });
        addProp(scene, "giuongbenh.glb", "giuongbenh", pA.x, pA.z + 1.85, { w: 2.45, d: 1.2, standable: true, standY: 1.05 });
        addProp(scene, "ketiettrung.glb", "ketiettrung", pB.x, pB.z, { w: 1.6, d: 1.2 });
        addProp(scene, "thungphi.glb", "thungphi", pC.x, pC.z, { w: 1.0, d: 1.0, standable: true, standY: 1.2 });
        addProp(scene, "thungphi.glb", "thungphi", pC.x + 1.3, pC.z - 0.8, { w: 1.0, d: 1.0, standable: true, standY: 1.2 });
        addProp(scene, "canhbao.glb", "canhbao", pD.x, pD.z, { w: 0.8, d: 0.8, blockWalk: false });
        addProp(scene, "hangrao.glb", "hangrao", center.x - 1.2, center.z + 0.6, { w: 2.25, d: 0.5 });
      } else if (room.theme === "hosp_exit") {
        addProp(scene, "bangchu.glb", "bangchu", exitPos.x, exitPos.z - 0.9, { w: 2.4, d: 0.3, blockWalk: false });
        addProp(scene, "denthothat.glb", "denthothat", exitPos.x, exitPos.z + 1.35, { w: 1.6, d: 0.3, blockWalk: false });
        addProp(scene, "xecapcuu.glb", "xecapcuu", pA.x, pA.z, { w: 2.2, d: 1.0, standable: true, standY: 1.02 });
        addProp(scene, "giatruyendich.glb", "giatruyendich", exitPos.x - 1.85, exitPos.z - 0.35, { w: 0.9, d: 0.9 });
        addProp(scene, "giatruyendich.glb", "giatruyendich", exitPos.x + 1.85, exitPos.z - 0.35, { w: 0.9, d: 0.9 });
        addProp(scene, "dochuachay.glb", "dochuachay", exitPos.x - 1.85, exitPos.z + 0.95, { w: 1.2, d: 0.6, blockWalk: false });
        addProp(scene, "binho.glb", "binho", pC.x, pC.z, { w: 1.15, d: 1.15, standable: true, standY: 1.05 });
      }
      continue;
    }

    // Màn 1: Trường học
    if (room.theme === "lobby") {
      addProp(scene, "tham.glb", "tham", center.x, center.z + 1.2, { w: 2.9, d: 1.9, blockWalk: false });
      addProp(scene, "banletan.glb", "banletan", pA.x, pA.z, { w: 2.9, d: 1.2, standable: true, standY: 1.24 });
      addProp(scene, "tuhoso.glb", "tuhoso", pA.x - 1.5, pA.z - 0.9, { w: 1.3, d: 0.7 });
      addProp(scene, "ghecho.glb", "ghecho", pB.x, pB.z, { w: 2.3, d: 0.8, standable: true, standY: 0.72 });
      addProp(scene, "chaucay.glb", "chaucay", pC.x, pC.z, { w: 1.0, d: 1.0 });
      addProp(scene, "cotden.glb", "cotden", pD.x - 1.2, pD.z, { w: 0.6, d: 0.6 });
      addProp(scene, "thungrac.glb", "thungrac", pD.x, pD.z, { w: 0.7, d: 0.7, blockWalk: false });
      addProp(scene, "dongho.glb", "dongho", center.x, br + 1.2, { w: 0.9, d: 0.25, blockWalk: false });
      addProp(scene, "canhbao.glb", "canhbao", center.x - 1.6, center.z + 0.4, { w: 0.8, d: 0.8, blockWalk: false });
    } else if (room.theme === "classroom") {
      addProp(scene, "banco.glb", "banco", pA.x, pA.z, { w: 2.3, d: 1.1, standable: true, standY: 1.16 });
      addProp(scene, "banghehs.glb", "banghehs", pB.x, pB.z, { w: 1.9, d: 1.3, standable: true, standY: 1.04 });
      addProp(scene, "kesach.glb", "kesach", pD.x, pD.z, { w: 2.1, d: 0.8 });
      addProp(scene, "bangden.glb", "bangden", center.x, br + 1.2, { w: 3.5, d: 0.25, blockWalk: false });
    } else if (room.theme === "lab") {
      addProp(scene, "banghemaytinh.glb", "banghemaytinh", pA.x, pA.z, { w: 2.2, d: 1.5, standable: true, standY: 1.18 });
      addProp(scene, "serverrack.glb", "serverrack", pD.x, pD.z, { w: 1.3, d: 1.05 });
      addProp(scene, "manhinhphu.glb", "manhinhphu", center.x, br + 1.25, { w: 1.5, d: 0.25, blockWalk: false });
    } else if (room.theme === "library") {
      addProp(scene, "kesach.glb", "kesach", pA.x, pA.z, { w: 2.4, d: 0.9 });
      addProp(scene, "kesach.glb", "kesach", pA.x + 2.5, pA.z, { w: 2.4, d: 0.9, rotY: Math.PI });
      addProp(scene, "banthuvien.glb", "banthuvien", pB.x, pB.z, { w: 2.65, d: 1.3, standable: true, standY: 1.18 });
      addProp(scene, "denban.glb", "denban", pB.x, pB.z, { w: 0.5, d: 0.5, blockWalk: false });
    } else if (room.theme === "storage") {
      addProp(scene, "kesat.glb", "kesat", pA.x, pA.z, { w: 2.4, d: 1.0 });
      addProp(scene, "pallet.glb", "pallet", pA.x + 1.8, pA.z, { w: 1.85, d: 1.4, standable: true, standY: 1.04 });
      addProp(scene, "thunggo.glb", "thunggo", pB.x, pB.z, { w: 1.4, d: 1.4, standable: true, standY: 1.26 });
      addProp(scene, "thungphi.glb", "thungphi", pC.x + 1.3, pC.z - 0.8, { w: 1.0, d: 1.0, standable: true, standY: 1.2 });
    } else if (room.theme === "exit") {
      addProp(scene, "bien.glb", "bien", exitPos.x, exitPos.z - 0.85, { w: 2.25, d: 0.4, blockWalk: false });
      addProp(scene, "denthothat.glb", "denthothat", exitPos.x, exitPos.z + 1.35, { w: 1.6, d: 0.3, blockWalk: false });
      addProp(scene, "hangrao.glb", "hangrao", pA.x, pA.z + 0.6, { w: 2.25, d: 0.5 });
    }
  }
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
    color: 0x38bdf8, emissive: 0x0369a1, emissiveIntensity: 0.35, transparent: true, opacity: 0.55, roughness: 0.15,
  });
  const statusMat = new THREE.MeshBasicMaterial({ color: d.locked ? 0xef4444 : 0x22c55e });

  const openW = 2.52, openH = 3.36;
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

  const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.14, 0.82), statusMat);
  beacon.position.set(0, openH + 0.2, 0);
  frame.add(beacon);

  const pivot = new THREE.Group();
  pivot.position.set(-openW / 2, 0, 0);
  frame.add(pivot);

  const leafW = openW + 0.02, leafH = openH;
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(leafW, leafH, 0.28), new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.35, roughness: 0.5 }));
  leaf.position.set(leafW / 2 - 0.01, leafH / 2, 0);
  pivot.add(leaf);

  [-0.15, 0.15].forEach((zOff) => {
    const outerPanel = new THREE.Mesh(new THREE.BoxGeometry(leafW - 0.34, leafH - 0.4, 0.04), trimMat);
    outerPanel.position.set(leafW / 2 - 0.01, leafH / 2, zOff);
    pivot.add(outerPanel);
    const windowPane = new THREE.Mesh(new THREE.BoxGeometry(leafW - 0.92, 0.88, 0.06), glassMat);
    windowPane.position.set(leafW / 2 - 0.01, 2.28, zOff);
    pivot.add(windowPane);
  });

  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.07, 0.08), handleMat);
  handle.position.set(leafW - 0.38, 1.54, 0.2);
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
// Scene, Minimap, Pointer Lock, Orientation, Mobile Controls & Loop
// =====================================================================
let scene, camera, renderer, monsterMesh, milkWaveMesh;
let gameRunning = false;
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

const texLoader = new THREE.TextureLoader();
const hienTex = texLoader.load("hien.png");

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
  const isUiControl = (target) => Boolean(target && target.closest("#joy-zone, .mobile-actions, .hp-bar-wrap, #minimap-wrap, #mc-inventory, .toast, #rotate-hint"));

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
  btnJump?.addEventListener("touchcancel", () => { input["Space"] = false; });
  btnOpen?.addEventListener("touchstart", (e) => { e.preventDefault(); touchState.openPulse = 0.35; input["KeyF"] = true; }, { passive: false });
  btnOpen?.addEventListener("touchend", () => { input["KeyF"] = false; });
}

const menuScreen = document.getElementById("menu-screen");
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

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-content").forEach((c) => c.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
    if (btn.dataset.tab === "monster" && previewResizeFn) setTimeout(previewResizeFn, 30);
  });
});

function setStage(stageNum) {
  currentStage = stageNum === 2 ? 2 : 1;
  document.querySelectorAll(".stage-btn").forEach((b) => b.classList.toggle("active", Number(b.dataset.stage) === currentStage));
  const btnPlay = document.getElementById("btn-play");
  const desc = document.getElementById("stage-desc");
  if (currentStage === 2) {
    if (btnPlay) btnPlay.textContent = "Bắt Đầu Màn 2 • Bệnh Viện";
    if (desc) desc.textContent = "Bệnh viện bỏ hoang: né sóng sữa bằng cách nhảy lên giường bệnh, xe cấp cứu, bàn mổ và tìm Cổng Cứu Hộ.";
  } else {
    if (btnPlay) btnPlay.textContent = "Bắt Đầu Màn 1 • Trường Học";
    if (desc) desc.textContent = "Tìm chìa khóa mở cửa, né làn sóng sữa bằng cách nhảy lên bàn/tủ/bậc và đi tới Lối Thoát.";
  }
}

document.querySelectorAll(".stage-btn").forEach((btn) => {
  btn.addEventListener("click", () => setStage(Number(btn.dataset.stage)));
});

function initMonsterPreview() {
  const wrap = document.getElementById("monster-3d-preview");
  if (!wrap) return;
  const pScene = new THREE.Scene();
  const w0 = wrap.clientWidth || 480, h0 = wrap.clientHeight || 240;
  const pCam = new THREE.PerspectiveCamera(42, w0 / h0, 0.1, 50);
  pCam.position.set(0, 0.25, 4.6);
  const pRen = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  pRen.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  pRen.setSize(w0, h0);
  wrap.innerHTML = ""; wrap.appendChild(pRen.domElement);

  pScene.add(new THREE.AmbientLight(0xffffff, 1.0));
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 2.55, 0.85),
    [
      new THREE.MeshStandardMaterial({ color: 0x1e293b }),
      new THREE.MeshStandardMaterial({ color: 0x1e293b }),
      new THREE.MeshStandardMaterial({ color: 0x1e293b }),
      new THREE.MeshStandardMaterial({ color: 0x1e293b }),
      new THREE.MeshStandardMaterial({ map: hienTex }),
      new THREE.MeshStandardMaterial({ map: hienTex }),
    ]
  );
  pScene.add(slab);

  previewResizeFn = () => {
    const w = wrap.clientWidth, h = wrap.clientHeight;
    if (!w || !h) return;
    pCam.aspect = w / h; pCam.updateProjectionMatrix(); pRen.setSize(w, h);
  };

  (function loop() {
    requestAnimationFrame(loop);
    slab.rotation.y += 0.016;
    slab.position.y = Math.sin(performance.now() * 0.003) * 0.06;
    pRen.render(pScene, pCam);
  })();
}

function initGameScene() {
  buildMaze6Rooms();

  scene = new THREE.Scene();
  const bgHex = currentStage === 2 ? 0x091317 : 0x0b101b;
  scene.background = new THREE.Color(bgHex);
  scene.fog = new THREE.FogExp2(bgHex, 0.022);

  camera = new THREE.PerspectiveCamera(75, window.innerWidth / Math.max(1, window.innerHeight), 0.1, 220);
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  const container = document.getElementById("game-container");
  container.innerHTML = ""; container.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(0xffffff, 0.68));
  const dir = new THREE.DirectionalLight(0xf8fafc, 0.72);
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

  monsterMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.85, 3.1, 0.95),
    [
      new THREE.MeshStandardMaterial({ color: 0x111827 }),
      new THREE.MeshStandardMaterial({ color: 0x111827 }),
      new THREE.MeshStandardMaterial({ color: 0x111827 }),
      new THREE.MeshStandardMaterial({ color: 0x111827 }),
      new THREE.MeshStandardMaterial({ map: hienTex }),
      new THREE.MeshStandardMaterial({ map: hienTex }),
    ]
  );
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
  monster.speed = currentStage === 2 ? 6.65 : 6.25;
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
  milkAlert.style.animation = "none";
  void milkAlert.offsetWidth;
  milkAlert.style.animation = "milkPopFade 1s ease-out forwards";
  setTimeout(() => milkAlert.classList.add("hidden"), 1000);
  monster.milkActiveTimer = 5.0;
  monster.milkTickTimer = 0;
  showToast(currentStage === 2 ? "PHUN SỮA! Nhảy lên giường bệnh/xe cấp cứu!" : "PHUN SỮA! Nhảy lên bàn/tủ/bậc ngay!");
}

function drawMinimap() {
  if (!minimapCtx || !minimapCanvas || !gameRunning) return;
  const w = minimapCanvas.width, h = minimapCanvas.height;
  const cellW = w / COLS, cellH = h / ROWS;
  minimapCtx.clearRect(0, 0, w, h);
  minimapCtx.fillStyle = "#071018";
  minimapCtx.fillRect(0, 0, w, h);

  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (grid[r][c] === 0) { minimapCtx.fillStyle = "rgba(148, 163, 184, 0.24)"; minimapCtx.fillRect(c * cellW, r * cellH, cellW + 0.3, cellH + 0.3); }
  }
  const toMap = (wx, wz) => ({ x: (wx / CELL + COLS / 2) * cellW, y: (wz / CELL + ROWS / 2) * cellH });

  for (const d of doors) { const p = toMap(d.x, d.z); minimapCtx.fillStyle = d.locked ? "#ef4444" : "#22c55e"; minimapCtx.fillRect(p.x - 2, p.y - 2, 4, 4); }
  for (const k of keys) { if (k.collected) continue; const p = toMap(k.x, k.z); minimapCtx.fillStyle = "#facc15"; minimapCtx.beginPath(); minimapCtx.arc(p.x, p.y, 2.3, 0, Math.PI * 2); minimapCtx.fill(); }
  if (exitPos) { const p = toMap(exitPos.x, exitPos.z); minimapCtx.strokeStyle = "#4ade80"; minimapCtx.lineWidth = 1.5; minimapCtx.beginPath(); minimapCtx.arc(p.x, p.y, 3.6, 0, Math.PI * 2); minimapCtx.stroke(); }

  const mp = toMap(monster.x, monster.z);
  minimapCtx.fillStyle = "#f43f5e"; minimapCtx.beginPath(); minimapCtx.arc(mp.x, mp.y, 3.2, 0, Math.PI * 2); minimapCtx.fill();

  const pp = toMap(player.x, player.z);
  minimapCtx.save(); minimapCtx.translate(pp.x, pp.y); minimapCtx.rotate(-player.yaw); minimapCtx.fillStyle = "#38bdf8";
  minimapCtx.beginPath(); minimapCtx.moveTo(0, -4.5); minimapCtx.lineTo(3.3, 3.5); minimapCtx.lineTo(-3.3, 3.5); minimapCtx.closePath(); minimapCtx.fill(); minimapCtx.restore();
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
  document.getElementById("end-title").textContent = won ? (currentStage === 1 ? "Qua Màn 1!" : "Thoát Bệnh Viện!") : "Bị hạ gục!";
  document.getElementById("end-desc").textContent = msg;
  const btnNext = document.getElementById("btn-next-stage");
  if (btnNext) btnNext.classList.toggle("hidden", !(won && currentStage === 1));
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
  let f = isTouchDevice() ? -touchState.moveY : 0;
  let s = isTouchDevice() ? touchState.moveX : 0;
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
        d.locked = false; player.keysCount--; applyDoorVisualState(d); showToast(`Đã mở khóa cửa Phòng ${d.roomId}!`);
      }
    }
  }

  if (exitPos && Math.hypot(player.x - exitPos.x, player.z - exitPos.z) < 2.6) {
    endGame(true, currentStage === 1 ? "Bạn đã vượt qua Màn 1! Sẵn sàng vào Màn 2 • Bệnh Viện Bỏ Hoang?" : "Bạn đã thoát khỏi Bệnh Viện Bỏ Hoang!");
    return;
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
  monsterMesh.position.set(monster.x, monster.y, monster.z);
  monsterMesh.lookAt(player.x, monster.y, player.z);

  if (distM < 1.35) { endGame(false, "SigMa Hưng đã bắt được bạn!"); return; }
  if (player.hp <= 0) { endGame(false, "Bạn đã hết máu vì làn sóng sữa!"); return; }
  updateHud();
}

function animate() {
  requestAnimationFrame(animate);
  const now = performance.now(), dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  update(dt);
  if (renderer && scene && camera) renderer.render(scene, camera);
}

async function startCurrentStage() {
  menuScreen.classList.add("hidden");
  endScreen.classList.add("hidden");
  hud.classList.remove("hidden");
  resetMobileInputs();
  initGameScene();
  gameRunning = true;
  lastTime = performance.now();
  if (isTouchDevice()) await requestLandscapeLock();
  else requestGamePointerLock();
  syncRotateHint();
  syncCrosshair();
}

document.getElementById("btn-play").addEventListener("click", startCurrentStage);
document.getElementById("btn-next-stage")?.addEventListener("click", () => { setStage(2); startCurrentStage(); });
document.getElementById("btn-try-landscape")?.addEventListener("click", async () => { await requestLandscapeLock(); syncRotateHint(); });
document.getElementById("btn-dismiss-rotate")?.addEventListener("click", () => { dismissRotateHint = true; syncRotateHint(); });
document.getElementById("btn-back-menu").addEventListener("click", () => { releaseGamePointerLock(); endScreen.classList.add("hidden"); menuScreen.classList.remove("hidden"); });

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
  if (pointerLocked) { player.yaw -= e.movementX * 0.0024; player.pitch = Math.max(-1.35, Math.min(1.35, player.pitch - e.movementY * 0.0024)); return; }
  if (!isDragging) return;
  player.yaw -= (e.clientX - prevX) * 0.0055; prevX = e.clientX;
});

window.addEventListener("resize", () => {
  syncRotateHint();
  if (previewResizeFn) previewResizeFn();
  if (!renderer || !camera) return;
  camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
window.addEventListener("orientationchange", () => { setTimeout(() => { syncRotateHint(); if (previewResizeFn) previewResizeFn(); }, 180); });

setStage(1);
initMonsterPreview();
animate();
initMobileControls();
