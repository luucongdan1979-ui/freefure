// Khởi tạo Scene, Camera, Renderer 3D
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb); // Bầu trời xanh
scene.fog = new THREE.Fog(0x87ceeb, 150, 650);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
container.appendChild(renderer.domElement);

// Ánh sáng mặt trời
const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 0.9);
dirLight.position.set(100, 200, 100);
dirLight.castShadow = true;
scene.add(dirLight);

// UI Elements
const menuScreen = document.getElementById('menu-screen');
const hud = document.getElementById('hud');
const resultScreen = document.getElementById('result-screen');
const startBtn = document.getElementById('start-btn');
const lapDisplay = document.getElementById('lap-display');
const posDisplay = document.getElementById('pos-display');
const speedDisplay = document.getElementById('speed-display');
const tireBar = document.getElementById('tire-bar');
const boostBar = document.getElementById('boost-bar');
const pitAlert = document.getElementById('pit-alert');
const pitStatus = document.getElementById('pit-status');

let gameRunning = false;
const TOTAL_LAPS = 3;
const keys = {};

window.addEventListener('keydown', e => keys[e.code] = true);
window.addEventListener('keyup', e => keys[e.code] = false);
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// Tọa độ đường đua khép kín (Trục X và Z trong không gian 3D)
const trackPoints = [
    new THREE.Vector3(0, 0, -150),
    new THREE.Vector3(160, 0, -150),
    new THREE.Vector3(220, 0, -80),
    new THREE.Vector3(220, 0, 80),
    new THREE.Vector3(150, 0, 150),
    new THREE.Vector3(0, 0, 150),
    new THREE.Vector3(-150, 0, 150),
    new THREE.Vector3(-220, 0, 80),
    new THREE.Vector3(-220, 0, -80),
    new THREE.Vector3(-160, 0, -150)
];

const trackCurve = new THREE.CatmullRomCurve3(trackPoints, true);

// Khu vực Pit Stop (nằm song song bên trong đoạn thẳng Z = -150)
const pitStopPos = new THREE.Vector3(0, 0, -122);

