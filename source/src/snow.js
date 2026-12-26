/* snow.js: what snow looks like close up, worked out once while loading. Three tiles that repeat without a seam. Red and green say
   which way the surface tips, blue how high it is (128 is level), alpha is a number of its own for every grain.
   grain: 2.6 m of crystals, crumbs and soft lumps. drift: 18 m of ridges cut by the wind. cuts: 30 m of other people's ski tracks. */
import * as THREE from 'three';
const G = window.G, { rng, smooth, clamp, lerp, TAU } = G;

// smooth random hills that repeat every `per` cells
function hills(seed, per) { const r = rng(seed), v = new Float32Array(per * per); for (let i = 0; i < v.length; i++) v[i] = r(); return (x, y) => { x = ((x % per) + per) % per; y = ((y % per) + per) % per; const i = x | 0, j = y | 0, f = x - i, g = y - j, u = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g), i1 = (i + 1) % per, j1 = (j + 1) % per; return lerp(lerp(v[j * per + i], v[j * per + i1], u), lerp(v[j1 * per + i], v[j1 * per + i1], u), w); }; }
function tile(S, H, metres, steep, seed, sharp = 2) { // heights in metres to a picture of slopes
  const d = new Uint8Array(S * S * 4), r = rng(seed), k = S / (2 * metres * steep), M = S - 1; let lo = 1e9, hi = -1e9, sum = 0; for (let i = 0; i < H.length; i++) { const h = H[i]; if (h < lo) lo = h; if (h > hi) hi = h; sum += h; } const mid = sum / H.length, far = Math.max(hi - mid, mid - lo) || 1;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, gx = (H[y * S + ((x + 1) & M)] - H[y * S + ((x - 1) & M)]) * k, gy = (H[((y + 1) & M) * S + x] - H[((y - 1) & M) * S + x]) * k, q = i * 4; d[q] = clamp(gx * 127 + 128, 0, 255); d[q + 1] = clamp(gy * 127 + 128, 0, 255); d[q + 2] = clamp(((H[i] - mid) / far) * 127 + 128, 0, 255); d[q + 3] = r() * 255; }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = sharp; t.needsUpdate = true; return t;
}
function grain() {
  const S = 512, m = 2.6, H = new Float32Array(S * S), a = hills(3, 9), b = hills(4, 23), c = hills(5, 61), e = hills(6, 150), r = rng(7), px = m / S;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S, v = y / S, l = a(u * 9, v * 9), s = b(u * 23, v * 23); H[y * S + x] = l * 0.02 + s * s * 0.013 + c(u * 61, v * 61) * 0.0042 + e(u * 150, v * 150) * 0.0021 + r() * 0.0007; }
  for (let n = 0; n < 240; n++) { const R = (0.006 + r() * r() * 0.022) / px, X = r() * S, Y = r() * S, w = Math.ceil(R), t = 0.6 + r() * 0.5; for (let j = -w; j <= w; j++) for (let i = -w; i <= w; i++) { const q = (i * i + j * j) / (R * R); if (q < 1) H[(((Y + j) & (S - 1)) * S) + ((X + i) & (S - 1))] += Math.sqrt(1 - q) * R * px * t * 0.55; } } // crumbs
  return tile(S, H, m, 0.75, 11);
}
function drift() { // the wind shaves the snow into long overlapping scales, steep at the front and tapering away behind
  const S = 256, m = 18, H = new Float32Array(S * S), a = hills(21, 5), b = hills(22, 11), c = hills(23, 7), e = hills(24, 26), f = hills(25, 14);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S, v = y / S, warp = (a(u * 5, v * 5) - 0.5) * 1.5 + (b(u * 11, v * 11) - 0.5) * 0.5, saw = (n, q) => { const p = v * n + warp * q + (c(u * 7, v * 7) - 0.5) * 1.4, k = p - Math.floor(p); return k < 0.78 ? smooth(0, 1, k / 0.78) : 1 - smooth(0, 1, (k - 0.78) / 0.22); }; const patch = smooth(0.35, 0.7, f(u * 14, v * 14)); H[y * S + x] = saw(9, 1) * 0.07 * patch + saw(17, 1.7) * 0.028 * (1 - patch * 0.5) + a(u * 5, v * 5) * 0.16 + e(u * 26, v * 26) * 0.012; }
  return tile(S, H, m, 0.6, 12);
}
function cuts() { // pairs of grooves in long curves, each with the snow it threw up along its outside
  const S = 1024, m = 30, px = m / S, H = new Float32Array(S * S), r = rng(31), A = S - 1; const groove = (x, y, deep, wide) => { const w = Math.ceil((wide * 2.4) / px), X = x / px, Y = y / px, i0 = Math.floor(X), j0 = Math.floor(Y), far = ((wide * 2.3) / px) ** 2; for (let j = -w; j <= w; j++) for (let i = -w; i <= w; i++) { const e = i0 + i - X, f = j0 + j - Y, d2 = e * e + f * f; if (d2 > far) continue; const d = Math.sqrt(d2) * px, w2 = d / wide, h = d < wide ? -deep * (1 - w2 * w2 * w2 * w2) : d < wide * 2.3 ? deep * 0.45 * Math.sin(((d - wide) / (wide * 1.3)) * Math.PI) : 0; if (!h) continue; const q = ((j0 + j) & A) * S + ((i0 + i) & A); if (h < 0) H[q] = Math.min(H[q], h); else if (H[q] >= 0) H[q] = Math.max(H[q], h); } };
  for (let n = 0; n < 54; n++) { let x = r() * m, y = r() * m, a = r() * TAU; const board = r() < 0.25, L = 9 + r() * 20, bend = (0.05 + r() * 0.12) * (r() < 0.5 ? -1 : 1), len = 8 + r() * 9, ph = r() * TAU, gap = 0.16 + r() * 0.12, deep = 0.012 + r() * 0.02; for (let s = 0; s < L; s += 0.045) { const k = Math.sin((s / len) * TAU + ph); a += bend * k * 0.045 * 3; x += Math.sin(a) * 0.045; y += Math.cos(a) * 0.045; const f = smooth(0, 2, s) * (1 - smooth(L - 2, L, s)) * deep * (0.55 + 0.6 * Math.abs(k)); if (board) groove(x, y, f, 0.07 + 0.05 * (1 - Math.abs(k))); else { groove(x + Math.cos(a) * gap, y - Math.sin(a) * gap, f, 0.045); groove(x - Math.cos(a) * gap, y + Math.sin(a) * gap, f * 0.8, 0.045); } } }
  return tile(S, H, m, 0.7, 13, 4);
}
export const makeSnow = () => { const t = performance.now(), o = { tGrain: { value: grain() }, tDrift: { value: drift() }, tCuts: { value: cuts() } }; makeSnow.ms = performance.now() - t; window.snowMs = makeSnow.ms; return o; };
