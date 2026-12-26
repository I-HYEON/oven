// oven — 시작점. 부품을 만들고 잇기만 한다.
//   상태 변경 규칙 → app/reduce.js     오븐 그림 → ui/oven-view.js
//   하단 패널     → ui/panel.js         탭 제목·토스트 → ui/chrome.js
//   시트          → ui/sheets.js

import * as store from './store.js';
import * as sound from './audio.js';
import { createApp } from './app/app.js';
import { THEMES } from './render/themes/index.js';
import { t, setLang, detectLang } from './i18n/index.js';
import { isBaking, isActive } from './bake/session.js';
import { icons } from './ui/icons.js';
import { createOvenView } from './ui/oven-view.js';
import { createPanel } from './ui/panel.js';
import { updateTab, toast } from './ui/chrome.js';
import { openShelf, openSettings, refreshSheet } from './ui/sheets.js';
import { createShopView } from './ui/shop-view.js';
import { registerSW, onInstallChange, offerInstall, installState, isMobile } from './pwa.js';
import { showInstallSheet } from './ui/install-sheet.js';
import { track, nthBucket, dayBucket } from './analytics.js';
import { createSaver } from './ui/saver.js';
import { openOnboarding, showWelcome, showCoach, hideCoach } from './ui/guide.js';
import { currentInApp, showInAppSheet } from './ui/inapp.js';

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
    else if (e.kind === 'baked') { if (!e.record.fate) shelfBtn.classList.add('has-new'); }
  },
});

const theme = () => THEMES[app.data.settings.theme] || THEMES.line;
const oven = createOvenView($('#oven'), app, theme);
const saver = createSaver(app, { toast });
const panel = createPanel($('#panel'), app, oven, theme, saver);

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
  hideCoach();
}
pager.addEventListener('click', (e) => {
  const b = /** @type {HTMLElement} */ (e.target).closest('button');
  if (b) go(b.dataset.page);
});
// 손가락으로 옆으로 밀기: 화면이 손가락을 따라 끌려오고, 충분히 밀었거나 빠르게 튕기면 넘어간다 (아니면 제자리로).
// 처음 몇 px로 방향을 정한다: 가로면 화면을 끌고, 세로면 브라우저 스크롤에 맡긴다 (.pages의 touch-action: pan-y).
// 마우스는 끌지 않는다 (위쪽 점을 누른다). 움직임 줄이기를 켠 사람은 따라오지 않고 손을 뗄 때 넘어간다.
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const SLOP = 10;          // 이만큼 움직여야 방향을 정한다
const FAR = 0.3;          // 화면 너비의 이만큼 밀면 넘어간다
const FLICK = 0.4;        // 이보다 빠르게(px/ms) 튕기면 조금만 밀어도 넘어간다
/** @type {{ id: number, x: number, y: number, dx: number, dragging: boolean, vx: number, lx: number, lt: number } | null} */
let swipe = null;
let noClickUntil = 0;     // 끌고 난 뒤 따라오는 click은 무시한다 (끌다 놓은 자리의 버튼이 눌리지 않게)

const setDrag = (px) => document.body.style.setProperty('--drag', `${px}px`);
const endDrag = () => { document.body.classList.remove('paging'); document.body.style.removeProperty('--drag'); };

