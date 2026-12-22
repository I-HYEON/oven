// 모던 톤 빵집: 짙은 녹회색 타일 벽, 검은 철제 창틀, 황동 조명과 손잡이,
// 오크 상판 계산대, 스테인리스 진열 팬 위 유산지. 펜던트 아래로 빛이 고이고 물체마다 그림자가 진다.
// 구도와 좌표는 shop.js와 같다. shop.js가 장면 조각(벽·천장·창틀·문·계산대…)을 이걸로 바꿔 끼운다.

const C = {
  tile: '#2e3c37', tileHi: '#3c4d47', grout: '#1c2522',
  ceil: '#141917', steel: '#121514', steelHi: '#3a403e',
  brass: '#c9a066', brassHi: '#f0d49c', brassLo: '#80602f',
  oak: '#b07c4f', oakHi: '#d9a776', oakLo: '#6f4a2c',
  paint: '#1f2b27', paintHi: '#2c3b36',
  front: '#171c1a', stone: '#9e988d', stoneLo: '#6e695f',
  warm: '#ffb877',
};

/**
 * @param {object} k  shop.js가 넘기는 장면 정보
 * @param {string} k.u
 * @param {{ x: number, y: number, w: number, h: number }} k.V
 * @param {number} k.VR @param {number} k.VB @param {number} k.CY @param {number} k.cordTop @param {number} k.CEIL
 * @param {any} k.WIN @param {any} k.DOOR @param {any} k.DOOR_GLASS @param {number} k.COUNTER_Y
 * @param {(b: any, extra?: string) => string} k.R
 * @param {(clip: string) => string} k.outside
 * @param {boolean} k.open
 */
