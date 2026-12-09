const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Các phần tử UI
const menuScreen = document.getElementById('menu-screen');
const gameScreen = document.getElementById('game-screen');
const resultScreen = document.getElementById('result-screen');
const startBtn = document.getElementById('start-btn');
const lapDisplay = document.getElementById('lap-display');
const posDisplay = document.getElementById('pos-display');
const tireBar = document.getElementById('tire-bar');
const boostBar = document.getElementById('boost-bar');
const pitAlert = document.getElementById('pit-alert');
const pitStatus = document.getElementById('pit-status');

let gameRunning = false;
const TOTAL_LAPS = 3;
const keys = {};

// Lắng nghe phím bấm
window.addEventListener('keydown', e => keys[e.code] = true);
window.addEventListener('keyup', e => keys[e.code] = false);

// Điểm định hướng đường đua chính (Waypoints)
const trackWaypoints = [
    { x: 500, y: 110 }, // Vạch xuất phát (trên cùng)
    { x: 820, y: 110 },
    { x: 900, y: 200 },
    { x: 900, y: 450 },
    { x: 820, y: 540 },
    { x: 500, y: 540 },
    { x: 180, y: 540 },
    { x: 100, y: 450 },
    { x: 100, y: 200 },
    { x: 180, y: 110 }
];

// Khu vực đường Pit (nằm song song phía dưới đoạn thẳng trên cùng)
const pitZone = { x: 320, y: 165, width: 360, height: 45 };
const pitBox = { x: 460, y: 165, width: 80, height: 45 }; // Ô dừng thay lốp

class Car {
    constructor(name, color, x, y, isPlayer = false, speedFactor = 1) {
        this.name = name;
        this.color = color;
        this.x = x;
        this.y = y;
        this.angle = 0; // Hướng sang phải
        this.speed = 0;
        this.baseMaxSpeed = 4.2 * speedFactor;
        this.isPlayer = isPlayer;
        
        // Chỉ số vòng đua
        this.lap = 1;
        this.currentWaypoint = 1;
        this.progress = 0;
        this.finished = false;

        // Chỉ số cơ chế F1
        this.tire = 100;      // Độ bền lốp (0 - 100)
        this.boost = 0;       // Thanh Boost (0 - 100)
        this.isBoosting = false;
        this.boostTimer = 0;
        this.pitTimer = 0;
    }

    update() {
        if (this.finished) return;

        // 1. Tính tốc độ tối đa dựa trên độ mòn lốp
        let tirePenalty = this.tire < 30 ? 0.55 : (this.tire < 60 ? 0.85 : 1);
        let currentMaxSpeed = this.baseMaxSpeed * tirePenalty;

        // Xử lý kích hoạt Boost
        if (this.isBoosting) {
            currentMaxSpeed *= 1.45;
            this.boostTimer--;
            if (this.boostTimer <= 0) {
                this.isBoosting = false;
            }
        }

        // 2. Điều khiển (Người chơi vs Bot)
        if (this.isPlayer) {
            this.handlePlayerControl(currentMaxSpeed);
        } else {
            this.handleBotAI(currentMaxSpeed);
        }

        // Di chuyển xe
        this.x += Math.cos(this.angle) * this.speed;
        this.y += Math.sin(this.angle) * this.speed;

        // Giới hạn trong màn hình
        this.x = Math.max(30, Math.min(canvas.width - 30, this.x));
        this.y = Math.max(30, Math.min(canvas.height - 30, this.y));

        // 3. Mòn lốp & Tích Boost khi chạy
        if (Math.abs(this.speed) > 0.5) {
            this.tire = Math.max(0, this.tire - 0.045); // Lốp mòn dần
            if (!this.isBoosting && this.boost < 100) {
                this.boost = Math.min(100, this.boost + 0.18); // Tích thanh Boost
            }
        }

        // 4. Kiểm tra đường Pit (Chỉ áp dụng cho người chơi hoặc mở rộng cho bot)
        if (this.isPlayer) {
            this.checkPitStop();
        }

        // 5. Cập nhật tiến độ vòng đua (Waypoints)
        this.updateProgress();
    }

