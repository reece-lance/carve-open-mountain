/* people.js: everybody else on the mountain. Ordinary skiers follow the real pistes, each at their own level, and children
   follow their instructor in a line. They only exist near you. */
import * as THREE from 'three';
import { hang, rider, step, crash, DT } from './ride.js';
import { Doll } from './doll.js';
const G = window.G, { clamp, wrap, smooth, lerp } = G, V = (x, y, z) => new THREE.Vector3(x, y, z);
const TOPS = ['#c9412f', '#2d6fb7', '#e0a526', '#3f8f63', '#7a4fb0', '#e07a9a', '#2b2f3a', '#e9e2d2', '#1f8f9a', '#d96b2b', '#9fc3dc', '#5b6b3a'], LEGS = ['#1b1c20', '#2b3550', '#5a5f69', '#e6e2d8', '#3a2c24', '#7b2f38'];
for (let i = 0; i < 24; i++) { const r = G.rng(i * 97 + 5), p = (a) => a[(r() * a.length) | 0], t = p(TOPS); G.KITS['p' + i] = { name: '', top: t, low: r() < 0.5 ? t : p(TOPS), trim: p(['#f4f2ec', '#17181c', p(TOPS)]), leg: p(LEGS), hat: p([...TOPS, '#f1f3f5', '#19191c']), lens: p(['#222', '#e8a33a', '#2f6fd0', '#58c4b8']), ski: p(TOPS), edge: p(['#fff', '#17181c']), boot: '#24262c', bag: r() < 0.45 ? p(['#2b2d33', '#7b2f38', '#2d4f77', '#3f6b57', '#c98a2b']) : null, wool: r() < 0.24, pony: r() < 0.38, puff: r() < 0.4, skin: (r() * 6) | 0, neck: r() < 0.4 ? p(TOPS) : undefined, glove: r() < 0.3 ? p(TOPS) : undefined }; }

