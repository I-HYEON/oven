// 나만의 베이커리: 계산대 안쪽에서 바라본 가게 한 장면.
// 위: 가게 창문과 문 (창밖 하늘은 실제 시간을 따른다), 손님은 멀리서는 실루엣, 계산대 앞에서 얼굴이 보이는 캐릭터 (render/people.js).
// 아래: 계산대와 유리 진열장, 그 안의 빵은 위에서 본 모습.
// 좌표: viewBox 0 0 400 584. 톤(modern/line)마다 같은 구도를 자기 방식으로 그린다.
// 모던 톤의 벽·창·문·계산대·진열 팬은 shop-modern.js가 그린다.

import { person, BUST_TOP } from './people.js';
import { ANIMAL_BUST_TOP } from './animals.js';
import { mulberry32, lerp, clamp } from '../core/util.js';
import { makeTopBread } from '../bake/top.js';
import { modernRoom } from './shop-modern.js';

export const SHOP_VIEW = { w: 400, h: 584 };
const H = SHOP_VIEW.h;

/**
 * 화면 가득 그릴 때의 viewBox. 핵심 구도(0 0 400 584)는 위아래 UI(top, bottom px)를 피한 자리에
 * 최대한 크게 놓고, 남는 화면만큼 장면(벽·천장·계산대)을 바깥으로 이어 그린다.
 * @param {number} w  화면 너비 (px)
 * @param {number} h  화면 높이 (px)
 * @param {number} [top]     위에 겹친 UI 높이 (px)
 * @param {number} [bottom]  아래에 겹친 UI 높이 (px)
 * @returns {{ x: number, y: number, w: number, h: number }}
 */
export function sceneView(w, h, top = 0, bottom = 0) {
  const base = { x: 0, y: 0, w: SHOP_VIEW.w, h: SHOP_VIEW.h };
  if (!(w > 0 && h > 0)) return base;
  const s = Math.min(w / SHOP_VIEW.w, Math.max(1, h - top - bottom) / SHOP_VIEW.h);
  const vw = w / s, vh = h / s;
  // 안전 영역 안에서 남는 높이는 주로 위(벽)로: 진열장이 엄지 닿는 아래쪽에 오고, 계산대 아래 빈 곳이 줄어든다
  const free = Math.max(0, vh - (top + bottom) / s - SHOP_VIEW.h);
  return { x: -(vw - SHOP_VIEW.w) / 2, y: -top / s - free * 0.7, w: vw, h: vh };
}
const CEIL = -44; // 천장 몰딩의 가장 낮은 자리. 장면이 위로 길게 이어지면 화면 위 끝 근처로 올라간다

// 구도
const WIN = { x: 26, y: 46, w: 214, h: 196, r: 10 };   // 창문
const DOOR = { x: 262, y: 58, w: 108, h: 262 };          // 문 (바닥까지)
const DOOR_GLASS = { x: 276, y: 74, w: 80, h: 120 };
const STREET_Y = WIN.y + WIN.h - 16;                      // 창밖 길바닥
const COUNTER_Y = 318;                                    // 계산대 윗면
const CASE = { x: 6, y: 340, w: 388, h: 186, r: 18 };   // 진열 자리: 네모 트레이 넷이 한 줄로 놓인다
// 종류별 네모 트레이 넷 (쿠키, 크루아상, 바게트, 캄파뉴)
const TRAY_GAP = 5;
const TRAY_W = (CASE.w - TRAY_GAP * 3) / 4;
const TRAYS = [0, 1, 2, 3].map((i) => ({ x: CASE.x + i * (TRAY_W + TRAY_GAP), y: CASE.y, w: TRAY_W, h: CASE.h }));
// 위에서 본 빵 하나의 크기 (배율 1)와 가운데
const TOP_SIZE = { cookie: [258, 87, 0], croissant: [214, 129, -17], baguette: [229, 62, 0], boule: [189, 183, 0] };

// ---------- 하늘: 시간(0~24)에 따라 ----------
/** @type {[number, string, string][]} */
const SKY = [
  [0, '#0f1630', '#1d2747'],
  [5, '#1c2342', '#4a3d5c'],
  [6.5, '#6f86b8', '#f2b07a'],
  [9, '#8fc3e6', '#d8ecf5'],
  [15, '#86bde3', '#d6ebf5'],
  [18, '#6a78b0', '#f09a62'],
  [19.5, '#2a2f55', '#6b4a6a'],
  [21, '#121935', '#232b4c'],
  [24, '#0f1630', '#1d2747'],
];
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (c) => '#' + c.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => toHex(hex(a).map((v, i) => lerp(v, hex(b)[i], t)));

export function skyAt(hour) {
  const h = ((hour % 24) + 24) % 24;
  let i = 1;
  while (SKY[i][0] < h) i++;
  const [h0, t0, b0] = SKY[i - 1], [h1, t1, b1] = SKY[i];
  const k = (h - h0) / (h1 - h0 || 1);
  const night = h < 6 || h >= 19;
  const dusk = (h >= 17.5 && h < 19) || (h >= 5.5 && h < 7);
  return { top: mix(t0, t1, k), bottom: mix(b0, b1, k), lamps: night || dusk, night, hour: h };
}

// ---------- 공통 조각 ----------
const R = (b, extra = '') => `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="${b.r ?? 0}" ${extra}/>`;

function buildings(rng) {
  // 창밖 맞은편 건물들: [x, 폭, 높이]
  const out = [];
  let x = WIN.x - 10;
  while (x < WIN.x + WIN.w + 10) {
    const w = lerp(34, 62, rng()), h = lerp(46, 104, rng());
    out.push({ x, w, h, lit: Array.from({ length: 6 }, () => rng() < 0.55) });
    x += w + lerp(2, 8, rng());
  }
  return out;
}

