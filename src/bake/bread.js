// 절차적 빵 생성기.
// 좌표계: 트레이 중앙이 (0,0), 빵은 위쪽(음의 y)으로 놓임.
// 결과는 스타일과 무관한 "부품" 목록이고, 각 스타일이 이를 자기 방식으로 그린다.

import {
  mulberry32, clamp, lerp, smoothstep, easeOutCubic, range, pick,
  makeWobble, closedPath, openPath, bbox, ramp, oklch,
} from '../core/util.js';

// 생성기 버전. 형태 생성 코드를 바꾸면 올리고, 예전 버전 빵은 예전 코드로 그린다.
export const GEN = 1;

// 이름은 i18n 사전(bread.<type>)에 있다. 여기는 기본 시간만.
export const BREADS = {
  cookie: { minutes: 15, cool: 3 },
  croissant: { minutes: 25, cool: 5 },
  baguette: { minutes: 50, cool: 10 },
  boule: { minutes: 90, cool: 15 },
};
export const BREAD_TYPES = Object.keys(BREADS);

// 설정에는 사용자가 바꾼 시간만 남는다. 없으면 오븐이 권하는 기본 시간을 따른다
// (기본 시간을 고치면 바꾸지 않은 사람에게도 그대로 반영된다)
/** 굽는 시간(분) @param {{ minutes?: Partial<Record<string, number>> }} st @param {string} type */
export const minutesOf = (st, type) => st.minutes?.[type] ?? BREADS[type].minutes;
/** 식히는 시간(분) @param {{ coolMinutes?: Partial<Record<string, number>> }} st @param {string} type */
export const coolOf = (st, type) => st.coolMinutes?.[type] ?? BREADS[type].cool;
/** 기본값으로 쓰는 값 @param {'minutes'|'coolMinutes'} name @param {string} type */
export const defaultOf = (name, type) => (name === 'minutes' ? BREADS[type].minutes : BREADS[type].cool);

// 굽기 진행률 p(0..1) → 부풂/갈변. 실제 빵처럼 초반엔 부풀고(오븐 스프링), 후반에 색이 오른다.
/**
 * 빵 한 개를 이루는 조각. 톤(modern/line)이 역할(role)을 보고 그린다.
 * 좌표는 트레이 가운데가 (0,0), 빵은 그 위(음수 y)에 놓인다.
 * @typedef {object} Part
 * @property {string} role  shadow | body | score | layer | chip | flour
 * @property {number} [cx]
 * @property {number} [rx]
 * @property {number[][]} [pts]
 * @property {string} [d]
 * @property {object} [box]
 * @property {boolean} [base]
 * @property {string} [ear]
 * @property {number} [open]
 * @property {{ x: number, y: number, r: number }[]} [dots]
 */

export function bakeState(p, collapsed = false) {
  const rise = easeOutCubic(clamp(p / 0.45));
  // 꺼진 빵: 부풀었던 만큼 주저앉는다
  return { p, rise: collapsed ? rise * 0.2 : rise, brown: smoothstep(0.18, 1, p), collapsed };
}

const CRUST = [
  [0.0, 0.93, 0.035, 88],
  [0.35, 0.875, 0.075, 84],
  [0.6, 0.785, 0.125, 72],
  [0.82, 0.665, 0.13, 58],
  [1.0, 0.5, 0.1, 48],
];
export const crust = (b) => ramp(CRUST, b);

export function palette(brown) {
  return {
    crust: crust(brown),
    deep: crust(Math.min(1, brown + 0.2)),
    crumb: crust(brown * 0.42),
    ear: crust(Math.min(1, brown * 1.15 + 0.14)),
    light: crust(Math.max(0, brown - 0.28)),
    chip: oklch(0.32, 0.05, 45),
  };
}

// ---------- 형태 도구 ----------

// 바닥이 평평한 초타원 덩어리
export function blob({ a, b, n = 2.4, flat = 0.35, wobble, N = 72, ox = 0, oy = 0, bend = 0 }) {
  const pts = [];
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
    let x = a * Math.sign(c) * Math.pow(Math.abs(c), 2 / n);
    let y = b * Math.sign(s) * Math.pow(Math.abs(s), 2 / n);
    if (s > 0) y *= flat;
    const w = 1 + (wobble ? wobble(t) : 0) * (s > 0 ? 0.3 : 1);
    x *= w; y *= w;
    y += bend * b * (x / a) * (x / a);
    pts.push([ox + x, oy + y]);
  }
  return pts;
}

