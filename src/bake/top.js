// 위에서 내려다본 빵.
// 같은 seed의 앞모습(bread.js)이 정한 크기·칼집·무늬를 그대로 이어받아, 같은 빵을 다른 각도에서 본 모습을 만든다.
// 좌표계: 트레이 가운데가 (0,0), 아래(+y)가 보는 사람 쪽. 빛은 왼쪽 위에서.
// 부품의 역할(role)은 앞모습과 같고, 그림자만 'drop'(빵 모양 그대로 오른쪽 아래로 비낀 그림자)이다.

import { mulberry32, lerp, range, makeWobble, closedPath, openPath, bbox } from '../core/util.js';
import { makeBread, blob, rotate, lens, line } from './bread.js';

/** @typedef {import('./bread.js').Part} Part */

const SALT = 0x2f6b; // 위에서 볼 때만 필요한 세부(밀가루 위치 등)를 위한 별도 난수

function body(pts) {
  return { role: 'body', pts, d: closedPath(pts), box: bbox(pts) };
}
const drop = (pts) => ({ role: 'drop', d: closedPath(pts) });

// 둥근 덩어리. a: 가로 반지름, b: 세로 반지름
function oval(rng, a, b, { n = 2.2, wob = 0.03, N = 72, ox = 0, oy = 0 } = {}) {
  return blob({ a, b, n, flat: 1, wobble: makeWobble(rng, wob), N, ox, oy });
}

// 꺼진 빵은 넓게 퍼지고, 칼집은 거의 닫힌다
const sag = (st) => (st.collapsed ? 1.1 : 1);

function baguette(g, rng) {
  const { a, b, scores } = g.traits;
  const S = sag(g.st);
  const len = a * S, half = b * 1.18 * S; // 위에서 보면 높이보다 폭이 조금 넓다
  const tilt = range(rng, -0.1, 0.04);
  const pts = rotate(oval(rng, len, half, { n: 2.6, wob: 0.025 }), 0, 0, tilt);
  /** @type {Part[]} */
  const parts = [drop(pts), body(pts)];
  // 칼집: 길이 방향으로 살짝 비스듬하게, 서로 조금씩 겹친다. 칼이 지나간 자리처럼 아주 약간 휜다
  for (const sc of scores) {
    const dy = half * 0.34;
    const p1 = [sc.x - sc.len * 0.5, dy], p2 = [sc.x + sc.len * 0.5, -dy];
    const L = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), bow = L * 0.07;
    const nx = -(p2[1] - p1[1]) / L, ny = (p2[0] - p1[0]) / L; // 칼집 방향에 수직
    const c = line(p1, p2, 9).map(([x, y], i) => {
      const k = Math.sin((Math.PI * i) / 8) * bow;
      return [x + nx * k, y + ny * k];
    });
    const open = sc.open * (g.st.collapsed ? 0.3 : 1.15);
    parts.push(lens(rotate(c, 0, 0, tilt), open, 0.55));
  }
  return parts;
}

function boule(g, rng) {
  const { a, pattern, opens } = g.traits;
  const R = a * 0.98 * sag(g.st);
  const pts = oval(rng, R, R * range(rng, 0.94, 1), { n: 2.05, wob: 0.03 });
  /** @type {Part[]} */
  const parts = [drop(pts), body(pts)];
  const shut = g.st.collapsed ? 0.3 : 1;
  const spin = range(rng, -1, 1);
  // 가운데를 가로지르는 완만한 호
  const arc = (x0, x1, y, bow, k = 16) =>
    Array.from({ length: k }, (_, i) => { const u = i / (k - 1), x = lerp(x0, x1, u); return [x, y - bow * Math.sin(Math.PI * u)]; });
  const add = (pts2, open, lower) => parts.push(lens(rotate(pts2, 0, 0, spin), open * shut, lower));
  if (pattern === 'ear') {
    add(arc(-R * 0.7, R * 0.62, -R * 0.02, R * 0.07), opens[0] * 1.2, 0.5);
  } else if (pattern === 'double') {
    add(arc(-R * 0.66, R * 0.56, -R * 0.24, R * 0.12), opens[0] * 1.2, 0.5);
    add(arc(-R * 0.56, R * 0.66, R * 0.24, R * 0.12), opens[1] * 1.2, 0.5);
  } else {
    // 잎사귀: 가운데 줄기와 양쪽으로 비스듬한 잎맥 세 쌍
    add(arc(-R * 0.72, R * 0.72, 0, R * 0.05), opens[0] * 1.3, 0.6);
    let j = 1;
    for (let i = 1; i <= 3; i++) {
      for (const side of [-1, 1]) {
        const x = (i - 2) * R * 0.42;
        const p1 = [x - R * 0.04, side * R * 0.07], p2 = [x + R * 0.2, side * R * 0.36];
        add(line(p1, p2, 6), opens[j++] * 1.2, 0.45);
      }
    }
  }
  // 덧뿌린 밀가루: 가운데에 몰리고 가장자리로 갈수록 성기게
  const dots = [];
  const n = 130 + Math.floor(rng() * 50);
  for (let i = 0; i < n; i++) {
    const r = R * 0.86 * Math.pow(rng(), 0.75), t = rng() * Math.PI * 2;
    dots.push({ x: r * Math.cos(t), y: r * Math.sin(t), r: range(rng, 0.4, 1.5) });
  }
  parts.push({ role: 'flour', dots });
  return parts;
}

