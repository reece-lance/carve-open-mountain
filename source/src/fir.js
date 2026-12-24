/* fir.js: a spruce built the way one grows: rings of drooping boughs round a trunk, each a painted spray of needles with
   snow lying on it. */
import * as THREE from 'three';
const G = window.G, { lerp } = G;
export function needles() { // two boughs side by side: heavy with snow, and mostly bare
  const S = 256, c = document.createElement('canvas'); c.width = S * 2; c.height = S; const k = c.getContext('2d'), r = G.rng(12); k.lineCap = 'round';
  for (const v of [0, 1]) {
    const cx = S * (v + 0.5), twig = (t, sd, w, col, len, lift = 0) => { const y = S - 6 - t * (S - 22), L = len * (0.32 + 0.68 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.82))) * S * 0.46, a = 0.95 - t * 0.42; k.strokeStyle = col; k.lineWidth = w; k.beginPath(); k.moveTo(cx, y - lift); k.quadraticCurveTo(cx + sd * L * 0.5, y - L * Math.cos(a) * 0.35 - lift, cx + sd * L * Math.sin(a), y - L * Math.cos(a) * 0.85 + L * 0.12 - lift); k.stroke(); return [cx + sd * L * Math.sin(a), y - L * Math.cos(a) * 0.85 + L * 0.12]; };
    const G1 = ['#16382c', '#1d4737', '#245643', '#122e25', '#2c6350']; for (let i = 0; i < 120; i++) { const t = r(), sd = r() < 0.5 ? -1 : 1; twig(t, sd, 2.4 + r() * 2.6, G1[(r() * 5) | 0], 0.74 + r() * 0.32); }
    for (let i = 0; i < 620; i++) { const t = r(), sd = r() < 0.5 ? -1 : 1, y = S - 6 - t * (S - 22), L = (0.32 + 0.68 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.82))) * S * 0.4 * r(), x = cx + sd * L, q = y - L * 0.42; k.strokeStyle = G1[(r() * 5) | 0]; k.lineWidth = 1.5; k.beginPath(); k.moveTo(x, q); k.lineTo(x + (r() - 0.5) * 15, q + (r() - 0.7) * 15); k.stroke(); }
    const W = ['#ffffff', '#f3f7fd', '#e6eef8', '#d5e1ef']; for (let i = 0; i < (v ? 26 : 92); i++) { const t = r(), sd = r() < 0.5 ? -1 : 1; twig(t, sd, 4 + r() * (v ? 3 : 7), W[Math.min(3, (r() * r() * 4) | 0)], 0.3 + r() * (v ? 0.4 : 0.56), 2); } k.strokeStyle = '#fff'; k.lineWidth = v ? 3 : 9; k.beginPath(); k.moveTo(cx, S - 14); k.lineTo(cx, 30); k.stroke();
  }
  // carry the colour out past the edges, so nothing dark or bright creeps in when it shrinks
  const im = k.getImageData(0, 0, S * 2, S), d = im.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 90) { d[i] = 88; d[i + 1] = 118; d[i + 2] = 112; } for (let y = 0; y < 18; y++) for (let x = 0; x < 18; x++) d.set([15, 36, 29, 255], (y * S * 2 + x) * 4); const t = new THREE.DataTexture(new Uint8Array(im.data.buffer), S * 2, S, THREE.RGBAFormat); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export function fir(rings, most, fold, seed, bare) {
  const r = G.rng(seed), H = 9.8, P = [], N = [], U = [], C = [], tri = (...v) => { for (const [p, n, u, c] of v) { P.push(...p); N.push(...n); U.push(...u); C.push(c, c, c); } };
  for (let i = 0; i < rings; i++) {
    const k = i / (rings - 1), y = lerp(1.95, H - 0.35, k), R = lerp(2.25, 0.42, Math.pow(k, 0.86)) * (0.92 + r() * 0.16), n = Math.max(4, Math.round(lerp(most, 4, k))), turn = r() * 6;
    for (let j = 0; j < n; j++) {
      const a = turn + (j / n) * 6.283 + (r() - 0.5) * 0.35, L = R * (0.84 + r() * 0.3), w = Math.max(0.42, (R * 6.6) / n), cs = Math.cos(a), sn = Math.sin(a), roll = (r() - 0.5) * 0.5, up = lerp(-0.42, -0.72, k), v = r() < bare ? 0.5 : 0, sh = 0.86 + r() * 0.18, y0 = y + (r() - 0.5) * 0.25, row = (t) => { const o = L * t, dy = up * o + 0.1 * o * o / Math.max(0.5, L); return [-1, 1].map((s) => { const ww = s * w * 0.5; return [[cs * o - sn * ww, y0 + dy + ww * roll - Math.abs(ww) * 0.22 * t, sn * o + cs * ww], [cs * (0.45 + 0.4 * t) - sn * s * 0.3, 0.75, sn * (0.45 + 0.4 * t) + cs * s * 0.3], [v + (s > 0 ? 0.49 : 0.01), 0.99 - t * 0.97], sh * lerp(0.5, 1.12, t)]; }); };
      for (let q = 0; q < fold; q++) { const A = row(q / fold), B = row((q + 1) / fold); tri(A[0], B[1], A[1]); tri(A[0], B[0], B[1]); }
    }
  }
  // the top, and a dark heart so you never see straight through
  for (const a of [0, 1.57]) { const x = Math.cos(a) * 0.34, z = Math.sin(a) * 0.34, n = [0, 0.9, 0.4]; tri([[-x, H - 1.05, -z], n, [0.02, 0.98], 1], [[x, H - 1.05, z], n, [0.48, 0.98], 1], [[0, H + 0.35, 0], n, [0.25, 0.02], 1.05]); }
  const core = 5, dark = [0.25, 0.94]; for (let j = 0; j < core; j++) { const a = (j / core) * 6.283, b = ((j + 1) / core) * 6.283, p = (q, R, y) => [[Math.cos(q) * R, y, Math.sin(q) * R], [Math.cos(q), 0.2, Math.sin(q)], [0.016, 0.03], 1]; tri(p(a, 0.17, -0.4), p(a, 0.17, 1.4), p(b, 0.17, 1.4)); tri(p(a, 0.17, -0.4), p(b, 0.17, 1.4), p(b, 0.17, -0.4)); tri(p(a, 0.62, 1.2), p(a, 0.03, H - 1), p(b, 0.62, 1.2)); }
  const g = new THREE.BufferGeometry(); for (const [k, v, n] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', C, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, n)); g.normalizeNormals(); return g;
}
