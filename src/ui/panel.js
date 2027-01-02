// 오븐 아래 패널: 빵 고르기 → 굽는 중 → 완성 / 꺼짐.
// 단계가 바뀔 때만 통째로 그리고, 매 틱에는 시간과 문구만 바꾼다.

import { BREAD_TYPES, minutesOf } from '../bake/bread.js';
import * as S from '../bake/session.js';
import { t, fmtClock, fmtDuration } from '../i18n/index.js';
import { breadThumb, esc } from './art.js';
import { affordable, batchCost, maxCount } from '../bake/batch.js';
import { toast } from './chrome.js';
import { setClock } from './clock.js';

// 빵집 금고와 같은 동전 (색은 톤마다 app.css에서)
const COIN = '<svg class="coin" viewBox="-6.5 -6.5 13 13" aria-hidden="true"><circle r="5.5"/><circle class="coin-in" r="2.6"/></svg>';

/** @typedef {'idle'|'baking'|'done'|'cooling'|'collapsed'} PanelView */

/** @param {import('../types.js').Session|null} s @returns {PanelView} */
export function viewOf(s) {
  if (!s) return 'idle';
  if (s.phase === 'done') return 'done';
  if (s.phase === 'cooling' || s.phase === 'cooled') return 'cooling'; // 식히기를 켰을 때만
  if (s.phase === 'collapsed') return 'collapsed';
  return 'baking';
}

export function stageText(s) {
  const p = S.progress(s);
  if (s.phase === 'preheat') return t('stage.preheat');
  if (s.phase === 'reheat' || s.phase === 'door') return t('stage.reheat');
  if (p < 0.3) return t('stage.rising');
  if (p < 0.55) return t('stage.smell');
  if (p < 0.85) return t('stage.golden');
  return t('stage.almost');
}

const CONFIRM_MS = 5000;

/**
 * @param {HTMLElement} el
 * @param {ReturnType<typeof import('../app/app.js').createApp>} app
 * @param {ReturnType<typeof import('./oven-view.js').createOvenView>} oven
 * @param {() => any} theme
 * @param {ReturnType<typeof import('./saver.js').createSaver>} saver
 */
