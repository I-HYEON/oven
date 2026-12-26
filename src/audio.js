// 음원 파일 없이 Web Audio로 합성하는 소리들.
// 브라우저 정책상 첫 소리는 유저의 클릭 이후에만 날 수 있다(unlock).

let ctx = null;
let master = null;
let hum = null;

function ac() {
  if (!ctx) {
    const C = window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
    if (!C) return null;
    ctx = new C();
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
  }
  return ctx;
}

export function unlock() {
  const c = ac();
  if (c && c.state === 'suspended') c.resume();
}

/** 소리를 낼 수 있게 깨워 보고, 잠깐 안에 깨어났는지 알려준다 (누르기 전이면 보통 못 깨운다) */
export async function tryResume(ms = 200) {
  const c = ac();
  if (!c) return false;
  if (c.state !== 'running') {
    try { await Promise.race([c.resume(), new Promise((r) => setTimeout(r, ms))]); } catch {}
  }
  return c.state === 'running';
}

function noiseBuffer(c, seconds, brown = false) {
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * seconds), c.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1;
    if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
  }
  return buf;
}

// 동전 — 짧은 금속음 두 번 (짤랑)
export function coin() {
  const c = ac(); if (!c) return;
  const t0 = c.currentTime;
  [[2637, 0], [3520, 0.07]].forEach(([f, dt]) => {
    const t = t0 + dt;
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'triangle'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + 0.3);
  });
}

// 손님 목소리 한 마디 (뜻 없는 웅얼거림). 무엇을 낼지는 shop/voice.js가 정한다. 여러 번 이어지니 동전 소리보다 작게
// 사람: 톱니파를 두 개의 공명(모음 포먼트)으로 걸러 "바/베/비/보/부" 같은 소리를 낸다. 끝이 살짝 내려가 귀엽게
// 강아지: 짧게 떨어지는 "웍", 고양이: 올라갔다 내려오는 "냥"
const FORMANT = { a: [800, 1250], e: [500, 1850], i: [320, 2300], o: [520, 900], u: [360, 800] };
/**
 * @param {{ kind: 'human'|'dog'|'cat', freq: number, vowel: 'a'|'e'|'i'|'o'|'u', len: number, wobble: number, bright: number }} o
 */
export function babble(o) {
  const c = ac(); if (!c) return;
  const t = c.currentTime + 0.005;
  const end = t + o.len;
  const osc = c.createOscillator();
  const env = c.createGain();
  env.gain.setValueAtTime(0.0001, t);
  if (o.kind === 'dog') {
    osc.type = 'square';
    osc.frequency.setValueAtTime(o.freq * 1.35, t);
    osc.frequency.exponentialRampToValueAtTime(o.freq * 0.75, end);
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 1100; lp.Q.value = 2;
    env.gain.exponentialRampToValueAtTime(0.07, t + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, end);
    osc.connect(lp).connect(env).connect(master);
  } else if (o.kind === 'cat') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(o.freq * 0.85, t);
    osc.frequency.exponentialRampToValueAtTime(o.freq * 1.25, t + o.len * 0.45);
    osc.frequency.exponentialRampToValueAtTime(o.freq * 0.9, end);
    env.gain.exponentialRampToValueAtTime(0.075, t + 0.03);
    env.gain.exponentialRampToValueAtTime(0.0001, end);
    osc.connect(env).connect(master);
  } else {
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(o.freq * 1.03, t);
    osc.frequency.exponentialRampToValueAtTime(o.freq * 0.95, end);
    if (o.wobble) {
      // 떨리는 목소리: 7Hz로 음높이를 흔든다
      const lfo = c.createOscillator(), depth = c.createGain();
      lfo.frequency.value = 7; depth.gain.value = o.freq * o.wobble;
      lfo.connect(depth).connect(osc.frequency);
      lfo.start(t); lfo.stop(end + 0.02);
    }
    const [f1, f2] = FORMANT[o.vowel];
    const mixer = c.createGain();
    // 높은 목소리는 첫 공명을 기본음보다 위로 올린다 (기본음이 공명에 걸리면 'i'·'u'만 유난히 커진다)
    for (const [f, q, amp] of [[Math.max(f1 * o.bright, o.freq * 1.7), 5, 1], [f2 * o.bright, 8, 0.55]]) {
      const bp = c.createBiquadFilter(), g = c.createGain();
      bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
      g.gain.value = amp;
      osc.connect(bp).connect(g).connect(mixer);
    }
    env.gain.exponentialRampToValueAtTime(0.3, t + 0.008);
    env.gain.setValueAtTime(0.3, t + o.len * 0.45);
    env.gain.exponentialRampToValueAtTime(0.0001, end);
    mixer.connect(env).connect(master);
  }
  osc.start(t); osc.stop(end + 0.02);
}

