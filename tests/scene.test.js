import test from 'node:test';
import assert from 'node:assert/strict';
import { sceneView, shopMarkup, menuMarkup, hasWallMenu, SHOP_VIEW } from '../src/render/shop.js';
import { THEMES } from '../src/render/themes/index.js';
import { animal } from '../src/render/animals.js';
import { person } from '../src/render/people.js';

const close = (a, b) => Math.abs(a - b) < 1e-6;
// 핵심 구도(0 0 400 584)가 화면 안 어디에 놓이는지 (px)
const place = (v, w, h) => {
  const s = w / v.w;
  return { left: -v.x * s, top: -v.y * s, right: (SHOP_VIEW.w - v.x) * s, bottom: (SHOP_VIEW.h - v.y) * s };
};

test('빵집 화면: 그릴 범위는 화면 비율 그대로, 핵심 구도는 다 보인다', () => {
  for (const [w, h, top, bottom] of [[375, 812, 62, 12], [1024, 768, 62, 12], [1440, 900, 62, 40], [400, 584, 0, 0]]) {
    const v = sceneView(w, h, top, bottom);
    assert.ok(close(v.w / v.h, w / h), `${w}x${h} 비율`);
    const p = place(v, w, h);
    assert.ok(p.left >= -1e-6 && p.right <= w + 1e-6, `${w}x${h} 좌우가 화면 안`);
    assert.ok(p.top >= top - 1e-6 && p.bottom <= h - bottom + 1e-6, `${w}x${h} 위아래 UI를 피한다`);
  }
});

test('빵집 화면: 세로로 긴 화면은 남는 높이를 주로 위(벽)에 준다', () => {
  const v = sceneView(375, 812, 62, 12);
  const p = place(v, 375, 812);
  assert.ok(close(p.left, 0) && close(p.right, 375), '너비를 꽉 채운다');
  assert.ok(p.top - 62 > 812 - 12 - p.bottom, '위 여백이 아래보다 크다');
});

test('빵집 화면: 크기를 모르면 핵심 구도만', () => {
  assert.deepEqual(sceneView(0, 0), { x: 0, y: 0, w: 400, h: 584 });
});

test('빵집 장면: 넓은 화면에서만 메뉴판·선반·천장이 생기고, 두 톤 모두 그려진다', () => {
  const base = { hour: 10, open: true };
  for (const theme of Object.values(THEMES)) {
    const narrow = shopMarkup(theme, 'n', base);
    const wide = shopMarkup(theme, 'w', { ...base, view: sceneView(1440, 900, 62, 12) });
    const tall = shopMarkup(theme, 't', { ...base, view: sceneView(375, 812, 62, 12) });
    assert.equal((narrow.match(/class="decor"/g) || []).length, 0, `${theme.id} 기본 구도엔 소품 없음`);
    assert.equal((wide.match(/class="decor"/g) || []).length, 2, `${theme.id} 넓으면 메뉴판과 선반`);
    assert.equal((tall.match(/class="decor"/g) || []).length, 1, `${theme.id} 길면 계산대 아래 선반`);
    assert.ok(!/NaN|undefined/.test(wide + tall), `${theme.id} 좌표가 모두 숫자`);
  }
});

test('빵집 메뉴판: 넓은 벽에만 걸리고 좁으면 따로 크게 그린다. 판 값과 팁은 따로 뜬다', () => {
  const trays = [['cookie', '쿠키', 15], ['croissant', '크루아상', 25], ['baguette', '바게트', 50], ['boule', '캄파뉴', 90]]
    .map(([type, name, price]) => ({ type, name, price, piles: [] }));
  for (const theme of Object.values(THEMES)) {
    for (const [w, h, n] of [[1440, 900, 1], [375, 812, 0], [375, 667, 0], [375, 553, 0], [768, 1024, 0]]) {
      assert.equal(hasWallMenu(sceneView(w, h, 62, 12)), !!n, `${w}x${h}`);
      const svg = shopMarkup(theme, 'p', { hour: 10, open: true, trays, till: 30, view: sceneView(w, h, 62, 12), gain: { amount: 30, tip: 5, tipLabel: '팁 +5' } });
      assert.equal((svg.match(/class="menu"/g) || []).length, n, `${theme.id} ${w}x${h}`);
      assert.equal((svg.match(/>크루아상</g) || []).length, n, `${theme.id} ${w}x${h}`);
      assert.match(svg, />\+25</);
      assert.match(svg, />팁 \+5</);
      assert.ok(!/NaN|undefined/.test(svg), `${theme.id} ${w}x${h}`);
    }
    const big = menuMarkup(theme, 'm', trays);
    for (const tr of trays) assert.ok(big.includes(`>${tr.name}<`) && big.includes(`>${tr.price}<`), `${theme.id} ${tr.name}`);
    assert.ok(!/NaN|undefined/.test(big), theme.id);
  }
});

test('동물 손님: 강아지·고양이 × 세 자세 × 두 톤 × 실루엣이 모두 그려지고, 가게 장면에도 들어간다', () => {
  for (const kind of ['dog', 'cat']) {
    for (const modern of [false, true]) {
      for (const pose of ['bust', 'stand', 'walk']) {
        for (const sil of [undefined, 'flat', 'rim']) {
          const svg = animal(modern, { animal: kind }, pose, 'u', { sil });
          assert.ok(svg.length > 200 && !/NaN|undefined/.test(svg), `${kind} ${pose} ${modern} ${sil}`);
        }
      }
      // person()에 넘겨도 동물로 그린다
      assert.equal(person(modern, { seed: 1, animal: kind }, 'bust', 'u'), animal(modern, { animal: kind }, 'bust', 'u'));
    }
    for (const theme of Object.values(THEMES)) {
      const svg = shopMarkup(theme, 'a', { hour: 10, open: true, who: { seed: 1, animal: kind }, line: '멍!' });
      assert.ok(!/NaN|undefined/.test(svg), `${kind} ${theme.id} 가게 장면`);
    }
  }
});