// 말풍선: 낱말 단위로 두 줄까지 감싼다. 글자 폭은 대략 0.9em으로 어림
// 글자 폭 어림 (em): 한중일 글자는 1, 나머지는 0.56
const em = (str) => [...str].reduce((n, c) => n + (/[\u1100-\u11ff\u3000-\u9fff\uac00-\ud7af\uff00-\uffef]/.test(c) ? 1 : 0.56), 0);
// 줄 바꾸기: 띄어쓰기에서, 띄어쓰기가 없는 말(일본어·중국어)은 글자에서. maxEm 폭을 넘지 않게
function wrap(text, maxEm) {
  const tokens = /\s/.test(text) ? text.split(/\s+/).map((w, i) => (i ? ' ' : '') + w) : [...text];
  const lines = [''];
  for (const tok of tokens) {
    const cur = lines[lines.length - 1];
    if (cur && em(cur + tok) > maxEm) lines.push(tok.trimStart());
    else lines[lines.length - 1] = cur + tok;
  }
  return lines;
}
/** 문장 나누기: 마침표·물음표·느낌표 뒤 띄어쓰기에서, 。！？ 뒤에서는 바로 끊는다. 말줄임표(… ...) 뒤에서는 끊지 않는다 */
export const sentences = (text) => text.split(/(?<=[^.…][.?!]|[?!])\s+|(?<=[。！？])(?=[^。！？」』）])/).map((x) => x.trim()).filter(Boolean);

function bubble(text, headX, headTop, modern, u, ink, k = 0) {
  const fs = 13, lh = 18, lines = wrap(text, 14.5);
  const w = Math.max(...lines.map(em)) * fs + 30;
  const h = lines.length * lh + 18;
  const x = Math.min(392 - w, headX + 30), y = Math.max(10, headTop - h - 8);
  const tx = Math.max(x + 18, headX + 14), ty = headTop + 6; // 꼬리 끝
  const body = `M${x + 12} ${y} H${x + w - 12} Q${x + w} ${y} ${x + w} ${y + 12} V${y + h - 12} Q${x + w} ${y + h} ${x + w - 12} ${y + h}`
    + ` H${tx + 18} L${tx} ${ty} L${tx + 6} ${y + h} H${x + 12} Q${x} ${y + h} ${x} ${y + h - 12} V${y + 12} Q${x} ${y} ${x + 12} ${y} Z`;
  const text_ = lines.map((l, i) => `<tspan x="${(x + w / 2).toFixed(1)}" y="${(y + 9 + lh * (i + 0.78)).toFixed(1)}">${l}</tspan>`).join('');
  return `<g class="say" data-k="${k}" ${k ? 'visibility="hidden"' : ''}>
    ${modern
      ? `<path d="${body}" fill="#f4e6d2" transform="translate(0 2)" opacity=".25" style="filter:blur(2px)"/><path d="${body}" fill="#f4e6d2"/>`
      : `<path d="${body}" fill="#fffdf8" stroke="${ink}" stroke-width="1.4" stroke-linejoin="round" filter="url(#${u}-wob)"/>`}
    <text text-anchor="middle" font-size="${fs}" font-family="var(--font-serif)" fill="${modern ? '#3a2418' : ink}">${text_}</text>
  </g>`;
}

// 메뉴판 글자 폭: 고딕 로마자는 어림(em)보다 조금 넓어 겹치지 않게 더 잡는다
const nameEm = (name) => em(name) * (/^[\x20-\x7e]+$/.test(name) ? 1.1 : 1);

// 동전 + 값. x는 동전 왼쪽 끝, y는 글자 밑선. 폭은 priceW와 맞춘다
const priceW = (n, fs) => fs * 0.9 + em(String(n)) * fs;
function priceTag(x, y, n, fs, modern, ink, fill = modern ? '#f2e3cf' : ink) {
  const r = fs * 0.36;
  return `<circle cx="${(x + r).toFixed(1)}" cy="${(y - fs * 0.35).toFixed(1)}" r="${r.toFixed(1)}" fill="${modern ? '#e0b26a' : '#f2d9a8'}" ${modern ? '' : `stroke="${ink}" stroke-width=".8"`}/>`
    + `<text x="${(x + fs * 0.9).toFixed(1)}" y="${y.toFixed(1)}" font-size="${fs.toFixed(1)}" font-family="var(--font-sans)" font-weight="600" fill="${fill}" style="font-variant-numeric:tabular-nums">${n}</text>`;
}

// 판 직후 금고 왼쪽에 떠오르는 값: "+빵값"이 먼저, 사라지면 이어서 "팁 +n" (app.css의 .gain). 빵값은 메뉴판과 견줄 수 있게 팁을 뺀 값
function gainText(right, y, gain, modern, ink) {
  const line = (cls, text, fs, fill) => `<text class="gain ${cls}" x="${right.toFixed(1)}" y="${y}" text-anchor="end" font-size="${fs}" font-weight="700" font-family="var(--font-sans)" fill="${fill}" style="font-variant-numeric:tabular-nums">${text}</text>`;
  return line('gain-base', `+${gain.amount - gain.tip}`, 16, modern ? '#ffc98a' : '#c0562a')
    + (gain.tip ? line('gain-tip', gain.tipLabel, 13, modern ? '#f2e3cf' : ink) : '');
}

