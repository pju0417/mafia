// ══════════════════════════════════════════════════════════════
//  우리 몸 마피아 3D — 시제품 (나 1명 + 컴퓨터 7명)
//  낮: 미션 → 밤: 보디가드→병균→경찰→의사 턴 → 아침: 회의·투표
// ══════════════════════════════════════════════════════════════
import * as THREE from 'three';
import { ROLES, CITIZEN_EFFECT, DEFAULT_SETTINGS, SABOTAGES, assignRoles, nightTurns, resolveNight, tallyVotes, checkWin, activeDebuffs, shuffle } from './rules.js';
import { buildWorld, makeBall, makePuddle, makeLabel, MAP_RADIUS, PLAYER_R, ZONES, HOUSE_RING, routeGoal, PLAZA_R, SEAT_R } from './world.js';
import { runMission, runRepair, missionFor } from './missions.js';
import { createFx } from './fx.js';

// ── URL 옵션 (테스트용): ?role=police&fast=1&bact=2 ──
const Q = new URLSearchParams(location.search);
const FAST = Q.has('fast');
const S = { ...DEFAULT_SETTINGS, bacteriaCount: +(Q.get('bact') || 1) };
if (FAST) Object.assign(S, { dayTime: 40, meetingTime: 25, nightTurnTime: 14, sabotageFirstDelay: 4, sabotageCooldown: 12, oxygenTime: 20 });
const ROLE_IMG = r => `assets/roles/${r}.jpg`;

const NAMES = ['나', '민준', '서연', '도윤', '하은', '지호', '수아', '예준'];
const COLORS = [0x3a86ff, 0xff006e, 0xffbe0b, 0x8338ec, 0x06d6a0, 0xfb5607, 0x8ecae6, 0xa7c957];
const CSS = c => '#' + c.toString(16).padStart(6, '0');
const $ = id => document.getElementById(id);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const rand = a => a[Math.floor(Math.random() * a.length)];
const fmt = s => Math.floor(s / 60) + ':' + String(Math.max(0, Math.floor(s % 60))).padStart(2, '0');
const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1); return w + ((c - 0xac00) % 28 ? a : b); };

// ══════════════ 렌더러 / 씬 ══════════════
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
const scene = new THREE.Scene();
const FOG_DAY = new THREE.Color(0xdcefff), FOG_NIGHT = new THREE.Color(0x1d1a45);
scene.fog = new THREE.Fog(FOG_DAY.clone(), 60, 170);
const EYE = 1.35; // 1인칭 눈높이
const camera = new THREE.PerspectiveCamera(72, 1, 0.1, 600);
camera.rotation.order = 'YXZ';
scene.add(camera);
const hemi = new THREE.HemisphereLight(0xffffff, 0x9fcf7a, 1.9);
const sun = new THREE.DirectionalLight(0xfff4e0, 1.5); sun.position.set(20, 40, 10);
scene.add(hemi, sun);
// 밤: 내 손전등
const flash = new THREE.SpotLight(0xfff2c0, 0, 40, 0.6, 0.7, 1);
flash.position.set(0, 0, 0); camera.add(flash); camera.add(flash.target); flash.target.position.set(0, -1.2, -12);
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

const world = buildWorld(scene, COLORS);
const fx = createFx(scene);

// 환경(낮/밤/회의) 전환: night 값을 부드럽게 바꿈
const ENV = { night: 0, target: 0, fogNear: 60, fogFar: 170 };
function setEnv(mode) {
  const d = activeDebuffs(G.players);
  if (mode === 'night') { ENV.target = 1; ENV.fogNear = 12; ENV.fogFar = 55; }
  else {
    ENV.target = 0; ENV.fogNear = 60; ENV.fogFar = 170;
    if (mode === 'day' && d.lowVision) { ENV.fogNear = 4; ENV.fogFar = 18; }
    if (mode === 'day' && SAB.active?.id === 'vision' && G.me.role !== 'bacteria') { ENV.fogNear = 1.5; ENV.fogFar = 11; } // 병균은 잘 보임
  }
}
function updEnv(dt) {
  ENV.night += (ENV.target - ENV.night) * Math.min(1, dt * 1.5);
  const n = ENV.night;
  world.setNight(n);
  scene.fog.color.copy(FOG_DAY).lerp(FOG_NIGHT, n);
  scene.fog.near += (ENV.fogNear - scene.fog.near) * Math.min(1, dt * 2);
  scene.fog.far += (ENV.fogFar - scene.fog.far) * Math.min(1, dt * 2);
  hemi.intensity = 1.9 - n * 1.45; sun.intensity = 1.5 - n * 1.3;
  sun.color.setHex(n > .5 ? 0x9ab4ff : 0xfff4e0);
}

// ══════════════ 게임 상태 ══════════════
const G = {
  phase: 'intro', day: 1, players: [], me: null,
  missionDone: 0, missionTarget: 1,
  meetingTime: S.meetingTime, pendingReduce: 0, pendingReduceRole: null,
  na: {}, guardHouse: null, lastNight: null,
  timerEnd: 0, timerEl: null,
  interact: null, busy: false, controlsOn: false,
  yaw: 0, pitch: -0.05, speaker: null, // 1인칭 시점
  nightActor: null, // 내가 행동 중인 밤 턴 정보
  chatLog: [],
};

function setupPlayers() {
  const forced = {};
  if (Q.get('role') && ROLES[Q.get('role')]) forced[0] = Q.get('role');
  const roles = assignRoles(NAMES.length, S, forced);
  G.players = NAMES.map((name, i) => {
    const ball = makeBall(COLORS[i], name);
    scene.add(ball.group);
    const p = {
      id: i, name, color: COLORS[i], role: roles[i], alive: true, isBot: i !== 0,
      ...ball, pos: new THREE.Vector3(), target: null, moving: false, facing: 0,
      house: world.houses[i], missions: [], ai: { wait: 0, task: null }, suspicion: {}, known: {},
    };
    world.houses[i].label = null;
    return p;
  });
  G.me = G.players[0];
  // 집 이름표
  for (const p of G.players) {
    const h = p.house;
    const lab = makeHouseLabel(p);
    lab.position.set(h.x, 7.6, h.z); scene.add(lab); h.label = lab;
    // 문 옆 문패 (1인칭 눈높이)
    const plate = makeLabel(p.name + '의 집', { size: 0.55, bg: CSS(p.color) + 'ee' });
    plate.position.copy(h.door).lerp(new THREE.Vector3(h.x, 0, h.z), 0.35).setY(3.6); scene.add(plate);
  }
  const goodCount = G.players.filter(p => p.role !== 'bacteria').length;
  G.missionTarget = goodCount * S.missionsPerPlayer * 3; // 몸 팀 전원이 약 3일 동안 미션을 하면 100%
  G.players.forEach(p => placeAtHouse(p));
}
function makeHouseLabel(p) { return makeLabel('🏠 ' + p.name, { size: 1.0, bg: CSS(p.color) + 'cc' }); }

function placeAtHouse(p) {
  p.pos.copy(p.house.door); p.target = null;
  p.group.position.copy(p.pos);
  p.facing = Math.atan2(-p.pos.x, -p.pos.z);
  if (p === G.me) G.yaw = Math.atan2(p.pos.x, p.pos.z); // 집 문을 나서며 회의실 쪽을 봄
}

