/* core.js: maths, noise and random numbers. Shared by the page and by the training script,
   so nothing in here may touch the browser. Everything hangs off one global, G. */
(function (root) {
  const G = (root.G = root.G || {});

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const TAU = Math.PI * 2;
  const wrap = (a) => {
    a = (a + Math.PI) % TAU;
    if (a < 0) a += TAU;
    return a - Math.PI;
  };
  // move a towards b at a frame-rate independent speed
  const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

  // seeded random numbers (mulberry32)
  function rng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hash2(x, y, seed) {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }

  // smooth value noise in -1..1
  function noise2(x, y, seed) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
    const v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
    const a = hash2(xi, yi, seed), b = hash2(xi + 1, yi, seed);
    const c = hash2(xi, yi + 1, seed), d = hash2(xi + 1, yi + 1, seed);
    return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
  }

  function fbm(x, y, seed, octaves) {
    let sum = 0, amp = 0.5, f = 1;
    for (let i = 0; i < octaves; i++) {
      sum += amp * noise2(x * f, y * f, seed + i * 17);
      f *= 2.03;
      amp *= 0.5;
    }
    return sum;
  }

  // sharp mountain ridges, 0..1
  function ridge(x, y, seed, octaves) {
    let sum = 0, amp = 0.55, f = 1, prev = 1;
    for (let i = 0; i < octaves; i++) {
      let n = 1 - Math.abs(noise2(x * f, y * f, seed + i * 31));
      n *= n;
      sum += n * amp * prev;
      prev = n;
      f *= 2.1;
      amp *= 0.5;
    }
    return sum;
  }

  // smooth interpolation through [position, value] pairs
  function keys(list) {
    return function (t) {
      if (t <= list[0][0]) return list[0][1];
      for (let i = 1; i < list.length; i++) {
        if (t <= list[i][0]) {
          const a = list[i - 1], b = list[i];
          const k = (t - a[0]) / (b[0] - a[0]);
          return a[1] + (b[1] - a[1]) * k * k * (3 - 2 * k);
        }
      }
      return list[list.length - 1][1];
    };
  }

  Object.assign(G, { clamp, lerp, smooth, damp, wrap, TAU, rng, hash2, noise2, fbm, ridge, keys });
})(typeof globalThis !== 'undefined' ? globalThis : window);
