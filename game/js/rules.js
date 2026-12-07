// ══════════════════════════════════════════════════════════════
//  우리 몸 마피아 3D — 순수 게임 규칙 (DOM/3D 없음)
//  나중에 온라인 서버에서도 그대로 재사용할 수 있도록 분리.
// ══════════════════════════════════════════════════════════════

export const ROLES = {
  bacteria:    { id:'bacteria',    name:'병균',     alias:'마피아',   icon:'🦠', team:'B', desc:'우리 몸에 침투한 적! 밤마다 기관 한 명의 집에 몰래 들어가 공격하세요.', ability:'밤: 집에 들어가 공격 (보디가드가 지키면 실패) · 낮: 🚨 방해(사보타주)' },
  bodyguard:   { id:'bodyguard',   name:'뼈와근육', alias:'보디가드', icon:'💪', team:'G', desc:'몸을 지탱하고 보호합니다. 밤마다 가장 먼저 눈을 떠 한 명의 집 문 앞을 지킵니다.', ability:'밤: 한 집 문 앞을 지킴 (병균 출입 차단)' },
  police:      { id:'police',      name:'감각기관', alias:'경찰',     icon:'👁️', team:'G', desc:'자극을 감지합니다. 밤마다 의심 가는 사람의 집에 들어가 병균인지 조사합니다.', ability:'밤: 집에 들어가 병균 여부 조사' },
  doctor:      { id:'doctor',      name:'면역력',   alias:'의사',     icon:'🛡️', team:'G', desc:'병을 스스로 낫게 합니다. 밤마다 나를 살리거나, 다른 사람의 집에 가서 치료합니다.', ability:'밤: 나를 살린다 / 다른 사람 집에 가서 치료' },
  excretory:   { id:'excretory',   name:'배설기관', alias:'시민',     icon:'🌊', team:'G', citizen:true, desc:'노폐물을 몸 밖으로 내보냅니다. 사망 시 노폐물이 쌓여 맵에 웅덩이가 생깁니다.', ability:'사망 시: 회의 시간 감소 + 노폐물 웅덩이' },
  digestive:   { id:'digestive',   name:'소화기관', alias:'시민',     icon:'🍎', team:'G', citizen:true, desc:'영양분을 얻습니다. 사망 시 영양실조로 미션 속도가 느려집니다.', ability:'사망 시: 회의 시간 감소 + 미션 속도 감소' },
  circulatory: { id:'circulatory', name:'순환기관', alias:'시민',     icon:'💓', team:'G', citizen:true, desc:'산소와 영양분을 전달합니다. 사망 시 모두 어지러워 이동 속도가 느려집니다.', ability:'사망 시: 회의 시간 감소 + 이동 속도 감소' },
  respiratory: { id:'respiratory', name:'호흡기관', alias:'시민',     icon:'🌬️', team:'G', citizen:true, desc:'기체를 교환합니다. 사망 시 호흡곤란으로 시야가 좁아집니다.', ability:'사망 시: 회의 시간 감소 + 시야 감소' },
};
export const CITIZENS = ['excretory','digestive','circulatory','respiratory'];
export const CITIZEN_EFFECT = {
  excretory:'노폐물이 쌓였습니다! (맵에 노폐물 웅덩이)',
  digestive:'영양실조에 걸렸습니다! (미션 속도 감소)',
  circulatory:'머리가 어지럽고 힘이 없어졌습니다! (이동 속도 감소)',
  respiratory:'호흡곤란이 생겼습니다! (시야 감소)',
};

// 밤 순서 (확정): 보디가드 → 병균 → 경찰 → 의사
export const NIGHT_ORDER = ['bodyguard','bacteria','police','doctor'];

export const DEFAULT_SETTINGS = {
  bacteriaCount: 1,
  hasBodyguard: true, hasPolice: true, hasDoctor: true,
  meetingTime: 90,          // 기본 회의(토론) 시간(초)
  dayTime: 90,              // 낮 미션 시간(초)
  nightTurnTime: 20,        // 밤 턴당 시간(초)
  reduce: { excretory:15, digestive:15, circulatory:15, respiratory:15 },
  minMeetingTime: 30,
  missionsPerPlayer: 3,     // 하루에 받는 미션 수
  // 병균의 낮 방해(사보타주)
  sabotageFirstDelay: 12,   // 낮이 시작되고 처음 방해까지 기다리는 시간(초)
  sabotageCooldown: 35,     // 방해가 끝난 뒤 다음 방해까지(초)
  oxygenTime: 40,           // 산소 부족: 고쳐야 하는 제한 시간(초)
  oxygenPenalty: 0.1,       // 산소 부족을 못 고치면 깎이는 미션 게이지 비율
};