export class People {
  constructor(M, scene, max = 22) { this.M = M; this.scene = scene; this.max = max; this.all = []; this.t = 0; this.n = V(0, 1, 0); }
  // knocked over, or just fell: from here their body looks after itself until it stops
  topple(a, vx, vn, hit = 0) { if (a.doll) return; const M = this.M; a.doll = new Doll(M, a.sk, { x: a.x, y: a.y, n: a.n, vx, vy: 0, vn, fall: { vx, vy: hit ? 1.2 : 0.2, vn, hit, trip: hit ? 0.3 : 0.6 } }); a.down = 9; a.fa = 0; }
  tumbling(a, dt) {
    if (!a.doll) return false; a.fa += dt; while (a.fa >= DT) { a.fa -= DT; a.doll.step(DT); } a.doll.put(a); if (!a.doll.over) return true; const M = this.M; a.doll = null; a.down = 0; a.v = 0; a.lean = a.pitch = 0; a.y = M.h(a.x, a.n); a.yaw = M.downhill(a.x, a.n); a.wait = 1.6 + Math.random();
    if (a.run && !a.after) { let i = 0, d = 1e9; a.run.p.forEach((p, k) => { const e = Math.hypot(p[0] - a.x, p[1] - a.n); if (e < d) { d = e; i = k; } }); const o = { x: a.x, n: a.n, yaw: a.yaw }; a.s = clamp(a.run.s[i], 1, a.run.len - 8); a.ox = a.on = 0; this.place(a, 0); a.ox = o.x - a.x; a.on = o.n - a.n; Object.assign(a, o, { y: M.h(o.x, o.n) }); } return true; // carry on from where they stopped
  }
  // you against everybody else. people are as tall as they look at that moment, so a good jump clears them and a small one does not
  meet(s, sk, R) {
    if (s.rail) return; const feet = s.y + (s.air ? (s.grab ? 0.22 : 0.1) : 0), head = s.y + sk.tall(), M = this.M;
    const touch = (o, osk, z, lying, vx, vn, limit, fall) => { const dx = s.x - o.x, dn = s.n - o.n; if (dx * dx + dn * dn > 1.1) return false; const r = 0.34 + 0.34 * z, d = Math.hypot(dx, dn) || 0.01; if (d >= r || feet > o.y + (lying ? 0.4 : osk.tall()) || head < o.y) return false; const nx = dx / d, nn = dn / d, c = -((s.vx - vx) * nx + (s.vn - vn) * nn);
      if (c > limit && s.safe <= 0) { if (!lying) fall(vx - nx * c * 0.55, vn - nn * c * 0.55, c); crash(s, 'person', { vx: s.vx + nx * c * 0.45, vn: s.vn + nn * c * 0.45, hit: c, trip: 0.35 }); return true; } s.x += nx * (r - d); s.n += nn * (r - d); if (c > 0) { s.vx += nx * c; s.vn += nn * c; } return false; };
    for (const a of this.all) if (touch(a, a.sk, a.size || 1, !!a.doll, Math.sin(a.yaw) * a.v, Math.cos(a.yaw) * a.v, a.doll ? 5 : 3.2, (vx, vn, c) => this.topple(a, vx, vn, c))) return;
    const other = (o, osk, limit) => touch(o, osk, 1, o.down > 0, o.vx, o.vn, limit, (vx, vn, c) => { o.safe = 0; crash(o, 'person', { vx, vn, hit: c, trip: 0.3 }); });
    if (this.regs) for (const r of this.regs) if (other(r.s, r.sk, 3.2)) return; if (R) for (const w of R.who) if (w.sk && other(w.s, w.sk, 7)) return;
  }
  // a body sliding down the hill takes people's legs away
  bowl(s) { const v = Math.hypot(s.vx, s.vn); if (v < 3.5) return; for (const a of this.all) if (!a.doll && Math.abs(a.y - s.y) < 1.3 && Math.hypot(a.x - s.x, a.n - s.n) < 0.55 + 0.35 * (a.size || 1)) { this.topple(a, s.vx * 0.6, s.vn * 0.6, v); s.doll.slow(0.8); } }
  pose(a, o, dt) { const M = this.M, [gx, gn] = M.slope(o.x, o.n, 0.8); this.n.set(-gx, 1, gn).normalize(); a.sk.pose({ x: o.x, y: o.y, z: -o.n, yaw: o.yaw, lean: o.lean || 0, slip: 0, speed: o.v, pitch: o.pitch || 0, air: false, airT: 0, vy: 0, spin: 0, flip: 0, down: o.down || 0, land: 0, done: !!o.idle, moving: true, steer: o.lean || 0, gap: 0, doll: a.doll }, this.n, dt); }
  // somebody new, on a piste, out of sight of the camera or well away from it
  add(x, n, look) {
    const M = this.M, near = []; for (const r of M.runs) { if (r.park) continue; const m = r.p[(r.p.length / 2) | 0]; if (Math.hypot(m[0] - x, m[1] - n) > r.len / 2 + 330) continue; for (let i = 0; i < r.p.length - 6; i += 3) { const d = Math.hypot(r.p[i][0] - x, r.p[i][1] - n); if (d > 90 && d < 330) { const a = wrap(Math.atan2(r.p[i][0] - x, r.p[i][1] - n) - look); if (Math.abs(a) > 0.9 || d > 220) near.push([r, i]); } } }
    if (!near.length) return; const [r, i] = near[(Math.random() * near.length) | 0], lvl = clamp(0.35 + r.d * 0.17 + (Math.random() - 0.4) * 0.5, 0.1, 1), kids = Math.random() < 0.14 && r.d < 2 ? 5 : 0, lead = this.one(r, i, lvl, 1, kids ? 0.32 : null); if (!lead) return;
    for (let k = 1; k <= kids; k++) { const c = this.one(r, i, 0.2, 0.66, 0.32); if (c) { c.after = lead; c.lag = k * 3.1; } } if (kids) lead.trail = [];
  }
  one(run, i, lvl, size, pace) {
    if (this.all.length >= this.max + 5) return null; const kit = 'p' + ((Math.random() * 24) | 0), sk = new G.Skier(this.scene, kit, '', false, Math.random() < 0.22 && size === 1 ? 1 : 0), p = run.p[i], a = { sk, run, s: run.s[i], lvl, size, v: 4, u: (Math.random() - 0.5) * run.w[i], ph: Math.random() * 6, want: pace ? 4.6 : lerp(5.5, 15, lvl), wide: pace ? 5 : lerp(6.5, 2.5, lvl), x: p[0], n: p[1], yaw: 0, y: 0, down: 0, wait: 0 }; if (size !== 1) sk.root.scale.setScalar(size); this.place(a, 0); this.all.push(a); return a;
  }
  at(run, s) { const S = run.s; let i = 0, b = S.length - 2; while (i < b) { const m = (i + b + 1) >> 1; if (S[m] <= s) i = m; else b = m - 1; } const k = clamp((s - S[i]) / (S[i + 1] - S[i] || 1), 0, 1), p = run.p[i], q = run.p[i + 1], d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return { x: lerp(p[0], q[0], k), n: lerp(p[1], q[1], k), ux: (q[0] - p[0]) / d, un: (q[1] - p[1]) / d, w: lerp(run.w[i], run.w[i + 1], k), i }; }
  place(a, dt) {
    const c = this.at(a.run, a.s), sw = Math.sin(a.ph), W = Math.max(1.5, c.w - 2.5), u = clamp(a.u * 0.45 + sw * Math.min(a.wide, W * 0.7), -W, W), x = c.x + c.un * u + (a.ox || 0), n = c.n - c.ux * u + (a.on || 0); if (dt > 0) { const dx = x - a.x, dn = n - a.n; if (Math.hypot(dx, dn) > 0.004) a.yaw += wrap(Math.atan2(dx, dn) - a.yaw) * Math.min(1, dt * 8); } else a.yaw = Math.atan2(c.ux, c.un); a.x = x; a.n = n; a.y = this.M.h(x, n); a.c = c;
  }
  drop(a) { a.sk.remove(); this.all.splice(this.all.indexOf(a), 1); for (const b of this.all) if (b.after === a) b.after = null; }
  // a queue at the bottom of a lift: shuffling forward, one leaving with every chair
  line(dt, me) {
    const M = this.M; let l = null, bd = 150; for (const q of M.lifts) { if (!q.air) continue; const d = Math.hypot(q.a[0] - me.x, q.a[1] - me.n); if (d < bd) { bd = d; l = q; } } if (this.lq !== l) { for (let i = this.all.length - 1; i >= 0; i--) if (this.all[i].stand) this.drop(this.all[i]); this.lq = l; this.lt = 0; } if (!l) return;
    const Q = this.all.filter((a) => a.stand), want = Math.min(6, Math.max(3, this.max >> 2)); const spot = (i) => { const b = 7 + (i >> 1) * 2.4 + (i % 2) * 0.5, o = (i % 2 ? 0.8 : -0.8) + 2.6; return [l.a[0] - l.ux * b + l.un * o, l.a[1] - l.un * b - l.ux * o]; }; if (!this.lt && !Q.length) for (let i = 0; i < want; i++) this.join(l, spot(i), i); this.lt += dt; if (this.lt > 7 && Q.length) { this.lt = 0.01; const f = Q.find((a) => a.stand === 1); if (f) { f.stand = 99; f.go = 2.6; } for (const a of Q) if (a.stand < 99) a.stand--; } if (this.lt > 3 && Q.filter((a) => a.stand < 99).length < want) { const p = spot(want + 4); if (Math.hypot(p[0] - me.x, p[1] - me.n) > 7) this.join(l, p, want - 1); }
    for (const a of Q) { let t; if (this.tumbling(a, dt) || a.wait > 0) { a.wait -= a.doll ? 0 : dt; a.sk.show(true); this.pose(a, { ...a, idle: true, v: 0 }, dt || 0.0001); continue; } if (a.stand === 99) { a.go -= dt; t = [l.a[0] + l.ux * 3, l.a[1] + l.un * 3]; if (a.go < 0) { this.drop(a); continue; } } else t = spot(a.stand - 1); const dx = t[0] - a.x, dn = t[1] - a.n, d = Math.hypot(dx, dn), v = Math.min(1.5, d * 1.6); a.v = d > 0.05 ? v : 0; if (d > 0.05) { a.x += (dx / d) * v * dt; a.n += (dn / d) * v * dt; } a.yaw += wrap((d > 0.6 ? Math.atan2(dx, dn) : l.yaw) - a.yaw) * Math.min(1, dt * 4); a.y = M.h(a.x, a.n); a.lean = 0; a.pitch = 0; const e = Math.hypot(a.x - me.x, a.n - me.n); a.sk.show(true); a.sk.distance(e); this.pose(a, { ...a, idle: d < 0.05 }, dt || 0.0001); }
  }
  join(l, p, i) { const kit = 'p' + ((Math.random() * 24) | 0), size = Math.random() < 0.12 ? 0.72 : 0.96 + Math.random() * 0.08, sk = new G.Skier(this.scene, kit, '', false, Math.random() < 0.25 && size > 0.9 ? 1 : 0), a = { sk, stand: i + 1, x: p[0], n: p[1], y: this.M.h(...p), yaw: l.yaw, v: 0, down: 0, lvl: 0.5, size, run: null }; sk.root.scale.setScalar(size); this.all.push(a); }
  // three regulars lapping the snow park, under the same rules as you
  park(dt, me) {
    const M = this.M, K = M.park, [d0] = K.to(me.x, me.n), close = Math.hypot(...K.at(Math.max(0, Math.min(K.L, d0)), 0).map((v, i) => v - [me.x, me.n][i])) < 420; if (!close) { if (this.regs) { for (const r of this.regs) r.sk.remove(); this.regs = null; } return; }
    if (!this.regs) this.regs = [0, 1, 2].map((i) => { const [x, n] = K.at(20 + i * 190, i === 1 ? 8 : -10), board = i === 1 ? 1 : 0; const s = rider(M, x, n, K.Y0, board); s.vx = K.ux * 6; s.vn = K.un * 6; return { s, sk: new G.Skier(this.scene, 'p' + (3 + i * 7), '', false, board), lane: i === 1 ? 8 : -10, side: 1, acc: 0, wait: 0 }; });
    for (const r of this.regs) { const s = r.s; r.acc += dt; while (r.acc >= 1 / 60) { r.acc -= 1 / 60; const [d, o] = K.to(s.x, s.n); if (d > K.L - 12 || Math.abs(o) > 30 || r.wait > 5) { const far = Math.hypot(s.x - me.x, s.n - me.n) > 60; if (far || r.wait > 14) { const [x, n] = K.at(6, r.lane); if (Math.hypot(x - me.x, n - me.n) > 14) { Object.assign(s, rider(M, x, n, K.Y0, s.board)); s.vx = K.ux * 4; s.vn = K.un * 4; r.wait = 0; r.lane = Math.random() < 0.4 ? 8 : -10; continue; } } }
        if (Math.hypot(s.vx, s.vn) < 1 && !(s.down > 0)) r.wait += 1 / 60; const ph = wrap(s.yaw - K.Y0), to = (q) => clamp(wrap(Math.atan2(q - o, 14) - ph) * 2, -1, 1), pipe = d > 436 && d < 602; if (!s.air) r.trick = Math.random(); if (s.air && s.fly) r.side = -Math.sign(o); const I = { steer: s.rail ? (r.trick > 0.5 ? 1 : 0) : pipe ? (s.air ? 0 : clamp((r.side * 1.05 - ph) * 2, -1, 1)) : to(d > 398 ? 0 : r.lane), pitch: d > 600 ? -1 : d < 395 ? 0.4 : 0, jump: false, hop: true, spin: s.air && s.airT > 0.12 && r.trick > 0.35 && hang(M, s) - s.airT > 0.55 ? (r.trick > 0.7 ? 1 : -1) : 0, flip: 0 }; if (d > K.L - 14) I.pitch = -1; step(M, s, I); s.ev.length = 0; if (s.fall && !s.doll && s.down > 0) s.doll = new Doll(M, r.sk, s); }
      const e = Math.hypot(s.x - me.x, s.n - me.n); r.sk.show(e < 420); if (e > 420) continue; r.sk.distance(e); const [gx, gn] = M.slope(s.x, s.n, 0.8); r.sk.pose({ ...s, dk: r.acc * 60, z: -s.n, speed: Math.hypot(s.vx, s.vn), moving: true, done: false, steer: s.lean, gap: 0 }, s.pipe ? K.normal(s) : V(-gx, 1, gn).normalize(), dt || 0.0001); }
  }
  update(dt, me, look, slides) {
    this.line(dt, me); this.park(dt, me);
    this.t -= dt; if (this.t < 0 && (!G.heavy || G.settling)) { this.t = 0.25; if (this.all.length < this.max + 5) { this.add(me.x, me.n, look); G.heavy = 1; } }
    for (let k = this.all.length - 1; k >= 0; k--) {
      const a = this.all[k]; if (a.stand) continue; const d = Math.hypot(a.x - me.x, a.n - me.n); if (d > 420) { this.drop(a); continue; }
      if (this.tumbling(a, dt)) { a.sk.show(true); a.sk.distance(d); this.pose(a, a, dt || 0.0001); continue; }
      else if (a.after) { const T = a.after.trail, q = T && T[Math.max(0, T.length - 1 - Math.round(a.lag * 10))]; if (q) { const dx = q[0] - a.x, dn = q[1] - a.n; a.v = Math.hypot(dx, dn) / Math.max(dt, 0.001); if (a.v > 0.3) a.yaw += wrap(Math.atan2(dx, dn) - a.yaw) * Math.min(1, dt * 6); a.x = lerp(a.x, q[0], Math.min(1, dt * 6)); a.n = lerp(a.n, q[1], Math.min(1, dt * 6)); a.y = this.M.h(a.x, a.n); a.v = Math.min(a.v, 7); a.lean = a.after.lean * 0.7; a.pitch = -0.7; } }
      else if (a.wait > 0) { a.wait -= dt; a.v = 0; a.lean = 0; }
      else {
        const g = Math.hypot(...this.M.slope(a.x, a.n, 3)), want = a.want * clamp(0.45 + g * 1.9, 0.35, 1.35); a.v += clamp(want - a.v, -4 * dt, 2.2 * dt); a.ph += (dt * a.v) / (a.wide * 1.55 + 2); a.lean = Math.cos(a.ph + 0.5) * -0; a.lean = -Math.sin(a.ph - 0.35) * clamp(a.v / 9, 0.2, 0.9); a.pitch = a.lvl > 0.8 && g > 0.15 ? 0.25 : a.lvl < 0.3 ? -0.5 : 0; a.s += a.v * dt * 0.93; this.place(a, dt);
        if (a.trail) { a.tt = (a.tt || 0) + dt; while (a.tt > 0.1) { a.tt -= 0.1; a.trail.push([a.x, a.n]); if (a.trail.length > 240) a.trail.shift(); } }
        if (a.ox || a.on) { const q = Math.exp(-dt * 0.7); a.ox *= q; a.on *= q; } if (d < 240 && Math.random() < dt * 0.006 * (1.4 - a.lvl)) this.topple(a, Math.sin(a.yaw) * a.v, Math.cos(a.yaw) * a.v); else if (Math.random() < dt * 0.012) a.wait = 4 + Math.random() * 8;
        if (a.s > a.run.len - 6) { const e = a.run.p[a.run.p.length - 1], nx = this.M.runs.filter((r) => r !== a.run && !r.park && r.len > 120 && Math.hypot(r.p[0][0] - e[0], r.p[0][1] - e[1]) < 45); if (nx.length) { a.run = nx[(Math.random() * nx.length) | 0]; a.s = 3; } else if (d > 70) { this.drop(a); continue; } else { a.v = 0; a.wait = 5; a.s = a.run.len - 7; } }
      }
      if (slides && slides.hits(a.x, a.n)) this.topple(a, Math.sin(a.yaw) * (a.v + 5), Math.cos(a.yaw) * (a.v + 5), 9);
      a.sk.show(true); a.sk.distance(d); a.sk.mesh.castShadow = d < 42; this.pose(a, a, dt || 0.0001);
    }
  }
}

