// Deterministic star chart: a seeded generator, never a public puzzle collection.
import { WORLD_W, WORLD_H, SYSTEM_COUNT, HEADS, TAILS, STAR_COLORS, TYPES } from './config.js';

export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeWorld(seed = 20261205) {
  const r = makeRng(seed);
  const systems = [];
  const used = new Set();
  for (let i = 0; i < SYSTEM_COUNT; i++) {
    let x, y, tries = 0;
    do {
      x = 250 + r() * (WORLD_W - 500);
      y = 220 + r() * (WORLD_H - 440);
      tries += 1;
    } while (tries < 60 && systems.some((s) => Math.hypot(s.x - x, s.y - y) < 420));
    let name;
    do { name = HEADS[(r() * HEADS.length) | 0] + TAILS[(r() * TAILS.length) | 0]; } while (used.has(name));
    used.add(name);
    const count = 1 + ((r() * 3) | 0);
    const planets = [];
    for (let p = 0; p < count; p++) {
      const type = TYPES[(r() * TYPES.length) | 0];
      planets.push({
        id: `${i}-${p}`, type, orbit: 74 + p * 48 + r() * 24, phase: r() * Math.PI * 2,
        size: 20 + r() * 10, name: `${name} ${['I', 'II', 'III', 'IV'][p]}`
      });
    }
    systems.push({ id: i, name, x, y, star: STAR_COLORS[(r() * STAR_COLORS.length) | 0], planets, echo: i % 4 === 3 });
  }
  systems[0].x = WORLD_W / 2;
  systems[0].y = WORLD_H / 2;
  systems[0].name = 'Halcyon Gate';
  systems[0].echo = false;
  return { systems, home: systems[0], seed };
}
