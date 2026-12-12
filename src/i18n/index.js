import en from './en.js';
import ko from './ko.js';
import ja from './ja.js';
import zhHans from './zh-Hans.js';

const DICTS = { en, ja, ko, 'zh-Hans': zhHans };

// 각 언어 이름은 그 언어로 적는다
export const LANGS = [
  ['en', 'English'],
  ['ja', '日本語'],
  ['ko', '한국어'],
  ['zh-Hans', '简体中文'],
];

let current = 'en';
let dict = en;

export function detectLang() {
  for (const l of navigator.languages || [navigator.language || 'en']) {
    const x = l.toLowerCase();
    if (x.startsWith('ja')) return 'ja';
    if (x.startsWith('ko')) return 'ko';
    if (x.startsWith('zh')) return 'zh-Hans';
    if (x.startsWith('en')) return 'en';
  }
  return 'en';
}

export function setLang(lang) {
  current = DICTS[lang] ? lang : 'en';
  dict = DICTS[current];
  // lang 속성이 맞아야 한중일 한자가 그 언어의 글자 모양으로 나온다
  document.documentElement.lang = current;
}

export const getLang = () => current;

export function t(key, vars) {
  let s = dict[key] ?? en[key] ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
  return s;
}

export function fmtDuration(ms) {
  const total = Math.round(ms / 60000);
  if (total === 0) return t('dur.lt1');
  const h = Math.floor(total / 60), m = total % 60;
  if (h && m) return t('dur.hm', { h, m });
  if (h) return t('dur.h', { h });
  return t('dur.m', { m });
}

// 24:12, 1:05:30
export function fmtClock(ms) {
  const s = Math.ceil(ms / 1000);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const mm = h ? String(m).padStart(2, '0') : String(m);
  return `${h ? h + ':' : ''}${mm}:${String(sec).padStart(2, '0')}`;
}

export function fmtDay(dayStr) {
  const [y, m, d] = dayStr.split('-').map(Number);
  return new Intl.DateTimeFormat(current, { month: 'long', day: 'numeric', weekday: 'short' }).format(new Date(y, m - 1, d));
}

// "오후 10:06~10:31"처럼 시간 범위를 그 언어 방식으로 짧게
export function fmtSpan(a, b) {
  const f = new Intl.DateTimeFormat(current, { hour: 'numeric', minute: '2-digit' });
  return typeof f.formatRange === 'function' && b > a ? f.formatRange(new Date(a), new Date(b)) : f.format(new Date(a));
}

export function fmtTime(ts) {
  return new Intl.DateTimeFormat(current, { hour: 'numeric', minute: '2-digit' }).format(new Date(ts));
}
