// 메뉴판 크게 보기: 벽에 메뉴판을 걸 자리가 없는 화면(휴대폰)에서 버튼을 누르면
// 꺼내기와 같은 어두운 막 위에 벽 메뉴판 그림을 크게 띄운다. 아무 데나 누르거나 Esc면 닫힌다.

import { menuMarkup, MENU_VIEW } from '../render/shop.js';
import { t } from '../i18n/index.js';

/** @param {() => any} theme  @param {() => { name: string, price: number }[]} items  메뉴판에 적을 빵 이름과 값 */
export function createMenuBoard(theme, items) {
  const el = document.createElement('dialog');
  el.className = 'ask menu-dlg';
  // 화면 어디를 눌러도 닫히지만, 화면 낭독기에는 닫기 버튼이 필요하다
  el.innerHTML = `
    <div class="ask-in">
      <svg class="menu-big" viewBox="${MENU_VIEW}"></svg>
      <button class="menu-close" type="button"></button>
    </div>`;
  document.body.append(el);
  const svg = /** @type {SVGSVGElement} */ (el.querySelector('.menu-big'));
  const close = /** @type {HTMLElement} */ (el.querySelector('.menu-close'));
  el.addEventListener('click', () => el.close());

  return {
    open() {
      if (el.open) return;
      el.setAttribute('aria-label', t('shop.menu'));
      close.textContent = t('close');
      svg.innerHTML = menuMarkup(theme(), 'mb', items());
      el.showModal();
    },
  };
}
