// =====================================================================
// SIGMA HƯNG - 1 MÀN MÊ CUNG 6 PHÒNG (MAP.GLB MAIN + FALLBACK + MOBILE)
// =====================================================================

const CELL = 4.8;
const WALL_H = 4.2;
const MODEL_DIR = "models/";

// Bật map.glb làm map chính; các món khác vẫn an toàn qua AVAILABLE_GLB
const USE_GLB_MODELS = true;
const AVAILABLE_GLB = new Set(["map.glb"]);

const CUSTOM_MAP_FILE = "map.glb";
const CUSTOM_MAP_SCALE = 1;
let useCustomMap = false;
const mapWallBoxes = [];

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
const doors = [];
let exitPos = null;

const gltfLoader = typeof THREE.GLTFLoader !== "undefined" ? new THREE.GLTFLoader() : null;
const gltfCache = new Map();

function loadGLB(fileName, onReady, fallbackFn) {
  if (!USE_GLB_MODELS || !gltfLoader || !AVAILABLE_GLB.has(fileName)) {
    if (fallbackFn) fallbackFn();
    return;
  }

  if (gltfCache.has(fileName)) {
    onReady(gltfCache.get(fileName).clone(true));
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

function makeFallbackProp(type) {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.72 });
  const darkWood = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.8 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.45, roughness: 0.45 });
  const screenMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  const addPart = (w, h, d, mat, x, y, z, rx = 0, ry = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
    g.add(m);
    return m;
  };

  if (type === "banletan") {
    addPart(2.8, 1.15, 1.15, wood, 0, 0.575, 0);
    addPart(2.86, 0.1, 1.24, darkWood, 0, 1.18, 0);
    addPart(0.9, 0.5, 0.08, metal, -0.5, 1.48, -0.25);
    addPart(0.8, 0.4, 0.04, screenMat, -0.5, 1.48, -0.2);
  } else if (type === "ghecho") {
    addPart(2.2, 0.12, 0.7, metal, 0, 0.55, 0);
    addPart(2.2, 0.5, 0.1, metal, 0, 0.85, -0.3);
    [-0.95, 0.95].forEach((x) => addPart(0.12, 0.55, 0.65, metal, x, 0.275, 0));
  } else if (type === "chaucay") {
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.32, 0.65, 12),
      new THREE.MeshStandardMaterial({ color: 0x9a3412 })
    );
    pot.position.y = 0.325;
    g.add(pot);
    const leaf = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.62, 0),
      new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.8 })
    );
    leaf.position.y = 1.15;
    g.add(leaf);
  } else if (type === "thungrac") {
    const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.28, 0.78, 12), metal);
    bin.position.y = 0.39;
    g.add(bin);
  } else if (type === "banco") {
    addPart(2.2, 0.12, 1.05, wood, 0, 1.08, 0);
    [[-0.98, -0.44], [0.98, -0.44], [-0.98, 0.44], [0.98, 0.44]].forEach(([x, z]) => {
      addPart(0.1, 1.04, 0.1, metal, x, 0.52, z);
    });
  } else if (type === "gheco") {
    addPart(0.75, 0.1, 0.72, darkWood, 0, 0.56, 0);
    addPart(0.75, 0.58, 0.1, darkWood, 0, 0.88, -0.32);
    [[-0.3, -0.28], [0.3, -0.28], [-0.3, 0.28], [0.3, 0.28]].forEach(([x, z]) => {
      addPart(0.08, 0.54, 0.08, metal, x, 0.27, z);
    });
  } else if (type === "banghehs") {
    addPart(1.85, 0.1, 0.8, wood, 0, 0.98, -0.25);
    addPart(1.85, 0.1, 0.65, wood, 0, 0.55, 0.42);
    [[-0.82, -0.25], [0.82, -0.25]].forEach(([x, z]) => addPart(0.1, 0.95, 0.75, metal, x, 0.475, z));
  } else if (type === "banghemaytinh") {
    addPart(2.15, 0.12, 0.95, wood, 0, 1.1, -0.15);
    [[-0.98, -0.52], [0.98, -0.52], [-0.98, 0.22], [0.98, 0.22]].forEach(([x, z]) => {
      addPart(0.1, 1.06, 0.1, metal, x, 0.53, z);
    });
    addPart(0.86, 0.52, 0.07, metal, 0, 1.44, -0.38);
    addPart(0.78, 0.44, 0.03, screenMat, 0, 1.44, -0.34);
    addPart(0.28, 0.54, 0.52, metal, 0.75, 1.42, -0.25);
    addPart(0.68, 0.1, 0.62, darkWood, 0, 0.6, 0.65);
  } else if (type === "dongho") {
    const clk = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 18), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
    clk.rotation.x = Math.PI / 2;
    clk.position.y = 2.6;
    g.add(clk);
  } else if (type === "bangden") {
    addPart(3.4, 1.35, 0.16, new THREE.MeshStandardMaterial({ color: 0x064e3b }), 0, 2.1, 0);
    addPart(3.52, 0.12, 0.26, darkWood, 0, 1.4, 0.06);
  } else if (type === "kesach") {
    addPart(2.3, 2.45, 0.12, darkWood, 0, 1.225, -0.35);
    [0.12, 0.75, 1.38, 2.01, 2.45].forEach((y) => addPart(2.35, 0.09, 0.76, darkWood, 0, y, 0));
    [-1.12, 1.12].forEach((x) => addPart(0.12, 2.45, 0.76, darkWood, x, 1.225, 0));
  } else if (type === "banthuvien") {
    addPart(2.6, 0.14, 1.25, wood, 0, 1.1, 0);
    [[-1.15, -0.5], [1.15, -0.5], [-1.15, 0.5], [1.15, 0.5]].forEach(([x, z]) => {
      addPart(0.14, 1.05, 0.14, darkWood, x, 0.525, z);
    });
  } else if (type === "ghebac") {
    addPart(1.05, 0.12, 0.95, metal, 0, 0.85, 0);
    addPart(1.05, 0.1, 0.95, metal, 0, 0.45, 0.15);
    [[-0.45, -0.38], [0.45, -0.38], [-0.45, 0.38], [0.45, 0.38]].forEach(([x, z]) => {
      addPart(0.09, 0.85, 0.09, metal, x, 0.425, z);
    });
  } else if (type === "den") {
    addPart(1.8, 0.12, 0.55, new THREE.MeshBasicMaterial({ color: 0xe2e8f0 }), 0, WALL_H - 0.15, 0);
  } else if (type === "thunggo") {
    addPart(1.35, 1.22, 1.35, new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.85 }), 0, 0.61, 0);
  } else if (type === "thang") {
    const warn = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.5 });
    [-0.45, 0.45].forEach((x) => {
      addPart(0.08, 1.85, 0.08, warn, x, 0.92, -0.25, 0.18);
      addPart(0.08, 1.85, 0.08, warn, x, 0.92, 0.25, -0.18);
    });
    [0.5, 1.0, 1.5].forEach((y) => addPart(0.95, 0.07, 0.14, warn, 0, y, -0.12));
  } else if (type === "kesat") {
    [0.12, 0.72, 1.32, 1.92, 2.42].forEach((y) => addPart(2.35, 0.08, 0.95, metal, 0, y, 0));
    [[-1.12, -0.42], [1.12, -0.42], [-1.12, 0.42], [1.12, 0.42]].forEach(([x, z]) => {
      addPart(0.09, 2.45, 0.09, metal, x, 1.225, z);
    });
  } else if (type === "xeday") {
    addPart(1.0, 0.1, 0.9, metal, 0, 0.25, 0);
    addPart(0.1, 1.35, 0.1, metal, -0.42, 0.92, -0.35);
    addPart(0.1, 1.35, 0.1, metal, 0.42, 0.92, -0.35);
  } else if (type === "dochuachay") {
    addPart(1.15, 1.3, 0.5, new THREE.MeshStandardMaterial({ color: 0x991b1b }), 0, 1.2, 0);
  } else if (type === "bien") {
    addPart(2.1, 0.65, 0.22, new THREE.MeshBasicMaterial({ color: 0x22c55e }), 0, 2.9, 0);
  } else if (type === "canhbao") {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 1.2, 12), new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xb45309 }));
    b.position.y = 0.6;
    g.add(b);
  } else if (type === "hangrao") {
    addPart(2.2, 0.16, 0.25, new THREE.MeshStandardMaterial({ color: 0xfacc15 }), 0, 0.95, 0);
    [-0.95, 0.95].forEach((x) => addPart(0.14, 1.1, 0.14, metal, x, 0.55, 0));
  } else {
    addPart(1.4, 1.0, 1.0, wood, 0, 0.5, 0);
  }

  return g;
}

