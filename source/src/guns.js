/* guns.js: snow machines. When no fresh snow is lying they are out along the edges of a few pistes, day and night, each building a long soft
   heap you can ride over, with untouched snow for thirty metres around it. Overnight they move to other pistes. The day's number alone
   settles which, so friends on the mountain together see the same ones. */
import * as THREE from 'three'; import { today } from './daily.js';
const G = window.G, { clamp, damp, smooth, rng } = G, { Shape, M4 } = G, U = G.U, A = G.Audio, R = Math.random, SITES = 5, EACH = 4, GAP = 46, FLY = 5.2, DROPS = 300, REACH = 30, SEE = 1500, HEAP = { H: 1.05, L: 9.5, W: 6 }, OUT = 13.5, TIP = 0.45;

// where one patch of snow ends: 1 in the middle, 0 at the edge
const soft = (d) => 1 - smooth(0.6, 1, d / REACH);
function machine(s, x, y, n, yaw, tall) { // faces -z before it is turned; the barrel tips up by TIP
  const at = new THREE.Matrix4().makeRotationY(-yaw).setPosition(x, y, -n), put = (g, c, m) => s.add(g, c, at.clone().multiply(m)), cyl = (a, b, h, c, m, k = 16) => put(new THREE.CylinderGeometry(a, b, h, k), c, m), box = (w, h, d, c, ...p) => put(new THREE.BoxGeometry(w, h, d), c, M4(...p)), H = tall ? 3.3 : 1.75, T = new THREE.Matrix4().makeRotationX(TIP).setPosition(0, H, 0), on = (g, c, ...p) => put(g, c, T.clone().multiply(M4(...p)));
  const blue = '#1f5fa8', pale = '#dfe5ea', dark = '#15181d', grey = '#7d858f', pad = '#f0781e';
  if (tall) { cyl(0.13, 0.16, H + 0.7, grey, M4(0, H / 2 - 0.5, 0), 12); cyl(0.42, 0.42, 1.7, pad, M4(0, 0.7, 0), 14); cyl(0.43, 0.43, 0.22, pale, M4(0, 1.15, 0), 14); }
  else { box(1.5, 0.12, 0.12, grey, 0, 0.35, 0.45); box(1.5, 0.12, 0.12, grey, 0, 0.35, -0.45); for (const k of [-1, 1]) { cyl(0.34, 0.34, 0.2, dark, M4(k * 0.78, 0.3, 0.05, 0, 0, Math.PI / 2), 18); cyl(0.17, 0.17, 0.21, pale, M4(k * 0.79, 0.3, 0.05, 0, 0, Math.PI / 2), 12); } cyl(0.1, 0.13, H - 0.2, grey, M4(0, H / 2, 0), 10); box(0.12, 0.1, 1.5, grey, 0, 0.3, 0.9); box(1.7, 0.9, 0.16, pad, 0, 0.55, 0.95); }
  // the barrel, with a fan inside it and a ring of nozzles round its mouth
  const X = Math.PI / 2, tube = (a, b, h, open) => new THREE.CylinderGeometry(a, b, h, 24, 1, !!open); on(tube(0.52, 0.6, 1.25), blue, 0, 0, 0.05, -X); on(tube(0.62, 0.62, 0.16), pale, 0, 0, 0.6, -X); on(tube(0.63, 0.56, 0.22), pale, 0, 0, -0.62, -X); on(new THREE.CircleGeometry(0.5, 24), dark, 0, 0, -0.735, 0, Math.PI); on(tube(0.13, 0.13, 0.1), grey, 0, 0, -0.76, -X); for (let i = 0; i < 5; i++) { const a = (i / 5) * G.TAU; on(new THREE.BoxGeometry(0.13, 0.36, 0.02), '#4d545e', Math.sin(a) * 0.29, Math.cos(a) * 0.29, -0.75, 0, 0, -a); }
  for (let i = 0; i < 16; i++) { const a = (i / 16) * G.TAU; on(new THREE.CylinderGeometry(0.028, 0.028, 0.1, 6), '#c9a13b', Math.sin(a) * 0.57, Math.cos(a) * 0.57, -0.76, X); } on(new THREE.BoxGeometry(0.4, 0.3, 0.55), grey, 0, -0.66, 0.1); on(new THREE.SphereGeometry(0.09, 10, 8), '#fff2c4', 0, 0.72, -0.35);
  // the box of switches, the water point and its hose
  box(0.42, 0.6, 0.26, pale, 0.75, tall ? 1.35 : 1.0, 0.25); box(0.08, 0.05, 0.02, '#38c15c', 0.75, tall ? 1.5 : 1.15, 0.11); box(0.34, 0.95, 0.34, blue, -1.9, 0.35, 1.3); box(0.38, 0.12, 0.38, pale, -1.9, 0.86, 1.3); { const c = new THREE.CatmullRomCurve3([[-1.9, 0.6, 1.1], [-1.75, 0.12, 0.6], [-0.9, 0.06, 0.7], [-0.25, 0.2, 0.35], [-0.12, H * 0.55, 0.28], [0, H - 0.5, 0.2]].map((p) => new THREE.Vector3(...p))); put(new THREE.TubeGeometry(c, 22, 0.05, 7), '#b3201f', new THREE.Matrix4()); }
}

