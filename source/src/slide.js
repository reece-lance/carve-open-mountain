/* slide.js: avalanches. Steep, open, unskied snow carries a load; skiing it may set it off. A crack opens above you, and the
   whole slope comes down: hundreds of blocks sliding under real gravity over the real ground, inside a cloud of powder. */
import * as THREE from 'three';
const G = window.G, { clamp, smooth, lerp } = G;
const N = 320, P = 900;

export class Slides {
  constructor(M, scene) {
    this.M = M; this.scene = scene; this.live = null; this.calm = 25; this.load = 0; this.o = new THREE.Object3D();
    this.blocks = new THREE.InstancedMesh(G.Look.rockGeo(5), G.dress(new THREE.MeshLambertMaterial({ color: '#f7faff' }), { key: 'slab', fLight: 'outgoingLight = min(outgoingLight * vec3(1.02, 1.1, 1.22) * 1.12, vec3(.97, .985, 1.));' }), N); this.blocks.count = 0; this.blocks.frustumCulled = false; this.blocks.castShadow = true; scene.add(this.blocks);
    this.b = Array.from({ length: N }, () => ({ x: 0, n: 0, y: 0, vx: 0, vn: 0, s: 1, r: 0, k: 0, on: false }));
    // the cloud
    this.pp = new Float32Array(P * 3); this.pd = new Float32Array(P * 3); this.pv = new Float32Array(P * 3); this.pi = 0; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pp, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('d', new THREE.BufferAttribute(this.pd, 3).setUsage(THREE.DynamicDrawUsage));
    this.cloud = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { ...G.U, uPx: { value: 800 } }, transparent: true, depthWrite: false, vertexShader: G.SUN + 'varying float vL; attribute vec3 d; uniform float uPx; varying float vA, vR; void main() { vec4 m = viewMatrix * vec4(position, 1.); gl_Position = d.x > 0. ? projectionMatrix * m : vec4(2., 2., 2., 1.); gl_PointSize = clamp(uPx * d.y / max(1., -m.z), 1., 640.); vA = min(1., d.x * 2.2) * min(1., (1. - d.x) * 7.) * smoothstep(1., 9., -m.z); vR = d.z; vL = sunny(position); }', fragmentShader: 'varying float vL; varying float vA, vR; uniform vec3 uHor, uGlow, uSunCol; uniform float uStars; uniform sampler2D uNoise; void main() { vec2 p = gl_PointCoord - .5; float r = length(p) * 2., q = texture2D(uNoise, p * .22 + vR).r; float a = smoothstep(1., .2, r + (q - .5) * 1.1) * vA * .6; if (a < .01) discard; float up = clamp(.52 - p.y * .75 + (q - .5) * .7, 0., 1.); vec3 c = mix(uHor * vec3(.66, .74, .86), mix(uHor * vec3(.86, .92, 1.), vec3(1., .985, .96), vL), up); gl_FragColor = vec4(c * (1. - uStars * .72), a); }' })); this.cloud.frustumCulled = false; this.cloud.renderOrder = 13; scene.add(this.cloud);
    // the crack across the slope
    this.crack = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#5f7896', transparent: true, opacity: 0.85, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })); this.crack.frustumCulled = false; this.crack.visible = false; scene.add(this.crack);
  }
  // how likely this spot is to go: steep, open, off the piste, not cliff. 0 to 1
  risk(x, n) { const M = this.M; M.base(x, n); const a = Math.hypot(M.gx, M.gn), y = M.h(x, n); return smooth(0.52, 0.68, a) * (1 - smooth(1.05, 1.3, a)) * smooth(12, 26, M.sd(x, n)) * (1 - smooth(0.12, 0.35, M.density(x, n))) * smooth(1750, 1950, y); }
  start(x, n, size = 1) {
    const M = this.M, d = M.downhill(x, n, 14), ux = Math.sin(d), un = Math.cos(d), rx = un, rn = -ux, up = 38 + 20 * size, W = 40 + 38 * size, line = []; for (let k = -10; k <= 10; k++) { const j = (G.hash2(k, x | 0, 5) - 0.5) * 7 + (k / 10) ** 2 * -9; line.push([x - ux * (up + j) + (rx * k * W) / 10, n - un * (up + j) + (rn * k * W) / 10]); }
    this.live = { t: 0, near: 1e9, line, d, x, n, v: 0, end: false, front: 0, size }; const p = []; for (let i = 0; i < 20; i++) { const a = line[i], b = line[i + 1], w = 0.35 + 0.9 * (1 - Math.abs(i - 10) / 11); for (const [q, s] of [[a, 1], [b, 1], [b, -1], [a, 1], [b, -1], [a, -1]]) p.push(q[0] + ux * w * s, M.h(q[0] + ux * w * s, q[1] + un * w * s) + 0.07, -(q[1] + un * w * s)); } this.crack.geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); this.crack.visible = true; this.crack.material.opacity = 0.85;
    this.b.forEach((b, i) => { let deep = 0; for (let t = 0; t < 14; t++) { const k = 10 + (Math.random() - 0.5) * 20 * (1 - t * 0.05), q = Math.min(19, k | 0), f = k - q, a = line[q], c = line[q + 1]; deep = Math.random() ** 1.15 * (up + 4); b.x = lerp(a[0], c[0], f) + ux * deep; b.n = lerp(a[1], c[1], f) + un * deep; const g = M.slope(b.x, b.n, 5); if (Math.hypot(...g) > 0.44) break; } b.y = M.h(b.x, b.n); b.vx = b.vn = b.v = 0; b.s = 0.22 + Math.random() ** 2.2 * 0.95; b.r = Math.random() * 6; b.k = 0.5 + Math.random() * 0.9; b.on = true; b.go = 0.9 + (deep / up) * 0.4 + Math.random() * 0.5; b.still = 0; }); this.blocks.count = N; this.calm = 70; this.load = 0;
  }
  hits(x, n) { if (!this.live || this.live.end) return false; let c = 0; for (const b of this.b) if (b.on && b.v > 3 && Math.abs(b.x - x) < 6 && Math.abs(b.n - n) < 6) if (++c > 1) return true; return false; }
  puff(x, y, z, size, vx, vz) { const i = this.pi; this.pi = (i + 1) % P; this.pp.set([x, y, z], i * 3); this.pv.set([vx, 1.4 + Math.random() * 3.4, vz], i * 3); this.pd.set([1, size, Math.random()], i * 3); }
  update(dt, me, sky, px) {
    const M = this.M, L = this.live; this.cloud.material.uniforms.uPx.value = px;
    // is somebody asking for trouble?
    this.calm -= dt; const r = me && !me.air && !(me.down > 0) ? this.risk(me.x, me.n) : 0; this.danger = r; if (this.calm < 0 && r > 0.25) { this.load += dt * r * (0.16 + 0.1 * smooth(5, 18, Math.hypot(me.vx, me.vn)) + 0.12 * (sky.wet || 0)); if (Math.random() < dt * Math.max(0, this.load - 0.22) * 0.75) { this.start(me.x, me.n, 0.6 + Math.random() * 0.7); this.fresh = true; } } else this.load = Math.max(0, this.load - dt * 0.05);
    if (L) {
      L.t += dt; let mv = 0, sum = 0, near = 1e9; for (const [i, b] of this.b.entries()) {
        if (!b.on) continue; if (L.t > b.go) { const e = 3, gx = (M.h(b.x + e, b.n) - M.h(b.x - e, b.n)) / (2 * e), gn = (M.h(b.x, b.n + e) - M.h(b.x, b.n - e)) / (2 * e), v = Math.hypot(b.vx, b.vn), mu = 0.17 + 0.07 * smooth(8, 0, v) + (M.density(b.x, b.n) > 0.3 ? 0.16 : 0); b.vx -= 9.81 * gx * dt * 0.95; b.vn -= 9.81 * gn * dt * 0.95; const slow = Math.min(v, (mu * 9.81 + 0.0046 * v * v * (1.7 - b.k * 0.6)) * dt); if (v > 0.01) { b.vx -= (b.vx / v) * slow; b.vn -= (b.vn / v) * slow; } if (!M.inside(b.x, b.n, 60)) b.on = false; b.x += b.vx * dt; b.n += b.vn * dt; b.y = M.h(b.x, b.n); b.v = v; b.r += v * dt * 0.7; if (v > 1.2) { mv++; sum += v; } if (me) near = Math.min(near, Math.hypot(b.x - me.x, b.n - me.n));
          if (v > 3 && Math.random() < dt * 0.8 * smooth(2, 9, v) * (this.thin || 1)) this.puff(b.x + b.vx * 0.12 + (Math.random() - 0.5) * 6, b.y + 1 + Math.random() * (1 + v * 0.22), -b.n - b.vn * 0.12 + (Math.random() - 0.5) * 6, 5 + v * 0.5 + Math.random() * 8, b.vx * 0.8, -b.vn * 0.8); } else b.v = 0;
        const o = this.o; o.position.set(b.x, b.y + b.s * 0.3 + (b.v > 4 ? Math.abs(Math.sin(b.r * 1.3)) * b.s * 0.8 : 0), -b.n); o.rotation.set(b.r, b.r * 0.7, 0); o.scale.setScalar(b.s); o.updateMatrix(); this.blocks.setMatrixAt(i, o.matrix); }
      this.blocks.instanceMatrix.needsUpdate = true; L.v = mv ? sum / mv : 0; L.moving = mv; L.near = near; if (L.t > 4 && mv < 14) L.end = true; this.crack.material.opacity = Math.max(0, 0.85 - Math.max(0, L.t - 12) * 0.05); if (L.end && me && Math.hypot(me.x - this.b[0].x, me.n - this.b[0].n) > 900) { this.live = null; this.blocks.count = 0; this.crack.visible = false; }
    }
    const { pp, pd, pv } = this; for (let i = 0; i < P; i++) if (pd[i * 3] > 0) { pd[i * 3] -= dt / 4.2; pd[i * 3 + 1] += dt * 4.2; const k = Math.exp(-0.7 * dt); pv[i * 3] *= k; pv[i * 3 + 2] *= k; for (let c = 0; c < 3; c++) pp[i * 3 + c] += pv[i * 3 + c] * dt; } this.cloud.geometry.attributes.position.needsUpdate = this.cloud.geometry.attributes.d.needsUpdate = true;
  }
  // 0 to 1: how loud and how shaky it is where you are
  roar() { const L = this.live; return L && !L.end ? clamp((L.v || 0) / 16, 0, 1) * (1 - smooth(30, 420, L.near)) : 0; }
}
