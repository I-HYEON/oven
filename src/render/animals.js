// 동물 손님: 강아지와 고양이. 묵은 빵을 0원에 전부 가져간다 (규칙은 shop/rules.js).
// 둘은 생김새만 다르고 동작은 같다. 사람 손님(people.js)과 같은 자세·기준점·실루엣 방식으로 그린다.
//   bust  : 계산대 앞. 키가 작아 귀·눈·앞발만 계산대 위로 빼꼼. 기준점 (0,0)은 사람 상반신과 같은 자리
//   stand : 문간에 앉은 앞모습. 기준점은 발 밑 바닥, 키 약 90 (사람의 절반쯤)
//   walk  : 창밖을 걷는 네 발 옆모습 (오른쪽으로). 걸음 두 장면(.wf-a, .wf-b)
// 강아지는 심부름 바구니를 입에 물고(계산대에선 옆에 내려놓고), 고양이는 보자기 꾸러미를 등에 지고 온다.
import { mix, wash, INK, silFilter } from './people.js';

/** 계산대 앞 동물의 머리(귀) 꼭대기 (말풍선 자리) */
export const ANIMAL_BUST_TOP = -84;

/** @typedef {'dog'|'cat'} Kind */
/** @typedef {{ fur: string, light: string, dark: string, nose: string, prop: string }} Coat */
/** @type {Record<Kind, Coat>} */
const COATS = {
  dog: { fur: '#d39a5e', light: '#f4e6d2', dark: '#94603a', nose: '#2b2521', prop: '#c4955a' },
  cat: { fur: '#a39a90', light: '#f1ebe3', dark: '#6c645c', nose: '#e59a8f', prop: '#5f86a6' },
};

const E = (/** @type {number} */ cx, /** @type {number} */ cy, /** @type {number} */ rx, ry = rx) =>
  `M${cx - rx} ${cy} a${rx} ${ry} 0 1 0 ${2 * rx} 0 a${rx} ${ry} 0 1 0 ${-2 * rx} 0 Z`;

/**
 * 붓: 톤마다 같은 모양을 자기 방식으로 칠한다
 * @typedef {object} Brush
 * @property {(d: string, c: string) => string} shape  면
 * @property {(d: string, c: string, w: number) => string} line  굵은 선(다리·꼬리·손잡이)
 * @property {(d: string) => string} mark  가는 잉크 선(입·수염·무늬)
 * @property {(d: string, c?: string) => string} dot  눈·코
 */

/** 선 톤: 잉크 선 + 옅은 수채. k는 선 굵기 배율 (작게 보이는 창밖은 굵게) */
const lineBrush = (k = 1) => /** @type {Brush} */ ({
  shape: (d, c) => `<path d="${d}" fill="${wash(c, 0.3)}" stroke="${INK}" stroke-width="${1.6 * k}" stroke-linejoin="round"/>`,
  line: (d, c, w) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w + 3 * k}" stroke-linecap="round" stroke-linejoin="round"/>`
    + `<path d="${d}" fill="none" stroke="${wash(c, 0.3)}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`,
  mark: (d) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${1.2 * k}" stroke-linecap="round"/>`,
  dot: (d, c) => `<path d="${d}" fill="${c && c !== INK ? wash(c, 0.1) : INK}"/>`,
});

/** 모던 톤: 선 없이 색과 옅은 그늘 */
const modernBrush = () => /** @type {Brush} */ ({
  shape: (d, c) => `<path d="${d}" fill="${c}"/>`,
  line: (d, c, w) => `<path d="${d}" fill="none" stroke="${mix(c, '#2a1810', 0.12)}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`,
  mark: (d) => `<path d="${d}" fill="none" stroke="#3a2419" stroke-width="1.4" stroke-linecap="round" opacity=".75"/>`,
  dot: (d, c) => `<path d="${d}" fill="${c || '#2e1c14'}"/>`,
});