export function createPanel(el, app, oven, theme, saver) {
  /** @type {PanelView|null} */
  let view = null;
  let label = '';       // 고르는 동안 입력해 둔 할 일
  let confirming = 0;   // 꺼내기 확인 중이면 그 타이머 id
  let leaving = false;  // 완성된 빵이 나가는 중

  const doneHead = (rec) => {
    if (!rec) return t('done.golden', { bread: '' });
    if (rec.result === 'raw') return t('done.raw');
    if (rec.result === 'underbaked') return t('done.underbaked');
    if (rec.result === 'early') return t('done.early');
    if (rec.result === 'uneven') return t('done.uneven');
    return t('done.golden', { bread: t('bread.' + rec.type) });
  };

  // 굽는 중 화면 아래쪽: 평소엔 "꺼내기", 한 번 누르면 확인 두 개
  const confirmText = () => {
    const r = S.takeOutResult(app.data.session);
    return t(r === 'raw' ? 'bake.confirm.raw' : r === 'early' || r === 'golden' ? 'bake.confirm.early' : 'bake.confirm');
  };
  const bakeActions = () => (confirming ? `
      <p class="confirm">${confirmText()}</p>
      <div class="pair">
        <button class="quiet" type="button" data-act="keep">${t('bake.keep')}</button>
        <button class="quiet strong" type="button" data-act="takeOutNow">${t('bake.takeOut')}</button>
      </div>` : `
      <button class="quiet" type="button" data-act="takeOut">${t('bake.takeOut')}</button>`);

  function html() {
    const { session: s, settings: st, bakes } = app.data;
    if (view === 'idle') {
      return `
        <div class="view view-idle">
          <input id="label" class="label-input" type="text" maxlength="60" autocomplete="off" enterkeyhint="go"
                 placeholder="${t('idle.placeholder')}" aria-label="${t('idle.placeholder')}" value="${esc(label)}">
          <div class="picker" role="radiogroup" aria-label="${t('idle.pick')}">
            ${BREAD_TYPES.map((k) => `
              <button class="pick" type="button" role="radio" data-type="${k}" aria-checked="${k === st.lastType}"
                      aria-label="${t('bread.' + k)}, ${t('unit.min', { n: minutesOf(st, k) })}">
                <span class="pick-art">${breadThumb(theme(), k)}</span>
                <span class="pick-name">${t('bread.' + k)}</span>
                <span class="pick-min">${t('unit.min', { n: minutesOf(st, k) })}</span>
              </button>`).join('')}
          </div>
          <div class="dough" data-dough role="group" aria-label="${t('dough.label')}"></div>
          <button class="cta" type="button" data-act="bake">${t('idle.bake')}</button>
        </div>`;
    }
    if (view === 'baking') {
      return `
        <div class="view view-bake">
          ${s.label ? `<p class="task">${esc(s.label)}</p>` : ''}
          <div class="clock" data-clock></div>
          <p class="caption" data-caption aria-live="polite"></p>
          ${saver.supported() ? '<button class="quiet saver-btn" type="button" data-act="saver" data-saver></button>' : ''}
          <div class="actions" data-actions>${bakeActions()}</div>
        </div>`;
    }
    if (view === 'done') {
      const rec = bakes.find((b) => b.id === s.id);
      return `
        <div class="view view-done">
          ${s.label ? `<p class="task">${esc(s.label)}</p>` : ''}
          <p class="headline big" role="status">${doneHead(rec)}</p>
          <p class="caption">${t(rec?.fate === 'discarded' ? 'done.hintRaw' : 'done.hint', { time: fmtDuration(rec ? rec.bakedMs : s.bakedMs) })}</p>
          <button class="cta" type="button" data-act="next">${t('done.next')}</button>
        </div>`;
    }
    if (view === 'cooling') {
      return `
        <div class="view view-cool">
          <p class="headline">${t('cool.title')}</p>
          <div class="clock" data-clock></div>
          <p class="caption">${t('cool.hint')}</p>
          <button class="quiet" type="button" data-act="clear">${t('cool.skip')}</button>
        </div>`;
    }
    return `
      <div class="view view-collapsed">
        <p class="headline">${t('collapsed.title')}</p>
        <p class="caption">${t('collapsed.hint')}</p>
        <button class="cta" type="button" data-act="clear">${t('collapsed.again')}</button>
      </div>`;
  }

  function setConfirming(on, focus = true) {
    clearTimeout(confirming);
    confirming = on ? window.setTimeout(() => setConfirming(false), CONFIRM_MS) : 0;
    const box = el.querySelector('[data-actions]');
    if (!box) return;
    box.innerHTML = bakeActions();
    if (focus) /** @type {HTMLElement|null} */ (box.querySelector(on ? '[data-act="keep"]' : '[data-act="takeOut"]'))?.focus({ preventScroll: true });
  }

  // 여러 개 굽기를 켠 사람만: 반죽 수와 반죽값. 금고로 살 수 있는 만큼만 고를 수 있다
  let doughKey = '';
  const doughNow = () => {
    const { settings: st, till = 0 } = app.data, type = st.lastType;
    return affordable(type, minutesOf(st, type), till, st.counts?.[type] ?? 1);
  };
  function drawDough(force = false) {
    const box = /** @type {HTMLElement} */ (el.querySelector('[data-dough]'));
    if (!box) return;
    const { settings: st, till = 0 } = app.data, type = st.lastType, min = minutesOf(st, type);
    const n = doughNow();
    const k = `${st.batch}|${type}|${n}|${till}|${min}`;
    if (k === doughKey && !force) return;
    doughKey = k;
    box.hidden = !st.batch;
    if (!st.batch) { box.innerHTML = ''; return; }
    const canMore = n < maxCount(type) && batchCost(min, n + 1) <= till;
    const cost = batchCost(min, n);
    box.innerHTML = `
      <button class="dough-btn" type="button" data-act="less" aria-label="${t('dough.less')}" ${n <= 1 ? 'disabled' : ''}>−</button>
      <span class="dough-n" aria-live="polite">${t('dough.count', { n })} <span class="dough-cost" title="${esc(t('dough.till', { till: till.toLocaleString() }))}">(${COIN}${cost.toLocaleString()})</span></span>
      <button class="dough-btn" type="button" data-act="more" aria-label="${t('dough.more')}" ${canMore ? '' : 'aria-disabled="true"'}>+</button>`;
  }
  function changeDough(d) {
    const type = app.data.settings.lastType;
    // 더 올릴 수 없으면 + 버튼은 흐리게만 두고(누를 수는 있게), 누르면 왜 안 되는지 알려준다
    if (d > 0 && el.querySelector('[data-act="more"]')?.getAttribute('aria-disabled') === 'true') {
      const max = maxCount(type);
      return toast(doughNow() >= max ? t('dough.max', { n: max }) : t('dough.broke'));
    }
    const n = Math.max(1, Math.min(maxCount(type), doughNow() + d));
    app.dispatch({ type: 'count', bread: type, n });
    drawDough(true);
    /** @type {HTMLElement|null} */ (el.querySelector(`[data-act="${d > 0 ? 'more' : 'less'}"]:not([disabled])`) || el.querySelector('.dough-btn:not([disabled])'))?.focus({ preventScroll: true });
  }

  // 절전 모드 버튼: 평소엔 "절전 모드", 누르면 "5초 뒤 절전 모드로 구워요 · 취소"로 센다
  function drawSaver(now) {
    const btn = el.querySelector('[data-saver]');
    if (!btn) return;
    const st = saver.state(now);
    const text = st.soon ? t('saver.soon', { n: st.sec }) : t('saver.button');
    if (btn.textContent !== text) btn.textContent = text;
    btn.classList.toggle('soon', st.soon);
  }

  function bake() {
    const type = app.data.settings.lastType;
    app.dispatch({ type: 'bake', seed: oven.seedFor(type), label, count: app.data.settings.batch ? doughNow() : 1 });
    oven.used(type);
    label = '';
  }

  async function next() {
    if (leaving) return;
    leaving = true;
    await oven.sendOff();
    leaving = false;
    app.dispatch({ type: 'clear' });
  }

  function pick(type) {
    if (app.data.settings.lastType === type) oven.reroll(type); // 같은 빵을 다시 누르면 새 반죽
    app.dispatch({ type: 'pick', bread: type });
    for (const b of el.querySelectorAll('.pick')) b.setAttribute('aria-checked', String(b.getAttribute('data-type') === type));
    drawDough();
  }

  el.addEventListener('click', (e) => {
    const target = /** @type {Element} */ (e.target);
    const p = target.closest('.pick');
    if (p) return pick(p.getAttribute('data-type'));
    const act = target.closest('[data-act]')?.getAttribute('data-act');
    if (act === 'bake') bake();
    else if (act === 'takeOut') setConfirming(true);
    else if (act === 'keep') setConfirming(false);
    else if (act === 'takeOutNow') { setConfirming(false); app.dispatch({ type: 'takeOut' }); }
    else if (act === 'next') next();
    else if (act === 'saver') { saver.toggle(); drawSaver(Date.now()); }
    else if (act === 'less') changeDough(-1);
    else if (act === 'more') changeDough(1);
    else if (act === 'clear') app.dispatch({ type: 'clear' });
  });
  el.addEventListener('keydown', (e) => {
    const target = /** @type {HTMLElement} */ (e.target);
    if (e.key === 'Enter' && target.id === 'label') return bake();
    if (e.key === 'Escape' && confirming) return setConfirming(false);
    // 화살표로 빵 고르기
    const p = target.closest('.pick');
    if (p && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      const i = BREAD_TYPES.indexOf(p.getAttribute('data-type'));
      const n = BREAD_TYPES.length;
      const nxt = BREAD_TYPES[(i + (e.key === 'ArrowRight' ? 1 : n - 1)) % n];
      pick(nxt);
      /** @type {HTMLElement|null} */ (el.querySelector(`.pick[data-type="${nxt}"]`))?.focus();
    }
  });
  el.addEventListener('input', (e) => {
    const target = /** @type {HTMLInputElement} */ (e.target);
    if (target.id === 'label') label = target.value;
  });
  // 평소엔 "무엇을 굽나요?", 적으려는 순간 예시로 바뀐다
  el.addEventListener('focusin', (e) => {
    const target = /** @type {HTMLInputElement} */ (e.target);
    if (target.id === 'label') target.placeholder = t('idle.example');
  });
  el.addEventListener('focusout', (e) => {
    const target = /** @type {HTMLInputElement} */ (e.target);
    if (target.id === 'label') target.placeholder = t('idle.placeholder');
  });

  // 빵 목록은 화면에 다 안 들어갈 때만 옆으로 스크롤한다. 다 들어가면 옆으로 밀어도 화면이 넘어가게
  // (스크롤 상자 위에서 시작한 가로 밀기는 브라우저가 가져가 버린다)
  function fitPicker() {
    const p = el.querySelector('.picker');
    if (p) p.classList.toggle('scrolls', p.scrollWidth > p.clientWidth + 1);
  }
  window.addEventListener('resize', fitPicker);

  return {
    /** 언어, 톤, 설정이 바뀌면 다음 틱에 통째로 다시 그린다 */
    invalidate() { view = null; },

    render(now) {
      const s = app.data.session;
      const v = viewOf(s);
      if (v !== view) {
        if (view === 'baking') setConfirming(false, false);
        view = v;
        el.innerHTML = html();
        doughKey = '';
        fitPicker();
      }
      if (view === 'idle') drawDough();
      const clock = el.querySelector('[data-clock]');
      if (view === 'baking') {
        if (clock) setClock(clock, fmtClock(S.remainingMs(s)));
        drawSaver(now);
        const cap = el.querySelector('[data-caption]');
        const text = stageText(s);
        if (cap && cap.textContent !== text) cap.textContent = text;
      } else if (view === 'cooling' && clock) {
        setClock(clock, fmtClock(Math.max(0, s.coolEndsAt - now)));
      }
    },
  };
}
