// ══════════════════════════════════════════════════════════════
//  마을 꾸미기: 잔디 · 흙길 · 분수 광장 · 기관별 마을 건물 · 가로등 · 나무 · 구름
// ══════════════════════════════════════════════════════════════
import * as THREE from 'three';
import { toon, outline, makeLabel } from './world.js';
import { placeModel } from './models.js';

export function grassTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#8fd16a'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 18; i++) { // 진한/연한 잔디 얼룩
    const cx = Math.random() * 256, cy = Math.random() * 256, r = 12 + Math.random() * 26;
    x.fillStyle = Math.random() < .5 ? 'rgba(120,190,85,.55)' : 'rgba(170,225,125,.55)';
    x.beginPath(); x.ellipse(cx, cy, r, r * .7, Math.random() * 3, 0, 7); x.fill();
  }
  for (let i = 0; i < 160; i++) { // 풀잎
    const cx = Math.random() * 256, cy = Math.random() * 256;
    x.strokeStyle = Math.random() < .5 ? 'rgba(90,160,70,.7)' : 'rgba(190,235,150,.8)'; x.lineWidth = 1.6;
    x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + (Math.random() - .5) * 3, cy - 5); x.stroke();
  }
  for (let i = 0; i < 26; i++) { // 작은 꽃
    x.fillStyle = ['#ffffff', '#ffe066', '#ff9ec4', '#c9a7ff'][i % 4];
    x.beginPath(); x.arc(Math.random() * 256, Math.random() * 256, 2.2, 0, 7); x.fill();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(16, 16);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export function cobbleTexture(base = '#e9e1d0', stone = '#d3c9b6') {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, 128, 128);
  for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) {
    const ox = col * 16 + (row % 2) * 8, oy = row * 16;
    x.fillStyle = stone; x.beginPath(); x.ellipse(ox + 8, oy + 8, 6.5, 5.5, 0, 0, 7); x.fill();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// 박공지붕 (용마루가 x축 방향)
function gableRoof(w, d, h, color) {
  const s = new THREE.Shape(); s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.lineTo(0, h); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false });
  geo.translate(0, 0, -w / 2); geo.rotateY(Math.PI / 2);
  return outline(new THREE.Mesh(geo, toon(color)), 1.03);
}
export function fence(len) {
  const g = new THREE.Group(), m = toon(0xfffaf0);
  for (let x = 0; x <= len + 0.01; x += 0.45) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.9, 0.08), m); p.position.set(x, 0.45, 0); g.add(p);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.16, 4), m); tip.position.set(x, 0.98, 0); tip.rotation.y = Math.PI / 4; g.add(tip);
  }
  for (const y of [0.3, 0.68]) { const r = new THREE.Mesh(new THREE.BoxGeometry(len + 0.1, 0.08, 0.06), m); r.position.set(len / 2, y, -0.06); g.add(r); }
  return g;
}

// ── 분수 (뇌 광장 모델을 못 불러올 때 대신) ──
export function makeFountain(world, scene) {
  const g = new THREE.Group();
  const stone = toon(0xd9d2c5);
  const basin = outline(new THREE.Mesh(new THREE.CylinderGeometry(3.7, 3.9, 0.9, 40), stone), 1.03); basin.position.y = 0.45; g.add(basin);
  const water = new THREE.Mesh(new THREE.CircleGeometry(3.35, 40), toon(0x63c7f2, { emissive: 0x0a3550 }));
  water.rotation.x = -Math.PI / 2; water.position.y = 0.86; g.add(water);
  const pillar = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.7, 2.4, 16), stone)); pillar.position.y = 1.6; g.add(pillar);
  const bowl = outline(new THREE.Mesh(new THREE.CylinderGeometry(1.3, 0.55, 0.45, 24), stone)); bowl.position.y = 2.9; g.add(bowl);
  const bw = new THREE.Mesh(new THREE.CircleGeometry(1.15, 24), toon(0x63c7f2, { emissive: 0x0a3550 })); bw.rotation.x = -Math.PI / 2; bw.position.y = 3.13; g.add(bw);
  // 떨어지는 물방울
  const dropMat = new THREE.MeshBasicMaterial({ color: 0xbfeaff });
  const drops = [];
  for (let i = 0; i < 14; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 4), dropMat); g.add(d); drops.push({ d, a: i / 14 * Math.PI * 2, ph: Math.random() }); }
  world.anims.push(t => drops.forEach(o => {
    const u = (t * 0.9 + o.ph) % 1;
    const r = 1.25 + u * 1.3;
    o.d.position.set(Math.cos(o.a) * r, 3.1 - u * u * 2.3, Math.sin(o.a) * r);
  }));
  scene.add(g);
  return g;
}
export function makeStump(color) {
  const g = new THREE.Group();
  const s = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.45, 14), toon(0xb07a4a)), 1.05); s.position.y = 0.22; g.add(s);
  const top = new THREE.Mesh(new THREE.CircleGeometry(0.6, 14), toon(0xe8c08a)); top.rotation.x = -Math.PI / 2; top.position.y = 0.455; g.add(top);
  const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.1, 14), toon(color)); cushion.position.y = 0.5; g.add(cushion);
  return g;
}