// ---------- 앞모습 머리 (머리 가운데 원점) ----------
function frontHead(/** @type {Kind} */ kind, /** @type {Coat} */ c, /** @type {Brush} */ b, /** @type {boolean} */ modern) {
  const glint = modern ? `<g fill="#fff"><circle cx="-10" cy="-7.4" r="1.2"/><circle cx="12" cy="-7.4" r="1.2"/></g>` : '';
  const shine = modern ? `<path d="M-16 -18 Q0 -27 16 -18" fill="none" stroke="#fff" stroke-width="3" opacity=".25" stroke-linecap="round"/>` : '';
  if (kind === 'dog') {
    return b.shape(E(0, 0, 28, 26), c.fur)
      + b.shape('M-20 -20 C-36 -24 -44 -4 -40 14 C-38 23 -29 23 -27 14 C-25 4 -24 -8 -18 -18 Z', c.dark)
      + b.shape('M20 -20 C36 -24 44 -4 40 14 C38 23 29 23 27 14 C25 4 24 -8 18 -18 Z', c.dark)
      + b.shape(E(0, 10, 15, 11), c.light)
      + b.dot(E(-11, -6, 3.2, 4)) + b.dot(E(11, -6, 3.2, 4)) + glint
      + b.dot('M-6 3 Q0 0 6 3 Q5 8 0 9 Q-5 8 -6 3 Z', c.nose)
      + b.mark('M0 9 V13 M0 13 q-5 4 -9 1 M0 13 q5 4 9 1') + shine;
  }
  return b.shape('M-27 -8 L-24 -38 L-5 -23 Z', c.fur) + b.shape('M27 -8 L24 -38 L5 -23 Z', c.fur)
    + b.dot('M-22 -14 L-21.5 -31 L-10 -22 Z', c.nose) + b.dot('M22 -14 L21.5 -31 L10 -22 Z', c.nose)
    + b.shape(E(0, 0, 29, 25), c.fur)
    + b.mark('M0 -24 v8 M-7 -23 l2 7 M7 -23 l-2 7')
    + b.shape(E(-5, 9, 7, 5), c.light) + b.shape(E(5, 9, 7, 5), c.light)
    + b.dot(E(-11, -4, 3.2, 4.4)) + b.dot(E(11, -4, 3.2, 4.4)) + glint
    + b.dot('M-3.5 3 h7 l-3.5 4 Z', c.nose)
    + b.mark('M-12 8 h-16 M-12 11 l-15 4 M12 8 h16 M12 11 l15 4') + shine;
}

// 소품: 강아지 바구니 (x, y는 바구니 윗변 가운데), 고양이 보자기 매듭 (x, y는 매듭 가운데)
const basket = (/** @type {Coat} */ c, /** @type {Brush} */ b, /** @type {number} */ x, /** @type {number} */ y, s = 1) =>
  b.shape(`M${x - 13 * s} ${y} L${x - 10 * s} ${y + 18 * s} H${x + 10 * s} L${x + 13 * s} ${y} Z`, c.prop)
  + b.mark(`M${x - 12 * s} ${y + 6 * s} H${x + 12 * s} M${x - 11 * s} ${y + 12 * s} H${x + 11 * s}`);
const knot = (/** @type {Coat} */ c, /** @type {Brush} */ b, /** @type {number} */ x, /** @type {number} */ y, s = 1) =>
  b.shape(`M${x - 3 * s} ${y} L${x - 12 * s} ${y - 7 * s} L${x - 9 * s} ${y + 5 * s} Z M${x + 3 * s} ${y} L${x + 12 * s} ${y - 7 * s} L${x + 9 * s} ${y + 5 * s} Z`, c.prop)
  + b.shape(E(x, y, 4.5 * s, 3.6 * s), c.prop);

// ---------- 자세 ----------
function bust(/** @type {Kind} */ kind, /** @type {Coat} */ c, /** @type {Brush} */ b, /** @type {boolean} */ modern) {
  const bundle = kind === 'cat' ? b.shape(E(-30, -34, 17, 13), c.prop) + b.mark('M-40 -38 h.1 M-30 -42 h.1 M-22 -32 h.1 M-36 -28 h.1') : '';
  const shadow = modern ? `<ellipse cx="0" cy="-8" rx="36" ry="6" fill="#000" opacity=".16"/>` : '';
  return shadow + bundle
    + b.shape('M-30 -4 C-30 -20 -20 -30 0 -30 C20 -30 30 -20 30 -4 Z', c.fur)
    + b.shape(E(-16, -12, 10, 6), c.light) + b.shape(E(16, -12, 10, 6), c.light)
    + b.mark('M-19 -15 v3 M-13 -15 v3 M13 -15 v3 M19 -15 v3')
    + `<g transform="translate(0 -46)">${frontHead(kind, c, b, modern)}</g>`
    + (kind === 'dog'
      ? b.line('M40 -30 Q51 -50 62 -30', c.prop, 2.6) + basket(c, b, 51, -30, 1.15)
      : knot(c, b, 0, -23));
}

function stand(/** @type {Kind} */ kind, /** @type {Coat} */ c, /** @type {Brush} */ b, /** @type {boolean} */ modern) {
  const tail = kind === 'dog' ? b.line('M14 -10 Q32 -14 30 -36', c.fur, 5) : b.line('M14 -6 Q36 -4 34 -28 Q33 -38 26 -34', c.fur, 4.5);
  const bundle = kind === 'cat' ? b.shape(E(16, -44, 13, 10), c.prop) : '';
  const shadow = modern ? `<ellipse cx="0" cy="-1" rx="26" ry="4.5" fill="#000" opacity=".22"/>` : '';
  return shadow + tail + bundle
    + b.shape('M-19 -4 C-23 -28 -18 -48 0 -50 C18 -48 23 -28 19 -4 Z', c.fur)
    + b.shape(E(0, -30, 9, 13), c.light)
    + b.line('M-9 -34 V-7 M9 -34 V-7', c.fur, 7)
    + b.shape(E(-9, -4, 7, 4), c.light) + b.shape(E(9, -4, 7, 4), c.light)
    + `<g transform="translate(0 -64) scale(.8)">${frontHead(kind, c, b, modern)}</g>`
    + (kind === 'dog'
      ? b.line('M-9 -40 Q0 -68 9 -40', c.prop, 2.2) + basket(c, b, 0, -40, 0.95)
      : knot(c, b, 0, -46, 0.8));
}

