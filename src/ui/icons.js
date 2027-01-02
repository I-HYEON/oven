// 1.5px 선 아이콘. currentColor를 따른다.
const svg = (d, size = 22) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

export const icons = {
  // 선반 위의 빵 두 개
  shelf: svg('<path d="M3 18.5h18"/><path d="M5 18.5c0-3.2 1.6-5.5 4-5.5s4 2.3 4 5.5"/><path d="M13.5 18.5c.2-2.3 1.4-3.8 3.2-3.8 1.9 0 3.1 1.5 3.3 3.8"/><path d="M7.5 15.2l1.4-1.1M9.8 14.6l1-1"/>'),
  // 오븐 다이얼 두 개 = 설정
  settings: svg('<path d="M4 8h9M17 8h3M4 16h3M11 16h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/>'),
  // 메뉴판: 끈에 걸린 판에 두 줄
  menuBoard: svg('<path d="M7.5 8 12 3.5 16.5 8"/><rect x="4.5" y="8" width="15" height="12.5" rx="2"/><path d="M8 12.3h5M16 12.3h.01M8 16.2h5M16 16.2h.01"/>'),
  close: svg('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>', 20),
  prev: svg('<path d="M14.5 6l-6 6 6 6"/>', 20),
  next: svg('<path d="M9.5 6l6 6-6 6"/>', 20),
  check: svg('<path d="M5.5 12.5l4.2 4.2L18.5 7.5"/>', 18),
  chevron: svg('<path d="M9.5 6l6 6-6 6"/>', 16),
  trash: svg('<path d="M4.5 7h15M9.5 7V5h5v2M6.5 7l.8 12h9.4l.8-12M10 10.5v5.5M14 10.5v5.5"/>', 18),
  minus: svg('<path d="M7 12h10"/>', 16),
  share: svg('<path d="M12 3.5v11M8.5 7L12 3.5 15.5 7"/><path d="M8 10.5H6.5v9.5h11v-9.5H16"/>', 17),
  addBox: svg('<rect x="4.5" y="4.5" width="15" height="15" rx="3.5"/><path d="M12 8.5v7M8.5 12h7"/>', 17),
  plus: svg('<path d="M12 7v10M7 12h10"/>', 16),
};
