import { lerp, smoothstep, mulberry32 } from '../../core/util.js';
import { nid, f1 } from './shared.js';

// ============================================================
// Line — 모노 라인 드로잉, 손 떨림 + 해칭 + 수채 한 방울
// ============================================================
const LI = '#2b2521', LP = '#f6f0e5';
function hatch(box, spacing, deg, seed) {
  const rng = mulberry32(seed);
  const a = (deg * Math.PI) / 180, dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx;
  const R = Math.hypot(box.w, box.h) / 2 + 2;
  let d = '';
  for (let s = -R; s <= R; s += spacing) {
    const o = s + (rng() - 0.5) * spacing * 0.35;
    const px = box.cx + nx * o, py = box.cy + ny * o;
    d += `M${f1(px - dx * R)} ${f1(py - dy * R)}L${f1(px + dx * R)} ${f1(py + dy * R)}`;
  }
  return d;
}
export const line = {
  id: 'line',
  name: 'Line',
  ko: '선',
  desc: '잉크 한 자루와 수채 한 방울. 구울수록 해칭이 촘촘해져요.',
  bg: LP,
  ink: LI,
  sub: '#8f8478',
  defs: (u) => `
    <filter id="${u}-wob" x="-5%" y="-5%" width="110%" height="110%">
      <feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="5" result="t"/>
      <feDisplacementMap in="SourceGraphic" in2="t" scale="2.4" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
    <filter id="${u}-wash" x="-10%" y="-10%" width="120%" height="120%">
      <feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="3" seed="8" result="t"/>
      <feDisplacementMap in="SourceGraphic" in2="t" scale="7" xChannelSelector="R" yChannelSelector="G"/>
    </filter>`,
  back: (u, L) => `
    <rect width="400" height="${L.H}" fill="${LP}"/>
    <g filter="url(#${u}-wob)" fill="none" stroke="${LI}" stroke-linecap="round" stroke-linejoin="round">
      <rect x="20" y="20" width="360" height="${L.bodyH}" rx="30" stroke-width="1.7"/>
      <rect x="23" y="23.5" width="355" height="${L.bodyH - 4}" rx="29" stroke-width=".8" opacity=".35"/>
      <rect x="50" y="82" width="300" height="${L.winH + 10}" rx="17" stroke-width="1.6"/>
      ${L.trays.map((y, i) => `
        <g class="tray" data-i="${i}">
          <line x1="68" x2="332" y1="${y + 1.5}" y2="${y + 1.5}" stroke-width="1.6"/>
          <path class="tray-dot" d="M57 ${y - 2.5} l5 4 l-5 4" stroke="#d9652b" stroke-width="1.6"/>
        </g>`).join('')}
      <circle cx="330" cy="47" r="14" stroke-width="1.5"/>
      <g class="heat" stroke="#d9652b" stroke-width="1.4">
        <path d="M80 101 H320" stroke-dasharray="1 7" stroke-width="2.6"/>
        <path d="M80 ${L.winBottom - 9} H320" stroke-dasharray="1 7" stroke-width="2.6"/>
        <path d="M276 41 l-3 -4 M282 39 v-5 M288 41 l3 -4"/>
        <circle cx="282" cy="47" r="2.6" fill="#d9652b" stroke="none"/>
      </g>
      <line class="dial-hand" data-c="330 47" x1="330" y1="47" x2="330" y2="37" stroke-width="2"/>
    </g>
    <text x="48" y="54" font-size="18" font-style="italic" fill="${LI}" font-family="var(--font-serif)">oven</text>`,
  front: () => ``,
  plank: (u) => `<g filter="url(#${u}-wob)" stroke="${LI}" stroke-linecap="round"><line x1="24" x2="376" y1="81" y2="81" stroke-width="1.6"/><line x1="30" x2="370" y1="84" y2="84" stroke-width=".7" opacity=".4"/></g>`,
  shelf: (u) => `
    <rect width="400" height="100" fill="${LP}"/>
    <g filter="url(#${u}-wob)" stroke="${LI}" stroke-linecap="round"><line x1="24" x2="376" y1="81" y2="81" stroke-width="1.6"/><line x1="30" x2="370" y1="84" y2="84" stroke-width=".7" opacity=".4"/></g>`,
  bread(g, u) {
    const b = g.st.brown, pal = g.pal;
    // 덩어리가 많은 빵(크루아상)은 해칭을 성기게 해서 뭉개지지 않게
    const many = g.parts.filter((p) => p.role === 'body').length > 3;
    const sp = many ? 1.6 : 1;
    let wash = '', ink = '';
    let i = 0;
    for (const p of g.parts) {
      i++;
      if (p.role === 'shadow') {
        ink += `<path d="M${p.cx - p.rx * 0.9} 3 H${p.cx + p.rx * 0.85} M${p.cx - p.rx * 0.6} 6 H${p.cx + p.rx * 0.5}" stroke="${LI}" stroke-width=".9" opacity=".55"/>`;
      } else if (p.role === 'body') {
        wash += `<path d="${p.d}" fill="${pal.crust}" opacity="${(0.25 + 0.45 * b).toFixed(2)}" transform="translate(2.5 1.5)"/>`;
        const cid = nid(u + 'c'), lid = nid(u + 'l');
        const bx = p.box;
        let hz = '';
        if (b > 0.12) hz += `<path d="${hatch(bx, lerp(11, 3.4, smoothstep(0.12, 1, b)) * sp, 40, g.seed + i * 7)}" stroke="${LI}" stroke-width=".65" opacity="${(0.25 + 0.45 * b).toFixed(2)}"/>`;
        if (b > 0.72 && !many) hz += `<path d="${hatch(bx, lerp(9, 4.2, smoothstep(0.72, 1, b)), -40, g.seed + i * 13)}" stroke="${LI}" stroke-width=".6" opacity=".55"/>`;
        // 아랫부분 그늘 — 덩어리가 많을 땐 바탕(초승달)에만
        const shade = !many || p.base
          ? `<g clip-path="url(#${lid})"><path d="${hatch(bx, 4.6, 125, g.seed + i)}" stroke="${LI}" stroke-width=".6" opacity=".5"/></g>` : '';
        const fill = many && !p.base ? `<path d="${p.d}" fill="${LP}" opacity=".55"/>` : '';
        ink += `<clipPath id="${cid}"><path d="${p.d}"/></clipPath><clipPath id="${lid}"><rect x="${f1(bx.x0 - 2)}" y="${f1(bx.cy + bx.h * 0.08)}" width="${f1(bx.w + 4)}" height="${f1(bx.h)}"/></clipPath>
          ${fill}<g clip-path="url(#${cid})">${hz}${shade}</g>
          <path d="${p.d}" fill="none" stroke="${LI}" stroke-width="1.5"/>`;
      } else if (p.role === 'score') {
        ink += `<path d="${p.d}" fill="${LP}" stroke="${LI}" stroke-width="1"/><path d="${p.ear}" fill="none" stroke="${LI}" stroke-width="1.9" stroke-linecap="round"/>`;
      } else if (p.role === 'layer') ink += `<path d="${p.d}" fill="none" stroke="${LI}" stroke-width="1" stroke-linecap="round"/>`;
      else if (p.role === 'chip') ink += `<path d="${p.d}" fill="${LI}"/>`;
      else if (p.role === 'flour') ink += `<g fill="${LP}">${p.dots.map((d) => `<circle cx="${f1(d.x)}" cy="${f1(d.y)}" r="${(d.r * 1.2).toFixed(2)}"/>`).join('')}</g>`;
    }
    return `<g filter="url(#${u}-wash)" style="mix-blend-mode:multiply">${wash}</g><g filter="url(#${u}-wob)" stroke-linecap="round">${ink}</g>`;
  },
};

