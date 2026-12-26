import test from 'node:test';
import assert from 'node:assert/strict';
import { detectInApp, outsideUrl } from '../src/ui/inapp.js';

const IG_IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 330.0.0.40.92 (iPhone14,5; iOS 17_4; ko_KR; ko; scale=3.00; 1170x2532; 593745543)';
const IG_AND = 'Mozilla/5.0 (Linux; Android 14; SM-S911N Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/124.0.6367.82 Mobile Safari/537.36 Instagram 330.0.0.40.92 Android (34/14; 480dpi; 1080x2340; samsung; SM-S911N; dm1q; qcom; ko_KR; 593745543)';
const KAKAO = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 KAKAOTALK 10.6.5';
const SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
const CHROME = 'Mozilla/5.0 (Linux; Android 14; SM-S911N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36';

test('앱 안 브라우저 감지: 인스타·카톡은 잡고, 사파리·크롬은 그냥 둔다', () => {
  assert.deepEqual(detectInApp(IG_IOS), { id: 'instagram', name: 'Instagram', android: false, ios: true });
  assert.equal(detectInApp(IG_AND)?.android, true);
  assert.equal(detectInApp(KAKAO)?.id, 'kakao');
  assert.equal(detectInApp(SAFARI), null);
  assert.equal(detectInApp(CHROME), null);
});

test('바깥 브라우저 열기: 안드로이드는 크롬, 카톡은 어느 기기든, 아이폰 인스타는 버튼 없음', () => {
  const url = new URL('https://oven.example/?utm_source=instagram');
  assert.equal(outsideUrl(/** @type {any} */ (detectInApp(IG_AND)), url), 'intent://oven.example/?utm_source=instagram#Intent;scheme=https;package=com.android.chrome;end');
  assert.match(String(outsideUrl(/** @type {any} */ (detectInApp(KAKAO)), url)), /^kakaotalk:\/\/web\/openExternal\?url=https%3A%2F%2Foven\.example/);
  assert.equal(outsideUrl(/** @type {any} */ (detectInApp(IG_IOS)), url), null);
});

test('홈 화면 설치 권유: 써 본 사람이 휴대폰 진짜 브라우저로 왔을 때만', async () => {
  const { offerInstall } = await import('../src/pwa.js');
  const base = { kind: /** @type {const} */ ('ios'), mobile: true, inApp: false, dismissed: false, used: true };
  assert.equal(offerInstall(base), true);
  assert.equal(offerInstall({ ...base, used: false }), false, '첫 방문');
  assert.equal(offerInstall({ ...base, kind: 'installed' }), false, '홈 화면 앱');
  assert.equal(offerInstall({ ...base, inApp: true }), false, '앱 안 브라우저');
  assert.equal(offerInstall({ ...base, dismissed: true }), false, '다음에 할게요');
  assert.equal(offerInstall({ ...base, mobile: false }), false, '컴퓨터');
});

test('통계 구간: 몇 번째 굽기 · 처음 구운 날부터 며칠째', async () => {
  const { nthBucket, dayBucket } = await import('../src/analytics.js');
  assert.deepEqual([1, 3, 4, 5, 6, 10, 11, 30, 31].map(nthBucket), ['1', '3', '4-5', '4-5', '6-10', '6-10', '11-30', '11-30', '31+']);
  const D = 864e5, now = 100 * D;
  assert.equal(dayBucket(null, now), 'new');
  assert.deepEqual([0, 1, 2, 6, 7, 13, 14, 29, 30].map((d) => dayBucket(now - d * D, now)), ['0', '1', '2-6', '2-6', '7-13', '7-13', '14-29', '14-29', '30+']);
});