function buildEnvironment() {
    // 1. Mặt cỏ rộng lớn
    const groundGeo = new THREE.PlaneGeometry(1500, 1500);
    const groundMat = new THREE.MeshLambertMaterial({ color: 0x2e7d32 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // 2. Đường đua chính từ đường cong mượt
    const divisions = 250;
    const points = trackCurve.getPoints(divisions);
    const roadWidth = 26;

    for (let i = 0; i < points.length; i++) {
        const p1 = points[i];
        const p2 = points[(i + 1) % points.length];
        const dist = p1.distanceTo(p2);
        const angle = Math.atan2(p2.x - p1.x, p2.z - p1.z);

        // Mặt đường nhựa
        const segGeo = new THREE.BoxGeometry(roadWidth, 0.2, dist + 1.5);
        const segMat = new THREE.MeshLambertMaterial({ color: 0x2c2c34 });
        const seg = new THREE.Mesh(segGeo, segMat);
        seg.position.set((p1.x + p2.x) / 2, 0.1, (p1.z + p2.z) / 2);
        seg.rotation.y = angle;
        seg.receiveShadow = true;
        scene.add(seg);

        // Gờ giảm tốc đỏ trắng hai bên (Curbs)
        if (i % 2 === 0) {
            const curbColor = (i % 4 === 0) ? 0xe10600 : 0xffffff;
            const curbMat = new THREE.MeshLambertMaterial({ color: curbColor });
            const curbGeo = new THREE.BoxGeometry(1.5, 0.35, dist + 1.2);
            
            const leftCurb = new THREE.Mesh(curbGeo, curbMat);
            leftCurb.position.copy(seg.position);
            leftCurb.rotation.y = angle;
            leftCurb.translateX(roadWidth / 2 + 0.5);
            scene.add(leftCurb);

            const rightCurb = new THREE.Mesh(curbGeo, curbMat);
            rightCurb.position.copy(seg.position);
            rightCurb.rotation.y = angle;
            rightCurb.translateX(-(roadWidth / 2 + 0.5));
            scene.add(rightCurb);
        }
    }

    // 3. Vạch xuất phát / Đích
    const startLineGeo = new THREE.BoxGeometry(roadWidth, 0.25, 4);
    const startLineMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const startLine = new THREE.Mesh(startLineGeo, startLineMat);
    startLine.position.set(0, 0.15, -150);
    startLine.rotation.y = Math.PI / 2;
    scene.add(startLine);

    // 4. Đường Pit (Pit Lane 3D) nằm bên trong đoạn thẳng xuất phát
    const pitRoadGeo = new THREE.BoxGeometry(150, 0.22, 12);
    const pitRoadMat = new THREE.MeshLambertMaterial({ color: 0x1f1f24 });
    const pitRoad = new THREE.Mesh(pitRoadGeo, pitRoadMat);
    pitRoad.position.set(0, 0.11, -122);
    scene.add(pitRoad);

    // Đường dẫn vào và ra khỏi Pit
    const entryGeo = new THREE.BoxGeometry(35, 0.21, 10);
    const entryMesh = new THREE.Mesh(entryGeo, pitRoadMat);
    entryMesh.position.set(-85, 0.1, -135);
    entryMesh.rotation.y = -0.65;
    scene.add(entryMesh);

    const exitMesh = new THREE.Mesh(entryGeo, pitRoadMat);
    exitMesh.position.set(85, 0.1, -135);
    exitMesh.rotation.y = 0.65;
    scene.add(exitMesh);

    // Ô dừng thay lốp màu vàng phát sáng
    const pitBoxGeo = new THREE.BoxGeometry(22, 0.26, 10);
    const pitBoxMat = new THREE.MeshBasicMaterial({ color: 0xf1c40f });
    const pitBoxMesh = new THREE.Mesh(pitBoxGeo, pitBoxMat);
    pitBoxMesh.position.copy(pitStopPos);
    pitBoxMesh.position.y = 0.14;
    scene.add(pitBoxMesh);

    // 5. Khán đài & Cây cối trang trí
    const standGeo = new THREE.BoxGeometry(120, 18, 20);
    const standMat = new THREE.MeshLambertMaterial({ color: 0x444455 });
    const grandstand = new THREE.Mesh(standGeo, standMat);
    grandstand.position.set(0, 9, -180);
    scene.add(grandstand);
}

// Hàm tạo mô hình xe F1 3D
function createF1Mesh(colorHex, isPlayer) {
    const carGroup = new THREE.Group();

    const bodyMat = new THREE.MeshPhongMaterial({ color: colorHex, shininess: 80 });
    const darkMat = new THREE.MeshLambertMaterial({ color: 0x111111 });

    // Thân chính
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.8, 6.5), bodyMat);
    chassis.position.y = 0.7;
    chassis.castShadow = true;
    carGroup.add(chassis);

    // Mũi xe nhọn phía trước (+Z)
    const nose = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.5, 2.5), bodyMat);
    nose.position.set(0, 0.55, 4.2);
    carGroup.add(nose);

    // Cánh gió trước
    const frontWing = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.2, 1.0), darkMat);
    frontWing.position.set(0, 0.35, 5.2);
    carGroup.add(frontWing);

    // Cánh gió sau
    const rearWing = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.9, 0.8), darkMat);
    rearWing.position.set(0, 1.4, -3.0);
    carGroup.add(rearWing);

    // Mũ bảo hiểm tay đua
    const helmetMat = new THREE.MeshBasicMaterial({ color: isPlayer ? 0xffff00 : 0xffffff });
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 12), helmetMat);
    helmet.position.set(0, 1.3, 0.2);
    carGroup.add(helmet);

    // 4 Bánh xe F1 bản to
    const wheelGeo = new THREE.CylinderGeometry(0.65, 0.65, 0.7, 16);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelPositions = [
        [-1.5, 0.65, 3.2],  // Trước trái
        [1.5, 0.65, 3.2],   // Trước phải
        [-1.6, 0.65, -2.2], // Sau trái
        [1.6, 0.65, -2.2]   // Sau phải
    ];
    wheelPositions.forEach(pos => {
        const wheel = new THREE.Mesh(wheelGeo, darkMat);
        wheel.position.set(...pos);
        carGroup.add(wheel);
    });

    // Ngọn lửa Boost phía sau ống xả
    const flameGeo = new THREE.ConeGeometry(0.4, 2.5, 8);
    flameGeo.rotateX(-Math.PI / 2);
    const flameMat = new THREE.MeshBasicMaterial({ color: 0x00d2ff });
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(0, 0.7, -4.5);
    flame.visible = false;
    carGroup.add(flame);

    scene.add(carGroup);
    return { mesh: carGroup, flame: flame };
}

