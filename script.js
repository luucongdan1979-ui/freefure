(() => {
'use strict';
const $ = s => document.querySelector(s);
// Đường dẫn tính theo vị trí script.js nên chạy đúng ở sub-path (vd /freefure/)
const BASE = document.currentScript.src;
const url = f => new URL(f, BASE).href;
const fallback = t => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"><rect width="128" height="128" fill="#7a2430"/><text x="64" y="76" font-size="32" fill="#fff" text-anchor="middle">${t}</text></svg>`);
document.querySelectorAll('img[data-img]').forEach(im => {
  im.onerror = () => { im.onerror = null; im.src = fallback('SỮA'); };
  im.src = url(im.dataset.img);
});
const face = new Image();
const setFace = src => document.documentElement.style.setProperty('--face', `url("${src}")`);
face.onload = () => setFace(face.src);
face.onerror = () => setFace(fallback('HƯNG'));
face.src = url('hien.png');
document.body.classList.toggle('touch', matchMedia('(pointer:coarse)').matches);

const renderer = new THREE.WebGLRenderer({ canvas: $('#game'), antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x141a2e);
const camera = new THREE.PerspectiveCamera(75, 1, .1, 90);
camera.rotation.order = 'YXZ';
const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
addEventListener('resize', resize); resize();
scene.add(new THREE.HemisphereLight(0xdde6ff, 0x40384a, .55));

const S = 16, H = 4, R = .35;
const ROOMS = [ // theo thứ tự đường đi: [tên, cột, hàng, màu sàn, màu đèn]
  ['Sảnh Chính',0,0,'#b9a88a',0xffe2b0], ['Phòng Học A',1,0,'#8fa98b',0xe8ffd8], ['Phòng Tin 1',2,0,'#6f7f9e',0x66aaff],
  ['Thư Viện',2,1,'#8a6248',0xffb066], ['Kho Thiết Bị',1,1,'#77777a',0xd0d0ff], ['Lối Thoát',0,1,'#4f8a75',0x66ffaa]];

let solids = [], doors = [], keys = [], blink = [], spin = [];
const geo = new THREE.BoxGeometry(1,1,1), mats = {};
const mat = (c, glow) => mats[c + '' + !!glow] ||= glow ? new THREE.MeshBasicMaterial({color:c}) : new THREE.MeshLambertMaterial({color:c});
function box(x,y,z,w,h,d,c,glow,solid) { // y = mặt đáy
  const m = new THREE.Mesh(geo, mat(c,glow));
  m.scale.set(w,h,d); m.position.set(x,y+h/2,z); scene.add(m);
  if (solid) solids.push({x1:x-w/2,x2:x+w/2,z1:z-d/2,z2:z+d/2,top:y+h});
  return m;
}
function barrel(x,z,c) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(.45,.45,1,14), mat(c));
  m.position.set(x,.5,z); scene.add(m);
  box(x,.75,z,.95,.06,.95,0x333333);
  solids.push({x1:x-.4,x2:x+.4,z1:z-.4,z2:z+.4,top:1});
}
function table(x,z) {
  box(x,.78,z,2,.12,1.2,0xa8713d);
  [-.85,.85].forEach(a => [-.45,.45].forEach(b => box(x+a,0,z+b,.12,.78,.12,0x4a3320)));
  solids.push({x1:x-1,x2:x+1,z1:z-.6,z2:z+.6,top:.9});
  box(x+1.7,0,z,1,.35,1,0xc49a5a,false,true); // pallet làm bậc
  box(x-.7,.9,z,.08,.35,.08,0x222222); box(x-.7,1.25,z,.3,.15,.3,0xfff0a0,true); // đèn bàn
}
function floorMat(color) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = color; g.fillRect(0,0,64,64);
  g.fillStyle = '#ffffff1c'; g.fillRect(0,0,32,32); g.fillRect(32,32,32,32);
  g.strokeStyle = '#0006'; g.strokeRect(0,0,32,32); g.strokeRect(32,32,32,32);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(8,8);
  return new THREE.MeshLambertMaterial({map:t});
}
function wall(x,z,w,d) {
  box(x,0,z,w,H,d,0xd8d2c4,false,true);
  box(x,0,z,w+.08,.3,d+.08,0x5a4636); // viền chân tường
}

