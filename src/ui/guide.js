// 처음 온 사람을 위한 안내 세 가지.
//   온보딩  : 처음 한 번, 한 화면에 한 가지씩 다섯 장 (무엇을 하는 앱인지 + 기록은 이 기기에만)
//   코치마크: 숨은 손맛을 그 순간에 하나씩 (같은 빵 다시 누르기, 오븐 들여다보기, 옆으로 밀어 빵집)
//   입장    : 앱을 열 때마다 빵집 문 종이 딸랑 흔들리며 인사 (굽는 중에는 건너뛴다)
// 본 것은 data.flags에 남긴다. 설정의 "사용법 다시 보기"가 모두 지운다.

import { t } from '../i18n/index.js';
import { BREADS } from '../bake/bread.js';
import { ovenMarkup } from '../render/oven.js';
import { frontBatch, drawBatch } from '../bake/batch.js';
import { shopMarkup } from '../render/shop.js';
import { breadThumb, esc } from './art.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const TYPES = /** @type {const} */ (['cookie', 'croissant', 'baguette', 'boule']);

// ---------- 온보딩 그림: 앱에 있는 그림을 그대로 쓴다 ----------
function ovenArt(/** @type {any} */ th, /** @type {string} */ u, /** @type {number} */ p, steam = false) {
  const m = ovenMarkup(th, u);
  const loaf = `<g class="onb-loaf">${drawBatch(th, frontBatch({ type: 'croissant', seed: 4, n: 1, p }), u)}</g>`;
  const html = m.html.replace('<g class="bread" data-i="0" transform="translate(200 227)"></g>', `<g class="bread" transform="translate(200 227)">${loaf}</g>`);
  // 문이 열려 열이 빠져나가는 김
  const wisps = steam ? `<g class="onb-steam" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" opacity=".5">
      <path d="M150 70 q-10 -14 0 -28 q10 -14 0 -28"/><path d="M200 66 q-10 -14 0 -28 q10 -14 0 -28"/><path d="M250 70 q-10 -14 0 -28 q10 -14 0 -28"/></g>` : '';
  return `<svg class="onb-oven" viewBox="0 -40 400 340" aria-hidden="true">${html}${wisps}</svg>`;
}

function breadsArt(/** @type {any} */ th) {
  return `<div class="onb-breads">${TYPES.map((k, i) => `
    <div class="onb-bread" style="--i:${i}">${breadThumb(th, k)}<b>${t('bread.' + k)}</b><span>${t('unit.min', { n: BREADS[k].minutes })}</span></div>`).join('')}</div>`;
}

function shopArt(/** @type {any} */ th) {
  const breads = (/** @type {number[]} */ seeds) => seeds.map((seed) => ({ type: 'croissant', seed, p: 1 }));
  const svg = shopMarkup(th, 'onbs', {
    hour: 15, open: true,
    trays: [{ type: 'croissant', piles: [{ key: 'a', type: 'croissant', stale: false, n: 2, breads: breads([4, 9]) }] },
      { type: 'cookie', piles: [{ key: 'b', type: 'cookie', stale: false, n: 3, breads: [11, 12, 13].map((seed) => ({ type: 'cookie', seed, p: 1 })) }] }],
    who: { seed: 37, hat: 1, size: 0.95 },  // 모자 쓴 단골 (student)
    line: t('say.student.thanks', { n: 1 }), till: 30, gain: { amount: 30, tip: 0, tipLabel: '' },
  });
  return `<div class="shop-scene onb-shop" data-phase="happy"><svg class="shop-svg" viewBox="0 90 400 400" aria-hidden="true">${svg}</svg></div>`;
}

function phoneArt(/** @type {any} */ th) {
  return `<div class="onb-phone" aria-hidden="true"><span class="onb-notch"></span>${breadThumb(th, 'croissant')}</div>`;
}

/**
 * 온보딩 다섯 장. 다 보거나 건너뛰면 onDone
 * @param {any} th  지금 톤
 * @param {(finished: boolean) => void} onDone  finished: 끝까지 보고 시작하기 (false면 건너뛰기)
 */
