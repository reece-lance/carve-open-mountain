/* men.js: snowmen. Children have been building them beside the pistes and outside the houses, on their own or a family in a row.
   Ski into one and it bursts. Somebody always builds it again. */
import * as THREE from 'three'; import { Save } from './save.js'; import { Purse } from './purse.js';
const G = window.G, { hash2, clamp } = G, A = G.Audio, R = Math.random, MOST = 72, SEE = 330, SNOW = '#f3f7fd', TIDY = 10, PAY = 100, BACK = 200;
const LOOKS = [
  { scarf: '#d3202f', hat(s) { s.cyl(0.32, 0.33, 0.035, 14, '#20242c', 0, 0, 0); s.cyl(0.2, 0.215, 0.33, 14, '#20242c', 0, 0.17, 0); s.cyl(0.219, 0.219, 0.07, 14, '#b3202d', 0, 0.055, 0); s.cyl(0.19, 0.2, 0.05, 12, SNOW, 0, 0.35, 0); } },
  { scarf: '#1c62d1', hat(s) { s.ball(0.285, '#f0a020', 0, -0.02, 0.01, 1, 0.86, 1, 12); s.cyl(0.293, 0.293, 0.085, 14, '#fff3dc', 0, -0.03, 0); s.ball(0.095, '#fff3dc', 0, 0.27, 0, 1, 1, 1, 8); } },
  { scarf: '#f0a020', hat(s) { s.ball(0.305, '#2a9d6f', 0, -0.01, 0.015, 1, 0.92, 1.04, 13); s.box(0.36, 0.13, 0.07, '#17181c', 0, -0.06, -0.265); s.box(0.32, 0.09, 0.03, '#ff9d3c', 0, -0.06, -0.3); s.cyl(0.309, 0.309, 0.05, 14, '#17181c', 0, -0.06, 0.01); } },
  { scarf: '#7a3fc0', hat(s) { s.cyl(0.25, 0.19, 0.27, 12, '#c9402f', 0.02, 0.1, 0.02, 0.12, 0, -0.1); s.cyl(0.262, 0.262, 0.035, 12, '#e8e2d4', 0.03, 0.23, 0.03, 0.12, 0, -0.1); } },
];
export class Men {
  constructor(game) {
    this.g = game; this.all = []; this.close = []; this.t = 0; this.now = 0; this.bits = []; this.seed = this.sow(); this.mat = game.town.lit; this.look = LOOKS.map((L) => this.make(L)); const c = new THREE.IcosahedronGeometry(1, 1), p = c.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + Math.sin(p.getX(i) * 5.1 + p.getY(i) * 7.3 + p.getZ(i) * 6.1) * 0.17; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } c.computeVertexNormals();
    this.lumps = new THREE.InstancedMesh(c, G.dress(new THREE.MeshLambertMaterial({ color: '#f3f7fd' }), { key: 'ball', fLight: '' }), 64); this.lumps.frustumCulled = false; this.lumps.count = 0; this.lumps.visible = false; this.lumps.castShadow = true; game.scene.add(this.lumps); this.m4 = new THREE.Matrix4(); this.sc = new THREE.Vector3(); this.e = new THREE.Euler();
  }
  // looking along -z, a metre and three quarters tall
  make(L) {
    const s = new G.Shape().neat(), hat = new G.Shape().neat(), D = '#1b1d22', W = '#5a3b26'; L.hat(hat);
    s.ball(0.62, SNOW, 0, -0.03, 0, 1.2, 0.2, 1.2, 16); s.ball(0.5, SNOW, 0, 0.4, 0, 1, 0.9, 1, 16); s.ball(0.375, SNOW, 0, 1.0, 0, 1, 0.92, 1, 14); s.ball(0.27, SNOW, 0, 1.47, 0, 1, 1, 1, 14);
    s.cyl(0.255, 0.285, 0.12, 14, L.scarf, 0, 1.265, 0); s.box(0.13, 0.4, 0.05, L.scarf, 0.15, 1.05, -0.345, 0.1, -0.35, 0.1); s.box(0.135, 0.05, 0.055, SNOW, 0.17, 0.875, -0.365, 0.1, -0.35, 0.1);
    s.add(new THREE.ConeGeometry(0.045, 0.3, 8), '#f07f1a', G.M4(0, 1.46, -0.38, -Math.PI / 2, 0, 0)); for (const e of [-1, 1]) { s.ball(0.034, D, e * 0.098, 1.545, -0.236, 1, 1.1, 0.7, 7); s.rod(e * 0.32, 1.06, -0.02, e * 0.78, 1.3, -0.14, 0.019, W, 5); s.rod(e * 0.63, 1.225, -0.1, e * 0.7, 1.42, -0.12, 0.012, W, 4); s.rod(e * 0.68, 1.25, -0.11, e * 0.86, 1.22, -0.2, 0.012, W, 4); }
    for (let i = -2; i <= 2; i++) s.ball(0.02, D, i * 0.05, 1.372 + i * i * 0.0095, -0.243 + i * i * 0.004, 1, 1, 0.7, 5); for (const [y, z] of [[1.13, -0.352], [0.99, -0.374], [0.84, -0.342]]) s.ball(0.032, D, 0, y, z, 1, 1, 0.7, 6);
    const full = new G.Shape().neat(); full.merge(s, new THREE.Matrix4()); full.merge(hat, G.M4(0.015, 1.68, 0.02, 0.05, 0, -0.07)); return { full: full.geo(), hat: hat.geo() };
  }
  // where they stand: at the edge of a piste, looking up it. worked out one at a time, while you ski
  *sow() {
    const M = this.g.M, L = M.runs.filter((r) => !r.shut && r.p.length > 5 && r.len > 420), out = []; let k = 0;
    for (let turn = 0; turn < 3; turn++) for (const r of L) {
      const h = (i) => hash2(r.p[0][0] | 0, r.p[0][1] | 0, 700 + turn * 20 + i); if (h(0) < 0.3) continue; if (out.length >= MOST) return; const at = 1 + ((h(1) * (r.p.length - 4)) | 0), a = r.p[at], b = r.p[at + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / d, un = (b[1] - a[1]) / d, side = h(2) < 0.5 ? -1 : 1, many = h(3) < 0.36 ? 3 : 1; let o = 3, x, n; k++; for (; o < 46; o += 1) { x = a[0] + un * side * o; n = a[1] - ux * side * o; if (M.sd(x, n) > 2.4) break; } yield; if (o >= 46 || out.some((q) => Math.hypot(q[0] - x, q[1] - n) < 170)) continue; const got = [];
      for (let i = 0; i < many; i++) { const X = x + ux * i * 4.6 + un * side * (h(4 + i) - 0.3) * 1.1, N = n + un * i * 4.6 - ux * side * (h(4 + i) - 0.3) * 1.1, [gx, gn] = M.slope(X, N, 1); if (Math.hypot(gx, gn) < 0.5 && M.sd(X, N) < 9 && this.g.props.free(X, N, 0.55)) got.push([X, N, many > 1 ? [1.18, 0.98, 0.7][i] : 0.92 + h(8) * 0.3, (h(10 + i) * LOOKS.length) | 0]); yield; }
      if (many > 1 && got.length < 2) continue; for (const [X, N, z, c] of got) this.plant(X, N, Math.atan2(-ux, -un) + (h(14) - 0.5) * 0.5, z, c); if (got.length) out.push([x, n]);
    }
  }
  plant(x, n, yaw, size = 1, look = 0) { this.all.push({ x, n, y: this.g.M.h(x, n) - 0.04, yaw, size, look, gone: 0, m: null }); }
  nearest(s) { let b = null, d = 1e9; for (const o of this.all) if (!o.gone) { const q = Math.hypot(o.x - s.x, o.n - s.n); if (q < d) { d = q; b = o; } } return b; }
  get count() { return Save.d.seen.men || 0; }
  hit(o, x, y, n, r = 0.62) { return !o.gone && Math.hypot(o.x - x, o.n - n) < r * o.size + 0.28 && y < o.y + 1.8 * o.size && y > o.y - 1.5; }
  step() { const g = this.g, s = g.me.s; if (g.me.ride || g.me.caught) return; for (const o of this.close) if (this.hit(o, s.x, s.y, s.n) && Math.hypot(s.vx, s.vn) > 1.2) { this.smash(o, s.vx, s.vn, true); s.vx *= 0.95; s.vn *= 0.95; } }
  // a snowball from anybody
  ball(b) { for (const o of this.close) if (!o.gone && Math.hypot(o.x - b.x, o.n - b.n) < 0.5 * o.size && b.y > o.y && b.y < o.y + 1.85 * o.size) { this.smash(o, b.vx * 0.3, b.vn * 0.3, !!b.mine); return true; } return false; }
  smash(o, vx, vn, mine) {
    const g = this.g, v = Math.hypot(vx, vn), z = o.size, near = clamp(1 - Math.hypot(o.x - g.me.s.x, o.n - g.me.s.n) / 70, 0, 1); o.gone = this.now + 0.001; if (o.m) o.m.visible = false;
    for (let i = 0; i < 15; i++) { const h = 0.15 + R() * 1.5, a = R() * 6.28, r = R() * 0.3; this.throw({ r: (0.05 + R() * R() * 0.2) * z, x: o.x + Math.sin(a) * r, n: o.n + Math.cos(a) * r, y: o.y + h * z, vx: vx * (0.35 + R() * 0.55) + (R() - 0.5) * 4, vn: vn * (0.35 + R() * 0.55) + (R() - 0.5) * 4, vy: 1 + R() * (2.4 + v * 0.13), w: (R() - 0.5) * 16 }); }
    const hat = new THREE.Mesh(this.look[o.look].hat, this.mat); hat.castShadow = true; hat.scale.setScalar(z); g.scene.add(hat); this.throw({ hat, r: 0.12, x: o.x, n: o.n, y: o.y + 1.7 * z, vx: vx * 0.55 + (R() - 0.5) * 2, vn: vn * 0.55 + (R() - 0.5) * 2, vy: 4.5 + R() * 2 + v * 0.06, w: 5 + R() * 6 });
    for (let i = 0; i < 46; i++) g.spray.emit(o.x + (R() - 0.5) * 0.7, o.y + R() * 1.7 * z, -o.n + (R() - 0.5) * 0.7, vx * (0.2 + R() * 0.5) + (R() - 0.5) * 4.5, R() * 3.4, -vn * (0.2 + R() * 0.5) + (R() - 0.5) * 4.5, 0.05 + R() * 0.16, 0.45 + R() * 0.7);
    if (near > 0) { A.fx('land', 3 + near * 6); if (mine) A.thud(0.55); } if (!mine) return; g.cam.shake = Math.max(g.cam.shake || 0, 0.16 + Math.min(0.2, v * 0.008)); if (navigator.vibrate) try { navigator.vibrate(30); } catch (e) {} const n = (Save.d.seen.men = this.count + 1); g.skills.add('Snowman', 55 + Math.min(v, 30) * 3, 0.6, 'snowman'); g.today.hit('men'); if (n === 1) g.say('Snowman down', 'Somebody will build it again'); else if (n % TIDY === 0) { Purse.earn(PAY); A.fx('coin'); g.say(`${n} snowmen`, `+${PAY}`); } Save.save();
  }
  throw(b) { b.t = 0; b.a = R() * 6; this.bits.push(b); while (this.bits.length > 60) this.drop(0); }
  drop(i) { const b = this.bits[i]; if (b.hat) this.g.scene.remove(b.hat); this.bits.splice(i, 1); }
  update(dt) {
    const g = this.g, M = g.M, s = g.me.view; this.now += dt; if (this.seed && !G.heavy && this.seed.next().done) this.seed = null;
    if ((this.t -= dt) < 0) {
      this.t = 0.25; this.close.length = 0; for (const o of this.all) { const d = Math.hypot(o.x - s.x, o.n - s.n); if (o.gone && this.now - o.gone > BACK && d > 260) o.gone = 0; if (d < 90) this.close.push(o); const on = d < SEE && !o.gone; if (on && !o.m) { const m = (o.m = new THREE.Mesh(this.look[o.look].full, this.mat)); m.position.set(o.x, o.y, -o.n); m.rotation.y = -o.yaw; m.scale.setScalar(o.size); m.castShadow = m.receiveShadow = true; m.updateMatrix(); m.matrixAutoUpdate = false; g.scene.add(m); } else if (!on && o.m) { g.scene.remove(o.m); o.m = null; } }
    }
    for (const m of g.friends.mates) if (m.v && !(m.gone > 2) && !m.lift) for (const o of this.close) if (this.hit(o, m.v.x, m.v.y, m.v.n)) this.smash(o, m.v.vx || 0, m.v.vn || 0, false);
    let c = 0; for (let i = this.bits.length - 1; i >= 0; i--) { const b = this.bits[i], life = b.hat ? 9 : 3.4; b.t += dt; if (b.t > life) { this.drop(i); continue; } if (!b.rest) { b.vy -= 9.81 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.n += b.vn * dt; b.a += b.w * dt; const y = M.h(b.x, b.n) + b.r * 0.6; if (b.y < y) { b.y = y; b.vy = b.vy < -2.2 ? -b.vy * 0.24 : 0; b.vx *= 0.55; b.vn *= 0.55; b.w *= 0.4; if (b.vy === 0 && Math.hypot(b.vx, b.vn) < 0.3) b.rest = true; } } const k = Math.max(0.001, clamp((life - b.t) * 1.6, 0, 1)); if (b.hat) { b.hat.position.set(b.x, b.y, -b.n); b.hat.rotation.set(b.a, b.a * 0.4, b.a * 0.7); b.hat.scale.setScalar(k); } else if (c < 64) { this.sc.setScalar(b.r * k); this.m4.makeRotationFromEuler(this.e.set(b.a, b.a * 0.7, 0)).scale(this.sc).setPosition(b.x, b.y, -b.n); this.lumps.setMatrixAt(c++, this.m4); } }
    if (c || this.lumps.visible) { this.lumps.count = c; this.lumps.visible = c > 0; this.lumps.instanceMatrix.needsUpdate = true; }
  }
}