ROOMS.forEach(([name,cx,cz,fc,lc], i) => {
  const ox = cx*S, oz = cz*S, at = (x,z) => [ox+x, oz+z];
  const f = new THREE.Mesh(new THREE.PlaneGeometry(S,S), floorMat(fc));
  f.rotation.x = -Math.PI/2; f.position.set(ox+8,0,oz+8); scene.add(f);
  box(ox+8,H,oz+8,S,.1,S,0x363d5c);
  [4,12].forEach(x => box(ox+x,H-.08,oz+8,.4,.08,9,0xfff6d8,true));
  const l = new THREE.PointLight(lc,.8,18); l.position.set(ox+8,3.4,oz+8); scene.add(l);
  box(ox+8,.005,oz+8,4,.01,3,[0x9b2d30,0x2d5c9b,0x22304f,0x6b2d5c,0x55524a,0x1f6b4a][i]); // thảm
  table(...at(3.5,3.5));
  [[1.2,14.8],[14.8,1.2]].forEach(([x,z]) => { // cột đèn
    box(ox+x,0,oz+z,.15,2.4,.15,0x222222,false,true); box(ox+x,2.4,oz+z,.5,.4,.5,lc,true);
  });
  box(...[ox+12,0,oz+1,1.6,1,.8], 0x7d8a99,false,true); // tủ hồ sơ (đứng được)
  [.3,.65].forEach(y => box(ox+12,y,oz+1.42,1.4,.04,.04,0x222222));
  if (i===1) [[11,4],[4,11],[12,11]].forEach(p => table(...at(...p)));
  if (i===3 || i===0) [11,14].forEach(z => { // kệ sách
    box(ox+3,0,oz+z,4,2.4,.6,0x6b4226,false,true);
    for (let y=.3;y<2;y+=.7) for (let k=0;k<14;k++)
      [-.33,.33].forEach(s => box(ox+1.3+k*.26,y,oz+z+s,.18,.35+(k%3)*.08,.1,[0xd9483b,0x3b82d9,0xe0b93a,0x3fa66a][(k+z)%4]));
  });
  if (i===2) [11,12.6,14.2].forEach(x => { // server rack
    box(ox+x,0,oz+12.5,1,2.6,1,0x1b1f2a,false,true);
    for (let y=.4;y<2.4;y+=.35) blink.push(box(ox+x-.2,y,oz+11.98,.1,.08,.04,y>1.2?0x33ff77:0xffaa22,true));
  });
  if (i===4 || i===5) {
    [[11,12],[12.2,12],[11.6,13.2]].forEach(p => barrel(...at(...p), i===4?0x2f6fb0:0xb8442f));
    box(ox+4,0,oz+12,2,.3,2,0xc49a5a,false,true); box(ox+4,.3,oz+12.3,1.4,.6,1.2,0xb08850,false,true);
  }
  // đèn thoát hiểm
  blink.push(box(ox+8,3.2,oz+.3,1.2,.4,.1,0x22ff66,true));
  const b = box(ox+8,3.75,oz+8,.9,.12,.18,0xff3333,true); if (i>=4) spin.push(b); else b.visible = false;
});

