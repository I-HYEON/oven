// 타입 정의 모음 (JSDoc). 실행되는 코드는 없다. `npm run typecheck`가 이 정의로 검사한다.

/**
 * @typedef {'cookie'|'croissant'|'baguette'|'boule'} BreadType
 * @typedef {'gentle'|'normal'|'strict'} DoorMode
 * @typedef {'preheat'|'baking'|'door'|'reheat'|'done'|'cooling'|'cooled'|'collapsed'} Phase
 * @typedef {'golden'|'uneven'|'early'|'underbaked'|'raw'|'collapsed'} BakeResult
 * @typedef {'discarded'|'sold'|null} Fate  버림 = 진열대·합계에서 빠짐. 팔림 = 가게에서 손님이 사 감 (기록은 남는다)
 * @typedef {{ grace: number, collapse: number }} DoorRule
 */

/**
 * 굽는 중인 세션 (bake/session.js)
 * @typedef {object} Session
 * @property {string} id
 * @property {number} gen
 * @property {BreadType} type
 * @property {number} seed
 * @property {string} label
 * @property {number} [count]  한 판에 올린 반죽 수 (없으면 1)
 * @property {number} plannedMs
 * @property {number} coolMs
 * @property {Phase} phase
 * @property {number} phaseAt
 * @property {number} startedAt
 * @property {number} endedAt
 * @property {number} bakedMs
 * @property {number} lastAt
 * @property {number} rampMs
 * @property {number} heatFrom
 * @property {number} leftAt
 * @property {Phase|null} resume
 * @property {number} doorOpens
 * @property {number} awayMs
 * @property {boolean} takenOut
 * @property {number} coolEndsAt
 */

/**
 * 진열대 기록. dough(반죽 미니게임), fate(마감 엔딩)는 나중 단계가 채운다.
 * @typedef {object} Bake
 * @property {string} id
 * @property {number} gen
 * @property {BreadType} type
 * @property {number} seed
 * @property {object|null} dough
 * @property {string} label
 * @property {string} day        YYYY-MM-DD (기기 시간대)
 * @property {number} startedAt
 * @property {number} endedAt
 * @property {number} plannedMs
 * @property {number} bakedMs
 * @property {number} doorOpens
 * @property {number} awayMs
 * @property {BakeResult} result
 * @property {Fate} fate
 * @property {number} [count]  한 판에 구운 개수 (없으면 1)
 * @property {Sale[]} [sales]  가게에서 판 기록. 다 팔리면 fate가 'sold'
 */

/**
 * @typedef {{ to: string, n: number, amount: number, at: number }} Sale  손님, 개수, 값(팁 포함), 시각
 */

/**
 * @typedef {object} Settings
 * @property {'modern'|'line'} theme
 * @property {string} lang
 * @property {Partial<Record<BreadType, number>>} minutes  사용자가 바꾼 굽는 시간만 (없으면 기본값, minutesOf로 읽는다)
 * @property {Partial<Record<BreadType, number>>} coolMinutes  사용자가 바꾼 식히는 시간만 (coolOf로 읽는다)
 * @property {DoorMode} door
 * @property {{ effects: boolean, ambience: boolean }} sound
 * @property {BreadType} lastType
 * @property {boolean} batch  한 판에 여러 개 굽기 (켠 사람만)
 * @property {Record<BreadType, number>} counts  종류별로 지난번에 올린 반죽 수
 */

/**
 * localStorage에 저장되는 전부
 * @typedef {object} Data
 * @property {number} schema
 * @property {Settings} settings
 * @property {{ doorExplained: boolean, swipeLearned: boolean, onboarded: boolean, coachReroll: boolean, coachPeek: boolean, coachSwipe: boolean, coachLabel: boolean, inappDismissed: boolean, installDismissed: boolean }} flags  한 번 보면 되는 안내를 봤는지
 * @property {Session|null} session
 * @property {number} savedAt
 * @property {Bake[]} bakes
 * @property {number} till  가게 매출 (판 값의 합)
 */

/**
 * 상태를 바꾸는 유일한 방법. app.dispatch(action)
 * @typedef {{ type: 'tick' }
 *   | { type: 'bake', seed: number, label?: string, count?: number }
 *   | { type: 'pick', bread: BreadType }
 *   | { type: 'takeOut' }
 *   | { type: 'clear' }
 *   | { type: 'leave' }
 *   | { type: 'back' }
 *   | { type: 'restore', savedAt: number }
 *   | { type: 'set', path: string, value: unknown }
 *   | { type: 'fate', id: string, fate: Fate }
 *   | { type: 'sell', id: string, to: string, amount: number, n?: number }
 *   | { type: 'count', bread: BreadType, n: number }
 *   | { type: 'flag', name: string }
 *   | { type: 'resetGuide' }
 *   | { type: 'replace', data: Data }
 * } Action
 */

/**
 * 상태 변경의 부수 효과. 리듀서는 이름만 남기고, 실행은 main.js가 한다.
 * @typedef {{ kind: 'sound', name: 'ding'|'thud'|'chime'|'dial'|'tick'|'coin' }
 *   | { kind: 'toast', key: string, ms?: number }
 *   | { kind: 'baked', record: Bake }
 * } Effect
 */

export {};
