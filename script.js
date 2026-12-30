// =====================================================================
// SIGMA HƯNG - 3D ESCAPE SCHOOL MAZE (10 PHÒNG, GÓC NHÌN THỨ NHẤT)
// - Quái vật: SigMa Hưng (hien.png) dạng khối 3D dày, chạy nhanh hơn người chơi
// - Tuyệt chiêu: Phun Sữa (hiện highup.png 1s -> sóng sữa 5s -> -5 HP/s nếu chạm sàn)
// - Vật kê cao (bàn, bục, tủ) trong từng phòng để né sữa
// - Chìa khóa giấu trong phòng để mở cửa khóa & thoát ở Phòng 10
// =====================================================================

const CELL = 4.4;
const WALL_H = 4.0;

// 10 phòng chủ đề Trường học (nối thành 1 bản đồ mê cung lớn 2 hàng x 5 cột)
const ROOMS = [
  { id: 1, name: "Sảnh Chính", locked: false, hasKey: true,  isExit: false },
  { id: 2, name: "Phòng Học A", locked: true,  hasKey: true,  isExit: false },
  { id: 3, name: "Thư Viện", locked: false, hasKey: true,  isExit: false },
  { id: 4, name: "Phòng Lab", locked: true,  hasKey: true,  isExit: false },
  { id: 5, name: "Hành Lang", locked: false, hasKey: false, isExit: false },
  { id: 6, name: "Ký Túc Xá", locked: true,  hasKey: true,  isExit: false },
  { id: 7, name: "Phòng Nhạc", locked: false, hasKey: false, isExit: false },
  { id: 8, name: "Căn Tin", locked: true,  hasKey: true,  isExit: false },
  { id: 9, name: "Kho Cũ", locked: false, hasKey: false, isExit: false },
  { id: 10, name: "Cửa Thoát", locked: true, hasKey: false, isExit: true  },
];

// Kích thước lưới: 2 hàng phòng (mỗi phòng 7x7 ô) -> 14 hàng x 35 cột
const ROOM_ROWS = 7;
const ROOM_COLS = 7;
const ROWS = ROOM_ROWS * 2;
const COLS = ROOM_COLS * 5;

const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(1));
const elevatedProps = []; // { minX, maxX, minZ, maxZ, topY }
const keys = [];          // { mesh, roomId, collected, x, z }
const doors = [];         // { mesh, roomId, locked, x, z }
let exitPos = null;

function buildSchoolMaze() {
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      grid[r][c] = 1;
    }
  }
  elevatedProps.length = 0;
  keys.length = 0;
  doors.length = 0;

  // Tạo 10 phòng nối thông nhau
  for (let i = 0; i < ROOMS.length; i++) {
    const room = ROOMS[i];
    const br = Math.floor(i / 5) * ROOM_ROWS;
    const bc = (i % 5) * ROOM_COLS;

    // Khoét sàn phòng
    for (let r = br + 1; r < br + ROOM_ROWS - 1; r++) {
      for (let c = bc + 1; c < bc + ROOM_COLS - 1; c++) {
        grid[r][c] = 0;
      }
    }

    // Vật kê cao đặc trưng chủ đề trường học (bàn giáo viên, bục giảng, tủ sách)
    const propConfigs = [
      { dr: 2, dc: 2, w: 1.8, h: 1.15, d: 1.2, color: 0x92400e }, // bàn học
      { dr: 4, dc: 4, w: 2.0, h: 1.35, d: 1.3, color: 0x78350f }, // bục/tủ
    ];
    for (const p of propConfigs) {
      const gr = br + p.dr;
      const gc = bc + p.dc;
      const pos = gridToWorld(gr, gc);
      elevatedProps.push({
        minX: pos.x - p.w / 2,
        maxX: pos.x + p.w / 2,
        minZ: pos.z - p.d / 2,
        maxZ: pos.z + p.d / 2,
        topY: p.h,
        w: p.w,
        h: p.h,
        d: p.d,
        color: p.color,
      });
    }

    // Giấu chìa khóa trong phòng
    if (room.hasKey) {
      const kr = br + 1;
      const kc = bc + ROOM_COLS - 2;
      const kPos = gridToWorld(kr, kc);
      keys.push({ roomId: room.id, collected: false, x: kPos.x, z: kPos.z });
    }

    // Cửa nối sang phòng kế tiếp
    if (i < ROOMS.length - 1) {
      const nextBr = Math.floor((i + 1) / 5) * ROOM_ROWS;
      const nextBc = ((i + 1) % 5) * ROOM_COLS;
      let dr, dc;

      if (Math.floor(i / 5) === Math.floor((i + 1) / 5)) {
        // Cửa ngang
        dr = br + 3;
        dc = bc + ROOM_COLS - 1;
        grid[dr][dc] = 0;
        grid[dr][nextBc] = 0;
      } else {
        // Cửa dọc chuyển hàng 1 -> hàng 2
        dr = br + ROOM_ROWS - 1;
        dc = bc + 3;
        grid[dr][dc] = 0;
        grid[nextBr][dc] = 0;
      }

      const dPos = gridToWorld(dr, dc);
      doors.push({
        roomId: ROOMS[i + 1].id,
        locked: ROOMS[i + 1].locked,
        x: dPos.x,
        z: dPos.z,
      });
    }

    if (room.isExit) {
      exitPos = gridToWorld(br + 3, bc + 3);
    }
  }
}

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

