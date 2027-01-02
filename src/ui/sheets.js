// 아래에서 올라오는 시트: 진열대, 설정.

import { t, LANGS, fmtDuration, fmtDay, fmtTime, fmtSpan } from '../i18n/index.js';
import { icons } from './icons.js';
import { shelfRows, emptyShelf, bakeIcon, bakeTray, esc } from './art.js';
import { BREAD_TYPES, minutesOf, coolOf, defaultOf } from '../bake/bread.js';
import { localDay } from '../bake/session.js';
import { exportBackup, parseBackup } from '../store.js';
import { COOLING, soldOf } from '../app/reduce.js';
import { installState, promptInstall } from '../pwa.js';
import { currentInApp, shareApp } from './inapp.js';

/**
 * 시트가 쓰는 앱 기능 (main.js의 sheetCtx). 상태는 set/importData/eraseAll로만 바꾼다.
 * @typedef {object} SheetCtx
 * @property {import('../types.js').Data} data
 * @property {{ lang: string }} env
 * @property {() => any} theme
 * @property {(msg: string, ms?: number, action?: { label: string, run: () => void }) => void} toast
 * @property {(path: string, value: unknown) => void} set
 * @property {(action: import('../types.js').Action) => void} dispatch
 * @property {(data: import('../types.js').Data) => void} importData
 * @property {() => void} eraseAll
 * @property {() => void} replayGuide  사용법(온보딩·코치마크) 다시 보기
 * @property {() => void} openInApp  앱 안 브라우저 안내 다시 열기
 */

let current = null;

function openSheet({ id, title, render, bind }) {
  if (current) current.close(true);
  const lastFocus = /** @type {HTMLElement|null} */ (document.activeElement);
  const root = document.createElement('div');
  root.className = 'sheet-root';
  root.innerHTML = `
    <div class="scrim" data-close></div>
    <section class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title-${id}">
      <div class="grabber" aria-hidden="true"></div>
      <header class="sheet-head">
        <h2 id="sheet-title-${id}"></h2>
        <button class="icon-btn" type="button" data-close>${icons.close}</button>
      </header>
      <div class="sheet-body"></div>
    </section>`;
  document.body.appendChild(root);
  const body = root.querySelector('.sheet-body');
  const titleEl = root.querySelector('h2');
  const closeBtn = /** @type {HTMLElement} */ (root.querySelector('.sheet-head [data-close]'));

  const sheet = {
    id,
    refresh() {
      titleEl.textContent = title();
      closeBtn.setAttribute('aria-label', t('close'));
      const y = body.scrollTop;
      body.innerHTML = render();
      body.scrollTop = y;
    },
    close(instant) {
      if (current === sheet) current = null;
      document.removeEventListener('keydown', onKey);
      root.classList.remove('open');
      root.style.pointerEvents = 'none'; // 닫히는 동안 뒤의 화면을 바로 누를 수 있게
      const done = () => root.remove();
      if (instant) done(); else setTimeout(done, 380);
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    },
  };
  const onKey = (e) => { if (e.key === 'Escape') sheet.close(); };
  document.addEventListener('keydown', onKey);
  root.addEventListener('click', (e) => { if (/** @type {HTMLElement} */ (e.target).closest('[data-close]')) sheet.close(); });
  bind(root, sheet);
  sheet.refresh();
  current = sheet;
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('open')));
  setTimeout(() => closeBtn.focus({ preventScroll: true }), 50);
  return sheet;
}

export function refreshSheet() { if (current) current.refresh(); }

// ---------- 진열대 ----------

function shiftDay(day, delta) {
  const [y, m, d] = day.split('-').map(Number);
  return localDay(new Date(y, m - 1, d + delta).getTime());
}

// 진열대 목록에서 구운 시간: 끝까지 구웠으면 "25분", 일찍 끝났으면 "8분 / 25분"
function bakedTime(b) {
  const full = b.result === 'golden' || b.result === 'uneven';
  return full ? fmtDuration(b.bakedMs) : t('dur.of', { a: fmtDuration(b.bakedMs), b: fmtDuration(b.plannedMs) });
}