    handlePlayerControl(maxSpeed) {
        // Tăng / Giảm ga
        if (keys['ArrowUp'] || keys['KeyW']) {
            this.speed = Math.min(maxSpeed, this.speed + 0.12);
        } else if (keys['ArrowDown'] || keys['KeyS']) {
            this.speed = Math.max(-maxSpeed / 2, this.speed - 0.15);
        } else {
            this.speed *= 0.96; // Ma sát tự nhiên
        }

        // Rẽ trái / phải (chỉ rẽ được khi xe đang chạy)
        if (Math.abs(this.speed) > 0.2) {
            const turnSpeed = 0.055 * (this.speed > 0 ? 1 : -1);
            if (keys['ArrowLeft'] || keys['KeyA']) this.angle -= turnSpeed;
            if (keys['ArrowRight'] || keys['KeyD']) this.angle += turnSpeed;
        }

        // Kích hoạt Boost khi đầy 100% và ấn Space
        if (keys['Space'] && this.boost >= 100 && !this.isBoosting) {
            this.isBoosting = true;
            this.boost = 0;
            this.boostTimer = 110; // Tăng tốc trong ~1.8 giây
        }
    }

    handleBotAI(maxSpeed) {
        // Bot tự động hồi phục lốp nhẹ để không bị đứng im
        if (this.tire < 25) this.tire = 80;

        // Bot tự dùng Boost khi đầy
        if (this.boost >= 100 && !this.isBoosting) {
            this.isBoosting = true;
            this.boost = 0;
            this.boostTimer = 90;
        }

        const target = trackWaypoints[this.currentWaypoint];
        const dx = target.x - this.x;
        const dy = target.y - this.y;
        const targetAngle = Math.atan2(dy, dx);

        // Xoay góc mượt mà về phía điểm tiếp theo
        let diff = targetAngle - this.angle;
        while (diff < -Math.PI) diff += Math.PI * 2;
        while (diff > Math.PI) diff -= Math.PI * 2;
        this.angle += diff * 0.08;

        // Bot tự tăng tốc
        this.speed = Math.min(maxSpeed, this.speed + 0.1);
    }

    checkPitStop() {
        // Kiểm tra xe có nằm trong ô Pit Box không
        const inPitBox = this.x > pitBox.x && this.x < pitBox.x + pitBox.width &&
                         this.y > pitBox.y && this.y < pitBox.y + pitBox.height;

        if (inPitBox && Math.abs(this.speed) < 1.2) {
            this.speed = 0;
            this.pitTimer++;
            pitStatus.classList.remove('hidden');
            if (this.pitTimer >= 90) { // Thay lốp mất 1.5 giây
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
        const target = trackWaypoints[this.currentWaypoint];
        const dist = Math.hypot(target.x - this.x, target.y - this.y);

        if (dist < 75) {
            this.currentWaypoint++;
            this.progress++;
            if (this.currentWaypoint >= trackWaypoints.length) {
                this.currentWaypoint = 0;
            }
            // Qua vạch xuất phát (waypoint 1 sau khi qua 0)
            if (this.currentWaypoint === 1 && this.progress > 5) {
                this.lap++;
                if (this.lap > TOTAL_LAPS) {
                    this.finished = true;
                    if (this.isPlayer) endGame();
                }
            }
        }
    }

    draw() {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);

        // Hiệu ứng lửa Boost phía sau
        if (this.isBoosting) {
            ctx.fillStyle = '#00d2ff';
            ctx.beginPath();
            ctx.moveTo(-18, -4);
            ctx.lineTo(-32 - Math.random() * 10, 0);
            ctx.lineTo(-18, 4);
            ctx.fill();
        }

        // Thân xe F1
        ctx.fillStyle = this.color;
        ctx.fillRect(-16, -8, 32, 16);

        // Cánh gió trước & sau
        ctx.fillStyle = '#111';
        ctx.fillRect(12, -10, 5, 20);  // Cánh trước
        ctx.fillRect(-18, -10, 5, 20); // Cánh sau

        // Mũ bảo hiểm tay đua
        ctx.fillStyle = this.isPlayer ? '#ffff00' : '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 4, 0, Math.PI * 2);
        ctx.fill();

        // 4 Bánh xe
        ctx.fillStyle = '#000';
        ctx.fillRect(6, -11, 7, 3);
        ctx.fillRect(6, 8, 7, 3);
        ctx.fillRect(-12, -11, 7, 3);
        ctx.fillRect(-12, 8, 7, 3);

        ctx.restore();
    }
}

let cars = [];
let playerCar;

function initGame() {
    cars = [];
    // Tạo 1 xe người chơi + 9 xe Bot xếp hàng trên vạch xuất phát
    const botColors = ['#3498db', '#9b59b6', '#e67e22', '#1abc9c', '#f1c40f', '#e84393', '#00cec9', '#fd79a8', '#6c5ce7'];
    
    // Người chơi xuất phát ở vị trí số 10 (cuối đoàn) để vượt lên cho kịch tính
    playerCar = new Car('Bạn', '#e10600', 240, 95, true, 1.02);
    cars.push(playerCar);

    for (let i = 0; i < 9; i++) {
        const startX = 270 + i * 26;
        const startY = (i % 2 === 0) ? 95 : 125;
        // Tốc độ Bot ngẫu nhiên nhẹ từ 0.92 đến 1.03 để tạo sự cạnh tranh
        const randomSkill = 0.92 + (i * 0.012);
        cars.push(new Car(`Bot ${i + 1}`, botColors[i], startX, startY, false, randomSkill));
    }
}

function drawTrack() {
    // 1. Vẽ mặt đường nhựa chính
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#3a3a40';
    ctx.lineWidth = 95;
    ctx.beginPath();
    ctx.moveTo(trackWaypoints[0].x, trackWaypoints[0].y);
    for (let i = 1; i < trackWaypoints.length; i++) {
        ctx.lineTo(trackWaypoints[i].x, trackWaypoints[i].y);
    }
    ctx.closePath();
    ctx.stroke();

    // 2. Vẽ vạch kẻ viền đường (Curbs đỏ trắng)
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.setLineDash([15, 15]);
    ctx.stroke();
    ctx.setLineDash([]);

    // 3. Vẽ đường Pit (Pit Lane)
    ctx.fillStyle = '#2c2c30';
    ctx.fillRect(pitZone.x - 40, pitZone.y, pitZone.width + 80, pitZone.height);
    
    // Đường nối từ đường chính vào Pit
    ctx.strokeStyle = '#2c2c30';
    ctx.lineWidth = 35;
    ctx.beginPath();
    ctx.moveTo(250, 120);
    ctx.lineTo(310, 185);
    ctx.moveTo(690, 185);
    ctx.lineTo(750, 120);
    ctx.stroke();

    // Vẽ ô dừng thay lốp (Pit Box) màu vàng
    ctx.strokeStyle = '#f1c40f';
    ctx.lineWidth = 3;
    ctx.strokeRect(pitBox.x, pitBox.y + 5, pitBox.width, pitBox.height - 10);
    ctx.fillStyle = '#f1c40f';
    ctx.font = 'bold 12px Arial';
    ctx.fillText('PIT STOP', pitBox.x + 12, pitBox.y + 27);

    // 4. Vạch xuất phát / Đích
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 8; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#fff' : '#000';
        ctx.fillRect(500, 65 + i * 11, 12, 11);
    }
}

