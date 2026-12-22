// 홈 화면 앱(PWA): 서비스 워커를 등록해 인터넷 없이도 열리게 한다 (../sw.js).
// 개발 중(localhost)에는 캐시 때문에 고친 게 안 보이는 일이 없게 끈다. 시험해 보려면 주소에 ?sw 를 붙인다.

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
