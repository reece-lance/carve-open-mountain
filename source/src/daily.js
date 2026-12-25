/* daily.js: the race of the day. A new course every morning, worked out from the date alone, so that everybody in the world who opens the
   game that day gets exactly the same one. It pays once a day, and more for every day in a row. */
import { Save } from './save.js'; import { Purse, num } from './purse.js';
const G = window.G, { lerp, clamp } = G, A = G.Audio, $ = (i) => document.getElementById(i), DAY = 864e5, MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], TITLE = 'Race of the day', PLACE = [300, 150, 75], TIMES = [0.6, 1, 1.6], time = (t) => (t >= 60 ? Math.floor(t / 60) + ':' + (t % 60).toFixed(2).padStart(5, '0') : t.toFixed(2)), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
export const today = () => { const d = new Date(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY); };
export class Daily {
  constructor(game) { this.g = game; this.c = null; this.at = 0; const m = /[?&]day=(\d+)/.exec(location.search); this.fake = m ? +m[1] : 0; }
  get day() { return this.fake || today(); }
  get rec() { const D = Save.d; if (!D.daily || typeof D.daily !== 'object') D.daily = { last: 0, row: 0, most: 0, n: 0 }; return D.daily; }
  get done() { return this.rec.last === this.day; }
  // how many days in a row, counting today if it has been raced
  get row() { const r = this.rec; return r.last === this.day || r.last === this.day - 1 ? r.row : 0; }
  name(n) { const d = new Date(n * DAY); return `${TITLE} ${d.getUTCDate()} ${MON[d.getUTCMonth()]}`; }
  /* ---------- today's course ---------- */
  set() {
    const n = this.day; if (this.at === n && this.c) return this.c; const R = this.g.races; if (R.now && this.c && R.now.c === this.c) return this.c; if (this.c) this.take(); this.at = n; const o = this.lay(n); if (!o) return null; const K = this.g.maker, t = K.code(o), q = K.read(t); if (!q) return null; const c = K.build(q); if (c.gates.length < 4) return null; c.letters = t; c.daily = true; c.run.id = 8999; c.stand = R.stand([c]); R.all.push(c); this.c = c;
    // yesterday's times are no use to anybody
    const D = Save.d; for (const L of [D.races, R.ghosts.all, D.wins || {}]) for (const k of Object.keys(L)) if (k.startsWith(TITLE) && !k.startsWith(c.name) && !K.own.some((q) => k.startsWith(q.name))) delete L[k]; return c;
  }
  take() { const R = this.g.races, c = this.c; for (const m of c.stand.meshes) { this.g.scene.remove(m); if (m.geometry) m.geometry.dispose(); } for (const o of c.stand.solids) this.g.M.solid.drop(o); const i = R.all.indexOf(c); if (i >= 0) R.all.splice(i, 1); this.c = null; }
  // not the same piste twice in a week
  lay(n) { const had = new Set(); for (let k = 1; k < 6; k++) { this.draw(n - k, null); if (this.on) had.add(this.on.name); } return this.draw(n, had); }
  draw(n, had) {
    this.on = null; const g = this.g, R = g.races, r = G.rng((n * 7919 + 13) >>> 0), at = (run, s) => g.people.at(run, s), L = g.M.runs.filter((q) => q.known && !q.park && q.len > 620).sort((a, b) => a.id - b.id), want = [1, 2, 2, 3, 1, 2, 3][n % 7]; // a mix through the week
    for (let k = 0; k < 90; k++) {
      const run = L[(r() * L.length) | 0], len = 480 + r() * 520, from = 14 + r() * Math.max(0, run.len - len - 40), salt = (r() * 1e6) | 0; if ((had && k < 80 && had.has(run.name)) || (k < 45 && Math.abs(run.d - want) > (k < 25 ? 0 : 1))) continue; const c = R.lay(run, { from, len, salt }); if (c.gates.length < 5 || c.end - c.s0 < 380) continue; if (!g.maker.room(c.start.x, c.start.n, c.start.yaw, 7, 30) || !g.maker.room(c.fin.x, c.fin.n, c.fin.yaw, 9, 6)) continue; if (g.M.h(c.start.x, c.start.n) - g.M.h(c.fin.x, c.fin.n) < 45) continue;
      // one smooth line from the start through every gate to the finish, following the piste round its bends
      const K = [[c.s0, 0], ...c.gates.map((q) => { const e = at(run, q.s); return [q.s, (q.x - e.x) * e.un - (q.n - e.n) * e.ux]; }), [c.end, 0]], F = []; let i = 0; for (let s = c.s0; s <= c.end; s += 2) { while (i < K.length - 2 && K[i + 1][0] < s) i++; const f = clamp((s - K[i][0]) / (K[i + 1][0] - K[i][0]), 0, 1), w = lerp(K[i][1], K[i + 1][1], (1 - Math.cos(f * Math.PI)) / 2), e = at(run, s); F.push([e.x + e.un * w, e.n - e.ux * w]); }
      const P = [F[0]], S = [0]; let rest = 10; for (let j = 1; j < F.length; j++) { let a = F[j - 1]; const b = F[j]; let d = Math.hypot(b[0] - a[0], b[1] - a[1]); while (d >= rest) { const f = rest / d; a = [lerp(a[0], b[0], f), lerp(a[1], b[1], f)]; P.push(a); d -= rest; rest = 10; } rest -= d; } for (let j = 1; j < P.length; j++) S.push(S[j - 1] + Math.hypot(P[j][0] - P[j - 1][0], P[j][1] - P[j - 1][1])); { let turn = 0; for (let j = 2; j < P.length; j++) turn = Math.max(turn, Math.abs(G.wrap(Math.atan2(P[j][0] - P[j - 1][0], P[j][1] - P[j - 1][1]) - Math.atan2(P[j - 1][0] - P[j - 2][0], P[j - 1][1] - P[j - 2][1])))); if (turn > 0.62) continue; } /* no hairpins */
      const gates = c.gates.map((q) => { let b = 1e9, s = 0; for (let j = 0; j < P.length - 1; j++) { const ex = P[j + 1][0] - P[j][0], en = P[j + 1][1] - P[j][1], l = ex * ex + en * en || 1, t = clamp(((q.x - P[j][0]) * ex + (q.n - P[j][1]) * en) / l, 0, 1), d = Math.hypot(P[j][0] + ex * t - q.x, P[j][1] + en * t - q.n); if (d < b) { b = d; s = S[j] + t * Math.sqrt(l); } } return s; }); { const z = P[P.length - 1], y = P[P.length - 2]; if (!g.maker.room(z[0], z[1], Math.atan2(z[0] - y[0], z[1] - y[1]), 9, 6)) continue; }
      this.on = run; return { name: this.name(n), by: '', pts: P, gates, rep: null };
    } return null;
  }
  /* ---------- the top of the races card ---------- */
  pay(row) { return 200 + 50 * Math.min(row, 7); }
  card() {
    const c = this.set(), box = $('daybox'); box.textContent = ''; box.hidden = !c; if (!c) return; const r = this.row, b = this.g.maker.best(c), M = this.g.M, K = ['a green', 'a blue', 'a red', 'a black'][this.on ? this.on.d : 1]; box.append(el('h3', '', c.name), el('p', '', `${Math.round(c.end / 10) * 10} m down ${this.on ? this.on.title : 'the mountain'}, ${K}. ${c.gates.length} gates, and a new one tomorrow.`)); box.append(el('p', '', this.done ? `Done for today${b ? ' in ' + time(b) : ''}. ${r > 1 ? `That’s ${r} days in a row.` : 'Come back tomorrow for two in a row.'}` : `${num(this.pay(r + 1))} for finishing, and up to ${num(PLACE[0] * TIMES[2])} more for a place.${r ? ` ${r} ${r === 1 ? 'day' : 'days in a row'} so far.` : ''}`)); const row = el('div', 'row'), s = this.g.me.s, cost = Purse.trip(s, c.start.x, c.start.n, M.h(c.start.x, c.start.n) - s.y), go = el('button', 'btn' + (this.done ? '' : ' pale'), cost > Purse.has ? `${num(cost)} to go` : cost ? `Go for ${num(cost)}` : 'Go'), send = el('button', 'btn', b ? 'Send your time' : 'Send');
    go.addEventListener('click', () => { A.wake(); if (!Purse.pay(cost)) return A.fx('miss'); A.fx(cost ? 'coin' : 'tap'); this.g.maker.go(c); }); send.addEventListener('click', () => { A.fx('tap'); this.g.maker.send(c); }); row.append(go, send); box.append(row);
  }
  // finished it: what it pays, once a day
  result(v, level) { const c = this.g.races.now && this.g.races.now.c; if (!c || c !== this.c) return 0; const r = this.rec; if (r.last === this.at) return 0; r.row = r.last === this.at - 1 ? r.row + 1 : 1; r.last = this.at; r.most = Math.max(r.most || 0, r.row); r.n = (r.n || 0) + 1; const p = this.pay(r.row) + (v.solo ? 0 : Math.round(((PLACE[v.place - 1] || 0) * (TIMES[level] || 0.6)) / 5) * 5); this.note = r.row > 1 ? `, on day ${r.row} in a row` : ' for the race of the day'; return p; }
  // a word about it once, a little way into the first run of the day
  update(dt) { const g = this.g; if (g.mode !== 'play' || Save.d.tot.dist < 1500 || this.told === this.day || g.races.now || g.me.ride) return; this.wait = (this.wait || 0) + dt; if (this.wait < 50) return; const c = this.set(); this.told = this.day; if (!c || this.done || Save.d.seen.daily === this.day) return; Save.d.seen.daily = this.day; g.say(TITLE, `It’s on ${this.on ? this.on.title : 'the mountain'}. Pause, then Races`); }
}
