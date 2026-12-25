/* kicks.js: jumps built out of snow, out on the mountain. Each is a ramp in its own frame: q metres along it, o to the side. */
const { smooth } = window.G;
export class Kicks {
  constructor(list) { this.list = list; this.grid = new Uint16Array(512 * 512); list.forEach((k, i) => { k.L = k.R + k.T + k.E; for (let q = -2; q <= k.L + 2; q += 4) for (let o = -k.w - 4; o <= k.w + 4; o += 4) { const [x, n] = this.at(k, q, o); this.grid[((x + 8192) >> 5) * 512 + ((n + 8192) >> 5)] = i + 1; } }); }
  at(k, q, o) { return [k.x + k.ux * q + k.un * o, k.n + k.un * q - k.ux * o]; }
  add(x, n) { const i = this.grid[((x + 8192) >> 5) * 512 + ((n + 8192) >> 5)]; if (!i) return 0; const k = this.list[i - 1], a = x - k.x, b = n - k.n, q = a * k.ux + b * k.un; if (q <= 0 || q >= k.L) return 0; const o = Math.abs(a * k.un - b * k.ux), w = 1 - smooth(k.w, k.w + 2.2, o); if (w <= 0) return 0; return w * (q < k.R ? k.H * Math.pow(q / k.R, 1.9) : q < k.R + k.T ? k.H : k.H * (0.5 + 0.5 * Math.cos((Math.PI * (q - k.R - k.T)) / k.E))); }
}
