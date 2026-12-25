/* route.js: finding the way down. Every piste is cut into short steps, joined where one meets another, and the quickest way between
   two places is worked out over the lot. Going up costs dearly, so it only ever takes you down. */
const STEP = 4;
export class Routes {
  constructor(M) { this.M = M; }
  build() {
    const M = this.M, N = (this.nodes = []), grid = (this.grid = new Map()), out = (this.out = []); const put = (r, i) => { const [x, n] = r.p[i], k = N.length; N.push({ x, n, y: M.h(x, n), r, i, w: r.w[i] }); out.push([]); const c = ((x + 8192) >> 6) * 512 + ((n + 8192) >> 6), g = grid.get(c); if (g) g.push(k); else grid.set(c, [k]); return k; };
    for (const r of M.runs) { if (r.park || r.p.length < 3) continue; let a = put(r, 0); for (let i = STEP; ; i += STEP) { const e = Math.min(i, r.p.length - 1), b = put(r, e); this.join(a, b, r.s[N[b].i] - r.s[N[a].i]); a = b; if (e === r.p.length - 1) break; } }
    for (let k = 0; k < N.length; k++) { const a = N[k]; for (const j of this.near(a.x, a.n, 30)) if (j > k && N[j].r !== a.r) { const b = N[j], d = Math.hypot(a.x - b.x, a.n - b.n); if (d < Math.min(30, 9 + a.w * 0.7 + b.w * 0.7)) this.join(k, j, Math.max(d, 1), 1.5); } }
    this.rides = new Map(); for (const l of M.lifts) { const a = this.at(l.a[0], l.a[1], 130), b = this.at(l.b[0], l.b[1], 130); if (a < 0 || b < 0) continue; const e = [b, 45 + l.dist / 6, l], q = this.rides.get(a); if (q) q.push(e); else this.rides.set(a, [e]); }
    this.via = new Array(N.length).fill(null); this.t = new Float32Array(N.length); this.len = new Float32Array(N.length); this.up = new Float32Array(N.length); this.prev = new Int32Array(N.length); return this;
  }
  join(a, b, d, k = 1) { const A = this.nodes[a], B = this.nodes[b]; this.out[a].push([b, d, this.cost(d, B.y - A.y) * k, Math.max(0, B.y - A.y)]); this.out[b].push([a, d, this.cost(d, A.y - B.y) * k, Math.max(0, A.y - B.y)]); }
  // seconds for a stretch: how quickly you would really ski it
  cost(d, up) { const g = -up / Math.max(1, d); return up > 0.4 ? d / 1.6 + up * 3 : d / (g > 0.3 ? 17 : g > 0.16 ? 15 : g > 0.09 ? 12 : g > 0.04 ? 8 : 4); }
  near(x, n, R) { const L = [], a0 = (x - R + 8192) >> 6, a1 = (x + R + 8192) >> 6, b0 = (n - R + 8192) >> 6, b1 = (n + R + 8192) >> 6; for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) for (const k of this.grid.get(a * 512 + b) || []) if ((this.nodes[k].x - x) ** 2 + (this.nodes[k].n - n) ** 2 < R * R) L.push(k); return L; }
  // from here to everywhere. stops when `to` is reached, or when a way takes longer than `most` seconds
  from(x, n, to = -1, lifts = false, most = 3000) {
    if (!this.nodes) this.build(); const { t, len, up, prev, nodes, out } = this, y = this.M.h(x, n); t.fill(1e9); prev.fill(-1); this.via.fill(null); const H = [], push = (k) => { let i = H.length; H.push(k); while (i) { const p = (i - 1) >> 1; if (t[H[p]] <= t[H[i]]) break; [H[p], H[i]] = [H[i], H[p]]; i = p; } }, pop = () => { const r = H[0], e = H.pop(); if (H.length) { H[0] = e; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= H.length) break; if (c + 1 < H.length && t[H[c + 1]] < t[H[c]]) c++; if (t[H[i]] <= t[H[c]]) break; [H[c], H[i]] = [H[i], H[c]]; i = c; } } return r; };
    for (const R of [45, 110, 260]) { for (const k of this.near(x, n, R)) { const q = nodes[k], d = Math.hypot(q.x - x, q.n - n); t[k] = d / 7 + Math.max(0, q.y - y) * 3 + 0.01; len[k] = d; up[k] = Math.max(0, q.y - y); push(k); } if (H.length) break; }
    const done = (this.done = new Uint8Array(nodes.length)); while (H.length) { const a = pop(); if (done[a]) continue; done[a] = 1; if (a === to || t[a] > most) break; for (const [b, d, c, u] of out[a]) if (t[a] + c < t[b]) { t[b] = t[a] + c; len[b] = len[a] + d; up[b] = up[a] + u; prev[b] = a; this.via[b] = null; push(b); } if (lifts) for (const [b, c, l] of this.rides.get(a) || []) if (t[a] + c < t[b]) { t[b] = t[a] + c; len[b] = len[a] + l.dist; up[b] = up[a]; prev[b] = a; this.via[b] = l; push(b); } } return this;
  }
  // the piste point closest to a place
  at(x, n, R = 120) { if (!this.nodes) this.build(); let b = -1, d = R; for (const k of this.near(x, n, R)) { const q = Math.hypot(this.nodes[k].x - x, this.nodes[k].n - n); if (q < d) { d = q; b = k; } } return b; }
  // the way itself, every point of every piste on it, ready to follow. where it takes a lift, the point at the bottom carries it
  path(to) { const K = []; for (let k = to; k >= 0; k = this.prev[k]) K.push(k); K.reverse(); const P = [], N = this.nodes; K.forEach((k, j) => { const q = N[k], o = j ? N[K[j - 1]] : null, l = this.via[k]; if (l) { const a = [l.a[0], l.a[1]]; a.lift = l; P.push(a, [l.b[0], l.b[1]]); } else if (o && o.r === q.r) { const s = Math.sign(q.i - o.i); for (let i = o.i + s; i !== q.i; i += s) P.push(q.r.p[i]); } P.push([q.x, q.n]); }); return P; }
}
