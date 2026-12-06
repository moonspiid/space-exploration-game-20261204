// Hollow Light: the voyage loop, instruments and the original game's own capture presets.
import { WORLD_W, WORLD_H, START_FUEL, TIME_LIMIT, TARGET_ECHOES, UI } from './config.js';
import { makeWorld } from './world.js';
import { makeShip, stepShip, nearestSystem } from './ship.js';
import { renderSpace, renderSurface } from './render.js';
import { sound, initAudio, toggleMute, setThrust } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const world = makeWorld();
const keys = new Set();
const capture = new URLSearchParams(location.search).get('capture');
initAudio();

function fresh() {
  const ship = makeShip(world.home);
  return {
    world, ship, cam: { x: ship.x, y: ship.y }, zoom: 0.95, fuel: START_FUEL, time: 0,
    resource: 0, scanned: new Set(), echoes: new Set(), visited: [0], log: ['Halcyon Gate · departure logged'],
    waypoint: null, pulse: 0, selectedId: null, mode: 'title', sitesDone: 0, roverX: 0.5, surfaceName: '', surfacePlanet: null,
    muted: false, shaken: 0, ember: 0, lastWarn: 0, skimmed: new Set(), upgrades: { thrust: false, scanner: false, chrono: false },
    comets: [], bursts: [], mouse: { x: -999, y: -999 }, cometClock: 0, nextComet: 12 + Math.random() * 6,
    endTitle: '', endLines: []
  };
}
const s = fresh();
const say = (line) => { s.log.push(line); if (s.log.length > 30) s.log.shift(); };

function spawnComet() {
  const side = Math.random() < 0.5 ? -1 : 1;
  const dir = Math.random() < 0.5 ? 1 : -1;
  const x = s.cam.x + side * (canvas.width / (2 * s.zoom) + 120);
  const y = s.cam.y + (Math.random() - 0.5) * (canvas.height / s.zoom) * 0.7;
  const speed = 1.6 + Math.random() * 1.1;
  s.comets.push({ x, y, vx: -side * speed, vy: dir * speed * 0.55, spin: Math.random() * 6, trail: [] });
}

function harvestComet(i) {
  const c = s.comets[i];
  s.comets.splice(i, 1);
  s.fuel = Math.min(100, s.fuel + 14);
  s.shaken = 0.8;
  s.bursts.push({ x: c.x, y: c.y, life: 1 });
  say('Comet core harvested · +14% fuel');
  sound('comet');
}

function end(title, lines) {
  s.mode = 'end';
  s.endTitle = title;
  s.endLines = lines;
  sound('find');
}

function scan() {
  const near = nearestSystem(world, s.ship.x, s.ship.y, s.upgrades.scanner ? 420 : 250);
  if (!near) { say('No signal in range. Drift closer.'); sound('fail'); return; }
  const sys = near.system;
  let gained = 0;
  for (const p of sys.planets) {
    if (!s.scanned.has(p.id)) {
      s.scanned.add(p.id);
      s.resource += p.type.yield;
      gained += p.type.yield;
      say(`${p.name} · ${p.type.note} · +${p.type.yield}`);
    }
  }
  if (sys.echo && !s.echoes.has(sys.id)) {
    s.echoes.add(sys.id);
    say(`ECHO fixed at ${sys.name} · ${s.echoes.size}/${TARGET_ECHOES}`);
    gained += 4;
    s.resource += 4;
  }
  if (!s.visited.includes(sys.id)) s.visited.push(sys.id);
  s.time += 3;
  s.pulse = 1;
  s.selectedId = sys.id;
  sound(gained > 0 ? 'find' : 'scan');
  if (s.echoes.size >= TARGET_ECHOES) end('THE MAP ANSWERS', [
    `All ${TARGET_ECHOES} echoes charted at ${Math.round(s.time)} cycles.`,
    `${s.resource} aether carried home · ${s.scanned.size} worlds logged.`,
    'Hollow Light is no longer empty.'
  ]);
}

function land() {
  const near = nearestSystem(world, s.ship.x, s.ship.y, 230);
  if (!near) { say('No surface within reach.'); sound('fail'); return; }
  const sys = near.system;
  const planet = sys.planets.find((p) => s.scanned.has(p.id)) || sys.planets[0];
  if (!s.scanned.has(planet.id)) {
    s.scanned.add(planet.id);
    s.resource += planet.type.yield;
    say(`${planet.name} · ${planet.type.name} · +${planet.type.yield}`);
  }
  s.mode = 'surface';
  s.surfaceName = planet.name;
  s.surfacePlanet = planet;
  s.sitesDone = 0;
  s.roverX = 0.22;
  s.time += 1;
  s.shaken = 1;
  sound('land');
}

