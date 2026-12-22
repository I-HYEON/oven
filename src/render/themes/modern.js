import { palette, crust } from '../../bake/bread.js';
import { nid, f1 } from './shared.js';

// ============================================================
// Modern — 해 질 녘의 따뜻한 주방: 흙빛 정사각 타일 벽 앞 스테인리스 오븐과 오븐 불빛. 빵은 계단식 색 + 겹 레이어.
// ============================================================
const STEPS = 6; // 갈변을 몇 단계로 나눌지

// 몸체 안쪽에 겹쳐 올리는 레이어들 (아래 → 위)
//   dy: 위로 올리는 정도(높이 비율), sx/sy: 축소 비율, dx: 빛 방향(왼쪽 위) 쏠림, step: 밝기 단계 차
const LAYERS = [
  { sx: 1, sy: 1, dy: 0.2, dx: 0, step: 0 },
  { sx: 0.8, sy: 0.66, dy: 0.16, dx: -0.03, step: -1 },
  { sx: 0.5, sy: 0.34, dy: 0.26, dx: -0.08, step: -2 },
];

// ---------- 오븐 몸체와 트레이: 차가운 스테인리스 ----------
// 몸체 rx 12, 창 rx 6, 오븐 안 선반은 시트팬 옆면, 위에서 본 트레이는 스테인리스 시트팬(유산지).
// 빛은 오븐 불빛(주황)만 받는다. 불빛 반사는 .heat 클래스라 문이 열리면(탭을 떠나면) 함께 식는다.
const BODY_R = 12;
const WIN_R = 6;      // 창 안쪽 (clipPath도 이 값)
const BEZEL_R = 9;    // 창 테두리
const PAN_R = 8;      // 위에서 본 시트팬

// 차가운 헤어라인 스테인리스. 금속 반사(metal)와 결(brush) 세기는 여기서 조절한다
const STEEL = {
  body: ['#868a8f', '#6e7277', '#5a5e63', '#484b50'], brush: 0.32, hi: '#ffffff', edge: 0.45,
  knob: ['#c3c7cb', '#74787d', '#3b3e42'], knobCore: '#2c2f33',
  pan: ['#a2a6aa', '#72767a', '#505457'], floor: '#5a5e62', rim: 0.4,
  side: ['#d2d6da', '#7b7f83', '#3b3e42'], sideHi: '#ffffff',
  label: '#2f3236', seam: 0.18, bezel: 0.18, metal: 1,
};

