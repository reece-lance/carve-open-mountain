/* stunts.js: things to have a go at on the way down. Speed traps, big jumps built out of snow, and carving stretches. Each gives one
   to three stars, pays the first time you earn each star, and remembers your best. */
import * as THREE from 'three'; import { Save } from './save.js'; import { Purse } from './purse.js'; import { Net } from './net.js'; import { SPOTS } from './spots.js'; import { Kicks } from './kicks.js';
const G = window.G, { clamp } = G, { Shape, M4 } = G, A = G.Audio, $ = (i) => document.getElementById(i), YEL = '#ffc21a', INK = '#17181c', FACE = '"Barlow Condensed","Arial Narrow",sans-serif';
const PAY = [100, 200, 400], KIND = { speed: { name: 'Speed trap', unit: 'km/h' }, jump: { name: 'Big jump', unit: 'm' }, carve: { name: 'Carve zone', unit: 'points' } }, SEE = 950;
export const SHAPES = SPOTS.filter((q) => q[0] === 'jump').map(([, , [x, n, ux, un]]) => ({ x, n, ux, un, H: 2.8, R: 14, T: 1.4, E: 4.5, w: 3.4 }));
export const kickers = () => new Kicks(SHAPES);

// the little pictures, drawn the same on the banners, the map and the compass. r is the radius of the disc they sit in
export function glyph(k, kind, x, y, r, col = INK) {
  k.save(); k.translate(x, y); k.scale(r / 10, r / 10); k.strokeStyle = k.fillStyle = col; k.lineWidth = 2; k.lineCap = k.lineJoin = 'round'; k.beginPath();
  if (kind === 'speed') { k.arc(0, 1.6, 5.6, Math.PI * 0.95, Math.PI * 2.05); k.stroke(); k.beginPath(); k.moveTo(-0.4, 2); k.lineTo(3, -1.9); k.stroke(); k.beginPath(); k.arc(-0.4, 2, 1.3, 0, 7); k.fill(); }
  else if (kind === 'jump') { k.moveTo(-6.4, 4.4); k.lineTo(1, 4.4); k.lineTo(1, -0.4); k.closePath(); k.fill(); k.beginPath(); k.arc(3.4, 3.4, 5.4, -Math.PI * 0.82, -Math.PI * 0.16); k.stroke(); k.beginPath(); k.moveTo(8.6, -1.4); k.lineTo(8.3, 1.5); k.lineTo(5.6, 0.7); k.closePath(); k.fill(); }
  else { k.moveTo(1.5, -6.2); k.bezierCurveTo(-7.5, -3.4, 7.5, -0.4, -1.6, 5.8); k.stroke(); k.beginPath(); k.moveTo(5.4, -4.6); k.bezierCurveTo(-1.8, -1.6, 9.2, 0.6, 2.4, 5.8); k.stroke(); }
  k.restore();
}
export function star(k, x, y, r) { k.beginPath(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, q = i % 2 ? r * 0.45 : r; k.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } k.closePath(); }