function survey() {
  const siteXs = [0.26, 0.5, 0.74];
  let pick = -1;
  let nearest = 0.07;
  siteXs.forEach((x, i) => {
    const d = Math.abs(s.roverX - x);
    if (d < nearest && i >= s.sitesDone) { nearest = d; pick = i; }
  });
  if (pick < 0) { say('Drive closer to an unlogged site with the arrow keys.'); sound('fail'); return; }
  s.sitesDone = pick + 1;
  const yieldNow = 3 + s.sitesDone * 2;
  s.resource += yieldNow;
  s.time += 2;
  s.fuel = Math.max(0, s.fuel - 0.6);
  say(`Rover site ${pick + 1} · sample sealed · +${yieldNow}`);
  sound('find');
}

function launch() {
  s.mode = 'space';
  s.ship.vx = 1.4;
  s.ship.vy = -0.8;
  say(`${s.surfaceName} · ascent and orbit regained`);
  s.shaken = 0.7;
  sound('land');
}

function refuel() {
  const near = nearestSystem(world, s.ship.x, s.ship.y, s.upgrades.scanner ? 420 : 280);
  if (!near) { say('No star close enough to skim.'); sound('fail'); return; }
  if (s.skimmed.has(near.system.id)) { say(`${near.system.name} already skimmed. Find another star.`); sound('fail'); return; }
  s.skimmed.add(near.system.id);
  s.fuel = Math.min(100, s.fuel + 38);
  s.time += 4;
  s.ember = 1;
  s.shaken = 1;
  say(`${near.system.name} · helium skim · fuel restored`);
  sound('refuel');
}

function buyUpgrade(n) {
  const specs = {
    1: ['thrust', 15, 'Thrusters · fuel burn -30%'],
    2: ['scanner', 20, 'Long Scanner · range 420'],
    3: ['chrono', 25, 'Chrono Core · cycle drain -25%']
  }[n];
  if (!specs) return;
  const [key, cost, label] = specs;
  if (s.upgrades[key]) { say(`${label} already installed.`); return; }
  if (s.resource < cost) { say(`${label} needs ${cost} aether.`); sound('fail'); return; }
  s.resource -= cost;
  s.upgrades[key] = true;
  say(`${label} · installed`);
  sound('upgrade');
}

function applyCapture(name) {
  s.mode = 'space';
  s.log = [];
  const place = (i, dx, dy) => {
    const sys = world.systems[i];
    s.ship.x = sys.x + dx;
    s.ship.y = sys.y + dy;
    s.cam.x = s.ship.x;
    s.cam.y = s.ship.y;
    return sys;
  };
  if (name === 'cover') {
    const sys = place(5, 120, 40);
    s.visited = [0, 2, 5];
    s.waypoint = { x: world.systems[9].x, y: world.systems[9].y };
    sys.planets.forEach((p) => s.scanned.add(p.id));
    s.scanned.add(world.systems[2].planets[0].id);
    s.echoes.add(world.systems[3].id);
    s.resource = 42;
    s.fuel = 71;
    s.time = 38;
    s.log = ['Halcyon Gate · departure logged', 'Verrara I · frozen sea · +5', 'Echo at Ashora · signal fixed', 'Korax II · molten crust · +7'];
    s.comets.push({ x: s.ship.x - 250, y: s.ship.y - 115, vx: 1.8, vy: 0.9, spin: 0.4, trail: Array.from({ length: 14 }, (_, i) => ({ x: s.ship.x - 250 - i * 17, y: s.ship.y - 115 - i * 8 })) });
  } else if (name === 'scan') {
    const sys = place(7, 95, 20);
    s.zoom = 1.06;
    s.visited = [0, 4, 7];
    sys.planets.forEach((p) => s.scanned.add(p.id));
    s.echoes.add(world.systems[3].id);
    s.resource = 58;
    s.fuel = 63;
    s.time = 52;
    s.pulse = 0.8;
    s.log = ['Thalvek I · storm belts · +6', 'Relic trace on Nyora III', 'Echo at Ashora · signal fixed', 'Zanese II · living canopy · +9'];
    s.comets.push({ x: s.ship.x - 170, y: s.ship.y - 105, vx: 1.6, vy: 1.1, spin: 1.2, trail: Array.from({ length: 14 }, (_, i) => ({ x: s.ship.x - 170 - i * 16, y: s.ship.y - 105 - i * 9 })) });
  } else if (name === 'route') {
    place(11, 0, 60);
    s.zoom = 0.52;
    s.visited = [0, 2, 3, 5, 7, 9, 11, 14, 17];
    for (const id of s.visited) world.systems[id].planets.forEach((p) => s.scanned.add(p.id));
    [3, 7, 11, 15].forEach((id) => s.echoes.add(id));
    s.waypoint = { x: world.systems[21].x, y: world.systems[21].y };
    s.resource = 118;
    s.fuel = 48;
    s.time = 96;
    s.log = ['Nydrra I · ancient structures · +12', 'Echo at Orlune · signal fixed', 'Solmoor II · frozen sea · +5', 'Quenthys I · living canopy · +9'];
  } else if (name === 'surface') {
    const sys = place(9, 40, 30);
    s.mode = 'surface';
    s.surfaceName = sys.planets[0].name;
    s.surfacePlanet = sys.planets[0];
    s.scanned.add(sys.planets[0].id);
    s.sitesDone = 2;
    s.roverX = 0.68;
    s.echoes.add(world.systems[3].id);
    s.echoes.add(world.systems[7].id);
    s.resource = 74;
    s.fuel = 55;
    s.time = 71;
    s.log = ['Verrara I · frozen sea · +5', 'Echo at Ashora · signal fixed', 'Korax II · molten crust · +7', 'Rover site 2 · sample sealed · +7'];
  } else if (name === 'end') {
    place(5, 0, 0);
    [3, 7, 11, 15, 19, 22].forEach((id) => s.echoes.add(id));
    s.resource = 156;
    s.time = 142;
    end('THE MAP ANSWERS', ['All 6 echoes charted at 142 cycles.', '156 aether carried home · 21 worlds logged.', 'Hollow Light is no longer empty.']);
  }
}
if (capture) applyCapture(capture);