// ══════════════ 입력 (1인칭) ══════════════
const keys = {};
addEventListener('keydown', e => {
  if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
  keys[e.code] = true;
  if ((e.code === 'KeyE' || e.code === 'Space') && !e.repeat) { e.preventDefault(); doInteract(); }
  if (e.code === 'KeyQ' && !e.repeat && G.controlsOn) openSabMenu();
});
addEventListener('keyup', e => { keys[e.code] = false; });
const canLook = () => (G.controlsOn && !G.busy) || (G.phase === 'meeting' && $('modal').classList.contains('hidden'));
// PC: 화면 클릭 → 마우스로 둘러보기 (Esc로 해제)
canvas.addEventListener('click', () => {
  if (!(G.controlsOn && !G.busy && !IS_TOUCH && canvas.requestPointerLock) || G.noLock) return;
  try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => { G.noLock = true; }); } catch (e) { G.noLock = true; }
});
document.addEventListener('mousemove', e => {
  if (document.pointerLockElement === canvas) {
    G.yaw -= e.movementX * 0.0024; G.pitch = THREE.MathUtils.clamp(G.pitch - e.movementY * 0.0024, -1.2, 1.0);
  } else if (e.buttons === 1 && e.target === canvas && canLook() && !IS_TOUCH) { // 마우스 고정이 안 될 때: 끌어서 둘러보기
    G.yaw -= e.movementX * 0.005; G.pitch = THREE.MathUtils.clamp(G.pitch - e.movementY * 0.005, -1.2, 1.0);
  }
});
document.addEventListener('pointerlockchange', () => $('look-hint').classList.toggle('hidden', document.pointerLockElement === canvas || IS_TOUCH));
function releaseMouse() { if (document.pointerLockElement) document.exitPointerLock(); }
// 태블릿/폰: 왼쪽 = 조이스틱, 오른쪽 = 끌어서 둘러보기
const IS_TOUCH = matchMedia('(pointer: coarse)').matches || Q.has('touch');
const joy = { id: null, ox: 0, oy: 0, x: 0, y: 0 }, look = { id: null, x: 0, y: 0 };
if (IS_TOUCH) document.body.classList.add('touch');
canvas.addEventListener('touchstart', e => {
  for (const t of e.changedTouches) {
    if (t.clientX < innerWidth * 0.45 && joy.id == null) { joy.id = t.identifier; joy.ox = t.clientX; joy.oy = t.clientY; joy.x = joy.y = 0; showJoy(t.clientX, t.clientY, 0, 0); }
    else if (look.id == null) { look.id = t.identifier; look.x = t.clientX; look.y = t.clientY; }
  }
  e.preventDefault();
}, { passive: false });
canvas.addEventListener('touchmove', e => {
  for (const t of e.changedTouches) {
    if (t.identifier === joy.id) {
      let dx = t.clientX - joy.ox, dy = t.clientY - joy.oy; const L = Math.hypot(dx, dy), M = 55;
      if (L > M) { dx *= M / L; dy *= M / L; }
      joy.x = dx / M; joy.y = dy / M; showJoy(joy.ox, joy.oy, dx, dy);
    } else if (t.identifier === look.id && canLook()) {
      G.yaw -= (t.clientX - look.x) * 0.006; G.pitch = THREE.MathUtils.clamp(G.pitch - (t.clientY - look.y) * 0.006, -1.2, 1.0);
      look.x = t.clientX; look.y = t.clientY;
    }
  }
  e.preventDefault();
}, { passive: false });
canvas.addEventListener('touchend', e => {
  for (const t of e.changedTouches) {
    if (t.identifier === joy.id) { joy.id = null; joy.x = joy.y = 0; $('joy').style.display = 'none'; }
    if (t.identifier === look.id) look.id = null;
  }
});
function showJoy(x, y, dx, dy) { const j = $('joy'); j.style.display = 'block'; j.style.left = x + 'px'; j.style.top = y + 'px'; $('joy-knob').style.transform = `translate(${dx}px, ${dy}px)`; }
$('act-btn').addEventListener('click', () => doInteract());

// ══════════════ 이동 / 충돌 ══════════════
function speedOf(p) {
  const d = activeDebuffs(G.players);
  let s = 7.5;
  if (G.phase === 'day' && d.slowMove) s *= 0.7;
  if (G.phase === 'day' && SAB.active?.id === 'slow' && p.role !== 'bacteria') s *= 0.5;
  if (G.phase === 'day' && world.puddles.some(q => Math.hypot(q.x - p.pos.x, q.z - p.pos.z) < q.r)) s *= 0.45;
  return s;
}
function collide(pos) {
  for (const c of world.colliders) {
    const dx = pos.x - c.x, dz = pos.z - c.z, d = Math.hypot(dx, dz), min = c.r + PLAYER_R;
    if (d < min && d > 1e-4) { pos.x = c.x + dx / d * min; pos.z = c.z + dz / d * min; }
  }
  const r = Math.hypot(pos.x, pos.z);
  if (r > MAP_RADIUS) { pos.x *= MAP_RADIUS / r; pos.z *= MAP_RADIUS / r; }
}
function moveToward(p, dt) {
  let dir = new THREE.Vector3();
  if (p === G.me && G.controlsOn && !G.busy) {
    // 1인칭: 바라보는 방향 기준으로 앞/뒤/옆 이동, 방향키 ←→는 고개 돌리기
    let f = 0, r = 0;
    if (keys.KeyW || keys.ArrowUp) f += 1;
    if (keys.KeyS || keys.ArrowDown) f -= 1;
    if (keys.KeyA) r -= 1;
    if (keys.KeyD) r += 1;
    f -= joy.y; r += joy.x;
    const fx_ = -Math.sin(G.yaw), fz = -Math.cos(G.yaw);
    dir.set(fx_ * f + -fz * r, 0, fz * f + fx_ * r);
    if (dir.lengthSq() > 0.01) p.target = null; else dir.set(0, 0, 0);
  }
  if (dir.lengthSq() === 0 && p.target) {
    const goal = routeGoal(world, p.pos, p.target); // 건물 안팎이 다르면 문으로 돌아감
    dir.subVectors(goal, p.pos); dir.y = 0;
    if (goal === p.target && dir.length() < 0.3) { p.target = null; dir.set(0, 0, 0); }
  }
  p.moving = dir.lengthSq() > 0 && !(p === G.me && G.busy);
  if (p.moving) {
    dir.normalize();
    const before = p.pos.clone();
    p.pos.addScaledVector(dir, speedOf(p) * dt);
    collide(p.pos);
    if (p.target && before.distanceTo(p.pos) < speedOf(p) * dt * 0.15) p.ai.stuck = (p.ai.stuck || 0) + dt; else p.ai.stuck = 0;
    p.facing = Math.atan2(dir.x, dir.z);
    if (p === G.me && p.target) G.yaw += angDiff(Math.atan2(-dir.x, -dir.z), G.yaw) * 0.15; // 자동 이동 시 진행 방향 보기
  }
}
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
function animateBall(p, t) {
  p.group.position.set(p.pos.x, G.phase === 'meeting' ? 0.5 : 0, p.pos.z); // 회의 땐 의자 위
  const cur = p.group.rotation.y;
  let diff = p.facing - cur; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  p.group.rotation.y = cur + diff * 0.25;
  const hop = p.hopUntil && t < p.hopUntil ? Math.abs(Math.sin(t * 14)) * 0.6 : 0; // 말할 때 깡충
  p.body.position.y = PLAYER_R + hop + (p.moving ? Math.abs(Math.sin(t * 11 + p.id)) * 0.35 : Math.sin(t * 2 + p.id) * 0.04);
  p.body.scale.set(1, p.moving ? 1 - Math.abs(Math.cos(t * 11 + p.id)) * 0.08 : 1, 1); // 말랑말랑
  // 눈 깜빡임
  const blink = (t + p.blinkAt) % 3.6 < 0.12;
  p.eyes.forEach(e => e.scale.y = blink ? 0.15 : 1);
}

// ══════════════ 가시성 ══════════════
function refreshVisibility() {
  for (const p of G.players) {
    let vis;
    if (p === G.me) vis = false; // 1인칭: 내 몸은 안 보임
    else if (G.phase === 'night') vis = false;
    else vis = p.alive;
    p.group.visible = vis;
    p.bodyMat.opacity = p.alive ? 1 : 0.4;
  }
  for (const p of G.players) {
    const lit = p.alive;
    p.house.roofMat.color.set(lit ? p.house.roofColor : 0x8d8d99);
    p.house.winMat.color.set(G.phase === 'night' ? (lit ? 0xffd166 : 0x22222e) : (lit ? 0xbfe8ff : 0x77777f));
  }
}