function croissant(g, rng) {
  const { N, ryMid, lobes } = g.traits;
  const S = sag(g.st);
  // 초승달: 덩어리들이 호를 따라 빽빽이 붙어 있고, 양 끝은 가늘어지며 보는 사람 쪽으로 말려 내려온다
  const Rt = 92, PHI = 1.3;
  const y0 = -Rt * (1 - Math.cos(PHI)) * 0.5 - 6;
  const at = (u) => {
    const ang = u * PHI;
    return { x: Rt * Math.sin(ang), y: y0 + Rt * (1 - Math.cos(ang)), ang };
  };
  const pitch = (2 * Rt * PHI) / (N - 1); // 호를 따라 덩어리 사이 거리
  const fat = ryMid * 1.45 * S;            // 가운데 덩어리의 굵기(반지름)
  const thick = (u) => fat * (1 - 0.62 * Math.pow(Math.abs(u), 1.3));
  const order = lobes.slice().sort((A, B) => Math.abs(B.u) - Math.abs(A.u));
  /** @type {Part[]} */
  const lobeParts = [];
  for (const L of order) {
    const c = at(L.u);
    const across = thick(L.u) + 2;
    const along = pitch * 0.62 * (1 - 0.25 * Math.abs(L.u)) * S;
    const pts = rotate(oval(rng, along, across, { n: 2.4, wob: 0.04, N: 48 }), c.x, c.y, c.ang);
    lobeParts.push(body(pts));
    // 말린 결: 덩어리 위로 가로지르는 결 한두 줄
    for (const s of Math.abs(L.u) < 0.6 ? [-0.3, 0.32] : [0.05]) {
      const arc = [];
      for (let k = 0; k <= 8; k++) {
        const t = -1 + (k / 8) * 2;
        arc.push([t * along * 0.72, s * across - (1 - t * t) * across * 0.1]);
      }
      lobeParts.push({ role: 'layer', d: openPath(rotate(arc, c.x, c.y, c.ang)) });
    }
  }
  // 덩어리들 아래를 잇는 바탕 (끝까지 이어지는 초승달)
  const env = [];
  const M = 40, w = (u) => thick(u * 1.04) * 0.82 + 3;
  for (let i = 0; i <= M; i++) { const u = (i / M) * 2.16 - 1.08, c = at(u); env.push([c.x + Math.sin(c.ang) * w(u), c.y - Math.cos(c.ang) * w(u)]); }
  for (let i = M; i >= 0; i--) { const u = (i / M) * 2.16 - 1.08, c = at(u); env.push([c.x - Math.sin(c.ang) * w(u) * 0.7, c.y + Math.cos(c.ang) * w(u) * 0.7]); }
  return [drop(env), { ...body(env), base: true }, ...lobeParts];
}

