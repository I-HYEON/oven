import { BREADS, makeBread } from '../src/bake/bread.js';
import { makeTopBread, TOP_BOX } from '../src/bake/top.js';
import { THEME_LIST as THEMES } from '../src/render/themes/index.js';
import { layout, MAX_TRAYS, TRAY_GAP } from '../src/render/oven.js';
import { clamp } from '../src/core/util.js';
import { shopMarkup, SHOP_VIEW, CASE_SLOTS } from '../src/render/shop.js';

const NAMES = { cookie: '쿠키', croissant: '크루아상', baguette: '바게트', boule: '캄파뉴' };

const PLAY_SECONDS = 14;          // 재생 시 반죽→완성까지 걸리는 시간
const SHELF = [
  { type: 'baguette', x: 70, s: 0.4 },
  { type: 'boule', x: 160, s: 0.46 },
  { type: 'croissant', x: 252, s: 0.4 },
  { type: 'cookie', x: 340, s: 0.34 },
];
const NEXT_TYPE = ['croissant', 'cookie', 'boule', 'baguette']; // 트레이를 추가할 때 기본으로 넣을 빵

const newSeed = () => (Math.random() * 2 ** 31) | 0;

const state = {
  trays: [{ type: 'baguette', seed: newSeed() }],
  active: 0,         // 빵 종류 버튼이 바꾸는 트레이
  p: 0.38,
  shelfSeed: newSeed(),
  playing: false,
  door: false,       // 버튼으로 연 문
  hidden: false,     // 탭을 떠나서 열린 문
  heat: 1,
};
const doorOpen = () => state.door || state.hidden;

// ---------- DOM ----------
const $ = (s) => document.querySelector(s);
const grid = $('#grid'), slider = $('#progress'), pval = $('#pval'), caption = $('#caption');
const playBtn = $('#play'), doorBtn = $('#door');
const trayCount = $('#tray-count'), trayMinus = $('#tray-minus'), trayPlus = $('#tray-plus');

const segs = $('#breads');
for (const [key, b] of Object.entries(BREADS)) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.setAttribute('role', 'radio');
  btn.dataset.type = key;
  btn.innerHTML = `${NAMES[key]}<small>${b.minutes}분</small>`;
  btn.addEventListener('click', () => { state.trays[state.active].type = key; syncSeg(); renderBread(); });
  segs.appendChild(btn);
}
function syncSeg() {
  const t = state.trays[state.active].type;
  for (const b of segs.children) b.setAttribute('aria-checked', String(b.dataset.type === t));
}

const cards = THEMES.map((t, i) => {
  const u = `t${i}`;
  const el = document.createElement('article');
  el.className = 'card';
  el.style.setProperty('--card-bg', t.bg);
  el.style.setProperty('--card-ink', t.ink);
  el.style.setProperty('--card-sub', t.sub);
  el.innerHTML = `
    <header><h2>${t.name}<span>${t.ko}</span></h2></header>
    <p>${t.desc}</p>
    <svg class="oven" role="img" aria-label="${t.name} 스타일 오븐"></svg>
    <div class="shelf-label">진열대</div>
    <svg class="shelf" viewBox="0 30 400 64" aria-label="구운 빵 진열대">
      <defs>${t.defs(u + 's')}</defs>
      ${t.shelf(u + 's')}
      <g class="shelf-breads"></g>
    </svg>`;
  grid.appendChild(el);
  return { t, u, el, oven: el.querySelector('.oven'), shelf: el.querySelector('.shelf-breads') };
});