// ══════════════ HUD ══════════════
function setPhaseChip(txt) { $('hud-phase').textContent = txt; }
function startTimer(sec, el = $('hud-timer')) { G.timerEnd = performance.now() + sec * 1000; G.timerEl = el; }
function timeLeft() { return Math.max(0, (G.timerEnd - performance.now()) / 1000); }
function updGauge() {
  const pct = Math.min(100, Math.round(G.missionDone / G.missionTarget * 100));
  $('hud-gauge').style.width = pct + '%'; $('hud-gauge-txt').textContent = pct + '%';
}
function toast(msg, cls = '', ms = 2200) {
  const t = $('toast'); t.innerHTML = msg; t.className = cls; t.style.display = 'block';
  clearTimeout(t._h); t._h = setTimeout(() => t.style.display = 'none', ms);
}
function updDebuffs() {
  const d = activeDebuffs(G.players), el = $('debuffs');
  const list = [];
  if (d.slowMove) list.push('💓 어지러움: 이동 속도 ↓');
  if (d.lowVision) list.push('🌬️ 호흡곤란: 시야 ↓');
  if (d.slowMission) list.push('🍎 영양실조: 미션 속도 ↓');
  if (d.puddles) list.push('🌊 노폐물 웅덩이: 밟으면 느려짐');
  el.innerHTML = G.phase === 'day' ? list.map(x => `<div class="db">${x}</div>`).join('') : '';
}
function renderMissionList() {
  const el = $('mission-list');
  if (G.phase !== 'day') { el.innerHTML = ''; return; }
  const me = G.me, fake = me.role === 'bacteria';
  el.innerHTML = `<div class="ml-title">${fake ? '🦠 가짜 미션 (연기용)' : '📋 오늘의 미션'}</div>` +
    me.missions.map(m => m.stage === 1 && !m.done
      ? `<div class="ml-item deliver">📦 산소 상자 배달 → <b>${zoneOf(m.deliver).name.split(' ').slice(1).join(' ')}</b> <span style="color:var(--dim)">(2/2)</span></div>`
      : `<div class="ml-item ${m.done ? 'done' : ''}">${m.done ? '✅' : '⬜'} ${missionFor(world.stations[m.st]).title} <span style="color:var(--dim)">· ${world.stations[m.st].zoneName.split(' ').slice(1).join(' ')}</span></div>`).join('') +
    (fake ? '<div class="ml-note">병균은 미션 게이지를 올릴 수 없어요. 수상해 보이지 않게 연기하세요!</div>' : '') +
    (!me.alive ? '<div class="ml-note">👻 유령이 되었지만 미션은 계속 도울 수 있어요</div>' : '');
  world.stations.forEach(s => { s.ring.material.opacity = 0; s.arrow.visible = false; s.beam.visible = false; });
  world.zones.forEach(z => { z.dBeam.visible = z.dBox.visible = false; });
  for (const m of me.missions) if (!m.done) {
    if (m.stage === 1) { const z = zoneOf(m.deliver); z.dBeam.visible = z.dBox.visible = true; continue; }
    const s = world.stations[m.st]; s.ring.material.opacity = .9; s.arrow.visible = true; s.beam.visible = true;
  }
}
function showRoleCard(onClose) {
  const r = ROLES[G.me.role], bact = r.team === 'B';
  const mates = bact ? G.players.filter(p => p !== G.me && p.role === 'bacteria').map(p => p.name) : [];
  openModal(`
    <div class="role-wrap">
      <img class="role-img ${bact ? 'bact' : ''}" src="${ROLE_IMG(r.id)}" alt="${r.name}">
      <div>
        <div class="role-name">${r.icon} ${r.name} <span style="font-size:1rem;color:var(--dim)">(${r.alias})</span></div>
        <span class="role-team ${bact ? 'b' : 'g'}">${bact ? '⚠️ 병균 팀' : '💙 우리 몸 팀'}</span>
        <div class="role-desc">${r.desc}</div>
        <div class="role-ab">능력: <b>${r.ability}</b></div>
        ${mates.length ? `<div class="role-ab" style="color:#ff8097">🦠 병균 팀원: ${mates.join(', ')}</div>` : ''}
        <div class="role-ab" style="color:var(--dim)">밤 순서: 💪 보디가드 → 🦠 병균 → 👁️ 경찰 → 🛡️ 의사</div>
      </div>
    </div>
    <div class="modal-actions"><button class="btn-p" id="rc-ok">확인 ✓</button></div>`);
  $('rc-ok').onclick = () => { closeModal(); onClose && onClose(); };
}
$('hud-role').addEventListener('click', () => { if ($('modal').classList.contains('hidden')) showRoleCard(); });
function openModal(html) { $('modal-box').innerHTML = html; $('modal').classList.remove('hidden'); }
function closeModal() { $('modal').classList.add('hidden'); }

// ══════════════ 상호작용 ══════════════
// 1인칭: 가까이 있고 + 대략 바라보고 있어야 행동 가능
function facing(x, z, range) {
  const me = G.me.pos, dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz);
  if (d > range) return false;
  if (d < 1.7) return true;
  return (-Math.sin(G.yaw) * dx + -Math.cos(G.yaw) * dz) / d > 0.4;
}
function findInteract() {
  const me = G.me;
  if (G.busy || !G.controlsOn) return null;
  if (G.phase === 'day') {
    if (SAB.active && me.alive) {
      const def = SABOTAGES[SAB.active.id], r = world.repairs[def.zone];
      if (facing(r.x, r.z, 3.4)) return { kind: 'repair', label: '🔧 ' + def.fix, red: true };
    }
    for (const m of me.missions) {
      if (m.done) continue;
      if (m.stage === 1) {
        const z = zoneOf(m.deliver);
        if (Math.hypot(z.x - me.pos.x, z.z - me.pos.z) < 7.5) return { kind: 'deliver', m, label: '📦 산소 상자 내려놓기' };
        continue;
      }
      const s = world.stations[m.st];
      if (facing(s.x, s.z, 3.2)) return { kind: 'mission', m, s, label: '📋 ' + missionFor(s).title };
    }
  } else if (G.phase === 'night' && G.nightActor) {
    const a = G.nightActor;
    for (const p of G.players) {
      if (!p.alive || p === me) continue;
      if (a.role === 'bacteria' && p.role === 'bacteria') continue;
      const d = p.house.door;
      if (facing(d.x, d.z, 2.6)) {
        const verb = { bodyguard: '💪 문 앞 지키기', bacteria: '🦠 몰래 들어가기', police: '👁️ 들어가서 조사', doctor: '🛡️ 들어가서 치료' }[a.role];
        return { kind: 'door', target: p, label: `${verb} (${p.name}의 집)`, red: a.role === 'bacteria' };
      }
    }
  }
  return null;
}
function updPrompt() {
  const it = findInteract(); G.interact = it;
  const pr = $('prompt'), ab = $('act-btn');
  if (it) {
    pr.textContent = it.label + '  [E]'; pr.style.display = 'block';
    ab.style.display = 'block'; ab.classList.toggle('red', !!it.red);
  } else { pr.style.display = 'none'; ab.style.display = 'none'; }
}
async function doInteract() {
  const it = G.interact; if (!it || G.busy) return;
  if (it.kind === 'mission') {
    G.busy = true; G.me.target = null; releaseMouse();
    $('modal').classList.remove('hidden');
    if (missionFor(it.s).type === 'deliver' && !it.m.deliver) it.m.deliver = pickDeliverZone();
    const ok = await runMission($('modal-box'), it.s, { slow: activeDebuffs(G.players).slowMission, fake: G.me.role === 'bacteria', deliverTo: it.m.deliver && zoneOf(it.m.deliver).name.split(' ').slice(1).join(' ') });
    closeModal(); G.busy = false;
    if (ok === 'deliver') {
      it.m.stage = 1; renderMissionList();
      toast(`🚚 상자를 실었어요!<br><span style="font-size:1rem">초록 빛기둥이 있는 ${zoneOf(it.m.deliver).name}(으)로 배달하세요</span>`, 'good', 2400);
    } else if (ok) {
      it.m.done = true;
      if (G.me.role !== 'bacteria') { G.missionDone++; updGauge(); toast('✅ 미션 완료! 몸 팀 게이지 상승', 'good', 1400); }
      else toast('🦠 (연기 성공) 게이지는 오르지 않아요', '', 1400);
      renderMissionList();
    }
  } else if (it.kind === 'deliver') {
    it.m.done = true;
    fx.burst('heal', G.me.pos.clone().setY(1.2), 14);
    if (G.me.role !== 'bacteria') { G.missionDone++; updGauge(); toast('✅ 배달 완료! 몸 팀 게이지 상승', 'good', 1400); }
    else toast('🦠 (연기 성공) 게이지는 오르지 않아요', '', 1400);
    renderMissionList();
  } else if (it.kind === 'repair') {
    G.busy = true; G.me.target = null; releaseMouse();
    const def = SABOTAGES[SAB.active.id];
    $('modal').classList.remove('hidden');
    const ok = await runRepair($('modal-box'), def, c => { G.repairCancel = c; }, () => !SAB.active || SAB.active.id !== def.id);
    G.repairCancel = null; closeModal(); G.busy = false;
    if (ok && SAB.active && SAB.active.id === def.id) endSabotage(G.me);
  } else if (it.kind === 'door' && G.nightActor) {
    G.nightActor.resolve(it.target.id);
  }
}

