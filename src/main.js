// oven — 시작점. 부품을 만들고 잇기만 한다.
//   상태 변경 규칙 → app/reduce.js     오븐 그림 → ui/oven-view.js
//   하단 패널     → ui/panel.js         탭 제목·토스트·알림 → ui/chrome.js
//   시트          → ui/sheets.js

import * as store from './store.js';
import * as sound from './audio.js';
import { createApp } from './app/app.js';
import { THEMES } from './render/themes/index.js';
import { t, setLang, detectLang } from './i18n/index.js';
import { isBaking } from './bake/session.js';
import { icons } from './ui/icons.js';
import { createOvenView } from './ui/oven-view.js';
import { createPanel } from './ui/panel.js';
import { updateTab, toast, notify, askNotify, scheduleDoorNotices, clearDoorNotices } from './ui/chrome.js';
import { doorRule } from './app/reduce.js';
import { openShelf, openSettings, refreshSheet } from './ui/sheets.js';
import { createShopView } from './ui/shop-view.js';
import { registerSW, onInstallChange } from './pwa.js';
import { createSaver } from './ui/saver.js';

const env = { lang: detectLang() };

const loaded = store.load(env);
const savedAt = loaded.data.savedAt;
if (loaded.fresh) loaded.data.settings.lang = env.lang;

const $ = (s) => document.querySelector(s);
const shelfBtn = $('[data-act="shelf"]');
const settingsBtn = $('[data-act="settings"]');

const app = createApp({
  data: loaded.data,
  persist: store.save,
  onEffect(e) {
    if (e.kind === 'sound') { sound.unlock(); sound[e.name](); }
    else if (e.kind === 'toast') toast(t(e.key), e.ms);
    else if (e.kind === 'notify') { if (app.data.settings.notify) notify(t(e.title), t(e.body)); }
    else if (e.kind === 'baked') { if (!e.record.fate) shelfBtn.classList.add('has-new'); }
  },
});

const theme = () => THEMES[app.data.settings.theme] || THEMES.line;
const oven = createOvenView($('#oven'), app, theme);
const panel = createPanel($('#panel'), app, oven, theme);
const saver = createSaver(app, { toast });

// ---------- 두 화면: 오븐 ↔ 나만의 베이커리 ----------
// 위쪽 점 두 개로, 또는 화면을 옆으로 밀어서 오간다. 가게에 있어도 탭은 보이는 중이라 굽기는 이어진다
const pages = $('.pages');
const ovenPage = $('.stage');
const shopPage = $('#shop');
const pager = $('.pager');
let page = 'oven';
const shop = createShopView(shopPage, app, theme, { toOven: () => go('oven') });
function go(to) {
  if (to === page) return;
  page = to;
  document.body.dataset.page = to;
  const onShop = to === 'shop';
  shopPage.inert = !onShop;
  ovenPage.inert = onShop;
  pager.querySelectorAll('button').forEach((b) => b.toggleAttribute('aria-current', b.dataset.page === to));
  if (onShop) shop.show(); else shop.hide();
}
pager.addEventListener('click', (e) => {
  const b = /** @type {HTMLElement} */ (e.target).closest('button');
  if (b) go(b.dataset.page);
});
// 손가락으로 옆으로 밀기 (가로로 충분히, 세로로는 조금만 움직였을 때)
let swipe = null;
pages.addEventListener('pointerdown', (e) => {
  swipe = e.pointerType === 'mouse' ? null : { x: e.clientX, y: e.clientY };
});
pages.addEventListener('pointerup', (e) => {
  if (!swipe) return;
  const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
  swipe = null;
  if (Math.abs(dx) < 64 || Math.abs(dy) > Math.abs(dx) * 0.6) return;
  go(dx < 0 ? 'shop' : 'oven');
});
pages.addEventListener('pointercancel', () => { swipe = null; });

// ---------- 톤, 언어 ----------
function applyLook() {
  document.documentElement.dataset.theme = theme().id;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme().bg);
  setLang(app.data.settings.lang);
  shelfBtn.setAttribute('aria-label', t('bar.shelf'));
  settingsBtn.setAttribute('aria-label', t('bar.settings'));
  oven.rebuild();
  panel.invalidate();
  pager.setAttribute('aria-label', t('a11y.pages'));
  pager.querySelector('[data-page="oven"]').setAttribute('aria-label', t('a11y.ovenPage'));
  pager.querySelector('[data-page="shop"]').setAttribute('aria-label', t('a11y.shopPage'));
  shop.rebuild();
}

app.subscribe((next, prev) => {
  if (next.settings.theme !== prev.settings.theme || next.settings.lang !== prev.settings.lang) applyLook();
  else if (next.settings !== prev.settings && next.settings.lastType === prev.settings.lastType) panel.invalidate();
  if (next.bakes !== prev.bakes) refreshSheet();
});

// ---------- 매 틱 ----------
function frame() {
  const now = Date.now();
  app.dispatch({ type: 'tick' });
  const { session, settings } = app.data;
  sound.setHum(isBaking(session) && settings.sound.ambience && !document.hidden);
  saver.tick(now);
  if (!document.hidden && !saver.dimmed) { oven.render(now); panel.render(now); shop.render(); }
  updateTab(session, now);
}

// ---------- 오븐 문: 탭을 떠나고 돌아오기 ----------
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (page === 'shop') shop.hide();
    app.dispatch({ type: 'leave' });
    sound.setHum(false);
    if (app.data.session?.phase === 'door' && app.data.settings.notify) scheduleDoorNotices(doorRule(app.data));
  } else {
    clearDoorNotices();
    app.dispatch({ type: 'back' });
    if (page === 'shop') shop.show();
  }
  frame();
});
window.addEventListener('pagehide', () => app.save());

// ---------- 시트 ----------
const sheetCtx = {
  get data() { return app.data; },
  env,
  theme,
  toast,
  askNotify,
  set: app.set,
  dispatch: app.dispatch,
  importData(data) { app.dispatch({ type: 'replace', data: { ...data, session: null } }); },
  eraseAll() { store.erase(); app.dispatch({ type: 'replace', data: store.defaults(env) }); },
};
shelfBtn.insertAdjacentHTML('afterbegin', icons.shelf);
settingsBtn.insertAdjacentHTML('afterbegin', icons.settings);
shelfBtn.addEventListener('click', () => { shelfBtn.classList.remove('has-new'); openShelf(sheetCtx); });
settingsBtn.addEventListener('click', () => openSettings(sheetCtx));

// 로컬 개발 중 점검용
if (['localhost', '127.0.0.1'].includes(location.hostname))Object.assign(window, { __oven: { app, frame, go } });

// ---------- 시작 ----------
app.dispatch({ type: 'restore', savedAt });
document.body.dataset.page = 'oven';
applyLook();
frame();
setInterval(frame, 250);

// ---------- 홈 화면 앱: 인터넷 없이도 열리게 ----------
registerSW();
onInstallChange(refreshSheet);
