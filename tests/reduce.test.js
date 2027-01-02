import test from 'node:test';
import assert from 'node:assert/strict';
import { reduce, setPath } from '../src/app/reduce.js';
import { defaults } from '../src/store.js';
import { createApp } from '../src/app/app.js';
import { startCooling } from '../src/bake/session.js';

const MIN = 60e3;
const fresh = () => defaults({ lang: 'en', dark: true });
const kinds = (effects) => effects.map((e) => (e.kind === 'sound' ? 'sound:' + e.name : e.kind));

// 상태를 행동 여러 개로 이어서 돌린다
function run(data, steps) {
  const all = [];
  for (const [action, now] of steps) {
    const r = reduce(data, action, now);
    data = r.data;
    all.push(...r.effects);
  }
  return { data, effects: all };
}

test('굽기 → 완성: 기록이 남고 완성 화면(done)에서 멈춘다', () => {
  const start = 1_000_000;
  const { data, effects } = run(fresh(), [
    [{ type: 'pick', bread: 'cookie' }, start],
    [{ type: 'bake', seed: 42, label: '  메일 정리  ' }, start],
    [{ type: 'tick' }, start + 3000],
    [{ type: 'tick' }, start + 3000 + 15 * MIN],
  ]);
  assert.equal(data.session.phase, 'done');
  assert.equal(data.bakes.length, 1);
  assert.equal(data.bakes[0].type, 'cookie');
  // 다음 빵으로: 세션을 비운다
  assert.equal(reduce(data, { type: 'clear' }, start + 16 * MIN).data.session, null);
  assert.equal(data.bakes[0].label, '메일 정리');
  assert.equal(data.bakes[0].result, 'golden');
  assert.deepEqual(kinds(effects), ['sound:tick', 'sound:dial', 'baked', 'sound:ding']);
});

test('(식히기를 켰을 때) 식히기가 끝나면 세션이 비고 토스트가 나간다', () => {
  const t0 = 2_000_000;
  let { data } = run(fresh(), [
    [{ type: 'bake', seed: 1 }, t0],
    [{ type: 'tick' }, t0 + 3000],
    [{ type: 'tick' }, t0 + 3000 + 25 * MIN],
  ]);
  data = { ...data, session: startCooling(data.session, t0 + 3000 + 25 * MIN) };
  const r = reduce(data, { type: 'tick' }, t0 + 3000 + 31 * MIN);
  assert.equal(r.data.session, null);
  assert.deepEqual(kinds(r.effects), ['sound:chime', 'toast']);
});

test('효과음을 끄면 소리 효과가 나오지 않는다', () => {
  let data = reduce(fresh(), { type: 'set', path: 'sound.effects', value: false }, 0).data;
  const r = reduce(data, { type: 'bake', seed: 1 }, 0);
  assert.deepEqual(r.effects, []);
});

test('문 열기: 처음 한 번은 설명, 그 뒤로는 고르지 않게 익었다는 안내', () => {
  const t0 = 3_000_000;
  let { data, effects } = run(fresh(), [
    [{ type: 'bake', seed: 1 }, t0],
    [{ type: 'tick' }, t0 + 3000],
    [{ type: 'leave' }, t0 + 10_000],
    [{ type: 'back' }, t0 + 50_000],
  ]);
  assert.equal(data.flags.doorExplained, true);
  assert.equal(data.session.phase, 'reheat');
  assert.deepEqual(effects.filter((e) => e.kind === 'toast').map((e) => e.key), ['toast.door']);

  ({ data, effects } = run(data, [
    [{ type: 'tick' }, t0 + 90_000],
    [{ type: 'leave' }, t0 + 100_000],
    [{ type: 'back' }, t0 + 140_000],
  ]));
  assert.deepEqual(effects.filter((e) => e.kind === 'toast').map((e) => e.key), ['toast.uneven']);
});

test('오래 떠나면 빵이 꺼지고, 기록은 한 번만 남는다', () => {
  const t0 = 4_000_000;
  const { data } = run(fresh(), [
    [{ type: 'bake', seed: 1 }, t0],
    [{ type: 'tick' }, t0 + 3000],
    [{ type: 'leave' }, t0 + 5000],
    [{ type: 'tick' }, t0 + 5000 + 6 * MIN],
    [{ type: 'back' }, t0 + 5000 + 7 * MIN],
    [{ type: 'tick' }, t0 + 5000 + 8 * MIN],
  ]);
  assert.equal(data.session.phase, 'collapsed');
  assert.equal(data.bakes.length, 1);
  assert.equal(data.bakes[0].result, 'collapsed');
});