// 배달 미션 목적지: 혈관이 아닌 다른 기관
const zoneOf = id => world.zones.find(z => z.id === id);
const pickDeliverZone = () => rand(world.zones.filter(z => z.id !== 'vessel')).id;

// ══════════════ 봇 AI ══════════════
/** 기계(그룹) 앞쪽 dist 만큼 떨어진 곳, 옆으로 조금 흩어지게 */
function frontOf(obj, dist, spread) {
  const f = obj.getWorldDirection(new THREE.Vector3()); f.y = 0; f.normalize();
  const side = new THREE.Vector3(-f.z, 0, f.x).multiplyScalar((Math.random() - .5) * spread);
  return obj.getWorldPosition(new THREE.Vector3()).setY(0).addScaledVector(f, dist).add(side);
}
function botDayStart(p) { p.ai = { wait: Math.random() * 2, task: null, stuck: 0 }; }
function botDayUpdate(p, dt) {
  const ai = p.ai;
  if (ai.repair) { // 방해 고치러 가기
    if (!SAB.active || SAB.active.id !== ai.repair.id) { ai.repair = null; ai.task = null; p.target = null; ai.wait = 0.5 + Math.random(); return; }
    if (ai.repair.delay > 0) ai.repair.delay -= dt; // 알아채기 전에는 하던 일 계속
    else {
      const r = world.repairs[SABOTAGES[ai.repair.id].zone];
      const spot = () => frontOf(r.group, 2.4, 1.0);
      if (!ai.repair.going) { ai.repair.going = true; ai.task = null; p.target = spot(); }
      if (ai.stuck > 1.2) { p.target = p.pos.clone().add(new THREE.Vector3(Math.random() - .5, 0, Math.random() - .5).multiplyScalar(8)); ai.repair.detour = true; ai.stuck = 0; }
      if (!p.target) {
        if (ai.repair.detour) { ai.repair.detour = false; p.target = spot(); }
        else if ((ai.repair.work -= dt) <= 0) endSabotage(p);
      }
      return;
    }
  }
  if (ai.wait > 0) { ai.wait -= dt; return; }
  if (ai.task && !p.target) {
    // 도착 → 미션 수행 중
    if (ai.task.working == null) { ai.task.working = ai.task.m?.stage === 1 ? 1 : (activeDebuffs(G.players).slowMission ? 10 : 6) + Math.random() * 4; return; }
    ai.task.working -= dt;
    if (ai.task.working <= 0) {
      const m = ai.task.m;
      if (m && !m.stage && missionFor(world.stations[m.st]).type === 'deliver') { // 배달: 상자 싣고 다른 구역으로
        m.stage = 1; m.deliver = pickDeliverZone(); const z = zoneOf(m.deliver);
        p.target = new THREE.Vector3(z.x, 0, z.z).add(new THREE.Vector3(-z.x, 0, -z.z).normalize().multiplyScalar(4 + Math.random() * 2));
        ai.task.working = null; return;
      }
      if (m) { m.done = true; if (p.role !== 'bacteria') { G.missionDone++; updGauge(); } }
      ai.task = null; ai.wait = 0.5 + Math.random() * 2;
    }
    return;
  }
  if (!ai.task) {
    const next = p.missions.find(m => !m.done);
    const st = next ? world.stations[next.st] : rand(world.stations);
    ai.task = { m: next || null, working: null };
    if (next && next.stage === 1) { const z = zoneOf(next.deliver); p.target = new THREE.Vector3(z.x * 0.92, 0, z.z * 0.92); return; }
    p.target = frontOf(st.group, 2.3, 0.9); // 기계 화면 앞에 서기 (건물 안 방에서도 기계에 안 끼게)
    if (!next) ai.task.m = null;
  }
  if (p.ai.stuck > 1.2) { // 끼었으면 옆으로 비켜 다시
    p.target = p.pos.clone().add(new THREE.Vector3(Math.random() - .5, 0, Math.random() - .5).multiplyScalar(8)); p.ai.stuck = 0; ai.task = null; ai.wait = 0.6;
  }
}
const alive = () => G.players.filter(p => p.alive);
function botNightChoice(role, actor) {
  const others = alive().filter(p => p !== actor);
  if (role === 'bodyguard') return rand(others).id;
  if (role === 'bacteria') {
    const targets = alive().filter(p => p.role !== 'bacteria');
    // 회의에서 자기를 의심한 사람을 노림
    const angry = targets.filter(p => (p.accused || []).includes(actor.id));
    return (angry.length && Math.random() < .6 ? rand(angry) : rand(targets)).id;
  }
  if (role === 'police') {
    const cand = others.filter(p => actor.known[p.id] === undefined);
    return (cand.length ? rand(cand) : rand(others)).id;
  }
  if (role === 'doctor') return Math.random() < 0.35 ? actor.id : rand(others).id;
}

// ══════════════ 병균의 방해 (사보타주) ══════════════
const SAB = { active: null, readyAt: 0 };
function canSabotage(p) {
  return G.phase === 'day' && p.alive && p.role === 'bacteria' && !SAB.active && performance.now() >= SAB.readyAt && timeLeft() > 12;
}
function startSabotage(id, by) {
  const def = SABOTAGES[id];
  SAB.active = { id, by: by.id, end: def.critical ? performance.now() + S.oxygenTime * 1000 : null };
  world.repairs[def.zone].alarm = true;
  setEnv('day');
  toast(`🚨 ${def.icon} ${def.name}!<br><span style="font-size:1rem">${def.desc}<br>🔧 ${world.zones.find(z => z.id === def.zone).name.split(' ').slice(1).join(' ')}의 수리 기계로 가세요</span>`, 'bad', 3200);
  // 몸 팀 컴퓨터 1~2명이 잠시 뒤 알아채고 고치러 감 (가까운 순)
  const r = world.repairs[def.zone];
  const helpers = alive().filter(q => q.isBot && q.role !== 'bacteria').sort((a, b) => a.pos.distanceTo(new THREE.Vector3(r.x, 0, r.z)) - b.pos.distanceTo(new THREE.Vector3(r.x, 0, r.z)));
  helpers.slice(0, def.critical ? 2 : 1).forEach((q, i) => { q.ai.repair = { id, delay: (FAST ? 2 : 5) + i * 4 + Math.random() * 5, work: 2.5 + Math.random() }; });
  updSabUI();
}
function endSabotage(by, silent = false) {
  if (!SAB.active) return;
  const def = SABOTAGES[SAB.active.id];
  world.repairs[def.zone].alarm = false;
  SAB.active = null;
  SAB.readyAt = performance.now() + S.sabotageCooldown * 1000;
  if (G.phase === 'day') setEnv('day');
  if (!silent && by) toast(`✅ ${josa(by === G.me ? '내' : by.name, '이', '가')} ${def.fix}에 성공했습니다!`, 'good', 1800);
  updSabUI();
}
function sabotageTick() {
  const now = performance.now();
  if (SAB.active?.end && now > SAB.active.end) { // 산소 부족을 못 고침 → 게이지 감소
    const lost = Math.round(G.missionTarget * S.oxygenPenalty);
    G.missionDone = Math.max(0, G.missionDone - lost); updGauge();
    endSabotage(null, true);
    toast(`💨 산소 공급 실패!<br><span style="font-size:1rem">몸 팀 미션 게이지가 ${Math.round(S.oxygenPenalty * 100)}% 줄었습니다</span>`, 'bad', 2800);
  }
  // 컴퓨터 병균: 가끔 방해
  for (const b of alive().filter(p => p.isBot && p.role === 'bacteria')) {
    if (canSabotage(b) && Math.random() < 0.2 / 6) startSabotage(rand(Object.keys(SABOTAGES)), b); // 약 6초에 한 번꼴 20%
  }
  updSabUI();
}
function updSabUI() {
  const btn = $('sab-btn'), al = $('alarm');
  const mine = G.phase === 'day' && G.me && G.me.role === 'bacteria' && G.me.alive;
  btn.style.display = mine ? 'block' : 'none';
  if (mine) {
    const wait = Math.ceil((SAB.readyAt - performance.now()) / 1000);
    btn.disabled = !canSabotage(G.me);
    btn.innerHTML = SAB.active ? '🦠 방해 중' : wait > 0 ? `🦠 방해<br><small>${wait}초</small>` : timeLeft() <= 12 ? '🦠 방해<br><small>곧 밤</small>' : '🦠 방해<br><small>[Q]</small>';
  }
  if (SAB.active && G.phase === 'day') {
    const def = SABOTAGES[SAB.active.id];
    const left = SAB.active.end ? ' ' + fmt((SAB.active.end - performance.now()) / 1000) : '';
    al.innerHTML = `🚨 ${def.icon} ${def.name}${left} · 🔧 ${world.zones.find(z => z.id === def.zone).icon} 수리 기계로!`;
    al.style.display = 'block';
    $('vignette').classList.toggle('on', !!def.critical);
  } else { al.style.display = 'none'; $('vignette').classList.remove('on'); }
}
function openSabMenu() {
  if (!canSabotage(G.me) || G.busy) return;
  G.busy = true; releaseMouse();
  openModal(`<div class="modal-title">🦠 어떤 방해를 할까요?</div>
    <div class="modal-sub">몸 팀은 해당 구역의 🔧 수리 기계에서 고칠 수 있어요. 방해가 끝나면 ${S.sabotageCooldown}초 뒤 다시 쓸 수 있어요.</div>
    <div class="sab-list">${Object.values(SABOTAGES).map(d => `<button class="sab-item" data-id="${d.id}"><span class="si">${d.icon}</span><b>${d.name}</b><small>${d.desc}</small></button>`).join('')}</div>
    <div class="modal-actions"><button class="btn-s" id="sab-cancel">취소</button></div>`);
  const done = () => { closeModal(); G.busy = false; };
  $('modal-box').querySelectorAll('.sab-item').forEach(b => b.onclick = () => { done(); if (canSabotage(G.me)) startSabotage(b.dataset.id, G.me); });
  $('sab-cancel').onclick = done;
}
$('sab-btn').addEventListener('click', openSabMenu);

