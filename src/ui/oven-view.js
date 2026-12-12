// 화면 가운데 오븐: 열기, 다이얼, 안에 든 빵.

import { makeBread } from '../bake/bread.js';
import { makeTopBread, SERVE_VIEW, SERVE_TRAY } from '../bake/top.js';
import * as S from '../bake/session.js';
import { ovenMarkup, dialAngle } from '../render/oven.js';
import { t } from '../i18n/index.js';

const newSeed = () => (Math.random() * 2 ** 31) | 0;
const PEEK_MS = 5000; // 들여다보기는 이만큼 지나면 저절로 오븐으로 돌아온다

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
  const peekLabel = document.createElement('p');
  peekLabel.className = 'peek-label';
  peekLabel.setAttribute('aria-live', 'polite');
  wrap.append(peekLabel);

  // 오븐 창 들여다보기: 문을 여는 게 아니라서 굽기는 그대로 이어진다
  let peekUntil = 0;
  const peeking = (now) => peekUntil > now;
  const setPeek = (on) => {
    peekUntil = on ? Date.now() + PEEK_MS : 0;
    view.render(Date.now());
  };
  const canPeek = () => app.data.session?.phase !== 'done';
  svg.setAttribute('tabindex', '0');
  svg.setAttribute('role', 'button');
  svg.addEventListener('click', () => { if (canPeek()) setPeek(true); });
  serve.addEventListener('click', () => { if (peekUntil) setPeek(false); });
  svg.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && canPeek()) { e.preventDefault(); setPeek(true); serve.focus?.(); }
  });
  document.addEventListener('keydown', (e) => {
    if (peekUntil && (e.key === 'Escape' || ((e.key === 'Enter' || e.key === ' ') && e.target === document.body))) {
      e.preventDefault();
      setPeek(false);
      svg.focus({ preventScroll: true });
    }
  });

  const view = {
    seedFor: (type) => (seeds[type] ??= newSeed()),
    reroll: (type) => { seeds[type] = newSeed(); },
    used: (type) => { delete seeds[type]; },

    /** 톤이 바뀌면 오븐 전체를 다시 만든다 */
    rebuild() {
      svg.setAttribute('aria-label', t('a11y.peek'));
      peekLabel.textContent = t('peek.label');
      const m = ovenMarkup(theme(), 'ov', 1);
      svg.setAttribute('viewBox', m.viewBox);
      svg.innerHTML = m.html;
      const th = theme();
      serve.innerHTML = `<defs>${th.defs('sv')}</defs>${th.tray('sv', SERVE_TRAY)}<g class="served-bread"></g>${th.light('sv', SERVE_TRAY)}<g class="peek-glow">${th.inside ? th.inside('sv', SERVE_TRAY) : ''}</g>`;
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

      let type, seed, p = 0, collapsed = false, empty = false;
      if (!s) { type = settings.lastType; seed = view.seedFor(type); }
      else if (s.phase === 'cooling' || s.phase === 'cooled') empty = true;
      else {
        type = s.type; seed = s.seed; p = S.progress(s); collapsed = s.phase === 'collapsed';
      }

      // 완성되면 오븐 대신 트레이에 담긴 빵. 오븐을 눌러 들여다볼 때도 같은 그림
      const done = s?.phase === 'done';
      if (done || document.hidden || empty || collapsed) peekUntil = 0;
      const peek = peeking(now);
      const served = done || peek;
      wrap.classList.toggle('served', served);
      wrap.classList.toggle('peeking', peek);
      // 오븐이 켜져 있을 때만 안쪽 불빛 (굽기 전 반죽은 차가운 오븐 안에 있다)
      wrap.classList.toggle('hot', S.isActive(s));
      svg.setAttribute('aria-hidden', String(done));
      svg.setAttribute('aria-pressed', String(peek));
      if (served) {
        const sk = `${theme().id}|${type}|${seed}|${p.toFixed(3)}`;
        if (sk !== serveKey) {
          serveKey = sk;
          const slot = serve.querySelector('.served-bread');
          if (slot) slot.innerHTML = theme().bread(makeTopBread(type, seed, p), 'sv');
        }
      } else serve.classList.remove('leaving');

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
