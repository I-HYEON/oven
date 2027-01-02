// 손님 캐릭터: 얼굴·머리 모양·옷 색이 있는 귀여운 사람. 비례는 머리가 큰 2.5~3등신.
// 같은 손님(look)은 어디서 보든 같은 모습 (피부·머리색·머리 모양·옷·소품). seed로 정하고, look.hat·look.hair·look.skin이 있으면 따른다.
//   bust  : 계산대 앞 상반신. 기준점 (0,0)은 몸 아랫단 가운데, 머리 꼭대기 y ≈ -146 (지금 personPath와 같은 자리)
//   stand : 문간에 선 전신. 기준점은 두 발 사이 바닥, 키 약 172 (지금 standingPath와 같은 자리)
//   walk  : 창밖을 걷는 옆모습 (오른쪽으로). 걸음 두 장면(.wf-a, .wf-b)을 번갈아 보여 준다. 기준점은 발 밑, 키 약 170
// 멀리 있을 때(창밖·문 유리 너머·문간)는 같은 그림을 한 색으로 덮은 실루엣으로 그린다 (sil). 계산대 앞에서야 얼굴이 보인다.
// 할머니·할아버지(look.elder)는 뽀글 파마·헌팅캡, 눈가 주름, 돋보기·콧수염, 카디건·조끼, 지팡이로 나이가 보이게 한다.
// 선 톤은 잉크 선 + 옅은 수채, 모던 톤은 선 없이 부드러운 명암(흐린 그림자·볼터치·윤기·불빛 테두리).
import { mulberry32 } from '../core/util.js';
import { animal } from './animals.js';

/** 계산대 앞 상반신의 머리 꼭대기 (말풍선 자리) */
export const BUST_TOP = -146;

