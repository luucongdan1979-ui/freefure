// =====================================================================
// SIGMA HƯNG - 3D ESCAPE SCHOOL MAZE (1 MÀN = 10 PHÒNG MÊ CUNG + MODEL 3D)
// =====================================================================

const CELL = 4.8;
const WALL_H = 4.2;

// 10 phòng sắp xếp thành mê cung ziczac/nhánh nối (tọa độ lưới phòng [row, col])
const ROOMS = [
  { id: 1, name: "Sảnh Chính",   theme: "lobby",     gr: 0, gc: 0, locked: false, hasKey: true,  isExit: false },
  { id: 2, name: "Phòng Học A",  theme: "classroom", gr: 0, gc: 1, locked: true,  hasKey: true,  isExit: false },
  { id: 3, name: "Phòng Tin 1",  theme: "lab",       gr: 0, gc: 2, locked: false, hasKey: true,  isExit: false },
  { id: 4, name: "Thư Viện",     theme: "library",   gr: 1, gc: 2, locked: true,  hasKey: true,  isExit: false },
  { id: 5, name: "Hành Lang",    theme: "corridor",  gr: 1, gc: 1, locked: false, hasKey: false, isExit: false },
  { id: 6, name: "Ký Túc Xá",    theme: "dorm",      gr: 1, gc: 0, locked: true,  hasKey: true,  isExit: false },
  { id: 7, name: "Phòng Lab 2",  theme: "lab",       gr: 2, gc: 0, locked: false, hasKey: false, isExit: false },
  { id: 8, name: "Căn Tin",      theme: "canteen",   gr: 2, gc: 1, locked: true,  hasKey: true,  isExit: false },
  { id: 9, name: "Kho Thiết Bị", theme: "storage",   gr: 2, gc: 2, locked: false, hasKey: false, isExit: false },
  { id: 10,"name":"Lối Thoát",   theme: "exit",      gr: 2, gc: 3, locked: true,  hasKey: false, isExit: true  },
];

const ROOM_R = 8;
const ROOM_C = 8;
const ROWS = ROOM_R * 3;
const COLS = ROOM_C * 4;

const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(1));
const elevatedProps = []; // { minX, maxX, minZ, maxZ, topY }
const propColliders = []; // { minX, maxX, minZ, maxZ, topY, blockWalk }
const keys = [];
const doors = [];
let exitPos = null;

function gridToWorld(r, c) {
  return {
    x: (c - COLS / 2 + 0.5) * CELL,
    z: (r - ROWS / 2 + 0.5) * CELL,
  };
}

function worldToGrid(x, z) {
  return {
    c: Math.floor(x / CELL + COLS / 2),
    r: Math.floor(z / CELL + ROWS / 2),
  };
}

function buildMaze10Rooms() {
  for (let r = 0; r < ROWS; r++) grid[r].fill(1);
  elevatedProps.length = 0;
  propColliders.length = 0;
  keys.length = 0;
  doors.length = 0;

  const roomMap = new Map();

  for (const room of ROOMS) {
    roomMap.set(`${room.gr},${room.gc}`, room);
    const br = room.gr * ROOM_R;
    const bc = room.gc * ROOM_C;

    // Khoét sàn phòng
    for (let r = br + 1; r < br + ROOM_R - 1; r++) {
      for (let c = bc + 1; c < bc + ROOM_C - 1; c++) {
        grid[r][c] = 0;
      }
    }

    // Vách ngăn mê cung phụ bên trong phòng (tạo ngã rẽ)
    if (room.id % 2 === 1 && !room.isExit) {
      grid[br + 2][bc + 4] = 1;
      grid[br + 3][bc + 4] = 1;
    } else if (!room.isExit) {
      grid[br + 4][bc + 2] = 1;
      grid[br + 4][bc + 3] = 1;
    }

    if (room.hasKey) {
      const kp = gridToWorld(br + 1, bc + ROOM_C - 2);
      keys.push({ roomId: room.id, collected: false, x: kp.x, z: kp.z });
    }
    if (room.isExit) {
      exitPos = gridToWorld(br + 4, bc + 4);
    }
  }

  // Nối cửa giữa các phòng liền kề theo thứ tự 1 -> 10
  for (let i = 0; i < ROOMS.length - 1; i++) {
    const a = ROOMS[i];
    const b = ROOMS[i + 1];
    const brA = a.gr * ROOM_R, bcA = a.gc * ROOM_C;
    const brB = b.gr * ROOM_R, bcB = b.gc * ROOM_C;

    let dr, dc;
    if (b.gc === a.gc + 1) {
      dr = brA + 4;
      dc = bcA + ROOM_C - 1;
      grid[dr][dc] = 0;
      grid[dr][bcB] = 0;
    } else if (b.gc === a.gc - 1) {
      dr = brA + 4;
      dc = bcA;
      grid[dr][dc] = 0;
      grid[dr][bcB + ROOM_C - 1] = 0;
    } else if (b.gr === a.gr + 1) {
      dr = brA + ROOM_R - 1;
      dc = bcA + 4;
      grid[dr][dc] = 0;
      grid[brB][dc] = 0;
    }

    const dp = gridToWorld(dr, dc);
    doors.push({ roomId: b.id, locked: b.locked, x: dp.x, z: dp.z });
  }
}

