// ============================================================================
// 1. KHỞI TẠO RENDERER PBR, ÁNH SÁNG THỰC TẾ & MÔI TRƯỜNG PHẢN CHIẾU
// ============================================================================
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 1600);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputEncoding = THREE.sRGBEncoding;
container.appendChild(renderer.domElement);

function setupSkyAndEnvironment() {
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 512;
    skyCanvas.height = 256;
    const ctx = skyCanvas.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.00, '#1e4e8c');
    grad.addColorStop(0.38, '#6ba4d9');
    grad.addColorStop(0.49, '#e8eff7');
    grad.addColorStop(0.51, '#6c757d');
    grad.addColorStop(1.00, '#2d4722');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    for (let i = 0; i < 18; i++) {
        ctx.beginPath();
        ctx.ellipse((i * 67) % 512, 45 + (i % 5) * 14, 38, 7, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    const envTex = new THREE.CanvasTexture(skyCanvas);
    envTex.mapping = THREE.EquirectangularReflectionMapping;
    scene.environment = envTex;
    scene.background = envTex;
    scene.fog = new THREE.FogExp2(0x9ec2e6, 0.0014);
}
setupSkyAndEnvironment();

const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x3f6212, 0.75);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.4);
sunLight.position.set(180, 260, 140);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 2048;
sunLight.shadow.mapSize.height = 2048;
sunLight.shadow.camera.near = 20;
sunLight.shadow.camera.far = 850;
const shadowBound = 310;
sunLight.shadow.camera.left = -shadowBound;
sunLight.shadow.camera.right = shadowBound;
sunLight.shadow.camera.top = shadowBound;
sunLight.shadow.camera.bottom = -shadowBound;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

// ============================================================================
// 2. ÂM THANH ĐỘNG CƠ W16 (WEB AUDIO API)
// ============================================================================
class EngineSound {
    constructor() {
        this.ctx = null;
        this.osc1 = null;
        this.osc2 = null;
        this.gain = null;
        this.initialized = false;
    }

    init() {
        if (this.initialized) return;
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();

        this.osc1 = this.ctx.createOscillator();
        this.osc2 = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        this.gain = this.ctx.createGain();

        this.osc1.type = 'sawtooth';
        this.osc2.type = 'triangle';
        this.osc1.frequency.value = 55;
        this.osc2.frequency.value = 110;

        filter.type = 'lowpass';
        filter.frequency.value = 340;

        this.gain.gain.value = 0.05;

        this.osc1.connect(filter);
        this.osc2.connect(filter);
        filter.connect(this.gain);
        this.gain.connect(this.ctx.destination);

        this.osc1.start();
        this.osc2.start();
        this.initialized = true;
    }

    update(speedRatio, isBoosting) {
        if (!this.initialized || !this.ctx) return;
        const baseFreq = 48 + speedRatio * 145 + (isBoosting ? 45 : 0);
        this.osc1.frequency.setTargetAtTime(baseFreq, this.ctx.currentTime, 0.05);
        this.osc2.frequency.setTargetAtTime(baseFreq * 2.02, this.ctx.currentTime, 0.05);
        this.gain.gain.setTargetAtTime(0.04 + speedRatio * 0.05, this.ctx.currentTime, 0.08);
    }

    stop() {
        if (this.gain && this.ctx) {
            this.gain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.1);
        }
    }
}
const engineAudio = new EngineSound();

// ============================================================================
// 3. VÂN MẶT ĐƯỜNG NHỰA & CỎ TỰ NHIÊN
// ============================================================================
function createAsphaltTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const g = c.getContext('2d');

    g.fillStyle = '#2d3138';
    g.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 18000; i++) {
        const x = Math.random() * 512;
        const y = Math.random() * 512;
        const v = 35 + Math.floor(Math.random() * 35);
        g.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
        g.fillRect(x, y, 2, 2);
    }

    g.fillStyle = 'rgba(20, 22, 26, 0.32)';
    g.fillRect(110, 0, 38, 512);
    g.fillRect(364, 0, 38, 512);

    g.fillStyle = 'rgba(255, 255, 255, 0.25)';
    for (let y = 0; y < 512; y += 64) {
        g.fillRect(253, y, 6, 32);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 2);
    return tex;
}

function createGrassTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#3d6b28';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 12000; i++) {
        const shade = 45 + Math.floor(Math.random() * 45);
        g.fillStyle = `rgb(${Math.floor(shade * 0.65)}, ${shade + 42}, ${Math.floor(shade * 0.45)})`;
        g.fillRect(Math.random() * 512, Math.random() * 512, 2, 4);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(60, 60);
    return tex;
}

// ============================================================================
// 4. ĐƯỜNG ĐUA, THANH LAN CAN THÉP CHỐNG VĂNG, KHÁN ĐÀI & PIT LANE
// ============================================================================
const trackPoints = [
    new THREE.Vector3(0, 0, -170),
    new THREE.Vector3(185, 0, -170),
    new THREE.Vector3(255, 0, -90),
    new THREE.Vector3(255, 0, 90),
    new THREE.Vector3(180, 0, 175),
    new THREE.Vector3(0, 0, 175),
    new THREE.Vector3(-180, 0, 175),
    new THREE.Vector3(-255, 0, 90),
    new THREE.Vector3(-255, 0, -90),
    new THREE.Vector3(-185, 0, -170)
];
const trackCurve = new THREE.CatmullRomCurve3(trackPoints, true);
const pitStopPos = new THREE.Vector3(0, 0, -138);
const ROAD_WIDTH = 40;
let sampledTrackPoints = [];

// Hệ thống hạt tia lửa khi xe cọ vào thanh lan can
const sparks = [];
const sparkGeo = new THREE.SphereGeometry(0.16, 6, 6);
const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffaa00 });

function spawnWallSparks(pos) {
    for (let i = 0; i < 4; i++) {
        const s = new THREE.Mesh(sparkGeo, sparkMat);
        s.position.copy(pos);
        s.position.y += 0.5 + Math.random() * 0.5;
        s.userData.vel = new THREE.Vector3(
            (Math.random() - 0.5) * 0.6,
            0.15 + Math.random() * 0.35,
            (Math.random() - 0.5) * 0.6
        );
        s.userData.life = 14;
        scene.add(s);
        sparks.push(s);
    }
}

function updateSparks() {
    for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.position.add(s.userData.vel);
        s.userData.vel.y -= 0.025;
        s.userData.life--;
        s.scale.setScalar(s.userData.life / 14);
        if (s.userData.life <= 0) {
            scene.remove(s);
            sparks.splice(i, 1);
        }
    }
}

function buildGuardrailSegment(parentPos, angle, dist, offsetX, railMat, postMat, reflectorMat, drawPost) {
    // Thanh tôn lượn sóng tầng dưới (chắn bánh xe & thân xe)
    const lowerBeam = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.42, dist + 1.25), railMat);
    lowerBeam.position.copy(parentPos);
    lowerBeam.rotation.y = angle;
    lowerBeam.translateX(offsetX);
    lowerBeam.position.y = 0.58;
    lowerBeam.castShadow = true;
    lowerBeam.receiveShadow = true;
    scene.add(lowerBeam);

    // Thanh lan can thép tầng trên
    const upperBeam = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, dist + 1.25), railMat);
    upperBeam.position.copy(parentPos);
    upperBeam.rotation.y = angle;
    upperBeam.translateX(offsetX);
    upperBeam.position.y = 1.15;
    upperBeam.castShadow = true;
    scene.add(upperBeam);

    // Dải phản quang đỏ/trắng gắn trên thanh lan can
    const reflector = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, dist * 0.45), reflectorMat);
    reflector.position.copy(parentPos);
    reflector.rotation.y = angle;
    reflector.translateX(offsetX);
    reflector.position.y = 0.86;
    scene.add(reflector);

    // Cột trụ thép cắm xuống nền đất
    if (drawPost) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.45, 0.28), postMat);
        post.position.copy(parentPos);
        post.rotation.y = angle;
        post.translateX(offsetX + (offsetX > 0 ? 0.25 : -0.25));
        post.position.y = 0.72;
        post.castShadow = true;
        scene.add(post);
    }
}

