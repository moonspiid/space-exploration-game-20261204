// Thrust, drift and fuel: the route is a decision, not a teleport.
export function makeShip(home) {
  return { x: home.x + 120, y: home.y, vx: 0, vy: 0, angle: 0, trail: [], autopilot: false, thrusting: false };
}

export function stepShip(ship, keys, waypoint, dt) {
  let ax = 0;
  let ay = 0;
  if (keys.has('ArrowLeft')) ax -= 1;
  if (keys.has('ArrowRight')) ax += 1;
  if (keys.has('ArrowUp')) ay -= 1;
  if (keys.has('ArrowDown')) ay += 1;
  if (ship.autopilot && waypoint) {
    const dx = waypoint.x - ship.x;
    const dy = waypoint.y - ship.y;
    if (Math.hypot(dx, dy) > 30) {
      ax = dx / Math.hypot(dx, dy);
      ay = dy / Math.hypot(dx, dy);
    }
  }
  ship.thrusting = ax !== 0 || ay !== 0;
  const accel = 0.24 * dt;
  ship.vx += ax * accel;
  ship.vy += ay * accel;
  const drag = Math.pow(0.986, dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > 6.4) { ship.vx = (ship.vx / speed) * 6.4; ship.vy = (ship.vy / speed) * 6.4; }
  ship.x = Math.max(30, Math.min(5170, ship.x + ship.vx * dt));
  ship.y = Math.max(30, Math.min(3570, ship.y + ship.vy * dt));
  if (speed > 0.3) ship.angle = Math.atan2(ship.vy, ship.vx);
  if (Math.floor(ship.x / 7) !== Math.floor((ship.x - ship.vx) / 7) || Math.floor(ship.y / 7) !== Math.floor((ship.y - ship.vy) / 7)) {
    ship.trail.push({ x: ship.x, y: ship.y });
    if (ship.trail.length > 110) ship.trail.shift();
  }
  return ship.thrusting ? 0.052 * dt : 0.008 * dt;
}

export function nearestSystem(world, x, y, limit = 210) {
  let best = null;
  let d = limit;
  for (const s of world.systems) {
    const q = Math.hypot(s.x - x, s.y - y);
    if (q < d) { d = q; best = s; }
  }
  return best ? { system: best, distance: d } : null;
}
