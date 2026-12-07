// ══════════════════════════════════════════════════════════════
//  미션 = 과학 미니게임 (초등 과학 "우리 몸의 구조와 기능")
// ══════════════════════════════════════════════════════════════

// 장소별 미션: 스테이션 2개씩 (0번, 1번)
export const ZONE_MISSIONS = {
  lungs:     [ { type:'hold',  title:'산소 상자 컨베이어에 싣기', verb:'싣는 중' },
               { type:'order', title:'공기가 들어가는 길', items:['코','기관','기관지','폐'] } ],
  brain:     [ { type:'quiz',  title:'감각 상황실 퀴즈' },
               { type:'order', title:'자극이 전달되는 과정', items:['자극','감각 기관','감각 신경','뇌','운동 신경','운동 기관'] } ],
  digestive: [ { type:'hold',  title:'음식물 잘게 부수기', verb:'부수는 중' },
               { type:'order', title:'음식물이 지나가는 길', items:['입','식도','위','작은창자','큰창자','항문'] } ],
  excretory: [ { type:'hold',  title:'콩팥 필터로 노폐물 거르기', verb:'거르는 중' },
               { type:'order', title:'오줌이 나가는 길', items:['콩팥','오줌관','방광','요도'] } ],
  bone:      [ { type:'hold',  title:'근육 스트레칭', verb:'스트레칭 중' },
               { type:'quiz',  title:'뼈와 근육 퀴즈' } ],
  vessel:    [ { type:'hold',  title:'산소 상자 배달하기', verb:'배달 중' },
               { type:'order', title:'온몸 순환 (혈액의 길)', items:['좌심실','대동맥','온몸','대정맥','우심방'] } ],
};

export const QUIZ = [
  { q:'뼈는 몸의 형태를 만들고 몸을 지탱한다.', a:true },
  { q:'근육은 길이가 줄어들거나 늘어나면서 뼈를 움직인다.', a:true },
  { q:'심장은 펌프 작용으로 혈액을 온몸으로 순환시킨다.', a:true },
  { q:'폐에서는 이산화 탄소를 받아들이고 산소를 내보낸다.', a:false },
  { q:'콩팥은 혈액 속 노폐물을 걸러 오줌을 만든다.', a:true },
  { q:'음식물 속 영양소는 주로 큰창자에서 흡수된다.', a:false },
  { q:'귀는 빛을 받아들이는 감각 기관이다.', a:false },
  { q:'운동을 하면 심장이 빠르게 뛴다.', a:true },
  { q:'위는 음식물을 소화액과 섞어 잘게 쪼갠다.', a:true },
  { q:'뇌는 전달된 자극을 해석하고 행동을 결정한다.', a:true },
  { q:'혈액은 산소와 영양소를 온몸으로 운반한다.', a:true },
  { q:'방광은 오줌을 만드는 기관이다.', a:false },
];

/**
 * 🔧 방해 고치기: 수리 기계를 꾹 눌러 고침.
 * onCancel(fn): 바깥에서 닫을 수 있게 취소 함수를 넘겨줌
 * gone(): 다른 사람이 먼저 고쳤으면 true
 */