function buildCircuit() {
    const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(2000, 2000),
        new THREE.MeshStandardMaterial({ map: createGrassTexture(), roughness: 0.95 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    sampledTrackPoints = trackCurve.getSpacedPoints(400);
    const asphaltMat = new THREE.MeshStandardMaterial({
        map: createAsphaltTexture(),
        roughness: 0.82,
        metalness: 0.08
    });
    const whiteLineMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const railSteelMat = new THREE.MeshStandardMaterial({ color: 0xd8dee9, metalness: 0.82, roughness: 0.25 });
    const postSteelMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.85, roughness: 0.35 });
    const reflRedMat = new THREE.MeshBasicMaterial({ color: 0xff2a2a });
    const reflWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const curbRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });
    const curbWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 });

    for (let i = 0; i < sampledTrackPoints.length - 1; i++) {
        const p1 = sampledTrackPoints[i];
        const p2 = sampledTrackPoints[i + 1];
        const dist = p1.distanceTo(p2);
        const angle = Math.atan2(p2.x - p1.x, p2.z - p1.z);
        const midX = (p1.x + p2.x) / 2;
        const midZ = (p1.z + p2.z) / 2;

        const seg = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH, 0.22, dist + 1.2), asphaltMat);
        seg.position.set(midX, 0.11, midZ);
        seg.rotation.y = angle;
        seg.receiveShadow = true;
        scene.add(seg);

        const reflMat = (i % 4 < 2) ? reflRedMat : reflWhiteMat;

        [-1, 1].forEach(side => {
            // Vạch kẻ biên đường trắng
            const edgeLine = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.25, dist + 1.1), whiteLineMat);
            edgeLine.position.copy(seg.position);
            edgeLine.rotation.y = angle;
            edgeLine.translateX(side * (ROAD_WIDTH / 2 - 1.4));
            scene.add(edgeLine);

            // Gờ giảm tốc đỏ-trắng sát mép đường
            const curbMat = (i % 4 < 2) ? curbRedMat : curbWhiteMat;
            const curb = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.34, dist + 1.1), curbMat);
            curb.position.copy(seg.position);
            curb.rotation.y = angle;
            curb.translateX(side * (ROAD_WIDTH / 2 + 0.4));
            curb.receiveShadow = true;
            scene.add(curb);

            // Kiểm tra cửa mở vào/ra đường Pit ở đoạn thẳng trên cùng (Z < -155)
            // Khi xe chạy theo chiều +X trên đoạn Z = -170, bên phải (+X local của seg) là phía trong đường đua (hướng về Z = -138)
            const isPitOpening = (
                side === 1 &&
                midZ < -155 &&
                ((midX > -98 && midX < -68) || (midX > 68 && midX < 98))
            );

            if (!isPitOpening) {
                const guardrailOffset = side * (ROAD_WIDTH / 2 + 1.8);
                buildGuardrailSegment(
                    seg.position,
                    angle,
                    dist,
                    guardrailOffset,
                    railSteelMat,
                    postSteelMat,
                    reflMat,
                    i % 2 === 0
                );
            }
        });
    }

    // Lưới ô xuất phát
    const gridSlots = [
        [-105, -176], [-105, -164],
        [-86, -176],  [-86, -164],
        [-67, -176],  [-67, -164],
        [-48, -176],  [-48, -164],
        [-29, -176],  [-29, -164]
    ];
    gridSlots.forEach(([gx, gz]) => {
        const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.26, 3.6), whiteLineMat);
        b1.position.set(gx, 0.14, gz);
        scene.add(b1);
        const b2 = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.26, 0.45), whiteLineMat);
        b2.position.set(gx + 1.2, 0.14, gz - 1.6);
        scene.add(b2);
    });

    // Khán đài & Cổng vạch đích
    const grandstand = new THREE.Mesh(
        new THREE.BoxGeometry(270, 24, 26),
        new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7 })
    );
    grandstand.position.set(0, 12, -212);
    grandstand.castShadow = true;
    scene.add(grandstand);

    const gantryPillarGeo = new THREE.BoxGeometry(1.4, 13, 1.4);
    [-22, 22].forEach(zPos => {
        const pillar = new THREE.Mesh(gantryPillarGeo, postSteelMat);
        pillar.position.set(-10, 6.5, -170 + zPos);
        scene.add(pillar);
    });
    const gantryBeam = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 2.2, 46),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6 })
    );
    gantryBeam.position.set(-10, 12.5, -170);
    scene.add(gantryBeam);

    // Đường Pit bên trong đoạn thẳng xuất phát + thanh lan can bao bọc bên ngoài Pit
    const pitLane = new THREE.Mesh(
        new THREE.BoxGeometry(195, 0.23, 14),
        new THREE.MeshStandardMaterial({ color: 0x1e222a, roughness: 0.85 })
    );
    pitLane.position.set(0, 0.12, -138);
    pitLane.receiveShadow = true;
    scene.add(pitLane);

    // Lan can ngoài của đường Pit (chặn không cho xe văng khỏi đường Pit)
    const pitOuterRail = new THREE.Mesh(new THREE.BoxGeometry(196, 1.1, 0.4), railSteelMat);
    pitOuterRail.position.set(0, 0.65, -130.5);
    pitOuterRail.castShadow = true;
    scene.add(pitOuterRail);

    // Dải lan can giữa đường chính và làn Pit (chừa 2 lối vào/ra)
    const pitInnerRail = new THREE.Mesh(new THREE.BoxGeometry(134, 1.0, 0.4), railSteelMat);
    pitInnerRail.position.set(0, 0.6, -146.5);
    pitInnerRail.castShadow = true;
    scene.add(pitInnerRail);

    const pitBox = new THREE.Mesh(
        new THREE.BoxGeometry(22, 0.27, 9.5),
        new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    pitBox.position.set(pitStopPos.x, 0.15, pitStopPos.z);
    scene.add(pitBox);
}

