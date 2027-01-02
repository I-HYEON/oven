// 나만의 베이커리: 손님과 값 매기기 (순수 함수, 화면과 무관)
//
// 값 = 실제로 구운 분 × 결과 배율 (× 묵은 빵 배율). 원하던 빵이면 팁 20%.
// 원하지 않는 빵을 건네면 손님은 왜 안 사는지 한마디 하고 그냥 간다 (빵도 돈도 잃지 않는다).
// 찾는 빵이 없으면 "지금은 없어요"라고 답할 수 있다. 손님은 다음에 오겠다며 간다.

/** @typedef {import('../types.js').BreadType} BreadType */
/** @typedef {import('../types.js').BakeResult} BakeResult */

/**
 * 진열장의 빵 한 개
 * @typedef {object} CaseBread
 * @property {string} id
 * @property {BreadType} type
 * @property {BakeResult} result
 * @property {number} bakedMs
 * @property {number} ageDays   구운 날로부터 지난 날 수 (0 = 오늘)
 * @property {number} [seed]    빵 모양 시드 (한 판의 몇 번째 빵인지에 따라 다르다)
 */

/**
 * 손님이 찾는 빵. 비어 있는 조건은 아무거나 괜찮다는 뜻.
 * @typedef {object} Want
 * @property {BreadType} [type]
 * @property {BakeResult[]} [results]
 * @property {boolean} [stale]   묵은 빵(또는 results에 맞는 빵)을 찾는다
 * @property {boolean} [all]     (동물 손님) 묵은 빵을 트레이 상관없이 전부 가져간다
 */

/**
 * @typedef {object} Customer
 * @property {string} id
 * @property {boolean} regular
 * @property {'dog'|'cat'} [animal]  동물 손님: 묵은 빵을 0원에 전부 가져간다
 * @property {Want} want
 * @property {[number, number]} hours  오는 시간대 [시작, 끝) (끝이 작으면 자정을 넘김)
 * @property {number} [often]  다른 단골에 비해 얼마나 자주 오는지 (없으면 1, 0.5면 절반쯤)
 * @property {{ seed: number, hat?: number, hair?: string, skin?: string, outfit?: 'uniform', elder?: 'f'|'m', animal?: 'dog'|'cat', size: number }} look  생김새 (render/people.js가 seed로 그린다. hat은 머리 모양, hair는 머리색, skin은 피부색, outfit은 옷차림(교복), elder는 할머니·할아버지)
 * @property {{ p: number, max: number }} [many]  여러 개 사 갈 확률과 최대 개수
 * @property {number} [n]  이번에 사 갈 개수 (nextCustomer가 정한다, 없으면 1)
 */

export const STALE_DAYS = 2;
export const TIP = 0.2;

/** @type {Record<BakeResult, number>} */
export const RESULT_RATE = {
  golden: 1, uneven: 0.8, early: 0.7, underbaked: 0.5, collapsed: 0.3, raw: 0,
};
const STALE_RATE = 0.5;

export const isStale = (b) => b.ageDays >= STALE_DAYS;

/** 빵 한 개의 값 (팁 제외) */
export function price(b) {
  const min = b.bakedMs / 60000;
  return Math.max(1, Math.round(min * RESULT_RATE[b.result] * (isStale(b) ? STALE_RATE : 1)));
}

/**
 * 손님이 이 빵을 사지 않는 이유. 산다면 null.
 * @returns {null | 'type' | 'stale' | 'fresh' | 'soft' | 'firm'}
 *   type: 다른 종류 / stale: 묵었음 / fresh: (묵은 빵을 찾는데) 너무 멀쩡함
 *   soft: 덜 익었음 / firm: (말랑한 걸 찾는데) 너무 구워짐
 */
export function mismatch(want, b) {
  if (want.type && want.type !== b.type) return 'type';
  if (want.stale) return isStale(b) || want.results?.includes(b.result) ? null : 'fresh';
  if (isStale(b)) return 'stale'; // 묵은 빵은 묵은 빵을 찾는 손님만 산다
  if (want.results && !want.results.includes(b.result)) {
    const SOFT = ['raw', 'underbaked', 'early', 'collapsed'];
    return SOFT.includes(b.result) && !want.results.some((r) => SOFT.includes(r)) ? 'soft' : want.results.includes('underbaked') ? 'firm' : 'soft';
  }
  return null;
}

/** 이 빵이 손님이 찾는 빵인가 */
export const matches = (want, b) => mismatch(want, b) === null;

/**
 * 빵을 건넨 결과
 * @returns {{ sold: true, amount: number, tip: number } | { sold: false, reason: string }}
 */
export function offer(customer, b) {
  const reason = mismatch(customer.want, b);
  if (reason) return { sold: false, reason };
  if (customer.animal) return { sold: true, amount: 0, tip: 0 }; // 동물은 돈이 없다: 0원 판매
  const amount = price(b), tip = Math.round(amount * TIP);
  return { sold: true, amount: amount + tip, tip };
}

