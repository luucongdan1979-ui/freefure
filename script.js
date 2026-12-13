// ============================================================================
// 1. KHỞI TẠO RENDERER PBR, ÁNH SÁNG THỰC TẾ & MÔI TRƯỜNG PHẢN CHIẾU
// ============================================================================
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 1800);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
renderer.outputEncoding = THREE.sRGBEncoding;
container.appendChild(renderer.domElement);

function setupSkyAndEnvironment() {
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 512;
    skyCanvas.height = 256;
    const ctx = skyCanvas.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.00, '#143d73');
    grad.addColorStop(0.36, '#5c9ad4');
    grad.addColorStop(0.49, '#dce9f5');
    grad.addColorStop(0.51, '#586552');
    grad.addColorStop(1.00, '#243d1a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    for (let i = 0; i < 22; i++) {
        ctx.beginPath();
        ctx.ellipse((i * 59) % 512, 38 + (i % 6) * 12, 42, 7, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    const envTex = new THREE.CanvasTexture(skyCanvas);
    envTex.mapping = THREE.EquirectangularReflectionMapping;
    scene.environment = envTex;
    scene.background = envTex;
    scene.fog = new THREE.FogExp2(0x9ec2e6, 0.00115);
}
setupSkyAndEnvironment();

const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x365314, 0.85);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.55);
sunLight.position.set(190, 270, 145);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 2048;
sunLight.shadow.mapSize.height = 2048;
sunLight.shadow.camera.near = 20;
sunLight.shadow.camera.far = 900;
const shadowBound = 320;
sunLight.shadow.camera.left = -shadowBound;
sunLight.shadow.camera.right = shadowBound;
sunLight.shadow.camera.top = shadowBound;
sunLight.shadow.camera.bottom = -shadowBound;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

// ============================================================================
// 2. ÂM THANH ĐỘNG CƠ, TIẾNG VA CHẠM & TIẾNG NỔ XE (WEB AUDIO API)
// ============================================================================
class SoundFX {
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

    updateEngine(speedRatio, isBoosting, alive) {
        if (!this.initialized || !this.ctx) return;
        if (!alive) {
            this.gain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.1);
            return;
        }
        const baseFreq = 48 + speedRatio * 150 + (isBoosting ? 48 : 0);
        this.osc1.frequency.setTargetAtTime(baseFreq, this.ctx.currentTime, 0.05);
        this.osc2.frequency.setTargetAtTime(baseFreq * 2.02, this.ctx.currentTime, 0.05);
        this.gain.gain.setTargetAtTime(0.04 + speedRatio * 0.05, this.ctx.currentTime, 0.08);
    }

    playCrash(intensity = 1) {
        if (!this.initialized || !this.ctx) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(140 * intensity, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(35, this.ctx.currentTime + 0.18);
        g.gain.setValueAtTime(Math.min(0.22, 0.1 * intensity), this.ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.18);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.19);
    }

    playExplosion() {
        if (!this.initialized || !this.ctx) return;
        const bufferSize = this.ctx.sampleRate * 0.9;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.25));
        }

        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(420, this.ctx.currentTime);
        filter.frequency.exponentialRampToValueAtTime(60, this.ctx.currentTime + 0.85);

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.45, this.ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.88);

        noise.connect(filter);
        filter.connect(g);
        g.connect(this.ctx.destination);
        noise.start();
    }

    stop() {
        if (this.gain && this.ctx) {
            this.gain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.1);
        }
    }
}
const soundFX = new SoundFX();

// ============================================================================
// 3. VÂN MẶT ĐƯỜNG NHỰA CHI TIẾT, VỆT LỐP & CỎ TỰ NHIÊN
// ============================================================================
function createAsphaltTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const g = c.getContext('2d');

    g.fillStyle = '#252930';
    g.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 22000; i++) {
        const x = Math.random() * 512;
        const y = Math.random() * 512;
        const v = 30 + Math.floor(Math.random() * 34);
        g.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
        g.fillRect(x, y, 2, 2);
    }

    // Vệt cao su bám lốp trên hai làn đua
    g.fillStyle = 'rgba(12, 14, 18, 0.42)';
    g.fillRect(92, 0, 26, 512);
    g.fillRect(148, 0, 26, 512);
    g.fillRect(338, 0, 26, 512);
    g.fillRect(394, 0, 26, 512);

    // Vạch đứt giữa đường
    g.fillStyle = 'rgba(248, 250, 252, 0.35)';
    for (let y = 0; y < 512; y += 64) {
        g.fillRect(253, y, 6, 30);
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
    g.fillStyle = '#335e22';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 16000; i++) {
        const shade = 38 + Math.floor(Math.random() * 48);
        g.fillStyle = `rgb(${Math.floor(shade * 0.62)}, ${shade + 44}, ${Math.floor(shade * 0.42)})`;
        g.fillRect(Math.random() * 512, Math.random() * 512, 2, 4);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(70, 70);
    return tex;
}

// ============================================================================
// 4. HIỆU ỨNG TIA LỬA VA CHẠM & VỤ NỔ XE (FIREBALL + SMOKE + DEBRIS)
// ============================================================================
const particles = [];
const sparkGeo = new THREE.SphereGeometry(0.18, 6, 6);
const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffb703 });
const fireGeo = new THREE.SphereGeometry(0.75, 10, 10);
const debrisGeo = new THREE.BoxGeometry(0.45, 0.18, 0.55);

function spawnSparks(pos, count = 8) {
    for (let i = 0; i < count; i++) {
        const s = new THREE.Mesh(sparkGeo, sparkMat);
        s.position.copy(pos);
        s.position.x += (Math.random() - 0.5) * 1.4;
        s.position.y += 0.45 + Math.random() * 0.6;
        s.position.z += (Math.random() - 0.5) * 1.4;
        s.userData = {
            type: 'spark',
            vel: new THREE.Vector3(
                (Math.random() - 0.5) * 0.85,
                0.2 + Math.random() * 0.45,
                (Math.random() - 0.5) * 0.85
            ),
            life: 16,
            maxLife: 16
        };
        scene.add(s);
        particles.push(s);
    }
}