// ============================================================================
// 5. NẠP FILE MÔ HÌNH 3D THẬT: bugati_divo.glb
// ============================================================================
let divoTemplateScene = null;
const pendingCarMounts = [];

function normalizeDivoModel(rawScene, tintHex = null) {
    const model = rawScene.clone(true);

    model.traverse(obj => {
        if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
            if (obj.material) {
                obj.material = obj.material.clone();
                if (tintHex !== null && obj.material.color) {
                    const matName = (obj.material.name || '').toLowerCase();
                    if (matName.includes('body') || matName.includes('paint') || matName.includes('car')) {
                        obj.material.color.setHex(tintHex);
                    }
                }
            }
        }
    });

    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const scaleFactor = 6.8 / maxDim;
    model.scale.multiplyScalar(scaleFactor);

    const scaledBox = new THREE.Box3().setFromObject(model);
    const center = new THREE.Vector3();
    scaledBox.getCenter(center);
    model.position.x -= center.x;
    model.position.z -= center.z;
    model.position.y -= scaledBox.min.y;

    const holder = new THREE.Group();
    holder.add(model);
    return holder;
}

function loadBugattiDivoGLB() {
    if (!THREE.GLTFLoader) return;
    const loader = new THREE.GLTFLoader();

    loader.load(
        'bugati_divo.glb',
        (gltf) => {
            divoTemplateScene = gltf.scene;
            while (pendingCarMounts.length > 0) {
                const mount = pendingCarMounts.shift();
                mount.applyLoadedModel(divoTemplateScene);
            }
        },
        undefined,
        (err) => {
            console.warn('Chưa tải được bugati_divo.glb, đang dùng mô hình dự phòng:', err);
        }
    );
}
loadBugattiDivoGLB();

function createFallbackBody(tintHex) {
    const fallbackGroup = new THREE.Group();
    const paint = new THREE.MeshStandardMaterial({
        color: tintHex,
        metalness: 0.7,
        roughness: 0.18
    });
    const dark = new THREE.MeshStandardMaterial({
        color: 0x151820,
        metalness: 0.4,
        roughness: 0.4
    });

    const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.95, 6.6), paint);
    body.position.y = 0.75;
    body.castShadow = true;
    fallbackGroup.add(body);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.55, 2.7), dark);
    cabin.position.set(0, 1.42, -0.2);
    fallbackGroup.add(cabin);

    return fallbackGroup;
}