// 금고: 동전 하나와 매출 숫자. 팔면 "+값 팁 n"이 떠올랐다 사라진다
function till(total, gain, modern, ink) {
  const y = COUNTER_Y + 17, x = 374;
  const coin = modern ? '#e0b26a' : '#f2d9a8';
  return `<g class="till">
    <text x="${x}" y="${y}" text-anchor="end" font-size="13" font-family="var(--font-serif)" fill="${modern ? '#f2e3cf' : ink}" style="font-variant-numeric:tabular-nums">${total.toLocaleString()}</text>
    <circle cx="${x - String(total.toLocaleString()).length * 7.6 - 12}" cy="${y - 4.5}" r="5.5" fill="${coin}" ${modern ? '' : `stroke="${ink}" stroke-width="1"`}/>
    <circle cx="${x - String(total.toLocaleString()).length * 7.6 - 12}" cy="${y - 4.5}" r="2.6" fill="none" stroke="${modern ? '#a8783e' : ink}" stroke-width=".8" opacity=".7"/>
    ${gain?.amount ? gainText(x - total.toLocaleString().length * 7.6 - 25, y, gain, modern, ink) : ''}
  </g>`;
}

// "지금은 없어요": 찾는 빵이 없을 때 손님에게 답하는 말. 계산대 띠 왼쪽의 작은 알약
function sayNo(label, modern, ink, u) {
  const w = em(label) * 13 + 34, h = 28, x = 200 - w / 2, y = CASE.y + CASE.h + 18;
  return `<g class="say-no" role="button" tabindex="-1">
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="${modern ? 'rgba(244,230,210,.12)' : '#fbf7ef'}" ${modern ? '' : `stroke="${ink}" stroke-width="1.1" filter="url(#${u}-wob)"`}/>
    <text x="200" y="${y + 18.5}" text-anchor="middle" font-size="13" font-family="var(--font-sans)" fill="${modern ? '#f2e3cf' : ink}">${label}</text>
  </g>`;
}

// 왼쪽 벽에 걸 메뉴판의 폭. MENU_MIN보다 좁으면 걸지 않는다
const MENU_MIN = 84;
const wallMenuW = (V) => Math.min(132, -V.x - 46);
/** 이 화면에서는 메뉴판이 벽에 보이는가 @param {{ x: number }} view */
export const hasWallMenu = (view) => wallMenuW(view) >= MENU_MIN;

/** 메뉴판 하나. items가 비면 (온보딩·LAB) 글자 대신 줄만 그은 장식. M은 모던 톤 조각, 선 톤이면 null */
function menuBoard(x, y, w, h, items, M, u, ink) {
  const modern = !!M, f = (n) => n.toFixed(1);
  const color = modern ? '#efe4d2' : ink, size = 12;
  const text = items.map((it, i) => {
    const ry = y + 65 + i * 22, pw = priceW(it.price, 11);
    const fs = Math.min(size, (w - 28 - pw - 5) / nameEm(it.name));
    const from = x + 14 + nameEm(it.name) * fs + 6, to = x + w - 14 - pw - 5;
    return `<text x="${f(x + 14)}" y="${f(ry)}" font-size="${f(fs)}" font-family="var(--font-sans)" fill="${color}">${it.name}</text>
      ${to - from > 6 ? `<path d="M${f(from)} ${f(ry - 3)} H${f(to)}" stroke="${color}" stroke-width="1" stroke-linecap="round" stroke-dasharray="0 4" opacity=".4"/>` : ''}
      ${priceTag(x + w - 14 - pw, ry, it.price, 11, modern, ink, color)}`;
  }).join('');
  const rows = items.length ? '' : [0, 1, 2, 3].map((i) => {
    const ry = y + 61 + i * 22, w1 = [0.42, 0.5, 0.36, 0.46][i] * (w - 28);
    return modern
      ? `<path d="M${f(x + 14)} ${ry} h${f(w1)}" stroke="#efe4d2" stroke-width="2" stroke-linecap="round" opacity=".55"/>
         <path d="M${f(x + 20 + w1)} ${ry} H${f(x + w - 30)}" stroke="#efe4d2" stroke-width="1" stroke-dasharray="1 4" opacity=".35"/>
         <circle cx="${f(x + w - 20)}" cy="${ry}" r="3" fill="none" stroke="#e6b77c" stroke-width="1.4" opacity=".7"/>`
      : `<path d="M${f(x + 14)} ${ry} h${f(w1)}" stroke-width="1.2"/><path d="M${f(x + 20 + w1)} ${ry} H${f(x + w - 30)}" stroke-width=".7" stroke-dasharray="1 4" opacity=".5"/>
         <circle cx="${f(x + w - 20)}" cy="${ry}" r="3" stroke-width="1"/>`;
  }).join('');
  // 제목은 로고와 같은 글씨체로 (선 톤은 문의 open 팻말도 같다), 어느 언어에서나 영어로 둔다. 아래 짧은 구분선은 톤마다 그린다
  const title = `<text x="${f(x + w / 2)}" y="${f(y + 31)}" text-anchor="middle" font-size="19" font-family="var(--font-serif)" font-style="italic" fill="${color}">menu</text>`;
  if (M) return `<g class="menu">${M.menu(x, y, w, h, rows)}${title}${text}</g>`;
  return `<g class="menu"><g class="decor" filter="url(#${u}-wob)" stroke="${ink}" fill="none" stroke-linecap="round">
       <rect x="${f(x)}" y="${y}" width="${f(w)}" height="${h}" rx="4" fill="#fbf7ef" stroke-width="1.6"/>
       <path d="M${f(x + w / 2 - 16)} ${y + 42} h32" stroke-width="1.1" opacity=".55"/>
       ${rows}</g>${title}${text}</g>`;
}