function spawnCarExplosion(pos, carColorHex = 0x222222) {
    soundFX.playExplosion();

    for (let i = 0; i < 28; i++) {
        const isFire = i < 16;
        const mat = new THREE.MeshBasicMaterial({
            color: isFire ? (i % 2 === 0 ? 0xff4500 : 0xffbe0b) : 0x1f242d,
            transparent: true,
            opacity: 0.92
        });
        const p = new THREE.Mesh(fireGeo, mat);
        p.position.copy(pos);
        p.position.x += (Math.random() - 0.5) * 2.5;
        p.position.y += 0.6 + Math.random() * 1.2;
        p.position.z += (Math.random() - 0.5) * 2.5;
        p.userData = {
            type: 'explosion',
            vel: new THREE.Vector3(
                (Math.random() - 0.5) * 0.7,
                0.25 + Math.random() * 0.65,
                (Math.random() - 0.5) * 0.7
            ),
            grow: isFire ? 0.08 : 0.12,
            life: isFire ? 32 : 55,
            maxLife: isFire ? 32 : 55
        };
        scene.add(p);
        particles.push(p);
    }

    const debrisMat = new THREE.MeshStandardMaterial({ color: carColorHex, metalness: 0.6, roughness: 0.3 });
    for (let i = 0; i < 18; i++) {
        const d = new THREE.Mesh(debrisGeo, debrisMat);
        d.position.copy(pos);
        d.position.y += 0.9;
        d.userData = {
            type: 'debris',
            vel: new THREE.Vector3(
                (Math.random() - 0.5) * 1.1,
                0.45 + Math.random() * 0.75,
                (Math.random() - 0.5) * 1.1
            ),
            rotVel: new THREE.Vector3(Math.random() * 0.3, Math.random() * 0.3, Math.random() * 0.3),
            life: 65,
            maxLife: 65
        };
        scene.add(d);
        particles.push(d);
    }

    spawnSparks(pos, 26);
}

function updateParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        const u = p.userData;
        p.position.add(u.vel);
        u.life--;

        if (u.type === 'spark') {
            u.vel.y -= 0.028;
            p.scale.setScalar(Math.max(0.01, u.life / u.maxLife));
        } else if (u.type === 'explosion') {
            u.vel.multiplyScalar(0.95);
            p.scale.addScalar(u.grow);
            p.material.opacity = Math.max(0, (u.life / u.maxLife) * 0.9);
        } else if (u.type === 'debris') {
            u.vel.y -= 0.032;
            p.rotation.x += u.rotVel.x;
            p.rotation.y += u.rotVel.y;
            p.rotation.z += u.rotVel.z;
            if (p.position.y < 0.2) {
                p.position.y = 0.2;
                u.vel.y *= -0.4;
                u.vel.x *= 0.7;
                u.vel.z *= 0.7;
            }
        }

        if (u.life <= 0) {
            scene.remove(p);
            particles.splice(i, 1);
        }
    }
}

// ============================================================================
// 5. ĐƯỜNG ĐUA CHÂN THỰC TỰ DỰNG (KHÔNG DÙNG map_tk.glb)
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
let circuitGroup = null;

function buildGuardrailSegment(targetGroup, parentPos, angle, dist, offsetX, railMat, postMat, reflectorMat, drawPost) {
    const lowerBeam = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.42, dist + 1.25), railMat);
    lowerBeam.position.copy(parentPos);
    lowerBeam.rotation.y = angle;
    lowerBeam.translateX(offsetX);
    lowerBeam.position.y = 0.58;
    lowerBeam.castShadow = true;
    lowerBeam.receiveShadow = true;
    targetGroup.add(lowerBeam);

    const upperBeam = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, dist + 1.25), railMat);
    upperBeam.position.copy(parentPos);
    upperBeam.rotation.y = angle;
    upperBeam.translateX(offsetX);
    upperBeam.position.y = 1.15;
    upperBeam.castShadow = true;
    targetGroup.add(upperBeam);

    const reflector = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, dist * 0.45), reflectorMat);
    reflector.position.copy(parentPos);
    reflector.rotation.y = angle;
    reflector.translateX(offsetX);
    reflector.position.y = 0.86;
    targetGroup.add(reflector);

    if (drawPost) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.45, 0.28), postMat);
        post.position.copy(parentPos);
        post.rotation.y = angle;
        post.translateX(offsetX + (offsetX > 0 ? 0.25 : -0.25));
        post.position.y = 0.72;
        post.castShadow = true;
        targetGroup.add(post);
    }
}

function addTracksideScenery(targetGroup, midX, midZ, angle, side, index, postSteelMat) {
    const propGroup = new THREE.Group();
    propGroup.position.set(midX, 0, midZ);
    propGroup.rotation.y = angle;

    // Cột đèn chiếu sáng đường đua
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 10.5, 8), postSteelMat);
    pole.position.set(side * (ROAD_WIDTH / 2 + 4.5), 5.25, 0);
    pole.castShadow = true;
    propGroup.add(pole);

    const lampHead = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 0.38, 0.75),
        new THREE.MeshBasicMaterial({ color: 0xfffbeb })
    );
    lampHead.position.set(side * (ROAD_WIDTH / 2 + 3.6), 10.4, 0);
    propGroup.add(lampHead);

    // Biển quảng cáo dọc đường xen kẽ
    if (index % 48 === 0) {
        const boardColors = [0xdc2626, 0x1d4ed8, 0x0f766e, 0xd97706];
        const boardMat = new THREE.MeshStandardMaterial({
            color: boardColors[(index / 48) % boardColors.length],
            roughness: 0.4,
            metalness: 0.2
        });
        const adBoard = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.2, 8.5), boardMat);
        adBoard.position.set(side * (ROAD_WIDTH / 2 + 3.2), 1.3, 0);
        adBoard.castShadow = true;
        propGroup.add(adBoard);
    }

    // Cụm cây xanh nhiều tầng chân thực bên ngoài đường đua
    const treeDist = ROAD_WIDTH / 2 + 13 + ((Math.abs(Math.round(midX + midZ)) % 8) * 1.6);
    const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.56, 3.2, 8),
        new THREE.MeshStandardMaterial({ color: 0x4a2e19, roughness: 0.92 })
    );
    trunk.position.set(side * treeDist, 1.6, 0);
    trunk.castShadow = true;
    propGroup.add(trunk);

    const foliageMat1 = new THREE.MeshStandardMaterial({ color: 0x245926, roughness: 0.85 });
    const foliageMat2 = new THREE.MeshStandardMaterial({ color: 0x2f6e2e, roughness: 0.85 });

    const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.3, 1), foliageMat1);
    c1.position.set(side * treeDist, 4.4, 0);
    c1.scale.set(1.1, 1.25, 1.1);
    c1.castShadow = true;
    propGroup.add(c1);

    const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.65, 1), foliageMat2);
    c2.position.set(side * treeDist + side * 0.9, 5.7, 0.6);
    c2.castShadow = true;
    propGroup.add(c2);

    targetGroup.add(propGroup);
}

