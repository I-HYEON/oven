// 앱 상태를 바꾸는 규칙 전부. 순수 함수: (상태, 행동, 시각) → 새 상태 + 부수 효과 목록.
// DOM, 소리, 저장소를 건드리지 않으니 node 테스트에서 그대로 돌린다.

import * as S from '../bake/session.js';

/** @typedef {import('../types.js').Data} Data */
/** @typedef {import('../types.js').Action} Action */
/** @typedef {import('../types.js').Effect} Effect */

/** @param {Data} data */
export const doorRule = (data) => S.DOOR_RULES[data.settings.door] || S.DOOR_RULES.normal;

/**
 * @param {Data} data
 * @param {Action} action
 * @param {number} now
 * @returns {{ data: Data, effects: Effect[], save: boolean }}
 */
export function reduce(data, action, now) {
  /** @type {Effect[]} */
  const effects = [];
  const rules = doorRule(data);
  const fx = (name) => { if (data.settings.sound.effects) effects.push({ kind: 'sound', name }); };
  let next = data;
  let save = true;

  switch (action.type) {
    case 'tick':
      save = false;
      if (data.session) next = { ...data, session: S.advance(data.session, now, rules) };
      break;

    case 'bake': {
      if (S.isActive(data.session)) break;
      const st = data.settings;
      const type = st.lastType;
      next = {
        ...data,
        session: S.startBake({
          type,
          seed: action.seed,
          label: (action.label || '').trim(),
          plannedMs: st.minutes[type] * 60e3,
          coolMs: st.coolMinutes[type] * 60e3,
        }, now),
      };
      fx('dial');
      break;
    }

    case 'pick':
      next = { ...data, settings: { ...data.settings, lastType: action.bread } };
      fx('tick');
      break;

    case 'takeOut':
      next = { ...data, session: S.takeOut(data.session, now, rules) };
      break;

    // 식히기 건너뛰기, 꺼진 빵 치우기
    case 'clear':
      next = { ...data, session: null };
      break;

    case 'leave':
      next = { ...data, session: S.leave(data.session, now, rules) };
      break;

    case 'back': {
      const s = data.session;
      if (!s || s.phase !== 'door') { save = false; break; }
      const after = S.back(s, now, rules);
      next = { ...data, session: after };
      if (!data.flags.doorExplained) {
        next.flags = { ...data.flags, doorExplained: true };
        effects.push({ kind: 'toast', key: 'toast.door', ms: 5200 });
      } else if (after.phase === 'reheat') {
        effects.push({ kind: 'toast', key: 'toast.uneven' });
      }
      break;
    }

    // 페이지를 다시 열었을 때
    case 'restore':
      if (data.session) next = { ...data, session: S.restore(data.session, action.savedAt || now, now, rules) };
      break;

    case 'set':
      next = { ...data, settings: setPath(data.settings, action.path, action.value) };
      break;

    case 'replace':
      next = action.data;
      break;
  }

  next = settle(data, next, now, effects, fx);
  return { data: next, effects, save: save || next.session?.phase !== data.session?.phase };
}

// 단계가 바뀌었을 때 따라오는 일: 기록 남기기, 식히기 시작, 소리, 알림
function settle(prev, data, now, effects, fx) {
  const s = data.session;
  if (!s || s.phase === prev.session?.phase) return data;

  if (s.phase === 'done' || s.phase === 'collapsed') {
    if (data.bakes.some((b) => b.id === s.id)) return data; // 이미 기록됨 (다시 열기 등)
    const record = S.toRecord(s);
    data = { ...data, bakes: [...data.bakes, record] };
    effects.push({ kind: 'baked', record });
    if (s.phase === 'done') {
      fx('ding');
      data.session = S.startCooling(s, now);
    } else {
      fx('thud');
    }
  } else if (s.phase === 'cooled') {
    data = { ...data, session: null };
    fx('chime');
    effects.push({ kind: 'notify', title: 'notify.cooled', body: 'notify.cooledBody' });
    effects.push({ kind: 'toast', key: 'cool.done' });
  }
  return data;
}

// 'minutes.cookie' 같은 경로로 설정 하나를 바꾼 새 객체
export function setPath(obj, path, value) {
  const [head, ...rest] = path.split('.');
  return { ...obj, [head]: rest.length ? setPath(obj[head] || {}, rest.join('.'), value) : value };
}
