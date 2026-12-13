// 한 판에 여러 개: 트레이 하나에 같은 반죽 n개를 늘어놓는다.
// 빵 하나하나는 시드만 다르고(모양이 조금씩 다름) 굽기 정도는 같다. n = 1이면 지금까지와 똑같은 그림.

import { mulberry32, range } from '../core/util.js';
import { makeBread } from './bread.js';
import { makeTopBread } from './top.js';

/** 종류마다 한 판에 올릴 수 있는 최대 개수 */
export const MAX_COUNT = { cookie: 12, croissant: 8, baguette: 5, boule: 4 };
/** 반죽값: 첫 반죽은 공짜, 더 올리는 반죽 하나에 굽는 시간(분)의 이만큼 */
export const DOUGH_RATE = 0.4;

/** @param {string} type */
export const maxCount = (type) => MAX_COUNT[type] ?? 1;

/** 더 올리는 반죽 하나의 값 @param {number} minutes */
export const doughPrice = (minutes) => Math.max(1, Math.ceil(minutes * DOUGH_RATE));

/** n개 굽는 데 드는 값 (첫 개는 공짜) */
export const batchCost = (minutes, n) => Math.max(0, n - 1) * doughPrice(minutes);

/** 금고와 최대 개수 안에서 올릴 수 있는 개수 */
export function affordable(type, minutes, till, want) {
  const byMoney = 1 + Math.floor(Math.max(0, till) / doughPrice(minutes));
  return Math.max(1, Math.min(want, maxCount(type), byMoney));
}

/** i번째 빵의 시드. 0번은 원래 시드 그대로 */
export const unitSeed = (seed, i) => (i === 0 ? seed : ((seed + i * 104729) % 2147483647 + 2147483647) % 2147483647);

function boxOf(g) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of g.parts) {
    if (!p.box) continue;
    x0 = Math.min(x0, p.box.x0); y0 = Math.min(y0, p.box.y0);
    x1 = Math.max(x1, p.box.x1); y1 = Math.max(y1, p.box.y1);
  }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
}

// 칸 수: 빵이 가장 크게 들어가는 열×행
function grid(n, uw, uh, W, H, gap) {
  let best = { cols: 1, rows: n, s: 0 };
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    const s = Math.min(W / (cols * uw * (1 + gap)), H / (rows * uh * (1 + gap)));
    if (s > best.s) best = { cols, rows, s };
  }
  return best;
}

/**
 * @typedef {{ g: any, tf: string }} Placed  그릴 빵과 놓는 변환 (빈 문자열 = 그대로)
 */

/**
 * 위에서 본 한 판. box: 빵을 놓을 트레이 안쪽 (트레이 가장자리에서 조금 들인 영역)
 * @param {{ type: string, seed: number, n?: number, p: number, collapsed?: boolean, turn?: boolean }} o
 * @param {{ x: number, y: number, w: number, h: number }} box
 * @returns {Placed[]}
 */
export function topBatch(o, box) {
  const n = Math.max(1, o.n || 1);
  const opts = { collapsed: o.collapsed, turn: o.turn };
  if (n === 1) return [{ g: makeTopBread(o.type, o.seed, o.p, opts), tf: '' }];
  const gs = Array.from({ length: n }, (_, i) => makeTopBread(o.type, unitSeed(o.seed, i), o.p, opts));
  const boxes = gs.map(boxOf);
  const uw = Math.max(...boxes.map((b) => b.w)), uh = Math.max(...boxes.map((b) => b.h));
  const { cols, rows, s: fit } = grid(n, uw, uh, box.w, box.h, 0.1);
  const s = Math.min(1, fit);
  const cw = box.w / cols, ch = box.h / rows;
  const rng = mulberry32((o.seed ^ 0x51ed) >>> 0);
  return gs.map((g, i) => {
    const r = Math.floor(i / cols), inRow = r === rows - 1 ? n - cols * (rows - 1) : cols;
    const c = i % cols;
    const x = box.x + box.w / 2 + (c - (inRow - 1) / 2) * cw + range(rng, -0.04, 0.04) * cw;
    const y = box.y + (r + 0.5) * ch + range(rng, -0.04, 0.04) * ch;
    const rot = range(rng, -5, 5), b = boxes[i];
    return { g, tf: `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot.toFixed(1)}) scale(${s.toFixed(3)}) translate(${(-b.cx).toFixed(1)} ${(-b.cy).toFixed(1)})` };
  });
}

// 오븐 창으로 본 앞모습: 위에서 본 배치의 행을 앞뒤 줄로. 뒷줄은 조금 위, 조금 작게, 반 칸 비껴서
const FRONT_W = 262; // 오븐 창 안에서 빵이 놓일 폭

/**
 * @param {{ type: string, seed: number, n?: number, p: number, collapsed?: boolean }} o
 * @returns {Placed[]}  뒷줄부터 (그리는 순서)
 */
export function frontBatch(o) {
  const n = Math.max(1, o.n || 1);
  const opts = { collapsed: o.collapsed };
  if (n === 1) return [{ g: makeBread(o.type, o.seed, o.p, opts), tf: '' }];
  const gs = Array.from({ length: n }, (_, i) => makeBread(o.type, unitSeed(o.seed, i), o.p, opts));
  const boxes = gs.map(boxOf);
  const uw = Math.max(...boxes.map((b) => b.w));
  // 줄 수는 위에서 본 배치(가로로 놓인 트레이)를 따른다. 줄 안의 개수가 많을수록 작아진다
  const top = gs.map((g, i) => makeTopBread(o.type, unitSeed(o.seed, i), o.p, opts)).map(boxOf);
  const tw = Math.max(...top.map((b) => b.w)), th = Math.max(...top.map((b) => b.h));
  const { cols, rows } = grid(n, tw, th, 300, 210, 0.1);
  // 앞뒤 줄은 서로 반대쪽으로 조금씩 비껴 놓는다 (뒷줄이 앞줄 사이로 보이게). 비낀 만큼 폭을 남겨 창 밖으로 나가지 않게
  const sway = rows > 1 ? (cols > 1 ? 0.25 * FRONT_W / cols : 26) : 0;
  const W = FRONT_W - sway;
  const s = Math.min(1, W / (cols * uw * 1.04));
  const cw = W / cols;
  const rng = mulberry32((o.seed ^ 0x7a11) >>> 0);
  /** @type {Placed[]} */
  const out = [];
  for (let r = rows - 1; r >= 0; r--) { // r = 0이 맨 앞줄
    const inRow = r === rows - 1 ? n - cols * (rows - 1) : cols;
    const depth = r / Math.max(1, rows - 1);
    const sr = s * (1 - 0.14 * depth);
    const y = -r * Math.min(16, 46 / rows);
    const shift = (r % 2 ? 0.5 : -0.5) * sway;
    for (let c = 0; c < inRow; c++) {
      const i = r * cols + c, b = boxes[i];
      const x = (c - (inRow - 1) / 2) * cw + shift + range(rng, -0.02, 0.02) * cw;
      out.push({ g: gs[i], tf: `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${sr.toFixed(3)}) translate(${(-b.cx).toFixed(1)} 0)` });
    }
  }
  return out;
}

/** 놓인 빵들을 톤으로 그린다 */
export function drawBatch(theme, items, u) {
  return items.map((it) => (it.tf ? `<g transform="${it.tf}">${theme.bread(it.g, u)}</g>` : theme.bread(it.g, u))).join('');
}