function buildDistantHillsAndGrandstands(targetGroup, postSteelMat) {
    // Khán đài chính khu xuất phát
    const standBase = new THREE.Mesh(
        new THREE.BoxGeometry(280, 14, 28),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75, metalness: 0.2 })
    );
    standBase.position.set(0, 7, -214);
    standBase.castShadow = true;
    standBase.receiveShadow = true;
    targetGroup.add(standBase);

    const standRoof = new THREE.Mesh(
        new THREE.BoxGeometry(286, 1.6, 32),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.4 })
    );
    standRoof.position.set(0, 16.5, -212);
    standRoof.rotation.x = 0.12;
    standRoof.castShadow = true;
    targetGroup.add(standRoof);

    // Khán đài phụ phía nam
    const southStand = new THREE.Mesh(
        new THREE.BoxGeometry(220, 11, 20),
        new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.78 })
    );
    southStand.position.set(0, 5.5, 214);
    southStand.castShadow = true;
    targetGroup.add(southStand);

    // Đồi núi bao quanh vùng xa tạo chiều sâu chân thực
    const hillMat = new THREE.MeshStandardMaterial({ color: 0x3b6928, roughness: 0.95 });
    const hillCoords = [
        [-420, -320, 130, 52], [0, -380, 155, 64], [420, -320, 140, 58],
        [-460, 40, 150, 62],  [460, 40, 150, 60],
        [-400, 350, 145, 56], [0, 410, 165, 68],  [400, 350, 135, 54]
    ];
    hillCoords.forEach(([hx, hz, radius, height]) => {
        const hill = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 18), hillMat);
        hill.position.set(hx, height * 0.45 - 1, hz);
        hill.receiveShadow = true;
        targetGroup.add(hill);
    });

    // Cổng xuất phát / về đích
    const gantryPillarGeo = new THREE.BoxGeometry(1.5, 13.5, 1.5);
    [-22, 22].forEach(zPos => {
        const pillar = new THREE.Mesh(gantryPillarGeo, postSteelMat);
        pillar.position.set(-10, 6.75, -170 + zPos);
        pillar.castShadow = true;
        targetGroup.add(pillar);
    });
    const gantryBeam = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 2.4, 46),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.3 })
    );
    gantryBeam.position.set(-10, 13.2, -170);
    gantryBeam.castShadow = true;
    targetGroup.add(gantryBeam);

    const redStripe = new THREE.Mesh(
        new THREE.BoxGeometry(2.5, 0.5, 45.6),
        new THREE.MeshBasicMaterial({ color: 0xe10600 })
    );
    redStripe.position.set(-10, 13.2, -170);
    targetGroup.add(redStripe);
}

function buildCircuit() {
    if (circuitGroup) {
        scene.remove(circuitGroup);
    }
    circuitGroup = new THREE.Group();
    scene.add(circuitGroup);

    // Mặt cỏ nền rộng lớn
    const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(2400, 2400),
        new THREE.MeshStandardMaterial({ map: createGrassTexture(), roughness: 0.94 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    circuitGroup.add(ground);

    // Vùng đường chạy thoát hiểm (run-off asphalt) quanh đường đua
    const runoffBase = new THREE.Mesh(
        new THREE.BoxGeometry(560, 0.14, 400),
        new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 })
    );
    runoffBase.position.set(0, 0.07, 2.5);
    runoffBase.receiveShadow = true;
    circuitGroup.add(runoffBase);

    sampledTrackPoints = trackCurve.getSpacedPoints(420);
    const asphaltMat = new THREE.MeshStandardMaterial({
        map: createAsphaltTexture(),
        roughness: 0.76,
        metalness: 0.14
    });
    const whiteLineMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const railSteelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.24 });
    const postSteelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.35 });
    const reflRedMat = new THREE.MeshBasicMaterial({ color: 0xff2a2a });
    const reflWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const curbRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
    const curbWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });

    for (let i = 0; i < sampledTrackPoints.length - 1; i++) {
        const p1 = sampledTrackPoints[i];
        const p2 = sampledTrackPoints[i + 1];
        const dist = p1.distanceTo(p2);
        const angle = Math.atan2(p2.x - p1.x, p2.z - p1.z);
        const midX = (p1.x + p2.x) / 2;
        const midZ = (p1.z + p2.z) / 2;

        const seg = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH, 0.24, dist + 1.2), asphaltMat);
        seg.position.set(midX, 0.12, midZ);
        seg.rotation.y = angle;
        seg.receiveShadow = true;
        circuitGroup.add(seg);

        const reflMat = (i % 4 < 2) ? reflRedMat : reflWhiteMat;

        [-1, 1].forEach(side => {
            const edgeLine = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.27, dist + 1.1), whiteLineMat);
            edgeLine.position.copy(seg.position);
            edgeLine.rotation.y = angle;
            edgeLine.translateX(side * (ROAD_WIDTH / 2 - 1.4));
            circuitGroup.add(edgeLine);

            const curbMat = (i % 4 < 2) ? curbRedMat : curbWhiteMat;
            const curb = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.34, dist + 1.1), curbMat);
            curb.position.copy(seg.position);
            curb.rotation.y = angle;
            curb.translateX(side * (ROAD_WIDTH / 2 + 0.45));
            curb.receiveShadow = true;
            circuitGroup.add(curb);

            const isPitOpening = (
                side === 1 &&
                midZ < -155 &&
                ((midX > -98 && midX < -68) || (midX > 68 && midX < 98))
            );

            if (!isPitOpening) {
                const guardrailOffset = side * (ROAD_WIDTH / 2 + 1.9);
                buildGuardrailSegment(
                    circuitGroup,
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

            if (i % 24 === 0) {
                addTracksideScenery(circuitGroup, midX, midZ, angle, side, i, postSteelMat);
            }
        });
    }

    // Ô xuất phát
    const gridSlots = [
        [-105, -176], [-105, -164],
        [-86, -176],  [-86, -164],
        [-67, -176],  [-67, -164],
        [-48, -176],  [-48, -164],
        [-29, -176],  [-29, -164]
    ];
    gridSlots.forEach(([gx, gz]) => {
        const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.28, 3.6), whiteLineMat);
        b1.position.set(gx, 0.15, gz);
        circuitGroup.add(b1);
        const b2 = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.28, 0.45), whiteLineMat);
        b2.position.set(gx + 1.2, 0.15, gz - 1.6);
        circuitGroup.add(b2);
    });

    buildDistantHillsAndGrandstands(circuitGroup, postSteelMat);

    // Đường Pit & ô sửa xe
    const pitLane = new THREE.Mesh(
        new THREE.BoxGeometry(195, 0.25, 14),
        new THREE.MeshStandardMaterial({ color: 0x1e222a, roughness: 0.85 })
    );
    pitLane.position.set(0, 0.13, -138);
    pitLane.receiveShadow = true;
    circuitGroup.add(pitLane);

    const pitOuterRail = new THREE.Mesh(new THREE.BoxGeometry(196, 1.1, 0.4), railSteelMat);
    pitOuterRail.position.set(0, 0.65, -130.5);
    pitOuterRail.castShadow = true;
    circuitGroup.add(pitOuterRail);

    const pitInnerRail = new THREE.Mesh(new THREE.BoxGeometry(134, 1.0, 0.4), railSteelMat);
    pitInnerRail.position.set(0, 0.6, -146.5);
    pitInnerRail.castShadow = true;
    circuitGroup.add(pitInnerRail);

    const pitBox = new THREE.Mesh(
        new THREE.BoxGeometry(22, 0.29, 9.5),
        new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    pitBox.position.set(pitStopPos.x, 0.16, pitStopPos.z);
    circuitGroup.add(pitBox);
}

