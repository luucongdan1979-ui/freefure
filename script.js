const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x88b4d8);
scene.fog = new THREE.Fog(0x88b4d8, 170, 720);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
container.appendChild(renderer.domElement);

// Hệ thống ánh sáng đa lớp cho thân xe bóng/nhám
scene.add(new THREE.AmbientLight(0xdce8f5, 0.65));

const sunLight = new THREE.DirectionalLight(0xfff8eb, 1.05);
sunLight.position.set(130, 220, 110);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 2048;
sunLight.shadow.mapSize.height = 2048;
scene.add(sunLight);

const rimLight = new THREE.DirectionalLight(0x80c8ff, 0.45);
rimLight.position.set(-140, 90, -130);
scene.add(rimLight);

// UI elements
const menuScreen = document.getElementById('menu-screen');
const getReadyBanner = document.getElementById('get-ready');
const topHud = document.getElementById('top-hud');
const speedGauge = document.getElementById('speed-gauge');
const resultScreen = document.getElementById('result-screen');
const startBtn = document.getElementById('start-btn');
const carOptions = document.querySelectorAll('.car-option');

const carNameDisplay = document.getElementById('car-name-display');
const lapDisplay = document.getElementById('lap-display');
const posDisplay = document.getElementById('pos-display');
const tireBar = document.getElementById('tire-bar');
const boostBar = document.getElementById('boost-bar');
const gearVal = document.getElementById('gear-val');
const kmhVal = document.getElementById('kmh-val');
const rpmArc = document.getElementById('rpm-arc');
const pitAlert = document.getElementById('pit-alert');
const pitStatus = document.getElementById('pit-status');

let selectedCarType = 'chiron';
let gameRunning = false;
let raceStarted = false;
const TOTAL_LAPS = 3;
const keys = {};

carOptions.forEach(btn => {
    btn.addEventListener('click', () => {
        carOptions.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        selectedCarType = btn.dataset.car;
    });
});

window.addEventListener('keydown', e => keys[e.code] = true);
window.addEventListener('keyup', e => keys[e.code] = false);
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

const trackPoints = [
    new THREE.Vector3(0, 0, -160),
    new THREE.Vector3(170, 0, -160),
    new THREE.Vector3(230, 0, -85),
    new THREE.Vector3(230, 0, 85),
    new THREE.Vector3(160, 0, 160),
    new THREE.Vector3(0, 0, 160),
    new THREE.Vector3(-160, 0, 160),
    new THREE.Vector3(-230, 0, 85),
    new THREE.Vector3(-230, 0, -85),
    new THREE.Vector3(-170, 0, -160)
];
const trackCurve = new THREE.CatmullRomCurve3(trackPoints, true);
const pitStopPos = new THREE.Vector3(0, 0, -130);