// 위에서 본 모습 카드: 큰 트레이 하나 + 네 가지 빵 작은 트레이
const VB = `${TOP_BOX.x} ${TOP_BOX.y} ${TOP_BOX.w} ${TOP_BOX.h}`;
const topCards = THEMES.map((t, i) => {
  const u = `tp${i}`;
  const el = document.createElement('article');
  el.className = 'card top-card';
  el.style.setProperty('--card-bg', t.bg);
  el.style.setProperty('--card-ink', t.ink);
  el.style.setProperty('--card-sub', t.sub);
  el.innerHTML = `
    <header><h2>${t.name}<span>${t.ko}</span></h2></header>
    <svg class="top-big" viewBox="${VB}" role="img" aria-label="${t.name} 위에서 본 빵">
      <defs>${t.defs(u)}</defs>${t.tray(u, TOP_BOX)}<g class="tb"></g>${t.light(u, TOP_BOX)}
    </svg>
    <div class="top-row">${Object.keys(BREADS).map((k) => `
      <figure><svg viewBox="${VB}" aria-label="${NAMES[k]}"><defs>${t.defs(u + k)}</defs>${t.tray(u + k, TOP_BOX)}<g class="tb" data-type="${k}"></g>${t.light(u + k, TOP_BOX)}</svg>
      <figcaption>${NAMES[k]}</figcaption></figure>`).join('')}
    </div>`;
  document.querySelector('#topgrid').appendChild(el);
  return { t, u, big: el.querySelector('.top-big .tb'), small: [...el.querySelectorAll('.top-row .tb')] };
});

function renderTop() {
  const tr = state.trays[state.active];
  const g = makeTopBread(tr.type, tr.seed, state.p);
  for (const c of topCards) {
    c.big.innerHTML = c.t.bread(g, c.u);
    c.small.forEach((el, i) => {
      const k = el.dataset.type;
      el.innerHTML = c.t.bread(makeTopBread(k, state.shelfSeed + 977 * (i + 1), state.p), c.u + k);
    });
  }
}

// ---------- 렌더 ----------
// 오븐 뼈대는 트레이 개수가 바뀔 때만 다시 만든다
function buildOvens() {
  const L = layout(state.trays.length);
  for (const c of cards) {
    const { t, u } = c;
    c.oven.setAttribute('viewBox', `0 0 400 ${L.H}`);
    c.oven.innerHTML = `
      <defs>${t.defs(u)}<clipPath id="${u}-wc"><rect x="55" y="87" width="290" height="${L.winH}" rx="13"/></clipPath></defs>
      ${t.back(u, L)}
      <g clip-path="url(#${u}-wc)">
        ${L.trays.map((y, i) => `<g class="bread" data-i="${i}" transform="translate(200 ${y})"></g>`).join('')}
      </g>
      ${t.front(u, L)}
      ${L.n > 1 ? L.trays.map((y, i) => `<rect class="tray-hit" data-i="${i}" x="55" y="${y - TRAY_GAP + 6}" width="290" height="${TRAY_GAP}" fill="transparent"><title>${i + 1}번 트레이 선택</title></rect>`).join('') : ''}`;
    c.breads = [...c.oven.querySelectorAll('.bread')];
    c.trayEls = [...c.oven.querySelectorAll('.tray')];
    c.hand = c.oven.querySelector('.dial-hand');
    c.el.classList.toggle('multi', L.n > 1);
  }
  trayCount.textContent = String(L.n);
  trayMinus.disabled = L.n <= 1;
  trayPlus.disabled = L.n >= MAX_TRAYS;
  syncActive();
}

function syncActive() {
  for (const c of cards) c.trayEls.forEach((el, i) => el.classList.toggle('on', i === state.active));
  syncSeg();
}

function renderBread() {
  const gs = state.trays.map((tr) => makeBread(tr.type, tr.seed, state.p));
  for (const c of cards) {
    gs.forEach((g, i) => { c.breads[i].innerHTML = c.t.bread(g, c.u); });
    if (c.hand) {
      const [cx, cy] = c.hand.dataset.c.split(' ');
      // 다이얼은 남은 시간을 가리키며 0으로 돌아간다
      c.hand.setAttribute('transform', `rotate(${(-140 + 280 * (1 - state.p)).toFixed(1)} ${cx} ${cy})`);
    }
  }
  const pct = Math.round(state.p * 100);
  slider.value = String(Math.round(state.p * 1000));
  slider.style.setProperty('--fill', `${pct}%`);
  pval.textContent = `${pct}%`;
  renderTop();
  updateCaption();
}

function renderShelf() {
  for (const c of cards) {
    c.shelf.innerHTML = SHELF.map((s, i) => {
      const g = makeBread(s.type, state.shelfSeed + 977 * (i + 1), 1);
      return `<g transform="translate(${s.x} 80) scale(${s.s})">${c.t.bread(g, c.u + 's')}</g>`;
    }).join('');
  }
}

function setHeat(h) {
  state.heat = h;
  for (const c of cards) c.el.style.setProperty('--heat', h.toFixed(3));
}