// ============================================================================
// 6. NẠP FILE MÔ HÌNH 3D: XE, NGƯỜI CHƠI (ditmemay.glb) & MŨ ĐỘI MẶT/ĐẦU (rb.glb)
// ============================================================================
const glbTemplates = {
    'bugatti-divo': null,
    'ferrari-f1': null,
    'ferrari-f1-2': null,
    'redbull-f1': null,
    'max-verstappen': null,
    'redbull-hat': null
};

// Điểm bám mũ thẳng lên phần đầu/mặt nhân vật người chơi (có thể chỉnh nhanh nếu cần)
const HAT_ANCHOR = {
    'redbull-hat': {
        size: 0.78,
        heightRatio: 0.86, // bám vào vùng đầu/mặt phía trên thân nhân vật
        offsetX: 0,
        offsetY: -0.06,
        offsetZ: 0.08, // nhích nhẹ ra phía trước để đội sát vùng đầu/mặt
        rotY: 0,
        rotX: 0
    }
};

const pendingCarMounts = [];
const pendingDriverMounts = [];
const pendingHatMounts = [];

function normalizeGLBModel(rawScene, targetSize = 6.8) {
    const model = rawScene.clone(true);

    model.traverse(obj => {
        if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
        }
    });

    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const scaleFactor = targetSize / maxDim;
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

function loadAllGLBModels() {
    if (!THREE.GLTFLoader) return;
    const loader = new THREE.GLTFLoader();

    const modelFiles = {
        'bugatti-divo': 'bugati_divo.glb',
        'ferrari-f1': 'f1kkk.glb',
        'ferrari-f1-2': 'cocancak.glb',
        'redbull-f1': 'redbull.glb',
        'max-verstappen': 'ditmemay.glb',
        'redbull-hat': 'rb.glb'
    };

    Object.entries(modelFiles).forEach(([key, fileName]) => {
        loader.load(
            fileName,
            (gltf) => {
                glbTemplates[key] = gltf.scene;
                flushPendingMounts();
                refreshPreview3D();
            },
            undefined,
            (err) => console.warn(`Chưa tải được ${fileName}:`, err)
        );
    });
}

function flushPendingMounts() {
    for (let i = pendingCarMounts.length - 1; i >= 0; i--) {
        const m = pendingCarMounts[i];
        if (glbTemplates[m.carType]) {
            m.applyLoadedModel(glbTemplates[m.carType]);
            pendingCarMounts.splice(i, 1);
        }
    }
    for (let i = pendingDriverMounts.length - 1; i >= 0; i--) {
        const m = pendingDriverMounts[i];
        if (glbTemplates[m.driverType]) {
            m.applyLoadedModel(glbTemplates[m.driverType]);
            pendingDriverMounts.splice(i, 1);
        }
    }
    for (let i = pendingHatMounts.length - 1; i >= 0; i--) {
        const m = pendingHatMounts[i];
        if (glbTemplates[m.hatType]) {
            m.applyLoadedModel(glbTemplates[m.hatType]);
            pendingHatMounts.splice(i, 1);
        }
    }
}

function createFallbackBody(carType) {
    const group = new THREE.Group();
    if (carType === 'ferrari-f1' || carType === 'ferrari-f1-2' || carType === 'redbull-f1') {
        const isRedBull = (carType === 'redbull-f1');
        const bodyColor = isRedBull ? 0x16224a : (carType === 'ferrari-f1' ? 0xe10600 : 0xb91c1c);
        const wingColor = isRedBull ? 0xdc2626 : 0x151820;

        const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, metalness: 0.55, roughness: 0.22 });
        const wingMat = new THREE.MeshStandardMaterial({ color: wingColor, roughness: 0.45 });

        const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.65, 6.4), bodyMat);
        chassis.position.y = 0.55;
        group.add(chassis);

        const fWing = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 0.9), wingMat);
        fWing.position.set(0, 0.28, 3.1);
        group.add(fWing);

        const rWing = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.75, 0.6), wingMat);
        rWing.position.set(0, 1.15, -2.9);
        group.add(rWing);
        return group;
    }

    const divoBlue = new THREE.MeshStandardMaterial({ color: 0x0b57b8, metalness: 0.65, roughness: 0.2 });
    const darkCarbon = new THREE.MeshStandardMaterial({ color: 0x181b24, metalness: 0.4, roughness: 0.4 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 6.6), divoBlue);
    body.position.y = 0.72;
    body.castShadow = true;
    group.add(body);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.52, 2.8), darkCarbon);
    roof.position.set(0, 1.38, -0.2);
    group.add(roof);

    return group;
}

