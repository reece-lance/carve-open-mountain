/* contest.js: the park contest. Two runs from top to bottom, points for everything you land and bank on the way, and the better run
   counts. Five others go for it too. The judges only see what is banked: fall over and the chain you were building is gone. */
import { Save } from './save.js'; import { Purse, num } from './purse.js';
const G = window.G, A = G.Audio, $ = (i) => document.getElementById(i), { clamp } = G, R = Math.random, nth = (n) => n + (['th', 'st', 'nd', 'rd'][n] || 'th');
const FEE = [30, 60, 120], PRIZE = [[200, 100, 40], [500, 250, 100], [1250, 600, 250]], LEVEL = ['Relaxed', 'Quick', 'Expert'], WHO = ['Margaux', 'Bastien', 'Inès', 'Théo', 'Lou'], RANGE = [[15, 78], [65, 205], [190, 460]], FALL = [0.24, 0.17, 0.12];
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
export class Contest {
  constructor(game) { this.g = game; this.now = null; this.level = 0; $('conx').addEventListener('click', () => { A.fx('tap'); this.stop(); this.g.resume(); }); }
  where(s) { return this.g.M.park.to(s.x, s.n); }
  near(s) { if (this.now || Math.hypot(s.vx, s.vn) > 7) return null; const [d, o] = this.where(s); return d > -16 && d < 16 && Math.abs(o) < 13 ? { k: 'contest', t: 'Park contest' } : null; }
  // before it starts, between the runs, and at the end: all one card
  open() { this.card(); this.g.show('contestcard'); }
  card(end) {
    const C = this.now, box = $('conbox'); box.textContent = ''; $('conx').textContent = C && !end ? 'Pull out' : 'Done'; if (!C) {
      const best = (Save.d.contest || [])[this.level], seg = el('div', 'seg'); $('conhead').textContent = 'Park contest'; box.append(el('p', '', 'Two runs through the snow park, and the better one counts. Link your tricks to push the multiplier up. If you fall, you lose the chain you were on.')); LEVEL.forEach((t, i) => { const b = el('button', '', t); b.setAttribute('aria-pressed', i === this.level); b.addEventListener('click', () => { A.fx('tap'); this.level = i; this.card(); }); seg.append(b); }); box.append(el('p', 'lab', 'Up against'), seg, el('p', '', `First place pays ${num(PRIZE[this.level][0])}.${best ? ` Your best run at this level: ${num(best)}.` : ''}`)); const go = el('button', 'btn big ink'); go.append(el('span', '', 'Enter for '), el('em', 'coin', num(this.cost(this.level)))); go.addEventListener('click', () => this.enter()); box.append(go); return;
    }
    const T = this.table(), me = T.findIndex((q) => q.me) + 1; $('conhead').textContent = end ? (me === 1 ? 'You won' : nth(me)) : 'After run one'; box.append(el('p', '', end ? this.word : `${num(C.runs[0])} points puts you ${nth(me)}. ${me === 1 ? 'They’ll all be going for it now.' : `You need ${num(T[0].best + 1)} to take the lead.`}`)); if (end && this.paid) box.append(el('p', 'coin', `You earned ${num(this.paid)}`)); const ol = el('ol', 'cup con'); { const li = el('li', 'top'); for (const t of ['', '', 'Run 1', 'Run 2']) li.append(el('span', '', t)); ol.append(li); } T.forEach((q, i) => { const li = el('li', q.me ? 'me' : ''); li.append(el('span', '', i + 1), el('span', '', q.name)); q.runs.forEach((v, k) => { const e = el('span', v === q.best && v ? 'best' : '', v === undefined ? '' : v || q.me ? num(v) : 'Fell'); li.append(e); }); if (q.runs.length < 2) li.append(el('span', '', '')); ol.append(li); }); box.append(ol);
    const go = el('button', 'btn big ink', end ? 'Enter again' : 'Second run'); go.addEventListener('click', () => { A.wake(); A.fx('tap'); if (end) { this.card(); return; } this.drop(); }); box.append(go);
  }
  table() { const C = this.now || this.last; return [{ name: 'You', me: true, runs: C.runs }, ...C.them.map((q) => ({ name: q.name, runs: q.runs.slice(0, C.runs.length) }))].map((q) => ({ ...q, best: Math.max(0, ...q.runs) })).sort((a, b) => b.best - a.best || (a.me ? -1 : 0)); }
  enter() {
    const L = this.level, g = this.g; if (!Purse.pay(this.cost(L))) { A.fx('miss'); return; } A.fx('coin'); if (g.jobs.now) g.jobs.lose('Job lost', 'You entered a contest instead'); g.guide.set(null); const [lo, hi] = RANGE[L], run = (k) => (R() < FALL[L] ? 0 : Math.round((lo + (hi - lo) * Math.pow(R(), 1.35)) * k)); // everybody goes bigger the second time
    this.now = { level: L, runs: [], pts: 0, on: false, them: WHO.map((name) => ({ name, runs: [run(1), run(1.12)] })) }; this.drop();
  }
  drop() { const g = this.g, C = this.now; g.resume(); g.fade(() => { if (g.me.ride) g.me.ride = g.town.mine = null; const P = g.M.park, [x, n] = P.at(-4, 0); this.moving = true; g.place(x, n, P.Y0, 0); this.moving = false; g.settle = 60; g.skills.used.clear(); C.pts = 0; C.on = true; C.t = 0; A.play('malgovert'); g.say(C.runs.length ? 'Run two' : 'Run one', C.runs.length ? 'This one counts if it’s better' : 'Points count once they’re banked'); }); }
  // what the judges see
  cost(L) { return this.g.homes.has('lune') ? 0 : FEE[L]; }
  got(n) { const C = this.now; if (C && C.on) C.pts += n; }
  step() {
    const C = this.now, g = this.g, s = g.me.s; if (!C || !C.on) return; C.t += 1 / 60; const [d, o] = this.where(s); if (g.me.ride || g.wing.now || g.sled.now || g.races.now || d < -60 || Math.abs(o) > 62) { g.say('Out of the contest', 'You left the park'); this.stop(); return; } if ((d > g.M.park.L - 4 && !(s.down > 0) && !s.air) || C.t > 240) this.finish();
  }
  finish() {
    const C = this.now, g = this.g; g.skills.bank(); C.on = false; C.runs.push(Math.round(C.pts)); const D = Save.d, B = (D.contest = Array.isArray(D.contest) ? D.contest : []); B[C.level] = Math.max(B[C.level] || 0, C.pts); if (C.runs.length < 2) { A.fx('star', 2); Save.save(); setTimeout(() => { if (this.now === C && g.mode === 'play') { this.card(); g.show('contestcard'); } }, 900); return; }
    const T = this.table(), p = T.findIndex((q) => q.me) + 1, W = D.wins || (D.wins = {}), key = 'contest/' + C.level, first = p === 1 && !W[key], base = p < 4 && T[p - 1].best > 0 ? PRIZE[C.level][p - 1] : 0; this.paid = first ? base * 2 : base; if (first) { W[key] = 1; } if (p === 1) { D.seen.contest = (D.seen.contest || 0) + 1; if (C.level === 2) D.seen.contestx = 1; } this.word = p === 1 ? (first ? 'Your first win at this level, so the prize is doubled.' : 'Best run of the day.') : p < 4 ? 'On the podium.' : `The winning run was ${num(T[0].best)}.`; if (this.paid) Purse.earn(this.paid); Save.save(); A.fx(p === 1 ? 'win' : p < 4 ? 'star' : 'lose', 1); if (p < 4) g.spray.confetti(g.me.s.x, g.me.s.y + 1, -g.me.s.n, 120); A.play('renard'); this.last = C; setTimeout(() => { if (this.now === C) { this.card(true); this.now = null; if (g.mode === 'play') g.show('contestcard'); } }, 1200);
  }
  stop() { if (!this.now) return; this.now = null; if (A.want === 'malgovert') A.play('renard'); }
  // up in the corner while you ride
  hud(set) { const C = this.now; if (!C || !C.on) return false; const c = this.g.skills.c, live = c ? Math.round(c.pts * this.g.skills.xOf(c)) : 0; set('racepos', `Run ${C.runs.length + 1} of 2`); set('racetime', num(C.pts) + (live ? ` + ${num(live)}` : '')); $('racepos').hidden = false; $('racegap').hidden = true; return true; }
}
