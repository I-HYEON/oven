// 큰 시계 숫자. Fraunces 웹폰트에는 고정폭 숫자가 없어서, 숫자마다 같은 폭의 칸(.digit)에 넣어 매초 흔들리지 않게 한다.

/** @param {Element} el @param {string} text fmtClock() 결과 (숫자와 콜론뿐) */
export function setClock(el, text) {
  if (el.textContent === text) return;
  el.innerHTML = text.replace(/\d/g, '<i class="digit">$&</i>');
}
