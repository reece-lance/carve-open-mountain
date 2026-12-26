/* smoke.js: somebody has a fire going. A thin column of wood smoke from the chimneys nearest to you, rising, leaning over and thinning out. */
import * as THREE from 'three';
const G = window.G, { hash2 } = G, U = G.U, MANY = 22, PUFFS = 18, SEE = 430;
export class Smoke {
  constructor(game) {
    this.g = game; this.t = 0; const n = MANY * PUFFS, at = (this.at = new Float32Array(n * 4)), k = new Float32Array(n * 2); for (let i = 0; i < n; i++) { k[i * 2] = (i % PUFFS) / PUFFS; k[i * 2 + 1] = hash2(i, 7, 3); }
    const g = (this.geo = new THREE.BufferGeometry()); this.a = new THREE.BufferAttribute(at, 4); this.a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('at', this.a); g.setAttribute('k', new THREE.BufferAttribute(k, 2));
    this.pts = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { ...U, uPx: { value: 800 } }, transparent: true, depthWrite: false,
      vertexShader: G.LIT + `attribute vec4 at; attribute vec2 k; uniform float uPx, uTime; varying float vA, vK, vT; varying vec3 vC;
        void main() { float t = fract(uTime * .055 + k.x + at.w), e = t * t; vec3 p = at.xyz + vec3(e * 6.5 + sin(uTime * .31 + at.w * 40. + t * 3.) * .7 * t, .15 + t * 9.5 - e * 2., e * 2.6 + cos(uTime * .27 + at.w * 23. + t * 4.) * .6 * t); vec4 m = viewMatrix * vec4(p, 1.); float d = -m.z;
          gl_Position = at.w > 0. && d > 1. ? projectionMatrix * m : vec4(2., 2., 2., 1.); gl_PointSize = clamp(uPx * (.6 + t * 2.5) / max(d, 1.), 1., 190.); vA = smoothstep(0., .06, t) * pow(1. - t, 1.4) * .9 * (1. - smoothstep(${SEE - 130}., ${SEE}., d)) * smoothstep(3., 9., d); vK = k.y; vT = t; vC = litAt(p, .72); }`,
      fragmentShader: `uniform sampler2D uNoise; varying float vA, vK, vT; varying vec3 vC; void main() { vec2 p = gl_PointCoord - .5; float r = length(p) * 2., c = cos(vK * 6.283 + vT), s = sin(vK * 6.283 + vT); vec2 q = mat2(c, s, -s, c) * p; float m = texture2D(uNoise, q * .28 + vK * 5.1).r * .6 + texture2D(uNoise, q * .8 + vK * 3.3).r * .4, a = smoothstep(-.05, .6, (1. - r) * 1.15 + (m - .5) * 1.7) * smoothstep(1., .5, r) * vA; if (a < .006) discard; gl_FragColor = linearToOutputTexel(vec4(1. - exp(-vC * (.72 + .4 * clamp(.5 - p.y, 0., 1.)) * 1.15), a)); }` }));
    this.pts.frustumCulled = false; this.pts.renderOrder = 11; this.pts.visible = false; game.scene.add(this.pts);
  }
  update(dt) {
    const g = this.g; this.pts.material.uniforms.uPx.value = g.r.domElement.height / Math.tan((g.camera.fov * Math.PI) / 360) / 2; if ((this.t -= dt) > 0) return; this.t = 1.1; const c = g.camera.position, L = []; for (const f of g.M.flues || []) { const d = Math.hypot(f[0] - c.x, f[2] + c.z); if (d < SEE) L.push([d, f]); }
    L.sort((a, b) => a[0] - b[0]); this.pts.visible = L.length > 0; for (let i = 0; i < MANY; i++) { const f = L[i] && L[i][1]; for (let j = 0; j < PUFFS; j++) { const o = (i * PUFFS + j) * 4; if (!f) { this.at[o + 3] = 0; continue; } this.at[o] = f[0]; this.at[o + 1] = f[1]; this.at[o + 2] = -f[2]; this.at[o + 3] = f[3]; } } this.a.needsUpdate = true;
  }
}