// 중심선을 따라 벌어지는 칼집(렌즈). 위쪽 가장자리가 "귀(ear)"가 된다.
export function lens(center, open, lower = 0.35) {
  const n = center.length, up = [], lo = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const prof = Math.pow(Math.sin(Math.PI * u), 0.8);
    const a = center[Math.max(0, i - 1)], b = center[Math.min(n - 1, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1];
    const L = Math.hypot(tx, ty) || 1; tx /= L; ty /= L;
    const nx = ty, ny = -tx; // 위쪽 법선 (왼→오 진행 기준)
    const c = center[i];
    up.push([c[0] + nx * open * prof, c[1] + ny * open * prof]);
    lo.push([c[0] - nx * open * lower * prof, c[1] - ny * open * lower * prof]);
  }
  const poly = up.concat(lo.slice(1, -1).reverse());
  return { role: 'score', d: closedPath(poly), ear: openPath(up), open };
}

// 앞모습을 만들며 정한 값(크기, 칼집 위치, 무늬…)을 함께 넘긴다.
// 위에서 본 모습(top.js)이 같은 빵으로 보이도록 이 값을 그대로 쓴다. 난수는 더 뽑지 않는다.
/** @param {Part[]} parts @param {object} traits */
function trait(parts, traits) {
  Object.defineProperty(parts, 'traits', { value: traits });
  return parts;
}

export const line = (p1, p2, k = 7) => Array.from({ length: k }, (_, i) => [lerp(p1[0], p2[0], i / (k - 1)), lerp(p1[1], p2[1], i / (k - 1))]);

function body(pts) {
  return { role: 'body', pts, d: closedPath(pts), box: bbox(pts) };
}

export function rotate(pts, cx, cy, phi) {
  const c = Math.cos(phi), s = Math.sin(phi);
  return pts.map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]);
}

// ---------- 빵들 ----------

function baguette(rng, st) {
  const a = lerp(96, 110, st.rise) * range(rng, 0.96, 1.03);
  const b = lerp(16, 27, st.rise) * range(rng, 0.94, 1.06);
  const n = 2.7, flat = 0.42, oy = -b * flat;
  const pts = blob({ a, b, n, flat, wobble: makeWobble(rng, 0.03), oy, bend: range(rng, -0.08, 0.06) });
  /** @type {Part[]} */
  const parts = [{ role: 'shadow', cx: 0, rx: a * 1.02 }, body(pts)];

  const top = (x) => oy - b * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x) / a, n)), 1 / n);
  const k = 4 + Math.floor(rng() * 3);
  const span = a * 1.45, step = span / k;
  const scores = [];
  for (let i = 0; i < k; i++) {
    const x = -span / 2 + step * (i + 0.5) + (rng() - 0.5) * step * 0.15;
    const y = top(x) + b * 0.42 + (rng() - 0.5) * 2;
    const len = step * range(rng, 1.2, 1.4), tilt = range(rng, 3, 5);
    const open = lerp(0.5, 6.5, st.rise) * range(rng, 0.85, 1.15);
    parts.push(lens(line([x - len / 2, y + tilt], [x + len / 2, y - tilt]), open, 0.3));
    scores.push({ x, len, open });
  }
  return trait(parts, { a, b, scores });
}

