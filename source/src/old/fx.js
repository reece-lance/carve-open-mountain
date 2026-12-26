/* fx.js: tracks in the snow, spray, confetti. Needs THREE and G. */
(function (root) {
  const G = root.G;
  const { clamp } = G;

  /* Two grooves behind each skier. Every skier owns a ring of short quads that is written over as it fills. Each quad knows which way
     is across and how wide the ski was, so the light can work out a flat floor, two walls and the snow pushed up along the edges. */
  const RIM = 0.095; // how far the pushed-up snow reaches past the edge of the ski, in metres
  class Tracks {
    constructor(scene, people, segs, keep = [14, 26, 0.012]) {
      this.segs = segs; this.people = people;
      const n = people * 2 * segs * 4, at = (k, v) => { const b = new THREE.BufferAttribute(new Float32Array(n * k).fill(v || 0), k); b.setUsage(THREE.DynamicDrawUsage); return b; };
      this.pos = at(3); this.born = at(3, -999); /* when, how deep, and how far along the track */ this.side = at(4); this.lie = at(3); /* how the ground lies here, and how far off the piste it is: bare rock takes no track */
      const idx = new Uint32Array((n / 4) * 6);
      for (let i = 0; i < n / 4; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6);
      const g = new THREE.BufferGeometry(); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.setAttribute('position', this.pos); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('born', this.born); g.setAttribute('side', this.side); g.setAttribute('lie', this.lie);
      this.now = 0; this.u = { uNow: { value: 0 }, uKeep: { value: new THREE.Vector3(...keep) } };
      const mat = G.dress(new THREE.MeshLambertMaterial({ color: '#ffffff', depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), { // drawn after the snow and before the people, so it can lie well clear of the snow without ever covering a ski
        key: 'tracks', uniforms: this.u,
        vHead: 'attribute vec3 born, lie; varying vec3 vLie; attribute vec4 side; uniform float uNow; uniform vec3 uKeep, uSunDir; varying float vA, vH, vD; varying vec4 vS;',
        vEnd: 'float age_ = uNow - born.x; vA = born.y * (1. - smoothstep(uKeep.x, uKeep.y, age_)) * exp((viewMatrix * vec4(vW, 1.)).z * uKeep.z); vS = side; vLie = lie; vH = side.w; vD = born.z; { vec4 e_ = viewMatrix * vec4(vW, 1.); float r_ = length(e_.xyz); gl_Position.z = (projectionMatrix * vec4(e_.xyz * (1. - min(.4, (.12 + r_ * .012) / r_)), 1.)).z / (projectionMatrix * vec4(e_.xyz * (1. - min(.4, (.12 + r_ * .012) / r_)), 1.)).w * gl_Position.w; } if (vA < .004) gl_Position = vec4(2., 2., 2., 1.); transformed += uSunDir * .3;', // look for shadows a little way up towards the sun, or the snow shades itself in stripes
        fHead: `varying vec3 vLie; varying float vA, vH, vD; varying vec4 vS; float sm_(float a, float b, float x) { return smoothstep(a, b, x); }
        ${G.STONE}`,
        fColor: `
          vec2 across_ = normalize(vS.xy + vec2(1e-5, 0.)); float u_ = vS.z, m_ = abs(u_), w_ = vH; // metres from the middle, and half the width of the ski
          vec4 t1_ = texture2D(uNoise, vec2(u_ * 2.3, vD * .035)), t2_ = texture2D(uNoise, vW.xz * 1.9);
          float px_ = min(.2, fwidth(u_)), a_ = px_ * .5, fine_ = min(1., .03 / max(px_, .001)); // how much snow one dot of the screen covers: from far off the walls blend into a soft line instead of breaking into dashes
          float soft_ = smoothstep(.5, 5., vLie.z), bank_ = mix(.045, .09, soft_); // off the piste the snow is loose: wider, rounder, with more of it pushed aside
          vec4 t3_ = texture2D(uNoise, vec2(vD * .23, sign(u_) * .31 + u_ * .6)), t4_ = texture2D(uNoise, vW.xz * 5.3); // how it crumbles along its length, and the crumbs themselves
          float edge_ = w_ * mix(1., 1.25, soft_) + (t2_.r - .5) * min(.022, w_ * .7) + (t3_.r - .5) * mix(.018, .05, soft_), wl_ = mix(min(.02, w_ * .55 + .004), .045, soft_), crumb_ = smoothstep(.56, .7, t4_.r) * fine_;
          float floor_ = 1. - sm_(edge_ - wl_ - a_, edge_ + .006 + a_, m_), rim_ = sm_(edge_ - a_, edge_ + .014 + a_, m_) * (1. - sm_(edge_ + bank_ * .4, edge_ + bank_, m_)) * fine_;
          vec3 gn_ = vec3(vLie.x, sqrt(max(.02, 1. - dot(vLie.xy, vLie.xy))), vLie.y); float bare_ = stone_(gn_, vW) * smoothstep(-.4, .4, vLie.z); // where rock shows through
          float deep_ = min(1., vA * 1.5), mask_ = (1. - sm_(edge_ + bank_ * .35 + crumb_ * bank_ * .4, edge_ + bank_, m_)) * (1. - smoothstep(.12, .5, bare_));
          diffuseColor.rgb = vec3(.925, .945, .985) * (1. - floor_ * .03 * deep_ - floor_ * (t1_.r - .5) * .1 + rim_ * (.03 + crumb_ * .05));`,
        fNormal: `
          vec3 flat_ = normalize((vec4(cross(dFdx(vViewPosition), dFdy(vViewPosition)), 0.) * viewMatrix).xyz); /* worked out from the camera, because kilometres from the middle of the map a phone cannot tell millimetres apart */ if (flat_.y < 0.) flat_ = -flat_;
          float wall_ = sm_(edge_ - wl_ - .008 - a_, edge_ - .006, m_) * (1. - sm_(edge_ - .003, edge_ + .012 + a_, m_)) * fine_ * (.45 + .9 * t3_.g), out_ = sm_(edge_ + .008 - a_, edge_ + bank_ * .35, m_) * (1. - sm_(edge_ + bank_ * .5, edge_ + bank_ + a_, m_)) * fine_;
          float tip_ = sign(u_) * (-wall_ * 1.4 + out_ * .7) * deep_ + floor_ * (t1_.g - .5) * .4; vec3 cross_ = vec3(across_.x, 0., across_.y);
          { float toSun_ = dot(cross_, uSunDir) * tip_, most_ = .42 * max(dot(flat_, uSunDir), .1); if (toSun_ < -most_) tip_ *= most_ / -toSun_; } // light soaks through snow, so the side away from the sun is a pale blue, never a dark line
          vec3 wn2_ = normalize(flat_ + cross_ * tip_ + vec3(t2_.g - .5, 0., t2_.b - .5) * .3 * (1. - floor_ * .5) + vec3(t4_.g - .5, 0., t4_.b - .5) * (.25 * floor_ + .7 * max(rim_, crumb_ * (1. - floor_))) * fine_);
          normal = normalize((viewMatrix * vec4(wn2_, 0.)).xyz);`,
        fLight: `
          vec3 direct_ = reflectedLight.directDiffuse; float ind_ = dot(reflectedLight.indirectDiffuse, vec3(.3, .5, .2)); // lit the same way as the snow around it
          outgoingLight = direct_ * 1.62 + mix(reflectedLight.indirectDiffuse, vec3(ind_), .2) * 1.16 * clamp(1. + dot(flat_.xz, vec2(.55, .62)) * .5 + dot(wn2_.xz - flat_.xz, normalize(uSunDir.xz + 1e-4)) * mix(.62, .5, clamp(dot(direct_, vec3(.4)) * 1.6, 0., 1.)), .55, 1.2) * (1. - (floor_ * .04 + wall_ * .07) * deep_) + diffuseColor.rgb * lampSoft(vW, wn2_) * 1.05; outgoingLight = mix(outgoingLight, 1. - exp(-outgoingLight * 1.35), smoothstep(.45, 1.1, outgoingLight));
          diffuseColor.a = mask_ * smoothstep(0., .22, vA) * .96;`,
      });
      this.mesh = new THREE.Mesh(g, mat); this.mesh.receiveShadow = true;
      this.mesh.frustumCulled = false; this.mesh.renderOrder = 0.5; scene.add(this.mesh);
      this.head = new Int32Array(people * 2); this.last = Array.from({ length: people * 2 }, () => null);
    }
    clear() { this.born.array.fill(-999); this.born.clearUpdateRanges(); this.born.addUpdateRange(0, this.born.array.length); this.born.needsUpdate = true; this.last.fill(null); this.head.fill(0); }
    begin(dt) { this.now += dt; this.u.uNow.value = this.now; } // three.js forgets each changed piece once it has been sent
    // side is 0 or 1. F is what is touching the snow right now: a and b are its two outermost points across the way it is going (tx, tz),
    // so a ski running straight draws from the corners of its tail, one on edge draws a pencil line, and one going sideways draws from tip to tail.
    // the newest piece reaches right up to the ski and is drawn again every frame until it is long enough to keep
    lay(who, side, F, deep, h) {
      const k = who * 2 + side, L = this.last[k];
      if (!F || deep <= 0) { this.last[k] = null; return; }
      const { a: A, b: B, tx, tz } = F, x = (A.x + B.x) / 2, z = (A.z + B.z) / 2;
      if (!L) { this.last[k] = { x, z, q: null, len: 0 }; return; }
      const d = Math.hypot(x - L.x, z - L.z); if (d < 0.02 || (!L.q && d < 0.1)) return; if (d > 6) { this.last[k] = { x, z, q: null, len: 0 }; return; }
      const ax = -tz, az = tx; let Ax = A.x, Az = A.z, Bx = B.x, Bz = B.z;
      if (L.q) { if ((Ax - L.A[0]) * tx + (Az - L.A[1]) * tz < 0) [Ax, Az] = L.A; if ((Bx - L.B[0]) * tx + (Bz - L.B[1]) * tz < 0) [Bx, Bz] = L.B; } // neither edge of a track ever runs backwards
      const hw = Math.max(0.012, ((Ax - Bx) * ax + (Az - Bz) * az) / 2), W = hw + RIM, y = 0.03, bend = L.q ? Math.abs(L.tx * tz - L.tz * tx) : 0, wide = L.q ? Math.max(hw / L.hw, L.hw / hw) : 1, keep = !L.q || d >= 0.5 || (d >= 0.14 && (bend > 0.05 || wide > 1.25));
      const ox = Ax + ax * RIM, oz = Az + az * RIM, ix = Bx - ax * RIM, iz = Bz - az * RIM, q = [ox, h(ox, -oz) + y, oz, ix, h(ix, -iz) + y, iz], s = [ax, az, W, hw, ax, az, -W, hw], g = F.lie;
      if (L.q) {
        const i = k * this.segs + this.head[k]; if (keep) this.head[k] = (this.head[k] + 1) % this.segs;
        this.pos.array.set(L.q, i * 12); this.pos.array.set(q, i * 12 + 6); this.side.array.set(L.s, i * 16); this.side.array.set(s, i * 16 + 8);
        for (let v = 0; v < 4; v++) { this.born.array.set([this.now, v < 2 ? L.deep : deep, v < 2 ? L.len : L.len + d], (i * 4 + v) * 3); this.lie.array.set(v < 2 ? L.lie : g, (i * 4 + v) * 3); }
        this.pos.addUpdateRange(i * 12, 12); this.born.addUpdateRange(i * 12, 12); this.lie.addUpdateRange(i * 12, 12); this.side.addUpdateRange(i * 16, 16); this.pos.needsUpdate = this.born.needsUpdate = this.side.needsUpdate = this.lie.needsUpdate = true;
      }
      if (keep) this.last[k] = { x, z, q, s, A: [Ax, Az], B: [Bx, Bz], hw, tx, tz, lie: [...g], deep, len: ((L.len || 0) + (L.q ? d : 0)) % 1024 };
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
        vertexShader: G.SUN + G.LAMP + `varying vec3 vLamp; attribute vec4 data; attribute vec3 tint; uniform float uPx, uLit; varying float vA, vL, vK, vR; varying vec3 vC, vV;
          void main() {
            vec4 m = viewMatrix * vec4(position, 1.); gl_Position = data.x > 0. ? projectionMatrix * m : vec4(2., 2., 2., 1.);
            float px = uPx * data.y / max(.4, -m.z); gl_PointSize = clamp(px, 1., max(8., uPx * .1)); vA = data.x * smoothstep(.7, 3.2, -m.z) * min(1., px); // too small to draw: draw it fainter
            vC = tint; vK = data.w; vR = data.z; vL = sunny(position) * uLit; vLamp = lampAt(position, vec3(0., 1., 0.)); vV = normalize(position - cameraPosition);
          }`,
        fragmentShader: `varying vec3 vLamp; varying float vA, vL, vK, vR; varying vec3 vC, vV; uniform vec3 uHor, uGlow, uSunCol, uSunDir, uAir; uniform float uNight; uniform sampler2D uNoise;
          void main() {
            vec2 p = gl_PointCoord - .5; float r = length(p) * 2., a;
            float back = pow(max(dot(vV, uSunDir), 0.), 6.); vec3 sun = uSunCol * vL, amb = uAir + vLamp * .8;
            if (vK > 2.5) { a = smoothstep(1., .15, r) * vA; if (a < .01) discard; gl_FragColor = vec4(vC * pow(min(vec3(1.), amb + sun * .8), vec3(.4545)), a); return; }
            if (vK < -.5) { float m_ = texture2D(uNoise, p * .35 + vR * 5.7).r; a = pow(max(0., 1. - r), 1.3) * smoothstep(.25, .7, m_ + .25 * (1. - r)) * vA; if (a < .01) discard; gl_FragColor = linearToOutputTexel(vec4(1. - exp(-(amb + sun * (.55 + back)) * 1.35), a)); return; }
            if (vK > 1.5) { a = smoothstep(1., .55, r) * vA; if (a < .01) discard; gl_FragColor = linearToOutputTexel(vec4(1. - exp(-(amb * .95 + sun * (.6 + back)) * 1.5), a * .85)); return; }
            // a torn handful of snow: thick in the middle, ragged at the edge, and as it thins out it breaks into wisps instead of fading like smoke
            float cs = cos(vR * 6.283), sn = sin(vR * 6.283); vec2 q = mat2(cs, sn, -sn, cs) * p; vec4 t = texture2D(uNoise, q * .2 + vR * 7.31), f = texture2D(uNoise, q * .62 + vR * 3.7), h = texture2D(uNoise, q * 1.9 + vR * 1.9), i = texture2D(uNoise, q * 5.3 + vR * 4.1);
            float shape = (1. - r) * .95 + (t.r - .5) * 1.5 + (f.r - .5) * 1.3 + (h.r - .5) * 1.25 + (i.r - .5) * 1.3, gone = mix(.5, .02, min(1., vA * 1.2)); a = smoothstep(gone, gone + .7, shape) * smoothstep(1., .45, r) * min(1., vA * mix(1.0, 1.35, vK)); if (a < .008) discard;
            float up = clamp(.62 - p.y * .75 + (t.r - .5) * .7 + (f.g - .5) * .9, 0., 1.); // lit from above and from the side, a little darker underneath
            float grit = .86 + .34 * (h.g - .5) + .5 * (i.g - .5); vec3 c = (amb * (.74 + .62 * up) + sun * (.06 + .80 * up + back * .8)) * grit; c = mix(c, vec3(dot(c, vec3(.3, .5, .2))), .25); c = mix(c, 1. - exp(-c * 1.35), smoothstep(.4, 1., c)); gl_FragColor = linearToOutputTexel(vec4(min(vec3(1.), c) * (1. + .3 * uNight), min(1., a)));
          }`,
      }));
      this.pts.frustumCulled = false; this.pts.renderOrder = 12; scene.add(this.pts);
    }
    put(kind, x, y, z, vx, vy, vz, size, life) {
      const i = this.i, a = i * 3, d = this.d; this.i = (i + 1) % this.n; this.busy = true;
      this.p[a] = x; this.p[a + 1] = y; this.p[a + 2] = z; this.v[a] = vx; this.v[a + 1] = vy; this.v[a + 2] = vz; this.life[i] = this.max[i] = life; this.sz[i] = size; this.kind[i] = kind; d[i * 4 + 2] = Math.random(); d[i * 4 + 3] = kind > 3 ? -1 : kind; return i;
    }
    emit(x, y, z, vx, vy, vz, size, life, tint) { const i = this.put(tint ? PAPER : POWDER, x, y, z, vx, vy, vz, tint ? size : size * 2.1, life); if (tint) { this.c.set(tint, i * 3); this.g.attributes.tint.needsUpdate = true; } }
    fling(x, y, z, vx, vy, vz, size, life) { this.put(THROWN, x, y, z, vx, vy, vz, size, life); }
    grain(x, y, z, vx, vy, vz, size, life) { this.put(GRAIN, x, y, z, vx, vy, vz, size, life); }
    // breath on cold air: a little cloud that drifts up and is gone
    breathe(x, y, z, vx, vy, vz) { this.put(4, x, y, z, vx, vy, vz, 0.075 + Math.random() * 0.03, 0.9 + Math.random() * 0.5); }
    burst(x, y, z, n, power, size) {
      for (let k = 0; k < n; k++) { const a = Math.random() * 6.283, r = Math.random(), cx = Math.cos(a), cz = Math.sin(a); this.emit(x + cx * 0.3, y + 0.1, z + cz * 0.3, cx * power * r, power * (0.35 + Math.random() * 0.75), cz * power * r, size * (0.5 + Math.random()), 0.5 + Math.random() * 0.6); if (k % 2) this.grain(x + cx * 0.2, y + 0.1, z + cz * 0.2, cx * power * (0.5 + r), power * (0.6 + Math.random()), cz * power * (0.5 + r), 0.02 + Math.random() * 0.025, 0.8); }
    }
    confetti(x, y, z, n) {
      const cs = [[0.94, 0.89, 0.8], [0.83, 0.13, 0.18], [0.11, 0.38, 0.82], [0.95, 0.7, 0.16], [0.18, 0.62, 0.31]];
      for (let k = 0; k < n; k++) this.emit(x + (Math.random() - 0.5) * 16, y + 4 + Math.random() * 3, z + (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 6, 3 + Math.random() * 6, (Math.random() - 0.5) * 6, 0.09 + Math.random() * 0.07, 3 + Math.random() * 2, cs[k % 5]);
    }
    update(dt, px, air, lit) {
      const { p, v, d, life, max, sz, kind } = this, u = this.pts.material.uniforms; u.uPx.value = px; if (lit !== undefined) u.uLit.value += (lit - u.uLit.value) * Math.min(1, dt * 6); if (air) { const c = u.uAir.value.copy(air.color), l = c.r * 0.3 + c.g * 0.5 + c.b * 0.2; c.lerp(GREY.setRGB(l, l, l), 0.4).multiplyScalar(air.intensity * 0.5); } this.pts.visible = this.busy; if (!this.busy) return;
      const DR = [Math.exp(-2.6 * dt), Math.exp(-0.9 * dt), Math.exp(-0.5 * dt), Math.exp(-1.6 * dt), Math.exp(-1.7 * dt)], GR = [4.2 * dt, 9.2 * dt, 9.8 * dt, 2.15 * dt, -0.22 * dt]; let any = false;
      for (let i = 0; i < this.n; i++) {
        const a = i * 3, b = i * 4; if (life[i] <= 0) { if (d[b] !== 0) { d[b] = 0; any = true; } continue; }
        any = true; life[i] -= dt; const k = Math.max(0, life[i] / max[i]), K = kind[i], dr = DR[K];
        v[a] *= dr; v[a + 2] *= dr; v[a + 1] = v[a + 1] * dr - GR[K];
        p[a] += v[a] * dt; p[a + 1] += v[a + 1] * dt; p[a + 2] += v[a + 2] * dt;
        d[b] = K === 4 ? Math.min(1, (1 - k) * 5) * k * 0.75 : K === PAPER ? Math.min(1, k * 3) : K === GRAIN ? Math.min(1, k * 4) * 0.95 : K === THROWN ? Math.min(1, (1 - k) * 14) * Math.min(1, k * 1.7) * 0.9 : Math.min(1, (1 - k) * 9) * k * 0.55; d[b + 1] = K === 4 ? sz[i] * (5.2 - k * 4.0) : K === POWDER ? sz[i] * (2.7 - k * 1.7) : K === THROWN ? sz[i] * (2.1 - k * 1.1) : sz[i];
      }
      this.g.attributes.position.needsUpdate = this.g.attributes.data.needsUpdate = true; this.busy = any;
    }
  }

  G.Tracks = Tracks; G.Spray = Spray;
})(window);
