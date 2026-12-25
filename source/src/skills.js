/* skills.js: points for skiing with style. One skill leads to the next: each adds to a chain and pushes its multiplier up, the
   chain is yours once a few seconds pass without another, and a crash loses all of it. In the snow park everything counts double. */
import { Save } from './save.js';
import { Purse } from './purse.js';
const A = window.G.Audio, { clamp } = window.G, $ = (i) => document.getElementById(i), HOLD = 4.5, STEPS = [1.6, 4, 8, 14] /* how much variety x2, x3, x4 and x5 take */, WORTH = 0.045, STALE = 75, mult = (up) => 1 + STEPS.filter((q) => up >= q).length, num = (v) => Math.round(v).toLocaleString('en-GB');

// skills you hold: when it counts, how long before it does, points a second, and how much it pushes the multiplier
const HELD = [
  { k: 'Avalanche', on: (g, s, v) => !!g.wave && g.wave.k > 0.3 && v > 12, min: 0.6, rate: () => 160, push: 1 },
  { k: 'Low flying', on: (g, s) => !!g.wing.now && g.wing.now.t > 2 && s.y - g.M.h(s.x, s.n) < (g.wing.now.suit ? 15 : 11), min: 0.8, rate: (v) => 40 + Math.min(v, 20) * 4, push: 0.4 },
  { k: 'Speed', on: (g, s, v) => v > 25, min: 0.5, rate: (v) => 60 + (v - 25) * 16, push: 0.5, name: (h) => (h.top > 33 ? 'Flat out' : h.top > 29 ? 'Very fast' : 'Fast') },
  { k: 'Slipstream', on: (g, s, v) => (s.draft || 0) > 0.45 && v > 9, min: 0.9, rate: () => 70, push: 0.5 },
  { k: 'Backwards', on: (g, s, v) => !!s.sw && !s.air && v > 7, min: 1.2, rate: (v) => 10 + v, push: 0.2 },
  { k: 'Spray', on: (g, s, v) => !s.air && Math.abs(s.slip) > 0.62 && v > 7, min: 0.45, rate: (v) => 50 + v * 5, push: 0.35 },
  { k: 'Powder', on: (g, s, v) => !s.air && v > 9 && !s.roof && (g.M.sd(s.x, s.n) > 5 || g.M.powder > 0.5 || g.guns.at(s.x, s.n) > 0.5), min: 1.2, rate: (v) => 20 + v * 2.2, push: 0.3 },
  { k: 'Carve', on: (g, s, v) => !s.air && Math.abs(s.lean) > 0.6 && Math.abs(s.slip) < 0.45 && v > 12.5, min: 0.9, rate: (v) => 20 + v * 2.4, push: 0.3, swap: (s) => Math.sign(s.lean) },
];