// Tường ngoài và tường ngăn
wall(24,0,48,.4); wall(24,32,48,.4); wall(0,16,.4,32); wall(48,16,.4,32);
const DOORS = [[16,8,0],[32,8,0],[40,16,1],[32,24,0],[16,24,0]]; // x,z,nằm ngang
const lines = [[16,8,0],[32,8,0],[16,24,0],[32,24,0],[8,16,1],[24,16,1],[40,16,1]];
lines.forEach(([x,z,h]) => {
  const open = DOORS.some(d => d[0]===x && d[1]===z);
  const seg = (o,len) => h ? wall(x+o,z,len,.4) : wall(x,z+o,.4,len);
  if (!open) return seg(0,S);
  seg(-4.75,6.5); seg(4.75,6.5);
});
DOORS.forEach(([x,z,h], i) => {
  const mesh = box(x,0,z,h?3:.3,3.2,h?.3:3,0xc0582b,false,true);
  const col = solids[solids.length-1];
  box(x,3.2,z,h?3:.4,.8,h?.4:3,0xd8d2c4);
  doors.push({x,z,mesh,col,open:false,i});
  const r = ROOMS[i], k = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.18,.06,8,16), mat(0xffd700,true));
  const stem = new THREE.Mesh(geo, mat(0xffd700,true)); stem.scale.set(.08,.45,.08); stem.position.y = -.35;
  k.add(ring,stem); k.position.set(r[1]*S+3.5, 1.55, r[2]*S+3.5); scene.add(k); // trên bàn
  keys.push({mesh:k,taken:false});
});
// Cột mốc Lối Thoát
const EXIT = {x:4,z:24};
const beam = new THREE.Mesh(new THREE.CylinderGeometry(.7,.7,H,20,1,true), new THREE.MeshBasicMaterial({color:0x66ffaa,transparent:true,opacity:.45,side:THREE.DoubleSide}));
beam.position.set(EXIT.x,H/2,EXIT.z); scene.add(beam);

// Quái vật: khối hộp dán hien.png
const faceMat = new THREE.MeshBasicMaterial({color:0x7a2430});
new THREE.TextureLoader().load(url('hien.png'), t => { faceMat.map = t; faceMat.color.set(0xffffff); faceMat.needsUpdate = true; });
const monster = new THREE.Mesh(new THREE.BoxGeometry(1.2,1.2,1.2), faceMat); scene.add(monster);

const milk = new THREE.Mesh(new THREE.PlaneGeometry(48,32), new THREE.MeshBasicMaterial({color:0xfffaf0,transparent:true,opacity:.75}));
milk.rotation.x = -Math.PI/2; scene.add(milk);
const wave = new THREE.Mesh(new THREE.TorusGeometry(1,.08,6,40), mat(0xffffff,true));
wave.rotation.x = Math.PI/2; scene.add(wave);

let state = 'menu', p, m, time, hitCd, skillT, phase, msgT, yaw, pitch;
const input = {keys:{}, jx:0, jy:0, run:false};
const say = (t,s=2) => { $('#msg').textContent = t; msgT = s; };
function reset() {
  p = {x:6,y:0,z:8,vy:0,ground:true,hp:100}; m = {x:8,z:13.5};
  yaw = -Math.PI/2; pitch = 0; time = 0; hitCd = 0; skillT = 12; phase = 'idle';
  doors.forEach(d => { d.open = false; d.mesh.position.y = 1.6; if (!solids.includes(d.col)) solids.push(d.col); });
  keys.forEach(k => { k.taken = false; k.mesh.visible = true; });
  milk.visible = wave.visible = false; $('#warn').classList.remove('play');
}
function start() {
  reset(); state = 'play';
  $('#menu').hidden = $('#end').hidden = true; $('#hud').hidden = false;
  document.body.classList.add('playing'); say('Tìm chìa khóa trên bàn!',3);
}
function finish(title) {
  state = 'end'; $('#endtitle').textContent = title; $('#end').hidden = false; $('#hud').hidden = true;
  document.body.classList.remove('playing'); $('#warn').classList.remove('play'); release();
}

const hits = (s,x,z,r) => x+r>s.x1 && x-r<s.x2 && z+r>s.z1 && z-r<s.z2;
const blocked = (x,z,y,r) => solids.some(s => s.top > y+.36 && hits(s,x,z,r));
const roomAt = (x,z) => ROOMS.findIndex(r => r[1]===Math.min(2,Math.floor(x/S)) && r[2]===Math.min(1,Math.floor(z/S)));

function openDoor() {
  if (state!=='play') return;
  const d = doors.find(d => !d.open && Math.hypot(p.x-d.x,p.z-d.z) < 2.8);
  if (!d) return say('Không có cửa nào ở gần');
  if (!keys[d.i].taken) return say('Cửa khóa! Tìm chìa trong ' + ROOMS[d.i][0]);
  d.open = true; solids.splice(solids.indexOf(d.col),1); say('Đã mở cửa');
}
const jump = () => { if (state==='play' && p.ground) { p.vy = 6.5; p.ground = false; } };