function buildTrack() {
    const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(1700, 1700),
        new THREE.MeshLambertMaterial({ color: 0x3f6f2b })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const points = trackCurve.getPoints(280);
    const roadWidth = 36;
    const roadMat = new THREE.MeshPhongMaterial({ color: 0x363940, shininess: 18 });
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    for (let i = 0; i < points.length; i++) {
        const p1 = points[i];
        const p2 = points[(i + 1) % points.length];
        const dist = p1.distanceTo(p2);
        const angle = Math.atan2(p2.x - p1.x, p2.z - p1.z);

        const seg = new THREE.Mesh(new THREE.BoxGeometry(roadWidth, 0.2, dist + 1.4), roadMat);
        seg.position.set((p1.x + p2.x) / 2, 0.1, (p1.z + p2.z) / 2);
        seg.rotation.y = angle;
        seg.receiveShadow = true;
        scene.add(seg);

        [-1, 1].forEach(side => {
            const line = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.24, dist + 1.2), whiteMat);
            line.position.copy(seg.position);
            line.rotation.y = angle;
            line.translateX(side * (roadWidth / 2 - 1.2));
            scene.add(line);
        });

        // Gờ giảm tốc đỏ-trắng ở khúc cua
        if (i % 4 === 0) {
            const curbMat = new THREE.MeshLambertMaterial({ color: (i % 8 === 0) ? 0xd91e18 : 0xf5f5f5 });
            [-1, 1].forEach(side => {
                const curb = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.32, dist * 1.6), curbMat);
                curb.position.copy(seg.position);
                curb.rotation.y = angle;
                curb.translateX(side * (roadWidth / 2 + 0.3));
                scene.add(curb);
            });
        }
    }

    // Ô xuất phát chữ L trắng
    const gridSlots = [
        [-95, -165], [-95, -155],
        [-78, -165], [-78, -155],
        [-61, -165], [-61, -155],
        [-44, -165], [-44, -155],
        [-27, -165], [-27, -155]
    ];
    gridSlots.forEach(([gx, gz]) => {
        const bar1 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.25, 3.2), whiteMat);
        bar1.position.set(gx, 0.13, gz);
        scene.add(bar1);

        const bar2 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.25, 0.4), whiteMat);
        bar2.position.set(gx + 1.1, 0.13, gz - 1.4);
        scene.add(bar2);
    });

    // Tường chắn & khán đài
    const wall = new THREE.Mesh(
        new THREE.BoxGeometry(270, 4.5, 2),
        new THREE.MeshLambertMaterial({ color: 0xd8dce0 })
    );
    wall.position.set(0, 2.25, -181);
    scene.add(wall);

    const stand = new THREE.Mesh(
        new THREE.BoxGeometry(250, 21, 24),
        new THREE.MeshLambertMaterial({ color: 0x5c6270 })
    );
    stand.position.set(0, 10.5, -198);
    scene.add(stand);

    // Đường Pit bên trong đoạn thẳng xuất phát
    const pitMat = new THREE.MeshLambertMaterial({ color: 0x24272e });
    const pitLane = new THREE.Mesh(new THREE.BoxGeometry(150, 0.22, 12), pitMat);
    pitLane.position.set(0, 0.11, -130);
    scene.add(pitLane);

    const pitBoxMesh = new THREE.Mesh(
        new THREE.BoxGeometry(20, 0.26, 9),
        new THREE.MeshBasicMaterial({ color: 0xffd500 })
    );
    pitBoxMesh.position.set(pitStopPos.x, 0.14, pitStopPos.z);
    scene.add(pitBoxMesh);
}

