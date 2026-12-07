// ══════════════════════════════════════════════════════════════
//  미션 = 과학 미니게임 (초등 과학 "우리 몸의 구조와 기능")
//  구역마다 스테이션 2개, 스테이션마다 다른 미니게임
// ══════════════════════════════════════════════════════════════

const SENSES = [
  { id:'eye', label:'👁️ 눈' }, { id:'ear', label:'👂 귀' }, { id:'nose', label:'👃 코' },
  { id:'tongue', label:'👅 혀' }, { id:'skin', label:'✋ 피부' },
];

// 장소별 미션: 스테이션 2개씩 (0번, 1번)
export const ZONE_MISSIONS = {
  lungs: [
    { type:'classify', title:'산소·이산화 탄소 나누기', rounds:8,
      prompt:'폐에 들어온 상자를 알맞은 곳으로 보내세요 (←/→ 키도 돼요)',
      choices:[ { id:'in', label:'🩸 혈액으로 (몸 안)' }, { id:'out', label:'👃 몸 밖으로 (날숨)' } ],
      pool:[ { show:'📦', tag:'O₂', sub:'산소', ans:'in' }, { show:'📦', tag:'CO₂', sub:'이산화 탄소', ans:'out' } ],
      tip:'폐에서 산소는 혈액으로 들어가고, 이산화 탄소는 몸 밖으로 나가요' },
    { type:'order', title:'공기가 들어가는 길', items:['코','기관','기관지','폐'], decoys:['식도','위'] } ],
  brain: [
    { type:'classify', title:'감각 상황실: 어떤 감각 기관?', rounds:6,
      prompt:'이 자극을 받아들이는 감각 기관을 고르세요', choices:SENSES,
      pool:[
        { show:'💡', sub:'번쩍이는 빛', ans:'eye' }, { show:'🌈', sub:'무지개 색깔', ans:'eye' },
        { show:'🔔', sub:'딸랑딸랑 종소리', ans:'ear' }, { show:'🎵', sub:'음악 소리', ans:'ear' },
        { show:'🌸', sub:'꽃 향기', ans:'nose' }, { show:'🍞', sub:'빵 굽는 냄새', ans:'nose' },
        { show:'🍋', sub:'신맛', ans:'tongue' }, { show:'🍬', sub:'단맛', ans:'tongue' },
        { show:'🔥', sub:'뜨거운 냄비', ans:'skin' }, { show:'🧊', sub:'차가운 얼음', ans:'skin' }, { show:'🌵', sub:'따끔한 가시', ans:'skin' },
      ],
      tip:'감각 기관이 받아들인 자극은 감각 신경을 따라 뇌로 전달돼요' },
    { type:'order', title:'자극이 전달되는 과정', items:['자극','감각 기관','감각 신경','뇌','운동 신경','운동 기관'], decoys:['혈관'] } ],
  digestive: [
    { type:'mash', title:'위에서 음식물 잘게 부수기', foods:['🍖','🍞','🍎','🍙'],
      tip:'위는 음식물을 소화액과 섞어 잘게 쪼개요' },
    { type:'order', title:'음식물이 지나가는 길', items:['입','식도','위','작은창자','큰창자','항문'], decoys:['기관','콩팥'] } ],
  excretory: [
    { type:'filter', title:'콩팥 필터로 노폐물 거르기', need:6,
      tip:'콩팥은 혈액 속 노폐물을 걸러 오줌을 만들어요' },
    { type:'order', title:'오줌이 나가는 길', items:['콩팥','오줌관','방광','요도'], decoys:['큰창자','식도'] } ],
  bone: [
    { type:'timing', title:'근육 스트레칭 (타이밍 맞추기)', need:4,
      steps:[ '💪 팔 굽히기 — 안쪽 근육이 줄어들어요', '🙆 팔 펴기 — 바깥쪽 근육이 줄어들어요' ] },
    { type:'quiz', title:'뼈와 근육 퀴즈 (3문제 연속)', count:3 } ],
  vessel: [
    { type:'deliver', title:'산소 상자 배달하기 (2단계)' },
    { type:'order', title:'온몸 순환 (혈액의 길)', items:['좌심실','대동맥','온몸','대정맥','우심방'], decoys:['폐동맥','기관'] } ],
  immune: [
    { type:'filter', title:'백혈구 출동! 병균만 잡기', need:7,
      intro:'혈액 속에 병균이 숨어 들어왔어요. <b style="color:#ffd23f">병균 🦠만</b> 눌러 잡으세요! 우리 몸에 필요한 것(적혈구·영양소·물)을 누르면 감점',
      kinds:[ { e:'🦠', t:'병균', bad:true }, { e:'🦠', t:'병균', bad:true }, { e:'🔴', t:'적혈구' }, { e:'🟡', t:'영양소' }, { e:'💧', t:'물' } ],
      hitMsg:'⭕ 백혈구가 병균을 물리쳤어요!', winMsg:'✅ 병균을 모두 물리쳤어요!',
      tip:'혈액 속 백혈구는 몸에 들어온 병균과 싸워요' },
    { type:'classify', title:'병을 막는 생활 습관', rounds:7,
      prompt:'병균을 막아 주는 습관일까요? (←/→ 키도 돼요)',
      choices:[ { id:'good', label:'🛡️ 병을 막아요' }, { id:'bad', label:'🦠 병균이 좋아해요' } ],
      pool:[
        { show:'🧼', sub:'밖에서 돌아오면 손 씻기', ans:'good' }, { show:'🤧', sub:'기침할 때 옷소매로 가리기', ans:'good' },
        { show:'🥗', sub:'음식을 골고루 먹기', ans:'good' }, { show:'😴', sub:'밤에 일찍 충분히 자기', ans:'good' },
        { show:'🏃', sub:'꾸준히 운동하기', ans:'good' }, { show:'🪥', sub:'밥 먹고 이 닦기', ans:'good' },
        { show:'🍪', sub:'손 안 씻고 간식 먹기', ans:'bad' }, { show:'👀', sub:'더러운 손으로 눈 비비기', ans:'bad' },
        { show:'🤢', sub:'상한 음식 먹기', ans:'bad' }, { show:'🎮', sub:'밤늦게까지 게임하기', ans:'bad' },
        { show:'🥤', sub:'친구와 컵 같이 쓰기', ans:'bad' },
      ],
      tip:'손 씻기·고른 식사·충분한 잠은 몸이 병균을 이겨 내도록 도와요' } ],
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
  { q:'뼈는 스스로 움직일 수 있다.', a:false },
  { q:'팔을 굽히면 안쪽 근육의 길이가 줄어든다.', a:true },
];

