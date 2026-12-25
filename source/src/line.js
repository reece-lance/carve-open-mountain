/* line.js: how the race rivals think. Before a race the smoothest way through every gate is worked out, inside the piste and
   clear of trees, with how fast each part of it can be taken. A rival then does what a racer does: looks down the line, turns
   just as hard as it asks for, tucks whenever it can, and brakes early when it must. Better rivals simply do all of it better. */
import { RIDE } from './ride.js';
const G = window.G, { clamp, wrap, lerp, smooth } = G;
// pace: how close to the limit. lag: thinking time in sixtieths. roam: metres they stray from the line. tuck: how low they get
export const RACE = [{ pace: 0.6, lag: 8, roam: 0.8, tuck: 0.15, top: 16.8, botch: 0.08 }, { pace: 0.76, lag: 5, roam: 0.7, tuck: 0.5, top: 21.5, botch: 0.03 }, { pace: 1, lag: 1, roam: 0.35, tuck: 1, top: 60, botch: 0 }];

export function plan(M, run, at, C) { // a point every few metres: x, n, how sharply it bends (right is positive) and the speed that allows
  if (C.way) return C.way; const D = 5, s0 = 12, s1 = Math.min(run.len, C.end + 34), N = Math.ceil((s1 - s0) / D) + 1, cx = [], cn = [], rx = [], rn = [], lo = [], hi = [], u = new Float64Array(N);
  for (let i = 0; i < N; i++) { const s = Math.min(run.len, s0 + i * D), c = at(run, s), a = at(run, Math.max(0, s - 16)), b = at(run, Math.min(run.len, s + 16)), h = Math.atan2(b.x - a.x, b.n - a.n), w = Math.max(1.2, c.w - 2.2); cx.push(c.x); cn.push(c.n); rx.push(Math.cos(h)); rn.push(-Math.sin(h)); lo.push(-w); hi.push(w); }
  // every gate narrows it down; both sides of the plane it stands in, because the line crosses at an angle
  for (const g of C.gates) for (let i = 0; i < N; i++) { const f = (cx[i] - g.x) * g.ux + (cn[i] - g.n) * g.un; if (Math.abs(f) > D * 0.75 || Math.hypot(cx[i] - g.x, cn[i] - g.n) > 40) continue; const q = (g.x - cx[i]) * rx[i] + (g.n - cn[i]) * rn[i]; lo[i] = q - g.hw + 1.1; hi[i] = q + g.hw - 1.1; }
  for (let i = 0; i < N; i++) u[i] = clamp(0, lo[i], hi[i]); const X = (i) => cx[i] + rx[i] * u[i], Y = (i) => cn[i] + rn[i] * u[i];
  const relax = (k, n) => { for (let q = 0; q < n; q++) for (let i = k; i < N - k; i++) { const a = Math.max(0, i - k), b = Math.min(N - 1, i + k), aa = Math.max(0, i - 2 * k), bb = Math.min(N - 1, i + 2 * k), px = (4 * (X(a) + X(b)) - X(aa) - X(bb)) / 6, pn = (4 * (Y(a) + Y(b)) - Y(aa) - Y(bb)) / 6; u[i] = clamp(lerp(u[i], (px - cx[i]) * rx[i] + (pn - cn[i]) * rn[i], 0.9), lo[i], hi[i]); } };
  const smoothOut = () => { relax(8, 40); relax(4, 60); relax(2, 90); relax(1, 120); }; smoothOut();
  for (let t = 0; t < 4; t++) { let bad = 0; for (let i = 1; i < N; i++) for (const o of M.around(X(i), Y(i))) { const e = (o.x - cx[i]) * rx[i] + (o.n - cn[i]) * rn[i], f = Math.hypot(o.x - X(i), o.n - Y(i)); if (f > o.r + 1.5) continue; const m = o.r + 1.9; if (u[i] > e ? e + m < hi[i] : e - m < lo[i]) lo[i] = Math.max(lo[i], Math.min(hi[i], e + m)); else hi[i] = Math.min(hi[i], Math.max(lo[i], e - m)); u[i] = clamp(u[i], lo[i], hi[i]); bad++; } if (!bad) break; smoothOut(); }
  const way = { D, s0, N, x: new Float32Array(N), n: new Float32Array(N), k: new Float32Array(N), v: [new Float32Array(N), new Float32Array(N)], h: new Float32Array(N) }; for (let i = 0; i < N; i++) { way.x[i] = X(i); way.n[i] = Y(i); }
  for (let i = 0; i < N; i++) { const a = Math.max(0, i - 2), b = Math.min(N - 1, i + 2), h0 = Math.atan2(way.x[i] - way.x[a], way.n[i] - way.n[a]), h1 = Math.atan2(way.x[b] - way.x[i], way.n[b] - way.n[i]); way.k[i] = a === i || b === i ? 0 : wrap(h1 - h0) / (Math.hypot(way.x[b] - way.x[a], way.n[b] - way.n[a]) / 2); way.h[i] = M.h(way.x[i], way.n[i]); }
  for (const bd of [0, 1]) { const R = RIDE[bd], v = way.v[bd]; for (let i = 0; i < N; i++) { let k = 0; for (let j = Math.max(0, i - 1); j <= Math.min(N - 1, i + 1); j++) k = Math.max(k, Math.abs(way.k[j])); v[i] = Math.min(60, Math.sqrt((R.turn * 0.86) / Math.max(k, 1e-3))); } for (let i = N - 2; i >= 0; i--) { const fall = (way.h[i] - way.h[i + 1]) / D, dec = clamp(6 - 9.81 * fall, 1.6, 7); v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * dec * D)); } }
  return (C.way = way);
}