// 금속 defs: 몸체 그라디언트, 가로 결, 금속 반사, 노브, 시트팬
// 금속 반사(metal): 스테인리스는 주변을 흐릿하게 비춘다. 세로로 밝은 띠와 어두운 띠가 번갈아 서고(spec),
// 위쪽에는 천장 불빛이 가로 띠로 비친다(band). metal = 0이면 반사 없음
const steelDefs = (u, P) => `
  <linearGradient id="${u}-steel" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${P.body[0]}"/>
    <stop offset=".08" stop-color="${P.body[1]}"/>
    <stop offset=".6" stop-color="${P.body[2]}"/>
    <stop offset="1" stop-color="${P.body[3]}"/>
  </linearGradient>
  <linearGradient id="${u}-edge" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${P.hi}" stop-opacity="${P.edge}"/>
    <stop offset=".12" stop-color="${P.hi}" stop-opacity=".04"/>
    <stop offset=".88" stop-color="#000" stop-opacity="0"/>
    <stop offset="1" stop-color="#000" stop-opacity=".45"/>
  </linearGradient>
  <filter id="${u}-brush" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency=".004 .7" numOctaves="2" seed="7" stitchTiles="stitch"/>
    <feColorMatrix type="saturate" values="0"/>
    <feComponentTransfer>
      <feFuncR type="linear" slope="2.4" intercept="-.7"/><feFuncG type="linear" slope="2.4" intercept="-.7"/><feFuncB type="linear" slope="2.4" intercept="-.7"/>
    </feComponentTransfer>
  </filter>
  <linearGradient id="${u}-spec" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#000" stop-opacity="${0.32 * P.metal}"/>
    <stop offset=".1" stop-color="#fff" stop-opacity="0"/>
    <stop offset=".24" stop-color="#fff" stop-opacity="${0.26 * P.metal}"/>
    <stop offset=".34" stop-color="#fff" stop-opacity="${0.05 * P.metal}"/>
    <stop offset=".5" stop-color="#000" stop-opacity="${0.12 * P.metal}"/>
    <stop offset=".66" stop-color="#fff" stop-opacity="${0.04 * P.metal}"/>
    <stop offset=".76" stop-color="#fff" stop-opacity="${0.16 * P.metal}"/>
    <stop offset=".88" stop-color="#fff" stop-opacity="0"/>
    <stop offset="1" stop-color="#000" stop-opacity="${0.36 * P.metal}"/>
  </linearGradient>
  <linearGradient id="${u}-band" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#fff" stop-opacity="0"/>
    <stop offset=".1" stop-color="#fff" stop-opacity="${0.14 * P.metal}"/>
    <stop offset=".2" stop-color="#fff" stop-opacity="0"/>
    <stop offset=".88" stop-color="#fff" stop-opacity="0"/>
    <stop offset=".96" stop-color="#fff" stop-opacity="${0.08 * P.metal}"/>
    <stop offset="1" stop-color="#fff" stop-opacity="0"/>
  </linearGradient>
  <radialGradient id="${u}-knob" cx="38%" cy="30%" r="80%">
    <stop offset="0" stop-color="${P.knob[0]}"/>
    <stop offset=".55" stop-color="${P.knob[1]}"/>
    <stop offset="1" stop-color="${P.knob[2]}"/>
  </radialGradient>
  <linearGradient id="${u}-pan" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${P.pan[0]}"/>
    <stop offset=".5" stop-color="${P.pan[1]}"/>
    <stop offset="1" stop-color="${P.pan[2]}"/>
  </linearGradient>
  <linearGradient id="${u}-panside" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${P.side[0]}"/>
    <stop offset=".3" stop-color="${P.side[1]}"/>
    <stop offset="1" stop-color="${P.side[2]}"/>
  </linearGradient>`;

