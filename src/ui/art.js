// 오븐 밖에서 쓰는 빵 그림: 빵 고르기 썸네일, 진열대 줄.

import { makeBread } from '../bake/bread.js';
import { SERVE_VIEW, SERVE_TRAY, inner } from '../bake/top.js';
import { topBatch, drawBatch } from '../bake/batch.js';
import { clamp } from '../core/util.js';

let n = 0;
const uid = (p) => `${p}${(++n).toString(36)}`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// 고르기 버튼에 들어가는 다 구운 빵
const THUMB_SEED = { cookie: 11, croissant: 4, baguette: 21, boule: 8 };
export function breadThumb(theme, type) {
  const u = uid('th');
  const g = makeBread(type, THUMB_SEED[type] || 7, 1);
  return `<svg viewBox="-122 -96 244 106" aria-hidden="true"><defs>${theme.defs(u)}</defs>${theme.bread(g, u)}</svg>`;
}

// 진열대 목록 줄 앞의 작은 빵: 실제로 구운 그대로(덜 익음, 꺼짐 포함)
export function bakeIcon(theme, b) {
  const u = uid('bi');
  const g = makeBread(b.type, b.seed, bakeProgress(b), { collapsed: b.result === 'collapsed' });
  return `<svg viewBox="-122 -96 244 106" aria-hidden="true"><defs>${theme.defs(u)}</defs>${theme.bread(g, u)}</svg>`;
}

const SLOT_X = [56, 152, 250, 346];
const SCALE = { baguette: 0.4, boule: 0.46, croissant: 0.4, cookie: 0.33 };

export function bakeProgress(b) {
  return clamp(b.bakedMs / b.plannedMs);
}

// 기록을 4개씩 선반에 올린다
export function shelfRows(theme, bakes, labelOf) {
  const rows = [];
  for (let i = 0; i < bakes.length; i += 4) rows.push(bakes.slice(i, i + 4));
  return rows.map((row) => {
    const u = uid('sh');
    const breads = row.map((b, i) => {
      const g = makeBread(b.type, b.seed, bakeProgress(b), { collapsed: b.result === 'collapsed' });
      return `<g class="shelf-bread" data-open="${b.id}" transform="translate(${SLOT_X[i]} 80) scale(${SCALE[b.type] || 0.4})"><title>${esc(labelOf(b))}</title>${theme.bread(g, u)}</g>`;
    }).join('');
    return `<svg viewBox="0 26 400 66" role="img"><defs>${theme.defs(u)}</defs>${theme.plank(u)}${breads}</svg>`;
  }).join('');
}

// 빵 카드 맨 위: 트레이에 담긴 빵을 위에서 본 그림 (구운 그대로)
export function bakeTray(theme, b) {
  const u = uid('bt');
  const breads = drawBatch(theme, topBatch({ type: b.type, seed: b.seed, n: b.count || 1, p: bakeProgress(b), collapsed: b.result === 'collapsed' }, inner(SERVE_TRAY)), u);
  const V = SERVE_VIEW;
  return `<svg viewBox="${V.x} ${V.y} ${V.w} ${V.h}" aria-hidden="true"><defs>${theme.defs(u)}</defs>${theme.tray(u, SERVE_TRAY)}${breads}${theme.light(u, SERVE_TRAY)}</svg>`;
}

export function emptyShelf(theme) {
  const u = uid('sh');
  return `<svg viewBox="0 56 400 36" aria-hidden="true"><defs>${theme.defs(u)}</defs>${theme.plank(u)}</svg>`;
}

export { esc };