const GOOD = /** @type {BakeResult[]} */ (['golden', 'uneven', 'early']);
// 종류만 말하는 손님은 주저앉은 빵만 아니면 괜찮다
const ANY = /** @type {BakeResult[]} */ (['golden', 'uneven', 'early', 'underbaked']);

/** 단골: 고정된 생김새와 취향, 자주 오는 시간 */
/** @type {Customer[]} */
export const REGULARS = [
  { id: 'commuter', regular: true, want: { results: ['golden'] }, hours: [6, 10], look: { seed: 11, hat: 4, hair: '#2a2a30', skin: '#f0caa9', size: 1 }, many: { p: 0.35, max: 3 } },
  { id: 'grandpa', regular: true, want: { type: 'baguette', results: ['golden'] }, hours: [9, 17], look: { seed: 23, hat: 3, hair: '#e4dfd8', elder: 'm', size: 0.94 } },
  { id: 'student', regular: true, want: { results: ['underbaked', 'early'] }, hours: [13, 20], look: { seed: 37, hat: 1, size: 0.95 } },
  { id: 'kid', regular: true, want: { type: 'cookie', results: ['golden', 'uneven', 'early', 'underbaked'] }, hours: [12, 18], look: { seed: 41, hat: 0, size: 0.74 }, many: { p: 0.5, max: 3 } },
  // 비둘기 할머니: 시간과 상관없이, 가져갈 빵(묵은 빵·주저앉은 빵)이 있을 때만 GRANDMA_P 확률로 온다 (nextCustomer)
  { id: 'grandma', regular: true, want: { stale: true, results: ['collapsed'] }, hours: [0, 24], look: { seed: 53, hat: 2, hair: '#e8e3dc', elder: 'f', size: 0.88 }, many: { p: 0.6, max: 4 } },
  // 여고생: 시간 상관없이 종종 들른다. 바삭하게 구운 크루아상을 찾고, 가끔 친구들 몫까지 사 간다
  { id: 'schoolgirl', regular: true, want: { type: 'croissant', results: ['golden', 'uneven'] }, hours: [0, 24], often: 0.5, look: { seed: 67, hat: 0, hair: '#5a3a26', skin: '#e0b08b', outfit: 'uniform', size: 1.04 }, many: { p: 0.5, max: 3 } },
];

/**
 * 동물 손님: 묵은 빵이 ANIMAL_MIN개 이상 쌓이면 시간과 상관없이 찾아와, 묵은 빵을 전부 0원에 사 간다.
 * 강아지와 고양이는 생김새·말만 다르고 똑같이 움직인다. 갓 구운 주저앉은 빵은 할머니 몫이라 안 가져간다.
 * @type {Customer[]}
 */
export const ANIMALS = [
  { id: 'dog', animal: 'dog', regular: false, want: { stale: true, all: true }, hours: [0, 24], look: { seed: 7, animal: 'dog', size: 1 } },
  { id: 'cat', animal: 'cat', regular: false, want: { stale: true, all: true }, hours: [0, 24], look: { seed: 9, animal: 'cat', size: 1 } },
];
export const ANIMAL_MIN = 3;
const ANIMAL_P = 0.5; // 묵은 빵이 쌓였을 때 다음 손님이 동물일 확률
const GRANDMA_P = 0.5; // 묵은 빵이나 주저앉은 빵이 있을 때 (동물이 안 오면) 다음 손님이 할머니일 확률

/** 진열장의 묵은 빵 수 @param {CaseBread[]} cases */
export const staleCount = (cases) => cases.filter(isStale).length;

/** 지나가는 손님이 찾는 것: "잘 구운 거 아무거나", 또는 종류 하나 (익은 정도는 따지지 않음) */
const PASSER_WANTS = /** @type {Want[]} */ ([
  { results: GOOD },
  { type: 'cookie', results: ANY },
  { type: 'croissant', results: ANY },
  { type: 'baguette', results: ANY },
  { type: 'boule', results: ANY },
]);

const inHours = ([a, b], h) => (a <= b ? h >= a && h < b : h >= a || h < b);

/**
 * 다음 손님 고르기. 진열장으로 들어줄 수 있는 손님을 5배 더 자주 고른다.
 * 같은 단골이 연달아 오지는 않는다. 묵은 빵이 쌓였으면 동물 손님이, 그다음으로 비둘기 할머니가 먼저 올 수 있다.
 * @param {number} hour 0~24
 * @param {CaseBread[]} cases
 * @param {() => number} rng
 * @param {string} [lastId]
 * @returns {Customer}
 */