const SWIPE_OPEN = 112; // 밀어서 드러나는 "버리기"·"기록 지우기" 폭 (영어 "Delete record"까지 들어가게)
const SWIPE_FIRE = 48;  // 이만큼 밀고 놓으면 열린 채로 남는다
const ARM_MS = 3000;    // 휴지통을 한 번 누른 뒤 "버리기"로 남아 있는 시간
// 휴지통을 숨기는 화면 (터치 기기·좁은 화면). app.css의 미디어 쿼리와 같다
const NO_TRASH = matchMedia('(hover: none), (pointer: coarse), (max-width: 520px)');

/** @param {SheetCtx} app */
export function openShelf(app) {
  let day = localDay(Date.now());
  const today = () => localDay(Date.now());
  const breadName = (b) => t('bread.' + b.type);
  // 여러 개 구운 판은 "크루아상 ×4"
  const many = (b) => ((b.count || 1) > 1 ? ` ×${b.count}` : '');
  const title = (b) => (b.label || breadName(b)) + many(b);
  // 팔린 표시: 다 팔렸으면 "판매됨", 일부만 팔렸으면 "2개 판매"
  const soldText = (b) => (b.fate === 'sold' ? t('card.soldShort') : soldOf(b) ? t('card.soldSome', { n: soldOf(b) }) : '');
  // 하나라도 팔린 판은 "버리기" 대신 "기록 지우기"라고 부른다 (이미 손님이 사 간 빵이라). 하는 일은 같다
  const words = (b) => (b && (b.fate === 'sold' || soldOf(b) > 0)
    ? { act: t('shelf.erase'), confirm: t('shelf.eraseConfirm'), done: t('shelf.erased') }
    : { act: t('shelf.discard'), confirm: t('shelf.discardConfirm'), done: t('shelf.discarded') });
  const wordsOf = (id) => words(app.data.bakes.find((b) => b.id === id));
  /** 지금 열어 둔 빵 카드 (없으면 목록) */
  let detail = null;
  let cardArmed = 0; // 카드의 "버리기"를 한 번 누른 상태 (타이머 id)
  const current = () => (detail && app.data.bakes.find((b) => b.id === detail && b.fate !== 'discarded')) || null;

  // 카드 가운데의 집중 기록 한 줄
  function focusLine(b) {
    if (b.doorOpens) return t('card.away', { n: b.doorOpens, time: fmtDuration(b.awayMs) });
    if (b.awayMs < 1000) return t('card.focusAll');
    return t('card.awayShort', { time: fmtDuration(b.awayMs) });
  }

  function renderCard(b) {
    const end = b.endedAt || b.startedAt + b.bakedMs;
    const calm = !b.doorOpens && b.awayMs < 1000;
    return `
      <div class="bake-card">
        <button class="back-link" type="button" data-back>${icons.prev}<span>${t('shelf.title')}</span></button>
        <div class="card-tray">${bakeTray(app.theme(), b)}</div>
        <p class="card-focus${calm ? ' calm' : ''}">${focusLine(b)}</p>
        <dl class="card-facts">
          <div><dt>${t('card.when')}</dt><dd>${fmtSpan(b.startedAt, end)}</dd></div>
          <div><dt>${t('card.length')}</dt><dd>${bakedTime(b)}</dd></div>
          <div><dt>${t('card.result')}</dt><dd>${t('result.' + b.result)}${soldText(b) ? ` · <span class="sold-tag">${soldText(b)}</span>` : ''}</dd></div>
        </dl>
        <button class="card-discard${cardArmed ? ' armed' : ''}" type="button" data-card-discard>${cardArmed ? words(b).confirm : words(b).act}</button>
      </div>`;
  }

  // 팔린 빵의 기록을 지워도 번 돈(금고)은 그대로다. 되돌리면 팔린 표시까지 원래대로 돌아온다
  function discard(id, bySwipe) {
    const fate = app.data.bakes.find((b) => b.id === id)?.fate ?? null, { done } = wordsOf(id);
    app.dispatch({ type: 'fate', id, fate: 'discarded' });
    if (bySwipe && !app.data.flags.swipeLearned) app.dispatch({ type: 'flag', name: 'swipeLearned' });
    app.toast(done, 5000, {
      label: t('shelf.undo'),
      run: () => app.dispatch({ type: 'fate', id, fate }),
    });
  }

  return openSheet({
    id: 'shelf',
    title: () => { const b = current(); return b ? title(b) : t('shelf.title'); },
    render() {
      const card = current();
      if (card) return renderCard(card);
      detail = null;
      const bakes = app.data.bakes
        .filter((b) => b.day === day && b.fate !== 'discarded')
        .sort((a, b) => a.startedAt - b.startedAt);
      const total = bakes.reduce((s, b) => s + b.bakedMs, 0);
      const isToday = day === today();
      const first = app.data.bakes.reduce((m, b) => (b.day < m ? b.day : m), today());
      const label = (b) => `${title(b)} · ${t('result.' + b.result)}`;
      return `
        <div class="day-nav">
          <button class="icon-btn" type="button" data-day="-1" aria-label="${t('shelf.prev')}" ${day <= first ? 'disabled' : ''}>${icons.prev}</button>
          <div class="day"><strong>${isToday ? t('shelf.today') : fmtDay(day)}</strong>${isToday ? `<span>${fmtDay(day)}</span>` : ''}</div>
          <button class="icon-btn" type="button" data-day="1" aria-label="${t('shelf.next')}" ${isToday ? 'disabled' : ''}>${icons.next}</button>
        </div>
        ${bakes.length ? `
          <p class="total">${t('shelf.total', { time: fmtDuration(total) })}</p>
          <div class="shelf-rows">${shelfRows(app.theme(), bakes, label)}</div>
          <ul class="bake-list">
            ${bakes.slice().reverse().map((b) => `
              <li class="bake" data-id="${b.id}" tabindex="0"
                  aria-label="${esc(title(b))}, ${fmtTime(b.startedAt)}, ${bakedTime(b)}, ${t('result.' + b.result)}${soldText(b) ? `, ${soldText(b)}` : ''}">
                <button class="swipe-action" type="button" data-discard tabindex="-1">${words(b).act}</button>
                <div class="bake-row">
                  <span class="bake-art">${bakeIcon(app.theme(), b)}</span>
                  <span class="bake-main">
                    <span class="what">${esc(title(b))}</span>
                    <span class="meta">${fmtTime(b.startedAt)} · ${t('result.' + b.result)}${soldText(b) ? ` · <span class="sold-tag">${b.fate === 'sold' ? t('card.sale') : soldText(b)}</span>` : ''}</span>
                  </span>
                  <span class="dur">${bakedTime(b)}</span>
                  <button class="trash" type="button" data-discard aria-label="${words(b).act}">${icons.trash}</button>
                </div>
              </li>`).join('')}
          </ul>` : `
          <div class="shelf-rows empty-shelf">${emptyShelf(app.theme())}</div>
          <p class="empty">${isToday ? t('shelf.empty') : t('shelf.emptyPast')}</p>`}`;
    },
    bind(root, sheet) {
      const body = /** @type {HTMLElement} */ (root.querySelector('.sheet-body'));
      // 목록 ↔ 카드: 같은 시트 안에서 옆으로 넘어간다
      // 키보드로 왔을 때만 포커스를 옮긴다 (마우스·터치에는 포커스 테두리가 보이지 않게)
      function openCard(id, byKey = false) {
        detail = id;
        clearTimeout(cardArmed); cardArmed = 0;
        sheet.refresh();
        body.scrollTop = 0;
        body.firstElementChild?.classList.add('enter-right');
        if (byKey) /** @type {HTMLElement|null} */ (root.querySelector('[data-back]'))?.focus({ preventScroll: true });
      }
      function backToList(byKey = false) {
        const id = detail;
        detail = null;
        clearTimeout(cardArmed); cardArmed = 0;
        sheet.refresh();
        for (const el of body.children) el.classList.add('enter-left');
        const li = /** @type {HTMLElement|null} */ (root.querySelector(`.bake[data-id="${id}"]`));
        if (byKey) li?.focus({ preventScroll: true });
        li?.scrollIntoView({ block: 'nearest' });
      }
      let justDragged = false;

      const closeAll = (except) => {
        for (const li of root.querySelectorAll('.bake.open')) if (li !== except) slide(li, 0, true);
      };
      // 줄을 x만큼 민 모양으로. 뒤의 "버리기"는 민 만큼만 드러난다
      function slide(li, x, animate) {
        const row = li.querySelector('.bake-row');
        const act = li.querySelector('.swipe-action');
        li.classList.toggle('animate', !!animate);
        row.style.transform = x ? `translateX(${x}px)` : '';
        act.style.width = `${Math.max(0, -x)}px`;
        li.classList.toggle('open', x <= -SWIPE_OPEN);
        li.classList.toggle('swiping', x < 0);
      }

      // 데스크탑: 휴지통을 한 번 누르면 그 자리에서 "버리기"로 펼쳐지고, 한 번 더 눌러야 버린다
      let armTimer = 0;
      const disarm = () => {
        clearTimeout(armTimer);
        for (const li of root.querySelectorAll('.bake.arming')) {
          li.classList.remove('arming');
          const tr = li.querySelector('.trash');
          tr.innerHTML = icons.trash;
          tr.setAttribute('aria-label', wordsOf(li.dataset.id).act);
        }
      };
      const arm = (li) => {
        disarm();
        li.classList.add('arming');
        const tr = li.querySelector('.trash');
        const w = wordsOf(li.dataset.id);
        tr.textContent = w.act;
        tr.setAttribute('aria-label', w.confirm);
        armTimer = window.setTimeout(disarm, ARM_MS);
      };

      root.addEventListener('click', (e) => {
        const target = /** @type {HTMLElement} */ (e.target);
        if (target.closest('[data-back]')) { backToList(e.detail === 0); return; }
        // 카드의 버리기: 한 번 누르면 확인 문구로 바뀌고, 한 번 더 눌러야 버린다
        if (target.closest('[data-card-discard]')) {
          if (!cardArmed) {
            cardArmed = window.setTimeout(() => { cardArmed = 0; sheet.refresh(); }, ARM_MS);
            sheet.refresh();
            if (e.detail === 0) /** @type {HTMLElement|null} */ (root.querySelector('[data-card-discard]'))?.focus({ preventScroll: true });
            return;
          }
          clearTimeout(cardArmed); cardArmed = 0;
          const id = detail;
          detail = null;
          discard(id, false);
          sheet.refresh();
          return;
        }
        const shelfBread = target.closest('[data-open]');
        if (shelfBread) { openCard(shelfBread.getAttribute('data-open')); return; }
        const d = /** @type {HTMLElement|null} */ (target.closest('[data-discard]'));
        const li = /** @type {HTMLElement|null} */ (d?.closest('.bake'));
        if (!d || !li?.classList.contains('arming')) disarm();
        if (d) {
          if (d.classList.contains('trash') && !li.classList.contains('arming')) { arm(li); return; }
          disarm();
          discard(li.dataset.id, d.classList.contains('swipe-action'));
          return;
        }
        const open = target.closest('.bake.open');
        if (open) { slide(open, 0, true); return; }
        const wasOpen = !!root.querySelector('.bake.open');
        closeAll(null);
        // 줄을 누르면 카드 (막 밀었던 손가락이나, 열린 줄을 닫는 탭은 제외)
        const row = /** @type {HTMLElement|null} */ (target.closest('.bake'));
        if (row && !justDragged && !wasOpen) { openCard(row.dataset.id); return; }
        const b = /** @type {HTMLButtonElement|null} */ (target.closest('[data-day]'));
        if (!b || b.disabled) return;
        day = shiftDay(day, Number(b.dataset.day));
        sheet.refresh();
      });

      // 키보드: 줄에 포커스를 두고 Delete
      root.addEventListener('keydown', (e) => {
        const li = /** @type {HTMLElement|null} */ (/** @type {HTMLElement} */ (e.target).closest?.('.bake'));
        if (detail && e.key === 'Escape') {
          e.stopPropagation();
          backToList(true);
          return;
        }
        if (li && e.target === li && e.key === 'Enter') {
          e.preventDefault();
          openCard(li.dataset.id, true);
          return;
        }
        if (li && e.target === li && (e.key === 'Delete' || e.key === 'Backspace')) {
          e.preventDefault();
          if (li.classList.contains('arming')) { disarm(); discard(li.dataset.id, false); }
          else arm(li);
        } else if (e.key === 'Escape' && root.querySelector('.bake.arming')) {
          e.stopPropagation();
          disarm();
        }
      });

      // 손가락으로 왼쪽으로 밀기 (마우스는 휴지통 아이콘을 쓴다)
      let drag = null;
      root.addEventListener('pointerdown', (e) => {
        // 휴지통이 있는 화면에서는 마우스로 밀지 않는다 (휴지통을 숨기는 조건은 app.css와 같다)
        if (e.pointerType === 'mouse' && !NO_TRASH.matches) return;
        const li = /** @type {HTMLElement} */ (e.target).closest('.bake');
        if (!li || /** @type {HTMLElement} */ (e.target).closest('[data-discard]')) return;
        closeAll(li);
        const base = li.classList.contains('open') ? -SWIPE_OPEN : 0;
        drag = { li, id: e.pointerId, x0: e.clientX, y0: e.clientY, base, x: base, dir: null };
      });
      root.addEventListener('pointermove', (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
        if (!drag.dir) {
          if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
            drag.dir = 'x';
            try { drag.li.setPointerCapture(e.pointerId); } catch {} // 줄 밖으로 손가락이 나가도 계속 따라간다
          } else if (Math.abs(dy) > 8) { drag = null; return; }
          else return;
        }
        // 끝을 넘으면 저항감 있게
        let x = drag.base + dx;
        if (x > 0) x = 0;
        if (x < -SWIPE_OPEN) x = -SWIPE_OPEN + (x + SWIPE_OPEN) * 0.25;
        drag.x = x;
        slide(drag.li, x, false);
      });
      const end = () => {
        if (!drag) return;
        if (drag.dir === 'x') {
          slide(drag.li, drag.x < -SWIPE_FIRE ? -SWIPE_OPEN : 0, true);
          justDragged = true;
          setTimeout(() => { justDragged = false; }, 80);
        }
        drag = null;
      };
      root.addEventListener('pointerup', end);
      root.addEventListener('pointercancel', end);
    },
  });
}

