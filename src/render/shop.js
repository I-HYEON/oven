// 나만의 베이커리: 계산대 안쪽에서 바라본 가게 한 장면.
// 위: 가게 창문과 문 (창밖 하늘은 실제 시간을 따른다), 손님은 얼굴 없는 실루엣.
// 아래: 계산대와 유리 진열장, 그 안의 빵은 위에서 본 모습.
// 좌표: viewBox 0 0 400 584. 톤(ember/line)마다 같은 구도를 자기 방식으로 그린다.

import { mulberry32, lerp, clamp } from '../core/util.js';
import { makeTopBread } from '../bake/top.js';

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

// ---------- 손님 실루엣 ----------
// 같은 손님은 어디서 보든(창밖·문간·계산대) 체격과 모자가 같다: seed로 정한다
function build(seed, hat) {
  const rng = mulberry32(seed);
  const w = lerp(50, 62, rng());           // 어깨 반폭 (계산대 앞 상반신 기준)
  const neck = lerp(-86, -80, rng());
  const head = lerp(19, 23, rng());
  const roll = Math.floor(rng() * 4);
  return { w, neck, head, kind: hat ?? roll };
}
// 머리와 모자·머리 모양: 없음 / 베레모 / 올림머리 / 챙모자. (cx, hy)는 머리 가운데
function headAndCap(kind, head, cx, hy) {
  const H = `M${cx} ${hy - head} a${head} ${head * 1.08} 0 1 0 0.01 0 Z`;
  let cap = '';
  if (kind === 1) cap = `M${cx - head * 1.15} ${hy - head * 0.55} C${cx - head * 1.2} ${hy - head * 1.5} ${cx + head * 1.3} ${hy - head * 1.6} ${cx + head * 1.2} ${hy - head * 0.6} Z`;
  if (kind === 2) cap = `M${cx} ${hy - head * 1.55} a${head * 0.5} ${head * 0.45} 0 1 0 0.01 0 Z`;
  if (kind === 3) cap = `M${cx - head * 1.7} ${hy - head * 0.7} L${cx + head * 1.7} ${hy - head * 0.7} L${cx + head * 1.05} ${hy - head * 0.95} C${cx + head * 0.9} ${hy - head * 1.9} ${cx - head * 0.9} ${hy - head * 1.9} ${cx - head * 1.05} ${hy - head * 0.95} Z`;
  return H + cap;
}

// 계산대 앞 상반신. 기준점 (0,0)은 몸의 아랫단 가운데, 머리 꼭대기 y≈-150
export function personPath(seed, hat) {
  const { w, neck, head, kind } = build(seed, hat);
  const hy = neck - head * 0.95;
  const body = `M${-w} 0 C${-w} -40 ${-w + 4} -62 ${-w * 0.55} ${neck + 8} C-14 ${neck + 2} -10 ${neck} -8 ${neck} L8 ${neck} C10 ${neck} 14 ${neck + 2} ${w * 0.55} ${neck + 8} C${w - 4} -62 ${w} -40 ${w} 0 Z`;
  return { d: body + headAndCap(kind, head, 0, hy), top: hy - head * 1.6 };
}

// 문간에 선 전신 (앞모습). 기준점은 두 발 사이 바닥, 키 약 175.
// 사람 비례에 맞춘다: 머리는 키의 1/7쯤, 코트는 허벅지 중간까지, 다리는 키의 절반 가까이.
export function standingPath(seed, hat) {
  const { w, head, kind } = build(seed, hat);
  const r = head * 0.6, sw = w * 0.42;   // 머리 반지름, 어깨 반폭
  const N = -146, hy = N - r - 2, HEM = -70;
  const neck = `M-4 ${N - 5} L4 ${N - 5} L4 ${N + 3} L-4 ${N + 3} Z`;
  const coat = `M-6 ${N} L6 ${N} C10 ${N + 1} ${sw - 4} ${N + 3} ${sw} ${N + 8} C${sw + 2} ${N + 12} ${sw + 1} ${N + 22} ${sw} ${N + 34}`
    + ` L${sw + 2} ${HEM} L${-sw - 2} ${HEM} L${-sw} ${N + 34} C${-sw - 1} ${N + 22} ${-sw - 2} ${N + 12} ${-sw} ${N + 8} C${-sw + 4} ${N + 3} -10 ${N + 1} -6 ${N} Z`;
  // 팔: 어깨에서 엉덩이께까지 내려온 소매와 손
  const arm = (k) => `M${k * (sw - 2)} ${N + 9} C${k * (sw + 5)} ${N + 10} ${k * (sw + 8)} ${N + 20} ${k * (sw + 8)} ${N + 40}`
    + ` L${k * (sw + 7)} -84 L${k * (sw + 1)} -84 L${k * (sw + 1)} ${N + 40} Z M${k * (sw + 4)} -79 a4.5 5 0 1 0 0.01 0 Z`;
  // 다리: 위는 굵고 발목으로 갈수록 가늘게, 두 다리 사이 틈
  const leg = (k) => `M${k * sw * 0.8} ${HEM - 2} L${k * 1.5} ${HEM - 2} L${k * 2.5} -6 L${k * (sw * 0.8 - 5)} -6 Z`;
  const shoe = (k) => `M${k * 2} 0 L${k * 2} -7 L${k * 9} -7 Q${k * 17} -7 ${k * 17} 0 Z`;
  const detail = `M0 ${N + 4} L0 ${HEM} M${sw + 1} ${N + 40} L${sw + 1} -84 M${-sw - 1} ${N + 40} L${-sw - 1} -84`;
  return { d: neck + coat + arm(1) + arm(-1) + leg(1) + leg(-1) + shoe(1) + shoe(-1) + headAndCap(kind, r, 0, hy), detail };
}

