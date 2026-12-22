// 탭 아이콘 (32×32 SVG). 오븐 상태에 따라 색이 바뀐다.
//   idle 대기 · baking 굽는 중 · door 문 열림(식는 중) · cooling 완성 · collapsed 꺼짐
// 탭 바가 밝을 때도 어두울 때도 보이게: 몸체에 어두운 테두리, 안쪽은 밝게.

/** @typedef {'idle'|'baking'|'door'|'cooling'|'collapsed'} FavState */

/** 상태별 불빛 색: [가운데, 가장자리] */
const GLOW = {
  idle: ['#4a4f55', '#2c3035'],
  baking: ['#ffc073', '#e2601c'],
  door: ['#a9bccd', '#5d7287'],
  cooling: ['#f6d08e', '#c98a45'],
  collapsed: ['#6b5a50', '#3b302a'],
};

/** @param {string} body */
const wrap = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${body}</svg>`;
/** @param {FavState} s */
const glowGrad = (s, id = 'g') => `<radialGradient id="${id}" cx="50%" cy="62%" r="70%"><stop offset="0" stop-color="${GLOW[s][0]}"/><stop offset="1" stop-color="${GLOW[s][1]}"/></radialGradient>`;

/** 작은 스테인리스 오븐 정면: 창의 불빛이 상태를 보여 준다 @param {FavState} s */
function oven(s) {
  return wrap(`<defs>
      <linearGradient id="m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e4e7ea"/><stop offset=".45" stop-color="#b5b9be"/><stop offset="1" stop-color="#8d9298"/></linearGradient>
      ${glowGrad(s)}</defs>
    <rect x="1.5" y="3" width="29" height="26.5" rx="5" fill="url(#m)" stroke="#3d4146" stroke-width="1.4"/>
    <line x1="2.5" y1="9.6" x2="29.5" y2="9.6" stroke="#3d4146" stroke-width=".9" opacity=".55"/>
    <circle cx="24.6" cy="6.3" r="1.7" fill="#3d4146"/>
    <circle cx="6.5" cy="6.3" r="1" fill="${s === 'baking' ? '#ff8a3d' : '#6b7076'}"/>
    <rect x="5" y="12.4" width="22" height="13.8" rx="2.6" fill="url(#g)" stroke="#2a2d31" stroke-width="1.2"/>
    <path d="M7.5 14.6 l3.4 0 l-2.6 9.4 l-1.6 0 Z" fill="#fff" opacity="${s === 'baking' ? 0.22 : 0.14}"/>`);
}

/** 상태에 맞는 아이콘 SVG @param {FavState} s */
export const favicon = (s) => oven(s);
export const FAV_STATES = /** @type {FavState[]} */ (['idle', 'baking', 'door', 'cooling', 'collapsed']);

/** data: URL로 @param {string} svg */
export const favUrl = (svg) => 'data:image/svg+xml,' + encodeURIComponent(svg);
