/* range.js: the rest of the Alps, from the same survey as the mountain, at its full thirty metres. Two things made beforehand by tools/far.py and tools/farpic.py:
   a net of triangles, small where the ground is broken and near and large where it is even or far away, and a picture of which way every slope tips, how far it stands
   proud of what is round it, and where there is wood. Heights: NASA SRTM. Woods: ESA WorldCover (CC BY 4.0), and beyond that a guess learnt from it. */
import * as THREE from 'three'; import PIC from './range.webp.b64';
const K = 1024, HALF = 40000, AREA = [[6.5, 7, 45.365, 45.72], [6.19, 7, 45.15, 45.94]]; // west, east, south, north
export async function loadRange(U) {
  const im = new Image(); im.src = 'data:image/webp;base64,' + PIC; await im.decode(); const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const k = c.getContext('2d', { willReadFrequently: true }), out = new Uint8Array(K * K * 8);
  const put = (at, ch, x, y, w, h) => { k.drawImage(im, x, y, w, h, 0, 0, K, K); const d = k.getImageData(0, 0, K, K).data; for (let i = 0, o = at + ch; i < d.length; i += 4, o += 4) out[o] = d[i]; }, B = K * K * 4;
  put(0, 0, 0, 0, 1024, 1024); put(0, 1, 1024, 0, 1024, 1024); put(0, 2, 0, 1024, 512, 512); put(0, 3, 512, 1024, 512, 512); put(B, 2, 1024, 1024, 352, 480); put(B, 3, 1376, 1024, 352, 480); put(B, 0, 0, 1536, 704, 960); put(B, 1, 704, 1536, 704, 960);
  const t = new THREE.DataArrayTexture(out, K, K, 2); t.format = THREE.RGBAFormat; t.wrapS = THREE.MirroredRepeatWrapping; /* the survey stops at seven degrees east: past it, the same again the other way round */ t.wrapT = THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; U.tRange = { value: t }; U.uRange = { value: [new THREE.Vector4(), new THREE.Vector4()] }; c.width = c.height = 1;
}
// where the pictures lie, measured from the middle of this mountain
export function placeRange(U, M) { if (!U.uRange) return; const { lat, lon } = M.info, mx = 111320 * Math.cos((lat * Math.PI) / 180), my = 111320; AREA.forEach(([w, e, s, n], i) => U.uRange.value[i].set(1 / ((e - w) * mx), (lon - w) / (e - w), 1 / ((n - s) * my), (n - lat) / (n - s))); }
// the towns down in the valleys, which nobody can visit but everybody can see: how built up each square of the wide map is, with the houses keeping to the flat ground
const TOWNS = [[45.6186, 6.7697, 1500], [45.623, 6.8006, 800], [45.5556, 6.6506, 1000], [45.572, 6.744, 450], [45.55, 6.67, 500], [45.4856, 6.5294, 1100], [45.5906, 6.8839, 450], [45.4683, 6.9056, 700], [45.4483, 6.9806, 900], [45.415, 6.634, 900], [45.3967, 6.566, 800], [45.453, 6.567, 450], [45.442, 6.649, 600], [45.456, 6.693, 450], [45.381, 6.721, 500], [45.628, 6.848, 600], [45.602, 6.733, 350], [45.593, 6.637, 350], [45.547, 6.756, 450], [45.6755, 6.3927, 2600], [45.719, 6.573, 700], [45.76, 6.533, 600], [45.687, 6.575, 350], [45.857, 6.6175, 1300], [45.9237, 6.8694, 1700], [45.892, 6.712, 1300], [45.605, 6.77, 500], [45.54, 6.62, 500], [45.51, 6.57, 500], [45.299, 6.58, 800], [45.19, 6.67, 1000]];
export function townsOf(M) {
  const { n, g, z } = M.far, o = ((n - 1) * g) / 2, { lat, lon } = M.info, mx = 111320 * Math.cos((lat * Math.PI) / 180), out = new Uint8Array(n * n); for (const [la, lo, R] of TOWNS) { const x = (lo - lon) * mx, y = -(la - lat) * 111320, i = Math.round((x + o) / g), j = Math.round((y + o) / g), w = Math.ceil((R * 2.4) / g); if (i < 2 || j < 2 || i > n - 3 || j > n - 3) continue; let low = 1e9; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) low = Math.min(low, z[(j + b) * n + i + a]);
    for (let b = -w; b <= w; b++) for (let a = -w; a <= w; a++) { const I = i + a, J = j + b; if (I < 0 || J < 0 || I >= n || J >= n) continue; const d = Math.hypot(I * g - o - x, J * g - o - y) / R, k = J * n + I, v = 255 * Math.exp(-d * d) * Math.exp(-(((z[k] - low) / 130) ** 2)); if (v > out[k]) out[k] = v; } } return out;
}
// the net: each triangle is either cut in two or left, one bit each, and every new point is stored as how far it is from half way between its neighbours
export function netOf(M) {
  const { rb, rl, rh } = M.net, W = K + 1, at = new Int32Array(W * W).fill(-1), n = rl.length, X = new Uint16Array(n), Y = new Uint16Array(n), Z = new Float32Array(n), T = []; let q = 0, bit = 0;
  const point = (x, y, guess) => { const k = y * W + x, h = at[k]; if (h >= 0) return h; const v = rl[q] | (rh[q] << 8); X[q] = x; Y[q] = y; Z[q] = guess + (v & 1 ? -(v + 1) / 2 : v / 2); return (at[k] = q++); };
  const a = point(0, 0, 1500), b = point(K, K, 1500), c = point(K, 0, 1500), d = point(0, K, 1500), S = [b, a, d, a, b, c];
  while (S.length) { const C = S.pop(), B = S.pop(), A = S.pop(); if (Math.abs(X[A] - X[C]) + Math.abs(Y[A] - Y[C]) > 1 && (rb[bit >> 3] >> (bit++ & 7)) & 1) { const m = point((X[A] + X[B]) >> 1, (Y[A] + Y[B]) >> 1, Math.floor((Z[A] + Z[B]) / 2)); S.push(B, C, m, C, A, m); } else T.push(A, B, C); }
  const P = new Float32Array(n * 3), g = (2 * HALF) / K; for (let i = 0; i < n; i++) { P[i * 3] = X[i] * g - HALF; P[i * 3 + 1] = Z[i]; P[i * 3 + 2] = Y[i] * g - HALF; } return { P, T };
}
