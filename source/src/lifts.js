/* lifts.js: the real lifts between their real stations. Chairs hang from a bent hanger and a hoop that goes round the seat, so
   nothing passes through whoever is sitting there. The cable runs up, round the big wheel, and down again, and so do the chairs. */
import * as THREE from 'three';
const G = window.G, { lerp, clamp, smooth, hash2, TAU } = G, { Shape, M4 } = G, V3 = THREE.Vector3;
const AIR = { chair_lift: 1, gondola: 2, cable_car: 3 };
const STEEL = '#b9c0c9', DARK = '#4d5561', BLACK = '#1b1d22', RED = '#d3202f', SNOW = '#f4f7fc';
const PITCH = 0.52, SEAT = -2.7, DROP = 3.24, HOOP = -1.4, PIVOT = [0, -2.16, 0.44], UP = 1.27; // how far apart people sit; seat, feet and hoop below the cable; where the safety bar turns, and how far

/* ---------- bent tubes ---------- */
function round(P, rad, k = 4) { // a line with its corners rounded off
  const o = [P[0]]; for (let i = 1; i < P.length - 1; i++) { const a = new V3(...P[i - 1]), b = new V3(...P[i]), c = new V3(...P[i + 1]), r = Array.isArray(rad) ? rad[i - 1] : rad, u = a.clone().sub(b), v = c.clone().sub(b), ru = Math.min(r, u.length() * 0.49), rv = Math.min(r, v.length() * 0.49), s = b.clone().addScaledVector(u.normalize(), ru), e = b.clone().addScaledVector(v.normalize(), rv); for (let q = 0; q <= k; q++) { const t = q / k; o.push(s.clone().multiplyScalar((1 - t) * (1 - t)).addScaledVector(b, 2 * t * (1 - t)).addScaledVector(e, t * t).toArray()); } }
  o.push(P[P.length - 1]); return o;
}
function tube(P, r, sides = 7) {
  const p = P.map((q) => new V3(...q)), n = p.length, pos = [], nor = [], idx = [], T = new V3(), last = new V3(), N = new V3(), B = new V3(), q = new THREE.Quaternion();
  for (let i = 0; i < n; i++) {
    T.subVectors(p[Math.min(n - 1, i + 1)], p[Math.max(0, i - 1)]).normalize();
    if (!i) N.set(Math.abs(T.x) > 0.8 ? 0 : 1, Math.abs(T.x) > 0.8 ? 1 : 0, 0).addScaledVector(T, -(Math.abs(T.x) > 0.8 ? T.y : T.x)).normalize(); else N.applyQuaternion(q.setFromUnitVectors(last, T)).addScaledVector(T, -N.dot(T)).normalize(); last.copy(T); B.crossVectors(T, N);
    for (let j = 0; j < sides; j++) { const a = (j / sides) * TAU, x = Math.cos(a), y = Math.sin(a), nx = N.x * x + B.x * y, ny = N.y * x + B.y * y, nz = N.z * x + B.z * y; pos.push(p[i].x + nx * r, p[i].y + ny * r, p[i].z + nz * r); nor.push(nx, ny, nz); if (i) { const c = i * sides + j, d = i * sides + ((j + 1) % sides), e = c - sides, f = d - sides; idx.push(e, f, c, f, d, c); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
const pipe = (s, P, r, c, rad = 0.12, sides = 7, k = 4) => s.add(tube(P.length > 2 ? round(P, rad, k) : P, r, sides), c);
const mirror = (P) => P.map(([x, y, z]) => [-x, y, z]);

/* ---------- what hangs from the cable. 0, 0, 0 is the cable; the way it travels is -z; the pylon is on the left ---------- */
const width = (n) => n * PITCH + 0.06;
function hanger(s, to, z) { // out round the wheels of the pylons, down, and back in
  pipe(s, [[0.05, to + 0.02, z], [0.3, to + 0.09, z * 0.9], [0.42, to + 0.42, z * 0.55], [0.42, -0.42, 0], [0.3, -0.12, 0], [0.02, -0.01, 0]], 0.036, STEEL, [0.1, 0.16, 0.2, 0.12], 8);
  s.box(0.13, 0.15, 0.36, DARK, 0.02, 0.0, 0); s.box(0.09, 0.1, 0.16, STEEL, 0.1, 0.05, 0); s.cyl(0.035, 0.035, 0.42, 8, DARK, 0.02, 0.07, 0, Math.PI / 2, 0, 0);
}
function chair(n, bubble) {
  const s = new Shape().neat(), W = width(n), B = W / 2 + 0.1, T = B - 0.13, H = bubble ? -1.12 : HOOP, A = W / 2 + 0.03; hanger(s, H, 0.13);
  // the hoop: under one end of the seat, up its back, over the top and down the other side
  pipe(s, [[-B + 0.02, -2.87, -0.2], [-B, -2.9, 0.42], [-B, -2.0, 0.5], [-T, H, 0.13], [T, H, 0.13], [B, -2.0, 0.5], [B, -2.9, 0.42], [B - 0.02, -2.87, -0.2]], 0.034, STEEL, [0.2, 0.3, 0.3, 0.3, 0.3, 0.2], 8, 5);
  s.box(0.24, 0.2, 0.13, STEEL, 0, H, 0.13).box(0.09, 0.09, 0.012, '#1f3f7a', 0, H + 0.01, 0.2).box(0.09, 0.09, 0.012, '#1f3f7a', 0, H + 0.01, 0.06); for (const k of [-1, 1]) s.box(0.34, 0.05, 0.02, STEEL, k * 0.28, H - 0.045, 0.13); // the clamp, its number plate, and two stiffening fins
  for (const z of [-0.12, 0.3]) s.rod(-B, -2.84, z, B, -2.84, z, 0.02, STEEL, 6);
  // the seat: one cushion each, with a rounded front
  for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * PITCH; s.box(PITCH - 0.018, 0.075, 0.44, BLACK, x, SEAT - 0.04, 0.09); s.cyl(0.04, 0.04, PITCH - 0.018, 8, BLACK, x, SEAT - 0.042, -0.13, 0, 0, Math.PI / 2); s.box(PITCH - 0.06, 0.02, 0.4, DARK, x, SEAT - 0.09, 0.09); }
  // the back: black slats on thin ribs
  for (let i = 0; i < 6; i++) s.box(W, 0.05, 0.018, BLACK, 0, -2.55 + i * 0.078, 0.415 + i * 0.016, -0.2); for (let i = 0; i <= n; i++) { const x = (i - n / 2) * PITCH; s.rod(x, -2.78, 0.36, x, -2.1, 0.515, 0.011, STEEL, 5); } s.rod(-B, -2.09, 0.51, B, -2.09, 0.51, 0.019, STEEL, 6);
  // the armrests: a black loop at each end
  const L = [[A, -2.42, 0.44], [A, -2.42, -0.17], [A, -2.69, -0.26], [A, -2.82, -0.1]]; pipe(s, L, 0.024, BLACK, [0.1, 0.08], 7, 4); pipe(s, mirror(L), 0.024, BLACK, [0.1, 0.08], 7, 4);
  return s.geo();
}
// the safety bar, drawn as it lies across your lap, from the point it turns about. Raised, it stops just under the hoop
function safety(n) {
  const s = new Shape().neat(), C = width(n) / 2 + 0.065; pipe(s, [[-C, 0.0, 0.0], [-C, -0.09, -0.4], [-C + 0.03, -0.17, -0.79], [C - 0.03, -0.17, -0.79], [C, -0.09, -0.4], [C, 0, 0]], 0.017, STEEL, [0.12, 0.13, 0.13, 0.12], 7, 4);
  for (const k of [-1, 1]) s.cyl(0.036, 0.036, 0.06, 8, DARK, k * C, 0, 0, 0, 0, Math.PI / 2); const h = Math.max(2, Math.round(n / 2)); for (let i = 0; i < h; i++) s.box(0.045, 0.028, 0.17, BLACK, (i - (h - 1) / 2) * (n > 4 ? 1.04 : 0.86) + 0.0, -0.145, -0.72, 0.28); return s.geo();
}
// the bubble: part of a drum that turns about the same place, so it swings up under the hoop and away behind
const DOME = { y: -2.08, z: 0.22, r: 0.88, a: -0.28, b: 1.72 };
function dome(n, solid) {
  const W = width(n) / 2 + 0.03, N = 14, { r, a, b } = DOME, at = (i, x, e = 0) => { const q = lerp(a, b, i / N); return [x, Math.sin(q) * (r + e), -Math.cos(q) * (r + e)]; };
  if (solid) { const s = new Shape().neat(); for (const x of [-W, 0, W]) { const P = []; for (let i = 0; i <= N; i++) P.push(at(i, x)); s.add(tube(P, 0.014, 5), DARK); } for (const i of [0, N]) s.rod(...at(i, -W), ...at(i, W), 0.016, DARK, 5); for (const x of [-W, W]) s.rod(x, 0, 0, ...at(4, x), 0.015, DARK, 5); return s.geo(); }
  const p = [], m = [], ix = []; for (let i = 0; i <= N; i++) for (const x of [-W, W]) { p.push(...at(i, x)); const q = at(i, 0); m.push(0, q[1] / r, q[2] / r); } for (let i = 0; i < N; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(m, 3)); g.setIndex(ix); return g;
}
// a chair too far off to see properly: four seats wide, stretched to fit
function plain() { const s = new Shape().neat(), W = width(4), B = W / 2 + 0.08; s.box(0.07, 1.3, 0.07, STEEL, 0.3, -0.75, 0.04); s.box(B * 2 - 0.2, 0.07, 0.07, STEEL, 0, HOOP, 0.13); for (const k of [-1, 1]) s.box(0.07, 1.5, 0.07, STEEL, k * B, -2.12, 0.34); s.box(W, 0.1, 0.5, BLACK, 0, SEAT - 0.05, 0.1); s.box(W, 0.42, 0.04, '#2c3038', 0, -2.34, 0.45); return s.geo(); }
function passenger() { const s = new Shape().neat(); s.box(0.4, 0.56, 0.28, '#ffffff', 0, -2.36, 0.1); s.box(0.23, 0.26, 0.25, '#d9d9d9', 0, -1.92, 0.04); s.box(0.34, 0.16, 0.5, '#33353b', 0, -2.6, -0.18); s.box(0.3, 0.5, 0.16, '#33353b', 0, -2.86, -0.42); s.box(0.26, 0.04, 1.5, '#cfd3da', 0, -3.17, -0.48); return s.geo(); }

/* ---------- cabins ---------- */
// a rounded cabin. bands: where the windows run, as parts of its height from -0.5 to 0.5
function pod(W, H, D, c, dy, c2, o = {}) {
  const bands = o.bands || [[-0.127, 0.29]], A = [[-0.5, 0.5], [-0.47, 0.74], [-0.36, 0.92], [-0.13, 1], [0.29, 0.965], [0.4, 0.9], [0.47, 0.7], [0.5, 0.3]], wide = (y) => { let i = 1; while (i < A.length - 1 && A[i][0] < y) i++; const a = A[i - 1], b = A[i]; return lerp(a[1], b[1], clamp((y - a[0]) / (b[0] - a[0]), 0, 1)); };
  const E = 0.003, Y = [...new Set([...A.map((q) => q[0]), ...bands.flatMap(([a, b]) => [a - E, a + E, b - E, b + E])])].sort((a, b) => a - b), N = 32, inside = (y) => bands.some(([a, b]) => y > a && y < b), pt = (y, a) => { const e = o.e || 0.42, x = Math.cos(a), z = Math.sin(a), k = wide(y) * (inside(y) ? 0.985 : 1); return [Math.sign(x) * Math.abs(x) ** e * W * 0.5 * k, dy + y * H, Math.sign(z) * Math.abs(z) ** e * D * 0.5 * k]; };
  const s = new Shape().neat(), P = []; for (let i = 0; i < Y.length - 1; i++) for (let j = 0; j < N; j++) { const a = (j / N) * TAU, b = ((j + 1) / N) * TAU, q = [pt(Y[i], a), pt(Y[i + 1], a), pt(Y[i + 1], b), pt(Y[i], b)]; for (const t of [0, 1, 2, 0, 2, 3]) P.push(...q[t]); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals();
  const C = new THREE.Color(c), C2 = new THREE.Color(c2 || c), glass = new THREE.Color('#1d3047'), trim = new THREE.Color('#23262c'), top = bands[bands.length - 1][1]; s.add(g, (v) => { const y = (v.y - dy) / H; return bands.some(([a, b]) => y > a && y < b) ? glass : y >= top ? C2 : y < -0.4 ? trim : C; });
  for (const [a, b] of bands) { const m = (a + b) / 2, h = (b - a) * H; const cr = 0.492 * 0.7071 ** (o.e || 0.42); if (o.posts !== false) for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s.box(0.09, h, 0.09, c, x * W * cr, dy + m * H, z * D * cr); for (let i = 1; i < (o.panes || 2); i++) for (const x of [-1, 1]) s.box(0.03, h, 0.05, c, x * W * 0.49, dy + m * H, D * (i / (o.panes || 2) - 0.5) * 0.86); }
  for (const x of [-1, 1]) { if (o.posts !== false) s.box(0.02, H * 0.8, 0.025, trim, x * W * 0.502, dy - 0.02 * H, 0); if (o.skis) { s.box(0.09, 0.3, D * 0.34, '#33373f', x * (W * 0.5 + 0.06), dy - H * 0.26, D * 0.22); for (let i = 0; i < 3; i++) s.box(0.02, 1.55, 0.07, [RED, '#f0b429', '#1c62d1'][i], x * (W * 0.5 + 0.12), dy - H * 0.02, D * (0.12 + i * 0.09)); } }
  return s;
}
function gondola() { const H = 2.25, dy = -3.4, s = pod(2.05, H, 2.25, '#e8e2d4', dy, RED, { skis: true }), roof = dy + H / 2; hanger(s, roof + 0.32, 0); s.box(0.16, 0.36, 0.3, STEEL, 0.02, roof + 0.18, 0); s.box(0.9, 0.07, 1.3, DARK, 0, roof + 0.02, 0); for (const z of [-0.55, 0.55]) s.rod(0, roof + 0.3, 0, 0, roof, z, 0.03, STEEL, 6); return s.geo(); }
const cabin = (W, H, D, c, dy) => { const s = new Shape().neat(); s.rod(0.1, 0.1, 0, 0.1, dy + H / 2, 0, 0.07, STEEL); s.box(W, H * 0.4, D, c, 0, dy - H * 0.3, 0); s.box(W * 0.98, H * 0.46, D * 0.98, '#27405c', 0, dy + H * 0.12, 0); s.box(W * 1.02, H * 0.14, D * 1.02, RED, 0, dy + H * 0.42, 0); return s.geo(); };
function tram(W, H, D, dy, c, c2, o) { // a cable car: a long carriage of wheels riding on top of the cable, two arms, and the cabin
  const s = pod(W, H, D, c, dy, c2, { ...o, e: 0.3 }), roof = dy + H / 2; for (const x of [-0.26, 0.26]) { s.box(0.07, 0.34, D * 0.72, DARK, x, 0.16, 0); for (let i = 0; i < 8; i++) s.cyl(0.17, 0.17, 0.08, 10, BLACK, x * 0.55, 0.14, (i - 3.5) * D * 0.088, 0, 0, Math.PI / 2); }
  s.box(0.62, 0.24, 0.5, RED, 0, 0.3, 0); for (const x of [-0.36, 0.36]) pipe(s, [[x, 0.2, 0], [x, roof + 1.5, 0], [x * 1.6, roof + 0.1, 0]], 0.085, STEEL, 0.5, 8); for (const y of [-0.8, -1.9, -3.0]) if (y > roof + 0.8) s.box(0.7, 0.07, 0.07, STEEL, 0, y, 0); s.box(W * 0.5, 0.16, D * 0.56, DARK, 0, roof + 0.05, 0); for (const z of [-1, 1]) s.rod(0, roof + 1.5, 0, 0, roof + 0.05, z * D * 0.26, 0.05, STEEL, 6); return s.geo();
}

/* ---------- people already sitting down, made once from the same figures that ski ---------- */
const sitter = (scene, kit, board, less) => figure(scene, kit, board, { sit: true, bar: 1, foot: board ? 2 : 0, less }), SITS = { key: 'sit' };
// how.less: 1 to be seen from close to, 2 from further off. dressed with G.clothFor(kit, …)
export function figure(scene, kit, board, how) {
  const sk = new G.Skier(scene, kit, '', false, board); sk.far = 1e4; sk.less = how.less || 1; sk.setKit(kit, '', board ? 1 : 0); if (how.bare && !how.sit) sk.crouching = () => how.bend || 0; /* nobody stands about in a ski stance */ const up = new V3(0, 1, 0), o = { x: 0, y: 0, z: 0, yaw: 0, spin: 0, flip: 0, lean: 0, slip: 0, speed: 0, pitch: 0, air: false, airT: 0, vy: 0, down: 0, land: 0, done: false, moving: false, steer: 0, gap: 0, look: 0, ...how }; for (let i = 0; i < 60; i++) sk.pose(o, up, 0.06); if (how.bare) for (let i = 15; i < 20; i++) if (sk.bones[i]) sk.bones[i].scale.setScalar(1e-4); /* no skis on */ sk.root.updateMatrixWorld(true);
  const g = sk.mesh.geometry, p = g.attributes.position, nn = g.attributes.normal, uv = g.attributes.uv, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, ix = g.index.array, S = sk.mesh.skeleton, B = S.bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(b.matrixWorld, S.boneInverses[i])), v = new V3(), a = new V3(), b = new V3(), to = new Int32Array(p.count).fill(-1), I = [], o3 = { position: [], normal: [], rest: [], uv: [] };
  const point = (i) => { if (to[i] >= 0) return to[i]; a.set(0, 0, 0); b.set(0, 0, 0); for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (!w) continue; const m = B[si.getComponent(i, k)]; a.addScaledVector(v.fromBufferAttribute(p, i).applyMatrix4(m), w); b.addScaledVector(v.fromBufferAttribute(nn, i).transformDirection(m), w); } b.normalize(); o3.position.push(a.x, a.y, a.z); o3.normal.push(b.x, b.y, b.z); o3.rest.push(p.getX(i), p.getY(i), p.getZ(i)); o3.uv.push(uv.getX(i), uv.getY(i)); return (to[i] = o3.uv.length / 2 - 1); };
  for (let i = 0; i < ix.length; i += 3) { if (ix[i] === ix[i + 1] || (how.bare && si.getX(ix[i]) > 14)) continue; I.push(point(ix[i]), point(ix[i + 1]), point(ix[i + 2])); }
  if (how.carry) for (const [q, name] of how.carry) { const e = q.index ? q.toNonIndexed() : q, n0 = o3.uv.length / 2, c = G.swatch(name), P = e.attributes.position, N = e.attributes.normal; for (let i = 0; i < P.count; i++) { o3.position.push(P.getX(i), P.getY(i), P.getZ(i)); o3.normal.push(N.getX(i), N.getY(i), N.getZ(i)); o3.rest.push(0, 2.5, 0); o3.uv.push(...c); I.push(n0 + i); } }
  const out = new THREE.BufferGeometry(); for (const k in o3) out.setAttribute(k, new THREE.BufferAttribute(new Float32Array(o3[k]), k === 'uv' ? 2 : 3)); out.setIndex(I); sk.remove(); return out;
}

/* ---------- stations ---------- */
function station(M, l, e, dir) {
  const st = new Shape(), y = M.h(...e), o = -dir, m = new THREE.Matrix4().makeRotationY(-l.yaw).setPosition(e[0], y, -e[1]), at = (px, py, pz, ...r) => m.clone().multiply(M4(px, py, pz, ...r)), box = (w, h, d, c, px, py, pz, rx = 0, ry = 0) => st.add(new THREE.BoxGeometry(w, h, d), c, at(px, py, pz, rx, ry)), cyl = (r0, r1, h, c, px, py, pz, seg = 14) => st.add(new THREE.CylinderGeometry(r0, r1, h, seg), c, at(px, py, pz)), solid = (px, pz, r) => { const c = Math.cos(l.yaw), s = Math.sin(l.yaw); M.solid.push({ x: e[0] + c * px - s * pz, n: e[1] - s * px - c * pz, r, tree: true }); };
  const gh = (px, pz) => M.h(e[0] + Math.cos(l.yaw) * px - Math.sin(l.yaw) * pz, e[1] - Math.sin(l.yaw) * px - Math.cos(l.yaw) * pz) - y; // the snow at a spot beside the station
  const leg = (w, top, d, c, px, pz) => { const b = Math.min(gh(px - w, pz), gh(px + w, pz), gh(px, pz - d), gh(px, pz + d)) - 0.6; box(w, top - b, d, c, px, (top + b) / 2, pz); }; // stands on the snow, whatever the slope
  // boards, window frames, a pitched roof with a load of snow on it, icicles, and a shovel by the door
  const shed = (px, pz, g0, w, d, h) => {
    const bx = (a, b, c, col, x, y, z, rx = 0, ry = 0) => box(a, b, c, col, px + x, g0 + y, pz + z, rx, ry), TONE = ['#8a5a36', '#81532f', '#94623c', '#7a4d2c'], n = Math.round((h - 0.1) / 0.235), hw = w / 2, hd = d / 2, seed = (l.id || 0) * 3; bx(w + 0.2, 0.5, d + 0.2, '#7d838d', 0, 0.05, 0); bx(w - 0.1, h, d - 0.1, '#3b2718', 0, 0.3 + h / 2, 0); for (let i = 0; i < n; i++) bx(w, 0.212, d, TONE[(i * 7 + seed) % 4], 0, 0.42 + i * 0.235, 0);
    for (const a of [-1, 1]) for (const b of [-1, 1]) bx(0.17, h + 0.04, 0.17, '#5f3d24', a * (hw - 0.02), 0.3 + h / 2, b * (hd - 0.02)); const wy = 0.3 + h * 0.6, wh = h * 0.42, glass = (ax, cx, cz, len) => { const e = (a, b, c, col, u, y, o) => (ax ? bx(c, b, a, col, cx + Math.sign(cx) * o, y, cz + u) : bx(a, b, c, col, cx + u, y, cz + Math.sign(cz) * o)); e(len + 0.16, wh + 0.16, 0.05, '#e9dcc0', 0, wy, 0.02); e(len, wh, 0.05, '#22344a', 0, wy, 0.035); e(len, wh * 0.36, 0.05, '#53789c', 0, wy + wh * 0.32, 0.038); e(len * 0.22, wh, 0.05, '#36536f', len * 0.2, wy, 0.037); e(0.05, wh, 0.05, '#e9dcc0', 0, wy, 0.045); e(len, 0.04, 0.05, '#e9dcc0', 0, wy, 0.045); e(len + 0.3, 0.06, 0.16, '#5f3d24', 0, wy - wh / 2 - 0.1, 0.07); e(len + 0.26, 0.09, 0.13, SNOW, 0, wy - wh / 2 - 0.03, 0.07); };
    glass(true, hw, 0, d * 0.62); glass(true, -hw, 0, d * 0.62); glass(false, 0, -hd, w * 0.66); { const dx = w > 2.2 ? 0.45 : 0.3, dh = Math.min(1.85, h - 0.2); bx(0.92, dh + 0.1, 0.05, '#e9dcc0', dx, 0.3 + dh / 2, hd + 0.02); for (let i = 0; i < 4; i++) bx(0.19, dh, 0.05, i % 2 ? '#4c6b57' : '#456250', dx + (i - 1.5) * 0.2, 0.28 + dh / 2, hd + 0.04); bx(0.06, 0.06, 0.09, '#d9dde3', dx - 0.3, 0.3 + dh * 0.5, hd + 0.09); bx(0.44, 0.3, 0.05, '#53789c', dx, 0.3 + dh * 0.78, hd + 0.055); bx(0.18, 0.12, 0.12, '#ffdf9e', dx - 0.62, 0.3 + dh * 0.96, hd + 0.08); if (w > 2.2) { box(0.035, 1.25, 0.035, '#c9a26a', px - 0.72, g0 + 0.92, pz + hd + 0.17, -0.14); box(0.26, 0.36, 0.04, '#d3202f', px - 0.72, g0 + 0.36, pz + hd + 0.25, -0.14); } }
    // the roof: two pitches, deep snow, a ridge
    const top = 0.3 + h, a = 0.42, L = (hd + 0.42) / Math.cos(a), rise = Math.tan(a) * (hd + 0.42); for (const k of [-1, 1]) { bx(w + 0.9, 0.09, L, '#3a2a1e', 0, top + rise / 2 - 0.02, k * (hd + 0.42) / 2, k * a); bx(w + 0.86, 0.3, L - 0.04, SNOW, 0, top + rise / 2 + 0.17, k * ((hd + 0.42) / 2 - 0.03), k * a); for (let i = 0; i < 4; i++) bx(w - 0.1 - i * 0.02, rise * 0.24, hd * 2 * (1 - (i + 0.6) / 4.4), TONE[(i + seed) % 4], 0, top + rise * (0.1 + i * 0.22), 0); } bx(w + 0.86, 0.2, 0.62, SNOW, 0, top + rise + 0.24, 0);
    for (let i = 0; i < 13; i++) { const q = 0.08 + 0.26 * Math.abs(Math.sin(i * 2.7 + seed)), k = i % 2 ? 1 : -1; cyl(0.022, 0.001, q, '#dcebf8', px - hw - 0.3 + (i / 12) * (w + 0.6), g0 + top - 0.1 - q / 2, pz + k * (hd + 0.4), 5); } cyl(0.085, 0.085, 0.95, '#4a505b', px - hw * 0.55, g0 + top + rise + 0.05, pz - hd * 0.45, 9); cyl(0.13, 0.13, 0.05, '#4a505b', px - hw * 0.55, g0 + top + rise + 0.56, pz - hd * 0.45, 9); cyl(0.1, 0.13, 0.08, SNOW, px - hw * 0.55, g0 + top + rise + 0.62, pz - hd * 0.45, 9); };
  const hut = (px, pz) => { const g0 = gh(px, pz); leg(2.7, g0 + 0.3, 2.7, '#7d838d', px, pz); shed(px, pz, g0, 2.5, 2.5, 2.2); for (const a of [-0.65, 0.65]) for (const b of [-0.65, 0.65]) solid(px + a, pz + b, 0.68); }; // the lift operator's cabin
  if (l.air === 3) { // a cable car's hall
    const W = 13.5, D = 15, H = l.path[dir < 0 ? 0 : l.path.length - 1][1] - y - 0.2, z0 = -o * -2; st.merge(pod(W, 2.6, D, '#b4bac4', H + 1.9, SNOW, { bands: [[-0.2, 0.12]], panes: 7, e: 0.24, posts: false }), m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, z0))); for (const z of [-0.26, 0.3]) { solid(0, z0 + z * D * dir, 0.85); leg(1.5, H + 0.7, 1.7, '#8f959f', 0, z0 + z * D * dir); box(W * 0.62, 0.45, 0.7, '#6a727e', 0, H - 0.1, z0 + z * D * dir); } hut(W * 0.5 + 2.6, z0); return st.geo();
  }
  if (!l.air) { solid(3.4, 0, 0.95); if (!l.belt) solid(0, 0, 0.2); const q = gh(3.4, 0); leg(1.8, q + 0.2, 1.7, '#7d838d', 3.4, 0); shed(3.4, 0, q, 1.75, 1.65, 2.0); if (!l.belt) { leg(0.34, 3.8, 0.34, '#7f8794', 0, 0); box(0.8, 0.5, 1.5, DARK, 0, 3.95, -o * 0.3); box(0.84, 0.12, 1.54, SNOW, 0, 4.26, -o * 0.3); } return st.geo(); }
  const R = l.path[dir < 0 ? 0 : l.path.length - 1][1] - y, g = l.gap; l.hub = l.hub || []; l.hub.push([e[0], y + R, e[1]]);
  if (l.fast || l.air === 2) { // clip-on lifts have a long shell over the machinery that slows the chairs down
    const W = g * 2 + 2.3, D = l.air === 2 ? 17 : 15.5, z0 = -o * (D / 2 - g - 1.3), tone = l.air === 2 ? '#d7dce4' : '#c9ced6', stripe = [RED, '#1c62d1', '#d3202f', '#e07b1a'][l.id % 4];
{ const p = pod(W, 2.0, D, tone, R + 1.62, SNOW, { bands: [[-0.2, 0.12]], panes: 8, e: 0.24, posts: false }); st.merge(p, m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, z0))); for (const k of [-1, 1]) box(0.05, 0.16, D * 0.9, stripe, k * W * 0.497, R + 1.13, z0); } box(W * 0.62, 0.3, D * 0.8, DARK, 0, R + 0.42, z0); for (const k of [-1, 1]) box(0.18, 0.22, D * 0.62, '#7f8794', k * g, R + 0.42, z0);
    for (const z of [0, -o * (D * 0.55)]) { leg(1.05, R + 0.45, 1.5, '#8f959f', 0, z); box(W * 0.55, 0.42, 0.7, '#6a727e', 0, R + 0.2, z); leg(1.7, gh(0, z) + 0.3, 2.1, '#a9aeb6', 0, z); for (const k of [-0.4, 0.4]) solid(0, z + k, 0.6); }
  } else { // fixed chairs: the bare wheel on a steel leg, with the motor on a frame above it
    leg(0.85, R - 0.25, 1.05, '#8f959f', 0, 0); leg(1.8, 0.35, 2.2, '#a9aeb6', 0, 0); cyl(0.42, 0.42, 0.7, DARK, 0, R + 0.1, 0); box(1.1, 0.42, 4.4, '#7f8794', 0, R + 0.62, -o * 0.9); leg(0.6, R + 0.65, 0.6, '#8f959f', 0, -o * 2.75); leg(1.5, gh(0, -o * 2.75) + 0.25, 1.5, '#a9aeb6', 0, -o * 2.75); solid(0, 0, 0.6); solid(0, -o * 2.75, 0.4);
    if (dir > 0 === (l.id % 2 === 0)) { box(1.75, 1.15, 2.9, '#c9ced6', 0, R + 1.4, -o * 0.7); box(1.78, 0.16, 2.93, RED, 0, R + 1.1, -o * 0.7); for (let i = 0; i < 4; i++) box(1.79, 0.05, 1.5, DARK, 0, R + 1.42 + i * 0.12, -o * 0.7); box(1.9, 0.2, 3.05, SNOW, 0, R + 2.05, -o * 0.7); } else { box(1.15, 0.34, 4.45, SNOW, 0, R + 0.95, -o * 0.9); }
    box(g * 2 + 0.2, 0.26, 0.4, '#7f8794', 0, R - 0.55, -o * 2.75); for (const k of [-1, 1]) for (let q = -1; q < 2; q++) st.add(new THREE.CylinderGeometry(0.17, 0.17, 0.1, 10), BLACK, at(k * g, R - 0.2, -o * 2.75 + q * 0.4, 0, 0, Math.PI / 2)); // the first rollers
  }
  hut(g + 5.6, 0);
  if (dir < 0 && l.air === 1) { // gates that let one row through at a time, and the line to stop at
    const n = l.seats; for (let i = 0; i <= n; i++) { const x = g + (i - n / 2) * (PITCH + 0.06), z = o * (g + 1.7), h = gh(x, z); box(0.12, 1.15, 0.22, '#1c62d1', x, h + 0.45, z); box(0.13, 0.1, 0.23, '#f0b429', x, h + 1.05, z); if (i < n) box(PITCH * 0.42, 0.05, 0.04, RED, x + 0.18, h + 0.86, z - 0.1, 0, 0.5); }
  }
  return st.geo();
}