// 금속 노브: 톱니 결 테두리 + 바늘 (바늘은 .dial-hand 그대로)
const knob = (u, P, cx, cy, r) => `
  <circle cx="${cx}" cy="${cy + 1.5}" r="${r}" fill="#000" opacity=".45"/>
  <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${u}-knob)"/>
  ${P.metal ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${u}-spec)"/>` : ''}
  <circle cx="${cx}" cy="${cy}" r="${r - 1}" fill="none" stroke="#fff" stroke-opacity=".14" stroke-width="1.6" stroke-dasharray="1.2 1.6"/>
  <circle cx="${cx}" cy="${cy}" r="${r - 4}" fill="${P.knobCore}" stroke="#fff" stroke-opacity=".06"/>
  <line class="dial-hand" data-c="${cx} ${cy}" x1="${cx}" y1="${cy}" x2="${cx}" y2="${cy - r + 5}" stroke="#ff9a52" stroke-width="2.2" stroke-linecap="round"/>`;

// 스테인리스 몸체 (금속 결 + 위 가장자리 빛 + 아래 그림자)
const steelBody = (u, P, L) => `
  <rect x="20" y="22" width="360" height="${L.bodyH}" rx="${BODY_R}" fill="#000" opacity=".5" filter="url(#${u}-soft)"/>
  <rect x="20" y="20" width="360" height="${L.bodyH}" rx="${BODY_R}" fill="url(#${u}-steel)"/>
  <rect x="20" y="20" width="360" height="${L.bodyH}" rx="${BODY_R}" filter="url(#${u}-brush)" opacity="${P.brush}" style="mix-blend-mode:overlay"/>
  ${P.metal ? `<rect x="20" y="20" width="360" height="${L.bodyH}" rx="${BODY_R}" fill="url(#${u}-spec)"/>
  <rect x="20" y="20" width="360" height="${L.bodyH}" rx="${BODY_R}" fill="url(#${u}-band)"/>` : ''}
  <rect x="20.5" y="20.5" width="359" height="${L.bodyH - 1}" rx="${BODY_R - 0.5}" fill="none" stroke="url(#${u}-edge)"/>`;

// 창 아래 금속에 비친 불빛: 번진 타원 (문이 열리면 .heat로 함께 식는다)
const reflect = (u, L) => `
  <ellipse class="heat" cx="200" cy="${L.winBottom + 11}" rx="150" ry="7" fill="#ff8a45" opacity=".2" filter="url(#${u}-soft)" style="mix-blend-mode:screen"/>`;

// 오븐 창 안: 불빛과 열선
const windowGlow = (u, L) => `
  <g class="heat flicker">
    <rect x="55" y="87" width="290" height="${L.winH}" rx="${WIN_R}" fill="url(#${u}-win)"/>
    <path d="M80 101 H320" stroke="#ff6d2e" stroke-width="2.6" stroke-linecap="round" filter="url(#${u}-glow)"/>
    <path d="M80 ${L.winBottom - 9} H320" stroke="#ff6d2e" stroke-width="2.6" stroke-linecap="round" filter="url(#${u}-glow)" opacity=".8"/>
  </g>`;

// 앞에서 본 시트팬: 얇은 금속 판 옆면 + 위 가장자리 빛. 빵 바닥이 y에 닿는다
const panSide = (u, P, L) => L.trays.map((y, i) => `
  <g class="tray" data-i="${i}">
    <rect x="70" y="${y - 0.5}" width="260" height="6" rx="2" fill="url(#${u}-panside)"/>
    ${P.metal ? `<rect x="70" y="${y - 0.5}" width="260" height="6" rx="2" fill="url(#${u}-spec)"/>` : ''}
    <line x1="72" x2="328" y1="${y}" y2="${y}" stroke="${P.sideHi}" stroke-opacity=".35" stroke-width="1"/>
    <circle class="tray-dot" cx="61" cy="${y + 2.5}" r="2.6" fill="#ff9a52"/>
  </g>`).join('');

const front = (u, L) => `
  <rect class="cool" x="55" y="87" width="290" height="${L.winH}" rx="${WIN_R}" fill="#0b0706"/>
  <path d="M78 87 L128 87 L88 ${L.winBottom} L58 ${L.winBottom} Z" fill="#fff" opacity=".035"/>
  <rect x="20" y="20" width="360" height="${L.bodyH}" rx="${BODY_R}" filter="url(#${u}-grain)" opacity=".09" style="mix-blend-mode:overlay"/>`;

// 유산지: 팬이 살짝 비치는 반투명한 회백색(굽기 전 반죽보다 한 톤 어둡고 차갑게) + 구김(빛 받은 요철) + 접힌 자국 + 은은한 광택
const paper = (/** @type {string} */ u, /** @type {string} */ d, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => {
  const fold = (/** @type {string} */ p) => `<path d="${p}" stroke="#8f8676" stroke-width="1.1" opacity=".45"/><path d="${p}" stroke="#fff" stroke-width=".8" opacity=".5" transform="translate(1.1 .6)"/>`;
  return `
  <path d="${d}" fill="#000" opacity=".35" transform="translate(0 1.5)"/>
  <path d="${d}" fill="url(#${u}-paper)"/>
  <path d="${d}" fill="#fff" filter="url(#${u}-crinkle)" opacity=".4" style="mix-blend-mode:multiply"/>
  <g fill="none" stroke-linecap="round">
    ${fold(`M${x + 60} ${y + 22} l14 60 l-6 40`)}
    ${fold(`M${x + w - 70} ${y + h - 21} l-10 -50 l18 -36`)}
    ${fold(`M${x + 20} ${y + h * 0.6} l70 -8`)}
  </g>
  <path d="${d}" fill="url(#${u}-sheen)"/>
  <path d="${d}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width=".8"/>`;
};

