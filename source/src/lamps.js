/* lamps.js: the resort's own lights. Floodlight masts at the stations, the races, the snow park and down the home runs, and street
   lamps in the villages. They come on at dusk. Each 16 m square of the map knows which lamp is brightest there, so any number of
   lamps costs the graphics chip the same as one, and everything near them is lit: snow, tracks, people, trees, ropes, falling flakes. */
import * as THREE from 'three';
const G = window.G, { clamp, smooth, hash2 } = G, { Shape } = G, U = G.U, CELL = G.LAMPS.CELL;
const { BIG, STREET } = G.LAMPS;

export class Lamps {
  constructor(M, scene, races, lit) { this.M = M; this.all = []; this.scene = scene; this.races = races; this.grid = new Map(); this.plan(); this.bake(); this.build(lit); }
  // room for a mast here? off the piste, clear of walls, trees and other masts
  put(x, n, T, face, gap, off = 1.6) {
    const M = this.M; if (!M.inside(x, n, 70) || M.sd(x, n) < off || M.home(x, n) || M.wall(x, n, T === BIG ? 1.6 : 0.8)) return false; for (const o of M.around(x, n)) if (Math.hypot(o.x - x, o.n - n) < o.r + 1.2) return false;
    const I = Math.floor(x / 64), J = Math.floor(n / 64); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const o of this.grid.get((I + a) * 4096 + J + b) || []) if (Math.hypot(o.x - x, o.n - n) < gap) return false;
    const y = M.h(x, n), l = { x, n, y, T, face, top: y + T.h }; this.all.push(l); const k = I * 4096 + J, g = this.grid.get(k); if (g) g.push(l); else this.grid.set(k, [l]); return true;
  }
  plan() {
    const M = this.M, R = (e, x, n) => Math.atan2(e[0] - x, e[1] - n);
    // beside every station: the nearest free spot around it
    for (const l of M.lifts) for (const e of [l.a, l.b]) { let done = false; for (const q of [11, 14, 18, 23]) { for (let i = 0; i < 12 && !done; i++) { const a = l.yaw + Math.PI / 2 + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI) / 6, x = e[0] + Math.sin(a) * q, n = e[1] + Math.cos(a) * q; done = this.put(x, n, BIG, R(e, x, n), 34); } if (done) break; } }
    const side = (r, i, sd, off) => { const a = r.p[Math.max(0, i - 2)], b = r.p[Math.min(r.p.length - 1, i + 2)], h = Math.atan2(b[0] - a[0], b[1] - a[1]), d = r.w[i] + off; return [r.p[i][0] + Math.cos(h) * sd * d, r.p[i][1] - Math.sin(h) * sd * d]; };
    const along = (r, from, to, step) => { let next = from, sd = 1; for (let i = 1; i < r.p.length - 1; i++) { if (r.s[i] < next || r.s[i] > to) continue; for (const off of [2.4, 4, 6.5]) { const [x, n] = side(r, i, sd, off); if (this.put(x, n, BIG, R(r.p[i], x, n), 30)) break; } next = r.s[i] + step; sd = -sd; } };
    // the start and finish of every race
    for (const c of this.races.all) for (const e of [c.start, c.fin]) for (const sd of [-1, 1]) { const q = M.piste(e.x, e.n); if (q) for (const off of [2.4, 4.5, 7]) { const [x, n] = side(q.run, q.i, sd, off); if (this.put(x, n, BIG, R([e.x, e.n], x, n), 22)) break; } }
    // the last stretch of the pistes that come home to a village
    const lived = (x, n) => { let c = 0; for (const b of M.homes) if (Math.hypot(b.x - x, b.n - n) < 170) c++; return c; };
    for (const r of M.runs) { if (r.park || r.len < 250) continue; const e = r.p[r.p.length - 1], c = lived(...e); if (c > 5) along(r, Math.max(20, r.len - 650), r.len, 52); }
    // the snow park, both sides
    if (M.park) for (let d = 10; d < M.park.L; d += 56) for (const s of [-1, 1]) for (const o of [22, 26, 30]) { const [x, n] = M.park.at(d + (s > 0 ? 28 : 0), s * o); if (this.put(x, n, BIG, R(M.park.at(d + (s > 0 ? 28 : 0), 0), x, n), 26, -3)) break; }
    // street lamps, between houses that stand together
    const near = new Map(), at = (x, n) => Math.floor(x / 80) * 4096 + Math.floor(n / 80); for (const b of M.homes) { const k = at(b.x, b.n), a = near.get(k); if (a) a.push(b); else near.set(k, [b]); }
    for (const b of M.homes) { let c = 0; for (let i = -1; i <= 1 && c < 3; i++) for (let j = -1; j <= 1 && c < 3; j++) for (const o of near.get(at(b.x + i * 80, b.n + j * 80)) || []) if (o !== b && Math.hypot(o.x - b.x, o.n - b.n) < 75 && ++c > 2) break; if (c < 2) continue; const s = hash2(b.x | 0, b.n | 0, 21) * G.TAU; for (let i = 0; i < 6; i++) { const a = s + (i / 6) * G.TAU, q = b.r + 2.6, x = b.x + Math.sin(a) * q, n = b.n + Math.cos(a) * q; if (this.put(x, n, STREET, a, 27, 1.2)) break; } }
    for (const l of this.all) M.solid.push({ x: l.x, n: l.n, r: l.T === BIG ? 0.3 : 0.16, y: l.y, top: l.top, tree: true });
  }
  bake() {
    const M = this.M, W = Math.ceil(M.W / CELL), H = Math.ceil(M.H / CELL), d = new Uint8Array(W * H * 4), best = new Float32Array(W * H), hx = M.W / 2, hz = M.H / 2;
    for (const l of this.all) { const R = l.T.reach, z = -l.n, i0 = Math.floor((l.x + hx - R) / CELL), i1 = Math.floor((l.x + hx + R) / CELL), j0 = Math.floor((z + hz - R) / CELL), j1 = Math.floor((z + hz + R) / CELL);
      for (let j = Math.max(0, j0); j <= Math.min(H - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(W - 1, i1); i++) { const cx = (i + 0.5) * CELL - hx, cz = (j + 0.5) * CELL - hz, dx = Math.max(0, Math.abs(l.x - cx) - 5), dz = Math.max(0, Math.abs(z - cz) - 5), dy = clamp(l.top - M.base(cx, -cz), 1, 40), a = 1 - (dx * dx + dz * dz + dy * dy) / (R * R), e = a <= 0 ? 0 : a * a * (0.3 + (0.7 * dy) / Math.hypot(dx, dy, dz)) * (l.T === BIG ? 1 : 0.65), q = j * W + i; if (e <= best[q]) continue; best[q] = e; d[q * 4] = clamp(Math.round((l.x - cx) * 2) + 128, 0, 255); d[q * 4 + 1] = clamp(Math.round((z - cz) * 2) + 128, 0, 255); d[q * 4 + 2] = Math.round((l.top % 128) * 2) & 255; d[q * 4 + 3] = l.T.kind; } }
    const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; U.tLamp.value = t; U.uLampAt.value.set(CELL, hx, hz, 0);
  }
  build(lit) {
    const big = new Shape(), st = new Shape(), glassB = new Shape(), glassS = new Shape(); big.cyl(0.11, 0.21, BIG.h + 0.6, 10, '#8f97a3', 0, BIG.h / 2 - 0.3, 0); big.box(0.8, 0.5, 0.8, '#a9aeb6', 0, 0.05, 0); big.box(2.7, 0.12, 0.12, '#7d8590', 0, BIG.h - 0.1, 0.1); big.box(2.1, 0.1, 0.1, '#7d8590', 0, BIG.h - 0.75, 0.1);
    for (const [x, y] of [[-1.05, 0.1], [-0.35, 0.1], [0.35, 0.1], [1.05, 0.1], [-0.7, -0.55], [0.7, -0.55]]) { big.box(0.56, 0.46, 0.2, '#2b2f36', x, BIG.h + y, 0.28, 0.7); glassB.box(0.48, 0.38, 0.02, '#ffffff', x, BIG.h + y - 0.066, 0.365, 0.7); }
    st.cyl(0.05, 0.085, STREET.h + 0.3, 8, '#2b2f36', 0, STREET.h / 2 - 0.2, 0); st.box(0.42, 0.06, 0.42, '#2b2f36', 0, STREET.h + 0.42, 0); st.box(0.3, 0.05, 0.3, '#2b2f36', 0, STREET.h - 0.02, 0); st.box(0.5, 0.09, 0.5, '#f4f7fc', 0, STREET.h + 0.49, 0); for (const x of [-0.14, 0.14]) for (const z of [-0.14, 0.14]) st.box(0.025, 0.42, 0.025, '#2b2f36', x, STREET.h + 0.2, z); glassS.box(0.25, 0.38, 0.25, '#ffffff', 0, STREET.h + 0.2, 0);
    const face = (c) => { const m = new THREE.ShaderMaterial({ uniforms: { ...U, uC: { value: new THREE.Color(c) } }, vertexShader: G.LIT + 'varying vec3 vL; void main() { vec4 p = modelMatrix * instanceMatrix * vec4(position, 1.); vL = litAt(p.xyz, .5); gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader: 'varying vec3 vL; uniform vec3 uC; uniform float uLampK; void main() { gl_FragColor = linearToOutputTexel(vec4(mix(vL * .5, uC, uLampK), 1.)); }' }); return m; }; // the lamp itself, which really does shine
    const inst = (s, m, n, sh) => { const q = new THREE.InstancedMesh(s.geo(), m, n); q.count = 0; q.frustumCulled = false; q.castShadow = !!sh; this.scene.add(q); return q; }; this.kinds = [[BIG, inst(big, lit, 150, true), inst(glassB, face('#fffaf0'), 150)], [STREET, inst(st, lit, 150, true), inst(glassS, face('#ffd9a0'), 150)]];
    // the glow round each one, which is all you see of them from across the valley
    const P = [], K = []; for (const l of this.all) { P.push(l.x, l.top + (l.T === BIG ? -0.2 : 0.2), -l.n); K.push(l.T.kind, hash2(l.x | 0, l.n | 0, 3)); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('kind', new THREE.Float32BufferAttribute(K, 2));
    this.glow = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { ...U, uPx: { value: 800 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute vec2 kind; uniform float uPx, uLampK, uSnow, uFogD; varying float vA; varying vec3 vC; void main() { vec4 m = viewMatrix * vec4(position, 1.); float d = length(m.xyz), big = kind.x < 1.5 ? 1. : 0.; gl_Position = projectionMatrix * vec4(m.xyz * (1. - min(.02, 1.2 / d)), 1.); float s = uPx * mix(1.5, 2.6, big) * (1. + uSnow * 1.2) / max(d, 1.); gl_PointSize = clamp(s, 2.4, 170.); vA = smoothstep(kind.y * .5, kind.y * .5 + .3, uLampK) * exp(-pow(d * uFogD, 1.35)) * mix(.65, 1., big) * min(1., .35 + s * .12) * smoothstep(1., 7., d); vC = mix(vec3(1., .72, .40), vec3(1., .95, .84), big); if (vA < .004) gl_Position = vec4(2., 2., 2., 1.); }',
      fragmentShader: 'varying float vA; varying vec3 vC; void main() { float r = length(gl_PointCoord - .5) * 2.; float a = exp(-r * r * 34.) * .9 + pow(max(0., 1. - r), 2.6) * .30; gl_FragColor = vec4(vC * a * vA, 1.); }' })); this.glow.frustumCulled = false; this.glow.renderOrder = 14; this.scene.add(this.glow);
  }
  update(x, n, dark, h, fov) {
    const k = smooth(0.3, 0.75, dark); U.uLampK.value = k; this.glow.visible = k > 0.01; this.glow.material.uniforms.uPx.value = h / Math.tan((fov * Math.PI) / 360) / 2;
    if (this.x !== undefined && Math.hypot(x - this.x, n - this.n) < 40) return; this.x = x; this.n = n; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), o = new THREE.Vector3(1, 1, 1);
    for (const [T, a, b] of this.kinds) { const L = this.all.filter((l) => l.T === T && Math.hypot(l.x - x, l.n - n) < (T === BIG ? 1100 : 600)).sort((p, r) => Math.hypot(p.x - x, p.n - n) - Math.hypot(r.x - x, r.n - n)).slice(0, 150); L.forEach((l, i) => { m.compose(new THREE.Vector3(l.x, l.y, -l.n), q.setFromAxisAngle(up, Math.PI - l.face), o); a.setMatrixAt(i, m); b.setMatrixAt(i, m); }); a.count = b.count = L.length; G.sent(a); G.sent(b); G.refill && (G.refill(a, L.length), G.refill(b, L.length)); }
  }
}