// ── 기관 구역의 마을 건물 ──
const BUILDINGS = {
  lungs:     { name: '🌬️ 바람 방앗간', wall: 0xf4e1c1, roof: 0x7fb3d5 },
  brain:     { name: '📚 생각 도서관', wall: 0xece2f8, roof: 0xb79ce0, dome: true },
  digestive: { name: '🍳 냠냠 식당',   wall: 0xfff0d6, roof: 0xe76f51 },
  excretory: { name: '💧 맑은물 정수장', wall: 0xdcf1ff, roof: 0x4ea8de },
  bone:      { name: '🏋️ 튼튼 체육관', wall: 0xf5f3ea, roof: 0xf4a261 },
  vessel:    { name: '📮 순환 우체국', wall: 0xffe4e1, roof: 0xd62828 },
};
export function makeZoneBuilding(world, scene, id, cx, cz, a, color = 0xffd6e0, name = '') {
  const B = BUILDINGS[id], W = 7, H = 4.2, D = 5;
  const g = new THREE.Group();
  const body = outline(new THREE.Mesh(new THREE.BoxGeometry(W, H, D), toon(B.wall)), 1.02); body.position.y = H / 2; g.add(body);
  const beamMat = toon(0x8b5a3c);
  for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.3, H, 0.3), beamMat); p.position.set(sx * (W / 2 - 0.05), H / 2, D / 2 - 0.05); g.add(p); }
  if (B.dome) {
    const dome = outline(new THREE.Mesh(new THREE.SphereGeometry(3.1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), toon(B.roof)), 1.03); dome.position.y = H; g.add(dome);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.0, 8), toon(0xffd23f)); tip.position.y = H + 3.5; g.add(tip);
  } else { const roof = gableRoof(W + 0.8, D + 0.8, 2.6, B.roof); roof.position.y = H; g.add(roof); }
  // 문 · 창문 · 간판
  const door = outline(new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.4, 0.15), toon(0xa86b42)), 1.04); door.position.set(0, 1.2, D / 2 + 0.05); g.add(door);
  const winMat = new THREE.MeshBasicMaterial({ color: 0xbfe8ff });
  world.lampMats.push({ mat: winMat, day: 0xbfe8ff, night: 0xffd166 });
  for (const sx of [-2.3, 2.3]) {
    const w = outline(new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.1, 0.1), winMat), 1.12); w.position.set(sx, 2.3, D / 2 + 0.05); g.add(w);
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.3, 0.4), toon(0x9c6644)); box.position.set(sx, 1.6, D / 2 + 0.2); g.add(box);
    for (let k = -1; k <= 1; k++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), toon([0xff6f91, 0xffd23f, 0xffffff][k + 1])); f.position.set(sx + k * 0.42, 1.85, D / 2 + 0.2); g.add(f); }
  }
  const sign = makeLabel(B.name, { size: 0.75, bg: 'rgba(120,75,40,.95)', depthTest: true }); sign.position.set(0, 3.45, D / 2 + 0.3); g.add(sign);

  // 건물별 특징
  if (id === 'lungs') { // 풍차
    const hub = new THREE.Group(); hub.position.set(0, H + 1.3, D / 2 + 0.6); g.add(hub);
    for (let k = 0; k < 4; k++) {
      const arm = new THREE.Group(); arm.rotation.z = k * Math.PI / 2; hub.add(arm);
      const blade = outline(new THREE.Mesh(new THREE.BoxGeometry(1.0, 3.4, 0.1), toon(0xfffaf0)), 1.06); blade.position.y = 2.0; arm.add(blade);
      const rod = new THREE.Mesh(new THREE.BoxGeometry(0.15, 3.8, 0.12), beamMat); rod.position.y = 1.9; arm.add(rod);
    }
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 8), toon(0xc0614a)); hub.add(cap);
    world.anims.push((t, dt) => { hub.rotation.z += dt * 0.9; });
  } else if (id === 'brain') { // 시계
    const face = outline(new THREE.Mesh(new THREE.CircleGeometry(0.9, 24), toon(0xffffff)), 1.12); face.position.set(0, H + 1.6, 2.75); face.rotation.x = -0.35; g.add(face);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.7, 0.04), toon(0x333333)); hand.geometry.translate(0, 0.3, 0); hand.position.set(0, 0, 0.03); face.add(hand);
    world.anims.push(t => { hand.rotation.z = -t * 0.5; });
  } else if (id === 'digestive') { // 줄무늬 차양
    for (let k = 0; k < 8; k++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(W / 8, 0.08, 1.6), toon(k % 2 ? 0xffffff : 0xe63946)); s.position.set(-W / 2 + W / 16 + k * W / 8, 3.0, D / 2 + 0.75); s.rotation.x = 0.35; g.add(s);
    }
  } else if (id === 'excretory') { // 물레방아
    const wheel = new THREE.Group(); wheel.position.set(W / 2 + 0.5, 1.8, 0); g.add(wheel);
    const rim = outline(new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.18, 8, 24), toon(0x8b5a3c))); rim.rotation.y = Math.PI / 2; wheel.add(rim);
    for (let k = 0; k < 8; k++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.6, 3.4, 0.12), toon(0xa86b42)); p.rotation.set(k * Math.PI / 8, 0, 0); p.rotation.order = 'YXZ'; p.rotation.y = Math.PI / 2; wheel.add(p); }
    const pond = new THREE.Mesh(new THREE.CircleGeometry(2.2, 24), toon(0x63c7f2, { emissive: 0x0a3550 })); pond.rotation.x = -Math.PI / 2; pond.position.set(W / 2 + 1.2, 0.04, 1.2); g.add(pond);
    world.anims.push((t, dt) => { wheel.rotation.x += dt * 0.8; });
  } else if (id === 'bone') { // 지붕 위 아령
    const db = new THREE.Group(); db.position.set(0, H + 3.0, 0); g.add(db);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 3, 8), toon(0x888888)); bar.rotation.z = Math.PI / 2; db.add(bar);
    for (const s of [-1, 1]) { const w = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.4, 16), toon(0x4a4e69))); w.rotation.z = Math.PI / 2; w.position.x = s * 1.3; db.add(w); }
    world.anims.push(t => { db.position.y = H + 3.0 + Math.sin(t * 2) * 0.25; });
  } else if (id === 'vessel') { // 빨간 우체통 + 택배 상자
    const post = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.4, 14), toon(0xe63946))); post.position.set(W / 2 + 0.9, 0.7, D / 2 - 0.3); g.add(post);
    const cap = outline(new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), toon(0xe63946))); cap.position.set(W / 2 + 0.9, 1.4, D / 2 - 0.3); g.add(cap);
    for (let k = 0; k < 3; k++) { const b = outline(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.9), toon(0xd9a066))); b.position.set(-W / 2 - 0.8, 0.35 + (k === 2 ? 0.7 : 0), (k === 1 ? 1 : 0) - 0.4); g.add(b); }
  }
  const out = 12.5; // 구역 가운데에서 건물(방) 가운데까지 (방 뒤쪽이 마을 울타리에 닿지 않게)
  const x = cx + Math.cos(a) * out, z = cz + Math.sin(a) * out;
  const holder = new THREE.Group(); holder.add(g);
  holder.position.set(x, 0, z);
  holder.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a)); // 앞면이 마을 가운데를 봄
  scene.add(holder);

  // Tripo3D 기관 건물로 바꾸기 (불러오면 상자 건물은 숨김, 실패하면 그대로 둠)
  const M = ORGAN_MODELS[id];
  holder.updateMatrixWorld(true);
  for (const m of M || []) if (m.dx) { // 옆에 따로 선 장식 건물도 부딪히게 (나무가 그 자리에 안 생기게 미리)
    const p = holder.localToWorld(new THREE.Vector3(m.dx, 0, m.dz || 0));
    world.colliders.push({ x: p.x, z: p.z, r: m.size * 0.4 });
  }
  if (M) Promise.all(M.map(m => placeModel(holder, m.file, m.size, organMat).then(r => {
    r.mesh.position.x += m.dx || 0; r.mesh.position.z += m.dz || 0; r.mesh.rotation.y = m.ry || 0;
    return r;
  }))).then(() => { g.visible = false; }).catch(e => console.warn('기관 건물 모델을 못 불러옴:', id, e));

  // 건물 안 미션 방 (벽에는 문 하나, 안에 들어가면 바깥 건물은 숨김)
  return makeRoom(world, scene, id, holder, color, name);
}