/** 메뉴판만 크게 볼 때의 viewBox (나무 틀과 그림자까지) */
export const MENU_VIEW = '-10 -10 164 172';
/** 메뉴판만 따로 그린다 @param {any} theme @param {string} u @param {{ name: string, price: number }[]} items */
export function menuMarkup(theme, u, items) {
  const V = { x: 0, y: 0, w: SHOP_VIEW.w, h: H };
  const M = theme.id !== 'modern' ? null
    : modernRoom({ u, V, VR: V.w, VB: V.h, CY: CEIL, cordTop: 0, CEIL, WIN, DOOR, DOOR_GLASS, COUNTER_Y, R, outside: () => '', open: true });
  return `<defs>${theme.defs(u)}${M ? M.defs : ''}</defs>${menuBoard(0, 0, 144, 150, items, M, u, M ? '#e9d9c8' : '#2b2521')}`;
}

/**
 * 가게 장면.
 * @param {any} theme  modern | line 톤 객체 (defs, bread 사용)
 * @param {string} u   이 SVG 안에서 쓸 고유 id 앞부분
 * @param {{ hour: number, open: boolean,
 *   trays?: { type: string, name?: string, price?: number, piles: { key: string, type: string, stale: boolean, n: number, label?: string, breads: { type: string, seed: number, p: number, collapsed?: boolean }[] }[] }[],
 *   who?: { seed: number, hat?: number, hair?: string, skin?: string, outfit?: 'uniform', elder?: 'f'|'m', animal?: 'dog'|'cat', size?: number }, line?: string, till?: number, gain?: { amount: number, tip: number, tipLabel: string } | null, noLabel?: string,
 *   view?: { x: number, y: number, w: number, h: number } }} o   view: 그릴 범위 (sceneView). 없으면 핵심 구도만
 */