function createFallbackDriver(driverType) {
    const group = new THREE.Group();
    const suitMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.5 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.6 });

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 1.15, 12), suitMat);
    torso.position.y = 0.65;
    group.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 14), skinMat);
    head.position.y = 1.52;
    group.add(head);

    return group;
}

function createFallbackHat(hatType) {
    const group = new THREE.Group();
    if (hatType === 'redbull-hat') {
        const capMat = new THREE.MeshStandardMaterial({ color: 0x172554, metalness: 0.2, roughness: 0.45 });
        const brimMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), capMat);
        dome.position.y = 0.02;
        group.add(dome);
        const brim = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.05, 0.44), brimMat);
        brim.position.set(0, 0.02, 0.28);
        group.add(brim);
    }
    return group;
}

// Gắn mũ thẳng vào vùng đầu/mặt nhân vật người chơi
function attachHatToFaceOrHead(driverHolder, hatType) {
    const existingHatSlot = driverHolder.getObjectByName('driver-hat-slot');
    if (existingHatSlot) {
        driverHolder.remove(existingHatSlot);
    }

    if (!hatType || hatType === 'none') return;

    const cfg = HAT_ANCHOR[hatType] || {
        size: 0.78,
        heightRatio: 0.86,
        offsetX: 0,
        offsetY: -0.06,
        offsetZ: 0.08,
        rotY: 0,
        rotX: 0
    };

    const hatSlot = new THREE.Group();
    hatSlot.name = 'driver-hat-slot';

    const box = new THREE.Box3().setFromObject(driverHolder);
    const minY = isFinite(box.min.y) ? box.min.y : 0;
    const maxY = isFinite(box.max.y) ? box.max.y : 1.9;
    const center = isFinite(box.getCenter(new THREE.Vector3()).x)
        ? box.getCenter(new THREE.Vector3())
        : new THREE.Vector3(0, 0.95, 0);

    const anchorY = minY + (maxY - minY) * cfg.heightRatio + cfg.offsetY;

    hatSlot.position.set(
        center.x + cfg.offsetX,
        anchorY,
        center.z + cfg.offsetZ
    );
    hatSlot.rotation.y = cfg.rotY;
    hatSlot.rotation.x = cfg.rotX;
    driverHolder.add(hatSlot);

    hatSlot.add(createFallbackHat(hatType));

    const mountHat = {
        hatType,
        applyLoadedModel(rawScene) {
            hatSlot.clear();
            hatSlot.add(normalizeGLBModel(rawScene, cfg.size));
        }
    };

    if (glbTemplates[hatType]) {
        mountHat.applyLoadedModel(glbTemplates[hatType]);
    } else {
        pendingHatMounts.push(mountHat);
    }
}

function createDriverWithHat(driverType, hatType, targetSize = 1.95) {
    const driverRoot = new THREE.Group();
    const bodySlot = new THREE.Group();
    driverRoot.add(bodySlot);

    const fallback = createFallbackDriver(driverType);
    bodySlot.add(fallback);
    attachHatToFaceOrHead(fallback, hatType);

    const mountDriver = {
        driverType,
        applyLoadedModel(rawScene) {
            bodySlot.clear();
            const normalized = normalizeGLBModel(rawScene, targetSize);
            bodySlot.add(normalized);
            attachHatToFaceOrHead(normalized, hatType);
        }
    };

    if (glbTemplates[driverType]) {
        mountDriver.applyLoadedModel(glbTemplates[driverType]);
    } else {
        pendingDriverMounts.push(mountDriver);
    }

    return driverRoot;
}

function createCarContainer(carType, options = {}) {
    const carRoot = new THREE.Group();
    const modelSlot = new THREE.Group();
    carRoot.add(modelSlot);

    modelSlot.add(createFallbackBody(carType));

    if (options.driverType) {
        const cockpitDriver = createDriverWithHat(options.driverType, options.hatType || 'none', 1.2);
        cockpitDriver.position.set(0, 0.78, -0.1);
        carRoot.add(cockpitDriver);
    }

    const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.45, 2.6, 12).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    flame.position.set(0, 0.65, -4.2);
    flame.visible = false;
    carRoot.add(flame);

    scene.add(carRoot);

    const mountObj = {
        carType,
        applyLoadedModel(rawScene) {
            modelSlot.clear();
            modelSlot.add(normalizeGLBModel(rawScene, 6.8));
        }
    };

    if (glbTemplates[carType]) {
        mountObj.applyLoadedModel(glbTemplates[carType]);
    } else {
        pendingCarMounts.push(mountObj);
    }

    return { mesh: carRoot, flame };
}

// ============================================================================
// 6B. XEM TRƯỚC 3D XOAY 360 ĐỘ TRÊN MÀN HÌNH CHÍNH (XE / NGƯỜI / MŨ)
// ============================================================================
const previewContainer = document.getElementById('preview-canvas-container');
const previewTitle = document.getElementById('preview-title');
const previewSummary = document.getElementById('preview-summary');

let activeMainTab = 'car';
let selectedCarType = 'bugatti-divo';
let selectedDriverType = 'max-verstappen';
let selectedHatType = 'redbull-hat';

const carLabels = {
    'bugatti-divo': 'BUGATTI DIVO',
    'ferrari-f1': 'F1 FERARI MINI',
    'ferrari-f1-2': 'FERRARI FORMULA 1 #2',
    'redbull-f1': 'FORMULA 1 REDBULL'
};
const driverLabels = {
    'max-verstappen': 'MAX VERSTAPPEN'
};
const hatLabels = {
    'none': 'KHÔNG ĐỘI MŨ',
    'redbull-hat': 'MŨ REDBULL'
};

let previewScene = null;
let previewCamera = null;
let previewRenderer = null;
let previewSubject = null;
let isDraggingPreview = false;
let prevPointerX = 0;
let prevPointerY = 0;
let previewRotY = 0.55;
let previewRotX = 0.12;