export function doorBell() {
  const c = ac(); if (!c) return;
  const t0 = c.currentTime + 0.02;
  [[0.18, 1, 1], [0.405, 0.6, 1.012], [0.63, 0.32, 0.994]].forEach(([dt, amp, tune]) => {
    const t = t0 + dt;
    [[1, 0.07, 0.7], [2.42, 0.035, 0.38], [4.1, 0.016, 0.2], [5.9, 0.008, 0.12]].forEach(([mul, a, dur]) => {
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.value = 2349 * tune * mul;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(a * amp, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(master);
      o.start(t); o.stop(t + dur + 0.05);
    });
    const src = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
    src.buffer = noiseBuffer(c, 0.02);
    bp.type = 'bandpass'; bp.frequency.value = 6800; bp.Q.value = 4;
    g.gain.setValueAtTime(0.05 * amp, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.015);
    src.connect(bp).connect(g).connect(master);
    src.start(t);
  });
}

// 다이얼 딸깍
export function tick() {
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c, 0.04);
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 3;
  const g = c.createGain();
  g.gain.setValueAtTime(0.35, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
  src.connect(bp).connect(g).connect(master);
  src.start(t);
}

// 다이얼을 돌리는 소리: 딸깍 몇 번
export function dial(count = 5) {
  for (let i = 0; i < count; i++) setTimeout(tick, i * 55);
}

// 땡 — 금속 종소리 (비정수배 배음)
export function ding() {
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  const base = 1046.5;
  [[1, 0.32, 2.2], [2.76, 0.12, 1.2], [5.4, 0.05, 0.6], [0.5, 0.06, 1.6]].forEach(([mul, amp, dur]) => {
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.value = base * mul;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(amp, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + dur + 0.05);
  });
}

// 부드러운 두 음 — 식히기 끝
export function chime() {
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  [[659.3, 0], [880, 0.18]].forEach(([f, d]) => {
    const o = c.createOscillator();
    o.type = 'triangle';
    o.frequency.value = f;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t + d);
    g.gain.exponentialRampToValueAtTime(0.12, t + d + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d + 1.2);
    o.connect(g).connect(master);
    o.start(t + d); o.stop(t + d + 1.3);
  });
}

// 빵이 꺼질 때: 낮고 둔한 소리
export function thud() {
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  const o = c.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(140, t);
  o.frequency.exponentialRampToValueAtTime(55, t + 0.35);
  const g = c.createGain();
  g.gain.setValueAtTime(0.3, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + 0.5);
}

// 오븐 웅웅 — 낮게 걸러낸 갈색 잡음
export function setHum(on) {
  const c = ac(); if (!c) return;
  if (on && !hum) {
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c, 4, true);
    src.loop = true;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 320;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.18, c.currentTime + 1.5);
    src.connect(lp).connect(g).connect(master);
    src.start();
    hum = { src, g };
  } else if (!on && hum) {
    const { src, g } = hum;
    g.gain.cancelScheduledValues(c.currentTime);
    g.gain.setValueAtTime(g.gain.value, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.8);
    src.stop(c.currentTime + 0.9);
    hum = null;
  }
}