// =====================================================================
// Three.js Game Scene
// =====================================================================
let scene, camera, renderer;
let monsterMesh, milkWaveMesh;
let selectedRoomId = 1;
let gameRunning = false;
let lastTime = performance.now();

const textureLoader = new THREE.TextureLoader();
const hienTex = textureLoader.load("hien.png");
const highupTex = textureLoader.load("highup.png");

const player = {
  x: 0,
  y: 1.65,
  z: 0,
  vy: 0,
  yaw: 0,
  hp: 100,
  keysCount: 0,
  grounded: true,
  baseSpeed: 5.4,
  sprintSpeed: 8.6,
};

// SigMa Hưng chạy nhanh hơn tốc độ đi bộ bình thường của người chơi
const monster = {
  x: 0,
  y: 1.6,
  z: 0,
  speed: 6.15,
  skillTimer: 7.5,
  milkActiveTimer: 0,
  milkTickTimer: 0,
};

const input = {};
let isDragging = false;
let prevX = 0;

// UI refs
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

// Render Menu chọn 10 phòng
function renderRoomMenu() {
  const container = document.getElementById("room-grid");
  container.innerHTML = "";
  ROOMS.forEach((r) => {
    const card = document.createElement("div");
    card.className = `room-card ${r.id === selectedRoomId ? "selected" : ""}`;
    card.innerHTML = `
      <div class="num">PHÒNG ${r.id}</div>
      <div class="title">${r.name}</div>
      <div class="tag">${r.locked ? "🔒 Có khóa" : "🔓 Mở"} ${r.hasKey ? "• 🔑" : ""} ${r.isExit ? "• 🚪 Thoát" : ""}</div>
    `;
    card.addEventListener("click", () => {
      selectedRoomId = r.id;
      renderRoomMenu();
    });
    container.appendChild(card);
  });
}

// Tabs Menu
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-content").forEach((c) => c.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
  });
});

// Preview 3D của SigMa Hưng trong Menu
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
  const dir = new THREE.DirectionalLight(0xffffff, 0.8);
  dir.position.set(3, 5, 4);
  pScene.add(dir);

  // Khối 3D dày theo bề ngang (slab)
  const geo = new THREE.BoxGeometry(1.75, 2.55, 0.85);
  const sideMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
  const faceMat = new THREE.MeshStandardMaterial({ map: hienTex, roughness: 0.45 });
  const slab = new THREE.Mesh(geo, [sideMat, sideMat, sideMat, sideMat, faceMat, faceMat]);
  pScene.add(slab);

  function loopPreview() {
    requestAnimationFrame(loopPreview);
    slab.rotation.y += 0.015;
    pRen.render(pScene, pCam);
  }
  loopPreview();
}