// 기관 구역별 Tripo 모델 (앞면 = +Z = 구역 가운데 쪽). dx가 있으면 옆에 세우는 장식 건물
const ORGAN_MODELS = {
  lungs:     [{ file: 'b_lungs', size: 13.5 }],
  brain:     [{ file: 'b_sensory', size: 13 }],
  digestive: [{ file: 'b_stomach', size: 13.5 }],
  excretory: [{ file: 'b_kidney', size: 13.5 }],
  bone:      [{ file: 'b_bone_muscle', size: 14 }],
  vessel:    [{ file: 'b_heart', size: 13.5 }],
};

// ── 🚪 건물 안 미션 방 ──
export const ROOM_R = 7;   // 방 반지름 (건물 모델 반지름보다 조금 커서, 밖에서는 벽이 안 보임)
const ROOM_H = 6;
const DOOR_HALF = 2.4;       // 문 너비의 절반
function makeRoom(world, scene, id, holder, color, name) {
  const R = ROOM_R;
  const inner = new THREE.Group();
  inner.position.copy(holder.position); inner.rotation.copy(holder.rotation);
  inner.visible = false; scene.add(inner);
  const gap = Math.asin(DOOR_HALF / R); // 문 쪽(+Z)은 벽이 없음
  const wallGeo = new THREE.CylinderGeometry(R, R, ROOM_H, 56, 1, true, gap, Math.PI * 2 - gap * 2);
  const wall = new THREE.Mesh(wallGeo, toon(0xfff6ea, { side: THREE.DoubleSide })); wall.position.y = ROOM_H / 2; inner.add(wall);
  const wains = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.04, R - 0.04, 1.3, 56, 1, true, gap, Math.PI * 2 - gap * 2), toon(color, { side: THREE.DoubleSide }));
  wains.position.y = 0.65; inner.add(wains);
  const trim = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.06, R - 0.06, 0.18, 56, 1, true, gap, Math.PI * 2 - gap * 2), toon(0x8b5a3c, { side: THREE.DoubleSide }));
  trim.position.y = 1.35; inner.add(trim);
  const fc = cobbleTexture('#fbf3e4', '#eee0c8'); fc.repeat.set(6, 6);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(R, 56), toon(0xffffff, { map: fc })); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.05; inner.add(floor);
  const rug = new THREE.Mesh(new THREE.CircleGeometry(3.2, 40), toon(color)); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.06, 0.5); inner.add(rug);
  const ceil = new THREE.Mesh(new THREE.CircleGeometry(R, 56), toon(new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.55).getHex()));
  ceil.rotation.x = Math.PI / 2; ceil.position.y = ROOM_H; inner.add(ceil);
  // 천장 등 + 둥근 창
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 10), new THREE.MeshBasicMaterial({ color: 0xfff3c4 })); bulb.position.y = ROOM_H - 0.7; inner.add(bulb);
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.6, 6), toon(0x555555)); cord.position.y = ROOM_H - 0.2; inner.add(cord);
  const winMat = new THREE.MeshBasicMaterial({ color: 0xbfe8ff });
  world.lampMats.push({ mat: winMat, day: 0xbfe8ff, night: 0x2b3a6e });
  for (const th of [1.35, 2.2, 4.08, 4.93]) {
    const w = outline(new THREE.Mesh(new THREE.CircleGeometry(0.75, 20), winMat), 1.15);
    w.position.set(Math.sin(th) * (R - 0.08), 3.4, Math.cos(th) * (R - 0.08)); w.lookAt(0, 3.4, 0); inner.add(w);
  }
  const sign = makeLabel(name + ' 안', { size: 0.8, bg: 'rgba(120,75,40,.95)', depthTest: true }); sign.position.set(0, 5.2, -R + 0.4); inner.add(sign);

  // 문틀 (밖에서도 보임: 여기로 들어가요)
  const arch = new THREE.Group(); arch.position.copy(holder.position); arch.rotation.copy(holder.rotation); scene.add(arch);
  const wood = toon(0xa86b42);
  for (const sx of [-1, 1]) { const p = outline(new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.2, 0.45), wood), 1.06); p.position.set(sx * (DOOR_HALF - 0.1), 2.1, R + 0.05); arch.add(p); }
  const beam = outline(new THREE.Mesh(new THREE.BoxGeometry(DOOR_HALF * 2 + 0.6, 0.5, 0.6), wood), 1.05); beam.position.set(0, 4.3, R + 0.05); arch.add(beam);
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(DOOR_HALF * 2 - 0.6, 2.2), toon(color)); mat.rotation.x = -Math.PI / 2; mat.position.set(0, 0.07, R + 1.0); arch.add(mat);
  const enter = makeLabel('🚪 들어가기', { size: 0.7, bg: 'rgba(30,140,90,.92)', depthTest: true }); enter.position.set(0, 5.05, R + 0.4); arch.add(enter);

  // 벽 충돌: 벽을 따라 작은 원을 줄줄이 (문 자리는 비움)
  inner.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  for (let th = gap; th <= Math.PI * 2 - gap + 1e-6; th += 0.6 / R) {
    v.set(Math.sin(th) * R, 0, Math.cos(th) * R); inner.localToWorld(v);
    world.colliders.push({ x: v.x, z: v.z, r: 0.5, wall: true });
  }
  const u = new THREE.Vector3(0, 0, 1).applyQuaternion(inner.quaternion); // 문 방향
  const room = {
    id, x: holder.position.x, z: holder.position.z, R, ux: u.x, uz: u.z, holder, inner, content: [inner],
    /** 방 기준 좌표(문 쪽 +z) → 월드 좌표 */
    local: (lx, lz) => inner.localToWorld(new THREE.Vector3(lx, 0, lz)),
    rotY: holder.rotation.y,
  };
  world.rooms.push(room);
  return room;
}
// 모델 텍스처는 그대로 살리고, 빛은 다른 건물처럼 만화풍 계단으로
const organMat = map => toon(0xffffff, { map });

