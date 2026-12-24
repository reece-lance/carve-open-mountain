/* doll.js: falling over. When somebody crashes, their body stops being posed and becomes a set of joints with weight, held
   together by bones, that falls, hits the snow, slides and comes to rest by itself. Ski bindings let go; a snowboard does not.
   Page coordinates: x east, y up, z south (so z = -n). Each sixtieth of a second is done in three small steps: move, put the
   bones back to their proper lengths, push everything out of the ground, and take the speeds from what actually happened. */
import * as THREE from 'three';
const G = window.G, { clamp } = G, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), g = 9.81 * 1.12;
//             0     1     2    3    4     5    6    7    8    9    10   11   12   13   14   15   16    17   18
const P = { hipL: 0, hipR: 1, shL: 2, shR: 3, head: 4, elL: 5, elR: 6, haL: 7, haR: 8, knL: 9, knR: 10, anL: 11, anR: 12, toL: 13, toR: 14, a0: 15, b0: 16, a1: 17, b1: 18, gL: 19, pL: 20, gR: 21, pR: 22 }, NP = 23;
const MASS = [9, 9, 9, 9, 5, 2.2, 2.2, 1.2, 1.2, 4.5, 4.5, 3, 3, 1, 1, 0.8, 0.8, 0.8, 0.8, 0.14, 0.1, 0.14, 0.1], RAD = [0.16, 0.16, 0.15, 0.15, 0.16, 0.07, 0.07, 0.065, 0.065, 0.08, 0.08, 0.08, 0.08, 0.05, 0.05, 0.03, 0.02, 0.03, 0.02, 0.02, 0.01, 0.02, 0.01];
// [from, to, length, how firmly, 0 exactly / 1 at least / 2 at most]
const BODY = [['hipL', 'hipR', 0.22, 1, 0], ['shL', 'shR', 0.42, 1, 0], ['hipL', 'shL', 0.51, 1, 0], ['hipR', 'shR', 0.51, 1, 0], ['hipL', 'shR', 0.594, 0.35, 0], ['hipR', 'shL', 0.594, 0.35, 0], ['head', 'shL', 0.358, 0.8, 0], ['head', 'shR', 0.358, 0.8, 0], ['head', 'hipL', 0.7, 0.7, 1], ['head', 'hipR', 0.7, 0.7, 1], ['shL', 'elL', 0.3, 1, 0], ['shR', 'elR', 0.3, 1, 0], ['elL', 'haL', 0.29, 1, 0], ['elR', 'haR', 0.29, 1, 0], ['hipL', 'knL', 0.45, 1, 0], ['hipR', 'knR', 0.45, 1, 0], ['knL', 'anL', 0.41, 1, 0], ['knR', 'anR', 0.41, 1, 0], ['anL', 'toL', 0.21, 1, 0], ['anR', 'toR', 0.21, 1, 0],
  ['knL', 'toL', 0.47, 0.7, 1], ['knR', 'toR', 0.47, 0.7, 1], ['knL', 'toL', 0.56, 0.7, 2], ['knR', 'toR', 0.56, 0.7, 2], ['knL', 'knR', 0.18, 0.6, 1], ['anL', 'anR', 0.2, 0.6, 1], ['knL', 'knR', 0.6, 0.6, 2], ['anL', 'anR', 1.05, 0.6, 2], ['hipL', 'anL', 0.34, 0.6, 1], ['hipR', 'anR', 0.34, 0.6, 1], ['shL', 'knL', 0.4, 0.8, 1], ['shR', 'knR', 0.4, 0.8, 1], ['shL', 'anL', 0.62, 0.8, 1], ['shR', 'anR', 0.62, 0.8, 1], ['head', 'anL', 0.72, 0.8, 1], ['head', 'anR', 0.72, 0.8, 1], ['head', 'knL', 0.3, 0.5, 1], ['head', 'knR', 0.3, 0.5, 1], ['elL', 'shR', 0.36, 0.5, 1], ['elR', 'shL', 0.36, 0.5, 1], ['elL', 'hipR', 0.32, 0.5, 1], ['elR', 'hipL', 0.32, 0.5, 1], ['haL', 'hipL', 0.17, 0.5, 1], ['haR', 'hipR', 0.17, 0.5, 1], ['haL', 'shR', 0.24, 0.4, 1], ['haR', 'shL', 0.24, 0.4, 1], ['haL', 'head', 0.2, 0.5, 1], ['haR', 'head', 0.2, 0.5, 1], ['haL', 'shL', 0.2, 0.4, 1], ['haR', 'shR', 0.2, 0.4, 1], ['gL', 'pL', 1.02, 1, 0], ['gR', 'pR', 1.02, 1, 0]];