// =====================================================================
// Nhóm hàm dựng Model 3D chi tiết (bàn ghế, máy tính, kệ sách, tủ đồ)
// =====================================================================
function createDeskWithComputer(scene, x, z, rotY = 0, withPC = true) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.72 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.5, roughness: 0.4 });

  // Mặt bàn (đứng được để né sữa)
  const top = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 1.05), woodMat);
  top.position.y = 1.15;
  g.add(top);

  // 4 chân bàn
  const legGeo = new THREE.BoxGeometry(0.1, 1.12, 0.1);
  [[-0.95, -0.44], [0.95, -0.44], [-0.95, 0.44], [0.95, 0.44]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, metalMat);
    leg.position.set(lx, 0.56, lz);
    g.add(leg);
  });

  if (withPC) {
    // Chân đế + màn hình máy tính
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.22), metalMat);
    stand.position.set(0, 1.25, -0.15);
    g.add(stand);

    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.08), metalMat);
    neck.position.set(0, 1.38, -0.15);
    g.add(neck);

    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.58, 0.07), metalMat);
    bezel.position.set(0, 1.72, -0.15);
    g.add(bezel);

    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.86, 0.48),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    screen.position.set(0, 1.72, -0.11);
    g.add(screen);

    // Bàn phím + Case CPU
    const kb = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.04, 0.2), metalMat);
    kb.position.set(0, 1.24, 0.22);
    g.add(kb);

    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.52, 0.48), metalMat);
    tower.position.set(0.76, 1.48, -0.12);
    g.add(tower);
  }

  // Ghế tựa phía sau bàn
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.09, 0.62), woodMat);
  seat.position.set(0, 0.62, 0.95);
  g.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.62, 0.08), woodMat);
  back.position.set(0, 0.95, 1.23);
  g.add(back);

  scene.add(g);

  // Đăng ký mặt bàn làm vật kê cao né sữa
  elevatedProps.push({
    minX: x - 1.05, maxX: x + 1.05,
    minZ: z - 0.55, maxZ: z + 0.55,
    topY: 1.22,
  });
  propColliders.push({
    minX: x - 1.05, maxX: x + 1.05,
    minZ: z - 0.55, maxZ: z + 0.55,
    topY: 1.22,
    blockWalk: false,
  });
}

function createBookshelf(scene, x, z, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.8 });
  const sideGeo = new THREE.BoxGeometry(0.12, 2.5, 0.75);
  const lSide = new THREE.Mesh(sideGeo, frameMat); lSide.position.set(-1.05, 1.25, 0);
  const rSide = new THREE.Mesh(sideGeo, frameMat); rSide.position.set(1.05, 1.25, 0);
  g.add(lSide, rSide);

  const bookColors = [0xef4444, 0x3b82f6, 0x22c55e, 0xeab308, 0xa855f7];
  [0.15, 0.85, 1.55, 2.25].forEach((sy, idx) => {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.09, 0.75), frameMat);
    shelf.position.y = sy;
    g.add(shelf);

    if (idx < 3) {
      for (let b = -0.82; b <= 0.82; b += 0.24) {
        const book = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.44, 0.42),
          new THREE.MeshStandardMaterial({ color: bookColors[(idx + Math.abs(Math.round(b * 10))) % bookColors.length] })
        );
        book.position.set(b, sy + 0.26, 0);
        g.add(book);
      }
    }
  });

  scene.add(g);
  propColliders.push({
    minX: x - 1.15, maxX: x + 1.15,
    minZ: z - 0.5, maxZ: z + 0.5,
    topY: 2.5,
    blockWalk: true,
  });
}

