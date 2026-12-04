// ══════════════════════════════════════════════════════════════
//  3D 월드: 인체 맵, 집, 미션 스테이션, 공 캐릭터
// ══════════════════════════════════════════════════════════════
import * as THREE from 'three';

export const MAP_RADIUS = 44;
export const HOUSE_RING = 17;
export const ZONE_RING = 33;
export const PLAYER_R = 0.8;

const toonGrad = (() => {
  const d = new Uint8Array([90, 170, 255]);
  const t = new THREE.DataTexture(d, 3, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true;
  return t;
})();
export const toon = (color, extra = {}) => new THREE.MeshToonMaterial({ color, gradientMap: toonGrad, ...extra });

// ── 글자 스프라이트 ──
export function makeLabel(text, { size = 1, color = '#fff', bg = 'rgba(0,0,0,.55)', font = 900 } = {}) {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  const fs = 56;
  ctx.font = `${font} ${fs}px 'Apple SD Gothic Neo','Noto Sans KR','Malgun Gothic',sans-serif`;
  const w = Math.ceil(ctx.measureText(text).width) + 40;
  c.width = w; c.height = fs + 30;
  ctx.font = `${font} ${fs}px 'Apple SD Gothic Neo','Noto Sans KR','Malgun Gothic',sans-serif`;
  if (bg) { ctx.fillStyle = bg; roundRect(ctx, 0, 0, w, c.height, 22); ctx.fill(); }
  ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, c.height / 2 + 3);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sp.renderOrder = 10;
  const h = 0.9 * size;
  sp.scale.set(h * w / c.height, h, 1);
  return sp;
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// ── 장소 정의 ──
export const ZONES = [
  { id:'lungs',     name:'🌬️ 폐 · 호흡실',        color:0x8fd3ff, angle:-90 },
  { id:'brain',     name:'🧠 뇌 · 감각 상황실',     color:0xc9a7ff, angle:-30 },
  { id:'digestive', name:'🍎 위·창자 · 소화실',     color:0x9be37a, angle: 30 },
  { id:'excretory', name:'🌊 콩팥 · 배설실',        color:0xffe066, angle: 90 },
  { id:'bone',      name:'💪 뼈·근육 훈련장',       color:0xe6e6e6, angle:150 },
  { id:'vessel',    name:'💓 혈관 · 순환택배',      color:0xff8a8a, angle:210 },
];

export function buildWorld(scene, playerCount) {
  const world = { houses: [], stations: [], zones: [], puddles: [], colliders: [] };

  // 바닥: 몸속 조직
  const ground = new THREE.Mesh(new THREE.CircleGeometry(MAP_RADIUS + 6, 72), toon(0xe7a3a9));
  ground.rotation.x = -Math.PI / 2; ground.name = 'ground';
  scene.add(ground);
  world.ground = ground;

  // 혈관 무늬 (장식)
  const veinMat = toon(0xc9545f);
  for (let i = 0; i < 26; i++) {
    const a = Math.random() * Math.PI * 2, r = 8 + Math.random() * 36, len = 3 + Math.random() * 6;
    const v = new THREE.Mesh(new THREE.PlaneGeometry(0.25, len), veinMat);
    v.rotation.x = -Math.PI / 2; v.rotation.z = Math.random() * Math.PI;
    v.position.set(Math.cos(a) * r, 0.01, Math.sin(a) * r);
    scene.add(v);
  }
  // 바깥 벽 (몸 경계)
  const wall = new THREE.Mesh(new THREE.TorusGeometry(MAP_RADIUS + 3, 2.4, 10, 80), toon(0xb8616b));
  wall.rotation.x = Math.PI / 2; wall.position.y = 0.6;
  scene.add(wall);

  // 중앙: 심장 회의실
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(9, 48), toon(0xff8a9a));
  plaza.rotation.x = -Math.PI / 2; plaza.position.y = 0.02;
  scene.add(plaza);
  const table = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.8, 1.1, 40), toon(0xb3263d));
  table.position.y = 0.55; scene.add(table);
  const heart = makeHeart(); heart.position.set(0, 1.9, 0); scene.add(heart);
  world.heart = heart;
  const pl = makeLabel('💓 심장 · 회의실', { size: 1.4 }); pl.position.set(0, 4.6, 0); scene.add(pl);
  world.colliders.push({ x: 0, z: 0, r: 4.0 });

  // 장소 + 미션 스테이션
  for (const z of ZONES) {
    const a = THREE.MathUtils.degToRad(z.angle);
    const cx = Math.cos(a) * ZONE_RING, cz = Math.sin(a) * ZONE_RING;
    const floor = new THREE.Mesh(new THREE.CircleGeometry(7.5, 40), toon(z.color));
    floor.rotation.x = -Math.PI / 2; floor.position.set(cx, 0.03, cz);
    scene.add(floor);
    const lab = makeLabel(z.name, { size: 1.6 }); lab.position.set(cx, 5.5, cz); scene.add(lab);
    world.zones.push({ ...z, x: cx, z: cz });
    decorateZone(scene, z.id, cx, cz, a);
    // 스테이션 2개 (중심선 좌우)
    const px = -Math.sin(a), pz = Math.cos(a);
    for (const s of [-1, 1]) {
      const sx = cx + px * 3.6 * s - Math.cos(a) * 1.2, sz = cz + pz * 3.6 * s - Math.sin(a) * 1.2;
      const g = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 0.8, 24), toon(0x2b3a55));
      base.position.y = 0.4; g.add(base);
      const screen = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.0, 0.2), toon(0x00e5ff, { emissive: 0x004455 }));
      screen.position.y = 1.4; screen.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a)); g.add(screen);
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.8, 32), new THREE.MeshBasicMaterial({ color: 0xffd700, transparent: true, opacity: 0, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; g.add(ring);
      const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1, 4), new THREE.MeshBasicMaterial({ color: 0xffd700 }));
      arrow.rotation.x = Math.PI; arrow.position.y = 3.2; arrow.visible = false; g.add(arrow);
      g.position.set(sx, 0, sz);
      scene.add(g);
      world.stations.push({ idx: world.stations.length, zone: z.id, zoneName: z.name, x: sx, z: sz, group: g, ring, arrow });
      world.colliders.push({ x: sx, z: sz, r: 1.2 });
    }
  }

  // 집 (플레이어 수만큼, 회의실 둘레)
  for (let i = 0; i < playerCount; i++) {
    const a = (i / playerCount) * Math.PI * 2 + Math.PI / playerCount;
    const hx = Math.cos(a) * HOUSE_RING, hz = Math.sin(a) * HOUSE_RING;
    const g = new THREE.Group();
    const wallMat = toon(0xfff3e0);
    const body = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 4), wallMat); body.position.y = 1.5; g.add(body);
    const roofMat = toon(0x6a4c93);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 2.2, 4), roofMat);
    roof.position.y = 4.1; roof.rotation.y = Math.PI / 4; g.add(roof);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2, 0.15), toon(0x8b5a2b)); door.position.set(0, 1, 2.05); g.add(door);
    const winMat = new THREE.MeshBasicMaterial({ color: 0x444444 });
    for (const sx of [-1.3, 1.3]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), winMat); w.position.set(sx, 1.9, 2.03); g.add(w); }
    // 보디가드 표시 (방패)
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.15, 6), new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: .85 }));
    shield.rotation.x = Math.PI / 2; shield.position.set(0, 1.4, 3.0); shield.visible = false; g.add(shield);
    g.position.set(hx, 0, hz);
    g.rotation.y = Math.atan2(-hx, -hz); // 문이 중앙(회의실)을 향하게
    scene.add(g);
    const doorDir = new THREE.Vector3(-hx, 0, -hz).normalize();
    const doorPos = new THREE.Vector3(hx, 0, hz).addScaledVector(doorDir, 3.2);
    world.houses.push({ idx: i, x: hx, z: hz, group: g, door: doorPos, roofMat, winMat, shield, label: null });
    world.colliders.push({ x: hx, z: hz, r: 2.7 });
  }
  return world;
}

