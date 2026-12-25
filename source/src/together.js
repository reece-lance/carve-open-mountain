/* together.js: racing your friends. One asks, the others say yes, and everybody starts on the same count on the same course. Each phone
   times its own rider, and tells the rest when they are over the line. */
import { Net } from './net.js'; import { Save } from './save.js'; import { Purse, num } from './purse.js';
const G = window.G, A = G.Audio, { clamp } = G, $ = (i) => document.getElementById(i), PRIZE = [170, 90, 50, 30], WAIT = 20;
const time = (t) => (t >= 60 ? Math.floor(t / 60) + ':' + (t % 60).toFixed(2).padStart(5, '0') : t.toFixed(2)), nth = (n) => n + (['th', 'st', 'nd', 'rd'][n] || 'th');
export class Together {
  constructor(game) { this.g = game; this.st = null; $('dareyes').addEventListener('click', () => { A.wake(); A.fx('tap'); this.yes(); }); $('dareno').addEventListener('click', () => { A.fx('tap'); this.no(); }); }
  course(name) { return this.g.races.all.find((c) => c.name === name); }
  /* ---------- asking ---------- */
  invite(c) { const g0 = this.g, f = this.g.friends; if (!f.on || this.g.races.now) return; this.g.resume(); this.st = { host: true, c, left: WAIT, all: f.mates.map((m) => m.tag), in: new Set(), out: new Set() }; Net.tell('race', { op: 'ask', c: c.name, own: c.own ? g0.maker.code({ name: c.name, by: g0.maker.me(), pts: c.src.pts, gates: c.gates.map((q) => q.s), rep: null }) : undefined }, f.ids); this.show(); }
  show() {
    const S = this.st, b = $('dare'); b.hidden = !S || S.go; if (!S || S.go) return; const f = this.g.friends, who = (t) => (f.mates.find((m) => m.tag === t) || { name: 'A friend' }).name;
    if (S.host) { const w = S.all.filter((t) => !S.in.has(t) && !S.out.has(t)).map(who); $('daretxt').textContent = w.length ? `Waiting for ${w.join(' and ')}, ${Math.ceil(S.left)}` : 'Here we go'; $('dareyes').textContent = 'Start now'; $('dareyes').hidden = !S.in.size; $('dareno').textContent = 'Cancel'; }
    else if (S.said) { $('daretxt').textContent = `${S.m.name} is getting the race ready`; $('dareyes').hidden = true; $('dareno').textContent = 'Drop out'; } else { $('daretxt').textContent = `${S.m.name} wants to race you down ${S.c.name}`; $('dareyes').hidden = false; $('dareyes').textContent = 'Race'; $('dareno').textContent = 'Not now'; }
  }
  yes() { const S = this.st; if (!S) return; if (S.host) return this.go(); S.said = true; S.left = WAIT + 12; Net.tell('race', { op: 'yes' }, [S.m.id]); this.show(); }
  no() { const S = this.st; if (!S) return; Net.tell('race', { op: S.host ? 'off' : 'no' }, S.host ? this.g.friends.ids : [S.m.id]); this.st = null; this.show(); }
  // the one who asked sends everybody off together, each in a lane
  go() { const S = this.st, f = this.g.friends, L = f.mates.filter((m) => S.in.has(m.tag)); if (!L.length) { this.st = null; this.show(); this.g.say('Nobody’s racing', 'Have a go on your own'); return; } const who = [f.me.tag, ...L.map((m) => m.tag)]; Net.tell('race', { op: 'go', c: S.c.name, who }, L.map((m) => m.id)); const rest = f.mates.filter((m) => !S.in.has(m.tag)); if (rest.length) Net.tell('race', { op: 'off' }, rest.map((m) => m.id)); this.start(S.c, who); }
  start(c, who) {
    const g = this.g, f = g.friends; this.st = { c, go: true, who, paid: false }; this.show(); if (g.map.shown) g.closeMap(); g.resume(); if (g.mode !== 'play') g.play(); if (g.jobs.now) g.jobs.end(); g.guide.set(null); g.want = c; g.fade(() => { g.races.stop(); if (g.me.ride) g.me.ride = g.town.mine = null; g.me.caught = 0; const pals = f.mates.filter((m) => who.includes(m.tag)); g.races.begin(c, g.me, -1, { lane: Math.max(0, who.indexOf(f.me.tag)), pals }); g.races.ghosts.begin(c, Save.d.board, false); g.me.prev = { ...g.me.s }; g.cam.pos = null; g.settle = 60; g.tracks.last.fill(null); A.play('malgovert'); g.streak = 0; });
  }
  /* ---------- what comes in ---------- */
  hear(m, d) {
    const g = this.g, S = this.st, R = g.races.now; if (!d || typeof d !== 'object') return; if (d.op === 'ask') { let c = null; if (typeof d.own === 'string') { /* one they made themselves: they send it along */ c = g.maker.own.find((q) => q.name === String(d.c) && q.letters === d.own) || g.maker.add(d.own); if (c) this.alias = { [String(d.c)]: c }; } else c = this.course(d.c); if (!c) return; if ((g.races.now && !g.races.now.over) || (S && !S.go)) return Net.tell('race', { op: 'no', busy: 1 }, [m.id]); this.st = { m, c, left: WAIT }; A.fx('beep', 1); this.show(); }
    else if (d.op === 'yes' && S && S.host && !S.go) { S.in.add(m.tag); S.out.delete(m.tag); A.fx('beep', 1); this.check(); }
    else if (d.op === 'no' && S && S.host && !S.go) { S.out.add(m.tag); S.in.delete(m.tag); g.say(`${m.name} ${d.busy ? 'is busy' : 'said not now'}`, ''); this.check(); }
    else if (d.op === 'off' && S && S.m === m && !S.go) { this.st = null; this.show(); g.say('The race is off', ''); }
    else if (d.op === 'go' && S && S.m === m && S.said && !S.go) { const c = (this.alias && this.alias[String(d.c)]) || this.course(d.c), who = (Array.isArray(d.who) ? d.who : []).slice(0, 4).map((t) => String(t).slice(0, 12)); if (c && who.includes(g.friends.me.tag)) this.start(c, who); else { this.st = null; this.show(); } }
    else if ((d.op === 'fin' || d.op === 'out') && R && R.pals) { const w = R.who.find((o) => o.pal === m); if (!w || w.done) return; w.done = true; if (d.op === 'fin') { w.pen = clamp(Number(d.pen) || 0, 0, 400); w.total = clamp(Number(d.t) || 0, 1, 900); g.say(`${m.name} is down`, time(w.total)); } else { w.total = 999; g.say(`${m.name} dropped out`, ''); } this.table(); }
  }
  check() { const S = this.st; this.show(); if (S && S.host && S.all.every((t) => S.in.has(t) || S.out.has(t))) setTimeout(() => { if (this.st === S && !S.go) this.go(); }, 500); }
  update(dt) { const S = this.st, R = this.g.races.now; if (S && !S.go) { const a = Math.ceil(S.left); S.left -= dt; if (S.left <= 0) { if (S.host) this.go(); else { this.st = null; this.show(); } } else if (Math.ceil(S.left) !== a) this.show(); if (this.st && !this.g.friends.on) { this.st = null; this.show(); } } if (R && R.pals) { let ch = false; for (const w of R.who) if (w.pal && !w.done && !w.pal.ok) { w.done = true; w.total = 999; ch = true; } if (ch) this.table(); } }
  // you are over the line, or you have left
  mine(t, pen) { const R = this.g.races.now; Net.tell('race', { op: 'fin', t, pen }, R.pals.map((m) => m.id)); this.shown = false; this.table(); setTimeout(() => { if (this.g.mode === 'play' && this.g.races.now === R) { this.shown = true; this.table(); this.g.show('result'); } }, 1500); }
  leave() { const R = this.g.races.now; if (R && R.pals && !R.who[0].done) Net.tell('race', { op: 'out' }, R.pals.map((m) => m.id)); }
  table() {
    const g = this.g, R = g.races.now; if (!R || !R.pals || !R.who[0].done) return; const me = R.who[0], L = R.who.slice().sort((a, b) => (a.done ? a.total : 998) - (b.done ? b.total : 998)), all = R.who.every((w) => w.done), place = L.indexOf(me) + 1; $('resname').textContent = R.c.name; $('resplace').textContent = all ? (place === 1 ? 'You won' : nth(place)) : 'Finished'; $('ressub').textContent = time(me.total) + (me.pen ? `, with ${me.pen} s of penalties` : '') + (all ? '' : '. Waiting for the others'); $('restable').hidden = false; $('restable').textContent = ''; L.forEach((w, i) => { const li = document.createElement('li'); li.className = w.me ? 'me' : ''; for (const t of [w.done ? i + 1 : '', w.me ? 'You' : w.name, !w.done ? 'Still racing' : w.total > 900 ? 'Out' : time(w.total)]) { const b = document.createElement('span'); b.textContent = t; li.append(b); } $('restable').append(li); });
    const S = this.st; if (all && S && !S.paid) { S.paid = true; const real = R.who.filter((w) => w.total < 900).length, pay = real > 1 && me.total < 900 ? Math.round((PRIZE[place - 1] * clamp(R.c.end / 1400, R.c.own ? 0.1 : 0.6, 1.35)) / 5) * 5 : 0; S.pay = pay; if (pay) Purse.earn(pay); A.fx(place === 1 ? 'win' : 'star', 1); if (place === 1 && real > 1) { Save.d.seen.pals = (Save.d.seen.pals || 0) + 1; const f = R.c.fin; g.spray.confetti(f.x, g.M.h(f.x, f.n), -f.n, 130); } Save.save(); } $('resprize').hidden = !(S && S.pay); if (S && S.pay) $('resprize').textContent = `You earned ${num(S.pay)}`;
  }
}
