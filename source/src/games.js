/* games.js: things to play while you are out with friends. One of you starts it and everybody on the same mountain is in.
   Tag: somebody is it, and wants not to be. Tricks: two minutes, most points banked. Dash: first to a place, whichever way you like. */
import { Net } from './net.js'; import { Save } from './save.js'; import { Purse, num } from './purse.js';
const G = window.G, A = G.Audio, { clamp } = G, $ = (i) => document.getElementById(i), PAY = [90, 50, 30, 15], NAME = { tag: 'Yeti tag', tricks: 'Trick battle', dash: 'First one there' }, LONG = { tag: 150, tricks: 120, dash: 420 }, mmss = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0'), nth = (n) => n + (['th', 'st', 'nd', 'rd'][n] || 'th');
export class Games {
  constructor(game) { this.g = game; this.now = null; this.last = null; $('fgames').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; A.wake(); A.fx('tap'); this.start(b.dataset.k); }); }
  get f() { return this.g.friends; }
  here() { return this.f.mates.filter((m) => !this.f.apart2(m)); }
  name(t) { if (t === this.f.me.tag) return 'You'; const m = this.f.mates.find((o) => o.tag === t); return m ? m.name : (this.now && this.now.names[t]) || 'A friend'; }
  show() { $('fgames').hidden = !this.f.on; $('fgamelab').hidden = !this.f.on; }
  /* ---------- starting ---------- */
  start(k) {
    const g = this.g, L = this.here(), s = g.me.s; if (!NAME[k]) return; if (!L.length) return this.f.note('Nobody else is on this mountain just now.'); if (g.races.now) g.races.stop(); let to = null; if (k === 'dash' && !(to = this.pick())) return this.f.note('Too low down for that one. Get further up the mountain first.');
    const who = [this.f.me.tag, ...L.map((m) => m.tag)], d = { op: 'go', w: k, who, it: k === 'tag' ? who[Math.floor(Math.random() * who.length)] : '', to, at: [Math.round(s.x * 10) / 10, Math.round(s.n * 10) / 10, Math.round(s.yaw * 100) / 100] }; Net.tell('play', d, L.map((m) => m.id)); this.begin(d, null);
  }
  // somewhere below, near enough to be a sprint and far enough to need a plan
  pick() { const g = this.g, M = g.M, s = g.me.s, y = g.me.ride ? M.h(...g.me.ride.l.a) : s.y, C = []; for (const l of M.lifts) { if (!l.name || l.kind === 'magic_carpet') continue; const d = Math.hypot(l.a[0] - s.x, l.a[1] - s.n), h = y - M.h(...l.a); if (d > 600 && d < 2400 && h > d * 0.1 && h < d * 0.5) { const e = g.entry(l); C.push({ x: Math.round(e.x), n: Math.round(e.n), name: l.name }); } } return C.length ? C[Math.floor(Math.random() * C.length)] : null; }
  begin(d, m) {
    const g = this.g, me = this.f.me.tag, who = (Array.isArray(d.who) ? d.who : []).slice(0, 4).map((t) => String(t).slice(0, 12)); if (!NAME[d.w] || !who.includes(me)) return; const n = (v) => (Number.isFinite(+v) ? clamp(+v, -8000, 8000) : 0), at = Array.isArray(d.at) ? d.at.map(n) : [0, 0, 0];
    const S = (this.now = { k: d.w, who, names: Object.fromEntries(who.map((t) => [t, this.name(t)])), t: -3.2, left: LONG[d.w], it: who.includes(d.it) ? d.it : who[0], cool: 4, sec: Object.fromEntries(who.map((t) => [t, 0])), pts: Object.fromEntries(who.map((t) => [t, 0])), done: {}, to: d.to && typeof d.to === 'object' ? { x: n(d.to.x), n: n(d.to.n), name: String(d.to.name || '').slice(0, 40) } : null }); this.last = d.w;
    if (g.map.shown) g.closeMap(); g.resume(); if (g.mode !== 'play') g.play(); if (g.jobs.now) g.jobs.end(); g.races.stop(); g.stunts.drop(); if (g.contest.now) g.contest.stop(); g.guide.set(null); if (g.sled.now) g.sled.drop(); const lane = [0, -2.6, 2.6, -5.2][who.indexOf(me)] || 0;
    g.fade(() => { if (this.now !== S) return; if (g.me.ride) { if (g.me.ride.by && g.me.ride.by.after) g.me.ride.by.after(g.me.ride.trip); g.me.ride = g.town.mine = null; } g.me.caught = 0; const c = Math.cos(at[2]), q = Math.sin(at[2]), x = at[0] + c * lane, y = at[1] - q * lane; g.place(x, y, S.to ? Math.atan2(S.to.x - x, S.to.n - y) : at[2], 0); g.settle = 60; if (S.to) g.guide.set({ x: S.to.x, n: S.to.n, name: S.to.name, r: 14, own: true }); });
    g.say(NAME[S.k], S.k === 'tag' ? `${this.name(S.it) === 'You' ? 'You’re the yeti. Catch somebody' : this.name(S.it) + ' is the yeti. Get away'}` : S.k === 'tricks' ? 'Two minutes. Most points banked wins' : `To ${S.to ? S.to.name : 'the bottom'}, any way you like`); A.play('malgovert');
  }
  /* ---------- what comes in ---------- */
  hear(m, d) {
    if (!d || typeof d !== 'object') return; const S = this.now, g = this.g; if (d.op === 'go') { if (g.crossing) return; g.say(`${m.name} started a game`, NAME[d.w] || ''); return this.begin(d, m); } if (!S || !S.who.includes(m.tag)) return; if (d.op === 'tag') { const to = String(d.to); if (S.k === 'tag' && S.who.includes(to)) this.pass(to, m.tag); } else if (d.op === 'pts') { S.pts[m.tag] = clamp(Math.round(+d.n) || 0, 0, 1e7); } else if (d.op === 'there') { S.done[m.tag] = clamp(+d.t || 0, 1, 999); if (S.k === 'dash') { g.say(`${m.name} is there`, mmss(S.done[m.tag])); this.check(); } } else if (d.op === 'out') this.lose(m.tag);
  }
  pass(to, from) { const S = this.now, g = this.g; S.it = to; S.cool = 3; A.fx(to === this.f.me.tag ? 'miss' : 'gate', 1); A.roar(0.7); g.say(to === this.f.me.tag ? 'You’re the yeti' : `${this.name(to)} is the yeti`, to === this.f.me.tag ? 'Catch somebody. No tagging straight back' : from === this.f.me.tag ? 'Got them. Now get away' : ''); if (to === this.f.me.tag) g.cam.shake = 0.5; }
  lose(t) { const S = this.now; if (!S) return; S.who = S.who.filter((o) => o !== t); if (S.who.length < 2) { this.stop(); this.g.say('Game over', 'Everybody else has gone'); return; } if (S.it === t) this.pass(S.who.slice().sort()[0], t); this.check(); }
  // points banked, from skills.js
  got(n) { const S = this.now; if (!S || S.k !== 'tricks' || S.t < 0 || S.over) return; const me = this.f.me.tag; S.pts[me] += n; Net.tell('play', { op: 'pts', n: S.pts[me] }, this.f.ids); }
  update(dt) {
    const S = this.now; if (!S || S.over) return; const g = this.g, me = this.f.me.tag, s = g.me.s; for (const t of [...S.who]) if (t !== me && !this.f.mates.some((m) => m.tag === t && !this.f.apart2(m))) { this.lose(t); if (!this.now) return; }
    const a = Math.ceil(S.t); S.t += dt; if (S.t < 0) { if (Math.ceil(S.t) !== a || !S.beep) { S.beep = true; g.race('count', Math.max(1, Math.ceil(-S.t))); } s.vx = s.vn = 0; return; } if (a <= 0 && !S.off) { S.off = true; g.race('count', 0); } S.left -= dt; S.cool -= dt;
    if (S.k === 'tag') { S.sec[S.it] = (S.sec[S.it] || 0) + dt; if (S.it === me) { s.draft = Math.max(s.draft || 0, 0.75); /* whoever is it gets a little help */ if (S.cool <= 0 && !(s.down > 0) && !g.me.ride) for (const m of this.f.mates) { if (!m.v || !S.who.includes(m.tag) || m.v.down || m.lift) continue; if (Math.hypot(m.v.x - s.x, m.v.n - s.n) < 2.7 && Math.abs((m.v.y || 0) - s.y) < 3) { Net.tell('play', { op: 'tag', to: m.tag }, this.f.ids); this.pass(m.tag, me); break; } } } }
    if (S.k === 'dash' && S.to && !S.done[me] && Math.hypot(S.to.x - s.x, S.to.n - s.n) < 15 && !s.air) { S.done[me] = S.t; Net.tell('play', { op: 'there', t: S.t }, this.f.ids); A.fx('win'); this.g.guide.set(null); g.say('You’re there', mmss(S.t)); this.check(); if (!this.now || S.over) return; S.left = Math.min(S.left, 60); }
    if (S.left <= 0) this.finish();
  }
  // whoever is it, on everybody's screen, is a yeti
  draw(dt) {
    const S = this.now, g = this.g, Y = g.yeti; if (!S || S.k !== 'tag' || S.over || S.t < -1) return Y.undress(); if (S.it === this.f.me.tag) { const s = g.me.s; if (s.down > 0 || s.doll || g.me.ride || Save.d.view === 2) return Y.undress(); return Y.wear({ ...g.me.view, vx: s.vx, vn: s.vn, air: s.air }, g.me.sk, dt); }
    const m = this.f.mates.find((o) => o.tag === S.it); if (!m || !m.v || !m.sk || m.doll || m.lift || m.gone > 12) return Y.undress(); Y.wear(m.v, m.sk, dt);
  }
  check() { const S = this.now; if (S && S.k === 'dash' && !S.over && S.who.every((t) => S.done[t])) this.finish(); }
  order() { const S = this.now, L = S.who.map((t) => ({ t, name: this.name(t) === 'A friend' ? S.names[t] : this.name(t), me: t === this.f.me.tag, v: S.k === 'tag' ? S.sec[t] || 0 : S.k === 'tricks' ? S.pts[t] || 0 : S.done[t] || 1e4 + this.far(t) })); return L.sort((a, b) => (S.k === 'tricks' ? b.v - a.v : a.v - b.v)); }
  far(t) { const S = this.now, p = t === this.f.me.tag ? this.g.me.s : (this.f.mates.find((m) => m.tag === t) || {}).v; return p && S.to ? Math.hypot(p.x - S.to.x, p.n - S.to.n) : 9e3; }
  finish() {
    const S = this.now, g = this.g; if (!S || S.over) return; S.over = true; const L = this.order(), place = L.findIndex((o) => o.me) + 1, idle = S.k === 'tricks' && L[0].v === 0, pay = idle ? 0 : PAY[place - 1] || 0; if (S.k === 'tricks') Net.tell('play', { op: 'pts', n: S.pts[this.f.me.tag] }, this.f.ids); if (pay) Purse.earn(pay); if (place === 1 && !idle) Save.d.seen.games = (Save.d.seen.games || 0) + 1; Save.save(); g.guide.set(null); A.fx(place === 1 ? 'win' : 'star', 1); if (place === 1) g.spray.confetti(g.me.s.x, g.me.s.y + 1, -g.me.s.n, 90); A.play('renard');
    $('rescup').hidden = true; $('again').textContent = 'Play again'; $('resname').textContent = NAME[S.k]; $('resplace').textContent = idle ? 'Nobody scored' : place === 1 ? 'You won' : nth(place); $('ressub').textContent = S.k === 'tag' ? 'Least time as the yeti wins' : S.k === 'tricks' ? 'Points banked in two minutes' : 'To ' + S.to.name; $('resprize').hidden = !pay; $('resprize').textContent = `You earned ${num(pay)}`; const T = $('restable'); T.hidden = false; T.textContent = ''; L.forEach((o, i) => { const li = document.createElement('li'); li.className = o.me ? 'me' : ''; for (const t of [i + 1, o.name, S.k === 'tag' ? `${Math.round(o.v)} s` : S.k === 'tricks' ? num(o.v) : o.v < 1e4 ? mmss(o.v) : `${Math.round((o.v - 1e4) / 10) * 10} m short`]) { const b = document.createElement('span'); b.textContent = t; li.append(b); } T.append(li); }); setTimeout(() => { if (this.now === S) { this.now = null; this.ended = true; if (g.mode === 'play') g.show('result'); } }, 1400);
  }
  stop(tell) { if (!this.now) return; if (tell) Net.tell('play', { op: 'out' }, this.f.ids); this.now = null; this.g.guide.set(null); }
  again() { this.ended = false; this.g.resume(); this.start(this.last); }
  hud(set) { const S = this.now; if (!S || S.over) return false; const me = this.f.me.tag; if (S.k === 'tag') { set('racepos', S.it === me ? 'You’re the yeti' : `${this.name(S.it)} is the yeti`); set('racetime', mmss(Math.max(0, S.left))); } else { const L = this.order(), i = L.findIndex((o) => o.me); if (S.k === 'tricks') { const o = L[i === 0 ? 1 : 0]; set('racepos', num(S.pts[me]) + (o ? `, ${o.name} ${num(o.v)}` : '')); set('racetime', mmss(Math.max(0, S.left))); } else { set('racepos', `${nth(i + 1)} of ${L.length}`); set('racetime', mmss(Math.max(0, S.t))); } } $('racepos').hidden = false; $('racegap').hidden = true; return true; }
}
