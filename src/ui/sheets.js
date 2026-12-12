// 아래에서 올라오는 시트: 진열대, 설정.

import { t, LANGS, fmtDuration, fmtDay, fmtTime } from '../i18n/index.js';
import { icons } from './icons.js';
import { shelfRows, emptyShelf, bakeIcon, esc } from './art.js';
import { BREAD_TYPES } from '../bake/bread.js';
import { localDay } from '../bake/session.js';
import { exportBackup, parseBackup } from '../store.js';
import { COOLING } from '../app/reduce.js';

/**
 * 시트가 쓰는 앱 기능 (main.js의 sheetCtx). 상태는 set/importData/eraseAll로만 바꾼다.
 * @typedef {object} SheetCtx
 * @property {import('../types.js').Data} data
 * @property {{ lang: string, dark: boolean }} env
 * @property {() => any} theme
 * @property {(msg: string, ms?: number, action?: { label: string, run: () => void }) => void} toast
 * @property {() => Promise<boolean>} askNotify
 * @property {(path: string, value: unknown) => void} set
 * @property {(action: import('../types.js').Action) => void} dispatch
 * @property {(data: import('../types.js').Data) => void} importData
 * @property {() => void} eraseAll
 */

let current = null;

function openSheet({ id, title, render, bind }) {
  if (current) current.close(true);
  const lastFocus = document.activeElement;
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
  const closeBtn = root.querySelector('.sheet-head [data-close]');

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
  root.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) sheet.close(); });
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

const SWIPE_OPEN = 92;  // 밀어서 드러나는 "버리기" 폭
const SWIPE_FIRE = 48;  // 이만큼 밀고 놓으면 열린 채로 남는다
const ARM_MS = 3000;    // 휴지통을 한 번 누른 뒤 "버리기"로 남아 있는 시간

