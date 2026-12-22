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
