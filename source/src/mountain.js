/* mountain.js: the real Les Arcs, unpacked, and the one question everything asks of it: how high is the snow here?
   x is metres east, n is metres north. The page draws the world with z = -n. */
const { clamp, smooth, lerp, noise2, hash2 } = window.G;

export async function unpack(b64) {
  const s = atob(b64), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

// two names in one on the open map data: the one people use is the last, bar one link
const plain = (s) => { const p = s.split(', '); return p[p[1] && p[1].startsWith('Accès Transarc') ? 0 : p.length - 1]; };
export class Mountain {
  constructor(buf) {
    const hl = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), at = 4 + hl;
    const T = { u1: Uint8Array, u2: Uint16Array, i2: Int16Array }, C = {};
    for (const k in H.chunks) { const [o, n, t] = H.chunks[k]; C[k] = new T[t](buf, at + o, n); }
    Object.assign(this, { W: H.W, H: H.H, G: H.G, NX: H.NX, NY: H.NY, TX: H.TX, TY: H.TY, info: H });
    // heights were stored as steps from one square to the next
    const { NX, NY } = this, z = (this.z = new Float32Array(NX * NY)), lo = C.hlo, hi = C.hhi; let row = 0;
    for (let j = 0, q = 0; j < NY; j++) { let v = 0; for (let i = 0; i < NX; i++, q++) { let d = lo[q] | (hi[q] << 8); if (d > 32767) d -= 65536; if (i === 0) { row += d; v = row; } else v += d; v &= 65535; z[q] = v / 20 + 600; } row &= 65535; }
    this.sdf = C.sdf; this.wood = C.wood;
    this.far = { n: H.far[0], g: H.far[1], z: Float32Array.from(C.far, (v) => v / 10) }; this.net = { rb: C.rb, rl: C.rl, rh: C.rh };
    const line = (A, o, n) => { const p = []; for (let i = 0; i < n; i++) p.push([A[(o + i) * 2] / 2, A[(o + i) * 2 + 1] / 2]); return p; };
    let o = 0; const GR = ['green', 'blue', 'red', 'black', 'black'];
    this.runs = H.runs.map(([name, d, n], id) => { const r = { id, name: name || ['Green', 'Blue', 'Red', 'Black', 'Black'][d] + ' piste', known: !!name, title: plain(name || '') || ['Green', 'Blue', 'Red', 'Black', 'Black'][d] + ' piste', d, grade: GR[d], p: line(C.runp, o, n), w: Array.from(C.runw.subarray(o, o + n), (v) => v / 5) }; o += n; r.s = [0]; for (let i = 1; i < n; i++) r.s.push(r.s[i - 1] + Math.hypot(r.p[i][0] - r.p[i - 1][0], r.p[i][1] - r.p[i - 1][1])); r.len = r.s[n - 1]; return r; });
    o = 0; this.lifts = H.lifts.map(([name, kind, n, seats, dur], id) => { const l = { id, name, kind, seats, dur, p: line(C.liftp, o, n) }; o += n; l.a = l.p[0]; l.b = l.p[n - 1]; l.len = Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1]); return l; });
    this.grade(); o = 0; this.homes = Array.from(C.bn, (n, i) => { const p = line(C.bp, o, n); o += n; let x = 0, y = 0; for (const q of p) { x += q[0]; y += q[1]; } x /= n; y /= n; return { p, h: Math.max(4, C.bh[i] / 4), x, n: y, r: Math.max(...p.map((q) => Math.hypot(q[0] - x, q[1] - y))) }; });
    this.homes = this.homes.filter((b) => this.sd(b.x, b.n) > b.r * 0.5); // the map has a few huts drawn on the piste
    this.posts = new Map(); this.solid = { push: (p) => { if (p.y === undefined) { p.y = this.h(p.x, p.n); p.top = p.y + 5; } const k = ((p.x + 8192) >> 5) * 4096 + ((p.n + 8192) >> 5), a = this.posts.get(k); if (a) a.push(p); else this.posts.set(k, [p]); }, drop: (p) => { const a = this.posts.get(((p.x + 8192) >> 5) * 4096 + ((p.n + 8192) >> 5)), i = a ? a.indexOf(p) : -1; if (i >= 0) a.splice(i, 1); } }; this.cells = new Map(); this.index(); this.banks();
  }
  /* The survey has a height every thirty metres or so, which is too coarse to have seen the track that was dug into the hillside for a
     drag lift, or the shelf a piste runs along. Cut them back in: level from side to side (or nearly, for a piste), smooth from end to
     end, with a bank up to the old hillside on one side and down to it on the other. */
  grade() {
    const { NX, NY, G, z } = this, z0 = z.slice(), sd0 = this.sdf.slice(), H = (x, n) => { const q = this.z; this.z = z0; const y = this.base(x, n); this.z = q; return y; }, best = new Map();
    const shelf = (p, half, most, steep, only) => { // p: the line; half: how wide; most: how much sideways slope may stay; only: leave it alone where it is not worse than that
      const S = []; let s = 0; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let q = 0; q < l; q += 4) S.push([lerp(a[0], b[0], q / l), lerp(a[1], b[1], q / l), (b[0] - a[0]) / l, (b[1] - a[1]) / l, half(i - 1 + q / l)]); s += l; } S.push([...p[p.length - 1], S[S.length - 1][2], S[S.length - 1][3], half(p.length - 1)]); const n = S.length; if (n < 4) return;
      const y = S.map((q) => H(q[0], q[1])), side = S.map((q) => (H(q[0] + q[3] * 5, q[1] - q[2] * 5) - H(q[0] - q[3] * 5, q[1] + q[2] * 5)) / 10); let P = y.slice(); for (let k = 0; k < 14; k++) { const o = P.slice(); for (let i = 1; i < n - 1; i++) P[i] = (o[i - 1] + 2 * o[i] + o[i + 1]) / 4; } if (steep) for (let k = 0; k < 60; k++) for (let i = 1; i < n; i++) { const d = P[i] - P[i - 1], m = steep * 4; if (Math.abs(d) > m) { const e = ((Math.abs(d) - m) / 2) * Math.sign(d); if (i > 1) P[i - 1] += e; if (i < n - 1) P[i] -= e; } }
      const bad = side.map((v) => (only ? smooth(only, only + 0.08, Math.abs(v)) : 1)), soft = bad.map((_, i) => { let m = 0; for (let j = -5; j <= 5; j++) m = Math.max(m, (bad[i + j] || 0) * (1 - Math.abs(j) / 6)); return m; });
      for (let i = 0; i < n; i++) { if (soft[i] < 0.02) continue; const [x, m, ux, un, w] = S[i], keep = clamp(side[i], -most, most), R = 6; const ci = Math.round((x + this.W / 2) / G), cj = Math.round((this.H / 2 - m) / G); for (let j = cj - R; j <= cj + R; j++) for (let k = ci - R; k <= ci + R; k++) { if (k < 1 || j < 1 || k > NX - 2 || j > NY - 2) continue; const dx = k * G - this.W / 2 - x, dn = this.H / 2 - j * G - m, along = dx * ux + dn * un, o = dx * un - dn * ux; const d = Math.hypot(along, o), q = j * NX + k, B = best.get(q); if (B && B.d <= d) continue; best.set(q, { d, y: P[i] + (i > 0 && i < n - 1 ? along * ((P[i + 1] - P[i - 1]) / 8) : 0) + keep * o, o: i > 0 && i < n - 1 ? Math.abs(o) : d, w, k: soft[i], lift: !only }); } }
      for (const [q, B] of best) { const dy = B.y - z0[q], e = (1 - smooth(0, 1, (B.o - B.w) / (Math.abs(dy) / 0.55 + 9))) * (B.lift ? smooth(-5, 2, (sd0[q] - 80) / 4) : 1); /* a piste next to the lift keeps the shape it has */ if (e > 0) z[q] = lerp(z[q], B.y, e * B.k); if (B.lift && B.o < 14) this.sdf[q] = Math.min(this.sdf[q], clamp(80 + 4 * (B.o - 4.5), 0, 255)); } best.clear(); };
    for (const r of this.runs) shelf(r.p, (i) => Math.max(5, lerp(r.w[Math.floor(i)], r.w[Math.min(r.w.length - 1, Math.ceil(i))], i % 1)), 0.26, 0, 0.3);
    for (const l of this.lifts) if (!/chair_lift|gondola|cable_car/.test(l.kind)) shelf(l.p, () => 9, 0.05, 0.5, 0);
  }
  /* a dead straight, dead smooth strip down a slope: for the speed track. it counts as piste, and is flat from side to side */
  lane(T) {
    const { NX, NY, G, z } = this, ux = Math.sin(T.yaw), un = Math.cos(T.yaw), S = 8, N = Math.ceil((T.L + 60) / S), y = []; for (let i = 0; i <= N; i++) { const d = -30 + i * S; let a = 0; for (const o of [-6, 0, 6]) a += this.base(T.x + ux * d + un * o, T.n + un * d - ux * o); y.push(a / 3); }
    for (let k = 0; k < 26; k++) { const q = y.slice(); for (let i = 1; i < N; i++) y[i] = (q[i - 1] + 2 * q[i] + q[i + 1]) / 4; } const w = T.half + 13, x0 = Math.min(T.x, T.x + ux * T.L) - 40, x1 = Math.max(T.x, T.x + ux * T.L) + 40, n0 = Math.min(T.n, T.n + un * T.L) - 40, n1 = Math.max(T.n, T.n + un * T.L) + 40;
    for (let j = Math.max(1, Math.floor((this.H / 2 - n1) / G)); j <= Math.min(NY - 2, Math.ceil((this.H / 2 - n0) / G)); j++) for (let i = Math.max(1, Math.floor((x0 + this.W / 2) / G)); i <= Math.min(NX - 2, Math.ceil((x1 + this.W / 2) / G)); i++) { const x = i * G - this.W / 2 - T.x, n = this.H / 2 - j * G - T.n, d = x * ux + n * un, o = Math.abs(x * un - n * ux); if (o > w + 8 || d < -30 || d > T.L + 20) continue; const f = clamp((d + 30) / S, 0, N - 0.001), q = f | 0, Y = lerp(y[q], y[q + 1], f - q), e = (1 - smooth(T.half + 3, w + 6, o)) * smooth(-30, 0, d) * (1 - smooth(T.L - 80, T.L + 20, d)), c = j * NX + i; z[c] = lerp(z[c], Y, e); if (d > -14) this.sdf[c] = Math.min(this.sdf[c], clamp(80 + 4 * (o - T.half - 1), 0, 255)); }
  }
  // no snow here to leave a mark in: water, or a cushion
  bare(x, n) { return !!((this.pond && this.pond.over(x, n)) || (this.bag && this.bag.over(x, n))); }
  inside(x, n, pad = 0) { return Math.abs(x) < this.W / 2 - pad && Math.abs(n) < this.H / 2 - pad; }

  // the survey, smoothed with a cubic B-spline so skis never feel its eight-metre squares. leaves the slope in this.gx, this.gn
  base(x, n) {
    const { NX, NY, z, G } = this, fx = clamp((x + this.W / 2) / G, 1, NX - 2.001), fy = clamp((this.H / 2 - n) / G, 1, NY - 2.001), i = fx | 0, j = fy | 0, u = fx - i, v = fy - j;
    const u2 = u * u, u3 = u2 * u, v2 = v * v, v3 = v2 * v;
    const a0 = (1 - 3 * u + 3 * u2 - u3) / 6, a1 = (4 - 6 * u2 + 3 * u3) / 6, a2 = (1 + 3 * u + 3 * u2 - 3 * u3) / 6, a3 = u3 / 6;
    const b0 = (1 - 3 * v + 3 * v2 - v3) / 6, b1 = (4 - 6 * v2 + 3 * v3) / 6, b2 = (1 + 3 * v + 3 * v2 - 3 * v3) / 6, b3 = v3 / 6;
    let q = (j - 1) * NX + i - 1; const r0 = z[q] * a0 + z[q + 1] * a1 + z[q + 2] * a2 + z[q + 3] * a3; q += NX; const r1 = z[q] * a0 + z[q + 1] * a1 + z[q + 2] * a2 + z[q + 3] * a3; q += NX; const r2 = z[q] * a0 + z[q + 1] * a1 + z[q + 2] * a2 + z[q + 3] * a3; q += NX; const r3 = z[q] * a0 + z[q + 1] * a1 + z[q + 2] * a2 + z[q + 3] * a3;
    // the slope of that same smooth surface. it has to be: the crags are drawn from it, and a slope that jumped from square to square left steps in the snow as high as a person
    const p = 1 - u, s0 = -0.5 * p * p, s1 = 1.5 * u2 - 2 * u, s2 = 0.5 + u - 1.5 * u2, s3 = 0.5 * u2, w = 1 - v; q = (j - 1) * NX + i - 1; const t0 = z[q] * s0 + z[q + 1] * s1 + z[q + 2] * s2 + z[q + 3] * s3; q += NX; const t1 = z[q] * s0 + z[q + 1] * s1 + z[q + 2] * s2 + z[q + 3] * s3; q += NX; const t2 = z[q] * s0 + z[q + 1] * s1 + z[q + 2] * s2 + z[q + 3] * s3; q += NX; const t3 = z[q] * s0 + z[q + 1] * s1 + z[q + 2] * s2 + z[q + 3] * s3;
    this.gx = (t0 * b0 + t1 * b1 + t2 * b2 + t3 * b3) / G; this.gn = -(r0 * -0.5 * w * w + r1 * (1.5 * v2 - 2 * v) + r2 * (0.5 + v - 1.5 * v2) + r3 * 0.5 * v2) / G;
    return r0 * b0 + r1 * b1 + r2 * b2 + r3 * b3;
  }
  // metres from the edge of the nearest piste; negative on it
  sd(x, n) {
    const { NX, NY, sdf, G } = this, fx = clamp((x + this.W / 2) / G, 0, NX - 1.001), fy = clamp((this.H / 2 - n) / G, 0, NY - 1.001), i = fx | 0, j = fy | 0, u = fx - i, v = fy - j, q = j * NX + i;
    return ((sdf[q] * (1 - u) + sdf[q + 1] * u) * (1 - v) + (sdf[q + NX] * (1 - u) + sdf[q + NX + 1] * u) * v - 80) / 4;
  }
  density(x, n) { const i = ((x + this.W / 2) / 16) | 0, j = ((this.H / 2 - n) / 16) | 0; return i < 0 || j < 0 || i >= this.TX || j >= this.TY ? 0 : this.wood[j * this.TX + i] / 255; }
  // the snow itself: the survey plus everything too small for it to have seen
  h(x, n) {
    const b = this.base(x, n), st = Math.hypot(this.gx, this.gn), wild = smooth(-1, 9, this.sd(x, n));
    let y = b + (1 - wild) * 0.2 * noise2(x / 24, n / 24, 7);
    if (wild > 0.01) {
      y += wild * (0.95 * noise2(x / 41, n / 41, 3) + 0.42 * noise2(x / 14.3, n / 14.3, 4) + 0.1 * noise2(x / 5.1, n / 5.1, 5));
      const crag = smooth(0.72, 1.25, st) * wild; if (crag > 0.01) { const e = noise2(x / 23, n / 23, 11), f = noise2(x / 8.3, n / 8.3, 12), r = 1.06 - Math.sqrt(e * e + 0.02), q = 1.1 - Math.sqrt(f * f + 0.06); /* ridges, but not so sharp that the drawn snow cuts their corners */ y += crag * (3.4 * r * r + 1.3 * q * q - 2.4); }
    }
    const Q = this.bank && this.bank.get(((x + 8192) >> 5) * 4096 + ((n + 8192) >> 5)); if (Q) for (const q of Q) { const a = this.heap(q, x, n, b); if (a > 0) y = Math.max(y, b + a); }
    if (this.kicks) y += this.kicks.add(x, n); if (this.whales) y += this.whales.add(x, n); if (this.track) y += this.track.add(x, n); if (this.bag) y += this.bag.add(x, n); if (this.pond) y += this.pond.add(x, n); return this.park ? y + this.park.add(x, n) : y;
  }

  /* ---------- roofs: snow you can stand on ---------- */
  // the shape of the snow on a building, the same numbers town.js draws it from
  roof(b) {
    if (b.rf) return b.rf; let P = b.p, A = 0; for (let i = 0; i < P.length; i++) { const q = P[(i + 1) % P.length]; A += P[i][0] * q[1] - q[0] * P[i][1]; } if (A > 0) P = P.slice().reverse(); const big = Math.abs(A) / 2 > 520; const hs = P.map((q) => this.h(q[0], q[1])), hi = Math.max(...hs), lo = Math.min(...hs) - 0.8, top = Math.max(lo + b.h, hi + (big ? 9 : 4.7)); if (P.length !== 4 || big) return (b.rf = { P, hs, lo, hi, top, flat: true, y: top + 0.95 });
    const len = P.map((a, i) => Math.hypot(P[(i + 1) % 4][0] - a[0], P[(i + 1) % 4][1] - a[1])), o = len[0] > len[1] ? 1 : 0, q = (i) => P[(i + o) % 4], span = Math.min(len[0], len[1]), rise = span * 0.36 + 0.5, m0 = [(q(0)[0] + q(1)[0]) / 2, (q(0)[1] + q(1)[1]) / 2], m1 = [(q(2)[0] + q(3)[0]) / 2, (q(2)[1] + q(3)[1]) / 2], L = Math.hypot(m1[0] - m0[0], m1[1] - m0[1]) || 1; const R = (b.rf = { hs, lo, hi, top, flat: false, y: top + rise + 0.58, fall: rise / (span / 2), half: span / 2 + 1.05, x: m0[0], n: m0[1], ux: (m1[0] - m0[0]) / L, un: (m1[1] - m0[1]) / L, L });
    const s = hash2(b.x | 0, b.n | 0, 8); if (s > 0.35) { const t = 0.3 + s * 0.35, q = { x: m0[0] + (m1[0] - m0[0]) * t + R.un * span * 0.14, n: m0[1] + (m1[1] - m0[1]) * t - R.ux * span * 0.14, r: 0.5, y: top, top: top + rise + 1.3, tree: true }; this.solid.push(q); if (hash2(b.x | 0, b.n | 0, 31) < 0.55) (this.flues = this.flues || []).push([q.x, q.top + 0.05, q.n, 0.05 + 0.9 * hash2(b.n | 0, b.x | 0, 5)]); } return R; // the chimney is real too, and some of them have a fire under them
  }
  skin(b, x, n) { const R = this.roof(b); return R.flat ? R.y : R.y - Math.abs((x - R.x) * R.un - (n - R.n) * R.ux) * R.fall; }
  // height of the snow on this roof straight above or below here, or null when there is no roof here
  over(b, x, n) {
    const R = this.roof(b); if (!R.flat) { const dx = x - R.x, dn = n - R.n, a = dx * R.ux + dn * R.un, c = Math.abs(dx * R.un - dn * R.ux); return a < -1.05 || a > R.L + 1.05 || c > R.half ? null : R.y - c * R.fall; }
    const dx = x - b.x, dn = n - b.n, l = Math.hypot(dx, dn), k = l > 0.8 ? 1 - 0.8 / l : 0, px = b.x + dx * k, pn = b.n + dn * k, P = R.P; let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > pn !== P[j][1] > pn && px < ((P[j][0] - P[i][0]) * (pn - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c ? R.y : null;
  }
  // the building whose roof somebody at this height is on or above, if any
  under(x, n, y) { const L = this.homesAt.get(((x + 8192) >> 6) * 4096 + ((n + 8192) >> 6)); if (!L) return null; for (const b of L) { if (Math.hypot(b.x - x, b.n - n) > b.r + 2) continue; const f = this.over(b, x, n); if (f !== null && y > f - 0.8) return b; } return null; }
  floor(x, n, y) { const b = this.under(x, n, y); return b ? Math.max(this.h(x, n), this.over(b, x, n)) : this.h(x, n); }
  // here and there the snow has banked up behind a chalet, from the hillside to the edge of its roof
  banks() {
    this.bank = new Map(); this.heaps = []; for (const b of this.homes) {
      if (b.p.length !== 4) continue; const d = this.sd(b.x, b.n); if (d < 6 || d > 75) continue; const R = this.roof(b); if (R.flat || R.L < 6) continue; const up = this.downhill(b.x, b.n, 14) + Math.PI, sd = Math.sin(up) * R.un - Math.cos(up) * R.ux > 0 ? 1 : -1, ax = R.un * sd, an = -R.ux * sd; if (ax * Math.sin(up) + an * Math.cos(up) < 0.6) continue;
      const E = R.y - R.half * R.fall, z = hash2(b.x | 0, b.n | 0, 8), along = z > 0.35 ? (0.3 + z * 0.35 > 0.48 ? 0.2 : 0.8) : 0.5, ex = R.x + R.ux * R.L * along + ax * R.half, en = R.n + R.un * R.L * along + an * R.half; /* clear of the chimney */ let q = null; for (let D = 9; D <= 30; D += 1.5) { const y = this.base(ex + ax * D, en + an * D); if (Math.abs(E - y) / D < 0.13) { q = { ex, en, ax, an, D, E, y, w: Math.min(3, R.L * 0.3) }; break; } } if (!q) continue;
      let ok = true; for (let t = -R.half * 2 - 34; t < q.D + 24 && ok; t += 2) if (t > 1 || t < -R.half * 2 - 2) for (const o of [-4, 0, 4]) { const x = ex + ax * t - an * o, n = en + an * t + ax * o; if (this.home(x, n) || this.density(x, n) > 0.3 || (t > 0 && t < q.D + 7 && this.sd(x, n) < 1.5)) ok = false; } if (!ok || this.heaps.some((h) => Math.hypot(h.ex - ex, h.en - en) < 90)) continue; this.heaps.push(q); 
      for (let i = (Math.min(ex, ex + ax * q.D) - 9 + 8192) >> 5; i <= (Math.max(ex, ex + ax * q.D) + 9 + 8192) >> 5; i++) for (let j = (Math.min(en, en + an * q.D) - 9 + 8192) >> 5; j <= (Math.max(en, en + an * q.D) + 9 + 8192) >> 5; j++) { const k = i * 4096 + j, a = this.bank.get(k); if (a) a.push(q); else this.bank.set(k, [q]); }
    }
  }
  heap(q, x, n, b) { const dx = x - q.ex, dn = n - q.en, t = dx * q.ax + dn * q.an, o = Math.abs(dx * q.an - dn * q.ax); if (t < -1.6 || t > q.D + 5 || o > q.w + 3.6) return 0; const y = t < 0 ? q.E - 0.62 * smooth(0, -0.5, t) : lerp(q.E, q.y, Math.min(1, t / q.D)); return (y - b) * (1 - smooth(q.w, q.w + 3.6, o)) * (1 - smooth(q.D, q.D + 5, t)); }
  slope(x, n, e = 2) { return [(this.h(x + e, n) - this.h(x - e, n)) / (2 * e), (this.h(x, n + e) - this.h(x, n - e)) / (2 * e)]; }
  downhill(x, n, e = 6) { const [a, b] = this.slope(x, n, e); return Math.atan2(-a, -b); }

  /* ---------- finding things ---------- */
  index() {
    // pistes by square, so "which run is this?" is quick
    this.near = new Map(); const put = (k, v) => { const a = this.near.get(k); if (a) a.push(v); else this.near.set(k, [v]); };
    for (const r of this.runs) r.p.forEach((p, i) => put(((p[0] + 8192) >> 6) * 4096 + ((p[1] + 8192) >> 6), [r, i]));
    this.homesAt = new Map(); for (const b of this.homes) { const R = b.r + 6; for (let i = (b.x - R + 8192) >> 6; i <= (b.x + R + 8192) >> 6; i++) for (let j = (b.n - R + 8192) >> 6; j <= (b.n + R + 8192) >> 6; j++) { const k = i * 4096 + j, a = this.homesAt.get(k); if (a) a.push(b); else this.homesAt.set(k, [b]); } }
  }
  // the nearest point of any piste within about 90 m: {run, i, d}
  piste(x, n, want) {
    let best = null, bd = 1e9; const I = (x + 8192) >> 6, J = (n + 8192) >> 6;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [r, i] of this.near.get((I + a) * 4096 + J + b) || []) { if (want && !want(r)) continue; const d = Math.hypot(r.p[i][0] - x, r.p[i][1] - n) - r.w[i]; if (d < bd) { bd = d; best = { run: r, i, d }; } }
    return best;
  }
  /* trees and rocks grow from the wood map, 32 m square by 32 m square, always the same ones */
  cell(ci, cj) {
    const k = ci * 4096 + cj; let c = this.cells.get(k); if (c) return c; c = []; this.cells.set(k, c); if (this.cells.size > 9000) { let i = 0; for (const q of this.cells.keys()) { this.cells.delete(q); if (++i > 2500) break; } this.cells.set(k, c); }
    const x0 = ci * 32 - this.W / 2, n0 = cj * 32 - this.H / 2;
    for (let q = 0; q < 14; q++) {
      const a = hash2(ci * 17 + q, cj, 91), b = hash2(ci, cj * 19 + q, 92), r = hash2(ci + q * 311, cj - q * 73, 93), x = x0 + (((q % 4) + a) / 4) * 32, n = n0 + ((((q / 4) | 0) + b) / 3.6) * 32;
      if (!this.inside(x, n, 30)) continue; const d = this.density(x, n);
      if (this.heaps && this.heaps.length && this.heap1(x, n)) continue; if (r < d * 0.92 && this.sd(x, n) > 4.5) c.push({ x, n, s: 0.72 + 0.75 * hash2(ci - q, cj + q * 7, 94), k: hash2(q, ci * 3 + cj, 95), tree: true, l: noise2(x * 0.0052, n * 0.0052, 77) > 0.12 && this.base(x, n) > 1250 }); /* l: a grove of larches */
      else if (d < 0.2 && r > 0.955 && this.sd(x, n) > 7) { const y = this.base(x, n), st = Math.hypot(this.gx, this.gn); if (y > 1750 && r > 1.03 - 0.075 * Math.min(1.4, st * 1.6)) c.push({ x, n, s: 0.6 + 2.6 * a * a, k: b, tree: false }); }
    }
    for (const t of c) { t.r = t.tree ? 0.2 + 0.12 * t.s : t.s * 0.86; t.y = this.h(t.x, t.n); t.top = t.y + (t.tree ? 8.4 : 0.95) * t.s; }
    return c;
  }
  heap1(x, n) { const Q = this.bank.get(((x + 8192) >> 5) * 4096 + ((n + 8192) >> 5)); if (Q) for (const q of Q) { const dx = x - q.ex, dn = n - q.en, t = dx * q.ax + dn * q.an, o = Math.abs(dx * q.an - dn * q.ax); if (t > -3 && t < q.D + 16 && o < q.w + 4.5) return true; } return false; }
  // everything solid within reach of a skier
  *around(x, n) {
    const i = Math.floor((x + this.W / 2) / 32), j = Math.floor((n + this.H / 2) / 32), u = (x + this.W / 2) / 32 - i, v = (n + this.H / 2) / 32 - j;
    for (let a = u < 0.15 ? -1 : 0; a <= (u > 0.85 ? 1 : 0); a++) for (let b = v < 0.15 ? -1 : 0; b <= (v > 0.85 ? 1 : 0); b++) yield* this.cell(i + a, j + b);
    const I = (x + 8192) >> 5, J = (n + 8192) >> 5; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const q = this.posts.get((I + a) * 4096 + J + b); if (q) yield* q; }
  }
  // the top of a building, part-way up its roof
  lid(b) { if (b.lid !== undefined) return b.lid; const p = b.p; let A = 0, lo = 1e9, hi = -1e9; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length], y = this.h(p[i][0], p[i][1]); A += p[i][0] * q[1] - q[0] * p[i][1]; lo = Math.min(lo, y); hi = Math.max(hi, y); } const big = Math.abs(A) / 2 > 520; return (b.lid = Math.max(lo - 0.8 + b.h, hi + (big ? 9 : 4.7)) + (big ? 0.6 : 1.3)); }
  // the wall of a building nearer than r: which way is out (nx, nn), and how far there is to go to be clear of it
  wall(x, n, r) {
    let best = null; for (const b of this.homesAt.get(((x + 8192) >> 6) * 4096 + ((n + 8192) >> 6)) || []) {
      if (Math.hypot(b.x - x, b.n - n) > b.r + r) continue; const p = b.p; let c = false, d = 1e9, ex = 0, en = 0, wx = 0, wn = 0, A = 0;
      for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[j], q = p[i], ux = q[0] - a[0], un = q[1] - a[1], L = ux * ux + un * un; A += a[0] * q[1] - q[0] * a[1]; if (L < 1e-6) continue; if (q[1] > n !== a[1] > n && x < (ux * (n - a[1])) / un + a[0]) c = !c; const t = clamp(((x - a[0]) * ux + (n - a[1]) * un) / L, 0, 1), px = x - a[0] - ux * t, pn = n - a[1] - un * t, e = Math.hypot(px, pn); if (e < d) { d = e; ex = px; en = pn; wx = un; wn = -ux; } }
      if (!c && d >= r) continue; let l = Math.hypot(ex, en); if (l < 1e-3) { const s = A > 0 ? 1 : -1; ex = wx * s; en = wn * s; l = Math.hypot(ex, en) || 1; } else if (c) { ex = -ex; en = -en; } const depth = c ? d + r : r - d; if (!best || depth > best.depth) best = { b, nx: ex / l, nn: en / l, depth, inside: c };
    } return best;
  }
  // is this inside a building? returns the building
  home(x, n) {
    for (const b of this.homesAt.get(((x + 8192) >> 6) * 4096 + ((n + 8192) >> 6)) || []) { if (Math.hypot(b.x - x, b.n - n) > b.r + 0.6) continue; let c = false; const p = b.p; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > n !== p[j][1] > n && x < ((p[j][0] - p[i][0]) * (n - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; if (c) return b; }
    return null;
  }
}