function stageText(p) {
  if (p <= 0.02) return '말랑한 반죽이 오븐에 들어갈 준비를 해요';
  if (p < 0.3) return '반죽이 부풀어 오르는 중';
  if (p < 0.55) return '고소한 냄새가 나기 시작해요';
  if (p < 0.85) return '노릇노릇 색이 올라와요';
  if (p < 1) return '거의 다 됐어요';
  return '땡! 다 구워졌어요';
}

function updateCaption() {
  let text = stageText(state.p);
  let cold = false;
  if (doorOpen()) { text = state.hidden ? '탭을 떠나서 오븐 문이 열렸어요. 열이 빠져나가는 중…' : '오븐 문이 열려 있어요. 열이 빠져나가는 중…'; cold = true; }
  else if (state.playing && state.heat < 0.92) text = '다시 예열하는 중…';
  caption.textContent = text;
  caption.classList.toggle('cold', cold);
  document.title = doorOpen() ? '🔥 오븐 문이 열려 있어요' : state.playing ? `oven · ${Math.round(state.p * 100)}% 굽는 중` : 'oven · style lab';
}

// ---------- 루프: 굽기 + 열 ----------
let last = 0, raf = 0;
function tick(now) {
  const dt = Math.min(0.1, (now - last) / 1000 || 0);
  last = now;
  const target = doorOpen() ? 0.12 : 1;
  const rate = doorOpen() ? 1.6 : 0.9; // 식는 건 빠르고, 예열은 느리게
  const h = state.heat + (target - state.heat) * Math.min(1, dt * rate);
  setHeat(Math.abs(h - target) < 0.002 ? target : h);

  if (state.playing && !doorOpen() && state.heat > 0.92) {
    state.p = clamp(state.p + dt / PLAY_SECONDS);
    if (state.p >= 1) { state.playing = false; syncPlay(); }
    renderBread();
  } else updateCaption();

  if (state.playing || state.heat !== target) raf = requestAnimationFrame(tick);
  else raf = 0;
}
function kick() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } }

// ---------- 입력 ----------
function syncPlay() { playBtn.textContent = state.playing ? '일시정지' : state.p >= 1 ? '다시 굽기' : '굽기 재생'; }
function togglePlay() {
  if (!state.playing && state.p >= 1) state.p = 0;
  state.playing = !state.playing;
  syncPlay(); renderBread(); kick();
}
function toggleDoor() {
  state.door = !state.door;
  doorBtn.setAttribute('aria-pressed', String(state.door));
  doorBtn.textContent = state.door ? '오븐 문 닫기' : '오븐 문 열기';
  updateCaption(); kick();
}
function reroll() {
  for (const tr of state.trays) tr.seed = newSeed();
  state.shelfSeed = newSeed();
  renderBread(); renderShelf(); if (typeof renderShop === "function") renderShop();
}
function setTrays(n) {
  n = clamp(n, 1, MAX_TRAYS);
  const added = n > state.trays.length;
  while (state.trays.length < n) {
    const used = new Set(state.trays.map((t) => t.type));
    const type = NEXT_TYPE.find((t) => !used.has(t)) || 'cookie';
    state.trays.push({ type, seed: newSeed() });
  }
  state.trays.length = n;
  state.active = added ? n - 1 : Math.min(state.active, n - 1); // 방금 넣은 트레이를 선택
  buildOvens(); renderBread(); setHeat(state.heat);
}

slider.addEventListener('input', () => {
  state.p = Number(slider.value) / 1000;
  if (state.playing) { state.playing = false; syncPlay(); }
  renderBread();
});
playBtn.addEventListener('click', togglePlay);
doorBtn.addEventListener('click', toggleDoor);
$('#reroll').addEventListener('click', reroll);
trayMinus.addEventListener('click', () => setTrays(state.trays.length - 1));
trayPlus.addEventListener('click', () => setTrays(state.trays.length + 1));
grid.addEventListener('click', (e) => {
  const hit = e.target.closest('.tray-hit');
  if (!hit) return;
  state.active = Number(hit.dataset.i);
  syncActive();
  renderTop();
});

document.addEventListener('keydown', (e) => {
  if (e.target.closest('input') && e.key !== ' ') return;
  if (e.key === ' ') { e.preventDefault(); togglePlay(); }
  else if (e.key === 'd' || e.key === 'D') toggleDoor();
  else if (e.key === 'r' || e.key === 'R') reroll();
});

