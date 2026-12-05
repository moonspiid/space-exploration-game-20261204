// Hollow Light: the voyage loop, instruments and the original game's own capture presets.
import { WORLD_W, WORLD_H, START_FUEL, TIME_LIMIT, TARGET_ECHOES, UI } from './config.js';
import { makeWorld } from './world.js';
import { makeShip, stepShip, nearestSystem } from './ship.js';
import { renderSpace, renderSurface } from './render.js';
import { sound } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const world = makeWorld();
const keys = new Set();
const capture = new URLSearchParams(location.search).get('capture');

function fresh() {
  const ship = makeShip(world.home);
  return {
    world, ship, cam: { x: ship.x, y: ship.y }, zoom: 0.95, fuel: START_FUEL, time: 0,
    resource: 0, scanned: new Set(), echoes: new Set(), visited: [0], log: ['Halcyon Gate · departure logged'],
    waypoint: null, pulse: 0, selectedId: null, mode: 'title', sitesDone: 0, surfaceName: '', endTitle: '', endLines: []
  };
}
const s = fresh();
const say = (line) => { s.log.push(line); if (s.log.length > 30) s.log.shift(); };

function end(title, lines) {
  s.mode = 'end';
  s.endTitle = title;
  s.endLines = lines;
  sound('find');
}

function scan() {
  const near = nearestSystem(world, s.ship.x, s.ship.y, 250);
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
  s.time += 1;
  sound('land');
}

function survey() {
  if (s.sitesDone >= 3) { say('Site circuit already complete here.'); return; }
  s.sitesDone += 1;
  const yieldNow = 3 + s.sitesDone * 2;
  s.resource += yieldNow;
  s.time += 2;
  say(`Rover site ${s.sitesDone} · sample sealed · +${yieldNow}`);
  sound('find');
}

function launch() {
  s.mode = 'space';
  s.ship.vx = 1.4;
  s.ship.vy = -0.8;
  say(`${s.surfaceName} · ascent and orbit regained`);
  sound('land');
}

function refuel() {
  const near = nearestSystem(world, s.ship.x, s.ship.y, 280);
  if (!near) { say('No star close enough to skim.'); sound('fail'); return; }
  s.fuel = Math.min(100, s.fuel + 38);
  s.time += 4;
  say(`${near.system.name} · helium skim · fuel restored`);
  sound('refuel');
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
    'E  land / launch · SPACE on surface logs a rover site',
    'R  skim a star for fuel    T  autopilot    CLICK  set a waypoint',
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
});
addEventListener('keyup', (e) => keys.delete(e.code));
canvas.addEventListener('click', (e) => {
  if (s.mode !== 'space') return;
  const wx = (e.clientX - canvas.width / 2) / s.zoom + s.cam.x;
  const wy = (e.clientY - canvas.height / 2) / s.zoom + s.cam.y;
  const near = nearestSystem(world, wx, wy, 190);
  if (!near) { say('No chart mark under cursor.'); return; }
  s.waypoint = { x: near.system.x, y: near.system.y };
  s.ship.autopilot = false;
  say(`Waypoint · ${near.system.name}`);
  sound('scan');
});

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
    s.fuel -= burn;
    s.time += 0.018 * dt;
    if (s.ship.autopilot && s.waypoint && Math.hypot(s.waypoint.x - s.ship.x, s.waypoint.y - s.ship.y) < 45) {
      s.ship.autopilot = false;
      say('Waypoint reached · drift held');
    }
    if (s.fuel <= 0) end('FUEL SPENT', [`${s.resource} aether recovered · ${s.echoes.size} echoes fixed.`, 'A quiet chart is still a chart.', 'Another voyage waits.']);
    else if (s.time >= TIME_LIMIT) end('CYCLES EXHAUSTED', [`${s.resource} aether recovered · ${s.echoes.size} echoes fixed.`, 'The gate closed while you were drifting.', 'Another voyage waits.']);
  } else if (s.mode === 'surface') {
    s.time += 0.012 * dt;
    if (s.time >= TIME_LIMIT) end('CYCLES EXHAUSTED', [`${s.resource} aether recovered · ${s.echoes.size} echoes fixed.`, 'Night fell on the surface.', 'Another voyage waits.']);
  }
  s.cam.x += (s.ship.x - s.cam.x) * Math.min(1, 0.09 * dt);
  s.cam.y += (s.ship.y - s.cam.y) * Math.min(1, 0.09 * dt);
  s.pulse = Math.max(0, s.pulse - 0.008 * dt);
  if (s.mode === 'surface') renderSurface(ctx, s, now);
  else renderSpace(ctx, s, now);
  if (s.mode === 'title') drawIntro(ctx);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