function boule(rng, st) {
  const a = lerp(80, 92, st.rise) * range(rng, 0.96, 1.04);
  const b = lerp(40, 64, st.rise) * range(rng, 0.94, 1.05);
  const n = 2.15, flat = 0.26, oy = -b * flat;
  const pts = blob({ a, b, n, flat, wobble: makeWobble(rng, 0.035), oy });
  /** @type {Part[]} */
  const parts = [{ role: 'shadow', cx: 0, rx: a * 1.02 }, body(pts)];
  const top = (x) => oy - b * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x) / a, n)), 1 / n);
  const curve = (x0, x1, depth, k = 14) =>
    Array.from({ length: k }, (_, i) => { const x = lerp(x0, x1, i / (k - 1)); return [x, top(x) + depth * b]; });

  const pattern = pick(rng, ['ear', 'double', 'leaf']);
  const opens = [];
  const op = (m) => { const o = lerp(0.6, m, st.rise) * range(rng, 0.85, 1.15); opens.push(o); return o; };
  if (pattern === 'ear') {
    parts.push(lens(curve(-a * 0.66, a * 0.55, 0.2), op(9), 0.3));
  } else if (pattern === 'double') {
    parts.push(lens(curve(-a * 0.62, a * 0.5, 0.14), op(6), 0.3));
    parts.push(lens(curve(-a * 0.5, a * 0.64, 0.44), op(5.5), 0.3));
  } else {
    const c = curve(-a * 0.7, a * 0.7, 0.3, 16);
    parts.push(lens(c, op(1.6), 0.5));
    for (let i = 1; i <= 3; i++) {
      for (const side of [-1, 1]) {
        const x = (i - 2) * a * 0.42 + side * 4;
        const y = top(x) + b * 0.3;
        const dx = 16 * side, dy = side < 0 ? -9 : 9;
        const p1 = side < 0 ? [x + dx, y + dy] : [x, y];
        const p2 = side < 0 ? [x, y] : [x + dx, y - dy];
        parts.push(lens(line(p1, p2, 6), op(3.2), 0.35));
      }
    }
  }
  // 덧뿌린 밀가루 — 꼭대기 쪽에 몰림
  const dots = [];
  const count = 70 + Math.floor(rng() * 50);
  for (let i = 0; i < count; i++) {
    const x = range(rng, -0.85, 0.85) * a;
    const y = top(x) + 2 + Math.pow(rng(), 1.8) * b * 0.6;
    dots.push({ x, y, r: range(rng, 0.4, 1.5) });
  }
  parts.push({ role: 'flour', dots });
  return trait(parts, { a, b, pattern, opens });
}

function croissant(rng, st) {
  // 덩어리는 5개. 7개면 옆으로 너무 길어진다.
  // 덩어리 크기(간격)는 예전 7개짜리와 같게 두고, 개수가 줄어든 만큼 호를 짧게 한다.
  // R: 덩어리들이 놓이는 호의 반지름, theta: 호의 반각. 너비 ≈ 2·R·sin(theta)
  rng(); // 예전에 개수를 고르던 난수. 다른 값들이 같은 반죽에서 그대로 나오도록 자리만 지킨다
  const N = 5;
  const R = 160, theta = 0.43;
  const g = lerp(0.72, 1, st.rise);
  const ryMid = 29 * g * range(rng, 0.95, 1.05);
  const cyArc = -ryMid * 0.86 + R;
  const spacing = (2 * R * theta) / (N - 1);
  const lobes = [];
  for (let i = 0; i < N; i++) {
    const u = (i / (N - 1)) * 2 - 1;
    const ang = -Math.PI / 2 + u * theta;
    const cx = R * Math.cos(ang), cy = cyArc + R * Math.sin(ang);
    const shrink = 1 - 0.7 * Math.pow(Math.abs(u), 1.4);
    const ry = ryMid * shrink;
    const rx = spacing * 0.78 * (1 - 0.4 * Math.abs(u)) * lerp(0.85, 1, st.rise);
    const wob = makeWobble(rng, 0.05);
    const local = blob({ a: rx, b: ry, n: 2.35, flat: 0.8, wobble: wob, N: 48 });
    const phi = ang + Math.PI / 2 + u * 0.38;
    const pts = rotate(local, cx, cy, phi);
    // 결 — 덩어리 윗부분을 따라가는 곡선 두 줄
    const layers = [0.55, 0.8].map((s) => {
      const arc = [];
      for (let k = 0; k <= 10; k++) {
        const t = Math.PI + 0.55 + (k / 10) * (Math.PI - 1.1);
        arc.push([rx * s * Math.cos(t), ry * s * Math.sin(t) + ry * (1 - s) * 0.4]);
      }
      return { role: 'layer', d: openPath(rotate(arc, cx, cy, phi)) };
    });
    lobes.push({ u, pts, layers, rx, ry });
  }
  lobes.sort((A, B) => Math.abs(B.u) - Math.abs(A.u));
  // 덩어리들을 하나로 묶어주는 초승달 바탕
  const env = [];
  const M = 40;
  for (let i = 0; i <= M; i++) {
    const u = (i / M) * 2 - 1, ang = -Math.PI / 2 + u * theta * 1.04;
    const th = ryMid * 0.62 * Math.pow(1 - Math.abs(u), 0.7) + 2;
    env.push([R * Math.cos(ang), cyArc + R * Math.sin(ang) - th * 0.35]);
  }
  for (let i = M - 1; i >= 1; i--) {
    const u = (i / M) * 2 - 1, ang = -Math.PI / 2 + u * theta * 1.04;
    const th = ryMid * 0.62 * Math.pow(1 - Math.abs(u), 0.7) + 2;
    env.push([R * Math.cos(ang), Math.min(0, cyArc + R * Math.sin(ang) + th)]);
  }
  /** @type {Part[]} */
  const parts = [{ role: 'shadow', cx: 0, rx: R * Math.sin(theta) + 12 }, { ...body(env), base: true }];
  for (const L of lobes) { parts.push(body(L.pts)); parts.push(...L.layers); }
  return trait(parts, { N, ryMid, spacing, lobes: lobes.map(({ u, rx, ry }) => ({ u, rx, ry })) });
}