export function openOnboarding(th, onDone) {
  const slides = [
    { art: ovenArt(th, 'onb1', 0.75), k: 1 },
    { art: breadsArt(th), k: 2 },
    { art: ovenArt(th, 'onb3', 0.45, true), k: 3 },
    { art: shopArt(th), k: 4 },
    { art: phoneArt(th), k: 5, list: true },
  ];
  const last = slides.length - 1;
  const el = document.createElement('div');
  el.className = 'onb';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', t('onb.label'));
  el.innerHTML = `
    <div class="onb-top">
      <div class="onb-dots" aria-hidden="true">${slides.map(() => '<i></i>').join('')}</div>
      <button class="onb-skip" type="button">${t('onb.skip')}</button>
    </div>
    <div class="onb-track">${slides.map((s, i) => `
      <section class="onb-slide" aria-hidden="true" data-i="${i}">
        <div class="onb-art">${s.art}</div>
        <div class="onb-copy">
          <h2>${esc(t(`onb.${s.k}.t`)).replace('\n', '<br>')}</h2>
          <p>${esc(t(`onb.${s.k}.d`))}</p>
          ${s.list ? `<ul>${[1, 2].map((n) => `<li>${esc(t(`onb.5.l${n}`))}</li>`).join('')}</ul>` : ''}
        </div>
      </section>`).join('')}</div>
    <div class="onb-foot"><button class="cta onb-next" type="button"></button></div>`;
  document.body.append(el);
  document.querySelector('.app')?.setAttribute('inert', '');

  const track = /** @type {HTMLElement} */ (el.querySelector('.onb-track'));
  const next = /** @type {HTMLButtonElement} */ (el.querySelector('.onb-next'));
  let i = 0;
  function show(n) {
    i = Math.max(0, Math.min(last, n));
    track.style.setProperty('--i', String(i));
    el.querySelectorAll('.onb-slide').forEach((s, k) => { s.classList.toggle('on', k === i); s.setAttribute('aria-hidden', String(k !== i)); });
    el.querySelectorAll('.onb-dots i').forEach((d, k) => d.classList.toggle('on', k === i));
    next.textContent = i === last ? t('onb.start') : t('onb.next');
    /** @type {HTMLElement} */ (el.querySelector('.onb-skip')).style.visibility = i === last ? 'hidden' : '';
  }
  function close() {
    document.querySelector('.app')?.removeAttribute('inert');
    el.classList.add('leaving');
    const done = () => { el.remove(); };
    if (reduce.matches) done(); else el.addEventListener('transitionend', done, { once: true });
    setTimeout(done, 600);
    document.removeEventListener('keydown', onKey);
    onDone(i === last);
  }
  const onKey = (/** @type {KeyboardEvent} */ e) => {
    if (e.key === 'ArrowRight') show(i + 1);
    else if (e.key === 'ArrowLeft') show(i - 1);
    else if (e.key === 'Escape') close();
  };
  document.addEventListener('keydown', onKey);
  next.addEventListener('click', () => (i === last ? close() : show(i + 1)));
  el.querySelector('.onb-skip')?.addEventListener('click', close);

  // 손가락으로 옆으로 밀어 넘기기
  let sx = 0, sy = 0, sid = -1;
  track.addEventListener('pointerdown', (e) => { sid = e.pointerId; sx = e.clientX; sy = e.clientY; });
  track.addEventListener('pointerup', (e) => {
    if (e.pointerId !== sid) return;
    sid = -1;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) show(i + (dx < 0 ? 1 : -1));
  });
  show(0);
  requestAnimationFrame(() => el.classList.add('in'));
  // 포커스는 대화상자 자체에 (버튼에 주면 첫 장부터 포커스 테두리가 보인다)
  el.tabIndex = -1;
  el.focus({ preventScroll: true });
}

// ---------- 입장: 문 종이 흔들리며 인사 ----------
// 종 그림 (좌표: 매단 고리 아래 종 몸통, 가운데 원점). 둘 다 viewBox 0 0 120 140, 흔들리는 축은 (60, 6)
const BELL = 'M-36 26 C-36 -10 -22 -40 0 -40 C22 -40 36 -10 36 26 Z';

/** 모던: 황동 그라데이션 + 반사광 */
function modernBell() {
  return `<svg class="welcome-bell" viewBox="0 0 120 140" aria-hidden="true">
    <defs><linearGradient id="wb-brass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9c7434"/><stop offset=".32" stop-color="#f6dc9c"/><stop offset=".55" stop-color="#d9ad5c"/><stop offset="1" stop-color="#8a6328"/></linearGradient></defs>
    <g class="welcome-swing"><g transform="translate(60 80)">
      <path d="M0 -74 V-40" stroke="#a8874f" stroke-width="3"/>
      <path d="${BELL}" fill="url(#wb-brass)"/>
      <path d="M-44 26 H44" stroke="#8a6328" stroke-width="5" stroke-linecap="round"/>
      <path d="M-20 8 C-20 -14 -13 -30 -4 -33" fill="none" stroke="#fff6dc" stroke-width="3.5" stroke-linecap="round" opacity=".7"/>
      <circle cx="0" cy="36" r="7" fill="#7a5626"/>
    </g></g>
  </svg>`;
}