function createCarContainer(tintHex) {
    const carRoot = new THREE.Group();
    const modelSlot = new THREE.Group();
    carRoot.add(modelSlot);

    const placeholder = createFallbackBody(tintHex);
    modelSlot.add(placeholder);

    const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.45, 2.6, 12).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    flame.position.set(0, 0.65, -4.2);
    flame.visible = false;
    carRoot.add(flame);

    scene.add(carRoot);

    const mountObj = {
        applyLoadedModel(rawScene) {
            modelSlot.clear();
            const realDivo = normalizeDivoModel(rawScene, tintHex);
            modelSlot.add(realDivo);
        }
    };

    if (divoTemplateScene) {
        mountObj.applyLoadedModel(divoTemplateScene);
    } else {
        pendingCarMounts.push(mountObj);
    }

    return { mesh: carRoot, flame };
}

// ============================================================================
// 6. VẬT LÝ XE, VA CHẠM TRƯỢT LAN CAN (KHÔNG BỊ VĂNG) & AI 9 BOT
// ============================================================================
const menuScreen = document.getElementById('menu-screen');
const countdownBanner = document.getElementById('countdown-banner');
const topHud = document.getElementById('top-hud');
const speedGauge = document.getElementById('speed-gauge');
const resultScreen = document.getElementById('result-screen');
const startBtn = document.getElementById('start-btn');
const carOptions = document.querySelectorAll('.car-option');

const posDisplay = document.getElementById('pos-display');
const lapDisplay = document.getElementById('lap-display');
const timeDisplay = document.getElementById('time-display');
const tireBar = document.getElementById('tire-bar');
const tirePct = document.getElementById('tire-pct');
const boostBar = document.getElementById('boost-bar');
const boostPct = document.getElementById('boost-pct');
const gearVal = document.getElementById('gear-val');
const kmhVal = document.getElementById('kmh-val');
const rpmArc = document.getElementById('rpm-arc');
const indAbs = document.getElementById('ind-abs');
const pitAlert = document.getElementById('pit-alert');
const pitStatus = document.getElementById('pit-status');

let selectedVariant = 'chiron-red';
let gameRunning = false;
let raceStarted = false;
let raceStartTime = 0;
let cameraMode = 0;
const TOTAL_LAPS = 3;
const keys = {};

carOptions.forEach(btn => {
    btn.addEventListener('click', () => {
        carOptions.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        selectedVariant = btn.dataset.car;
    });
});

window.addEventListener('keydown', e => {
    keys[e.code] = true;
    if (e.code === 'KeyC' && gameRunning) {
        cameraMode = (cameraMode + 1) % 3;
    }
});
window.addEventListener('keyup', e => keys[e.code] = false);
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

class Racer {
    constructor({ tintHex = 0x111318, pos, isPlayer = false, skill = 1 }) {
        this.isPlayer = isPlayer;
        const model = createCarContainer(tintHex);
        this.mesh = model.mesh;
        this.flame = model.flame;

        this.mesh.position.copy(pos);
        this.angle = Math.PI / 2;
        this.mesh.rotation.y = this.angle;

        this.speed = 0;
        this.baseMaxSpeed = 1.24 * skill;
        this.lap = 1;
        this.waypoint = 1;
        this.progress = 0;
        this.finished = false;

        this.tire = 100;
        this.boost = 0;
        this.isBoosting = false;
        this.boostTimer = 0;
        this.pitTimer = 0;
        this.isBraking = false;
    }