// ══════════════ 페이즈: 낮 ══════════════
async function dayPhase() {
  G.phase = 'day';
  setPhaseChip(`☀️ ${G.day}일차 낮 · 미션`);
  setEnv('day'); flash.intensity = 0;
  const d = activeDebuffs(G.players);
  if (d.puddles && world.puddles.length === 0) {
    for (let i = 0; i < 20; i++) { const a = Math.random() * Math.PI * 2, r = PLAZA_R + 3 + Math.random() * (MAP_RADIUS - PLAZA_R - 11); world.puddles.push(makePuddle(scene, Math.cos(a) * r, Math.sin(a) * r)); }
  }
  // 미션 배정 (매일 S.missionsPerPlayer개씩)
  for (const p of G.players) {
    const picks = shuffle(world.stations.map(s => s.idx)).slice(0, S.missionsPerPlayer);
    p.missions = picks.map(st => ({ st, done: false }));
    if (p.isBot) botDayStart(p);
  }
  G.players.forEach(placeAtHouse);
  refreshVisibility(); renderMissionList(); updDebuffs(); updGauge();
  G.controlsOn = true;
  SAB.active = null; SAB.readyAt = performance.now() + S.sabotageFirstDelay * 1000; updSabUI();
  toast(`☀️ ${G.day}일차 낮<br><span style="font-size:1rem">미션을 수행하세요! 낮에는 아무도 공격할 수 없어요</span>`, '', 2600);
  startTimer(S.dayTime);
  while (timeLeft() > 0) {
    await sleep(200);
    sabotageTick();
    if (G.missionDone >= G.missionTarget) break;
  }
  if (G.repairCancel) G.repairCancel();
  if (G.busy) { closeModal(); G.busy = false; }
  endSabotage(null, true);
  G.controlsOn = false; G.me.target = null; releaseMouse();
  world.stations.forEach(s => { s.ring.material.opacity = 0; s.arrow.visible = false; s.beam.visible = false; });
  $('mission-list').innerHTML = ''; $('debuffs').innerHTML = '';
  return checkWin(G.players, G.missionDone / G.missionTarget);
}

// ══════════════ 페이즈: 밤 ══════════════
const ROLE_CALL = {
  bodyguard: { icon: '💪', subj: '보디가드(뼈와근육)가', name: '보디가드(뼈와근육)', act: '지킬 사람의 집 문 앞으로 가세요' },
  bacteria:  { icon: '🦠', subj: '병균이', name: '병균',              act: '공격할 사람의 집에 몰래 들어가세요' },
  police:    { icon: '👁️', subj: '경찰(감각기관)이', name: '경찰(감각기관)',     act: '의심 가는 사람의 집에 들어가 조사하세요' },
  doctor:    { icon: '🛡️', subj: '의사(면역력)가', name: '의사(면역력)',       act: '살릴 사람의 집에 가서 치료하세요' },
};
function cover(show, { ico = '🌙', title = '', sub = '', timer = '' } = {}) {
  const c = $('night-cover'); c.classList.toggle('show', show);
  $('nc-ico').textContent = ico; $('nc-title').textContent = title; $('nc-sub').textContent = sub; $('nc-timer').textContent = timer;
  $('nc-choices').innerHTML = '';
}
async function nightPhase() {
  G.phase = 'night';
  updSabUI();
  setPhaseChip(`🌙 ${G.day}일차 밤`);
  G.na = { guard: null, attack: null, attackBlocked: false, investigate: null, heal: null };
  G.players.forEach(placeAtHouse);
  world.houses.forEach(h => { h.shield.visible = false; h.doorTarget = 0; });
  setEnv('night');
  refreshVisibility();
  cover(true, { ico: '🌙', title: '밤이 되었습니다', sub: '모두 자기 집으로 돌아갔습니다.\n눈을 감으세요...' });
  await sleep(FAST ? 1200 : 2500);

  for (const role of nightTurns(G.players)) {
    const call = ROLE_CALL[role];
    const actors = G.players.filter(p => p.role === role && p.alive);
    const meActs = actors.includes(G.me);
    if (meActs) await myNightTurn(role, call);
    else {
      // 내가 아닌 역할: 화면은 어둡게, 턴 시간만 흐름 (죽은 역할도 똑같이 기다림)
      cover(true, { ico: call.icon, title: `${call.subj} 눈을 떴습니다`, sub: '다른 사람들은 눈을 감고 기다리세요...' });
      const wait = FAST ? 2 : 4 + Math.random() * 2;
      const end = performance.now() + wait * 1000;
      while (performance.now() < end) { $('nc-timer').textContent = '⏳ ' + Math.ceil((end - performance.now()) / 1000); await sleep(200); }
      if (actors.length) botNightAct(role, actors[0]);
    }
  }
  cover(true, { ico: '🌅', title: '아침이 밝았습니다', sub: '모두 눈을 뜨고 뇌 광장 회의실로 모이세요!' });
  await sleep(FAST ? 1000 : 2200);
  cover(false);
}
function botNightAct(role, actor) {
  const t = botNightChoice(role, actor);
  if (role === 'bodyguard') G.na.guard = t;
  else if (role === 'bacteria') { G.na.attack = t; if (G.na.guard === t) G.na.attackBlocked = true; }
  else if (role === 'police') { G.na.investigate = t; actor.known[t] = G.players[t].role === 'bacteria'; }
  else if (role === 'doctor') G.na.heal = t;
}
async function myNightTurn(role, call) {
  const me = G.me;
  // 의사: 눈을 뜨기 전에 먼저 선택
  if (role === 'doctor') {
    cover(true, { ico: '🛡️', title: '의사(면역력)의 차례', sub: '눈을 뜨기 전에 먼저 정하세요.\n(내가 공격받았는지는 알 수 없어요)' });
    const choice = await new Promise(res => {
      $('nc-choices').innerHTML = '<button class="btn-p" id="d-self">🛡️ 나를 살린다</button><button class="btn-s" id="d-other">🏃 다른 사람을 살린다</button>';
      $('d-self').onclick = () => res('self'); $('d-other').onclick = () => res('other');
    });
    if (choice === 'self') {
      G.na.heal = me.id;
      cover(true, { ico: '🛡️', title: '오늘 밤은 나 자신을 지킵니다', sub: '집 안에서 면역력을 키우는 중...' });
      await sleep(1500);
      return;
    }
  }
  // 눈 뜨기: 맵에서 직접 걸어가 행동
  cover(true, { ico: call.icon, title: `${call.name}, 눈을 뜨세요`, sub: call.act });
  await sleep(FAST ? 700 : 1600);
  cover(false);
  flash.intensity = 8;
  setPhaseChip(`🌙 ${call.icon} 나의 차례`);
  const targetId = await new Promise(res => {
    G.nightActor = { role, resolve: res };
    refreshVisibility();
    if (role === 'bacteria') G.players.filter(p => p.role === 'bacteria' && p !== me && p.alive).forEach(p => { p.group.visible = true; });
    G.controlsOn = true;
    toast(`${call.icon} ${call.act}`, '', 2400);
    startTimer(S.nightTurnTime);
    const chk = setInterval(() => { if (timeLeft() <= 0) { clearInterval(chk); res(null); } }, 200);
    G.nightActor.cancel = () => clearInterval(chk);
  });
  G.nightActor.cancel(); G.nightActor = null; G.controlsOn = false; me.target = null; releaseMouse();
  updPrompt();
  if (targetId != null) {
    const h = G.players[targetId].house, hc = new THREE.Vector3(h.x, 0, h.z);
    const at = h.door.clone().lerp(hc, 0.35);
    // 한 걸음 물러나서 문을 바라봄 (연출이 잘 보이게)
    const outDir = h.door.clone().sub(hc).normalize();
    me.pos.copy(h.door).addScaledVector(outDir, 2.6);
    G.yaw = Math.atan2(outDir.x, outDir.z); G.pitch = 0.05;
    const blocked = role === 'bacteria' && G.na.guard === targetId;
    if (!blocked && role !== 'bodyguard') h.doorTarget = 1; // 집에 들어가는 역할만 문이 열림 (보디가드는 밖에서 지킴)
    fx.burst(blocked ? 'guard' : { bodyguard: 'guard', bacteria: 'smoke', police: 'scan', doctor: 'heal' }[role], at.setY(1.0), blocked ? 14 : 22);
    if (blocked) fx.burst('block', at, 0);
    setTimeout(() => { h.doorTarget = 0; }, 1800);
  }
  const tName = targetId != null ? G.players[targetId].name : null;
  if (targetId == null) {
    toast('⏰ 시간이 지나 아무 행동도 하지 못했습니다', 'bad', 2000);
  } else if (role === 'bodyguard') {
    G.na.guard = targetId; G.players[targetId].house.shield.visible = true;
    toast(`💪 ${tName}의 집 문 앞을 지킵니다`, 'good', 2000);
  } else if (role === 'bacteria') {
    G.na.attack = targetId;
    if (G.na.guard === targetId) {
      G.na.attackBlocked = true;
      G.players[targetId].house.shield.visible = true;
      toast('🛡️ 보디가드가 지키고 있습니다!<br><span style="font-size:1rem">들어갈 수 없습니다. 턴이 종료됩니다.</span>', 'bad', 2600);
    } else toast(`🦠 ${tName}의 집에 몰래 들어가 공격했습니다...`, 'bad', 2200);
  } else if (role === 'police') {
    G.na.investigate = targetId;
    const isB = G.players[targetId].role === 'bacteria';
    me.known[targetId] = isB;
    toast(isB ? `⚠️ ${josa(tName, '은', '는')} <b style="color:#ff3b5c">병균</b>입니다!` : `✅ ${josa(tName, '은', '는')} 병균이 아닙니다.`, isB ? 'bad' : 'good', 3000);
  } else if (role === 'doctor') {
    G.na.heal = targetId;
    toast(`🛡️ ${josa(tName, '을', '를')} 치료했습니다`, 'good', 2000);
  }
  await sleep(2400);
  flash.intensity = 0;
  me.pos.copy(me.house.door);
  refreshVisibility();
}