export function shopMarkup(theme, u, o) {
  const V = o.view ?? { x: 0, y: 0, w: SHOP_VIEW.w, h: H };
  const VR = V.x + V.w, VB = V.y + V.h;
  const sky = skyAt(o.hour);
  const modern = theme.id === 'modern';
  const who = o.who ?? { seed: 1 }, size = who.size ?? 1;
  const rng = mulberry32(7);
  const bld = buildings(rng);
  const ink = modern ? '#e9d9c8' : '#2b2521';

  // 창밖: 하늘 → 건물 → 가로등 → 길
  const outside = (clip) => `
    <g clip-path="url(#${u}-s${clip})">
      <rect x="0" y="0" width="400" height="${COUNTER_Y}" fill="url(#${u}-ssky)"/>
      ${!sky.night ? '' : `<g fill="#fff" opacity=".7">${[[60, 70], [120, 58], [190, 82], [300, 90], [340, 66], [90, 100]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".9"/>`).join('')}</g>`}
      <g fill="${modern ? mix(sky.bottom, '#0b0807', 0.72) : mix(sky.bottom, '#f6f0e5', 0.35)}" ${modern ? '' : `stroke="${ink}" stroke-width="1" filter="url(#${u}-wob)"`}>
        ${bld.map((b) => `<rect x="${b.x.toFixed(1)}" y="${(STREET_Y - b.h).toFixed(1)}" width="${b.w.toFixed(1)}" height="${(b.h + 40).toFixed(1)}"/>`).join('')}
      </g>
      ${bld.map((b) => b.lit.map((on, i) => {
        const cx = b.x + 8 + (i % 2) * (b.w - 22), cy = STREET_Y - b.h + 12 + Math.floor(i / 2) * 22;
        if (cy > STREET_Y - 10) return '';
        const lit = sky.lamps && on;
        return modern
          ? `<rect x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" width="7" height="9" fill="${lit ? '#ffc97a' : mix(sky.bottom, '#000000', 0.55)}" opacity="${lit ? 0.9 : 0.5}"/>`
          : `<rect x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" width="7" height="9" fill="${lit ? '#f2b45c' : 'none'}" stroke="${ink}" stroke-width=".7" opacity=".8"/>`;
      }).join('')).join('')}
      <rect x="0" y="${STREET_Y}" width="400" height="60" fill="${modern ? mix(sky.bottom, '#090605', 0.8) : mix(sky.bottom, '#f6f0e5', 0.55)}"/>
      ${modern ? '' : `<path d="M0 ${STREET_Y} H400" stroke="${ink}" stroke-width="1.1" filter="url(#${u}-wob)"/>`}
      <!-- 가로등 -->
      <g ${modern ? '' : `filter="url(#${u}-wob)"`}>
        <path d="M206 ${STREET_Y} V${WIN.y + 34} q0 -10 -12 -10" fill="none" stroke="${modern ? '#0b0807' : ink}" stroke-width="2.4"/>
        <circle cx="192" cy="${WIN.y + 28}" r="4.5" fill="${sky.lamps ? '#ffd08a' : (modern ? '#2a1f19' : '#f6f0e5')}" ${modern ? '' : `stroke="${ink}" stroke-width="1"`}/>
      </g>
      ${sky.lamps ? `<circle cx="192" cy="${WIN.y + 30}" r="${modern ? 34 : 26}" fill="url(#${u}-slamp)"/>` : ''}
      <!-- 지나가는 손님 (창밖) -->
      <g class="cust cust-street"><g transform="translate(0 ${STREET_Y + 1}) scale(${0.3 * size})">${person(modern, who, 'walk', u, { sil: 'flat' })}</g></g>
    </g>`;

  const f = (n) => n.toFixed(1);
  // 장면이 위로 이어지면: 천장과 몰딩 (상단 바 바로 아래쯤)
  const CY = Math.min(CEIL, V.y + 64);
  // 모던 톤: 장면 조각(벽·천장·창틀·문·계산대·진열 팬…)을 shop-modern.js에서 가져온다
  const M = modern
    ? modernRoom({ u, V, VR, VB, CY, cordTop: V.y < CEIL ? CY + 7 : V.y, CEIL, WIN, DOOR, DOOR_GLASS, COUNTER_Y, R, outside, open: o.open })
    : null;
  const ceiling = M ? M.ceiling : V.y >= CEIL ? '' : `<g filter="url(#${u}-wob)" stroke="${ink}" fill="none" stroke-linecap="round">
        <path d="M${f(V.x - 4)} ${f(CY)} H${f(VR + 4)}" stroke-width="1.5"/><path d="M${f(V.x - 4)} ${f(CY + 6)} H${f(VR + 4)}" stroke-width=".8" opacity=".5"/></g>`;

  // 메뉴판: 빵 값은 여기에서만 보여 준다. 왼쪽 벽이 넓을 때만 걸리고, 좁으면 버튼으로 크게 본다 (ui/menu-board.js)
  const menuW = wallMenuW(V);
  const menu = menuW < MENU_MIN ? '' : menuBoard(-24 - menuW, 64, menuW, 150, (o.trays ?? []).filter((tr) => tr.name), M, u, ink);
  const shelfW = Math.min(150, VR - 446);
  const shelf = shelfW < 90 ? '' : (() => {
    const x = 424, y = 176;
    const jar = (jx, jh, fill) => `<rect x="${f(jx)}" y="${y - jh}" width="22" height="${jh}" rx="5" fill="#fbf7ef"/>
         <path d="M${f(jx + 3)} ${f(y - jh * 0.55)} h16" stroke-width=".8" opacity=".6"/>
         <rect x="${f(jx - 1)}" y="${y - jh - 4}" width="24" height="5" rx="2" fill="#f2d9a8"/>`;
    const pot = (px) => `<path d="M${f(px)} ${y} l3 -16 h18 l3 16 Z" fill="#f2e3c8"/>
         <ellipse cx="${f(px + 8)}" cy="${y - 24}" rx="7" ry="10" transform="rotate(-24 ${f(px + 8)} ${y - 24})"/><ellipse cx="${f(px + 17)}" cy="${y - 26}" rx="6" ry="11" transform="rotate(20 ${f(px + 17)} ${y - 26})"/>`;
    if (M) return M.shelf(x, y, shelfW);
    const items = jar(x + 10, 34, '#c98a4a') + jar(x + 40, 26, '#e8d6b0') + (shelfW > 118 ? pot(x + shelfW - 34) : '');
    return `<g class="decor" filter="url(#${u}-wob)" stroke="${ink}" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.2">${items}
         <path d="M${x} ${y} H${f(x + shelfW)} M${x} ${y + 6} H${f(x + shelfW)}" stroke-width="1.5"/>
         <path d="M${x + 14} ${y + 6} v12 l10 -12 M${f(x + shelfW - 14)} ${y + 6} v12 l-10 -12"/></g>`;
  })();

  // 장면이 아래로 이어지면: 계산대 안쪽 선반에 종이봉투와 빵 상자
  const SY = CASE.y + CASE.h + 72; // 선반 윗면 (물건 꼭대기가 진열장 아래에 오게)
  const under = VB < SY + 14 ? '' : (() => {
    const bag = (x, w, h) => modern
      ? `<path d="M${x} ${SY} V${SY - h + 8} l4 -8 H${x + w - 4} l4 8 V${SY} Z" fill="#9c7046"/>
         <path d="M${x} ${SY - h + 8} H${x + w}" stroke="#6e4c2e" stroke-width="1.2"/>
         <path d="M${x + w * 0.62} ${SY - h + 8} V${SY}" stroke="#000" stroke-opacity=".12" stroke-width="${f(w * 0.38)}"/>`
      : `<path d="M${x} ${SY} V${SY - h + 8} l4 -8 H${x + w - 4} l4 8 V${SY} Z" fill="#f2e3c8"/><path d="M${x} ${SY - h + 8} H${x + w}" stroke-width=".9"/>`;
    const box = (x, y, w, h) => modern
      ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="#d9c8ad"/><rect x="${x}" y="${y}" width="${w}" height="4" fill="#bfa98a"/>
         <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="#000" opacity=".28"/>`
      : `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="#fbf7ef"/><path d="M${x} ${y + 4} H${x + w}" stroke-width=".8"/>`;
    const items = bag(24, 30, 46) + bag(50, 26, 40) + bag(72, 30, 48)
      + box(298, SY - 22, 76, 22) + box(304, SY - 40, 64, 18) + box(310, SY - 56, 52, 16);
    if (M) return M.under(SY, items);
    return `<g class="decor" filter="url(#${u}-wob)" stroke="${ink}" fill="none" stroke-linejoin="round" stroke-width="1.2">${items}
         <path d="M${f(V.x - 4)} ${SY} H${f(VR + 4)} M${f(V.x - 4)} ${SY + 5} H${f(VR + 4)}" stroke-width="1.4"/></g>`;
  })();

  // 가장자리를 어둡게 (불빛 톤, 장면이 핵심 구도보다 넓을 때만): 가운데로 눈이 가게
  const vigR = Math.hypot(Math.max(200 - V.x, VR - 200), Math.max(292 - V.y, VB - 292));
  const vignette = !modern || vigR < 440 ? '' : `<rect x="${f(V.x)}" y="${f(V.y)}" width="${f(V.w)}" height="${f(V.h)}" fill="url(#${u}-svig)" pointer-events="none"/>`;

  // 가게 안쪽 벽과 천장 조명
  const wall = M ? M.wall : `<rect x="${f(V.x)}" y="${f(V.y)}" width="${f(V.w)}" height="${f(V.h)}" fill="#f6f0e5"/>
       <rect x="${f(V.x)}" y="${f(V.y)}" width="${f(V.w)}" height="${f(COUNTER_Y - V.y)}" fill="url(#${u}-sroom)" filter="url(#${u}-wash)" opacity=".55"/>`;

  const frame = M ? M.frame : `<g filter="url(#${u}-wob)" fill="none" stroke="${ink}" stroke-linecap="round" stroke-linejoin="round">
        ${R(WIN, 'stroke-width="1.8"')}${R({ x: WIN.x - 5, y: WIN.y - 5, w: WIN.w + 10, h: WIN.h + 10, r: 13 }, 'stroke-width=".9" opacity=".5"')}
        <path d="M${WIN.x + WIN.w / 2} ${WIN.y} V${WIN.y + WIN.h} M${WIN.x} ${WIN.y + 78} H${WIN.x + WIN.w}" stroke-width="1.3"/>
        <path d="M${WIN.x - 8} ${WIN.y + WIN.h + 6} H${WIN.x + WIN.w + 8}" stroke-width="1.6"/>
        <path d="M${WIN.x + 18} ${WIN.y + 14} l26 0 M${WIN.x + 18} ${WIN.y + 20} l16 0" stroke-width=".8" opacity=".5"/>
      </g>`;

  // 문: 유리창 + 손잡이 + 팻말 + 종
  const sign = o.open ? (modern ? 'OPEN' : 'open') : (modern ? 'BAKING' : 'baking…');
  const door = M ? M.door : `${outside('dg')}
       <g filter="url(#${u}-wob)" fill="none" stroke="${ink}" stroke-linecap="round">
        <path d="M${DOOR.x} ${DOOR.y + DOOR.h} V${DOOR.y + 6} q0 -6 6 -6 H${DOOR.x + DOOR.w - 6} q6 0 6 6 V${DOOR.y + DOOR.h}" stroke-width="1.7"/>
        <rect x="${DOOR_GLASS.x}" y="${DOOR_GLASS.y}" width="${DOOR_GLASS.w}" height="${DOOR_GLASS.h}" rx="4" stroke-width="1.3"/>
        <rect x="${DOOR.x + 14}" y="${DOOR_GLASS.y + DOOR_GLASS.h + 20}" width="${DOOR.w - 28}" height="80" rx="4" stroke-width="1" opacity=".7"/>
        <circle cx="${DOOR.x + 16}" cy="${DOOR.y + 150}" r="3.2" stroke-width="1.3"/>
        <g class="sign"><path d="M${DOOR.x + 34} ${DOOR_GLASS.y + 22} L${DOOR.x + 54} ${DOOR_GLASS.y + 6} L${DOOR.x + 74} ${DOOR_GLASS.y + 22}" stroke-width=".8"/>
          <rect x="${DOOR.x + 24}" y="${DOOR_GLASS.y + 22}" width="60" height="22" rx="4" fill="#fbf7ef" stroke-width="1.1"/></g>
       </g>
       <text x="${DOOR.x + 54}" y="${DOOR_GLASS.y + 38}" text-anchor="middle" font-size="13" font-style="italic" fill="${o.open ? ink : '#c0562a'}" font-family="var(--font-serif)">${sign}</text>`;

  // 종 (손님이 들어오면 흔들린다)
  const bell = `<g class="bell" style="transform-origin:${DOOR.x + 54}px ${DOOR.y - 8}px">
      <path d="M${DOOR.x + 54} ${DOOR.y - 10} V${DOOR.y - 2}" stroke="${M ? M.brassLo : ink}" stroke-width="1"/>
      <path d="M${DOOR.x + 46} ${DOOR.y + 10} q0 -12 8 -12 q8 0 8 12 Z" fill="${M ? M.bellColor : '#f2d9a8'}" ${modern ? '' : `stroke="${ink}" stroke-width="1"`}/>
      <circle cx="${DOOR.x + 54}" cy="${DOOR.y + 11.5}" r="1.8" fill="${M ? M.bellClapper : ink}"/>
      ${M ? `<path d="M${DOOR.x + 50} ${DOOR.y + 7} q0 -6 3 -7.5" fill="none" stroke="#fff6dc" stroke-width="1" stroke-linecap="round" opacity=".7"/>` : ''}
    </g>`;

  // 계산대 앞에 선 손님 (계산대 뒤로 아랫몸이 가려진다)
  const atCounter = `<g class="cust cust-counter" transform="translate(150 ${COUNTER_Y + 8}) scale(${size})">
      ${person(modern, who, 'bust', u)}
    </g>`;
  // 문을 열고 막 들어선 손님: 문이 안쪽으로 열리고, 빛을 등지고 문간에 선 실루엣 (계산대보다 멀어서 작다)
  const DW = { x: DOOR.x, y: DOOR.y, w: DOOR.w, h: DOOR.h, r: 5 };
  const leaf = `M${DOOR.x} ${DOOR.y - 2} L${DOOR.x + 30} ${DOOR.y + 14} L${DOOR.x + 30} ${DOOR.y + DOOR.h - 6} L${DOOR.x} ${DOOR.y + DOOR.h}`;
  const atDoorway = `<g class="cust cust-in">
      ${outside('dw')}
      <rect x="${DOOR.x}" y="${DOOR.y}" width="${DOOR.w}" height="${DOOR.h}" fill="${modern ? '#000' : '#f6f0e5'}" opacity="${modern ? 0.12 : 0.25}"/>
      <g transform="translate(${DOOR.x + 60} ${DOOR.y + DOOR.h - 3}) scale(${0.98 * size})">
        ${person(modern, who, 'stand', u, { sil: modern ? 'rim' : 'flat' })}
      </g>
      ${M
        ? `<path d="${leaf} Z" fill="${M.doorLeaf}"/><path d="${leaf} Z" fill="#000" opacity=".25"/><path d="M${DOOR.x + 30} ${DOOR.y + 14} V${DOOR.y + DOOR.h - 6}" stroke="${M.doorLeafHi}" stroke-width="1.2" opacity=".6"/>`
        : `<path d="${leaf} Z" fill="#fbf7ef" stroke="${ink}" stroke-width="1.5" stroke-linejoin="round" filter="url(#${u}-wob)"/>`}
    </g>`;
  // 문 유리 너머로 들어오는 손님 (실루엣)
  const atDoor = `<g clip-path="url(#${u}-sdg)"><g class="cust cust-door" transform="translate(${DOOR.x + 54} ${DOOR_GLASS.y + DOOR_GLASS.h + 30}) scale(${0.62 * size})">
      ${person(modern, who, 'bust', u, { key: 'door', sil: 'flat' })}</g></g>`;

  // 계산대와 진열대. 상판은 COUNTER_Y 아래로만 얇게 그린다 (위로 올라오면 손님 윗몸을 가로지른다)
  const counter = M ? M.counter : `<rect x="${f(V.x)}" y="${COUNTER_Y}" width="${f(V.w)}" height="${f(VB - COUNTER_Y)}" fill="#efe6d6"/>
       <g filter="url(#${u}-wob)" stroke="${ink}" fill="none" stroke-linecap="round">
        <path d="M${f(V.x - 4)} ${COUNTER_Y} H${f(VR + 4)} M${f(V.x - 4)} ${COUNTER_Y + 5.5} H${f(VR + 4)}" stroke-width="1.6"/>
        <path d="M30 ${COUNTER_Y + 2.6} h60 M150 ${COUNTER_Y + 3} h90 M300 ${COUNTER_Y + 2.6} h50" stroke-width=".6" opacity=".45"/>
       </g>`;

  // 네모 트레이(선: 나무, 모던: 오븐 철판과 유산지)와 무더기. 트레이 안에서 무더기는 위아래로, 같은 빵은 두세 개만 겹쳐 그리고 "×n"
  const tray = (T, ti, oil) => M ? M.tray(T, ti, oil) : `<g filter="url(#${u}-wob)" fill="none" stroke="${ink}" stroke-linecap="round">
        <rect x="${T.x}" y="${T.y}" width="${T.w}" height="${T.h}" rx="9" fill="#f2e3c8" stroke-width="1.5"/>
        <rect x="${T.x + 5}" y="${T.y + 5}" width="${T.w - 10}" height="${T.h - 10}" rx="6" stroke-width=".8" opacity=".55"/>
        <path d="M${T.x + 16} ${T.y + 12} V${T.y + T.h - 30} M${T.x + T.w - 18} ${T.y + 30} V${T.y + T.h - 12}" stroke-width=".6" opacity=".3"/>
       </g>`;
  const badge = (x, y, n) => {
    const w = String(n).length * 7 + 16;
    return `<g class="pile-n" pointer-events="none">
      <rect x="${(x - w / 2).toFixed(1)}" y="${(y - 9).toFixed(1)}" width="${w}" height="17" rx="8.5" fill="${modern ? 'rgba(20,12,8,.78)' : '#fffdf8'}" ${modern ? '' : `stroke="${ink}" stroke-width=".9"`}/>
      <text x="${x.toFixed(1)}" y="${(y + 3.6).toFixed(1)}" text-anchor="middle" font-size="10.5" font-family="var(--font-sans)" font-weight="600" fill="${modern ? '#f2e3cf' : ink}" style="font-variant-numeric:tabular-nums">×${n}</text>
    </g>`;
  };
  const slots = (o.trays ?? []).map((tr, ti) => {
    const T = TRAYS[ti];
    const np = Math.max(1, Math.min(4, tr.piles.length));
    const cellH = (T.h - 12) / np, cx = T.x + T.w / 2;
    const piles = tr.piles.slice(0, 4).map((p, pi) => {
      const [uw, uh, oy] = TOP_SIZE[p.type] ?? [200, 120, 0];
      const s0 = Math.min((T.w - 14) / uw, (cellH - 10) / uh, 0.5) * 0.94;
      const cy = T.y + 6 + cellH * (pi + 0.5);
      // 위에 보이는 두세 개 (마지막이 맨 앞). 쿠키는 한 판에 여러 알이라 둘까지만
      const show = p.breads.slice(p.type === 'cookie' ? -2 : -3);
      const stack = show.map((b, i) => {
        const k = show.length - 1 - i; // 뒤에 있을수록 살짝 비켜서 기울어진다
        const g = makeTopBread(b.type, b.seed, b.p, { collapsed: b.collapsed });
        return `<g transform="translate(${(k * 4).toFixed(1)} ${(-k * 3.5).toFixed(1)}) rotate(${k * 9 - 3}) scale(${s0.toFixed(3)}) translate(0 ${-oy})">${theme.bread(g, u + 'b')}</g>`;
      }).join('');
      return `<g class="case-pile${p.stale ? ' stale' : ''}" data-key="${p.key}" role="button" tabindex="-1" aria-label="${p.label ?? ''}" transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)})">
          <rect x="${(-T.w / 2 + 4).toFixed(1)}" y="${(-cellH / 2).toFixed(1)}" width="${T.w - 8}" height="${cellH.toFixed(1)}" fill="transparent"/>${stack}
        </g>${p.n > 1 ? badge(T.x + T.w - 18, cy + Math.min(cellH / 2 - 10, uh * s0 / 2 + 4), p.n) : ''}`;
    }).join('');
    return `<g class="case-tray" data-type="${tr.type}">${tray(T, ti, tr.piles.slice(0, 4).map((_, pi) => T.y + 6 + cellH * (pi + 0.5)))}${piles}</g>`;
  }).join('');

  const glass = slots;

  // 손님의 말: 머리 옆 말풍선 (꼬리는 머리 쪽으로)
  // 문장이 여럿이면 말풍선도 여럿: 같은 자리에 차례로 하나씩 (typeOut이 넘긴다)
  const say = o.line ? sentences(o.line).map((t, i) => bubble(t, 150, COUNTER_Y + 8 + (who.animal ? ANIMAL_BUST_TOP : BUST_TOP) * size, modern, u, ink, i)).join('') : '';

  // 천장 조명. 줄은 천장(또는 화면 위 끝)에서 내려온다
  const cordTop = V.y < CEIL ? CY + 7 : V.y;
  const lamp = M ? M.lamp : `<g filter="url(#${u}-wob)" stroke="${ink}" fill="none"><path d="M200 ${f(cordTop)} V16" stroke-width="1"/><path d="M186 26 q14 -14 28 0 Z" fill="#f2d9a8" stroke-width="1.2"/></g>`;

  return `
    <defs>${theme.defs(u)}${theme.defs(u + 'b')}${M ? M.defs : ''}
      <linearGradient id="${u}-ssky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${modern ? mix(sky.top, '#0b0807', 0.35) : mix(sky.top, '#f6f0e5', 0.6)}"/>
        <stop offset="${(STREET_Y / COUNTER_Y).toFixed(2)}" stop-color="${modern ? mix(sky.bottom, '#0b0807', 0.3) : mix(sky.bottom, '#f6f0e5', 0.6)}"/>
      </linearGradient>
      <radialGradient id="${u}-slamp"><stop offset="0" stop-color="#ffd08a" stop-opacity=".55"/><stop offset="1" stop-color="#ffd08a" stop-opacity="0"/></radialGradient>
      <radialGradient id="${u}-sroom" gradientUnits="userSpaceOnUse" cx="200" cy="0" r="360" gradientTransform="translate(200 0) scale(1 .8) translate(-200 0)"><stop offset="0" stop-color="#f2c79a"/><stop offset="1" stop-color="#f6f0e5"/></radialGradient>
      <radialGradient id="${u}-svig" gradientUnits="userSpaceOnUse" cx="200" cy="292" r="${f(vigR)}">
        <stop offset="${Math.min(0.9, 380 / vigR).toFixed(3)}" stop-color="#0b0705" stop-opacity="0"/><stop offset="1" stop-color="#0b0705" stop-opacity=".6"/></radialGradient>
      <clipPath id="${u}-swin">${R(WIN)}</clipPath>
      <clipPath id="${u}-sdw">${R(DW)}</clipPath>
      <clipPath id="${u}-sdg">${R({ ...DOOR_GLASS, r: 4 })}</clipPath>
    </defs>
    ${wall}
    ${ceiling}
    ${menu}
    ${shelf}
    ${M ? M.frameUnder : ''}
    ${outside('win')}
    ${frame}
    ${door}
    ${atDoor}
    ${atDoorway}
    ${bell}
    ${lamp}
    ${atCounter}
    ${counter}
    ${under}
    ${glass}
    ${vignette}
    ${o.till == null ? '' : till(o.till, o.gain, modern, ink)}
    ${o.noLabel ? sayNo(o.noLabel, modern, ink, u) : ''}
    ${say}`;
}

