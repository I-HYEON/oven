import test from 'node:test';
import assert from 'node:assert/strict';
import { price, matches, offer, nextCustomer, groupCase, howMany, REGULARS, ANIMALS, ANIMAL_MIN } from '../src/shop/rules.js';
import { mulberry32 } from '../src/core/util.js';

const bread = (o = {}) => ({ id: 'b', type: 'baguette', result: 'golden', bakedMs: 50 * 60000, ageDays: 0, ...o });
const who = (id) => REGULARS.find((c) => c.id === id);

test('값은 구운 분에 결과 배율을 곱한다', () => {
  assert.equal(price(bread()), 50);
  assert.equal(price(bread({ result: 'underbaked' })), 25);
  assert.equal(price(bread({ result: 'collapsed', bakedMs: 10 * 60000 })), 3);
  assert.equal(price(bread({ ageDays: 2 })), 25); // 묵은 빵은 절반
  assert.equal(price(bread({ result: 'collapsed', bakedMs: 1000 })), 1); // 최소 1
});

test('원하던 빵이면 팁을 얹어 사고, 아니면 사지 않는다', () => {
  assert.deepEqual(offer(who('grandpa'), bread()), { sold: true, amount: 60, tip: 10 });
  assert.deepEqual(offer(who('grandpa'), bread({ type: 'boule' })), { sold: false, reason: 'type' });
  assert.deepEqual(offer(who('grandpa'), bread({ result: 'underbaked' })), { sold: false, reason: 'soft' });
  assert.deepEqual(offer(who('student'), bread()), { sold: false, reason: 'firm' });
  assert.deepEqual(offer(who('commuter'), bread({ ageDays: 3 })), { sold: false, reason: 'stale' });
  assert.deepEqual(offer(who('grandma'), bread()), { sold: false, reason: 'fresh' });
});

test('실패한 빵과 묵은 빵도 찾는 손님이 있다', () => {
  assert.ok(matches(who('student').want, bread({ result: 'underbaked' })));
  assert.ok(matches(who('grandma').want, bread({ result: 'collapsed' })));
  assert.ok(matches(who('grandma').want, bread({ ageDays: 3 })));
  assert.ok(!matches(who('grandma').want, bread()));
  // 묵은 빵은 다른 손님은 사지 않는다
  assert.ok(!matches(who('commuter').want, bread({ ageDays: 2 })));
});

test('손님은 시간대를 따르고, 같은 단골이 연달아 오지 않는다', () => {
  const rng = mulberry32(5);
  for (let i = 0; i < 200; i++) {
    const c = nextCustomer(22, [bread({ type: 'boule' })], rng, 'schoolgirl');
    assert.notEqual(c.id, 'schoolgirl');
    assert.ok(!['commuter', 'grandpa', 'kid', 'grandma', 'student'].includes(c.id));
  }
  const seen = new Set();
  for (let i = 0; i < 300; i++) seen.add(nextCustomer(7, [bread()], rng).id);
  assert.ok(seen.has('commuter') && !seen.has('grandpa')); // 7시: 회사원은 오고 할아버지(9시부터)는 아직
});

test('여고생은 시간 상관없이 오지만 다른 단골보다 드물게 온다', () => {
  const rng = mulberry32(11);
  const croissant = [bread({ type: 'croissant' })];
  for (const h of [3, 15, 22]) {
    const seen = new Set();
    for (let i = 0; i < 300; i++) seen.add(nextCustomer(h, croissant, rng).id);
    assert.ok(seen.has('schoolgirl'), `${h}시`);
  }
  // 7시: 노릇한 크루아상은 회사원도 여고생도 찾는다. 여고생은 절반쯤만
  let girl = 0, commuter = 0;
  for (let i = 0; i < 3000; i++) {
    const id = nextCustomer(7, croissant, rng).id;
    if (id === 'schoolgirl') girl++;
    if (id === 'commuter') commuter++;
  }
  assert.ok(girl > 0 && girl < commuter * 0.75, `${girl} / ${commuter}`);
});

test('종류만 말한 손님은 덜 익은 빵도 산다', () => {
  const rng = mulberry32(9);
  let c;
  do c = nextCustomer(12, [], rng); while (c.id !== 'passer-3');
  assert.ok(offer(c, bread({ result: 'underbaked' })).sold);
  assert.ok(!offer(c, bread({ result: 'collapsed' })).sold);
});