// ══════════════ 페이즈: 아침 회의 ══════════════
const CHAT_GENERIC = [
  '나는 {zone}에서 미션하고 있었어.', '{name} 좀 수상하지 않아?', '어젯밤엔 아무 소리도 못 들었어...',
  '{name:은는} 계속 미션하는 거 봤어. 믿을 만해.', '증거 없이 몰아가면 안 돼!', '오늘은 기권하는 게 나을지도...',
  '{name}, 아까 어디 있었어?', '미션 게이지 빨리 채우자!',
];
function chat(who, text) {
  if (who && who !== G.me) { G.speaker = who; who.hopUntil = clock.elapsedTime + 0.8; } // 말하는 사람 쪽을 봄
  const el = $('mt-chat'), d = document.createElement('div');
  d.className = 'msg' + (who ? '' : ' sys');
  d.innerHTML = who ? `<b style="color:${CSS(who.color)}">${who.name}</b>${text}` : text;
  el.appendChild(d); el.scrollTop = el.scrollHeight;
}
function accuse(from, targetId, weight = 1) {
  for (const p of G.players) if (p.isBot && p !== from) p.suspicion[targetId] = (p.suspicion[targetId] || 0) + weight * (0.5 + Math.random());
  const t = G.players[targetId]; t.accused = t.accused || []; if (from) t.accused.push(from.id);
}
function botSay(p) {
  const others = alive().filter(o => o !== p);
  if (!others.length) return;
  // 경찰 봇: 병균 발견 시 공개
  if (p.role === 'police') {
    const found = Object.entries(p.known).find(([id, v]) => v && G.players[id].alive);
    if (found && !p.ai.revealed) { p.ai.revealed = true; chat(p, `내가 경찰(감각기관)이야! 어젯밤 ${G.players[found[0]].name}의 집에 들어가 봤는데 <b style="color:#ff3b5c">병균</b>이었어!`); accuse(p, +found[0], 4); return; }
    const clear = Object.entries(p.known).find(([id, v]) => !v && G.players[id].alive && Math.random() < .4);
    if (clear) { chat(p, `${josa(G.players[clear[0]].name, '은', '는')} 병균 아닌 것 같아. 내가 확인했거든.`); return; }
  }
  if (p.role === 'bacteria' && Math.random() < .5) {
    const t = rand(others.filter(o => o.role !== 'bacteria'));
    if (t) { chat(p, `${josa(t.name, '이', '가')} 수상해. 아까 미션 안 하고 돌아다니던데?`); accuse(p, t.id, 1); return; }
  }
  const t = rand(others);
  const line = rand(CHAT_GENERIC).replace('{name:은는}', josa(t.name, '은', '는')).replace('{name}', t.name).replace('{zone}', rand(ZONES).name.split(' ').slice(1).join(' '));
  if (line.includes('수상') || line.includes('어디 있었')) accuse(p, t.id, 0.6);
  chat(p, line);
}
function renderMeetingPlayers(voteMode, onPick, sel) {
  const box = $('mt-players');
  box.innerHTML = '';
  G.players.forEach(p => {
    const d = document.createElement('div');
    const can = voteMode && p.alive && p !== G.me && G.me.alive;
    d.className = 'mp' + (p.alive ? '' : ' dead') + (can ? ' votable' : '') + (sel === p.id ? ' sel' : '');
    d.innerHTML = `<span class="dot" style="background:${CSS(p.color)}"></span>${p.name}${p === G.me ? ' (나)' : ''}${p.alive ? '' : ' 👻'}<span class="vc" id="vc-${p.id}"></span>`;
    if (can) d.onclick = () => onPick(p.id);
    box.appendChild(d);
  });
  if (voteMode && G.me.alive) {
    const d = document.createElement('div');
    d.className = 'mp votable' + (sel === 'abstain' ? ' sel' : '');
    d.innerHTML = '🤷 기권';
    d.onclick = () => onPick('abstain');
    box.appendChild(d);
  }
}
async function meetingPhase() {
  G.phase = 'meeting';
  setPhaseChip(`🌅 ${G.day}일차 아침 회의`);
  setEnv('meeting'); flash.intensity = 0; releaseMouse();
  // 원탁 둘레 자기 의자에 앉기 (1인칭: 내 자리에서 테이블을 바라봄)
  G.players.forEach(p => { const a = p.id / G.players.length * Math.PI * 2; p.pos.set(Math.cos(a) * SEAT_R, 0, Math.sin(a) * SEAT_R); p.target = null; p.facing = Math.atan2(-p.pos.x, -p.pos.z); });
  G.yaw = Math.atan2(G.me.pos.x, G.me.pos.z); G.pitch = -0.2; G.speaker = null;

  // 밤 결과 처리
  const res = resolveNight(G.players, G.na);
  const anns = [];
  let red = 0;
  if (res.victim != null) {
    const v = G.players[res.victim]; v.alive = false;
    anns.push(['bad', `💀 지난 밤, <b>${josa(v.name, '이', '가')}</b> 병균의 공격을 받아 쓰러졌습니다...`]);
    if (ROLES[v.role].citizen) { red += S.reduce[v.role]; anns.push(['warn', `⏰ 효과: ${CITIZEN_EFFECT[v.role]} 회의 시간 -${S.reduce[v.role]}초`]); }
  } else if (res.blocked) anns.push(['good', '🛡️ 지난 밤, 누군가의 집 앞을 보디가드가 지켜냈습니다. 아무도 다치지 않았습니다.']);
  else if (res.saved != null) anns.push(['good', '🛡️✨ 지난 밤 병균의 공격이 있었지만, 면역력이 병을 물리쳤습니다!']);
  else anns.push(['good', '✨ 지난 밤 아무 일도 일어나지 않았습니다.']);
  if (G.pendingReduce) { red += G.pendingReduce; anns.push(['warn', `⏰ 지난 투표 탈락 효과: ${CITIZEN_EFFECT[G.pendingReduceRole]} 회의 시간 -${G.pendingReduce}초`]); G.pendingReduce = 0; }
  G.meetingTime = Math.max(S.minMeetingTime, G.meetingTime - red);
  refreshVisibility();

  const win = checkWin(G.players, G.missionDone / G.missionTarget);
  $('meeting').classList.remove('hidden');
  $('mt-title').textContent = `🌅 ${G.day}일차 아침 회의`;
  $('mt-ann').innerHTML = anns.map(([c, t]) => `<div class="ann ${c}">${t}</div>`).join('');
  $('mt-chat').innerHTML = '';
  if (win) { await sleep(2500); $('meeting').classList.add('hidden'); return win; }

  // 토론
  $('mt-vote-head').textContent = '생존자';
  renderMeetingPlayers(false);
  chat(null, `토론 시간 ${fmt(G.meetingTime)} — 채팅으로 하거나 교실에서 직접 말로 토론하세요.`);
  if (!G.me.alive) chat(null, '👻 당신은 유령입니다. 대화와 투표에 참여할 수 없어요.');
  $('mt-input').disabled = !G.me.alive;
  startTimer(G.meetingTime, $('mt-timer'));
  let skip = false;
  $('mt-vote-btn').style.display = ''; $('mt-vote-btn').textContent = '🗳️ 바로 투표하기';
  $('mt-vote-btn').onclick = () => { skip = true; };
  G.players.forEach(p => p.ai.revealed = p.ai.revealed || false);
  let nextBot = performance.now() + 1500;
  while (timeLeft() > 0 && !skip) {
    await sleep(200);
    if (performance.now() > nextBot) { const b = rand(alive().filter(p => p.isBot)); if (b) botSay(b); nextBot = performance.now() + 2500 + Math.random() * 3500; }
  }

  // 투표
  $('mt-title').textContent = '🗳️ 투표';
  $('mt-vote-head').textContent = G.me.alive ? '의심되는 사람을 고르세요' : '👻 투표 진행 중...';
  chat(null, '투표를 시작합니다. 자기 자신에게는 투표할 수 없고, 기권할 수 있어요.');
  let myVote = undefined;
  const pick = id => { myVote = id; renderMeetingPlayers(true, pick, id); $('mt-vote-btn').disabled = false; };
  renderMeetingPlayers(true, pick);
  $('mt-vote-btn').textContent = '투표 확정 ✓';
  $('mt-vote-btn').disabled = G.me.alive;
  let confirmed = !G.me.alive;
  $('mt-vote-btn').onclick = () => { if (myVote !== undefined) confirmed = true; };
  startTimer(FAST ? 10 : 20, $('mt-timer'));
  while (!confirmed && timeLeft() > 0) await sleep(150);
  const votes = {};
  if (G.me.alive) votes[G.me.id] = (myVote === undefined || myVote === 'abstain') ? null : myVote;
  for (const p of alive().filter(p => p.isBot)) votes[p.id] = botVote(p);
  const t = tallyVotes(G.players, votes);
  // 결과 표시
  renderMeetingPlayers(false);
  for (const [id, c] of Object.entries(t.tally)) { const el = $('vc-' + id); if (el) el.textContent = c ? `${c}표` : ''; }
  const lines = Object.entries(votes).map(([v, tg]) => `${G.players[v].name} → ${tg == null ? '기권' : G.players[tg].name}`);
  chat(null, '📊 ' + lines.join(' · '));
  let verdict;
  if (t.allAbstain) verdict = '모든 플레이어가 기권했습니다. 아무도 탈락하지 않습니다.';
  else if (t.tie) verdict = '동점! 아무도 탈락하지 않습니다.';
  else {
    const el = G.players[t.eliminated]; el.alive = false;
    verdict = `🗳️ <b>${josa(el.name, '이', '가')}</b> ${t.tally[el.id]}표로 탈락했습니다. (역할은 비공개)`;
    if (ROLES[el.role].citizen) { G.pendingReduce = S.reduce[el.role]; G.pendingReduceRole = el.role; }
  }
  $('mt-ann').innerHTML = `<div class="ann ${t.eliminated != null ? 'bad' : 'warn'}">${verdict}</div>`;
  $('mt-vote-btn').textContent = '다음 →'; $('mt-vote-btn').disabled = false;
  await new Promise(r => { $('mt-vote-btn').onclick = r; setTimeout(r, FAST ? 3000 : 12000); });
  $('meeting').classList.add('hidden');
  refreshVisibility();
  return checkWin(G.players, G.missionDone / G.missionTarget);
}
function botVote(p) {
  const cands = alive().filter(o => o !== p);
  if (p.role === 'police') { const f = cands.find(o => p.known[o.id]); if (f) return f.id; }
  if (p.role === 'bacteria') { const good = cands.filter(o => o.role !== 'bacteria'); good.sort((a, b) => (G.players.filter(x => x.alive && x.isBot && x !== p).reduce((s, x) => s + (x.suspicion[b.id] || 0), 0)) - (G.players.filter(x => x.alive && x.isBot && x !== p).reduce((s, x) => s + (x.suspicion[a.id] || 0), 0))); return Math.random() < .7 ? good[0].id : rand(good).id; }
  let best = null, bs = 0;
  for (const o of cands) { const s = (p.suspicion[o.id] || 0) - (p.known[o.id] === false ? 99 : 0); if (s > bs) { bs = s; best = o; } }
  if (best && bs > 0.8) return best.id;
  return Math.random() < .5 ? null : rand(cands).id;
}
$('mt-form').addEventListener('submit', e => {
  e.preventDefault();
  const inp = $('mt-input'), txt = inp.value.trim(); if (!txt || !G.me.alive) return;
  chat(G.me, txt.replace(/</g, '&lt;')); inp.value = '';
  // 내가 이름을 언급하면 봇들이 그 사람을 조금 더 의심
  for (const p of G.players) if (p !== G.me && p.alive && txt.includes(p.name)) accuse(G.me, p.id, 1.2);
  // 누군가 대답
  setTimeout(() => { const b = rand(alive().filter(p => p.isBot)); if (b) botSay(b); }, 900);
});

