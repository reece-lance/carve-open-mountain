/* compass.js: the strip along the top. It shows the way the camera is looking, so it turns when you do and when you look round.
   Letters and ticks above; below them the nearest pistes in their colours, and a marker for every friend. */
import * as THREE from 'three'; import { glyph } from './stunts.js';
const { clamp, wrap } = window.G, COL = { green: '#1f9447', blue: '#1c62d1', red: '#d3202f', black: '#17181c' }, FACE = '"Barlow Condensed",sans-serif', DEG = Math.PI / 180, D = new THREE.Vector3();
const NAMES = [['N', 0], ['NE', 45], ['E', 90], ['SE', 135], ['S', 180], ['SW', 225], ['W', 270], ['NW', 315]], far = (d) => (d > 950 ? (d / 1000).toFixed(1) + ' km' : Math.max(10, Math.round(d / 10) * 10) + ' m');
export class Compass {
  constructor(game) {
    this.g = game; this.el = document.getElementById('compass'); this.k = this.el.getContext('2d'); this.marks = []; this.t = 0; this.yaw = 0; this.old = null; this.wide = new Map(); this.down = new Map();
    const fit = () => { const r = Math.min(3, window.devicePixelRatio || 1), w = this.el.clientWidth, h = this.el.clientHeight; if (!w) return; this.w = w; this.h = h; this.el.width = Math.round(w * r); this.el.height = Math.round(h * r); this.r = r; this.old = null; this.at = undefined; }; this.fit = fit; if (window.ResizeObserver) new ResizeObserver(fit).observe(this.el); else addEventListener('resize', fit); if (document.fonts) document.fonts.ready.then(() => { this.wide.clear(); this.old = null; this.at = undefined; });
  }
  // the nearest few pistes. a bit further away but downhill beats close by and up the hill
  look(x, n, y) {
    const M = this.g.M, got = new Map(); for (const r of M.runs) { if (!r.known || r.park) continue; let bd = 1e12, bi = 0; for (let i = 0; i < r.p.length; i++) { const a = r.p[i][0] - x, b = r.p[i][1] - n, d = a * a + b * b; if (d < bd) { bd = d; bi = i; } } if (bd > 810000) continue; const o = got.get(r.title); if (!o || bd < o.bd) got.set(r.title, { r, bd, i: bi }); }
    const out = []; for (const o of [...got.values()].sort((a, b) => a.bd - b.bd).slice(0, 9)) {
      const r = o.r, P = r.p; let i = o.i, best = Math.sqrt(o.bd) + Math.max(0, M.h(...P[i]) - y - 4) * 5; const on = Math.sqrt(o.bd) - r.w[o.i] < 3; if (this.down.get(r.id) === undefined) this.down.set(r.id, M.h(...P[0]) >= M.h(...P[P.length - 1]) ? 1 : -1);
      if (on) { /* you are on it, so show which way it goes down */ const s = this.down.get(r.id); let d = 0, j = i; while (j + s >= 0 && j + s < P.length && d < 60) { d += Math.hypot(P[j + s][0] - P[j][0], P[j + s][1] - P[j][1]); j += s; } if (d < 12) continue; out.push({ name: r.title, c: COL[r.grade], x: P[j][0], n: P[j][1], on: true, best: 0 }); continue; }
      if (best > Math.sqrt(o.bd) + 20) for (let j = 0; j < P.length; j += 2) { const d = Math.hypot(P[j][0] - x, P[j][1] - n); if (d >= best) continue; const e = d + Math.max(0, M.h(...P[j]) - y - 4) * 5; if (e < best) { best = e; i = j; } }
      out.push({ name: r.title, c: COL[r.grade], x: P[i][0], n: P[i][1], on: false, best });
    }
    out.sort((a, b) => a.best - b.best); out.length = Math.min(out.length, 5); for (const m of out) { const o = this.marks.find((q) => q.name === m.name); if (o) { m.a = o.a; m.pill = o.pill; } } this.marks = out;
  }
  size(t, px) { const key = px + t; let w = this.wide.get(key); if (w === undefined) { this.k.font = `700 ${px}px ${FACE}`; w = this.k.measureText(t).width; if (this.wide.size > 400) this.wide.clear(); this.wide.set(key, w); } return w; }
  update(dt) {
    const g = this.g; if (!this.w) { this.fit(); if (!this.w) return; } g.camera.getWorldDirection(D); if (Math.hypot(D.x, D.z) > 0.08) this.yaw = Math.atan2(D.x, -D.z); const yaw = this.yaw, P = g.me.view, me = g.me.s; if ((this.t -= dt) < 0) { this.t = 0.4; this.look(me.x, me.n, me.y); this.go = g.stunts && !g.races.now ? g.stunts.nearest(me) : null; }
    let sig = 0; const ease = Math.min(1, dt * 6); for (const m of this.marks) { const b = Math.atan2(m.x - P.x, m.n - P.n); m.a = m.a === undefined ? b : wrap(m.a + wrap(b - m.a) * ease); m.d = Math.hypot(m.x - P.x, m.n - P.n); sig = (sig * 31 + Math.round(m.a * 500) + Math.round(m.d / 10) + m.name.length) | 0; }
    const F = []; for (const f of g.friends.mates) if (f.v && f.v.x !== undefined) { const p = f.at || f.v, dx = p.x - P.x, dn = p.n - P.n; if (Math.hypot(dx, dn) < 1.5) continue; F.push({ a: Math.atan2(dx, dn), c: f.hue, t: (f.name[0] || '?').toUpperCase() }); sig = (sig * 31 + Math.round(F[F.length - 1].a * 500) + 7) | 0; }
    this.do = null; if (this.go) { const q = this.go, a = Math.atan2(q.x - P.x, q.n - P.n); this.do = { a, kind: q.kind }; sig = (sig * 31 + Math.round(a * 500) + q.kind.length) | 0; }
    { const q = g.finds && g.finds.call; if (q) { const a = Math.atan2(q.f.x - P.x, q.f.n - P.n); F.push({ a, c: '#c07f00', t: '♪' }); sig = (sig * 31 + Math.round(a * 500) + 11) | 0; } }
    { const q = g.dogs && g.dogs.scent && g.dogs.mine; if (q && Math.hypot(q.x - P.x, q.n - P.n) > 1.5) { const a = Math.atan2(q.x - P.x, q.n - P.n); F.push({ a, c: '#ff5a14', t: '!' }); sig = (sig * 31 + Math.round(a * 500) + 29) | 0; } }
    { const q = g.torches && g.torches.mark(me); if (q) { const a = Math.atan2(q.x - P.x, q.n - P.n); F.push({ a, c: '#e0301e', t: '' }); sig = (sig * 31 + Math.round(a * 500) + 23) | 0; } }
    { const q = g.festive && g.festive.mark(me); if (q) { const a = Math.atan2(q.x - P.x, q.n - P.n); F.push({ a, c: '#c4202c', t: '★' }); sig = (sig * 31 + Math.round(a * 500) + 17) | 0; } }
    { const t = g.guide && g.guide.heading; if (t && Math.hypot(t[0] - P.x, t[1] - P.n) > 2) { const a = Math.atan2(t[0] - P.x, t[1] - P.n); F.push({ a, c: '#00a08c', t: '•' }); sig = (sig * 31 + Math.round(a * 500) + 3) | 0; } }
    // drawn afresh only now and then. in between, the strip simply slides along, which costs a phone next to nothing
    const slide = this.at === undefined ? 99 : wrap(this.at - yaw) * (this.w / 2 / (82 * DEG)); this.since = (this.since || 0) + dt; if (Math.abs(slide) > 13 || (sig !== this.old && this.since > 0.14)) { this.old = sig; this.at = yaw; this.since = 0; this.draw(yaw, F); if (this.moved) { this.moved = 0; this.el.style.transform = ''; } } else if (Math.abs(slide - (this.moved || 0)) > 0.15) { this.moved = slide; this.el.style.transform = `translate3d(${slide.toFixed(2)}px,0,0)`; }
  }
  draw(yaw, F) {
    const k = this.k, w = this.w, h = this.h, mid = w / 2, half = 82 * DEG, px = mid / half, at = (a) => mid + wrap(a - yaw) * px, top = 15, low = h - 12.5; k.setTransform(this.r, 0, 0, this.r, 0, 0); k.clearRect(0, 0, w, h); k.textAlign = 'center'; k.textBaseline = 'middle';
    // ticks every 15 degrees, letters every 45
    k.fillStyle = '#ffffff80'; for (let d = 0; d < 360; d += 15) { if (d % 45 === 0) continue; const x = at(d * DEG); if (x > 0 && x < w) k.fillRect(x - 0.75, top - 4, 1.5, 8); }
    for (const [t, d] of NAMES) { const x = at(d * DEG); if (x < -10 || x > w + 10) continue; k.font = `700 ${t.length > 1 ? 15 : 18}px ${FACE}`; k.fillStyle = t === 'N' ? '#ffb37a' : '#fff'; k.fillText(t, x, top + 1); }
    // pistes: a name where there is room for one, otherwise a disc like the ones on the marker posts
    const used = [], clash = (a, b, slack = 0) => used.some(([c, d]) => a < d - slack && b > c + slack), pins = F.map((f) => { const o = wrap(f.a - yaw), out = Math.abs(o) > half - 16 / px; return { ...f, o, out }; }); let L = 0, R = 0;
    for (const f of pins) { f.x = f.out ? (f.o < 0 ? 16 + 22 * L++ : w - 16 - 22 * R++) : mid + f.o * px; used.push([f.x - 13, f.x + 13]); }
    const T = this.do && { x: at(this.do.a), kind: this.do.kind }; if (T && T.x > 10 && T.x < w - 10 && !clash(T.x - 9, T.x + 9)) used.push([T.x - 10, T.x + 10]); else if (T) T.x = -99;
    const seen = this.marks.map((m) => ({ m, x: at(m.a) })).filter((q) => q.x > 4 && q.x < w - 4), ahead = seen.reduce((b, q) => (Math.abs(q.x - mid) < Math.min(b ? Math.abs(b.x - mid) : 1e9, 15 * DEG * px) ? q : b), null); if (ahead) { seen.splice(seen.indexOf(ahead), 1); seen.unshift(ahead); }
    const discs = []; for (const q of seen) { const m = q.m, t = q === ahead && !m.on ? m.name + '  ' + far(m.d) : m.name, tw = this.size(t, 14) + (m.on ? 11 : 0), W = tw + 14, x0 = q.x - W / 2, x1 = q.x + W / 2; if (x0 < 2 || x1 > w - 2 || clash(x0 - 3, x1 + 3, m.pill ? 3 : 0)) { m.pill = false; discs.push(q); continue; } m.pill = true; used.push([x0, x1]); k.beginPath(); k.arc(x0 + 9, low, 9, Math.PI / 2, Math.PI * 1.5); k.arc(x1 - 9, low, 9, -Math.PI / 2, Math.PI / 2); k.closePath(); k.fillStyle = m.c; k.fill(); k.lineWidth = 1.25; k.strokeStyle = '#ffffffd9'; k.stroke(); k.fillStyle = '#fff'; k.font = `700 14px ${FACE}`; k.fillText(t, q.x - (m.on ? 5.5 : 0), low + 0.5); if (m.on) { const e = x1 - 12; k.beginPath(); k.moveTo(e - 4, low - 2.5); k.lineTo(e + 4, low - 2.5); k.lineTo(e, low + 3.5); k.closePath(); k.fill(); } }
    for (const { m, x } of discs) { if (clash(x - 5, x + 5)) continue; used.push([x - 5, x + 5]); k.beginPath(); k.arc(x, low, 5, 0, 7); k.fillStyle = m.c; k.fill(); k.lineWidth = 1.25; k.strokeStyle = '#ffffffd9'; k.stroke(); }
    if (T && T.x > 0) { k.beginPath(); k.arc(T.x, low, 9, 0, 7); k.fillStyle = '#ffc21a'; k.fill(); k.lineWidth = 1.25; k.strokeStyle = '#17181c'; k.stroke(); glyph(k, T.kind, T.x, low, 8.4); }
    // soft ends
    k.globalCompositeOperation = 'destination-in'; const s = k.createLinearGradient(0, 0, w, 0); s.addColorStop(0, '#0000'); s.addColorStop(0.07, '#000'); s.addColorStop(0.93, '#000'); s.addColorStop(1, '#0000'); k.fillStyle = s; k.fillRect(0, 0, w, h); k.globalCompositeOperation = 'source-over';
    // friends: a pointer in their own colour with their initial, held at the end of the strip when they are behind you
    for (const f of pins) { k.save(); k.translate(f.x, low); const turn = f.out ? (f.o < 0 ? -Math.PI / 2 : Math.PI / 2) : 0; k.beginPath(); k.arc(0, 0, 9, turn - Math.PI / 2 + 0.62, turn - Math.PI / 2 - 0.62 + Math.PI * 2); k.lineTo(Math.sin(turn) * 13.5, -Math.cos(turn) * 13.5); k.closePath(); k.fillStyle = f.c; k.fill(); k.lineWidth = 1.5; k.strokeStyle = '#fff'; k.lineJoin = 'round'; k.stroke(); k.fillStyle = '#fff'; k.font = `700 14px ${FACE}`; k.fillText(f.t, 0, 0.8); k.restore(); }
  }
}