function initPreview3D() {
    if (!previewContainer) return;
    previewScene = new THREE.Scene();
    previewScene.background = new THREE.Color(0x0f172a);
    previewScene.environment = scene.environment;

    const w = Math.max(240, previewContainer.clientWidth || 360);
    const h = Math.max(170, previewContainer.clientHeight || 195);
    previewCamera = new THREE.PerspectiveCamera(45, w / h, 0.1, 100);
    previewCamera.position.set(0, 2.2, 8.5);
    previewCamera.lookAt(0, 0.9, 0);

    previewRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    previewRenderer.setSize(w, h);
    previewRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    previewRenderer.outputEncoding = THREE.sRGBEncoding;
    previewContainer.innerHTML = '';
    previewContainer.appendChild(previewRenderer.domElement);

    const pLight1 = new THREE.DirectionalLight(0xffffff, 1.4);
    pLight1.position.set(5, 8, 6);
    previewScene.add(pLight1);

    const pLight2 = new THREE.AmbientLight(0x93c5fd, 0.7);
    previewScene.add(pLight2);

    const grid = new THREE.GridHelper(10, 10, 0x334155, 0x1e293b);
    grid.position.y = -0.02;
    previewScene.add(grid);

    previewSubject = new THREE.Group();
    previewScene.add(previewSubject);

    previewContainer.addEventListener('pointerdown', (e) => {
        isDraggingPreview = true;
        prevPointerX = e.clientX;
        prevPointerY = e.clientY;
    });

    window.addEventListener('pointerup', () => {
        isDraggingPreview = false;
    });

    window.addEventListener('pointermove', (e) => {
        if (!isDraggingPreview) return;
        const dx = e.clientX - prevPointerX;
        const dy = e.clientY - prevPointerY;
        prevPointerX = e.clientX;
        prevPointerY = e.clientY;
        previewRotY += dx * 0.012;
        previewRotX = Math.max(-0.55, Math.min(0.85, previewRotX + dy * 0.008));
    });

    window.addEventListener('resize', () => {
        if (!previewRenderer || !previewCamera || !previewContainer) return;
        const nw = Math.max(240, previewContainer.clientWidth || 360);
        const nh = Math.max(170, previewContainer.clientHeight || 195);
        previewCamera.aspect = nw / nh;
        previewCamera.updateProjectionMatrix();
        previewRenderer.setSize(nw, nh);
    });

    refreshPreview3D();
    animatePreview3D();
}

function refreshPreview3D() {
    if (!previewSubject) return;
    previewSubject.clear();

    if (previewSummary) {
        previewSummary.textContent = `Xe: ${carLabels[selectedCarType]} | Người chơi: ${driverLabels[selectedDriverType]} | Mũ: ${hatLabels[selectedHatType]}`;
    }

    if (activeMainTab === 'car') {
        if (previewTitle) previewTitle.textContent = carLabels[selectedCarType];
        previewCamera.position.set(0, 2.3, 8.8);
        previewCamera.lookAt(0, 0.85, 0);

        const slot = new THREE.Group();
        slot.add(createFallbackBody(selectedCarType));
        previewSubject.add(slot);

        if (glbTemplates[selectedCarType]) {
            slot.clear();
            slot.add(normalizeGLBModel(glbTemplates[selectedCarType], 6.4));
        }
    } else {
        if (previewTitle) {
            previewTitle.textContent = `${driverLabels[selectedDriverType]} • ${hatLabels[selectedHatType]}`;
        }
        previewCamera.position.set(0, 1.45, 3.5);
        previewCamera.lookAt(0, 1.0, 0);

        const driverModel = createDriverWithHat(selectedDriverType, selectedHatType, 1.95);
        previewSubject.add(driverModel);
    }
}

function animatePreview3D() {
    if (gameRunning) return;
    requestAnimationFrame(animatePreview3D);
    if (previewSubject) {
        if (!isDraggingPreview) {
            previewRotY += 0.006;
        }
        previewSubject.rotation.y = previewRotY;
        previewSubject.rotation.x = previewRotX;
    }
    if (previewRenderer && previewScene && previewCamera) {
        previewRenderer.render(previewScene, previewCamera);
    }
}

loadAllGLBModels();

// ============================================================================
// 7. VẬT LÝ XE, VA CHẠM GIỮA CÁC XE (TÓE LỬA + NỔ XE) & AI 9 BOT
// ============================================================================
const menuScreen = document.getElementById('menu-screen');
const countdownBanner = document.getElementById('countdown-banner');
const topHud = document.getElementById('top-hud');
const speedGauge = document.getElementById('speed-gauge');
const resultScreen = document.getElementById('result-screen');
const startBtn = document.getElementById('start-btn');

const mainTabs = document.querySelectorAll('.main-tab');
const panelCar = document.getElementById('panel-car');
const panelDriver = document.getElementById('panel-driver');
const carOptions = document.querySelectorAll('.car-option');
const driverOptions = document.querySelectorAll('.driver-option');
const hatOptions = document.querySelectorAll('.hat-option');

const posDisplay = document.getElementById('pos-display');
const lapDisplay = document.getElementById('lap-display');
const timeDisplay = document.getElementById('time-display');
const hpBar = document.getElementById('hp-bar');
const hpPct = document.getElementById('hp-pct');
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

let gameRunning = false;
let raceStarted = false;
let raceStartTime = 0;
let cameraMode = 0;
let cameraShake = 0;
const TOTAL_LAPS = 3;
const keys = {};

mainTabs.forEach(tabBtn => {
    tabBtn.addEventListener('click', () => {
        mainTabs.forEach(b => b.classList.remove('active'));
        tabBtn.classList.add('active');
        activeMainTab = tabBtn.dataset.tab;

        if (panelCar) panelCar.classList.toggle('active', activeMainTab === 'car');
        if (panelDriver) panelDriver.classList.toggle('active', activeMainTab === 'driver');
        refreshPreview3D();
    });
});

carOptions.forEach(btn => {
    btn.addEventListener('click', () => {
        carOptions.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        selectedCarType = btn.dataset.car;
        refreshPreview3D();
    });
});

driverOptions.forEach(btn => {
    btn.addEventListener('click', () => {
        driverOptions.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        selectedDriverType = btn.dataset.driver;
        refreshPreview3D();
    });
});

hatOptions.forEach(btn => {
    btn.addEventListener('click', () => {
        hatOptions.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        selectedHatType = btn.dataset.hat;
        refreshPreview3D();
    });
});

