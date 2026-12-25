/* ride.js: how a skier or boarder moves, anywhere on the mountain. The feel comes from the first game's sim.js, number for
   number; what has gone is the idea of a single run with a start, a finish and nets. */
const G = window.G, { clamp, wrap, smooth } = G;
export const DT = 1 / 60;
const g = 9.81;
export const RIDE = [
  // skis are the quicker of the two on a groomed piste and along the flat; a board floats, so it is the quicker one in deep snow
  { edge: 7.5, turn: 13.8, most: 2.5, tall: 0.32, grip: 7.1, drag: 0.0043, tuck: 0.002, soft: 0.034, wild: 0.6, push: 4.4, pop: 4.3, spin: 6.2, flip: 6.6 },
  { edge: 7, turn: 13.8, most: 2.7, tall: 0.24, grip: 7.1, drag: 0.0046, tuck: 0.0019, soft: 0.016, wild: 0.16, push: 3.9, pop: 5.0, spin: 7.4, flip: 7.0 },
];
/* Getting along when the hill will not help. go: are they trying to? pull: how much the slope is helping. Returns the push.
   Skiers: both poles, over and over (s.po runs 0 to 1 each time: reach, plant at 0.2, push until 0.58, swing back).
   Boarders: swing the board from side to side to keep the speed they have (s.flap). When that has run out they stop (s.foot 1),
   take a second to get the back foot out, push along with it (2, with s.stride), and once moving put it back in (3). */
