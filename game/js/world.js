// ══════════════════════════════════════════════════════════════
//  3D 월드 (밝고 귀여운 만화풍): 인체 맵, 집, 미션 스테이션, 공 캐릭터
// ══════════════════════════════════════════════════════════════
import * as THREE from 'three';

export const MAP_RADIUS = 76;
export const HOUSE_RING = 26;
export const ZONE_RING = 57;
const ZONE_R = 10; // 기관 구역 바닥 반지름
export const PLAYER_R = 0.8;
const OUTLINE = 0x5a2a45;

const toonGrad = (() => {
  const d = new Uint8Array([120, 200, 255]);
  const t = new THREE.DataTexture(d, 3, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true;
  return t;
})();
export const toon = (color, extra = {}) => new THREE.MeshToonMaterial({ color, gradientMap: toonGrad, ...extra });
const outlineMat = new THREE.MeshBasicMaterial({ color: OUTLINE, side: THREE.BackSide });

/** 만화 외곽선 (뒷면을 살짝 키워서 그리기) */
export function outline(mesh, s = 1.06) {
  const o = new THREE.Mesh(mesh.geometry, outlineMat);
  o.scale.setScalar(s);
  o.userData.isOutline = true;
  mesh.add(o);
  return mesh;
}

// ── 글자 스프라이트 ──
export function makeLabel(text, { size = 1, color = '#fff', bg = 'rgba(60,20,50,.6)', font = 900, depthTest = false } = {}) {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  const fs = 56, F = `${font} ${fs}px 'Apple SD Gothic Neo','Noto Sans KR','Malgun Gothic',sans-serif`;
  ctx.font = F;
  const w = Math.ceil(ctx.measureText(text).width) + 44;
  c.width = w; c.height = fs + 32;
  ctx.font = F;
  if (bg) { ctx.fillStyle = bg; roundRect(ctx, 0, 0, w, c.height, c.height / 2); ctx.fill(); }
  ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, c.height / 2 + 3);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest, transparent: true }));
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
  { id:'lungs',     name:'🌬️ 폐 · 호흡실',        color:0xa8dcff, angle:-90, icon:'🫁' },
  { id:'brain',     name:'🧠 뇌 · 감각 상황실',     color:0xd9c2ff, angle:-30, icon:'🧠' },
  { id:'digestive', name:'🍎 위·창자 · 소화실',     color:0xc4f0a0, angle: 30, icon:'🍎' },
  { id:'excretory', name:'🌊 콩팥 · 배설실',        color:0xfff0a0, angle: 90, icon:'💧' },
  { id:'bone',      name:'💪 뼈·근육 훈련장',       color:0xf2f2f2, angle:150, icon:'🦴' },
  { id:'vessel',    name:'💓 혈관 · 순환택배',      color:0xffb3b3, angle:210, icon:'🚚' },
];