const SKIS = [0, 1].map((k) => { const s = k ? 'R' : 'L', a = 'a' + k, b = 'b' + k; return [['an' + s, a, 0.937, 1, 0], ['an' + s, b, 0.674, 1, 0], ['to' + s, a, 0.72, 1, 0], ['to' + s, b, 0.881, 1, 0], ['kn' + s, a, 0.93, 0.6, 1], ['kn' + s, a, 1.12, 0.6, 2], ['kn' + s, b, 0.74, 0.6, 1], ['kn' + s, b, 0.96, 0.6, 2], ['head', a, 0.4, 0.6, 1], ['head', b, 0.4, 0.6, 1]]; });
const DECK = (() => { const at = { a0: [0, 0.06, -0.74], b0: [0, 0.06, 0.74], anL: [0, 0.148, -0.27], anR: [0, 0.148, 0.27], toL: [0.2, 0.088, -0.31], toR: [0.2, 0.088, 0.31] }, k = Object.keys(at), L = []; for (let i = 0; i < k.length; i++) for (let j = i + 1; j < k.length; j++) { const p = at[k[i]], q = at[k[j]]; L.push([k[i], k[j], Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), 1, 0]); } for (const e of ['a0', 'b0']) L.push([e, 'head', 0.6, 0.8, 1], [e, 'shL', 0.5, 0.8, 1], [e, 'shR', 0.5, 0.8, 1], [e, 'hipL', 0.42, 0.8, 1], [e, 'hipR', 0.42, 0.8, 1]); return L; })();
const pack = (L, z) => L.map(([a, b, l, k, m]) => { const i = P[a], j = P[b], wi = 1 / MASS[i], wj = 1 / MASS[j]; return [i, j, l * z, k, m, wi / (wi + wj), wj / (wi + wj)]; });
const t1 = V(), t2 = V(), t3 = V(), t4 = V(), m4 = new THREE.Matrix4(), q1 = new THREE.Quaternion();