// 창밖을 걷는 옆모습 (오른쪽으로). 걸음 두 장면을 번갈아 보여 준다. 기준점은 발 밑, 키 약 170
export function walkerFrames(seed, hat) {
  const { head, kind } = build(seed, hat);
  const N = -124, hy = N - head * 0.9;
  const headD = headAndCap(kind, head, 3, hy) + `M${3 + head * 0.9} ${hy + 1} a3.2 3.2 0 1 0 0.01 0 Z`; // 코
  const body = `M-9 ${N + 2} C6 ${N - 2} 16 ${N + 4} 17 ${N + 20} L19 -64 C19 -57 -17 -57 -17 -64 L-14 ${N + 20} C-14 ${N + 8} -12 ${N + 4} -9 ${N + 2} Z`
    + `M-3 ${N - 4} L7 ${N - 4} L7 ${N + 4} L-3 ${N + 4} Z`;
  const leg = (hx, kx, ky, fx) => `M${hx} -62 Q${kx} ${ky} ${fx} -3 L${fx + 9} -2`;
  const arm = (ex, ey, hx, hy2) => `M3 ${N + 12} Q${ex} ${ey} ${hx} ${hy2}`;
  return {
    body, head: headD,
    a: { legs: leg(3, 13, -32, 20) + leg(-3, -9, -30, -20), arms: arm(-8, -96, -15, -78) + arm(14, -98, 18, -80), lift: 0 },
    b: { legs: leg(2, 6, -32, 2) + leg(-2, -4, -30, -7), arms: arm(4, -92, 6, -72) + arm(0, -92, 2, -72), lift: -2 },
  };
}