class Car3D {
    constructor(name, color, startPos, isPlayer = false, skillFactor = 1) {
        this.name = name;
        this.isPlayer = isPlayer;
        const model = createF1Mesh(color, isPlayer);
        this.mesh = model.mesh;
        this.flame = model.flame;

        this.mesh.position.copy(startPos);
        this.angle = Math.PI / 2; // Hướng về +X
        this.mesh.rotation.y = this.angle;

        this.speed = 0;
        this.baseMaxSpeed = 1.65 * skillFactor;

        // Tiến độ vòng đua
        this.lap = 1;
        this.waypointIndex = 1;
        this.progress = 0;
        this.finished = false;

        // Lốp & Boost
        this.tire = 100;
        this.boost = 0;
        this.isBoosting = false;
        this.boostTimer = 0;
        this.pitTimer = 0;
    }

    update() {
        if (this.finished) return;

        // Giảm tốc độ nếu lốp mòn
        let tireFactor = this.tire < 30 ? 0.55 : (this.tire < 60 ? 0.85 : 1.0);
        let maxSpeed = this.baseMaxSpeed * tireFactor;

        if (this.isBoosting) {
            maxSpeed *= 1.45;
            this.flame.visible = true;
            this.flame.scale.z = 0.8 + Math.random() * 0.6;
            this.boostTimer--;
            if (this.boostTimer <= 0) {
                this.isBoosting = false;
                this.flame.visible = false;
            }
        } else {
            this.flame.visible = false;
        }

        if (this.isPlayer) {
            this.controlPlayer(maxSpeed);
        } else {
            this.controlBot(maxSpeed);
        }

        // Cập nhật vị trí 3D theo góc lái
        this.mesh.position.x += Math.sin(this.angle) * this.speed;
        this.mesh.position.z += Math.cos(this.angle) * this.speed;
        this.mesh.rotation.y = this.angle;

        // Mòn lốp & tích Boost khi xe chạy
        if (Math.abs(this.speed) > 0.2) {
            this.tire = Math.max(0, this.tire - 0.045);
            if (!this.isBoosting && this.boost < 100) {
                this.boost = Math.min(100, this.boost + 0.22);
            }
        }

        if (this.isPlayer) {
            this.checkPitStop();
        }

        this.updateWaypoints();
    }

    controlPlayer(maxSpeed) {
        if (keys['ArrowUp'] || keys['KeyW']) {
            this.speed = Math.min(maxSpeed, this.speed + 0.045);
        } else if (keys['ArrowDown'] || keys['KeyS']) {
            this.speed = Math.max(-maxSpeed * 0.4, this.speed - 0.06);
        } else {
            this.speed *= 0.96;
        }

        if (Math.abs(this.speed) > 0.05) {
            const turnRate = 0.042 * (this.speed > 0 ? 1 : -1);
            if (keys['ArrowLeft'] || keys['KeyA']) this.angle += turnRate;
            if (keys['ArrowRight'] || keys['KeyD']) this.angle -= turnRate;
        }

        // Ấn SPACE để kích hoạt Boost khi đầy 100%
        if (keys['Space'] && this.boost >= 100 && !this.isBoosting) {
            this.isBoosting = true;
            this.boost = 0;
            this.boostTimer = 110;
        }
    }

    controlBot(maxSpeed) {
        if (this.tire < 25) this.tire = 85;
        if (this.boost >= 100 && !this.isBoosting) {
            this.isBoosting = true;
            this.boost = 0;
            this.boostTimer = 90;
        }

        const target = trackPoints[this.waypointIndex];
        const dx = target.x - this.mesh.position.x;
        const dz = target.z - this.mesh.position.z;
        const targetAngle = Math.atan2(dx, dz);

        let diff = targetAngle - this.angle;
        while (diff < -Math.PI) diff += Math.PI * 2;
        while (diff > Math.PI) diff -= Math.PI * 2;
        this.angle += diff * 0.07;

        this.speed = Math.min(maxSpeed, this.speed + 0.04);
    }