// ══════════════ 게임 종료 ══════════════
function gameOver(winner) {
  G.phase = 'over'; G.controlsOn = false;
  const body = winner === 'body';
  const reason = body ? (G.players.some(p => p.alive && p.role === 'bacteria') ? '몸 팀이 미션 게이지를 모두 채웠습니다!' : '모든 병균이 제거되었습니다. 우리 몸이 건강을 되찾았습니다!') : '병균이 몸을 장악했습니다. 우리 몸이 병에 걸렸습니다!';
  const meWin = (G.me.role === 'bacteria') !== body;
  openModal(`
    <div class="modal-title" style="font-size:2rem">${body ? '💙 우리 몸 승리!' : '🦠 병균 승리!'}</div>
    <div class="modal-sub">${reason}<br><b style="color:${meWin ? '#00ff88' : '#ff8097'}">${meWin ? '🎉 당신의 팀이 이겼어요!' : '😢 당신의 팀이 졌어요'}</b></div>
    <div class="go-grid">${G.players.map(p => `
      <div class="go-item ${p.alive ? '' : 'dead'} ${p.role === 'bacteria' ? 'bact' : ''}">
        <img src="${ROLE_IMG(p.role)}"><div class="gn" style="color:${CSS(p.color)}">${p.name}${p.alive ? '' : ' 💀'}</div>
        <div class="gr">${ROLES[p.role].icon} ${ROLES[p.role].name} (${ROLES[p.role].alias})</div>
      </div>`).join('')}</div>
    <div class="modal-actions"><button class="btn-p" onclick="location.reload()">다시 하기 🔄</button></div>`);
}