export class Racer {
  constructor(level, seed, way, board) { this.L = RACE[level]; this.W = way; this.b = board; this.r = G.rng(seed); this.q = []; this.i = 0; this.t = this.r() * 9; this.c = { steer: 0, pitch: 0, jump: false, spin: 0 }; this.form = 0.97 + this.r() * 0.04; this.low = 0.78 + this.r() * 0.22; } // nobody is exactly as quick two days running
  drive(M, s) {
    const L = this.L, W = this.W, R = RIDE[this.b], c = this.c, v = Math.hypot(s.vx, s.vn); this.t += 1 / 60;
    // where on the line: forwards from last time, and only start again if they have been moved
    let i = this.i, d = 1e9; for (let j = Math.max(0, this.i - 3); j < Math.min(W.N, this.i + 14); j++) { const e = Math.hypot(W.x[j] - s.x, W.n[j] - s.n); if (e < d) { d = e; i = j; } } if (d > 30) for (let j = 0; j < W.N; j++) { const e = Math.hypot(W.x[j] - s.x, W.n[j] - s.n); if (e < d) { d = e; i = j; } } this.i = i;
    const look = clamp(v * 0.62, 7, 24), f = Math.min(W.N - 1.01, i + look / W.D), j = f | 0, q = f - j, over = Math.max(0, i + look / W.D - (W.N - 1.01)) * W.D; let tx = lerp(W.x[j], W.x[j + 1], q), tn = lerp(W.n[j], W.n[j + 1], q); const hx = W.x[j + 1] - W.x[j], hn = W.n[j + 1] - W.n[j], hl = Math.hypot(hx, hn) || 1; const stray = Math.sin(this.t * 0.43) * Math.sin(this.t * 0.31 + 2) * L.roam + (this.shy || 0) + (this.lane || 0) * (0.45 + 0.55 * Math.sin(this.t * 0.11 + this.low * 40) ** 2); tx += (hx / hl) * over + (hn / hl) * stray; tn += (hn / hl) * over - (hx / hl) * stray;
    // the arc that gets there, turned into how hard to lean
    const go = v > 3 && !s.sw ? Math.atan2(s.vx, s.vn) : s.yaw, a = wrap(Math.atan2(tx - s.x, tn - s.n) - go), D = Math.max(4, Math.hypot(tx - s.x, tn - s.n)), bend = Math.abs(a) > 1.4 ? Math.sign(a) * 0.4 : (2 * Math.sin(a)) / D, most = Math.min(R.most, (R.turn * (0.78 + 0.22 * (s.on === undefined ? 1 : s.on))) / Math.max(v, 3)); let st = clamp((bend * Math.max(v, 3)) / most + wrap(go - s.yaw) * 0.8, -1, 1);
    this.q.push(st); st = this.q.length > L.lag ? this.q.shift() : st; while (this.q.length > L.lag + 1) this.q.shift(); c.steer = st;
    // how fast this bit, and the next bit, can be taken
    const at = (k) => W.v[this.b][Math.min(W.N - 1, k)], can = Math.min(at(i), at(i + 1), at(i + Math.round(v * 0.12))) * L.pace * this.form, lim = Math.min(can, L.top * this.form); c.pitch = v < 5.5 ? 1 : v > lim + 0.4 ? -clamp((v - lim) / 3.2, 0.1, 1) : Math.abs(st) < 0.8 || v < lim - 4 ? L.tuck * this.low * (1 - 0.6 * smooth(0.45, 0.8, Math.abs(st))) : 0; c.jump = false;
    if (s.air && !this.up && s.airT > 0.06) { this.up = true; if (this.r() < L.botch) s.flail = (this.r() < 0.5 ? -1 : 1) * 0.75; } if (!s.air) this.up = false; return c;
  }
}