// 창밖: 네 발 옆모습. 다리는 걸음마다 벌렸다 모았다
const LEGS = {
  a: { d: 'M22 -26 L28 -4 M16 -26 L10 -4 M-18 -26 L-12 -4 M-24 -26 L-30 -4', lift: 0 },
  b: { d: 'M22 -26 L20 -4 M16 -26 L18 -4 M-18 -26 L-20 -4 M-24 -26 L-22 -4', lift: -1.5 },
};
function sideHead(/** @type {Kind} */ kind, /** @type {Coat} */ c, /** @type {Brush} */ b) {
  if (kind === 'dog') {
    return b.shape(E(0, 0, 13, 12), c.fur)
      + b.shape('M6 -2 h12 q5 0 5 5 q0 5 -5 5 h-10 Z', c.light)
      + b.dot(E(22, 0, 3, 2.6), c.nose)
      + b.shape('M-6 -10 C-14 -10 -14 4 -9 8 C-6 6 -4 -2 -2 -8 Z', c.dark)
      + b.dot(E(5, -4, 2, 2.4));
  }
  return b.shape('M-8 -6 L-6 -22 L2 -10 Z', c.fur) + b.shape('M0 -10 L5 -22 L10 -7 Z', c.fur)
    + b.shape(E(0, 0, 12, 11), c.fur)
    + b.shape(E(10, 3, 5, 4), c.light)
    + b.dot(E(14.5, 1, 1.8), c.nose)
    + b.dot(E(5, -3, 1.8, 2.4))
    + b.mark('M12 5 l9 -1 M12 7 l9 2');
}
function walk(/** @type {Kind} */ kind, /** @type {Coat} */ c, /** @type {Brush} */ b) {
  const tail = kind === 'dog' ? b.line('M-26 -38 Q-36 -50 -30 -62', c.fur, 5) : b.line('M-26 -36 Q-44 -40 -42 -58 Q-41 -66 -34 -64', c.fur, 4.5);
  const prop = kind === 'dog'
    ? b.line('M41 -30 Q48 -48 55 -30', c.prop, 2.4) + basket(c, b, 48, -30, 0.8)
    : b.shape(E(-2, -52, 13, 9), c.prop) + knot(c, b, 16, -44, 0.6);
  return /** @type {const} */ (['a', 'b']).map((k) => `<g class="wf wf-${k}" transform="translate(0 ${LEGS[k].lift})">
      ${tail}${b.line(LEGS[k].d, c.fur, 7)}
      ${b.shape('M16 -42 Q24 -50 28 -58 L38 -48 Q32 -36 22 -28 Z', c.fur)}
      ${b.shape(E(0, -34, 28, 13), c.fur)}
      <g transform="translate(32 -52)">${sideHead(kind, c, b)}</g>
      ${prop}
    </g>`).join('');
}

/**
 * 동물 손님 하나를 톤에 맞게 그린다. people.js의 person()과 같은 인자.
 * @param {boolean} modern
 * @param {{ animal: Kind }} look
 * @param {'bust'|'stand'|'walk'} pose
 * @param {string} u  장면 접두 (선 톤의 wob 필터)
 * @param {{ key?: string, sil?: 'flat'|'rim' }} [o]
 */
export function animal(modern, look, pose, u, o = {}) {
  const kind = look.animal === 'cat' ? 'cat' : 'dog';
  const c = COATS[kind];
  const draw = (/** @type {boolean} */ md, /** @type {string} */ wob) => {
    const b = md ? modernBrush() : lineBrush(pose === 'walk' ? 1.6 : 1);
    const inner = pose === 'walk' ? walk(kind, c, b) : pose === 'stand' ? stand(kind, c, b, md) : bust(kind, c, b, md);
    return wob ? `<g filter="url(#${wob}-wob)" stroke-linejoin="round">${inner}</g>` : inner;
  };
  if (o.sil) {
    const id = `${u}-sil-${pose}${o.key ?? ''}`;
    const shape = draw(false, modern ? '' : u);
    const dark = modern ? '#0b0705' : INK;
    const rim = o.sil === 'rim' ? `<g filter="url(#${id}-r)" transform="translate(-1.8 -1.4)">${shape}</g>` : '';
    return `<defs>${silFilter(id, dark)}${o.sil === 'rim' ? silFilter(`${id}-r`, modern ? '#ffb867' : '#fbf7ef') : ''}</defs>
      ${rim}<g filter="url(#${id})" ${modern ? '' : 'opacity=".88"'}>${shape}</g>`;
  }
  return draw(modern, modern ? '' : u);
}