function updateHUD() {
    // Cập nhật vòng đua
    lapDisplay.textContent = `${Math.min(playerCar.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`;

    // Tính thứ hạng (Rank) dựa trên số waypoint đã đi qua
    const sortedCars = [...cars].sort((a, b) => b.progress - a.progress);
    const rank = sortedCars.indexOf(playerCar) + 1;
    posDisplay.textContent = `${rank}/10`;

    // Cập nhật thanh lốp
    tireBar.style.width = `${playerCar.tire}%`;
    if (playerCar.tire > 60) tireBar.style.background = '#2ecc71';
    else if (playerCar.tire > 30) tireBar.style.background = '#f1c40f';
    else tireBar.style.background = '#e74c3c';

    // Cảnh báo lốp mòn
    if (playerCar.tire <= 30) pitAlert.classList.remove('hidden');
    else pitAlert.classList.add('hidden');

    // Cập nhật thanh Boost
    boostBar.style.width = `${playerCar.boost}%`;
    boostBar.style.background = playerCar.boost >= 100 ? '#00ff88' : '#00d2ff';
}

function gameLoop() {
    if (!gameRunning) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawTrack();

    cars.forEach(car => {
        car.update();
        car.draw();
    });

    updateHUD();
    requestAnimationFrame(gameLoop);
}

function endGame() {
    gameRunning = false;
    const sortedCars = [...cars].sort((a, b) => b.progress - a.progress);
    const rank = sortedCars.indexOf(playerCar) + 1;
    
    gameScreen.classList.add('hidden');
    resultScreen.classList.remove('hidden');
    document.getElementById('result-rank').textContent = `Bạn đã hoàn thành chặng đua ở vị trí: #${rank} / 10`;
}

// Bấm nút trên bảng thi đấu để bắt đầu
startBtn.addEventListener('click', () => {
    menuScreen.classList.add('hidden');
    gameScreen.classList.remove('hidden');
    initGame();
    gameRunning = true;
    gameLoop();
});

