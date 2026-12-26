// 브라우저 안 저장소. localStorage 키 하나에 전부 담는다.

import { BREADS } from './bake/bread.js';

const KEY = 'oven:v1';
export const SCHEMA = 1;

/** @returns {import('./types.js').Data} */
export function defaults(env = {}) {
  return {
    schema: SCHEMA,
    settings: {
      theme: 'line', // 처음 온 사람은 선으로 시작한다 (기기 다크 모드와 상관없이)
      lang: env.lang || 'en',
      minutes: {},     // 바꾼 굽는 시간만 (없으면 기본 시간)
      coolMinutes: {}, // 바꾼 식히는 시간만
      door: 'normal',
      sound: { effects: true, ambience: true },
      lastType: 'croissant',
      batch: false,
      counts: { cookie: 1, croissant: 1, baguette: 1, boule: 1 },
    },
    flags: { doorExplained: false, swipeLearned: false, onboarded: false, coachReroll: false, coachPeek: false, coachSwipe: false, coachLabel: false, inappDismissed: false, installDismissed: false },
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

// 톤 이름 정리: 예전 'ember'는 'modern'으로, 모르는 값은 기본 톤(선)으로
const TONES = ['line', 'modern'];
// 시간 정리: 예전에는 빵마다 시간을 다 저장했다. 기본값과 같은 값·모르는 빵·숫자가 아닌 값은 지워서 기본값을 따르게 한다
function overrides(saved, field) {
  const out = {};
  for (const [k, v] of Object.entries(saved || {})) {
    if (k in BREADS && typeof v === 'number' && Number.isFinite(v) && v !== BREADS[k][field]) out[k] = v;
  }
  return out;
}
function tidy(data) {
  const s = data.settings;
  const theme = s.theme === 'ember' ? 'modern' : s.theme;
  // 없앤 설정: 남은 시간은 늘 보이고, 알림은 띄우지 않고, 절전 모드는 굽기 화면에서 그때그때 켠다
  const { showTime, notify, saver, ...rest } = /** @type {any} */ (s);
  return { ...data, settings: { ...rest, theme: TONES.includes(theme) ? theme : 'line', minutes: overrides(s.minutes, 'minutes'), coolMinutes: overrides(s.coolMinutes, 'cool') } };
}

export function load(env) {
  const base = defaults(env);
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { data: base, fresh: true };
    return { data: tidy(merge(base, migrate(JSON.parse(raw)))), fresh: false };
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
  return tidy(merge(defaults(env), migrate(rest)));
}

export function erase() {
  try { localStorage.removeItem(KEY); } catch {}
}