/** 🧠 뇌 광장: 마을 가운데 회의 장소 (Tripo plaza_brain). 불러오면 onLoaded() */
export function makeBrainPlaza(world, scene, onLoaded) {
  const holder = new THREE.Group(); scene.add(holder);
  placeModel(holder, 'plaza_brain', 9, organMat).then(() => { // 뇌가 살짝 두근두근
    onLoaded && onLoaded();
    world.anims.push(t => { const b = 1 + Math.max(0, Math.sin(t * 2.2)) ** 4 * 0.025; holder.scale.set(b, b, b); });
  }).catch(e => console.warn('뇌 광장 모델을 못 불러옴', e));
  // 회의 때 앉은 자리에서 건너편 친구가 가려지지 않게 반투명으로
  let seeThrough = false;
  world.setPlazaSeeThrough = on => {
    if (on === seeThrough) return; seeThrough = on;
    holder.traverse(o => { if (o.isMesh) { o.material.transparent = on; o.material.opacity = on ? 0.28 : 1; o.material.depthWrite = !on; o.material.needsUpdate = true; } });
  };
  return holder;
}

/** 🛡️ 면역 요새: 의사(면역력)의 상징 건물. 구역 사이 빈 들판에 세움 */
export function makeImmuneFort(world, scene, angleDeg, r) {
  const a = THREE.MathUtils.degToRad(angleDeg);
  const x = Math.cos(a) * r, z = Math.sin(a) * r;
  const holder = new THREE.Group();
  holder.position.set(x, 0, z);
  holder.rotation.y = Math.atan2(-x, -z); // 마을 가운데를 봄
  scene.add(holder);
  world.colliders.push({ x, z, r: 6.5 });
  const lab = makeLabel('🛡️ 면역 요새', { size: 1.6, bg: 'rgba(40,110,200,.85)' }); lab.position.y = 15; holder.add(lab);
  placeModel(holder, 'b_immune', 14, organMat).catch(e => { console.warn('면역 요새 모델을 못 불러옴', e); lab.visible = false; });
  return { x, z, group: holder };
}

