// 손님 목소리: 말풍선 글자가 찍힐 때마다 내는 짧은 웅얼거림 (뜻은 없고, 귀엽게 말하는 느낌만).
// 여기는 화면·소리와 무관한 순수 함수들이다. 실제 소리 합성은 audio.js의 babble이 한다.
//   - 글자에서 모음을 따온다 (한글은 중성, 가나는 행, 영어는 모음 글자). 그래서 무작위 소리보다 말처럼 들린다
//   - 음높이도 글자로 정한다: 같은 대사는 늘 같은 억양. 물음표로 끝나면 끝을 살짝 올린다
//   - 손님마다 목소리(높이·빠르기·떨림·밝기)가 다르다. 지나가는 손님은 생김새 seed로 정한다

/** @typedef {'a'|'e'|'i'|'o'|'u'} Vowel */

/**
 * @typedef {object} Voice
 * @property {'human'|'dog'|'cat'} kind
 * @property {number} pitch   기본 음높이 (Hz)
 * @property {number} gap     소리 사이 최소 간격 (ms). 클수록 느릿하게 들린다
 * @property {number} len     소리 하나의 길이 (초)
 * @property {number} wobble  떨림 (0이면 없음, 0.03이면 음높이의 3%)
 * @property {number} bright  모음 공명을 얼마나 높일지 (1 = 어른, 클수록 아이 같은 목소리)
 */

/** @type {Record<string, Voice>} */
const REGULAR_VOICES = {
  commuter:   { kind: 'human', pitch: 250, gap: 60,  len: 0.05,  wobble: 0,     bright: 1.05 }, // 빠르고 또렷하게
  grandpa:    { kind: 'human', pitch: 118, gap: 100, len: 0.085, wobble: 0.012, bright: 0.9 },  // 낮고 느릿하게
  student:    { kind: 'human', pitch: 205, gap: 75,  len: 0.06,  wobble: 0,     bright: 1 },    // 중간, 부드럽게
  kid:        { kind: 'human', pitch: 380, gap: 55,  len: 0.045, wobble: 0,     bright: 1.2 },  // 높고 빠르게
  grandma:    { kind: 'human', pitch: 195, gap: 95,  len: 0.085, wobble: 0.035, bright: 0.95 }, // 낮고 살짝 떨리게
  schoolgirl: { kind: 'human', pitch: 330, gap: 62,  len: 0.05,  wobble: 0,     bright: 1.12 }, // 높고 밝게
};
/** @type {Record<'dog'|'cat', Voice>} */
const ANIMAL_VOICES = {
  dog: { kind: 'dog', pitch: 330, gap: 130, len: 0.08, wobble: 0, bright: 1 },
  cat: { kind: 'cat', pitch: 560, gap: 150, len: 0.12, wobble: 0, bright: 1 },
};

/**
 * 손님의 목소리
 * @param {{ id: string, animal?: 'dog'|'cat', look?: { seed: number } }} c
 * @returns {Voice}
 */
export function voiceOf(c) {
  if (c.animal) return ANIMAL_VOICES[c.animal];
  if (REGULAR_VOICES[c.id]) return REGULAR_VOICES[c.id];
  // 지나가는 손님: seed로 높이와 밝기를 조금씩 다르게 (같은 손님은 같은 목소리)
  const s = c.look?.seed ?? 0;
  return { kind: 'human', pitch: 170 + (s % 140), gap: 65 + (s % 3) * 8, len: 0.055, wobble: 0, bright: 0.95 + (s % 5) * 0.04 };
}

// 한글 중성 21개 → 가까운 모음
const JUNG = /** @type {Vowel[]} */ ([...'aeaeoeoeoaeeouoeiuuii']);
// 가나: 행마다 같은 모음 (가타카나는 히라가나로 바꿔 찾는다)
const KANA = /** @type {[Vowel, string][]} */ ([
  ['a', 'あぁかがさざただなはばぱまやゃらわゎ'],
  ['i', 'いぃきぎしじちぢにひびぴみりゐ'],
  ['u', 'うぅくぐすずつっづぬふぶぷむゆゅるゔん'],
  ['e', 'えぇけげせぜてでねへべぺめれゑ'],
  ['o', 'おぉこごそぞとどのほぼぽもよょろを'],
]);
const VOWELS = /** @type {Vowel[]} */ (['a', 'e', 'i', 'o', 'u']);

/**
 * 글자의 모음. 소리를 내지 않을 글자(공백·문장부호·기호)는 null.
 * @param {string} ch  한 글자
 * @returns {Vowel | null}
 */
export function vowelOf(ch) {
  if (!ch || /[\s\p{P}\p{S}]/u.test(ch)) return null;
  const code = ch.codePointAt(0) ?? 0;
  if (code >= 0xac00 && code <= 0xd7a3) return JUNG[Math.floor(((code - 0xac00) % 588) / 28)];
  const hira = code >= 0x30a1 && code <= 0x30fa ? String.fromCodePoint(code - 0x60) : ch;
  for (const [v, row] of KANA) if (row.includes(hira)) return v;
  if (ch === 'ー') return null; // 장음: 앞소리가 이어지는 셈 치고 쉰다
  const low = ch.toLowerCase();
  if ('aeiou'.includes(low)) return /** @type {Vowel} */ (low);
  if (low === 'y') return 'i';
  return VOWELS[code % 5]; // 자음·한자·숫자: 글자마다 정해진 모음
}

/**
 * 이 글자를 낼 음높이 (Hz)
 * @param {string} ch
 * @param {Voice} v
 * @param {number} progress  대사에서 지금 위치 (0~1)
 * @param {boolean} question 물음표로 끝나는 대사인가
 */
export function pitchOf(ch, v, progress, question) {
  const code = ch.codePointAt(0) ?? 0;
  const step = ((code * 13) % 7) - 3;                            // -3..3: 글자마다 조금씩 오르내린다
  const rise = question && progress > 0.7 ? (progress - 0.7) * 0.9 : 0; // 물음표: 끝으로 갈수록 살짝 올림
  return v.pitch * (1 + step * 0.035 + rise);
}

/** 물음표로 끝나는 대사인가 */
export const isQuestion = (/** @type {string} */ text) => /[?？]\s*$/.test(text.trim());
