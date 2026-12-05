// Small procedural sounds: no audio files, no network.
let ctx = null;
function ac() {
  if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (A) ctx = new A(); }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}
export function sound(kind) {
  const a = ac();
  if (!a) return;
  const now = a.currentTime;
  const notes = { scan: [520, 780], find: [660, 990, 1320], land: [300, 210], refuel: [400, 600], fail: [180, 120] }[kind] || [440];
  notes.forEach((f, i) => {
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = kind === 'find' ? 'triangle' : 'sine';
    o.frequency.setValueAtTime(f, now + i * 0.08);
    g.gain.setValueAtTime(0.0001, now + i * 0.08);
    g.gain.exponentialRampToValueAtTime(0.06, now + i * 0.08 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.08 + 0.22);
    o.connect(g).connect(a.destination);
    o.start(now + i * 0.08);
    o.stop(now + i * 0.08 + 0.24);
  });
}