initPreview3D();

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
    constructor({ carType = 'bugatti-divo', pos, isPlayer = false, skill = 1, driverType = null, hatType = 'none' }) {
        this.carType = carType;
        this.isPlayer = isPlayer;
        const model = createCarContainer(carType, { driverType, hatType });
        this.mesh = model.mesh;
        this.flame = model.flame;

        this.mesh.position.copy(pos);
        this.angle = Math.PI / 2;
        this.mesh.rotation.y = this.angle;

        this.speed = 0;
        const f1Bonus = this.isFormulaOne() ? 1.07 : 1.0;
        this.baseMaxSpeed = 1.24 * skill * f1Bonus;
        this.lap = 1;
        this.waypoint = 1;
        this.progress = 0;
        this.finished = false;

        this.hp = 100;
        this.exploded = false;
        this.tire = 100;
        this.boost = 0;
        this.isBoosting = false;
        this.boostTimer = 0;
        this.pitTimer = 0;
        this.isBraking = false;
        this.collisionCooldown = 0;
    }

    isFormulaOne() {
        return this.carType === 'ferrari-f1' || this.carType === 'ferrari-f1-2' || this.carType === 'redbull-f1';
    }

    getMainColorHex() {
        if (this.carType === 'redbull-f1') return 0x16224a;
        if (this.isFormulaOne()) return 0xe10600;
        return 0x0284c7;
    }

    explode() {
        if (this.exploded) return;
        this.exploded = true;
        this.speed = 0;
        this.flame.visible = false;

        this.mesh.traverse(obj => {
            if (obj.isMesh && obj.material && !Array.isArray(obj.material) && obj.material.color) {
                obj.material = obj.material.clone();
                obj.material.color.setHex(0x18181b);
            }
        });

        spawnCarExplosion(this.mesh.position, this.getMainColorHex());

        if (this.isPlayer) {
            cameraShake = 1.4;
            setTimeout(() => {
                finishRace(true);
            }, 1400);
        }
    }

    update() {
        if (this.collisionCooldown > 0) this.collisionCooldown--;

        if (this.exploded) {
            if (Math.random() < 0.25) {
                spawnSparks(this.mesh.position, 1);
            }
            return;
        }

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

        this.handleGuardrailCollision();
        this.mesh.rotation.y = this.angle;

        if (Math.abs(this.speed) > 0.15) {
            this.tire = Math.max(0, this.tire - 0.036);
            if (!this.isBoosting && this.boost < 100) {
                this.boost = Math.min(100, this.boost + 0.24);
            }
        }

        if (this.isPlayer) this.checkPitStop();
        this.updateProgress();
    }

    updatePlayer(maxSpeed) {
        this.isBraking = false;
        const accel = this.isFormulaOne() ? 0.031 : 0.026;
        if (keys['ArrowUp'] || keys['KeyW']) {
            this.speed = Math.min(maxSpeed, this.speed + accel);
        } else if (keys['ArrowDown'] || keys['KeyS']) {
            this.isBraking = this.speed > 0.1;
            this.speed = Math.max(-maxSpeed * 0.35, this.speed - 0.045);
        } else {
            this.speed *= 0.975;
            if (Math.abs(this.speed) < 0.005) this.speed = 0;
        }

        if (Math.abs(this.speed) > 0.03) {
            const steerRate = this.isFormulaOne() ? 0.038 : 0.034;
            const steer = steerRate * (this.speed >= 0 ? 1 : -1);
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

        if (pz > -148 && pz < -130.5 && Math.abs(px) < 98) {
            if (pz > -132.2) {
                this.mesh.position.z = -132.2;
                this.speed *= 0.9;
                if (this.isPlayer && Math.abs(this.speed) > 0.25) spawnSparks(this.mesh.position, 4);
            }
            if (pz < -145 && Math.abs(px) < 67) {
                this.mesh.position.z = -145;
                this.speed *= 0.9;
            }
            return;
        }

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
        const maxInnerRadius = ROAD_WIDTH / 2 + 0.25;

        const atPitGate = (pz < -147 && pz > -156 && ((px > -98 && px < -68) || (px > 68 && px < 98)));
        if (atPitGate) return;

        if (distFromCenter > maxInnerRadius) {
            const pushDir = closestPt.clone().sub(this.mesh.position).normalize();
            this.mesh.position.addScaledVector(pushDir, distFromCenter - maxInnerRadius);

            const trackTangentAngle = Math.atan2(nextPt.x - closestPt.x, nextPt.z - closestPt.z);
            let angleDiff = trackTangentAngle - this.angle;
            while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
            while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
            this.angle += angleDiff * 0.22;

            this.speed *= 0.94;
            if (this.isPlayer && Math.abs(this.speed) > 0.3) {
                spawnSparks(this.mesh.position, 4);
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
                this.hp = 100;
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
                    if (this.isPlayer) finishRace(false);
                }
            }
        }
    }
}