// Dựng mô hình Bugatti Chiron chi tiết (móng ngựa crom, đường cong C-line, đèn LED ngang, cánh gió chủ động, la-zăng)
function createBugattiChironMesh(primaryColor = 0x0b4fa2, secondaryColor = 0x0e131f) {
    const group = new THREE.Group();

    const paintMat = new THREE.MeshPhongMaterial({
        color: primaryColor,
        shininess: 140,
        specular: 0x99ccff
    });
    const carbonMat = new THREE.MeshPhongMaterial({
        color: secondaryColor,
        shininess: 70,
        specular: 0x444444
    });
    const chromeMat = new THREE.MeshPhongMaterial({
        color: 0xd8dee9,
        shininess: 180,
        specular: 0xffffff
    });
    const glassMat = new THREE.MeshPhongMaterial({
        color: 0x162230,
        shininess: 150,
        specular: 0xaad8ff
    });
    const ledRedMat = new THREE.MeshBasicMaterial({ color: 0xff1919 });
    const ledWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf2f7ff });
    const tireMat = new THREE.MeshLambertMaterial({ color: 0x141518 });
    const caliperMat = new THREE.MeshBasicMaterial({ color: 0x00a8ff });

    // 1. Gầm xe & bộ khuếch tán (Diffuser)
    const undertray = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.24, 6.7), carbonMat);
    undertray.position.y = 0.34;
    undertray.castShadow = true;
    group.add(undertray);

    // 2. Thân chính vát thuôn về phía trước & sau
    const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.62, 5.4), paintMat);
    lowerHull.position.set(0, 0.72, -0.1);
    lowerHull.castShadow = true;
    group.add(lowerHull);

    // Phần mũi & vòm chắn bùn trước uốn cong
    const frontHood = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.45, 1.8), paintMat);
    frontHood.position.set(0, 0.76, 2.35);
    frontHood.rotation.x = 0.08;
    frontHood.castShadow = true;
    group.add(frontHood);

    // Lưới tản nhiệt hình móng ngựa (Horseshoe grille) đặc trưng Bugatti
    const grilleFrame = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.56, 0.25), chromeMat);
    grilleFrame.position.set(0, 0.64, 3.35);
    group.add(grilleFrame);

    const grilleInner = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.44, 0.28), carbonMat);
    grilleInner.position.set(0, 0.64, 3.37);
    group.add(grilleInner);

    // Hốc gió lớn hai bên đầu xe
    [-1.02, 1.02].forEach(xOff => {
        const intake = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.38, 0.35), carbonMat);
        intake.position.set(xOff, 0.58, 3.18);
        group.add(intake);

        // Đèn pha mảnh sắc nét
        const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.11, 0.14), ledWhiteMat);
        headlight.position.set(xOff * 0.92, 0.92, 3.12);
        headlight.rotation.y = xOff > 0 ? 0.22 : -0.22;
        group.add(headlight);
    });

    // 3. Đường cong chữ C (Bugatti C-line) hai bên hông bằng kim loại/carbon tương phản
    [-1, 1].forEach(side => {
        const cVertical = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.66, 0.28), chromeMat);
        cVertical.position.set(side * 1.38, 0.86, 1.35);
        group.add(cVertical);

        const cLower = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 2.4), carbonMat);
        cLower.position.set(side * 1.38, 0.56, 0.15);
        group.add(cLower);

        const cUpper = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 1.9), carbonMat);
        cUpper.position.set(side * 1.38, 1.15, 0.4);
        group.add(cUpper);
    });

    // 4. Khoang lái giọt nước & kính chắn gió
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.58, 2.65), paintMat);
    cabin.position.set(0, 1.28, -0.25);
    cabin.castShadow = true;
    group.add(cabin);

    const roofSpine = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 2.45), carbonMat);
    roofSpine.position.set(0, 1.59, -0.25);
    group.add(roofSpine);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.48, 0.14), glassMat);
    windshield.position.set(0, 1.26, 1.06);
    windshield.rotation.x = -0.58;
    group.add(windshield);

    const sideGlassGeo = new THREE.BoxGeometry(0.1, 0.42, 1.85);
    [-1.02, 1.02].forEach(xOff => {
        const win = new THREE.Mesh(sideGlassGeo, glassMat);
        win.position.set(xOff, 1.28, -0.25);
        group.add(win);
    });

    // 5. Đuôi xe, dải đèn LED ngang xuyên suốt, 4 ống xả & cánh gió đuôi
    const tailLightBar = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.13, 0.14), ledRedMat);
    tailLightBar.position.set(0, 0.96, -2.84);
    group.add(tailLightBar);

    const rearWing = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.12, 0.55), carbonMat);
    rearWing.position.set(0, 1.16, -2.72);
    rearWing.rotation.x = 0.14;
    group.add(rearWing);

    // 4 ống xả đặt giữa đuôi xe
    [-0.45, -0.16, 0.16, 0.45].forEach(ex => {
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.25, 10), chromeMat);
        pipe.rotation.x = Math.PI / 2;
        pipe.position.set(ex, 0.52, -2.86);
        group.add(pipe);
    });

    // 6. 4 bánh xe có la-zăng đa chấu & kẹp phanh xanh
    const wheelGeo = new THREE.CylinderGeometry(0.58, 0.58, 0.48, 20);
    wheelGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.5, 12);
    rimGeo.rotateZ(Math.PI / 2);

    const wheelCoords = [
        [-1.42, 0.58, 2.05], [1.42, 0.58, 2.05],
        [-1.45, 0.58, -1.95], [1.45, 0.58, -1.95]
    ];
    wheelCoords.forEach(([wx, wy, wz]) => {
        const wheel = new THREE.Mesh(wheelGeo, tireMat);
        wheel.position.set(wx, wy, wz);
        wheel.castShadow = true;
        group.add(wheel);

        const rim = new THREE.Mesh(rimGeo, chromeMat);
        rim.position.set(wx, wy, wz);
        group.add(rim);

        const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.22, 0.18), caliperMat);
        caliper.position.set(wx, wy + 0.08, wz + (wz > 0 ? -0.18 : 0.18));
        group.add(caliper);
    });

    // Tia lửa Boost
    const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.5, 2.8, 10).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0x00e1ff })
    );
    flame.position.set(0, 0.65, -4.3);
    flame.visible = false;
    group.add(flame);

    scene.add(group);
    return { mesh: group, flame };
}