// ── 하늘 ──
function makeSky() {
  const geo = new THREE.SphereGeometry(300, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      night: { value: 0 },
      dTop: { value: new THREE.Color(0xff9ec4) }, dBot: { value: new THREE.Color(0xfff1f6) },
      nTop: { value: new THREE.Color(0x0e1440) }, nBot: { value: new THREE.Color(0x3c2a6e) },
    },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float night; uniform vec3 dTop, dBot, nTop, nBot; varying vec3 vP;
      void main(){ float h = clamp(normalize(vP).y * 1.6, 0.0, 1.0);
        vec3 d = mix(dBot, dTop, h); vec3 n = mix(nBot, nTop, h);
        gl_FragColor = vec4(mix(d, n, night), 1.0); }`,
  });
  return new THREE.Mesh(geo, mat);
}
function makeStars() {
  const n = 500, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const th = Math.random() * Math.PI * 2, ph = Math.random() * 0.45 * Math.PI;
    pos.set([Math.cos(th) * Math.sin(ph) * 250, Math.cos(ph) * 250, Math.sin(th) * Math.sin(ph) * 250], i * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ color: 0xfff6c8, size: 1.8, sizeAttenuation: false, transparent: true, opacity: 0, fog: false }));
}
function groundTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#f7b9c4'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 14; i++) {
    const cx = Math.random() * 256, cy = Math.random() * 256, r = 10 + Math.random() * 22;
    x.fillStyle = 'rgba(255,225,232,.75)'; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
    x.fillStyle = 'rgba(240,150,170,.5)'; x.beginPath(); x.arc(cx + r * .2, cy - r * .1, r * .3, 0, 7); x.fill();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(10, 10);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildWorld(scene, playerColors) {
  const world = { houses: [], stations: [], zones: [], puddles: [], colliders: [], anims: [], repairs: {}, night: 0 };
  const add = (m, parent = scene) => { parent.add(m); return m; };

  // 하늘, 별
  world.sky = add(makeSky());
  world.stars = add(makeStars());
  const moon = add(new THREE.Mesh(new THREE.SphereGeometry(9, 24, 16), new THREE.MeshBasicMaterial({ color: 0xfff4c2, fog: false, transparent: true, opacity: 0 })));
  moon.position.set(-120, 110, -160);

  // 바닥
  const ground = add(new THREE.Mesh(new THREE.CircleGeometry(MAP_RADIUS + 8, 80), toon(0xffffff, { map: groundTexture() })));
  ground.rotation.x = -Math.PI / 2; ground.name = 'ground';
  world.ground = ground;

  // 몸 경계: 말랑한 분홍 벽
  const wall = add(new THREE.Mesh(new THREE.TorusGeometry(MAP_RADIUS + 4, 3.5, 14, 90), toon(0xff8fab)));
  wall.rotation.x = Math.PI / 2; wall.position.y = 1.2;

  // 길: 회의실 → 각 구역 (1인칭에서 길 찾기 쉽게)
  const pathMat = toon(0xfff3f6);
  for (const z of ZONES) {
    const a = THREE.MathUtils.degToRad(z.angle);
    const len = ZONE_RING - ZONE_R - 8.5 + 0.5;
    const p = add(new THREE.Mesh(new THREE.PlaneGeometry(3.2, len), pathMat));
    p.rotation.x = -Math.PI / 2; p.rotation.z = -a - Math.PI / 2;
    const mid = 8.5 + len / 2;
    p.position.set(Math.cos(a) * mid, 0.015, Math.sin(a) * mid);
    // 길가 점선 (혈관 무늬)
    for (let d = 11; d < ZONE_RING - ZONE_R; d += 2.6) {
      for (const s of [-1, 1]) {
        const dot = add(new THREE.Mesh(new THREE.CircleGeometry(0.28, 10), toon(0xff6f91)));
        dot.rotation.x = -Math.PI / 2;
        dot.position.set(Math.cos(a) * d - Math.sin(a) * 2.1 * s, 0.02, Math.sin(a) * d + Math.cos(a) * 2.1 * s);
      }
    }
  }
  // 기관 구역을 잇는 바깥 둘레길
  const outerPath = add(new THREE.Mesh(new THREE.RingGeometry(ZONE_RING - 1.7, ZONE_RING + 1.7, 120), pathMat));
  outerPath.rotation.x = -Math.PI / 2; outerPath.position.y = 0.013;
  // 집 앞 둘레길
  const ringPath = add(new THREE.Mesh(new THREE.RingGeometry(HOUSE_RING - 5.6, HOUSE_RING - 3.0, 80), pathMat));
  ringPath.rotation.x = -Math.PI / 2; ringPath.position.y = 0.012;

  // ── 중앙: 심장 회의실 ──
  const plaza = add(new THREE.Mesh(new THREE.CircleGeometry(9, 56), toon(0xff9fb5)));
  plaza.rotation.x = -Math.PI / 2; plaza.position.y = 0.02;
  const plazaRim = add(new THREE.Mesh(new THREE.RingGeometry(8.6, 9.2, 56), toon(0xffffff)));
  plazaRim.rotation.x = -Math.PI / 2; plazaRim.position.y = 0.025;
  const table = add(outline(new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 0.5, 48), toon(0xffffff)), 1.03));
  table.position.y = 0.75;
  const leg = add(new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.0, 0.6, 20), toon(0xff6f91))); leg.position.y = 0.3;
  for (let i = 0; i < playerColors.length; i++) { // 버섯 의자
    const a = i / playerColors.length * Math.PI * 2;
    const st = add(outline(new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.55, 0.5, 18), toon(playerColors[i])), 1.05));
    st.position.set(Math.cos(a) * 5.6, 0.25, Math.sin(a) * 5.6);
  }
  const heart = add(outline(makeHeart(), 1.05)); heart.position.set(0, 4.4, 0);
  world.heart = heart;
  const pl = add(makeLabel('💓 심장 · 회의실', { size: 1.4, bg: 'rgba(255,80,130,.85)' })); pl.position.set(0, 6.2, 0);
  world.colliders.push({ x: 0, z: 0, r: 3.9 });

  // ── 기관 구역 + 미션 스테이션 ──
  for (const z of ZONES) {
    const a = THREE.MathUtils.degToRad(z.angle);
    const cx = Math.cos(a) * ZONE_RING, cz = Math.sin(a) * ZONE_RING;
    const floor = add(new THREE.Mesh(new THREE.CircleGeometry(ZONE_R, 48), toon(z.color)));
    floor.rotation.x = -Math.PI / 2; floor.position.set(cx, 0.03, cz);
    const rim = add(new THREE.Mesh(new THREE.RingGeometry(ZONE_R - 0.4, ZONE_R + 0.2, 48), toon(0xffffff)));
    rim.rotation.x = -Math.PI / 2; rim.position.set(cx, 0.035, cz);
    const lab = add(makeLabel(z.name, { size: 2.0 })); lab.position.set(cx, 8.4, cz);
    // 배달 목적지 표시 (구역 가운데, 초록 빛기둥 + 상자)
    const dBeam = add(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.4, 30, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0x5cff9d, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, fog: false })));
    dBeam.position.set(cx, 15, cz); dBeam.visible = false;
    const dBox = add(makeLabel('📦 배달', { size: 1.1, bg: 'rgba(30,160,90,.9)' })); dBox.position.set(cx, 5.2, cz); dBox.visible = false;
    world.zones.push({ ...z, x: cx, z: cz, dBeam, dBox });
    decorateZone(world, scene, z.id, cx, cz, a);
    const px = -Math.sin(a), pz = Math.cos(a);
    for (const s of [-1, 1]) {
      const sx = cx + px * 3.8 * s - Math.cos(a) * 1.2, sz = cz + pz * 3.8 * s - Math.sin(a) * 1.2;
      const g = new THREE.Group();
      const base = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 1.1, 24), toon(0xffffff)));
      base.position.y = 0.55; g.add(base);
      const scrMat = toon(0x7ef0ff, { emissive: 0x1a6070 });
      const screen = outline(new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 0.25), scrMat), 1.08);
      screen.position.y = 1.75; screen.rotation.x = -0.25; g.add(screen);
      const ico = makeLabel(z.icon, { size: 1.1, bg: null, depthTest: true }); ico.position.set(0, 3.0, 0); g.add(ico);
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.0, 32), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; g.add(ring);
      // 미션 위치를 멀리서도 보이게: 노란 빛기둥 + 별
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.9, 26, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      beam.position.y = 13; beam.visible = false; g.add(beam);
      const arrow = makeStar(); arrow.position.y = 4.3; arrow.visible = false; g.add(arrow);
      g.position.set(sx, 0, sz);
      g.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a));
      scene.add(g);
      world.stations.push({ idx: world.stations.length, zone: z.id, zoneName: z.name, x: sx, z: sz, group: g, ring, arrow, beam, screenMat: scrMat });
      world.colliders.push({ x: sx, z: sz, r: 1.2 });
    }
    if (['lungs', 'brain', 'vessel'].includes(z.id)) world.repairs[z.id] = makeRepair(world, scene, cx - Math.cos(a) * 6.2, cz - Math.sin(a) * 6.2, a);
  }

  // ── 집 (플레이어 색 지붕) ──
  const n = playerColors.length;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.PI / n;
    const hx = Math.cos(a) * HOUSE_RING, hz = Math.sin(a) * HOUSE_RING;
    const g = new THREE.Group();
    const wallMat = toon(0xfff6ea);
    const body = outline(new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.2, 4.2), wallMat), 1.03);
    body.position.y = 1.6; g.add(body);
    const roofMat = toon(playerColors[i]);
    const roof = outline(new THREE.Mesh(new THREE.ConeGeometry(3.6, 2.6, 4), roofMat), 1.04);
    roof.position.y = 4.5; roof.rotation.y = Math.PI / 4; g.add(roof);
    const chim = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 1.4, 12), toon(0xffffff)));
    chim.position.set(1.1, 5.0, -0.8); g.add(chim);
    // 문 (경첩 기준으로 열림)
    const doorPivot = new THREE.Group(); doorPivot.position.set(-0.7, 0, 2.12); g.add(doorPivot);
    const door = outline(new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, 0.16), toon(0xc98b5a)), 1.04);
    door.position.set(0.7, 1.1, 0); doorPivot.add(door);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), toon(0xffd23f)); knob.position.set(1.2, 1.1, 0.12); doorPivot.add(knob);
    // 동그란 창문 (밤엔 불빛)
    const winMat = new THREE.MeshBasicMaterial({ color: 0xbfe8ff });
    for (const sx of [-1.35, 1.35]) {
      const w = outline(new THREE.Mesh(new THREE.CircleGeometry(0.45, 20), winMat), 1.2);
      w.position.set(sx, 2.1, 2.11); g.add(w);
    }
    // 화분
    for (const sx of [-1.7, 1.7]) {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.22, 0.4, 10), toon(0xe07a5f)); pot.position.set(sx, 0.2, 2.6); g.add(pot);
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), toon([0xff6f91, 0xffd23f, 0x7bd389][(i + (sx > 0)) % 3])); fl.position.set(sx, 0.6, 2.6); g.add(fl);
    }
    // 보디가드 방패
    const shield = makeShield(); shield.position.set(0, 2.85, 2.35); shield.scale.setScalar(0.75); shield.visible = false; g.add(shield);
    g.position.set(hx, 0, hz);
    g.rotation.y = Math.atan2(-hx, -hz);
    scene.add(g);
    const doorDir = new THREE.Vector3(-hx, 0, -hz).normalize();
    const doorPos = new THREE.Vector3(hx, 0, hz).addScaledVector(doorDir, 3.4);
    world.houses.push({ idx: i, x: hx, z: hz, group: g, door: doorPos, doorPivot, roofMat, roofColor: playerColors[i], winMat, shield, doorOpen: 0, doorTarget: 0 });
    world.colliders.push({ x: hx, z: hz, r: 2.8 });
  }

  // 떠다니는 적혈구 (배경)
  const rbcMat = toon(0xff4d6d);
  for (let i = 0; i < 40; i++) {
    const m = outline(new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.55, 10, 20), rbcMat), 1.04);
    const r = 30 + Math.random() * (MAP_RADIUS - 20), a = Math.random() * Math.PI * 2, h = 12 + Math.random() * 20;
    m.position.set(Math.cos(a) * r, h, Math.sin(a) * r);
    m.rotation.set(Math.random() * 3, Math.random() * 3, 0);
    m.scale.setScalar(0.8 + Math.random() * 1.2);
    scene.add(m);
    const sp = 0.05 + Math.random() * 0.08, ph = Math.random() * 6;
    world.anims.push((t) => { m.position.y = h + Math.sin(t * 0.6 + ph) * 1.2; m.rotation.x += sp * 0.05; m.rotation.y += sp * 0.03; });
  }

  scatterDecor(world, scene);

  // 애니메이션: 심장 두근
  world.anims.push((t, dt) => {
    heart.rotation.y += dt * 0.8;
    const beat = Math.max(0, Math.sin(t * 5)) ** 6;
    heart.scale.setScalar(1 + beat * 0.18);
  });

  world.setNight = f => {
    world.night = f;
    world.sky.material.uniforms.night.value = f;
    world.stars.material.opacity = f;
    moon.material.opacity = f;
  };
  world.update = (t, dt) => {
    for (const fn of world.anims) fn(t, dt);
    for (const h of world.houses) { // 문 열고 닫기
      h.doorOpen += (h.doorTarget - h.doorOpen) * Math.min(1, dt * 6);
      h.doorPivot.rotation.y = -h.doorOpen * 1.6;
    }
    for (const r of Object.values(world.repairs)) {
      const on = r.alarm;
      r.beam.visible = on; r.siren.material.color.setHex(on && Math.sin(t * 10) > 0 ? 0xff2244 : 0x772233);
      if (on) { r.beam.material.opacity = 0.25 + Math.abs(Math.sin(t * 5)) * 0.25; r.siren.rotation.y += dt * 6; }
      r.ring.material.opacity = on ? 0.5 + Math.abs(Math.sin(t * 6)) * 0.5 : 0;
    }
    for (const z of world.zones) if (z.dBox.visible) z.dBox.position.y = 5.2 + Math.sin(t * 3) * 0.4;
    for (const s of world.stations) if (s.arrow.visible) { s.arrow.position.y = 4.3 + Math.sin(t * 3) * 0.35; s.arrow.rotation.y += dt * 2; }
  };
  return world;
}

function makeHeart() {
  const s = new THREE.Shape();
  s.moveTo(0, -1); s.bezierCurveTo(-1.6, 0.2, -1, 1.4, 0, 0.7); s.bezierCurveTo(1, 1.4, 1.6, 0.2, 0, -1);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.6, bevelEnabled: true, bevelSize: 0.2, bevelThickness: 0.2, bevelSegments: 4 });
  geo.center(); geo.scale(0.95, 0.95, 0.95);
  return new THREE.Mesh(geo, toon(0xff3366, { emissive: 0x440011 }));
}
function makeStar() {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.35 : 0.8, a = i / 10 * Math.PI * 2 + Math.PI / 2; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.25, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2 }); geo.center();
  return outline(new THREE.Mesh(geo, toon(0xffd23f, { emissive: 0x664400 })), 1.08);
}
function makeShield() {
  const s = new THREE.Shape();
  s.moveTo(0, 1.2); s.quadraticCurveTo(1.1, 1.1, 1.1, 0.6); s.quadraticCurveTo(1.0, -0.7, 0, -1.3); s.quadraticCurveTo(-1.0, -0.7, -1.1, 0.6); s.quadraticCurveTo(-1.1, 1.1, 0, 1.2);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 }); geo.center();
  const m = outline(new THREE.Mesh(geo, toon(0x4cc9f0, { emissive: 0x0a4a66 })), 1.06);
  const cross = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.2, 0.1), toon(0xffffff)); cross.position.z = 0.2; m.add(cross);
  const cross2 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.3, 0.1), toon(0xffffff)); cross2.position.set(0, 0.15, 0.2); m.add(cross2);
  return m;
}

const rotZ = m => { m.rotation.z = Math.PI / 2; return m; };

// ── 🔧 수리 기계 (병균의 방해를 고치는 곳) ──
function makeRepair(world, scene, x, z, a) {
  const g = new THREE.Group();
  const base = outline(new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.4, 1.4), toon(0xfff1f1)), 1.05); base.position.y = 0.7; g.add(base);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.3, 1.44), toon(0xff4d6d)); stripe.position.y = 1.0; g.add(stripe);
  const panel = outline(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.9, 0.2), toon(0x2b2d42, { emissive: 0x220011 })), 1.08);
  panel.position.set(0, 1.85, 0); panel.rotation.x = -0.3; g.add(panel);
  const siren = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x772233 }));
  siren.position.y = 2.4; g.add(siren);
  const ico = makeLabel('🔧 수리', { size: 0.6, bg: 'rgba(200,30,60,.85)', depthTest: true }); ico.position.y = 3.3; g.add(ico);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.7, 2.1, 32), new THREE.MeshBasicMaterial({ color: 0xff2244, transparent: true, opacity: 0, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.07; g.add(ring);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.1, 34, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xff2244, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  beam.position.y = 17; beam.visible = false; g.add(beam);
  g.position.set(x, 0, z);
  g.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a)); // 회의실 쪽을 봄
  scene.add(g);
  world.colliders.push({ x, z, r: 1.3 });
  return { x, z, group: g, siren, ring, beam, alarm: false };
}

// ── 넓은 맵의 빈 곳을 채우는 장식: 세포 나무 · 버섯 · 바위 ──
function scatterDecor(world, scene) {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // 매번 같은 배치
  const blocked = (x, z) => {
    const r = Math.hypot(x, z), ang = Math.atan2(z, x);
    if (r < 12 || Math.abs(r - ZONE_RING) < 4 || Math.abs(r - (HOUSE_RING - 4.3)) < 3.5) return true; // 회의실·둘레길
    for (const zn of ZONES) { // 구역 + 회의실에서 구역으로 가는 길
      const a = THREE.MathUtils.degToRad(zn.angle), zx = Math.cos(a) * ZONE_RING, zz = Math.sin(a) * ZONE_RING;
      if (Math.hypot(x - zx, z - zz) < ZONE_R + 3) return true;
      const along = x * Math.cos(a) + z * Math.sin(a), across = Math.abs(-x * Math.sin(a) + z * Math.cos(a));
      if (along > 0 && along < ZONE_RING && across < 4) return true;
    }
    for (let i = 0; i < 8; i++) { // 집 주변
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      if (Math.hypot(x - Math.cos(a) * HOUSE_RING, z - Math.sin(a) * HOUSE_RING) < 8) return true;
    }
    return r > MAP_RADIUS - 2;
  };
  const leafCols = [0x7bd389, 0xa0e8af, 0xffc8dd, 0xbde0fe, 0xffe066, 0xcdb4db];
  let placed = 0;
  for (let tries = 0; tries < 900 && placed < 70; tries++) {
    const a = rnd() * Math.PI * 2, r = 12 + rnd() * (MAP_RADIUS - 12);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (blocked(x, z) || world.colliders.some(c => Math.hypot(c.x - x, c.z - z) < c.r + 3)) continue;
    const kind = rnd(), g = new THREE.Group(), s = 0.8 + rnd() * 0.7;
    let rad;
    if (kind < 0.5) { // 세포 나무: 줄기 + 동글동글 잎
      const trunk = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 2.4, 10), toon(0xf4a3b4)));
      trunk.position.y = 1.2; g.add(trunk);
      const col = leafCols[Math.floor(rnd() * leafCols.length)];
      for (let k = 0; k < 3; k++) {
        const b = outline(new THREE.Mesh(new THREE.SphereGeometry(1.1 - k * 0.15, 16, 12), toon(col)), 1.05);
        b.position.set((k - 1) * 0.6, 2.9 + (k % 2) * 0.5, (k % 2 - 0.5) * 0.5); g.add(b);
      }
      rad = 0.6;
    } else if (kind < 0.8) { // 버섯
      const st = outline(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.38, 1.0, 10), toon(0xfff6ea))); st.position.y = 0.5; g.add(st);
      const cap = outline(new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), toon([0xff6f91, 0xffbe0b, 0x8338ec][Math.floor(rnd() * 3)])), 1.05);
      cap.position.y = 0.95; g.add(cap);
      for (let k = 0; k < 3; k++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), toon(0xffffff)); const da = k * 2.1; d.position.set(Math.cos(da) * 0.5, 1.55, Math.sin(da) * 0.5); g.add(d); }
      rad = 0.5;
    } else { // 말랑 바위(세포 덩어리)
      const rock = outline(new THREE.Mesh(new THREE.DodecahedronGeometry(1.0, 1), toon(0xf7c6d0)), 1.05);
      rock.scale.set(1.3, 0.8, 1.0); rock.position.y = 0.6; g.add(rock);
      rad = 1.1;
    }
    g.scale.setScalar(s); g.rotation.y = rnd() * 6.28;
    g.position.set(x, 0, z); scene.add(g);
    world.colliders.push({ x, z, r: rad * s });
    placed++;
  }
}

// ── 구역 장식 + 애니메이션 ──
function decorateZone(world, scene, id, cx, cz, a) {
  const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
  const side = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));
  const P = (dist, s = 0, y = 0) => new THREE.Vector3(cx + out.x * dist + side.x * s, y, cz + out.z * dist + side.z * s);
  const put = (mesh, dist, s = 0, y = 0) => { mesh.position.copy(P(dist, s, y)); scene.add(mesh); return mesh; };
  const face = -a + Math.PI / 2; // 구역 중심을 향하는 방향
  const A = world.anims;

  if (id === 'lungs') {
    // 숨 쉬는 폐 풍선 2개 + 움직이는 산소 상자 컨베이어
    const lungs = [];
    for (const s of [-1, 1]) {
      const l = put(outline(new THREE.Mesh(new THREE.SphereGeometry(1.6, 24, 18), toon(0xff9ebb))), 5.2, s * 1.9, 2.4);
      l.scale.set(1, 1.4, 0.9); lungs.push(l);
    }
    const tube = put(outline(new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 2.4, 12), toon(0xffc2d4))), 5.2, 0, 4.8);
    A.push(t => { const b = 1 + Math.sin(t * 1.6) * 0.12; lungs.forEach(l => l.scale.set(b, 1.4 * b, 0.9 * b)); });
    const belt = put(outline(new THREE.Mesh(new THREE.BoxGeometry(10, 0.5, 1.6), toon(0x6c7a96)), 1.03), 2.8, 0, 0.3);
    belt.rotation.y = face + Math.PI / 2;
    const boxes = [];
    for (let i = 0; i < 5; i++) {
      const b = outline(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.9), toon(0xffe0b3)));
      const lab = makeLabel('O₂', { size: .55, bg: null, color: '#ff4d6d', depthTest: true }); lab.position.y = 0.6; b.add(lab);
      scene.add(b); boxes.push(b);
    }
    A.push(t => boxes.forEach((b, i) => { const u = ((t * 0.12 + i / boxes.length) % 1) * 9 - 4.5; b.position.copy(P(2.8, u, 0.9)); }));
  } else if (id === 'brain') {
    const br = put(outline(new THREE.Mesh(new THREE.SphereGeometry(2.0, 28, 20), toon(0xf7a8d8))), 5, 0, 2.8);
    br.scale.set(1.25, 0.95, 1);
    for (let i = 0; i < 5; i++) { // 주름
      const f = new THREE.Mesh(new THREE.TorusGeometry(1.3 + i * 0.12, 0.09, 6, 24, Math.PI), toon(0xe27fbf));
      f.rotation.set(0, i * 0.6, 0); f.position.y = 0.2; br.add(f);
    }
    const sparks = [];
    for (let i = 0; i < 10; i++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff07a }));
      s.position.copy(P(5 + (Math.random() - .5) * 4, (Math.random() - .5) * 5, 1 + Math.random() * 4)); scene.add(s); sparks.push(s);
    }
    A.push(t => sparks.forEach((s, i) => { s.visible = Math.sin(t * 6 + i * 1.7) > 0.3; s.scale.setScalar(1 + Math.sin(t * 10 + i) * 0.4); }));
  } else if (id === 'digestive') {
    const st = put(outline(new THREE.Mesh(new THREE.SphereGeometry(1.8, 24, 18), toon(0xffb4a2))), 5.2, -1.5, 2.2);
    st.scale.set(1.3, 1, 0.9); st.rotation.z = 0.5;
    const foods = [];
    const fc = [0xff595e, 0xffca3a, 0x8ac926, 0xff924c, 0xc77dff];
    for (let i = 0; i < 5; i++) {
      const f = put(outline(new THREE.Mesh(i % 2 ? new THREE.SphereGeometry(0.55, 14, 10) : new THREE.DodecahedronGeometry(0.6), toon(fc[i]))), 4 + (i % 2), 1 + i * 0.9 - 2, 0.6);
      foods.push([f, f.position.y, i]);
    }
    A.push(t => foods.forEach(([f, y, i]) => { f.position.y = y + Math.abs(Math.sin(t * 3 + i)) * 0.8; f.rotation.y += 0.02; }));
  } else if (id === 'excretory') {
    for (const s of [-1, 1]) {
      const k = put(outline(new THREE.Mesh(new THREE.SphereGeometry(1.2, 20, 14), toon(0xc0392b))), 5.2, s * 2.6, 2.4);
      k.scale.set(0.8, 1.3, 0.7);
    }
    const bl = put(outline(new THREE.Mesh(new THREE.SphereGeometry(1.1, 20, 14), toon(0xffe066))), 4.2, 0, 1.1);
    for (const s of [-1, 1]) {
      const pipe = put(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 2.4, 8), toon(0xffd6a5)), 4.8, s * 1.3, 2.0);
      pipe.rotation.z = s * 0.9; pipe.rotation.y = face;
    }
    const drops = [];
    for (let i = 0; i < 3; i++) { const d = put(new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), toon(0x9bd5ff)), 4.2, 0, 0); drops.push(d); }
    A.push(t => { bl.scale.setScalar(1 + Math.sin(t * 2) * 0.06); drops.forEach((d, i) => { const u = (t * 0.8 + i / 3) % 1; d.position.y = 2.2 - u * 2.2; }); });
  } else if (id === 'bone') {
    const mkBone = () => {
      const g = new THREE.Group(); const m = toon(0xffffff);
      g.add(rotZ(outline(new THREE.Mesh(new THREE.CylinderGeometry(.32, .32, 4, 12), m))));
      for (const sx of [-2, 2]) for (const sz of [-.4, .4]) { const k = outline(new THREE.Mesh(new THREE.SphereGeometry(.6, 14, 10), m)); k.position.set(sx, sz, 0); g.add(k); }
      return g;
    };
    const b1 = put(mkBone(), 5, 0, 3.2); b1.rotation.y = face; b1.rotation.z = 0.2;
    // 덤벨
    const db = new THREE.Group();
    db.add(rotZ(new THREE.Mesh(new THREE.CylinderGeometry(.15, .15, 2.2, 8), toon(0x888888))));
    for (const s of [-1, 1]) { const w = outline(new THREE.Mesh(new THREE.CylinderGeometry(.6, .6, .4, 16), toon(0x4a4e69))); w.rotation.z = Math.PI / 2; w.position.x = s * 1.0; db.add(w); }
    put(db, 3.2, 2.5, 0.6).rotation.y = face;
    // 트램펄린
    const tr = put(outline(new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.3, 24), toon(0x4cc9f0))), 3.2, -2.6, 0.3);
    A.push(t => { b1.position.y = 3.2 + Math.sin(t * 1.5) * 0.3; tr.scale.y = 1 + Math.abs(Math.sin(t * 4)) * 0.6; });
  } else if (id === 'vessel') {
    // 빨간 도로 고리 + 순환택배 트럭이 빙글빙글
    const road = put(new THREE.Mesh(new THREE.RingGeometry(5.0, 6.6, 48), toon(0xe63950)), 0, 0, 0.045);
    road.rotation.x = -Math.PI / 2;
    const truck = new THREE.Group();
    const box = outline(new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.6, 1.4), toon(0xffffff)), 1.04); box.position.set(-0.3, 1.1, 0); truck.add(box);
    const lab = makeLabel('순환택배', { size: .5, bg: null, color: '#1d4ed8', depthTest: true }); lab.position.set(-0.3, 1.2, 0.75); truck.add(lab);
    const cab = outline(new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.1, 1.4), toon(0x3a6ff7)), 1.05); cab.position.set(1.5, 0.85, 0); truck.add(cab);
    for (const wx of [-1.1, 1.3]) for (const wz of [-.72, .72]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.33, .33, .25, 12), toon(0x333333)); w.rotation.x = Math.PI / 2; w.position.set(wx, .33, wz); truck.add(w); }
    scene.add(truck);
    A.push(t => { const u = t * 0.35; truck.position.set(cx + Math.cos(u) * 5.8, 0, cz + Math.sin(u) * 5.8); truck.rotation.y = -u; });
  }
}

// ── 공 캐릭터 (큰 눈 · 볼터치 · 외곽선) ──
export function makeBall(color, name) {
  const g = new THREE.Group();
  const bodyMat = toon(color, { transparent: true });
  const body = outline(new THREE.Mesh(new THREE.SphereGeometry(PLAYER_R, 32, 22), bodyMat), 1.07);
  body.position.y = PLAYER_R;
  g.add(body);
  const face = new THREE.Group(); body.add(face);
  const eyeW = new THREE.MeshBasicMaterial({ color: 0xffffff }), eyeB = new THREE.MeshBasicMaterial({ color: 0x2b1b2e });
  const eyes = [];
  for (const sx of [-0.27, 0.27]) {
    const e = new THREE.Group(); e.position.set(sx, 0.16, 0.66);
    const w = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), eyeW); w.scale.z = 0.6; e.add(w);
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), eyeB); p.position.z = 0.1; e.add(p);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), eyeW); hl.position.set(0.05, 0.06, 0.2); e.add(hl);
    face.add(e); eyes.push(e);
  }
  const blushMat = new THREE.MeshBasicMaterial({ color: 0xff7aa2, transparent: true, opacity: 0.7 });
  for (const sx of [-0.5, 0.5]) { const b = new THREE.Mesh(new THREE.CircleGeometry(0.13, 12), blushMat); b.position.set(sx, -0.08, 0.62); b.rotation.y = sx * 0.9; face.add(b); }
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 6, 12, Math.PI), eyeB);
  mouth.position.set(0, -0.12, 0.76); mouth.rotation.z = Math.PI; face.add(mouth);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.75, 20), new THREE.MeshBasicMaterial({ color: 0x8a2c55, transparent: true, opacity: .25 }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.02; g.add(shadow);
  const label = makeLabel(name, { size: 0.65, bg: '#' + color.toString(16).padStart(6, '0') + 'dd' });
  label.position.y = 2.35; g.add(label);
  return { group: g, body, bodyMat, label, eyes, blinkAt: Math.random() * 4 };
}

export function makePuddle(scene, x, z) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(1.8 + Math.random(), 24), toon(0xe0b800, { transparent: true, opacity: .85 }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.05, z);
  scene.add(m);
  return { x, z, r: 1.9, mesh: m };
}