// ── 가로등 (밤에 켜짐) ──
const glowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,230,150,1)'); gr.addColorStop(1, 'rgba(255,200,100,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
export function makeLamp(world) {
  const g = new THREE.Group(), dark = toon(0x3d405b);
  const post = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 3.4, 8), dark)); post.position.y = 1.7; g.add(post);
  const top = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.35, 4), dark); top.position.y = 3.95; top.rotation.y = Math.PI / 4; g.add(top);
  if (!world.lampBulb) {
    world.lampBulb = new THREE.MeshBasicMaterial({ color: 0xfff6dd });
    world.lampGlow = new THREE.SpriteMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    world.lampMats.push({ mat: world.lampBulb, day: 0xfff6dd, night: 0xffd166 });
  }
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.42), world.lampBulb); bulb.position.y = 3.55; g.add(bulb);
  const glow = new THREE.Sprite(world.lampGlow); glow.scale.setScalar(2.6); glow.position.y = 3.55; g.add(glow);
  return g;
}

// ── 나무 · 덤불 · 꽃밭 ──
const GREENS = [0x6cc04a, 0x8fd16a, 0x4fa84a, 0x7ccf5a];
export function makeTree(rnd) {
  const g = new THREE.Group();
  const trunk = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.38, 2.2, 8), toon(0x9c6644))); trunk.position.y = 1.1; g.add(trunk);
  const col = rnd() < 0.15 ? 0xffb7c5 : GREENS[Math.floor(rnd() * GREENS.length)]; // 가끔 벚꽃나무
  const m = toon(col);
  for (let k = 0; k < 3; k++) {
    const b = outline(new THREE.Mesh(new THREE.SphereGeometry(1.25 - k * 0.2, 14, 10), m), 1.05);
    b.position.set((k - 1) * 0.65, 2.8 + (k % 2) * 0.55, (k % 2 - 0.5) * 0.6); g.add(b);
  }
  if (col !== 0xffb7c5 && rnd() < 0.4) for (let k = 0; k < 4; k++) { // 사과
    const ap = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), toon(0xe63946)); const aa = rnd() * 6.28;
    ap.position.set(Math.cos(aa) * 1.1, 2.6 + rnd() * 0.8, Math.sin(aa) * 1.1); g.add(ap);
  }
  return g;
}
export function makePine() {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.4, 8), toon(0x8b5a3c)); trunk.position.y = 0.7; g.add(trunk);
  const m = toon(0x3f8f4f);
  for (let k = 0; k < 3; k++) { const c = outline(new THREE.Mesh(new THREE.ConeGeometry(1.5 - k * 0.35, 1.8, 10), m), 1.05); c.position.y = 1.8 + k * 1.0; g.add(c); }
  return g;
}
export function makeBush(rnd) {
  const g = new THREE.Group(), m = toon(GREENS[Math.floor(rnd() * GREENS.length)]);
  for (let k = 0; k < 3; k++) { const b = outline(new THREE.Mesh(new THREE.SphereGeometry(0.6 + rnd() * 0.25, 12, 8), m), 1.06); b.position.set((k - 1) * 0.6, 0.45, (rnd() - .5) * 0.4); g.add(b); }
  if (rnd() < 0.5) for (let k = 0; k < 4; k++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 4), toon([0xffffff, 0xff9ec4, 0xffe066][k % 3])); f.position.set((rnd() - .5) * 1.8, 0.7 + rnd() * 0.4, (rnd() - .5) * 0.8); g.add(f); }
  return g;
}
export function makeFlowers(rnd) {
  const g = new THREE.Group(), cols = [0xff6f91, 0xffd23f, 0xffffff, 0xc9a7ff, 0xff9f1c];
  for (let k = 0; k < 9; k++) {
    const x = (rnd() - .5) * 2.4, z = (rnd() - .5) * 2.4;
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 4), toon(0x4fa84a)); st.position.set(x, 0.2, z); g.add(st);
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), toon(cols[Math.floor(rnd() * cols.length)])); f.position.set(x, 0.43, z); g.add(f);
  }
  return g;
}

// ── 구름 ──
export function makeClouds(world, scene) {
  const holder = new THREE.Group(); scene.add(holder);
  const mat = toon(0xffffff, { fog: false });
  world.cloudMat = mat;
  for (let i = 0; i < 16; i++) {
    const c = new THREE.Group();
    const n = 4 + Math.floor(Math.random() * 3);
    for (let k = 0; k < n; k++) { const s = new THREE.Mesh(new THREE.SphereGeometry(2.2 + Math.random() * 1.6, 12, 8), mat); s.position.set(k * 2.6 - n * 1.3, Math.random() * 1.2, (Math.random() - .5) * 2); s.scale.y = 0.75; c.add(s); }
    const r = 30 + Math.random() * 90, a = Math.random() * Math.PI * 2;
    c.position.set(Math.cos(a) * r, 34 + Math.random() * 18, Math.sin(a) * r); c.rotation.y = Math.random() * 3;
    holder.add(c);
  }
  world.anims.push((t, dt) => { holder.rotation.y += dt * 0.006; });
}