function initGameScene() {
  buildSchoolMaze();

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b101b);
  scene.fog = new THREE.FogExp2(0x0b101b, 0.032);

  camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 160);

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  const container = document.getElementById("game-container");
  container.innerHTML = "";
  container.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(0xffffff, 0.65));
  const light = new THREE.DirectionalLight(0xf8fafc, 0.7);
  light.position.set(20, 40, 20);
  scene.add(light);

  // Sàn trường học
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(COLS * CELL, ROWS * CELL),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 })
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  // Tường
  const wallGeo = new THREE.BoxGeometry(CELL, WALL_H, CELL);
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.8 });
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (grid[r][c] === 1) {
        const w = new THREE.Mesh(wallGeo, wallMat);
        const pos = gridToWorld(r, c);
        w.position.set(pos.x, WALL_H / 2, pos.z);
        scene.add(w);
      }
    }
  }

  // Vật kê cao (bàn / bục / tủ) để đứng né làn sóng sữa
  for (const p of elevatedProps) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(p.w, p.h, p.d),
      new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.7 })
    );
    mesh.position.set((p.minX + p.maxX) / 2, p.h / 2, (p.minZ + p.maxZ) / 2);
    scene.add(mesh);
  }

  // Chìa khóa
  for (const k of keys) {
    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.45),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x854d0e })
    );
    mesh.position.set(k.x, 1.2, k.z);
    scene.add(mesh);
    k.mesh = mesh;
  }

  // Cửa khóa
  for (const d of doors) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(CELL * 0.9, WALL_H * 0.9, CELL * 0.5),
      new THREE.MeshStandardMaterial({
        color: d.locked ? 0xef4444 : 0x22c55e,
        transparent: true,
        opacity: d.locked ? 0.85 : 0.25,
      })
    );
    mesh.position.set(d.x, WALL_H / 2, d.z);
    scene.add(mesh);
    d.mesh = mesh;
  }

  // Cửa thoát ở Phòng 10
  if (exitPos) {
    const exitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 3.4, 0.8),
      new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x065f46 })
    );
    exitMesh.position.set(exitPos.x, 1.7, exitPos.z);
    scene.add(exitMesh);
  }

  // Quái vật 3D SigMa Hưng (hien.png) - khối chữ nhật dày
  const mGeo = new THREE.BoxGeometry(1.85, 3.1, 0.95);
  const mSide = new THREE.MeshStandardMaterial({ color: 0x111827 });
  const mFace = new THREE.MeshStandardMaterial({ map: hienTex });
  monsterMesh = new THREE.Mesh(mGeo, [mSide, mSide, mSide, mSide, mFace, mFace]);
  scene.add(monsterMesh);

  // Làn sóng sữa dâng lên khi dùng Phun Sữa
  milkWaveMesh = new THREE.Mesh(
    new THREE.BoxGeometry(COLS * CELL, 1.0, ROWS * CELL),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
      roughness: 0.2,
    })
  );
  milkWaveMesh.position.set(0, -5, 0);
  scene.add(milkWaveMesh);

  // Đặt vị trí bắt đầu theo phòng đã chọn
  const idx = selectedRoomId - 1;
  const br = Math.floor(idx / 5) * ROOM_ROWS;
  const bc = (idx % 5) * ROOM_COLS;
  const startPos = gridToWorld(br + 3, bc + 1);

  player.x = startPos.x;
  player.z = startPos.z;
  player.y = 1.65;
  player.vy = 0;
  player.hp = 100;
  player.keysCount = 0;

  // Quái vật xuất hiện cách xa người chơi một chút nhưng chạy nhanh hơn
  const mStart = gridToWorld(Math.min(ROWS - 2, br + 5), Math.min(COLS - 2, bc + 5));
  monster.x = mStart.x;
  monster.z = mStart.z;
  monster.y = 1.6;
  monster.skillTimer = 6.5;
  monster.milkActiveTimer = 0;

  keysTotalEl.textContent = keys.filter((k) => k.roomId >= selectedRoomId).length;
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
    if (d.locked && Math.hypot(x - d.x, z - d.z) < 1.55) return true;
  }
  return false;
}

function triggerMilkSkill() {
  // Hiện hộp sữa highup.png phóng to + mờ dần trong đúng 1s
  milkAlert.classList.remove("hidden");
  milkAlert.style.animation = "none";
  void milkAlert.offsetWidth;
  milkAlert.style.animation = "milkPopFade 1s ease-out forwards";
  setTimeout(() => milkAlert.classList.add("hidden"), 1000);

  // Làn sóng sữa kéo dài 5s
  monster.milkActiveTimer = 5.0;
  monster.milkTickTimer = 0;
  showToast("SigMa Hưng PHUN SỮA! Nhảy lên bàn/bục/tủ ngay!");
}

