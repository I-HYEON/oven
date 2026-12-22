// 브라우저 안 저장소. localStorage 키 하나에 전부 담는다.

import { BREADS } from './bake/bread.js';

const KEY = 'oven:v1';
export const SCHEMA = 1;

// 빵 종류마다 값 하나씩: { cookie: …, croissant: …, … }
/** @returns {Record<import('./types.js').BreadType, number>} */
const perBread = (fn) => /** @type {any} */ (Object.fromEntries(Object.entries(BREADS).map(([k, b]) => [k, fn(b)])));

/** @returns {import('./types.js').Data} */
export function defaults(env = {}) {
  return {
    schema: SCHEMA,
    settings: {
      theme: env.dark === false ? 'line' : 'ember',
      lang: env.lang || 'en',
      minutes: perBread((b) => b.minutes),
      coolMinutes: perBread((b) => b.cool),
      door: 'normal',
      sound: { effects: true, ambience: true },
      showTime: true,
      notify: false,
      lastType: 'croissant',
      batch: false,
      counts: { cookie: 1, croissant: 1, baguette: 1, boule: 1 },
    },
    flags: { doorExplained: false, swipeLearned: false },
    session: null,
    savedAt: 0,
    bakes: [],
    till: 0,
  };
}

// 스키마가 바뀌면 여기에 단계별 변환을 더한다: 1 → 2 → …
const MIGRATIONS = {};

function migrate(data) {
  let d = data;
  while (d.schema < SCHEMA) {
    const step = MIGRATIONS[d.schema];
    if (!step) break;
    d = step(d);
  }
  return d;
}

// 기본값 위에 저장된 값을 덮는다 (새로 생긴 설정도 기본값이 채워짐)
function merge(base, saved) {
  if (Array.isArray(base) || typeof base !== 'object' || base === null) return saved ?? base;
  const out = { ...base };
  for (const k of Object.keys(saved || {})) {
    out[k] = k in base && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k]) ? merge(base[k], saved[k]) : saved[k];
  }
  return out;
}

export function load(env) {
  const base = defaults(env);
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { data: base, fresh: true };
    return { data: merge(base, migrate(JSON.parse(raw))), fresh: false };
  } catch {
    return { data: base, fresh: true };
  }
}

export function save(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...data, schema: SCHEMA, savedAt: Date.now() }));
    return true;
  } catch {
    return false; // 저장 공간이 꽉 찼거나 막힌 경우: 조용히 넘어간다
  }
}

export function exportBackup(data) {
  const blob = new Blob([JSON.stringify({ app: 'oven', ...data, schema: SCHEMA }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `oven-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function parseBackup(text, env) {
  const parsed = JSON.parse(text);
  if (!parsed || parsed.app !== 'oven' || !Array.isArray(parsed.bakes)) throw new Error('not an oven backup');
  const { app, ...rest } = parsed;
  return merge(defaults(env), migrate(rest));
}

export function erase() {
  try { localStorage.removeItem(KEY); } catch {}
}
