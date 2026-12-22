// 오븐 레이아웃: 트레이 개수(n)에 맞춰 세로로 늘어난다. 모든 테마가 이 좌표를 쓴다.
// 트레이 1개일 때: viewBox 0 0 400 300, 창 x55 y87 w290 h162, 트레이 y=227.

export const TRAY_GAP = 114;
export const MAX_TRAYS = 3;

export function layout(n = 1) {
  const extra = TRAY_GAP * (n - 1);
  const winH = 162 + extra;
  return {
    n,
    H: 300 + extra,          // 전체 viewBox 높이
    bodyH: 262 + extra,      // 오븐 몸체 높이
    winY: 87,
    winH,                    // 창 안쪽 높이
    winBottom: 87 + winH,
    trays: Array.from({ length: n }, (_, i) => 227 + TRAY_GAP * i),
  };
}

// 오븐 SVG 안쪽 마크업. 빵은 .bread[data-i] 그룹에 따로 채운다.
export function ovenMarkup(theme, uid, n = 1) {
  const L = layout(n);
  return {
    viewBox: `0 0 400 ${L.H}`,
    html: `
      <defs>${theme.defs(uid)}<clipPath id="${uid}-wc"><rect x="55" y="87" width="290" height="${L.winH}" rx="${theme.winR ?? 13}"/></clipPath></defs>
      ${theme.back(uid, L)}
      <g clip-path="url(#${uid}-wc)">
        ${L.trays.map((y, i) => `<g class="bread" data-i="${i}" transform="translate(200 ${y})"></g>`).join('')}
      </g>
      ${theme.front(uid, L)}`,
  };
}

// 다이얼 바늘: 남은 시간을 가리키며 0으로 돌아간다
export function dialAngle(p) {
  return -140 + 280 * (1 - p);
}
