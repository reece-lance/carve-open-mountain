/* coins.js: trails of gold coins, winding down the pistes and hanging over the jumps. New ones every day, the same for everybody.
   Each one in a row rings a note higher than the last. Two each, and more for getting the lot. */
import * as THREE from 'three'; import { Save } from './save.js'; import { away } from './place.js'; import { today } from './daily.js'; import { SIDE } from './stunts.js';
const G = window.G, { hash2, clamp } = G, A = G.Audio, WIND = 15, LEAP = 7, EACH = 2, LOT = 40, SEE = 300, STEP = 7.6, TUNE = [0, 2, 4, 7, 9], MOST = 170;
export class Coins {
  constructor(game) {
    this.g = game; this.all = []; this.live = []; this.t = 0; this.a = 0; this.up = []; this.run = 0; this.rest = 0; this.day = 0; this.seed = null; const s = new G.Shape().neat(), q = Math.PI / 2, gold = '#f0b429', pale = '#ffd45e', dark = '#c98a12'; s.cyl(0.46, 0.46, 0.09, 26, gold, 0, 0, 0, q); s.cyl(0.37, 0.37, 0.105, 24, dark, 0, 0, 0, q); s.cyl(0.345, 0.345, 0.115, 24, pale, 0, 0, 0, q);
    for (const e of [-1, 1]) { const z = e * 0.06; s.rod(-0.22, -0.13, z, -0.03, 0.17, z, 0.026, dark, 4); s.rod(-0.03, 0.17, z, 0.08, 0, z, 0.026, dark, 4); s.rod(0.02, -0.02, z, 0.11, 0.09, z, 0.026, dark, 4); s.rod(0.11, 0.09, z, 0.23, -0.13, z, 0.026, dark, 4); s.rod(-0.22, -0.13, z, 0.23, -0.13, z, 0.026, dark, 4); }
    this.m = new THREE.InstancedMesh(s.geo(), game.finds.mat, MOST); this.m.count = 0; this.m.visible = false; this.m.frustumCulled = false; this.m.castShadow = true; game.scene.add(this.m); this.m4 = new THREE.Matrix4(); this.sc = new THREE.Vector3();
  }
  get got() { const D = Save.d.seen; if (!D.trail || D.trail.day !== this.day) D.trail = { day: this.day, a: {} }; return D.trail.a; }
  has(T, i) { return ((this.got[T.id] || 0) >> i) & 1; }
  done(T) { let k = 0; for (let i = 0; i < T.c.length; i++) k += this.has(T, i); return k === T.c.length; }
  get left() { return this.all.filter((T) => !this.done(T)).length; }
  get count() { return Save.d.seen.coins || 0; }
  nearest(s) { let b = null, d = 1e9; for (const T of this.all) if (!this.done(T)) { const q = Math.hypot(T.c[0].x - s.x, T.c[0].n - s.n); if (q < d) { d = q; b = T; } } return b; }
  // where today's go. one try at a time, while you ski
  *sow(day) {
    const g = this.g, M = g.M, L = M.runs.filter((r) => !r.shut && r.p.length > 5 && r.len > 420), used = [], open = (x, n, r) => { for (const o of M.around(x, n)) if (Math.hypot(o.x - x, o.n - n) < o.r + r) return false; return !M.bare(x, n); }; let k = 0;
    for (let i = 0; i < 160 && k < WIND; i++) {
      yield; const h = (j) => hash2(day * 13 + i, away ? 7 : 3, 910 + j), r = L[(h(0) * L.length) | 0], s0 = 60 + h(1) * (r.len - 270), c = [], ph = h(2) * 6.28, n0 = 18 + ((h(3) * 6) | 0); if (r.len < 330 || used.includes(r)) continue; const a = g.people.at(r, s0), b = g.people.at(r, s0 + n0 * STEP), fall = (M.h(a.x, a.n) - M.h(b.x, b.n)) / (n0 * STEP); if (fall < 0.1 || fall > 0.48 || used.length > 40) continue;
      for (let j = 0; j < n0; j++) { const s = s0 + j * STEP, p = g.people.at(r, s), q = g.people.at(r, s + 3), d = Math.hypot(q.x - p.x, q.n - p.n) || 1, o = Math.sin(ph + (s / 112) * 6.283) * clamp((p.w || 6) - 3, 0.8, 5.5), x = p.x + ((q.n - p.n) / d) * o, n = p.n - ((q.x - p.x) / d) * o; if (M.sd(x, n) < -0.6 && open(x, n, 1.4) && !(M.kicks && M.kicks.add(x, n) > 0.1)) c.push({ x, n, y: M.h(x, n) + 0.95 }); }
      if (c.length < n0 * 0.8) continue; used.push(r); this.all.push({ id: 'w' + k++, name: r.title || r.name, c });
    }
    const J = SIDE.filter((q) => q.H > 1.5 && M.inside(q.x, q.n, 60)); k = 0; for (let i = 0; i < 40 && k < LEAP && J.length; i++) {
      yield; const h = hash2(day * 17 + i, away ? 11 : 5, 940), q = J.splice((h * J.length) | 0, 1)[0], at = (d) => [q.x + q.ux * d, q.n + q.un * d], c = []; for (const d of [-26, -18, -10, -2]) { const [x, n] = at(d); c.push({ x, n, y: M.h(x, n) + 0.95 }); } const lip = q.R + q.T, y0 = M.h(...at(q.R)), up = (y0 - M.h(...at(q.R - 1.2))) / 1.2, v = 15.5 / Math.hypot(1, up), y = (d) => { const t = (d - q.R) / v; return y0 + up * v * t - 4.9 * t * t; }; for (let d = lip + 1.6, j = 0; j < 9; j++, d += 2.5) { const [x, n] = at(d), Y = y(d), H = M.h(x, n); if (Y < H + 0.2) break; c.push({ x, n, y: Y + 0.9, air: true }); } if (c.length < 8 || !c.every((o) => open(o.x, o.n, 1.2))) continue; this.all.push({ id: 'j' + k++, name: 'the jump', c, jump: true });
    }
  }
  step() {
    const g = this.g, s = g.me.s; if (g.me.ride || g.me.caught || g.races.now || !this.live.length) return; for (const T of this.live) for (let i = 0; i < T.c.length; i++) { const c = T.c[i], dx = c.x - s.x, dn = c.n - s.n; if (dx * dx + dn * dn > 2.9 || this.has(T, i)) continue; const dy = c.y - s.y; if (dy > (c.air ? 3.4 : 2.6) || dy < (c.air ? -1.9 : -0.8)) continue; this.take(T, i); }
  }
  take(T, i) {
    const g = this.g, c = T.c[i]; this.got[T.id] = (this.got[T.id] || 0) | (1 << i); this.up.push({ x: c.x, n: c.n, y: c.y, t: 0 }); const k = this.run++; this.rest = 2.4; A.bell([74 + TUNE[k % 5] + 12 * Math.min(2, Math.floor(k / 5))], 0, 0.085); let v = EACH; Save.d.seen.coins = this.count + 1; g.today.hit('coins');
    if (this.done(T)) { v += LOT; const n = this.left; A.fx('win'); g.spray.confetti(c.x, c.y + 0.4, -c.n, 40); g.say(T.jump ? 'All of them, in the air' : `All ${T.c.length}`, `+${LOT}. ${n ? `${n} more ${n === 1 ? 'trail' : 'trails'} today` : 'That’s every trail today'}`); } Save.d.tot.earn = (Save.d.tot.earn || 0) + v; this.owed = true;
  }
  update(dt) {
    const g = this.g, s = g.me.view; const d = (g.daily && g.daily.day) || today(); if (d !== this.day) { this.day = d; this.all = []; this.live = []; this.seed = this.sow(d); } if (this.seed && !G.heavy && this.seed.next().done) this.seed = null; if (this.rest > 0 && (this.rest -= dt) <= 0) this.run = 0; if (this.owed && this.rest <= 0) { this.owed = false; Save.save(); }
    if ((this.t -= dt) < 0) { this.t = 0.3; this.live = g.races.now ? [] : this.all.filter((T) => { const a = T.c[0], b = T.c[T.c.length - 1], m = T.c[T.c.length >> 1]; return Math.min(Math.hypot(a.x - s.x, a.n - s.n), Math.hypot(b.x - s.x, b.n - s.n), Math.hypot(m.x - s.x, m.n - s.n)) < SEE; }); }
    let k = 0; this.a += dt * 2.6; const put = (x, y, n, a, z) => { if (k < MOST) { this.m4.makeRotationY(a).scale(this.sc.setScalar(z)).setPosition(x, y, -n); this.m.setMatrixAt(k++, this.m4); } }; this.live.forEach((T) => T.c.forEach((c, i) => { if (!this.has(T, i)) put(c.x, c.y + Math.sin(this.a * 0.8 + i * 0.7) * 0.05, c.n, this.a + i * 0.35, 1.18); }));
    for (let i = this.up.length - 1; i >= 0; i--) { const u = this.up[i]; if ((u.t += dt * 3) > 1) { this.up.splice(i, 1); continue; } put(u.x, u.y + u.t * 1.7, u.n, this.a + u.t * 14, Math.max(0.001, 1 - u.t * u.t)); } if (k || this.m.visible) { this.m.count = k; this.m.visible = k > 0; this.m.instanceMatrix.needsUpdate = true; }
  }
}
