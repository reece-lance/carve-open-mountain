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

  /* Snow in the air. Four kinds: powder (a soft ragged puff that hangs and drifts), thrown snow (the same but denser, and it flies and falls), grains (small hard bits that fly and drop) and paper (confetti). */
  const POWDER = 0, THROWN = 1, GRAIN = 2, PAPER = 3;
  class Spray {
    constructor(scene, n) {
      this.n = n; this.i = 0; this.live = 0; this.busy = false;
      this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.d = new Float32Array(n * 4); this.c = new Float32Array(n * 3).fill(1); this.life = new Float32Array(n); this.max = new Float32Array(n).fill(1); this.sz = new Float32Array(n); this.kind = new Uint8Array(n);
      const g = (this.g = new THREE.BufferGeometry()), at = (a, k) => new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('position', at(this.p, 3)); g.setAttribute('data', at(this.d, 4)); g.setAttribute('tint', at(this.c, 3)); // data: how solid, how big, a number of its own, which kind
      this.pts = new THREE.Points(g, new THREE.ShaderMaterial({
        uniforms: { ...G.U, uPx: { value: 800 }, uAir: { value: new THREE.Color() } }, transparent: true, depthWrite: false,
        vertexShader: G.SUN + `attribute vec4 data; attribute vec3 tint; uniform float uPx; varying float vA, vL, vK, vR; varying vec3 vC, vV;
          void main() {
            vec4 m = viewMatrix * vec4(position, 1.); gl_Position = data.x > 0. ? projectionMatrix * m : vec4(2., 2., 2., 1.);
            float px = uPx * data.y / max(.4, -m.z); gl_PointSize = clamp(px, 1., 150.); vA = data.x * smoothstep(.7, 3.2, -m.z) * min(1., px); // too small to draw: draw it fainter
            vC = tint; vK = data.w; vR = data.z; vL = sunny(position); vV = normalize(position - cameraPosition);
          }`,
        fragmentShader: `varying float vA, vL, vK, vR; varying vec3 vC, vV; uniform vec3 uHor, uGlow, uSunCol, uSunDir, uAir; uniform float uStars; uniform sampler2D uNoise;
          void main() {
            vec2 p = gl_PointCoord - .5; float r = length(p) * 2., a;
            if (vK > 2.5) { a = smoothstep(1., .15, r) * vA; if (a < .01) discard; gl_FragColor = vec4(vC, a); return; }
            float back = pow(max(dot(vV, uSunDir), 0.), 6.); vec3 sun = uSunCol * vL, amb = uAir;
            if (vK > 1.5) { a = smoothstep(1., .55, r) * vA; if (a < .01) discard; gl_FragColor = linearToOutputTexel(vec4(min(vec3(1.), amb * .92 + sun * (.5 + back)), a)); return; }
            float cs = cos(vR * 6.283), sn = sin(vR * 6.283); vec2 q = mat2(cs, sn, -sn, cs) * p; vec4 t = texture2D(uNoise, q * .16 + vR * 7.31), f = texture2D(uNoise, q * .42 + vR * 3.7);
            float body = smoothstep(1., mix(.1, .5, vK), r + (t.r - .5) * 1.5 + (f.r - .5) * mix(.7, 1.2, vK)); a = body * (.55 + .75 * f.r) * vA; if (a < .008) discard;
            float up = clamp(.6 - p.y * .7 + (t.r - .5) * .9, 0., 1.); // lit from above, darker underneath
            gl_FragColor = linearToOutputTexel(vec4(min(vec3(1.), amb * (.74 + .3 * up) + sun * (.24 + .42 * up + back * .8)), min(1., a)));
          }`,
      }));
      this.pts.frustumCulled = false; this.pts.renderOrder = 12; scene.add(this.pts);
    }
    put(kind, x, y, z, vx, vy, vz, size, life) {
      const i = this.i, a = i * 3, d = this.d; this.i = (i + 1) % this.n; this.busy = true;
      this.p[a] = x; this.p[a + 1] = y; this.p[a + 2] = z; this.v[a] = vx; this.v[a + 1] = vy; this.v[a + 2] = vz; this.life[i] = this.max[i] = life; this.sz[i] = size; this.kind[i] = kind; d[i * 4 + 2] = Math.random(); d[i * 4 + 3] = kind; return i;
    }
    emit(x, y, z, vx, vy, vz, size, life, tint) { const i = this.put(tint ? PAPER : POWDER, x, y, z, vx, vy, vz, tint ? size : size * 2.1, life); if (tint) { this.c.set(tint, i * 3); this.g.attributes.tint.needsUpdate = true; } }
    fling(x, y, z, vx, vy, vz, size, life) { this.put(THROWN, x, y, z, vx, vy, vz, size, life); }
    grain(x, y, z, vx, vy, vz, size, life) { this.put(GRAIN, x, y, z, vx, vy, vz, size, life); }
    burst(x, y, z, n, power, size) {
      for (let k = 0; k < n; k++) { const a = Math.random() * 6.283, r = Math.random(), cx = Math.cos(a), cz = Math.sin(a); this.emit(x + cx * 0.3, y + 0.1, z + cz * 0.3, cx * power * r, power * (0.35 + Math.random() * 0.75), cz * power * r, size * (0.5 + Math.random()), 0.5 + Math.random() * 0.6); if (k % 2) this.grain(x + cx * 0.2, y + 0.1, z + cz * 0.2, cx * power * (0.5 + r), power * (0.6 + Math.random()), cz * power * (0.5 + r), 0.02 + Math.random() * 0.025, 0.8); }
    }
    confetti(x, y, z, n) {
      const cs = [[0.94, 0.89, 0.8], [0.83, 0.13, 0.18], [0.11, 0.38, 0.82], [0.95, 0.7, 0.16], [0.18, 0.62, 0.31]];
      for (let k = 0; k < n; k++) this.emit(x + (Math.random() - 0.5) * 16, y + 4 + Math.random() * 3, z + (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 6, 3 + Math.random() * 6, (Math.random() - 0.5) * 6, 0.09 + Math.random() * 0.07, 3 + Math.random() * 2, cs[k % 5]);
    }
    update(dt, px, air) {
      const { p, v, d, life, max, sz, kind } = this, u = this.pts.material.uniforms; u.uPx.value = px; if (air) u.uAir.value.copy(air.color).multiplyScalar(air.intensity * 0.36); this.pts.visible = this.busy; if (!this.busy) return;
      const DR = [Math.exp(-2.6 * dt), Math.exp(-0.9 * dt), Math.exp(-0.5 * dt), Math.exp(-1.6 * dt)], GR = [4.2 * dt, 9.2 * dt, 9.8 * dt, 2.15 * dt]; let any = false;
      for (let i = 0; i < this.n; i++) {
        const a = i * 3, b = i * 4; if (life[i] <= 0) { if (d[b] !== 0) { d[b] = 0; any = true; } continue; }
        any = true; life[i] -= dt; const k = Math.max(0, life[i] / max[i]), K = kind[i], dr = DR[K];
        v[a] *= dr; v[a + 2] *= dr; v[a + 1] = v[a + 1] * dr - GR[K];
        p[a] += v[a] * dt; p[a + 1] += v[a + 1] * dt; p[a + 2] += v[a + 2] * dt;
        d[b] = K === PAPER ? Math.min(1, k * 3) : K === GRAIN ? Math.min(1, k * 4) * 0.95 : K === THROWN ? Math.min(1, (1 - k) * 14) * Math.min(1, k * 1.7) * 0.9 : Math.min(1, (1 - k) * 9) * k * 0.55; d[b + 1] = K === POWDER ? sz[i] * (2.7 - k * 1.7) : K === THROWN ? sz[i] * (2.1 - k * 1.1) : sz[i];
      }
      this.g.attributes.position.needsUpdate = this.g.attributes.data.needsUpdate = true; this.busy = any;
    }
  }

  G.Tracks = Tracks; G.Spray = Spray;
})(window);
