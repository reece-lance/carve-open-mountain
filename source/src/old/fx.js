/* fx.js: tracks in the snow, spray, confetti. Needs THREE and G. */
(function (root) {
  const G = root.G;
  const { clamp } = G;

  /* Two grooves behind each skier. Every skier owns a ring of short quads that is written over as it fills. Each quad knows which way
     is across and how wide the ski was, so the light can work out a flat floor, two walls and the snow pushed up along the edges. */
  const RIM = 0.085; // how far the pushed-up snow reaches past the edge of the ski, in metres
  class Tracks {
    constructor(scene, people, segs, keep = [14, 26, 0.012]) {
      this.segs = segs; this.people = people;
      const n = people * 2 * segs * 4, at = (k, v) => { const b = new THREE.BufferAttribute(new Float32Array(n * k).fill(v || 0), k); b.setUsage(THREE.DynamicDrawUsage); return b; };
      this.pos = at(3); this.born = at(3, -999); /* when, how deep, and how far along the track */ this.side = at(4);
      const idx = new Uint32Array((n / 4) * 6);
      for (let i = 0; i < n / 4; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6);
      const g = new THREE.BufferGeometry(); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.setAttribute('position', this.pos); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('born', this.born); g.setAttribute('side', this.side);
      this.now = 0; this.u = { uNow: { value: 0 }, uKeep: { value: new THREE.Vector3(...keep) } };
      const mat = G.dress(new THREE.MeshLambertMaterial({ color: '#ffffff', depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), { // drawn after the snow and before the people, so it can lie well clear of the snow without ever covering a ski
        key: 'tracks', uniforms: this.u,
        vHead: 'attribute vec3 born; attribute vec4 side; uniform float uNow; uniform vec3 uKeep, uSunDir; varying float vA, vH, vD; varying vec4 vS;',
        vEnd: 'float age_ = uNow - born.x; vA = born.y * (1. - smoothstep(uKeep.x, uKeep.y, age_)) * exp((viewMatrix * vec4(vW, 1.)).z * uKeep.z); vS = side; vH = side.w; vD = born.z; { vec4 e_ = viewMatrix * vec4(vW, 1.); float r_ = length(e_.xyz); gl_Position.z = (projectionMatrix * vec4(e_.xyz * (1. - min(.4, (.12 + r_ * .012) / r_)), 1.)).z / (projectionMatrix * vec4(e_.xyz * (1. - min(.4, (.12 + r_ * .012) / r_)), 1.)).w * gl_Position.w; } if (vA < .004) gl_Position = vec4(2., 2., 2., 1.); transformed += uSunDir * .3;', // look for shadows a little way up towards the sun, or the snow shades itself in stripes
        fHead: `varying float vA, vH, vD; varying vec4 vS; float sm_(float a, float b, float x) { return smoothstep(a, b, x); }`,
        fColor: `
          vec2 across_ = normalize(vS.xy + vec2(1e-5, 0.)); float u_ = vS.z, m_ = abs(u_), w_ = vH; // metres from the middle, and half the width of the ski
          vec4 t1_ = texture2D(uNoise, vec2(u_ * 2.3, vD * .035)), t2_ = texture2D(uNoise, vW.xz * 1.9);
          float edge_ = w_ + (t2_.r - .5) * .03; float floor_ = 1. - sm_(edge_ - .035, edge_ + .012, m_), rim_ = sm_(edge_, edge_ + .03, m_) * (1. - sm_(edge_ + .035, edge_ + ${RIM.toFixed(3)}, m_));
          float deep_ = min(1., vA * 1.5), mask_ = 1. - sm_(edge_ + .05, edge_ + ${RIM.toFixed(3)}, m_);
          diffuseColor.rgb = vec3(.925, .945, .985) * (1. - floor_ * .075 * deep_ - floor_ * (t1_.r - .5) * .16 + rim_ * .03);`,
        fNormal: `
          vec3 flat_ = normalize((vec4(cross(dFdx(vViewPosition), dFdy(vViewPosition)), 0.) * viewMatrix).xyz); /* worked out from the camera, because kilometres from the middle of the map a phone cannot tell millimetres apart */ if (flat_.y < 0.) flat_ = -flat_;
          float wall_ = sm_(edge_ - .05, edge_ - .012, m_) * (1. - sm_(edge_ - .004, edge_ + .022, m_)), out_ = sm_(edge_ + .018, edge_ + .036, m_) * (1. - sm_(edge_ + .045, edge_ + ${RIM.toFixed(3)}, m_));
          float tip_ = sign(u_) * (-wall_ * 1.5 + out_ * .75) * deep_ + floor_ * (t1_.g - .5) * .55; vec3 wn2_ = normalize(flat_ + vec3(across_.x, 0., across_.y) * tip_ + vec3(t2_.g - .5, 0., t2_.b - .5) * .3 * (1. - floor_ * .6));
          normal = normalize((viewMatrix * vec4(wn2_, 0.)).xyz);`,
        fLight: `
          vec3 direct_ = reflectedLight.directDiffuse; float ind_ = dot(reflectedLight.indirectDiffuse, vec3(.3, .5, .2)); // lit the same way as the snow around it
          outgoingLight = direct_ * 1.62 + mix(reflectedLight.indirectDiffuse, vec3(ind_), .2) * 1.16 * (1. + dot(wn2_.xz, vec2(.55, .62)) * .55) * (1. - (floor_ * .1 + wall_ * .16) * deep_); outgoingLight = mix(outgoingLight, 1. - exp(-outgoingLight * 1.35), smoothstep(.45, 1.1, outgoingLight));
          diffuseColor.a = mask_ * smoothstep(0., .22, vA) * .96;`,
      });
      this.mesh = new THREE.Mesh(g, mat); this.mesh.receiveShadow = true;
      this.mesh.frustumCulled = false; this.mesh.renderOrder = 0.5; scene.add(this.mesh);
      this.head = new Int32Array(people * 2); this.last = Array.from({ length: people * 2 }, () => null);
    }
    clear() { this.born.array.fill(-999); this.born.clearUpdateRanges(); this.born.needsUpdate = true; this.last.fill(null); this.head.fill(0); }
    begin(dt) { this.now += dt; this.u.uNow.value = this.now; } // three.js forgets each changed piece once it has been sent
    // side is 0 or 1; p is where the ski last touches the snow, hw half as wide as it sweeps, a how deep it cuts, tx tz the way it is going.
    // the newest piece reaches right up to the ski and is drawn again every frame until it is long enough to keep
    lay(who, side, p, hw, a, h, tx, tz) {
      const k = who * 2 + side, L = this.last[k];
      if (a <= 0) { this.last[k] = null; return; }
      if (!L) { this.last[k] = { x: p.x, z: p.z, a: null, len: 0 }; return; }
      const dx = p.x - L.x, dz = p.z - L.z, d = Math.hypot(dx, dz);
      if (d < 0.02) return; const keep = d >= 0.5 || !L.a; if (!L.a && d < 0.12) return;
      if (d > 6) { this.last[k] = { x: p.x, z: p.z, a: null }; return; }
      const ax = tx === undefined ? -dz / d : -tz, az = tx === undefined ? dx / d : tx, W = hw + RIM, nx = ax * W, nz = az * W, y = 0.035;
      const b = [p.x + nx, h(p.x + nx, -(p.z + nz)) + y, p.z + nz, p.x - nx, h(p.x - nx, -(p.z - nz)) + y, p.z - nz], s = [ax, az, W, hw, ax, az, -W, hw];
      if (L.a) {
        const i = k * this.segs + this.head[k]; if (keep) this.head[k] = (this.head[k] + 1) % this.segs;
        this.pos.array.set(L.a, i * 12); this.pos.array.set(b, i * 12 + 6); this.side.array.set(L.s, i * 16); this.side.array.set(s, i * 16 + 8);
        for (let v = 0; v < 4; v++) this.born.array.set([this.now, v < 2 ? L.al : a, v < 2 ? L.len : L.len + d], (i * 4 + v) * 3);
        this.pos.addUpdateRange(i * 12, 12); this.born.addUpdateRange(i * 12, 12); this.side.addUpdateRange(i * 16, 16); this.pos.needsUpdate = this.born.needsUpdate = this.side.needsUpdate = true;
      }
      if (keep) this.last[k] = { x: p.x, z: p.z, a: b, s, al: a, len: ((L.len || 0) + d) % 1024 };
    }
  }

  /* Snow in the air. Four kinds: powder (a soft ragged puff that hangs and drifts), thrown snow (the same but denser, and it flies and falls), grains (small hard bits that fly and drop) and paper (confetti). */
  const GREY = new THREE.Color(), POWDER = 0, THROWN = 1, GRAIN = 2, PAPER = 3;
  class Spray {
    constructor(scene, n) {
      this.n = n; this.i = 0; this.live = 0; this.busy = false;
      this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.d = new Float32Array(n * 4); this.c = new Float32Array(n * 3).fill(1); this.life = new Float32Array(n); this.max = new Float32Array(n).fill(1); this.sz = new Float32Array(n); this.kind = new Uint8Array(n);
      const g = (this.g = new THREE.BufferGeometry()), at = (a, k) => new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('position', at(this.p, 3)); g.setAttribute('data', at(this.d, 4)); g.setAttribute('tint', at(this.c, 3)); // data: how solid, how big, a number of its own, which kind
      this.pts = new THREE.Points(g, new THREE.ShaderMaterial({
        uniforms: { ...G.U, uPx: { value: 800 }, uAir: { value: new THREE.Color() }, uLit: { value: 1 } }, transparent: true, depthWrite: false,
        vertexShader: G.SUN + `attribute vec4 data; attribute vec3 tint; uniform float uPx, uLit; varying float vA, vL, vK, vR; varying vec3 vC, vV;
          void main() {
            vec4 m = viewMatrix * vec4(position, 1.); gl_Position = data.x > 0. ? projectionMatrix * m : vec4(2., 2., 2., 1.);
            float px = uPx * data.y / max(.4, -m.z); gl_PointSize = clamp(px, 1., 150.); vA = data.x * smoothstep(.7, 3.2, -m.z) * min(1., px); // too small to draw: draw it fainter
            vC = tint; vK = data.w; vR = data.z; vL = sunny(position) * uLit; vV = normalize(position - cameraPosition);
          }`,
        fragmentShader: `varying float vA, vL, vK, vR; varying vec3 vC, vV; uniform vec3 uHor, uGlow, uSunCol, uSunDir, uAir; uniform float uNight; uniform sampler2D uNoise;
          void main() {
            vec2 p = gl_PointCoord - .5; float r = length(p) * 2., a;
            float back = pow(max(dot(vV, uSunDir), 0.), 6.); vec3 sun = uSunCol * vL, amb = uAir;
            if (vK > 2.5) { a = smoothstep(1., .15, r) * vA; if (a < .01) discard; gl_FragColor = vec4(vC * pow(min(vec3(1.), amb + sun * .8), vec3(.4545)), a); return; }
            if (vK > 1.5) { a = smoothstep(1., .55, r) * vA; if (a < .01) discard; gl_FragColor = linearToOutputTexel(vec4(min(vec3(1.), amb * 1.1 + sun * (.7 + back)), a)); return; }
            float cs = cos(vR * 6.283), sn = sin(vR * 6.283); vec2 q = mat2(cs, sn, -sn, cs) * p; vec4 t = texture2D(uNoise, q * .16 + vR * 7.31), f = texture2D(uNoise, q * .42 + vR * 3.7);
            float body = smoothstep(1., mix(.1, .5, vK), r + (t.r - .5) * 1.5 + (f.r - .5) * mix(.7, 1.2, vK)); a = body * (.55 + .75 * f.r) * vA; if (a < .008) discard;
            float up = clamp(.6 - p.y * .7 + (t.r - .5) * .9, 0., 1.); // lit from above, darker underneath
            gl_FragColor = linearToOutputTexel(vec4(min(vec3(1.), amb * (.86 + .4 * up) + sun * (.36 + .6 * up + back * .8)) * (1. + .4 * uNight), min(1., a)));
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
    update(dt, px, air, lit) {
      const { p, v, d, life, max, sz, kind } = this, u = this.pts.material.uniforms; u.uPx.value = px; if (lit !== undefined) u.uLit.value += (lit - u.uLit.value) * Math.min(1, dt * 6); if (air) { const c = u.uAir.value.copy(air.color), l = c.r * 0.3 + c.g * 0.5 + c.b * 0.2; c.lerp(GREY.setRGB(l, l, l), 0.4).multiplyScalar(air.intensity * 0.5); } this.pts.visible = this.busy; if (!this.busy) return;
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