/** @param {SheetCtx} app */
export function openShelf(app) {
  let day = localDay(Date.now());
  const today = () => localDay(Date.now());
  const breadName = (b) => t('bread.' + b.type);
  const title = (b) => b.label || breadName(b);
  const touch = matchMedia('(hover: none)').matches;

  function discard(id, bySwipe) {
    app.dispatch({ type: 'fate', id, fate: 'discarded' });
    if (bySwipe && !app.data.flags.swipeLearned) app.dispatch({ type: 'flag', name: 'swipeLearned' });
    app.toast(t('shelf.discarded'), 5000, {
      label: t('shelf.undo'),
      run: () => app.dispatch({ type: 'fate', id, fate: null }),
    });
  }

  return openSheet({
    id: 'shelf',
    title: () => t('shelf.title'),
    render() {
      const bakes = app.data.bakes
        .filter((b) => b.day === day && b.fate !== 'discarded')
        .sort((a, b) => a.startedAt - b.startedAt);
      const total = bakes.reduce((s, b) => s + b.bakedMs, 0);
      const isToday = day === today();
      const first = app.data.bakes.reduce((m, b) => (b.day < m ? b.day : m), today());
      const label = (b) => `${title(b)} · ${t('result.' + b.result)}`;
      const showHint = touch && !app.data.flags.swipeLearned;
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
                  aria-label="${esc(title(b))}, ${fmtTime(b.startedAt)}, ${bakedTime(b)}, ${t('result.' + b.result)}">
                <button class="swipe-action" type="button" data-discard tabindex="-1">${t('shelf.discard')}</button>
                <div class="bake-row">
                  <span class="bake-art">${bakeIcon(app.theme(), b)}</span>
                  <span class="bake-main">
                    <span class="what">${esc(title(b))}</span>
                    <span class="meta">${fmtTime(b.startedAt)} · ${t('result.' + b.result)}</span>
                  </span>
                  <span class="dur">${bakedTime(b)}</span>
                  <button class="trash" type="button" data-discard aria-label="${t('shelf.discard')}">${icons.trash}</button>
                </div>
              </li>`).join('')}
          </ul>
          ${showHint ? `<p class="note center swipe-hint">← ${t('shelf.swipeHint')}</p>` : ''}` : `
          <div class="shelf-rows empty-shelf">${emptyShelf(app.theme())}</div>
          <p class="empty">${isToday ? t('shelf.empty') : t('shelf.emptyPast')}</p>`}`;
    },
    bind(root, sheet) {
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
          tr.setAttribute('aria-label', t('shelf.discard'));
        }
      };
      const arm = (li) => {
        disarm();
        li.classList.add('arming');
        const tr = li.querySelector('.trash');
        tr.textContent = t('shelf.discard');
        tr.setAttribute('aria-label', t('shelf.discardConfirm'));
        armTimer = window.setTimeout(disarm, ARM_MS);
      };

      root.addEventListener('click', (e) => {
        const target = /** @type {HTMLElement} */ (e.target);
        const d = target.closest('[data-discard]');
        const li = d?.closest('.bake');
        if (!d || !li?.classList.contains('arming')) disarm();
        if (d) {
          if (d.classList.contains('trash') && !li.classList.contains('arming')) { arm(li); return; }
          disarm();
          discard(li.dataset.id, d.classList.contains('swipe-action'));
          return;
        }
        const open = target.closest('.bake.open');
        if (open) { slide(open, 0, true); return; }
        closeAll(null);
        const b = target.closest('[data-day]');
        if (!b || b.disabled) return;
        day = shiftDay(day, Number(b.dataset.day));
        sheet.refresh();
      });

      // 키보드: 줄에 포커스를 두고 Delete
      root.addEventListener('keydown', (e) => {
        const li = /** @type {HTMLElement} */ (e.target).closest?.('.bake');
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
        if (e.pointerType === 'mouse') return;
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
        if (drag.dir === 'x') slide(drag.li, drag.x < -SWIPE_FIRE ? -SWIPE_OPEN : 0, true);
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

/** @param {SheetCtx} app */
export function openSettings(app) {
  let notifyNote = '';
  let langOpen = false; // 언어 목록 펼침
  return openSheet({
    id: 'settings',
    title: () => t('settings.title'),
    render() {
      const s = app.data.settings;
      return `
        <h3 class="group-title">${t('s.look')}</h3>
        <div class="group">
          <div class="row"><span>${t('s.theme')}</span>${seg('theme', [['ember', t('theme.ember')], ['line', t('theme.line')]], s.theme)}</div>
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
          ${BREAD_TYPES.map((k) => `<div class="row"><span>${t('bread.' + k)}</span>${stepper('minutes', k, s.minutes[k])}</div>`).join('')}
        </div>

        ${COOLING ? `<h3 class="group-title">${t('s.cool')}</h3>
        <div class="group">
          ${BREAD_TYPES.map((k) => `<div class="row"><span>${t('bread.' + k)}</span>${stepper('coolMinutes', k, s.coolMinutes[k])}</div>`).join('')}
        </div>` : ''}

        <h3 class="group-title">${t('s.door')}</h3>
        <div class="group">
          <div class="row">${seg('door', [['gentle', t('door.gentle')], ['normal', t('door.normal')], ['strict', t('door.strict')]], s.door).replace('class="seg"', 'class="seg wide"')}</div>
        </div>
        <p class="note">${t('door.' + s.door + '.d')}</p>

        <h3 class="group-title">${t('s.sound')}</h3>
        <div class="group">
          <label class="row"><span>${t('s.effects')}</span>${sw('effects', s.sound.effects, t('s.effects'))}</label>
          <label class="row"><span>${t('s.ambience')}</span>${sw('ambience', s.sound.ambience, t('s.ambience'))}</label>
        </div>

        <h3 class="group-title">${t('s.display')}</h3>
        <div class="group">
          <label class="row"><span>${t('s.showTime')}</span>${sw('showTime', s.showTime, t('s.showTime'))}</label>
          <label class="row"><span>${t('s.notify')}</span>${sw('notify', s.notify, t('s.notify'))}</label>
        </div>
        <p class="note">${notifyNote || t('s.notify.d')}</p>

        <h3 class="group-title">${t('s.data')}</h3>
        <div class="group">
          <button class="row row-btn" type="button" data-act="export">${t('s.export')}</button>
          <button class="row row-btn" type="button" data-act="import">${t('s.import')}</button>
          <button class="row row-btn danger" type="button" data-act="erase">${t('s.erase')}</button>
        </div>
        <input type="file" accept="application/json,.json" hidden data-file>
        <p class="note center">${t('s.local')}</p>`;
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
          const cfg = STEP[name];
          const cur = app.data.settings[name][type];
          app.set(`${name}.${type}`, Math.min(cfg.max, Math.max(cfg.min, cur + cfg.by * Number(d))));
          sheet.refresh();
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
        if (act === 'lang') {
          langOpen = !langOpen;
          sheet.refresh();
          root.querySelector(langOpen ? '.choice[aria-checked="true"]' : '[data-act="lang"]')?.focus({ preventScroll: true });
          return;
        }
        if (act === 'export') exportBackup(app.data);
        if (act === 'import') root.querySelector('[data-file]').click();
        if (act === 'erase' && confirm(t('s.eraseConfirm'))) { app.eraseAll(); sheet.close(); }
      });
      root.addEventListener('change', async (e) => {
        const el = e.target;
        if (el.dataset.sw) {
          const name = el.dataset.sw;
          if (name === 'notify' && el.checked) {
            const ok = await app.askNotify();
            notifyNote = ok ? '' : t('s.notifyBlocked');
            app.set('notify', ok);
            sheet.refresh();
            return;
          }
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
