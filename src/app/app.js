// 상태 저장소. 모든 변경은 dispatch 하나로 들어오고,
// 바뀌면 구독자(화면)에게 알리고, 부수 효과를 넘기고, 저장한다.

import { reduce } from './reduce.js';

/** @typedef {import('../types.js').Data} Data */
/** @typedef {import('../types.js').Action} Action */
/** @typedef {import('../types.js').Effect} Effect */

/**
 * @param {object} o
 * @param {Data} o.data           처음 상태
 * @param {(data: Data) => void} o.persist   저장 방법 (localStorage 등)
 * @param {(effect: Effect) => void} o.onEffect  소리, 토스트, 알림 실행
 * @param {() => number} [o.clock]
 */
export function createApp({ data, persist, onEffect, clock = Date.now }) {
  /** @type {Set<(next: Data, prev: Data, action: Action) => void>} */
  const subs = new Set();
  let lastSave = 0;

  const app = {
    get data() { return data; },

    /** @param {Action} action */
    dispatch(action) {
      const now = clock();
      const prev = data;
      const r = reduce(prev, action, now);
      data = r.data;
      if (data !== prev) for (const fn of subs) fn(data, prev, action);
      for (const e of r.effects) onEffect(e);
      // 중요한 변경은 바로, 시간 흐름(tick)은 몇 초에 한 번 저장
      if (r.save || now - lastSave > 4000) { lastSave = now; persist(data); }
    },

    /** 'minutes.cookie' 같은 경로로 설정 하나 바꾸기 */
    set(path, value) { app.dispatch({ type: 'set', path, value }); },

    /** @param {(next: Data, prev: Data, action: Action) => void} fn */
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },

    save() { lastSave = clock(); persist(data); },
  };
  return app;
}
