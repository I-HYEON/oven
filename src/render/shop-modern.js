// 모던 톤 빵집: 해 질 녘의 따뜻한 주방.
// 따뜻한 흙빛 정사각 타일(바둑판 줄눈), 히노키 원목, 먹색 창틀과 손잡이, 짙은 호두나무 문,
// 종이빛 펜던트, 검은 오븐 철판 위 유산지. 펜던트와 초 불빛이 벽에 번지고, 물체마다 부드러운 그림자가 진다.
// 구도와 좌표는 shop.js와 같다. shop.js가 장면 조각(벽·천장·창틀·문·계산대…)을 이걸로 바꿔 끼운다.

import { mulberry32 } from '../core/util.js';

const C = {
  tiles: ['#826d58', '#806b56', '#846f5a', '#7e6954'], grout: '#94806a',
  ceil: '#3b3029', black: '#2e2621', blackHi: '#4a3f37',
  ash: '#d7b98c', ashHi: '#ead3ac', ashLo: '#a98a5f',
  walnut: '#3e3129', walnutHi: '#4f4036', walnutLo: '#2c231d',
  honey: '#8d6f4c', honeyHi: '#a58560', honeyLo: '#6b5338', // 계산대 상판: 짙은 앞판 위에서 튀지 않는 꿀빛 갈색
  paper: '#bd9f76', fold: '#4a2a12', // 표백하지 않은 유산지와 접힌 금
  front: '#2a221d', white: '#f4e8d0',
  warm: '#ffcf8c',
};
/** 정사각 타일 한 변 (장면 좌표). 2×2 묶음마다 색이 조금씩 다르다 */
const T = 30;

/**
 * @param {object} k  shop.js가 넘기는 장면 정보
 * @param {string} k.u
 * @param {{ x: number, y: number, w: number, h: number }} k.V
 * @param {number} k.VR @param {number} k.VB @param {number} k.CY @param {number} k.cordTop @param {number} k.CEIL
 * @param {any} k.WIN @param {any} k.DOOR @param {any} k.DOOR_GLASS @param {number} k.COUNTER_Y
 * @param {(b: any, extra?: string) => string} k.R
 * @param {(clip: string) => string} k.outside
 * @param {boolean} k.open
 */