export class Doll {
  // sk: the figure as it was last drawn. s: where it is and what happened (s.fall)
  constructor(M, sk, s) {
    const F = s.fall || {}, z = (this.z = sk.root.scale.x || 1), N = NP * 3; this.M = M; this.board = sk.board; this.x = new Float64Array(N); this.p = new Float64Array(N); this.v = new Float64Array(N); this.a = new Float64Array(N); this.t = 0; this.still = 0; this.over = false; this.thud = 0; this.ground = 0; this.flow = null; this.sw = !!s.sw;
    const dx = s.x - sk.root.position.x, dy = s.y - sk.root.position.y, dz = -s.n - sk.root.position.z, put = (i, b, ox = 0, oy = 0, oz = 0) => { t1.set(ox, oy, oz).applyMatrix4(sk.bones[b].matrixWorld); this.x[i * 3] = t1.x + dx; this.x[i * 3 + 1] = t1.y + dy; this.x[i * 3 + 2] = t1.z + dz; };
    put(0, 3); put(1, 4); put(2, 9); put(3, 10); put(4, 2, 0, 0.14, 0); put(5, 11); put(6, 12); put(7, 13); put(8, 14); put(9, 5); put(10, 6); for (const k of [0, 1]) { put(11 + k, 7 + k, 0, 0.09, 0.015); put(13 + k, 7 + k, 0, 0.03, -0.2); if (!this.board) { put(15 + k * 2, 7 + k, 0, 0.03, -0.92); put(16 + k * 2, 7 + k, 0, -0.02, 0.68); } put(19 + k * 2, 13 + k, 0, 0.06, -0.05); put(20 + k * 2, 13 + k, 0, -0.96, -0.05); } if (this.board) { put(15, 15, 0, 0.06, -0.74); put(16, 15, 0, 0.06, 0.74); put(17, 15, 0, 0.06, -0.74); put(18, 15, 0, 0.06, 0.74); }
    this.C = pack(BODY, z); this.S = this.board ? [pack(DECK, z)] : SKIS.map((L) => pack(L, z)); this.K = this.board ? [] : pack([['a0', 'b0', 1.601, 1, 0], ['a1', 'b1', 1.601, 1, 0]], z); this.up = [V(0, 1, 0), V(0, 1, 0)]; this.roll = [0, 0]; this.lost = 0;
    for (let k = 0; k < 14; k++) this.bones(); // settle the joints before anything moves
    // everybody sets off at the speed they were doing, turning the way they were turning
    const vx = F.vx === undefined ? s.vx : F.vx, vy = F.vy === undefined ? s.vy : F.vy, vn = F.vn === undefined ? s.vn : F.vn, sp = Math.hypot(vx, vy, vn), X = t2.set(1, 0, 0).applyQuaternion(sk.root.quaternion), wild = Math.min(1.6, sp * 0.09), W = t3.set(X.x * -(F.flipV || 0), -(F.spinV || 0), X.z * -(F.flipV || 0)); W.x += (Math.random() - 0.5) * 2 * wild; W.y += (Math.random() - 0.5) * 2 * wild; W.z += (Math.random() - 0.5) * 2 * wild; const c = this.mid(t4), trip = F.trip || 0;
    for (let i = 0; i < NP; i++) { const q = i * 3, rx = this.x[q] - c.x, ry = this.x[q + 1] - c.y, rz = this.x[q + 2] - c.z, k = 1 - trip * clamp(0.5 - ry * 0.7, 0, 1); this.v[q] = vx * k + W.y * rz - W.z * ry; this.v[q + 1] = vy + W.z * rx - W.x * rz; this.v[q + 2] = -vn * k + W.x * ry - W.y * rx; }
    for (const i of [19, 20, 21, 22]) for (let c = 0; c < 3; c++) this.v[i * 3 + c] += (Math.random() - 0.5) * (c === 1 ? 2 : 3) + (c === 1 ? 1 : 0);
    // bindings: a gentle fall keeps both skis on, a hard one loses both, usually not quite together
    const hard = Math.max(sp, (F.hit || 0) * 1.6); this.let = this.board ? [] : [0, 1].map(() => (hard < 6.5 ? 99 : Math.random() * (hard > 16 ? 0.14 : 0.4))); if (this.let.length && hard >= 6.5) this.let[(Math.random() * 2) | 0] = 0.02; this.a.set(this.x);
  }
  mid(o) { const x = this.x; return o.set((x[0] + x[3] + x[6] + x[9]) / 4, (x[1] + x[4] + x[7] + x[10]) / 4, (x[2] + x[5] + x[8] + x[11]) / 4); }
  // move a joint out of whatever it is in. only as much of the push as undoes this step's own movement counts as a change of
  // speed; the rest is just putting it back where it should have been, or it would be fired off like a pip
  out(j, nx, ny, nz, d) { const x = this.x, p = this.p, into = Math.max(0, -((x[j] - p[j]) * nx + (x[j + 1] - p[j + 1]) * ny + (x[j + 2] - p[j + 2]) * nz)), e = Math.max(0, d - into); x[j] += nx * d; x[j + 1] += ny * d; x[j + 2] += nz * d; if (e) { p[j] += nx * e; p[j + 1] += ny * e; p[j + 2] += nz * e; } }
  one(c) {
    const x = this.x, a = c[0] * 3, b = c[1] * 3, dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, e = d - c[2]; if ((c[4] === 1 && e > 0) || (c[4] === 2 && e < 0)) return; const lim = c[4] !== 0, k = ((lim ? clamp(e, -0.02, 0.02) : e) / d) * c[3], i = k * c[5], j = k * c[6]; if (lim) { this.ease(a, dx * i, dy * i, dz * i); this.ease(b, -dx * j, -dy * j, -dz * j); return; }
    x[a] += dx * i; x[a + 1] += dy * i; x[a + 2] += dz * i; x[b] -= dx * j; x[b + 1] -= dy * j; x[b + 2] -= dz * j;
  }
  // joints that have gone past their limit are eased back, mostly without it counting as speed, so nothing snaps
  ease(j, a, b, c) { const x = this.x, p = this.p, q = 0.7; x[j] += a; x[j + 1] += b; x[j + 2] += c; p[j] += a * q; p[j + 1] += b * q; p[j + 2] += c * q; }
  // knees and elbows only bend one way, and a leg does not swing out behind the back
  hinge(r0, r1, top, mid, end, sign, slack, firm) {
    const x = this.x, o = top * 3, m = mid * 3, e = end * 3; let rx = x[r1 * 3] - x[r0 * 3], ry = x[r1 * 3 + 1] - x[r0 * 3 + 1], rz = x[r1 * 3 + 2] - x[r0 * 3 + 2]; const tx = x[m] - x[o], ty = x[m + 1] - x[o + 1], tz = x[m + 2] - x[o + 2]; let fx = ry * tz - rz * ty, fy = rz * tx - rx * tz, fz = rx * ty - ry * tx; const l = Math.hypot(fx, fy, fz); if (l < 1e-5) return; fx *= sign / l; fy *= sign / l; fz *= sign / l;
    const c = (x[e] - x[m]) * fx + (x[e + 1] - x[m + 1]) * fy + (x[e + 2] - x[m + 2]) * fz - slack * this.z; if (c <= 0) return; const k = Math.min(0.025, c * firm); this.ease(e, -fx * k * 0.6, -fy * k * 0.6, -fz * k * 0.6); this.ease(m, fx * k * 0.4, fy * k * 0.4, fz * k * 0.4);
  }
  hips() { // thighs: no further back than about thirty degrees
    const x = this.x, F = this.face(t1), U = t2; for (const k of [0, 1]) { const h = k * 3, n = (9 + k) * 3, d = (x[n] - x[h]) * F.x + (x[n + 1] - x[h + 1]) * F.y + (x[n + 2] - x[h + 2]) * F.z, c = Math.min(0.03, -0.2 * this.z - d); if (c > 0) { this.ease(n, F.x * c * 0.5, F.y * c * 0.5, F.z * c * 0.5); this.ease(h, F.x * -c * 0.15, F.y * -c * 0.15, F.z * -c * 0.15); } }
  }
  // which way the chest faces
  face(o) { const x = this.x, rx = x[9] - x[6] + x[3] - x[0], ry = x[10] - x[7] + x[4] - x[1], rz = x[11] - x[8] + x[5] - x[2], ux = x[6] + x[9] - x[0] - x[3], uy = x[7] + x[10] - x[1] - x[4], uz = x[8] + x[11] - x[2] - x[5]; return o.set(uy * rz - uz * ry, uz * rx - ux * rz, ux * ry - uy * rx).normalize(); }
  bones() {
    const C = this.C; for (let i = 0; i < C.length; i++) this.one(C[i]); for (const c of this.K) this.one(c); for (let k = 0; k < this.S.length; k++) if (this.S[k]) for (const c of this.S[k]) this.one(c);
    this.hinge(0, 1, 0, 9, 11, 1, 0.03, 0.5); this.hinge(0, 1, 1, 10, 12, 1, 0.03, 0.5); this.hinge(2, 3, 2, 5, 7, -1, 0.05, 0.25); this.hinge(2, 3, 3, 6, 8, -1, 0.05, 0.25); this.hips(); for (let i = C.length - 1; i >= 0; i--) this.one(C[i]);
  }
  release(k) { const v = this.v, a = (15 + k * 2) * 3, b = a + 3, sd = (k ? 1 : -1) * (1 + Math.random() * 1.6), F = this.face(t1), avg = [0, 1, 2].map((c) => (v[c] + v[3 + c] + v[6 + c] + v[9 + c]) / 4); this.S[k] = null; this.lost++; this.roll[k] = (Math.random() - 0.5) * 14; for (const [q, m] of [[a, 1], [b, 0.3 + Math.random()]]) { for (let c = 0; c < 3; c++) v[q + c] = avg[c] + clamp(v[q + c] - avg[c], -2.2, 2.2); v[q] -= F.z * sd; v[q + 1] += (0.2 + Math.random() * 1.1) * m; v[q + 2] += F.x * sd; } } // it keeps the speed it had, give or take, rather than being fired off
  step(dt) {
    const { M, x, p, v } = this, n = 3, h = dt / n; this.a.set(x); this.t += dt; for (const k of [0, 1]) if (this.let.length && this.S[k] && this.t > this.let[k]) this.release(k); this.thud *= 0.8; let touch = 0;
    const c = this.mid(t4), cx = c.x, cn = -c.z, e = 0.9, gx = (M.h(cx + e, cn) - M.h(cx - e, cn)) / (2 * e), gn = (M.h(cx, cn + e) - M.h(cx, cn - e)) / (2 * e), ny = 1 / Math.hypot(gx, 1, gn), nx = -gx * ny, nz = gn * ny; this.N = this.N || V(); this.N.set(nx, ny, nz); const near = []; for (const o of M.around(cx, cn)) if (Math.hypot(o.x - cx, o.n - cn) < o.r + 3.2) near.push(o); const house = M.wall(cx, cn, 3), late = Math.max(0, this.t - 2.4) * 0.55, F = this.flow;
    for (let q = 0; q < n; q++) {
      for (let i = 0; i < NP; i++) { const j = i * 3; v[j + 1] -= g * h; if (F && (i < 15 || this.board || this.S[i > 16 ? 1 : 0])) { const k = Math.min(1, h * 4), w = F.w; v[j] += (F.x + Math.sin(this.t * 7 + i * 2.1) * w - v[j]) * k; v[j + 2] += (F.z + Math.cos(this.t * 6.1 + i * 1.7) * w - v[j + 2]) * k; v[j + 1] += (g + (F.top - x[j + 1]) * 16 + Math.sin(this.t * 8.3 + i) * w * 1.3 - (v[j + 1] - F.y) * 4) * h * (i === 4 || i === 2 || i === 3 ? 1.25 : 1); } p[j] = x[j]; p[j + 1] = x[j + 1]; p[j + 2] = x[j + 2]; x[j] += v[j] * h; x[j + 1] += v[j + 1] * h; x[j + 2] += v[j + 2] * h; }
      this.bones(); this.bones();
      for (let i = 0; i < NP; i++) {
        const j = i * 3, r = (i > 14 && i < 19 ? (this.board ? 0.074 : i & 1 ? 0.086 : 0.036) : RAD[i]) * this.z, soft = i < 5 ? 0.045 : i < 11 ? 0.02 : 0.012;
        for (const o of near) { if (x[j + 1] > o.top || x[j + 1] < o.y - 1) continue; const dx = x[j] - o.x, dz = x[j + 2] + o.n, R = o.r * (o.tree ? 0.62 : 1) + r, d2 = dx * dx + dz * dz; if (d2 >= R * R) continue; const d = Math.sqrt(d2) || 0.01, into = -(v[j] * dx + v[j + 2] * dz) / d; this.out(j, dx / d, 0, dz / d, R - d); x[j] += (p[j] - x[j]) * 0.15; x[j + 2] += (p[j + 2] - x[j + 2]) * 0.15; if (i < 5 && into > this.thud) this.thud = into; }
        if (house) { const lid = M.lid(house.b); if (x[j + 1] < lid) { const w = M.wall(x[j], -x[j + 2], r); if (w) { if (lid - x[j + 1] < 0.9 && w.depth > 0.5) this.out(j, 0, 1, 0, lid - x[j + 1]); else { const into = -(v[j] * w.nx - v[j + 2] * w.nn); this.out(j, w.nx, 0, -w.nn, w.depth); if (i < 5 && into > this.thud) this.thud = into; } } } }
        const y = M.h(x[j], -x[j + 2]) + r - soft; if (x[j + 1] >= y) continue; if (F) { x[j + 1] = y; continue; }
        const dn = (y - x[j + 1]) * ny; this.out(j, nx, ny, nz, dn); if (i < 11) touch++; const into = -(v[j] * nx + v[j + 1] * ny + v[j + 2] * nz); if (i < 5 && into > this.thud) this.thud = into;
        // friction. skis slide along themselves and bite across
        let ax = x[j] - p[j], ay = x[j + 1] - p[j + 1], az = x[j + 2] - p[j + 2]; const dd = ax * nx + ay * ny + az * nz; ax -= nx * dd; ay -= ny * dd; az -= nz * dd; const l = Math.hypot(ax, ay, az); if (l < 1e-7) continue; let mu = 0.4 + late;
        if (i > 14 && i < 19) { const u = i & 1 ? i : i - 1, A = u * 3, B = A + 3, sx = x[A] - x[B], sy = x[A + 1] - x[B + 1], sz = x[A + 2] - x[B + 2], sl = Math.hypot(sx, sy, sz) || 1, al = Math.abs(ax * sx + ay * sy + az * sz) / sl / l, free = !this.board && !this.S[i > 16 ? 1 : 0]; mu = (free ? 0.3 : 0.07) * al + (free ? 0.62 : 0.75) * (1 - al) + late; } else if (i > 18) mu = 0.6;
        const k = Math.min(1, (mu * Math.min(dn, 0.05)) / l + h * 0.8); x[j] -= ax * k; x[j + 1] -= ay * k; x[j + 2] -= az * k;
      }
      for (let j = 0; j < NP * 3; j++) { let w = (x[j] - p[j]) / h; if (!(Math.abs(w) < 70)) w = clamp(w || 0, -70, 70); v[j] = w * 0.9992; }
    }
    const lx = M.W / 2 - 60, lz = M.H / 2 - 60; for (let i = 0; i < NP; i++) { x[i * 3] = clamp(x[i * 3], -lx, lx); x[i * 3 + 2] = clamp(x[i * 3 + 2], -lz, lz); }
    this.ground = touch / n; const s = this.speed(); this.still = s < 0.55 && touch ? this.still + dt : 0; if ((this.t > 1.1 && this.still > 0.3) || this.t > 6) this.over = true;
    // skis that have come off roll over by themselves in the air and lie down flat on the snow
    if (!this.board) for (const k of [0, 1]) { if (this.S[k]) continue; const A = (15 + k * 2) * 3, U = this.up[k], y = Math.min(x[A + 1] - M.h(x[A], -x[A + 2]), x[A + 4] - M.h(x[A + 3], -x[A + 5])), d = t1.set(x[A] - x[A + 3], x[A + 1] - x[A + 4], x[A + 2] - x[A + 5]).normalize(); U.applyAxisAngle(d, this.roll[k] * dt); U.addScaledVector(d, -U.dot(d)).normalize(); if (y < 0.12) { this.roll[k] *= 0.8; U.lerp(t2.copy(this.N).multiplyScalar(U.dot(this.N) < 0 ? -1 : 1), 0.2).normalize(); } }
  }
  slow(k) { for (let i = 0; i < 45; i++) this.v[i] *= k; }
  speed() { const v = this.v; let a = 0, b = 0, c = 0; for (const i of [0, 1, 2, 3]) { a += v[i * 3]; b += v[i * 3 + 1]; c += v[i * 3 + 2]; } return Math.hypot(a, b, c) / 4; }
  // tell the game where the body has got to
  put(s) { const c = this.mid(t1), v = this.v; s.x = c.x; s.n = -c.z; s.y = Math.max(this.M.h(s.x, s.n), c.y - 0.4 * this.z); s.vx = (v[0] + v[3] + v[6] + v[9]) / 4; s.vy = (v[1] + v[4] + v[7] + v[10]) / 4; s.vn = -(v[2] + v[5] + v[8] + v[11]) / 4; s.air = false; s.slip = 0; s.lean = 0; }
  // set the figure's bones from the joints, k of the way from the last step to this one. root sits at the hips, unturned
  apply(sk, k = 1) {
    const { x, a, z } = this, at = (i, o) => { const j = i * 3; return o.set(a[j] + (x[j] - a[j]) * k, a[j + 1] + (x[j + 1] - a[j + 1]) * k, a[j + 2] + (x[j + 2] - a[j + 2]) * k); }, J = sk.J, Q = sk.Q, pt = (this.pts ||= Array.from({ length: NP }, () => V())); for (let i = 0; i < NP; i++) at(i, pt[i]); const O = (this.o ||= V()).addVectors(pt[0], pt[1]).multiplyScalar(0.5); for (const q of pt) q.sub(O).divideScalar(z);
    sk.root.position.copy(O); sk.root.quaternion.identity(); sk.tilt.position.set(0, 0, 0); sk.tilt.quaternion.identity();
    const basis = (q, up, right) => { const y = t1.copy(up).normalize(), xx = t2.copy(right).addScaledVector(y, -right.dot(y)).normalize(), zz = t3.crossVectors(xx, y); return q.setFromRotationMatrix(m4.makeBasis(xx, y, zz)); }, S = (this.s0 ||= V()).addVectors(pt[2], pt[3]).multiplyScalar(0.5), up = (this.s1 ||= V()).copy(S), rh = (this.s2 ||= V()).subVectors(pt[1], pt[0]), rs = (this.s3 ||= V()).subVectors(pt[3], pt[2]), f = (this.s4 ||= V()), g2 = (this.s5 ||= V());
    basis(Q[0], up, rh); J[0].set(0, 0.03, 0).applyQuaternion(Q[0]); basis(Q[1], up, rs); J[1].set(0, 0.17, 0).applyQuaternion(Q[0]); J[2].set(0, 0.48, 0).applyQuaternion(Q[1]).add(J[1]); f.copy(pt[4]).sub(J[2]); f.lerp(t4.copy(up).normalize().multiplyScalar(0.14), 0.35); basis(Q[2], f, rs);
    const limb = (b0, b1, A, B, C, r, sg) => { J[b0].copy(A); J[b1].copy(B); g2.subVectors(B, A); f.crossVectors(r, g2).multiplyScalar(sg); if (f.lengthSq() < 1e-8) f.set(0, 0, -1); G.aim(A, B, f, Q[b0]); g2.subVectors(C, B); f.crossVectors(r, g2).multiplyScalar(sg); if (f.lengthSq() < 1e-8) f.set(0, 0, -1); G.aim(B, C, f, Q[b1]); };
    for (const d of [0, 1]) {
      limb(3 + d, 5 + d, pt[d], pt[9 + d], pt[11 + d], rh, 1); limb(9 + d, 11 + d, pt[2 + d], pt[5 + d], pt[7 + d], rs, 1); J[13 + d].copy(pt[7 + d]); Q[13 + d].copy(Q[11 + d]);
      // boots: along the toe, square to the shin
      f.subVectors(pt[13 + d], pt[11 + d]); g2.subVectors(pt[9 + d], pt[11 + d]); const zz = t1.copy(f).negate().normalize(), rr = t2.crossVectors(g2, zz).normalize(), yy = t3.crossVectors(zz, rr); Q[7 + d].setFromRotationMatrix(m4.makeBasis(rr, yy, zz)); Q[7 + d].multiply(q1.setFromAxisAngle(t4.set(1, 0, 0), 0.28)); J[7 + d].copy(t4.set(0, -0.09, -0.015).applyQuaternion(Q[7 + d]).add(pt[11 + d]));
      const lie = (b, A, B, U, fr, lift) => { const z2 = t1.subVectors(B, A).normalize(), x2 = t2.crossVectors(U, z2).normalize(), y2 = t3.crossVectors(z2, x2); Q[b].setFromRotationMatrix(m4.makeBasis(x2, y2, z2)); J[b].lerpVectors(A, B, fr).addScaledVector(y2, lift); };
      if (!this.board) { const U = this.up[d]; if (this.S[d]) U.subVectors(pt[9 + d], pt[11 + d]).normalize(); lie(16 + d, pt[15 + d * 2], pt[16 + d * 2], U, 0.575, 0); } else { J[16 + d].copy(J[7 + d]); Q[16 + d].copy(Q[7 + d]); }
      const pp = pt[19 + d * 2], pq = pt[20 + d * 2]; t4.set(0.3, 0.2, 1).normalize(); g2.subVectors(pp, pq).normalize(); basis(Q[18 + d], g2, t4); J[18 + d].copy(t4.set(0, -0.06, 0.05).applyQuaternion(Q[18 + d]).add(pp));
    }
    if (this.board) { const A = pt[15], B = pt[16], U = t4.addVectors(pt[11], pt[12]).multiplyScalar(0.5).sub(f.addVectors(A, B).multiplyScalar(0.5)), z2 = t1.subVectors(B, A).normalize(), x2 = t2.crossVectors(U, z2).normalize(), y2 = t3.crossVectors(z2, x2); Q[15].setFromRotationMatrix(m4.makeBasis(x2, y2, z2)); J[15].copy(f).addScaledVector(y2, -0.06); for (const d of [0, 1]) { J[7 + d].copy(t1.set(0, 0.076, d ? 0.27 : -0.27).applyQuaternion(Q[15])).add(J[15]); Q[7 + d].copy(Q[15]).multiply(q1.setFromAxisAngle(t2.set(0, 1, 0), -Math.PI / 2 - (d ? 0.2 : -0.2))); Q[16 + d].copy(Q[7 + d]); J[16 + d].copy(J[7 + d]); } } // boots strapped to the board
    for (let i = 0; i < sk.bones.length; i++) { sk.bones[i].position.copy(J[i]); sk.bones[i].quaternion.copy(Q[i]); sk.bones[i].scale.setScalar(1); } sk.root.updateMatrixWorld(true);
  }
}