test('다시 열기: 닫혀 있던 동안 끝났으면 기록하고 완성 화면으로', () => {
  const t0 = 5_000_000;
  let { data } = run(fresh(), [
    [{ type: 'set', path: 'door', value: 'gentle' }, t0],
    [{ type: 'bake', seed: 1 }, t0],
    [{ type: 'tick' }, t0 + 3000],
    [{ type: 'tick' }, t0 + 3000 + 24.9 * MIN],
  ]);
  // 저장 후 30초 뒤에 다시 염 (gentle 유예 60초 안)
  const savedAt = t0 + 3000 + 24.9 * MIN;
  const r = reduce(data, { type: 'restore', savedAt }, savedAt + 30_000);
  assert.equal(r.data.session.phase, 'baking');
  const r2 = reduce(r.data, { type: 'tick' }, savedAt + 30_000 + 10_000);
  assert.equal(r2.data.session.phase, 'done');
  assert.equal(r2.data.bakes.length, 1);
});

test('굽는 중에는 새로 굽기를 시작할 수 없다', () => {
  const a = reduce(fresh(), { type: 'bake', seed: 1 }, 0).data;
  const b = reduce(a, { type: 'bake', seed: 2 }, 10).data;
  assert.equal(b.session.seed, 1);
});

test('setPath는 원본을 바꾸지 않는다', () => {
  const s = { minutes: { cookie: 15, boule: 90 }, door: 'normal' };
  const n = setPath(s, 'minutes.cookie', 20);
  assert.equal(n.minutes.cookie, 20);
  assert.equal(n.minutes.boule, 90);
  assert.equal(s.minutes.cookie, 15);
  assert.equal(n.door, 'normal');
});

test('createApp: 변경을 알리고, 틱은 몰아서 저장한다', () => {
  let now = 0;
  const saved = [];
  const seen = [];
  const app = createApp({ data: fresh(), persist: (d) => saved.push(d), onEffect: (e) => seen.push(e.kind), clock: () => now });
  let changes = 0;
  app.subscribe(() => changes++);

  app.set('door', 'strict');
  assert.equal(app.data.settings.door, 'strict');
  assert.equal(changes, 1);
  assert.equal(saved.length, 1);

  app.dispatch({ type: 'bake', seed: 3 });
  assert.equal(saved.length, 2);
  for (now = 1000; now < 3500; now += 250) app.dispatch({ type: 'tick' });
  assert.equal(saved.length, 3, '예열 → 굽기 전환은 바로 저장');
  for (; now < 6000; now += 250) app.dispatch({ type: 'tick' });
  assert.equal(saved.length, 3, '그 뒤 틱은 4초 안에 다시 저장하지 않음');
  assert.ok(seen.includes('sound'));
});

test('일찍 꺼낸 시점별 결과: 반죽은 자동으로 버려진다', () => {
  const at = (frac) => {
    const t0 = 6_000_000;
    let { data } = run(fresh(), [
      [{ type: 'bake', seed: 1 }, t0],
      [{ type: 'tick' }, t0 + 3000],
      [{ type: 'tick' }, t0 + 3000 + frac * 25 * MIN],
      [{ type: 'takeOut' }, t0 + 3000 + frac * 25 * MIN],
    ]);
    return data.bakes[0];
  };
  assert.deepEqual([at(0.1).result, at(0.1).fate], ['raw', 'discarded']);
  assert.deepEqual([at(0.4).result, at(0.4).fate], ['underbaked', null]);
  assert.deepEqual([at(0.8).result, at(0.8).fate], ['early', null]);
});

test('진열대에서 버리고 되돌리기', () => {
  let { data } = run(fresh(), [
    [{ type: 'bake', seed: 1 }, 0],
    [{ type: 'tick' }, 3000],
    [{ type: 'tick' }, 3000 + 25 * MIN],
  ]);
  const id = data.bakes[0].id;
  data = reduce(data, { type: 'fate', id, fate: 'discarded' }, 1).data;
  assert.equal(data.bakes[0].fate, 'discarded');
  data = reduce(data, { type: 'fate', id, fate: null }, 2).data;
  assert.equal(data.bakes[0].fate, null);
  // 없는 기록은 아무 일도 없다
  assert.equal(reduce(data, { type: 'fate', id: 'nope', fate: 'discarded' }, 3).data, data);
});

test('가게에서 빵 팔기: 팔린 표시와 매출, 두 번은 못 판다', () => {
  let { data } = run(fresh(), [
    [{ type: 'bake', seed: 1 }, 0],
    [{ type: 'tick' }, 3000],
    [{ type: 'tick' }, 3000 + 25 * MIN],
  ]);
  const id = data.bakes[0].id;
  assert.equal(data.till, 0);
  const r = reduce(data, { type: 'sell', id, to: 'grandpa', amount: 30 }, 99);
  data = r.data;
  assert.equal(data.bakes[0].fate, 'sold');
  assert.deepEqual(data.bakes[0].sales, [{ to: 'grandpa', n: 1, amount: 30, at: 99 }]);
  assert.equal(data.till, 30);
  assert.ok(r.effects.some((e) => e.kind === 'sound' && e.name === 'coin'));
  // 이미 팔린 빵, 버린 빵, 없는 빵은 팔 수 없다
  assert.equal(reduce(data, { type: 'sell', id, to: 'kid', amount: 30 }, 100).data, data);
  assert.equal(reduce(data, { type: 'sell', id: 'nope', to: 'kid', amount: 30 }, 100).data, data);
});

