import { BREADS, makeBread } from '../src/bake/bread.js';
import { makeTopBread, TOP_BOX } from '../src/bake/top.js';
import { THEME_LIST as THEMES } from '../src/render/themes/index.js';
import { layout, MAX_TRAYS, TRAY_GAP } from '../src/render/oven.js';
import { clamp, mulberry32 } from '../src/core/util.js';
import { shopMarkup, typeOut, SHOP_VIEW } from '../src/render/shop.js';
import { person } from '../src/render/people.js';
import { nextCustomer, offer, isStale, groupCase } from '../src/shop/rules.js';
import { favicon, FAV_STATES, favUrl } from '../src/ui/favicon.js';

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
  el.className = `card theme-${t.id}`;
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
      <defs>${t.defs(u)}<clipPath id="${u}-wc"><rect x="55" y="87" width="290" height="${L.winH}" rx="${t.winR ?? 13}"/></clipPath></defs>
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
  renderBread(); renderShelf(); 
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
// 손님이 찾는 빵을 진열장에서 눌러 건넨다. 원하던 빵이면 팁을 얹어 사 가고, 아니면 그냥 간다.
// 대사: ask 묻기 / thanks 사 감 / none 없다고 했을 때 / no.이유 안 살 때 (없는 이유는 공통 대사)
const NO = {
  type: '아, 제가 찾던 건 그게 아니에요.',
  stale: '이건 좀... 오래된 것 같아요...',
  fresh: '이렇게 멀쩡한 걸 새 모이로 줄 순 없지.',
  soft: '이건 좀 덜 익었네요.',
  firm: '너무 바삭하네요… 말랑한 게 좋은데.',
};
const SAY = {
  commuter: { ask: '노릇한 걸로 아무거나요, 빨리요!', thanks: '딱이에요. 다녀오겠습니다!', none: '아, 늦겠다. 내일 또 올게요!', no: { soft: '노릇한 게 좋은데… 아쉽다.', stale: '아, 이건 좀... 오래됐네요...' } },
  grandpa: { ask: '겉이 바삭한 바게트 있나?', thanks: '그래, 이 소리지.', none: '바게트가 없다고? 내일 다시 오지.', no: { type: '난 바게트만 먹는다네.', soft: '바게트는 바삭해야지.', stale: '이건 좀 오래된 것 같구먼.' } },
  student: { ask: '덜 구운 말랑한 거 있어요?', thanks: '이거예요, 이 말랑함!', none: '그럼 다음에 올게요. 시험 끝나고요!', no: { stale: '이건 좀 오래된 것 같은데요…' } },
  kid: { ask: '쿠키 있어요?', thanks: '와, 쿠키다!', none: '쿠키 없어요…? 내일 또 올래요.', no: { type: '이거 쿠키 아니잖아요!', stale: '이거... 오래된 거 같아요...' } },
  grandma: { ask: '비둘기 줄 묵은 빵 있수?', thanks: '아이고, 고마워라.', none: '없으면 됐수. 비둘기들도 내일 오겠지.', no: {} },
  schoolgirl: { ask: '크루아상 있어요? 바삭한 걸로요!', thanks: '와, 맛있겠다! 또 올게요~', none: '헉, 다 팔렸어요? 다음에 또 올게요!', no: { type: '오늘은 크루아상 먹고 싶었는데…', soft: '조금 더 바삭한 게 좋아요.', stale: '헉, 이건 좀 오래된 것 같아요…' } },
};
const PASSER = [
  { ask: '오늘은 뭐가 맛있어요?', thanks: '잘 먹을게요!', none: '그럼 다음에 들를게요.', no: {} },
  { ask: '쿠키 있나요?', thanks: '고마워요!', none: '아쉽네요. 다음에 올게요.', no: { type: '아..전 쿠키를 찾고 있는데' } },
  { ask: '크루아상 남았어요?', thanks: '결이 살아 있네요.', none: '크루아상은 다음에 먹어야겠네요.', no: { type: '크루아상이 먹고 싶었는데…' } },
  { ask: '바게트 하나 주세요.', thanks: '좋네요, 고마워요.', none: '그럼 다음에 올게요.', no: { type: '아..전 바게트를 찾고 있는데' } },
  { ask: '캄파뉴 있어요?', thanks: '묵직하니 좋네요.', none: '캄파뉴는 다음에 사야겠어요.', no: { type: '아..전 캄파뉴를 찾고 있는데' } },
];
const lines = (c) => SAY[c.id] ?? PASSER[Number(c.id.split('-')[1])];
const noLine = (c, reason) => lines(c).no[reason] ?? NO[reason];
const NAME = { commuter: '출근길 회사원', grandpa: '바게트 할아버지', student: '말랑파 학생', kid: '쿠키 사러 온 아이', grandma: '비둘기 할머니', schoolgirl: '여고생' };