export class Skills {
  constructor(game) { this.g = game; this.c = null; this.held = new Map(); this.by = new Map(); this.done = new Map(); this.t = 0; this.shown = {}; this.used = new Map(); }
  // everything you do too often goes stale, for a while. new things are what pay
  fresh(key) { const u = this.used.get(key), n = u ? Math.max(0, u.n - (this.t - u.t) / STALE) : 0; return { n, k: Math.max(0.12, 0.8 ** n) }; }
  use(key, w = 1) { const f = this.fresh(key); this.used.set(key, { n: f.n + w, t: this.t }); return f.k; }
  get park() { const s = this.g.me.s, P = this.g.M.park, [d, o] = P.to(s.x, s.n); return d > -2 && d < P.L && Math.abs(o) < 34; }
  // one skill, finished
  add(name, pts, push = 1, key = name, quiet) {
    if (this.g.mode !== 'play' || this.g.me.s.down > 0) return; const C = this.c || (this.c = { pts: 0, up: 0, left: HOLD, n: 0, park: 0, seen: {} }), n = (C.seen[key] = (C.seen[key] || 0) + 1), park = this.park; pts *= WORTH * this.use(key, Math.min(1, 0.4 + push * 0.6)) * (park ? 2 : 1);
    pts = Math.max(1, Math.round(pts)); const x = this.x; C.pts += pts; C.n++; if (park) C.park += pts; C.up += push * [0, 0.8, 0.45, 0.2, 0.1, 0.04][Math.min(5, n)]; /* it takes variety to push the multiplier up */ C.left = HOLD; if (this.x > x) A.fx('star', this.x - 2); else if (!quiet) A.fx('tap'); this.tell(name, pts, park);
  }
  get x() { return this.c ? mult(this.c.up) : 1; }
  tell(name, pts, park) { this.say = { name, pts, park, live: false }; this.sayT = this.t + 2.4; this.popped = true; }
  // the chain is safe: it goes on your total
  bank() {
    const C = this.c; this.drop(); if (!C) return; if (this.g.contest) this.g.contest.got(Math.round(C.pts * this.xOf(C))); if (this.g.games) this.g.games.got(Math.round(C.pts * this.xOf(C))); const n = Math.round(C.pts * this.xOf(C) * (this.g.apres && this.g.apres.warm > 0 ? 1.25 : 1)), T = Save.d.tot; if (n < 2) return; if (this.g.today) this.g.today.hit('bank', n); T.skill = (T.skill || 0) + n; Purse.earn(n); const best = n > (T.chain || 0); if (best) T.chain = n; if (n < 6) { Save.save(); return; } /* small change: straight in the pocket */ if (C.park > C.pts / 2 && n > (Save.d.park || 0)) Save.d.park = n; if (this.g.line) this.g.line.pts += n; Save.save(); A.fx(n >= 60 ? (best && n > 150 ? 'win' : 'trick') : 'coin', 2); this.end = { k: 'bank', n, note: best && n >= 60 ? 'Best chain yet' : 'Banked' }; this.endT = this.t + 1.9; this.popped = true;
  }
  xOf(C) { return mult(C.up); }
  lose() { let C = this.c, live = 0; for (const h of this.held.values()) if (h.t > h.H.min) live += h.pts; const n = C ? (C.pts + live) * this.xOf(C) : 0; this.drop(); if (n < 3) return; A.fx('lose'); this.end = { k: 'lost', n, note: 'Lost' }; this.endT = this.t + 2.2; this.popped = true; }
  drop() { this.c = null; this.held.clear(); this.say = null; }
  step(dt) {
    const g = this.g, s = g.me.s, v = Math.hypot(s.vx, s.vn); this.t += dt; if (s.down > 0 || s.rise > 0) return; const two = this.c || this.held.size ? (this.park ? 2 : 1) : 1; let live = null;
    for (const H of HELD) { let h = this.held.get(H.k); const on = H.on(g, s, v), side = H.swap ? H.swap(s) : 0; if (h && (!on || (side && side !== h.side))) { if ((h.out = (h.out || 0) + dt) > (on ? 0 : 0.25)) { this.held.delete(H.k); if (h.t >= H.min) this.add(H.name ? H.name(h) : H.k, h.pts / two / WORTH / h.k, H.push + Math.min(0.5, h.t * 0.06), H.k, true); h = null; } } else if (h) h.out = 0;
      if (on && !h) { h = { H, t: 0, pts: 0, side, top: 0 }; this.held.set(H.k, h); } if (!h || h.out) continue; h.t += dt; h.top = Math.max(h.top, v); h.pts += H.rate(v) * (7 / (7 + h.t)) /* holding on to one thing pays less and less */ * WORTH * (h.k === undefined ? (h.k = this.fresh(H.k).k) : h.k) * dt * two; if (h.t >= H.min && !live) live = h; }
    this.live = live; if (this.c) { if (live || s.air || s.rail || s.pipe) this.c.left = Math.max(this.c.left, live ? HOLD : 1.6); else { this.c.left -= dt; if (this.c.left <= 0) this.bank(); } }
    this.close(s, v);
  }
  // how near you went to something you could have hit, once you are safely past it
  close(s, v) {
    if (v < 9 || s.rail) { this.by.clear(); return; } const M = this.g.M, look = (o, x, n, r, y0, y1, vx, vn, kind) => {
      const dx = x - s.x, dn = n - s.n, d = Math.hypot(dx, dn) - r; if (d > 1.5 || s.y > y1 || s.y + 1.7 < y0) { if (d > 1.5) this.by.delete(o); return; } if ((this.done.get(o) || -99) > this.t - 12) return; let b = this.by.get(o); if (!b) this.by.set(o, (b = { d, from: d })); b.d = Math.min(b.d, d); const gone = dx * (s.vx - vx) + dn * (s.vn - vn) < 0; if (!gone || d < b.d + 0.12 || b.d > (kind === 'who' ? 1.15 : 1.05)) return;
      this.by.delete(o); this.done.set(o, this.t); if (this.done.size > 60) this.done.delete(this.done.keys().next().value); this.add(kind === 'who' ? 'Near miss' : kind === 'tree' ? 'Between the trees' : 'Close shave', 60 + v * 5 + (1.1 - b.d) * 60, 0.5, kind); };
    if (!this.lapse) for (const o of M.around(s.x, s.n)) { if (Math.abs(o.x - s.x) > 4 || Math.abs(o.n - s.n) > 4 || o.r < 0.12) continue; const y = o.y === undefined ? M.h(o.x, o.n) : o.y, tree = o.tree && o.top === undefined; look(o, o.x, o.n, tree ? Math.min(o.r, 0.5) + 0.35 : o.r + 0.3, y, o.top === undefined ? y + (tree ? 7 : o.r * 1.2) : o.top, 0, 0, tree ? 'tree' : 'post'); }
    for (const a of this.g.people.all) { if (a.bar !== undefined || a.down > 0 || Math.abs(a.x - s.x) > 4 || Math.abs(a.n - s.n) > 4) continue; const c = Math.sin(a.yaw) * (a.v || 0), q = Math.cos(a.yaw) * (a.v || 0); if (Math.hypot(s.vx - c, s.vn - q) > 5) look(a, a.x, a.n, 0.6, a.y, a.y + 1.8, c, q, 'who'); }
  }
  // what the event queue says happened
  event(k, a) {
    const g = this.g, s = g.me.s; if (k === 'crash') return this.lose();
    if (k === 'rail') this.add((a.slid ? 'Slide' : a.kind === 'box' ? 'Box' : 'Rail') + (a.on ? `, ${a.on * 180}° on` : ''), 90 + a.len * 16 + (a.slid ? 80 : 0) + a.on * 90, 1, a.slid ? 'slide' : a.kind); else if (k === 'pipe') { if (a > 0.4) this.add(`${a.toFixed(1)} m out of the pipe`, 60 + a * 110, 1, 'pipe'); } else if ((k === 'rope' || k === 'line') && s.duck && Math.hypot(s.vx, s.vn) > 5) this.add('Under the rope', 90, 0.5); else if (k === 'roof') this.add('On the roof', 250, 1);
  }
  // a trick is worth what the jump was worth. a hop on the spot lasts about a second and is worth next to nothing, however much you spin; off a big kicker you get the lot
  big(t) { return 0.04 + 0.96 * clamp((t - 1.05) / 1.1, 0, 1) ** 1.2; }
  trick(w, a, grab) { const n = a.halves * 110 + a.flips * 260 + a.air * 70 + grab * 130 + (a.clean ? 40 : 0), b = this.big(a.air), k = b < 0.35 ? this.use('hop', 1) : 1; this.add(w.join(' and '), n * b * k, (1 + (a.flips > 1 || a.halves > 3 ? 1 : 0)) * Math.max(0.05, b), w.join().toLowerCase()); }
  air(t) { if (t > 1.25) this.add(t > 2.4 ? 'Huge air' : t > 1.6 ? 'Big air' : 'Air', (t - 0.9) * 120, t > 1.6 ? 0.7 : 0.3, 'air'); }
  /* ---------- on the screen ---------- */
  draw() {
    const e = this.el || (this.el = { box: $('skill'), pts: $('skpts'), x: $('skx'), bar: $('skbar'), name: $('skname'), hud: $('hud') }), S = this.shown, g = this.g, set = (k, el, t) => { if (S[k] !== t) { S[k] = t; el.textContent = t; } }; if (this.g.me.caught && (this.c || this.held.size)) this.lose();
    const C = this.c, L = this.live, E = !C && !L && this.end && this.t < this.endT ? this.end : null, on = !!(C || L || E) && !g.me.ride, k = E ? E.k : C || L ? 'live' : ''; if (S.on !== on) { S.on = on; e.box.hidden = !on; e.hud.classList.toggle('skilled', on); } if (!on) { S.k = ''; return; }
    if (S.k !== k) { S.k = k; e.box.dataset.k = k; } if (E) { set('pts', e.pts, (E.k === 'bank' ? '+' : '') + num(E.n)); set('x', e.x, ''); set('name', e.name, E.note); if (S.w !== 0) { S.w = 0; e.bar.style.transform = 'scaleX(0)'; } }
    else { let run = 0; for (const h of this.held.values()) if (h.t >= h.H.min) run += h.pts; set('pts', e.pts, num((C ? C.pts : 0) + Math.floor(run))); set('x', e.x, this.x > 1 ? 'x' + this.x : ''); const q = this.say && this.t < this.sayT ? this.say : null, two = this.park; set('name', e.name, q ? `${q.name}  +${num(q.pts)}` : L ? `${L.H.name ? L.H.name(L) : L.H.k}  +${num(Math.floor(L.pts))}` : two ? 'Snow park: double points' : ''); const w = Math.round((C ? clamp(C.left / HOLD, 0, 1) : 1) * 60) / 60; if (S.w !== w) { S.w = w; e.bar.style.transform = `scaleX(${w})`; } if (S.two !== two) { S.two = two; e.box.classList.toggle('two', two); } }
    if (this.popped) { this.popped = false; e.box.classList.remove('pop'); void e.box.offsetWidth; e.box.classList.add('pop'); }
  }
}
