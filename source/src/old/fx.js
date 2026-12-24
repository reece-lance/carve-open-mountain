/* fx.js: tracks in the snow, spray, confetti. Needs THREE and G. */
(function (root) {
  const G = root.G;
  const { clamp } = G;

  /* Two lines behind each skier. Every skier owns a ring of short quads that is written over as it fills. */
  class Tracks {
    constructor(scene, people, segs, keep = [14, 26, 0.012]) {
      this.segs = segs; this.people = people;
      const n = people * 2 * segs * 4;
      this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.born = new THREE.BufferAttribute(new Float32Array(n * 2).fill(-999), 2);
      this.pos.setUsage(THREE.DynamicDrawUsage); this.born.setUsage(THREE.DynamicDrawUsage);
      const idx = new Uint32Array((n / 4) * 6);
      for (let i = 0; i < n / 4; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6);
      const g = new THREE.BufferGeometry(); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.setAttribute('position', this.pos); g.setAttribute('born', this.born);
      this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
        uniforms: { ...G.U, uNow: { value: 0 }, uKeep: { value: new THREE.Vector3(...keep) } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, side: THREE.DoubleSide,
        vertexShader: 'attribute vec2 born; uniform float uNow; uniform vec3 uKeep; varying float vA, vS; void main(){ vec4 m = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; float age = uNow - born.x; vA = born.y * (1. - smoothstep(uKeep.x, uKeep.y, age)) * exp(m.z * uKeep.z); vS = float(gl_VertexID % 2); }',
        fragmentShader: 'varying float vA, vS; uniform vec3 uTop, uMid; void main(){ float e = 1. - abs(vS - .5) * .9; gl_FragColor = vec4(mix(uTop, uMid, .45) * .8, vA * e); }',
      }));
      this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; scene.add(this.mesh);
      this.head = new Int32Array(people * 2); this.last = Array.from({ length: people * 2 }, () => null); this.now = 0;
    }
    clear() { this.born.array.fill(-999); this.born.clearUpdateRanges(); this.born.needsUpdate = true; this.last.fill(null); this.head.fill(0); }
    begin(dt) { this.now += dt; this.mesh.material.uniforms.uNow.value = this.now; this.pos.clearUpdateRanges(); this.born.clearUpdateRanges(); }
    // side is 0 or 1; p is the middle of the ski, dir the way it travels, a how deep it cuts
    lay(who, side, p, hw, a, h) {
      const k = who * 2 + side, L = this.last[k];
      if (a <= 0) { this.last[k] = null; return; }
      if (!L) { this.last[k] = { x: p.x, z: p.z, a: null }; return; }
      const dx = p.x - L.x, dz = p.z - L.z, d = Math.hypot(dx, dz);
      if (d < 0.55) return;
      if (d > 6) { this.last[k] = { x: p.x, z: p.z, a: null }; return; }
      const nx = (-dz / d) * hw, nz = (dx / d) * hw, y = 0.035;
      const b = [p.x + nx, h(p.x + nx, -(p.z + nz)) + y, p.z + nz, p.x - nx, h(p.x - nx, -(p.z - nz)) + y, p.z - nz];
      if (L.a) {
        const i = k * this.segs + this.head[k]; this.head[k] = (this.head[k] + 1) % this.segs;
        this.pos.array.set(L.a, i * 12); this.pos.array.set(b, i * 12 + 6);
        for (let v = 0; v < 4; v++) { this.born.array[(i * 4 + v) * 2] = this.now; this.born.array[(i * 4 + v) * 2 + 1] = v < 2 ? L.al : a; }
        this.pos.addUpdateRange(i * 12, 12); this.born.addUpdateRange(i * 8, 8); this.pos.needsUpdate = this.born.needsUpdate = true;
      }
      this.last[k] = { x: p.x, z: p.z, a: b, al: a };
    }
  }

  class Spray {
    constructor(scene, n) {
      this.n = n; this.i = 0; this.live = 0;
      this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.d = new Float32Array(n * 2); this.c = new Float32Array(n * 3).fill(1); this.life = new Float32Array(n); this.max = new Float32Array(n).fill(1); this.sz = new Float32Array(n); this.heavy = new Float32Array(n);
      const g = (this.g = new THREE.BufferGeometry());
      g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('data', new THREE.BufferAttribute(this.d, 2).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('tint', new THREE.BufferAttribute(this.c, 3).setUsage(THREE.DynamicDrawUsage));
      this.pts = new THREE.Points(g, new THREE.ShaderMaterial({
        uniforms: { ...G.U, uPx: { value: 800 } }, transparent: true, depthWrite: false,
        vertexShader: 'attribute vec2 data; attribute vec3 tint; uniform float uPx; varying float vA; varying vec3 vC; void main(){ vec4 m = viewMatrix * vec4(position, 1.); gl_Position = data.x > 0. ? projectionMatrix * m : vec4(2., 2., 2., 1.); gl_PointSize = clamp(uPx * data.y / max(.4, -m.z), 1., 54.); vA = data.x * smoothstep(1.2, 4.6, -m.z); vC = tint; }',
        fragmentShader: 'varying float vA; varying vec3 vC; uniform vec3 uHor, uGlow; uniform float uStars; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., .15, d) * vA; if (a < .01) discard; vec3 s = mix(vec3(1.), uGlow, .25) * (1. - uStars * .18); gl_FragColor = vec4(vC.r < 0. ? s : vC, a); }',
      }));
      this.pts.frustumCulled = false; this.pts.renderOrder = 12; scene.add(this.pts);
      for (let i = 0; i < n; i++) this.c[i * 3] = -1;
    }
    emit(x, y, z, vx, vy, vz, size, life, tint) {
      const i = this.i; this.i = (this.i + 1) % this.n;
      this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.life[i] = this.max[i] = life; this.sz[i] = size; this.heavy[i] = tint ? 0.22 : 1;
      if (tint) this.c.set(tint, i * 3); else this.c[i * 3] = -1;
    }
    burst(x, y, z, n, power, size) {
      for (let k = 0; k < n; k++) { const a = Math.random() * 6.283, r = Math.random(); this.emit(x + Math.cos(a) * 0.3, y + 0.1, z + Math.sin(a) * 0.3, Math.cos(a) * power * r, power * (0.35 + Math.random() * 0.75), Math.sin(a) * power * r, size * (0.5 + Math.random()), 0.5 + Math.random() * 0.6); }
    }
    confetti(x, y, z, n) {
      const cs = [[0.94, 0.89, 0.8], [0.83, 0.13, 0.18], [0.11, 0.38, 0.82], [0.95, 0.7, 0.16], [0.18, 0.62, 0.31]];
      for (let k = 0; k < n; k++) this.emit(x + (Math.random() - 0.5) * 16, y + 4 + Math.random() * 3, z + (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 6, 3 + Math.random() * 6, (Math.random() - 0.5) * 6, 0.09 + Math.random() * 0.07, 3 + Math.random() * 2, cs[k % 5]);
    }
    update(dt, px) {
      const { p, v, d, life, max, sz } = this; this.pts.material.uniforms.uPx.value = px;
      for (let i = 0; i < this.n; i++) {
        if (life[i] <= 0) { if (d[i * 2] !== 0) d[i * 2] = 0; continue; }
        life[i] -= dt; const k = Math.max(0, life[i] / max[i]), h = this.heavy[i], dr = Math.exp(-(h < 1 ? 1.6 : 2.4) * dt);
        v[i * 3] *= dr; v[i * 3 + 2] *= dr; v[i * 3 + 1] = v[i * 3 + 1] * dr - 9.8 * h * dt;
        p[i * 3] += v[i * 3] * dt; p[i * 3 + 1] += v[i * 3 + 1] * dt; p[i * 3 + 2] += v[i * 3 + 2] * dt;
        d[i * 2] = h < 1 ? Math.min(1, k * 3) : k * 0.6; d[i * 2 + 1] = h < 1 ? sz[i] : sz[i] * (2.3 - k * 1.3);
      }
      this.g.attributes.position.needsUpdate = this.g.attributes.data.needsUpdate = this.g.attributes.tint.needsUpdate = true;
    }
  }

  G.Tracks = Tracks; G.Spray = Spray;
})(window);