function drawIntro(c) {
  const W = c.canvas.width;
  const H = c.canvas.height;
  c.fillStyle = 'rgba(3,7,16,0.88)';
  c.fillRect(0, 0, W, H);
  c.textAlign = 'center';
  c.font = '700 42px ui-monospace, Menlo, monospace';
  c.fillStyle = '#eaf3ff';
  c.fillText('HOLLOW LIGHT', W / 2, H / 2 - 104);
  c.font = '600 15px ui-monospace, Menlo, monospace';
  c.fillStyle = UI.cyan;
  c.fillText("CARTOGRAPHER'S RUN · chart 6 echoes before your cycles run out", W / 2, H / 2 - 66);
  c.font = '500 15px ui-monospace, Menlo, monospace';
  c.fillStyle = '#c9d8f2';
  const lines = [
    'ARROWS  thrust · drift carries you    SPACE  scan a star system',
    'E  land / launch · ARROWS drive the rover, SPACE at a site logs it',
    'R  skim once per star    V  mute    1/2/3  buy upgrades with aether',
    'Scan worlds for aether. Echoes wait in the outer systems.'
  ];
  lines.forEach((l, i) => c.fillText(l, W / 2, H / 2 - 18 + i * 27));
  c.font = '700 18px ui-monospace, Menlo, monospace';
  c.fillStyle = UI.gold;
  c.fillText('ENTER  ·  LAUNCH', W / 2, H / 2 + 130);
  c.textAlign = 'left';
}

addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  if (e.repeat) return;
  if (e.code === 'KeyV') { s.muted = toggleMute(); say(s.muted ? 'Audio muted' : 'Audio live'); return; }
  if (e.code === 'Enter') {
    if (s.mode === 'title') { s.mode = 'space'; say('Helm live · chart the echoes'); sound('scan'); }
    else if (s.mode === 'end') { Object.assign(s, fresh()); s.mode = 'space'; }
    return;
  }
  if (s.mode === 'surface') {
    if (e.code === 'Space') survey();
    else if (e.code === 'KeyE') launch();
    return;
  }
  if (s.mode !== 'space') return;
  if (e.code === 'Space') scan();
  else if (e.code === 'KeyE') land();
  else if (e.code === 'KeyR') refuel();
  else if (e.code === 'KeyT') { s.ship.autopilot = !s.ship.autopilot; say(s.ship.autopilot ? 'Autopilot engaged' : 'Helm manual'); }
  else if (e.code === 'KeyM') { s.zoom = s.zoom > 0.75 ? 0.6 : 0.95; say(s.zoom < 0.75 ? 'Chart wide' : 'Chart close'); }
  else if (e.code === 'Digit1') buyUpgrade(1);
  else if (e.code === 'Digit2') buyUpgrade(2);
  else if (e.code === 'Digit3') buyUpgrade(3);
});
addEventListener('keyup', (e) => keys.delete(e.code));
canvas.addEventListener('click', (e) => {
  if (s.mode !== 'space') return;
  const wx = (e.clientX - canvas.width / 2) / s.zoom + s.cam.x;
  const wy = (e.clientY - canvas.height / 2) / s.zoom + s.cam.y;
  for (let i = s.comets.length - 1; i >= 0; i--) {
    if (Math.hypot(s.comets[i].x - wx, s.comets[i].y - wy) < 38) { harvestComet(i); return; }
  }
  const near = nearestSystem(world, wx, wy, 190);
  if (!near) { say('No chart mark under cursor.'); return; }
  s.waypoint = { x: near.system.x, y: near.system.y };
  s.ship.autopilot = false;
  say(`Waypoint · ${near.system.name}`);
  sound('scan');
});
canvas.addEventListener('mousemove', (e) => { s.mouse.x = e.clientX; s.mouse.y = e.clientY; });

