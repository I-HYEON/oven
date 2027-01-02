import test from 'node:test';
import assert from 'node:assert/strict';
import { needsRedraw } from '../src/ui/panel.js';
import { reduce } from '../src/app/reduce.js';
import { defaults } from '../src/store.js';

const data = defaults({ lang: 'ko', dark: false });
const redraws = (action) => needsRedraw(reduce(data, action, 1000).data, data, action);

test('빵을 고르거나 같은 빵을 다시 눌러도 패널을 통째로 다시 그리지 않는다', () => {
  assert.equal(redraws({ type: 'pick', bread: data.settings.lastType }), false);
  assert.equal(redraws({ type: 'pick', bread: 'baguette' }), false);
  assert.equal(redraws({ type: 'count', bread: 'cookie', n: 2 }), false);
  assert.equal(redraws({ type: 'tick' }), false);
});

test('설정에서 시간이나 여러 개 굽기를 바꾸면 패널을 다시 그린다', () => {
  assert.equal(redraws({ type: 'set', path: 'minutes.cookie', value: 20 }), true);
  assert.equal(redraws({ type: 'set', path: 'batch', value: true }), true);
});
