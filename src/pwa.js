// 홈 화면 앱(PWA): 서비스 워커를 등록해 인터넷 없이도 열리게 한다 (../sw.js).
// 개발 중(localhost)에는 캐시 때문에 고친 게 안 보이는 일이 없게 끈다. 시험해 보려면 주소에 ?sw 를 붙인다.
import { track } from './analytics.js';

const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/;

export function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  if (LOCAL.test(location.hostname) && !new URLSearchParams(location.search).has('sw')) {
    // 예전에 ?sw로 시험하며 등록된 워커가 남아 있으면 치운다 (안 그러면 계속 캐시를 띄운다)
    navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => r.unregister())).catch(() => {});
    caches?.keys().then((ks) => ks.filter((k) => k.startsWith('oven-')).forEach((k) => caches.delete(k))).catch(() => {});
    return;
  }
  const go = () => navigator.serviceWorker.register('./sw.js').catch(() => {});
  if (document.readyState === 'complete') go();
  else window.addEventListener('load', go, { once: true });
}

// ---------- 홈 화면에 추가 (설정의 '홈 화면에 추가' 항목) ----------
// 크롬·엣지·삼성 인터넷: 브라우저가 beforeinstallprompt를 주면 그걸로 설치 창을 바로 띄운다
// iOS: 설치 창을 띄울 방법이 없어서 "공유 → 홈 화면에 추가"를 안내한다
// 이미 앱으로 열었으면 항목을 숨긴다

/** @typedef {'installed'|'prompt'|'ios'|'manual'} InstallKind */

/**
 * @param {{ standalone: boolean, ios: boolean, canPrompt: boolean }} env
 * @returns {InstallKind}
 */
export function installKind({ standalone, ios, canPrompt }) {
  if (standalone) return 'installed';
  if (canPrompt) return 'prompt';
  return ios ? 'ios' : 'manual';
}

/** @type {any} */ let deferred = null;
let installed = false;
/** @type {Set<() => void>} */ const listeners = new Set();
const changed = () => listeners.forEach((f) => f());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; changed(); });
  window.addEventListener('appinstalled', () => { deferred = null; installed = true; changed(); track('install'); });
}

const isStandalone = () => installed || matchMedia('(display-mode: standalone)').matches || /** @type {any} */ (navigator).standalone === true;
// iPadOS는 맥처럼 보이므로 터치 지원으로 가린다
const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** 지금 이 기기에서 설치하는 방법 */
export const installState = () => installKind({ standalone: isStandalone(), ios: isIOS(), canPrompt: !!deferred });

/** 브라우저 설치 창을 띄운다. 설치했으면 true */
export async function promptInstall() {
  if (!deferred) return false;
  const e = deferred;
  deferred = null; // 한 번 쓴 이벤트는 다시 못 쓴다
  e.prompt();
  const { outcome } = await e.userChoice;
  changed();
  return outcome === 'accepted';
}

/** 설치 방법이 바뀌면 (설치 창을 띄울 수 있게 됨, 설치됨) 알린다 @param {() => void} f */
export function onInstallChange(f) { listeners.add(f); }

// ---------- 홈 화면 설치 권유 카드 ----------
// 써 본 적 있는 사람(지난번까지 구운 빵이 있음)이 휴대폰의 진짜 브라우저로 다시 왔을 때 한 번.
// 홈 화면 앱으로 열었거나, 앱 안 브라우저거나, "다음에 할게요"를 눌렀으면 안 띄운다.
// (설치해 두고 브라우저 탭으로 연 경우는 브라우저가 알려 주지 않아서 가릴 수 없다. 그래서 한 번 닫으면 끝)

/**
 * @param {{ kind: InstallKind, mobile: boolean, inApp: boolean, dismissed: boolean, used: boolean }} env
 */
export const offerInstall = ({ kind, mobile, inApp, dismissed, used }) =>
  used && mobile && !inApp && !dismissed && kind !== 'installed';

/** 휴대폰·태블릿 */
export const isMobile = () => isIOS() || /Android/i.test(navigator.userAgent);
