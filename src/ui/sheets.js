// 아래에서 올라오는 시트: 진열대, 설정.

import { t, LANGS, fmtDuration, fmtDay, fmtTime } from '../i18n/index.js';
import { icons } from './icons.js';
import { shelfRows, emptyShelf, esc } from './art.js';
import { BREAD_TYPES } from '../bake/bread.js';
import { localDay } from '../bake/session.js';
import { exportBackup, parseBackup } from '../store.js';

/**
 * 시트가 쓰는 앱 기능 (main.js의 sheetCtx). 상태는 set/importData/eraseAll로만 바꾼다.
 * @typedef {object} SheetCtx
 * @property {import('../types.js').Data} data
 * @property {{ lang: string, dark: boolean }} env
 * @property {() => any} theme
 * @property {(msg: string, ms?: number) => void} toast
 * @property {() => Promise<boolean>} askNotify
 * @property {(path: string, value: unknown) => void} set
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

/** @param {SheetCtx} app */
export function openShelf(app) {
  let day = localDay(Date.now());
  const today = () => localDay(Date.now());
  const breadName = (b) => t('bread.' + b.type);

  return openSheet({
    id: 'shelf',
    title: () => t('shelf.title'),
    render() {
      const bakes = app.data.bakes.filter((b) => b.day === day).sort((a, b) => a.startedAt - b.startedAt);
      const total = bakes.reduce((s, b) => s + b.bakedMs, 0);
      const isToday = day === today();
      const first = app.data.bakes.reduce((m, b) => (b.day < m ? b.day : m), today());
      const label = (b) => `${b.label || breadName(b)} · ${t('result.' + b.result)}`;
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
              <li>
                <span class="when">${fmtTime(b.startedAt)}</span>
                <span class="what">${esc(b.label || breadName(b))}</span>
                <span class="meta">${b.label ? breadName(b) + ' · ' : ''}${t('result.' + b.result)}</span>
              </li>`).join('')}
          </ul>` : `
          <div class="shelf-rows empty-shelf">${emptyShelf(app.theme())}</div>
          <p class="empty">${isToday ? t('shelf.empty') : t('shelf.emptyPast')}</p>`}`;
    },
    bind(root, sheet) {
      root.addEventListener('click', (e) => {
        const b = e.target.closest('[data-day]');
        if (!b || b.disabled) return;
        day = shiftDay(day, Number(b.dataset.day));
        sheet.refresh();
      });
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
  return openSheet({
    id: 'settings',
    title: () => t('settings.title'),
    render() {
      const s = app.data.settings;
      return `
        <h3 class="group-title">${t('s.look')}</h3>
        <div class="group">
          <div class="row"><span>${t('s.theme')}</span>${seg('theme', [['ember', t('theme.ember')], ['line', t('theme.line')]], s.theme)}</div>
          <label class="row"><span>${t('s.language')}</span>
            <select class="plain" data-select="lang">
              ${LANGS.map(([v, name]) => `<option value="${v}" ${v === s.lang ? 'selected' : ''}>${name}</option>`).join('')}
            </select>
          </label>
        </div>

        <h3 class="group-title">${t('s.times')}</h3>
        <div class="group">
          ${BREAD_TYPES.map((k) => `<div class="row"><span>${t('bread.' + k)}</span>${stepper('minutes', k, s.minutes[k])}</div>`).join('')}
        </div>

        <h3 class="group-title">${t('s.cool')}</h3>
        <div class="group">
          ${BREAD_TYPES.map((k) => `<div class="row"><span>${t('bread.' + k)}</span>${stepper('coolMinutes', k, s.coolMinutes[k])}</div>`).join('')}
        </div>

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
        ${notifyNote ? `<p class="note">${notifyNote}</p>` : ''}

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
        const act = e.target.closest('[data-act]')?.dataset.act;
        if (act === 'export') exportBackup(app.data);
        if (act === 'import') root.querySelector('[data-file]').click();
        if (act === 'erase' && confirm(t('s.eraseConfirm'))) { app.eraseAll(); sheet.close(); }
      });
      root.addEventListener('change', async (e) => {
        const el = e.target;
        if (el.dataset.select === 'lang') { app.set('lang', el.value); sheet.refresh(); }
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