let last = performance.now();
function loop(now) {
  const dt = Math.min(2.2, (now - last) / 16.6667);
  last = now;
  if (canvas.width !== innerWidth || canvas.height !== innerHeight) {
    canvas.width = innerWidth;
    canvas.height = innerHeight;
  }
  if (s.mode === 'space') {
    const burn = stepShip(s.ship, keys, s.waypoint && s.ship.autopilot ? s.waypoint : null, dt);
    s.fuel -= burn * (s.upgrades.thrust ? 0.7 : 1);
    s.time += 0.018 * dt * (s.upgrades.chrono ? 0.75 : 1);
    setThrust(s.ship.thrusting);
    if (s.fuel < 25 && s.fuel > 0 && now - s.lastWarn > 2500) {
      s.lastWarn = now;
      s.shaken = Math.max(s.shaken, 0.35);
      sound('warn');
    }
    if (s.ship.autopilot && s.waypoint && Math.hypot(s.waypoint.x - s.ship.x, s.waypoint.y - s.ship.y) < 45) {
      s.ship.autopilot = false;
      say('Waypoint reached · drift held');
    }
    if (s.fuel <= 0) end('FUEL SPENT', [`${s.resource} aether recovered · ${s.echoes.size} echoes fixed.`, 'A quiet chart is still a chart.', 'Another voyage waits.']);
    else if (s.time >= TIME_LIMIT) end('CYCLES EXHAUSTED', [`${s.resource} aether recovered · ${s.echoes.size} echoes fixed.`, 'The gate closed while you were drifting.', 'Another voyage waits.']);
  } else if (s.mode === 'surface') {
    let drive = 0;
    if (keys.has('ArrowLeft')) drive -= 1;
    if (keys.has('ArrowRight')) drive += 1;
    s.roverX = Math.max(0.08, Math.min(0.92, s.roverX + drive * 0.004 * dt));
    if (drive !== 0) s.fuel = Math.max(0, s.fuel - 0.012 * dt);
    s.time += 0.012 * dt;
    if (s.time >= TIME_LIMIT) end('CYCLES EXHAUSTED', [`${s.resource} aether recovered · ${s.echoes.size} echoes fixed.`, 'Night fell on the surface.', 'Another voyage waits.']);
  }
  if (s.mode !== 'space') setThrust(false);
  s.shaken = Math.max(0, s.shaken - 0.025 * dt);
  s.ember = Math.max(0, s.ember - 0.012 * dt);
  s.cam.x += (s.ship.x - s.cam.x) * Math.min(1, 0.09 * dt);
  s.cam.y += (s.ship.y - s.cam.y) * Math.min(1, 0.09 * dt);
  s.cometClock += 0.016 * dt;
  if (s.mode === 'space' && s.cometClock > s.nextComet) {
    spawnComet();
    s.cometClock = 0;
    s.nextComet = 12 + Math.random() * 6;
  }
  for (const c of s.comets) {
    if (!c.trail.length || Math.hypot(c.x - c.trail[c.trail.length - 1].x, c.y - c.trail[c.trail.length - 1].y) > 6) c.trail.push({ x: c.x, y: c.y });
    if (c.trail.length > 26) c.trail.shift();
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.spin += 0.03 * dt;
  }
  const halfW = canvas.width / (2 * s.zoom) + 320;
  const halfH = canvas.height / (2 * s.zoom) + 320;
  s.comets = s.comets.filter((c) => c.x > s.cam.x - halfW && c.x < s.cam.x + halfW && c.y > s.cam.y - halfH && c.y < s.cam.y + halfH);
  for (const b of s.bursts) b.life -= 0.02 * dt;
  s.bursts = s.bursts.filter((b) => b.life > 0);
  s.pulse = Math.max(0, s.pulse - 0.008 * dt);
  if (s.mode === 'surface') renderSurface(ctx, s, now);
  else renderSpace(ctx, s, now);
  if (s.mode === 'title') drawIntro(ctx);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
