// =====================================================================
// SIGMA HƯNG - 1 MÀN MÊ CUNG 6 PHÒNG (FULL models/*.glb + TRẠNG THÁI CỬA)
// =====================================================================

const CELL = 4.8;
const WALL_H = 4.2;
const MODEL_DIR = "models/";

const ROOMS = [
  { id: 1, name: "Sảnh Chính",   theme: "lobby",     gr: 0, gc: 0, locked: false, hasKey: true,  isExit: false },
  { id: 2, name: "Phòng Học A",  theme: "classroom", gr: 0, gc: 1, locked: true,  hasKey: true,  isExit: false },
  { id: 3, name: "Phòng Tin 1",  theme: "lab",       gr: 0, gc: 2, locked: false, hasKey: true,  isExit: false },
  { id: 4, name: "Thư Viện",     theme: "library",   gr: 1, gc: 2, locked: true,  hasKey: true,  isExit: false },
  { id: 5, name: "Kho Thiết Bị", theme: "storage",   gr: 1, gc: 1, locked: false, hasKey: false, isExit: false },
  { id: 6, name: "Lối Thoát",    theme: "exit",      gr: 1, gc: 0, locked: true,  hasKey: false, isExit: true  },
];

const ROOM_R = 8;
const ROOM_C = 8;
const ROWS = ROOM_R * 2;
const COLS = ROOM_C * 3;

const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(1));
const elevatedProps = [];
const propColliders = [];
const keys = [];
const doors = []; // { roomId, locked, pivot, x, z, rotY }
let exitPos = null;

const gltfLoader = typeof THREE.GLTFLoader !== "undefined" ? new THREE.GLTFLoader() : null;
const gltfCache = new Map();

function loadGLB(fileName, onReady, fallbackFn) {
  if (!gltfLoader) {
    if (fallbackFn) fallbackFn();
    return;
  }
  if (gltfCache.has(fileName)) {
    const cached = gltfCache.get(fileName);
    if (cached === "FAILED") {
      if (fallbackFn) fallbackFn();
      return;
    }
    onReady(cached.clone(true));
    return;
  }

  gltfLoader.load(
    MODEL_DIR + fileName,
    (gltf) => {
      gltfCache.set(fileName, gltf.scene);
      onReady(gltf.scene.clone(true));
    },
    undefined,
    () => {
      gltfCache.set(fileName, "FAILED");
      if (fallbackFn) fallbackFn();
    }
  );
}

function fitAndPlace(obj, x, z, targetW, targetD, rotY = 0) {
  const box = new THREE.Box3().setFromObject(obj);
  const size = new THREE.Vector3();
  box.getSize(size);
  const sx = size.x > 0.001 ? targetW / size.x : 1;
  const sz = size.z > 0.001 ? targetD / size.z : 1;
  const scale = Math.min(sx, sz);
  obj.scale.multiplyScalar(scale);

  const box2 = new THREE.Box3().setFromObject(obj);
  const center = new THREE.Vector3();
  box2.getCenter(center);

  obj.position.set(x - center.x, -box2.min.y, z - center.z);
  obj.rotation.y = rotY;
}

function addProp(scene, fileName, x, z, { w = 1.6, d = 1.0, rotY = 0, standable = false, standY = 1.15, blockWalk = true, fallback }) {
  const holder = new THREE.Group();
  scene.add(holder);

  loadGLB(
    fileName,
    (model) => {
      fitAndPlace(model, x, z, w, d, rotY);
      holder.add(model);
    },
    () => {
      if (!fallback) return;
      const fb = fallback();
      fb.position.set(x, 0, z);
      fb.rotation.y = rotY;
      holder.add(fb);
    }
  );

  if (standable) {
    elevatedProps.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, topY: standY });
  }
  if (blockWalk) {
    propColliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, blockWalk: true });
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