function walker(who, color) {
  const f = walkerFrames(who.seed, who.hat);
  const frame = (k, x) => `<g class="wf wf-${k}" transform="translate(0 ${x.lift})">
      <path d="${f.body}${f.head}" fill="${color}"/>
      <path d="${x.legs}" fill="none" stroke="${color}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="${x.arms}" fill="none" stroke="${color}" stroke-width="7.5" stroke-linecap="round"/>
    </g>`;
  return frame('a', f.a) + frame('b', f.b);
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

function bubble(text, headX, headTop, ember, u, ink, k = 0) {
  const fs = 13, lh = 18, lines = wrap(text, 14.5);
  const w = Math.max(...lines.map(em)) * fs + 30;
  const h = lines.length * lh + 18;
  const x = Math.min(392 - w, headX + 30), y = Math.max(10, headTop - h - 8);
  const tx = Math.max(x + 18, headX + 14), ty = headTop + 6; // 꼬리 끝
  const body = `M${x + 12} ${y} H${x + w - 12} Q${x + w} ${y} ${x + w} ${y + 12} V${y + h - 12} Q${x + w} ${y + h} ${x + w - 12} ${y + h}`
    + ` H${tx + 18} L${tx} ${ty} L${tx + 6} ${y + h} H${x + 12} Q${x} ${y + h} ${x} ${y + h - 12} V${y + 12} Q${x} ${y} ${x + 12} ${y} Z`;
  const text_ = lines.map((l, i) => `<tspan x="${(x + w / 2).toFixed(1)}" y="${(y + 9 + lh * (i + 0.78)).toFixed(1)}">${l}</tspan>`).join('');
  return `<g class="say" data-k="${k}" ${k ? 'visibility="hidden"' : ''}>
    ${ember
      ? `<path d="${body}" fill="#f4e6d2" transform="translate(0 2)" opacity=".25" style="filter:blur(2px)"/><path d="${body}" fill="#f4e6d2"/>`
      : `<path d="${body}" fill="#fffdf8" stroke="${ink}" stroke-width="1.4" stroke-linejoin="round" filter="url(#${u}-wob)"/>`}
    <text text-anchor="middle" font-size="${fs}" font-family="var(--font-serif)" fill="${ember ? '#3a2418' : ink}">${text_}</text>
  </g>`;
}

// 금고: 동전 하나와 매출 숫자. 팔면 "+값"이 떠올랐다 사라진다
function till(total, gain, ember, ink) {
  const y = COUNTER_Y + 17, x = 374;
  const coin = ember ? '#e0b26a' : '#f2d9a8';
  return `<g class="till">
    <text x="${x}" y="${y}" text-anchor="end" font-size="13" font-family="var(--font-serif)" fill="${ember ? '#f2e3cf' : ink}" style="font-variant-numeric:tabular-nums">${total.toLocaleString()}</text>
    <circle cx="${x - String(total.toLocaleString()).length * 7.6 - 12}" cy="${y - 4.5}" r="5.5" fill="${coin}" ${ember ? '' : `stroke="${ink}" stroke-width="1"`}/>
    <circle cx="${x - String(total.toLocaleString()).length * 7.6 - 12}" cy="${y - 4.5}" r="2.6" fill="none" stroke="${ember ? '#a8783e' : ink}" stroke-width=".8" opacity=".7"/>
    ${gain ? `<text class="gain" x="${x}" y="${y - 16}" text-anchor="end" font-size="14" font-style="italic" font-family="var(--font-serif)" fill="${ember ? '#ffc98a' : '#c0562a'}">+${gain}</text>` : ''}
  </g>`;
}

// "지금은 없어요": 찾는 빵이 없을 때 손님에게 답하는 말. 계산대 띠 왼쪽의 작은 알약
function sayNo(label, ember, ink, u) {
  const w = em(label) * 13 + 34, h = 28, x = 200 - w / 2, y = CASE.y + CASE.h + 18;
  return `<g class="say-no" role="button" tabindex="-1">
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="${ember ? 'rgba(244,230,210,.12)' : '#fbf7ef'}" ${ember ? '' : `stroke="${ink}" stroke-width="1.1" filter="url(#${u}-wob)"`}/>
    <text x="200" y="${y + 18.5}" text-anchor="middle" font-size="13" font-family="var(--font-sans)" fill="${ember ? '#f2e3cf' : ink}">${label}</text>
  </g>`;
}

/**
 * 가게 장면.
 * @param {any} theme  ember | line 톤 객체 (defs, bread 사용)
 * @param {string} u   이 SVG 안에서 쓸 고유 id 앞부분
 * @param {{ hour: number, open: boolean,
 *   trays?: { type: string, piles: { key: string, type: string, stale: boolean, n: number, label?: string, breads: { type: string, seed: number, p: number, collapsed?: boolean }[] }[] }[],
 *   who?: { seed: number, hat?: number, size?: number }, line?: string, till?: number, gain?: number, noLabel?: string,
 *   view?: { x: number, y: number, w: number, h: number } }} o   view: 그릴 범위 (sceneView). 없으면 핵심 구도만
 */
export function shopMarkup(theme, u, o) {
  const V = o.view ?? { x: 0, y: 0, w: SHOP_VIEW.w, h: H };
  const VR = V.x + V.w, VB = V.y + V.h;
  const sky = skyAt(o.hour);
  const ember = theme.id === 'ember';
  const who = o.who ?? { seed: 1 }, size = who.size ?? 1;
  const rng = mulberry32(7);
  const bld = buildings(rng);
  const ink = ember ? '#e9d9c8' : '#2b2521';
  // Ember 재료색: 회벽(밝은 갈색) / 나무틀(붉은 나무) / 하단 판벽(어두운 나무) / 놋쇠
  const E = { wall: '#5a3d2c', wallHi: '#7d5640', panel: '#2f2018', board: '#26190f', wood: '#8a5a3a', woodHi: '#b98253', woodLo: '#5c3a25', brass: '#c79a5e', glassIn: '#3a2a20' };
  const sil = ember ? '#0b0705' : '#2b2521';

  // 창밖: 하늘 → 건물 → 가로등 → 길
  const outside = (clip) => `
    <g clip-path="url(#${u}-s${clip})">
      <rect x="0" y="0" width="400" height="${COUNTER_Y}" fill="url(#${u}-ssky)"/>
      ${!sky.night ? '' : `<g fill="#fff" opacity=".7">${[[60, 70], [120, 58], [190, 82], [300, 90], [340, 66], [90, 100]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".9"/>`).join('')}</g>`}
      <g fill="${ember ? mix(sky.bottom, '#0b0807', 0.72) : mix(sky.bottom, '#f6f0e5', 0.35)}" ${ember ? '' : `stroke="${ink}" stroke-width="1" filter="url(#${u}-wob)"`}>
        ${bld.map((b) => `<rect x="${b.x.toFixed(1)}" y="${(STREET_Y - b.h).toFixed(1)}" width="${b.w.toFixed(1)}" height="${(b.h + 40).toFixed(1)}"/>`).join('')}
      </g>
      ${bld.map((b) => b.lit.map((on, i) => {
        const cx = b.x + 8 + (i % 2) * (b.w - 22), cy = STREET_Y - b.h + 12 + Math.floor(i / 2) * 22;
        if (cy > STREET_Y - 10) return '';
        const lit = sky.lamps && on;
        return ember
          ? `<rect x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" width="7" height="9" fill="${lit ? '#ffc97a' : mix(sky.bottom, '#000000', 0.55)}" opacity="${lit ? 0.9 : 0.5}"/>`
          : `<rect x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" width="7" height="9" fill="${lit ? '#f2b45c' : 'none'}" stroke="${ink}" stroke-width=".7" opacity=".8"/>`;
      }).join('')).join('')}
      <rect x="0" y="${STREET_Y}" width="400" height="60" fill="${ember ? mix(sky.bottom, '#090605', 0.8) : mix(sky.bottom, '#f6f0e5', 0.55)}"/>
      ${ember ? '' : `<path d="M0 ${STREET_Y} H400" stroke="${ink}" stroke-width="1.1" filter="url(#${u}-wob)"/>`}
      <!-- 가로등 -->
      <g ${ember ? '' : `filter="url(#${u}-wob)"`}>
        <path d="M206 ${STREET_Y} V${WIN.y + 34} q0 -10 -12 -10" fill="none" stroke="${ember ? '#0b0807' : ink}" stroke-width="2.4"/>
        <circle cx="192" cy="${WIN.y + 28}" r="4.5" fill="${sky.lamps ? '#ffd08a' : (ember ? '#2a1f19' : '#f6f0e5')}" ${ember ? '' : `stroke="${ink}" stroke-width="1"`}/>
      </g>
      ${sky.lamps ? `<circle cx="192" cy="${WIN.y + 30}" r="${ember ? 34 : 26}" fill="url(#${u}-slamp)"/>` : ''}
      <!-- 지나가는 손님 (창밖) -->
      <g class="cust cust-street"><g transform="translate(0 ${STREET_Y + 1}) scale(${0.3 * size})" ${ember ? '' : 'opacity=".85"'}>${walker(who, sil)}</g></g>
    </g>`;

  const f = (n) => n.toFixed(1);
  // 판벽 한 구간: x0~x1, 창 아래부터 계산대까지 (널빤지 간격은 장면 좌표에 맞춰 이어진다)
  const PW_Y = WIN.y + WIN.h + 8;
  const wainscot = (x0, x1) => {
    const first = Math.ceil((x0 - 12) / 20) * 20 + 12;
    const slats = [];
    for (let x = first; x < x1 - 2; x += 20) slats.push(`M${x} ${PW_Y + 2} V${COUNTER_Y}`);
    return `<rect x="${f(x0)}" y="${PW_Y}" width="${f(x1 - x0)}" height="${COUNTER_Y - PW_Y}" fill="${E.panel}"/>
       <path d="${slats.join(' ')}" stroke="#1c120c" stroke-width="1.4"/>
       <rect x="${f(x0)}" y="${PW_Y}" width="${f(x1 - x0)}" height="3" fill="${E.woodLo}"/>`;
  };

  // 장면이 위로 이어지면: 천장과 몰딩 (상단 바 바로 아래쯤)
  const CY = Math.min(CEIL, V.y + 64);
  const ceiling = V.y >= CEIL ? '' : ember
    ? `<rect x="${f(V.x)}" y="${f(V.y)}" width="${f(V.w)}" height="${f(CY - V.y)}" fill="#2a1b13"/>
       <rect x="${f(V.x)}" y="${f(CY - 2)}" width="${f(V.w)}" height="9" fill="${E.woodLo}"/>
       <rect x="${f(V.x)}" y="${f(CY - 2)}" width="${f(V.w)}" height="1.6" fill="${E.woodHi}" opacity=".5"/>
       <rect x="${f(V.x)}" y="${f(CY + 7)}" width="${f(V.w)}" height="6" fill="#000" opacity=".18"/>`
    : `<g filter="url(#${u}-wob)" stroke="${ink}" fill="none" stroke-linecap="round">
        <path d="M${f(V.x - 4)} ${f(CY)} H${f(VR + 4)}" stroke-width="1.5"/><path d="M${f(V.x - 4)} ${f(CY + 6)} H${f(VR + 4)}" stroke-width=".8" opacity=".5"/></g>`;

  // 장면이 옆으로 넓어지면: 왼쪽 벽에 메뉴판, 오른쪽 벽에 선반 (자리가 있을 때만)
  const menuW = Math.min(132, -V.x - 46);
  const menu = menuW < 84 ? '' : (() => {
    const x = -24 - menuW, y = 64, h = 150;
    const rows = [0, 1, 2, 3].map((i) => {
      const ry = y + 52 + i * 22, w1 = [0.42, 0.5, 0.36, 0.46][i] * (menuW - 28);
      return ember
        ? `<path d="M${f(x + 14)} ${ry} h${f(w1)}" stroke="#efe4d2" stroke-width="2" stroke-linecap="round" opacity=".55"/>
           <path d="M${f(x + 20 + w1)} ${ry} H${f(x + menuW - 30)}" stroke="#efe4d2" stroke-width="1" stroke-dasharray="1 4" opacity=".35"/>
           <circle cx="${f(x + menuW - 20)}" cy="${ry}" r="3" fill="none" stroke="#e6b77c" stroke-width="1.4" opacity=".7"/>`
        : `<path d="M${f(x + 14)} ${ry} h${f(w1)}" stroke-width="1.2"/><path d="M${f(x + 20 + w1)} ${ry} H${f(x + menuW - 30)}" stroke-width=".7" stroke-dasharray="1 4" opacity=".5"/>
           <circle cx="${f(x + menuW - 20)}" cy="${ry}" r="3" stroke-width="1"/>`;
    }).join('');
    return ember
      ? `<g class="decor"><rect x="${f(x - 6)}" y="${y - 6}" width="${f(menuW + 12)}" height="${h + 12}" rx="4" fill="${E.wood}"/>
         <rect x="${f(x)}" y="${y}" width="${f(menuW)}" height="${h}" rx="2" fill="#1f1a16"/>
         <rect x="${f(x)}" y="${y}" width="${f(menuW)}" height="${h}" rx="2" fill="#fff" opacity=".03"/>
         <path d="M${f(x + 14)} ${y + 24} q${f(menuW / 4 - 7)} -8 ${f(menuW / 2 - 14)} 0 t${f(menuW / 2 - 14)} 0" fill="none" stroke="#efe4d2" stroke-width="2.4" stroke-linecap="round" opacity=".65"/>
         ${rows}</g>`
      : `<g class="decor" filter="url(#${u}-wob)" stroke="${ink}" fill="none" stroke-linecap="round">
         <rect x="${f(x)}" y="${y}" width="${f(menuW)}" height="${h}" rx="4" fill="#fbf7ef" stroke-width="1.6"/>
         <path d="M${f(x + 14)} ${y + 24} q${f(menuW / 4 - 7)} -8 ${f(menuW / 2 - 14)} 0 t${f(menuW / 2 - 14)} 0" stroke-width="1.6"/>
         ${rows}</g>`;
  })();
  const shelfW = Math.min(150, VR - 446);
  const shelf = shelfW < 90 ? '' : (() => {
    const x = 424, y = 176;
    const jar = (jx, jh, fill) => ember
      ? `<rect x="${f(jx)}" y="${y - jh}" width="22" height="${jh}" rx="5" fill="${E.glassIn}" opacity=".9"/>
         <rect x="${f(jx + 3)}" y="${y - jh * 0.6}" width="16" height="${f(jh * 0.6 - 3)}" rx="3" fill="${fill}" opacity=".75"/>
         <rect x="${f(jx - 1)}" y="${y - jh - 4}" width="24" height="5" rx="2" fill="${E.brass}" opacity=".85"/>
         <path d="M${f(jx + 4)} ${y - jh + 4} v${f(jh - 10)}" stroke="#fff" stroke-width="1.4" opacity=".14"/>`
      : `<rect x="${f(jx)}" y="${y - jh}" width="22" height="${jh}" rx="5" fill="#fbf7ef"/>
         <path d="M${f(jx + 3)} ${f(y - jh * 0.55)} h16" stroke-width=".8" opacity=".6"/>
         <rect x="${f(jx - 1)}" y="${y - jh - 4}" width="24" height="5" rx="2" fill="#f2d9a8"/>`;
    const pot = (px) => ember
      ? `<path d="M${f(px)} ${y} l3 -16 h18 l3 16 Z" fill="${E.woodLo}"/>
         <g fill="#4f6b3a"><ellipse cx="${f(px + 8)}" cy="${y - 24}" rx="7" ry="10" transform="rotate(-24 ${f(px + 8)} ${y - 24})"/><ellipse cx="${f(px + 17)}" cy="${y - 26}" rx="6" ry="11" transform="rotate(20 ${f(px + 17)} ${y - 26})"/></g>`
      : `<path d="M${f(px)} ${y} l3 -16 h18 l3 16 Z" fill="#f2e3c8"/>
         <ellipse cx="${f(px + 8)}" cy="${y - 24}" rx="7" ry="10" transform="rotate(-24 ${f(px + 8)} ${y - 24})"/><ellipse cx="${f(px + 17)}" cy="${y - 26}" rx="6" ry="11" transform="rotate(20 ${f(px + 17)} ${y - 26})"/>`;
    const items = jar(x + 10, 34, '#c98a4a') + jar(x + 40, 26, '#e8d6b0') + (shelfW > 118 ? pot(x + shelfW - 34) : '');
    return ember
      ? `<g class="decor">${items}
         <rect x="${x}" y="${y}" width="${f(shelfW)}" height="7" rx="2" fill="${E.wood}"/>
         <rect x="${x}" y="${y}" width="${f(shelfW)}" height="1.6" fill="${E.woodHi}" opacity=".6"/>
         <path d="M${x + 14} ${y + 7} v12 l10 -12 M${f(x + shelfW - 14)} ${y + 7} v12 l-10 -12" fill="none" stroke="${E.woodLo}" stroke-width="3"/></g>`
      : `<g class="decor" filter="url(#${u}-wob)" stroke="${ink}" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.2">${items}
         <path d="M${x} ${y} H${f(x + shelfW)} M${x} ${y + 6} H${f(x + shelfW)}" stroke-width="1.5"/>
         <path d="M${x + 14} ${y + 6} v12 l10 -12 M${f(x + shelfW - 14)} ${y + 6} v12 l-10 -12"/></g>`;
  })();

  // 장면이 아래로 이어지면: 계산대 안쪽 선반에 종이봉투와 빵 상자
  const SY = CASE.y + CASE.h + 72; // 선반 윗면 (물건 꼭대기가 진열장 아래에 오게)
  const under = VB < SY + 14 ? '' : (() => {
    const bag = (x, w, h) => ember
      ? `<path d="M${x} ${SY} V${SY - h + 8} l4 -8 H${x + w - 4} l4 8 V${SY} Z" fill="#9c7046"/>
         <path d="M${x} ${SY - h + 8} H${x + w}" stroke="#6e4c2e" stroke-width="1.2"/>
         <path d="M${x + w * 0.62} ${SY - h + 8} V${SY}" stroke="#000" stroke-opacity=".12" stroke-width="${f(w * 0.38)}"/>`
      : `<path d="M${x} ${SY} V${SY - h + 8} l4 -8 H${x + w - 4} l4 8 V${SY} Z" fill="#f2e3c8"/><path d="M${x} ${SY - h + 8} H${x + w}" stroke-width=".9"/>`;
    const box = (x, y, w, h) => ember
      ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="#d9c8ad"/><rect x="${x}" y="${y}" width="${w}" height="4" fill="#bfa98a"/>
         <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="#000" opacity=".28"/>`
      : `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="#fbf7ef"/><path d="M${x} ${y + 4} H${x + w}" stroke-width=".8"/>`;
    const items = bag(24, 30, 46) + bag(50, 26, 40) + bag(72, 30, 48)
      + box(298, SY - 22, 76, 22) + box(304, SY - 40, 64, 18) + box(310, SY - 56, 52, 16);
    return ember
      ? `<g class="decor"><rect x="${f(V.x)}" y="${SY}" width="${f(V.w)}" height="${f(VB - SY)}" fill="#1d130c"/>
         ${items}
         <rect x="${f(V.x)}" y="${SY}" width="${f(V.w)}" height="6" fill="${E.woodLo}"/>
         <rect x="${f(V.x)}" y="${SY}" width="${f(V.w)}" height="1.4" fill="${E.woodHi}" opacity=".35"/></g>`
      : `<g class="decor" filter="url(#${u}-wob)" stroke="${ink}" fill="none" stroke-linejoin="round" stroke-width="1.2">${items}
         <path d="M${f(V.x - 4)} ${SY} H${f(VR + 4)} M${f(V.x - 4)} ${SY + 5} H${f(VR + 4)}" stroke-width="1.4"/></g>`;
  })();

  // 가장자리를 어둡게 (불빛 톤, 장면이 핵심 구도보다 넓을 때만): 가운데로 눈이 가게
  const vigR = Math.hypot(Math.max(200 - V.x, VR - 200), Math.max(292 - V.y, VB - 292));
  const vignette = !ember || vigR < 440 ? '' : `<rect x="${f(V.x)}" y="${f(V.y)}" width="${f(V.w)}" height="${f(V.h)}" fill="url(#${u}-svig)" pointer-events="none"/>`;

  // 가게 안쪽 벽과 천장 조명
  const wall = ember
    ? `<rect x="${f(V.x)}" y="${f(V.y)}" width="${f(V.w)}" height="${f(V.h)}" fill="${E.board}"/>
       <rect x="${f(V.x)}" y="${f(V.y)}" width="${f(V.w)}" height="${f(COUNTER_Y - V.y)}" fill="url(#${u}-sroom)"/>
       <!-- 창 아래 판벽: 세로 널빤지 (문 오른쪽 벽에도 이어진다) -->
       ${wainscot(V.x, DOOR.x - 8)}${VR > DOOR.x + DOOR.w + 14 ? wainscot(DOOR.x + DOOR.w + 8, VR) : ''}`
    : `<rect x="${f(V.x)}" y="${f(V.y)}" width="${f(V.w)}" height="${f(V.h)}" fill="#f6f0e5"/>
       <rect x="${f(V.x)}" y="${f(V.y)}" width="${f(V.w)}" height="${f(COUNTER_Y - V.y)}" fill="url(#${u}-sroom)" filter="url(#${u}-wash)" opacity=".55"/>`;

  const frame = ember
    ? `<g fill="none" stroke="${E.wood}" stroke-width="8">${R(WIN)}<path d="M${WIN.x + WIN.w / 2} ${WIN.y} V${WIN.y + WIN.h} M${WIN.x} ${WIN.y + 78} H${WIN.x + WIN.w}" stroke-width="4.5"/></g>
       <g fill="none" stroke="${E.woodHi}" stroke-width="1.2" opacity=".7">${R({ x: WIN.x - 4, y: WIN.y - 4, w: WIN.w + 8, h: WIN.h + 8, r: 13 })}</g>
       <rect x="${WIN.x - 8}" y="${WIN.y + WIN.h}" width="${WIN.w + 16}" height="9" rx="3" fill="${E.wood}"/>
       <rect x="${WIN.x - 8}" y="${WIN.y + WIN.h}" width="${WIN.w + 16}" height="2" rx="1" fill="${E.woodHi}"/>
       <path d="M${WIN.x + 14} ${WIN.y + 8} l40 0 l-50 ${WIN.h - 20} l-20 0 Z" fill="#fff" opacity=".035"/>`
    : `<g filter="url(#${u}-wob)" fill="none" stroke="${ink}" stroke-linecap="round" stroke-linejoin="round">
        ${R(WIN, 'stroke-width="1.8"')}${R({ x: WIN.x - 5, y: WIN.y - 5, w: WIN.w + 10, h: WIN.h + 10, r: 13 }, 'stroke-width=".9" opacity=".5"')}
        <path d="M${WIN.x + WIN.w / 2} ${WIN.y} V${WIN.y + WIN.h} M${WIN.x} ${WIN.y + 78} H${WIN.x + WIN.w}" stroke-width="1.3"/>
        <path d="M${WIN.x - 8} ${WIN.y + WIN.h + 6} H${WIN.x + WIN.w + 8}" stroke-width="1.6"/>
        <path d="M${WIN.x + 18} ${WIN.y + 14} l26 0 M${WIN.x + 18} ${WIN.y + 20} l16 0" stroke-width=".8" opacity=".5"/>
      </g>`;

  // 문: 유리창 + 손잡이 + 팻말 + 종
  const sign = o.open ? (ember ? 'OPEN' : 'open') : (ember ? 'BAKING' : 'baking…');
  const door = ember
    ? `<rect x="${DOOR.x - 6}" y="${DOOR.y - 6}" width="${DOOR.w + 12}" height="${DOOR.h + 6}" rx="8" fill="${E.woodLo}"/>
       <rect x="${DOOR.x}" y="${DOOR.y}" width="${DOOR.w}" height="${DOOR.h}" rx="5" fill="${E.wood}"/>
       <rect x="${DOOR.x}" y="${DOOR.y}" width="${DOOR.w}" height="${DOOR.h}" rx="5" fill="url(#${u}-sdoor)"/>
       ${outside('dg')}
       <rect x="${DOOR_GLASS.x}" y="${DOOR_GLASS.y}" width="${DOOR_GLASS.w}" height="${DOOR_GLASS.h}" rx="4" fill="none" stroke="${E.woodLo}" stroke-width="4"/>
       <rect x="${DOOR.x + 14}" y="${DOOR_GLASS.y + DOOR_GLASS.h + 20}" width="${DOOR.w - 28}" height="80" rx="4" fill="${E.woodLo}" opacity=".55"/>
       <path d="M${DOOR.x + 14} ${DOOR_GLASS.y + DOOR_GLASS.h + 100} h${DOOR.w - 28}" stroke="${E.woodHi}" stroke-width="1" opacity=".5"/>
       <circle cx="${DOOR.x + 16}" cy="${DOOR.y + 150}" r="3.8" fill="${E.brass}"/>
       <g class="sign"><path d="M${DOOR.x + 34} ${DOOR_GLASS.y + 22} L${DOOR.x + 54} ${DOOR_GLASS.y + 6} L${DOOR.x + 74} ${DOOR_GLASS.y + 22}" fill="none" stroke="#7a6252" stroke-width="1"/>
         <rect x="${DOOR.x + 24}" y="${DOOR_GLASS.y + 22}" width="60" height="22" rx="4" fill="${o.open ? '#4a3022' : '#2e1f17'}" stroke="${E.woodLo}" stroke-width="1"/>
         <text x="${DOOR.x + 54}" y="${DOOR_GLASS.y + 37}" text-anchor="middle" font-size="${o.open ? 11 : 9}" letter-spacing="2" fill="${o.open ? '#d9b98e' : '#c98a5a'}" font-family="var(--font-sans)" font-weight="600">${sign}</text></g>`
    : `${outside('dg')}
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
      <path d="M${DOOR.x + 54} ${DOOR.y - 10} V${DOOR.y - 2}" stroke="${ember ? '#7a6252' : ink}" stroke-width="1"/>
      <path d="M${DOOR.x + 46} ${DOOR.y + 10} q0 -12 8 -12 q8 0 8 12 Z" fill="${ember ? '#d9a86a' : '#f2d9a8'}" ${ember ? '' : `stroke="${ink}" stroke-width="1"`}/>
      <circle cx="${DOOR.x + 54}" cy="${DOOR.y + 11.5}" r="1.8" fill="${ember ? '#d9a86a' : ink}"/>
    </g>`;

  // 계산대 앞에 선 손님 (계산대 뒤로 아랫몸이 가려진다)
  const P = personPath(who.seed, who.hat), SP = standingPath(who.seed, who.hat);
  const atCounter = `<g class="cust cust-counter" transform="translate(150 ${COUNTER_Y + 8}) scale(${size})">
      ${ember
        ? `<path d="${P.d}" fill="${sil}"/><path d="${P.d}" fill="none" stroke="url(#${u}-srim)" stroke-width="2.6"/>`
        : `<g filter="url(#${u}-wob)"><path d="${P.d}" fill="#e9e0d1" stroke="${ink}" stroke-width="1.6"/></g>`}
    </g>`;
  // 문을 열고 막 들어선 손님: 문이 안쪽으로 열리고, 문간에 선 실루엣 (계산대보다 멀어서 작다)
  const DW = { x: DOOR.x, y: DOOR.y, w: DOOR.w, h: DOOR.h, r: 5 };
  const leaf = `M${DOOR.x} ${DOOR.y - 2} L${DOOR.x + 30} ${DOOR.y + 14} L${DOOR.x + 30} ${DOOR.y + DOOR.h - 6} L${DOOR.x} ${DOOR.y + DOOR.h}`;
  const atDoorway = `<g class="cust cust-in">
      ${outside('dw')}
      <rect x="${DOOR.x}" y="${DOOR.y}" width="${DOOR.w}" height="${DOOR.h}" fill="${ember ? '#000' : '#f6f0e5'}" opacity="${ember ? 0.12 : 0.25}"/>
      <g transform="translate(${DOOR.x + 60} ${DOOR.y + DOOR.h - 3}) scale(${0.98 * size})">
        ${ember
          ? `<path d="${SP.d}" fill="${sil}"/><path d="${SP.d}" fill="none" stroke="url(#${u}-srim)" stroke-width="2.6"/>`
          : `<g filter="url(#${u}-wob)"><path d="${SP.d}" fill="#e9e0d1" stroke="${ink}" stroke-width="1.8" stroke-linejoin="round"/>
             <path d="${SP.detail}" fill="none" stroke="${ink}" stroke-width="1.2" opacity=".6"/></g>`}
      </g>
      ${ember
        ? `<path d="${leaf} Z" fill="${E.wood}"/><path d="${leaf} Z" fill="#000" opacity=".25"/><path d="M${DOOR.x + 30} ${DOOR.y + 14} V${DOOR.y + DOOR.h - 6}" stroke="${E.woodHi}" stroke-width="1.2" opacity=".6"/>`
        : `<path d="${leaf} Z" fill="#fbf7ef" stroke="${ink}" stroke-width="1.5" stroke-linejoin="round" filter="url(#${u}-wob)"/>`}
    </g>`;
  // 문 유리 너머로 들어오는 손님
  const atDoor = `<g clip-path="url(#${u}-sdg)"><g class="cust cust-door" transform="translate(${DOOR.x + 54} ${DOOR_GLASS.y + DOOR_GLASS.h + 30}) scale(${0.62 * size})">
      <path d="${P.d}" fill="${sil}" ${ember ? '' : 'opacity=".85"'}/></g></g>`;

  // 계산대와 유리 진열장
  const counter = ember
    ? `<rect x="${f(V.x)}" y="${COUNTER_Y}" width="${f(V.w)}" height="${f(VB - COUNTER_Y)}" fill="${E.board}"/>
       <rect x="${f(V.x)}" y="${COUNTER_Y - 7}" width="${f(V.w)}" height="16" fill="${E.wood}"/>
       <rect x="${f(V.x)}" y="${COUNTER_Y - 7}" width="${f(V.w)}" height="2.5" fill="${E.woodHi}"/>
       <rect x="${f(V.x)}" y="${COUNTER_Y + 7}" width="${f(V.w)}" height="3" fill="#1a110b" opacity=".7"/>`
    : `<rect x="${f(V.x)}" y="${COUNTER_Y}" width="${f(V.w)}" height="${f(VB - COUNTER_Y)}" fill="#efe6d6"/>
       <g filter="url(#${u}-wob)" stroke="${ink}" fill="none" stroke-linecap="round">
        <path d="M${f(V.x - 4)} ${COUNTER_Y - 6} H${f(VR + 4)} M${f(V.x - 4)} ${COUNTER_Y + 8} H${f(VR + 4)}" stroke-width="1.6"/>
        <path d="M30 ${COUNTER_Y + 1} h60 M150 ${COUNTER_Y + 2} h90 M300 ${COUNTER_Y} h50" stroke-width=".6" opacity=".45"/>
       </g>`;

  // 네모 나무 트레이와 무더기. 트레이 안에서 무더기는 위아래로, 같은 빵은 두세 개만 겹쳐 그리고 "×n"
  const woodTray = (T) => ember
    ? `<rect x="${T.x + 1}" y="${T.y + 5}" width="${T.w}" height="${T.h}" rx="9" fill="#000" opacity=".32"/>
       <rect x="${T.x}" y="${T.y}" width="${T.w}" height="${T.h}" rx="9" fill="${E.woodLo}"/>
       <rect x="${T.x + 4}" y="${T.y + 4}" width="${T.w - 8}" height="${T.h - 8}" rx="6" fill="url(#${u}-swood)"/>
       <rect x="${T.x + 4}" y="${T.y + 4}" width="${T.w - 8}" height="${T.h - 8}" rx="6" fill="none" stroke="${E.woodHi}" stroke-width=".8" opacity=".45"/>
       <path d="M${T.x + 14} ${T.y + 8} V${T.y + T.h - 8} M${T.x + T.w / 2 + 3} ${T.y + 8} V${T.y + T.h - 8} M${T.x + T.w - 16} ${T.y + 8} V${T.y + T.h - 8}" stroke="${E.woodLo}" stroke-width=".8" opacity=".3"/>`
    : `<g filter="url(#${u}-wob)" fill="none" stroke="${ink}" stroke-linecap="round">
        <rect x="${T.x}" y="${T.y}" width="${T.w}" height="${T.h}" rx="9" fill="#f2e3c8" stroke-width="1.5"/>
        <rect x="${T.x + 5}" y="${T.y + 5}" width="${T.w - 10}" height="${T.h - 10}" rx="6" stroke-width=".8" opacity=".55"/>
        <path d="M${T.x + 16} ${T.y + 12} V${T.y + T.h - 30} M${T.x + T.w - 18} ${T.y + 30} V${T.y + T.h - 12}" stroke-width=".6" opacity=".3"/>
       </g>`;
  const badge = (x, y, n) => {
    const w = String(n).length * 7 + 16;
    return `<g class="pile-n" pointer-events="none">
      <rect x="${(x - w / 2).toFixed(1)}" y="${(y - 9).toFixed(1)}" width="${w}" height="17" rx="8.5" fill="${ember ? 'rgba(20,12,8,.78)' : '#fffdf8'}" ${ember ? '' : `stroke="${ink}" stroke-width=".9"`}/>
      <text x="${x.toFixed(1)}" y="${(y + 3.6).toFixed(1)}" text-anchor="middle" font-size="10.5" font-family="var(--font-sans)" font-weight="600" fill="${ember ? '#f2e3cf' : ink}" style="font-variant-numeric:tabular-nums">×${n}</text>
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
    return `<g class="case-tray" data-type="${tr.type}">${woodTray(T)}${piles}</g>`;
  }).join('');

  const glass = slots;

  // 손님의 말: 머리 옆 말풍선 (꼬리는 머리 쪽으로)
  // 문장이 여럿이면 말풍선도 여럿: 같은 자리에 차례로 하나씩 (typeOut이 넘긴다)
  const say = o.line ? sentences(o.line).map((t, i) => bubble(t, 150, COUNTER_Y + 8 + P.top * size, ember, u, ink, i)).join('') : '';

  // 천장 조명이 비추는 가게 안 (Ember). 줄은 천장(또는 화면 위 끝)에서 내려온다
  const cordTop = V.y < CEIL ? CY + 7 : V.y;
  const lamp = ember
    ? `<path d="M200 ${f(cordTop)} V16" stroke="#3a2a21" stroke-width="1.5"/><path d="M186 26 q14 -14 28 0 Z" fill="#3a2a21"/>
       <ellipse cx="200" cy="27" rx="5" ry="2" fill="#ffd59a"/>
       <rect x="${f(V.x)}" y="${f(V.y)}" width="${f(V.w)}" height="${f(V.h)}" fill="url(#${u}-spendant)" style="mix-blend-mode:screen" pointer-events="none"/>`
    : `<g filter="url(#${u}-wob)" stroke="${ink}" fill="none"><path d="M200 ${f(cordTop)} V16" stroke-width="1"/><path d="M186 26 q14 -14 28 0 Z" fill="#f2d9a8" stroke-width="1.2"/></g>`;

  return `
    <defs>${theme.defs(u)}${theme.defs(u + 'b')}
      <linearGradient id="${u}-ssky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${ember ? mix(sky.top, '#0b0807', 0.35) : mix(sky.top, '#f6f0e5', 0.6)}"/>
        <stop offset="${(STREET_Y / COUNTER_Y).toFixed(2)}" stop-color="${ember ? mix(sky.bottom, '#0b0807', 0.3) : mix(sky.bottom, '#f6f0e5', 0.6)}"/>
      </linearGradient>
      <radialGradient id="${u}-slamp"><stop offset="0" stop-color="#ffd08a" stop-opacity=".55"/><stop offset="1" stop-color="#ffd08a" stop-opacity="0"/></radialGradient>
      <radialGradient id="${u}-sroom" gradientUnits="userSpaceOnUse" cx="200" cy="0" r="360" gradientTransform="translate(200 0) scale(1 .8) translate(-200 0)"><stop offset="0" stop-color="${ember ? E.wallHi : '#f2c79a'}"/><stop offset="1" stop-color="${ember ? E.wall : '#f6f0e5'}"/></radialGradient>
      <radialGradient id="${u}-spendant" gradientUnits="userSpaceOnUse" cx="200" cy="29" r="300" gradientTransform="translate(200 29) scale(1 1.46) translate(-200 -29)"><stop offset="0" stop-color="#ff9a52" stop-opacity=".2"/><stop offset="1" stop-color="#ff9a52" stop-opacity="0"/></radialGradient>
      <linearGradient id="${u}-swood" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a8744c"/><stop offset="1" stop-color="#7f5234"/></linearGradient>
      <linearGradient id="${u}-sdoor" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".08"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></linearGradient>
      <linearGradient id="${u}-srim" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffb867" stop-opacity=".55"/><stop offset=".35" stop-color="#ffb867" stop-opacity="0"/></linearGradient>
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
    ${o.till == null ? '' : till(o.till, o.gain, ember, ink)}
    ${o.noLabel ? sayNo(o.noLabel, ember, ink, u) : ''}
    ${say}`;
}

/**
 * 말풍선 글자를 한 글자씩 찍는다 (말풍선 크기는 처음부터 다 잡혀 있다).
 * 문장이 여럿이면 하나를 다 찍고 잠시 뒤 다음 말풍선으로 바꿔 띄운다.
 * 장면이 다시 그려져 말풍선이 바뀌면 알아서 멈춘다.
 * @param {Element} root  가게 SVG
 * @param {number} [delay] 시작까지 기다릴 ms (말풍선이 나타나는 시간)
 * @returns {Promise<void>} 마지막 말풍선까지 다 찍으면
 */
export function typeOut(root, delay = 0) {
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
    if (reduce) { spans.forEach((t, i) => { t.textContent = full[k][i]; }); return; }
    for (let i = 0; i < spans.length; i++) {
      const chars = [...full[k][i]];
      for (let n = 1; n <= chars.length; n++) {
        if (!alive()) return;
        spans[i].textContent = chars.slice(0, n).join('');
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