export class Guns {
  constructor(game) {
    this.g = game; const M = game.M; this.all = []; this.grid = new Uint8Array(256 * 256); this.w = 1; this.f = 1; this.last = game.sky.hour; this.due = false; this.told = false; this.t = 0; this.todo = []; this.blow = U.uBlow.value; this.p = game.spray.pts.material.uniforms;
    // the plume is worked out on the graphics chip from the time alone: every flake leaves the barrel, slows in the air, and drifts down
    this.mat = new THREE.ShaderMaterial({ uniforms: { ...G.U, uPx: this.p.uPx, uAir: this.p.uAir, uLit: this.p.uLit, uOn: { value: 1 }, uRate: { value: 1 } }, transparent: true, depthWrite: false,
      vertexShader: G.SUN + `attribute vec4 seed; attribute vec3 way; uniform float uPx, uOn, uLit, uTime; uniform vec3 uWind; varying float vA, vL, vR, vN; varying vec3 vV;
        void main() {
          float jet = step(seed.y, .42), life = mix(${FLY.toFixed(1)}, 1.5, jet), age = fract(seed.x + uTime / life), t = age * life, /* two in five only live for the first rush out of the barrel, which keeps that thick */ e = 1. - exp(-1.05 * t); float sway = sin(uTime * .22 + seed.w) * .2, c = cos(sway), s = sin(sway);
          vec3 d = normalize(vec3(way.x * c - way.z * s, way.y, way.x * s + way.z * c) + (vec3(seed.y, seed.z, fract(seed.y * 7.13 + seed.z * 3.7)) - .5) * mix(.34, .2, jet));
          vec3 q = position + d * 15.5 * (.8 + .4 * fract(seed.z * 5.3)) * e; q.y -= 2.9 * (t - e / 1.05); q += vec3(uWind.x, 0., uWind.z) * .16 * t * t * .35;
          q += vec3(sin(q.z * .5 + uTime * 1.3 + seed.y * 6.), sin(q.x * .45 + uTime + seed.z * 6.) * .6, sin(q.y * .6 + uTime * 1.1 + seed.y * 9.)) * .22 * t;
          vec4 m = viewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * m; float size = .5 + 1.5 * t * exp(-t * .13), px = uPx * size / max(.4, -m.z); gl_PointSize = clamp(px, 1., max(8., uPx * .125));
          vA = uOn * mix(mix(.5, .27, smoothstep(.0, .5, age)), .55, jet) * smoothstep(0., .02, age) * smoothstep(1., mix(.66, .3, jet), age) * smoothstep(1.2, 7., -m.z) * min(1., px) * exp(-length(m.xyz) * .0011); if (vA < .004) gl_Position = vec4(2., 2., 2., 1.);
          vL = sunny(q) * uLit; vR = fract(seed.y * 13.7 + seed.z); vN = exp(-t * .75); vV = normalize(q - cameraPosition);
        }`,
      fragmentShader: `varying float vA, vL, vR, vN; varying vec3 vV; uniform vec3 uSunCol, uSunDir, uAir; uniform float uNight; uniform sampler2D uNoise;
        void main() {
          vec2 p = gl_PointCoord - .5; float r = length(p) * 2.; if (r > 1.) discard; float cs = cos(vR * 6.283), sn = sin(vR * 6.283); vec4 t = texture2D(uNoise, mat2(cs, sn, -sn, cs) * p * .33 + vR * 7.3);
          float a = smoothstep(1., 0., r) * (.35 + .8 * smoothstep(.34, .66, t.r)) * vA; if (a < .004) discard; float up = clamp(.6 - p.y * .8 + (t.g - .5) * .6, 0., 1.), back = pow(max(dot(vV, uSunDir), 0.), 5.);
          vec3 c = uAir * (1.3 + .4 * up) + uSunCol * vL * (.55 + .55 * up + back) + vec3(1., .93, .8) * uNight * (.1 + .75 * vN); /* the lamp on the barrel */ c = mix(c, vec3(dot(c, vec3(.3, .5, .2))), .4); gl_FragColor = linearToOutputTexel(vec4(min(vec3(1.), c), a));
        }` });
    this.day = today(); this.move(this.day, true);
  }
  // every stretch of piste where a line of machines could stand
  spots() {
    if (this.L) return this.L; const g = this.g, M = g.M, L = (this.L = []), keep = [], add = (x, n, r) => keep.push([x, n, r]); for (const c of g.races.all) { add(c.start.x, c.start.n, 60); add(c.fin.x, c.fin.n, 60); for (const q of c.gates) add(q.x, q.n, 34); } if (g.daily && g.daily.c) for (const q of g.daily.c.gates || []) add(q.x, q.n, 34); for (const q of g.stunts.all) add(q.x, q.n, 75); for (const l of M.lifts) { add(l.a[0], l.a[1], 60); add(l.b[0], l.b[1], 60); } for (const q of [...g.apres.all, ...g.homes.all, ...g.heli.pads]) add(q.x, q.n, 70); { const P = M.park; for (let d = -20; d < P.L + 40; d += 40) { const [x, n] = P.at(d, 0); add(x, n, 60); } }
    const ok = (x, n) => { for (const k of keep) if (Math.abs(k[0] - x) < k[2] && Math.hypot(k[0] - x, k[1] - n) < k[2]) return false; return true; }, stand = (x, n) => { if (!M.inside(x, n, 90) || M.home(x, n) || M.wall(x, n, 2)) return false; const d = M.sd(x, n); if (d < 1.2 || d > 6 || Math.hypot(...M.slope(x, n, 1.5)) > 0.6) return false; for (const o of M.around(x, n)) if (Math.hypot(o.x - x, o.n - n) < o.r + 1.5) return false; return true; };
    for (const r of M.runs) { if (r.park || !r.known || r.len < 420) continue; let i = 1; for (let s0 = 70; s0 + GAP * EACH < r.len - 60; s0 += 60) {
      while (i < r.s.length - 2 && r.s[i] < s0) i++; const guns = []; let j = i, sd = L.length % 2 ? 1 : -1; for (let k = 0; k < EACH; k++) { while (j < r.s.length - 2 && r.s[j] < s0 + k * GAP) j++; const p = r.p[j], a = r.p[Math.max(0, j - 2)], b = r.p[Math.min(r.p.length - 1, j + 2)], h = Math.atan2(b[0] - a[0], b[1] - a[1]), st = (M.h(a[0], a[1]) - M.h(b[0], b[1])) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1); if (r.w[j] < 7.5 || st < 0.06 || st > 0.38 || !ok(p[0], p[1])) break; let q = null; for (const side of [sd, -sd]) { for (const off of [2.6, 3.8, 5]) { const w = r.w[j] + off, x = p[0] + Math.cos(h) * side * w, n = p[1] - Math.sin(h) * side * w; if (!stand(x, n)) continue; const yaw = h - side * (Math.PI / 2 + 0.5) + (side > 0 ? 1 : -1) * 1.0, hx = x + Math.sin(yaw) * OUT, hn = n + Math.cos(yaw) * OUT; if (M.sd(hx, hn) > -2.5) continue; q = { x, n, yaw, hx, hn, along: h, side }; break; } if (q) break; } if (q) guns.push(q); sd = -sd; } if (guns.length >= 3) L.push({ run: r, guns, x: guns[1].hx, n: guns[1].hn, s0 }); } }
    return L;
  }
  pick(day) { const L = this.spots(), r = rng(day * 9176 + 77), out = []; for (let i = 0; i < 900 && out.length < SITES; i++) { const q = L[Math.floor(r() * L.length)], far = i < 500 ? 1100 : 500; if (q && !out.some((o) => o.run === q.run || Math.hypot(o.x - q.x, o.n - q.n) < far)) out.push(q); } return out; }
  // take yesterday's away and set today's up
  move(day, quick) {
    const g = this.g, M = g.M; this.day = day; this.due = false; this.told = false; this.t = 0; for (const q of this.all) { for (const s of q.solids) M.solid.drop(s); for (const m of [q.mesh, q.cloud, ...q.heaps]) if (m) { g.scene.remove(m); m.geometry.dispose(); } } this.grid.fill(0); this.todo = [];
    this.all = this.pick(day).map((q, i) => ({ ...q, i, solids: [], heaps: [], up: 0 })); for (const q of this.all) for (const u of q.guns) for (let a = -REACH; a <= REACH; a += 15) for (let b = -REACH; b <= REACH; b += 15) this.grid[((u.hx + a + 8192) >> 6) * 256 + ((u.hn + b + 8192) >> 6)] = q.i + 1; M.whales = this; for (const q of this.all) this.todo.push(() => this.build(q), ...q.guns.map((u) => () => this.heap(q, u))); if (quick) while (this.todo.length) this.todo.shift()();
  }
  build(q) {
    const g = this.g, M = g.M, s = new Shape(), n = q.guns.length, N = n * DROPS, P = new Float32Array(N * 3), D = new Float32Array(N * 3), S = new Float32Array(N * 4), r = rng(q.i * 31 + 5); q.guns.forEach((u, k) => { const y = M.h(u.x, u.n), tall = (k + q.i) % 3 !== 2, H = tall ? 3.3 : 1.75; u.y = y; machine(s, u.x, y, u.n, u.yaw, tall); const o = { x: u.x, n: u.n, r: 0.55, y: y - 1, top: y + H + 0.6 }; q.solids.push(o); M.solid.push(o); u.d = [Math.sin(u.yaw) * Math.cos(TIP + 0.03), Math.sin(TIP + 0.03), -Math.cos(u.yaw) * Math.cos(TIP + 0.03)]; u.m = [u.x + Math.sin(u.yaw) * 0.7, y + H + 0.36, -u.n - Math.cos(u.yaw) * 0.7]; u.ph = r() * 6; });
    for (let i = 0; i < N; i++) { const u = q.guns[i % n]; /* one flake to each in turn, so that drawing fewer thins them all alike */ P.set(u.m, i * 3); D.set(u.d, i * 3); S.set([(Math.floor(i / n) * 0.618034) % 1, r(), r(), u.ph], i * 4); }
    q.mesh = new THREE.Mesh(s.geo(), g.town.lit); q.mesh.castShadow = q.mesh.receiveShadow = true; q.mesh.visible = false; q.mesh.geometry.computeBoundingSphere(); const c = new THREE.BufferGeometry(); c.setAttribute('position', new THREE.BufferAttribute(P, 3)); c.setAttribute('way', new THREE.BufferAttribute(D, 3)); c.setAttribute('seed', new THREE.BufferAttribute(S, 4)); c.boundingSphere = new THREE.Sphere(new THREE.Vector3(q.x, M.h(q.x, q.n), -q.n), 150); q.cloud = new THREE.Points(c, this.mat); q.cloud.renderOrder = 11; q.cloud.visible = false; q.count = N; g.scene.add(q.mesh, q.cloud);
  }
  // the heap under one machine, finer than the ground around it
  heap(q, u) {
    const M = this.g.M, c = Math.cos(u.along), s = Math.sin(u.along), nu = 38, nv = 26, P = new Float32Array((nu + 1) * (nv + 1) * 3), N = new Float32Array(P.length), I = [], e = 0.25; for (let i = 0, k = 0; i <= nu; i++) for (let j = 0; j <= nv; j++, k += 3) { const a = (i / nu - 0.5) * 2 * (HEAP.L + 0.4), b = (j / nv - 0.5) * 2 * (HEAP.W + 0.4), x = u.hx + s * a + c * b, n = u.hn + c * a - s * b, y = M.h(x, n), gx = (M.h(x + e, n) - M.h(x - e, n)) / (2 * e), gn = (M.h(x, n + e) - M.h(x, n - e)) / (2 * e), l = 1 / Math.hypot(gx, 1, gn); P[k] = x; P[k + 1] = y - (this.add(x, n) < 0.03 ? 0.09 : 0); P[k + 2] = -n; N[k] = -gx * l; N[k + 1] = l; N[k + 2] = gn * l; if (i < nu && j < nv) { const v = i * (nv + 1) + j; I.push(v, v + nv + 1, v + 1, v + 1, v + nv + 1, v + nv + 2); } }
    { /* whichever way round it takes to face the sky */ const [a, b, d] = [I[0] * 3, I[1] * 3, I[2] * 3], y = (P[b + 2] - P[a + 2]) * (P[d] - P[a]) - (P[b] - P[a]) * (P[d + 2] - P[a + 2]); if (y < 0) for (let i = 0; i < I.length; i += 3) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]]; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(I); g.computeBoundingSphere(); const m = new THREE.Mesh(g, this.g.ground.mat); m.receiveShadow = true; m.matrixAutoUpdate = false; m.visible = false; m.renderOrder = 0.3; this.g.scene.add(m); q.heaps.push(m);
  }
  site(x, n) { const i = this.grid[((x + 8192) >> 6) * 256 + ((n + 8192) >> 6)]; return i ? this.all[i - 1] : null; }
  // how much higher the snow is here
  add(x, n) { const q = this.site(x, n); if (!q) return 0; let y = 0; for (const u of q.guns) { const a = x - u.hx, b = n - u.hn, c = Math.cos(u.along), s = Math.sin(u.along), p = Math.abs(a * s + b * c) / HEAP.L, o = Math.abs(a * c - b * s) / HEAP.W; if (p < 1 && o < 1) y = Math.max(y, HEAP.H * (0.5 + 0.5 * Math.cos(Math.PI * p)) * (0.5 + 0.5 * Math.cos(Math.PI * o))); } return y; }
  // how fresh it is, 0 to 1
  at(x, n) { const q = this.site(x, n), g = this.g; if (!q || g.races.now || g.contest.now) return 0; let k = 0; for (const u of q.guns) k = Math.max(k, soft(Math.hypot(x - u.hx, n - u.hn))); return k * this.f; }
  get on() { return this.want > 0; }
  update(dt, play) {
    const g = this.g, sky = g.sky, h = sky.hour, s = g.me.s, cp = g.camera.position, was = this.last; this.last = h; if (h < was - 3) this.due = true; /* past midnight, or slept through it */ if (this.todo.length) this.todo.shift()();
    if (this.due && h > 1 && !this.all.some((q) => Math.hypot(q.x - s.x, q.n - s.n) < 330) && !this.pick(this.day + 1).some((q) => Math.hypot(q.x - s.x, q.n - s.n) < 330)) this.move(this.day + 1);
    this.want = g.powder.k < 0.45 && sky.snowing < 0.12 && sky.wet < 0.7 ? 1 : 0; this.w = clamp(this.w + clamp(this.want - this.w, -dt / 6, dt / 6), 0, 1); this.f = clamp(this.f + (this.want ? dt / 45 : -dt / 200), 0, 1); this.mat.uniforms.uOn.value = this.w;
    if (play && this.want && !this.told && (this.t += dt) > 14 && h > 7.6 && h < 17 && !g.races.now && !g.jobs.now && !g.contest.now && !g.me.ride) { this.told = true; const N = [...new Set(this.all.map((q) => q.run.title || q.run.name))].slice(0, 3); g.say('Snow machines are on', `Fresh snow on ${N.slice(0, -1).join(', ')} and ${N[N.length - 1]}`); }
    const low = g.q && g.q.px < 1.3 ? 0.6 : 1; let best = null, bd = 1e9, near = null, nd = 1e9; for (const q of this.all) { const d = Math.hypot(q.x - cp.x, q.n + cp.z); if (q.mesh) { q.mesh.visible = d < 700; q.cloud.visible = d < SEE && this.w > 0.01; q.cloud.geometry.setDrawRange(0, Math.floor(q.count * low * (d > 500 ? 0.55 : 1))); } for (const m of q.heaps) m.visible = d < 600; if (d < bd) { bd = d; best = q; } }
    for (let i = 0; i < EACH; i++) { const u = best && bd < 700 && best.guns[i], b = this.blow[i]; if (u) b.set(u.hx, -u.hn, REACH, this.f); else b.w = 0; }
    if (best && bd < 400) for (const u of best.guns) { const d = Math.hypot(u.x - cp.x, u.n + cp.z); if (d < nd) { nd = d; near = u; } }
    A.guns(play && near ? this.w * clamp(1 - nd / 170, 0, 1) ** 1.8 : 0, near ? Math.sin(G.wrap(Math.atan2(near.x - cp.x, near.n + cp.z) - g.cam.yaw)) * 0.7 : 0);
    // skiing through it
    if (play && this.w > 0.5 && near && nd < 40 && !g.me.ride) for (const u of best.guns) { const a = cp.x - u.x, b = -cp.z - u.n, f = a * Math.sin(u.yaw) + b * Math.cos(u.yaw), o = Math.abs(a * Math.cos(u.yaw) - b * Math.sin(u.yaw)); if (f < 3 || f > 24 || o > 2 + f * 0.32) continue; const v = Math.hypot(s.vx, s.vn), y = g.cam.yaw; for (let i = 0; i < 6; i++) { const d = 1.6 + R() * 7, w = (R() - 0.5) * d; g.spray.grain(cp.x + Math.sin(y) * d + Math.cos(y) * w, cp.y + (R() - 0.35) * d * 0.7, cp.z - Math.cos(y) * d + Math.sin(y) * w, Math.sin(u.yaw) * 3 + s.vx * 0.2, -1.5, -Math.cos(u.yaw) * 3 - s.vn * 0.2, 0.018 + R() * 0.03, 0.45); } if (R() < 0.35 + v * 0.01) g.spray.emit(cp.x + Math.sin(y) * 5 + (R() - 0.5) * 5, cp.y - 0.4 + R(), cp.z - Math.cos(y) * 5 + (R() - 0.5) * 5, Math.sin(u.yaw) * 3, -0.6, -Math.cos(u.yaw) * 3, 0.5 + R() * 0.5, 0.7); break; }
  }
}