// 핵심 컨셉: 탭이 숨겨지면 오븐 문이 열린다.
// 숨겨진 동안은 화면이 멈추므로, 돌아왔을 때 떠나 있던 시간만큼 식혀 놓는다.
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  state.hidden = document.visibilityState === 'hidden';
  if (state.hidden) hiddenAt = performance.now();
  else {
    const away = (performance.now() - hiddenAt) / 1000;
    setHeat(0.12 + (state.heat - 0.12) * Math.exp(-away * 1.6));
  }
  updateCaption(); kick();
});

buildOvens(); syncPlay(); renderBread(); renderShelf(); setHeat(1);

// ---------- 나만의 베이커리 ----------
const LINES = ['겉이 바삭한 바게트 있어요?', '오늘은 뭐가 맛있어요?', '노릇한 걸로 하나 주세요.', '크루아상 남았나요?', '덜 구운 것도 괜찮아요. 말랑한 게 좋아서.'];
const SHOP_BREADS = ['baguette', 'boule', 'croissant', 'cookie', 'baguette'];
const shop = { hour: new Date().getHours() + new Date().getMinutes() / 60, open: true, cust: newSeed(), phase: 'counter' };
const shopGrid = document.querySelector('#shopgrid');
const shopCards = THEMES.map((t, i) => {
  const el = document.createElement('article');
  el.className = `card shop-card shop-${t.id}`;
  el.style.setProperty('--card-bg', t.bg);
  el.style.setProperty('--card-ink', t.ink);
  el.style.setProperty('--card-sub', t.sub);
  el.innerHTML = `<header><h2>${t.name}<span>${t.ko}</span></h2></header>
    <svg class="shop" viewBox="0 0 ${SHOP_VIEW.w} ${SHOP_VIEW.h}" role="img" aria-label="${t.name} 가게"></svg>`;
  shopGrid.appendChild(el);
  return { t, u: `sh${i}`, el, svg: el.querySelector('.shop') };
});
const hourInput = /** @type {HTMLInputElement} */ (document.querySelector('#shopHour'));
const fmtHour = (h) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
function renderShop() {
  hourInput.value = String(Math.round(shop.hour * 10));
  document.querySelector('#shopHourVal').textContent = fmtHour(shop.hour);
  const openBtn = document.querySelector('#shopOpen');
  openBtn.textContent = shop.open ? '영업 중' : '굽는 중 (닫힘)';
  openBtn.setAttribute('aria-pressed', String(shop.open));
  const breads = SHOP_BREADS.slice(0, CASE_SLOTS).map((type, i) => ({ type, seed: state.shelfSeed + 131 * (i + 1), p: i === 4 ? 0.55 : 1 }));
  const line = shop.open && shop.phase === 'counter' ? LINES[shop.cust % LINES.length] : '';
  for (const c of shopCards) {
    c.svg.innerHTML = shopMarkup(c.t, c.u, { hour: shop.hour, open: shop.open, breads, customer: shop.cust, line });
    c.el.dataset.phase = shop.open ? shop.phase : 'closed';
  }
}
hourInput.addEventListener('input', () => { shop.hour = Number(hourInput.value) / 10; renderShop(); });
document.querySelector('#shopNow').addEventListener('click', () => { const d = new Date(); shop.hour = d.getHours() + d.getMinutes() / 60; renderShop(); });
document.querySelector('#shopOpen').addEventListener('click', () => { shop.open = !shop.open; renderShop(); });
let shopTimer = 0;
function comeIn() {
  if (!shop.open) return;
  clearTimeout(shopTimer);
  shop.phase = 'street'; renderShop();
  shopTimer = window.setTimeout(() => { shop.phase = 'door'; renderShop();
    shopTimer = window.setTimeout(() => { shop.phase = 'enter'; renderShop();
      shopTimer = window.setTimeout(() => { shop.phase = 'counter'; renderShop(); }, 1600); }, 1500); }, 2600);
}
document.querySelector('#shopCome').addEventListener('click', comeIn);
document.querySelector('#shopNew').addEventListener('click', () => { shop.cust = newSeed(); comeIn(); });
renderShop();
