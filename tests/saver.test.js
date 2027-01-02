import test from 'node:test';
import assert from 'node:assert/strict';
import { canStay, driftAt } from '../src/ui/saver.js';

test('절전 모드는 굽는 중이고 화면을 보고 있을 때만 이어진다', () => {
  assert.equal(canStay({ phase: 'baking' }, false), true);
  assert.equal(canStay({ phase: 'preheat' }, false), true);
  assert.equal(canStay({ phase: 'baking' }, true), false); // 다른 앱으로 감 → 끝 (문이 열린다)
  assert.equal(canStay({ phase: 'door' }, false), false);
  assert.equal(canStay({ phase: 'done' }, false), false);
  assert.equal(canStay(null, false), false);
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