export function gait(s, dt, go, v, pull, hard = 0) { // hard: the push button. 1 held, 2 just tapped: tap in time and the arms come straight back for the next one
  if (hard) go = true; v = Math.max(0, v); if (!s.board) {
    const on = go && v < (hard ? 14 : 12.5) - 7 * smooth(0.08, 0.2, pull); if (hard > 1 && s.po > 0.6 && s.po < 0.93) s.po = 0.93; if (on || s.po > 0) { s.po = (s.po || 0) + dt / (1 - Math.min(v, 9) * 0.025); if (s.po >= 1) s.po = on ? s.po - 1 : 0; } s.poling = on;
    return s.po > 0.2 && s.po < 0.58 ? Math.sin(((s.po - 0.2) / 0.38) * Math.PI) * (hard ? 20 : 15.5) * Math.max(0, 1 - v / (hard ? 15.5 : 14)) : 0;
  }
  s.flapping = false; if (!s.foot) { if (!go || pull > 0.11) return 0; if (v < 0.9) { s.foot = 1; s.footT = 0; } else if (v < 9.5) { s.flapping = true; s.flap = (s.flap || 0) + dt * 1.75; return Math.abs(Math.cos(s.flap * G.TAU)) * (hard ? 2.4 : 1.7) * (1 - v / 12); } return 0; }
  s.footT += dt; if (s.foot === 1) { if (s.footT >= 1) { s.foot = 2; s.footT = 0; s.stride = 0; } return -Math.min(v / dt, 7); }
  if (s.foot === 2) { if (v > 4.6 || (pull > 0.1 && v > 2)) { s.foot = 3; s.footT = 0; return 0; } if (hard > 1 && s.stride > 0.58 && s.stride < 0.92) s.stride = 0.92; if (go || s.stride > 0) { s.stride += dt / 0.82; if (s.stride >= 1) s.stride = go ? s.stride - 1 : 0; } return s.stride > 0.18 && s.stride < 0.56 ? Math.sin(((s.stride - 0.18) / 0.38) * Math.PI) * (hard ? 13 : 10.5) * Math.max(0, 1 - v / 7.5) : 0; }
  if (s.footT >= 0.75) s.foot = s.footT = 0; return 0;
}
export function rider(M, x, n, yaw, board = 0) {
  return { x, y: M.h(x, n), n, vx: 0, vy: 0, vn: 0, yaw, lean: 0, pitch: 0, air: false, airT: 0, spin: 0, spinV: 0, flip: 0, flipV: 0, down: 0, safe: 0, slip: 0, on: 1, land: 0, jumpHeld: false, popped: false, hop: false, want: 0, goal: null, flail: 0, board, tricks: true, assist: 0, crashes: 0, top: 0, rail: null, pipe: null, fly: null, tilt: 0, sw: 0, turnT: 0, fall: null, doll: null, hold: false, rise: 0, po: 0, poling: false, side: 0, plant: 0, foot: 0, footT: 0, stride: 0, flap: 0, flapping: false, ev: [] };
}
export function crash(s, why, how) {
  if (s.down > 0 || s.safe > 0) return;
  // s.fall is everything a body needs to know to fall over properly (doll.js). Without a body to do it, slide to a stop
  s.fall = { why, vx: s.vx, vy: s.vy, vn: s.vn, spinV: s.spinV, flipV: s.flipV, hit: 0, trip: 0, ...how }; s.rail = s.pipe = s.fly = null; s.down = 2.4; s.crashes++; s.ev.push(['crash', why, Math.hypot(s.fall.vx, s.fall.vn)]); s.vx *= 0.55; s.vn *= 0.55; s.spinV = s.flipV = 0; s.rise = 0;
}
export function stand(M, s, rise = 0) {
  const up = M.under(s.x, s.n, s.y + 0.4); for (let i = 0; i < 10 && !up; i++) { const w = M.wall(s.x, s.n, 2.4); if (w) { s.x += w.nx * (w.depth + 0.05); s.n += w.nn * (w.depth + 0.05); continue; } let hit = null; for (const o of M.around(s.x, s.n)) if ((o.x - s.x) ** 2 + (o.n - s.n) ** 2 < (o.r + 1.5) ** 2) hit = o; if (!hit) break; const a = Math.atan2(s.x - hit.x, s.n - hit.n); s.x += Math.sin(a) * 2.2; s.n += Math.cos(a) * 2.2; }
  s.roof = up; s.yaw = M.downhill(s.x, s.n); if (up) { const a = M.skin(up, s.x + 1, s.n) - M.skin(up, s.x - 1, s.n), b = M.skin(up, s.x, s.n + 1) - M.skin(up, s.x, s.n - 1); if (Math.hypot(a, b) > 0.05) s.yaw = Math.atan2(-a, -b); } const shut = (a) => { for (const q of [2, 4, 6.5]) if (M.wall(s.x + Math.sin(a) * q, s.n + Math.cos(a) * q, 0.9)) return true; return false; }; if (!up) for (const o of [0, 0.7, -0.7, 1.3, -1.3, 1.9, -1.9, 2.6, -2.6, 3.14]) if (!shut(s.yaw + o)) { s.yaw = wrap(s.yaw + o); break; } // downhill, unless there is a house in the way
  const st = Math.hypot(...M.slope(s.x, s.n, 4)), v = st > 0.08 ? 3.5 : 0.5; s.vx = Math.sin(s.yaw) * v; s.vn = Math.cos(s.yaw) * v; s.vy = 0; s.y = up ? M.over(up, s.x, s.n) : M.h(s.x, s.n);
  s.lean = s.spin = s.flip = s.spinV = s.flipV = s.airT = s.flail = 0; s.goal = null; s.air = s.hop = false; s.safe = 1.6; s.sw = 0; s.turnT = 0; s.fall = s.doll = null; s.hold = false; s.po = s.foot = s.footT = s.stride = s.plant = 0; s.poling = s.flapping = false; if (rise) { s.rise = rise; s.safe += rise; s.vx = s.vn = 0; } s.ev.push(['up']);
}
// one sixtieth of a second. input: steer, pitch (tuck or skate / brake), jump, spin, flip; hop: a person's jump; way: a line to ease towards
export function step(M, s, input) {
  const dt = DT, R = s.gear || RIDE[s.board]; if (s.safe > 0) s.safe -= dt; if (s.land > 0) s.land -= dt;
  if (s.down > 0) {
    s.jumpHeld = !!input.jump; if (s.doll) { s.doll.step(dt); s.doll.put(s); if (s.doll.over && !s.hold) { s.down = 0; stand(M, s, 0.8); } return; } // hold: somebody else decides when this one gets up
    s.down -= dt; const k = Math.exp(-1.5 * dt); s.vx *= k; s.vn *= k; s.x += s.vx * dt; s.n += s.vn * dt; s.vy -= g * 1.12 * dt; s.y += s.vy * dt; const h = M.floor(s.x, s.n, s.y); if (s.y < h) { s.y = h; s.vy = 0; } solid(M, s); if (s.down <= 0) { s.down = 0; stand(M, s); } s.lean *= 0.95; s.slip = 0; return;
  }
  if (s.rise > 0) { // getting to your feet
    s.rise -= dt; s.jumpHeld = !!input.jump; s.vx = s.vn = s.vy = 0; s.y = M.floor(s.x, s.n, s.y); s.lean = s.slip = s.pitch = 0; if (s.rise <= 0) { s.rise = 0; s.vx = Math.sin(s.yaw) * 1.5; s.vn = Math.cos(s.yaw) * 1.5; } return;
  } if (s.turnT > 0) s.turnT -= dt;
  if (M.park && M.park.ride(s, input, R, dt)) { const v = Math.hypot(s.vx, s.vn, s.vy); if (v > s.top) s.top = v; return; }
  const steer = clamp(input.steer, -1, 1); s.pitch += (clamp(input.pitch, -1, 1) - s.pitch) * Math.min(1, dt * 9); const tuck = Math.max(0, s.pitch), brake = Math.max(0, -s.pitch);
  const press = input.jump && !s.jumpHeld, person = input.hop !== undefined; s.want = press ? 0.17 : person && s.want > 0 ? s.want - dt : 0;
  const e = 0.7, B0 = M.under(s.x, s.n, s.y), H = B0 ? (x, n) => M.skin(B0, x, n) : (x, n) => M.h(x, n); let gx = (H(s.x + e, s.n) - H(s.x - e, s.n)) / (2 * e), gn = (H(s.x, s.n + e) - H(s.x, s.n - e)) / (2 * e); const gg = 1 + gx * gx + gn * gn, packed = B0 ? 0.75 : 1 - smooth(-0.5, 2.5, M.sd(s.x, s.n)), fresh = B0 ? 0 : Math.max(M.powder || 0, M.whales ? M.whales.at(s.x, s.n) * 0.85 : 0), groom = packed * (1 - 0.28 * fresh); s.on = packed * (1 - 0.42 * fresh); /* how deep it looks, and flies up; it slows you rather less than that */
  if (s.tip) { s.tip *= Math.exp(-9 * dt); if (Math.abs(s.tip) < 0.005) s.tip = 0; }
  if (!s.air) {
    // landed a bit crooked: the skis swing round to the way you are going
    if (s.square > 0) { s.square -= dt; if (Math.hypot(s.vx, s.vn) > 2) s.yaw += clamp(wrap(Math.atan2(s.vx, s.vn) - s.yaw), -1.6, 1.6) * Math.min(1, dt * 8); }
    s.lean += (steer - s.lean) * Math.min(1, dt * R.edge); let v = Math.hypot(s.vx, s.vn);
    // a pole planted at the start of every turn gives something to swing round
    if (s.plant > 0) s.plant -= dt; if (Math.abs(steer) < 0.12) s.side = 0; else if (!s.board && Math.abs(steer) > 0.32 && Math.sign(steer) !== s.side) { s.side = Math.sign(steer); if (v > 1.5 && v < 25 && !s.sw) { s.plant = 0.36; s.ev.push(['plant', s.side]); } } const grip = 0.78 + 0.22 * groom, turn = Math.min(R.most, (R.turn * grip) / Math.max(v, 3)) * (1 + 0.3 * brake) * (1 - R.tall * tuck) * (1 + 0.26 * Math.max(0, s.plant / 0.36)) * (s.foot ? 0.65 : 1);
    s.yaw += s.lean * turn * dt; if (s.assist > 0 && input.way !== undefined && Math.abs(steer) < 0.12) s.yaw += clamp(wrap(input.way - s.yaw), -0.6, 0.6) * s.assist * dt;
    const st0 = Math.hypot(gx, gn); if (v < 2 && st0 > 0.1 && Math.abs(steer) < 0.2) s.yaw += clamp(wrap(Math.atan2(-gx, -gn) - s.yaw), -1, 1) * Math.min(1, st0 * 4) * 1.1 * dt; // facing up a slope, come round gently
    s.yaw = wrap(s.yaw); const sx = Math.sin(s.yaw), st = Math.cos(s.yaw);
    s.vx -= ((g * gx) / gg) * dt; s.vn -= ((g * gn) / gg) * dt; let vf = s.vx * sx + s.vn * st, vr = s.vx * st - s.vn * sx; const before = vr * vr; vr *= Math.exp(-R.grip * grip * dt); s.slip = Math.atan2(Math.abs(vr), Math.max(0.5, Math.abs(vf)));
    const keep = 0.96 - 0.75 * smooth(0.13, 0.55, s.slip); vf = Math.sign(vf || 1) * Math.sqrt(vf * vf + keep * (before - vr * vr));
    /* a gentle run is well waxed, or you would be walking down half the greens */ let slow = ((0.012 + 0.016 * smooth(0.06, 0.24, st0) + R.soft * (1 - groom)) * g) / Math.sqrt(gg) + (s.fast ? 0.00235 - 0.0016 * tuck : R.drag - R.tuck * tuck) /* speed skis, a suit with no creases and that helmet */ * (1 - 0.27 * (s.draft || 0)) * (1 + R.wild * (1 - groom)) * vf * vf - 0.35 * (s.draft || 0) * (1 - brake) + brake * (person ? 8.8 : 6.2);
    // skating along the flat, or up a gentle slope, when the stick is pushed forward
    vf -= Math.sign(vf || 1) * Math.min(Math.abs(vf), slow * dt); vf += gait(s, dt, tuck > 0.25 && !s.sw, vf, -(gx * sx + gn * st), s.sw ? 0 : input.push || 0) * dt; if (Math.abs(vf) < 0.25 && tuck < 0.2 && !input.push && st0 < 0.09) { vf = 0; vr = 0; }
    s.vx = sx * vf + st * vr; s.vn = st * vf - sx * vr; if (s.sw && vf < 3.5 && (tuck > 0.25 || vf < 0.5)) { s.sw = 0; s.turnT = 0.45; } // nobody skates backwards: hop round to face forwards
    if (s.foot) s.want = 0; if (s.want > 0) pop(s, R, input, gx, gn); // no jumping with a foot out
  }
  s.jumpHeld = !!input.jump; if (person && s.air && !s.popped && s.airT < 0.14 && s.want > 0) { s.spin = s.spinV = s.flip = s.flipV = 0; pop(s, R, input, gx, gn); }
  s.x += s.vx * dt; s.n += s.vn * dt; const B1 = M.under(s.x, s.n, s.y), h = B1 ? Math.max(M.h(s.x, s.n), M.over(B1, s.x, s.n)) : M.h(s.x, s.n); s.roof = B1; if (B1 && B1 !== B0) { gx = (M.skin(B1, s.x + e, s.n) - M.skin(B1, s.x - e, s.n)) / (2 * e); gn = (M.skin(B1, s.x, s.n + e) - M.skin(B1, s.x, s.n - e)) / (2 * e); } const vs = gx * s.vx + gn * s.vn;
  if (!s.air) { s.vy -= g * 1.7 * dt; s.y += s.vy * dt; if (s.y <= h) { s.y = h; s.vy = Math.max(s.vy, vs); } else if (s.y - h > 0.16) { s.air = true; s.airT = 0; s.popped = s.hop = false; } }
  else {
    s.po = s.foot = s.footT = s.stride = 0; s.poling = s.flapping = false; s.airT += dt; s.vy -= g * 1.12 * dt; s.y += s.vy * dt; s.lean += (steer * 0.4 - s.lean) * Math.min(1, dt * 4); const free = s.tricks && s.airT > (s.hop ? 0.04 : 0.16), want = free ? clamp(input.spin || 0, -1, 1) : 0, wantF = free ? clamp(input.flip || 0, -1, 1) : 0;
    /* a person: turn over and round at once, at any speed, and keep turning when you let go. nothing pulls you to a set angle in the
       air. only as the snow comes up do the legs reach for it, and only if you are nearly there and not still asking to turn */
    if (person && !s.flail) {
      s.spinV += (want * R.spin * (s.hop ? 1.12 : 1) - s.spinV) * Math.min(1, dt * (want ? 9 : 3.6)); s.flipV += (wantF * R.flip - s.flipV) * Math.min(1, dt * (wantF ? 8 : 3.6));
      const T = 0.36; if (s.y + s.vy * T - g * 0.56 * T * T < M.floor(s.x + s.vx * T, s.n + s.vn * T, s.y) + 0.05 && s.airT > 0.1) { const oF = s.flip - Math.round(s.flip / G.TAU) * G.TAU, oS = s.spin - Math.round(s.spin / Math.PI) * Math.PI; if (!wantF && Math.abs(oF) < 1.45) s.flipV += (-oF * 95 - s.flipV * 15) * dt; if (!want && Math.abs(oS) < 0.8) s.spinV += (-oS * 60 - s.spinV * 12) * dt; }
    } else if (s.flail) s.spinV += ((s.flail - s.spin) * 16 - s.spinV * 8) * dt;
    else if (s.hop && s.y + s.vy * 0.3 - g * 0.0504 < M.floor(s.x + s.vx * 0.3, s.n + s.vn * 0.3, s.y) + 0.05 && s.airT > 0.12) { if (s.goal === null) s.goal = Math.round((s.spin + s.spinV * 0.2) / Math.PI) * Math.PI; s.spinV += ((s.goal - s.spin) * 210 - s.spinV * 27) * dt; }
    else if (Math.abs(want) > 0.25) s.spinV += (want * R.spin * (s.hop ? 1.12 : 1) - s.spinV) * Math.min(1, dt * (s.hop ? 12 : 7));
    else { const goal = Math.round((s.spin + s.spinV * 0.12) / Math.PI) * Math.PI; s.spinV += ((goal - s.spin) * 60 - s.spinV * 13) * dt; }
    if (person && !s.flail) { /* done above */ } else if (Math.abs(wantF) > 0.45 && (s.y - h > 0.8 || s.flip !== 0)) s.flipV += (wantF * R.flip - s.flipV) * Math.min(1, dt * 7); else { const goal = Math.round((s.flip + s.flipV * 0.16) / G.TAU) * G.TAU; s.flipV += ((goal - s.flip) * 55 - s.flipV * 12) * dt; }
    s.spin += s.spinV * dt; s.flip += s.flipV * dt; if (s.y <= h) { const w = M.park && M.park.land(s); if (w) { touch(s, h, vs, gg, w.hit); if (!(s.down > 0)) { s.pipe = { s: w.s, vd: w.vd, va: w.va }; s.ev.push(['pipe', w.high]); } s.fly = null; } else { s.fly = null; touch(s, h, vs, gg); } }
  }
  const F = M.fence && M.fence(s.x, s.n); if (F) fence(M, s, F, dt); const hit = solid(M, s); if (hit && hit.into > 3.5) crash(s, hit.why, { vx: hit.vx, vy: hit.vy, vn: hit.vn, hit: hit.into, trip: 0.25 });
  const lx = M.W / 2 - 90, ln = M.H / 2 - 90; if (Math.abs(s.x) > lx) { s.x = clamp(s.x, -lx, lx); s.vx *= -0.3; s.ev.push(['edge']); } if (Math.abs(s.n) > ln) { s.n = clamp(s.n, -ln, ln); s.vn *= -0.3; s.ev.push(['edge']); }
  s.duck = ducking(M, s); const v3 = Math.hypot(s.vx, s.vn, s.vy); if (v3 > s.top) s.top = v3;
}
// a rope to get under: half a second away, or right overhead. you see it coming and fold up small
export function ducking(M, s) {
  if (!M.fence || s.air || s.down > 0 || s.rail) return 0; const v = Math.hypot(s.vx, s.vn), ux = v > 0.3 ? s.vx / v : 0, un = v > 0.3 ? s.vn / v : 0, R = Math.max(1.4, v * 0.5);
  for (let q = 0; q < 2; q++) { const L = M.fence(s.x + ux * R * q, s.n + un * R * q); if (L) for (const f of L) { if (f.kind === 'board' ? f.y0 - s.y < 0.98 || f.y0 - s.y > 1.8 : f.kind !== 'rope' && f.kind !== 'line') continue; const ex = f.x1 - f.x0, en = f.n1 - f.n0, l = Math.hypot(ex, en) || 1, a = ((s.x - f.x0) * en - (s.n - f.n0) * ex) / l, r = (ux * en - un * ex) / l, d = Math.abs(r) > 0.05 ? -a / r : Math.abs(a) < 0.3 ? 0 : 99; if (d < -0.75 || d > R) continue; const t = ((s.x + ux * d - f.x0) * ex + (s.n + un * d - f.n0) * en) / (l * l); if (t > -0.04 && t < 1.04) return 1; } }
  return 0;
}
// a net or a banner catches you, softly unless you were going straight at it fast. a rope you duck under, or jump right over; jump into it and it takes your legs
const ROPE = 1.1; // how high the ropes hang
export function fence(M, s, L, dt) {
  const px = s.x - s.vx * dt, pn = s.n - s.vn * dt; for (const f of L) { if (f.kind === 'board') { if (board(s, f, px, pn)) return; continue; }
    const ux = f.x1 - f.x0, un = f.n1 - f.n0, l2 = ux * ux + un * un || 1, t = ((s.x - f.x0) * ux + (s.n - f.n0) * un) / l2; if (t < 0 || t > 1) continue; const l = Math.sqrt(l2), nx = un / l, nn = -ux / l, a = (px - f.x0) * nx + (pn - f.n0) * nn, b = (s.x - f.x0) * nx + (s.n - f.n0) * nn, soft = f.kind === 'rope' || f.kind === 'line' ? 0 : 0.3; if (a * b > 0 && Math.abs(b) > soft) continue; const x = f.x0 + ux * t, n = f.n0 + un * t; const H = s.y - M.h(x, n); if (H > (soft ? f.h : ROPE)) continue;
    if (!soft) { if (a * b <= 0 && a !== b) { const v = Math.hypot(s.vx, s.vn); if (s.air && v > 2.5 && (s.popped || H > 0.35)) { s.ev.push(['twang', v]); crash(s, 'rope', { vx: s.vx * 0.72, vn: s.vn * 0.72, vy: Math.min(s.vy, 1), hit: v * 0.3, trip: H > 0.3 ? 0.95 : 0.45 }); return; } s.vx *= 0.985; s.vn *= 0.985; s.ev.push([f.kind]); } continue; }
    const sd = Math.sign(a) || 1, into = -(s.vx * nx + s.vn * nn) * sd; s.x = x + nx * sd * (soft + 0.01); s.n = n + nn * sd * (soft + 0.01); if (into > 0) { s.vx += nx * sd * into * 1.05; s.vn += nn * sd * into * 1.05; const k = Math.max(0.55, 1 - into * 0.05); s.vx *= k; s.vn *= k; if (into > 1.5) s.ev.push(['net', into]); if (into > 13 && f.kind === 'net') { crash(s, 'net', { vx: s.vx * 0.6, vn: s.vn * 0.6, hit: 5, trip: 0.3 }); return; } }
  }
}
// the flat part of a sign. there is room to go under a high one, and you duck for a lower one; meet it with your body and it stops you
function board(s, f, px, pn) {
  const ux = f.x1 - f.x0, un = f.n1 - f.n0, l = Math.hypot(ux, un) || 1, t = ((s.x - f.x0) * ux + (s.n - f.n0) * un) / l; if (t < -0.2 || t > l + 0.2) return false; const lo = f.y0 - s.y, hi = f.y1 - s.y, top = s.air ? 1.6 : s.duck ? 0.95 : 1.74 - 0.35 * Math.max(0, s.pitch || 0); if (lo > top || hi < 0.12) return false;
  const nx = un / l, nn = -ux / l, a = (px - f.x0) * nx + (pn - f.n0) * nn, b = (s.x - f.x0) * nx + (s.n - f.n0) * nn; if (a * b > 0 && Math.abs(b) > 0.22) return false; const sd = Math.sign(a) || 1, into = -(s.vx * nx + s.vn * nn) * sd, v0 = { vx: s.vx, vy: s.vy, vn: s.vn }; s.x += nx * (sd * 0.23 - b); s.n += nn * (sd * 0.23 - b);
  if (into > 0) { s.vx += nx * sd * into * 1.15; s.vn += nn * sd * into * 1.15; if (into > 3.5) { crash(s, 'sign', { vx: s.vx * 0.8, vy: v0.vy, vn: s.vn * 0.8, hit: into, trip: 0 }); return true; } } return false;
}
// trees, rocks, pylons and walls stop you whatever state you are in. into: how fast you were going straight at it
export function solid(M, s) {
  let hit = null; const v0 = { vx: s.vx, vy: s.vy, vn: s.vn }, push = (nx, nn, d, why) => { const v = s.vx * nx + s.vn * nn; s.x += nx * d; s.n += nn * d; if (v < 0) { s.vx -= 1.15 * v * nx; s.vn -= 1.15 * v * nn; } if (!hit || -v > hit.into) hit = { into: -v, why, ...v0 }; };
  for (const o of M.around(s.x, s.n)) { const dx = s.x - o.x, dn = s.n - o.n, d2 = dx * dx + dn * dn, rr = o.r + 0.38; if (d2 > 6.2 || s.y > o.top) continue; if (d2 < rr * rr) { const d = Math.sqrt(d2) || 0.01; push(dx / d, dn / d, rr - d, o.tree ? 'tree' : 'rock'); } else if (d2 < 2.6 && s.nearId !== o && Math.hypot(s.vx, s.vn) > 13) { s.nearId = o; s.ev.push(['close']); } }
  for (let i = 0; i < 4; i++) { const w = M.wall(s.x, s.n, 0.42); if (!w || s.roof === w.b || s.y > M.lid(w.b)) break; const f = M.over(w.b, s.x, s.n); if (f !== null && s.y > f - (w.inside ? 2.2 : 0.8)) { s.y = Math.max(s.y, f); s.roof = w.b; break; } push(w.nx, w.nn, w.depth + 0.01, 'wall'); }
  return hit;
}
function pop(s, R, input, gx, gn) { s.want = 0; s.tip = s.square = 0; s.vy = Math.max(s.vy, gx * s.vx + gn * s.vn) + R.pop * (input.hop ? 1.28 : 1); s.hop = !!input.hop; s.air = s.popped = true; s.airT = 0; s.ev.push(['jump']); }
function touch(s, h, vs, gg, square) {
  const vy0 = s.vy, hit = square === undefined ? (vs - s.vy) / Math.sqrt(gg) : square, airT = s.airT, halves = Math.round(s.spin / Math.PI), offS = s.spin - halves * Math.PI, flips = Math.round(s.flip / G.TAU), offF = s.flip - flips * G.TAU; s.y = h; s.air = false; s.vy = vs;
  if (s.flail) { if (Math.abs(s.flail) < 1) { s.vx *= 0.8; s.vn *= 0.8; } s.flail = 0; } { const k = 1 - 0.3 * Math.sin(offS) ** 2; s.vx *= k; s.vn *= k; } // the more sideways, the more it scrubs off
  if (Math.abs(offF) > 1.2 || (Math.abs(offS) > 1.25 && airT > 0.6 && Math.hypot(s.vx, s.vn) > 9)) { /* on your back or head, or dead sideways at speed. anything roughly flat is fine, either way round */ crash(s, 'landing', { vy: vy0, hit }); s.spin = s.flip = 0; return; } // how far you dropped does not matter: land it straight and you ride away
  if (hit > 9) { const k = Math.max(0.93, 1 - 0.008 * (hit - 9)); s.vx *= k; s.vn *= k; } s.land = Math.min(0.55, 0.12 + hit * 0.035);
  if (airT > 0.35 || halves || flips) s.ev.push(['land', { air: airT, halves: Math.abs(halves), flips: Math.abs(flips), front: flips > 0, hop: s.hop, turned: halves % 2 ? Math.sign(halves) : 0, hit, clean: Math.abs(offS) < 0.35 && Math.abs(offF) < 0.35 }]);
  if (halves % 2) s.sw = s.sw ? 0 : 1; if (s.tricks) { s.yaw = wrap(s.yaw + offS); s.square = Math.abs(offS) > 0.05 ? 0.5 : 0; s.tip = offF; } s.spin = s.flip = s.spinV = s.flipV = s.airT = 0; s.goal = null; s.hop = false;
}
/* tucked in behind somebody you are out of the wind. 0 to 1: how sheltered you are at x, n going yaw at speed v. anyone in the list can
   do the sheltering; each is { x, n, yaw, v, who } */
export function wake(x, n, yaw, v, pack, me) {
  if (v < 4) return 0; const sx = Math.sin(yaw), sn = Math.cos(yaw); let best = 0; for (const o of pack) { if (o.who === me || !(o.v >= 4)) continue; const dx = o.x - x, dn = o.n - n, f = dx * sx + dn * sn; if (!(f >= 0.6 && f <= 15)) continue; const r = Math.abs(dx * sn - dn * sx); if (r > 1.9 || Math.cos(o.yaw - yaw) < 0.7) continue; best = Math.max(best, (1 - smooth(6, 15, f)) * (1 - smooth(0.7, 1.9, r)) * smooth(4, 9, o.v)); }
  return best;
}
// seconds until landing, following the arc down to the snow
export function hang(M, s) { let x = s.x, n = s.n, y = s.y, vy = s.vy, k = 0; for (; k < 80; k++) { vy -= g * 1.12 * 0.05; x += s.vx * 0.05; n += s.vn * 0.05; y += vy * 0.05; if (y <= M.floor(x, n, y + 0.5)) break; } return s.airT + k * 0.05; }