// ---------- 설정 ----------

const seg = (name, options, value) => `
  <div class="seg" role="group">
    ${options.map(([v, label]) => `<button type="button" data-seg="${name}" data-v="${v}" aria-pressed="${v === value}">${label}</button>`).join('')}
  </div>`;

const sw = (name, on, label) =>
  `<input class="switch" type="checkbox" role="switch" data-sw="${name}" ${on ? 'checked' : ''} aria-label="${esc(label)}">`;

const stepper = (name, type, value, unit) => `
  <div class="stepper">
    <button type="button" data-step="${name}" data-type="${type}" data-d="-1" aria-label="${t('a11y.less')}">${icons.minus}</button>
    <output>${t('unit.min', { n: value })}</output>
    <button type="button" data-step="${name}" data-type="${type}" data-d="1" aria-label="${t('a11y.more')}">${icons.plus}</button>
  </div>`;

const STEP = {
  minutes: { by: 5, min: 5, max: 180 },
  coolMinutes: { by: 1, min: 0, max: 30 },
};
// 홈 화면에 추가: 이미 앱으로 열었으면 숨긴다. iOS는 공유 메뉴로 추가하는 순서를 펼쳐 보인다
function installGroup(open) {
  const kind = installState();
  if (kind === 'installed') return '';
  const prompt = kind === 'prompt';
  const steps = kind === 'ios'
    ? [t('s.install.ios1', { icon: icons.share }), t('s.install.ios2', { icon: icons.addBox }), t('s.install.ios3')]
    : [t('s.install.manual')];
  return `
        <h3 class="group-title">${t('s.install')}</h3>
        <div class="group">
          <button class="row row-btn${prompt ? '' : ' disclose'}" type="button" data-act="install"${prompt ? '' : ` aria-expanded="${open}"`}>
            <span>${t('s.install.row')}</span>${prompt ? '' : `<span class="value">${icons.chevron}</span>`}
          </button>
          ${open && !prompt ? `<ol class="choices install-steps">${steps.map((x) => `<li>${x}</li>`).join('')}</ol>` : ''}
        </div>
        <p class="note">${t('s.install.d')}</p>`;
}