const hex = (/** @type {string} */ h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (/** @type {number[]} */ c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
export const mix = (/** @type {string} */ a, /** @type {string} */ b, /** @type {number} */ t) => toHex(hex(a).map((v, i) => v + (hex(b)[i] - v) * t));
const pick = (/** @type {() => number} */ rng, /** @type {any[]} */ xs) => xs[Math.floor(rng() * xs.length)];

const SKIN = ['#f7dcc6', '#f0caa9', '#e0b08b', '#c08a64', '#94634a'];
const HAIR = ['#3b2a22', '#5a3a26', '#8b5a35', '#c9995a', '#2a2a30', '#b8b0a6', '#7a3b2a'];
const TOPS = ['#c8734c', '#6f8a68', '#e0bf86', '#5a6c8c', '#a85d5d', '#eadfcd', '#7f6c9c', '#3f5f5b'];
const PANTS = ['#3e3a3a', '#4a5568', '#6b5444', '#2f3a35'];

/** @typedef {{ seed: number, hat?: number, hair?: string, skin?: string, outfit?: 'uniform', elder?: 'f'|'m', animal?: 'dog'|'cat' }} Look */
// look.hat(모자) → 머리 모양: 0 모자 없음(짧은 머리·단발·긴 머리 중 seed로) · 1 베레모 · 2 올림머리 · 3 챙모자 · 4 일자 앞머리 긴 머리 · 5 띠 없는 단발
const HAT_STYLE = [null, 3, 2, 5, 8, 9];
const BARE = [0, 1, 4];

// 어르신 차림: 할머니는 자두색 카디건과 블라우스·긴 치마, 할아버지는 셔츠 위 갈색 조끼와 헌팅캡
const ELDER = {
  f: { style: 6, top: '#8d6b8f', inner: '#efe6d6', hat: '#d9a441', pants: '#6b5a58', smile: true, acc: 0 },
  m: { style: 7, top: '#e6ddcc', inner: '#7a6247', hat: '#86755f', pants: '#4d4640', smile: true, acc: 0 },
};

// 교복: 남색 재킷, 흰 셔츠 깃, 빨간 넥타이, 왼쪽 가슴에 금색 교표. 전신(문간)에서는 짙은 남색 주름치마와 짙은 스타킹
const UNIFORM = { top: '#3d4a66', pants: '#5b6270', skirt: '#26304a', tights: '#33374a', acc: 0 };
const TIE = '#b5483f', BADGE = '#d9a441';

/** 머리 모양: 0 짧은 머리 · 1 단발 · 2 올림머리 · 3 베레모 · 4 긴 머리 · 5 버킷햇 · 6 뽀글 파마 · 7 헌팅캡 · 8 일자 앞머리 긴 머리 · 9 띠 없는 단발 */
export function traits(/** @type {Look} */ look) {
  const { seed } = look;
  const rng = mulberry32((seed * 7919 + 13) >>> 0);
  const t = {
    skin: pick(rng, SKIN), hair: pick(rng, HAIR), style: Math.floor(rng() * 6),
    top: pick(rng, TOPS), hat: pick(rng, TOPS), pants: pick(rng, PANTS),
    acc: Math.floor(rng() * 4), // 0 없음 · 1 안경 · 2 목도리 · 3 없음
    smile: rng() < 0.35,        // 눈웃음
  };
  if (look.hat != null) t.style = HAT_STYLE[look.hat] ?? BARE[seed % 3];
  if (look.hair) t.hair = look.hair;
  if (look.skin) t.skin = look.skin;
  if (look.outfit === 'uniform') Object.assign(t, UNIFORM, { outfit: 'uniform' });
  if (look.elder) Object.assign(t, ELDER[look.elder], { elder: look.elder });
  if (t.hat === t.top) t.hat = TOPS[(TOPS.indexOf(t.top) + 3) % TOPS.length];
  return t;
}

// ---------- 모양 (머리 가운데 원점, 머리 반지름 30) ----------
const FACE = 'M0 -30 C17 -30 30 -17 30 1 C30 19 17 30 0 30 C-17 30 -30 19 -30 1 C-30 -17 -17 -30 0 -30 Z';
const CAP = 'M-31 3 C-35 -26 -18 -39 0 -39 C18 -39 35 -26 31 3 C29 -9 25 -15 19 -18 C11 -12 -3 -13 -9 -20 C-17 -14 -26 -10 -31 3 Z';
const BACK = {
  1: 'M-35 -4 C-39 -40 -20 -45 0 -45 C20 -45 39 -40 35 -4 L37 20 Q27 27 17 21 L-17 21 Q-27 27 -37 20 Z',
  9: 'M-35 -4 C-39 -40 -20 -45 0 -45 C20 -45 39 -40 35 -4 L37 20 Q27 27 17 21 L-17 21 Q-27 27 -37 20 Z',
  4: 'M-34 -8 C-39 -42 -20 -45 0 -45 C20 -45 39 -42 34 -8 L41 62 Q0 72 -41 62 Z',
};
const BUN = 'M0 -56 C7 -56 12 -51 12 -44 C12 -37 7 -33 0 -33 C-7 -33 -12 -37 -12 -44 C-12 -51 -7 -56 0 -56 Z';
const BERET = 'M-35 -20 C-38 -44 28 -52 37 -23 C22 -30 -18 -30 -35 -20 Z';
const BUCKET = 'M-26 -17 C-26 -47 26 -47 26 -17 Z M-41 -13 Q0 -27 41 -13 Q0 -4 -41 -13 Z';
const UNDERHAT = 'M-31 3 C-32 -9 -30 -15 -26 -17 L26 -17 C30 -15 32 -9 31 3 C26 -5 14 -11 0 -11 C-14 -11 -26 -5 -31 3 Z';

// 뽀글 파마: 작은 동그라미가 머리를 빙 둘러싼다 (선 톤에서는 겹친 테두리가 그대로 컬이 된다)
const ring = (/** @type {number} */ cx, /** @type {number} */ cy, /** @type {number} */ r) => `M${(cx - r).toFixed(1)} ${cy.toFixed(1)} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0 Z`;
const PERM = Array.from({ length: 12 }, (_, i) => {
  const a = ((-22 + i * 20) * Math.PI) / 180;
  return ring(31 * Math.cos(a), -4 - 33 * Math.sin(a), 9.5);
}).join(' ') + ring(-12, -25, 7.5) + ring(0, -28, 7.5) + ring(12, -25, 7.5);
const PERM_FILL = 'M-32 8 C-38 -30 -18 -42 0 -42 C18 -42 38 -30 32 8 C26 -10 16 -20 0 -21 C-16 -20 -26 -10 -32 8 Z';
// 헌팅캡: 납작하고 넓은 윗부분 + 앞으로 나온 짧은 챙. 모자 밑으로 흰 옆머리
const FLATCAP = 'M-35 -13 C-37 -34 -16 -45 2 -45 C22 -45 37 -34 35 -13 C20 -19 -20 -19 -35 -13 Z';
const FLATCAP_BRIM = 'M-24 -15 Q0 -24 24 -15 Q0 -6 -24 -15 Z';
// 일자 앞머리 긴 머리: 뒷머리(BACK_8)는 긴 머리와 같은 길이에 정수리만 둥글고, 앞머리 판의 윗선을 뒷머리 윗선과 같은 곡선으로 그린다.
// (보통 앞머리 CAP은 뒷머리보다 낮아서 선 톤에서 정수리에 윤곽이 두 줄 생기고 띠처럼 보인다.) 아랫선은 눈썹 위로 거의 곧게,
// 양옆은 귀 바로 위에서 끝나 귀가 보인다. 긴 머리는 귀 뒤로 넘어가 어깨 앞으로 흘러내린다 (LOCKS)
const CROWN_8 = 'M-34 -8 C-34 -28 -19 -44 0 -44 C19 -44 34 -28 34 -8';
const BACK_8 = `${CROWN_8} L41 62 Q0 72 -41 62 Z`;
// 띠 없는 단발: 뒷머리는 단발(BACK[1]) 그대로, 앞머리 판을 뒷머리 정수리까지 올려 윤곽을 한 줄로 겹친다.
// 앞머리 아랫선(가르마에서 넘긴 모양)은 보통 앞머리(CAP)와 같다. 옆 가장자리는 뒷머리 칠 위에 놓이니 선을 긋지 않고,
// 정수리 곡선과 앞머리 아랫선만 긋는다 (line)
const BOB_FRINGE = 'C29 -9 25 -15 19 -18 C11 -12 -3 -13 -9 -20 C-17 -14 -26 -10 -31 3';
const BOB_TOP = 'M-35 -4 C-39 -40 -20 -45 0 -45 C20 -45 39 -40 35 -4';
const BOB_CAP = `${BOB_TOP} L31 3 ${BOB_FRINGE} Z`;
const BOB_LINE = `${BOB_TOP} M31 3 ${BOB_FRINGE}`;
const BANGS = `${CROWN_8} L33.5 -4 Q30.5 -1.5 28 -5 L25.5 -12 L16 -11.2 L10 -12.6 L3 -11.2 L-5 -12.4 L-12 -11.2 L-25.5 -12 L-28 -5 Q-30.5 -1.5 -33.5 -4 Z`;
// 어깨 앞으로 흘러내린 머리 두 갈래 (머리 좌표). 윗부분은 귀와 얼굴 밑에 숨어서, 귀 뒤에서 나와 가슴께까지 내려온 것처럼 보인다.
// 몸통 위·머리 아래에 그린다
const LOCKS = 'M-33 3 C-37 18 -38 40 -41 66 Q-36 73 -30 68 Q-29 46 -27 26 C-26 16 -26 8 -27 3 Z M33 3 C37 18 38 40 41 66 Q36 73 30 68 Q29 46 27 26 C26 16 26 8 27 3 Z';
// 귀를 드러낸 머리(일자 앞머리 긴 머리)는 귀가 어두운 머리칼 위에 놓이니 조금 크고 바깥으로, 안쪽 선을 넣어 또렷하게
const EAR = (/** @type {any} */ t) => (t.style === 8 ? { x: 30.5, r: 5.6 } : { x: 29, r: 5 });
const EAR_IN = 'M-31.5 1.5 q-2.5 2.5 0 5 M31.5 1.5 q2.5 2.5 0 5';
const LOCK_LINES = 'M-34 20 q-2 20 -4 42 M34 20 q2 20 4 42';
// 전신은 몸통이 좁으니 긴 머리의 끝도 퍼지지 않고 곧게 떨어진다
const LOCKS_S = 'M-33 3 C-36 18 -35 40 -35 66 Q-31 73 -25 68 Q-25 46 -26 26 C-26 16 -26 8 -27 3 Z M33 3 C36 18 35 40 35 66 Q31 73 25 68 Q25 46 26 26 C26 16 26 8 27 3 Z';
const LOCK_LINES_S = 'M-32.5 20 q-.5 20 0 42 M32.5 20 q.5 20 0 42';
const SIDEHAIR = 'M-31 5 C-33 -4 -32 -10 -29 -14 L-22 -14 C-25 -7 -27 -1 -31 5 Z M31 5 C33 -4 32 -10 29 -14 L22 -14 C25 -7 27 -1 31 5 Z';

/** 머리 위쪽(모자·앞머리)과 그 색 */
function front(t) {
  if (t.style === 6) return [{ d: PERM_FILL, c: 'hair' }, { d: PERM, c: 'hair' }];
  if (t.style === 7) return [{ d: SIDEHAIR, c: 'hair' }, { d: FLATCAP, c: 'hat' }, { d: FLATCAP_BRIM, c: 'hat' }, { d: 'M2 -47.5 a2.5 2.5 0 1 0 .01 0 Z', c: 'hat' }];
  if (t.style === 5) return [{ d: UNDERHAT, c: 'hair' }, { d: BUCKET, c: 'hat' }];
  if (t.style === 8) return [{ d: BANGS, c: 'hair' }];
  if (t.style === 9) return [{ d: BOB_CAP, c: 'hair', line: BOB_LINE }];
  const out = [{ d: CAP, c: 'hair' }];
  if (t.style === 2) out.unshift({ d: BUN, c: 'hair' });
  if (t.style === 3) out.push({ d: BERET, c: 'hat' }, { d: 'M0 -50 a3 3 0 1 0 .01 0 Z', c: 'hat' });
  return out;
}

/** 등 뒤로 길게 내려오는 머리 (몸 뒤에 따로 그린다) */
const longHair = (/** @type {any} */ t) => t.style === 4 || t.style === 8;
/** 머리 그릴 때의 모양: 긴 머리의 뒷머리는 몸 뒤에 이미 그렸으니 앞머리만 */
/** 몸 뒤에 그리는 긴 뒷머리 */
const backLong = (/** @type {any} */ t) => (t.style === 8 ? BACK_8 : BACK[4]);
const backLongS = (/** @type {any} */ t) => backLong(t).replace('L41 62 Q0 72 -41 62', 'L34 62 Q0 72 -34 62');
const headStyle = (/** @type {any} */ t) => (t.style === 4 ? 0 : t.style);

const TORSO = 'M-50 0 C-50 -30 -44 -55 -21 -63 Q0 -68 21 -63 C44 -55 50 -30 50 0 Z';
const SCARF_B = 'M-25 -65 Q0 -52 25 -65 Q28 -57 21 -52 Q0 -44 -21 -52 Q-28 -57 -25 -65 Z M7 -52 L15 -24 L4 -22 L0 -50 Z';
// 전신 몸통(외투): 어깨 ±15, 가슴 ±19, 밑단 ±20. 머리(반지름 24)보다 좁아야 어깨가 떡 벌어져 보이지 않는다.
// 팔(ARM_S)·손·앞섶·치마·지팡이도 이 폭에 맞춰져 있으니 몸통을 바꾸면 함께 바꾼다
const COAT_S = 'M-15 -110 Q0 -115 15 -110 C19 -106 20 -96 19 -80 L20 -46 Q0 -42 -20 -46 L-19 -80 C-20 -96 -19 -106 -15 -110 Z';
// 전신 양팔 (몸통 옆에 붙여 내린다) 과 손 위치
const ARM_S = 'M-16 -104 C-25 -94 -27 -78 -25.5 -62 M16 -104 C25 -94 27 -78 25.5 -62';
const HAND_X = 25.5;
// 서 있는 손님의 목: 턱 밑에서 옷깃 안으로 (윗부분은 얼굴에, 아랫부분은 옷에 덮인다)
const NECK_S = 'M-6.5 -132 h13 V-108 h-13 Z';
const SCARF_S = 'M-15 -112 Q0 -102 15 -112 Q17 -105 13 -101 Q0 -95 -13 -101 Q-17 -105 -15 -112 Z';

// 어르신 얼굴: 눈가·입가 주름, 눈썹, 할아버지 콧수염, 할머니 돋보기 (머리 가운데 원점)
function elderMarks(/** @type {any} */ t, /** @type {string} */ ink, /** @type {string} */ hairCol, /** @type {boolean} */ outline) {
  if (!t.elder) return '';
  const lines = `<path d="M-19 -1 l-4.5 -2.5 M-19 2.5 l-4.5 1.5 M19 -1 l4.5 -2.5 M19 2.5 l4.5 1.5 M-9 7 q-3.5 4 -1.5 8.5 M9 7 q3.5 4 1.5 8.5 M-6 -17 q6 -2 12 0" fill="none" stroke="${ink}" stroke-width="1.1" stroke-linecap="round" opacity=".6"/>`;
  if (t.elder === 'm') {
    const brows = 'M-19 -9 q6 -5 12 -1 M7 -10 q6 -4 12 1';
    const stache = 'M-12 9 Q-6 3.5 0 7 Q6 3.5 12 9 Q7 13 0 10.5 Q-7 13 -12 9 Z';
    return lines + (outline
      ? `<path d="${brows}" fill="none" stroke="${INK}" stroke-width="4.6" stroke-linecap="round"/><path d="${brows}" fill="none" stroke="${hairCol}" stroke-width="2.8" stroke-linecap="round"/>
         <path d="${stache}" fill="${hairCol}" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>`
      : `<path d="${brows}" fill="none" stroke="${hairCol}" stroke-width="3.4" stroke-linecap="round"/>
         <path d="${stache}" fill="${hairCol}"/><path d="M-9 8.5 Q-5 6 0 8" fill="none" stroke="#fff" stroke-width="1" opacity=".5"/>`);
  }
  const frame = outline ? INK : '#9a6a3c';
  return lines + `<path d="M-17 -8 q5 -3 10 -1 M7 -9 q5 -2 10 1" fill="none" stroke="${ink}" stroke-width="1.3" stroke-linecap="round" opacity=".75"/>
    <g fill="${outline ? 'none' : '#fff'}" fill-opacity=".18" stroke="${frame}" stroke-width="1.4"><path d="M-18 3 h12.5 q0 7.5 -6.25 7.5 q-6.25 0 -6.25 -7.5 Z M5.5 3 h12.5 q0 7.5 -6.25 7.5 q-6.25 0 -6.25 -7.5 Z"/><path d="M-5.5 4 q5.5 -2.5 11 0" fill="none"/></g>`;
}

// ---------- 선 톤: 잉크 선 + 옅은 수채 ----------
export const INK = '#2b2521', PAPER = '#f6f0e5';
export const wash = (/** @type {string} */ c, k = 0.55) => mix(c, PAPER, k);
// 머리 칠. 일자 앞머리 손님은 검은 머리로 읽히게 종이색을 덜 섞는다 (진한 먹색)
const hairWash = (/** @type {any} */ t) => wash(t.hair, t.style === 8 ? 0.12 : 0.35);

function lineHead(t) {
  const col = { hair: hairWash(t), hat: wash(t.hat, 0.4) };
  const strands = t.style === 5 || (t.style >= 6 && t.style !== 9) ? '' : `<path d="M-6 -36 q-6 8 -8 16 M8 -35 q4 7 4 14 M20 -28 q4 6 5 12 M-20 -28 q-4 6 -5 12" fill="none" stroke="${INK}" stroke-width=".8" opacity=".55"/>`;
  const eyes = t.smile
    ? `<path d="M-15 1 q4 -5 8 0 M7 1 q4 -5 8 0" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>`
    : `<ellipse cx="-11" cy="0" rx="2.6" ry="3.4" fill="${INK}"/><ellipse cx="11" cy="0" rx="2.6" ry="3.4" fill="${INK}"/>`;
  const glasses = t.acc === 1 ? `<g fill="none" stroke="${INK}" stroke-width="1.3"><circle cx="-11" cy="0" r="7.5"/><circle cx="11" cy="0" r="7.5"/><path d="M-3.5 -1 q3.5 -2 7 0"/></g>` : '';
  return `
    ${BACK[t.style] ? `<path d="${BACK[t.style]}" fill="${col.hair}" stroke="${INK}" stroke-width="1.6"/>` : ''}
    <circle cx="${-EAR(t).x}" cy="4" r="${EAR(t).r}" fill="${wash(t.skin, 0.3)}" stroke="${INK}" stroke-width="1.4"/><circle cx="${EAR(t).x}" cy="4" r="${EAR(t).r}" fill="${wash(t.skin, 0.3)}" stroke="${INK}" stroke-width="1.4"/>
    ${t.style === 8 ? `<path d="${EAR_IN}" fill="none" stroke="${INK}" stroke-width="1" stroke-linecap="round" opacity=".6"/>` : ''}
    <path d="${FACE}" fill="${wash(t.skin, 0.3)}" stroke="${INK}" stroke-width="1.6"/>
    <g stroke="#d9652b" stroke-width="1" stroke-linecap="round" opacity=".7"><path d="M-23 9 l3 -4 M-19 9 l3 -4 M-15 9 l3 -4 M15 9 l3 -4 M19 9 l3 -4 M23 9 l3 -4"/></g>
    ${eyes}${glasses}
    <path d="M-3.5 10 q3.5 3.5 7 0" fill="none" stroke="${INK}" stroke-width="1.4" stroke-linecap="round"/>
    ${elderMarks(t, INK, col.hair, true)}
    ${front(t).map((p) => p.line
      ? `<path d="${p.d}" fill="${col[p.c]}"/><path d="${p.line}" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>`
      : `<path d="${p.d}" fill="${col[p.c]}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>`).join('')}
    ${strands}`;
}

// 어르신 옷: 할머니 카디건 앞섶 사이 블라우스·브로치, 할아버지 셔츠 위 조끼
const B_OPEN = 'M-14 -64 L0 -60 L14 -64 L5 0 L-5 0 Z';
const B_VEST = 'M-35 0 C-35 -26 -33 -48 -20 -60 L-12 -64 L0 -30 L12 -64 L20 -60 C33 -48 35 -26 35 0 Z';
const B_COLLAR = 'M-13 -65 L-4 -55 L0 -61 L4 -55 L13 -65 Q0 -60 -13 -65 Z';
const S_OPEN = 'M-8 -112 L0 -108 L8 -112 L3.5 -46 L-3.5 -46 Z';
const S_VEST = 'M-13 -108 L-9 -112 L0 -86 L9 -112 L13 -108 C16 -98 17.5 -80 17.5 -52 Q0 -48 -17.5 -52 C-17.5 -80 -16 -98 -13 -108 Z';
const S_COLLAR = 'M-10 -113 L-3 -105 L0 -110 L3 -105 L10 -113 Q0 -109 -10 -113 Z';
// 할머니 긴 치마 (외투 밑단 ±20에 맞춘 폭)
const SKIRT = 'M-18.5 -50 L-23 -16 Q0 -11 23 -16 L18.5 -50 Z';
// 교복 주름치마: 무릎 위까지, 주름 세 줄
const U_SKIRT = 'M-18.5 -50 L-23 -27 Q0 -23 23 -27 L18.5 -50 Z';
const U_PLEATS = 'M-9.5 -45 L-11.5 -25.5 M0 -45 V-24.5 M9.5 -45 L11.5 -25.5';
const CANE = 'M41.5 -2 L35.5 -58 q-1 -9 -9 -8';
function elderBust(/** @type {any} */ t, /** @type {(d: string, c: string) => string} */ paint) {
  if (t.elder === 'f') return paint(B_OPEN, t.inner) + paint(B_COLLAR, '#fbf7ef') + paint('M-26 -44 a3.6 3.6 0 1 0 .01 0 Z', t.hat);
  if (t.elder === 'm') return paint(B_VEST, t.inner) + paint(B_COLLAR, '#fbf7ef') + paint('M0 -22 a1.8 1.8 0 1 0 .01 0 Z M0 -10 a1.8 1.8 0 1 0 .01 0 Z', '#3a2c22');
  return '';
}
// 교복 앞섶: 재킷 사이로 보이는 셔츠(V), 셔츠 깃, 넥타이, 교표
const U_SHIRT_B = 'M-15 -64 L0 -34 L15 -64 Z';
const U_TIE_B = 'M-3.2 -58 L3.2 -58 L5 -36 L0 -30 L-5 -36 Z';
const U_SHIRT_S = 'M-9 -112 L0 -90 L9 -112 Z';
const U_TIE_S = 'M-2.2 -107 L2.2 -107 L3.4 -92 L0 -88 L-3.4 -92 Z';
function uniformBust(/** @type {any} */ t, /** @type {(d: string, c: string) => string} */ paint) {
  if (t.outfit !== 'uniform') return '';
  return paint(U_SHIRT_B, '#fbf7ef') + paint(B_COLLAR, '#fbf7ef') + paint(U_TIE_B, TIE) + paint('M-30 -40 h9 v6 q-4.5 4 -9 0 Z', BADGE);
}
function uniformStand(/** @type {any} */ t, /** @type {(d: string, c: string) => string} */ paint) {
  return paint(U_SHIRT_S, '#fbf7ef') + paint(S_COLLAR, '#fbf7ef') + paint(U_TIE_S, TIE) + paint('M-13.5 -96 h5.5 v4 q-2.75 3 -5.5 0 Z', BADGE);
}
function elderStand(/** @type {any} */ t, /** @type {(d: string, c: string) => string} */ paint) {
  if (t.elder === 'f') return paint(S_OPEN, t.inner) + paint(S_COLLAR, '#fbf7ef') + paint('M-11.5 -94 a3 3 0 1 0 .01 0 Z', t.hat);
  if (t.elder === 'm') return paint(S_VEST, t.inner) + paint(S_COLLAR, '#fbf7ef');
  return '';
}

/** 선 톤: 어깨 앞으로 흘러내린 머리 */
const lineLocks = (/** @type {any} */ t, /** @type {number} */ w, d = LOCKS, lines = LOCK_LINES) => `<path d="${d}" fill="${hairWash(t)}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"/>
  <path d="${lines}" fill="none" stroke="#fff" stroke-width=".9" stroke-linecap="round" opacity=".38"/>`;

/** 선 톤 손님. u는 그 SVG의 wob 필터 접두 (없으면 손떨림 없이) */
function linePerson(/** @type {any} */ t, /** @type {'bust'|'stand'} */ pose, /** @type {string} */ u) {
  const top = wash(t.top, t.outfit === 'uniform' ? 0.28 : 0.5); // 교복 재킷은 남색으로 읽히게 덜 옅게
  const wob = u ? `filter="url(#${u}-wob)"` : '';
  const paint = (/** @type {string} */ d, /** @type {string} */ c) => `<path d="${d}" fill="${wash(c, 0.4)}" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>`;
  const hy = t.elder ? -138 : -142; // 어르신은 고개가 조금 내려온다. 턱과 어깨 사이로 목이 보이게
  if (pose === 'bust') {
    return `<g ${wob} stroke-linejoin="round">
      ${longHair(t) ? `<g transform="translate(0 -104)"><path d="${backLong(t)}" fill="${hairWash(t)}" stroke="${INK}" stroke-width="1.6"/></g>` : ''}
      <path d="M-8 -74 h16 v11 q-8 4 -16 0 Z" fill="${wash(t.skin, 0.2)}" stroke="${INK}" stroke-width="1.4"/>
      <path d="${TORSO}" fill="${top}" stroke="${INK}" stroke-width="1.7"/>
      <path d="M-12 -65 Q0 -55 12 -65 M-34 -40 C-36 -26 -36 -12 -34 0 M34 -40 C36 -26 36 -12 34 0" fill="none" stroke="${INK}" stroke-width="1.1" opacity=".7"/>
      ${elderBust(t, paint)}${uniformBust(t, paint)}
      ${t.acc === 2 ? `<path d="${SCARF_B}" fill="${wash(t.hat, 0.4)}" stroke="${INK}" stroke-width="1.5"/>` : ''}
      ${t.style === 8 ? `<g transform="translate(0 -104)">${lineLocks(t, 1.6)}</g>` : ''}
      <g transform="translate(0 -104)">${lineHead({ ...t, style: headStyle(t) })}</g>
    </g>`;
  }
  return `<g ${wob} stroke-linejoin="round">
    ${longHair(t) ? `<g transform="translate(0 ${hy}) scale(.8)"><path d="${backLongS(t)}" fill="${hairWash(t)}" stroke="${INK}" stroke-width="2"/></g>` : ''}
    <path d="M-12 -46 L-11 -6 M12 -46 L11 -6" stroke="${INK}" stroke-width="12.5" stroke-linecap="round"/>
    <path d="M-12 -46 L-11 -6 M12 -46 L11 -6" stroke="${wash(t.tights ?? t.pants, t.tights ? 0.25 : 0.45)}" stroke-width="9.5" stroke-linecap="round"/>
    <ellipse cx="-13" cy="-3" rx="9" ry="4.6" fill="${INK}"/><ellipse cx="13" cy="-3" rx="9" ry="4.6" fill="${INK}"/>
    ${t.elder === 'f' ? paint(SKIRT, t.pants) : ''}
    ${t.skirt ? `<path d="${U_SKIRT}" fill="${wash(t.skirt, 0.25)}" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/><path d="${U_PLEATS}" fill="none" stroke="${INK}" stroke-width="1" stroke-linecap="round" opacity=".6"/>` : ''}
    ${t.elder === 'm' ? `<path d="${CANE}" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path d="${CANE}" fill="none" stroke="#b08a62" stroke-width="2.6" stroke-linecap="round"/>` : ''}
    <path d="${ARM_S}" stroke="${INK}" stroke-width="12" stroke-linecap="round" fill="none"/>
    <path d="${ARM_S}" stroke="${top}" stroke-width="9" stroke-linecap="round" fill="none"/>
    <circle cx="${-HAND_X}" cy="-57" r="5" fill="${wash(t.skin, 0.3)}" stroke="${INK}" stroke-width="1.3"/><circle cx="${HAND_X}" cy="-57" r="5" fill="${wash(t.skin, 0.3)}" stroke="${INK}" stroke-width="1.3"/>
    <path d="${NECK_S}" fill="${wash(t.skin, 0.2)}" stroke="${INK}" stroke-width="1.4"/>
    <path d="${COAT_S}" fill="${top}" stroke="${INK}" stroke-width="1.7"/>
    ${t.elder ? elderStand(t, paint) : t.outfit === 'uniform' ? uniformStand(t, paint) : `<path d="M0 -108 V-44 M-4 -92 h.1 M-4 -78 h.1 M-4 -64 h.1" fill="none" stroke="${INK}" stroke-width="1.1" stroke-linecap="round" opacity=".7"/>`}
    ${t.acc === 2 ? `<path d="${SCARF_S}" fill="${wash(t.hat, 0.4)}" stroke="${INK}" stroke-width="1.4"/>` : ''}
    ${t.style === 8 ? `<g transform="translate(0 ${hy}) scale(.8)">${lineLocks(t, 2, LOCKS_S, LOCK_LINES_S)}</g>` : ''}
    <g transform="translate(0 ${hy}) scale(.8)">${lineHead({ ...t, style: headStyle(t) })}</g>
  </g>`;
}

// ---------- 모던 톤: 선 없이 부드러운 명암 ----------
/** 모던 톤 손님. 그라디언트·필터는 id를 접두로 손님마다 따로 만든다 */
function modernPerson(/** @type {any} */ t, /** @type {'bust'|'stand'} */ pose, /** @type {string} */ id) {
  const grad = (/** @type {string} */ name, /** @type {string} */ c, lift = 0.16, sink = 0.24) => `
    <linearGradient id="${id}-${name}" x1=".2" y1="0" x2=".7" y2="1">
      <stop offset="0" stop-color="${mix(c, '#fff4e4', lift)}"/><stop offset=".55" stop-color="${c}"/><stop offset="1" stop-color="${mix(c, '#2a1810', sink)}"/>
    </linearGradient>`;
  const defs = `<defs>
    <radialGradient id="${id}-sk" cx=".38" cy=".3" r=".8">
      <stop offset="0" stop-color="${mix(t.skin, '#fff6ec', 0.35)}"/><stop offset=".6" stop-color="${t.skin}"/><stop offset="1" stop-color="${mix(t.skin, '#7a3a20', 0.22)}"/>
    </radialGradient>
    ${grad('hr', t.hair, 0.18, 0.3)}${grad('tp', t.top)}${grad('ht', t.hat)}${grad('pt', t.pants, 0.12, 0.3)}
    <filter id="${id}-s1" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.4"/></filter>
    <filter id="${id}-s3" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="3.2"/></filter>
    <filter id="${id}-s6" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>
    <clipPath id="${id}-face"><path d="${FACE}"/></clipPath>
    <clipPath id="${id}-torso"><path d="${TORSO}"/></clipPath>
    <clipPath id="${id}-coat"><path d="${COAT_S}"/></clipPath>
  </defs>`;
  const col = { hair: `url(#${id}-hr)`, hat: `url(#${id}-ht)` };
  const mpaint = (/** @type {string} */ d, /** @type {string} */ c) => `<path d="${d}" fill="${c}"/>`;
  const hy = t.elder ? -138 : -142;
  const eyes = t.smile
    ? `<path d="M-15 1.5 q4 -5 8 0 M7 1.5 q4 -5 8 0" fill="none" stroke="#3a2419" stroke-width="2.2" stroke-linecap="round"/>`
    : `<g fill="#2e1c14"><ellipse cx="-11" cy="0" rx="3" ry="3.9"/><ellipse cx="11" cy="0" rx="3" ry="3.9"/></g>
       <g fill="#fff"><circle cx="-10" cy="-1.4" r="1.15"/><circle cx="12" cy="-1.4" r="1.15"/></g>`;
  const glasses = t.acc === 1 ? `<g fill="none" stroke="#4a3328" stroke-width="1.4" opacity=".85"><circle cx="-11" cy="0" r="7.5"/><circle cx="11" cy="0" r="7.5"/><path d="M-3.5 -1 q3.5 -2 7 0"/></g>
       <path d="M-16 -4 l4 -2.5" stroke="#fff" stroke-width="1.2" opacity=".5" stroke-linecap="round"/>` : '';
  const head = (/** @type {number} */ st) => {
    const fr = front({ ...t, style: st });
    return `
    ${BACK[st] ? `<path d="${BACK[st]}" fill="${col.hair}"/>` : ''}
    <path d="M0 22 C14 22 26 28 26 34 L-26 34 C-26 28 -14 22 0 22 Z" fill="#000" opacity=".18" filter="url(#${id}-s3)"/>
    <circle cx="${-EAR({ style: st }).x}" cy="4" r="${EAR({ style: st }).r + 0.2}" fill="${mix(t.skin, '#7a3a20', 0.12)}"/><circle cx="${EAR({ style: st }).x}" cy="4" r="${EAR({ style: st }).r + 0.2}" fill="${mix(t.skin, '#7a3a20', 0.12)}"/>
    ${st === 8 ? `<path d="${EAR_IN}" fill="none" stroke="${mix(t.skin, '#3a1c10', 0.35)}" stroke-width="1.2" stroke-linecap="round"/><path d="M-34 0 q-1.5 3 0 6 M34 0 q1.5 3 0 6" fill="none" stroke="#fff" stroke-width="1" opacity=".25" stroke-linecap="round"/>` : ''}
    <path d="${FACE}" fill="url(#${id}-sk)"/>
    <g clip-path="url(#${id}-face)">
      <ellipse cx="14" cy="22" rx="26" ry="16" fill="#7a3a20" opacity=".14" filter="url(#${id}-s3)"/>
      <path d="M-30 -10 Q0 -2 30 -10 L30 -40 L-30 -40 Z" fill="#3a1c10" opacity=".22" filter="url(#${id}-s3)"/>
    </g>
    <g fill="#ff8a7a" opacity=".42" filter="url(#${id}-s1)"><ellipse cx="-19" cy="9" rx="5.6" ry="3.4"/><ellipse cx="19" cy="9" rx="5.6" ry="3.4"/></g>
    ${eyes}${glasses}
    <path d="M-3.2 10.5 q3.2 3 6.4 0" fill="none" stroke="#7a3f2c" stroke-width="1.6" stroke-linecap="round"/>
    ${elderMarks(t, mix(t.skin, '#5a2a18', 0.55), t.hair, false)}
    ${fr.map((p) => `<path d="${p.d}" fill="${col[p.c]}"/>`).join('')}
    ${st === 6 ? `<g fill="none" stroke="#fff" stroke-width="1.6" opacity=".35" stroke-linecap="round">${Array.from({ length: 12 }, (_, i) => {
      const a = ((-22 + i * 20) * Math.PI) / 180, x = 31 * Math.cos(a), y = -4 - 33 * Math.sin(a);
      return `<path d="M${(x - 5).toFixed(1)} ${(y - 3).toFixed(1)} q4 -4 8 -1"/>`;
    }).join('')}</g><g fill="#000" opacity=".1">${Array.from({ length: 6 }, (_, i) => `<circle cx="${(-25 + i * 10).toFixed(1)}" cy="${(-30 + Math.abs(i - 2.5) * 4).toFixed(1)}" r="2.4"/>`).join('')}</g>` : ''}
    ${st === 5 || st === 7
      ? `<path d="M-18 -38 Q-4 -45 12 -40" fill="none" stroke="#fff" stroke-width="3" opacity=".22" stroke-linecap="round" filter="url(#${id}-s1)"/>`
      : `<path d="M-20 -26 Q-6 -36 12 -32" fill="none" stroke="#fff" stroke-width="3.2" opacity=".28" stroke-linecap="round" filter="url(#${id}-s1)"/>`}
    <path d="${st === 8 ? 'M-32 -14 C-32 -30 -18 -42 0 -42 C18 -42 32 -30 32 -14' : st === 9 ? 'M-34 -14 C-36 -38 -16 -43 0 -43 C16 -43 36 -38 34 -14' : 'M-30 -14 C-30 -34 -14 -41 0 -41 C14 -41 30 -34 30 -14'}" fill="none" stroke="#ffcf8c" stroke-width="2.4" opacity=".55" filter="url(#${id}-s1)"/>`;
  };

  // 어깨 앞으로 흘러내린 머리: 몸 위에 떨어지는 옅은 그림자 + 머리칼 + 바깥쪽 윤기
  const [lockD, lockLines] = pose === 'stand' ? [LOCKS_S, LOCK_LINES_S] : [LOCKS, LOCK_LINES];
  const locks = `<path d="${lockD}" fill="#000" opacity=".2" filter="url(#${id}-s3)" transform="translate(2 3)"/>
    <path d="${lockD}" fill="${col.hair}"/>
    <path d="${lockLines}" fill="none" stroke="#fff" stroke-width="2" opacity=".16" stroke-linecap="round" filter="url(#${id}-s1)"/>`;
  if (pose === 'bust') {
    return `${defs}
    <ellipse cx="0" cy="-6" rx="52" ry="12" fill="#000" opacity=".25" filter="url(#${id}-s6)"/>
    ${longHair(t) ? `<g transform="translate(0 -104)"><path d="${backLong(t)}" fill="${col.hair}"/></g>` : ''}
    <path d="M-8 -76 h16 v13 q-8 5 -16 0 Z" fill="${mix(t.skin, '#7a3a20', 0.15)}"/>
    <path d="${TORSO}" fill="url(#${id}-tp)"/>
    <g clip-path="url(#${id}-torso)">
      <ellipse cx="0" cy="-64" rx="22" ry="8" fill="#2a1408" opacity=".3" filter="url(#${id}-s3)"/>
      <path d="M-34 -44 C-38 -26 -38 -10 -36 4 M34 -44 C38 -26 38 -10 36 4" fill="none" stroke="#2a1408" stroke-width="5" opacity=".14" filter="url(#${id}-s3)"/>
      <path d="M-40 -50 Q-30 -62 -12 -64" fill="none" stroke="#ffcf8c" stroke-width="3" opacity=".45" filter="url(#${id}-s1)"/>
    </g>
    <path d="M-12 -64 Q0 -55 12 -64" fill="none" stroke="${mix(t.top, '#2a1810', 0.35)}" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>
    ${elderBust(t, mpaint)}${uniformBust(t, mpaint)}
    ${t.acc === 2 ? `<path d="${SCARF_B}" fill="url(#${id}-ht)"/>` : ''}
    ${t.style === 8 ? `<g transform="translate(0 -104)">${locks}</g>` : ''}
    <g transform="translate(0 -104)">${head(headStyle(t))}</g>`;
  }
  return `${defs}
    <ellipse cx="0" cy="-1" rx="29" ry="6" fill="#000" opacity=".28" filter="url(#${id}-s3)"/>
    ${longHair(t) ? `<g transform="translate(0 ${hy}) scale(.8)"><path d="${backLongS(t)}" fill="${col.hair}"/></g>` : ''}
    <path d="M-12 -46 L-11 -7 M12 -46 L11 -7" stroke="${t.tights ?? `url(#${id}-pt)`}" stroke-width="11" stroke-linecap="round"/>
    <g fill="#2b201b"><ellipse cx="-13" cy="-4" rx="9.5" ry="5"/><ellipse cx="13" cy="-4" rx="9.5" ry="5"/></g>
    <g fill="#fff" opacity=".18"><ellipse cx="-15" cy="-6.5" rx="4" ry="1.4"/><ellipse cx="11" cy="-6.5" rx="4" ry="1.4"/></g>
    ${t.elder === 'f' ? `<path d="${SKIRT}" fill="url(#${id}-pt)"/>` : ''}
    ${t.skirt ? `<path d="${U_SKIRT}" fill="${t.skirt}"/><path d="${U_PLEATS}" fill="none" stroke="${mix(t.skirt, '#000', 0.35)}" stroke-width="1.4" stroke-linecap="round"/><path d="M-18 -48 L-21.5 -30" stroke="#fff" stroke-width="2" opacity=".1" stroke-linecap="round"/>` : ''}
    ${t.elder === 'm' ? `<path d="${CANE}" fill="none" stroke="#8a6440" stroke-width="3.4" stroke-linecap="round"/>` : ''}
    <path d="${ARM_S}" stroke="${mix(t.top, '#2a1810', 0.18)}" stroke-width="10.5" stroke-linecap="round" fill="none"/>
    <circle cx="${-HAND_X}" cy="-57" r="5.2" fill="url(#${id}-sk)"/><circle cx="${HAND_X}" cy="-57" r="5.2" fill="url(#${id}-sk)"/>
    <path d="${NECK_S}" fill="${mix(t.skin, '#7a3a20', 0.15)}"/>
    <path d="${COAT_S}" fill="url(#${id}-tp)"/>
    <g clip-path="url(#${id}-coat)">
      <ellipse cx="0" cy="-110" rx="16" ry="7" fill="#2a1408" opacity=".3" filter="url(#${id}-s3)"/>
      <ellipse cx="12" cy="-60" rx="10" ry="30" fill="#2a1408" opacity=".14" filter="url(#${id}-s6)"/>
      <path d="M-17 -96 Q-14.5 -110 -7 -112" fill="none" stroke="#ffcf8c" stroke-width="3" opacity=".45" filter="url(#${id}-s1)"/>
    </g>
    ${t.elder ? elderStand(t, mpaint) : t.outfit === 'uniform' ? uniformStand(t, mpaint) : `<path d="M0 -108 V-44" stroke="${mix(t.top, '#2a1810', 0.3)}" stroke-width="1.3" opacity=".6"/>
    <g fill="${mix(t.top, '#2a1810', 0.4)}"><circle cx="-4" cy="-92" r="1.6"/><circle cx="-4" cy="-78" r="1.6"/><circle cx="-4" cy="-64" r="1.6"/></g>`}
    ${t.acc === 2 ? `<path d="${SCARF_S}" fill="url(#${id}-ht)"/>` : ''}
    ${t.style === 8 ? `<g transform="translate(0 ${hy}) scale(.8)">${locks}</g>` : ''}
    <g transform="translate(0 ${hy}) scale(.8)">${head(headStyle(t))}</g>`;
}

// ---------- 창밖을 걷는 옆모습 ----------
// 작게(약 0.3배) 보이므로 얼굴은 눈·볼만. 머리는 뒤쪽으로 덮이고, 모자는 앞모습과 같은 색
const W_N = -112, W_HIP = -58, W_HY = -144;
const W_NECK = `M-2 ${W_HY + 16} h12 V${W_N + 6} h-12 Z`; // 턱 밑에서 옷깃 안으로
const wLeg = (/** @type {number} */ hx, /** @type {number} */ kx, /** @type {number} */ ky, /** @type {number} */ fx) => `M${hx} ${W_HIP} Q${kx} ${ky} ${fx} -4`;
const wArm = (/** @type {number} */ ex, /** @type {number} */ ey, /** @type {number} */ hx, /** @type {number} */ hy) => `M3 ${W_N + 10} Q${ex} ${ey} ${hx} ${hy}`;
const STEPS = {
  a: { legs: [wLeg(3, 13, -30, 20), wLeg(-3, -9, -28, -18)], feet: [[22, -4], [-16, -4]], arms: wArm(-8, -88, -14, -70) + wArm(14, -90, 18, -72), lift: 0 },
  b: { legs: [wLeg(2, 6, -30, 3), wLeg(-2, -4, -28, -6)], feet: [[5, -4], [-4, -4]], arms: wArm(4, -86, 6, -66) + wArm(0, -86, 2, -66), lift: -2 },
};
const W_COAT = `M-15 ${W_N} Q2 ${W_N - 6} 17 ${W_N} C23 ${W_N + 12} 23 -80 23 ${W_HIP + 2} L-20 ${W_HIP + 2} C-20 -80 -20 ${W_N + 12} -15 ${W_N} Z`;
// 옆얼굴 기준 머리 (머리 가운데 원점, 반지름 26)
const W_FACE = 'M0 -26 C15 -26 26 -15 26 0 C26 15 15 26 0 26 C-15 26 -26 15 -26 0 C-26 -15 -15 -26 0 -26 Z';
function walkHair(/** @type {any} */ t) {
  const cap = 'M-28 8 C-32 -22 -14 -34 4 -34 C18 -34 28 -26 28 -14 C20 -20 10 -20 4 -16 C-2 -10 -10 -4 -14 6 C-18 8 -24 10 -28 8 Z';
  const out = [{ d: cap, c: 'hair' }];
  if (t.style === 1 || t.style === 9) out.unshift({ d: 'M-30 -6 C-32 -30 -10 -36 6 -34 L-6 20 Q-20 26 -30 18 Z', c: 'hair' });
  if (longHair(t)) out.unshift({ d: 'M-30 -6 C-32 -30 -10 -36 6 -34 L-4 48 Q-22 54 -32 44 Z', c: 'hair' });
  if (t.style === 2) out.unshift({ d: 'M-22 -36 a10 10 0 1 0 .01 0 Z', c: 'hair' });
  if (t.style === 3) out.push({ d: 'M-28 -16 C-30 -40 26 -44 32 -18 C18 -24 -14 -24 -28 -16 Z', c: 'hat' });
  if (t.style === 5) out.push({ d: 'M-22 -14 C-22 -42 24 -42 24 -14 Z M-34 -11 Q2 -24 38 -11 Q2 -2 -34 -11 Z', c: 'hat' });
  if (t.style === 6) out.splice(0, 1, { d: Array.from({ length: 9 }, (_, i) => {
    const a = ((40 + i * 22) * Math.PI) / 180;
    return ring(-2 + 28 * Math.cos(a), -6 - 30 * Math.sin(a), 9);
  }).join(' '), c: 'hair' });
  if (t.style === 7) out.splice(0, 1, { d: 'M-27 6 C-30 -4 -29 -10 -26 -14 L-18 -14 C-20 -6 -22 0 -27 6 Z', c: 'hair' }, { d: 'M-28 -12 C-30 -34 14 -40 26 -20 L40 -15 Q30 -10 -28 -12 Z', c: 'hat' });
  return out;
}
function walkFrames(/** @type {any} */ t, /** @type {(part: string, d: string, extra?: string) => string} */ paint, /** @type {string} */ face) {
  // 할아버지는 등을 굽히고 지팡이를 앞으로 짚는다, 할머니는 긴 치마
  const lean = t.elder === 'm' ? `rotate(9 0 ${W_HIP})` : t.elder === 'f' ? `rotate(4 0 ${W_HIP})` : '';
  return ['a', 'b'].map((k) => {
    const x = STEPS[k];
    const cane = t.elder === 'm' ? paint('cane', k === 'a' ? 'M24 -72 L34 -3' : 'M18 -70 L22 -3') : '';
    return `<g class="wf wf-${k}" transform="translate(0 ${x.lift})">
      ${x.legs.map((d) => paint('pants', d)).join('')}
      ${x.feet.map(([fx, fy]) => paint('shoe', `M${fx - 2} ${fy - 4} h12 q4 0 4 4 h-16 Z`)).join('')}
      ${t.elder === 'f' ? paint('skirt', `M-21 ${W_HIP} L-24 -20 Q2 -16 26 -20 L23 ${W_HIP} Z`) : ''}
      ${cane}
      <g transform="${lean}">
        ${paint('neck', W_NECK)}
        ${paint('coat', W_COAT)}
        ${paint('sleeve', x.arms)}
        <g transform="translate(4 ${W_HY})">${face}</g>
      </g>
    </g>`;
  }).join('');
}

/** 선 톤 옆모습 (u가 없으면 손떨림 없이) */
function lineWalker(/** @type {any} */ t, /** @type {string} */ u) {
  const col = { hair: hairWash(t), hat: wash(t.hat, 0.4) };
  const face = `${walkHair(t).filter((p) => p.d.startsWith('M-30') || p.d.startsWith('M-22 -36')).map((p) => `<path d="${p.d}" fill="${col.hair}" stroke="${INK}" stroke-width="2.2"/>`).join('')}
    <path d="${W_FACE}" fill="${wash(t.skin, 0.3)}" stroke="${INK}" stroke-width="2.2"/>
    <ellipse cx="13" cy="0" rx="2.6" ry="3.6" fill="${INK}"/>
    <path d="M12 9 l3 -4 M16 9 l3 -4" stroke="#d9652b" stroke-width="1.4" opacity=".7"/>
    ${walkHair(t).filter((p) => !(p.d.startsWith('M-30') || p.d.startsWith('M-22 -36'))).map((p) => `<path d="${p.d}" fill="${col[p.c]}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>`).join('')}`;
  const paint = (part, d) => {
    if (part === 'pants') return `<path d="${d}" fill="none" stroke="${INK}" stroke-width="13" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${wash(t.pants, 0.45)}" stroke-width="9" stroke-linecap="round"/>`;
    if (part === 'shoe') return `<path d="${d}" fill="${INK}"/>`;
    if (part === 'skirt') return `<path d="${d}" fill="${wash(t.pants, 0.45)}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>`;
    if (part === 'cane') return `<path d="${d}" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`;
    if (part === 'neck') return `<path d="${d}" fill="${wash(t.skin, 0.3)}" stroke="${INK}" stroke-width="2.2"/>`;
    if (part === 'coat') return `<path d="${d}" fill="${wash(t.top, 0.5)}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>`;
    return `<path d="${d}" fill="none" stroke="${INK}" stroke-width="10.5" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${wash(t.top, 0.5)}" stroke-width="6.5" stroke-linecap="round"/>`;
  };
  return `<g ${u ? `filter="url(#${u}-wob)"` : ''}>${walkFrames(t, paint, face)}</g>`;
}

/** 모던 톤 옆모습: 선 없이 색과 옅은 그늘만 */
function modernWalker(/** @type {any} */ t) {
  const dark = (/** @type {string} */ c, k = 0.22) => mix(c, '#2a1810', k);
  const col = { hair: t.hair, hat: t.hat };
  const parts = walkHair(t);
  const back = parts.filter((p) => p.d.startsWith('M-30') || p.d.startsWith('M-22 -36'));
  const fr = parts.filter((p) => !back.includes(p));
  const face = `${back.map((p) => `<path d="${p.d}" fill="${col[p.c]}"/>`).join('')}
    <path d="${W_FACE}" fill="${t.skin}"/>
    <path d="M-26 4 C-24 18 -10 26 4 26 C-8 20 -16 12 -18 0 Z" fill="${dark(t.skin, 0.18)}"/>
    <ellipse cx="13" cy="0" rx="2.8" ry="3.8" fill="#2e1c14"/>
    <ellipse cx="15" cy="9" rx="5" ry="3" fill="#ff8a7a" opacity=".45"/>
    ${fr.map((p) => `<path d="${p.d}" fill="${col[p.c]}"/>`).join('')}
    <path d="M-12 -30 Q2 -36 16 -30" fill="none" stroke="#fff" stroke-width="3.5" opacity=".25" stroke-linecap="round"/>`;
  const paint = (part, d) => {
    if (part === 'pants') return `<path d="${d}" fill="none" stroke="${t.pants}" stroke-width="11" stroke-linecap="round"/>`;
    if (part === 'shoe') return `<path d="${d}" fill="#2b201b"/>`;
    if (part === 'skirt') return `<path d="${d}" fill="${t.pants}"/>`;
    if (part === 'cane') return `<path d="${d}" fill="none" stroke="#8a6440" stroke-width="3.6" stroke-linecap="round"/>`;
    if (part === 'neck') return `<path d="${d}" fill="${dark(t.skin, 0.18)}"/>`;
    if (part === 'coat') return `<path d="${d}" fill="${t.top}"/><path d="M8 ${W_N + 4} C20 ${W_N + 14} 22 -80 22 ${W_HIP + 2} L10 ${W_HIP + 2} C12 -80 12 ${W_N + 16} 8 ${W_N + 4} Z" fill="${dark(t.top, 0.16)}"/>`;
    return `<path d="${d}" fill="none" stroke="${dark(t.top, 0.2)}" stroke-width="8" stroke-linecap="round"/>`;
  };
  return walkFrames(t, paint, face);
}

// 실루엣: 선 톤 그림(외곽선이 같고, 반투명한 그림자가 없다)의 모양대로 한 색으로 덮는다
export function silFilter(/** @type {string} */ id, /** @type {string} */ color) {
  return `<filter id="${id}" x="-20%" y="-20%" width="140%" height="140%">
    <feFlood flood-color="${color}"/><feComposite in2="SourceAlpha" operator="in"/></filter>`;
}

/**
 * 손님 한 명을 톤에 맞게 그린다.
 * @param {boolean} modern
 * @param {Look} look  look.animal이 있으면 동물 손님 (render/animals.js)
 * @param {'bust'|'stand'|'walk'} pose
 * @param {string} u  장면 접두 (선 톤의 wob 필터, 모던 톤의 그라디언트 id)
 * @param {{ key?: string, sil?: 'flat'|'rim' }} [o]  key: 한 장면에 같은 자세가 둘이면 서로 다른 값 (id가 겹치지 않게)
 *   sil: 실루엣으로 (flat: 한 색, rim: 역광 - 짙은 실루엣에 빛을 등진 테두리)
 */
export function person(modern, look, pose, u, o = {}) {
  if (look.animal) return animal(modern, { animal: look.animal }, pose, u, o);
  const t = traits(look);
  const key = o.key ?? '';
  if (o.sil) {
    const id = `${u}-sil-${pose}${key}`;
    const shape = pose === 'walk' ? lineWalker(t, modern ? '' : u) : linePerson(t, pose, modern ? '' : u);
    const dark = modern ? '#0b0705' : INK;
    const rim = o.sil === 'rim' ? `<g filter="url(#${id}-r)" transform="translate(-1.8 -1.4)">${shape}</g>` : '';
    return `<defs>${silFilter(id, dark)}${o.sil === 'rim' ? silFilter(`${id}-r`, modern ? '#ffb867' : '#fbf7ef') : ''}</defs>
      ${rim}<g filter="url(#${id})" ${modern ? '' : 'opacity=".88"'}>${shape}</g>`;
  }
  if (pose === 'walk') return modern ? modernWalker(t) : lineWalker(t, u);
  return modern ? modernPerson(t, pose, `${u}-${pose}${key}`) : linePerson(t, pose, u);
}
