/* forest.js: trees. Real shapes close by, little pictures of them out to a couple of kilometres, and beyond that the ground
   itself is painted as forest. The pictures are taken of the real trees when the game starts. */
import { boulder, stone } from './rocks.js'; import * as THREE from 'three';
import { needles, fir } from './fir.js';
const G = window.G, { hash2, smooth } = G;
const NEAR = 7, FINE = 2.3, CLOSE = 1.1, ONE = 980; // squares of 32 m either side drawn as real trees

export class Forest {
  constructor(M, scene, renderer) {
    this.M = M; this.scene = scene; this.obj = new THREE.Object3D(); const L = G.Look;
    this.leaf = needles(); this.mat = G.dress(new THREE.MeshLambertMaterial({ vertexColors: true, map: this.leaf, alphaTest: 0.4, alphaToCoverage: true, side: THREE.DoubleSide }), { key: 'tree', vHead: 'varying float vLar;', fHead: 'varying float vLar;', vBegin: `
      vLar = 0.;
      #ifdef USE_INSTANCING_COLOR
        vLar = step(1.1, instanceColor.r / instanceColor.b);
      #endif
      #ifdef USE_INSTANCING
        float sw_ = sin(uTime * 1.3 + instanceMatrix[3].x * .3 + instanceMatrix[3].z * .21) * .002 * position.y * position.y; transformed.x += sw_; transformed.z += sw_ * .6;
      #endif`, fColor: `if (vLar > .5) { diffuseColor.r /= 1.25; float l_ = dot(diffuseColor.rgb, vec3(.33)); diffuseColor.rgb = mix(diffuseColor.rgb * vec3(2.35, 1.42, .74), diffuseColor.rgb, smoothstep(.3, .62, l_)); } /* a larch has gone gold, and the snow on it has not */
        float cam_ = distance(vW, cameraPosition); { // anything between you and the camera is thinned out, in an even pattern, so that you can always see yourself
        vec3 l_ = uFocus + vec3(0., 1., 0.) - cameraPosition; float len_ = max(length(l_), .1); l_ /= len_; float a_ = dot(vW - cameraPosition, l_), e_ = length(vW - cameraPosition - l_ * a_), in_ = step(0., a_) * smoothstep(len_ + .8, len_ - .4, a_) * smoothstep(2.6, 1.0, e_) * step(len_, 17.), keep_ = min(smoothstep(.6, 5., cam_), 1. - .93 * in_);
        if (keep_ < .99) { ivec2 q_ = ivec2(gl_FragCoord.xy) & 3; int m_ = (q_.x ^ q_.y); float b_ = float(((m_ & 1) << 3) | ((q_.y & 1) << 2) | (m_ & 2) | ((q_.y & 2) >> 1)); if ((b_ + .5) / 16. > keep_) discard; } }`,
      // a bough is lit as a bough, whichever side of it you look at, and the low sun shines through the snow on it
      fNormal: 'normal = normalize(vNormal);', fLight: 'float sun_ = sunOn_, thru_ = pow(max(dot(normalize(vW - cameraPosition), uSunDir), 0.), 2.); outgoingLight += diffuseColor.rgb * uSunCol * sun_ * (.10 + .34 * thru_);' });
    this.rockMat = stone();
    this.top = [fir(19, 9, 3, 4, 0.1, true), fir(18, 8, 3, 12, 0.45, true)]; this.hi = [fir(19, 9, 1, 4, 0.1), fir(18, 8, 1, 12, 0.45)]; this.lo = [fir(11, 6, 1, 4, 0.1), fir(10, 6, 1, 12, 0.45)]; this.rock = [boulder(3), boulder(8)];
    const inst = (g, m, n, sh) => { const i = new THREE.InstancedMesh(g, m, n); i.frustumCulled = false; i.castShadow = sh; i.count = 0; i.receiveShadow = false; scene.add(i); return i; };
    this.z = this.top.map((g) => inst(g, this.mat, 260, true)); this.a = this.hi.map((g) => inst(g, this.mat, 640, true)); this.b = this.lo.map((g) => inst(g, this.mat, 2600, false)); this.c = this.rock.map((g) => inst(g, this.rockMat, 260, true));
    for (const m of [...this.z, ...this.a, ...this.b]) m.setColorAt(0, new THREE.Color(1, 1, 1)); this.picture(renderer); this.cards(); this.far = new Map(); this.blocks = new Map(); this.todo = []; this.hx = this.hz = 0;
  }
  // photograph both kinds of tree, alone and in a clump, onto one sheet
  picture(r) {
    const S = 256, rt = (this.rt = new THREE.WebGLRenderTarget(S * 4, S, { samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })), sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-20, 20, 10.2, 0.2 - 0.4, -60, 60), m = new THREE.MeshLambertMaterial({ vertexColors: true, map: this.leaf, alphaTest: 0.4, side: THREE.DoubleSide }); m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', 'normal = normalize(vNormal);'); }; m.customProgramCacheKey = () => 'portrait';
    const sun = new THREE.DirectionalLight('#fff', 1.9); sun.position.set(-0.5, 1, 0.8); sc.add(sun, new THREE.HemisphereLight('#dfe9ff', '#8fa3bb', 1.6)); const R = G.rng(4);
    for (let k = 0; k < 4; k++) { const n = k < 2 ? 1 : 4; for (let i = 0; i < n; i++) { const t = new THREE.Mesh(this.hi[(k + i) % 2], m); t.position.set(-15 + k * 10 + (n > 1 ? (i / (n - 1) - 0.5) * 6.6 : 0), 0, n > 1 ? (R() - 0.5) * 6 : 0); t.rotation.y = R() * 6; t.scale.setScalar(n > 1 ? 0.62 + R() * 0.38 : 1); if (n > 1) t.scale.x = t.scale.z = t.scale.y * 0.78; sc.add(t); } }
    const old = r.getClearColor(new THREE.Color()), al = r.getClearAlpha(), sh = r.shadowMap.enabled; r.shadowMap.enabled = false; r.setClearColor('#5d7f7a', 0); r.setRenderTarget(rt); r.clear(); r.render(sc, cam); r.setRenderTarget(null); r.setClearColor(old, al); r.shadowMap.enabled = sh;
  }
  cards() {
    this.quad = new THREE.InstancedBufferGeometry(); this.quad.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); this.quad.setIndex([0, 1, 2, 0, 2, 3]);
    this.cardMat = new THREE.ShaderMaterial({ uniforms: { ...G.U, tTree: { value: this.rt.texture }, uHere: { value: new THREE.Vector2() }, uAmb: { value: new THREE.Color() } }, side: THREE.DoubleSide, alphaToCoverage: true,
      vertexShader: G.SUN + G.LAMP + `varying vec3 vLamp; attribute vec4 tree; attribute vec2 kind; varying float vL; uniform vec2 uHere; varying vec2 vU; varying vec3 vW; varying float vS, vG, vK;
        void main() { vK = step(1.5, kind.y); float ky_ = kind.y - 2. * vK; float d = distance(tree.xz, uHere), k = kind.x; bool clump = k > 1.5; float s = tree.w;
          float show = clump ? smoothstep(${ONE - 160}., ${ONE}., d) : step(${(NEAR * 32 - 6).toFixed(1)}, d) * (1. - smoothstep(${ONE - 60}., ${ONE + 120}., d)); s *= show;
          vec3 to = normalize(vec3(cameraPosition.x - tree.x, 0., cameraPosition.z - tree.z)); vec3 right = vec3(to.z, 0., -to.x);
          vW = tree.xyz + right * position.x * 10. * s + vec3(0., position.y * 10.4 * s - .3, 0.); vU = vec2((k + .5 + position.x * (ky_ > .5 ? -1. : 1.) * .98) * .25, position.y * .985 + .008); vL = sunny(tree.xyz); vLamp = lampAt(tree.xyz + vec3(0., 3., 0.), vec3(0., 1., 0.)); vS = ky_; vG = clump ? 1. : 0.;
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); if (show < .02) gl_Position = vec4(2., 2., 2., 1.); }`,
      fragmentShader: `varying vec3 vLamp; varying float vL; uniform sampler2D tTree; uniform vec3 uSunCol, uFog, uGlow, uSunDir, uAmb, uHor; uniform float uFogD, uHaze; varying vec2 vU; varying vec3 vW; varying float vS, vG, vK;
        void main() { vec4 t = texture2D(tTree, vU); float cut_ = mix(.36, .46, vG), cov_ = clamp((t.a - cut_) / max(fwidth(t.a), .001) + .5, 0., 1.); if (cov_ < .02) discard; /* edges as fine as the screen can draw */ vec3 rd = vW - cameraPosition; float d = length(rd); rd /= d; vec3 c = t.rgb / max(t.a, .5); if (vK > .5) { float l_ = dot(c, vec3(.33)); c = mix(c * vec3(2.35, 1.42, .74), c, smoothstep(.3, .62, l_)); } c *= mix(.86, .6, smoothstep(250., 1100., d)); c = mix(c, vec3(dot(c, vec3(.3, .5, .2))), .15); /* from across the valley you see more shade between the boughs than snow on them */
          float far_ = smoothstep(700., 2600., d); vec3 amb_ = mix(uAmb, vec3(dot(uAmb, vec3(.3, .45, .25))) * vec3(.9, 1., 1.12), far_ * .8); c *= 1. - .5 * far_; /* a wood across the valley is a dark patch, not a blue one */ float face = .55 + .45 * max(0., dot(vec3(rd.x, 0., rd.z), -vec3(uSunDir.x, 0., uSunDir.z))); c *= amb_ * .78 + uSunCol * face * .74 * vL + vLamp * mix(.75, .2, smoothstep(.0, .7, vU.y)); c *= .9 + vS * .3; c = mix(c, vec3(.93, .95, 1.) * (amb_ * .8 + uSunCol * .3 * vL + vLamp * .5), (1. - smoothstep(.0, .3, vU.y)) * .5 * vG * (1. - far_));
          float f = (1. - exp(-pow(d * uFogD, 1.35))) * uHaze;
          gl_FragColor = linearToOutputTexel(vec4(c, 1.)); gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(uFog, uGlow, pow(max(dot(rd, uSunDir), 0.), 5.) * .85), f); /* and the same thick air the ground behind them has */ vec3 air_ = mix(mix(uHor, uFog, .5), uGlow, pow(max(dot(rd, uSunDir), 0.), 5.) * .8); float thick_ = max(smoothstep(1800., 4500., d) * (1. - exp(-d / 48000.)), smoothstep(1100., 500., vW.y) * .2 * smoothstep(2500., 6000., d)); gl_FragColor.rgb = mix(gl_FragColor.rgb, air_, thick_); gl_FragColor.a = cov_; }` });
  }
  // the woods carry on past the edge of the map, as far as you can see single trees
  beyond(ci, cj) {
    const M = this.M, out = this.outside, a = [], k = [], x0 = ci * 256 - M.W / 2, n0 = cj * 256 - M.H / 2; if (!out || Math.max(-x0 - 256 - M.W / 2, x0 - M.W / 2, -n0 - 256 - M.H / 2, n0 - M.H / 2) > 1500) return null;
    for (let i = 0; i < 26; i++) for (let j = 0; j < 26; j++) { const h = hash2(i + ci * 26, j + cj * 26, 41), g = hash2(i + ci * 26, j + cj * 26, 42), x = x0 + ((i + h) * 256) / 26, n = n0 + ((j + g) * 256) / 26, y = out(x, n), hx = M.W / 2, hn = M.H / 2, e = Math.max(Math.abs(x) - hx, Math.abs(n) - hn), f = hash2(i + ci * 26, j + cj * 26, 43); /* right at the edge it grows as thickly as it does on our side, and further out as it likes */ if (f > smooth(0, 650, e) ? hash2(i + ci * 26, j + cj * 26, 44) > M.density(G.clamp(x, 40 - hx, hx - 40), G.clamp(n, 40 - hn, hn - 40)) * 0.95 : y > 2060 + g * 120 || G.noise2(x / 170, n / 170, 6) + G.noise2(x / 60, n / 60, 7) * 0.5 < -0.18 + smooth(1500, 2100, y) * 0.5) continue; const s = 0.62 + h * 0.6; a.push(x, y - 1.2, -n, s); k.push(g > 0.45 ? 0 : 1, hash2(x | 0, n | 0, 3)); if (hash2(i + ci * 26, j + cj * 26, 45) < 0.21) { a.push(x, y - 1.6, -n, 1.75 * (0.75 + s * 0.3)); k.push(g > 0.5 ? 2 : 3, hash2(n | 0, x | 0, 3)); } }
    return this.pictures(a, k, ci, cj, out(x0 + 128, n0 + 128), 420);
  }
  chunk(ci, cj) { // 256 m of forest as pictures
    const M = this.M, a = [], k = []; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const c = M.cell(ci * 8 + i, cj * 8 + j); for (const t of c) if (t.tree) { a.push(t.x, t.y, -t.n, t.s); k.push(t.k > 0.45 ? 0 : 1, hash2(t.x | 0, t.n | 0, 3) + (t.l && t.k <= 0.45 ? 2 : 0)); if (hash2((t.x * 3) | 0, (t.n * 3) | 0, 45) < 0.21 && c.length > 3) { /* by chance, and not every fifth one: from across the valley that showed as rows */ a.push(t.x, t.y - 0.4, -t.n, 1.75 * (0.75 + t.s * 0.3)); k.push(t.k > 0.5 ? 2 : 3, hash2(t.n | 0, t.x | 0, 3)); } } }
    return this.pictures(a, k, ci, cj, M.base((ci + 0.5) * 256 - M.W / 2, (cj + 0.5) * 256 - M.H / 2), 260);
  }
  pictures(a, k, ci, cj, y, R) {
    // single trees are only drawn out to a kilometre, so they stay in their own small square. past that it is clumps, and those of sixteen squares are kept together and drawn in one go
    const M = this.M, T = [], K = [], B = this.block(ci >> 2, cj >> 2), C = B.g.attributes; let q = B.g.instanceCount; const q0 = q; for (let i = 0; i < k.length / 2; i++) { const o = i * 4; if (k[i * 2] < 1.5) { T.push(a[o], a[o + 1], a[o + 2], a[o + 3]); K.push(k[i * 2], k[i * 2 + 1]); } else if (q < C.tree.count) { C.tree.array.set([a[o], a[o + 1], a[o + 2], a[o + 3]], q * 4); C.kind.array.set([k[i * 2], k[i * 2 + 1]], q * 2); q++; B.lo = Math.min(B.lo, a[o + 1]); B.hi = Math.max(B.hi, a[o + 1] + 20); } }
    if (q > q0) { B.g.instanceCount = q; B.m.visible = true; C.tree.addUpdateRange(q0 * 4, (q - q0) * 4); C.kind.addUpdateRange(q0 * 2, (q - q0) * 2); C.tree.needsUpdate = C.kind.needsUpdate = true; const s = B.g.boundingSphere; s.center.y = (B.lo + B.hi) / 2; s.radius = Math.hypot(760, (B.hi - B.lo) / 2); }
    if (!T.length) return null; const g = new THREE.InstancedBufferGeometry(); g.index = this.quad.index; g.attributes.position = this.quad.attributes.position; g.setAttribute('tree', new THREE.InstancedBufferAttribute(new Float32Array(T), 4)); g.setAttribute('kind', new THREE.InstancedBufferAttribute(new Float32Array(K), 2)); g.instanceCount = T.length / 4;
    const x = (ci + 0.5) * 256 - M.W / 2, n = (cj + 0.5) * 256 - M.H / 2; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, y, -n), R); const m = new THREE.Mesh(g, this.cardMat); m.matrixAutoUpdate = false; m.userData.at = [x, n]; this.scene.add(m); this.reach(m); return m;
  }
  block(bi, bj) {
    const k = bi * 1000 + bj; let B = this.blocks.get(k); if (B) return B; const g = new THREE.InstancedBufferGeometry(), n = 3200; g.index = this.quad.index; g.attributes.position = this.quad.attributes.position; g.setAttribute('tree', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4)); g.setAttribute('kind', new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2)); g.instanceCount = 0;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3((bi + 0.5) * 1024 - this.M.W / 2, 0, -((bj + 0.5) * 1024 - this.M.H / 2)), 760); const m = new THREE.Mesh(g, this.cardMat); m.matrixAutoUpdate = false; m.visible = false; this.scene.add(m); B = { g, m, bi, bj, lo: 1e9, hi: -1e9 }; this.blocks.set(k, B); return B;
  }
  reach(m) { const [x, n] = m.userData.at; m.visible = Math.hypot(x - this.hx, n + this.hz) < ONE + 120 + 185; }
  update(x, n, cam, budget, reach, hemi, only) { // only: say it is done once everything this many squares away is there
    const M = this.M, i = Math.floor((x + M.W / 2) / 32), j = Math.floor((n + M.H / 2) / 32), U = this.cardMat.uniforms; U.uAmb.value.copy(hemi.color).multiplyScalar(hemi.intensity * 0.5);
    if (i !== this.i || j !== this.j) { this.i = i; this.j = j; this.close(i, j); this.hx = (i + 0.5) * 32 - M.W / 2; this.hz = -((j + 0.5) * 32 - M.H / 2); U.uHere.value.set(this.hx, this.hz); for (const m of this.far.values()) if (m) this.reach(m); }
    const I = Math.floor(i / 8), J = Math.floor(j / 8), R = Math.ceil(reach / 256); if (I !== this.I || J !== this.J || R !== this.R) { this.I = I; this.J = J; this.R = R; this.todo = []; for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) { const d = Math.hypot(a, b); if (d > R + 0.3) continue; const k = (I + a) * 1000 + J + b; if (!this.far.has(k)) this.todo.push([d, k, I + a, J + b]); } this.todo.sort((p, q) => q[0] - p[0]);
      for (const [q, B] of this.blocks) { if (Math.hypot(B.bi * 4 + 1.5 - I, B.bj * 4 + 1.5 - J) < R + 4.5) continue; this.scene.remove(B.m); B.g.dispose(); this.blocks.delete(q); for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { const k = (B.bi * 4 + a) * 1000 + B.bj * 4 + b, m = this.far.get(k); if (m) { this.scene.remove(m); m.geometry.dispose(); } this.far.delete(k); } } }
    const t0 = performance.now(); while (this.todo.length && performance.now() - t0 < budget && (!G.heavy || G.settling) && !(only && this.todo[this.todo.length - 1][0] > only)) { /* a thick square of wood is worked out a corner at a time, so that it never holds up a frame */ const Q = this.todo[this.todo.length - 1]; if (Q[2] >= 0 && Q[3] >= 0 && Q[2] * 256 < M.W && Q[3] * 256 < M.H) { let c = Q[4] || 0; for (; c < 64 && performance.now() - t0 < budget; c++) M.cell(Q[2] * 8 + (c >> 3), Q[3] * 8 + (c & 7)); Q[4] = c; if (c < 64) break; } const [, k, a, b] = this.todo.pop(); this.far.set(k, a >= 0 && b >= 0 && a * 256 < M.W && b * 256 < M.H ? this.chunk(a, b) : this.beyond(a, b)); }
    return only && this.todo.length && this.todo[this.todo.length - 1][0] > only ? 0 : this.todo.length;
  }
  saplings(ci, cj) { const M = this.M, o = [], x0 = ci * 32 - M.W / 2, n0 = cj * 32 - M.H / 2; for (let q = 0; q < 5; q++) { const x = x0 + hash2(ci * 7 + q, cj, 61) * 32, n = n0 + hash2(ci, cj * 7 + q, 62) * 32; if (!M.inside(x, n, 30) || M.sd(x, n) < 5) continue; const e = M.density(x, n), f = Math.max(M.density(x + 26, n), M.density(x - 26, n), M.density(x, n + 26), M.density(x, n - 26)); if (f < 0.04 || hash2(ci + q, cj - q, 63) > 0.35 + 0.5 * f - 0.4 * e || M.home(x, n)) continue; const y = M.h(x, n); if (y > 2260) continue; o.push({ x, n, y, s: 0.07 + 0.2 * hash2(ci - q, cj + q, 64) ** 1.6, k: hash2(q, ci + cj * 3, 65), l: hash2(ci, cj, 66) > 0.55 }); } return o; }
  close(ci, cj) {
    const w = [0, 0], n = [0, 0], m = [0, 0], r = [0, 0], o = this.obj, col = new THREE.Color(), put = (im, i, t, dy, sx, sy, k) => { if (t.m) { im.instanceMatrix.array.set(t.m, i * 16); return; } /* worked out once for each tree */ o.position.set(t.x, t.y - dy, -t.n); o.rotation.set((k - 0.5) * 0.09, k * 40, (((k * 7) % 1) - 0.5) * 0.09); o.scale.set(sx, sy, sx); o.updateMatrix(); t.m = new Float32Array(o.matrix.elements); im.setMatrixAt(i, o.matrix); };
    for (let a = -NEAR; a <= NEAR; a++) for (let b = -NEAR; b <= NEAR; b++) { const d = Math.hypot(a, b); if (d > NEAR + 0.2) continue; for (const t of this.M.cell(ci + a, cj + b)) {
      if (!t.tree) { const v = t.k > 0.5 ? 0 : 1; if (r[v] < 260 && t.m) this.c[v].instanceMatrix.array.set(t.m, r[v]++ * 16); else if (r[v] < 260) { o.position.set(t.x, t.y - t.s * 0.2, -t.n); o.rotation.set(t.k * 0.5, t.k * 30, t.k * 0.4); o.scale.set(t.s * 1.1, t.s * (0.95 + t.k * 0.55), t.s * 1.05); o.updateMatrix(); t.m = new Float32Array(o.matrix.elements); this.c[v].setMatrixAt(r[v]++, o.matrix); } continue; }
      const v = t.k > 0.45 ? 0 : 1, L = d < CLOSE && w[v] < 260 ? this.z : d < FINE ? this.a : this.b, q = L === this.z ? w : L === this.a ? n : m; if (q[v] >= L[v].instanceMatrix.count) continue; put(L[v], q[v], t, 0.25, t.s * (0.92 + ((t.k * 13) % 1) * 0.2), t.s * (0.86 + ((t.k * 29) % 1) * 0.34), t.k); const c = 0.86 + ((t.k * 53) % 1) * 0.16; L[v].setColorAt(q[v]++, col.setRGB(t.l && v ? c * 1.25 : c, c, c * 1.01)); }
      // seedlings and bushes, up to your knee, wherever the wood is thin. you ski straight over them
      if (d < 4.6) { const C = this.M.cell(ci + a, cj + b); if (!C.sap) C.sap = this.saplings(ci + a, cj + b); for (const t of C.sap) { const v = t.k > 0.5 ? 0 : 1, L = d < 1.6 ? this.a : this.b, q = L === this.a ? n : m; if (q[v] >= L[v].instanceMatrix.count) continue; put(L[v], q[v], t, 0.06, t.s, t.s * 0.95, t.k); L[v].setColorAt(q[v]++, col.setRGB(t.l && v ? 1.18 : 0.94, 0.94, 0.94)); } } }
    for (const [L, q] of [[this.z, w], [this.a, n], [this.b, m], [this.c, r]]) L.forEach((im, v) => { im.count = q[v]; G.sent(im); G.refill && G.refill(im, q[v]); });
  }
}