function moveMonster(dt) {
  if (time < 6) return;
  const mr = roomAt(m.x,m.z), pr = roomAt(p.x,p.z);
  let tx = p.x, tz = p.z;
  if (mr !== pr) { // đi qua cửa về phía phòng người chơi
    const dir = Math.sign(pr-mr), [dx,dz] = DOORS[dir>0 ? mr : mr-1];
    const next = ROOMS[mr+dir], here = ROOMS[mr];
    const ux = next[1]-here[1], uz = next[2]-here[2];
    const off = ux ? Math.abs(m.z-dz) : Math.abs(m.x-dx);
    const k = off < .7 ? 1.5 : -1.5; // canh giữa cửa rồi mới đi qua
    tx = dx+ux*k; tz = dz+uz*k;
  }
  const a = Math.atan2(tz-m.z, tx-m.x), sp = (phase==='wave'?1.6:2.8)*dt;
  for (const t of [0,.8,-.8,1.6,-1.6]) { // lách vật cản
    const x = m.x+Math.cos(a+t)*sp, z = m.z+Math.sin(a+t)*sp;
    if (!blocked(x,z,0,.55)) { m.x = x; m.z = z; break; }
  }
}

function update(dt) {
  time += dt; hitCd -= dt;
  const k = input.keys;
  let fw = (k.KeyW||k.ArrowUp?1:0) - (k.KeyS||k.ArrowDown?1:0) - input.jy;
  let sd = (k.KeyD||k.ArrowRight?1:0) - (k.KeyA||k.ArrowLeft?1:0) + input.jx;
  const len = Math.max(1, Math.hypot(fw,sd)), sp = (k.ShiftLeft||input.run ? 6.5 : 4)*dt/len;
  const dx = (-Math.sin(yaw)*fw + Math.cos(yaw)*sd)*sp, dz = (-Math.cos(yaw)*fw - Math.sin(yaw)*sd)*sp;
  if (!blocked(p.x+dx,p.z,p.y,R)) p.x += dx;
  if (!blocked(p.x,p.z+dz,p.y,R)) p.z += dz;
  const floor = solids.reduce((h,s) => s.top<=p.y+.36 && hits(s,p.x,p.z,R*.7) ? Math.max(h,s.top) : h, 0);
  p.vy -= 18*dt; p.y += p.vy*dt;
  p.ground = p.y <= floor;
  if (p.ground) { p.y = floor; p.vy = 0; }

  keys.forEach((key,i) => {
    if (!key.taken && Math.hypot(p.x-key.mesh.position.x, p.z-key.mesh.position.z) < 1.7) {
      key.taken = true; key.mesh.visible = false; say('Nhặt được chìa khóa ' + ROOMS[i][0]);
    }
    key.mesh.rotation.y += 2*dt;
  });
  doors.forEach(d => { if (d.open && d.mesh.position.y > -1.7) d.mesh.position.y -= 3*dt; });

  moveMonster(dt);
  monster.position.set(m.x, 1+Math.sin(time*4)*.12, m.z);
  monster.rotation.y = Math.atan2(p.x-m.x, p.z-m.z);
  if (time>6 && hitCd<=0 && p.y<1.6 && Math.hypot(p.x-m.x,p.z-m.z)<1.2) {
    p.hp -= 40; hitCd = 1.5; $('#hurt').style.opacity = 1; say('SigMa Hưng tóm được bạn!');
  }

  skillT -= dt;
  if (skillT <= 0) {
    if (phase==='idle') {
      phase = 'warn'; skillT = 1;
      const w = $('#warn'); w.classList.remove('play'); void w.offsetWidth; w.classList.add('play');
    } else if (phase==='warn') { phase = 'wave'; skillT = 5; $('#warn').classList.remove('play'); }
    else { phase = 'idle'; skillT = 14; }
  }
  milk.visible = wave.visible = phase==='wave';
  if (phase==='wave') {
    milk.position.set(24, .18+Math.sin(time*5)*.03, 16);
    wave.position.set(m.x,.25,m.z); wave.scale.setScalar(1+(time*6)%9);
    const safe = p.ground && p.y >= .25;
    if (!safe) p.hp -= 5*dt;
    if (msgT<=0) say(safe ? 'An toàn trên cao' : 'Đang ngập sữa! -5 HP/s', .2);
  }
  if (hitCd < 1.2) $('#hurt').style.opacity = 0;
  if ((msgT -= dt) <= 0) $('#msg').textContent = '';
  $('#hp').style.width = Math.max(0,p.hp)+'%';
  $('#hptext').textContent = Math.ceil(Math.max(0,p.hp))+' HP';
  const r = roomAt(p.x,p.z);
  $('#room').textContent = `Phòng ${r+1}: ${ROOMS[r][0]}`;
  $('#keys').textContent = `Chìa khóa ${keys.filter(k=>k.taken).length}/5`;
  if (p.hp <= 0) finish('Bạn đã bị hạ gục');
  else if (Math.hypot(p.x-EXIT.x,p.z-EXIT.z) < 1) finish('Bạn đã thoát khỏi mê cung!');
}