/**
 * 말풍선 글자를 한 글자씩 찍는다 (말풍선 크기는 처음부터 다 잡혀 있다).
 * 문장이 여럿이면 하나를 다 찍고 잠시 뒤 다음 말풍선으로 바꿔 띄운다.
 * 장면이 다시 그려져 말풍선이 바뀌면 알아서 멈춘다.
 * @param {Element} root  가게 SVG
 * @param {number} [delay] 시작까지 기다릴 ms (말풍선이 나타나는 시간)
 * @param {(ch: string, progress: number, text: string) => void} [onChar]  글자를 찍을 때마다 (손님 목소리).
 *   progress는 그 말풍선에서 몇 번째 글자인지 (0~1), text는 말풍선 전체 문장. 움직임 줄이기면 말풍선마다 첫 글자로 한 번만
 * @returns {Promise<void>} 마지막 말풍선까지 다 찍으면
 */
export function typeOut(root, delay = 0, onChar) {
  const bubbles = [...root.querySelectorAll('.say')];
  if (!bubbles.length) return Promise.resolve();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = (ms) => new Promise((r) => setTimeout(r, reduce ? Math.min(ms, 900) : ms));
  const alive = () => bubbles[0].isConnected;
  const spansOf = (b) => [...b.querySelectorAll('tspan')];
  const full = bubbles.map((b) => spansOf(b).map((t) => t.textContent ?? ''));
  bubbles.forEach((b) => spansOf(b).forEach((t) => { t.textContent = ''; }));

  async function type(b, k) {
    const spans = spansOf(b);
    const text = full[k].join(' '), total = Math.max(1, [...full[k].join('')].length);
    if (reduce) {
      spans.forEach((t, i) => { t.textContent = full[k][i]; });
      const first = [...text].find((ch) => ch.trim());
      if (first) onChar?.(first, 0, text);
      return;
    }
    let done = 0;
    for (let i = 0; i < spans.length; i++) {
      const chars = [...full[k][i]];
      for (let n = 1; n <= chars.length; n++) {
        if (!alive()) return;
        spans[i].textContent = chars.slice(0, n).join('');
        onChar?.(chars[n - 1], done++ / total, text);
        await wait(/[,…]/.test(chars[n - 1]) ? 160 : 42); // 쉼표·말줄임표에서는 잠깐 쉰다
      }
    }
  }
  return (async () => {
    await wait(delay);
    for (let k = 0; k < bubbles.length && alive(); k++) {
      if (k) {
        await wait(650);                             // 앞 문장을 읽을 틈
        if (!alive()) return;
        bubbles[k - 1].setAttribute('visibility', 'hidden');
        bubbles[k].setAttribute('visibility', 'visible');
        bubbles[k].classList.add('next');
        await wait(120);
      }
      await type(bubbles[k], k);
    }
  })();
}