// 바꾼 시간이 하나라도 있으면 안내 문구 끝에 "기본 시간으로 되돌리기"
const resetLink = (/** @type {'minutes'|'coolMinutes'} */ name, s) => Object.keys(s[name] || {}).length
  ? ` <button type="button" class="note-link" data-reset="${name}">${t('s.times.reset')}</button>` : '';

/** @param {SheetCtx} app */
export function openSettings(app) {
  let langOpen = false; // 언어 목록 펼침
  let howOpen = false;  // 홈 화면에 추가: 방법 안내 펼침
  const inApp = currentInApp();  // 앱 안 브라우저: 홈 화면 추가 대신 바깥 브라우저 안내
  return openSheet({
    id: 'settings',
    title: () => t('settings.title'),
    render() {
      const s = app.data.settings;
      return `
        <h3 class="group-title">${t('s.look')}</h3>
        <div class="group">
          <div class="row"><span>${t('s.theme')}</span>${seg('theme', [['line', t('theme.line')], ['modern', t('theme.modern')]], s.theme)}</div>
          <button class="row row-btn disclose" type="button" data-act="lang" aria-expanded="${langOpen}">
            <span>${t('s.language')}</span>
            <span class="value">${LANGS.find(([v]) => v === s.lang)?.[1] || ''}${icons.chevron}</span>
          </button>
          ${langOpen ? `<div class="choices" role="radiogroup" aria-label="${t('s.language')}">
            ${LANGS.map(([v, name]) => `
              <button class="row row-btn choice" type="button" role="radio" data-lang="${v}" lang="${v}" aria-checked="${v === s.lang}">
                <span>${name}</span>${v === s.lang ? icons.check : ''}
              </button>`).join('')}
          </div>` : ''}
        </div>

        <h3 class="group-title">${t('s.times')}</h3>
        <div class="group">
          ${BREAD_TYPES.map((k) => `<div class="row"><span>${t('bread.' + k)}</span>${stepper('minutes', k, minutesOf(s, k))}</div>`).join('')}
        </div>
        <p class="note">${t('s.times.d')}${resetLink('minutes', s)}</p>

        ${COOLING ? `<h3 class="group-title">${t('s.cool')}</h3>
        <div class="group">
          ${BREAD_TYPES.map((k) => `<div class="row"><span>${t('bread.' + k)}</span>${stepper('coolMinutes', k, coolOf(s, k))}</div>`).join('')}
        </div>
        <p class="note">${t('s.cool.d')}${resetLink('coolMinutes', s)}</p>` : ''}

        <h3 class="group-title">${t('s.door')}</h3>
        <div class="group">
          <div class="row">${seg('door', [['gentle', t('door.gentle')], ['normal', t('door.normal')], ['strict', t('door.strict')]], s.door).replace('class="seg"', 'class="seg wide"')}</div>
        </div>
        <p class="note">${t('door.' + s.door + '.d')}</p>

        <h3 class="group-title">${t('s.bakery')}</h3>
        <div class="group">
          <label class="row"><span>${t('s.batch')}</span>${sw('batch', s.batch, t('s.batch'))}</label>
        </div>
        <p class="note">${t('s.batch.d')}</p>

        <h3 class="group-title">${t('s.sound')}</h3>
        <div class="group">
          <label class="row"><span>${t('s.effects')}</span>${sw('effects', s.sound.effects, t('s.effects'))}</label>
          <label class="row"><span>${t('s.ambience')}</span>${sw('ambience', s.sound.ambience, t('s.ambience'))}</label>
        </div>

${inApp ? `
        <h3 class="group-title">${t('inapp.row')}</h3>
        <div class="group">
          <button class="row row-btn" type="button" data-act="inapp">${t('inapp.row')}</button>
        </div>
        <p class="note">${t('inapp.note', { app: inApp.name })}</p>` : installGroup(howOpen)}

        <h3 class="group-title">${t('s.help')}</h3>
        <div class="group">
          <button class="row row-btn" type="button" data-act="guide">${t('s.replay')}</button>
          <button class="row row-btn" type="button" data-act="share">${t('s.share')}</button>
        </div>

        <h3 class="group-title">${t('s.data')}</h3>
        <div class="group">
          <button class="row row-btn" type="button" data-act="export">${t('s.export')}</button>
          <button class="row row-btn" type="button" data-act="import">${t('s.import')}</button>
          <button class="row row-btn danger" type="button" data-act="erase">${t('s.erase')}</button>
        </div>
        <input type="file" accept="application/json,.json" hidden data-file>
        <p class="note foot">${t('s.local')}</p>`;
    },
    bind(root, sheet) {
      root.addEventListener('click', async (e) => {
        const segBtn = e.target.closest('[data-seg]');
        if (segBtn) {
          const { seg: name, v } = segBtn.dataset;
          app.set(name, v);
          sheet.refresh();
          return;
        }
        const st = e.target.closest('[data-step]');
        if (st) {
          const { step: name, type, d } = st.dataset;
          const cfg = STEP[name], s = app.data.settings;
          const cur = name === 'minutes' ? minutesOf(s, type) : coolOf(s, type);
          const next = Math.min(cfg.max, Math.max(cfg.min, cur + cfg.by * Number(d)));
          // 기본값과 같아지면 바꾼 값에서 빼서 다시 기본값을 따르게 한다
          const { [type]: _, ...rest } = s[name] || {};
          app.set(name, next === defaultOf(name, type) ? rest : { ...rest, [type]: next });
          sheet.refresh();
          return;
        }
        const reset = e.target.closest('[data-reset]');
        if (reset) {
          const name = reset.dataset.reset, prev = app.data.settings[name];
          app.set(name, {});
          sheet.refresh();
          app.toast(t('s.times.resetDone'), 5000, {
            label: t('shelf.undo'),
            run: () => { app.set(name, prev); sheet.refresh(); },
          });
          return;
        }
        const langBtn = e.target.closest('[data-lang]');
        if (langBtn) {
          langOpen = false;
          app.set('lang', langBtn.dataset.lang);
          sheet.refresh();
          root.querySelector('[data-act="lang"]')?.focus({ preventScroll: true });
          return;
        }
        const act = e.target.closest('[data-act]')?.dataset.act;
        if (act === 'install') {
          // 크롬 등은 설치 창을 바로, iOS·그 밖은 방법 안내를 펼친다
          if (installState() === 'prompt') { if (await promptInstall()) app.toast(t('s.install.done')); }
          else howOpen = !howOpen;
          sheet.refresh();
          root.querySelector('[data-act="install"]')?.focus({ preventScroll: true });
          return;
        }
        if (act === 'lang') {
          langOpen = !langOpen;
          sheet.refresh();
          root.querySelector(langOpen ? '.choice[aria-checked="true"]' : '[data-act="lang"]')?.focus({ preventScroll: true });
          return;
        }
        if (act === 'guide') { sheet.close(); app.replayGuide(); return; }
        if (act === 'inapp') { sheet.close(); app.openInApp(); return; }
        if (act === 'share') { const r = await shareApp(); if (r !== 'shared' && r !== 'cancelled') app.toast(t(r === 'copied' ? 'share.copied' : 'share.fail')); return; }
        if (act === 'export') exportBackup(app.data);
        if (act === 'import') root.querySelector('[data-file]').click();
        if (act === 'erase' && confirm(t('s.eraseConfirm'))) { app.eraseAll(); sheet.close(); }
      });
      root.addEventListener('change', async (e) => {
        const el = e.target;
        if (el.dataset.sw) {
          const name = el.dataset.sw;
          app.set(name === 'effects' || name === 'ambience' ? `sound.${name}` : name, el.checked);
        }
        if (el.dataset.file !== undefined && el.files?.[0]) {
          try {
            app.importData(parseBackup(await el.files[0].text(), app.env));
            app.toast(t('s.imported'));
            sheet.refresh();
          } catch {
            app.toast(t('s.importFailed'));
          }
          el.value = '';
        }
      });
    },
  });
}