function buildMaze6Rooms() {
  for (let r = 0; r < ROWS; r++) grid[r].fill(1);
  elevatedProps.length = 0;
  propColliders.length = 0;
  keys.length = 0;
  doors.length = 0;

  for (const room of ROOMS) {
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

  for (let i = 0; i < ROOMS.length - 1; i++) {
    const a = ROOMS[i];
    const b = ROOMS[i + 1];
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
    doors.push({ roomId: b.id, locked: b.locked, x: dp.x, z: dp.z, rotY, pivot: null });
  }
}

function populateFurniture6Rooms(scene) {
  const mkBox = (w, h, d, color) => () => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color }));
    m.position.y = h / 2;
    return m;
  };

  for (const room of ROOMS) {
    const br = room.gr * ROOM_R;
    const bc = room.gc * ROOM_C;
    const pA = gridToWorld(br + 2, bc + 2);
    const pB = gridToWorld(br + 5, bc + 2);
    const pC = gridToWorld(br + 5, bc + 5);
    const pD = gridToWorld(br + 2, bc + 6);
    const center = gridToWorld(br + 4, bc + 4);

    // Đèn trần dùng chung cho mọi phòng
    addProp(scene, "den.glb", center.x, center.z, { w: 1.8, d: 0.6, blockWalk: false });

    if (room.theme === "lobby") {
      addProp(scene, "banletan.glb", pA.x, pA.z, { w: 2.8, d: 1.2, standable: true, standY: 1.25, fallback: mkBox(2.8, 1.2, 1.2, 0x8b5a2b) });
      addProp(scene, "ghecho.glb", pB.x, pB.z, { w: 2.2, d: 0.8, standable: true, standY: 0.75, fallback: mkBox(2.2, 0.7, 0.8, 0x475569) });
      addProp(scene, "chaucay.glb", pC.x, pC.z, { w: 1.0, d: 1.0, fallback: mkBox(1.0, 1.6, 1.0, 0x16a34a) });
      addProp(scene, "thungrac.glb", pD.x, pD.z, { w: 0.7, d: 0.7, blockWalk: false, fallback: mkBox(0.7, 0.8, 0.7, 0x334155) });
      addProp(scene, "dongho.glb", center.x, br + 1.2, { w: 0.9, d: 0.25, blockWalk: false });
    } else if (room.theme === "classroom") {
      addProp(scene, "banco.glb", pA.x, pA.z, { w: 2.2, d: 1.1, standable: true, standY: 1.15, fallback: mkBox(2.2, 1.1, 1.1, 0x92400e) });
      addProp(scene, "gheco.glb", pA.x, pA.z + 1.3, { w: 0.8, d: 0.8, blockWalk: false, fallback: mkBox(0.8, 0.9, 0.8, 0x334155) });
      addProp(scene, "banghehs.glb", pB.x, pB.z, { w: 1.9, d: 1.3, standable: true, standY: 1.05, fallback: mkBox(1.9, 1.0, 1.3, 0xb45309) });
      addProp(scene, "banghehs.glb", pC.x, pC.z, { w: 1.9, d: 1.3, standable: true, standY: 1.05, fallback: mkBox(1.9, 1.0, 1.3, 0xb45309) });
      addProp(scene, "bangden.glb", center.x, br + 1.2, { w: 3.4, d: 0.25, blockWalk: false, fallback: mkBox(3.4, 1.4, 0.25, 0x064e3b) });
      addProp(scene, "dongho.glb", pD.x, pD.z, { w: 0.8, d: 0.25, blockWalk: false });
      addProp(scene, "thungrac.glb", pC.x + 1.6, pC.z, { w: 0.7, d: 0.7, blockWalk: false });
    } else if (room.theme === "lab") {
      addProp(scene, "banghemaytinh.glb", pA.x, pA.z, { w: 2.2, d: 1.5, standable: true, standY: 1.18, fallback: mkBox(2.2, 1.15, 1.5, 0x1e293b) });
      addProp(scene, "banghemaytinh.glb", pB.x, pB.z, { w: 2.2, d: 1.5, standable: true, standY: 1.18, fallback: mkBox(2.2, 1.15, 1.5, 0x1e293b) });
      addProp(scene, "banghemaytinh.glb", pC.x, pC.z, { w: 2.2, d: 1.5, standable: true, standY: 1.18, fallback: mkBox(2.2, 1.15, 1.5, 0x1e293b) });
      addProp(scene, "ghecho.glb", pD.x, pD.z, { w: 2.0, d: 0.8, standable: true, standY: 0.75 });
      addProp(scene, "thungrac.glb", pA.x + 1.6, pA.z, { w: 0.7, d: 0.7, blockWalk: false });
    } else if (room.theme === "library") {
      addProp(scene, "kesach.glb", pA.x, pA.z, { w: 2.4, d: 0.9, fallback: mkBox(2.4, 2.5, 0.9, 0x5c3a21) });
      addProp(scene, "banthuvien.glb", pB.x, pB.z, { w: 2.6, d: 1.3, standable: true, standY: 1.18, fallback: mkBox(2.6, 1.15, 1.3, 0x78350f) });
      addProp(scene, "ghebac.glb", pC.x, pC.z, { w: 1.1, d: 1.0, standable: true, standY: 0.9, fallback: mkBox(1.1, 0.9, 1.0, 0x9ca3af) });
      addProp(scene, "chaucay.glb", pD.x, pD.z, { w: 1.0, d: 1.0 });
      addProp(scene, "thungrac.glb", pB.x + 1.8, pB.z, { w: 0.7, d: 0.7, blockWalk: false });
    } else if (room.theme === "storage") {
      addProp(scene, "kesat.glb", pA.x, pA.z, { w: 2.4, d: 1.0, fallback: mkBox(2.4, 2.4, 1.0, 0x475569) });
      addProp(scene, "thunggo.glb", pB.x, pB.z, { w: 1.4, d: 1.4, standable: true, standY: 1.25, fallback: mkBox(1.4, 1.25, 1.4, 0xa16207) });
      addProp(scene, "thang.glb", pC.x, pC.z, { w: 1.2, d: 1.2, standable: true, standY: 1.65, fallback: mkBox(1.2, 1.65, 1.2, 0xd97706) });
      addProp(scene, "xeday.glb", pD.x, pD.z, { w: 1.2, d: 1.0, blockWalk: false });
      addProp(scene, "dochuachay.glb", center.x + 1.8, center.z, { w: 1.2, d: 0.6, blockWalk: false });
    } else if (room.theme === "exit") {
      addProp(scene, "cuathoat.glb", exitPos.x, exitPos.z, { w: 3.0, d: 0.8, blockWalk: false, fallback: mkBox(3.0, 3.2, 0.8, 0x10b981) });
      addProp(scene, "bien.glb", exitPos.x, exitPos.z + 1.5, { w: 2.2, d: 0.4, blockWalk: false });
      addProp(scene, "canhbao.glb", pA.x, pA.z, { w: 0.8, d: 0.8, blockWalk: false });
      addProp(scene, "hangrao.glb", pB.x, pB.z, { w: 2.2, d: 0.5, fallback: mkBox(2.2, 1.1, 0.5, 0xf59e0b) });
      addProp(scene, "dochuachay.glb", pC.x, pC.z, { w: 1.2, d: 0.6, blockWalk: false });
      addProp(scene, "xeday.glb", pD.x, pD.z, { w: 1.2, d: 1.0, blockWalk: false });
    }
  }
}

