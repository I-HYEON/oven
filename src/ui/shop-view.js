// 나만의 베이커리 화면: 계산대 너머 가게. 진열장에는 진열대에서 아직 안 팔린 빵이 놓이고,
// 손님이 한 명씩 들어와 찾는 빵을 말한다. 진열장의 빵을 눌러 건네거나 "지금은 없어요"라고 답한다.
// 오븐이 켜져 있는 동안은 문을 닫는다(손님이 오지 않는다). 가게 화면을 떠나면 손님도 떠난다.

import { shopMarkup, typeOut, sceneView, hasWallMenu, SHOP_VIEW } from '../render/shop.js';
import { nextCustomer, offer, groupCase, isStale, price, TRAY_ORDER } from '../shop/rules.js';
import { soldOf, leftOf } from '../app/reduce.js';
import { unitSeed } from '../bake/batch.js';
import { minutesOf } from '../bake/bread.js';
import * as S from '../bake/session.js';
import { mulberry32 } from '../core/util.js';
import { t, fmtClock } from '../i18n/index.js';
import { setClock } from './clock.js';
import { icons } from './icons.js';
import { createMenuBoard } from './menu-board.js';
import * as sound from '../audio.js';
import { voiceOf, vowelOf, pitchOf, isQuestion } from '../shop/voice.js';

const DAY = 86400000;
const { localDay } = S;
const midnight = (/** @type {string} */ day) => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };

// 결과별 생김새: 덜 꺼낸 빵은 덜 구워진 색으로
const LOOK_P = { golden: 1, uneven: 1, early: 0.8, underbaked: 0.45, collapsed: 0.6, raw: 0.1 };
// 손님이 들어오는 단계 (ms): 창밖을 지나 → 문 유리 너머 → 문을 열고 → 계산대
/** @type {[string, number][]} */
const STEPS = [['street', 2600], ['door', 1500], ['enter', 1600]];

/**
 * @param {HTMLElement} root  가게 화면 자리
 * @param {{ data: import('../types.js').Data, dispatch: Function, subscribe: Function }} app
 * @param {() => any} theme
 * @param {{ toOven: () => void }} nav
 */
