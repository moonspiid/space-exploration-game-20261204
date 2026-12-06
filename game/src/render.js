// All drawing: the star chart, the surface walk, and the readable instrument panel.
import { WORLD_W, WORLD_H, UI, STAR_COLORS } from './config.js';
import { makeRng } from './world.js';

const r = makeRng(918273);
const sky = Array.from({ length: 340 }, () => ({ x: r() * WORLD_W * 1.4, y: r() * WORLD_H * 1.4, s: 0.6 + r() * 1.5, a: 0.2 + r() * 0.7, p: 0.12 + r() * 0.3 }));
const clouds = Array.from({ length: 5 }, () => ({ x: r() * WORLD_W, y: r() * WORLD_H, r: 300 + r() * 500, c: ['#15305e', '#2a1b4d', '#0e3c48'][(r() * 3) | 0] }));

function panel(ctx, x, y, w, h, alpha = 0.82) {
  ctx.fillStyle = `rgba(8,17,34,${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(99,230,214,0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color, weight = '500', align = 'left') {
  ctx.font = `${weight} ${size}px ui-monospace, Menlo, Consolas, monospace`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(str, x, y);
}

function bodyPos(planet, frame) {
  const a = planet.phase + frame * 0.00007 * (1 + planet.orbit / 100);
  return { x: Math.cos(a) * planet.orbit, y: Math.sin(a) * planet.orbit * 0.62 };
}

export function renderSpace(ctx, s, frame) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  const z = s.zoom;
  const sx = (x) => (x - s.cam.x) * z + W / 2;
  const sy = (y) => (y - s.cam.y) * z + H / 2;

  ctx.fillStyle = UI.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  if (s.shaken > 0) ctx.translate(Math.sin(frame * 0.7) * s.shaken * 4, Math.cos(frame * 0.9) * s.shaken * 3);
  for (const c of clouds) {
    const x = sx(c.x * 0.45 + s.cam.x * 0.55);
    const y = sy(c.y * 0.45 + s.cam.y * 0.55);
    const g = ctx.createRadialGradient(x, y, 0, x, y, c.r * z);
    g.addColorStop(0, c.c + '77');
    g.addColorStop(1, c.c + '00');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  for (const st of sky) {
    const x = ((st.x - s.cam.x * st.p) * z + W / 2) % (WORLD_W * z * 1.4);
    const y = ((st.y - s.cam.y * st.p) * z + H / 2) % (WORLD_H * z * 1.4);
    ctx.globalAlpha = Math.max(0.05, st.a * (0.65 + 0.35 * Math.sin(frame * 0.02 + st.x * 0.01)));
    ctx.fillStyle = '#dfeaff';
    ctx.fillRect((x + WORLD_W * z) % W, (y + WORLD_H * z) % H, st.s, st.s);
  }
  ctx.globalAlpha = 1;

  ctx.strokeStyle = 'rgba(99,230,214,0.045)';
  ctx.lineWidth = 1;
  const gx0 = Math.floor((s.cam.x - W / (2 * z)) / 400) * 400;
  const gy0 = Math.floor((s.cam.y - H / (2 * z)) / 400) * 400;
  for (let gx = gx0; gx < s.cam.x + W / (2 * z) + 400; gx += 400) {
    ctx.beginPath(); ctx.moveTo(sx(gx), 0); ctx.lineTo(sx(gx), H); ctx.stroke();
  }
  for (let gy = gy0; gy < s.cam.y + H / (2 * z) + 400; gy += 400) {
    ctx.beginPath(); ctx.moveTo(0, sy(gy)); ctx.lineTo(W, sy(gy)); ctx.stroke();
  }

  if (s.visited.length > 1) {
    ctx.strokeStyle = 'rgba(99,230,214,0.32)';
    ctx.setLineDash([7, 8]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    s.visited.forEach((id, i) => {
      const sys = s.world.systems[id];
      if (i === 0) ctx.moveTo(sx(sys.x), sy(sys.y));
      else ctx.lineTo(sx(sys.x), sy(sys.y));
    });
    ctx.lineTo(sx(s.ship.x), sy(s.ship.y));
    ctx.stroke();
    ctx.setLineDash([]);
  }

  for (const sys of s.world.systems) {
    const X = sx(sys.x);
    const Y = sy(sys.y);
    if (X < -240 || X > W + 240 || Y < -240 || Y > H + 240) continue;
    ctx.strokeStyle = 'rgba(140,170,220,0.16)';
    ctx.lineWidth = 1;
    for (const p of sys.planets) {
      const b = bodyPos(p, frame);
      ctx.beginPath();
      ctx.ellipse(X, Y, p.orbit * z, p.orbit * 0.62 * z, 0, 0, Math.PI * 2);
      ctx.stroke();
      const px = X + b.x * z;
      const py = Y + b.y * z;
      const known = s.scanned.has(p.id);
      const rad = Math.max(5, p.size * z * 1.15);
      if (known) {
        const g = ctx.createRadialGradient(px - rad / 3, py - rad / 3, 1, px, py, rad);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.35, p.type.color);
        g.addColorStop(1, '#101a2c');
        ctx.fillStyle = g;
      } else ctx.fillStyle = '#33445f';
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
      if (known && z > 1.0) text(ctx, p.name, px + rad + 5, py + 3 + (sys.planets.indexOf(p) - 1) * 13, 10, UI.dim);
      if (!known && z > 1.0) text(ctx, '?', px, py + 3, 10, '#8ea5c8', '600', 'center');
    }
    const glow = ctx.createRadialGradient(X, Y, 0, X, Y, 220 * z);
    glow.addColorStop(0, sys.star + '99');
    glow.addColorStop(0.35, sys.star + '33');
    glow.addColorStop(1, sys.star + '00');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(X, Y, 220 * z, 0, Math.PI * 2);
    ctx.fill();
    const core = ctx.createRadialGradient(X, Y, 0, X, Y, 30 * z);
    core.addColorStop(0, '#ffffff');
    core.addColorStop(0.4, sys.star);
    core.addColorStop(1, sys.star + '00');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(X, Y, 30 * z, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, sys.name.toUpperCase(), X, Y - 14 * z - 6, Math.max(9, 11 * z), '#b8c9e6', '600', 'center');
    if (sys.echo) {
      const pulse = 12 + (frame % 90) * 0.32;
      ctx.strokeStyle = s.echoes.has(sys.id) ? 'rgba(255,207,112,0.9)' : 'rgba(215,166,255,0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(X, Y, pulse * z, 0, Math.PI * 2);
      ctx.stroke();
      if (s.echoes.has(sys.id)) text(ctx, 'ECHO', X, Y + 30 * z, 11, UI.gold, '700', 'center');
    }
  }

  if (s.waypoint) {
    const X = sx(s.waypoint.x);
    const Y = sy(s.waypoint.y);
    ctx.strokeStyle = UI.gold;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(X - 10, Y); ctx.lineTo(X + 10, Y);
    ctx.moveTo(X, Y - 10); ctx.lineTo(X, Y + 10);
    ctx.stroke();
    text(ctx, 'WAYPOINT', X + 14, Y - 12, 11, UI.gold, '700');
  }

  for (const c of s.comets) {
    const cx = sx(c.x);
    const cy = sy(c.y);
    c.trail.forEach((p, i) => {
      const t = (i + 1) / c.trail.length;
      ctx.globalAlpha = t * 0.55;
      ctx.fillStyle = i % 2 ? '#9fe8ff' : '#ffffff';
      ctx.beginPath();
      ctx.arc(sx(p.x), sy(p.y), t * 7 * z, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, 26 * z);
    halo.addColorStop(0, '#ffffff');
    halo.addColorStop(0.35, '#8fe8ff');
    halo.addColorStop(1, '#8fe8ff00');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, 26 * z, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(c.spin);
    ctx.fillStyle = '#d9f6ff';
    ctx.beginPath();
    ctx.moveTo(13 * z, 0); ctx.lineTo(-9 * z, -6 * z); ctx.lineTo(-9 * z, 6 * z);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    const mwx = (s.mouse.x - W / 2) / z + s.cam.x;
    const mwy = (s.mouse.y - H / 2) / z + s.cam.y;
    if (Math.hypot(mwx - c.x, mwy - c.y) < 60) {
      ctx.strokeStyle = `rgba(99,230,214,${0.4 + 0.3 * Math.sin(frame * 0.08)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 38 * z, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  for (const b of s.bursts) {
    for (let i = 0; i < 16; i++) {
      const a = i * 0.39;
      const r = (1 - b.life) * 90 * z;
      ctx.globalAlpha = Math.max(0, b.life);
      ctx.fillStyle = i % 2 ? '#ffd479' : '#9fe8ff';
      ctx.fillRect(sx(b.x) + Math.cos(a) * r, sy(b.y) + Math.sin(a) * r, 3, 3);
    }
    ctx.globalAlpha = 1;
  }

  if (s.trailVisibility !== false && s.ship.trail.length > 1) {
    ctx.strokeStyle = 'rgba(99,230,214,0.35)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    s.ship.trail.forEach((p, i) => { if (i === 0) ctx.moveTo(sx(p.x), sy(p.y)); else ctx.lineTo(sx(p.x), sy(p.y)); });
    ctx.stroke();
  }

  const X = sx(s.ship.x);
  const Y = sy(s.ship.y);
  if (s.ember > 0) {
    for (let i = 0; i < 18; i++) {
      const ang = (i * 2.4 + frame * 0.01) % (Math.PI * 2);
      const r = 30 + ((i * 37 + frame * 0.4) % 90) * (1.4 - s.ember);
      ctx.globalAlpha = s.ember * 0.7;
      ctx.fillStyle = i % 2 ? '#ffb45c' : '#fff0c0';
      ctx.fillRect(X + Math.cos(ang) * r, Y + Math.sin(ang) * r, 3, 3);
    }
    ctx.globalAlpha = 1;
  }
  if (s.pulse > 0) {
    ctx.strokeStyle = `rgba(99,230,214,${s.pulse * s.pulse * 0.8})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(X, Y, (1 - s.pulse) * 220 * z, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(X, Y);
  ctx.rotate(s.ship.angle);
  if (s.ship.thrusting) {
    ctx.fillStyle = '#ffb45c';
    ctx.beginPath();
    ctx.moveTo(-14, -6); ctx.lineTo(-30 - (frame % 5), 0); ctx.lineTo(-14, 6);
    ctx.fill();
    for (let i = 0; i < 12; i++) {
      const t = ((frame * 0.03 + i * 0.17) % 1);
      ctx.globalAlpha = (1 - t) * 0.8;
      ctx.fillStyle = i % 3 === 0 ? '#fff0c0' : '#ff9a4d';
      ctx.fillRect(-22 - t * 54, (i % 5 - 2) * 2.4, 3 + t * 2, 2.5);
    }
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = '#e9f5ff';
  ctx.strokeStyle = UI.cyan;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(24, 0); ctx.lineTo(-14, -14); ctx.lineTo(-7, 0); ctx.lineTo(-14, 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.restore();
  renderHUD(ctx, s, frame, false);
}

export function renderSurface(ctx, s, frame) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  const id = s.surfacePlanet?.type?.id || 'ash';
  const palettes = {
    ice: ['#071c2b', '#14445c', '#06121d', '#9fe8ff', '#0b2233', '#2b5f74', '#d8f4ff'],
    ember: ['#2a0e06', '#6b2310', '#160806', '#ffb066', '#2a1109', '#7c3a22', '#ffe0b0'],
    verdant: ['#061d17', '#155137', '#04120e', '#8affc0', '#0a251b', '#276347', '#d6ffe8'],
    relic: ['#1b1405', '#5c4510', '#0d0a03', '#ffd97a', '#241b08', '#7a6126', '#fff0bd'],
    gas: ['#1a1030', '#3d2358', '#0b0718', '#d9b3ff', '#1a1230', '#4c3268', '#f0dcff'],
    ash: ['#160e28', '#3a1c33', '#0e0a18', '#ffcd9b', '#121624', '#4a3d62', '#eaf3ff']
  };
  const pal = palettes[id] || palettes.ash;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, pal[0]);
  g.addColorStop(0.6, pal[1]);
  g.addColorStop(1, pal[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 120; i++) {
    const x = (i * 137.5) % W;
    const y = (i * 61.3) % (H * 0.6);
    ctx.fillStyle = pal[6];
    ctx.globalAlpha = 0.2 + (i % 5) * 0.1;
    ctx.fillRect(x, y, 1.6, 1.6);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = pal[3] + '88';
  ctx.beginPath();
  ctx.arc(W * 0.78, H * 0.2, 70, 0, Math.PI * 2);
  ctx.fill();
  const base = H * 0.72;
  const ridge = (x) => base - 38 * Math.sin(x * 0.006 + 1.2) - 22 * Math.sin(x * 0.017) - 9 * Math.sin(x * 0.041);
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 6) ctx.lineTo(x, ridge(x));
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fillStyle = pal[4];
  ctx.fill();
  ctx.strokeStyle = pal[5];
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 6) { if (x === 0) ctx.moveTo(x, ridge(x)); else ctx.lineTo(x, ridge(x)); }
  ctx.stroke();
  for (let i = 0; i < 40; i++) {
    const x = (i * 211.7) % W;
    const y = ridge(x) + 8 + (i % 4) * 9;
    ctx.fillStyle = i % 3 === 0 ? pal[5] : pal[4];
    ctx.beginPath();
    ctx.ellipse(x, y, 5 + (i % 5) * 3, 3 + (i % 3) * 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 3; i++) {
    const x = W * (0.26 + i * 0.24);
    const y = ridge(x);
    const got = s.sitesDone > i;
    const col = got ? UI.gold : UI.cyan;
    const halo = ctx.createRadialGradient(x, y - 34, 2, x, y - 34, 42);
    halo.addColorStop(0, (got ? '#ffcf70' : '#63e6d6') + '66');
    halo.addColorStop(1, '#00000000');
    ctx.fillStyle = halo;
    ctx.fillRect(x - 44, y - 78, 88, 88);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x, y - 52); ctx.lineTo(x + 14, y - 30); ctx.lineTo(x, y - 8); ctx.lineTo(x - 14, y - 30);
    ctx.closePath();
    ctx.fill();
    text(ctx, got ? `SITE ${i + 1} · LOGGED` : `SITE ${i + 1}`, x, y - 62, 14, col, '700', 'center');
  }
  const roverX = W * s.roverX;
  const roverY = ridge(roverX) - 16;
  for (let i = 0; i < 14; i++) {
    const t = (frame * 0.012 + i * 0.31) % 1;
    const px = roverX - 34 - t * 70;
    const py = roverY + Math.sin(i * 2.1 + frame * 0.02) * 9;
    ctx.globalAlpha = (1 - t) * 0.5;
    ctx.fillStyle = pal[3];
    ctx.fillRect(px, py, 2.5, 2.5);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#e8f2ff';
  ctx.fillRect(roverX - 38, roverY - 26, 74, 25);
  ctx.fillStyle = UI.cyan;
  ctx.fillRect(roverX + 12, roverY - 21, 20, 10);
  ctx.fillStyle = '#0b1220';
  for (const wx of [-26, 19]) { ctx.beginPath(); ctx.arc(roverX + wx, roverY + 2, 10, 0, Math.PI * 2); ctx.fill(); }
  text(ctx, 'ROVER', roverX, roverY + 32, 12, pal[6], '700', 'center');
  text(ctx, s.surfaceName.toUpperCase(), W / 2, 62, 22, pal[6], '700', 'center');
  text(ctx, 'SURVEY WALK · ARROWS to drive · SPACE at a site · E to launch', W / 2, 88, 13, UI.dim, '500', 'center');
  renderHUD(ctx, s, frame, true);
}

function renderHUD(ctx, s, frame, onSurface) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  panel(ctx, 18, 18, 250, 92);
  text(ctx, 'HOLLOW LIGHT', 32, 46, 20, '#eaf3ff', '700');
  text(ctx, "CARTOGRAPHER'S RUN", 32, 66, 10, UI.cyan, '600');
  text(ctx, `ECHOES  ${s.echoes.size}/${6}`, 32, 92, 15, UI.gold, '700');
  text(ctx, `[V] AUDIO: ${s.muted ? 'OFF' : 'ON'}`, 32, 124, 11, s.muted ? UI.dim : UI.cyan, '700');
  [['1 THR', 'thrust'], ['2 SCAN', 'scanner'], ['3 CHRONO', 'chrono']].forEach(([label, key], i) => {
    text(ctx, `[${label}] ${s.upgrades[key] ? 'ON' : '—'}`, 32 + i * 78, 141, 10, s.upgrades[key] ? UI.gold : UI.dim, '700');
  });

  panel(ctx, W - 232, 18, 214, 92);
  text(ctx, 'AETHER', W - 216, 44, 12, UI.dim, '600');
  text(ctx, String(s.resource).padStart(3, '0'), W - 216, 88, 38, UI.gold, '700');
  text(ctx, 'found', W - 32, 86, 12, UI.dim, '500', 'right');

  panel(ctx, 18, H - 104, 270, 84);
  text(ctx, 'FUEL', 32, H - 78, 12, UI.dim, '700');
  ctx.fillStyle = '#1c2840';
  ctx.fillRect(66, H - 86, 206, 10);
  ctx.fillStyle = s.fuel < 25 ? '#ff8b6b' : UI.gold;
  ctx.fillRect(66, H - 86, 206 * Math.max(0, s.fuel) / 100, 10);
  text(ctx, 'CYCLES', 32, H - 48, 12, UI.dim, '700');
  ctx.fillStyle = '#1c2840';
  ctx.fillRect(66, H - 56, 206, 10);
  ctx.fillStyle = UI.cyan;
  ctx.fillRect(66, H - 56, 206 * Math.max(0, 1 - s.time / 160), 10);

  const lw = 322;
  const lx = W - lw - 18;
  const ly = H - 168;
  panel(ctx, lx, ly, lw, 148);
  text(ctx, 'DISCOVERY LOG', lx + 14, ly + 24, 12, UI.cyan, '700');
  s.log.slice(-4).forEach((line, i) => {
    const y = ly + 48 + i * 25;
    text(ctx, `${String(s.log.length - Math.min(4, s.log.length) + i + 1).padStart(2, '0')}`, lx + 14, y, 11, UI.dim, '700');
    text(ctx, line.slice(0, 44), lx + 38, y, 12, '#c9d8f2', '500');
  });

  if (!onSurface) {
    const mw = 186;
    const mh = 118;
    const mx = W - 232;
    const my = 126;
    panel(ctx, mx, my, mw, mh, 0.7);
    const px = (x) => mx + 10 + (x / WORLD_W) * (mw - 20);
    const py = (y) => my + 10 + (y / WORLD_H) * (mh - 20);
    for (const sys of s.world.systems) {
      ctx.fillStyle = s.visited.includes(sys.id) ? UI.gold : '#66799c';
      ctx.fillRect(px(sys.x), py(sys.y), 3, 3);
    }
    ctx.fillStyle = '#ff5f5f';
    ctx.fillRect(px(s.ship.x) - 2, py(s.ship.y) - 2, 5, 5);
    if (s.waypoint) {
      ctx.strokeStyle = UI.gold;
      ctx.strokeRect(px(s.waypoint.x) - 3, py(s.waypoint.y) - 3, 6, 6);
    }
  }

  if (s.mode === 'end') {
    ctx.fillStyle = 'rgba(3,7,16,0.86)';
    ctx.fillRect(0, 0, W, H);
    panel(ctx, W / 2 - 260, H / 2 - 130, 520, 260, 0.94);
    text(ctx, s.endTitle, W / 2, H / 2 - 74, 30, UI.gold, '700', 'center');
    s.endLines.forEach((line, i) => text(ctx, line, W / 2, H / 2 - 22 + i * 30, 17, '#d9e6fb', '500', 'center'));
    text(ctx, 'ENTER · new voyage', W / 2, H / 2 + 112, 14, UI.cyan, '600', 'center');
  }
}