function cookie(g, rng) {
  const { cookies } = g.traits;
  const S = sag(g.st);
  /** @type {Part[]} */
  const drops = [], parts = [];
  for (const ck of cookies) {
    const R = ck.w * S;
    const oy = range(rng, -6, 6);
    const pts = oval(rng, R, R * range(rng, 0.93, 1), { n: 2, wob: 0.045, N: 56, ox: ck.x, oy });
    drops.push(drop(pts));
    parts.push(body(pts));
    // 갈라짐: 가운데 근처에서 사방으로 짧게
    if (ck.crack > 0) {
      // 가운데를 비껴서, 꺾이며 뻗는 금 3~4개
      const k = 3 + Math.floor(rng() * 2), t0 = rng() * Math.PI * 2;
      const cx = ck.x + range(rng, -0.2, 0.2) * R, cy = oy + range(rng, -0.2, 0.2) * R;
      for (let i = 0; i < k; i++) {
        let t = t0 + (i / k) * Math.PI * 2 + range(rng, -0.4, 0.4);
        let r = R * range(rng, 0.06, 0.16);
        const c = [[cx + Math.cos(t) * r, cy + Math.sin(t) * r]];
        const end = R * range(rng, 0.5, 0.78);
        while (r < end) { r += R * 0.1; t += range(rng, -0.16, 0.16); c.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); }
        parts.push(lens(c, ck.crack * range(rng, 0.6, 1), 0.6));
      }
    }
    // 초코칩: 앞모습과 같은 가로 위치, 깊이 방향은 새로
    for (const ch of ck.chips) {
      const xn = (ch.x - ck.x) / ck.w;
      const y = oy + Math.sqrt(Math.max(0, 1 - xn * xn)) * R * range(rng, -0.75, 0.75);
      const r = ch.r * 1.15;
      const cp = blob({ a: r, b: r * 0.85, n: 2, flat: 1, wobble: makeWobble(rng, 0.18), ox: ch.x * S, oy: y, N: 12 });
      parts.push({ role: 'chip', d: closedPath(cp), box: bbox(cp) });
    }
  }
  return [...drops, ...parts];
}

const MAKERS = { baguette, boule, croissant, cookie };

// 트레이를 90도 돌려 놓은 모습: 빵의 좌표만 돌린다.
// 그림자·빛은 톤이 화면 기준으로 그리므로 그대로 오른쪽 아래로 떨어진다.
const turnPt = ([x, y]) => [-y, x];
const turnD = (d) => d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, x, y) => {
  const r = (n) => Math.round(n * 100) / 100;
  return `${r(-Number(y))} ${r(Number(x))}`;
});
function turnPart(p) {
  const q = { ...p };
  if (p.d) q.d = turnD(p.d);
  if (p.ear) q.ear = turnD(p.ear);
  if (p.pts) q.pts = p.pts.map(turnPt);
  if (p.dots) q.dots = p.dots.map((o) => ({ ...o, x: -o.y, y: o.x }));
  if (p.box) q.box = q.pts ? bbox(q.pts) : (({ x0, y0, x1, y1 }) => bbox([[-y0, x0], [-y1, x1]]))(p.box);
  return q;
}

/**
 * 위에서 본 빵. makeBread와 인자가 같고, 같은 seed면 같은 빵이다.
 * opts.turn: 세로로 놓은 트레이용으로 90도 돌린다.
 * @param {string} type @param {number} seed @param {number} p @param {{ collapsed?: boolean, turn?: boolean }} [opts]
 */
export function makeTopBread(type, seed, p, opts = {}) {
  const g = makeBread(type, seed, p, opts);
  const rng = mulberry32((seed ^ SALT) >>> 0);
  let parts = MAKERS[type](g, rng);
  if (opts.turn) parts = parts.map(turnPart);
  return { ...g, view: 'top', parts };
}

// 트레이 크기 (위에서 본 그림의 viewBox 기준)
export const TOP_BOX = { x: -170, y: -122, w: 340, h: 244 };
// 완성 화면: 오븐 그림(400×300)과 같은 비율의 화면 안에 트레이를 놓는다
export const SERVE_VIEW = { x: -170, y: -127.5, w: 340, h: 255 };
export const SERVE_TRAY = { x: -162, y: -114, w: 324, h: 228 };
// 세로 화면에서 들여다볼 때 세로로 놓는 트레이
export const TALL_TRAY = { x: -114, y: -162, w: 228, h: 324 };
/** 트레이 B 위에 여러 개를 늘어놓을 안쪽 영역 */
export const inner = (B, m = 26) => ({ x: B.x + m, y: B.y + m, w: B.w - 2 * m, h: B.h - 2 * m });
