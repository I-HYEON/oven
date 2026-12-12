// 화면 가운데 오븐: 열기, 다이얼, 안에 든 빵.

import { makeBread } from '../bake/bread.js';
import * as S from '../bake/session.js';
import { ovenMarkup, dialAngle } from '../render/oven.js';
import { t } from '../i18n/index.js';

const newSeed = () => (Math.random() * 2 ** 31) | 0;

/**
 * @param {SVGSVGElement} svg
 * @param {{ data: import('../types.js').Data }} app
 * @param {() => any} theme
 */
export function createOvenView(svg, app, theme) {
  /** 대기 중 오븐에 올라간 반죽의 시드. 빵마다 하나, 구우면 새로 */
  const seeds = {};
  /** 다 구운 빵이 진열대로 나가는 동안 잠깐 더 보여줄 기록 */
  let leaving = null;
  let key = '';

  const view = {
    seedFor: (type) => (seeds[type] ??= newSeed()),
    reroll: (type) => { seeds[type] = newSeed(); },
    used: (type) => { delete seeds[type]; },

    /** 톤이 바뀌면 오븐 전체를 다시 만든다 */
    rebuild() {
      svg.setAttribute('aria-label', t('a11y.oven'));
      const m = ovenMarkup(theme(), 'ov', 1);
      svg.setAttribute('viewBox', m.viewBox);
      svg.innerHTML = m.html;
      key = '';
    },

    /** 완성된 빵이 잠시 머물다 사라지는 연출 */
    sendOff(record) {
      leaving = record;
      key = '';
      setTimeout(() => svg.querySelector('.loaf')?.classList.add('leaving'), 1400);
      setTimeout(() => { if (leaving === record) { leaving = null; key = ''; } }, 2600);
    },
    clearSendOff() { leaving = null; key = ''; },

    render(now) {
      const { session: s, settings } = app.data;
      document.documentElement.style.setProperty('--heat', S.heat(s, now).toFixed(3));

      let type, seed, p = 0, collapsed = false, empty = false;
      if (!s) { type = settings.lastType; seed = view.seedFor(type); }
      else if (s.phase === 'cooling' || s.phase === 'cooled') {
        if (leaving) { type = leaving.type; seed = leaving.seed; p = leaving.bakedMs / leaving.plannedMs; }
        else empty = true;
      } else {
        type = s.type; seed = s.seed; p = S.progress(s); collapsed = s.phase === 'collapsed';
      }

      const hand = svg.querySelector('.dial-hand');
      if (hand instanceof SVGElement) {
        const [cx, cy] = (hand.dataset.c || '0 0').split(' ');
        const dp = S.isActive(s) ? p : 0;
        hand.setAttribute('transform', `rotate(${dialAngle(dp).toFixed(1)} ${cx} ${cy})`);
      }

      // 빵 그림은 눈에 보이게 달라질 때만 다시 그린다
      const k = empty ? 'empty' : `${theme().id}|${type}|${seed}|${Math.round(p * 300)}|${collapsed}`;
      if (k === key) return;
      key = k;
      const slot = svg.querySelector('.bread');
      if (!slot) return;
      if (empty) { slot.innerHTML = ''; return; }
      const g = makeBread(type, seed, p, { collapsed });
      slot.innerHTML = `<g class="loaf">${theme().bread(g, 'ov')}</g>`;
    },
  };
  return view;
}
