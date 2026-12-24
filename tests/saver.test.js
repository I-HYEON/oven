import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldHold, shouldDim, driftAt, IDLE_MS } from '../src/ui/saver.js';

const baking = { phase: 'baking' };
const on = { saver: true }, off = { saver: false };

test('절전 모드: 켜 두었고 굽는 중이고 화면을 볼 때만 화면을 켜 둔다', () => {
  assert.equal(shouldHold(on, baking, false), true);
  assert.equal(shouldHold(off, baking, false), false);
  assert.equal(shouldHold(on, baking, true), false);          // 다른 앱으로 감 → 문이 열린다
  assert.equal(shouldHold(on, { phase: 'door' }, false), false);
  assert.equal(shouldHold(on, { phase: 'done' }, false), false);
  assert.equal(shouldHold(on, null, false), false);
});

test('절전 모드: 손대지 않은 지 30초가 지나야 절전 화면', () => {
  assert.equal(shouldDim(on, baking, false, IDLE_MS - 1), false);
  assert.equal(shouldDim(on, baking, false, IDLE_MS), true);
  assert.equal(shouldDim(off, baking, false, IDLE_MS * 10), false);
  assert.equal(shouldDim(on, { phase: 'preheat' }, false, IDLE_MS), true);
});

test('절전 화면 위치는 1분 동안 그대로, 분이 바뀌면 옮겨 간다 (가운데 근처)', () => {
  const a = driftAt(0), b = driftAt(59_999), c = driftAt(60_000);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
  for (let m = 0; m < 50; m++) {
    const d = driftAt(m * 60e3);
    assert.ok(Math.abs(d.x) <= 46 && Math.abs(d.y) <= 74, JSON.stringify(d));
  }
});
