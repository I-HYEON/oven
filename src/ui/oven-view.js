// 화면 가운데 오븐: 열기, 다이얼, 안에 든 빵.

import { SERVE_VIEW, SERVE_TRAY, inner } from '../bake/top.js';
import { frontBatch, topBatch, drawBatch, affordable } from '../bake/batch.js';
import { minutesOf } from '../bake/bread.js';
import * as S from '../bake/session.js';
import { ovenMarkup, dialAngle } from '../render/oven.js';
import { t } from '../i18n/index.js';
import { createPeek } from './peek.js';

const newSeed = () => (Math.random() * 2 ** 31) | 0;

/**
 * @param {SVGSVGElement} svg
 * @param {{ data: import('../types.js').Data }} app
 * @param {() => any} theme
 */
export function createOvenView(svg, app, theme) {
  /** 대기 중 오븐에 올라간 반죽의 시드. 빵마다 하나, 구우면 새로 */
  const seeds = {};
  let key = '', serveKey = '';

  // 완성 화면: 빵을 트레이째 꺼내 위에서 내려다본 그림. 오븐 그림 위에 겹쳐 두고 번갈아 보여준다
  const wrap = /** @type {HTMLElement} */ (svg.parentElement);
  const serve = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  serve.classList.add('serve');
  serve.setAttribute('aria-hidden', 'true');
  serve.setAttribute('viewBox', `${SERVE_VIEW.x} ${SERVE_VIEW.y} ${SERVE_VIEW.w} ${SERVE_VIEW.h}`);
  wrap.append(serve);

  // 오븐을 누르면 들여다보기 (화면 가득)
  const peek = createPeek(svg, app, theme);
  let info = null; // 지금 오븐 안의 빵 { type, seed, p, collapsed }
  const canPeek = () => !!info && app.data.session?.phase !== 'done';
  const openPeek = () => { if (canPeek()) { peek.open(info); peek.render(Date.now(), info, app.data.session); } };
  svg.setAttribute('tabindex', '0');
  svg.setAttribute('role', 'button');
  svg.addEventListener('click', openPeek);
  svg.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    e.stopPropagation(); // 같은 키가 들여다보기를 바로 닫지 않게
    openPeek();
  });

  const view = {
    seedFor: (type) => (seeds[type] ??= newSeed()),
    reroll: (type) => { seeds[type] = newSeed(); },
    used: (type) => { delete seeds[type]; },

    /** 톤이 바뀌면 오븐 전체를 다시 만든다 */
    rebuild() {
      svg.setAttribute('aria-label', t('a11y.peek'));
      const m = ovenMarkup(theme(), 'ov', 1);
      svg.setAttribute('viewBox', m.viewBox);
      svg.innerHTML = m.html;
      const th = theme();
      serve.innerHTML = `<defs>${th.defs('sv')}</defs>${th.tray('sv', SERVE_TRAY)}<g class="served-bread"></g>${th.light('sv', SERVE_TRAY)}`;
      key = ''; serveKey = '';
    },

    /** 완성된 빵이 진열대로 나가는 연출. 끝나면 resolve */
    sendOff() {
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (wrap.classList.contains('served')) {
        if (reduce) return Promise.resolve();
        serve.classList.add('leaving');
        return new Promise((r) => setTimeout(r, 650));
      }
      const loaf = svg.querySelector('.loaf');
      if (!loaf || matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve();
      loaf.classList.add('leaving');
      return new Promise((r) => setTimeout(r, 650));
    },

    render(now) {
      const { session: s, settings } = app.data;
      document.documentElement.style.setProperty('--heat', S.heat(s, now).toFixed(3));

      let type, seed, p = 0, collapsed = false, empty = false, n = 1;
      if (!s) {
        // 고르는 중: 올릴 반죽 수만큼 트레이에 (여러 개 굽기를 켠 사람만)
        type = settings.lastType; seed = view.seedFor(type);
        if (settings.batch) n = affordable(type, minutesOf(settings, type), app.data.till || 0, settings.counts?.[type] ?? 1);
      }
      else if (s.phase === 'cooling' || s.phase === 'cooled') empty = true;
      else {
        type = s.type; seed = s.seed; p = S.progress(s); collapsed = s.phase === 'collapsed'; n = s.count || 1;
      }

      // 완성되면 오븐 대신 트레이에 담긴 빵
      const done = s?.phase === 'done';
      info = empty || collapsed || done ? null : { type, seed, p, collapsed, n };
      if (!info || document.hidden) peek.close();
      else peek.render(now, info, s);
      const served = done;
      wrap.classList.toggle('served', served);
      svg.setAttribute('aria-hidden', String(done));
      svg.setAttribute('aria-expanded', String(peek.isOpen));
      if (served) {
        const sk = `${theme().id}|${type}|${seed}|${p.toFixed(3)}|${n}`;
        if (sk !== serveKey) {
          serveKey = sk;
          const slot = serve.querySelector('.served-bread');
          if (slot) slot.innerHTML = drawBatch(theme(), topBatch({ type, seed, n, p }, inner(SERVE_TRAY)), 'sv');
        }
      } else serve.classList.remove('leaving');

      const hand = svg.querySelector('.dial-hand');
      if (hand instanceof SVGElement) {
        const [cx, cy] = (hand.dataset.c || '0 0').split(' ');
        const dp = S.isActive(s) ? p : 0;
        hand.setAttribute('transform', `rotate(${dialAngle(dp).toFixed(1)} ${cx} ${cy})`);
      }

      // 빵 그림은 눈에 보이게 달라질 때만 다시 그린다
      const k = empty ? 'empty' : `${theme().id}|${type}|${seed}|${Math.round(p * 300)}|${collapsed}|${n}`;
      if (k === key) return;
      key = k;
      const slot = svg.querySelector('.bread');
      if (!slot) return;
      if (empty) { slot.innerHTML = ''; return; }
      slot.innerHTML = `<g class="loaf">${drawBatch(theme(), frontBatch({ type, seed, n, p, collapsed }), 'ov')}</g>`;
    },
  };
  return view;
}
