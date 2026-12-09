* {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
    font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
    user-select: none;
}

body {
    overflow: hidden;
    background: #111;
    color: #fff;
}

#canvas-container {
    position: fixed;
    inset: 0;
    z-index: 1;
}

.screen {
    position: fixed;
    inset: 0;
    background: rgba(10, 12, 16, 0.85);
    backdrop-filter: blur(6px);
    display: flex;
    justify-content: center;
    align-items: center;
    z-index: 20;
}

.hidden {
    display: none !important;
}

.board {
    background: linear-gradient(150deg, #1b1e26, #282c37);
    border: 3px solid #e10600;
    border-radius: 14px;
    padding: 36px;
    max-width: 540px;
    text-align: center;
    box-shadow: 0 12px 35px rgba(0, 0, 0, 0.7);
}

.board h1 {
    color: #ff2a24;
    font-size: 30px;
    margin-bottom: 10px;
}

.subtitle {
    color: #ccc;
    margin-bottom: 18px;
}

.controls-info {
    background: rgba(0, 0, 0, 0.35);
    padding: 15px 18px;
    border-radius: 8px;
    text-align: left;
    line-height: 1.7;
    margin-bottom: 24px;
    border-left: 4px solid #e10600;
    font-size: 14px;
}

button {
    background: #e10600;
    color: #fff;
    border: none;
    padding: 14px 36px;
    font-size: 17px;
    font-weight: bold;
    border-radius: 8px;
    cursor: pointer;
    transition: 0.2s;
}

button:hover {
    background: #ff241d;
    transform: scale(1.04);
}

.center-banner {
    position: fixed;
    top: 28%;
    left: 50%;
    transform: translateX(-50%);
    font-size: 46px;
    font-weight: 900;
    font-style: italic;
    color: #ffd500;
    text-shadow: 0 3px 12px rgba(0, 0, 0, 0.9), 0 0 20px rgba(255, 180, 0, 0.7);
    z-index: 12;
    letter-spacing: 3px;
}

#top-hud {
    position: fixed;
    top: 16px;
    left: 20px;
    right: 20px;
    display: flex;
    justify-content: space-between;
    gap: 12px;
    z-index: 10;
    pointer-events: none;
}

.top-box {
    background: rgba(18, 20, 26, 0.82);
    border: 1px solid rgba(255, 255, 255, 0.16);
    border-radius: 8px;
    padding: 8px 14px;
    font-size: 14px;
    font-weight: bold;
    display: flex;
    align-items: center;
    gap: 8px;
}

.top-box span {
    color: #00e1ff;
}

.mini-bar {
    width: 90px;
    height: 10px;
    background: #2c2f38;
    border-radius: 6px;
    overflow: hidden;
}

.tire-fill {
    height: 100%;
    width: 100%;
    background: #2ecc71;
    transition: width 0.1s;
}

.boost-fill {
    height: 100%;
    width: 0%;
    background: #00d2ff;
    transition: width 0.1s;
}

/* Đồng hồ vòng tròn ở giữa dưới */
#speed-gauge {
    position: fixed;
    bottom: 24px;
    left: 50%;
    transform: translateX(-50%);
    z-index: 10;
    pointer-events: none;
}

.gauge-ring {
    position: relative;
    width: 156px;
    height: 156px;
    border-radius: 50%;
    background: rgba(15, 17, 22, 0.55);
    border: 2px solid rgba(255, 255, 255, 0.35);
    display: flex;
    justify-content: center;
    align-items: center;
    box-shadow: 0 0 25px rgba(0, 0, 0, 0.6);
}

.rpm-arc {
    position: absolute;
    inset: -2px;
    border-radius: 50%;
    background: conic-gradient(#ff241d 0deg, #ff241d 40deg, transparent 40deg);
    -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 6px), #000 calc(100% - 5px));
    mask: radial-gradient(farthest-side, transparent calc(100% - 6px), #000 calc(100% - 5px));
    transform: rotate(-120deg);
}

.gauge-inner {
    text-align: center;
    line-height: 1.15;
}

.gear-label {
    font-size: 10px;
    letter-spacing: 1px;
    color: #ddd;
}

.gear-val {
    font-size: 26px;
    font-weight: 800;
    color: #fff;
}

.assists {
    display: flex;
    gap: 6px;
    justify-content: center;
    font-size: 9px;
    font-weight: bold;
    color: #ffd500;
    margin: 3px 0;
}

.kmh-label {
    font-size: 10px;
    color: #ccc;
}

.kmh-val {
    font-size: 22px;
    font-weight: 800;
    color: #fff;
}

.alert {
    position: fixed;
    top: 72px;
    left: 50%;
    transform: translateX(-50%);
    background: rgba(225, 6, 0, 0.92);
    padding: 8px 20px;
    border-radius: 20px;
    font-size: 13px;
    font-weight: bold;
    z-index: 12;
}

.alert.pit-ok {
    background: #ffd500;
    color: #111;
}