function resolveCarCollisions(carList) {
    if (!raceStarted) return;
    const minSeparation = 3.6;

    for (let i = 0; i < carList.length; i++) {
        for (let j = i + 1; j < carList.length; j++) {
            const a = carList[i];
            const b = carList[j];

            const diff = a.mesh.position.clone().sub(b.mesh.position);
            diff.y = 0;
            const dist = diff.length();

            if (dist > 0.001 && dist < minSeparation) {
                const normal = diff.normalize();
                const overlap = minSeparation - dist;

                a.mesh.position.addScaledVector(normal, overlap * 0.52);
                b.mesh.position.addScaledVector(normal, -overlap * 0.52);

                const velA = new THREE.Vector3(Math.sin(a.angle) * a.speed, 0, Math.cos(a.angle) * a.speed);
                const velB = new THREE.Vector3(Math.sin(b.angle) * b.speed, 0, Math.cos(b.angle) * b.speed);
                const relVel = velA.sub(velB).length();

                const impactPoint = a.mesh.position.clone().add(b.mesh.position).multiplyScalar(0.5);
                spawnSparks(impactPoint, relVel > 0.8 ? 16 : 8);

                if (a.collisionCooldown === 0 || b.collisionCooldown === 0) {
                    a.collisionCooldown = 14;
                    b.collisionCooldown = 14;

                    if (a.isPlayer || b.isPlayer) {
                        soundFX.playCrash(Math.min(1.6, 0.7 + relVel));
                        cameraShake = Math.max(cameraShake, Math.min(0.85, relVel * 0.55));
                    }

                    const isMassiveImpact = relVel > 1.38 || ((a.isBoosting || b.isBoosting) && relVel > 1.05);

                    if (isMassiveImpact) {
                        if (!a.exploded) {
                            a.hp = 0;
                            a.explode();
                        }
                        if (!b.exploded) {
                            b.hp = 0;
                            b.explode();
                        }
                    } else {
                        const dmg = Math.round(relVel * 26);
                        if (!a.exploded) {
                            a.hp = Math.max(0, a.hp - dmg);
                            a.speed *= 0.68;
                            if (a.hp <= 0) a.explode();
                        }
                        if (!b.exploded) {
                            b.hp = Math.max(0, b.hp - dmg);
                            b.speed *= 0.68;
                            if (b.hp <= 0) b.explode();
                        }
                    }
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

    player = new Racer({
        carType: selectedCarType,
        pos: new THREE.Vector3(-105, 0, -164),
        isPlayer: true,
        skill: 1.03,
        driverType: selectedDriverType,
        hatType: selectedHatType
    });
    racers.push(player);

    const gridPositions = [
        [-105, -176], [-86, -164], [-86, -176],
        [-67, -164],  [-67, -176], [-48, -164],
        [-48, -176],  [-29, -164], [-29, -176]
    ];
    const botTypes = [
        'redbull-f1', 'ferrari-f1-2', 'bugatti-divo',
        'ferrari-f1', 'redbull-f1',   'ferrari-f1-2',
        'bugatti-divo', 'redbull-f1', 'ferrari-f1'
    ];

    for (let i = 0; i < 9; i++) {
        const [gx, gz] = gridPositions[i];
        racers.push(new Racer({
            carType: botTypes[i],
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

    if (cameraShake > 0.01) {
        camera.position.x += (Math.random() - 0.5) * cameraShake;
        camera.position.y += (Math.random() - 0.5) * cameraShake;
        camera.position.z += (Math.random() - 0.5) * cameraShake;
        cameraShake *= 0.88;
    }

    const lookAtPt = player.mesh.position.clone();
    lookAtPt.y += lookHeight;
    if (cameraMode === 2) {
        lookAtPt.x += Math.sin(player.angle) * 15;
        lookAtPt.z += Math.cos(player.angle) * 15;
    }
    camera.lookAt(lookAtPt);

    const kmh = player.exploded ? 0 : Math.round(Math.abs(player.speed) * 235);
    const gear = kmh === 0 ? 'N' : Math.min(7, Math.floor(kmh / 42) + 1);
    const rpmDeg = Math.min(245, (kmh % 48) * 4.8 + (player.isBoosting ? 50 : 0));

    kmhVal.textContent = kmh;
    gearVal.textContent = gear;
    rpmArc.style.background = `conic-gradient(#ef233c 0deg, #ef233c ${rpmDeg}deg, transparent ${rpmDeg}deg)`;
    indAbs.classList.toggle('active', player.isBraking);

    soundFX.updateEngine(Math.min(1, kmh / 320), player.isBoosting, !player.exploded);

    lapDisplay.innerHTML = `${Math.min(player.lap, TOTAL_LAPS)}<small>/${TOTAL_LAPS}</small>`;
    const sorted = [...racers].sort((a, b) => b.progress - a.progress);
    posDisplay.innerHTML = `${sorted.indexOf(player) + 1}<small>/10</small>`;

    if (raceStarted && !player.exploded) {
        const elapsed = (performance.now() - raceStartTime) / 1000;
        const mins = String(Math.floor(elapsed / 60)).padStart(2, '0');
        const secs = (elapsed % 60).toFixed(1).padStart(4, '0');
        timeDisplay.textContent = `${mins}:${secs}`;
    }

    const hpVal = Math.round(player.hp);
    hpBar.style.width = `${hpVal}%`;
    hpPct.textContent = `${hpVal}%`;
    hpBar.style.background = hpVal > 55 ? '#f97316' : (hpVal > 25 ? '#eab308' : '#ef4444');

    const tireVal = Math.round(player.tire);
    tireBar.style.width = `${tireVal}%`;
    tirePct.textContent = `${tireVal}%`;
    tireBar.style.background = tireVal > 60 ? '#22c55e' : (tireVal > 30 ? '#eab308' : '#ef4444');

    pitAlert.classList.toggle('hidden', (tireVal > 30 && hpVal > 35) || player.exploded);

    const boostVal = Math.round(player.boost);
    boostBar.style.width = `${boostVal}%`;
    boostPct.textContent = `${boostVal}%`;
    boostBar.style.background = boostVal >= 100 ? '#10b981' : '#0ea5e9';
}

function animate() {
    if (!gameRunning) return;
    requestAnimationFrame(animate);
    racers.forEach(r => r.update());
    resolveCarCollisions(racers);
    updateParticles();
    updateTelemetryAndCamera();
    renderer.render(scene, camera);
}

function finishRace(wasDestroyed = false) {
    if (!gameRunning) return;
    gameRunning = false;
    soundFX.stop();

    const sorted = [...racers].sort((a, b) => b.progress - a.progress);
    const rank = sorted.indexOf(player) + 1;

    topHud.classList.add('hidden');
    speedGauge.classList.add('hidden');
    pitAlert.classList.add('hidden');
    resultScreen.classList.remove('hidden');

    if (wasDestroyed) {
        document.getElementById('result-badge').textContent = 'VEHICLE DESTROYED';
        document.getElementById('result-title').textContent = '💥 XE ĐÃ BỊ NỔ TUNG!';
        document.getElementById('result-rank').textContent = 'Va chạm quá mạnh khiến xe phát nổ trên đường đua';
        document.getElementById('result-time').textContent = `Thời gian trụ vững: ${timeDisplay.textContent}`;
    } else {
        document.getElementById('result-badge').textContent = 'RACE FINISHED';
        document.getElementById('result-title').textContent = '🏁 KẾT QUẢ CHẶNG ĐUA';
        document.getElementById('result-rank').textContent = `Vị trí chung cuộc: #${rank} / 10`;
        document.getElementById('result-time').textContent = `Thời gian hoàn thành: ${timeDisplay.textContent}`;
    }
}

startBtn.addEventListener('click', () => {
    soundFX.init();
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