pages.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' || !e.isPrimary) return;
  swipe = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dragging: false, vx: 0, lx: e.clientX, lt: e.timeStamp };
});
pages.addEventListener('pointermove', (e) => {
  if (!swipe || e.pointerId !== swipe.id) return;
  const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
  if (!swipe.dragging) {
    if (Math.hypot(dx, dy) < SLOP) return;
    if (Math.abs(dy) > Math.abs(dx)) { swipe = null; return; } // 세로로 움직였다: 스크롤
    swipe.dragging = true;
    try { pages.setPointerCapture(e.pointerId); } catch {}
    if (!reduceMotion.matches) {
      if (page === 'oven') shop.prepare();
      document.body.classList.add('paging');
    }
  }
  const dt = e.timeStamp - swipe.lt;
  if (dt > 0) { swipe.vx = 0.8 * ((e.clientX - swipe.lx) / dt) + 0.2 * swipe.vx; swipe.lx = e.clientX; swipe.lt = e.timeStamp; }
  swipe.dx = dx;
  // 넘어갈 쪽으로는 손가락 그대로, 갈 곳이 없는 쪽(오븐에서 오른쪽, 빵집에서 왼쪽)으로는 고무줄처럼 조금만
  const W = pages.clientWidth || innerWidth;
  const toward = page === 'oven' ? dx < 0 : dx > 0;
  setDrag(toward ? Math.max(-W, Math.min(W, dx)) : Math.sign(dx) * Math.min(Math.abs(dx) * 0.2, 36));
});
function release(e, cancelled) {
  if (!swipe || e.pointerId !== swipe.id) return;
  const s = swipe;
  swipe = null;
  if (!s.dragging) return;
  noClickUntil = e.timeStamp + 400;
  const W = pages.clientWidth || innerWidth;
  const dir = page === 'oven' ? -1 : 1; // 넘어가는 방향
  const vx = e.timeStamp - s.lt > 100 ? 0 : s.vx; // 멈췄다 놓았으면 튕긴 게 아니다
  const pass = !cancelled && (s.dx * dir > W * FAR || (vx * dir > FLICK && s.dx * dir > 24));
  // 끄는 상태를 풀고 바로 화면을 정하면, 지금 끌려온 자리에서부터 애니메이션으로 이어진다
  endDrag();
  if (pass) go(page === 'oven' ? 'shop' : 'oven');
}
pages.addEventListener('pointerup', (e) => release(e, false));
pages.addEventListener('pointercancel', (e) => release(e, true));
pages.addEventListener('click', (e) => {
  if (e.timeStamp < noClickUntil) { e.preventDefault(); e.stopPropagation(); }
}, { capture: true });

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
  // 통계: 굽기 시작 · 완성 (빵 종류와 결과, 몇 번째인지만)
  if (next.session && next.session.startedAt !== prev.session?.startedAt) {
    track('bake_start', { bread: next.session.type, minutes: Math.round(next.session.plannedMs / 6e4), count: next.session.count || 1 });
  }
  if (next.bakes.length === prev.bakes.length + 1) {
    const b = next.bakes[next.bakes.length - 1];
    track('bake_done', { bread: b.type, result: b.result, nth: nthBucket(next.bakes.length), minutes: Math.round(b.plannedMs / 6e4) });
  }
  // 첫 빵이 나오면: 옆으로 밀면 빵집이라고 알려 준다
  if (next.bakes.length > prev.bakes.length && guideReady() && !next.flags.coachSwipe) {
    app.dispatch({ type: 'flag', name: 'coachSwipe' });
    setTimeout(() => {
      if (page !== 'oven') return;
      const touch = matchMedia('(pointer: coarse)').matches;
      showCoach(pager.querySelector('[data-page="shop"]'), t(touch ? 'coach.swipe' : 'coach.dots'));
    }, 1200);
  }
});

// ---------- 매 틱 ----------
let labelAt = 0;  // 할 일 코치마크를 띄울 시각 (빈 오븐 앞에 1초 머문 뒤)
function frame() {
  const now = Date.now();
  app.dispatch({ type: 'tick' });
  const { session, settings } = app.data;
  sound.setHum(isBaking(session) && settings.sound.ambience && !document.hidden);
  saver.tick(now);
  if (!document.hidden && !saver.dimmed) { oven.render(now); panel.render(now); shop.render(); }
  // 처음 빈 오븐 앞에 서면 (인사·안내가 다 닫히고 1초 뒤): 할 일을 적을 수 있다고 알려 준다
  if (!session && guideReady() && !app.data.flags.coachLabel && page === 'oven' && !document.hidden
      && !document.querySelector('.welcome, .inapp, .coach, .sheet-root') && $('#label')) {
    if (!labelAt) labelAt = now + 1000;
    else if (now >= labelAt) {
      app.dispatch({ type: 'flag', name: 'coachLabel' });
      showCoach($('#label'), t('coach.label'));
    }
  } else labelAt = 0;
  // 굽기를 시작하고 조금 지나면: 오븐을 눌러 들여다볼 수 있다고 알려 준다
  if (isBaking(session) && session.phase === 'baking' && guideReady() && !app.data.flags.coachPeek && page === 'oven' && !document.hidden && !saver.dimmed) {
    app.dispatch({ type: 'flag', name: 'coachPeek' });
    showCoach($('#oven'), t('coach.peek'));
  }
  updateTab(session, now);
}

// ---------- 오븐 문: 탭을 떠나고 돌아오기 ----------
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (page === 'shop') shop.hide();
    app.dispatch({ type: 'leave' });
    sound.setHum(false);
  } else {
    app.dispatch({ type: 'back' });
    if (page === 'shop') shop.show();
  }
  frame();
});
window.addEventListener('pagehide', () => app.save());
// 소리는 사용자가 한 번 누른 뒤에야 날 수 있다: 아무 데나 처음 누를 때 깨워 둔다 (손님 목소리는 누름 없이도 나야 하니까)
document.addEventListener('pointerdown', () => { const s = app.data.settings.sound; if (s.effects || s.ambience) sound.unlock(); }, { passive: true });