test('0원 판매(동물 손님): 팔림 처리는 되고 금고는 그대로, 동전 소리 없음. 음수는 거절', () => {
  const { data } = run(fresh(), [
    [{ type: 'bake', seed: 1 }, 0],
    [{ type: 'tick' }, 3000],
    [{ type: 'tick' }, 3000 + 25 * MIN],
  ]);
  const id = data.bakes[0].id;
  assert.equal(reduce(data, { type: 'sell', id, to: 'dog', amount: -5 }, 99).data, data);
  const r = reduce(data, { type: 'sell', id, to: 'dog', amount: 0 }, 99);
  assert.equal(r.data.bakes[0].fate, 'sold');
  assert.deepEqual(r.data.bakes[0].sales, [{ to: 'dog', n: 1, amount: 0, at: 99 }]);
  assert.equal(r.data.till, 0);
  assert.ok(!r.effects.some((e) => e.kind === 'sound' && e.name === 'coin'));
});

test('한 판에 여러 개: 켠 사람만, 반죽값은 금고에서, 살 수 있는 만큼만', () => {
  const base = fresh(); // 크루아상 25분 → 더 올리는 반죽 하나에 10
  // 꺼 두면 개수를 보내도 1개, 돈도 안 든다
  let d = reduce({ ...base, till: 100 }, { type: 'bake', seed: 1, count: 4 }, 0).data;
  assert.equal(d.session.count, 1);
  assert.equal(d.till, 100);
  // 켜면 3개 더 = 30
  const on = { ...base, till: 100, settings: { ...base.settings, batch: true } };
  d = reduce(on, { type: 'bake', seed: 1, count: 4 }, 0).data;
  assert.equal(d.session.count, 4);
  assert.equal(d.till, 70);
  // 돈이 25뿐이면 2개 더(=3개)까지만
  d = reduce({ ...on, till: 25 }, { type: 'bake', seed: 1, count: 6 }, 0).data;
  assert.equal(d.session.count, 3);
  assert.equal(d.till, 5);
  // 최대 개수(크루아상 8)를 넘지 않는다
  d = reduce({ ...on, till: 9999 }, { type: 'bake', seed: 1, count: 20 }, 0).data;
  assert.equal(d.session.count, 8);
});

test('여러 개 구운 판은 하나씩 팔리고, 다 팔리면 팔림. 팔린 기록을 지워도 번 돈은 그대로고 되돌릴 수 있다', () => {
  const base = fresh();
  let { data } = run({ ...base, till: 100, settings: { ...base.settings, batch: true } }, [
    [{ type: 'bake', seed: 1, count: 2 }, 0],
    [{ type: 'tick' }, 3000],
    [{ type: 'tick' }, 3000 + 25 * MIN],
  ]);
  const id = data.bakes[0].id;
  assert.equal(data.bakes[0].count, 2);
  data = reduce(data, { type: 'sell', id, to: 'kid', amount: 25 }, 10).data;
  assert.equal(data.bakes[0].fate, null);
  data = reduce(data, { type: 'sell', id, to: 'schoolgirl', amount: 25 }, 12).data;
  assert.equal(data.bakes[0].fate, 'sold');
  assert.equal(data.bakes[0].sales.length, 2);
  assert.equal(reduce(data, { type: 'sell', id, to: 'kid', amount: 25 }, 13).data, data);
  const erased = reduce(data, { type: 'fate', id, fate: 'discarded' }, 14).data;
  assert.equal(erased.bakes[0].fate, 'discarded');
  assert.equal(erased.till, data.till);
  assert.deepEqual(reduce(erased, { type: 'fate', id, fate: 'sold' }, 15).data.bakes, data.bakes);
});

test('사용법 다시 보기: 온보딩과 코치마크만 처음부터, 다른 안내는 그대로', () => {
  const d = defaults();
  d.flags = { ...d.flags, doorExplained: true, onboarded: true, coachReroll: true, coachPeek: true, coachSwipe: true, coachLabel: true };
  const { data } = reduce(d, { type: 'resetGuide' }, 1000);
  assert.deepEqual(data.flags, { doorExplained: true, swipeLearned: false, onboarded: false, coachReroll: false, coachPeek: false, coachSwipe: false, coachLabel: false, inappDismissed: false, installDismissed: false });
});