export function missionFor(station) {
  return ZONE_MISSIONS[station.zone][station.idx % 2];
}

const rand = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/**
 * 미니게임을 modal-box 안에 그린다.
 * opts.slow: 소화기관 사망 디버프 (더 오래 걸림)
 * opts.fake: 병균의 가짜 미션 (진행 안 됨)
 * opts.deliverTo: 배달 미션에서 보낼 구역 이름
 * 반환 Promise<true | false | 'deliver'>  ('deliver' = 상자를 실었으니 배달하러 가야 함)
 */
export function runMission(box, station, opts = {}) {
  const m = missionFor(station);
  return new Promise(resolve => {
    let closed = false;
    const cleanups = [];
    const finish = ok => { if (closed) return; closed = true; cleanups.forEach(f => f()); resolve(ok); };
    const later = (fn, ms) => { const h = setTimeout(fn, ms); cleanups.push(() => clearTimeout(h)); };
    const onWin = (k, fn) => { window.addEventListener(k, fn); cleanups.push(() => window.removeEventListener(k, fn)); };
    const head = `<div class="modal-title">${m.title}</div><div class="modal-sub">${station.zoneName}${opts.fake ? ' · <span style="color:#ff8097">🦠 가짜 미션 (진행되지 않음)</span>' : ''}</div>`;
    const foot = `<div class="mg-tip" id="mg-tip">${m.tip ? '💡 ' + m.tip : ''}</div><div class="modal-actions"><button class="btn-s" id="mg-close">닫기</button></div>`;
    const win = (txt = '✅ 완료!') => { const msg = box.querySelector('#mg-msg'); if (msg) { msg.textContent = txt; msg.style.color = '#00ff88'; } later(() => finish(true), 650); };
    const say = (txt, good) => { const msg = box.querySelector('#mg-msg'); msg.textContent = txt; msg.style.color = good ? '#00ff88' : '#ff8097'; };
    const progress = (n, need) => { box.querySelector('#mg-fill').style.width = Math.min(100, n / need * 100) + '%'; const c = box.querySelector('#mg-count'); if (c) c.textContent = `${n} / ${need}`; };
    const bar = '<div class="mg-bar"><div id="mg-fill"></div></div>';

    // ── 분류하기: 하나씩 나오는 카드를 알맞은 칸으로 ──
    if (m.type === 'classify') {
      const need = m.rounds + (opts.slow ? 2 : 0);
      let n = 0, cur = null, lock = false;
      box.innerHTML = head + `<div class="modal-sub" style="margin-bottom:6px">${m.prompt}</div>
        <div class="mg-card" id="mg-card"></div><div id="mg-count" class="mg-count"></div>${bar}
        <div class="mg-choices ${m.choices.length === 2 ? 'two' : ''}" id="mg-choices"></div><div class="mg-msg" id="mg-msg"></div>` + foot;
      const card = box.querySelector('#mg-card'), wrap = box.querySelector('#mg-choices');
      const next = () => {
        let c; do { c = rand(m.pool); } while (m.pool.length > 2 && cur && c === cur);
        cur = c;
        card.innerHTML = `<span class="mg-emo">${c.show}</span>${c.tag ? `<b class="mg-tag">${c.tag}</b>` : ''}<div class="mg-sub">${c.sub}</div>`;
        card.classList.remove('pop'); void card.offsetWidth; card.classList.add('pop');
      };
      const pick = id => {
        if (lock) return;
        if (id === cur.ans) {
          n++; progress(n, need); say('⭕ 맞아요!', true);
          if (n >= need) { card.innerHTML = '<span class="mg-emo">🎉</span>'; return win(); }
          next();
        } else {
          n = Math.max(0, n - 1); progress(n, need); say('❌ 아니에요! 다시 생각해 보세요 (-1)');
          card.classList.add('shake'); lock = true; later(() => { card.classList.remove('shake'); lock = false; }, 450);
        }
      };
      m.choices.forEach((c, i) => { const b = document.createElement('button'); b.innerHTML = c.label; b.onclick = () => pick(c.id); wrap.appendChild(b); });
      if (m.choices.length === 2) onWin('keydown', e => { if (e.code === 'ArrowLeft') pick(m.choices[0].id); if (e.code === 'ArrowRight') pick(m.choices[1].id); });
      progress(0, need); next();

    // ── 순서 맞추기 (헷갈리는 보기 포함, 틀리면 처음부터) ──
    } else if (m.type === 'order') {
      const items = m.items;
      let step = 0;
      box.innerHTML = head + `<div class="modal-sub" style="margin-bottom:8px">순서대로 눌러 주세요 · <b style="color:#ffd23f">관계없는 보기도 섞여 있어요!</b> 틀리면 처음부터</div>
        <div class="mg-slots" id="mg-slots"></div><div class="mg-items" id="mg-items"></div><div class="mg-msg" id="mg-msg"></div>` + foot;
      const slots = box.querySelector('#mg-slots'), wrap = box.querySelector('#mg-items');
      const draw = () => { slots.innerHTML = items.map((it, i) => i < step ? `<span class="mg-slot">${it}</span>` : `<span class="mg-slot empty">${i + 1}</span>`).join('<span class="mg-arrow">→</span>'); };
      const btns = [];
      const reset = () => { step = 0; btns.forEach(b => { b.disabled = false; b.style.opacity = 1; }); draw(); };
      shuffle([...items, ...(m.decoys || [])]).forEach(it => {
        const b = document.createElement('button'); b.textContent = it; btns.push(b);
        b.onclick = () => {
          if (it === items[step]) {
            step++; b.disabled = true; b.style.opacity = .3; draw(); say('', true);
            if (step === items.length) win();
          } else {
            b.classList.add('wrong'); later(() => b.classList.remove('wrong'), 450);
            say(items.includes(it) ? '❌ 순서가 틀렸어요! 처음부터 다시' : `❌ '${it}'은(는) 이 길에 없어요! 처음부터 다시`);
            reset();
          }
        };
        wrap.appendChild(b);
      });
      draw();

    // ── 잘게 부수기: 음식을 누를 때마다 둘로 쪼개짐 ──
    } else if (m.type === 'mash') {
      box.innerHTML = head + `<div class="modal-sub" style="margin-bottom:6px">음식을 계속 눌러서 아주 작게 부수세요! 다 부수면 작은창자로 보내요</div>
        <div class="mg-area" id="mg-area"></div><div id="mg-count" class="mg-count"></div>${bar}<div class="mg-msg" id="mg-msg"></div>` + foot;
      const area = box.querySelector('#mg-area');
      const foods = shuffle(m.foods).slice(0, opts.slow ? 3 : 2);
      let left = 0, total = 0, done = 0;
      const spawn = (emo, size, x, y) => {
        left++;
        const b = document.createElement('button'); b.className = 'mg-piece'; b.textContent = emo;
        b.style.fontSize = (1.1 + size * 0.95) + 'rem';
        b.style.left = Math.max(4, Math.min(86, x)) + '%'; b.style.top = Math.max(4, Math.min(74, y)) + '%';
        b.onclick = () => {
          b.remove(); left--; done++; progress(done, total);
          if (size > 1) for (let k = 0; k < 2; k++) spawn(emo, size - 1, x + (Math.random() - .5) * 30, y + (Math.random() - .5) * 30);
          else { const p = document.createElement('div'); p.className = 'mg-poof'; p.textContent = '✨'; p.style.left = b.style.left; p.style.top = b.style.top; area.appendChild(p); later(() => p.remove(), 500); }
          if (left === 0) win('✅ 꿀꺽! 작은창자로 보냈어요');
        };
        area.appendChild(b);
      };
      foods.forEach((f, i) => { total += 7; spawn(f, 3, 15 + i * (70 / foods.length), 30 + Math.random() * 20); });
      progress(0, total);

    // ── 콩팥 필터: 흘러가는 것들 중 노폐물만 골라 누르기 ──
    } else if (m.type === 'filter') {
      const need = m.need + (opts.slow ? 2 : 0);
      box.innerHTML = head + `<div class="modal-sub" style="margin-bottom:6px">${m.intro || '혈액이 흘러가요. <b style="color:#ffd23f">노폐물 🟤만</b> 눌러서 걸러내세요! 필요한 것(적혈구·영양소·물)을 누르면 감점'}</div>
        <div class="mg-stream" id="mg-area"></div><div id="mg-count" class="mg-count"></div>${bar}<div class="mg-msg" id="mg-msg"></div>` + foot;
      const area = box.querySelector('#mg-area');
      const KINDS = m.kinds || [ { e:'🟤', t:'노폐물', bad:true }, { e:'🟤', t:'노폐물', bad:true }, { e:'🔴', t:'적혈구' }, { e:'🟡', t:'영양소' }, { e:'💧', t:'물' } ];
      let n = 0, items = [], last = performance.now(), spawnIn = 0, raf, over = false;
      const tick = now => {
        if (over) return;
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        if ((spawnIn -= dt) <= 0) {
          spawnIn = 0.55 + Math.random() * 0.4;
          const k = rand(KINDS), el = document.createElement('button');
          el.className = 'mg-cell' + (k.bad ? ' bad' : ''); el.innerHTML = `${k.e}<small>${k.t}</small>`;
          const it = { el, x: -12, y: 8 + Math.random() * 70, v: 22 + Math.random() * 14, k };
          el.style.top = it.y + '%';
          el.onclick = () => {
            if (it.dead) return; it.dead = true; el.classList.add('gone'); later(() => el.remove(), 250);
            if (k.bad) { n++; progress(n, need); say(m.hitMsg || '⭕ 노폐물을 걸렀어요!', true); if (n >= need) { over = true; win(m.winMsg || '✅ 깨끗한 혈액이 되었어요!'); } }
            else { n = Math.max(0, n - 1); progress(n, need); say(`❌ ${k.t}은(는) 몸에 필요해요! (-1)`); }
          };
          area.appendChild(el); items.push(it);
        }
        for (const it of items) { it.x += it.v * dt; it.el.style.left = it.x + '%'; if (it.x > 104 && !it.dead) { it.dead = true; it.el.remove(); } }
        items = items.filter(it => !it.dead || it.el.isConnected);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      cleanups.push(() => { over = true; cancelAnimationFrame(raf); });
      progress(0, need);

    // ── 타이밍: 움직이는 바늘이 초록 칸에 있을 때 누르기 ──
    } else if (m.type === 'timing') {
      const need = m.need;
      box.innerHTML = head + `<div class="mg-step" id="mg-step"></div>
        <div class="mg-meter"><div class="mg-zone" id="mg-zone"></div><div class="mg-needle" id="mg-needle"></div></div>
        <button class="mg-hold small" id="mg-hit">지금! (스페이스)</button><div id="mg-count" class="mg-count"></div>${bar}<div class="mg-msg" id="mg-msg"></div>` + foot;
      const zone = box.querySelector('#mg-zone'), needle = box.querySelector('#mg-needle'), step = box.querySelector('#mg-step');
      let n = 0, x = 0, dir = 1, z0 = 0, zw = 0, raf, last = performance.now(), cool = false, speed = 70;
      const newZone = () => { zw = (opts.slow ? 12 : 17) - n * 1.5; z0 = 8 + Math.random() * (84 - zw); zone.style.left = z0 + '%'; zone.style.width = zw + '%'; step.textContent = m.steps[n % m.steps.length]; speed = 70 + n * 12; };
      const tick = now => {
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        if (!cool) { x += dir * speed * dt; if (x > 100) { x = 100; dir = -1; } if (x < 0) { x = 0; dir = 1; } }
        needle.style.left = x + '%';
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      cleanups.push(() => cancelAnimationFrame(raf));
      const hit = () => {
        if (cool || n >= need) return;
        cool = true;
        if (x >= z0 - 1 && x <= z0 + zw + 1) {
          n++; progress(n, need); say('⭕ 좋아요! 쭉~', true); zone.classList.add('ok');
          if (n >= need) return win('✅ 몸이 유연해졌어요!');
          later(() => { zone.classList.remove('ok'); newZone(); cool = false; }, 500);
        } else { say('❌ 앗, 너무 빨랐거나 늦었어요!'); needle.classList.add('miss'); later(() => { needle.classList.remove('miss'); cool = false; }, 600); }
      };
      box.querySelector('#mg-hit').onclick = hit;
      onWin('keydown', e => { if (e.code === 'Space' || e.code === 'KeyE') { e.preventDefault(); if (!e.repeat) hit(); } });
      newZone(); progress(0, need);

    // ── OX 퀴즈 여러 문제 연속 (하나라도 틀리면 다시 와서 도전) ──
    } else if (m.type === 'quiz') {
      const qs = shuffle(QUIZ).slice(0, m.count || 1);
      let i = 0;
      box.innerHTML = head + `<div class="mg-count" id="mg-count"></div><div class="mg-q" id="mg-q"></div><div class="mg-ox"><button id="mg-o">⭕</button><button id="mg-x">❌</button></div>${bar}<div class="mg-msg" id="mg-msg"></div>` + foot;
      const show = () => { box.querySelector('#mg-q').textContent = qs[i].q; box.querySelector('#mg-count').textContent = `문제 ${i + 1} / ${qs.length}`; };
      let lock = false;
      const ans = v => {
        if (lock) return; lock = true;
        if (v === qs[i].a) {
          i++; box.querySelector('#mg-fill').style.width = (i / qs.length * 100) + '%';
          if (i >= qs.length) return win('✅ 모두 정답!');
          say('⭕ 정답! 다음 문제', true); later(() => { show(); lock = false; }, 600);
        } else { say('❌ 틀렸어요! 다시 와서 처음부터 도전하세요.'); later(() => finish(false), 1400); }
      };
      box.querySelector('#mg-o').onclick = () => ans(true);
      box.querySelector('#mg-x').onclick = () => ans(false);
      show();

    // ── 배달 1단계: 산소 상자 싣기 (빈칸 채우듯 상자 3개를 트럭에) → 다른 구역으로 걸어가 배달 ──
    } else if (m.type === 'deliver') {
      box.innerHTML = head + `<div class="modal-sub" style="margin-bottom:6px">산소 상자 📦를 눌러 순환택배 트럭에 모두 실으세요. <b style="color:#ffd23f">이산화 탄소 상자는 싣지 마세요!</b></div>
        <div class="mg-area short" id="mg-area"></div><div class="mg-truck" id="mg-truck">🚚 <span id="mg-load"></span></div><div class="mg-msg" id="mg-msg"></div>` + foot;
      const area = box.querySelector('#mg-area'), load = box.querySelector('#mg-load');
      const boxes = shuffle([...Array(3).fill('O₂'), ...Array(2).fill('CO₂')]);
      let got = 0;
      boxes.forEach((t, i) => {
        const b = document.createElement('button'); b.className = 'mg-piece box'; b.innerHTML = `📦<small>${t}</small>`;
        b.style.left = (6 + i * 18) + '%'; b.style.top = (15 + (i % 2) * 35) + '%';
        b.onclick = () => {
          if (t === 'O₂') { b.remove(); got++; load.textContent = '📦'.repeat(got); say('⭕ 실었어요!', true);
            if (got === 3) { say(`✅ 다 실었어요! 이제 ${opts.deliverTo || '다른 기관'}(으)로 걸어가서 배달하세요`, true); later(() => finish('deliver'), 1300); }
          } else { b.classList.add('wrong'); later(() => b.classList.remove('wrong'), 450); say('❌ 이산화 탄소는 폐로 가서 내보내야 해요!'); }
        };
        area.appendChild(b);
      });
    }
    box.querySelector('#mg-close').onclick = () => finish(false);
  });
}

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
