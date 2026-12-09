const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x88b4d8);
scene.fog = new THREE.Fog(0x88b4d8, 160, 700);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
container.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0xffffff, 0.65));
const dirLight = new THREE.DirectionalLight(0xffffff, 0.85);
dirLight.position.set(120, 220, 120);
dirLight.castShadow = true;
scene.add(dirLight);

const menuScreen = document.getElementById('menu-screen');
const getReadyBanner = document.getElementById('get-ready');
const topHud = document.getElementById('top-hud');
const speedGauge = document.getElementById('speed-gauge');
const resultScreen = document.getElementById('result-screen');
const startBtn = document.getElementById('start-btn');

const lapDisplay = document.getElementById('lap-display');
const posDisplay = document.getElementById('pos-display');
const tireBar = document.getElementById('tire-bar');
const boostBar = document.getElementById('boost-bar');
const gearVal = document.getElementById('gear-val');
const kmhVal = document.getElementById('kmh-val');
const rpmArc = document.getElementById('rpm-arc');
const pitAlert = document.getElementById('pit-alert');
const pitStatus = document.getElementById('pit-status');

let gameRunning = false;
let raceStarted = false;
const TOTAL_LAPS = 3;
const keys = {};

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
    // Mặt cỏ
    const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(1600, 1600),
        new THREE.MeshLambertMaterial({ color: 0x3f6f2b })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Đường đua
    const points = trackCurve.getPoints(260);
    const roadWidth = 34;
    const roadMat = new THREE.MeshLambertMaterial({ color: 0x3b3e45 });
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

        // Vạch biên trắng hai bên
        [-1, 1].forEach(side => {
            const line = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.24, dist + 1.2), whiteMat);
            line.position.copy(seg.position);
            line.rotation.y = angle;
            line.translateX(side * (roadWidth / 2 - 1.2));
            scene.add(line);
        });
    }

    // Các ô xuất phát hình chữ L trắng giống ảnh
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

    // Tường chắn & khán đài bên phải đoạn thẳng xuất phát
    const wall = new THREE.Mesh(
        new THREE.BoxGeometry(260, 4.5, 2),
        new THREE.MeshLambertMaterial({ color: 0xd8dce0 })
    );
    wall.position.set(0, 2.25, -180);
    scene.add(wall);

    const stand = new THREE.Mesh(
        new THREE.BoxGeometry(240, 20, 22),
        new THREE.MeshLambertMaterial({ color: 0x666c78 })
    );
    stand.position.set(0, 10, -196);
    scene.add(stand);

    // Đường Pit bên trong đoạn thẳng xuất phát
    const pitMat = new THREE.MeshLambertMaterial({ color: 0x262930 });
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

function createRaceCarMesh(colorHex) {
    const group = new THREE.Group();
    const bodyMat = new THREE.MeshPhongMaterial({ color: colorHex, shininess: 65 });
    const glassMat = new THREE.MeshPhongMaterial({ color: 0x223344, shininess: 100 });
    const darkMat = new THREE.MeshLambertMaterial({ color: 0x151518 });
    const tailRedMat = new THREE.MeshBasicMaterial({ color: 0xff1a1a });
    const reverseWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf4f4f4 });

    // Thân xe kiểu coupe/sport giống ảnh
    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.0, 6.2), bodyMat);
    lowerBody.position.y = 0.85;
    lowerBody.castShadow = true;
    group.add(lowerBody);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.85, 3.2), bodyMat);
    cabin.position.set(0, 1.65, -0.3);
    cabin.castShadow = true;
    group.add(cabin);

    // Kính sau
    const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.65, 0.15), glassMat);
    rearGlass.position.set(0, 1.65, -1.92);
    rearGlass.rotation.x = 0.25;
    group.add(rearGlass);

    // Đèn hậu đỏ & đèn lùi trắng phía sau (-Z)
    [-0.85, 0.85].forEach(xOff => {
        const tailLight = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.28, 0.1), tailRedMat);
        tailLight.position.set(xOff, 0.95, -3.12);
        group.add(tailLight);

        const revLight = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.1), reverseWhiteMat);
        revLight.position.set(xOff * 0.55, 0.95, -3.12);
        group.add(revLight);
    });

    // 4 Bánh xe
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

    // Tia Boost xanh phía sau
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
    constructor(color, pos, isPlayer = false, skill = 1) {
        this.isPlayer = isPlayer;
        const model = createRaceCarMesh(color);
        this.mesh = model.mesh;
        this.flame = model.flame;
        this.mesh.position.copy(pos);

        this.angle = Math.PI / 2;
        this.mesh.rotation.y = this.angle;
        this.speed = 0;
        this.baseMaxSpeed = 1.68 * skill;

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
            maxSpeed *= 1.45;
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
        if (keys['ArrowUp'] || keys['KeyW']) {
            this.speed = Math.min(maxSpeed, this.speed + 0.045);
        } else if (keys['ArrowDown'] || keys['KeyS']) {
            this.speed = Math.max(-maxSpeed * 0.35, this.speed - 0.06);
        } else {
            this.speed *= 0.965;
        }

        if (Math.abs(this.speed) > 0.04) {
            const turn = 0.042 * (this.speed >= 0 ? 1 : -1);
            if (keys['ArrowLeft'] || keys['KeyA']) this.angle += turn;
            if (keys['ArrowRight'] || keys['KeyD']) this.angle -= turn;
        }

        if (keys['Space'] && this.boost >= 100 && !this.isBoosting) {
            this.isBoosting = true;
            this.boost = 0;
            this.boostTimer = 110;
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
    const colors = [0xd9d238, 0x2c4ea3, 0xc97b24, 0x1d4d3b, 0x7b3fa0, 0xd96b27, 0x2d8a68, 0xa83248, 0x4b6cb7];

    // Xe đỏ của người chơi ở hàng cuối như ảnh
    player = new Racer(0xe61c1c, new THREE.Vector3(-95, 0, -155), true, 1.03);
    racers.push(player);

    const gridPositions = [
        [-95, -165], [-78, -155], [-78, -165],
        [-61, -155], [-61, -165], [-44, -155],
        [-44, -165], [-27, -155], [-27, -165]
    ];

    for (let i = 0; i < 9; i++) {
        const [gx, gz] = gridPositions[i];
        racers.push(new Racer(colors[i], new THREE.Vector3(gx, 0, gz), false, 0.93 + i * 0.011));
    }
}

function updateHudAndCamera() {
    // Camera sát đuôi xe
    const camOffset = new THREE.Vector3(0, 4.2, -9.5);
    camOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), player.angle);
    const targetPos = player.mesh.position.clone().add(camOffset);
    camera.position.lerp(targetPos, 0.16);

    const lookTarget = player.mesh.position.clone();
    lookTarget.y += 1.6;
    camera.lookAt(lookTarget);

    const kmh = Math.round(Math.abs(player.speed) * 145);
    const gear = Math.min(6, Math.max(1, Math.floor(kmh / 38) + 1));
    const rpmDeg = Math.min(240, (kmh % 45) * 5.2 + (player.isBoosting ? 45 : 0));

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