// Dựng xe thể thao kiểu coupe giống ảnh tham chiếu
function createSportCoupeMesh(colorHex) {
    const group = new THREE.Group();
    const bodyMat = new THREE.MeshPhongMaterial({ color: colorHex, shininess: 75 });
    const glassMat = new THREE.MeshPhongMaterial({ color: 0x223344, shininess: 110 });
    const darkMat = new THREE.MeshLambertMaterial({ color: 0x151518 });
    const tailRedMat = new THREE.MeshBasicMaterial({ color: 0xff1a1a });
    const reverseWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf4f4f4 });

    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.0, 6.2), bodyMat);
    lowerBody.position.y = 0.85;
    lowerBody.castShadow = true;
    group.add(lowerBody);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.85, 3.2), bodyMat);
    cabin.position.set(0, 1.65, -0.3);
    cabin.castShadow = true;
    group.add(cabin);

    const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.65, 0.15), glassMat);
    rearGlass.position.set(0, 1.65, -1.92);
    rearGlass.rotation.x = 0.25;
    group.add(rearGlass);

    [-0.85, 0.85].forEach(xOff => {
        const tailLight = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.28, 0.1), tailRedMat);
        tailLight.position.set(xOff, 0.95, -3.12);
        group.add(tailLight);

        const revLight = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.1), reverseWhiteMat);
        revLight.position.set(xOff * 0.55, 0.95, -3.12);
        group.add(revLight);
    });

    const wheelGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.45, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    [
        [-1.35, 0.55, 2.0], [1.35, 0.55, 2.0],
        [-1.35, 0.55, -2.0], [1.35, 0.55, -2.0]
    ].forEach(p => {
        const w = new THREE.Mesh(wheelGeo, darkMat);
        w.position.set(...p);
        group.add(w);
    });

    const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.45, 2.4, 8).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0x00e1ff })
    );
    flame.position.set(0, 0.85, -4.2);
    flame.visible = false;
    group.add(flame);

    scene.add(group);
    return { mesh: group, flame };
}

class Racer {
    constructor({ type = 'sport', color = 0xe61c1c, secondaryColor = 0x111318, pos, isPlayer = false, skill = 1 }) {
        this.type = type;
        this.isPlayer = isPlayer;
        const model = (type === 'chiron')
            ? createBugattiChironMesh(color, secondaryColor)
            : createSportCoupeMesh(color);

        this.mesh = model.mesh;
        this.flame = model.flame;
        this.mesh.position.copy(pos);

        this.angle = Math.PI / 2;
        this.mesh.rotation.y = this.angle;
        this.speed = 0;

        const chironBonus = (type === 'chiron') ? 1.06 : 1.0;
        this.baseMaxSpeed = 1.68 * skill * chironBonus;

        this.lap = 1;
        this.waypoint = 1;
        this.progress = 0;
        this.finished = false;

        this.tire = 100;
        this.boost = 0;
        this.isBoosting = false;
        this.boostTimer = 0;
        this.pitTimer = 0;
    }

