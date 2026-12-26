import { test } from 'node:test';
import assert from 'node:assert/strict';
import { vowelOf, voiceOf, pitchOf, isQuestion } from '../src/shop/voice.js';
import { REGULARS, ANIMALS } from '../src/shop/rules.js';

test('글자에서 모음을 따온다', () => {
  // 한글: 중성으로
  assert.deepEqual([...'크루아상'].map(vowelOf), ['u', 'u', 'a', 'a']);
  assert.deepEqual([...'쿠키'].map(vowelOf), ['u', 'i']);
  assert.equal(vowelOf('네'), 'e');
  assert.equal(vowelOf('오'), 'o');
  // 가나: 행으로 (가타카나도)
  assert.deepEqual([...'クロワッサン'].map(vowelOf), ['u', 'o', 'a', 'u', 'a', 'u']);
  assert.equal(vowelOf('ね'), 'e');
  // 영어: 모음 글자는 그대로, 자음은 정해진 모음
  assert.equal(vowelOf('a'), 'a');
  assert.equal(vowelOf('O'), 'o');
  assert.equal(vowelOf('y'), 'i');
  assert.ok(['a', 'e', 'i', 'o', 'u'].includes(vowelOf('k')));
  assert.equal(vowelOf('k'), vowelOf('k'));
  // 공백·문장부호는 소리 없음
  for (const ch of [' ', '…', '.', '?', '！', '、', '~', 'ー']) assert.equal(vowelOf(ch), null, ch);
});

test('손님마다 목소리가 다르고, 지나가는 손님은 seed로 정해진다', () => {
  const pitches = REGULARS.map((c) => voiceOf(c).pitch);
  assert.equal(new Set(pitches).size, REGULARS.length);
  assert.ok(voiceOf(REGULARS.find((c) => c.id === 'grandpa')).pitch < voiceOf(REGULARS.find((c) => c.id === 'kid')).pitch);
  for (const a of ANIMALS) assert.equal(voiceOf(a).kind, a.animal);
  const p = (seed) => voiceOf({ id: 'passer-0', look: { seed } });
  assert.deepEqual(p(1234), p(1234));
  assert.notEqual(p(1234).pitch, p(1301).pitch);
});

test('같은 글자는 같은 음높이, 물음표 대사는 끝이 올라간다', () => {
  const v = voiceOf(REGULARS[0]);
  assert.equal(pitchOf('가', v, 0.2, false), pitchOf('가', v, 0.2, false));
  assert.ok(pitchOf('가', v, 0.95, true) > pitchOf('가', v, 0.95, false));
  assert.equal(pitchOf('가', v, 0.3, true), pitchOf('가', v, 0.3, false));
  assert.ok(isQuestion('쿠키 있어요?'));
  assert.ok(isQuestion('クロワッサンありますか？'));
  assert.ok(!isQuestion('와, 쿠키다!'));
});