    update() {
        if (this.finished) return;

        const tireGrip = this.tire < 30 ? 0.62 : (this.tire < 60 ? 0.86 : 1.0);
        let maxSpeed = this.baseMaxSpeed * tireGrip;

        if (this.isBoosting) {
            maxSpeed *= 1.38;
            this.flame.visible = true;
            this.flame.scale.z = 0.85 + Math.random() * 0.45;
            this.boostTimer--;
            if (this.boostTimer <= 0) {
                this.isBoosting = false;
                this.flame.visible = false;
            }
        } else {
            this.flame.visible = false;
        }

        if (!raceStarted) {
            this.speed = 0;
            return;
        }

        if (this.isPlayer) {
            this.updatePlayer(maxSpeed);
        } else {
            this.updateBot(maxSpeed);
        }

        this.mesh.position.x += Math.sin(this.angle) * this.speed;
        this.mesh.position.z += Math.cos(this.angle) * this.speed;

        // Va chạm trượt dọc thanh lan can (giữ xe tuyệt đối không bị văng khỏi đường)
        this.handleGuardrailCollision();
        this.mesh.rotation.y = this.angle;

        if (Math.abs(this.speed) > 0.15) {
            this.tire = Math.max(0, this.tire - 0.038);
            if (!this.isBoosting && this.boost < 100) {
                this.boost = Math.min(100, this.boost + 0.24);
            }
        }

        if (this.isPlayer) this.checkPitStop();
        this.updateProgress();
    }

    updatePlayer(maxSpeed) {
        this.isBraking = false;
        if (keys['ArrowUp'] || keys['KeyW']) {
            this.speed = Math.min(maxSpeed, this.speed + 0.026);
        } else if (keys['ArrowDown'] || keys['KeyS']) {
            this.isBraking = this.speed > 0.1;
            this.speed = Math.max(-maxSpeed * 0.35, this.speed - 0.045);
        } else {
            this.speed *= 0.975;
            if (Math.abs(this.speed) < 0.005) this.speed = 0;
        }

        if (Math.abs(this.speed) > 0.03) {
            const steer = 0.034 * (this.speed >= 0 ? 1 : -1);
            if (keys['ArrowLeft'] || keys['KeyA']) this.angle += steer;
            if (keys['ArrowRight'] || keys['KeyD']) this.angle -= steer;
        }

        if (keys['Space'] && this.boost >= 100 && !this.isBoosting) {
            this.isBoosting = true;
            this.boost = 0;
            this.boostTimer = 95;
        }
    }

    updateBot(maxSpeed) {
        if (this.tire < 25) this.tire = 88;
        if (this.boost >= 100 && !this.isBoosting) {
            this.isBoosting = true;
            this.boost = 0;
            this.boostTimer = 75;
        }

        const target = trackPoints[this.waypoint];
        const targetAngle = Math.atan2(target.x - this.mesh.position.x, target.z - this.mesh.position.z);
        let diff = targetAngle - this.angle;
        while (diff < -Math.PI) diff += Math.PI * 2;
        while (diff > Math.PI) diff -= Math.PI * 2;
        this.angle += diff * 0.068;

        this.speed = Math.min(maxSpeed, this.speed + 0.025);
    }