function updateHud() {
  hpEl.textContent = Math.max(0, Math.ceil(player.hp));
  keysEl.textContent = player.keysCount;
  const g = worldToGrid(player.x, player.z);
  const rCol = Math.min(4, Math.max(0, Math.floor(g.c / ROOM_COLS)));
  const rRow = Math.min(1, Math.max(0, Math.floor(g.r / ROOM_ROWS)));
  const room = ROOMS[rRow * 5 + rCol] || ROOMS[0];
  roomNameEl.textContent = room.name;
  roomIndexEl.textContent = room.id;
  milkStatusEl.textContent = monster.milkActiveTimer > 0
    ? `🥛 Sóng sữa: ${monster.milkActiveTimer.toFixed(1)}s (-5 HP/s nếu chạm sàn)`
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

  // Nhảy lên vật kê cao
  const propTop = getPropHeightAt(player.x, player.z);
  const eyeFloor = 1.65 + propTop;
  if (input["Space"] && player.grounded) {
    player.vy = 6.8;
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

  // Nhặt chìa khóa & mở cửa bằng phím F
  for (const k of keys) {
    if (k.collected) continue;
    k.mesh.rotation.y += dt * 2.5;
    if (Math.hypot(player.x - k.x, player.z - k.z) < 2.2) {
      k.collected = true;
      k.mesh.visible = false;
      player.keysCount++;
      showToast(`Đã nhặt chìa khóa của Phòng ${k.roomId}!`);
    }
  }

  for (const d of doors) {
    if (d.locked && player.keysCount > 0 && Math.hypot(player.x - d.x, player.z - d.z) < 2.6) {
      d.locked = false;
      player.keysCount--;
      d.mesh.material.color.setHex(0x22c55e);
      d.mesh.material.opacity = 0.25;
      showToast(`Đã mở khóa cửa Phòng ${d.roomId}!`);
    }
  }

  if (exitPos && Math.hypot(player.x - exitPos.x, player.z - exitPos.z) < 2.5) {
    endGame(true, "Bạn đã vượt qua 10 phòng và thoát khỏi SigMa Hưng!");
    return;
  }

  // Tuyệt chiêu Phun Sữa của SigMa Hưng
  monster.skillTimer -= dt;
  if (monster.skillTimer <= 0 && monster.milkActiveTimer <= 0) {
    triggerMilkSkill();
    monster.skillTimer = 13.0;
  }

  if (monster.milkActiveTimer > 0) {
    monster.milkActiveTimer -= dt;
    milkWaveMesh.position.y = 0.45; // dâng ngập mặt sàn
    monster.milkTickTimer += dt;
    if (monster.milkTickTimer >= 1.0) {
      monster.milkTickTimer -= 1.0;
      const standingOnProp = getPropHeightAt(player.x, player.z) >= 1.0 && player.y >= 2.55;
      if (!standingOnProp) {
        player.hp -= 5;
        showToast("Dính sóng sữa! -5 HP (hãy đứng trên bàn/bục/tủ)");
      }
    }
  } else {
    milkWaveMesh.position.y = -5;
  }

  // SigMa Hưng đuổi theo người chơi (nhanh hơn tốc độ đi bộ mặc định)
  const dxm = player.x - monster.x;
  const dzm = player.z - monster.z;
  const distM = Math.hypot(dxm, dzm) || 1;
  const stepX = (dxm / distM) * monster.speed * dt;
  const stepZ = (dzm / distM) * monster.speed * dt;
  if (!isBlocked(monster.x + stepX, monster.z)) monster.x += stepX;
  if (!isBlocked(monster.x, monster.z + stepZ)) monster.z += stepZ;

  monsterMesh.position.set(monster.x, monster.y, monster.z);
  monsterMesh.lookAt(player.x, monster.y, player.z);

  if (distM < 1.35) {
    endGame(false, "SigMa Hưng đã bắt được bạn!");
    return;
  }
  if (player.hp <= 0) {
    endGame(false, "Bạn đã hết máu vì làn sóng sữa!");
    return;
  }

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