function cookie(rng, st) {
  const spread = easeOutCubic(clamp(st.p / 0.55));
  /** @type {Part[]} */
  const parts = [];
  const xs = [-90, 0, 90].map((x) => x + range(rng, -5, 5));
  const cookies = [];
  for (const ox of xs) {
    const ck = { x: ox, w: 0, crack: 0, chips: [] };
    cookies.push(ck);
    const w = lerp(31, 42, spread) * range(rng, 0.92, 1.08);
    const h = lerp(24, 14.5, spread) * range(rng, 0.92, 1.08);
    const flat = 0.25, oy = -h * flat;
    ck.w = w;
    const pts = blob({ a: w, b: h, n: 2.0, flat, wobble: makeWobble(rng, 0.04), ox, oy, N: 56 });
    parts.push({ role: 'shadow', cx: ox, rx: w * 1.02 });
    parts.push(body(pts));
    // 갈라짐
    if (st.p > 0.5) {
      const o = smoothstep(0.5, 1, st.p) * 1.7;
      ck.crack = o;
      const cx = ox + range(rng, -0.3, 0.3) * w;
      const cy = oy - h * range(rng, 0.45, 0.65);
      parts.push(lens(line([cx - w * 0.22, cy + 1.5], [cx + w * 0.2, cy - 1]), o, 0.6));
    } else { rng(); rng(); }
    // 초코칩
    const nChips = 4 + Math.floor(rng() * 3);
    for (let i = 0; i < nChips; i++) {
      const x = ox + range(rng, -0.68, 0.68) * w;
      const xn = (x - ox) / w;
      const topY = oy - h * Math.sqrt(Math.max(0, 1 - xn * xn));
      const y = lerp(topY + 3, oy + h * flat * 0.6, range(rng, 0.1, 0.75));
      const r = range(rng, 2.2, 3.8) * lerp(0.85, 1, spread);
      ck.chips.push({ x, r });
      const cp = blob({ a: r, b: r * 0.75, n: 2, flat: 1, wobble: makeWobble(rng, 0.18), ox: x, oy: y, N: 12 });
      parts.push({ role: 'chip', d: closedPath(cp), box: bbox(cp) });
    }
  }
  // 그림자를 맨 앞으로
  parts.sort((A, B) => (A.role === 'shadow' ? -1 : 0) - (B.role === 'shadow' ? -1 : 0));
  return trait(parts, { cookies });
}

const MAKERS = { baguette, boule, croissant, cookie };

// 같은 seed면 같은 빵. 진행률이 바뀌어도 형태의 "개성"은 유지된다.
// opts.collapsed: 꺼진 빵. opts.dough: 반죽 미니게임 결과(추후, 지금은 무시).
export function makeBread(type, seed, p, opts = {}) {
  const st = bakeState(p, !!opts.collapsed);
  const parts = MAKERS[type](mulberry32(seed), st);
  return { type, seed, st, parts, traits: /** @type {any} */ (parts).traits, pal: palette(st.brown) };
}