function createLockerCabinet(scene, x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 1.35, 0.85),
    new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.4, roughness: 0.5 })
  );
  body.position.y = 0.675;
  g.add(body);

  // Tay nắm tủ
  const handleMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8 });
  [-0.38, 0.38].forEach((hx) => {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.08), handleMat);
    h.position.set(hx, 0.85, 0.45);
    g.add(h);
  });

  scene.add(g);
  elevatedProps.push({ minX: x - 0.78, maxX: x + 0.78, minZ: z - 0.45, maxZ: z + 0.45, topY: 1.35 });
  propColliders.push({ minX: x - 0.78, maxX: x + 0.78, minZ: z - 0.45, maxZ: z + 0.45, topY: 1.35, blockWalk: false });
}

function populateRoomFurniture(scene) {
  for (const room of ROOMS) {
    const center = gridToWorld(room.gr * ROOM_R + 4, room.gc * ROOM_C + 4);
    const p1 = gridToWorld(room.gr * ROOM_R + 2, room.gc * ROOM_C + 2);
    const p2 = gridToWorld(room.gr * ROOM_R + 5, room.gc * ROOM_C + 5);

    if (room.theme === "lab") {
      createDeskWithComputer(scene, p1.x, p1.z, 0, true);
      createDeskWithComputer(scene, center.x - 2.2, center.z + 1.5, Math.PI / 2, true);
    } else if (room.theme === "library") {
      createBookshelf(scene, p1.x, p1.z, 0);
      createDeskWithComputer(scene, center.x, center.z, 0, false);
    } else if (room.theme === "classroom") {
      createDeskWithComputer(scene, p1.x, p1.z, 0, false);
      createLockerCabinet(scene, p2.x, p2.z);
    } else {
      createLockerCabinet(scene, p1.x, p1.z);
      createDeskWithComputer(scene, p2.x, p2.z, Math.PI, false);
    }
  }
}

// =====================================================================
// Scene & Game Loop
// =====================================================================
let scene, camera, renderer, monsterMesh, milkWaveMesh;
let selectedRoomId = 1;
let gameRunning = false;
let lastTime = performance.now();

const loader = new THREE.TextureLoader();
const hienTex = loader.load("hien.png");

const player = {
  x: 0, y: 1.65, z: 0, vy: 0, yaw: 0,
  hp: 100, keysCount: 0, grounded: true,
  baseSpeed: 5.5, sprintSpeed: 8.9,
};

const monster = {
  x: 0, y: 1.6, z: 0,
  speed: 6.25,
  skillTimer: 7.5,
  milkActiveTimer: 0,
  milkTickTimer: 0,
};

const input = {};
let isDragging = false;
let prevX = 0;

const menuScreen = document.getElementById("menu-screen");
const endScreen = document.getElementById("end-screen");
const hud = document.getElementById("hud");
const milkAlert = document.getElementById("milk-alert");
const milkStatusEl = document.getElementById("milk-status");
const hpEl = document.getElementById("hp-val");
const keysEl = document.getElementById("keys-val");
const keysTotalEl = document.getElementById("keys-total");
const roomNameEl = document.getElementById("room-name");
const roomIndexEl = document.getElementById("room-index");
const toastEl = document.getElementById("toast");

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove("hidden");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toastEl.classList.add("hidden"), 2400);
}

function renderRoomMenu() {
  const container = document.getElementById("room-grid");
  container.innerHTML = "";
  ROOMS.forEach((r) => {
    const card = document.createElement("div");
    card.className = `room-card ${r.id === selectedRoomId ? "selected" : ""}`;
    card.innerHTML = `
      <div class="num">PHÒNG ${r.id}</div>
      <div class="title">${r.name}</div>
      <div class="tag">${r.locked ? "🔒 Có khóa" : "🔓 Mở"} ${r.isExit ? "• 🚪 Thoát" : ""}</div>
    `;
    card.addEventListener("click", () => {
      selectedRoomId = r.id;
      renderRoomMenu();
    });
    container.appendChild(card);
  });
}

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-content").forEach((c) => c.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
  });
});