    handleGuardrailCollision() {
        const px = this.mesh.position.x;
        const pz = this.mesh.position.z;

        // 1. Nếu xe đang ở trong khu vực đường Pit (Z từ -147 đến -131, X từ -98 đến 98)
        if (pz > -148 && pz < -130.5 && Math.abs(px) < 98) {
            // Chặn lan can ngoài của Pit (Z = -132)
            if (pz > -132.2) {
                this.mesh.position.z = -132.2;
                this.speed *= 0.9;
                if (this.isPlayer && Math.abs(this.speed) > 0.25) spawnWallSparks(this.mesh.position);
            }
            // Chặn lan can ngăn cách giữa Pit và đường chính (đoạn X từ -67 đến 67)
            if (pz < -145 && Math.abs(px) < 67) {
                this.mesh.position.z = -145;
                this.speed *= 0.9;
            }
            return;
        }

        // 2. Tìm đoạn đường gần nhất để giữ xe trong lòng 2 thanh lan can
        let closestIdx = 0;
        let minDistSq = Infinity;
        for (let i = 0; i < sampledTrackPoints.length - 1; i++) {
            const d = this.mesh.position.distanceToSquared(sampledTrackPoints[i]);
            if (d < minDistSq) {
                minDistSq = d;
                closestIdx = i;
            }
        }

        const closestPt = sampledTrackPoints[closestIdx];
        const nextPt = sampledTrackPoints[(closestIdx + 1) % (sampledTrackPoints.length - 1)];
        const distFromCenter = Math.sqrt(minDistSq);

        // Khoảng cách từ tim đường tới mặt trong thanh lan can (ROAD_WIDTH/2 + 1.8 - nửa chiều rộng xe)
        const maxInnerRadius = ROAD_WIDTH / 2 + 0.25;

        // Cho phép lách qua 2 cửa mở vào/ra Pit
        const atPitGate = (pz < -147 && pz > -156 && ((px > -98 && px < -68) || (px > 68 && px < 98)));
        if (atPitGate) return;

        if (distFromCenter > maxInnerRadius) {
            // Đẩy nhẹ xe áp sát mặt trong thanh lan can, không cho xuyên qua hoặc văng ra ngoài
            const pushDir = closestPt.clone().sub(this.mesh.position).normalize();
            this.mesh.position.addScaledVector(pushDir, distFromCenter - maxInnerRadius);

            // Nắn hướng mũi xe trượt mượt dọc theo chiều thanh lan can
            const trackTangentAngle = Math.atan2(nextPt.x - closestPt.x, nextPt.z - closestPt.z);
            let angleDiff = trackTangentAngle - this.angle;
            while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
            while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
            this.angle += angleDiff * 0.22;

            // Giảm nhẹ tốc độ do ma sát cọ lan can & bắn tia lửa
            this.speed *= 0.94;
            if (this.isPlayer && Math.abs(this.speed) > 0.3) {
                spawnWallSparks(this.mesh.position);
            }
        }
    }

    checkPitStop() {
        const dist = this.mesh.position.distanceTo(pitStopPos);
        if (dist < 11.5 && Math.abs(this.speed) < 0.35) {
            this.speed = 0;
            this.pitTimer++;
            pitStatus.classList.remove('hidden');
            if (this.pitTimer >= 80) {
                this.tire = 100;
                this.pitTimer = 0;
                pitStatus.classList.add('hidden');
            }
        } else {
            this.pitTimer = 0;
            pitStatus.classList.add('hidden');
        }
    }

    updateProgress() {
        const target = trackPoints[this.waypoint];
        if (this.mesh.position.distanceTo(target) < 38) {
            this.waypoint = (this.waypoint + 1) % trackPoints.length;
            this.progress++;
            if (this.waypoint === 1 && this.progress > 5) {
                this.lap++;
                if (this.lap > TOTAL_LAPS) {
                    this.finished = true;
                    if (this.isPlayer) finishRace();
                }
            }
        }
    }
}

let racers = [];
let player;

function initRace() {
    buildCircuit();
    racers = [];

    const playerTint = (selectedVariant === 'chiron-red') ? 0x16181f : 0x0b57b8;
    player = new Racer({
        tintHex: playerTint,
        pos: new THREE.Vector3(-105, 0, -164),
        isPlayer: true,
        skill: 1.03
    });
    racers.push(player);

    const gridPositions = [
        [-105, -176], [-86, -164], [-86, -176],
        [-67, -164],  [-67, -176], [-48, -164],
        [-48, -176],  [-29, -164], [-29, -176]
    ];
    const botTints = [0x2563eb, 0xdc2626, 0xeab308, 0x10b981, 0x8b5cf6, 0xf97316, 0x06b6d4, 0xec4899, 0x64748b];

    for (let i = 0; i < 9; i++) {
        const [gx, gz] = gridPositions[i];
        racers.push(new Racer({
            tintHex: botTints[i],
            pos: new THREE.Vector3(gx, 0, gz),
            isPlayer: false,
            skill: 0.90 + i * 0.012
        }));
    }
}

