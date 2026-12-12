// 타입 정의 모음 (JSDoc). 실행되는 코드는 없다. `npm run typecheck`가 이 정의로 검사한다.

/**
 * @typedef {'cookie'|'croissant'|'baguette'|'boule'} BreadType
 * @typedef {'gentle'|'normal'|'strict'} DoorMode
 * @typedef {'preheat'|'baking'|'door'|'reheat'|'done'|'cooling'|'cooled'|'collapsed'} Phase
 * @typedef {'golden'|'uneven'|'early'|'underbaked'|'raw'|'collapsed'} BakeResult
 * @typedef {'discarded'|null} Fate  버림 = 진열대·합계에서 빠짐. 마감 엔딩이 결말 값을 더한다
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
 */

/**
 * @typedef {object} Settings
 * @property {'ember'|'line'} theme
 * @property {string} lang
 * @property {Record<BreadType, number>} minutes
 * @property {Record<BreadType, number>} coolMinutes
 * @property {DoorMode} door
 * @property {{ effects: boolean, ambience: boolean }} sound
 * @property {boolean} showTime
 * @property {boolean} notify
 * @property {BreadType} lastType
 */

/**
 * localStorage에 저장되는 전부
 * @typedef {object} Data
 * @property {number} schema
 * @property {Settings} settings
 * @property {{ doorExplained: boolean, swipeLearned: boolean }} flags
 * @property {Session|null} session
 * @property {number} savedAt
 * @property {Bake[]} bakes
 */

/**
 * 상태를 바꾸는 유일한 방법. app.dispatch(action)
 * @typedef {{ type: 'tick' }
 *   | { type: 'bake', seed: number, label?: string }
 *   | { type: 'pick', bread: BreadType }
 *   | { type: 'takeOut' }
 *   | { type: 'clear' }
 *   | { type: 'leave' }
 *   | { type: 'back' }
 *   | { type: 'restore', savedAt: number }
 *   | { type: 'set', path: string, value: unknown }
 *   | { type: 'fate', id: string, fate: Fate }
 *   | { type: 'flag', name: string }
 *   | { type: 'replace', data: Data }
 * } Action
 */

/**
 * 상태 변경의 부수 효과. 리듀서는 이름만 남기고, 실행은 main.js가 한다.
 * @typedef {{ kind: 'sound', name: 'ding'|'thud'|'chime'|'dial'|'tick' }
 *   | { kind: 'toast', key: string, ms?: number }
 *   | { kind: 'notify', title: string, body: string }
 *   | { kind: 'baked', record: Bake }
 * } Effect
 */

export {};