function initMonsterPreview() {
  const wrap = document.getElementById("monster-3d-preview");
  const pScene = new THREE.Scene();
  const pCam = new THREE.PerspectiveCamera(45, wrap.clientWidth / Math.max(1, wrap.clientHeight), 0.1, 50);
  pCam.position.set(0, 0.2, 4.4);
  const pRen = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  pRen.setSize(wrap.clientWidth, wrap.clientHeight);
  wrap.innerHTML = "";
  wrap.appendChild(pRen.domElement);

  pScene.add(new THREE.AmbientLight(0xffffff, 1.1));
  const geo = new THREE.BoxGeometry(1.75, 2.55, 0.85);
  const sideMat = new THREE.MeshStandardMaterial({ color: 0x1e293b });
  const faceMat = new THREE.MeshStandardMaterial({ map: hienTex });
  const slab = new THREE.Mesh(geo, [sideMat, sideMat, sideMat, sideMat, faceMat, faceMat]);
  pScene.add(slab);

  (function loop() {
    requestAnimationFrame(loop);
    slab.rotation.y += 0.015;
    pRen.render(pScene, pCam);
  })();
}

function initGameScene() {
  buildMaze10Rooms();

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b101b);
  scene.fog = new THREE.FogExp2(0x0b101b, 0.026);

  camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 200);
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  const container = document.getElementById("game-container");
  container.innerHTML = "";
  container.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(0xffffff, 0.72));
  const dir = new THREE.DirectionalLight(0xf8fafc, 0.75);
  dir.position.set(30, 50, 30);
  scene.add(dir);

  // Sàn gạch trường học
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(COLS * CELL, ROWS * CELL),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.82 })
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  // Tường + chân tường
  const wallGeo = new THREE.BoxGeometry(CELL, WALL_H, CELL);
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 });
  const trimGeo = new THREE.BoxGeometry(CELL * 1.01, 0.25, CELL * 1.01);
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x0f172a });

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (grid[r][c] === 1) {
        const pos = gridToWorld(r, c);
        const w = new THREE.Mesh(wallGeo, wallMat);
        w.position.set(pos.x, WALL_H / 2, pos.z);
        scene.add(w);
        const trim = new THREE.Mesh(trimGeo, trimMat);
        trim.position.set(pos.x, 0.125, pos.z);
        scene.add(trim);
      }
    }
  }

  populateRoomFurniture(scene);

  // Chìa khóa
  for (const k of keys) {
    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.45),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x854d0e })
    );
    mesh.position.set(k.x, 1.35, k.z);
    scene.add(mesh);
    k.mesh = mesh;
  }

  // Cửa khóa
  for (const d of doors) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(CELL * 0.9, WALL_H * 0.88, 0.55),
      new THREE.MeshStandardMaterial({
        color: d.locked ? 0xef4444 : 0x22c55e,
        transparent: true,
        opacity: d.locked ? 0.82 : 0.22,
      })
    );
    mesh.position.set(d.x, WALL_H / 2, d.z);
    scene.add(mesh);
    d.mesh = mesh;
  }

  // Cổng EXIT phát sáng
  if (exitPos) {
    const exitFrame = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 3.6, 0.6),
      new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669 })
    );
    exitFrame.position.set(exitPos.x, 1.8, exitPos.z);
    scene.add(exitFrame);
  }

  // SigMa Hưng (hien.png) khối 3D dày
  const mGeo = new THREE.BoxGeometry(1.85, 3.1, 0.95);
  const mSide = new THREE.MeshStandardMaterial({ color: 0x111827 });
  const mFace = new THREE.MeshStandardMaterial({ map: hienTex });
  monsterMesh = new THREE.Mesh(mGeo, [mSide, mSide, mSide, mSide, mFace, mFace]);
  scene.add(monsterMesh);

  // Làn sóng sữa
  milkWaveMesh = new THREE.Mesh(
    new THREE.BoxGeometry(COLS * CELL, 1.0, ROWS * CELL),
    new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.72 })
  );
  milkWaveMesh.position.set(0, -5, 0);
  scene.add(milkWaveMesh);

  const startRoom = ROOMS.find((r) => r.id === selectedRoomId) || ROOMS[0];
  const sp = gridToWorld(startRoom.gr * ROOM_R + 4, startRoom.gc * ROOM_C + 2);
  player.x = sp.x; player.z = sp.z; player.y = 1.65; player.vy = 0;
  player.hp = 100; player.keysCount = 0;

  const mp = gridToWorld(Math.min(ROWS - 2, startRoom.gr * ROOM_R + 6), Math.min(COLS - 2, startRoom.gc * ROOM_C + 6));
  monster.x = mp.x; monster.z = mp.z; monster.y = 1.6;
  monster.skillTimer = 7.0; monster.milkActiveTimer = 0;

  keysTotalEl.textContent = keys.length;
  updateHud();
}

