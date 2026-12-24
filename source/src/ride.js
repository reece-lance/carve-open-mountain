/* ride.js: how a skier or boarder moves, anywhere on the mountain. The feel comes from the first game's sim.js, number for
   number; what has gone is the idea of a single run with a start, a finish and nets. */
const G = window.G, { clamp, wrap, smooth } = G;
export const DT = 1 / 60;
const g = 9.81;
export const RIDE = [
  { edge: 7.5, turn: 13.5, most: 2.5, tall: 0.32, grip: 6.8, drag: 0.0044, tuck: 0.0019, soft: 0.05, push: 4.4, pop: 4.3, spin: 6.2, flip: 6.6 },
  { edge: 7, turn: 14.4, most: 2.7, tall: 0.24, grip: 7.6, drag: 0.0044, tuck: 0.002, soft: 0.022, push: 3.9, pop: 5.0, spin: 7.4, flip: 7.0 },
];
export function rider(M, x, n, yaw, board = 0) {
  return { x, y: M.h(x, n), n, vx: 0, vy: 0, vn: 0, yaw, lean: 0, pitch: 0, air: false, airT: 0, spin: 0, spinV: 0, flip: 0, flipV: 0, down: 0, safe: 0, slip: 0, on: 1, land: 0, jumpHeld: false, popped: false, hop: false, want: 0, goal: null, flail: 0, board, tricks: true, assist: 0, crashes: 0, top: 0, rail: null, pipe: null, fly: null, tilt: 0, sw: 0, turnT: 0, fall: null, doll: null, hold: false, rise: 0, ev: [] };
}
export function crash(s, why, how) {
  if (s.down > 0 || s.safe > 0) return;
  // s.fall is everything a body needs to know to fall over properly (doll.js). Without a body to do it, slide to a stop
  s.fall = { why, vx: s.vx, vy: s.vy, vn: s.vn, spinV: s.spinV, flipV: s.flipV, hit: 0, trip: 0, ...how }; s.rail = s.pipe = s.fly = null; s.down = 2.4; s.crashes++; s.ev.push(['crash', why, Math.hypot(s.fall.vx, s.fall.vn)]); s.vx *= 0.55; s.vn *= 0.55; s.spinV = s.flipV = 0; s.rise = 0;
}
export function stand(M, s, rise = 0) {
  for (let i = 0; i < 10; i++) { const w = M.wall(s.x, s.n, 2.4); if (w) { s.x += w.nx * (w.depth + 0.05); s.n += w.nn * (w.depth + 0.05); continue; } let hit = null; for (const o of M.around(s.x, s.n)) if ((o.x - s.x) ** 2 + (o.n - s.n) ** 2 < (o.r + 1.5) ** 2) hit = o; if (!hit) break; const a = Math.atan2(s.x - hit.x, s.n - hit.n); s.x += Math.sin(a) * 2.2; s.n += Math.cos(a) * 2.2; }
  s.yaw = M.downhill(s.x, s.n); const shut = (a) => { for (const q of [2, 4, 6.5]) if (M.wall(s.x + Math.sin(a) * q, s.n + Math.cos(a) * q, 0.9)) return true; return false; }; for (const o of [0, 0.7, -0.7, 1.3, -1.3, 1.9, -1.9, 2.6, -2.6, 3.14]) if (!shut(s.yaw + o)) { s.yaw = wrap(s.yaw + o); break; } // downhill, unless there is a house in the way
  const st = Math.hypot(...M.slope(s.x, s.n, 4)), v = st > 0.08 ? 3.5 : 0.5; s.vx = Math.sin(s.yaw) * v; s.vn = Math.cos(s.yaw) * v; s.vy = 0; s.y = M.h(s.x, s.n);
  s.lean = s.spin = s.flip = s.spinV = s.flipV = s.airT = s.flail = 0; s.goal = null; s.air = s.hop = false; s.safe = 1.6; s.sw = 0; s.turnT = 0; s.fall = s.doll = null; s.hold = false; if (rise) { s.rise = rise; s.safe += rise; s.vx = s.vn = 0; } s.ev.push(['up']);
}
// one sixtieth of a second. input: steer, pitch (tuck or skate / brake), jump, spin, flip; hop: a person's jump; way: a line to ease towards
export function step(M, s, input) {
  const dt = DT, R = RIDE[s.board]; if (s.safe > 0) s.safe -= dt; if (s.land > 0) s.land -= dt;
  if (s.down > 0) {
    s.jumpHeld = !!input.jump; if (s.doll) { s.doll.step(dt); s.doll.put(s); if (s.doll.over && !s.hold) { s.down = 0; stand(M, s, 0.8); } return; } // hold: somebody else decides when this one gets up
    s.down -= dt; const k = Math.exp(-1.5 * dt); s.vx *= k; s.vn *= k; s.x += s.vx * dt; s.n += s.vn * dt; s.vy -= g * 1.12 * dt; s.y += s.vy * dt; const h = M.h(s.x, s.n); if (s.y < h) { s.y = h; s.vy = 0; } solid(M, s); if (s.down <= 0) { s.down = 0; stand(M, s); } s.lean *= 0.95; s.slip = 0; return;
  }
  if (s.rise > 0) { // getting to your feet
    s.rise -= dt; s.jumpHeld = !!input.jump; s.vx = s.vn = s.vy = 0; s.y = M.h(s.x, s.n); s.lean = s.slip = s.pitch = 0; if (s.rise <= 0) { s.rise = 0; s.vx = Math.sin(s.yaw) * 1.5; s.vn = Math.cos(s.yaw) * 1.5; } return;
  } if (s.turnT > 0) s.turnT -= dt;
  if (M.park && M.park.ride(s, input, R, dt)) { const v = Math.hypot(s.vx, s.vn, s.vy); if (v > s.top) s.top = v; return; }
  const steer = clamp(input.steer, -1, 1); s.pitch += (clamp(input.pitch, -1, 1) - s.pitch) * Math.min(1, dt * 9); const tuck = Math.max(0, s.pitch), brake = Math.max(0, -s.pitch);
  const press = input.jump && !s.jumpHeld, person = input.hop !== undefined; s.want = press ? 0.17 : person && s.want > 0 ? s.want - dt : 0;
  const e = 0.7, gx = (M.h(s.x + e, s.n) - M.h(s.x - e, s.n)) / (2 * e), gn = (M.h(s.x, s.n + e) - M.h(s.x, s.n - e)) / (2 * e), gg = 1 + gx * gx + gn * gn, groom = (s.on = 1 - smooth(-0.5, 2.5, M.sd(s.x, s.n)));
  if (!s.air) {
    s.lean += (steer - s.lean) * Math.min(1, dt * R.edge); let v = Math.hypot(s.vx, s.vn); const grip = 0.78 + 0.22 * groom, turn = Math.min(R.most, (R.turn * grip) / Math.max(v, 3)) * (1 + 0.3 * brake) * (1 - R.tall * tuck);
    s.yaw += s.lean * turn * dt; if (s.assist > 0 && input.way !== undefined && Math.abs(steer) < 0.12) s.yaw += clamp(wrap(input.way - s.yaw), -0.6, 0.6) * s.assist * dt;
    const st0 = Math.hypot(gx, gn); if (v < 2 && st0 > 0.1 && Math.abs(steer) < 0.2) s.yaw += clamp(wrap(Math.atan2(-gx, -gn) - s.yaw), -1, 1) * Math.min(1, st0 * 4) * 1.1 * dt; // facing up a slope, come round gently
    s.yaw = wrap(s.yaw); const sx = Math.sin(s.yaw), st = Math.cos(s.yaw);
    s.vx -= ((g * gx) / gg) * dt; s.vn -= ((g * gn) / gg) * dt; let vf = s.vx * sx + s.vn * st, vr = s.vx * st - s.vn * sx; const before = vr * vr; vr *= Math.exp(-R.grip * grip * dt); s.slip = Math.atan2(Math.abs(vr), Math.max(0.5, Math.abs(vf)));
    const keep = 0.96 - 0.75 * smooth(0.13, 0.55, s.slip); vf = Math.sign(vf || 1) * Math.sqrt(vf * vf + keep * (before - vr * vr));
    let slow = ((0.028 + R.soft * (1 - groom)) * g) / Math.sqrt(gg) + (R.drag - R.tuck * tuck) * (1 + 0.8 * (1 - groom)) * vf * vf + brake * 6.2;
    // skating along the flat, or up a gentle slope, when the stick is pushed forward
    vf -= Math.sign(vf || 1) * Math.min(Math.abs(vf), slow * dt); if (tuck > 0.25 && vf < 5.5) vf += R.push * Math.min(1, tuck * 1.3) * (1 - Math.max(0, vf) / 5.5) * dt; if (Math.abs(vf) < 0.25 && tuck < 0.2 && st0 < 0.09) { vf = 0; vr = 0; }
    s.vx = sx * vf + st * vr; s.vn = st * vf - sx * vr; if (s.sw && !s.board && vf < 3.5 && (tuck > 0.25 || vf < 0.5)) { s.sw = 0; s.turnT = 0.45; } // nobody skates backwards: hop round to face forwards
    if (s.want > 0) pop(s, R, input, gx, gn);
  }
  s.jumpHeld = !!input.jump; if (person && s.air && !s.popped && s.airT < 0.14 && s.want > 0) { s.spin = s.spinV = s.flip = s.flipV = 0; pop(s, R, input, gx, gn); }
  s.x += s.vx * dt; s.n += s.vn * dt; const h = M.h(s.x, s.n), vs = gx * s.vx + gn * s.vn;
  if (!s.air) { s.vy -= g * 1.7 * dt; s.y += s.vy * dt; if (s.y <= h) { s.y = h; s.vy = Math.max(s.vy, vs); } else if (s.y - h > 0.16) { s.air = true; s.airT = 0; s.popped = s.hop = false; } }
  else {
    s.airT += dt; s.vy -= g * 1.12 * dt; s.y += s.vy * dt; s.lean += (steer * 0.4 - s.lean) * Math.min(1, dt * 4); const free = s.tricks && s.airT > (s.hop ? 0.04 : 0.16), want = free ? clamp(input.spin || 0, -1, 1) : 0, wantF = free ? clamp(input.flip || 0, -1, 1) : 0;
    if (s.flail) s.spinV += ((s.flail - s.spin) * 16 - s.spinV * 8) * dt;
    else if (s.hop && s.y + s.vy * 0.3 - g * 0.0504 < M.h(s.x + s.vx * 0.3, s.n + s.vn * 0.3) + 0.05 && s.airT > 0.12) { if (s.goal === null) s.goal = Math.round((s.spin + s.spinV * 0.2) / Math.PI) * Math.PI; s.spinV += ((s.goal - s.spin) * 210 - s.spinV * 27) * dt; }
    else if (Math.abs(want) > 0.25) s.spinV += (want * R.spin * (s.hop ? 1.12 : 1) - s.spinV) * Math.min(1, dt * (s.hop ? 12 : 7));
    else { const goal = Math.round((s.spin + s.spinV * 0.12) / Math.PI) * Math.PI; s.spinV += ((goal - s.spin) * 60 - s.spinV * 13) * dt; }
    if (Math.abs(wantF) > 0.45 && (s.y - h > 0.8 || s.flip !== 0)) s.flipV += (wantF * R.flip - s.flipV) * Math.min(1, dt * 7); else { const goal = Math.round((s.flip + s.flipV * 0.16) / G.TAU) * G.TAU; s.flipV += ((goal - s.flip) * 55 - s.flipV * 12) * dt; }
    s.spin += s.spinV * dt; s.flip += s.flipV * dt; if (s.y <= h) { const w = M.park && M.park.land(s); if (w) { touch(s, h, vs, gg, w.hit); if (!(s.down > 0)) { s.pipe = { s: w.s, vd: w.vd, va: w.va }; s.ev.push(['pipe', w.high]); } s.fly = null; } else { s.fly = null; touch(s, h, vs, gg); } }
  }
  const hit = solid(M, s); if (hit && hit.into > 3.5) crash(s, hit.why, { vx: hit.vx, vy: hit.vy, vn: hit.vn, hit: hit.into, trip: 0.25 });
  const lx = M.W / 2 - 90, ln = M.H / 2 - 90; if (Math.abs(s.x) > lx) { s.x = clamp(s.x, -lx, lx); s.vx *= -0.3; s.ev.push(['edge']); } if (Math.abs(s.n) > ln) { s.n = clamp(s.n, -ln, ln); s.vn *= -0.3; s.ev.push(['edge']); }
  const v3 = Math.hypot(s.vx, s.vn, s.vy); if (v3 > s.top) s.top = v3;
}
// trees, rocks, pylons and walls stop you whatever state you are in. into: how fast you were going straight at it
export function solid(M, s) {
  let hit = null; const v0 = { vx: s.vx, vy: s.vy, vn: s.vn }, push = (nx, nn, d, why) => { const v = s.vx * nx + s.vn * nn; s.x += nx * d; s.n += nn * d; if (v < 0) { s.vx -= 1.15 * v * nx; s.vn -= 1.15 * v * nn; } if (!hit || -v > hit.into) hit = { into: -v, why, ...v0 }; };
  for (const o of M.around(s.x, s.n)) { const dx = s.x - o.x, dn = s.n - o.n, d2 = dx * dx + dn * dn, rr = o.r + 0.38; if (d2 > 6.2 || s.y > o.top) continue; if (d2 < rr * rr) { const d = Math.sqrt(d2) || 0.01; push(dx / d, dn / d, rr - d, o.tree ? 'tree' : 'rock'); } else if (d2 < 2.6 && s.nearId !== o && Math.hypot(s.vx, s.vn) > 13) { s.nearId = o; s.ev.push(['close']); } }
  for (let i = 0; i < 4; i++) { const w = M.wall(s.x, s.n, 0.42); if (!w || s.y > M.lid(w.b)) break; if (w.inside && w.depth > 1.6 && s.y > M.lid(w.b) - 1.5) { s.y = M.lid(w.b); hit = { into: Math.max(4, -s.vy), why: 'roof', ...v0 }; s.vy = 0; break; } push(w.nx, w.nn, w.depth + 0.01, 'wall'); }
  return hit;
}
function pop(s, R, input, gx, gn) { s.want = 0; s.vy = Math.max(s.vy, gx * s.vx + gn * s.vn) + R.pop * (input.hop ? 1.28 : 1); s.hop = !!input.hop; s.air = s.popped = true; s.airT = 0; s.ev.push(['jump']); }
function touch(s, h, vs, gg, square) {
  const vy0 = s.vy, hit = square === undefined ? (vs - s.vy) / Math.sqrt(gg) : square, airT = s.airT, halves = Math.round(s.spin / Math.PI), offS = s.spin - halves * Math.PI, flips = Math.round(s.flip / G.TAU), offF = s.flip - flips * G.TAU; s.y = h; s.air = false; s.vy = vs;
  if (s.flail) { if (Math.abs(s.flail) < 1) { s.vx *= 0.8; s.vn *= 0.8; } s.flail = 0; } if (s.hop && Math.abs(offS) > 1.12) { s.vx *= 0.86; s.vn *= 0.86; }
  if (Math.abs(offF) > 1 || (Math.abs(offS) > 1.12 && airT > 0.45 && !s.hop)) { crash(s, 'landing', { vy: vy0, hit }); s.spin = s.flip = 0; return; } if (hit > 15) { crash(s, 'flat', { vy: vy0, hit }); s.spin = s.flip = 0; return; }
  if (hit > 7) { const k = 1 - 0.022 * (hit - 7); s.vx *= k; s.vn *= k; } s.land = Math.min(0.55, 0.12 + hit * 0.035);
  if (airT > 0.35 || halves || flips) s.ev.push(['land', { air: airT, halves: Math.abs(halves), flips: Math.abs(flips), front: flips > 0, hop: s.hop, turned: halves % 2 ? Math.sign(halves) : 0, hit, clean: Math.abs(offS) < 0.35 && Math.abs(offF) < 0.35 }]);
  if (halves % 2) s.sw = s.sw ? 0 : 1; s.spin = s.flip = s.spinV = s.flipV = s.airT = 0; s.goal = null; s.hop = false;
}
// seconds until landing, following the arc down to the snow
export function hang(M, s) { let x = s.x, n = s.n, y = s.y, vy = s.vy, k = 0; for (; k < 80; k++) { vy -= g * 1.12 * 0.05; x += s.vx * 0.05; n += s.vn * 0.05; y += vy * 0.05; if (y <= M.h(x, n)) break; } return s.airT + k * 0.05; }
