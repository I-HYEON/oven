import test from 'node:test';
import assert from 'node:assert/strict';
import { installKind } from '../src/pwa.js';

test('홈 화면에 추가: 이미 앱으로 열었으면 숨기고, 설치 창을 띄울 수 있으면 바로, iOS는 안내', () => {
  assert.equal(installKind({ standalone: true, ios: true, canPrompt: false }), 'installed');
  assert.equal(installKind({ standalone: true, ios: false, canPrompt: true }), 'installed');
  assert.equal(installKind({ standalone: false, ios: false, canPrompt: true }), 'prompt');
  assert.equal(installKind({ standalone: false, ios: true, canPrompt: false }), 'ios');
  assert.equal(installKind({ standalone: false, ios: false, canPrompt: false }), 'manual');
});
