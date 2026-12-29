/* crowd.js: everybody's joints on one sheet, and how their clothes hang. three.js keeps a small picture of joints for each person and sends each one off in the middle of drawing; an iPhone has to
   put the whole picture down and pick it up again every time that happens. Here all of them go on one sheet, a row each, sent once before any drawing starts. */
import * as THREE from 'three';
const WIDE = 104, RING = 6, C = THREE.ShaderChunk, free = [], all = new Set(), M = new THREE.Matrix4(); export const sheets = { n: RING, dt: 0, t: 0 }; let rows = 0, data = null, tex = null, ring = [], turn = 0;
C.skinning_pars_vertex = `#ifdef USE_SKINNING
  attribute float slack; uniform mat4 bindMatrix; uniform highp sampler2D boneTexture;
  mat4 getBoneMatrix(const in float i) { int x = int(i) * 4, y = int(bindMatrix[3][0] + .5); return mat4(texelFetch(boneTexture, ivec2(x, y), 0), texelFetch(boneTexture, ivec2(x + 1, y), 0), texelFetch(boneTexture, ivec2(x + 2, y), 0), texelFetch(boneTexture, ivec2(x + 3, y), 0)); }
  vec4 hang_(const in float i) { return texelFetch(boneTexture, ivec2(80 + int(i), int(bindMatrix[3][0] + .5)), 0); }
#endif`;
// slack: how loose the cloth is at this point. it drops that far, whichever way it is being pulled; what is underneath drops furthest (less than nothing: a hem, which drops all in one piece). in the wind it ripples as well
C.skinning_vertex = `#ifdef USE_SKINNING
  { vec4 v_ = vec4(transformed, 1.); transformed = (boneMatX * v_ * skinWeight.x + boneMatY * v_ * skinWeight.y + boneMatZ * v_ * skinWeight.z + boneMatW * v_ * skinWeight.w).xyz;
    if (abs(slack) > .004 && slack > -.98) { vec4 h_ = hang_(skinIndex.x) * skinWeight.x + hang_(skinIndex.y) * skinWeight.y + hang_(skinIndex.z) * skinWeight.z + hang_(skinIndex.w) * skinWeight.w; vec3 n_ = normalize((boneMatX * vec4(normal, 0.) * skinWeight.x + boneMatY * vec4(normal, 0.) * skinWeight.y + boneMatZ * vec4(normal, 0.) * skinWeight.z + boneMatW * vec4(normal, 0.) * skinWeight.w).xyz); float l_ = abs(slack) * .06, t_ = hang_(20.).x;
      transformed += h_.xyz * l_ * (slack > 0. ? 1. + .45 * dot(n_, h_.xyz) : 1.) + n_ * (l_ * h_.w * sin(dot(v_.xyz, vec3(29., 41., 23.)) + t_ * 27.) * sin(dot(v_.xyz, vec3(-17., 33., 37.)) + t_ * 19.)); } }
#endif`;
C.project_vertex += `
#ifdef USE_SKINNING
  if (slack < -.98) { vec4 b_ = projectionMatrix * vec4(mvPosition.xyz * (1. + .05 / max(.2, length(mvPosition.xyz))), 1.); gl_Position.z = b_.z / b_.w * gl_Position.w; }
#endif`; // trousers under a jacket
C.skinnormal_vertex = `#ifdef USE_SKINNING
  objectNormal = ((skinWeight.x * boneMatX + skinWeight.y * boneMatY + skinWeight.z * boneMatZ + skinWeight.w * boneMatW) * vec4(objectNormal, 0.)).xyz;
#endif`;
function sheet(n) { const h = Math.ceil(n / 32) * 32, d = new Float32Array(WIDE * 4 * h); if (data) d.set(data); data = d; for (const t of ring) t.dispose(); ring = Array.from({ length: RING }, () => new THREE.DataTexture(d, WIDE, h, THREE.RGBAFormat, THREE.FloatType)); tex = ring[0]; for (const s of all) s.boneTexture = tex; }
function join(s) { if (s.row !== undefined) return; s.row = free.length ? free.pop() : rows++; if (!tex || rows > tex.image.height) sheet(rows); s.boneTexture = tex; s.update = () => {}; s.computeBoneTexture = () => s; s.worn = []; all.add(s); s.dispose = () => { if (all.delete(s)) free.push(s.row); }; }
const bind = THREE.SkinnedMesh.prototype.bind; THREE.SkinnedMesh.prototype.bind = function (s, m) { join(s); bind.call(this, s, m || new THREE.Matrix4()); this.bindMatrix.makeTranslation(s.row, 0, 0); this.bindMatrixInverse.copy(this.bindMatrix).invert(); s.worn.push(this); };
/* clothes. what each part of the body does pulls at the cloth on it: gravity, being swung about, and the wind of going along. the cloth follows on a soft spring, so it lags, swings and settles.
   NEXT: the joint at the other end of each part that wears something loose */
