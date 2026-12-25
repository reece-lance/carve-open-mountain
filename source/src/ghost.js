/* ghost.js: your best run on every course, kept so you can race it. Six numbers, five times a second, squeezed into text and kept in
   this browser beside the save. */
import * as THREE from 'three';
const G = window.G, { clamp, lerp, wrap } = G, EACH = 0.2, KEY = 'carve.open.ghosts', W = 8, V = (x, y, z) => new THREE.Vector3(x, y, z);
const pack = (A) => { const b = new Uint8Array(A.buffer); let t = ''; for (let i = 0; i < b.length; i += 4096) t += String.fromCharCode(...b.subarray(i, i + 4096)); return btoa(t); }, open = (t) => new Int16Array(Uint8Array.from(atob(t), (c) => c.charCodeAt(0)).buffer);
export class Ghosts {
  get pack() { return pack; } get unpack() { return open; }
  constructor(M, scene) { this.M = M; this.scene = scene; this.all = {}; this.rivals = {}; /* runs that came with a race somebody sent */ try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); if (o && typeof o === 'object') this.all = o; } catch (e) {} }
  of(name, board) { const g = this.all[name + (board ? '/board' : '')], mine = g && g.t > 0 && typeof g.p === 'string' ? g : null, r = this.rivals[name]; return r && (!mine || mine.t > r.t) ? r : mine; }
  // the start of a race: get the old run out, and start writing down the new one
  begin(C, board, show) { this.stop(); this.C = C; this.board = board ? 1 : 0; this.log = []; this.nextT = 0; const g = this.of(C.name, board); this.g = g; if (!g) return; try { this.p = open(g.p); this.s = open(g.s); } catch (e) { this.g = null; return; } if (show) { this.sk = new G.Skier(this.scene, 'pepper', '', true, g.by ? g.board : this.board); this.sk.mesh.castShadow = false; this.sk.mesh.renderOrder = 2; } }
  stop() { if (this.sk) this.sk.remove(); this.sk = this.g = this.C = this.log = null; }
  tick(t, s) { // every step of the race
    if (!this.log || t < this.nextT || this.log.length > 9000) return; this.nextT += EACH; const S = this.C.start, q = (v, k) => clamp(Math.round(v * k), -32000, 32000); this.log.push(q(s.x - S.x, 10), q(s.n - S.n, 10), q(s.y - this.M.h(s.x, s.n), 40), q(wrap(s.yaw), 5000), q(s.lean, 1000), q(s.spin || 0, 400), q(s.flip || 0, 400), (s.air ? 1 : 0) + (s.down > 0 ? 2 : 0) + (s.sw ? 4 : 0));
  }
  // over the line. keeps it if it beats the one there is
  done(t, split) { const key = this.C && this.C.name + (this.board ? '/board' : ''), g = key && this.all[key]; if (!this.log || (g && g.t <= t)) return false; this.all[key] = { t: Math.round(t * 100) / 100, p: pack(Int16Array.from(this.log)), s: pack(Int16Array.from(split.map((v) => clamp(Math.round(v * 50), 0, 32000)))) }; try { localStorage.setItem(KEY, JSON.stringify(this.all)); } catch (e) { return false; } return true; }
  // how far ahead (less than nothing) or behind the old run, at the place on the course you have got to
  delta(w) { if (!this.g || !this.s || !w.split) return null; const n = w.split.length - 1; if (n < 3 || n >= this.s.length) return null; return w.split[n] + w.pen - this.s[n] / 50; }
  at(t) { // where it was then, on a smooth line through its marks
    const P = this.p, n = P.length / W, k = clamp(t / EACH, 0, n - 1.001), i = Math.floor(k), f = k - i, a = (j, c) => P[clamp(j, 0, n - 1) * W + c], S = this.C.start, cr = (c) => { const p0 = a(i - 1, c), p1 = a(i, c), p2 = a(i + 1, c), p3 = a(i + 2, c); return p1 + 0.5 * f * (p2 - p0 + f * (2 * p0 - 5 * p1 + 4 * p2 - p3 + f * (3 * (p1 - p2) + p3 - p0))); }, x = S.x + cr(0) / 10, N = S.n + cr(1) / 10, y0 = a(i, 3) / 5000; const jump = Math.abs(a(i + 1, 5) - a(i, 5)) > 900 || Math.abs(a(i + 1, 6) - a(i, 6)) > 900;
    return { x, n: N, up: Math.max(0, lerp(a(i, 2), a(i + 1, 2), f) / 40), yaw: y0 + wrap(a(i + 1, 3) / 5000 - y0) * f, lean: lerp(a(i, 4), a(i + 1, 4), f) / 1000, spin: jump ? a(i, 5) / 400 : lerp(a(i, 5), a(i + 1, 5), f) / 400, flip: jump ? a(i, 6) / 400 : lerp(a(i, 6), a(i + 1, 6), f) / 400, fl: a(i, 7), v: Math.hypot(a(i + 1, 0) - a(i, 0), a(i + 1, 1) - a(i, 1)) / 10 / EACH, over: k >= n - 1.01 };
  }
  draw(t, me, dt) {
    if (!this.sk) return; const o = this.at(Math.max(0, t)), M = this.M, d = Math.hypot(o.x - me.x, o.n - me.n), y = M.h(o.x, o.n) + o.up, [gx, gn] = M.slope(o.x, o.n, 0.8); this.sk.show(d > 2.4 && d < 500 && !(o.fl & 2) && !(o.over && t > 1)); this.sk.distance(d);
    this.sk.pose({ x: o.x, y, z: -o.n, yaw: o.yaw, lean: o.lean, slip: 0, speed: t > 0 ? o.v : 0, pitch: t > 0 && Math.abs(o.lean) < 0.25 ? 0.7 : 0, air: !!(o.fl & 1), airT: o.fl & 1 ? 0.6 : 0, vy: 0, spin: o.spin, flip: o.flip, sw: o.fl & 4 ? 1 : 0, down: 0, land: 0, done: false, moving: t > 0, steer: o.lean, gap: o.up }, V(-gx, 1, gn).normalize(), dt || 0.0001);
  }
}