function makeHeart() {
  const s = new THREE.Shape();
  s.moveTo(0, -1); s.bezierCurveTo(-1.6, 0.2, -1, 1.4, 0, 0.7); s.bezierCurveTo(1, 1.4, 1.6, 0.2, 0, -1);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 3 });
  geo.center();
  return new THREE.Mesh(geo, toon(0xff2d55, { emissive: 0x550011 }));
}

function decorateZone(scene, id, cx, cz, a) {
  const back = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)); // 바깥쪽
  const put = (mesh, dist, side = 0, y = 0) => {
    const px = -Math.sin(a), pz = Math.cos(a);
    mesh.position.set(cx + back.x * dist + px * side, y, cz + back.z * dist + pz * side);
    scene.add(mesh); return mesh;
  };
  if (id === 'lungs') { // 산소 상자 컨베이어
    const belt = put(new THREE.Mesh(new THREE.BoxGeometry(9, 0.5, 1.6), toon(0x333a44)), 4.2, 0, 0.25);
    belt.rotation.y = -a + Math.PI / 2;
    for (let i = -3; i <= 3; i += 2) { const b = put(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.9), toon(0xf5deb3)), 4.2, i, 0.85); b.rotation.y = -a; }
  } else if (id === 'brain') {
    const br = put(new THREE.Mesh(new THREE.SphereGeometry(1.8, 20, 14), toon(0xe7b6e0)), 4.3, 0, 1.6); br.scale.set(1.2, .9, 1);
  } else if (id === 'digestive') {
    for (let i = 0; i < 5; i++) put(new THREE.Mesh(new THREE.DodecahedronGeometry(0.7 + Math.random() * .5), toon([0xff6b6b, 0xffd166, 0x8ac926, 0xc77dff][i % 4])), 4 + Math.random(), -3 + i * 1.5, 0.6);
  } else if (id === 'excretory') {
    put(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 2, 18), toon(0xd4a017)), 4.2, -2.5, 1);
    put(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 2, 18), toon(0x9ad0ec)), 4.2, 2.5, 1);
  } else if (id === 'bone') {
    const bone = new THREE.Group();
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, 4, 10), toon(0xffffff)); bar.rotation.z = Math.PI / 2; bone.add(bar);
    for (const sx of [-2, 2]) for (const sz of [-.4, .4]) { const k = new THREE.Mesh(new THREE.SphereGeometry(.55, 12, 10), toon(0xffffff)); k.position.set(sx, 0, sz); bone.add(k); }
    put(bone, 4.3, 0, 0.6).rotation.y = -a + Math.PI / 2;
  } else if (id === 'vessel') { // 순환택배 트럭
    const truck = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2, 1.8), toon(0xffffff)); box.position.set(-.4, 1.3, 0); truck.add(box);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.4, 1.8), toon(0x3a6ff7)); cab.position.set(1.9, 1, 0); truck.add(cab);
    for (const wx of [-1.4, 1.6]) for (const wz of [-.9, .9]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.4, .4, .3, 14), toon(0x222222)); w.rotation.x = Math.PI / 2; w.position.set(wx, .4, wz); truck.add(w); }
    put(truck, 4.3, 0, 0).rotation.y = -a + Math.PI / 2;
  }
}

// ── 공 캐릭터 ──
export function makeBall(color, name) {
  const g = new THREE.Group();
  const bodyMat = toon(color, { transparent: true });
  const body = new THREE.Mesh(new THREE.SphereGeometry(PLAYER_R, 28, 20), bodyMat);
  body.position.y = PLAYER_R;
  g.add(body);
  const eyeW = toon(0xffffff), eyeB = new THREE.MeshBasicMaterial({ color: 0x111111 });
  for (const sx of [-0.28, 0.28]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), eyeW);
    e.position.set(sx, 0.18, 0.68); body.add(e);
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), eyeB);
    p.position.set(sx, 0.18, 0.86); body.add(p);
  }
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.75, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .22 }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.02; g.add(shadow);
  const label = makeLabel(name, { size: 0.7 });
  label.position.y = 2.4; g.add(label);
  return { group: g, body, bodyMat, label };
}

export function makePuddle(scene, x, z) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(1.8 + Math.random(), 24), new THREE.MeshBasicMaterial({ color: 0xd4b106, transparent: true, opacity: .8 }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.04, z);
  scene.add(m);
  return { x, z, r: 1.9, mesh: m };
}