export const LIFTS = {
  lifts() {
    const M = this.M, posts = [], big = [], line = { p: [], q: [], s: [] }; this.L = M.lifts;
    this.steel = G.dress(new THREE.MeshLambertMaterial({ vertexColors: true }), { key: 'steel', fHead: 'uniform vec3 uMid;', fLight: 'vec3 v_ = normalize(cameraPosition - vW), n_ = normalize(vWN); float d_ = dot(diffuseColor.rgb, vec3(.33)), g_ = smoothstep(.0, .012, d_) * smoothstep(1.1, .5, d_); outgoingLight += uSunCol * sunny(vW) * pow(max(dot(n_, normalize(v_ + uSunDir)), 0.), 38.) * (.18 + d_) * g_ * .9 + uMid * pow(1. - abs(dot(n_, v_)), 3.) * .14;' });
    for (const l of M.lifts) {
      l.air = AIR[l.kind] || 0; l.seats = l.seats || (l.kind === 'chair_lift' ? 4 : 0); if (l.air === 3 && l.seats < 60) l.air = 2; /* the short ones are little cabins */ if (l.air === 1) { l.seats = l.seats > 4 ? 6 : l.seats; l.fast = l.seats > 4 || (l.dur > 0 && l.len / l.dur > 3.2); l.bubble = l.name === 'Arcabulle'; l.perch = l.seats % 2 ? 0 : PITCH / 2; }
      const dx = l.b[0] - l.a[0], dn = l.b[1] - l.a[1]; l.ux = dx / l.len; l.un = dn / l.len; l.yaw = Math.atan2(dx, dn); l.gap = l.air === 3 ? 5 : l.air ? 2.9 : 1.3; l.ya = M.h(...l.a); l.yb = M.h(...l.b);
      l.belt = l.kind === 'magic_carpet'; const base = l.air === 3 ? 26 : l.air === 2 ? 14 : l.air ? 11 : 4.6, every = l.air ? 105 : 60, hang = l.air === 3 ? (l.seats > 100 ? 10.1 : 7.9) : 0, ends = l.air === 3 ? hang + 1 : l.air === 2 ? 5.2 : 3.36; let P = []; const at = (t) => { if (l.p.length === 2) return [lerp(l.a[0], l.b[0], t), lerp(l.a[1], l.b[1], t)]; const f = t * (l.p.length - 1), i = Math.min(l.p.length - 2, f | 0); return [lerp(l.p[i][0], l.p[i + 1][0], f - i), lerp(l.p[i][1], l.p[i + 1][1], f - i)]; }; l.at = at;
      const under = (x, y) => Math.max(M.h(x, y), M.h(x + l.un * l.gap, y - l.ux * l.gap), M.h(x - l.un * l.gap, y + l.ux * l.gap)); // the highest snow below either cable
      if (l.air) { const n = Math.max(1, Math.round(l.len / every)), T = []; if (l.air === 3) { /* a cable car crosses in one leap, unless the hill gets in the way */ T.push(0, 1); let b = null; for (let i = 1; i < 200; i++) { const t = i / 200, [x, y] = at(t), q = under(x, y) + hang + 0.6 + 0.064 * l.len * t * (1 - t) - lerp(l.ya, l.yb, t) - ends; if (q > 0 && t > 0.012 && t < 0.988 && (!b || q > b.q)) b = { q, t }; } if (b) T.splice(1, 0, b.t); } else for (let i = 0; i <= n; i++) T.push(i / n); if (l.air < 3) { const q = (l.fast || l.air === 2 ? 15 : 11) / l.len; T.splice(1, 0, q); T.splice(T.length - 1, 0, 1 - q); } for (const t of T) { const [x, y] = at(t), end = t === 0 || t === 1; P.push({ t, x, n: y, g: end ? under(x, y) : M.h(x, y), h: end ? ends : l.air < 3 && Math.min(t, 1 - t) * l.len < 20 ? (l.air === 2 ? 7.4 : 6) : l.air === 3 ? hang + 1 : base }); } }
      else { // a drag lift follows the ground, so it has a pylon wherever a straight cable would come too low or too high
        const top = (t) => { const [x, y] = at(t), g = M.h(x, y); return { t, x, n: y, g, h: lerp(3.6, base, smooth(0, 14, Math.min(t, 1 - t) * l.len)) }; }; let a = top(0); P.push(a); while (a.t < 1) { let len = Math.min(55, l.len * (1 - a.t)), b; for (; ; len -= 5) { b = top(Math.min(1, a.t + len / l.len)); if (l.len * (1 - b.t) < 9) b = top(1); let ok = true; for (let q = 0.1; q < 1; q += 0.1) { const [x, y] = at(lerp(a.t, b.t, q)), c = lerp(a.g + a.h, b.g + b.h, q) - M.h(x, y); if (c < 3.1 || c > 7.5) ok = false; } if (ok || len <= 11) break; } P.push(b); a = b; }
      }
      const n = P.length - 1, sag = 0.016;
      if (l.air) { // lift the pylons until everything that hangs from the cable clears the snow
        const need = []; for (let i = 0; i < n; i++) { const a = P[i], b = P[i + 1], S = l.len * (b.t - a.t); for (let q = 0.1; q < 1; q += 0.1) { const t = lerp(a.t, b.t, q), [x, y] = at(t), far = Math.min(t, 1 - t) * l.len; need.push([i, q, under(x, y) + (l.air === 1 ? lerp(3.4, 7, Math.min(1, far / 45)) : lerp(l.air === 3 ? hang : 4.6, l.air === 3 ? hang + 2 : 8.5, Math.min(1, far / 45))) + sag * S * 4 * q * (1 - q)]); } }
        for (let k = 0; k < 16; k++) for (const [i, q, y] of need) { const a = P[i], b = P[i + 1], w = y - lerp(a.g + a.h, b.g + b.h, q); if (w > 0) { if (i > 0 && (q < 0.5 || i === n - 1)) a.h += w * 0.7; if (i < n - 1 && (q >= 0.5 || i === 0)) b.h += w * 0.7; } }
      }
      l.mast = P.slice(1, n).map((p) => p.t); l.path = []; for (let i = 0; i < n; i++) { const a = P[i], b = P[i + 1], S = l.len * (b.t - a.t), m = Math.max(3, Math.min(14, Math.round(S / 14))); for (let k = i ? 1 : 0; k <= m; k++) { const q = k / m, t = lerp(a.t, b.t, q), [x, y] = at(t); l.path.push([x, lerp(a.g + a.h, b.g + b.h, q) - (l.air ? sag * S * 4 * q * (1 - q) : 0), y]); } }
      l.acc = [0]; for (let i = 1; i < l.path.length; i++) l.acc.push(l.acc[i - 1] + Math.hypot(...l.path[i].map((v, k) => v - l.path[i - 1][k]))); l.dist = l.acc[l.acc.length - 1]; l.turn = Math.PI * l.gap; l.loop = (l.dist + l.turn) * 2; l.many = Math.max(2, Math.round(l.loop / this.spacing(l))); l.gp = l.loop / l.many;
      const rx = l.un, rn = -l.ux, rope = (A, B) => { for (const [u, v, e] of [[A, B, -1], [A, B, 1], [B, A, 1], [A, B, -1], [B, A, 1], [B, A, -1]]) { line.p.push(...u); line.q.push(...v); line.s.push(e * (l.air === 3 ? 1.6 : 1)); } };
      if (!l.belt) { for (const sd of [-1, 1]) for (let i = 1; i < l.path.length; i++) { const a = l.path[i - 1], b = l.path[i]; rope([a[0] + rx * l.gap * sd, a[1], -(a[2] + rn * l.gap * sd)], [b[0] + rx * l.gap * sd, b[1], -(b[2] + rn * l.gap * sd)]); } if (l.air !== 3) for (const top of [0, 1]) { const v = new V3(); let p = null; for (let i = 0; i <= 10; i++) { this.place(l, (top ? l.dist : l.dist * 2 + l.turn) + (i / 10) * l.turn, v); const q = v.toArray(); if (p) rope(p, q); p = q; } } }
      if (!l.belt) for (let i = 1; i < n; i++) { const p = P[i]; (l.air === 3 ? big : posts).push([p.x, p.g, p.n, p.h, l.yaw, l.gap]); M.solid.push({ x: p.x, n: p.n, r: l.air === 3 ? 2.6 : l.air ? 0.46 : 0.42, tree: true, y: p.g, top: p.g + p.h }); }
    }
    // a station at each end, drawn only when it is near enough to see
    this.ends = []; for (const l of M.lifts) for (const [e, dir] of [[l.a, -1], [l.b, 1]]) { const g = station(M, l, e, dir); g.computeBoundingSphere(); const m = new THREE.Mesh(g, this.steel); m.matrixAutoUpdate = false; this.scene.add(m); this.ends.push({ m, x: e[0], n: e[1] }); }
    { const st = new Shape(); for (const l of M.lifts) if (l.belt) { // a moving carpet: a strip of dark rubber between two kerbs
      let a = null; for (let i = 0; i <= Math.ceil(l.len / 3); i++) { const [x, y] = l.at(Math.min(1, (i * 3) / l.len)), b = new V3(x + l.un * l.gap, M.h(x + l.un * l.gap, y - l.ux * l.gap) + 0.05, -(y - l.ux * l.gap)); if (a) { const L = a.distanceTo(b) + 0.06, m = new THREE.Matrix4().lookAt(b, a, new V3(0, 1, 0)).setPosition((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); st.add(new THREE.BoxGeometry(0.82, 0.1, L), i % 2 ? '#24262c' : '#2c2f37', m.clone()); for (const k of [-1, 1]) st.add(new THREE.BoxGeometry(0.16, 0.16, L), i % 4 < 2 ? RED : '#e9ecf1', m.clone().multiply(M4(k * 0.5, 0.01, 0))); } a = b; } } if (st.p.length) { const S = new THREE.Mesh(st.geo(), this.lit); this.scene.add(S); } }
    this.pylons(posts, big);
    // the cables: ribbons that never get thinner than a pixel
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(line.p, 3)); cg.setAttribute('to', new THREE.Float32BufferAttribute(line.q, 3)); cg.setAttribute('side', new THREE.Float32BufferAttribute(line.s, 1)); this.res = { value: new THREE.Vector2(800, 600) };
    const cm = new THREE.Mesh(cg, new THREE.ShaderMaterial({ uniforms: { ...G.U, uRes: this.res }, transparent: true, side: THREE.DoubleSide, depthWrite: false, vertexShader: `attribute vec3 to; attribute float side; uniform vec2 uRes; varying float vA; void main() { vec4 a = projectionMatrix * viewMatrix * vec4(position, 1.), b = projectionMatrix * viewMatrix * vec4(to, 1.); vec2 p = a.xy / max(a.w, .01) * uRes, q = b.xy / max(b.w, .01) * uRes, d = normalize(q - p + .0001); if (b.w < 0.) d = -d; float real = abs(side) * uRes.y * .02 / max(a.w, .3), px = clamp(real, .9, 7.); vA = clamp(pow(real / .9, .36), .16, .9); /* a cable thinner than a dot gets fainter instead of fatter */ a.xy += vec2(-d.y, d.x) * sign(side) * px / uRes * a.w; gl_Position = a; }`, fragmentShader: 'varying float vA; uniform vec3 uFog; void main() { gl_FragColor = vec4(min(mix(uFog * .3, vec3(.09, .1, .12), vA), uFog * .5 + .01), vA); }' })); cm.frustumCulled = false; cm.renderOrder = 4; this.scene.add(cm);
    this.vehicles();
  },
  pylons(posts, big) {
    const pole = new Shape(); pole.cyl(0.24, 0.42, 1, 10, '#9aa1ac', 0, 0.5, 0); const foot = new Shape(); foot.box(1.5, 0.7, 1.5, '#a9aeb6', 0, 0, 0); const ladder = new Shape(); for (const x of [-0.17, 0.17]) ladder.box(0.03, 0.96, 0.03, '#d9b13a', x, 0.5, 0.42);
    // the arm that carries the cables, with the frame above it that engineers use to lift them off
    const arm = new Shape(); arm.box(1, 0.3, 0.36, '#7f8794', 0, -0.66, 0); arm.box(0.94, 0.12, 0.14, '#9aa1ac', 0, 0.78, 0); for (const s of [-1, 1]) { arm.box(0.014, 1.4, 0.12, '#9aa1ac', s * 0.27, 0.08, 0); arm.rod(s * 0.03, -1.5, 0, s * 0.3, -0.74, 0, 0.05, '#7f8794', 5); arm.box(0.016, 0.24, 2.7, DARK, s * 0.448, -0.3, 0); }
    const low = new Shape(), G2 = 1.3; low.box(G2 * 2 + 0.24, 0.13, 0.15, '#7f8794', 0, 0.5, 0); for (const s of [-1, 1]) { low.rod(s * 0.06, -0.15, 0, s * 0.72, 0.45, 0, 0.035, '#7f8794', 5); for (const z of [-0.2, 0.2]) { low.box(0.05, 0.34, 0.07, '#5d6470', s * G2 - 0.055, 0.3, z).box(0.05, 0.34, 0.07, '#5d6470', s * G2 + 0.055, 0.3, z); low.cyl(0.13, 0.13, 0.06, 12, BLACK, s * G2, 0.15, z, 0, 0, Math.PI / 2); } low.box(0.16, 0.05, 0.56, '#5d6470', s * G2, 0.46, 0); }
    // what the cable rolls on: eight rubber wheels between two plates, and a catwalk with a rail for the engineers
    const roll = new Shape(); for (let i = 0; i < 8; i++) roll.cyl(0.19, 0.19, 0.09, 12, BLACK, 0, -0.21, (i - 3.5) * 0.4, 0, 0, Math.PI / 2).cyl(0.1, 0.1, 0.1, 8, STEEL, 0, -0.21, (i - 3.5) * 0.4, 0, 0, Math.PI / 2); for (const z of [-0.8, 0.8]) roll.box(0.05, 0.16, 1.5, STEEL, 0.075, -0.24, z).box(0.05, 0.16, 1.5, STEEL, -0.075, -0.24, z); roll.box(0.12, 0.2, 1.9, '#7f8794', 0, -0.47, 0); roll.box(0.4, 0.04, 3.0, '#8b919b', -0.62, -0.62, 0); for (const z of [-1.45, 0, 1.45]) roll.box(0.035, 0.95, 0.035, '#d9b13a', -0.8, -0.15, z); for (const y of [-0.12, 0.32]) roll.box(0.03, 0.03, 2.95, '#d9b13a', -0.8, y, 0);
    const o = new THREE.Object3D(), I = (g, L, f, cast) => { const m = new THREE.InstancedMesh(g, this.steel, Math.max(1, L.length)); m.frustumCulled = false; m.castShadow = cast; L.forEach((p, i) => { f(p); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.count = L.length; this.scene.add(m); if (L.length > 60) (this.fixed ||= []).push(m); return m; };
    const all = [...posts, ...big.flatMap((p) => { const r = []; for (const a of [-1, 1]) for (const b of [-1, 1]) r.push([p[0] + a * 1.9, p[1], p[2] + b * 1.9, p[3], p[4], 0]); return r; })]; I(pole.geo(), all, ([x, y, n, h, w, gp]) => { o.position.set(x, y - 1, -n); o.rotation.set(0, -w, 0); const k = gp && gp < 2 ? 0.4 : 1; o.scale.set(k, h + (gp && gp < 2 ? 1.5 : 0.5), k); }, true); I(foot.geo(), posts.filter((p) => p[5] > 2), ([x, y, n, , w]) => { o.position.set(x, y - 0.12, -n); o.rotation.set(0, -w, 0); o.scale.set(1, 1, 1); }, false); I(arm.geo(), [...posts.filter((p) => p[5] > 2), ...big], ([x, y, n, h, w, gp]) => { o.position.set(x, y + h, -n); o.rotation.set(0, -w, 0); o.scale.set(gp * 2 + 0.3, 1, 1); }, false); I(low.geo(), posts.filter((p) => p[5] < 2), ([x, y, n, h, w]) => { o.position.set(x, y + h, -n); o.rotation.set(0, -w, 0); o.scale.set(1, 1, 1); }, false);
    // wheels and ladders only where you are close enough to see them
    const none = Array.from({ length: 48 }, () => [0, 0, 0, 1, 0, 1]); this.near = { list: [...posts, ...big], w: I(roll.geo(), [...none, ...none], () => {}, false), l: I(ladder.geo(), none, () => {}, false) };
  },
  vehicles() {
    const inst = (g, n, mat = this.steel, cast = true) => { const m = new THREE.InstancedMesh(g, mat, n); m.frustumCulled = false; m.count = 0; m.castShadow = cast; this.scene.add(m); return m; }, C = (this.cars = {});
    for (const n of [3, 4, 6]) { C['c' + n] = inst(chair(n), 36); C['s' + n] = inst(safety(n), 36); } C.cb = inst(chair(6, true), 36); C.db = inst(dome(6, true), 36);
    const glass = G.dress(new THREE.MeshLambertMaterial({ color: '#a9bccb', transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false }), { key: 'bubble', fHead: 'uniform vec3 uMid;', fLight: 'vec3 v_ = normalize(cameraPosition - vW), n_ = normalize(vWN); if (dot(n_, v_) < 0.) n_ = -n_; float f_ = pow(1. - abs(dot(n_, v_)), 2.5), s_ = pow(max(dot(n_, normalize(v_ + uSunDir)), 0.), 240.) * .4; outgoingLight = outgoingLight * .55 + uMid * f_ * .5 + uSunCol * s_ * sunny(vW) * 2.; diffuseColor.a = clamp(diffuseColor.a + f_ * .35 + s_, 0., 1.);' }); C.dg = inst(dome(6), 36, glass, false); C.dg.renderOrder = 6;
    C.cf = inst(plain(), 1300, this.steel, false); C.pf = inst(passenger(), 1200, this.lit, false); C.pf.setColorAt(0, new THREE.Color('#fff'));
    for (let i = 0; i < 8; i++) { const kit = 'p' + ((i * 5 + 2) % 24), b = i > 5 ? 1 : 0, cloth = G.clothFor(kit, SITS); C['p' + i] = inst(sitter(this.scene, kit, b, 1), 14, cloth); C['q' + i] = inst(sitter(this.scene, kit, b, 2), 40, cloth); }
    C.gon = inst(gondola(), 70); C.gonf = inst(cabin(1.9, 2.1, 2.1, '#e8e2d4', -3.4), 420, this.steel, false); C.cab = inst(tram(3.9, 5.3, 7.4, -7.1, RED, '#efe9dc', { bands: [[-0.36, -0.12], [0.07, 0.33]], panes: 5 }), 4); C.cab2 = inst(tram(3.3, 2.7, 4.9, -6.2, RED, '#efe9dc', { panes: 4 }), 4);
    // the big wheels, turning
    const wheel = new Shape(); wheel.add(new THREE.TorusGeometry(2.86, 0.1, 8, 36).rotateX(Math.PI / 2), RED); wheel.cyl(2.9, 2.9, 0.09, 36, '#22252b', 0, -0.02, 0); for (let i = 0; i < 6; i++) wheel.box(5.6, 0.16, 0.2, RED, 0, 0.0, 0, 0, (i * Math.PI) / 6, 0); wheel.cyl(0.55, 0.55, 0.3, 14, DARK, 0, 0.02, 0); C.wheel = inst(wheel.geo(), 60);
    // drag lifts come in three pieces: the spring box on the cable, a pole that stretches, and the seat that goes between your legs (or the bar of a T-bar)
    const reel = new Shape().neat(); reel.box(0.16, 0.3, 0.34, RED, 0, -0.2, 0); reel.rod(0, 0.08, 0, 0, -0.1, 0, 0.035, '#33373f'); const tow = new Shape().neat(); tow.rod(0, 0, 0, 0, -1, 0, 0.017, '#8d939e', 7);
    const seat = new Shape().neat(); { const p = [[0, 0, 0], [0, -0.1, 0.035], [0, -0.17, 0.12], [0, -0.17, 0.25], [0, -0.1, 0.33]]; for (let i = 1; i < p.length; i++) seat.rod(...p[i - 1], ...p[i], 0.017, '#8d939e', 7); seat.add(new THREE.CylinderGeometry(0.155, 0.155, 0.045, 18), '#17181c', M4(0, -0.05, 0.345, 1.2, 0, 0)); }
    const tee = new Shape().neat(); { tee.rod(0, 0, 0, 0, -0.16, 0.3, 0.02, '#8d939e', 7); tee.rod(-0.52, -0.16, 0.32, 0.52, -0.16, 0.32, 0.034, '#8a5a36', 8); for (const k of [-1, 1]) tee.ball(0.045, '#17181c', k * 0.52, -0.16, 0.32); }
    C.reel = inst(reel.geo(), 90, this.lit); C.tow = inst(tow.geo(), 90, this.lit); C.seat = inst(seat.geo(), 90, this.lit); C.tee = inst(tee.geo(), 90, this.lit);
  },
  // a point d metres along the cable of lift l; side 1 goes up, -1 comes down
  along(l, d, side, out) { let a = 1, b = l.acc.length - 1; while (a < b) { const m = (a + b) >> 1; if (l.acc[m] < d) a = m + 1; else b = m; } const k = clamp((d - l.acc[a - 1]) / (l.acc[a] - l.acc[a - 1] || 1), 0, 1), p = l.path[a - 1], q = l.path[a]; return out.set(lerp(p[0], q[0], k) + l.un * l.gap * side, lerp(p[1], q[1], k), -(lerp(p[2], q[2], k) - l.ux * l.gap * side)); },
  // the same for the whole loop: up, round the top wheel, down, round the bottom one. gives the way it is heading
  place(l, u, out) {
    u = ((u % l.loop) + l.loop) % l.loop; if (u < l.dist) { this.along(l, u, 1, out); return l.yaw; } u -= l.dist; const g = l.gap, spin = (e, s) => { const a = u / g, c = Math.cos(a) * g * s, f = Math.sin(a) * g * s; out.set(e[0] + l.un * c + l.ux * f, e[1], -(e[2] - l.ux * c + l.un * f)); return l.yaw + (s < 0 ? Math.PI : 0) - a; };
    if (u < l.turn) return spin(l.path[l.path.length - 1], 1); u -= l.turn; if (u < l.dist) { this.along(l, l.dist - u, -1, out); return l.yaw + Math.PI; } u -= l.dist; return spin(l.path[0], -1);
  },
  // climb on: line the machinery up so something is just leaving the station, and speed the whole lift up for the trip
  board(l) { const gp = l.air === 1 || l.air === 2 ? l.gp : l.dist / Math.max(1, Math.round(l.dist / this.spacing(l))); l.s = l.air === 3 ? l.dist * 0.012 : (Math.floor((l.s || 0) / gp) + 1) * gp + 1.5; this.mine = { l, gp, off: l.air === 3 ? 0 : l.s - 1.5, d: 1.5, v: l.air ? l.dist / clamp(l.dist / 26, 18, 62) : l.belt ? 2.6 : clamp(l.dist / 32, 5, 11) }; return this.mine; },
  spacing(l) { return l.air === 3 ? l.dist : l.air === 2 ? 70 : l.air ? (l.fast ? 30 : 17) : 17; },
  moving(l) { return this.mine && this.mine.l === l ? this.mine.v : l.air === 3 ? 10 : l.air === 2 ? 6 : l.air ? (l.fast ? 5 : 2.4) : 3; },
  // how far to the side seat number i is, counting out from the middle; the first is yours
  seatAt(l, i) { const n = l.seats || 4; if (n % 2) return i ? (i % 2 ? 1 : -1) * Math.ceil(i / 2) * PITCH : 0; return (i % 2 ? -1 : 1) * (0.5 + (i >> 1)) * PITCH; },
  // get on next to a friend who is already on their way up
  joinAt(l, d, v) { const gp = l.air === 1 || l.air === 2 ? l.gp : l.dist / Math.max(1, Math.round(l.dist / this.spacing(l))); if (l.air !== 3) l.s = Math.round((l.s - d) / gp) * gp + d; else l.s = d; this.mine = { l, gp, off: l.s - d, d, v }; return this.mine; },
  // 1 when the safety bar is down over your lap. it comes down once clear of the station, and goes up again before the top
  lap(l, d) { const v = this.moving(l); return smooth(Math.max(5, v * 0.7), Math.max(13, v * 1.8), d) * (1 - smooth(l.dist - Math.max(24, v * 2.6), l.dist - Math.max(14, v * 1.4), d)); },
  // who is sitting where on chair number id: one number per seat, 0 for nobody
  who(l, id, i) { const full = hash2(id, l.id, 31); return full < 0.16 || hash2(id * 7 + i, l.id, 32) > full * 1.15 ? 0 : 1 + ((hash2(id * 5 + i, l.id, 33) * 8) | 0); },
  run(dt, x, n) {
    this.time += dt; const o = this.o || (this.o = new THREE.Object3D()), v = this.v || (this.v = new V3()), C = this.cars, K = this.K || (this.K = { m: new THREE.Matrix4(), t: new THREE.Matrix4(), r: new THREE.Matrix4(), c: new THREE.Color(), n: {} }), c = K.n; for (const k in C) if (!['reel', 'tow', 'seat', 'tee'].includes(k)) c[k] = 0; this.bars = this.bars || []; this.bars.length = 0;
    const put = (k, m) => { const im = C[k]; if (c[k] >= im.instanceMatrix.count) return false; im.setMatrixAt(c[k]++, m); return true; }, TINT = ['#d3202f', '#1c62d1', '#f0b429', '#2f9e4f', '#6a3fa0', '#17181c', '#e8edf5', '#e0701a'];
    for (const l of this.L) {
      l.s = (l.s === undefined ? l.id * 137 : l.s) + dt * this.moving(l); let mine = this.mine && this.mine.l === l ? this.mine : null; if (mine) mine.d = l.s - mine.off; else if (this.mates) for (const f of this.mates) if (f.lift === l && f.d !== undefined) { /* a friend is on this one: run it so that one of its chairs is always where they are */ const gp = l.air === 3 ? l.dist * 2 : l.air ? l.gp : l.dist / Math.max(1, Math.round(l.dist / this.spacing(l))); if (f.on !== l) { f.on = l; f.base = Math.round((l.s - f.d) / gp) * gp; } l.s = f.base + f.d; mine = f; break; } const t = clamp(((x - l.a[0]) * l.ux + (n - l.a[1]) * l.un) / l.len, 0, 1), d = Math.hypot(lerp(l.a[0], l.b[0], t) - x, lerp(l.a[1], l.b[1], t) - n); if (d > 1700) continue;
      if (l.air === 3) { const q = (l.s / l.dist) % 2, key = l.seats > 100 ? 'cab' : 'cab2'; for (const sd of [1, -1]) { const w = q < 1 ? q : 2 - q, e = sd > 0 ? w : 1 - w; this.along(l, clamp(e, 0.012, 0.988) * l.dist, sd, v); o.position.copy(v); o.rotation.set(0, -l.yaw, 0); o.scale.set(1, 1, 1); o.updateMatrix(); put(key, o.matrix); } continue; }
      if (!l.air) { const gp = l.dist / Math.max(1, Math.round(l.dist / this.spacing(l))); if (!l.belt && Math.hypot(Math.max(0, -t, t - 1), d) < 260) for (let i = 0, e = l.s % gp; e < l.dist; e += gp, i++) if (Math.abs(e - t * l.dist) < 260 && this.bars.length < 88) this.bars.push({ l, e, id: Math.floor(l.s / gp) - i, own: !!(mine && Math.abs(e - mine.d) < 0.5) }); continue; }
      for (const h of l.hub) if (Math.hypot(h[0] - x, h[2] - n) < 420) { o.position.set(h[0], h[1], -h[2]); o.rotation.set(0, -l.yaw + (l.s / l.gap) % TAU, 0); o.scale.set(1, 1, 1); o.updateMatrix(); put('wheel', o.matrix); }
      const gp = l.gp, turn = Math.floor(l.s / gp), base = l.s % gp;
      for (let k = 0; k < l.many; k++) {
        const e = base + k * gp, yaw = this.place(l, e, v), own = !!mine && Math.abs(e - mine.d) < 0.5, away = Math.hypot(v.x - x, -v.z - n); if (away > 1450) continue; const line = e < l.dist || (e > l.dist + l.turn && e < l.loop - l.turn), id = turn - k;
        o.position.copy(v); o.rotation.set(0, -yaw, line && !own ? Math.sin(this.time * 1.1 + id * 1.7) * 0.02 : 0); o.scale.set(1, 1, 1);
        if (l.air === 2) { o.updateMatrix(); if (away > 170 || !put('gon', o.matrix)) put('gonf', o.matrix); continue; }
        const load = !own && e > 2.5 && e < l.dist - 5, N = l.seats, key = l.bubble ? 'b' : N; o.updateMatrix(); K.m.copy(o.matrix);
        if ((own || away < 130) && put('c' + key, K.m)) {
          let any = own; if (load) for (let i = 0; i < N; i++) { const w = this.who(l, id, i); if (!w) continue; any = true; K.r.makeTranslation((i - (N - 1) / 2) * PITCH, -DROP, 0); K.t.multiplyMatrices(K.m, K.r); put((away < 26 ? 'p' : 'q') + (w - 1), K.t); }
          const lap = any ? this.lap(l, e) : 0; if (own) mine.bar = lap; /* yours or a friend's */ if (l.bubble) { const a = (1 - lap) * 1.95; K.r.makeRotationX(a).setPosition(0, DOME.y, DOME.z); K.t.multiplyMatrices(K.m, K.r); put('db', K.t); put('dg', K.t); } else { K.r.makeRotationX((1 - lap) * UP).setPosition(...PIVOT); K.t.multiplyMatrices(K.m, K.r); put('s' + N, K.t); }
          continue;
        }
        if (load && away < 700) for (let i = 0; i < N; i++) { const w = this.who(l, id, i); if (!w) continue; K.r.makeTranslation((i - (N - 1) / 2) * PITCH, 0, 0); K.t.multiplyMatrices(K.m, K.r); if (put('pf', K.t)) C.pf.setColorAt(c.pf - 1, K.c.set(TINT[w - 1])); }
        o.scale.set(N / 4, 1, 1); o.updateMatrix(); put('cf', o.matrix);
      }
    }
    for (const k in c) { if (!c[k] && !C[k].count) continue; C[k].count = c[k]; G.sent(C[k]); }
  },
  // which way a lift is heading d metres up it
  way(l, d) { const a = this.along(l, clamp(d - 1, 0, l.dist), 1, this.w0 || (this.w0 = new V3())), b = this.along(l, clamp(d + 1, 0, l.dist), 1, this.w1 || (this.w1 = new V3())); return Math.atan2(b.x - a.x, -(b.z - a.z)); },
};
export { DROP };