export function modernRoom(k) {
  const { u, V, VR, VB, CY, cordTop, CEIL, WIN, DOOR, DOOR_GLASS, COUNTER_Y, R, outside } = k;
  const f = (/** @type {number} */ n) => n.toFixed(1);
  const shadow = `filter="url(#${u}-mshadow)"`;

  const defs = `
    <pattern id="${u}-mtile" width="26" height="26" patternUnits="userSpaceOnUse" x="0" y="${COUNTER_Y % 26}">
      <rect width="26" height="26" fill="${C.grout}"/>
      <rect x=".6" y=".6" width="24.8" height="11.8" rx="1.4" fill="url(#${u}-mglaze)"/>
      <rect x="-12.4" y="13.6" width="24.8" height="11.8" rx="1.4" fill="url(#${u}-mglaze)"/>
      <rect x="13.6" y="13.6" width="24.8" height="11.8" rx="1.4" fill="url(#${u}-mglaze)"/>
    </pattern>
    <linearGradient id="${u}-mglaze" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${C.tileHi}"/><stop offset=".25" stop-color="${C.tile}"/><stop offset="1" stop-color="#27332f"/>
    </linearGradient>
    <pattern id="${u}-mflute" width="9" height="40" patternUnits="userSpaceOnUse">
      <rect width="9" height="40" fill="${C.front}"/><rect width="1.2" height="40" fill="#fff" opacity=".05"/><rect x="7.6" width="1.4" height="40" fill="#000" opacity=".35"/>
    </pattern>
    <filter id="${u}-mshadow" x="-20%" y="-20%" width="140%" height="160%"><feGaussianBlur stdDeviation="4"/></filter>
    <filter id="${u}-mblur" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="10"/></filter>
    <filter id="${u}-mglazeN" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency=".012 .03" numOctaves="2" seed="4"/>
      <feColorMatrix type="saturate" values="0"/>
    </filter>
    <radialGradient id="${u}-mpool" gradientUnits="userSpaceOnUse" cx="200" cy="40" r="300" gradientTransform="translate(200 40) scale(1.25 1) translate(-200 -40)">
      <stop offset="0" stop-color="${C.warm}" stop-opacity=".55"/><stop offset=".4" stop-color="${C.warm}" stop-opacity=".16"/><stop offset="1" stop-color="${C.warm}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="${u}-mcone" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${C.warm}" stop-opacity=".3"/><stop offset="1" stop-color="${C.warm}" stop-opacity=".04"/>
    </linearGradient>
    <linearGradient id="${u}-mbrass" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${C.brassHi}"/><stop offset=".45" stop-color="${C.brass}"/><stop offset="1" stop-color="${C.brassLo}"/>
    </linearGradient>
    <linearGradient id="${u}-moak" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${C.oakHi}"/><stop offset=".35" stop-color="${C.oak}"/><stop offset="1" stop-color="${C.oakLo}"/>
    </linearGradient>
    <linearGradient id="${u}-mpaint" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${C.paintHi}"/><stop offset=".6" stop-color="${C.paint}"/><stop offset="1" stop-color="#18221f"/>
    </linearGradient>
    <linearGradient id="${u}-mpan" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#c3c8cc"/><stop offset=".5" stop-color="#8b9196"/><stop offset="1" stop-color="#5b6065"/>
    </linearGradient>
    <linearGradient id="${u}-mpaper" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#d9ccb5"/><stop offset="1" stop-color="#b9a98d"/>
    </linearGradient>`;

  // 벽: 타일 + 유약의 고르지 않은 결 + 펜던트 빛이 고인 자리
  const wall = `
    <rect x="${f(V.x)}" y="${f(V.y)}" width="${f(V.w)}" height="${f(V.h)}" fill="${C.front}"/>
    <rect x="${f(V.x)}" y="${f(V.y)}" width="${f(V.w)}" height="${f(COUNTER_Y - V.y)}" fill="url(#${u}-mtile)"/>
    <rect x="${f(V.x)}" y="${f(V.y)}" width="${f(V.w)}" height="${f(COUNTER_Y - V.y)}" filter="url(#${u}-mglazeN)" opacity=".16" style="mix-blend-mode:overlay"/>
    <rect x="${f(V.x)}" y="${f(V.y)}" width="${f(V.w)}" height="${f(COUNTER_Y - V.y)}" fill="url(#${u}-mpool)" style="mix-blend-mode:screen"/>`;

  // 천장: 짙은 회벽 + 얇은 철제 몰딩
  const ceiling = V.y >= CEIL ? '' : `
    <rect x="${f(V.x)}" y="${f(V.y)}" width="${f(V.w)}" height="${f(CY - V.y)}" fill="${C.ceil}"/>
    <rect x="${f(V.x)}" y="${f(CY - 1)}" width="${f(V.w)}" height="4" fill="${C.steel}"/>
    <rect x="${f(V.x)}" y="${f(CY + 3)}" width="${f(V.w)}" height="10" fill="#000" opacity=".25" ${shadow}/>`;

  // 창: 검은 철제 격자창 + 돌 창턱
  const mull = `M${WIN.x + WIN.w / 2} ${WIN.y} V${WIN.y + WIN.h} M${WIN.x} ${WIN.y + 78} H${WIN.x + WIN.w} M${WIN.x} ${WIN.y + 140} H${WIN.x + WIN.w}`;
  const frame = `
    <g fill="none" stroke="${C.steel}" stroke-width="7">${R(WIN)}<path d="${mull}" stroke-width="3.2"/></g>
    <g fill="none" stroke="${C.steelHi}" stroke-width=".9" opacity=".8">${R({ x: WIN.x - 3.2, y: WIN.y - 3.2, w: WIN.w + 6.4, h: WIN.h + 6.4, r: 12 })}</g>
    <rect x="${WIN.x - 12}" y="${WIN.y + WIN.h + 2}" width="${WIN.w + 24}" height="10" fill="#000" opacity=".45" ${shadow}/>
    <rect x="${WIN.x - 12}" y="${WIN.y + WIN.h - 1}" width="${WIN.w + 24}" height="9" rx="1.5" fill="${C.stone}"/>
    <rect x="${WIN.x - 12}" y="${WIN.y + WIN.h + 5}" width="${WIN.w + 24}" height="3" rx="1" fill="${C.stoneLo}"/>
    <path d="M${WIN.x + 14} ${WIN.y + 8} l40 0 l-50 ${WIN.h - 20} l-20 0 Z" fill="#fff" opacity=".035"/>`;
  const frameUnder = `<rect x="${WIN.x - 2}" y="${WIN.y + 4}" width="${WIN.w + 4}" height="${WIN.h}" rx="12" fill="#000" opacity=".4" ${shadow}/>`;

  // 문: 짙은 녹색 칠 + 큰 유리 + 황동 막대 손잡이와 발판
  const sign = k.open ? 'OPEN' : 'BAKING';
  const door = `
    <rect x="${DOOR.x - 7}" y="${DOOR.y - 3}" width="${DOOR.w + 14}" height="${DOOR.h + 3}" fill="#000" opacity=".4" ${shadow}/>
    <rect x="${DOOR.x - 6}" y="${DOOR.y - 6}" width="${DOOR.w + 12}" height="${DOOR.h + 6}" rx="2" fill="${C.steel}"/>
    <rect x="${DOOR.x}" y="${DOOR.y}" width="${DOOR.w}" height="${DOOR.h}" rx="1.5" fill="url(#${u}-mpaint)"/>
    ${outside('dg')}
    <rect x="${DOOR_GLASS.x}" y="${DOOR_GLASS.y}" width="${DOOR_GLASS.w}" height="${DOOR_GLASS.h}" rx="2" fill="none" stroke="${C.steel}" stroke-width="4"/>
    <rect x="${DOOR.x + 14}" y="${DOOR_GLASS.y + DOOR_GLASS.h + 20}" width="${DOOR.w - 28}" height="62" rx="1.5" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="1.4"/>
    <rect x="${DOOR.x + 14.8}" y="${DOOR_GLASS.y + DOOR_GLASS.h + 20.8}" width="${DOOR.w - 29.6}" height="60.4" rx="1.2" fill="none" stroke="#fff" stroke-opacity=".06"/>
    <rect x="${DOOR.x + 2}" y="${DOOR.y + DOOR.h - 24}" width="${DOOR.w - 4}" height="22" fill="url(#${u}-mbrass)" opacity=".85"/>
    <rect x="${DOOR.x + 11}" y="${DOOR.y + 118}" width="5" height="70" rx="2.5" fill="url(#${u}-mbrass)"/>
    <rect x="${DOOR.x + 12}" y="${DOOR.y + 120}" width="1.4" height="66" rx=".7" fill="#fff" opacity=".45"/>
    <g class="sign"><path d="M${DOOR.x + 34} ${DOOR_GLASS.y + 22} L${DOOR.x + 54} ${DOOR_GLASS.y + 6} L${DOOR.x + 74} ${DOOR_GLASS.y + 22}" fill="none" stroke="${C.brass}" stroke-width=".9"/>
      <rect x="${DOOR.x + 24}" y="${DOOR_GLASS.y + 22}" width="60" height="22" rx="2" fill="#101312" stroke="${C.brass}" stroke-width="1"/>
      <text x="${DOOR.x + 54}" y="${DOOR_GLASS.y + 37}" text-anchor="middle" font-size="${k.open ? 11 : 9}" letter-spacing="2" fill="${k.open ? C.brassHi : '#d98a4e'}" font-family="var(--font-sans)" font-weight="600">${sign}</text></g>`;
  const bellColor = C.brass;

  // 펜던트: 황동 갓, 빛 원뿔, 계산대 위 빛 웅덩이
  const lamp = `
    <path d="M200 ${f(cordTop)} V14" stroke="#0e100f" stroke-width="1.4"/>
    <path d="M150 34 L120 ${COUNTER_Y - 6} H280 L250 34 Z" fill="url(#${u}-mcone)" filter="url(#${u}-mblur)" style="mix-blend-mode:screen" pointer-events="none"/>
    <path d="M181 32 q19 -26 38 0 Z" fill="url(#${u}-mbrass)"/>
    <path d="M181 32 h38" stroke="${C.brassLo}" stroke-width="1.2"/>
    <ellipse cx="200" cy="33" rx="10" ry="3" fill="#fff1d6"/>
    <ellipse cx="200" cy="35" rx="26" ry="9" fill="${C.warm}" opacity=".5" filter="url(#${u}-mblur)"/>`;

  // 계산대: 오크 상판(나뭇결) + 세로 홈 앞판, 펜던트 빛이 상판에 고인다
  const grain = [0.28, 0.5, 0.72].map((t, i) => `<path d="M${f(V.x)} ${f(COUNTER_Y - 7 + 13 * t)} C${f(V.x + V.w * 0.3)} ${f(COUNTER_Y - 7 + 13 * t + (i % 2 ? 1.2 : -1.2))} ${f(V.x + V.w * 0.6)} ${f(COUNTER_Y - 7 + 13 * t + (i % 2 ? -1 : 1))} ${f(VR)} ${f(COUNTER_Y - 7 + 13 * t)}" stroke="${C.oakLo}" stroke-width=".7" opacity=".45" fill="none"/>`).join('');
  const counter = `
    <rect x="${f(V.x)}" y="${COUNTER_Y}" width="${f(V.w)}" height="${f(VB - COUNTER_Y)}" fill="url(#${u}-mflute)"/>
    <rect x="${f(V.x)}" y="${COUNTER_Y + 6}" width="${f(V.w)}" height="14" fill="#000" opacity=".55" ${shadow}/>
    <rect x="${f(V.x)}" y="${COUNTER_Y - 8}" width="${f(V.w)}" height="15" fill="url(#${u}-moak)"/>
    ${grain}
    <rect x="${f(V.x)}" y="${COUNTER_Y - 8}" width="${f(V.w)}" height="1.6" fill="#fff" opacity=".3"/>
    <ellipse cx="200" cy="${COUNTER_Y - 2}" rx="140" ry="9" fill="${C.warm}" opacity=".55" filter="url(#${u}-mblur)" style="mix-blend-mode:screen"/>
    <rect x="${f(V.x)}" y="${COUNTER_Y + 6}" width="${f(V.w)}" height="1.4" fill="#000" opacity=".6"/>`;

  // 진열 팬: 스테인리스 팬 + 유산지
  /** @param {{ x: number, y: number, w: number, h: number }} T */
  const tray = (T) => `
    <rect x="${T.x + 1}" y="${T.y + 6}" width="${T.w}" height="${T.h}" rx="8" fill="#000" opacity=".55" ${shadow}/>
    <rect x="${T.x}" y="${T.y}" width="${T.w}" height="${T.h}" rx="8" fill="url(#${u}-mpan)"/>
    <rect x="${T.x + 0.6}" y="${T.y + 0.6}" width="${T.w - 1.2}" height="${T.h - 1.2}" rx="7.4" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1"/>
    <rect x="${T.x + 4}" y="${T.y + 4}" width="${T.w - 8}" height="${T.h - 8}" rx="5" fill="#4d5357"/>
    <rect x="${T.x + 9}" y="${T.y + 9}" width="${T.w - 18}" height="${T.h - 18}" rx="2" fill="url(#${u}-mpaper)" transform="rotate(${(T.x % 3) - 1} ${T.x + T.w / 2} ${T.y + T.h / 2})"/>
    <rect x="${T.x + 9}" y="${T.y + 9}" width="${T.w - 18}" height="${T.h - 18}" rx="2" fill="none" stroke="#000" stroke-opacity=".12" stroke-width="2" transform="rotate(${(T.x % 3) - 1} ${T.x + T.w / 2} ${T.y + T.h / 2})"/>`;

  // 넓은 화면: 왼쪽 메뉴판, 오른쪽 오크 선반 (shop.js가 자리를 정해 준다)
  /** @param {number} x @param {number} y @param {number} w @param {number} h @param {string} rows */
  const menu = (x, y, w, h, rows) => `<g class="decor">
    <rect x="${f(x - 4)}" y="${y + 2}" width="${f(w + 8)}" height="${h + 10}" fill="#000" opacity=".45" ${shadow}/>
    <rect x="${f(x - 5)}" y="${y - 5}" width="${f(w + 10)}" height="${h + 10}" rx="1.5" fill="${C.steel}"/>
    <rect x="${f(x)}" y="${y}" width="${f(w)}" height="${h}" fill="#1b1f1e"/>
    <rect x="${f(x)}" y="${y}" width="${f(w)}" height="${h}" fill="url(#${u}-mpool)" opacity=".5" style="mix-blend-mode:screen"/>
    <path d="M${f(x + 14)} ${y + 24} q${f(w / 4 - 7)} -8 ${f(w / 2 - 14)} 0 t${f(w / 2 - 14)} 0" fill="none" stroke="#efe4d2" stroke-width="2.4" stroke-linecap="round" opacity=".65"/>
    ${rows}</g>`;
  /** @param {number} x @param {number} y @param {number} w */
  const shelf = (x, y, w) => {
    const crock = (cx, ch, body, lid) => `
      <rect x="${f(cx)}" y="${y - ch}" width="22" height="${ch}" rx="6" fill="${body}"/>
      <rect x="${f(cx)}" y="${y - ch}" width="7" height="${ch}" rx="3.5" fill="#fff" opacity=".18"/>
      <rect x="${f(cx + 2)}" y="${y - ch - 4}" width="18" height="5" rx="2" fill="${lid}"/>`;
    const pot = (px) => `
      <path d="M${f(px)} ${y} l2 -17 h20 l2 17 Z" fill="#8f8b85"/><path d="M${f(px)} ${y - 17} h24" stroke="#b5b0a8" stroke-width="2"/>
      <g fill="#58764a"><ellipse cx="${f(px + 8)}" cy="${y - 27}" rx="7" ry="11" transform="rotate(-24 ${f(px + 8)} ${y - 27})"/><ellipse cx="${f(px + 17)}" cy="${y - 29}" rx="6" ry="12" transform="rotate(20 ${f(px + 17)} ${y - 29})"/></g>`;
    const items = crock(x + 10, 34, '#e7e1d6', '#c9a066') + crock(x + 40, 26, '#93ab9c', '#c9a066') + (w > 118 ? pot(x + w - 34) : '');
    return `<g class="decor">
      <rect x="${x}" y="${y + 4}" width="${f(w)}" height="10" fill="#000" opacity=".5" ${shadow}/>
      ${items}
      <rect x="${x}" y="${y}" width="${f(w)}" height="8" rx="1" fill="url(#${u}-moak)"/>
      <rect x="${x}" y="${y}" width="${f(w)}" height="1.4" fill="#fff" opacity=".3"/>
      <rect x="${x + 16}" y="${y + 8}" width="3" height="10" fill="url(#${u}-mbrass)"/><rect x="${f(x + w - 19)}" y="${y + 8}" width="3" height="10" fill="url(#${u}-mbrass)"/></g>`;
  };

  // 길게 이어지면: 계산대 안쪽 스테인리스 선반
  /** @param {number} SY @param {string} items */
  const under = (SY, items) => `<g class="decor">
    <rect x="${f(V.x)}" y="${SY}" width="${f(V.w)}" height="${f(VB - SY)}" fill="#111514"/>
    ${items}
    <rect x="${f(V.x)}" y="${SY}" width="${f(V.w)}" height="5" fill="url(#${u}-mpan)"/>
    <rect x="${f(V.x)}" y="${SY + 5}" width="${f(V.w)}" height="8" fill="#000" opacity=".5" ${shadow}/></g>`;

  return { defs, wall, ceiling, frame, frameUnder, door, bellColor, brassLo: C.brassLo, lamp, counter, tray, menu, shelf, under, doorLeaf: C.paint, doorLeafHi: C.paintHi };
}
