// 굽기 세션 상태 머신. 화면과 무관한 순수 함수들: (세션, 시각) → 새 세션.
// 시간은 매 프레임 더하지 않고 시각(ms) 차이로 계산한다.
//
//   idle → preheat → baking ⇄ door → reheat → baking … → done → cooling → cooled
//                              door ──(너무 오래)──→ collapsed

import { clamp, lerp, easeInOut } from '../core/util.js';
import { GEN } from './bread.js';

export const PREHEAT_MS = 2800;
const IDLE_HEAT = 0.3; // 대기 중: 오븐 안 조명만 켜진 정도
const COLD_HEAT = 0.1;

// 오븐 문 엄격도: grace = 이 안에 돌아오면 아무 일 없음, collapse = 이 이상 떠나면 빵이 꺼짐
export const DOOR_RULES = {
  gentle: { grace: 60e3, collapse: Infinity },
  normal: { grace: 15e3, collapse: 5 * 60e3 },
  strict: { grace: 0, collapse: 2 * 60e3 },
};

const ACTIVE = new Set(['preheat', 'baking', 'door', 'reheat']);
export const isActive = (s) => !!s && ACTIVE.has(s.phase);
export const isBaking = (s) => !!s && (s.phase === 'baking' || s.phase === 'preheat' || s.phase === 'reheat');

/** @returns {import('../types.js').Session} */
export function startBake({ type, seed, label = '', plannedMs, coolMs, count = 1 }, now) {
  return {
    id: 'b_' + now.toString(36) + Math.floor(Math.random() * 1e4).toString(36),
    gen: GEN,
    type, seed, label, plannedMs, coolMs, count,
    phase: 'preheat',
    phaseAt: now,
    startedAt: now,
    endedAt: 0,
    bakedMs: 0,
    lastAt: now,
    rampMs: PREHEAT_MS,   // 예열/재예열에 걸리는 시간
    heatFrom: IDLE_HEAT,  // 예열이 시작되는 열
    leftAt: 0,
    resume: null,         // 문이 열리기 전 단계
    doorOpens: 0,         // 유예 시간을 넘긴 이탈 횟수
    awayMs: 0,
    takenOut: false,
    coolEndsAt: 0,
  };
}

// 시간 진행. 숨겨진 동안에도 호출될 수 있다(배경 탭의 느린 타이머).
export function advance(s, now, rules) {
  if (!s) return s;
  s = { ...s };
  if ((s.phase === 'preheat' || s.phase === 'reheat') && now - s.phaseAt >= s.rampMs) {
    s.phase = 'baking'; s.phaseAt = now; s.lastAt = now;
  }
  if (s.phase === 'baking') {
    s.bakedMs = Math.min(s.plannedMs, s.bakedMs + Math.max(0, now - s.lastAt));
    s.lastAt = now;
    if (s.bakedMs >= s.plannedMs) finish(s, now);
  }
  if (s.phase === 'door' && now - s.leftAt >= rules.collapse) collapse(s, now);
  if (s.phase === 'cooling' && now >= s.coolEndsAt) { s.phase = 'cooled'; s.phaseAt = now; }
  return s;
}

function finish(s, now) { s.phase = 'done'; s.phaseAt = now; s.endedAt = now; }
function collapse(s, now) {
  s.awayMs += now - s.leftAt;
  s.phase = 'collapsed'; s.phaseAt = now; s.endedAt = now;
}

// 탭을 떠남 = 오븐 문이 열림
export function leave(s, now, rules) {
  if (!isBaking(s)) return s;
  s = advance(s, now, rules);
  if (!isBaking(s)) return s;
  return { ...s, resume: s.phase, phase: 'door', leftAt: now };
}