// ---- Điều khiển ----
addEventListener('keydown', e => {
  input.keys[e.code] = true;
  if (state!=='play') return;
  if (e.code==='Space') { e.preventDefault(); jump(); }
  if (e.code==='KeyF' && !e.repeat) openDoor();
});
addEventListener('keyup', e => input.keys[e.code] = false);
const cv = $('#game');
let look = null;
cv.addEventListener('pointerdown', e => { if (!look) { look = {id:e.pointerId,x:e.clientX,y:e.clientY}; cv.setPointerCapture(e.pointerId); } });
cv.addEventListener('pointermove', e => {
  if (!look || e.pointerId!==look.id || state!=='play') return;
  yaw -= (e.clientX-look.x)*.005; pitch = Math.max(-1.2,Math.min(1.2,pitch-(e.clientY-look.y)*.004));
  look.x = e.clientX; look.y = e.clientY;
});
['pointerup','pointercancel','lostpointercapture'].forEach(n => cv.addEventListener(n, e => { if (look && e.pointerId===look.id) look = null; }));

const joy = $('#joy'), knob = joy.firstElementChild;
let joyId = null;
function stick(e) {
  const r = joy.getBoundingClientRect();
  let x = (e.clientX-r.left-r.width/2)/45, y = (e.clientY-r.top-r.height/2)/45;
  const l = Math.max(1,Math.hypot(x,y)); x/=l; y/=l;
  input.jx = x; input.jy = y; knob.style.transform = `translate(${x*40}px,${y*40}px)`;
}
function joyEnd() { joyId = null; input.jx = input.jy = 0; knob.style.transform = ''; }
joy.addEventListener('pointerdown', e => { joyId = e.pointerId; joy.setPointerCapture(joyId); stick(e); });
joy.addEventListener('pointermove', e => { if (e.pointerId===joyId) stick(e); });
['pointerup','pointercancel'].forEach(n => joy.addEventListener(n, joyEnd));
const runBtn = $('#bRun');
runBtn.addEventListener('pointerdown', () => { input.run = !input.run; runBtn.classList.toggle('on',input.run); }); // bật/tắt
$('#bOpen').addEventListener('pointerdown', openDoor);
$('#bJump').addEventListener('pointerdown', jump);
function release() { input.keys = {}; input.run = false; runBtn.classList.remove('on'); joyEnd(); look = null; }
addEventListener('blur', release);

document.querySelectorAll('.tab').forEach(b => b.onclick = () => {
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on',t===b));
  $('#play').hidden = b.dataset.tab!=='play'; $('#info').hidden = b.dataset.tab!=='info';
});
$('#start').onclick = $('#again').onclick = start;
$('#home').onclick = () => { state = 'menu'; $('#end').hidden = true; $('#menu').hidden = false; };
$('#skip').onclick = () => document.body.classList.add('portraitok');

reset();
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime;
  const paused = getComputedStyle($('#rotate')).display !== 'none';
  if (state==='play' && !paused) update(dt);
  blink.forEach((b,i) => b.visible = Math.sin(t*3+i*1.7) > -.6);
  spin.forEach(s => s.rotation.y = t*6);
  camera.position.set(p.x, p.y+1.6, p.z);
  camera.rotation.set(pitch, yaw, 0);
  renderer.render(scene, camera);
});
})();