export class Stunts {
  constructor(game, scene, mat, snow) {
    this.g = game; const M = (this.M = game.M), R = game.races; this.scene = scene; this.all = []; this.t = 0; this.close = []; this.dye = null; let j = 0; const D = Save.d; D.stunt = D.stunt || {};
    for (const [kind, name, at, goals] of SPOTS) {
      const q = { kind, name, goals, key: kind + '/' + name, title: KIND[kind].name, unit: KIND[kind].unit }; if (kind === 'jump') { const k = (q.k = SHAPES[j++]); q.x = k.x; q.n = k.n; q.yaw = Math.atan2(k.ux, k.un); } else { const r = M.runs.find((o) => o.id === (kind === 'speed' ? at[4] : at[2])); if (!r) continue; q.run = r; q.s = kind === 'speed' ? at[5] : at[3]; const a = kind === 'speed' ? at : at[0]; q.x = a[0]; q.n = a[1]; q.yaw = a[2]; q.w = a[3]; if (kind === 'carve') q.b = { x: at[1][0], n: at[1][1], yaw: at[1][2], w: at[1][3] }; }
      this.all.push(q); const s = new Shape(); q.signs = [];
      if (kind === 'jump') this.jump(q, s); else { this.arch(q, q, s, R, 0); if (kind === 'carve') { q.b.end = true; this.arch(q, q.b, s, R, 1); } }
      const m = (q.mesh = new THREE.Mesh(s.geo(), mat)); m.castShadow = true; m.matrixAutoUpdate = false; m.visible = false; m.geometry.computeBoundingSphere(); scene.add(m); if (q.k) this.snow(q, snow);
    }
  }
  arch(q, a, s, R, end) { // two posts and a beam across the piste, with a panel in the middle that says what it is
    const w = a.w, A = R.span(a, w, 1), m = new THREE.Matrix4().makeRotationY(-a.yaw).setPosition(a.x, A.y, -a.n), add = (W, H, D, col, x, y, z) => s.add(new THREE.BoxGeometry(W, H, D), col, m.clone().multiply(M4(x, y, z)));
    for (const f of A.feet) { const d = f.y - A.y, lo = d - 1; this.M.solid.push({ x: f.x, n: f.n, r: 0.34, y: f.y - 1, top: f.y + 1.1, tree: true }); this.M.solid.push({ x: f.x, n: f.n, r: 0.2, y: f.y - 1, top: A.y + 6, tree: true }); add(0.3, 6 - lo, 0.3, '#2b2e36', f.k * w, (6 + lo) / 2, 0); add(0.62, 1.7, 0.62, YEL, f.k * w, d + 0.35, 0); add(0.64, 0.3, 0.64, INK, f.k * w, d + 0.55, 0); }
    add(w * 2, 0.16, 0.16, '#2b2e36', 0, 5.95, 0); add(w * 2, 0.16, 0.16, '#2b2e36', 0, 4.95, 0); for (let i = -Math.floor(w); i < Math.floor(w); i++) if (Math.abs(i + 0.5) > 4.9) s.rod(...this.on(m, i, 4.95), ...this.on(m, i + 1, 5.95), 0.045, '#2b2e36', 5); add(9.8, 1.9, 0.14, YEL, 0, 5.4, 0);
    q.signs.push({ m: m.clone(), y: 5.4, z: 0.08, w: 9.6, h: 1.8, end });
  }
  on(m, x, y) { const v = new THREE.Vector3(x, y, 0).applyMatrix4(m); return [v.x, v.y, v.z]; }
  jump(q, s) { // flags either side, wands up the run-in, and boards where each star starts
    const k = q.k, M = this.M, at = (a, o) => [k.x + k.ux * a + k.un * o, k.n + k.un * a - k.ux * o]; q.at = at; q.lip = k.R + 0.6; q.off = 0;
    for (const o of [-1, 1]) for (const a of [-34, -26, -18, -10]) { const [x, n] = at(a, o * 4.6), y = M.h(x, n); s.rod(x, y - 0.3, -n, x, y + 1.25, -n, 0.025, YEL, 5); s.rod(x, y + 1, -n, x, y + 1.25, -n, 0.032, INK, 5); }
    for (const o of [-1, 1]) { const [x, n] = at(-1, o * 6.4), y = M.h(x, n), f = new THREE.Shape(); f.moveTo(0, 1.1); f.lineTo(0, 4.7); f.quadraticCurveTo(0.12, 5.25, 0.5, 5.1); f.quadraticCurveTo(1.05, 4.6, 0.92, 3.4); f.quadraticCurveTo(0.8, 2.1, 0.62, 1.25); f.closePath(); s.rod(x, y - 0.6, -n, x, y + 4.8, -n, 0.035, '#2b2e36', 6); const m = new THREE.Matrix4().makeRotationY(-q.yaw + (o > 0 ? 0 : Math.PI)).setPosition(x, y, -n); s.add(new THREE.ShapeGeometry(f, 6), (v) => new THREE.Color(v.y - y < 2.1 ? INK : YEL), m); M.solid.push({ x, n, r: 0.12, y: y - 1, top: y + 4.6, tree: true }); }
    const flat = (a, o, y, w, h, extra) => { const [x, n] = at(a, o), g = M.h(x, n), m = new THREE.Matrix4().makeRotationY(-q.yaw).setPosition(x, g, -n); for (const e of w > 2 ? [-w * 0.36, w * 0.36] : [0]) { const [px, pn] = at(a, o + e), pg = M.h(px, pn), t = this.on(m, e, y); s.rod(t[0], pg - 0.6, t[2], t[0], t[1] + h * 0.4, t[2], 0.05, '#2b2e36', 6); M.solid.push({ x: px, n: pn, r: 0.14, y: pg - 1, top: pg + y, tree: true }); } s.add(new THREE.BoxGeometry(w + 0.12, h + 0.12, 0.07), INK, m.clone().multiply(M4(0, y, 0))); q.signs.push({ m, y, z: 0.05, w, h, ...extra }); };
    flat(-12, 8.6, 2.15, 3.6, 1.7, { board: 1 }); q.goals.forEach((d, i) => { const o = [8.4, -8.4, 8.4][i], [x, n] = at(q.lip + d, o); if ([...M.around(x, n)].every((t) => Math.hypot(t.x - x, t.n - n) > t.r + 0.8)) flat(q.lip + d, o, 1.75, 1.5, 1, { mark: i }); });
  }
  snow(q, snow) { // the ramp itself, finer than the ground around it, with dye along its edges
    const k = q.k, M = this.M, W = k.w + 2.6, L = k.L + 0.4, nd = Math.ceil((L + 0.4) / 0.5), no = Math.ceil((W * 2) / 0.45), P = new Float32Array((nd + 1) * (no + 1) * 3), N = new Float32Array(P.length), I = [], e = 0.22;
    for (let i = 0, c = 0; i <= nd; i++) for (let j = 0; j <= no; j++, c += 3) { const a = -0.4 + ((L + 0.4) * i) / nd, o = -W + (2 * W * j) / no, [x, n] = q.at(a, o); P[c] = x; P[c + 1] = M.h(x, n) - (M.kicks.add(x, n) < 0.03 ? 0.09 : 0); P[c + 2] = -n; const gx = (M.h(x + e, n) - M.h(x - e, n)) / (2 * e), gn = (M.h(x, n + e) - M.h(x, n - e)) / (2 * e), l = 1 / Math.hypot(gx, 1, gn); N[c] = -gx * l; N[c + 1] = l; N[c + 2] = gn * l; if (i < nd && j < no) { const v = i * (no + 1) + j; I.push(v, v + 1, v + no + 1, v + 1, v + no + 2, v + no + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(I); g.computeBoundingSphere(); const m = new THREE.Mesh(g, snow); m.receiveShadow = m.castShadow = true; m.matrixAutoUpdate = false; m.visible = false; m.renderOrder = 0.3; this.scene.add(m);
    const line = [], strip = (p, w) => { for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nn = (b[0] - a[0]) / l, V = (v, z) => { const [x, n] = q.at(v[0] + nx * w * z, v[1] + nn * w * z); return [x, M.h(...q.at(v[0], v[1])) + 0.04, -n]; }, c = [V(a, -1), V(a, 1), V(b, 1), V(b, -1)]; for (const z of [0, 1, 2, 0, 2, 3]) line.push(...c[z]); } }, run = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
    for (const a of [k.R - 0.12, k.R + k.T + 0.3]) strip(run(12, (t) => [a, (t * 2 - 1) * k.w]), 0.1); for (const o of [-1, 1]) strip(run(12, (t) => [k.R * t - 0.1, o * k.w]), 0.075);
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(line, 3)); lg.setAttribute('normal', new THREE.Float32BufferAttribute(line.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); lg.computeBoundingSphere(); this.dye = this.dye || G.dress(new THREE.MeshLambertMaterial({ color: '#1f6fe0', transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), { key: 'dye', fNormal: 'normal = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz);', fLight: '' }); const d = new THREE.Mesh(lg, this.dye); d.renderOrder = 1; d.visible = false; d.matrixAutoUpdate = false; this.scene.add(d); q.ramp = [m, d];
  }
  best(q) { return (Save.d.stunt || {})[q.key] || 0; }
  stars(q, v = this.best(q)) { return q.goals.filter((o) => v >= o).length; }
  get total() { let n = 0; for (const q of this.all) n += this.stars(q); return n; }
  say(q, v) { return q.kind === 'jump' ? v.toFixed(1) + ' m' : q.kind === 'speed' ? Math.round(v) + ' km/h' : Math.round(v).toLocaleString('en-GB'); }
  /* ---------- the lettering, painted when you first come near, and again when you win a star ---------- */
  paint(q) {
    const got = this.stars(q); if (q.drawn === got) return; q.drawn = got; for (const b of q.signs) {
      const [W, H] = b.mark !== undefined ? [192, 128] : b.board ? [512, 242] : [1024, 192], t = G.signTexture(W, H, (k) => { k.fillStyle = b.mark !== undefined && got > b.mark ? INK : YEL; k.fillRect(0, 0, W, H); const fg = b.mark !== undefined && got > b.mark ? YEL : INK; k.fillStyle = fg; k.textBaseline = 'middle';
        const row = (x, y, r, n, on) => { for (let i = 0; i < n; i++) { star(k, x + (i - (n - 1) / 2) * r * 2.1, y, r); if (on) k.fill(); else { k.lineWidth = r * 0.2; k.strokeStyle = fg; k.stroke(); } } };
        if (b.mark !== undefined) { k.textAlign = 'center'; k.font = '700 78px ' + FACE; k.fillText(q.goals[b.mark] + ' m', W / 2, 80); row(W / 2, 25, 15, b.mark + 1, got > b.mark); return; }
        if (b.end) { k.textAlign = 'center'; k.font = '700 132px ' + FACE; k.fillText('End of zone', W / 2, H / 2 + 8); return; }
        const s = b.board ? 0.86 : 1, x0 = b.board ? 20 : 26; k.beginPath(); k.arc(x0 + 58 * s, b.board ? 66 : H / 2, 58 * s, 0, 7); k.fill(); glyph(k, q.kind, x0 + 58 * s, b.board ? 66 : H / 2, 56 * s, YEL); k.fillStyle = INK; k.textAlign = 'left'; k.font = `700 ${b.board ? 104 : 98}px ` + FACE; k.fillText(q.title, x0 + 138 * s, b.board ? 72 : H / 2 + 8);
        q.goals.forEach((v, i) => { const x = b.board ? 88 + i * 168 : 640 + i * 146, y = b.board ? 158 : 62; row(x, y, b.board ? 17 : 18, i + 1, got > i); k.fillStyle = INK; k.textAlign = 'center'; k.font = `700 ${b.board ? 60 : 76}px ` + FACE; k.fillText(v + (b.board ? ' m' : ''), x, y + (b.board ? 50 : 72)); }); });
      if (b.mesh) { b.mesh.material.map.dispose(); b.mesh.material.map = t; continue; } const m = (b.mesh = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.h), G.dress(new THREE.MeshLambertMaterial({ map: t }), { key: 'banner', fLight: '' }))); m.matrixAutoUpdate = false; m.matrix.copy(b.m).multiply(M4(0, b.y, b.z)); m.matrixWorldNeedsUpdate = true; this.scene.add(m);
    }
  }
  show(x, n) { for (const q of this.all) { const d = Math.hypot(q.x - x, q.n - n), on = d < SEE; if (on) this.paint(q); if (on !== !!q.on) { q.on = on; q.mesh.visible = on; for (const b of q.signs) if (b.mesh) b.mesh.visible = on; for (const m of q.ramp || []) m.visible = on; } } }
  /* ---------- having a go ---------- */
  // the nearest one still worth going to, below you rather than above
  nearest(s) { let b = null, d = 800; for (const q of this.all) { const l = Math.hypot(q.x - s.x, q.n - s.n), e = l + Math.max(0, this.M.h(q.x, q.n) - s.y) * 5; if (l > 25 && e < d && this.stars(q) < 3) { d = e; b = q; } } return b; }
  drop() { this.fly = this.zone = null; }
  step(dt, x0, n0) { // after every step of the skier. x0, n0: where they were before it
    const g = this.g, s = g.me.s, M = this.M; if ((this.t -= dt) < 0) { this.t = 0.3; this.show(s.x, s.n); this.close = this.all.filter((q) => Math.hypot(q.x - s.x, q.n - s.n) < 330 || (this.zone && this.zone.q === q)); }
    if (g.races.now || g.me.ride || g.me.caught || g.jobs.now) return this.drop(); const v = Math.hypot(s.vx, s.vn), bad = s.down > 0, went = s.air && !this.was; this.was = s.air; if (Math.hypot(s.x - x0, s.n - n0) > 4) return this.drop();
    if (this.fly) { const F = this.fly, d = Math.hypot(s.x - F.x, s.n - F.n); if (bad) { this.fly = null; this.fail(F.q, 'You have to land it'); } else if (!s.air) { this.fly = null; if (d > 4) this.result(F.q, d); } else F.d = d; }
    if (this.zone) { const Z = this.zone, b = Z.q.b; Z.t += dt; if (bad) { this.zone = null; this.fail(Z.q, 'Stay on your feet to the end'); } else { if (!s.air) Z.pts += clamp((Math.abs(s.lean) - 0.35) / 0.5, 0, 1) * (Math.abs(s.slip) < 0.5 ? 1 : 0) * v ** 1.5 * 0.9 * dt; const e = (s.x - b.x) * Math.sin(b.yaw) + (s.n - b.n) * Math.cos(b.yaw); Z.left = -e; if (e >= 0 && Math.hypot(s.x - b.x, s.n - b.n) < b.w + 22) { this.zone = null; this.result(Z.q, Z.pts); } else if (M.sd(s.x, s.n) > 16 || Z.t > 60) { this.zone = null; this.fail(Z.q, Z.t > 60 ? 'Out of time' : 'You left the piste'); } } }
    if (bad) return; for (const q of this.close) {
      if (q.kind === 'jump') { if (!went) continue; const k = q.k, a = (s.x - k.x) * k.ux + (s.n - k.n) * k.un, o = (s.x - k.x) * k.un - (s.n - k.n) * k.ux; if (a > k.R - 9 && a < k.L + 1 && Math.abs(o) < k.w + 1.4 && s.vx * k.ux + s.vn * k.un > 3) this.fly = { q, x: x0, n: n0, d: 0 }; continue; }
      const sx = Math.sin(q.yaw), sn = Math.cos(q.yaw), a0 = (x0 - q.x) * sx + (n0 - q.n) * sn, a1 = (s.x - q.x) * sx + (s.n - q.n) * sn; if (!(a0 < 0 && a1 >= 0) || Math.abs((s.x - q.x) * sn - (s.n - q.n) * sx) > q.w + 0.3) continue; if (q.kind === 'speed') this.result(q, v * 3.6); else { this.zone = { q, pts: 0, t: 0, left: 300 }; A.fx('gate', 1); }
    }
  }
  fail(q, why) { this.res = { q, text: why, bad: true, left: 2.6, stars: 0 }; }
  result(q, v) {
    v = q.kind === 'jump' ? Math.round(v * 10) / 10 : Math.round(v); const D = (Save.d.stunt = Save.d.stunt || {}), old = D[q.key] || 0, was = this.stars(q, old), now = this.stars(q, v); let pay = 0; for (let i = was; i < now; i++) pay += PAY[i]; const best = v > old; if (best && old && !pay && v > old * 1.03) pay = 40;
    if (best) D[q.key] = v; if (pay) Purse.earn(pay); if (best) Save.save(); this.res = { q, text: this.say(q, v), stars: now, pay, best: best && old > 0, left: 3.6 }; if (now > was) { this.paint(q); A.fx('win'); } else A.fx(now ? 'star' : 'gate', now); if (pay) A.fx('coin'); if (now && best) { const f = this.g.friends; if (f && f.on) Net.tell('stunt', { k: q.key, v }, f.ids); }
  }
  // a friend has just done something worth hearing about
  heard(m, d) { const q = this.all.find((o) => o.key === d.k), v = Number(d.v); if (!q || !(v > 0) || v > 9999 || !this.g.on()) return; const mine = this.best(q); this.g.say(`${m.name}: ${this.say(q, v)}`, `${q.title}, ${q.name}` + (mine ? (v > mine ? `. You have ${this.say(q, mine)}` : `. Yours is still better`) : '')); }
  /* ---------- on the screen ---------- */
  draw() {
    if (this.res) { const now = performance.now(); if (!this.res.till) this.res.till = now + this.res.left * 1000; if (now > this.res.till) this.res = null; } const g = this.g, s = g.me.s, e = $('stunt'), set = (i, t) => { const o = $(i); if (o.dataset.t !== t) { o.dataset.t = t; o.textContent = t; } }; let S = null;
    if (this.res) { const R = this.res; S = { mode: R.bad ? 'bad' : 'res', name: R.q.title + ', ' + R.q.name, val: R.text, stars: R.stars, note: R.bad ? '' : R.pay ? '+' + R.pay + (R.best ? '  Your best yet' : '') : R.best ? 'Your best yet' : R.stars < 3 ? `Next star at ${this.say(R.q, R.q.goals[R.stars]).replace('.0', '')}` : 'Best ' + this.say(R.q, this.best(R.q)) }; }
    else if (this.fly) S = this.live(this.fly.q, this.fly.d); else if (this.zone) S = { ...this.live(this.zone.q, this.zone.pts), bar: clamp(1 - this.zone.left / 300, 0, 1) };
    else if (!g.races.now && !g.jobs.now && !g.me.ride && !(s.down > 0)) { let b = null, d = 1e9; for (const q of this.close) { if (q.kind === 'carve') continue; const dx = q.x - s.x, dn = q.n - s.n, a = dx * Math.sin(q.yaw) + dn * Math.cos(q.yaw), o = Math.abs(dx * Math.cos(q.yaw) - dn * Math.sin(q.yaw)); if (a > -3 && a < (q.k ? 90 : 190) && o < (q.k ? 14 : 40) + a * 0.25 && a < d) { d = a; b = q; } } if (b) S = this.live(b, b.kind === 'speed' ? Math.hypot(s.vx, s.vn) * 3.6 : 0); }
    const m = S ? S.mode : ''; if (e.dataset.k !== m) { e.dataset.k = m; e.hidden = !S; document.body.classList.toggle('stunting', !!S); document.body.classList.toggle('starred', m === 'res' || m === 'bad'); if (m === 'res') { e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); } } if (!S) return;
    set('stname', S.name); set('stval', S.val); set('stnote', S.note || ''); $('stnote').className = S.mode === 'res' && this.res.pay ? 'coin' : ''; const st = String(S.stars); if (e.dataset.s !== st) e.dataset.s = st; const b = S.bar === undefined ? '' : S.bar.toFixed(2); if (e.dataset.b !== b) { e.dataset.b = b; $('stbar').style.transform = `scaleX(${b || 0})`; }
  }
  live(q, v) { const n = this.stars(q, v), best = this.stars(q), aim = q.goals[Math.min(2, Math.max(n, best))]; return { mode: 'live', name: q.title, val: q.kind === 'jump' ? (this.fly ? v.toFixed(0) + ' m' : '') : q.kind === 'speed' ? Math.round(v) + ' km/h' : String(Math.round(v)), stars: this.fly || this.zone || q.kind === 'speed' ? n : best, note: n > 2 ? '' : `Star at ${aim}${q.kind === 'jump' ? ' m' : ''}` }; }
  // where to be put down to have a go at it: far enough above to get some speed
  from(q) { if (q.k) { for (const a of [-110, -90, -72]) { const [x, n] = q.at(a, 0); if (this.M.inside(x, n, 100) && !this.M.home(x, n) && [...this.M.around(x, n)].every((t) => Math.hypot(t.x - x, t.n - n) > t.r + 3) && [0.3, 0.6].every((f) => { const [X, N] = q.at(a * f, 0); return [...this.M.around(X, N)].every((t) => Math.hypot(t.x - X, t.n - N) > t.r + 1.5); })) return { x, n, yaw: q.yaw }; } } const c = this.g.people.at(q.run, Math.max(12, q.s - (q.kind === 'speed' ? 420 : 90))); return { x: c.x, n: c.n, yaw: Math.atan2(c.ux, c.un) }; }
  what(q) { const b = this.best(q), l = q.goals; return `Stars at ${l[0]}, ${l[1]} and ${l[2]} ${q.unit}. ` + (b ? `Your best is ${this.say(q, b)}` : 'You haven’t tried this one'); }
}
