import test from 'node:test';
import assert from 'node:assert/strict';
import { startBake, advance, leave, back, restore, takeOut, startCooling, progress, result, toRecord, DOOR_RULES, PREHEAT_MS } from '../src/bake/session.js';

const R = DOOR_RULES.normal;
const MIN = 60e3;
const base = () => startBake({ type: 'croissant', seed: 1, plannedMs: 25 * MIN, coolMs: 5 * MIN }, 0);

test('preheat then bake to completion', () => {
  let s = advance(base(), PREHEAT_MS, R);
  assert.equal(s.phase, 'baking');
  s = advance(s, PREHEAT_MS + 25 * MIN, R);
  assert.equal(s.phase, 'done');
  assert.equal(result(s), 'golden');
});

test('short leave within grace changes nothing', () => {
  let s = advance(base(), PREHEAT_MS, R);
  s = advance(s, PREHEAT_MS + MIN, R);
  s = leave(s, PREHEAT_MS + MIN, R);
  s = back(s, PREHEAT_MS + MIN + 10e3, R);
  assert.equal(s.phase, 'baking');
  assert.equal(s.doorOpens, 0);
  assert.equal(Math.round(progress(s) * 25 * MIN), MIN); // 떠난 동안은 굽지 않음
});

test('longer leave cools the oven and leaves a mark', () => {
  let s = advance(base(), PREHEAT_MS, R);
  s = leave(s, PREHEAT_MS + MIN, R);
  s = back(s, PREHEAT_MS + 3 * MIN, R);
  assert.equal(s.phase, 'reheat');
  assert.equal(s.rampMs, 12000);
  s = advance(s, PREHEAT_MS + 3 * MIN + 12000, R);
  assert.equal(s.phase, 'baking');
  s = advance(s, PREHEAT_MS + 3 * MIN + 12000 + 24 * MIN, R);
  assert.equal(s.phase, 'done');
  assert.equal(result(s), 'uneven');
});

test('too long away collapses the bread', () => {
  let s = advance(base(), PREHEAT_MS, R);
  s = leave(s, PREHEAT_MS + MIN, R);
  s = advance(s, PREHEAT_MS + 7 * MIN, R);
  assert.equal(s.phase, 'collapsed');
  assert.equal(toRecord(s).result, 'collapsed');
});

test('closing the page counts as the door open', () => {
  let s = advance(base(), PREHEAT_MS, R);
  s = advance(s, PREHEAT_MS + MIN, R);
  const r = restore(s, PREHEAT_MS + MIN, PREHEAT_MS + MIN + 20 * MIN, R);
  assert.equal(r.phase, 'collapsed');
  const g = restore(s, PREHEAT_MS + MIN, PREHEAT_MS + MIN + 5e3, R);
  assert.equal(g.phase, 'baking');
});

test('gentle never collapses; taking out at 1 minute is still raw dough', () => {
  const G = DOOR_RULES.gentle;
  let s = advance(base(), PREHEAT_MS, G);
  s = leave(s, PREHEAT_MS + MIN, G);
  s = advance(s, PREHEAT_MS + 600 * MIN, G);
  assert.equal(s.phase, 'door');
  s = takeOut(s, PREHEAT_MS + 600 * MIN, G);
  assert.equal(result(s), 'raw'); // 1분 / 25분 = 4% → 반죽 단계
});

test('cooling ends', () => {
  let s = advance(base(), PREHEAT_MS + 25 * MIN + 1, R);
  s = advance(s, PREHEAT_MS + 25 * MIN + 1, R);
  s = startCooling(s, 30 * MIN);
  s = advance(s, 35 * MIN, R);
  assert.equal(s.phase, 'cooled');
});