export function modernRoom(k) {
  const { u, V, VR, VB, CY, cordTop, CEIL, WIN, DOOR, DOOR_GLASS, COUNTER_Y, R, outside } = k;
  const f = (/** @type {number} */ n) => n.toFixed(1);
  const shadow = `filter="url(#${u}-mshadow)"`;
  const g = 0.7; // 줄눈 절반 두께

  const defs = `
    <pattern id="${u}-mtile" width="${T * 2}" height="${T * 2}" patternUnits="userSpaceOnUse" x="200" y="${COUNTER_Y}">
      <rect width="${T * 2}" height="${T * 2}" fill="${C.grout}"/>
      ${[[0, 0], [T, 0], [0, T], [T, T]].map(([x, y], i) => `<rect x="${x + g}" y="${y + g}" width="${T - g * 2}" height="${T - g * 2}" rx="1" fill="${C.tiles[i]}"/>`).join('')}
    </pattern>
    <pattern id="${u}-mslat" width="12" height="40" patternUnits="userSpaceOnUse">
      <rect width="12" height="40" fill="${C.front}"/><rect x="11" width="1" height="40" fill="#000" opacity=".28"/><rect width="1" height="40" fill="#fff" opacity=".04"/>
    </pattern>
    <filter id="${u}-mshadow" x="-20%" y="-20%" width="140%" height="160%"><feGaussianBlur stdDeviation="4"/></filter>
    <filter id="${u}-mblur" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="10"/></filter>
    <filter id="${u}-mmatte" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="3"/>
      <feColorMatrix type="saturate" values="0"/>
    </filter>
    <radialGradient id="${u}-mpool" gradientUnits="userSpaceOnUse" cx="200" cy="40" r="300" gradientTransform="translate(200 40) scale(1.25 1) translate(-200 -40)">
      <stop offset="0" stop-color="${C.warm}" stop-opacity=".5"/><stop offset=".45" stop-color="${C.warm}" stop-opacity=".16"/><stop offset="1" stop-color="${C.warm}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="${u}-mcone" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${C.warm}" stop-opacity=".26"/><stop offset="1" stop-color="${C.warm}" stop-opacity=".03"/>
    </linearGradient>
    <linearGradient id="${u}-mshade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fbf3e3"/><stop offset="1" stop-color="#dcc9a8"/>
    </linearGradient>
    <linearGradient id="${u}-mash" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${C.ashHi}"/><stop offset=".4" stop-color="${C.ash}"/><stop offset="1" stop-color="${C.ashLo}"/>
    </linearGradient>
    <linearGradient id="${u}-mpan" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#4b4744"/><stop offset=".06" stop-color="#33302e"/><stop offset="1" stop-color="#272422"/>
    </linearGradient>
    <radialGradient id="${u}-moil"><stop offset="0" stop-color="#5a3010" stop-opacity=".32"/><stop offset=".7" stop-color="#5a3010" stop-opacity=".15"/><stop offset="1" stop-color="#5a3010" stop-opacity="0"/></radialGradient>
    <filter id="${u}-msoft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.2"/></filter>
    <linearGradient id="${u}-mwalnut" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${C.walnutHi}"/><stop offset=".6" stop-color="${C.walnut}"/><stop offset="1" stop-color="${C.walnutLo}"/>
    </linearGradient>
    <linearGradient id="${u}-mhoney" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${C.honeyHi}"/><stop offset=".4" stop-color="${C.honey}"/><stop offset="1" stop-color="${C.honeyLo}"/>
    </linearGradient>
    <linearGradient id="${u}-mbrass" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#9c7434"/><stop offset=".32" stop-color="#f6dc9c"/><stop offset=".55" stop-color="#d9ad5c"/><stop offset="1" stop-color="#8a6328"/>
    </linearGradient>
    <linearGradient id="${u}-msheen" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${C.warm}" stop-opacity="0"/><stop offset=".5" stop-color="${C.warm}" stop-opacity=".09"/><stop offset="1" stop-color="${C.warm}" stop-opacity="0"/>
    </linearGradient>`;

  // 벽: 흙빛 정사각 타일 + 무광 질감 + 펜던트 빛이 고인 자리
  const wall = `
    <rect x="${f(V.x)}" y="${f(V.y)}" width="${f(V.w)}" height="${f(V.h)}" fill="${C.front}"/>
    <rect x="${f(V.x)}" y="${f(V.y)}" width="${f(V.w)}" height="${f(COUNTER_Y - V.y)}" fill="url(#${u}-mtile)"/>
    <rect x="${f(V.x)}" y="${f(V.y)}" width="${f(V.w)}" height="${f(COUNTER_Y - V.y)}" filter="url(#${u}-mmatte)" opacity=".05" style="mix-blend-mode:overlay"/>
    <rect x="${f(V.x)}" y="${f(V.y)}" width="${f(V.w)}" height="${f(COUNTER_Y - V.y)}" fill="url(#${u}-mpool)" style="mix-blend-mode:screen"/>`;

  // 천장: 짙은 나무색 + 얇은 원목 몰딩
  const ceiling = V.y >= CEIL ? '' : `
    <rect x="${f(V.x)}" y="${f(V.y)}" width="${f(V.w)}" height="${f(CY - V.y)}" fill="${C.ceil}"/>
    <rect x="${f(V.x)}" y="${f(CY - 1)}" width="${f(V.w)}" height="4" fill="url(#${u}-mash)"/>
    <rect x="${f(V.x)}" y="${f(CY + 3)}" width="${f(V.w)}" height="10" fill="#000" opacity=".2" ${shadow}/>`;

  // 창턱 위 작은 화분과 초
  /** @param {number} x @param {number} y */
  const plants = (x, y) => `
      <path d="M${x} ${y} l1.5 -12 h13 l1.5 12 Z" fill="${C.white}"/>
      <g stroke="#7a8a5c" stroke-width="1.3" fill="none" stroke-linecap="round"><path d="M${x + 8} ${y - 12} q-2 -10 -7 -16"/><path d="M${x + 8} ${y - 12} q2 -12 6 -18"/><path d="M${x + 8} ${y - 12} v-20"/></g>
      <g fill="#8a9a68">${[[-1, -26], [3, -22], [13, -28], [11, -21], [8, -31], [6, -24]].map(([dx, dy]) => `<ellipse cx="${x + dx + 1}" cy="${y + dy + 1}" rx="2.6" ry="1.7"/>`).join('')}</g>
      <rect x="${x + 22}" y="${y - 11}" width="8" height="11" rx="1" fill="${C.white}"/>
      <path d="M${x + 26} ${y - 11} v-2.5" stroke="#333" stroke-width=".6"/>
      <ellipse cx="${x + 26}" cy="${y - 15.5}" rx="1.4" ry="2.6" fill="#ffd38f"/>
      <circle cx="${x + 26}" cy="${y - 15}" r="9" fill="${C.warm}" opacity=".25" filter="url(#${u}-mblur)"/>`;

  // 창: 얇은 먹색 틀 + 히노키 창턱
  const mull = `M${WIN.x + WIN.w / 2} ${WIN.y} V${WIN.y + WIN.h} M${WIN.x} ${WIN.y + 98} H${WIN.x + WIN.w}`;
  const frame = `
    <g fill="none" stroke="${C.black}" stroke-width="5">${R(WIN)}<path d="${mull}" stroke-width="2.4"/></g>
    <rect x="${WIN.x - 12}" y="${WIN.y + WIN.h + 2}" width="${WIN.w + 24}" height="10" fill="#000" opacity=".4" ${shadow}/>
    <rect x="${WIN.x - 12}" y="${WIN.y + WIN.h - 1}" width="${WIN.w + 24}" height="8" rx="1.5" fill="url(#${u}-mash)"/>
    <rect x="${WIN.x - 12}" y="${WIN.y + WIN.h - 1}" width="${WIN.w + 24}" height="1.2" fill="#fff" opacity=".35"/>
    ${plants(WIN.x + WIN.w - 46, WIN.y + WIN.h - 1)}
    <path d="M${WIN.x + 14} ${WIN.y + 8} l40 0 l-50 ${WIN.h - 20} l-20 0 Z" fill="#fff" opacity=".035"/>`;
  const frameUnder = `<rect x="${WIN.x - 2}" y="${WIN.y + 4}" width="${WIN.w + 4}" height="${WIN.h}" rx="12" fill="#000" opacity=".35" ${shadow}/>`;

  // 문: 짙은 호두나무색(문틀 없이, 선 톤처럼 문짝만) + 히노키 막대 손잡이, 팻말은 먹색 바탕 흰 글씨
  const sign = k.open ? 'OPEN' : 'BAKING';
  // 호두나무 결: 가늘게 살짝 휘는 세로 결을 옅게. 어두운 결과 밝은 결을 섞고 간격·진하기를 조금씩 다르게
  const grain = Array.from({ length: 15 }, (_, i) => {
    const x = DOOR.x + 4 + i * 7.1 + ((i * 37) % 5) - 2;
    const w = ((i * 53) % 7) / 7 - 0.5;                       // -0.5..0.5: 휘는 방향과 정도
    const top = DOOR.y + 1, bot = DOOR.y + DOOR.h - 1, h = bot - top;
    const d = `M${f(x)} ${top} C${f(x + w * 3)} ${f(top + h * 0.3)} ${f(x - w * 3)} ${f(top + h * 0.65)} ${f(x + w * 1.5)} ${bot}`;
    const dark = i % 3 !== 1;
    return `<path d="${d}" fill="none" stroke="${dark ? '#000' : '#fff'}" stroke-width="${dark ? 0.7 + (i % 2) * 0.5 : 0.6}" opacity="${dark ? 0.14 + (i % 4) * 0.03 : 0.05}"/>`;
  }).join('');
  const door = `
    <rect x="${DOOR.x - 2}" y="${DOOR.y + 2}" width="${DOOR.w + 4}" height="${DOOR.h - 2}" fill="#000" opacity=".35" ${shadow}/>
    <rect x="${DOOR.x}" y="${DOOR.y}" width="${DOOR.w}" height="${DOOR.h}" rx="1.5" fill="url(#${u}-mwalnut)"/>
    ${grain}
    <rect x="${DOOR.x + 18}" y="${DOOR.y}" width="34" height="${DOOR.h}" fill="url(#${u}-msheen)" style="mix-blend-mode:screen"/>
    ${outside('dg')}
    <rect x="${DOOR_GLASS.x}" y="${DOOR_GLASS.y}" width="${DOOR_GLASS.w}" height="${DOOR_GLASS.h}" rx="2" fill="none" stroke="${C.walnutLo}" stroke-width="4"/>
    <rect x="${DOOR.x + 14}" y="${DOOR_GLASS.y + DOOR_GLASS.h + 20}" width="${DOOR.w - 28}" height="62" rx="1.5" fill="none" stroke="#000" stroke-opacity=".18" stroke-width="1.4"/>
    <rect x="${DOOR.x + 14.8}" y="${DOOR_GLASS.y + DOOR_GLASS.h + 20.8}" width="${DOOR.w - 29.6}" height="60.4" rx="1.2" fill="none" stroke="#fff" stroke-opacity=".1"/>
    <rect x="${DOOR.x + 11}" y="${DOOR.y + 118}" width="4" height="64" rx="2" fill="url(#${u}-mash)"/><rect x="${DOOR.x + 11}" y="${DOOR.y + 118}" width="1.2" height="64" rx=".6" fill="#fff" opacity=".35"/>
    <g class="sign"><path d="M${DOOR.x + 34} ${DOOR_GLASS.y + 22} L${DOOR.x + 54} ${DOOR_GLASS.y + 6} L${DOOR.x + 74} ${DOOR_GLASS.y + 22}" fill="none" stroke="${C.ashLo}" stroke-width=".9"/>
      <rect x="${DOOR.x + 24}" y="${DOOR_GLASS.y + 22}" width="60" height="22" rx="2" fill="${C.black}"/>
      <text x="${DOOR.x + 54}" y="${DOOR_GLASS.y + 37}" text-anchor="middle" font-size="${k.open ? 11 : 9}" letter-spacing="2" fill="${k.open ? C.white : '#f0a868'}" font-family="var(--font-sans)" font-weight="600">${sign}</text></g>`;

  // 펜던트: 종이빛 무광 갓, 빛 원뿔, 계산대 위 빛 웅덩이
  const lamp = `
    <path d="M200 ${f(cordTop)} V12" stroke="${C.black}" stroke-width="1.2"/>
    <path d="M150 34 L120 ${COUNTER_Y - 6} H280 L250 34 Z" fill="url(#${u}-mcone)" filter="url(#${u}-mblur)" style="mix-blend-mode:screen" pointer-events="none"/>
    <path d="M180 33 C180 18 189 12 200 12 C211 12 220 18 220 33 Z" fill="url(#${u}-mshade)"/>
    <ellipse cx="200" cy="33" rx="20" ry="2.4" fill="#fff6e4"/>
    <ellipse cx="200" cy="36" rx="28" ry="9" fill="${C.warm}" opacity=".45" filter="url(#${u}-mblur)"/>`;

  // 계산대: 꿀빛 원목 상판 + 그을린 삼나무 세로 널 앞판.
  // 상판은 COUNTER_Y 아래로만 얇게 그리고 불빛도 그 안에 가둔다 (위로 올라오면 손님 윗몸을 덮는다)
  const TOP_H = 6;
  const counter = `
    <rect x="${f(V.x)}" y="${COUNTER_Y}" width="${f(V.w)}" height="${f(VB - COUNTER_Y)}" fill="url(#${u}-mslat)"/>
    <rect x="${f(V.x)}" y="${COUNTER_Y + TOP_H}" width="${f(V.w)}" height="14" fill="#000" opacity=".45" ${shadow}/>
    <rect x="${f(V.x)}" y="${COUNTER_Y}" width="${f(V.w)}" height="${TOP_H}" fill="url(#${u}-mhoney)"/>
    <path d="M${f(V.x)} ${COUNTER_Y + 3} C${f(V.x + V.w * 0.3)} ${COUNTER_Y + 2.4} ${f(V.x + V.w * 0.6)} ${COUNTER_Y + 3.6} ${f(VR)} ${COUNTER_Y + 3}" stroke="${C.honeyLo}" stroke-width=".6" opacity=".5" fill="none"/>
    <rect x="${f(V.x)}" y="${COUNTER_Y}" width="${f(V.w)}" height="1" fill="#fff" opacity=".14"/>
    <clipPath id="${u}-mtop"><rect x="${f(V.x)}" y="${COUNTER_Y}" width="${f(V.w)}" height="${TOP_H}"/></clipPath>
    <g clip-path="url(#${u}-mtop)" style="mix-blend-mode:screen"><ellipse cx="200" cy="${COUNTER_Y + 3}" rx="140" ry="9" fill="${C.warm}" opacity=".4" filter="url(#${u}-mblur)"/></g>
    <rect x="${f(V.x)}" y="${COUNTER_Y + TOP_H}" width="${f(V.w)}" height="1.2" fill="#000" opacity=".5"/>`;

  // 진열: 검은 오븐 철판 + 구겼다 편 유산지. 구김은 자리마다 다르지만 늘 같은 모양이다 (다시 그려도 바뀌지 않게)
  /** @typedef {[number, number]} Pt */
  /** @param {{ x: number, y: number, w: number, h: number }} B @param {number} i 몇 번째 철판 @param {number[]} [oil] 빵이 놓인 높이들 (기름이 밴 자리) */
  const tray = (B, i, oil = []) => {
    const r = mulberry32(90 + i * 13);
    const pt = (/** @type {Pt} */ q) => `${f(q[0])} ${f(q[1])}`;
    const x0 = B.x + 7, y0 = B.y + 8, w = B.w - 14, h = B.h - 16, x1 = x0 + w, y1 = y0 + h;
    // 가장자리: 손으로 자른 듯 살짝 삐뚤하게
    const j = () => (r() - 0.5) * 2;
    /** @type {Pt[]} */
    const edge = [];
    for (let k = 0; k < 5; k++) edge.push([x0 + (w * k) / 5, y0 + j()]);
    for (let k = 0; k < 9; k++) edge.push([x1 + j(), y0 + (h * k) / 9]);
    for (let k = 0; k < 5; k++) edge.push([x1 - (w * k) / 5, y1 + j()]);
    for (let k = 0; k < 9; k++) edge.push([x0 + j(), y1 - (h * k) / 9]);
    const sheet = `M${edge.map(pt).join(' L')} Z`;
    // 구김: 면마다 빛을 아주 조금 다르게 받고, 몇몇 모서리만 접힌 금으로 남는다
    const NX = 3, NY = 5;
    /** @type {Pt[][]} */
    const P = Array.from({ length: NY + 1 }, (_, b) => Array.from({ length: NX + 1 }, (_, a) => /** @type {Pt} */ ([
      x0 - 3 + ((w + 6) * (a + (a % NX ? (r() - 0.5) * 0.8 : 0))) / NX,
      y0 - 3 + ((h + 6) * (b + (b % NY ? (r() - 0.5) * 0.8 : 0))) / NY])));
    let faces = '', folds = '';
    for (let b = 0; b < NY; b++) for (let a = 0; a < NX; a++) {
      const q = [P[b][a], P[b][a + 1], P[b + 1][a + 1], P[b + 1][a]];
      if (r() < 0.5) q.push(/** @type {Pt} */ (q.shift())); // 대각선 방향을 섞는다
      for (const t of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) {
        const v = r() - 0.5;
        faces += `<path d="M${t.map(pt).join(' L')} Z" fill="${v > 0 ? '#fff' : '#3a1f0a'}" opacity="${(Math.abs(v) * 0.13).toFixed(3)}"/>`;
      }
      if (r() < 0.32) folds += `<path d="M${pt(q[0])} L${pt(q[2])}" stroke="${C.fold}" stroke-opacity=".16"/><path d="M${pt(q[0])} L${pt(q[2])}" stroke="#fff" stroke-opacity=".18" transform="translate(.8 .7)"/>`;
    }
    const crumbs = Array.from({ length: 7 }, () => `<circle cx="${f(x0 + 7 + r() * (w - 14))}" cy="${f(y0 + 8 + r() * (h - 16))}" r="${f(0.5 + r() * 0.7)}"/>`).join('');
    // 한 장 걸러 하나씩 오른쪽 아래 귀퉁이가 말려 올라온다
    const c = 14, curl = `M${f(x1 - c)} ${f(y1 + 1)} L${f(x1 + 1)} ${f(y1 - c)} Q${f(x1 - c * 0.55)} ${f(y1 - c * 0.95)} ${f(x1 - c + 1.5)} ${f(y1 - c + 3)} Q${f(x1 - c * 1.1)} ${f(y1 - c * 0.5)} ${f(x1 - c)} ${f(y1 + 1)} Z`;
    const corner = i % 2 ? '' : `<path d="M${f(x1 - c)} ${f(y1 + 2)} L${f(x1 + 2)} ${f(y1 - c)} V${f(y1 + 4)} H${f(x1 - c)} Z" fill="#282523"/>
      <path d="M${f(x1 - c)} ${f(y1 + 1)} L${f(x1 + 1)} ${f(y1 - c)} L${f(x1 - c + 2)} ${f(y1 - c + 3)} Z" fill="#000" opacity=".35" filter="url(#${u}-msoft)"/>
      <path d="${curl}" fill="${C.paper}"/><path d="${curl}" fill="#fff" opacity=".18"/>`;
    return `
    <rect x="${B.x + 1}" y="${B.y + 6}" width="${B.w}" height="${B.h}" rx="8" fill="#000" opacity=".5" ${shadow}/>
    <rect x="${B.x}" y="${B.y}" width="${B.w}" height="${B.h}" rx="8" fill="#5b5550"/>
    <rect x="${B.x + 2.5}" y="${B.y + 2.5}" width="${B.w - 5}" height="${B.h - 5}" rx="6" fill="url(#${u}-mpan)"/>
    <rect x="${B.x + 0.6}" y="${B.y + 0.6}" width="${B.w - 1.2}" height="${B.h - 1.2}" rx="7.4" fill="none" stroke="#fff" stroke-opacity=".2"/>
    <clipPath id="${u}-msheet${i}"><path d="${sheet}"/></clipPath>
    <g transform="rotate(${[-1.3, 0.9, -0.7, 1.4][i % 4]} ${f(B.x + B.w / 2)} ${f(B.y + B.h / 2)})">
      <path d="${sheet}" fill="#000" opacity=".5" transform="translate(0 2.5)" filter="url(#${u}-msoft)"/>
      <path d="${sheet}" fill="${C.paper}"/>
      <g clip-path="url(#${u}-msheet${i})">${faces}<g stroke-width=".7">${folds}</g>
        ${oil.map((y) => `<ellipse cx="${f(B.x + B.w / 2)}" cy="${f(y + 5)}" rx="${f(w * 0.55)}" ry="${oil.length > 1 ? 28 : 38}" fill="url(#${u}-moil)"/>`).join('')}
        <g fill="#6b4120" opacity=".6">${crumbs}</g></g>
      <path d="${sheet}" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width=".7"/>
      ${corner}
    </g>`;
  };

  // 넓은 화면: 왼쪽 레터보드, 오른쪽 애시 선반 (shop.js가 자리를 정해 준다)
  /** @param {number} x @param {number} y @param {number} w @param {number} h @param {string} rows */
  const menu = (x, y, w, h, rows) => `<g class="decor">
    <rect x="${f(x - 4)}" y="${y + 2}" width="${f(w + 8)}" height="${h + 10}" fill="#000" opacity=".4" ${shadow}/>
    <rect x="${f(x - 5)}" y="${y - 5}" width="${f(w + 10)}" height="${h + 10}" rx="2" fill="url(#${u}-mash)"/>
    <rect x="${f(x)}" y="${y}" width="${f(w)}" height="${h}" fill="${C.black}"/>
    <g stroke="#fff" stroke-opacity=".04">${Array.from({ length: Math.floor(h / 6) }, (_, i) => `<path d="M${f(x)} ${y + 3 + i * 6} h${f(w)}"/>`).join('')}</g>
    <path d="M${f(x + 14)} ${y + 24} q${f(w / 4 - 7)} -8 ${f(w / 2 - 14)} 0 t${f(w / 2 - 14)} 0" fill="none" stroke="#efe4d2" stroke-width="2.4" stroke-linecap="round" opacity=".65"/>
    ${rows}</g>`;
  /** @param {number} x @param {number} y @param {number} w */
  const shelf = (x, y, w) => {
    const jar = (/** @type {number} */ cx, /** @type {number} */ ch, /** @type {string} */ body) => `
      <rect x="${f(cx)}" y="${y - ch}" width="22" height="${ch}" rx="7" fill="${body}"/>
      <rect x="${f(cx + 3)}" y="${y - ch}" width="5" height="${ch}" rx="2.5" fill="#fff" opacity=".18"/>
      <rect x="${f(cx + 3)}" y="${y - ch - 4}" width="16" height="5" rx="2" fill="${C.ash}"/>`;
    const vase = (/** @type {number} */ px) => `
      <path d="M${f(px)} ${y} q-4 -10 2 -18 h8 q6 8 2 18 Z" fill="${C.white}"/>
      <g stroke="#7a8a5c" stroke-width="1.2" fill="none" stroke-linecap="round"><path d="M${f(px + 6)} ${y - 18} q-6 -14 -12 -22"/><path d="M${f(px + 6)} ${y - 18} q4 -16 10 -24"/><path d="M${f(px + 6)} ${y - 18} v-28"/></g>
      <g fill="#8a9a68">${[[-6, -36], [-3, -30], [0, -44], [5, -38], [10, -32], [13, -40]].map(([dx, dy]) => `<ellipse cx="${f(px + 6 + dx)}" cy="${y + dy}" rx="3" ry="2"/>`).join('')}</g>`;
    const items = jar(x + 10, 34, C.white) + jar(x + 40, 26, C.walnut) + (w > 118 ? vase(x + w - 34) : '');
    return `<g class="decor">
      <rect x="${x}" y="${y + 4}" width="${f(w)}" height="10" fill="#000" opacity=".4" ${shadow}/>
      ${items}
      <rect x="${x}" y="${y}" width="${f(w)}" height="8" rx="1" fill="url(#${u}-mash)"/>
      <rect x="${x}" y="${y}" width="${f(w)}" height="1.4" fill="#fff" opacity=".35"/>
      <path d="M${x + 18} ${y + 8} v10 h8 M${f(x + w - 18)} ${y + 8} v10 h-8" fill="none" stroke="${C.black}" stroke-width="2.4"/></g>`;
  };

  // 길게 이어지면: 계산대 안쪽 애시 선반
  /** @param {number} SY @param {string} items */
  const under = (SY, items) => `<g class="decor">
    <rect x="${f(V.x)}" y="${SY}" width="${f(V.w)}" height="${f(VB - SY)}" fill="#1f1915"/>
    ${items}
    <rect x="${f(V.x)}" y="${SY}" width="${f(V.w)}" height="6" fill="url(#${u}-mash)"/>
    <rect x="${f(V.x)}" y="${SY + 6}" width="${f(V.w)}" height="8" fill="#000" opacity=".4" ${shadow}/></g>`;

  return { defs, wall, ceiling, frame, frameUnder, door, bellColor: `url(#${u}-mbrass)`, bellClapper: '#7a5626', brassLo: '#a8874f', lamp, counter, tray, menu, shelf, under, doorLeaf: C.walnut, doorLeafHi: C.walnutHi };
}