function getPropHeightAt(x, z) {
  let h = 0;
  for (const p of elevatedProps) {
    if (x >= p.minX - 0.35 && x <= p.maxX + 0.35 && z >= p.minZ - 0.35 && z <= p.maxZ + 0.35) {
      if (p.topY > h) h = p.topY;
    }
  }
  return h;
}

function isBlocked(x, z) {
  const g = worldToGrid(x, z);
  if (g.r < 0 || g.c < 0 || g.r >= ROWS || g.c >= COLS) return true;
  if (grid[g.r][g.c] === 1) return true;
  for (const d of doors) {
    if (d.locked && Math.hypot(x - d.x, z - d.z) < 1.6) return true;
  }
  for (const p of propColliders) {
    if (!p.blockWalk) continue;
    if (x >= p.minX - 0.45 && x <= p.maxX + 0.45 && z >= p.minZ - 0.45 && z <= p.maxZ + 0.45) return true;
  }
  return false;
}

function triggerMilkSkill() {
  milkAlert.classList.remove("hidden");
  milkAlert.style.animation = "none";
  void milkAlert.offsetWidth;
  milkAlert.style.animation = "milkPopFade 1s ease-out forwards";
  setTimeout(() => milkAlert.classList.add("hidden"), 1000);

  monster.milkActiveTimer = 5.0;
  monster.milkTickTimer = 0;
  showToast("SigMa Hưng PHUN SỮA! Nhảy lên bàn/tủ ngay!");
}

function updateHud() {
  hpEl.textContent = Math.max(0, Math.ceil(player.hp));
  keysEl.textContent = player.keysCount;
  const g = worldToGrid(player.x, player.z);
  const gr = Math.floor(g.r / ROOM_R);
  const gc = Math.floor(g.c / ROOM_C);
  const room = ROOMS.find((r) => r.gr === gr && r.gc === gc) || ROOMS[0];
  roomNameEl.textContent = room.name;
  roomIndexEl.textContent = room.id;
  milkStatusEl.textContent = monster.milkActiveTimer > 0
    ? `🥛 Sóng sữa: ${monster.milkActiveTimer.toFixed(1)}s (-5 HP/s)`
    : "🌊 Sữa: Yên tĩnh";
}

function endGame(won, msg) {
  gameRunning = false;
  hud.classList.add("hidden");
  endScreen.classList.remove("hidden");
  document.getElementById("end-title").textContent = won ? "Thoát thành công!" : "Bị hạ gục!";
  document.getElementById("end-desc").textContent = msg;
}