// ══════════════ 메인 루프 ══════════════
async function gameLoop() {
  setupPlayers();
  refreshVisibility();
  $('hud-role').textContent = ROLES[G.me.role].icon + ' ' + ROLES[G.me.role].name;
  $('hud-role').classList.toggle('bact', G.me.role === 'bacteria');
  // 역할 확인
  openModal(`<div class="modal-title">🦠 우리 몸 마피아 3D</div>
    <div class="modal-sub">8명이 함께하는 시제품입니다 (나 + 컴퓨터 7명)<br>
    ☀️ 낮: 인체 맵을 돌아다니며 미션 수행 (병균은 🚨 방해 가능)<br>🌙 밤: 💪보디가드 → 🦠병균 → 👁️경찰 → 🛡️의사 순서로 눈을 뜨고 직접 집에 찾아가 행동<br>🌅 아침: 회의하고 투표</div>
    <div class="modal-actions"><button class="btn-p" id="st-go">내 역할 확인하기 🎴</button></div>`);
  await new Promise(r => $('st-go').onclick = r);
  await new Promise(r => showRoleCard(r));
  while (true) {
    let w = await dayPhase(); if (w) return gameOver(w);
    await nightPhase();
    w = await meetingPhase(); if (w) return gameOver(w);
    G.day++;
  }
}

// ══════════════ 미니맵 ══════════════
const mm = $('minimap'), mctx = mm.getContext('2d');
function drawMinimap() {
  const W = mm.width, c = W / 2, k = (W / 2 - 6) / (MAP_RADIUS + 4);
  mctx.clearRect(0, 0, W, W);
  const night = G.phase === 'night';
  mctx.fillStyle = night ? 'rgba(30,40,60,.88)' : 'rgba(150,212,120,.95)';
  mctx.beginPath(); mctx.arc(c, c, W / 2 - 2, 0, 7); mctx.fill();
  mctx.lineWidth = 3; mctx.strokeStyle = night ? '#3f8f4f' : '#4f9e48'; mctx.stroke();
  // 흙길
  mctx.strokeStyle = night ? 'rgba(200,180,140,.35)' : 'rgba(234,214,170,.95)'; mctx.lineWidth = Math.max(2, 3.2 * (W / 2 - 6) / (MAP_RADIUS + 4));
  for (const z of world.zones) { mctx.beginPath(); mctx.moveTo(c, c); mctx.lineTo(c + z.x * (W / 2 - 6) / (MAP_RADIUS + 4), c + z.z * (W / 2 - 6) / (MAP_RADIUS + 4)); mctx.stroke(); }
  const X = x => c + x * k, Z = z => c + z * k;
  for (const z of world.zones) { mctx.fillStyle = '#' + z.color.toString(16).padStart(6, '0'); mctx.beginPath(); mctx.arc(X(z.x), Z(z.z), 8 * k, 0, 7); mctx.fill(); mctx.font = `${Math.round(13 * W / 180)}px sans-serif`; mctx.textAlign = 'center'; mctx.textBaseline = 'middle'; mctx.fillText(z.icon, X(z.x), Z(z.z)); }
  mctx.fillStyle = '#e2dccf'; mctx.beginPath(); mctx.arc(c, c, 9.5 * k, 0, 7); mctx.fill();
  mctx.fillStyle = '#63c7f2'; mctx.beginPath(); mctx.arc(c, c, 3.6 * k, 0, 7); mctx.fill();
  for (const p of G.players) {
    const h = p.house; mctx.fillStyle = p.alive ? CSS(h.roofColor) : '#888';
    mctx.fillRect(X(h.x) - 2.4 * k * 1.6, Z(h.z) - 2.4 * k * 1.6, 4.8 * k * 1.6, 4.8 * k * 1.6);
  }
  if (G.phase === 'day') for (const m of G.me.missions) if (!m.done) {
    const s = m.stage === 1 ? zoneOf(m.deliver) : world.stations[m.st], pulse = 3 + Math.abs(Math.sin(clock.elapsedTime * 4)) * 3;
    mctx.fillStyle = m.stage === 1 ? '#5cff9d' : '#ffd23f'; mctx.strokeStyle = '#5a2a45'; mctx.lineWidth = 1.5;
    mctx.beginPath(); mctx.arc(X(s.x), Z(s.z), pulse, 0, 7); mctx.fill(); mctx.stroke();
  }
  if (SAB.active && G.phase === 'day') { // 방해: 빨간 수리 위치
    const r = world.repairs[SABOTAGES[SAB.active.id].zone], pulse = 4 + Math.abs(Math.sin(clock.elapsedTime * 6)) * 4;
    mctx.fillStyle = '#ff2244'; mctx.strokeStyle = '#fff'; mctx.lineWidth = 2;
    mctx.beginPath(); mctx.arc(X(r.x), Z(r.z), pulse, 0, 7); mctx.fill(); mctx.stroke();
  }
  // 나 (화살표)
  const mx = X(G.me.pos.x), mz = Z(G.me.pos.z);
  mctx.save(); mctx.translate(mx, mz); mctx.rotate(-G.yaw);
  mctx.fillStyle = '#fff'; mctx.strokeStyle = '#3a86ff'; mctx.lineWidth = 2.5;
  mctx.beginPath(); mctx.moveTo(0, -8); mctx.lineTo(6, 6); mctx.lineTo(0, 3); mctx.lineTo(-6, 6); mctx.closePath(); mctx.fill(); mctx.stroke();
  mctx.restore();
}

const clock = new THREE.Clock();
let mmTick = 0;
function frame() {
  const dt = Math.min(0.1, clock.getDelta()), t = clock.elapsedTime;
  world.update(t, dt); fx.update(dt); updEnv(dt);
  if (G.me) {
    if (G.phase === 'day') for (const p of G.players) { if (p.isBot && p.alive) botDayUpdate(p, dt); }
    // 방향키 ←→ 로 고개 돌리기
    if (canLook()) { if (keys.ArrowLeft) G.yaw += dt * 2.2; if (keys.ArrowRight) G.yaw -= dt * 2.2; }
    for (const p of G.players) {
      if (p === G.me) { if (G.phase === 'day' || (G.phase === 'night' && G.nightActor)) moveToward(p, dt); else p.moving = false; }
      else if (G.phase === 'day' && p.alive) moveToward(p, dt); else p.moving = false;
      if (G.phase === 'meeting' && p.alive) p.facing = Math.atan2(-p.pos.x, -p.pos.z);
      animateBall(p, t);
    }
    updPrompt();
    // ── 1인칭 카메라 ──
    if (window.__freeCam) { /* 디버그: 카메라 직접 조종 */ }
    else if (G.phase === 'meeting' && !G.me.alive) {
      camera.position.set(0, 16, 14); camera.rotation.set(-0.85, 0, 0); // 유령: 위에서 관전
    } else {
      if (G.phase === 'meeting' && G.speaker && G.speaker.alive && document.pointerLockElement !== canvas && look.id == null) {
        const sp = G.speaker.pos, want = Math.atan2(-(sp.x - G.me.pos.x), -(sp.z - G.me.pos.z));
        G.yaw += angDiff(want, G.yaw) * Math.min(1, dt * 2.5);
      }
      const bob = G.me.moving ? Math.sin(t * 10) * 0.06 : 0;
      camera.position.set(G.me.pos.x, EYE + bob + (G.phase === 'meeting' ? 1.1 : 0), G.me.pos.z);
      camera.rotation.set(G.pitch, G.yaw, 0);
    }
    $('crosshair').classList.toggle('hidden', !(G.controlsOn && !G.busy));
    mm.style.display = G.phase === 'meeting' ? 'none' : '';
    if ((mmTick += dt) > 0.1) { mmTick = 0; drawMinimap(); }
    if (G.timerEl) G.timerEl.textContent = fmt(timeLeft());
    if (G.phase === 'day' && (mmTick === 0)) updSabUI();
    if (G.phase === 'night' && G.nightActor) $('hud-timer').textContent = fmt(timeLeft());
  } else {
    // 시작 화면: 맵 위를 천천히 도는 카메라
    if (!window.__freeCam) { camera.position.set(Math.cos(t * 0.1) * 62, 28, Math.sin(t * 0.1) * 62); camera.lookAt(0, 2, 0); }
  }
  world.updateRooms(camera.position);
  world.setPlazaSeeThrough?.(!!(G.me && G.phase === 'meeting' && G.me.alive));
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
frame();
gameLoop();

// 디버그용 노출
window.__G = G; window.__W = world; window.__SAB = { SAB, startSabotage }; window.__CAM = camera;
