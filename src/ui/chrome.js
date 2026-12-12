// 앱 바깥 테두리: 탭 제목, 탭 아이콘, 토스트, 시스템 알림.

import * as S from '../bake/session.js';
import { t, fmtClock } from '../i18n/index.js';

const FAV = { idle: '#6b5244', baking: '#ff8f4d', door: '#56687a', cooling: '#d1a77c', collapsed: '#3b2e27' };
let faviconKey = '';

/** @param {import('../types.js').Session|null} s @param {number} now */
export function updateTab(s, now) {
  let title = 'oven', fav = 'idle';
  if (s && s.phase === 'door') { title = '🔥 ' + t('title.door'); fav = 'door'; }
  else if (s && S.isBaking(s)) { title = t('title.baking', { time: fmtClock(S.remainingMs(s)), bread: t('bread.' + s.type) }); fav = 'baking'; }
  else if (s && s.phase === 'cooling') { title = t('title.cool', { time: fmtClock(Math.max(0, s.coolEndsAt - now)) }); fav = 'cooling'; }
  else if (s && s.phase === 'collapsed') fav = 'collapsed';

  if (document.title !== title) document.title = title;
  if (fav !== faviconKey) {
    faviconKey = fav;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect x="2" y="4" width="28" height="25" rx="7" fill="#241a15"/><rect x="6.5" y="11" width="19" height="13.5" rx="3.5" fill="${FAV[fav]}"/><circle cx="23" cy="7.6" r="1.4" fill="${FAV[fav]}"/></svg>`;
    const link = /** @type {HTMLLinkElement|null} */ (document.getElementById('favicon'));
    if (link) link.href = 'data:image/svg+xml,' + encodeURIComponent(svg);
  }
}

let toastTimer = 0;
export function toast(msg, ms = 3200) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.remove('show'), ms);
}

export async function askNotify() {
  if (!('Notification' in window)) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;
  return (await Notification.requestPermission()) === 'granted';
}

/** 탭을 보고 있지 않을 때만 띄운다 */
export function notify(title, body) {
  if (!document.hidden || !('Notification' in window)) return;
  try { if (Notification.permission === 'granted') new Notification(title, { body, tag: 'oven' }); } catch {}
}