    update() {
        if (this.finished) return;

        const tireFactor = this.tire < 30 ? 0.55 : (this.tire < 60 ? 0.85 : 1.0);
        let maxSpeed = this.baseMaxSpeed * tireFactor;

        if (this.isBoosting) {
            maxSpeed *= (this.type === 'chiron') ? 1.55 : 1.45;
            this.flame.visible = true;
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
        this.mesh.rotation.y = this.angle;

        if (Math.abs(this.speed) > 0.2) {
            this.tire = Math.max(0, this.tire - 0.045);
            if (!this.isBoosting && this.boost < 100) {
                this.boost = Math.min(100, this.boost + 0.22);
            }
        }

        if (this.isPlayer) this.checkPit();
        this.updateLapProgress();
    }

    updatePlayer(maxSpeed) {
        const accel = (this.type === 'chiron') ? 0.052 : 0.045;
        if (keys['ArrowUp'] || keys['KeyW']) {
            this.speed = Math.min(maxSpeed, this.speed + accel);
        } else if (keys['ArrowDown'] || keys['KeyS']) {
            this.speed = Math.max(-maxSpeed * 0.35, this.speed - 0.06);
        } else {
            this.speed *= 0.965;
        }

        if (Math.abs(this.speed) > 0.04) {
            const turn = 0.043 * (this.speed >= 0 ? 1 : -1);
            if (keys['ArrowLeft'] || keys['KeyA']) this.angle += turn;
            if (keys['ArrowRight'] || keys['KeyD']) this.angle -= turn;
        }

        if (keys['Space'] && this.boost >= 100 && !this.isBoosting) {
            this.isBoosting = true;
            this.boost = 0;
            this.boostTimer = 115;
        }
    }

    updateBot(maxSpeed) {
        if (this.tire < 25) this.tire = 85;
        if (this.boost >= 100 && !this.isBoosting) {
            this.isBoosting = true;
            this.boost = 0;
            this.boostTimer = 90;
        }

        const target = trackPoints[this.waypoint];
        const targetAngle = Math.atan2(target.x - this.mesh.position.x, target.z - this.mesh.position.z);
        let diff = targetAngle - this.angle;
        while (diff < -Math.PI) diff += Math.PI * 2;
        while (diff > Math.PI) diff -= Math.PI * 2;
        this.angle += diff * 0.07;

        this.speed = Math.min(maxSpeed, this.speed + 0.04);
    }

    checkPit() {
        const dist = this.mesh.position.distanceTo(pitStopPos);
        if (dist < 11 && Math.abs(this.speed) < 0.35) {
            this.speed = 0;
            this.pitTimer++;
            pitStatus.classList.remove('hidden');
            if (this.pitTimer >= 90) {
                this.tire = 100;
                this.pitTimer = 0;
                pitStatus.classList.add('hidden');
            }
        } else {
            this.pitTimer = 0;
            pitStatus.classList.add('hidden');
        }
    }

    updateLapProgress() {
        const target = trackPoints[this.waypoint];
        if (this.mesh.position.distanceTo(target) < 36) {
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

function setupRace() {
    buildTrack();
    racers = [];
    const botColors = [0xd9d238, 0x2c4ea3, 0xc97b24, 0x1d4d3b, 0x7b3fa0, 0xd96b27, 0x2d8a68, 0xa83248, 0x4b6cb7];

    if (selectedCarType === 'chiron') {
        player = new Racer({
            type: 'chiron',
            color: 0x0b57b8,
            secondaryColor: 0x101522,
            pos: new THREE.Vector3(-95, 0, -155),
            isPlayer: true,
            skill: 1.04
        });
        carNameDisplay.textContent = 'BUGATTI CHIRON';
    } else {
        player = new Racer({
            type: 'sport',
            color: 0xe61c1c,
            pos: new THREE.Vector3(-95, 0, -155),
            isPlayer: true,
            skill: 1.03
        });
        carNameDisplay.textContent = 'XE ĐUA ĐỎ';
    }
    racers.push(player);

    const gridPositions = [
        [-95, -165], [-78, -155], [-78, -165],
        [-61, -155], [-61, -165], [-44, -155],
        [-44, -165], [-27, -155], [-27, -165]
    ];

    for (let i = 0; i < 9; i++) {
        const [gx, gz] = gridPositions[i];
        // Thêm 1 Bot lái Bugatti Chiron màu đen-vàng để đua cùng
        const botType = (i === 4) ? 'chiron' : 'sport';
        racers.push(new Racer({
            type: botType,
            color: (i === 4) ? 0x1a1f2c : botColors[i],
            secondaryColor: 0xd4af37,
            pos: new THREE.Vector3(gx, 0, gz),
            isPlayer: false,
            skill: 0.93 + i * 0.011
        }));
    }
}

function updateHudAndCamera() {
    const camOffset = new THREE.Vector3(0, 4.1, -9.2);
    camOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), player.angle);
    const targetPos = player.mesh.position.clone().add(camOffset);
    camera.position.lerp(targetPos, 0.16);

    const lookTarget = player.mesh.position.clone();
    lookTarget.y += 1.5;
    camera.lookAt(lookTarget);

    const speedScale = (player.type === 'chiron') ? 215 : 148;
    const kmh = Math.round(Math.abs(player.speed) * speedScale);
    const gear = Math.min(7, Math.max(1, Math.floor(kmh / 45) + 1));
    const rpmDeg = Math.min(240, (kmh % 55) * 4.2 + (player.isBoosting ? 50 : 0));

    kmhVal.textContent = kmh;
    gearVal.textContent = gear;
    rpmArc.style.background = `conic-gradient(#ff241d 0deg, #ff241d ${rpmDeg}deg, transparent ${rpmDeg}deg)`;

    lapDisplay.textContent = `${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`;
    const sorted = [...racers].sort((a, b) => b.progress - a.progress);
    posDisplay.textContent = `${sorted.indexOf(player) + 1}/10`;

    tireBar.style.width = `${player.tire}%`;
    tireBar.style.background = player.tire > 60 ? '#2ecc71' : (player.tire > 30 ? '#f1c40f' : '#e74c3c');
    pitAlert.classList.toggle('hidden', player.tire > 30);

    boostBar.style.width = `${player.boost}%`;
    boostBar.style.background = player.boost >= 100 ? '#00ff88' : '#00d2ff';
}

function loop() {
    if (!gameRunning) return;
    requestAnimationFrame(loop);
    racers.forEach(r => r.update());
    updateHudAndCamera();
    renderer.render(scene, camera);
}

function finishRace() {
    gameRunning = false;
    const sorted = [...racers].sort((a, b) => b.progress - a.progress);
    const rank = sorted.indexOf(player) + 1;
    topHud.classList.add('hidden');
    speedGauge.classList.add('hidden');
    pitAlert.classList.add('hidden');
    resultScreen.classList.remove('hidden');
    document.getElementById('result-rank').textContent = `Vị trí của bạn: #${rank} / 10`;
}

startBtn.addEventListener('click', () => {
    menuScreen.classList.add('hidden');
    topHud.classList.remove('hidden');
    speedGauge.classList.remove('hidden');
    getReadyBanner.classList.remove('hidden');
    raceStarted = false;

    setupRace();
    gameRunning = true;
    loop();

    setTimeout(() => {
        getReadyBanner.classList.add('hidden');
        raceStarted = true;
    }, 1500);
});
