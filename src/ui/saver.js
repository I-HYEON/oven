// 절전 모드 (설정에서 켠 사람만).
// 굽는 동안 화면이 저절로 꺼지지 않게 잡아 두고(화면이 꺼지면 오븐 문이 열리니까),
// 한동안 손대지 않으면 화면 대부분을 검게 줄인 절전 화면을 띄운다. 아무 데나 누르면 돌아온다.
// 다른 앱으로 가거나 화면을 직접 끄면 지금처럼 문이 열린다 (규칙은 그대로).

import { isBaking, remainingMs } from '../bake/session.js';
import { t, fmtClock } from '../i18n/index.js';

export const IDLE_MS = 30e3;   // 이만큼 손대지 않으면 절전 화면
const DRIFT_MS = 60e3;         // 같은 자리가 화면에 남지 않게 1분마다 조금씩 옮긴다

/** 화면 켜짐을 잡아 둘 때: 켜 두었고, 굽는 중이고, 화면을 보고 있을 때 */
export const shouldHold = (settings, session, hidden) => !!settings.saver && isBaking(session) && !hidden;

/** 절전 화면을 띄울 때 */
export const shouldDim = (settings, session, hidden, idleMs) => shouldHold(settings, session, hidden) && idleMs >= IDLE_MS;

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
  let lastInput = Date.now();
  /** @type {any} */ let lock = null;
  let asking = false;
  let retryAt = 0;      // 거절당하면 잠깐 쉬었다가 (또는 화면을 만지면) 다시 청한다
  let warned = false;   // 굽기 한 번에 실패 안내는 한 번만
  let dimmed = false;
  let shownSec = -1;

  const el = document.createElement('div');
  el.className = 'saver';
  el.hidden = true;
  el.innerHTML = `<div class="saver-in"><span class="saver-glow" aria-hidden="true"></span><span class="saver-time"></span><span class="saver-hint"></span></div>`;
  document.body.append(el);
  const inner = /** @type {HTMLElement} */ (el.firstElementChild);
  const time = /** @type {HTMLElement} */ (el.querySelector('.saver-time'));
  const hint = /** @type {HTMLElement} */ (el.querySelector('.saver-hint'));

  const touched = () => { lastInput = Date.now(); retryAt = 0; };
  for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart']) window.addEventListener(ev, touched, { capture: true, passive: true });
  // 누르면 깨운다. click에서 닫아야 누른 자리 아래 버튼이 같이 눌리지 않는다
  el.addEventListener('click', () => { touched(); setDim(false); });

  function setDim(on) {
    if (on === dimmed) return;
    dimmed = on;
    el.hidden = !on;
    document.body.classList.toggle('saving', on);
    shownSec = -1;
    if (on) hint.textContent = t('saver.wake');
  }

  async function hold() {
    if (lock || asking || Date.now() < retryAt || !('wakeLock' in navigator)) return;
    asking = true;
    try {
      lock = await /** @type {any} */ (navigator).wakeLock.request('screen');
      lock.addEventListener('release', () => { lock = null; });
    } catch {
      // 저전력 모드, 창에 초점이 없을 때 등에는 거절된다. 매 틱 다시 청하지 않게 쉰다
      retryAt = Date.now() + 15e3;
      if (!warned) { warned = true; ui.toast(t('toast.saverFailed'), 5200); }
    } finally {
      asking = false;
    }
  }

  function letGo() {
    if (lock) { lock.release().catch(() => {}); lock = null; }
  }

  return {
    /** 절전 화면이 떠 있으면 오븐·패널은 그리지 않는다 */
    get dimmed() { return dimmed; },
    /** 매 틱 @param {number} now */
    tick(now) {
      const { settings, session } = app.data;
      const hidden = document.hidden;
      if (!isBaking(session)) warned = false;
      if (shouldHold(settings, session, hidden)) hold(); else letGo();
      setDim(shouldDim(settings, session, hidden, now - lastInput));
      if (!dimmed) return;
      const sec = Math.floor(now / 1000);
      if (sec === shownSec) return; // 1초에 한 번만 고친다
      shownSec = sec;
      time.textContent = settings.showTime ? fmtClock(remainingMs(session)) : '';
      const d = driftAt(now);
      inner.style.transform = `translate(${d.x}px, ${d.y}px)`;
      if (now - lastInput > IDLE_MS + 6e3) hint.textContent = ''; // 안내는 처음 몇 초만
    },
  };
}