function addProp(scene, fileName, type, x, z, { w = 1.6, d = 1.0, rotY = 0, standable = false, standY = 1.15, blockWalk = true }) {
  const holder = new THREE.Group();
  scene.add(holder);

  const applyFallback = () => {
    const fb = makeFallbackProp(type);
    fb.position.set(x, 0, z);
    fb.rotation.y = rotY;
    holder.add(fb);
  };

  loadGLB(
    fileName,
    (model) => {
      fitAndPlace(model, x, z, w, d, rotY);
      holder.add(model);
    },
    applyFallback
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
  for (const room of ROOMS) {
    const br = room.gr * ROOM_R;
    const bc = room.gc * ROOM_C;
    const pA = gridToWorld(br + 2, bc + 2);
    const pB = gridToWorld(br + 5, bc + 2);
    const pC = gridToWorld(br + 5, bc + 5);
    const pD = gridToWorld(br + 2, bc + 6);
    const center = gridToWorld(br + 4, bc + 4);

    addProp(scene, "den.glb", "den", center.x, center.z, { w: 1.8, d: 0.6, blockWalk: false });

    if (room.theme === "lobby") {
      addProp(scene, "banletan.glb", "banletan", pA.x, pA.z, { w: 2.8, d: 1.2, standable: true, standY: 1.22 });
      addProp(scene, "ghecho.glb", "ghecho", pB.x, pB.z, { w: 2.2, d: 0.8, standable: true, standY: 0.72 });
      addProp(scene, "chaucay.glb", "chaucay", pC.x, pC.z, { w: 1.0, d: 1.0 });
      addProp(scene, "thungrac.glb", "thungrac", pD.x, pD.z, { w: 0.7, d: 0.7, blockWalk: false });
      addProp(scene, "dongho.glb", "dongho", center.x, br + 1.2, { w: 0.9, d: 0.25, blockWalk: false });
    } else if (room.theme === "classroom") {
      addProp(scene, "banco.glb", "banco", pA.x, pA.z, { w: 2.2, d: 1.1, standable: true, standY: 1.12 });
      addProp(scene, "gheco.glb", "gheco", pA.x, pA.z + 1.3, { w: 0.8, d: 0.8, blockWalk: false });
      addProp(scene, "banghehs.glb", "banghehs", pB.x, pB.z, { w: 1.9, d: 1.3, standable: true, standY: 1.02 });
      addProp(scene, "banghehs.glb", "banghehs", pC.x, pC.z, { w: 1.9, d: 1.3, standable: true, standY: 1.02 });
      addProp(scene, "bangden.glb", "bangden", center.x, br + 1.2, { w: 3.4, d: 0.25, blockWalk: false });
      addProp(scene, "dongho.glb", "dongho", pD.x, pD.z, { w: 0.8, d: 0.25, blockWalk: false });
      addProp(scene, "thungrac.glb", "thungrac", pC.x + 1.5, pC.z, { w: 0.7, d: 0.7, blockWalk: false });
    } else if (room.theme === "lab") {
      addProp(scene, "banghemaytinh.glb", "banghemaytinh", pA.x, pA.z, { w: 2.2, d: 1.5, standable: true, standY: 1.15 });
      addProp(scene, "banghemaytinh.glb", "banghemaytinh", pB.x, pB.z, { w: 2.2, d: 1.5, standable: true, standY: 1.15 });
      addProp(scene, "banghemaytinh.glb", "banghemaytinh", pC.x, pC.z, { w: 2.2, d: 1.5, standable: true, standY: 1.15 });
      addProp(scene, "ghecho.glb", "ghecho", pD.x, pD.z, { w: 2.0, d: 0.8, standable: true, standY: 0.72 });
      addProp(scene, "thungrac.glb", "thungrac", pA.x + 1.5, pA.z, { w: 0.7, d: 0.7, blockWalk: false });
    } else if (room.theme === "library") {
      addProp(scene, "kesach.glb", "kesach", pA.x, pA.z, { w: 2.4, d: 0.9 });
      addProp(scene, "banthuvien.glb", "banthuvien", pB.x, pB.z, { w: 2.6, d: 1.3, standable: true, standY: 1.15 });
      addProp(scene, "ghebac.glb", "ghebac", pC.x, pC.z, { w: 1.1, d: 1.0, standable: true, standY: 0.88 });
      addProp(scene, "chaucay.glb", "chaucay", pD.x, pD.z, { w: 1.0, d: 1.0 });
      addProp(scene, "thungrac.glb", "thungrac", pB.x + 1.7, pB.z, { w: 0.7, d: 0.7, blockWalk: false });
    } else if (room.theme === "storage") {
      addProp(scene, "kesat.glb", "kesat", pA.x, pA.z, { w: 2.4, d: 1.0 });
      addProp(scene, "thunggo.glb", "thunggo", pB.x, pB.z, { w: 1.4, d: 1.4, standable: true, standY: 1.24 });
      addProp(scene, "thang.glb", "thang", pC.x, pC.z, { w: 1.2, d: 1.2, standable: true, standY: 1.55 });
      addProp(scene, "xeday.glb", "xeday", pD.x, pD.z, { w: 1.2, d: 1.0, blockWalk: false });
      addProp(scene, "dochuachay.glb", "dochuachay", center.x + 1.7, center.z, { w: 1.2, d: 0.6, blockWalk: false });
    } else if (room.theme === "exit") {
      addProp(scene, "bien.glb", "bien", exitPos.x, exitPos.z, { w: 2.2, d: 0.4, blockWalk: false });
      addProp(scene, "canhbao.glb", "canhbao", pA.x, pA.z, { w: 0.8, d: 0.8, blockWalk: false });
      addProp(scene, "hangrao.glb", "hangrao", pB.x, pB.z, { w: 2.2, d: 0.5 });
      addProp(scene, "dochuachay.glb", "dochuachay", pC.x, pC.z, { w: 1.2, d: 0.6, blockWalk: false });
      addProp(scene, "xeday.glb", "xeday", pD.x, pD.z, { w: 1.2, d: 1.0, blockWalk: false });
    }
  }
}

function loadCustomMap(scene, onLoaded, onFail) {
  mapWallBoxes.length = 0;
  useCustomMap = false;

  if (!USE_GLB_MODELS || !gltfLoader || !AVAILABLE_GLB.has(CUSTOM_MAP_FILE)) {
    if (onFail) onFail();
    return;
  }

  gltfLoader.load(
    MODEL_DIR + CUSTOM_MAP_FILE,
    (gltf) => {
      const root = gltf.scene;
      root.scale.setScalar(CUSTOM_MAP_SCALE);

      const box = new THREE.Box3().setFromObject(root);
      if (!box.isEmpty()) {
        root.position.y -= box.min.y;
      }

      root.traverse((child) => {
        if (!child.isMesh) return;
        child.updateWorldMatrix(true, true);
        const name = (child.name || "").toLowerCase();
        const b = new THREE.Box3().setFromObject(child);
        const h = b.max.y - b.min.y;

        if (name.includes("floor") || name.includes("ground") || h < 0.25) return;

        if (name.includes("wall") || h >= 2.2) {
          mapWallBoxes.push({ minX: b.min.x, maxX: b.max.x, minZ: b.min.z, maxZ: b.max.z });
        } else {
          elevatedProps.push({
            minX: b.min.x, maxX: b.max.x,
            minZ: b.min.z, maxZ: b.max.z,
            topY: b.max.y,
          });
        }
      });

      scene.add(root);
      useCustomMap = true;
      if (onLoaded) onLoaded(root);
    },
    undefined,
    () => {
      if (onFail) onFail();
    }
  );
}

function applyDoorVisualState(d) {
  if (!d.pivot) return;
  d.pivot.rotation.y = d.locked ? 0 : Math.PI * 0.52;
}

// =====================================================================
// Scene, Orientation, Mobile Controls & Loop
// =====================================================================
let scene, camera, renderer, monsterMesh, milkWaveMesh;
let gameRunning = false;
let lastTime = performance.now();
let dismissRotateHint = false;

const texLoader = new THREE.TextureLoader();
const hienTex = texLoader.load("hien.png");

const player = {
  x: 0, y: 1.65, z: 0, vy: 0, yaw: 0, pitch: 0,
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

const touchState = {
  moveX: 0,
  moveY: 0,
  sprintToggle: false,
  openPulse: 0,
  joyId: null,
  lookId: null,
  lastLookX: 0,
  lastLookY: 0,
};

const rotateHintEl = document.getElementById("rotate-hint");

function isTouchDevice() {
  return window.matchMedia("(hover: none) and (pointer: coarse)").matches || window.innerWidth <= 900;
}

function isPortrait() {
  return window.innerHeight > window.innerWidth * 1.05;
}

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
  touchState.moveX = 0;
  touchState.moveY = 0;
  touchState.joyId = null;
  touchState.lookId = null;
  touchState.openPulse = 0;
  input["Space"] = false;
  input["KeyF"] = false;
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
    Boolean(target && target.closest("#joy-zone, .mobile-actions, .hud-top, .toast, #rotate-hint"));

  const updateJoystick = (touch) => {
    const rect = joyZone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = touch.clientX - cx;
    let dy = touch.clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    joyKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    touchState.moveX = dx / maxR;
    touchState.moveY = dy / maxR;
  };

  joyZone.addEventListener("touchstart", (e) => {
    if (!gameRunning) return;
    e.preventDefault();
    const t = e.changedTouches[0];
    touchState.joyId = t.identifier;
    updateJoystick(t);
  }, { passive: false });

  joyZone.addEventListener("touchmove", (e) => {
    if (!gameRunning || touchState.joyId === null) return;
    e.preventDefault();
    const t = Array.from(e.changedTouches).find((x) => x.identifier === touchState.joyId);
    if (t) updateJoystick(t);
  }, { passive: false });

  const endJoy = (e) => {
    const ended = Array.from(e.changedTouches).some((x) => x.identifier === touchState.joyId);
    if (!ended) return;
    touchState.joyId = null;
    touchState.moveX = 0;
    touchState.moveY = 0;
    joyKnob.style.transform = "translate(-50%, -50%)";
  };
  joyZone.addEventListener("touchend", endJoy);
  joyZone.addEventListener("touchcancel", endJoy);

  window.addEventListener("touchstart", (e) => {
    if (!gameRunning || touchState.lookId !== null) return;
    for (const t of Array.from(e.changedTouches)) {
      if (t.identifier === touchState.joyId) continue;
      if (isUiControl(t.target)) continue;
      touchState.lookId = t.identifier;
      touchState.lastLookX = t.clientX;
      touchState.lastLookY = t.clientY;
      break;
    }
  }, { passive: true });

  window.addEventListener("touchmove", (e) => {
    if (!gameRunning || touchState.lookId === null) return;
    const t = Array.from(e.changedTouches).find((x) => x.identifier === touchState.lookId);
    if (!t) return;
    const dx = t.clientX - touchState.lastLookX;
    const dy = t.clientY - touchState.lastLookY;
    touchState.lastLookX = t.clientX;
    touchState.lastLookY = t.clientY;

    player.yaw -= dx * 0.008;
    player.pitch = Math.max(-1.05, Math.min(1.05, player.pitch - dy * 0.006));
  }, { passive: true });

  const endLook = (e) => {
    const ended = Array.from(e.changedTouches).some((x) => x.identifier === touchState.lookId);
    if (ended) touchState.lookId = null;
  };
  window.addEventListener("touchend", endLook);
  window.addEventListener("touchcancel", endLook);

  btnSprint?.addEventListener("click", () => {
    touchState.sprintToggle = !touchState.sprintToggle;
    btnSprint.classList.toggle("active", touchState.sprintToggle);
  });

  btnJump?.addEventListener("touchstart", (e) => {
    e.preventDefault();
    input["Space"] = true;
  }, { passive: false });
  btnJump?.addEventListener("touchend", () => { input["Space"] = false; });
  btnJump?.addEventListener("touchcancel", () => { input["Space"] = false; });

  btnOpen?.addEventListener("touchstart", (e) => {
    e.preventDefault();
    touchState.openPulse = 0.35;
    input["KeyF"] = true;
  }, { passive: false });
  btnOpen?.addEventListener("touchend", () => { input["KeyF"] = false; });
}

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
  if (!wrap) return;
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

  camera = new THREE.PerspectiveCamera(75, window.innerWidth / Math.max(1, window.innerHeight), 0.1, 220);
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

  const wallGroup = new THREE.Group();
  scene.add(wallGroup);

  const buildFallbackWallsAndProps = () => {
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
          wallGroup.add(w);
          const trim = new THREE.Mesh(trimGeo, trimMat);
          trim.position.set(pos.x, 0.125, pos.z);
          wallGroup.add(trim);
        }
      }
    }
    populateFurniture6Rooms(scene);
  };

  loadCustomMap(
    scene,
    () => {
      showToast("Đã tải map.glb làm map chính!");
    },
    () => {
      buildFallbackWallsAndProps();
    }
  );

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

  const mGeo = new THREE.BoxGeometry(1.85, 3.1, 0.95);
  const mSide = new THREE.MeshStandardMaterial({ color: 0x111827 });
  const mFace = new THREE.MeshStandardMaterial({ map: hienTex });
  monsterMesh = new THREE.Mesh(mGeo, [mSide, mSide, mSide, mSide, mFace, mFace]);
  scene.add(monsterMesh);

  milkWaveMesh = new THREE.Mesh(
    new THREE.BoxGeometry(COLS * CELL, 1.0, ROWS * CELL),
    new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.72 })
  );
  milkWaveMesh.position.set(0, -5, 0);
  scene.add(milkWaveMesh);

  const sp = gridToWorld(4, 2);
  player.x = sp.x; player.z = sp.z; player.y = 1.65; player.vy = 0; player.pitch = 0;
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
  if (useCustomMap) {
    for (const b of mapWallBoxes) {
      if (x >= b.minX - 0.35 && x <= b.maxX + 0.35 && z >= b.minZ - 0.35 && z <= b.maxZ + 0.35) {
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
  resetMobileInputs();
  syncRotateHint();
  hud.classList.add("hidden");
  endScreen.classList.remove("hidden");
  document.getElementById("end-title").textContent = won ? "Thoát thành công!" : "Bị hạ gục!";
  document.getElementById("end-desc").textContent = msg;
}

function update(dt) {
  if (!gameRunning) return;

  if (touchState.openPulse > 0) {
    touchState.openPulse = Math.max(0, touchState.openPulse - dt);
  }

  if (input["KeyQ"]) player.yaw += 2.2 * dt;
  if (input["KeyE"]) player.yaw -= 2.2 * dt;

  const isSprinting = input["ShiftLeft"] || input["ShiftRight"] || touchState.sprintToggle;
  const speed = isSprinting ? player.sprintSpeed : player.baseSpeed;

  let f = -touchState.moveY;
  let s = touchState.moveX;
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
  camera.rotation.x = player.pitch;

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

  for (const d of doors) {
    if (d.locked && player.keysCount > 0 && Math.hypot(player.x - d.x, player.z - d.z) < 2.9) {
      if (input["KeyF"] || touchState.openPulse > 0 || Math.hypot(player.x - d.x, player.z - d.z) < 1.95) {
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

document.getElementById("btn-play").addEventListener("click", async () => {
  menuScreen.classList.add("hidden");
  endScreen.classList.add("hidden");
  hud.classList.remove("hidden");
  resetMobileInputs();
  initGameScene();
  gameRunning = true;
  lastTime = performance.now();
  if (isTouchDevice()) {
    await requestLandscapeLock();
  }
  syncRotateHint();
});

document.getElementById("btn-try-landscape")?.addEventListener("click", async () => {
  await requestLandscapeLock();
  syncRotateHint();
});

document.getElementById("btn-dismiss-rotate")?.addEventListener("click", () => {
  dismissRotateHint = true;
  syncRotateHint();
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

window.addEventListener("resize", () => {
  syncRotateHint();
  if (!renderer || !camera) return;
  camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

window.addEventListener("orientationchange", () => {
  setTimeout(syncRotateHint, 180);
});

initMonsterPreview();
animate();
initMobileControls();