function applyDoorVisualState(d) {
  if (!d.pivot) return;
  // Cửa đã mở: xoay mở hẳn 95 độ; cửa chưa mở: đóng kín 0 độ
  d.pivot.rotation.y = d.locked ? 0 : Math.PI * 0.52;
}

// =====================================================================
// Scene & Loop
// =====================================================================
let scene, camera, renderer, monsterMesh, milkWaveMesh;
let gameRunning = false;
let lastTime = performance.now();

const texLoader = new THREE.TextureLoader();
const hienTex = texLoader.load("hien.png");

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
  buildMaze6Rooms();

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b101b);
  scene.fog = new THREE.FogExp2(0x0b101b, 0.026);

  camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 220);
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  const container = document.getElementById("game-container");
  container.innerHTML = "";
  container.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(0xffffff, 0.72));
  const dir = new THREE.DirectionalLight(0xf8fafc, 0.75);
  dir.position.set(30, 50, 30);
  scene.add(dir);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(COLS * CELL, ROWS * CELL),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.82 })
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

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

  populateFurniture6Rooms(scene);

  // Chìa khóa dùng key.glb
  for (const k of keys) {
    const holder = new THREE.Group();
    holder.position.set(k.x, 1.25, k.z);
    scene.add(holder);
    loadGLB(
      "key.glb",
      (model) => {
        model.scale.setScalar(0.6);
        holder.add(model);
      },
      () => {
        const m = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.45),
          new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x854d0e })
        );
        holder.add(m);
      }
    );
    k.holder = holder;
  }

  // Cửa dùng cua.glb: cửa đã mở cho mở hẳn, cửa chưa mở đóng kín
  for (const d of doors) {
    const frame = new THREE.Group();
    frame.position.set(d.x, 0, d.z);
    frame.rotation.y = d.rotY;

    const pivot = new THREE.Group();
    pivot.position.set(-1.3, 0, 0);
    frame.add(pivot);

    loadGLB(
      "cua.glb",
      (model) => {
        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        box.getSize(size);
        const scale = Math.min(2.6 / Math.max(0.01, size.x), 3.3 / Math.max(0.01, size.y));
        model.scale.multiplyScalar(scale);
        const box2 = new THREE.Box3().setFromObject(model);
        model.position.set(1.3 - (box2.min.x + box2.max.x) / 2, -box2.min.y, 0);
        pivot.add(model);
      },
      () => {
        const leaf = new THREE.Mesh(
          new THREE.BoxGeometry(2.6, 3.3, 0.25),
          new THREE.MeshStandardMaterial({ color: d.locked ? 0xef4444 : 0x22c55e })
        );
        leaf.position.set(1.3, 1.65, 0);
        pivot.add(leaf);
      }
    );

    d.pivot = pivot;
    applyDoorVisualState(d);
    scene.add(frame);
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

  const sp = gridToWorld(4, 2);
  player.x = sp.x; player.z = sp.z; player.y = 1.65; player.vy = 0;
  player.hp = 100; player.keysCount = 0;

  const mp = gridToWorld(6, 6);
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
    if (d.locked && Math.hypot(x - d.x, z - d.z) < 1.8) return true;
  }
  for (const p of propColliders) {
    if (!p.blockWalk) continue;
    if (x >= p.minX - 0.35 && x <= p.maxX + 0.35 && z >= p.minZ - 0.35 && z <= p.maxZ + 0.35) return true;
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
  showToast("SigMa Hưng PHUN SỮA! Nhảy lên bàn/tủ/bậc ngay!");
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

  // Nhặt chìa khóa (key.glb)
  for (const k of keys) {
    if (k.collected) continue;
    k.holder.rotation.y += dt * 2.5;
    if (Math.hypot(player.x - k.x, player.z - k.z) < 2.2) {
      k.collected = true;
      k.holder.visible = false;
      player.keysCount++;
      showToast(`Đã nhặt chìa khóa Phòng ${k.roomId}!`);
    }
  }

  // Mở cửa khóa bằng chìa khóa (bấm F hoặc lại gần)
  for (const d of doors) {
    if (d.locked && player.keysCount > 0 && Math.hypot(player.x - d.x, player.z - d.z) < 2.9) {
      if (input["KeyF"] || Math.hypot(player.x - d.x, player.z - d.z) < 1.95) {
        d.locked = false;
        player.keysCount--;
        applyDoorVisualState(d);
        showToast(`Đã mở khóa cửa Phòng ${d.roomId}!`);
      }
    }
  }

  if (exitPos && Math.hypot(player.x - exitPos.x, player.z - exitPos.z) < 2.6) {
    endGame(true, "Bạn đã vượt qua Màn 1 (6 phòng) và thoát khỏi SigMa Hưng!");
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
      const onProp = getPropHeightAt(player.x, player.z) >= 0.75 && player.y >= 2.35;
      if (!onProp) {
        player.hp -= 5;
        showToast("Dính sóng sữa! -5 HP (đứng trên bàn/tủ/bậc để né)");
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

initMonsterPreview();
animate();
