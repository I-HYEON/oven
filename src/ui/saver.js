// 절전 모드: 굽는 중에 사용자가 직접 켠다 (굽기 화면의 "절전 모드" 버튼).
// 누르면 화면 위에 어두운 막과 안내가 뜨고, 3초 동안 점점 캄캄해지다가 그대로 절전 화면이 된다 (그사이 아무 데나 누르거나 Esc면 취소).
// 절전 화면: 화면 대부분을 검게 줄이고 오븐 불빛·남은 시간·"잘 구워지는 중"만. 화면이 저절로 꺼지지 않게 잡아 둔다
// (화면이 꺼지면 오븐 문이 열리니까). 누르면 깨어나고 절전 모드도 끝난다. 다음 굽기로 이어지지 않는다.
// 굽기가 끝나거나 다른 앱으로 가도 끝난다 (다른 앱으로 가면 지금처럼 문이 열린다).

import { isBaking, remainingMs } from '../bake/session.js';
import { t, fmtClock } from '../i18n/index.js';

export const COUNTDOWN_MS = 3e3; // 절전 화면으로 가기 전 안내. 막이 이 시간에 맞춰 캄캄해진다
const DRIFT_MS = 60e3;           // 같은 자리가 화면에 남지 않게 1분마다 조금씩 옮긴다
const HINT_MS = 6e3;             // "눌러서 깨우기"는 처음 몇 초만

/** 이 브라우저가 화면을 켜 둘 수 있는가 (안 되면 버튼을 보여 주지 않는다) */
export const supported = () => typeof navigator !== 'undefined' && 'wakeLock' in navigator;

/** 절전 모드가 이어질 수 있는가: 굽는 중이고 화면을 보고 있을 때 */
export const canStay = (session, hidden) => isBaking(session) && !hidden;

/** 1분마다 바뀌는 작은 위치 (화면 가운데 기준, px) @param {number} now */
export function driftAt(now) {
  const i = Math.floor(now / DRIFT_MS);
  const a = (i * 2.399963) % (Math.PI * 2); // 황금각으로 돌려 고르게 흩는다
  const r = 18 + (i % 3) * 14;
  return { x: Math.round(Math.cos(a) * r), y: Math.round(Math.sin(a) * r * 1.6) };
}

/**
 * @param {{ data: import('../types.js').Data }} app
 * @param {{ toast: (msg: string, ms?: number) => void }} ui
 */
export function createSaver(app, ui) {
  /** @type {'off'|'soon'|'on'} */
  let mode = 'off';
  let armedAt = 0, dimmedAt = 0;
  /** @type {any} */ let lock = null;
  let shownSec = -1;

  const el = document.createElement('div');
  el.className = 'saver';
  el.hidden = true;
  el.style.setProperty('--soon', `${COUNTDOWN_MS}ms`);
  el.innerHTML = `<div class="saver-soon" role="status"><b></b><span></span></div><div class="saver-in"><span class="saver-glow" aria-hidden="true"></span><span class="saver-time"></span><span class="saver-baking"></span><span class="saver-hint"></span></div>`;
  document.body.append(el);
  const inner = /** @type {HTMLElement} */ (el.querySelector('.saver-in'));
  const soonTitle = /** @type {HTMLElement} */ (el.querySelector('.saver-soon b'));
  const soonHint = /** @type {HTMLElement} */ (el.querySelector('.saver-soon span'));
  const time = /** @type {HTMLElement} */ (el.querySelector('.saver-time'));
  const baking = /** @type {HTMLElement} */ (el.querySelector('.saver-baking'));
  const hint = /** @type {HTMLElement} */ (el.querySelector('.saver-hint'));
  // 누르면 취소되거나(안내 중) 깨어나고 끝난다. click에서 닫아야 누른 자리 아래 버튼이 같이 눌리지 않는다
  el.addEventListener('click', () => stop());
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') stop(); });

  // 화면 켜짐은 버튼을 누른 그 순간에 청한다 (브라우저가 사용자 동작 직후의 요청을 잘 받아 준다)
  async function hold() {
    if (lock || !supported()) return;
    try {
      lock = await /** @type {any} */ (navigator).wakeLock.request('screen');
      lock.addEventListener('release', () => { lock = null; });
      if (mode === 'off') letGo(); // 기다리는 사이 취소됐으면 바로 놓는다
    } catch {
      // 안내가 떠 있으면 토스트는 그 막에 가려지니, 안내 자리에 대신 알린다
      if (mode === 'soon') soonTitle.textContent = t('toast.saverFailed');
      else ui.toast(t('toast.saverFailed'), 5200);
    }
  }
  function letGo() {
    if (lock) { lock.release().catch(() => {}); lock = null; }
  }

  /** 지금 mode에 맞게 화면을 바꾼다 */
  function show() {
    const on = mode === 'on';
    el.hidden = mode === 'off';
    el.classList.toggle('soon', mode === 'soon');
    document.body.classList.toggle('saving', on);
    shownSec = -1;
    if (mode === 'soon') { soonTitle.textContent = t('saver.soon'); soonHint.textContent = t('saver.cancel'); }
    if (on) { baking.textContent = t('saver.baking'); hint.textContent = t('saver.wake'); }
  }

  function stop() {
    if (mode === 'off') return;
    mode = 'off';
    show();
    letGo();
  }

  return {
    supported,
    /** 절전 화면이 떠 있으면 오븐·패널은 그리지 않는다 */
    get dimmed() { return mode === 'on'; },
    /** 버튼: 꺼져 있으면 안내를 시작하고, 안내 중이면 취소 */
    toggle() {
      if (mode === 'soon') return stop();
      if (mode !== 'off' || !canStay(app.data.session, document.hidden)) return;
      mode = 'soon';
      armedAt = Date.now();
      show();
      hold();
    },
    stop,
    /** 매 틱 @param {number} now */
    tick(now) {
      if (mode === 'off') return;
      if (!canStay(app.data.session, document.hidden)) return stop();
      if (mode === 'soon' && now - armedAt >= COUNTDOWN_MS) { mode = 'on'; dimmedAt = now; show(); }
      if (mode !== 'on') return;
      const sec = Math.floor(now / 1000);
      if (sec === shownSec) return; // 1초에 한 번만 고친다
      shownSec = sec;
      time.textContent = fmtClock(remainingMs(app.data.session));
      const d = driftAt(now);
      inner.style.transform = `translate(${d.x}px, ${d.y}px)`;
      if (now - dimmedAt > HINT_MS) hint.textContent = '';
    },
  };
}
