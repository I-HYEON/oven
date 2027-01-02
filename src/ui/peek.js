// 오븐 창 들여다보기: 화면 가득 트레이와 빵, 그 위에 남은 시간만.
// 문을 여는 게 아니라서 굽기는 그대로 이어진다. 다시 누르거나 Escape를 눌러야 오븐으로 돌아온다.

import { SERVE_TRAY, TALL_TRAY, inner } from '../bake/top.js';
import { topBatch, drawBatch } from '../bake/batch.js';
import * as S from '../bake/session.js';
import { fmtClock } from '../i18n/index.js';
import { setClock } from './clock.js';

const FLY_MS = 560;
const tall = matchMedia('(orientation: portrait)'); // 세로 화면이면 트레이도 세로로
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

/**
 * @param {SVGSVGElement} oven  오븐 그림 (트레이가 여기서 커져 나오고, 여기로 돌아간다)
 * @param {{ data: import('../types.js').Data }} app
 * @param {() => any} theme
 */
export function createPeek(oven, app, theme) {
  const screen = document.createElement('div');
  screen.className = 'peek-screen';
  screen.innerHTML = `
    <div class="peek-stage">
      <svg class="peek-svg" aria-hidden="true"></svg>
      <div class="peek-clock" aria-hidden="true"><span></span></div>
    </div>`;
  document.body.append(screen);
  const stage = /** @type {HTMLElement} */ (screen.querySelector('.peek-stage'));
  const svg = /** @type {SVGSVGElement} */ (screen.querySelector('.peek-svg'));
  const clock = /** @type {HTMLElement} */ (screen.querySelector('.peek-clock'));
  const clockText = /** @type {HTMLElement} */ (clock.firstElementChild);

  let opened = false, key = '', settle = 0;

  // 오븐 창 자리에 트레이를 겹쳐 놓는 변환 (창은 오븐 그림의 가로 72%, 세로 53% 지점이 가운데)
  function atOven() {
    const o = oven.getBoundingClientRect(), r = stage.getBoundingClientRect();
    if (!o.width || !r.width) return '';
    const s = Math.min((o.width * 0.72) / r.width, (o.height * 0.55) / r.height);
    const dx = o.left + o.width / 2 - (r.left + r.width / 2);
    const dy = o.top + o.height * 0.53 - (r.top + r.height / 2);
    return `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${s.toFixed(3)})`;
  }
  function jump(transform) {
    stage.style.transition = 'none';
    stage.style.transform = transform;
    void stage.offsetWidth;
    stage.style.transition = '';
  }

  function draw(info) {
    const turn = tall.matches;
    const k = `${theme().id}|${turn}|${info.type}|${info.seed}|${info.p.toFixed(3)}|${info.collapsed}|${info.n || 1}`;
    if (k === key) return;
    key = k;
    // 화면을 꽉 채우도록 트레이 가장자리에 맞춰 자른다 (톤은 트레이를 B 안쪽 8만큼 들여 그린다)
    const th = theme(), B = turn ? TALL_TRAY : SERVE_TRAY, m = 4;
    screen.classList.toggle('tall', turn);
    svg.setAttribute('viewBox', `${B.x + m} ${B.y + m} ${B.w - 2 * m} ${B.h - 2 * m}`);
    const breads = drawBatch(th, topBatch({ type: info.type, seed: info.seed, n: info.n, p: info.p, collapsed: info.collapsed, turn }, inner(B)), 'pk');
    svg.innerHTML = `<defs>${th.defs('pk')}</defs>${th.tray('pk', B)}${breads}${th.light('pk', B)}`
      + `<g class="peek-glow">${th.inside ? th.inside('pk', B) : ''}</g>`;
  }

  const peek = {
    get isOpen() { return opened; },

    /** @param {{ type: string, seed: number, p: number, collapsed: boolean, n?: number }} info */
    open(info) {
      if (opened) return;
      clearTimeout(settle);
      opened = true;
      draw(info);
      screen.classList.add('show');
      document.body.classList.add('peek-mode');
      if (!reduce.matches) { jump(atOven()); stage.style.transform = ''; }
    },

    close() {
      if (!opened) return;
      opened = false;
      screen.classList.remove('show');
      document.body.classList.remove('peek-mode');
      if (!reduce.matches) {
        stage.style.transform = atOven();
        settle = window.setTimeout(() => jump(''), FLY_MS);
      }
    },

    /** 매 프레임: 남은 시간과 빵 색을 따라간다 */
    render(now, info, s) {
      if (!opened) return;
      draw(info);
      // 오븐이 켜져 있을 때만 안쪽 불빛과 타이머 (굽기 전 반죽은 차가운 오븐 안에 있다)
      const active = S.isActive(s);
      screen.classList.toggle('hot', active);
      setClock(clockText, active ? fmtClock(S.remainingMs(s)) : '');
      clock.classList.toggle('on', active);
      clock.classList.toggle('paused', active && s.phase !== 'baking');
    },
  };

  screen.addEventListener('click', () => peek.close());
  document.addEventListener('keydown', (e) => {
    if (!opened) return;
    if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      peek.close();
      oven.focus({ preventScroll: true });
    }
  });
  tall.addEventListener('change', () => { key = ''; });
  return peek;
}