const NEXT = [1, 2, -1, 5, 6, 7, 8, -1, -1, 11, 12, 13, 14], LOOSE = [0, 1, 3, 4, 5, 6, 9, 10, 11, 12], STIFF = 260, DAMP = 9;
function drape(s, o, dt, near) {
  const B = s.bones, H = s.hang || (s.hang = { p: new Float32Array(60), v: new Float32Array(60), at: new Float32Array(60), sp: new Float32Array(60), ok: false }), z = B[0].matrixWorld.elements, big = Math.hypot(z[0], z[1], z[2]) || 1, base = o + 320;
  if (!near || dt <= 0 || dt > 0.12) { if (!near || !H.ok) { for (let i = 0; i < 20; i++) { const q = base + i * 4; data[q] = data[q + 2] = data[q + 3] = 0; data[q + 1] = -big; } H.ok = false; } data[base + 80] = sheets.t; if (!near) return; }
  const first = !H.ok; if (dt > 0 || first) for (const i of LOOSE) {
    const e = B[i].matrixWorld.elements, f = B[NEXT[i]].matrixWorld.elements, k = i * 3, x = (e[12] + f[12]) / 2, y = (e[13] + f[13]) / 2, w = (e[14] + f[14]) / 2; let ax = 0, ay = 0, az = 0, vx = 0, vy = 0, vz = 0;
    if (!first && dt > 0) { vx = (x - H.at[k]) / dt; vy = (y - H.at[k + 1]) / dt; vz = (w - H.at[k + 2]) / dt; if (vx * vx + vy * vy + vz * vz > 6400) vx = vy = vz = 0; /* put down somewhere else */ else { const c = 1 - Math.exp(-14 * dt), px = H.sp[k], py = H.sp[k + 1], pz = H.sp[k + 2]; vx = px + (vx - px) * c; vy = py + (vy - py) * c; vz = pz + (vz - pz) * c; ax = (vx - px) / dt; ay = (vy - py) / dt; az = (vz - pz) / dt; } }
    H.at[k] = x; H.at[k + 1] = y; H.at[k + 2] = w; if (first) { H.sp[k] = H.sp[k + 1] = H.sp[k + 2] = 0; } else { H.sp[k] = vx; H.sp[k + 1] = vy; H.sp[k + 2] = vz; }
    // everything in g. being thrown one way, the cloth goes the other; the wind pushes harder the faster it is
    const v = Math.hypot(vx, vy, vz), d = Math.min(0.5, v * v * 0.0007 + v * 0.006) / (v || 1); let gx = -ax / 24 - vx * d, gy = -1 - ay / 18 - vy * d, gz = -az / 24 - vz * d;
    // most of a pull along an arm or a leg goes into the cloth itself: it can only drop across it
    let lx = f[12] - e[12], ly = f[13] - e[13], lz = f[14] - e[14]; const L = Math.hypot(lx, ly, lz) || 1; lx /= L; ly /= L; lz /= L; const along = (gx * lx + gy * ly + gz * lz) * 0.8; gx -= lx * along; gy -= ly * along; gz -= lz * along; const G = Math.hypot(gx, gy, gz), top = Math.min(1, G * 1.5) / (G || 1); gx *= top; gy *= top; gz *= top;
    if (first) { H.p[k] = gx; H.p[k + 1] = gy; H.p[k + 2] = gz; H.v[k] = H.v[k + 1] = H.v[k + 2] = 0; } else { let left = Math.min(dt, 0.05); while (left > 1e-5) { const h = Math.min(left, 1 / 90), S = h * STIFF, D = Math.exp(-DAMP * h); for (let c = 0; c < 3; c++) { H.v[k + c] = (H.v[k + c] + ((c ? (c > 1 ? gz : gy) : gx) - H.p[k + c]) * S) * D; H.p[k + c] += H.v[k + c] * h; } left -= h; } const q = Math.hypot(H.p[k], H.p[k + 1], H.p[k + 2]); if (q > 1.15) for (let c = 0; c < 3; c++) H.p[k + c] *= 1.15 / q; }
    const q = base + i * 4; data[q] = H.p[k] * big; data[q + 1] = H.p[k + 1] * big; data[q + 2] = H.p[k + 2] * big; data[q + 3] = Math.min(0.55, Math.max(0, v - 5) * 0.026) * big;
  }
  H.ok = true; data[base + 80] = sheets.t; for (const [a, b] of [[2, 1], [7, 5], [8, 6], [13, 11], [14, 12]]) for (let c = 0; c < 4; c++) data[base + a * 4 + c] = data[base + b * 4 + c];
}
// just before the drawing starts, once everybody is where they are going to be. several sheets are used in turn, so that one the phone is still reading from is never written on
export function flush(r, camera) {
  if (!tex) return; const dt = sheets.dt; sheets.dt = 0; sheets.t = (sheets.t + dt) % 500; const E = camera && camera.matrixWorld.elements; for (const s of all) { if (!s.worn.some((m) => m.visible)) { if (s.hang) s.hang.ok = false; continue; } let o = s.row * WIDE * 4; const B = s.bones, I = s.boneInverses; for (let i = 0; i < B.length && i < 20; i++, o += 16) M.multiplyMatrices(B[i].matrixWorld, I[i]).toArray(data, o); if (B.length === 20) { const q = B[0].matrixWorld.elements; drape(s, s.row * WIDE * 4, dt, !E || (q[12] - E[12]) ** 2 + (q[13] - E[13]) ** 2 + (q[14] - E[14]) ** 2 < 900); } } tex = ring[(turn = (turn + 1) % sheets.n)]; for (const s of all) s.boneTexture = tex; tex.needsUpdate = true; r.initTexture(tex);
}
