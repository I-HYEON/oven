// 앱 안 브라우저(인스타·카톡 등)로 열렸을 때: 기록이 그 앱 안에만 남고 쉽게 지워지니 바깥 브라우저로 안내한다
import { t } from '../i18n/index.js';
import { esc } from './art.js';
import { track } from '../analytics.js';

/** @typedef {{ id: string, name: string, android: boolean, ios: boolean }} InApp */

// 앞에서부터 맞춰 본다 (인스타·스레드는 페이스북 표시를 같이 달 수 있어 먼저)
/** @type {[string, string, RegExp][]} */
const APPS = [
  ['instagram', 'Instagram', /Instagram/i],
  ['threads', 'Threads', /Barcelona/],
  ['facebook', 'Facebook', /FBAN|FBAV|FB_IAB|FBIOS/],
  ['kakao', 'KakaoTalk', /KAKAOTALK/i],
  ['naver', 'NAVER', /NAVER\(inapp/i],
  ['line', 'LINE', /\bLine\//],
  ['tiktok', 'TikTok', /musical_ly|BytedanceWebview|TikTok/i],
];

/**
 * @param {string} ua
 * @param {number} [touch]  navigator.maxTouchPoints (iPadOS는 맥처럼 보여서)
 * @returns {InApp | null}
 */
export function detectInApp(ua, touch = 0) {
  const hit = APPS.find(([, , re]) => re.test(ua));
  if (!hit) return null;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch > 1);
  return { id: hit[0], name: hit[1], android: /Android/i.test(ua), ios };
}

/** 지금 이 화면 */
export const currentInApp = () => typeof navigator === 'undefined' ? null : detectInApp(navigator.userAgent, navigator.maxTouchPoints);

/**
 * 버튼 하나로 바깥 브라우저를 열 수 있으면 그 주소 (카톡·라인은 어느 기기든, 안드로이드는 크롬으로)
 * @param {InApp} app
 * @param {URL} url
 * @returns {string | null}
 */
export function outsideUrl(app, url) {
  if (app.id === 'kakao') return 'kakaotalk://web/openExternal?url=' + encodeURIComponent(url.href);
  if (app.id === 'line') { const u = new URL(url.href); u.searchParams.set('openExternalBrowser', '1'); return u.href; }
  if (app.android) return `intent://${url.host}${url.pathname}${url.search}#Intent;scheme=${url.protocol.replace(':', '')};package=com.android.chrome;end`;
  return null;
}

/** @param {string} text */
async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* 앱 안 브라우저는 막기도 한다 */ }
  const ta = document.createElement('textarea');
  ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0';
  document.body.append(ta); ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  ta.remove();
  return ok;
}

// 친구에게 공유: 공유창이 있으면 그걸로, 없으면 링크 복사. 공유로 들어온 사람을 나중에 셀 수 있게 꼬리표를 단다
const HOME = 'https://oven-mu.vercel.app/';
/** @returns {Promise<'shared' | 'cancelled' | 'copied' | 'failed'>} */
export async function shareApp() {
  const base = /^https?:\/\/(localhost|127\.)/.test(location.href) ? HOME : new URL('./', location.href).href;
  const url = base + '?utm_source=share';
  const text = t('share.text');
  track('share');
  if (navigator.share) {
    try { await navigator.share({ title: 'oven', text, url }); return 'shared'; } catch (e) {
      if (/** @type {any} */ (e)?.name === 'AbortError') return 'cancelled';
    }
  }
  return (await copy(url)) ? 'copied' : 'failed';
}

// 오븐 창 밖으로 나가는 화살표 (선 톤은 손떨림)
const art = (line) => `<svg class="inapp-art" viewBox="0 0 120 80" aria-hidden="true">
  ${line ? `<defs><filter id="ia-wob"><feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="2.2" xChannelSelector="R" yChannelSelector="G"/></filter></defs>` : ''}
  <g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" ${line ? 'filter="url(#ia-wob)"' : ''}>
    <rect x="14" y="14" width="62" height="52" rx="10"/>
    <rect x="22" y="26" width="46" height="32" rx="5" opacity=".5"/>
    <path d="M22 20 h10" opacity=".5"/><circle cx="68" cy="20" r="2.4" opacity=".5"/>
    <path d="M58 44 C74 40 88 32 98 18" class="inapp-arrow"/><path d="M86 17 L99 16 L100 29" class="inapp-arrow"/>
  </g>
</svg>`;

/**
 * 아래에서 올라오는 안내 카드
 * @param {InApp} app
 * @param {{ line: boolean, toast: (msg: string) => void, onStay: () => void }} o  onStay: "여기서 그냥 쓸게요"
 */
export function showInAppSheet(app, o) {
  if (document.querySelector('.inapp')) return;
  const here = new URL(location.href);
  const direct = outsideUrl(app, here);
  const el = document.createElement('div');
  el.className = 'inapp';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'inapp-t');
  el.innerHTML = `
    ${direct ? '' : `<div class="inapp-point" aria-hidden="true"><svg viewBox="0 0 60 60"><path d="M10 52 C18 30 30 16 48 10" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M36 8 L49 9 L45 22" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></div>`}
    <div class="inapp-card">
      ${art(o.line)}
      <h2 id="inapp-t">${esc(t('inapp.t')).replace('\n', '<br>')}</h2>
      <p class="inapp-d">${esc(t('inapp.d', { app: app.name }))}</p>
      ${direct
        ? `<a class="cta inapp-go" href="${esc(direct)}">${esc(t(app.id === 'kakao' || app.id === 'line' ? 'inapp.open' : 'inapp.chrome'))}</a>`
        : `<p class="inapp-how">${esc(t('inapp.menu'))}</p>`}
      <button class="inapp-copy" type="button">${esc(t('inapp.copy'))}</button>
      <button class="inapp-stay" type="button">${esc(t('inapp.stay'))}</button>
    </div>`;
  const appEl = document.querySelector('.app');
  appEl?.setAttribute('inert', '');
  document.body.append(el);
  requestAnimationFrame(() => el.classList.add('in'));
  const close = () => {
    el.classList.remove('in');
    appEl?.removeAttribute('inert');
    setTimeout(() => el.remove(), 320);
    o.onStay();
  };
  el.querySelector('.inapp-stay')?.addEventListener('click', () => { track('inapp_card', { app: app.id, action: 'stay' }); close(); });
  el.querySelector('.inapp-go')?.addEventListener('click', () => track('inapp_card', { app: app.id, action: 'open' }));
  el.querySelector('.inapp-copy')?.addEventListener('click', async () => {
    track('inapp_card', { app: app.id, action: 'copy' });
    o.toast(t(await copy(here.href) ? 'inapp.copied' : 'inapp.copyFail'));
  });
  el.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  el.tabIndex = -1;
  el.focus({ preventScroll: true });
}
