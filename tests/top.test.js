import test from 'node:test';
import assert from 'node:assert/strict';
import { makeBread, BREAD_TYPES } from '../src/bake/bread.js';
import { makeTopBread } from '../src/bake/top.js';

const count = (g, role) => g.parts.filter((p) => p.role === role).length;

test('위에서 본 빵은 앞모습과 칼집 수·덩어리 수가 같다', () => {
  for (const seed of [1, 42, 977, 31337]) {
    const front = makeBread('baguette', seed, 1), top = makeTopBread('baguette', seed, 1);
    assert.equal(count(top, 'score'), count(front, 'score'));
    const fb = makeBread('boule', seed, 1), tb = makeTopBread('boule', seed, 1);
    assert.equal(count(tb, 'score'), count(fb, 'score'));
    const fc = makeBread('croissant', seed, 1), tc = makeTopBread('croissant', seed, 1);
    assert.equal(count(tc, 'body'), count(fc, 'body'));
    const fk = makeBread('cookie', seed, 1), tk = makeTopBread('cookie', seed, 1);
    assert.equal(count(tk, 'chip'), count(fk, 'chip'));
  }
});

test('같은 seed면 같은 모습, 모든 빵·단계에서 그려진다', () => {
  for (const type of BREAD_TYPES) {
    for (const p of [0, 0.3, 0.7, 1]) {
      const a = makeTopBread(type, 7, p), b = makeTopBread(type, 7, p);
      assert.deepEqual(a.parts, b.parts);
      assert.ok(count(a, 'drop') > 0 && count(a, 'body') > 0);
      for (const part of a.parts) if (part.d) assert.ok(!part.d.includes('NaN'), `${type} ${p}`);
    }
    assert.ok(makeTopBread(type, 7, 1, { collapsed: true }).parts.length > 0);
  }
});