// 견본 진열장: 결과와 날짜가 골고루 섞이게
function sampleCase() {
  const r = mulberry32(newSeed());
  const plan = [
    ['baguette', 'golden', 0], ['baguette', 'golden', 0], ['baguette', 'underbaked', 0],
    ['boule', 'golden', 0], ['croissant', 'early', 0], ['croissant', 'golden', 0], ['croissant', 'golden', 0],
    ['croissant', 'golden', 3], ['cookie', 'uneven', 0], ['cookie', 'uneven', 0], ['cookie', 'uneven', 0], ['cookie', 'golden', 0],
  ];
  return plan.map(([type, result, ageDays], i) => ({
    id: `c${i}-${(r() * 1e6) | 0}`, type, result, ageDays, seed: (r() * 2 ** 31) | 0, endedAt: i,
    bakedMs: (result === 'golden' || result === 'uneven' ? 1 : result === 'early' ? 0.8 : 0.45) * { cookie: 15, croissant: 25, baguette: 50, boule: 90 }[type] * 60000,
  }));
}
const lookP = (b) => (b.result === 'golden' || b.result === 'uneven' ? 1 : b.result === 'early' ? 0.8 : b.result === 'underbaked' ? 0.45 : 0.6);

const shop = {
  hour: new Date().getHours() + new Date().getMinutes() / 60, open: true,
  phase: 'gone', cust: /** @type {any} */ (null), lastId: '', line: '',
  cases: sampleCase(), till: 0, gain: 0, log: /** @type {string[]} */ ([]), spoken: Promise.resolve(),
};
const shopRng = mulberry32(newSeed());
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
const shopLog = document.querySelector('#shopLog');
const fmtHour = (h) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;

function renderShop() {
  hourInput.value = String(Math.round(shop.hour * 10));
  document.querySelector('#shopHourVal').textContent = fmtHour(shop.hour);
  const openBtn = document.querySelector('#shopOpen');
  openBtn.textContent = shop.open ? '영업 중' : '굽는 중 (닫힘)';
  openBtn.setAttribute('aria-pressed', String(shop.open));
  const trays = groupCase(shop.cases).map((tr) => ({
    type: tr.type,
    piles: tr.piles.map((p) => ({ key: p.key, type: p.type, stale: p.stale, n: p.ids.length, breads: p.items.map((b) => ({ type: b.type, seed: b.seed, p: lookP(b) })) })),
  }));
  const talking = ['counter', 'happy', 'decline'].includes(shop.phase);
  for (const c of shopCards) {
    c.svg.innerHTML = shopMarkup(c.t, c.u, {
      hour: shop.hour, open: shop.open, trays, who: shop.cust?.look, line: talking ? shop.line : '',
      till: shop.till, gain: shop.gain ? { amount: shop.gain, tip: 0, tipLabel: '' } : null, noLabel: shop.phase === 'counter' ? '지금은 없어요' : '',
    });
    c.el.dataset.phase = shop.open ? shop.phase : 'closed';
    if (talking && shop.open) {
      const done = typeOut(c.svg, shop.phase === 'counter' ? 850 : 200);
      if (c === shopCards[0]) shop.spoken = done;
    }
  }
  shop.gain = 0; // "+값"은 판 직후 한 번만
  const who = shop.cust ? (NAME[shop.cust.id] ?? '지나가는 손님') : '';
  const want = shop.cust ? describeWant(shop.cust.want) : '';
  shopLog.innerHTML = `${who ? `<b>${who}</b> · 찾는 빵: ${want}<br>` : ''}${shop.log.slice(-4).reverse().join('<br>')}`;
}
const KIND = { cookie: '쿠키', croissant: '크루아상', baguette: '바게트', boule: '캄파뉴' };
const RES = { golden: '노릇함', uneven: '얼룩', early: '조금 일찍', underbaked: '덜 익음', collapsed: '주저앉음' };
function describeWant(w) {
  const parts = [];
  if (w.type) parts.push(KIND[w.type]);
  if (w.stale) parts.push('묵은 빵');
  if (w.results) parts.push(w.results.map((r) => RES[r]).join('/'));
  return parts.join(' · ') || '아무거나';
}