/* A racer: an ordinary skier under the same rules as you, steering for the gates */
export class Pilot {
  constructor(level, seed) { this.L = level; this.r = G.rng(seed); this.q = []; this.w = 0; this.c = { steer: 0, pitch: 0, jump: false, spin: 0 }; this.off = (this.r() - 0.5) * 3; }
  drive(M, s, line, gate) { // line: where to be a little further on
    const L = this.L, tx = gate ? gate.x : line[0], tn = gate ? gate.n : line[1]; let aim = wrap(Math.atan2(tx - s.x, tn - s.n) - s.yaw), dodge = 0; const fx = Math.sin(s.yaw), fn = Math.cos(s.yaw);
    if (M.sd(s.x + fx * 14, s.n + fn * 14) > -3 || M.sd(s.x, s.n) > 0) for (const q of [6, 14, 22]) for (const o of M.around(s.x + fx * q, s.n + fn * q)) { const dx = o.x - s.x, dn = o.n - s.n, a = dx * fx + dn * fn, b = dx * fn - dn * fx; if (a > 1 && a < 28 && Math.abs(b) < 2 + o.r) dodge += (b > 0 ? -1 : 1) * (1 - a / 28) * 0.5; }
    this.w = this.w * 0.985 + (this.r() - 0.5) * L.drift; let st = clamp(aim * L.gain + dodge + this.w, -1, 1); this.q.push(st); st = this.q.length > L.lag ? this.q.shift() : 0; const v = Math.hypot(s.vx, s.vn), c = this.c; c.steer = st; c.pitch = v < 5 ? 1 : v > L.fast ? -0.6 : Math.abs(st) < 0.5 ? L.tuck : 0; c.jump = false;
    if (s.air && !this.up && s.airT > 0.06) { this.up = true; if (hang(M, s) > 0.8) { const q = this.r(); if (q < L.botch) s.flail = (this.r() < 0.5 ? -1 : 1) * (q < L.botch * 0.75 ? 1.6 : 0.75); } } if (!s.air) this.up = false; return c;
  }
}
export const LEVELS = [{ lag: 17, gain: 2, drift: 0.05, tuck: 0.35, fast: 22, botch: 0.4 }, { lag: 10, gain: 2.5, drift: 0.03, tuck: 0.7, fast: 28, botch: 0.18 }, { lag: 5, gain: 3.2, drift: 0.012, tuck: 1, fast: 40, botch: 0.05 }];