export function createShopView(root, app, theme, nav) {
  // 장면은 화면 가득. 안내 문구는 장면 아래쪽(계산대 앞판) 위에 겹친다.
  // 굽는 동안(가게 문 닫힘)에는 장면을 살짝 어둡게 하고, 화면 한가운데 은은한 원형 빛 위에
  // 남은 시간·닫힘 안내·'오븐으로'를 한 덩어리로 띄운다. 그 덩어리 전체가 오븐으로 가는 버튼이다
  root.innerHTML = `
    <div class="shop-scene" data-phase="gone">
      <svg class="shop-svg" viewBox="0 0 ${SHOP_VIEW.w} ${SHOP_VIEW.h}" role="img"></svg>
    </div>
    <button class="icon-btn shop-menu-btn" type="button" hidden>${icons.menuBoard}</button>
    <button class="shop-closed" type="button" hidden>
      <span class="closed-time"></span>
      <span class="closed-msg"></span>
      <span class="closed-hint"></span>
    </button>
    <div class="shop-ui">
      <p class="shop-note" aria-live="polite"></p>
    </div>`;
  const menuBtn = /** @type {HTMLButtonElement} */ (root.querySelector('.shop-menu-btn'));
  const back = /** @type {HTMLButtonElement} */ (root.querySelector('.shop-closed'));
  const backTime = /** @type {HTMLElement} */ (root.querySelector('.closed-time'));
  const scene = /** @type {HTMLElement} */ (root.querySelector('.shop-scene'));
  const svg = /** @type {SVGSVGElement} */ (root.querySelector('.shop-svg'));
  const note = /** @type {HTMLElement} */ (root.querySelector('.shop-note'));
  const rng = mulberry32((Math.random() * 2 ** 31) | 0);

  let visible = false;
  let phase = 'gone';                 // gone | street | door | enter | counter | happy | decline
  /** @type {import('../shop/rules.js').Customer | null} */
  let cust = null;
  let lastId = '';
  let line = '';
  /** @type {{ amount: number, tip: number, tipLabel: string } | null} */
  let gain = null;
  let timer = 0;
  let spoken = Promise.resolve();
  let drawnKey = '';
  let view = sceneView(0, 0);

  // 화면 크기에 맞춰 그릴 범위를 다시 잡는다. 핵심 구도는 상단 바 아래에 온다.
  // 아래 안내·버튼은 진열장 밑 여백(계산대 앞판)에 겹쳐도 되므로, 그보다 높을 때만 장면을 위로 비킨다
  const ui = /** @type {HTMLElement} */ (root.querySelector('.shop-ui'));
  function measure() {
    const r = root.getBoundingClientRect();
    const bar = document.querySelector('.bar')?.getBoundingClientRect().bottom ?? 0;
    menuBtn.style.top = `${Math.max(0, bar - r.top)}px`;
    const bottom = Math.max(12, ui.getBoundingClientRect().height - 46);
    const next = sceneView(r.width, r.height, Math.max(0, bar - r.top), bottom);
    const key = (v) => [v.x, v.y, v.w, v.h].map((n) => n.toFixed(1)).join(' ');
    if (key(next) === key(view)) return;
    view = next;
    svg.setAttribute('viewBox', key(view));
    if (visible) draw();
  }
  new ResizeObserver(measure).observe(root);

  const isOpen = () => !S.isActive(app.data.session);
  const hourNow = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };

  // 진열장: 결말이 없는 빵 전부. 종류별 트레이, 트레이 안에서는 결과별 무더기로 놓인다
  function cases() {
    const today = midnight(localDay(Date.now()));
    // 한 판에 여러 개 구웠으면 남은 개수만큼 따로 놓는다 (같은 판 = 같은 id, 모양은 시드로 조금씩 다르게)
    return app.data.bakes
      .filter((b) => !b.fate && b.result !== 'raw')
      .flatMap((b) => {
        const ageDays = Math.max(0, Math.round((today - midnight(b.day)) / DAY)), sold = soldOf(b);
        return Array.from({ length: leftOf(b) }, (_, i) => ({ ...b, ageDays, seed: unitSeed(b.seed, sold + i) }));
      });
  }

  // 메뉴판 값: 지금 설정한 시간만큼 잘 구웠을 때
  const listPrice = (type) => price({ id: '', type, result: 'golden', bakedMs: minutesOf(app.data.settings, type) * 6e4, ageDays: 0 });
  const menuBoard = createMenuBoard(theme, () => TRAY_ORDER.map((type) => ({ name: t(`bread.${type}`), price: listPrice(type) })));
  menuBtn.addEventListener('click', () => menuBoard.open());

  const say = (c, n = 1) => {
    const k = c.regular || c.animal ? c.id : `p${c.id.split('-')[1]}`;
    return {
      ask: t(`say.${k}.ask`), thanks: t(`say.${k}.thanks`, { n }), none: t(`say.${k}.none`),
      no: (reason) => { const own = `say.${k}.no.${reason}`, s = t(own); return s === own ? t(`say.no.${reason}`) : s; },
    };
  };

  function draw() {
    const open = isOpen(), list = cases();
    const talking = ['counter', 'happy', 'decline'].includes(phase);
    svg.innerHTML = shopMarkup(theme(), 'sp', {
      hour: hourNow(), open,
      trays: groupCase(list).map((tr) => ({
        type: tr.type, name: t(`bread.${tr.type}`), price: listPrice(tr.type),
        piles: tr.piles.map((p) => ({
          key: p.key, type: p.type, stale: p.stale, n: p.ids.length,
          label: `${t(`bread.${p.type}`)} · ${p.stale ? t('shop.stale') : t(`result.${p.result}`)} ×${p.ids.length} · ${price(p.items[0])}`,
          breads: p.items.map((b) => ({ type: b.type, seed: b.seed, p: LOOK_P[b.result] ?? 1, collapsed: b.result === 'collapsed' })),
        })),
      })),
      who: cust?.look, line: talking ? line : '', till: app.data.till || 0, gain,
      noLabel: phase === 'counter' ? t('shop.none') : '',
      view,
    });
    gain = null;
    scene.dataset.phase = open ? phase : 'closed';
    menuBtn.hidden = !open || hasWallMenu(view); // 벽에 걸려 있거나 가게 문을 닫았으면 버튼은 필요 없다
    menuBtn.setAttribute('aria-label', t('shop.menu'));
    svg.setAttribute('aria-label', t('a11y.shop', { n: (app.data.till || 0).toLocaleString() }));
    // 계산대에 손님이 있을 때만 빵과 답을 고를 수 있다 (키보드로도)
    const pickable = phase === 'counter';
    svg.querySelectorAll('.case-pile, .say-no').forEach((el) => el.setAttribute('tabindex', pickable ? '0' : '-1'));
    if (talking) spoken = typeOut(svg, phase === 'counter' ? 850 : 200, cust ? speaker(cust) : undefined);
    back.querySelector('.closed-msg').textContent = t('shop.closed');
    back.querySelector('.closed-hint').textContent = t('shop.toOven');
    const noteText = !open || list.length ? '' : t('shop.empty');
    const relayout = note.textContent !== noteText;
    note.textContent = noteText;
    drawnKey = idleKey();
    if (relayout) measure(); // 안내가 생기거나 사라지면 장면 자리를 다시
  }
  // 손님이 없을 때 다시 그릴 이유: 톤·언어·진열장·매출·영업 여부·시각(10분 단위)
  const idleKey = () => `${theme().id}|${t('shop.none')}|${isOpen()}|${app.data.bakes.length}|${cases().map((b) => b.id).join()}|${app.data.till}|${Math.floor(hourNow() * 6)}|${TRAY_ORDER.map(listPrice).join()}`;

  // 손님 목소리: 글자가 찍힐 때마다 짧게 웅얼거린다. 효과음을 끈 사람에게는 나지 않는다.
  // 손님마다 정해진 간격보다 촘촘하게는 내지 않는다 (긴 대사에서 따다닥 거슬리지 않게, 할아버지는 느릿하게)
  function speaker(/** @type {import('../shop/rules.js').Customer} */ who) {
    const v = voiceOf(who);
    let last = 0;
    return (/** @type {string} */ ch, /** @type {number} */ progress, /** @type {string} */ text) => {
      if (!app.data.settings.sound.effects || !visible) return;
      const vowel = vowelOf(ch);
      const now = performance.now();
      if (!vowel || now - last < v.gap) return;
      last = now;
      sound.babble({ kind: v.kind, vowel, freq: pitchOf(ch, v, progress, isQuestion(text)), len: v.len, wobble: v.wobble, bright: v.bright });
    };
  }

  const later = (ms, fn) => { clearTimeout(timer); timer = window.setTimeout(fn, ms); };

  function comeIn() {
    if (!visible || !isOpen() || !cases().length) { phase = 'gone'; cust = null; draw(); return; }
    cust = nextCustomer(hourNow(), cases(), rng, lastId);
    lastId = cust.id;
    // 여러 개 사 가는 손님은 찾는 말 뒤에 "세 개 주세요." 한 마디 (말풍선이 하나 더 뜬다). 동물은 말 대신 다 가져간다
    line = say(cust).ask + (!cust.animal && (cust.n || 1) > 1 ? ' ' + t(`say.many.${cust.n}`) : '');
    let i = 0;
    const step = () => {
      if (i < STEPS.length) {
        const [p, ms] = STEPS[i++]; phase = p; draw(); later(ms, step);
        if (p === 'enter' && app.data.settings.sound.effects) sound.doorBell();
      }
      else { phase = 'counter'; draw(); }
    };
    step();
  }

  // 할 말을 다 하고 잠시 뒤 나간다. 그다음 손님은 조금 뒤에
  function leave() {
    const mine = spoken;
    mine.then(() => {
      if (spoken !== mine || !visible) return;
      later(1400, () => { phase = 'gone'; cust = null; draw(); later(2200, comeIn); });
    });
  }

  // 무더기를 건네면 가장 오래된 빵부터, 손님이 찾는 개수만큼 (무더기에 그만큼 없으면 있는 만큼) 나간다
  function hand(key) {
    if (phase !== 'counter' || !cust) return;
    const pile = groupCase(cases()).flatMap((tr) => tr.piles).find((p) => p.key === key);
    const b = pile?.items[0];
    if (!b) return;
    const res = offer(cust, b);
    if (res.sold) {
      // 동물 손님은 묵은 빵을 트레이 상관없이 전부, 다른 손님은 이 무더기에서 찾는 개수만큼
      const take = cust.want.all ? cases().filter(isStale) : pile.items.slice(0, Math.max(1, cust.n || 1));
      // 같은 판에서 나간 빵은 한 번에 기록한다
      /** @type {Map<string, { n: number, amount: number }>} */
      const byBake = new Map();
      let tip = 0;
      for (const it of take) {
        const r = offer(cust, it), cur = byBake.get(it.id) || { n: 0, amount: 0 };
        byBake.set(it.id, { n: cur.n + 1, amount: cur.amount + (r.sold ? r.amount : 0) });
        if (r.sold) tip += r.tip;
      }
      gain = { amount: [...byBake.values()].reduce((s, v) => s + v.amount, 0), tip, tipLabel: t('shop.tip', { n: tip }) };
      line = say(cust, take.length).thanks;
      phase = 'happy';
      for (const [id, v] of byBake) app.dispatch({ type: 'sell', id, to: cust.regular || cust.animal ? cust.id : 'passer', amount: v.amount, n: v.n });
    } else {
      line = say(cust).no(/** @type {{ reason: string }} */ (res).reason);
      phase = 'decline';
    }
    draw();
    leave();
  }

  function sayNone() {
    if (phase !== 'counter' || !cust) return;
    line = say(cust).none;
    phase = 'decline';
    draw();
    leave();
  }

  function act(target) {
    if (target.closest('.say-no')) sayNone();
    else {
      const g = target.closest('.case-pile');
      if (g) hand(g.getAttribute('data-key'));
    }
  }
  svg.addEventListener('click', (e) => act(/** @type {Element} */ (e.target)));
  svg.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    act(/** @type {Element} */ (e.target));
  });
  back.addEventListener('click', () => nav.toOven());

  // 판 빵·새로 구운 빵이 생기면 진열장을 다시 (손님이 말하는 중에는 그 장면을 지킨다)
  app.subscribe((next, prev) => {
    if (!visible || next.bakes === prev.bakes) return;
    if (phase === 'gone') draw();
  });

  return {
    /** 가게 화면으로 들어왔다 */
    show() {
      visible = true;
      measure();
      phase = 'gone'; cust = null;
      draw();
      later(1200, comeIn);
    },
    /** 오븐에서 밀기 시작했다: 끌려오는 동안 보이게 빈 가게를 미리 그린다 (손님은 들어와야 온다) */
    prepare() {
      if (visible) return;
      measure();
      phase = 'gone'; cust = null;
      draw();
    },
    /** 가게 화면을 떠났다: 손님도 나간다 */
    hide() {
      visible = false;
      clearTimeout(timer);
      phase = 'gone'; cust = null;
    },
    /** 톤·언어가 바뀌었다 */
    rebuild() { drawnKey = ''; if (visible) draw(); },
    /** 매 틱: 오븐 남은 시간, 문 열고 닫기, 하늘 */
    render() {
      if (!visible) return;
      const s = app.data.session;
      const active = S.isActive(s);
      if (back.hidden === active) back.hidden = !active;
      if (active) setClock(backTime, fmtClock(S.remainingMs(s)));
      if (phase === 'gone' && idleKey() !== drawnKey) {
        draw();
        if (isOpen() && cases().length) later(1600, comeIn);
      }
    },
  };
}