/** 선: 앱의 빵·오븐처럼 손떨림 잉크 선 + 번진 수채 한 방울 + 그늘 해칭, 양옆에 딸랑 소리 자국 */
function lineBell() {
  const INK = '#2b2521';
  // 오른쪽 그늘: 종 몸통 안에 비스듬한 해칭
  let hatch = '';
  for (let x = 10; x <= 40; x += 3.6) hatch += `M${x} -44 L${x - 9} 30 `;
  return `<svg class="welcome-bell" viewBox="0 0 120 140" aria-hidden="true">
    <defs>
      <filter id="wb-wob" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="5" result="t"/>
        <feDisplacementMap in="SourceGraphic" in2="t" scale="2.6" xChannelSelector="R" yChannelSelector="G"/>
      </filter>
      <filter id="wb-wash" x="-20%" y="-20%" width="140%" height="140%">
        <feTurbulence type="fractalNoise" baseFrequency=".06" numOctaves="3" seed="8" result="t"/>
        <feDisplacementMap in="SourceGraphic" in2="t" scale="9" xChannelSelector="R" yChannelSelector="G"/>
      </filter>
      <clipPath id="wb-body"><path d="${BELL}" transform="translate(60 80)"/></clipPath>
    </defs>
    <g class="welcome-swing">
      <g transform="translate(60 80)">
        <path d="M-30 22 C-32 -8 -20 -34 2 -36 C24 -34 34 -6 33 22 Z" transform="translate(3 3)" fill="#efb866" opacity=".5" filter="url(#wb-wash)" style="mix-blend-mode:multiply"/>
      </g>
      <g clip-path="url(#wb-body)"><path d="${hatch}" transform="translate(60 80)" stroke="${INK}" stroke-width=".9" opacity=".4" fill="none" stroke-linecap="round" filter="url(#wb-wob)"/></g>
      <g transform="translate(60 80)" filter="url(#wb-wob)" fill="none" stroke="${INK}" stroke-linecap="round" stroke-linejoin="round">
        <path d="M0 -74 V-41" stroke-width="2.2"/>
        <circle cx="0" cy="-48" r="5" stroke-width="2"/>
        <path d="${BELL}" stroke-width="2.4"/>
        <path d="M-34 24 C-34 -8 -21 -37 1 -38" stroke-width="1" opacity=".45"/>
        <path d="M-44 26 Q0 22 44 26" stroke-width="2.6"/>
        <path d="M-22 -14 Q0 -19 22 -14" stroke-width="1.1" opacity=".55"/>
        <circle cx="0" cy="36" r="6.5" fill="${INK}" stroke="none"/>
      </g>
    </g>
    <g class="welcome-ring" filter="url(#wb-wob)" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round">
      <path d="M12 56 q-6 12 0 24"/><path d="M4 50 q-9 18 0 36" opacity=".6"/>
      <path d="M108 56 q6 12 0 24"/><path d="M116 50 q9 18 0 36" opacity=".6"/>
    </g>
  </svg>`;
}

/**
 * @param {string} tone  톤 id (line · modern)
 * @param {() => void} [ring]  종소리 (낼 수 있을 때만 부른다)
 * @param {() => void} [onClose]  인사가 사라진 뒤 (처음 온 사람은 이어서 온보딩)
 */
export function showWelcome(tone, ring, onClose) {
  const modern = tone === 'modern';
  const el = document.createElement('div');
  el.className = 'welcome';
  el.setAttribute('role', 'status');
  el.innerHTML = `
    ${modern ? modernBell() : lineBell()}
    <p class="welcome-text">${esc(t('welcome'))}</p>`;
  document.body.append(el);
  const close = () => {
    if (el.classList.contains('leaving')) return;
    el.classList.add('leaving');
    setTimeout(() => { el.remove(); onClose?.(); }, reduce.matches ? 0 : 420);
  };
  el.addEventListener('pointerdown', close);
  setTimeout(close, 2400); // 종(0초) → 멘트가 올라옴(0.6초) → 읽을 틈 → 사라짐
  ring?.();
}

// ---------- 코치마크: 가리키는 말풍선 하나 ----------
let coachEl = /** @type {HTMLElement|null} */ (null);
let coachOff = () => {};

/** 지금 떠 있는 코치마크를 닫는다 */
export function hideCoach() {
  coachOff();
  coachOff = () => {};
  if (!coachEl) return;
  const el = coachEl;
  coachEl = null;
  el.classList.remove('show');
  setTimeout(() => el.remove(), 300);
}

/**
 * target을 가리키는 말풍선을 띄운다. 아무 데나 누르거나 ms가 지나면 닫힌다
 * @param {Element} target
 * @param {string} text
 * @param {number} [ms]
 */
export function showCoach(target, text, ms = 6000) {
  hideCoach();
  const el = document.createElement('div');
  el.className = 'coach';
  el.setAttribute('role', 'status');
  el.textContent = text;
  document.body.append(el);
  coachEl = el;
  const place = () => {
    const r = target.getBoundingClientRect();
    const w = el.offsetWidth, h = el.offsetHeight, gap = 12;
    const below = r.top - h - gap < 60;            // 위에 자리가 없으면 아래에
    const x = Math.max(12, Math.min(innerWidth - w - 12, r.left + r.width / 2 - w / 2));
    el.style.left = `${x}px`;
    el.style.top = `${below ? r.bottom + gap : r.top - h - gap}px`;
    el.style.setProperty('--arrow', `${r.left + r.width / 2 - x}px`);
    el.classList.toggle('below', below);
  };
  place();
  requestAnimationFrame(() => el.classList.add('show'));
  const timer = setTimeout(hideCoach, ms);
  const onDown = () => hideCoach();
  addEventListener('resize', place);
  setTimeout(() => document.addEventListener('pointerdown', onDown, { capture: true }), 0);
  coachOff = () => { clearTimeout(timer); removeEventListener('resize', place); document.removeEventListener('pointerdown', onDown, { capture: true }); };
}