// 탭으로 돌아옴
export function back(s, now, rules) {
  if (!s || s.phase !== 'door') return s;
  const away = now - s.leftAt;
  s = { ...s };
  if (away >= rules.collapse) { collapse(s, now); return s; }
  s.awayMs += away;
  if (away < rules.grace) {
    // 유예 안: 멈췄던 자리에서 그대로 이어간다
    s.phase = s.resume;
    if (s.phase === 'baking') s.lastAt = now;
    else s.phaseAt += away;
  } else {
    // 식었다: 떠난 시간에 비례해 재예열(3~30초), 고르지 않게 익은 자국 하나
    s.doorOpens += 1;
    s.heatFrom = cooledHeat(away);
    s.phase = 'reheat'; s.phaseAt = now;
    s.rampMs = clamp(away * 0.1, 3000, 30000);
  }
  s.resume = null;
  return s;
}

// 페이지를 다시 열었을 때: 닫혀 있던 시간은 문이 열려 있던 시간으로 친다
export function restore(s, savedAt, now, rules) {
  if (!s) return s;
  if (isBaking(s)) s = { ...s, resume: s.phase, phase: 'door', leftAt: savedAt };
  if (s.phase === 'door') return back(s, now, rules);
  return advance(s, now, rules);
}

// 도중에 꺼내기
export function takeOut(s, now, rules) {
  if (!isActive(s)) return s;
  s = s.phase === 'door' ? back(s, now, rules) : advance(s, now, rules);
  if (!isActive(s)) return s;
  s = { ...s, takenOut: true };
  finish(s, now);
  return s;
}

export function startCooling(s, now) {
  return { ...s, phase: 'cooling', phaseAt: now, coolEndsAt: now + s.coolMs };
}

export const progress = (s) => (s ? clamp(s.bakedMs / s.plannedMs) : 0);
export const remainingMs = (s) => (s ? Math.max(0, s.plannedMs - s.bakedMs) : 0);

const cooledHeat = (away) => COLD_HEAT + (1 - COLD_HEAT) * Math.exp(-away / 2500);

// 화면용 오븐 열(0..1)
export function heat(s, now) {
  if (!s) return IDLE_HEAT;
  switch (s.phase) {
    case 'preheat':
    case 'reheat': return lerp(s.heatFrom, 1, easeInOut(clamp((now - s.phaseAt) / s.rampMs)));
    case 'baking': return 1;
    case 'door': return cooledHeat(now - s.leftAt);
    case 'done': return lerp(1, IDLE_HEAT, clamp((now - s.phaseAt) / 3000));
    case 'collapsed': return COLD_HEAT;
    default: return IDLE_HEAT;
  }
}

// 일찍 꺼냈을 때의 단계. 빵 모양이 실제로 바뀌는 지점에 맞췄다:
// RAW 미만은 색이 전혀 안 변한 반죽(bread.js의 갈변 시작점), EARLY 이상은 거의 갈색.
export const RAW = 0.18;
export const EARLY = 0.6;
const FULL = 0.98;

/** 지금 꺼내면 어떤 결과가 되는지 (꺼내기 확인 문구용) */
export function takeOutResult(s) {
  const p = progress(s);
  return p < RAW ? 'raw' : p < EARLY ? 'underbaked' : p < FULL ? 'early' : 'golden';
}

/** @returns {import('../types.js').BakeResult} */
export function result(s) {
  if (s.phase === 'collapsed') return 'collapsed';
  if (s.takenOut && progress(s) < FULL) return takeOutResult(s);
  if (s.doorOpens > 0) return 'uneven';
  return 'golden';
}

const localDay = (t) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// 진열대에 남길 기록. 마감 엔딩(fate)과 반죽 미니게임(dough)이 나중에 이 기록을 읽는다.
export function toRecord(s) {
  const r = result(s);
  return {
    id: s.id,
    gen: s.gen,
    type: s.type,
    seed: s.seed,
    dough: null,
    label: s.label,
    count: s.count || 1,
    day: localDay(s.startedAt),
    startedAt: s.startedAt,
    endedAt: s.endedAt,
    plannedMs: s.plannedMs,
    bakedMs: Math.round(s.bakedMs),
    doorOpens: s.doorOpens,
    awayMs: Math.round(s.awayMs),
    result: r,
    fate: r === 'raw' ? 'discarded' : null, // 반죽 그대로 꺼낸 건 진열대에 올리지 않는다
  };
}

export { localDay };