let shopTimer = 0;
const later = (ms, fn) => { clearTimeout(shopTimer); shopTimer = window.setTimeout(fn, ms); };
function comeIn() {
  if (!shop.open || !shop.cases.length) { shop.phase = 'gone'; shop.cust = null; renderShop(); return; }
  shop.cust = nextCustomer(shop.hour, shop.cases, shopRng, shop.lastId);
  shop.lastId = shop.cust.id;
  const MANY = { 2: '두 개 주세요.', 3: '세 개 주세요.', 4: '네 개 주세요.' };
  shop.line = lines(shop.cust).ask + ((shop.cust.n || 1) > 1 ? ' ' + MANY[shop.cust.n] : '');
  shop.phase = 'street'; renderShop();
  later(2600, () => { shop.phase = 'door'; renderShop();
    later(1500, () => { shop.phase = 'enter'; renderShop();
      later(1600, () => { shop.phase = 'counter'; renderShop(); }); }); });
}
// 손님은 할 말을 다 하고 잠시 뒤 나간다
function leave() {
  const me = shop.spoken;
  me.then(() => { if (shop.spoken === me) later(1400, () => { shop.phase = 'gone'; renderShop(); later(1800, comeIn); }); });
}
function sayNone() {
  if (shop.phase !== 'counter') return;
  shop.line = lines(shop.cust).none; shop.phase = 'decline';
  shop.log.push(`${NAME[shop.cust.id] ?? '지나가는 손님'}에게 지금은 없다고 했다`);
  renderShop(); leave();
}
function hand(key) {
  if (shop.phase !== 'counter') return;
  const pile = groupCase(shop.cases).flatMap((tr) => tr.piles).find((p) => p.key === key);
  const b = pile?.items[0];
  if (!b) return;
  const res = offer(shop.cust, b);
  const who = NAME[shop.cust.id] ?? '지나가는 손님';
  if (res.sold) {
    // 찾는 개수만큼 (무더기에 그만큼 없으면 있는 만큼)
    const take = pile.items.slice(0, Math.max(1, shop.cust.n || 1));
    const amount = take.reduce((s, it) => { const r = offer(shop.cust, it); return s + (r.sold ? r.amount : 0); }, 0);
    shop.cases = shop.cases.filter((x) => !take.includes(x));
    shop.till += amount; shop.gain = amount;
    shop.line = lines(shop.cust).thanks; shop.phase = 'happy';
    shop.log.push(`${who}에게 ${KIND[b.type]}(${RES[b.result]}${isStale(b) ? ', 묵음' : ''}) ×${take.length} ${amount}`);
  } else {
    shop.line = noLine(shop.cust, res.reason); shop.phase = 'decline';
    shop.log.push(`${who}: ${KIND[b.type]}(${RES[b.result]}${isStale(b) ? ', 묵음' : ''}) 안 삼 · ${res.reason}`);
  }
  renderShop(); leave();
}
for (const c of shopCards) {
  c.svg.addEventListener('click', (e) => {
    const t = /** @type {Element} */ (e.target);
    if (t.closest('.say-no')) return sayNone();
    const g = t.closest('.case-pile');
    if (g) hand(g.getAttribute('data-key'));
  });
}
hourInput.addEventListener('input', () => { shop.hour = Number(hourInput.value) / 10; renderShop(); });
document.querySelector('#shopNow').addEventListener('click', () => { const d = new Date(); shop.hour = d.getHours() + d.getMinutes() / 60; renderShop(); });
document.querySelector('#shopOpen').addEventListener('click', () => {
  shop.open = !shop.open;
  if (shop.open) later(800, comeIn); else { clearTimeout(shopTimer); shop.phase = 'gone'; shop.cust = null; }
  renderShop();
});
document.querySelector('#shopCome').addEventListener('click', comeIn);
document.querySelector('#shopFill').addEventListener('click', () => { shop.cases = sampleCase(); renderShop(); if (shop.phase === 'gone') comeIn(); });
document.querySelector('#shopReset').addEventListener('click', () => { shop.till = 0; shop.log = []; renderShop(); });
renderShop();
later(1000, comeIn);

