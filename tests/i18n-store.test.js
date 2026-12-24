import test from 'node:test';
import assert from 'node:assert/strict';
import en from '../src/i18n/en.js';
import ko from '../src/i18n/ko.js';
import ja from '../src/i18n/ja.js';
import zhHans from '../src/i18n/zh-Hans.js';
import { defaults, parseBackup } from '../src/store.js';
import { BREAD_TYPES, BREADS, minutesOf, coolOf } from '../src/bake/bread.js';

const DICTS = { ko, ja, 'zh-Hans': zhHans };
const vars = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');

for (const [lang, dict] of Object.entries(DICTS)) {
  test(`${lang}: 영어와 같은 문구 키를 모두 갖는다`, () => {
    const missing = Object.keys(en).filter((k) => !(k in dict));
    const extra = Object.keys(dict).filter((k) => !(k in en));
    assert.deepEqual(missing, [], '빠진 키');
    assert.deepEqual(extra, [], '영어에 없는 키');
  });
  test(`${lang}: {변수} 자리가 영어와 같다`, () => {
    const bad = Object.keys(en).filter((k) => k in dict && vars(en[k]) !== vars(dict[k]));
    assert.deepEqual(bad, []);
  });
}

test('모든 빵에 이름 문구가 있다', () => {
  for (const k of BREAD_TYPES) assert.ok(en['bread.' + k], k);
});

test('백업 불러오기: 빠진 설정은 기본값으로 채운다', () => {
  const text = JSON.stringify({ app: 'oven', schema: 1, settings: { door: 'strict' }, bakes: [{ id: 'b1' }] });
  const d = parseBackup(text, { lang: 'ko', dark: true });
  assert.equal(d.settings.door, 'strict');
  assert.equal(minutesOf(d.settings, 'cookie'), BREADS.cookie.minutes);
  assert.equal(d.bakes.length, 1);
});

test('백업 불러오기: oven 백업이 아니면 거절한다', () => {
  assert.throws(() => parseBackup('{"bakes":[]}', {}));
  assert.throws(() => parseBackup('not json', {}));
});

test('처음 온 사람은 선 톤으로 시작한다 (기기 다크 모드와 상관없이)', () => {
  assert.equal(defaults({ lang: 'ko' }).settings.theme, 'line');
  assert.equal(defaults({ lang: 'ko', dark: true }).settings.theme, 'line');
});

test('예전 ember 톤 설정은 modern으로, 모르는 톤은 선으로 불러온다', () => {
  const backup = (theme) => JSON.stringify({ app: 'oven', ...defaults({ lang: 'ko' }), bakes: [], settings: { ...defaults({ lang: 'ko' }).settings, theme } });
  assert.equal(parseBackup(backup('ember'), { lang: 'ko' }).settings.theme, 'modern');
  assert.equal(parseBackup(backup('modern'), { lang: 'ko' }).settings.theme, 'modern');
  assert.equal(parseBackup(backup('neon'), { lang: 'ko' }).settings.theme, 'line');
});

test('굽는 시간: 바꾼 값만 저장하고, 없으면 기본 시간을 따른다', () => {
  const st = defaults({ lang: 'ko' }).settings;
  assert.deepEqual(st.minutes, {});
  assert.equal(minutesOf(st, 'croissant'), BREADS.croissant.minutes);
  assert.equal(minutesOf({ ...st, minutes: { croissant: 40 } }, 'croissant'), 40);
  assert.equal(coolOf(st, 'boule'), BREADS.boule.cool);
});

test('예전 백업의 시간: 기본값과 같은 값·모르는 빵·이상한 값은 지우고, 바꾼 값만 남긴다', () => {
  const base = defaults({ lang: 'ko' });
  const minutes = { cookie: BREADS.cookie.minutes, croissant: 40, baguette: 'x', pizza: 30 };
  const coolMinutes = { cookie: BREADS.cookie.cool, boule: 20 };
  const d = parseBackup(JSON.stringify({ app: 'oven', ...base, bakes: [], settings: { ...base.settings, minutes, coolMinutes } }), { lang: 'ko' });
  assert.deepEqual(d.settings.minutes, { croissant: 40 });
  assert.deepEqual(d.settings.coolMinutes, { boule: 20 });
});
