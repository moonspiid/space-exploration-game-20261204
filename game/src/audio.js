// Zero-dependency procedural Web Audio: every sound is synthesized at run time.
let ctx = null;
let master = null;
let muted = false;
let thrust = null;
let ambient = null;
let started = false;

function ac() {
  if (!ctx) {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return null;
    ctx = new A();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.9;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function noiseBuffer(a, seconds) {
  const n = Math.floor(a.sampleRate * seconds);
  const buf = a.createBuffer(1, n, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

function tone(a, freq, start, duration, shape, peak, endFreq) {
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = shape;
  o.frequency.setValueAtTime(freq, start);
  if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, start + duration);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(peak, start + Math.min(0.02, duration / 4));
  g.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  o.connect(g).connect(master);
  o.start(start);
  o.stop(start + duration + 0.02);
}

function crackle(a, start, duration, peak) {
  const src = a.createBufferSource();
  const filt = a.createBiquadFilter();
  const g = a.createGain();
  src.buffer = noiseBuffer(a, duration);
  filt.type = 'bandpass';
  filt.frequency.value = 1800;
  filt.Q.value = 1.2;
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(peak, start + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  src.connect(filt).connect(g).connect(master);
  src.start(start);
  src.stop(start + duration + 0.02);
}

export function initAudio() {
  if (started) return;
  started = true;
  const wake = () => {
    const a = ac();
    if (!a) return;
    if (!ambient) {
      ambient = a.createGain();
      ambient.gain.value = 0.012;
      ambient.connect(master);
      for (const f of [55, 82.5]) {
        const o = a.createOscillator();
        o.type = 'sine';
        o.frequency.value = f;
        o.connect(ambient);
        o.start();
      }
    }
    a.resume();
  };
  addEventListener('keydown', wake, { passive: true });
  addEventListener('pointerdown', wake, { passive: true });
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.9;
  return !muted;
}

export function setThrust(on) {
  const a = ac();
  if (!a) return;
  if (on && !thrust) {
    const o = a.createOscillator();
    const f = a.createBiquadFilter();
    const g = a.createGain();
    o.type = 'sawtooth';
    o.frequency.value = 48;
    f.type = 'lowpass';
    f.frequency.value = 180;
    g.gain.setValueAtTime(0.0001, a.currentTime);
    g.gain.exponentialRampToValueAtTime(0.07, a.currentTime + 0.12);
    o.connect(f).connect(g).connect(master);
    o.start();
    thrust = { o, g };
  } else if (!on && thrust) {
    const t = a.currentTime;
    thrust.g.gain.cancelScheduledValues(t);
    thrust.g.gain.setValueAtTime(Math.max(0.0001, thrust.g.gain.value), t);
    thrust.g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    thrust.o.stop(t + 0.16);
    thrust = null;
  }
}

export function sound(kind) {
  const a = ac();
  if (!a || muted) return;
  const t = a.currentTime;
  if (kind === 'scan') {
    tone(a, 320, t, 0.55, 'sine', 0.05, 1300);
    tone(a, 1320, t + 0.28, 0.35, 'sine', 0.025);
  } else if (kind === 'find' || kind === 'upgrade') {
    const notes = kind === 'upgrade' ? [523, 659, 784, 1047] : [659, 784, 988, 1319];
    notes.forEach((f, i) => tone(a, f, t + i * 0.09, 0.28, 'triangle', 0.045));
  } else if (kind === 'land' || kind === 'launch') {
    tone(a, kind === 'land' ? 260 : 180, t, 0.32, 'square', 0.05, 70);
    crackle(a, t, 0.22, 0.035);
  } else if (kind === 'comet') {
    [1568, 2093, 2637].forEach((f, i) => tone(a, f, t + i * 0.05, 0.35, 'sine', 0.035));
    crackle(a, t, 0.35, 0.04);
    tone(a, 440, t + 0.1, 0.4, 'sine', 0.03, 880);
  } else if (kind === 'refuel') {
    crackle(a, t, 0.7, 0.06);
    tone(a, 420, t, 0.5, 'sine', 0.035, 900);
  } else if (kind === 'warn') {
    tone(a, 220, t, 0.16, 'square', 0.025);
    tone(a, 220, t + 0.22, 0.16, 'square', 0.025);
  } else {
    tone(a, 180, t, 0.2, 'sine', 0.03, 120);
  }
}