export function runRepair(box, def, onCancel, gone) {
  return new Promise(resolve => {
    let done = false;
    const need = 3000;
    box.innerHTML = `<div class="modal-title">🔧 ${def.fix}</div><div class="modal-sub">${def.icon} ${def.name} 고치는 중 · 끝까지 누르고 있으세요</div>
      <button class="mg-hold repair" id="mg-hold">🔧 꾹 누르기</button><div class="mg-bar"><div id="mg-fill" style="background:#ff4d6d"></div></div><div class="mg-msg" id="mg-msg"></div>
      <div class="modal-actions"><button class="btn-s" id="mg-close">닫기</button></div>`;
    const btn = box.querySelector('#mg-hold'), fill = box.querySelector('#mg-fill'), msg = box.querySelector('#mg-msg');
    let t = 0, holding = false, last = performance.now(), raf;
    const finish = ok => { if (done) return; done = true; cancelAnimationFrame(raf); window.removeEventListener('pointerup', off); window.removeEventListener('keydown', key); window.removeEventListener('keyup', key); resolve(ok); };
    const tick = now => {
      const dt = now - last; last = now;
      if (gone()) { msg.textContent = '다른 사람이 먼저 고쳤어요!'; setTimeout(() => finish(false), 700); return; }
      t = holding ? Math.min(need, t + dt) : Math.max(0, t - dt * 0.6);
      fill.style.width = (t / need * 100) + '%';
      if (t >= need) { msg.textContent = '✅ 수리 완료!'; setTimeout(() => finish(true), 400); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const on = e => { e.preventDefault(); holding = true; }, off = () => { holding = false; };
    btn.addEventListener('pointerdown', on); window.addEventListener('pointerup', off);
    const key = e => { if (e.code === 'Space' || e.code === 'KeyE') { holding = e.type === 'keydown'; e.preventDefault(); } };
    window.addEventListener('keydown', key); window.addEventListener('keyup', key);
    box.querySelector('#mg-close').onclick = () => finish(false);
    onCancel(() => finish(false));
  });
}

export function missionFor(station) {
  return ZONE_MISSIONS[station.zone][station.idx % 2];
}

/**
 * 미니게임을 modal-box 안에 그린다.
 * opts.slow: 소화기관 사망 디버프 (홀드 시간 증가)
 * opts.fake: 병균의 가짜 미션 (진행 안 됨)
 * 반환 Promise<boolean> (완료 여부)
 */
export function runMission(box, station, opts = {}) {
  const m = missionFor(station);
  return new Promise(resolve => {
    let closed = false;
    const finish = ok => { if (closed) return; closed = true; cleanup(); resolve(ok); };
    let cleanup = () => {};
    const head = `<div class="modal-title">${m.title}</div><div class="modal-sub">${station.zoneName}${opts.fake ? ' · <span style="color:#ff8097">🦠 가짜 미션 (진행되지 않음)</span>' : ''}</div>`;
    const foot = `<div class="modal-actions"><button class="btn-s" id="mg-close">닫기</button></div>`;

    if (m.type === 'hold') {
      const need = (opts.slow ? 4.2 : 2.6) * 1000;
      box.innerHTML = head + `<button class="mg-hold" id="mg-hold">꾹 누르기</button><div class="mg-bar"><div id="mg-fill"></div></div><div class="mg-msg" id="mg-msg">${opts.slow ? '😵 영양실조로 힘이 없어 오래 걸려요' : '버튼을 누르고 있으세요'}</div>` + foot;
      const btn = box.querySelector('#mg-hold'), fill = box.querySelector('#mg-fill'), msg = box.querySelector('#mg-msg');
      let t = 0, holding = false, last = performance.now(), raf;
      const tick = now => {
        const dt = now - last; last = now;
        if (holding) t = Math.min(need, t + dt); else t = Math.max(0, t - dt * 0.5);
        fill.style.width = (t / need * 100) + '%';
        if (holding) msg.textContent = m.verb + '...';
        if (t >= need) { msg.textContent = '✅ 완료!'; setTimeout(() => finish(true), 400); return; }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      const on = e => { e.preventDefault(); holding = true; }, off = () => { holding = false; };
      btn.addEventListener('pointerdown', on); window.addEventListener('pointerup', off);
      const key = e => { if (e.code === 'Space' || e.code === 'KeyE') { holding = e.type === 'keydown'; e.preventDefault(); } };
      window.addEventListener('keydown', key); window.addEventListener('keyup', key);
      cleanup = () => { cancelAnimationFrame(raf); window.removeEventListener('pointerup', off); window.removeEventListener('keydown', key); window.removeEventListener('keyup', key); };
    } else if (m.type === 'order') {
      const items = m.items.slice();
      const shuffled = items.slice().sort(() => Math.random() - .5);
      let step = 0;
      box.innerHTML = head + `<div class="modal-sub" style="margin-bottom:8px">순서대로 눌러 주세요</div><div class="mg-slots" id="mg-slots"></div><div class="mg-items" id="mg-items"></div><div class="mg-msg" id="mg-msg"></div>` + foot;
      const slots = box.querySelector('#mg-slots'), wrap = box.querySelector('#mg-items'), msg = box.querySelector('#mg-msg');
      const draw = () => { slots.innerHTML = items.map((it, i) => i < step ? `<span class="mg-slot">${it}</span>` : `<span class="mg-slot empty">${i + 1}</span>`).join(''); };
      draw();
      shuffled.forEach(it => {
        const b = document.createElement('button'); b.textContent = it;
        b.onclick = () => {
          if (it === items[step]) { step++; b.disabled = true; b.style.opacity = .3; draw(); msg.textContent = '';
            if (step === items.length) { msg.textContent = '✅ 완료!'; msg.style.color = '#00ff88'; setTimeout(() => finish(true), 500); }
          } else { b.classList.add('wrong'); msg.textContent = '❌ 다시 생각해 보세요!'; msg.style.color = '#ff8097'; setTimeout(() => b.classList.remove('wrong'), 400); }
        };
        wrap.appendChild(b);
      });
    } else if (m.type === 'quiz') {
      const q = QUIZ[Math.floor(Math.random() * QUIZ.length)];
      box.innerHTML = head + `<div class="mg-q">${q.q}</div><div class="mg-ox"><button id="mg-o">⭕</button><button id="mg-x">❌</button></div><div class="mg-msg" id="mg-msg"></div>` + foot;
      const msg = box.querySelector('#mg-msg');
      const ans = v => {
        if (v === q.a) { msg.textContent = '✅ 정답!'; msg.style.color = '#00ff88'; setTimeout(() => finish(true), 600); }
        else { msg.textContent = '❌ 틀렸어요! 다시 와서 도전하세요.'; msg.style.color = '#ff8097'; setTimeout(() => finish(false), 1200); }
      };
      box.querySelector('#mg-o').onclick = () => ans(true);
      box.querySelector('#mg-x').onclick = () => ans(false);
    }
    box.querySelector('#mg-close').onclick = () => finish(false);
  });
}
