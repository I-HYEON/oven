// 앱 바깥 테두리: 탭 제목, 탭 아이콘, 토스트, 시스템 알림.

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

export async function askNotify() {
  if (!('Notification' in window)) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;
  return (await Notification.requestPermission()) === 'granted';
}

/**
 * 탭을 보고 있지 않을 때만 띄운다. 누르면 oven으로 돌아온다.
 * 서비스 워커가 있으면 그쪽으로 띄운다 (안드로이드 크롬·홈 화면 앱은 이 방식만 된다). 없으면 예전 방식.
 * @returns {{ close: () => void } | null}
 */
export function notify(title, body) {
  if (!document.hidden || !('Notification' in window) || Notification.permission !== 'granted') return null;
  const icon = new URL('./icons/icon-192.png', location.href).href;
  const opts = { body, tag: 'oven', icon };
  if (navigator.serviceWorker?.controller) {
    const ready = navigator.serviceWorker.ready;
    ready.then((r) => r.showNotification(title, opts)).catch(() => {});
    return { close: () => { ready.then((r) => r.getNotifications({ tag: 'oven' })).then((ns) => ns.forEach((n) => n.close())).catch(() => {}); } };
  }
  try {
    const n = new Notification(title, opts);
    n.onclick = () => { window.focus(); n.close(); };
    return n;
  } catch {
    return null;
  }
}

// ---------- 오븐 문 알림: 탭을 떠난 동안 빵을 대신 불러준다 ----------
// 1) 유예 시간이 끝나 빵이 식기 시작할 때  2) 빵이 꺼지기 1분 전
// 백그라운드 탭의 타이머는 느려질 수 있어 몇 초 늦을 수 있다. 처음 5분 안의 알림은 대체로 제때 뜬다.
let doorTimers = [];
let doorShown = [];

/** @param {import('../types.js').DoorRule} rule */
export function scheduleDoorNotices(rule) {
  clearDoorNotices();
  const at = (ms, title, body) => doorTimers.push(window.setTimeout(() => {
    const n = notify(t(title), t(body));
    if (n) doorShown.push(n);
  }, ms));
  const cool = Math.max(rule.grace, 10e3); // 문을 열자마자 부르지는 않는다
  at(cool, 'notify.door', 'notify.doorBody');
  if (Number.isFinite(rule.collapse) && rule.collapse - 60e3 > cool + 30e3) {
    at(rule.collapse - 60e3, 'notify.collapse', 'notify.collapseBody');
  }
}

/** 돌아오면 남은 예약과 떠 있는 알림을 치운다 */
export function clearDoorNotices() {
  doorTimers.forEach(clearTimeout);
  doorShown.forEach((n) => n.close());
  doorTimers = [];
  doorShown = [];
}
