/* walkers.js: people on foot in the villages, between one street lamp and the next. Some are carrying their skis. They get out of your way. */
import * as THREE from 'three'; import { figure } from './lifts.js';
import { HERE } from './place.js';
const G = window.G, { clamp, damp, wrap, hash2 } = G, { M4 } = G, U = G.U, TOWNS = HERE.towns, MANY = 9, NEAR = 170, PER = 4;
const WALK = { key: 'walk', vHead: 'attribute vec2 gait;', vMid: `{ float h_ = transformed.y, s_ = transformed.x > 0. ? 1. : -1., p_ = gait.x, k_ = gait.y, sw_ = sin(p_) * s_, leg_ = smoothstep(.98, .2, h_), arm_ = smoothstep(.17, .27, abs(transformed.x)) * smoothstep(.62, .8, h_) * smoothstep(1.42, 1.2, h_);
 transformed.z += k_ * (sw_ * .33 * leg_ - sw_ * .17 * arm_ * step(h_, 1.3)); transformed.y += k_ * (max(0., cos(p_) * s_) * .1 * smoothstep(.55, .0, h_) + abs(cos(p_)) * .025); transformed.x += k_ * sin(p_) * .018 * smoothstep(.4, 1.4, h_); }` };
export class Walkers {
  constructor(game) {
    this.g = game; this.t = 0; this.kinds = []; this.list = []; this.town = null; const M = game.M; this.towns = TOWNS.map((n) => M.info.places.find((q) => q[0] === n)).filter(Boolean).map((p) => ({ name: p[0], x: p[1], n: p[2], ways: null })); const q = new THREE.BufferGeometry(); for (const [k, n] of [['position', 3], ['normal', 3], ['rest', 3], ['uv', 2]]) q.setAttribute(k, new THREE.BufferAttribute(new Float32Array(9), n)); q.setAttribute('gait', new THREE.InstancedBufferAttribute(new Float32Array(2), 2)); const m = new THREE.InstancedMesh(q, G.clothFor('lumber', WALK), 1); m.count = 0; m.visible = false; m.castShadow = true; m.frustumCulled = false; game.scene.add(m);
  }
  // straight, clear, fairly level paths between lamps that stand near each other
  ways(T) {
    if (T.ways) return T.ways; const M = this.g.M, L = this.g.lamps.all.filter((l) => l.T.kind === 2 && Math.hypot(l.x - T.x, l.n - T.n) < 330), out = []; const ok = (x, n) => { if (!this.g.dogs.clear(x, n) || M.sd(x, n) < 1.5) return false; return Math.hypot(...M.slope(x, n, 1.5)) < 0.42; };
    for (let i = 0; i < L.length && out.length < 26; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j], d = Math.hypot(a.x - b.x, a.n - b.n); if (d < 13 || d > 48) continue; const ux = (b.x - a.x) / d, un = (b.n - a.n) / d; for (const o of [1.3, -1.3, 2.6, -2.6]) { let good = true; for (let s = 0; s <= d && good; s += 1.2) good = ok(a.x + ux * s + un * o, a.n + un * s - ux * o); if (!good) continue; out.push({ x: a.x + un * o, n: a.n - ux * o, ux, un, d }); break; } }
    out.sort((p, q) => hash2(p.x | 0, p.n | 0, 4) - hash2(q.x | 0, q.n | 0, 4)); return (T.ways = out.slice(0, 14));
  }
  // four sorts of people, the second and fourth with their skis over a shoulder
  bake() {
    const i = this.kinds.length; if (i >= 8) return false; /* each sort twice: to be seen from close to, and from further off */ const g = this.g, K = ['lumber', 'nordic', 'retro', 'pine'].filter((k) => G.KITS[k]), id = K[i % K.length] || 'pepper', skis = []; if (i % 2) for (const k of [-0.05, 0.05]) { skis.push([new THREE.BoxGeometry(0.08, 1.75, 0.025).applyMatrix4(M4(0.2 + k, 1.62, 0.28, 1.12, 0, 0.06)), k < 0 ? 'SKI' : 'SKIX'], [new THREE.BoxGeometry(0.07, 0.3, 0.07).applyMatrix4(M4(0.2 + k, 1.63, 0.33, 1.12, 0, 0.06)), 'ZIP']); } const geo = figure(g.scene, id, 0, { bare: true, bend: 0.01, carry: skis, less: i > 3 ? 3 : 1 });
    const m = new THREE.InstancedMesh(geo, G.clothFor(id, WALK), PER); m.gait = new THREE.InstancedBufferAttribute(new Float32Array(PER * 2), 2); m.gait.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('gait', m.gait); m.frustumCulled = false; m.count = 0; m.castShadow = true; g.scene.add(m); this.kinds.push(m); return true;
  }
  fill(T) { this.town = T; const W = this.ways(T); this.list = W.slice(0, Math.min(MANY, W.length)).map((w, i) => ({ w, s: hash2(i, w.x | 0, 7) * w.d, dir: i % 2 ? 1 : -1, v: 0, want: 1.05 + hash2(i, 3, w.n | 0) * 0.45, stop: 0, ph: i, side: 0, yaw: null, k: i % 4 })); }
  update(dt, play) {
    const g = this.g, c = g.camera.position, M = g.M; if ((this.t -= dt) < 0) { this.t = 0.5; let b = null, d = 460; for (const T of this.towns) { const q = Math.hypot(T.x - c.x, T.n + c.z); if (q < d) { d = q; b = T; } } if (b !== this.town) { if (b) this.fill(b); else { this.town = null; this.list = []; } } if (this.town) this.bake(); }
    if (!this.list.length) { for (const m of this.kinds) m.visible = false; return; } const n = [0, 0, 0, 0, 0, 0, 0, 0], m4 = this.m4 || (this.m4 = new THREE.Matrix4()), s = g.me.s, fast = Math.hypot(s.vx, s.vn), night = g.sky.hour > 22.5 || g.sky.hour < 6.5; let near = 1e9;
    this.list.forEach((a, i) => {
      if (night && i % 4) return; const w = a.w; if (a.stop > 0) a.stop -= dt; const x0 = w.x + w.ux * a.s + w.un * a.side, n0 = w.n + w.un * a.s - w.ux * a.side, dx = x0 - s.x, dn = n0 - s.n, d = Math.hypot(dx, dn); near = Math.min(near, Math.hypot(x0 - c.x, n0 + c.z)); if (near > NEAR + 60 && d > NEAR) return;
      // somebody on skis is coming this way: stop, and step back out of it
      let to = 0; if (play && fast > 2.5 && d < 5 + fast && (s.vx * dx + s.vn * dn) / (fast * (d || 1)) > 0.8) { const rx = s.vn / fast, rn = -s.vx / fast, off = (dx * rx + dn * rn) || 0.01, out = Math.sign(off), across = rx * w.un - rn * w.ux, along = rx * w.ux + rn * w.un; if (Math.abs(off) < 2.2) { a.stop = Math.max(a.stop, 0.7); if (Math.abs(across) > Math.abs(along)) to = out * Math.sign(across) * 1.7; else { const q = clamp(a.s + out * Math.sign(along) * dt * 2.8, 0, w.d); a.ph += Math.abs(q - a.s) * 4.6; a.s = q; } } } if (to && !g.dogs.clear(w.x + w.ux * a.s + w.un * to, w.n + w.un * a.s - w.ux * to)) to = -to; a.side = damp(a.side, to || (a.stop > 0 ? a.side : 0), to ? 5 : 1.5, dt);
      a.v = damp(a.v, a.stop > 0 ? 0 : a.want, 4, dt); a.s += a.dir * a.v * dt; if (a.s > w.d || a.s < 0) { a.s = clamp(a.s, 0, w.d); a.dir = -a.dir; a.stop = 2 + Math.random() * 7; } const x = w.x + w.ux * a.s + w.un * a.side, q = w.n + w.un * a.s - w.ux * a.side, face = a.stop > 0 && d < 14 && play ? Math.atan2(s.x - x, s.n - q) : Math.atan2(w.ux * a.dir, w.un * a.dir); a.yaw = a.yaw === null ? face : a.yaw + wrap(face - a.yaw) * Math.min(1, dt * 4); a.ph += a.v * dt * 4.6;
      const kk = this.kinds[a.k + 4] && Math.hypot(x - c.x, q + c.z) > 27 ? a.k + 4 : a.k, K = this.kinds[kk], j = n[kk]; if (!K || j >= PER) return; n[kk]++; m4.makeRotationY(-a.yaw).setPosition(x, M.h(x, q) - 0.03, -q); K.setMatrixAt(j, m4); K.gait.setXY(j, a.ph, clamp(a.v / 1.1, 0, 1)); });
    this.kinds.forEach((K, k) => { K.count = n[k]; K.visible = n[k] > 0; K.castShadow = near < 80 && (k < 4 || near > 20); if (n[k]) { K.instanceMatrix.needsUpdate = true; K.gait.needsUpdate = true; } });
  }
}
