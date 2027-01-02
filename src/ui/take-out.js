// 꺼내기 확인: 절전 모드 안내와 같은 어두운 막 위에서 묻는다.
// 절전 모드와 달리 저절로 진행되지 않는다. 고를 때까지 굽기는 이어지고, 바깥을 누르거나 Esc면 계속 굽는다.
// 묻는 사이 다 구워지거나 다른 앱으로 가면 저절로 닫힌다.

import * as S from '../bake/session.js';
import { t } from '../i18n/index.js';

/** 지금 꺼내면 어떻게 되는지에 맞는 문구 키 @param {import('../types.js').Session} s */
export function confirmKey(s) {
  const r = S.takeOutResult(s);
  return r === 'raw' ? 'bake.confirm.raw' : r === 'early' || r === 'golden' ? 'bake.confirm.early' : 'bake.confirm';
}

/** @param {ReturnType<typeof import('../app/app.js').createApp>} app */
export function createTakeOut(app) {
  // <dialog>라서 초점 가두기, Esc, 뒤쪽 막기를 브라우저가 해 준다
  const el = document.createElement('dialog');
  el.className = 'ask';
  el.setAttribute('aria-labelledby', 'ask-text');
  el.innerHTML = `
    <div class="ask-in">
      <p class="ask-text" id="ask-text" aria-live="polite"></p>
      <div class="ask-row">
        <button class="ask-btn ask-keep" type="button" data-ask="keep" autofocus></button>
        <span class="bake-sep" aria-hidden="true"></span>
        <button class="ask-btn ask-out" type="button" data-ask="out"></button>
      </div>
    </div>`;
  document.body.append(el);
  const text = /** @type {HTMLElement} */ (el.querySelector('.ask-text'));
  const keep = /** @type {HTMLElement} */ (el.querySelector('.ask-keep'));
  const out = /** @type {HTMLElement} */ (el.querySelector('.ask-out'));

  el.addEventListener('click', (e) => {
    const act = /** @type {Element} */ (e.target).closest('[data-ask]')?.getAttribute('data-ask');
    el.close();
    if (act === 'out') app.dispatch({ type: 'takeOut' });
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && el.open) el.close(); });

  /** 매 틱: 굽는 정도에 맞춰 문구를 바꾸고, 다 구워졌으면 닫는다 */
  function render() {
    if (!el.open) return;
    const s = app.data.session;
    if (!s || !S.isActive(s)) return el.close();
    const msg = t(confirmKey(s));
    if (text.textContent !== msg) text.textContent = msg;
  }

  return {
    render,
    open() {
      if (el.open || !S.isActive(app.data.session)) return;
      keep.textContent = t('bake.keep');
      out.textContent = t('bake.takeOut');
      text.textContent = '';
      el.showModal();
      render();
    },
  };
}
