// 글씨체 비교: 지금 앱의 글꼴과 웹폰트 조합 후보를, 앱의 실제 문구로 나란히 보여 준다.
// sans = 본문·버튼, serif = 로고·시계·완성 문구·팻말(앱의 --font-serif 자리), note = 이 조합의 성격

const SYS_SANS = '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif';
const SYS_SERIF = '"Iowan Old Style", "New York", Georgia, "Times New Roman", serif';

const SETS = [
  {
    name: '예전', tag: '기기 글꼴',
    sans: SYS_SANS, serif: SYS_SERIF,
    note: '불러올 파일이 없어 가장 빨라요. 대신 기기마다 모양이 달라요. 윈도우에서는 세리프가 Georgia라 한글 완성 문구는 고딕으로 섞여 보여요.',
  },
  {
    name: 'A. 깔끔한 앱 · 사용 중', tag: 'Pretendard + Fraunces',
    sans: '"Pretendard Variable", Pretendard, ' + SYS_SANS, serif: 'Fraunces, "Gowun Batang", ' + SYS_SERIF,
    note: '토스 같은 또렷한 고딕에, 끝이 둥근 말랑한 세리프 숫자. 지금 느낌을 지키면서 기기마다 같은 모양이 돼요. 한글 세리프 자리는 고운바탕이 받아요.',
  },
  {
    name: 'B. 따뜻한 빵집', tag: 'Gowun Dodum + Gowun Batang',
    sans: '"Gowun Dodum", ' + SYS_SANS, serif: '"Gowun Batang", ' + SYS_SERIF,
    note: '획 끝이 부드러운 고딕과 바탕. 동네 빵집 메뉴판 같은 손맛이 있고, 한글·영문이 한 가족이라 섞여도 어색하지 않아요.',
  },
  {
    name: 'C. 산뜻한 고딕', tag: 'SUIT + Fraunces',
    sans: '"SUIT Variable", SUIT, ' + SYS_SANS, serif: 'Fraunces, "Gowun Batang", ' + SYS_SERIF,
    note: '조금 더 둥글고 경쾌한 고딕. 작은 글씨도 잘 읽혀요. 세리프는 A와 같아요.',
  },
  {
    name: 'D. 스케치 감성', tag: 'Pretendard + Gaegu',
    sans: '"Pretendard Variable", Pretendard, ' + SYS_SANS, serif: 'Gaegu, ' + SYS_SERIF,
    note: '본문은 또렷하게, 로고·완성 문구만 연필 손글씨. 선 톤의 손그림과 잘 어울려요. 모던 톤에는 가벼워 보일 수 있어요.',
  },
];

function card(s) {
  return `<article class="font-card" style="--fs:${s.sans.replace(/"/g, "'")};--ff:${s.serif.replace(/"/g, "'")}">
    <header><b>${s.name}</b><span>${s.tag}</span></header>
    <div class="fs-app">
      <div class="fs-bar"><span class="fs-mark">oven</span></div>
      <div class="fs-clock">24:59</div>
      <p class="fs-done">짠! 크루아상 완성이에요.</p>
      <p class="fs-place">무엇에 집중할까요?</p>
      <div class="fs-picks"><span><b>쿠키</b><i>15분</i></span><span><b>크루아상</b><i>25분</i></span><span><b>바게트</b><i>50분</i></span></div>
      <button class="fs-cta" type="button">굽기</button>
      <p class="fs-body"><b>집중하는 동안 빵이 구워져요</b><br>타이머 대신 오븐을 켜고 할 일에 집중해 보세요.</p>
      <div class="fs-shop"><span class="fs-sign">open</span><span class="fs-till">● 1,240</span><span class="fs-gain">+30</span></div>
      <p class="fs-en">Bread bakes while you focus · 12:30</p>
    </div>
    <p class="fs-note">${s.note}</p>
  </article>`;
}

document.getElementById('fontgrid').innerHTML = SETS.map(card).join('');