// 병균의 낮 방해: 해당 기관 구역의 🔧 수리 기계에서 누구나 고칠 수 있음
export const SABOTAGES = {
  oxygen: { id:'oxygen', zone:'lungs',  icon:'🌬️', name:'산소 부족', fix:'산소 공급 복구', critical:true,
            desc:'제한 시간 안에 폐 수리 기계를 고치지 못하면 몸 팀 미션 게이지가 깎여요' },
  vision: { id:'vision', zone:'brain',  icon:'🧠', name:'시야 흐림', fix:'감각 신호 복구',
            desc:'몸 팀의 시야가 아주 좁아져요 (병균은 잘 보여요)' },
  slow:   { id:'slow',   zone:'vessel', icon:'💓', name:'혈관 막힘', fix:'막힌 혈관 뚫기',
            desc:'몸 팀의 이동 속도가 느려져요 (병균은 그대로)' },
};

export function shuffle(a, rnd = Math.random) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** 역할 배정. forced: {playerId: roleId} (테스트용) */
export function assignRoles(playerCount, s = DEFAULT_SETTINGS, forced = {}) {
  const pool = [];
  for (let i = 0; i < s.bacteriaCount; i++) pool.push('bacteria');
  if (s.hasBodyguard) pool.push('bodyguard');
  if (s.hasPolice) pool.push('police');
  if (s.hasDoctor) pool.push('doctor');
  if (pool.length > playerCount) throw new Error('플레이어 수가 역할 수보다 적습니다.');
  const cc = playerCount - pool.length;
  for (let i = 0; i < cc; i++) pool.push(CITIZENS[i % CITIZENS.length]);
  shuffle(pool);
  // 강제 배정: 해당 역할 하나를 원하는 자리로 맞바꿈
  for (const [pidStr, role] of Object.entries(forced)) {
    const pid = +pidStr;
    const j = pool.indexOf(role);
    if (j >= 0) [pool[pid], pool[j]] = [pool[j], pool[pid]];
  }
  return pool;
}

/** 이번 밤의 턴 목록. 죽은 역할도 턴 시간은 흐르게 하려고 '게임에 존재하는 역할' 기준. */
export function nightTurns(players) {
  return NIGHT_ORDER.filter(r => players.some(p => p.role === r));
}

/**
 * 밤 결과 처리 (아침에 한꺼번에).
 * na = { guard, attack, attackBlocked, investigate, heal }
 *  - guard: 보디가드가 지킨 집 주인 id
 *  - attack: 병균이 들어가려 한 집 주인 id (막혔어도 기록)
 *  - attackBlocked: 보디가드에게 막혔는지
 *  - heal: 의사가 살린 사람 id (나를 살린다 = 의사 본인 id)
 * 반환: { victim: id|null, saved: id|null, blocked: bool }
 */
export function resolveNight(players, na) {
  const res = { victim:null, saved:null, blocked:false };
  if (na.attack == null) return res;
  if (na.attackBlocked) { res.blocked = true; return res; }
  if (na.heal === na.attack) { res.saved = na.attack; return res; }
  const v = players.find(p => p.id === na.attack);
  if (v && v.alive) res.victim = v.id;
  return res;
}

/** 투표 집계. votes: {voterId: targetId|null(기권)} → { tally, eliminated: id|null, tie, allAbstain } */
export function tallyVotes(players, votes) {
  const tally = {};
  players.filter(p => p.alive).forEach(p => tally[p.id] = 0);
  for (const t of Object.values(votes)) if (t != null && tally[t] !== undefined) tally[t]++;
  const max = Math.max(0, ...Object.values(tally));
  const tops = Object.keys(tally).filter(k => tally[k] === max).map(Number);
  if (max === 0) return { tally, eliminated:null, tie:false, allAbstain:true };
  if (tops.length > 1) return { tally, eliminated:null, tie:true, allAbstain:false };
  return { tally, eliminated:tops[0], tie:false, allAbstain:false };
}

/** 승리 판정: 'body' | 'bacteria' | null */
export function checkWin(players, missionProgress = 0) {
  const ab = players.filter(p => p.alive && p.role === 'bacteria').length;
  const ag = players.filter(p => p.alive && p.role !== 'bacteria').length;
  if (ab === 0) return 'body';
  if (ab >= ag) return 'bacteria';
  if (missionProgress >= 1) return 'body';
  return null;
}

/** 죽은 시민 역할로 생기는 디버프 모음 */
export function activeDebuffs(players) {
  const dead = new Set(players.filter(p => !p.alive).map(p => p.role));
  return {
    puddles: dead.has('excretory'),
    slowMission: dead.has('digestive'),
    slowMove: dead.has('circulatory'),
    lowVision: dead.has('respiratory'),
  };
}
