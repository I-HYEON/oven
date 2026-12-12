import { palette, crust } from '../../bake/bread.js';
import { nid, f1 } from './shared.js';

// ============================================================
// Ember — 어두운 주방과 오븐 불빛. 빵은 계단식 색 + 겹 레이어.
// ============================================================
const STEPS = 6; // 갈변을 몇 단계로 나눌지

// 몸체 안쪽에 겹쳐 올리는 레이어들 (아래 → 위)
//   dy: 위로 올리는 정도(높이 비율), sx/sy: 축소 비율, dx: 빛 방향(왼쪽 위) 쏠림, step: 밝기 단계 차
const EMBER_LAYERS = [
  { sx: 1, sy: 1, dy: 0.2, dx: 0, step: 0 },
  { sx: 0.8, sy: 0.66, dy: 0.16, dx: -0.03, step: -1 },
  { sx: 0.5, sy: 0.34, dy: 0.26, dx: -0.08, step: -2 },
];

export const ember = {
  id: 'ember',
  name: 'Ember',
  ko: '불씨',
  desc: '어두운 주방에 오븐 불빛만. 빵은 색종이를 겹친 듯 계단식으로 익어요.',
  bg: '#16100d',
  ink: '#e9d9c8',
  sub: '#8a7262',
  defs: (u) => `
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
      <stop offset="0" stop-color="#8f7254"/><stop offset="1" stop-color="#5a4433"/>
    </linearGradient>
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
    <rect width="400" height="${L.H}" fill="#16100d"/>
    <rect x="20" y="20" width="360" height="${L.bodyH}" rx="30" fill="#221813"/>
    <rect x="20.5" y="20.5" width="359" height="${L.bodyH - 1}" rx="29.5" fill="none" stroke="#ffffff" stroke-opacity=".05"/>
    <text x="48" y="52" font-size="13" letter-spacing="4" fill="#7c6556" font-family="var(--font-sans)">oven</text>
    <circle class="heat" cx="282" cy="47" r="3" fill="#ff8a45" filter="url(#${u}-glow)"/>
    <circle cx="330" cy="47" r="15" fill="#1a1310" stroke="#ffffff" stroke-opacity=".08"/>
    <line class="dial-hand" data-c="330 47" x1="330" y1="47" x2="330" y2="36" stroke="#ff9a52" stroke-width="2.4" stroke-linecap="round"/>
    <rect x="50" y="82" width="300" height="${L.winH + 10}" rx="17" fill="#0c0806"/>
    <g class="heat flicker">
      <rect x="55" y="87" width="290" height="${L.winH}" rx="13" fill="url(#${u}-win)"/>
      <path d="M80 101 H320" stroke="#ff6d2e" stroke-width="2.6" stroke-linecap="round" filter="url(#${u}-glow)"/>
      <path d="M80 ${L.winBottom - 9} H320" stroke="#ff6d2e" stroke-width="2.6" stroke-linecap="round" filter="url(#${u}-glow)" opacity=".8"/>
    </g>
    ${L.trays.map((y, i) => `
      <g class="tray" data-i="${i}">
        <line x1="68" x2="332" y1="${y + 1.5}" y2="${y + 1.5}" stroke="#3b2b22" stroke-width="3" stroke-linecap="round"/>
        <circle class="tray-dot" cx="61" cy="${y + 1.5}" r="2.6" fill="#ff9a52"/>
      </g>`).join('')}`,
  front: (u, L) => `
    <rect class="cool" x="55" y="87" width="290" height="${L.winH}" rx="13" fill="#0b0706"/>
    <path d="M78 87 L128 87 L88 ${L.winBottom} L58 ${L.winBottom} Z" fill="#fff" opacity=".035"/>
    <rect x="50" y="82" width="300" height="${L.winH + 10}" rx="17" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="2"/>
    <rect width="400" height="${L.H}" filter="url(#${u}-grain)" opacity=".11" style="mix-blend-mode:overlay"/>`,
  // 위에서 내려다본 트레이: 어두운 금속 테두리 + 유산지. box는 viewBox 크기
  tray: (u, B) => {
    const x = B.x + 8, y = B.y + 8, w = B.w - 16, h = B.h - 16;
    return `
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="20" fill="#2a1d16"/>
    <rect x="${x + 1}" y="${y + 1}" width="${w - 2}" height="${h - 2}" rx="19" fill="none" stroke="#ffd59a" stroke-opacity=".09"/>
    <rect x="${x + 12}" y="${y + 12}" width="${w - 24}" height="${h - 24}" rx="10" fill="#1d1410"/>
    <path d="M${x + 22} ${y + 20} L${x + w - 18} ${y + 24} L${x + w - 22} ${y + h - 18} L${x + 18} ${y + h - 22} Z" fill="url(#${u}-paper)"/>
    <g fill="none" stroke="#4e3a2b" stroke-width="1" opacity=".5">
      <path d="M${x + 60} ${y + 22} l14 60 l-6 40"/>
      <path d="M${x + w - 70} ${y + h - 21} l-10 -50 l18 -36"/>
      <path d="M${x + 20} ${y + h * 0.6} l70 -8"/>
    </g>`;
  },
  // 트레이 위에 비치는 오븐 불빛 (빵 위에 덮는다)
  light: (u, B) => `
    <rect x="${B.x + 8}" y="${B.y + 8}" width="${B.w - 16}" height="${B.h - 16}" rx="20" fill="url(#${u}-lamp)" style="mix-blend-mode:soft-light"/>
    <rect x="${B.x + 8}" y="${B.y + 8}" width="${B.w - 16}" height="${B.h - 16}" rx="20" filter="url(#${u}-grain)" opacity=".1" style="mix-blend-mode:overlay"/>`,
  // 오븐 안을 위에서 들여다볼 때: 가장자리는 어둡고, 아래 열선에서 주황빛이 올라온다
  inside: (u, B) => {
    const x0 = B.x + 44, x1 = B.x + B.w - 44, yt = B.y + 18, yb = B.y + B.h - 18;
    return `
    <rect x="${B.x + 8}" y="${B.y + 8}" width="${B.w - 16}" height="${B.h - 16}" rx="20" fill="url(#${u}-vig)"/>
    <rect x="${B.x + 8}" y="${B.y + 8}" width="${B.w - 16}" height="${B.h - 16}" rx="20" fill="url(#${u}-under)" style="mix-blend-mode:screen"/>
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
        for (const Ly of EMBER_LAYERS) {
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

