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
// the net: each triangle is either cut in two or left, one bit each, and every new point is stored as how far it is from half way between its neighbours
export function netOf(M) {
  const { rb, rl, rh } = M.net, W = K + 1, at = new Int32Array(W * W).fill(-1), n = rl.length, X = new Uint16Array(n), Y = new Uint16Array(n), Z = new Float32Array(n), T = []; let q = 0, bit = 0;
  const point = (x, y, guess) => { const k = y * W + x, h = at[k]; if (h >= 0) return h; const v = rl[q] | (rh[q] << 8); X[q] = x; Y[q] = y; Z[q] = guess + (v & 1 ? -(v + 1) / 2 : v / 2); return (at[k] = q++); };
  const a = point(0, 0, 1500), b = point(K, K, 1500), c = point(K, 0, 1500), d = point(0, K, 1500), S = [b, a, d, a, b, c];
  while (S.length) { const C = S.pop(), B = S.pop(), A = S.pop(); if (Math.abs(X[A] - X[C]) + Math.abs(Y[A] - Y[C]) > 1 && (rb[bit >> 3] >> (bit++ & 7)) & 1) { const m = point((X[A] + X[B]) >> 1, (Y[A] + Y[B]) >> 1, Math.floor((Z[A] + Z[B]) / 2)); S.push(B, C, m, C, A, m); } else T.push(A, B, C); }
  const P = new Float32Array(n * 3), g = (2 * HALF) / K; for (let i = 0; i < n; i++) { P[i * 3] = X[i] * g - HALF; P[i * 3 + 1] = Z[i]; P[i * 3 + 2] = Y[i] * g - HALF; } return { P, T };
}
