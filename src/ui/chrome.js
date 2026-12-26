// 앱 바깥 테두리: 탭 제목, 탭 아이콘, 토스트.

import * as S from '../bake/session.js';
import { t, fmtClock } from '../i18n/index.js';
import { favicon, favUrl } from './favicon.js';

let faviconKey = '';

/** @param {import('../types.js').Session|null} s @param {number} now */
export function updateTab(s, now) {
  let title = 'oven';
  /** @type {import('./favicon.js').FavState} */
  let fav = 'idle';
  if (s && s.phase === 'door') { title = '🔥 ' + t('title.door'); fav = 'door'; }
  else if (s && S.isBaking(s)) { title = t('title.baking', { time: fmtClock(S.remainingMs(s)), bread: t('bread.' + s.type) }); fav = 'baking'; }
  else if (s && s.phase === 'done') { title = t('title.done'); fav = 'cooling'; }
  else if (s && s.phase === 'cooling') { title = t('title.cool', { time: fmtClock(Math.max(0, s.coolEndsAt - now)) }); fav = 'cooling'; }
  else if (s && s.phase === 'collapsed') fav = 'collapsed';

  if (document.title !== title) document.title = title;
  if (fav !== faviconKey) {
    faviconKey = fav;
    const link = /** @type {HTMLLinkElement|null} */ (document.getElementById('favicon'));
    if (link) link.href = favUrl(favicon(fav));
  }
}

let toastTimer = 0;
/**
 * 화면 아래 짧은 안내. action을 주면 "되돌리기" 같은 버튼이 붙는다.
 * @param {string} msg
 * @param {number} [ms]
 * @param {{ label: string, run: () => void }} [action]
 */
export function toast(msg, ms = 3200, action) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.toggle('has-action', !!action);
  if (action) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'toast-action';
    btn.textContent = action.label;
    btn.onclick = () => { action.run(); hide(); };
    el.append(btn);
  }
  el.classList.add('show');
  const hide = () => { el.classList.remove('show'); clearTimeout(toastTimer); };
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(hide, ms);
}