function update(dt) {
  if (!gameRunning) return;

  if (input["KeyQ"]) player.yaw += 2.2 * dt;
  if (input["KeyE"]) player.yaw -= 2.2 * dt;

  const speed = input["ShiftLeft"] || input["ShiftRight"] ? player.sprintSpeed : player.baseSpeed;
  let f = 0, s = 0;
  if (input["KeyW"] || input["ArrowUp"]) f += 1;
  if (input["KeyS"] || input["ArrowDown"]) f -= 1;
  if (input["KeyD"] || input["ArrowRight"]) s += 1;
  if (input["KeyA"] || input["ArrowLeft"]) s -= 1;

  if (f || s) {
    const len = Math.hypot(f, s);
    f /= len; s /= len;
    const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
    const dx = (-sin * f + cos * s) * speed * dt;
    const dz = (-cos * f - sin * s) * speed * dt;
    if (!isBlocked(player.x + dx, player.z)) player.x += dx;
    if (!isBlocked(player.x, player.z + dz)) player.z += dz;
  }

  const propTop = getPropHeightAt(player.x, player.z);
  const eyeFloor = 1.65 + propTop;
  if (input["Space"] && player.grounded) {
    player.vy = 7.0;
    player.grounded = false;
  }
  player.vy -= 18 * dt;
  player.y += player.vy * dt;
  if (player.y <= eyeFloor) {
    player.y = eyeFloor;
    player.vy = 0;
    player.grounded = true;
  }

  camera.position.set(player.x, player.y, player.z);
  camera.rotation.order = "YXZ";
  camera.rotation.y = player.yaw;

  for (const k of keys) {
    if (k.collected) continue;
    k.mesh.rotation.y += dt * 2.5;
    if (Math.hypot(player.x - k.x, player.z - k.z) < 2.2) {
      k.collected = true;
      k.mesh.visible = false;
      player.keysCount++;
      showToast(`Đã nhặt chìa khóa Phòng ${k.roomId}!`);
    }
  }

  for (const d of doors) {
    if (d.locked && player.keysCount > 0 && Math.hypot(player.x - d.x, player.z - d.z) < 2.7) {
      d.locked = false;
      player.keysCount--;
      d.mesh.material.color.setHex(0x22c55e);
      d.mesh.material.opacity = 0.22;
      showToast(`Đã mở khóa cửa Phòng ${d.roomId}!`);
    }
  }

  if (exitPos && Math.hypot(player.x - exitPos.x, player.z - exitPos.z) < 2.6) {
    endGame(true, "Bạn đã vượt qua mê cung 10 phòng và thoát khỏi SigMa Hưng!");
    return;
  }

  monster.skillTimer -= dt;
  if (monster.skillTimer <= 0 && monster.milkActiveTimer <= 0) {
    triggerMilkSkill();
    monster.skillTimer = 13.0;
  }

  if (monster.milkActiveTimer > 0) {
    monster.milkActiveTimer -= dt;
    milkWaveMesh.position.y = 0.45;
    monster.milkTickTimer += dt;
    if (monster.milkTickTimer >= 1.0) {
      monster.milkTickTimer -= 1.0;
      const onProp = getPropHeightAt(player.x, player.z) >= 1.0 && player.y >= 2.55;
      if (!onProp) {
        player.hp -= 5;
        showToast("Dính sóng sữa! -5 HP (đứng trên bàn/tủ để né)");
      }
    }
  } else {
    milkWaveMesh.position.y = -5;
  }

  const dxm = player.x - monster.x;
  const dzm = player.z - monster.z;
  const distM = Math.hypot(dxm, dzm) || 1;
  const stepX = (dxm / distM) * monster.speed * dt;
  const stepZ = (dzm / distM) * monster.speed * dt;
  if (!isBlocked(monster.x + stepX, monster.z)) monster.x += stepX;
  if (!isBlocked(monster.x, monster.z + stepZ)) monster.z += stepZ;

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

document.getElementById("btn-play").addEventListener("click", () => {
  menuScreen.classList.add("hidden");
  endScreen.classList.add("hidden");
  hud.classList.remove("hidden");
  initGameScene();
  gameRunning = true;
  lastTime = performance.now();
});

document.getElementById("btn-back-menu").addEventListener("click", () => {
  endScreen.classList.add("hidden");
  menuScreen.classList.remove("hidden");
});

window.addEventListener("keydown", (e) => { input[e.code] = true; });
window.addEventListener("keyup", (e) => { input[e.code] = false; });
window.addEventListener("mousedown", (e) => { isDragging = true; prevX = e.clientX; });
window.addEventListener("mouseup", () => { isDragging = false; });
window.addEventListener("mousemove", (e) => {
  if (!gameRunning || !isDragging) return;
  player.yaw -= (e.clientX - prevX) * 0.0055;
  prevX = e.clientX;
});

renderRoomMenu();
initMonsterPreview();
animate();