test('진열장은 종류별 트레이 넷, 같은 결과끼리 무더기 (묵은 빵은 따로)', () => {
  const b = (id, type, result, ageDays, endedAt) => ({ id, type, result, ageDays, endedAt, bakedMs: 60000 });
  const trays = groupCase([
    b('a', 'croissant', 'golden', 0, 3), b('b', 'croissant', 'golden', 0, 1), b('c', 'croissant', 'early', 0, 2),
    b('d', 'croissant', 'golden', 3, 0), b('e', 'cookie', 'uneven', 0, 5),
  ]);
  assert.deepEqual(trays.map((t) => t.type), ['cookie', 'croissant', 'baguette', 'boule']);
  const cr = trays[1].piles;
  assert.deepEqual(cr.map((p) => [p.key, p.ids]), [
    ['croissant|golden', ['b', 'a']], // 오래된 것부터
    ['croissant|early', ['c']],
    ['croissant|stale', ['d']],
  ]);
  assert.equal(trays[2].piles.length, 0);
});

test('여러 개 사 가기: 같은 빵이 여럿 있을 때만, 있는 만큼까지만', () => {
  const kid = REGULARS.find((c) => c.id === 'kid');
  const ck = (id) => ({ id, type: 'cookie', result: 'golden', ageDays: 0, bakedMs: 15 * 60000, endedAt: 0 });
  const always = () => 0; // 확률을 늘 통과, 개수는 최소(2)
  const top = () => 0.999; // 확률 실패
  assert.equal(howMany(kid, [ck('a')], always), 1);           // 하나뿐이면 하나
  assert.equal(howMany(kid, [ck('a'), ck('b')], always), 2);
  assert.equal(howMany(kid, [ck('a'), ck('b')], top), 1);      // 확률에 걸리지 않으면 하나
  // 최대 개수(3)와 무더기 크기를 넘지 않는다
  let seq = [0, 0.99], i = 0;
  assert.equal(howMany(kid, Array.from({ length: 8 }, (_, k) => ck('c' + k)), () => seq[i++ % 2]), 3);
  // 여러 개를 찾지 않는 단골은 늘 하나
  const grandpa = REGULARS.find((c) => c.id === 'grandpa');
  assert.equal(howMany(grandpa, [ck('a'), ck('b')], always), 1);
});

test('비둘기 할머니: 묵은 빵이나 주저앉은 빵이 있을 때만, 시간과 상관없이 절반쯤, 연달아 오지 않는다', () => {
  const rng = mulberry32(11);
  const share = (cases, last) => {
    let n = 0;
    for (let i = 0; i < 600; i++) if (nextCustomer(i % 24, cases, rng, last).id === 'grandma') n++;
    return n / 600;
  };
  assert.equal(share([bread()]), 0);
  for (const b of [bread({ ageDays: 3 }), bread({ result: 'collapsed' })]) {
    const s = share([bread(), b]);
    assert.ok(s > 0.42 && s < 0.58, `할머니 ${s}`);
    assert.equal(share([bread(), b], 'grandma'), 0);
  }
});

test('동물 손님: 묵은 빵이 3개 이상일 때만, 연달아 오지 않고, 묵은 빵만 0원에 산다', () => {
  const stale = (n) => Array.from({ length: n }, (_, i) => bread({ id: `s${i}`, ageDays: 3 }));
  const animal = (c) => ANIMALS.some((a) => a.id === c.id);
  const rng = mulberry32(3);
  // 묵은 빵 2개 + 멀쩡한 빵: 동물은 오지 않는다
  for (let i = 0; i < 200; i++) assert.ok(!animal(nextCustomer(10, [...stale(ANIMAL_MIN - 1), bread()], rng)));
  // 3개 이상: 대략 절반은 동물, 강아지·고양이 둘 다. 가져갈 개수는 묵은 빵 전부
  const seen = new Set();
  let n = 0;
  for (let i = 0; i < 400; i++) {
    const c = nextCustomer(i % 24, stale(5), rng);
    if (animal(c)) { n++; seen.add(c.id); assert.equal(c.n, 5); }
  }
  assert.ok(n > 140 && n < 260, `동물 ${n}/400`);
  assert.ok(seen.has('dog') && seen.has('cat'));
  // 직전 손님이 동물이면 다음은 동물이 아니다
  for (let i = 0; i < 200; i++) assert.ok(!animal(nextCustomer(10, stale(5), rng, 'dog')));
  // 묵은 빵이면 0원 판매, 멀쩡하거나 갓 구운 주저앉은 빵은 안 가져간다
  for (const a of ANIMALS) {
    assert.deepEqual(offer(a, bread({ ageDays: 2 })), { sold: true, amount: 0, tip: 0 });
    assert.deepEqual(offer(a, bread()), { sold: false, reason: 'fresh' });
    assert.deepEqual(offer(a, bread({ result: 'collapsed' })), { sold: false, reason: 'fresh' });
  }
});