function updateTelemetryAndCamera() {
    let offset;
    let lookHeight = 1.4;
    if (cameraMode === 0) {
        offset = new THREE.Vector3(0, 3.6, -8.8);
    } else if (cameraMode === 1) {
        offset = new THREE.Vector3(0, 6.5, -14.5);
    } else {
        offset = new THREE.Vector3(0, 1.55, 0.9);
        lookHeight = 1.25;
    }

    offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), player.angle);
    const targetCam = player.mesh.position.clone().add(offset);
    camera.position.lerp(targetCam, cameraMode === 2 ? 0.5 : 0.16);

    const lookAtPt = player.mesh.position.clone();
    lookAtPt.y += lookHeight;
    if (cameraMode === 2) {
        lookAtPt.x += Math.sin(player.angle) * 15;
        lookAtPt.z += Math.cos(player.angle) * 15;
    }
    camera.lookAt(lookAtPt);

    const kmh = Math.round(Math.abs(player.speed) * 235);
    const gear = kmh === 0 ? 'N' : Math.min(7, Math.floor(kmh / 42) + 1);
    const rpmDeg = Math.min(245, (kmh % 48) * 4.8 + (player.isBoosting ? 50 : 0));

    kmhVal.textContent = kmh;
    gearVal.textContent = gear;
    rpmArc.style.background = `conic-gradient(#ef233c 0deg, #ef233c ${rpmDeg}deg, transparent ${rpmDeg}deg)`;
    indAbs.classList.toggle('active', player.isBraking);

    engineAudio.update(Math.min(1, kmh / 320), player.isBoosting);

    lapDisplay.innerHTML = `${Math.min(player.lap, TOTAL_LAPS)}<small>/${TOTAL_LAPS}</small>`;
    const sorted = [...racers].sort((a, b) => b.progress - a.progress);
    posDisplay.innerHTML = `${sorted.indexOf(player) + 1}<small>/10</small>`;

    if (raceStarted) {
        const elapsed = (performance.now() - raceStartTime) / 1000;
        const mins = String(Math.floor(elapsed / 60)).padStart(2, '0');
        const secs = (elapsed % 60).toFixed(1).padStart(4, '0');
        timeDisplay.textContent = `${mins}:${secs}`;
    }

    const tireVal = Math.round(player.tire);
    tireBar.style.width = `${tireVal}%`;
    tirePct.textContent = `${tireVal}%`;
    tireBar.style.background = tireVal > 60 ? '#22c55e' : (tireVal > 30 ? '#eab308' : '#ef4444');
    pitAlert.classList.toggle('hidden', tireVal > 30);

    const boostVal = Math.round(player.boost);
    boostBar.style.width = `${boostVal}%`;
    boostPct.textContent = `${boostVal}%`;
    boostBar.style.background = boostVal >= 100 ? '#10b981' : '#0ea5e9';
}

function animate() {
    if (!gameRunning) return;
    requestAnimationFrame(animate);
    racers.forEach(r => r.update());
    updateSparks();
    updateTelemetryAndCamera();
    renderer.render(scene, camera);
}

function finishRace() {
    gameRunning = false;
    engineAudio.stop();
    const sorted = [...racers].sort((a, b) => b.progress - a.progress);
    const rank = sorted.indexOf(player) + 1;

    topHud.classList.add('hidden');
    speedGauge.classList.add('hidden');
    pitAlert.classList.add('hidden');
    resultScreen.classList.remove('hidden');
    document.getElementById('result-rank').textContent = `Vị trí chung cuộc: #${rank} / 10`;
    document.getElementById('result-time').textContent = `Thời gian hoàn thành: ${timeDisplay.textContent}`;
}

startBtn.addEventListener('click', () => {
    engineAudio.init();
    menuScreen.classList.add('hidden');
    topHud.classList.remove('hidden');
    speedGauge.classList.remove('hidden');
    countdownBanner.classList.remove('hidden');
    raceStarted = false;

    initRace();
    gameRunning = true;
    animate();

    setTimeout(() => {
        countdownBanner.textContent = 'GO!';
        raceStarted = true;
        raceStartTime = performance.now();
        setTimeout(() => countdownBanner.classList.add('hidden'), 700);
    }, 1500);
});