// 위에서 본 스테인리스 시트팬: 말린 테두리(밝은 선·어두운 선) + 바닥 + 유산지
const tray = (P) => (u, B) => {
  const x = B.x + 8, y = B.y + 8, w = B.w - 16, h = B.h - 16;
  return `
  <rect x="${x}" y="${y + 3}" width="${w}" height="${h}" rx="${PAN_R}" fill="#000" opacity=".55" filter="url(#${u}-soft)"/>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${PAN_R}" fill="url(#${u}-pan)"/>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${PAN_R}" filter="url(#${u}-brush)" opacity="${P.brush}" style="mix-blend-mode:overlay"/>
  ${P.metal ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${PAN_R}" fill="url(#${u}-spec)"/>` : ''}
  <rect x="${x + 1.5}" y="${y + 1.5}" width="${w - 3}" height="${h - 3}" rx="${PAN_R - 1.5}" fill="none" stroke="${P.hi}" stroke-opacity="${P.rim}" stroke-width="1.5"/>
  <rect x="${x + 9}" y="${y + 9}" width="${w - 18}" height="${h - 18}" rx="4" fill="#000" opacity=".5"/>
  <rect x="${x + 11}" y="${y + 11}" width="${w - 22}" height="${h - 22}" rx="3" fill="${P.floor}"/>
  <rect x="${x + 11}" y="${y + 11}" width="${w - 22}" height="${h - 22}" rx="3" filter="url(#${u}-brush)" opacity="${P.brush}" style="mix-blend-mode:overlay"/>
  ${P.metal ? `<rect x="${x + 11}" y="${y + 11}" width="${w - 22}" height="${h - 22}" rx="3" fill="url(#${u}-spec)"/>` : ''}
  ${paper(u, `M${x + 22} ${y + 20} L${x + w - 18} ${y + 24} L${x + w - 22} ${y + h - 18} L${x + 18} ${y + h - 22} Z`, x, y, w, h)}`;
};


export const modern = {
  id: 'modern',
  name: 'Modern',
  ko: '모던',
  desc: '해 질 녘의 따뜻한 주방. 흙빛 타일 벽, 히노키 원목, 짙은 호두나무 문, 그리고 오븐 불빛.',
  bg: '#7f6a55',
  ink: '#fbf1e4',
  sub: '#ecdcc6',
  winR: WIN_R,
  defs: (u) => steelDefs(u, STEEL) + `
    <radialGradient id="${u}-win" cx="50%" cy="68%" r="78%">
      <stop offset="0" stop-color="#ffb867" stop-opacity=".62"/>
      <stop offset=".5" stop-color="#d4541f" stop-opacity=".28"/>
      <stop offset="1" stop-color="#1a0f0b" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="${u}-rim" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffd59a" stop-opacity=".7"/>
      <stop offset=".45" stop-color="#ffd59a" stop-opacity="0"/>
    </linearGradient>
    <filter id="${u}-blur" x="-20%" y="-200%" width="140%" height="500%"><feGaussianBlur stdDeviation="3.5"/></filter>
    <filter id="${u}-ds" x="-20%" y="-30%" width="140%" height="170%">
      <feDropShadow dx="0" dy="1.4" stdDeviation="1.2" flood-color="#1c0700" flood-opacity=".45"/>
    </filter>
    <filter id="${u}-glow" x="-10%" y="-400%" width="120%" height="900%">
      <feGaussianBlur stdDeviation="3.2" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <linearGradient id="${u}-paper" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#e0d8c9"/><stop offset=".55" stop-color="#d2c9b8"/><stop offset="1" stop-color="#bdb3a1"/>
    </linearGradient>
    <linearGradient id="${u}-sheen" x1="0" y1="0" x2="1" y2=".6">
      <stop offset=".15" stop-color="#fff" stop-opacity="0"/><stop offset=".35" stop-color="#fff" stop-opacity=".22"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    <filter id="${u}-crinkle" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency=".022 .034" numOctaves="4" seed="11" result="n"/>
      <feDiffuseLighting in="n" surfaceScale="4.5" lighting-color="#fff" result="l"><feDistantLight azimuth="235" elevation="48"/></feDiffuseLighting>
      <feComposite in="l" in2="SourceAlpha" operator="in"/>
    </filter>
    <radialGradient id="${u}-vig" cx="50%" cy="55%" r="72%">
      <stop offset=".45" stop-color="#0b0503" stop-opacity="0"/>
      <stop offset="1" stop-color="#0b0503" stop-opacity=".78"/>
    </radialGradient>
    <linearGradient id="${u}-under" x1="0" y1="1" x2="0" y2="0">
      <stop offset="0" stop-color="#ff7a2e" stop-opacity=".55"/>
      <stop offset=".55" stop-color="#ff9a52" stop-opacity=".14"/>
      <stop offset="1" stop-color="#ff9a52" stop-opacity="0"/>
    </linearGradient>
    <filter id="${u}-soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5"/></filter>
    <radialGradient id="${u}-lamp" cx="32%" cy="22%" r="90%">
      <stop offset="0" stop-color="#ffcf8f" stop-opacity=".22"/>
      <stop offset=".6" stop-color="#ff9a52" stop-opacity=".05"/>
      <stop offset="1" stop-color="#000" stop-opacity=".25"/>
    </radialGradient>
    <filter id="${u}-grain" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4" stitchTiles="stitch"/>
      <feColorMatrix type="saturate" values="0"/>
    </filter>`,
  back: (u, L) => `
    ${steelBody(u, STEEL, L)}
    <line x1="21" x2="379" y1="66.5" y2="66.5" stroke="#000" stroke-opacity=".45"/>
    <line x1="21" x2="379" y1="67.5" y2="67.5" stroke="${STEEL.hi}" stroke-opacity="${STEEL.seam}"/>
    <text x="44" y="49" font-size="12" letter-spacing="4" fill="${STEEL.label}" font-family="var(--font-sans)">oven</text>
    <circle class="heat" cx="286" cy="44" r="2.6" fill="#ff8a45" filter="url(#${u}-glow)"/>
    ${knob(u, STEEL, 330, 44, 14)}
    ${reflect(u, L)}
    <rect x="50" y="82" width="300" height="${L.winH + 10}" rx="${BEZEL_R}" fill="#0c0806"/>
    <rect x="49.5" y="81.5" width="301" height="${L.winH + 11}" rx="${BEZEL_R + 0.5}" fill="none" stroke="${STEEL.hi}" stroke-opacity="${STEEL.bezel}"/>
    ${windowGlow(u, L)}
    ${panSide(u, STEEL, L)}`,
  front,
  // 위에서 내려다본 트레이: 스테인리스 시트팬 + 유산지. box는 viewBox 크기
  tray: tray(STEEL),
  // 트레이 위에 비치는 오븐 불빛 (빵 위에 덮는다)
  light: (u, B) => `
    <rect x="${B.x + 8}" y="${B.y + 8}" width="${B.w - 16}" height="${B.h - 16}" rx="${PAN_R}" fill="url(#${u}-lamp)" style="mix-blend-mode:soft-light"/>
    <rect x="${B.x + 8}" y="${B.y + 8}" width="${B.w - 16}" height="${B.h - 16}" rx="${PAN_R}" filter="url(#${u}-grain)" opacity=".1" style="mix-blend-mode:overlay"/>`,
  // 오븐 안을 위에서 들여다볼 때: 가장자리는 어둡고, 아래 열선에서 주황빛이 올라온다
  inside: (u, B) => {
    const x0 = B.x + 44, x1 = B.x + B.w - 44, yt = B.y + 18, yb = B.y + B.h - 18;
    return `
    <rect x="${B.x + 8}" y="${B.y + 8}" width="${B.w - 16}" height="${B.h - 16}" rx="${PAN_R}" fill="url(#${u}-vig)"/>
    <rect x="${B.x + 8}" y="${B.y + 8}" width="${B.w - 16}" height="${B.h - 16}" rx="${PAN_R}" fill="url(#${u}-under)" style="mix-blend-mode:screen"/>
    <g class="flicker" stroke="#ff6d2e" stroke-width="2.6" stroke-linecap="round" filter="url(#${u}-glow)">
      <path d="M${x0} ${yt} H${x1}" opacity=".7"/>
      <path d="M${x0} ${yb} H${x1}"/>
    </g>`;
  },
  // 앱의 진열대 시트용: 배경 없이 선반만
  plank: () => `<line x1="24" x2="376" y1="81" y2="81" stroke="#4a372c" stroke-width="3" stroke-linecap="round"/>`,
  shelf: (u) => `
    <rect width="400" height="100" fill="#16100d"/>
    <line x1="24" x2="376" y1="80.5" y2="80.5" stroke="#3b2b22" stroke-width="3" stroke-linecap="round"/>
    <rect width="400" height="100" filter="url(#${u}-grain)" opacity=".1" style="mix-blend-mode:overlay"/>`,
  bread(g, u) {
    const q = Math.round(g.st.brown * STEPS) / STEPS;
    const at = (k) => crust(Math.min(1, Math.max(0, q + k / STEPS)));
    const pal = palette(q);
    let s = '';
    for (const p of g.parts) {
      if (p.role === 'drop') {
        s += `<path d="${p.d}" transform="translate(4 7)" fill="#000" opacity=".5" filter="url(#${u}-soft)"/>`;
      } else if (p.role === 'shadow') {
        s += `<ellipse cx="${p.cx}" cy="0" rx="${p.rx}" ry="4" fill="#000" opacity=".55" filter="url(#${u}-blur)"/>`;
      } else if (p.role === 'body') {
        const bx = p.box, cid = nid(u + 'b');
        // 가장 진한 단계가 바닥 띠가 되고, 위로 갈수록 한 단계씩 밝아진다
        let layers = '';
        for (const Ly of LAYERS) {
          const cx = bx.cx + bx.w * Ly.dx, cy = bx.cy - bx.h * Ly.dy;
          const tf = `translate(${f1(cx)} ${f1(cy)}) scale(${Ly.sx} ${Ly.sy}) translate(${f1(-bx.cx)} ${f1(-bx.cy)})`;
          layers += `<path d="${p.d}" fill="${at(Ly.step)}" transform="${tf}" filter="url(#${u}-ds)"/>`;
        }
        s += `<clipPath id="${cid}"><path d="${p.d}"/></clipPath>
          <path d="${p.d}" fill="${at(1)}" filter="url(#${u}-ds)"/>
          <g clip-path="url(#${cid})">${layers}</g>
          <path class="heat" d="${p.d}" fill="none" stroke="url(#${u}-rim)" stroke-width="1.2"/>`;
      } else if (p.role === 'score') {
        s += `<path d="${p.d}" fill="${pal.crumb}" filter="url(#${u}-ds)"/><path d="${p.ear}" fill="none" stroke="${at(1)}" stroke-width="1.6" stroke-linecap="round"/>`;
      } else if (p.role === 'layer') {
        s += `<path d="${p.d}" fill="none" stroke="${at(1)}" stroke-width="1.8" stroke-linecap="round"/>`;
      } else if (p.role === 'chip') {
        s += `<path d="${p.d}" fill="${pal.chip}" filter="url(#${u}-ds)"/>`;
      } else if (p.role === 'flour') {
        s += `<g fill="#fff8ee" opacity=".7">${p.dots.filter((_, i) => i % 2 === 0).map((d) => `<circle cx="${f1(d.x)}" cy="${f1(d.y)}" r="${(d.r * 1.2).toFixed(2)}"/>`).join('')}</g>`;
      }
    }
    return s;
  },
};