// ---------- 안내: 온보딩 · 입장 인사 · 코치마크 ----------
let onboarding = false;
const guideReady = () => !onboarding && app.data.flags.onboarded;
/** @param {() => void} [then] */
function welcome(then) {
  showWelcome(theme().id, async () => {
    if (app.data.settings.sound.effects && await sound.tryResume()) sound.doorBell();
  }, then);
}
/**
 * 앱 안 브라우저(인스타·카톡 등)면 바깥 브라우저로 안내한다. "여기서 그냥 쓸게요"를 누른 적 있으면 넘어간다
 * @param {() => void} then  안내를 닫은 뒤 (또는 안내가 필요 없을 때 바로)
 * @param {boolean} [force]  설정에서 다시 열 때
 */
function inAppNotice(then, force = false) {
  const inApp = currentInApp();
  if (!inApp || (!force && app.data.flags.inappDismissed)) return then();
  track('inapp_card', { app: inApp.id, action: 'shown' });
  showInAppSheet(inApp, {
    line: theme().id === 'line',
    toast,
    onStay: () => { if (!app.data.flags.inappDismissed) app.dispatch({ type: 'flag', name: 'inappDismissed' }); then(); },
  });
}
function startOnboarding() {
  onboarding = true;
  hideCoach();
  openOnboarding(theme(), (finished) => {
    track('onboarding', { action: finished ? 'done' : 'skip' });
    onboarding = false;
    app.dispatch({ type: 'flag', name: 'onboarded' });
  });
}
// 같은 빵을 다시 누르면 새 반죽: 처음 빵을 고른 직후 알려 준다
$('#panel').addEventListener('click', (e) => {
  const p = /** @type {Element} */ (e.target).closest('.pick');
  if (!p || !guideReady() || app.data.flags.coachReroll) return;
  app.dispatch({ type: 'flag', name: 'coachReroll' });
  const type = p.getAttribute('data-type');
  setTimeout(() => { const el = document.querySelector(`.pick[data-type="${type}"]`); if (el) showCoach(el, t('coach.reroll')); }, 0); // 패널이 다시 그려질 수 있어 새로 찾는다
});

// ---------- 시트 ----------
const sheetCtx = {
  get data() { return app.data; },
  env,
  theme,
  toast,
  set: app.set,
  dispatch: app.dispatch,
  importData(data) { app.dispatch({ type: 'replace', data: { ...data, session: null } }); },
  eraseAll() { store.erase(); app.dispatch({ type: 'replace', data: store.defaults(env) }); },
  replayGuide() { app.dispatch({ type: 'resetGuide' }); go('oven'); startOnboarding(); },
  openInApp() { inAppNotice(() => {}, true); },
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
// 앱을 열 때마다 먼저 빵집 문 종으로 인사하고 (굽는 중이면 바로 오븐), 처음 온 사람(기록도 굽는 중인 것도 없음)은 이어서 온보딩
if (!app.data.flags.onboarded && (app.data.bakes.length || app.data.session)) app.dispatch({ type: 'flag', name: 'onboarded' });
// 앱 안 브라우저면 인사와 온보딩 사이에 바깥 브라우저 안내
// 써 본 사람이 휴대폰 브라우저로 다시 오면 홈 화면 설치를 한 번 권한다 (지난번까지 구운 빵이 있어야: 첫 방문엔 권하지 않는다)
const usedBefore = app.data.bakes.length > 0;
// 통계: 앱 열기 (처음 구운 날부터 며칠째인지, 어디서 열었는지)
{
  const first = app.data.bakes.length ? Math.min(...app.data.bakes.map((b) => b.startedAt)) : null;
  const inApp = currentInApp();
  track('open', { days: dayBucket(first, Date.now()), from: installState() === 'installed' ? 'home' : inApp ? inApp.id : 'browser', lang: document.documentElement.lang, theme: theme().id });
}
function installNotice() {
  if (isActive(app.data.session) || !offerInstall({ kind: installState(), mobile: isMobile(), inApp: !!currentInApp(), dismissed: app.data.flags.installDismissed, used: usedBefore })) return;
  track('install_card', { action: 'shown' });
  showInstallSheet({ toast, onClose: () => app.dispatch({ type: 'flag', name: 'installDismissed' }) });
}
const afterWelcome = () => inAppNotice(() => { if (!app.data.flags.onboarded) startOnboarding(); else installNotice(); });
if (!isActive(app.data.session)) welcome(afterWelcome);
else afterWelcome();

// ---------- 홈 화면 앱: 인터넷 없이도 열리게 ----------
registerSW();
onInstallChange(refreshSheet);