    checkPitStop() {
        const distToPit = this.mesh.position.distanceTo(pitStopPos);
        if (distToPit < 12 && Math.abs(this.speed) < 0.4) {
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

    updateWaypoints() {
        const target = trackPoints[this.waypointIndex];
        const dist = this.mesh.position.distanceTo(target);

        if (dist < 35) {
            this.waypointIndex = (this.waypointIndex + 1) % trackPoints.length;
            this.progress++;

            if (this.waypointIndex === 1 && this.progress > 5) {
                this.lap++;
                if (this.lap > TOTAL_LAPS) {
                    this.finished = true;
                    if (this.isPlayer) endRace();
                }
            }
        }
    }
}

let cars = [];
let playerCar;

function initRace() {
    buildEnvironment();
    cars = [];
    const botColors = [0x3498db, 0x9b59b6, 0xe67e22, 0x1abc9c, 0xf1c40f, 0xe84393, 0x00cec9, 0xfd79a8, 0x6c5ce7];

    // Người chơi xuất phát ở vị trí cuối đoàn (vị trí số 10)
    playerCar = new Car3D('Bạn', 0xe10600, new THREE.Vector3(-95, 0, -146), true, 1.03);
    cars.push(playerCar);

    // 9 xe Bot xếp hàng phía trước
    for (let i = 0; i < 9; i++) {
        const xOffset = -85 + i * 9;
        const zOffset = (i % 2 === 0) ? -154 : -146;
        const skill = 0.93 + (i * 0.011);
        cars.push(new Car3D(`Bot ${i + 1}`, botColors[i], new THREE.Vector3(xOffset, 0, zOffset), false, skill));
    }
}

function updateCameraAndHUD() {
    // Camera 3D bám mượt phía sau xe người chơi
    const cameraOffset = new THREE.Vector3(0, 6.5, -14);
    cameraOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), playerCar.angle);
    const targetCamPos = playerCar.mesh.position.clone().add(cameraOffset);
    camera.position.lerp(targetCamPos, 0.15);

    const lookAtTarget = playerCar.mesh.position.clone();
    lookAtTarget.y += 2;
    camera.lookAt(lookAtTarget);

    // Cập nhật HUD
    lapDisplay.textContent = `${Math.min(playerCar.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`;
    speedDisplay.textContent = Math.round(Math.abs(playerCar.speed) * 185);

    const sorted = [...cars].sort((a, b) => b.progress - a.progress);
    const rank = sorted.indexOf(playerCar) + 1;
    posDisplay.textContent = `${rank}/10`;

    tireBar.style.width = `${playerCar.tire}%`;
    if (playerCar.tire > 60) tireBar.style.background = '#2ecc71';
    else if (playerCar.tire > 30) tireBar.style.background = '#f1c40f';
    else tireBar.style.background = '#e74c3c';

    if (playerCar.tire <= 30) pitAlert.classList.remove('hidden');
    else pitAlert.classList.add('hidden');

    boostBar.style.width = `${playerCar.boost}%`;
    boostBar.style.background = playerCar.boost >= 100 ? '#00ff88' : '#00d2ff';
}

function animate() {
    if (!gameRunning) return;
    requestAnimationFrame(animate);

    cars.forEach(car => car.update());
    updateCameraAndHUD();
    renderer.render(scene, camera);
}

function endRace() {
    gameRunning = false;
    const sorted = [...cars].sort((a, b) => b.progress - a.progress);
    const rank = sorted.indexOf(playerCar) + 1;

    hud.classList.add('hidden');
    pitAlert.classList.add('hidden');
    resultScreen.classList.remove('hidden');
    document.getElementById('result-rank').textContent = `Vị trí chung cuộc: #${rank} / 10`;
}

startBtn.addEventListener('click', () => {
    menuScreen.classList.add('hidden');
    hud.classList.remove('hidden');
    initRace();
    gameRunning = true;
    animate();
});