// ---------- 탭 아이콘 ----------
const FAV_LABEL = { idle: '대기', baking: '굽는 중', door: '문 열림', cooling: '완성', collapsed: '꺼짐' };
const strip = (cls) => `<div class="fav-strip ${cls}">${FAV_STATES.map((st) => `
    <figure><span class="fav-tab"><img src="${favUrl(favicon(st))}" width="16" height="16" alt=""><i>oven</i></span>
    <img class="fav-big" src="${favUrl(favicon(st))}" width="48" height="48" alt="${FAV_LABEL[st]}"><figcaption>${FAV_LABEL[st]}</figcaption></figure>`).join('')}</div>`;
document.querySelector('#favgrid').innerHTML = `<article class="fav-card">${strip('light')}${strip('dark')}</article>`;

// ---------- 손님 캐릭터 ----------
// 단골 여섯 명과 지나가는 손님 몇 명: 계산대 앞 상반신, 문간 전신, 창밖을 걷는 옆모습
const PEOPLE = [
  { seed: 11, hat: 4, hair: '#2a2a30', skin: '#f0caa9' }, { seed: 23, hat: 3, hair: '#e4dfd8', elder: 'm' }, { seed: 37, hat: 1 },
  { seed: 53, hat: 2, hair: '#e8e3dc', elder: 'f' }, { seed: 67, hat: 0, hair: '#5a3a26', skin: '#e0b08b', outfit: 'uniform' }, { seed: 88, hat: 5 },
  { seed: 7, animal: 'dog' }, { seed: 9, animal: 'cat' }, // 동물 손님 (묵은 빵을 0원에 전부 가져간다)
];
const WOB = (u) => `<filter id="${u}-wob" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="5" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="2.4" xChannelSelector="R" yChannelSelector="G"/></filter>`;
function peopleCard(tone) {
  const line = tone === 'line', modern = !line, u = `pp${tone}`;
  const W = 600, step = W / PEOPLE.length, ink = '#2b2521';
  const wall = (h) => line ? `<rect width="${W}" height="${h}" fill="#f6f0e5"/>`
    : `<rect width="${W}" height="${h}" fill="#8f7a64"/><ellipse cx="${W / 2}" cy="0" rx="${W * 0.6}" ry="${h * 0.7}" fill="#ffcf8c" opacity=".25"/>`;
  const counter = line
    ? `<rect y="176" width="${W}" height="34" fill="#efe6d6"/><g filter="url(#${u}-wob)" stroke="${ink}" fill="none"><path d="M-4 170 H${W + 4} M-4 184 H${W + 4}" stroke-width="1.6"/></g>`
    : `<rect y="176" width="${W}" height="34" fill="#2a221d"/><rect y="166" width="${W}" height="14" fill="#d7b98c"/><rect y="166" width="${W}" height="1.4" fill="#fff" opacity=".45"/>`;
  const floor = (y) => line ? `<g filter="url(#${u}-wob)"><path d="M-4 ${y} H${W + 4}" stroke="${ink}" stroke-width="1.4"/></g>` : `<rect y="${y}" width="${W}" height="30" fill="#4a3a2f"/>`;
  const svg = (h, inner) => `<svg viewBox="0 0 ${W} ${h}" class="people-svg"><defs>${WOB(u)}</defs>${inner}</svg>`;
  const row = (pose, y, s, sil) => PEOPLE.map((look, i) => `<g transform="translate(${(step * (i + 0.5)).toFixed(1)} ${y}) scale(${s})">${person(modern, look, pose, u, { key: String(i), sil })}</g>`).join('');
  const T = THEMES.find((t) => t.id === tone);
  return `<article class="card theme-${tone} people-card">
    <header><h2>${T.name}<span>${T.ko}</span></h2></header>
    <div class="label">계산대 (여기서 얼굴이 보여요)</div>${svg(210, wall(210) + row('bust', 200, 0.9) + counter)}
    <div class="label">전신 (참고)</div>${svg(240, wall(240) + floor(222) + row('stand', 222, 0.85))}
    <div class="label">문간 (${modern ? '역광 ' : ''}실루엣)</div>${svg(240, wall(240) + floor(222) + row('stand', 222, 0.85, modern ? 'rim' : 'flat'))}
    <div class="label">창밖 (걷는 실루엣)</div>${svg(120, wall(120) + floor(104) + row('walk', 104, 0.5, 'flat'))}
  </article>`;
}
document.querySelector('#peoplegrid').innerHTML = peopleCard('line') + peopleCard('modern');