export function nextCustomer(hour, cases, rng, lastId) {
  // 묵은 빵이 쌓였으면 절반은 동물 손님 (연달아 오지는 않는다)
  const stale = staleCount(cases);
  if (stale >= ANIMAL_MIN && !ANIMALS.some((a) => a.id === lastId) && rng() < ANIMAL_P) {
    const a = ANIMALS[Math.floor(rng() * ANIMALS.length)];
    return { ...a, n: stale };
  }
  // 할머니는 줄 빵이 있을 때만 온다 (헛걸음하지 않는다)
  const grandma = REGULARS.find((c) => c.id === 'grandma');
  if (grandma && lastId !== grandma.id && cases.some((b) => matches(grandma.want, b)) && rng() < GRANDMA_P) {
    return { ...grandma, n: howMany(grandma, cases, rng) };
  }
  /** @type {Customer[]} */
  const pool = REGULARS.filter((c) => c !== grandma && inHours(c.hours, hour) && c.id !== lastId);
  PASSER_WANTS.forEach((want, i) => {
    const seed = 1000 + Math.floor(rng() * 9000);
    pool.push({ id: `passer-${i}`, regular: false, want, hours: [0, 24], look: { seed, hat: Math.floor(rng() * 4), size: 0.92 + rng() * 0.12 }, many: { p: 0.2, max: 3 } });
  });
    // 들어줄 수 없는 손님도 가끔은 온다 ("다음엔 바게트를 구워 볼까" 하는 작은 힌트)
  const weight = (c) => (cases.some((b) => matches(c.want, b)) ? 1 : 0.2) * (c.regular ? 1.6 : 1) * (c.often ?? 1);
  const total = pool.reduce((s, c) => s + weight(c), 0);
  let r = rng() * total;
  let pick = pool[pool.length - 1];
  for (const c of pool) { r -= weight(c); if (r <= 0) { pick = c; break; } }
  return { ...pick, n: howMany(pick, cases, rng) };
}

/**
 * 몇 개 사 갈지. 들어줄 수 있는 무더기(같은 빵이 여럿)가 있을 때만 여러 개를 찾는다.
 * @param {Customer} c @param {CaseBread[]} cases @param {() => number} rng
 */
export function howMany(c, cases, rng) {
  if (!c.many) return 1;
  const most = Math.max(0, ...groupCase(cases).flatMap((tr) => tr.piles).filter((p) => matches(c.want, p.items[0])).map((p) => p.ids.length));
  const top = Math.min(c.many.max, most);
  if (top < 2 || rng() >= c.many.p) return 1;
  return 2 + Math.floor(rng() * (top - 1));
}

// ---------- 진열장: 종류별 둥근 트레이, 트레이 안에서는 굽기 결과별 무더기 ----------
export const TRAY_ORDER = /** @type {BreadType[]} */ (['cookie', 'croissant', 'baguette', 'boule']);
const RESULT_ORDER = /** @type {BakeResult[]} */ (['golden', 'uneven', 'early', 'underbaked', 'collapsed']);
export const MAX_PILES = 4; // 트레이 하나에 놓을 수 있는 무더기 수

/**
 * 같은 종류·같은 결과(묵은 빵은 결과와 상관없이 한 무더기)를 한 무더기로.
 * @typedef {object} Pile
 * @property {string} key
 * @property {BreadType} type
 * @property {BakeResult} result   묵은 무더기는 가장 많은 결과
 * @property {boolean} stale
 * @property {string[]} ids        오래된 것부터 (팔 때 앞에서부터 나간다)
 * @property {CaseBread[]} items   ids와 같은 순서
 *
 * @param {(CaseBread & { endedAt?: number })[]} breads
 * @returns {{ type: BreadType, piles: Pile[] }[]}  TRAY_ORDER 순서의 트레이 넷 (비어 있어도 놓는다)
 */
export function groupCase(breads) {
  return TRAY_ORDER.map((type) => {
    /** @type {Map<string, Pile>} */
    const piles = new Map();
    const mine = breads.filter((b) => b.type === type).sort((a, b) => (a.endedAt ?? 0) - (b.endedAt ?? 0));
    for (const b of mine) {
      const stale = isStale(b), key = `${type}|${stale ? 'stale' : b.result}`;
      if (!piles.has(key)) piles.set(key, { key, type, result: b.result, stale, ids: [], items: [] });
      const p = piles.get(key);
      p.ids.push(b.id); p.items.push(b);
    }
    const rank = (p) => (p.stale ? 99 : RESULT_ORDER.indexOf(p.result));
    const list = [...piles.values()].sort((a, b) => rank(a) - rank(b));
    // 자리가 모자라면 작은 무더기부터 뺀다 (드문 경우)
    while (list.length > MAX_PILES) list.splice(list.indexOf(list.reduce((m, p) => (p.ids.length < m.ids.length ? p : m))), 1);
    return { type, piles: list };
  });
}
