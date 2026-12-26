// 이용 통계 (Umami, index.html에서 배포 주소일 때만 불러온다).
// 이름·할 일 문구·기록 내용은 보내지 않는다. 숫자는 구간으로 묶어 보낸다.
// 스크립트가 늦게 뜨거나 막혀 있으면(광고 차단·인터넷 없음) 조용히 버린다.

/** @typedef {Record<string, string | number | boolean>} Props */

/** @type {[string, Props | undefined][]} */ const pending = [];
let waiting = 0;

/** @param {string} name @param {Props} [data] */
export function track(name, data) {
  if (typeof window === 'undefined') return;
  const u = /** @type {any} */ (window).umami;
  if (u?.track) { u.track(name, data); return; }
  if (pending.length < 20) pending.push([name, data]);
  if (!waiting) waiting = window.setInterval(flush, 1000);
  setTimeout(() => { clearInterval(waiting); waiting = 0; pending.length = 0; }, 15e3); // 15초 안에 안 뜨면 버린다
}
function flush() {
  const u = /** @type {any} */ (window).umami;
  if (!u?.track) return;
  clearInterval(waiting); waiting = 0;
  for (const [n, d] of pending.splice(0)) u.track(n, d);
}

/** 몇 번째 굽기인지: 1, 2, 3, 4-5, 6-10, 11-30, 31+ @param {number} n */
export function nthBucket(n) {
  if (n <= 3) return String(n);
  if (n <= 5) return '4-5';
  if (n <= 10) return '6-10';
  if (n <= 30) return '11-30';
  return '31+';
}

/** 처음 구운 날부터 며칠째: new(아직 없음), 0, 1, 2-6, 7-13, 14-29, 30+ @param {number | null} firstAt @param {number} now */
export function dayBucket(firstAt, now) {
  if (firstAt == null) return 'new';
  const d = Math.floor((now - firstAt) / 864e5);
  if (d <= 1) return String(Math.max(0, d));
  if (d < 7) return '2-6';
  if (d < 14) return '7-13';
  if (d < 30) return '14-29';
  return '30+';
}
