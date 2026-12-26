/* world.js: draws the mountain. Sky, far peaks, snow, trees, rocks, lifts, gates, village and weather.
   Needs THREE and G (core, runs). */
(function (root) {
  const G = root.G;
  const { clamp, lerp, smooth, rng, fbm, ridge, noise2, hash2, TAU } = G;
  const C = (h) => new THREE.Color(h);
  const RAW = (h) => { const c = new THREE.Color(); c.setStyle(h, THREE.LinearSRGBColorSpace); return c; }; // for shaders that write screen colours directly

  /* ---------- light and weather ---------- */
  // az: 0 is straight down the run, positive is to the right. el: height of the sun in degrees
  const LOOKS = {
    day: { top: '#1c62c4', mid: '#69adea', hor: '#d6eaf7', fog: '#cbe1f3', glow: '#fff3da', sun: '#fff0d4', sunI: 2.75, sky: '#7fb2f2', ground: '#dfe9f8', skyI: 1.35, fogD: 0.00062, cloud: 0.42, stars: 0, sea: 0.25, snow: 0.05, flood: 0, spec: 0.22, az: 58, el: 33, disc: 1 },
    sunset: { top: '#343a8a', mid: '#a9628f', hor: '#ffb079', fog: '#dd9a92', glow: '#ffcf86', sun: '#ff9a58', sunI: 3.5, sky: '#7a78cf', ground: '#b98aa6', skyI: 1.5, fogD: 0.0009, cloud: 0.62, stars: 0.12, sea: 0.7, snow: 0.05, flood: 0, spec: 0.55, az: -30, el: 11, disc: 1 },
    dawn: { top: '#3a5fb4', mid: '#c295c4', hor: '#ffd0b2', fog: '#dcbccb', glow: '#ffe2b4', sun: '#ffb68e', sunI: 3.1, sky: '#8aa2ea', ground: '#c7b2d2', skyI: 1.5, fogD: 0.0007, cloud: 0.3, stars: 0.18, sea: 1, snow: 0.05, flood: 0, spec: 0.45, az: 40, el: 14, disc: 1 },
    night: { top: '#040a20', mid: '#0c1a42', hor: '#22386f', fog: '#152650', glow: '#2b467f', sun: '#a9c2ff', sunI: 0.85, sky: '#33509e', ground: '#24386f', skyI: 0.95, fogD: 0.0012, cloud: 0.18, stars: 1, sea: 0.15, snow: 0.22, flood: 1, spec: 0.12, az: 35, el: 42, disc: 0.55 },
    storm: { top: '#8798b0', mid: '#a5b4c6', hor: '#c2ccd8', fog: '#b7c3d1', glow: '#c9d2dc', sun: '#eef2f8', sunI: 0.9, sky: '#b4c6de', ground: '#d5deea', skyI: 2.15, fogD: 0.0036, cloud: 1, stars: 0, sea: 0, snow: 1, flood: 0, spec: 0.03, az: 50, el: 48, disc: 0 },
    cloud: { top: '#c4cede', mid: '#cfd7e4', hor: '#d9dfe9', fog: '#d3dae6', glow: '#f3e6d8', sun: '#f7efe6', sunI: 0.9, sky: '#c3d0e4', ground: '#dbe2ee', skyI: 2.2, fogD: 0.0085, cloud: 1, stars: 0, sea: 0, snow: 0.35, flood: 0, spec: 0.03, az: 50, el: 48, disc: 0 },
  };
  const COLS = ['top', 'mid', 'hor', 'fog', 'glow'], LIGHTS = ['sun', 'sky', 'ground'];
  const NUMS = ['sunI', 'skyI', 'fogD', 'cloud', 'stars', 'sea', 'snow', 'flood', 'spec', 'disc'];

  // values shared by every material
  const U = {
    uTop: { value: RAW('#000') }, uMid: { value: RAW('#000') }, uHor: { value: RAW('#000') }, uFog: { value: RAW('#000') }, uGlow: { value: RAW('#000') },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: C('#fff') }, uFogD: { value: 0.001 }, uTime: { value: 0 }, uCloud: { value: 0 }, uStars: { value: 0 },
    uSea: { value: 0 }, uFlood: { value: 0 }, uSpec: { value: 0 }, uDisc: { value: 1 }, uNoise: { value: null }, uSnow: { value: 0 }, uFresh: { value: 0 }, uBlow: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 1, 0)) }, uFocus: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector3() }, uNear: { value: 50 }, uSee: { value: 0 }, uHaze: { value: 0.86 },
    tSurf: { value: null }, uAir: { value: new THREE.Color() }, uNight: { value: 0 }, // light from the whole sky, and how far into the night it is, whatever the weather
  };

  const FOG_FN = `\n#GRADE#
    uniform vec3 uFog, uGlow, uSunDir, uAir; uniform float uFogD, uFlood, uHaze;
    varying vec3 vW;
    vec3 haze(vec3 c) {
      vec3 rd = vW - cameraPosition; float d = length(rd); rd /= d;
      float f = (1. - exp(-pow(d * uFogD, 1.35))) * uHaze;
      float s = pow(max(dot(rd, uSunDir), 0.), 5.);
      return grade_(mix(c, mix(uFog, uGlow, s * .85), clamp(f, 0., 1.)));
    }
    float sh_ = 1.; // how much of the sun gets past the things nearby
    vec3 tone_(vec3 c) { return mix(c, 1. - exp(-c * 1.35), smoothstep(.45, 1.1, c)); } // bright things roll off into white instead of being cut off
    // the sky is never the same all round: brighter towards the sun, darker behind you, and a shadow keeps some of the sky out too. this is what gives things a shape in the shade
    float open_(vec3 n) { return (1. + .34 * dot(n.xz, normalize(uSunDir.xz + 1e-4))) * (.82 + .18 * sh_); }`;
  // how much bare rock shows at a spot: the same sum the snow does (ground.js), for things that lie on the snow and must not lie on rock
  G.STONE = `uniform mediump sampler2DArray tSurf; float stone_(vec3 n, vec3 w) { vec4 e = texture2D(uNoise, w.xz * .012); vec2 c = n.y + (e.r - .5) * .16 > .74 ? w.xz : abs(n.x) > abs(n.z) ? w.zy : w.xy; vec4 d = texture2D(uNoise, w.xz * .0021), a = texture2D(uNoise, c * vec2(.011, .019)), b = texture2D(uNoise, c * vec2(.06, .11)), cr = texture(tSurf, vec3(c / 41. + (d.r - .5) * .3, 11.)), rk = texture(tSurf, vec3(c / vec2(6.4, 5.2), 9.));
    float bare = n.y + (b.r - .5) * .16 + (a.r - .5) * .34 + (d.r - .5) * .18, lie = cr.a * .8 + (rk.a - .5) * .35 + (b.r - .5) * .5 + .08; return smoothstep(.80, .70, bare + (cr.a - .45) * .12) * (1. - smoothstep(.40, .56, lie + (n.y - .60) * 1.1)); }`;
  G.GRADE = `vec3 grade_(vec3 c) { float l = dot(c, vec3(.3, .55, .15)); c = max(mix(vec3(l), c, 1.1), 0.); return mix(c, c * c * (3. - 2. * c), .16); }`;
  const FLOOD_FN = `
    float pool(float t, float x) { // pools of light under the floodlights, every 44 metres
      float k = mod(t + 22., 44.) - 22.;
      return exp(-k * k / 190.) * (1. - smoothstep(16., 40., abs(x)));
    }`;

  // adds our haze and floodlights to one of three.js's own materials
  const SUN = 'uniform sampler2D tSun; uniform vec4 uSunAt; uniform vec2 uSunSize; uniform float uSunK; float sunny(vec3 p) { vec2 s = texture2D(tSun, (vec2(p.x + uSunAt.y, p.z + uSunAt.z) / uSunAt.x + .5) / uSunSize).rg; return smoothstep(.15, .85, mix(s.x, s.y, uSunK)); }'; // is this spot in the shadow of a mountain?
  G.SUN = SUN;
  const CELL = 16, BIG = { h: 13, reach: 50, kind: 1 }, STREET = { h: 5.4, reach: 25, kind: 2 };
  G.LAMPS = { BIG, STREET, CELL }; Object.assign(U, { tLamp: { value: null }, uLampK: { value: 0 }, uLampAt: { value: new THREE.Vector4(CELL, 1, 1, 0) }, uTorch: { value: new THREE.Vector4(0, 0, 0, 0) }, uTorchD: { value: new THREE.Vector3(0, 0, -1) } }); { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; U.tLamp.value = t; }
  // what a lamp gives to a spot p that faces n: nothing above the lamp or beyond its reach
  G.LAMP = `uniform highp sampler2D tLamp; uniform float uLampK; uniform vec4 uLampAt, uTorch; uniform vec3 uTorchD;
    vec3 torch(vec3 p, vec3 n) { if (uTorch.w < .01) return vec3(0.); vec3 v = uTorch.xyz - p; float l = length(v); v /= l; float c = dot(-v, uTorchD); return vec3(1., .96, .87) * uTorch.w * (.5 * smoothstep(.70, .95, c) + .6 * smoothstep(.90, .99, c)) * (.3 + .7 * max(dot(n, v), 0.)) / (1. + l * l * .006) * smoothstep(.2, 1.2, l); } // the lamp on your helmet
    vec3 lampOf(ivec2 i, vec3 p, vec3 n) {
      ivec2 s = textureSize(tLamp, 0); if (i.x < 0 || i.y < 0 || i.x >= s.x || i.y >= s.y) return vec3(0.); vec4 t = floor(texelFetch(tLamp, i, 0) * 255. + .5); if (t.a < .5) return vec3(0.);
      vec2 c = (vec2(i) + .5) * uLampAt.x - uLampAt.yz + (t.rg - 128.) * .5; vec3 l = vec3(c.x - p.x, mod(t.b * .5 - p.y + 64., 128.) - 64., c.y - p.z);
      float big = t.a < 1.5 ? 1. : 0., R = mix(${STREET.reach}., ${BIG.reach}., big), d2 = dot(l, l), a = max(0., 1. - d2 / (R * R)); l /= sqrt(d2) + .001;
      return mix(vec3(.80, .54, .29), vec3(.86, .83, .76), big) * a * a * (.22 + .78 * max(dot(n, l), 0.)) * smoothstep(-.03, .1, l.y); }
    ivec2 lampCell(vec3 p) { return ivec2(floor((p.xz + uLampAt.yz) / uLampAt.x)); }
    vec3 lampAt(vec3 p, vec3 n) { return uLampK < .01 ? vec3(0.) : lampOf(lampCell(p), p, n) * uLampK * .74 + torch(p, n); }
    vec3 lampSoft(vec3 p, vec3 n) { // for the ground, where the join between two pools would show: ask the four squares around
      if (uLampK < .01) return vec3(0.); ivec2 i = ivec2(floor((p.xz + uLampAt.yz) / uLampAt.x - .5)); return max(max(lampOf(i, p, n), lampOf(i + ivec2(1, 0), p, n)), max(lampOf(i + ivec2(0, 1), p, n), lampOf(i + ivec2(1, 1), p, n))) * uLampK * .62 + torch(p, n); }`;
  // for things that are drawn without three.js's own lighting: how much light really falls here. Nothing gets to be bright on its own
  G.LIT = SUN + G.LAMP + ' uniform vec3 uAir, uSunCol; vec3 litAt(vec3 p, float face) { return uAir + uSunCol * face * sunny(p) + lampAt(p, vec3(0., 1., 0.)); }';
  // send the graphics chip only as much of a list as is being used
  G.sent = (im, count = im.count) => { for (const [a, n] of [[im.instanceMatrix, 16], [im.instanceColor, 3]]) { if (!a) continue; a.clearUpdateRanges(); if (count) { a.addUpdateRange(0, count * n); a.needsUpdate = true; } } };
  const SHADE = `
    #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
      varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
      struct DirectionalLightShadow { float shadowIntensity; float shadowBias; float shadowNormalBias; float shadowRadius; vec2 shadowMapSize; };
      uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ]; uniform highp sampler2DShadow tShade;
      float shade_(vec2 size, float power, float bias, float r_, vec4 c) {
        vec3 p = c.xyz / c.w; p.z += bias; if (p.x < 0. || p.x > 1. || p.y < 0. || p.y > 1. || p.z > 1.) return 1.;
        vec2 t = 1. / size, u = p.xy * size, b = floor(u + .5), s = u + .5 - b, w0 = 3. - 2. * s, w1 = 1. + 2. * s, o0 = (2. - s) / w0 - 1., o1 = s / w1 + 1.; b = (b - .5) * t; o0 *= t; o1 *= t;
        float l = w0.x * w0.y * texture(tShade, vec3(b + o0, p.z)) + w1.x * w0.y * texture(tShade, vec3(b + vec2(o1.x, o0.y), p.z)) + w0.x * w1.y * texture(tShade, vec3(b + vec2(o0.x, o1.y), p.z)) + w1.x * w1.y * texture(tShade, vec3(b + o1, p.z));
        vec2 e = smoothstep(vec2(.5), vec2(.44), abs(p.xy - .5)); return mix(1., l / 16., power * e.x * e.y); } // and it fades out towards the edge of the picture, so shadows do not pop in
    #endif`, LIT_ = THREE.ShaderChunk.lights_fragment_begin.replace('getShadow( directionalShadowMap[ i ], ', 'sh_ = shade_( ');
  // a sign, a post or a hut between you and the camera, or right up against the camera, is thinned out in an even pattern so that you can always see where you are going
  const SEEN = new Set(['town', 'banner', 'banner2', 'gate2', 'ink']), SEE = `if (uSee > .5) { float cam_ = distance(vW, cameraPosition); if (cam_ < 20.) { vec3 l_ = uFocus + vec3(0., 1., 0.) - cameraPosition; float len_ = max(length(l_), .1); l_ /= len_; float a_ = dot(vW - cameraPosition, l_), e_ = length(vW - cameraPosition - l_ * a_), in_ = step(0., a_) * smoothstep(len_ - 1.4, len_ - 2.4, a_) * smoothstep(1.5, .7, e_) * step(len_, 17.), keep_ = min(smoothstep(1.2, 3.6, cam_), 1. - .85 * in_);
        if (keep_ < .99) { ivec2 q_ = ivec2(gl_FragCoord.xy) & 3; int m_ = (q_.x ^ q_.y); float b_ = float(((m_ & 1) << 3) | ((q_.y & 1) << 2) | (m_ & 2) | ((q_.y & 2) >> 1)); if ((b_ + .5) / 16. > keep_) discard; } } }`;
  const MADE = new Set(['town', 'steel', 'gate2', 'sleigh']); // kinds of thing that say what they are made of
  function dress(mat, opt = {}) {
    if (G.SURF && MADE.has(opt.key)) { const Z = G.SURF; opt = { ...opt, vHead: (opt.vHead || '') + Z.vHead, vEnd: (opt.vEnd || '') + Z.vEnd, fHead: (opt.fHead || '') + Z.fHead, fColor: (opt.fColor || '') + Z.fColor, fNormal: Z.fNormal + (opt.fNormal || ''), fLight: (opt.fLight || '') + Z.fLight, shut: true }; }
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U, opt.uniforms || {});
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vW; varying vec3 vWN; uniform float uTime;\n${opt.vHead || ''}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n${opt.vBegin || ''}`)
        .replace('#include <project_vertex>', `${opt.vMid || ''}
#include <project_vertex>
          vec4 wp_ = vec4(transformed, 1.); vec3 wn_ = ${mat.isMeshBasicMaterial ? 'normal' : 'objectNormal'};
          #ifdef USE_INSTANCING
            wp_ = instanceMatrix * wp_; wn_ = mat3(instanceMatrix) * wn_;
          #endif
          vW = (modelMatrix * wp_).xyz; vWN = normalize(mat3(modelMatrix) * wn_);\n${opt.vEnd || ''}`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <shadowmap_pars_fragment>', SHADE).replace('#include <lights_fragment_begin>', LIT_)
        .replace('#include <common>', `#include <common>\n${FOG_FN.replace('#GRADE#', G.GRADE)}\n${FLOOD_FN}\nvarying vec3 vWN; uniform float uTime, uSpec; uniform vec3 uSunCol, uFocus; uniform float uNear, uSee; uniform sampler2D uNoise;\n${U.tSun ? SUN : ''}\n${G.LAMP}\n${opt.fHead || ''}`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${U.tSun && opt.key !== 'ground' && opt.key !== 'far' ? 'float sun0_ = sunny(vW); vec3 wn0_ = normalize(vWN); reflectedLight.directDiffuse *= sun0_; reflectedLight.indirectDiffuse *= open_(wn0_)' + (opt.shut ? ' * shut_' : '') + '; reflectedLight.indirectDiffuse += diffuseColor.rgb * uSunCol * max(uSunDir.y, 0.) * .72 * (.5 - .5 * wn0_.y) * sun0_; /* sunlight thrown back up by the snow */' : ''}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\n${SEEN.has(opt.key) ? SEE : ''}\n${opt.fColor || ''}`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${opt.fNormal || ''}`)
        .replace('#include <opaque_fragment>', `
          ${opt.fLight === undefined ? 'outgoingLight += diffuseColor.rgb * vec3(1., .74, .45) * uFlood * .8 * pool(-vW.z, vW.x - uFocus.x) * (1. - smoothstep(3., 15., vW.y - uFocus.y)) * (.55 + .45 * vWN.y);' : opt.fLight}
          ${opt.key === 'ground' || opt.key === 'tracks' || opt.key === 'far' ? '' : 'if (uLampK > .01) outgoingLight += diffuseColor.rgb * lampAt(vW, normalize((vec4(normal, 0.) * viewMatrix).xyz));'}
          ${opt.key === 'ground' || opt.key === 'far' ? '' : 'outgoingLight = tone_(outgoingLight);'}
          #include <opaque_fragment>`)
        .replace('#include <fog_fragment>', 'gl_FragColor.rgb = haze(gl_FragColor.rgb);' + (opt.fAir || ''));
    };
    mat.customProgramCacheKey = () => opt.key || 'dressed';
    return mat;
  }

  /* ---------- a small helper that merges coloured shapes into one mesh ---------- */
  class Shape {
    constructor(stuff) { this.p = []; this.n = []; this.c = []; this.s = []; this.stuff = stuff; } // stuff: what it is made of, or nothing to go by the colour
    as(stuff) { this.stuff = stuff; return this; }
    add(geo, color, m) {
      const g = geo.index ? geo.toNonIndexed() : geo;
      if (m) g.applyMatrix4(m);
      const pos = g.attributes.position, nor = g.attributes.normal;
      const col = typeof color === 'function' ? null : C(color), v = new THREE.Vector3(), nn = new THREE.Vector3();
      // the grain runs along the longest way
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < pos.count; i++) for (let a = 0; a < 3; a++) { const q = pos.array[i * 3 + a]; if (q < lo[a]) lo[a] = q; if (q > hi[a]) hi[a] = q; } const e = [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]], way = e[0] > e[1] * 1.15 && e[0] >= e[2] ? 0 : e[2] > e[1] * 1.15 ? 2 : 1, sfOf = (c) => { const m = G.STUFF ? G.STUFF(c, this.stuff) : -1; return m < 0 ? 0 : (m + 1) * 4 + way; }; let sf = col ? sfOf(col) : 0;
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i); nn.fromBufferAttribute(nor, i); if (!col && i % 3 === 0) sf = sfOf(color(v, nn, i)); this.s.push(sf);
        this.p.push(v.x, v.y, v.z); this.n.push(nn.x, nn.y, nn.z);
        const c = col || color(v, nn, i);
        this.c.push(c.r, c.g, c.b);
      }
      return this;
    }
    merge(o, m) { const nm = new THREE.Matrix3().getNormalMatrix(m), v = new THREE.Vector3(); for (let i = 0; i < o.p.length; i += 3) { v.fromArray(o.p, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.fromArray(o.n, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z); this.c.push(o.c[i], o.c[i + 1], o.c[i + 2]); this.s.push(o.s[i / 3] || 0); } return this; }
    box(w, h, d, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { return this.add(new THREE.BoxGeometry(w, h, d), color, M(x, y, z, rx, ry, rz)); }
    cyl(r0, r1, h, seg, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { return this.add(new THREE.CylinderGeometry(r0, r1, h, seg), color, M(x, y, z, rx, ry, rz)); }
    ball(r, color, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, seg = 10) { return this.add(new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.7)), color, M(x, y, z, 0, 0, 0, sx, sy, sz)); }
    rod(ax, ay, az, bx, by, bz, r, color, seg = 6) {
      const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, by, bz), d = b.clone().sub(a), l = d.length();
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      return this.add(new THREE.CylinderGeometry(r, r, l, seg), color, new THREE.Matrix4().compose(a.add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)));
    }
    geo() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); if (this.s.length * 3 === this.p.length) g.setAttribute('sf', new THREE.Float32BufferAttribute(this.s, 1));
      return g;
    }
  }
  const eul = new THREE.Euler(), qq = new THREE.Quaternion();
  function M(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), qq.setFromEuler(eul.set(rx, ry, rz)).clone(), new THREE.Vector3(sx, sy, sz));
  }
  G.Shape = Shape; G.M4 = M; G.dress = dress; G.U = U;

  /* ---------- textures drawn in code ---------- */
  function noiseTexture() {
    const S = 256, d = new Uint8Array(S * S * 4), h = new Float32Array(S * S);
    // tileable: blend four offset copies
    const f = (x, y) => fbm(x / 21, y / 21, 5, 4);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const a = x / S, b = y / S;
      h[y * S + x] = f(x, y) * (1 - a) * (1 - b) + f(x - S, y) * a * (1 - b) + f(x, y - S) * (1 - a) * b + f(x - S, y - S) * a * b;
    }
    const r = rng(9);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = y * S + x, gx = h[y * S + ((x + 1) % S)] - h[y * S + ((x + S - 1) % S)], gy = h[((y + 1) % S) * S + x] - h[((y + S - 1) % S) * S + x];
      d[i * 4] = clamp(h[i] * 160 + 128, 0, 255); d[i * 4 + 1] = clamp(gx * 900 + 128, 0, 255); d[i * 4 + 2] = clamp(gy * 900 + 128, 0, 255); d[i * 4 + 3] = r() * 255;
    }
    const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; // no extra sharpness at an angle: these are soft shapes that do not need it, and it is the dearest thing a graphics chip can be asked for
    return t;
  }

  function signTexture(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }
  G.signTexture = signTexture;

  /* ---------- sky and far peaks ---------- */
  function makeSky() {
    const mat = new THREE.ShaderMaterial({
      uniforms: U, side: THREE.BackSide, depthWrite: false,
      vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
      fragmentShader: `
        precision highp float; varying vec3 vD;
        uniform vec3 uTop, uMid, uHor, uFog, uGlow, uSunDir; uniform float uTime, uCloud, uStars, uNight, uSea, uDisc; uniform sampler2D uNoise;
        float n(vec2 p) { return texture2D(uNoise, p).r; }
        float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        ${G.GRADE}
        void main() {
          vec3 rd = normalize(vD); float y = rd.y, sd = max(dot(rd, uSunDir), 0.);
          vec3 hz = mix(mix(uHor, uFog, smoothstep(.06, -.03, y)), uGlow, pow(sd, 5.) * .85);
          vec3 c = mix(hz, uMid, smoothstep(.0, .26, y)); c = mix(c, uTop, smoothstep(.16, .8, y));
          c = mix(c, uGlow, pow(sd, 9.) * .42 * uDisc);
          if (y > .015) {
            vec2 q = rd.xz / (y + .12);
            // stars
            if (uStars > .01) { vec2 g = rd.xz / (y + .35) * 70.; vec2 i = floor(g); float r = h1(i); vec2 o = fract(g) - .5 - (vec2(h1(i + 3.), h1(i + 7.)) - .5) * .6;
              c += uStars * step(.93, r) * smoothstep(.13 * (r - .9) * 10., 0., length(o)) * (.55 + .45 * sin(uTime * 2. + r * 90.)) * smoothstep(.02, .25, y); }
            // clouds, lit from the sun's side
            float a = n(q * .045 + uTime * .0006) * .62 + n(q * .13 + uTime * .0011) * .28 + n(q * .41) * .12;
            float b = n((q + uSunDir.xz * .5) * .045 + uTime * .0006) * .62 + n((q + uSunDir.xz * .5) * .13 + uTime * .0011) * .28 + n(q * .41) * .12;
            float cov = smoothstep(.72 - uCloud * .36, .92 - uCloud * .3, a) * smoothstep(.015, .16, y);
            vec3 lit = mix(mix(uHor, vec3(1.), .55), uGlow, .3 + .5 * pow(sd, 3.)), dark = mix(uMid, uHor, .55);
            lit = mix(lit, uMid * 1.5 + .02, uNight * .92);
            c = mix(c, mix(lit, dark, clamp((b - a) * 4. + .45, 0., 1.)), cov * .85);
          } else if (uSea > .01) {
            // a sea of cloud filling the valley
            vec2 q = rd.xz / (-y + .004) ;
            float a = n(q * .02 + uTime * .0004) * .6 + n(q * .07) * .4;
            vec3 top = mix(mix(uHor, vec3(1.), .35), uGlow, .25 + .6 * pow(sd, 3.)), low = mix(uMid, uFog, .45);
            float k = smoothstep(.0, .13, -y);
            c = mix(c, mix(low, top, smoothstep(.36, .66, a)), k * uSea * .8);
          }
          // the sun, or the moon at night
          float disc = smoothstep(.99955, .99972, dot(rd, uSunDir));
          c = mix(c, vec3(1., .985, .94), disc * uDisc * smoothstep(-.01, .02, y));
          gl_FragColor = vec4(grade_(c), 1.);
        }`,
    });
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), mat);
    m.frustumCulled = false; m.renderOrder = 0.4;
    return m;
  }

  /* ---------- trees and rocks ---------- */
  // a snow-loaded spruce: tiers of drooping, uneven boughs, white on top and dark green beneath
  function treeGeo(tiers, seg, seed, load, trunk) {
    const s = new Shape(), r = rng(seed), H = 9.6;
    const snow = C('#f6f9ff'), pale = C('#b9cdd0'), g1 = C('#2c6a55'), g2 = C('#194438'), g3 = C('#0b211c');
    if (trunk) s.cyl(0.15, 0.24, 1.8, 5, '#4a3a30', 0, 0.6, 0);
    const pos = [], col = [];
    const v = (p, c) => { pos.push(p[0], p[1], p[2]); col.push(c); };
    for (let i = 0; i < tiers; i++) {
      const k = i / tiers, y0 = 1.05 + k * (H - 2.1), R = lerp(2.2, 0.5, Math.pow(k, 0.8)), h = (H / tiers) * lerp(1.75, 1.45, k);
      const tip = [(r() - 0.5) * 0.12, Math.min(H, y0 + h), (r() - 0.5) * 0.12], turn = r() * 6;
      const mid = [], rim = [], n = seg * 2;
      for (let j = 0; j < n; j++) {
        // long boughs and the gaps between them
        const a = (j / n) * TAU + turn, long = j % 2 === 0, q = (long ? 1 : 0.7) * (0.86 + r() * 0.3), dr = (r() - 0.5) * 0.24;
        rim.push([Math.cos(a) * R * q, y0 + dr - (long ? 0.42 : 0.02) * (0.6 + R * 0.25), Math.sin(a) * R * q]);
        mid.push([Math.cos(a) * R * 0.52 * (long ? 1.06 : 0.86), y0 + h * 0.34 + dr * 0.3, Math.sin(a) * R * 0.52 * (long ? 1.06 : 0.86)]);
      }
      for (let j = 0; j < n; j++) {
        const j2 = (j + 1) % n, a = mid[j], b = mid[j2], c = rim[j], d = rim[j2], full = r() < load, cl = j % 2 === 0;
        const top = full ? snow : g1, ca = cl && full ? snow : g1, cb = !cl && full ? snow : g1;
        v(tip, snow); v(b, cl ? pale : top); v(a, cl ? top : pale);
        v(a, cl ? top : g1); v(b, cl ? g1 : top); v(c, cl ? (full ? pale : g1) : g2);
        v(b, cl ? g1 : top); v(d, cl ? g2 : full ? pale : g1); v(c, cl ? (full ? pale : g1) : g2);
        if (trunk) { v(c, g2); v(d, g2); v([0, y0 + h * 0.12, 0], g3); } // the undersides are only worth drawing close up
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    // round the shading a little so the trees do not look like folded paper
    const p = g.attributes.position, n = g.attributes.normal, t = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      t.set(p.getX(i), 0.7, p.getZ(i)).normalize().multiplyScalar(0.8);
      t.x += n.getX(i) * 0.8; t.y += n.getY(i) * 0.8; t.z += n.getZ(i) * 0.8; t.normalize();
      n.setXYZ(i, t.x, t.y, t.z);
    }
    let q = 0; s.add(g, () => col[q++]);
    return s.geo();
  }

  function rockGeo(seed) {
    const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const k = 1 + 0.42 * noise2(v.x * 1.4 + 9, v.y * 1.6 + v.z * 1.3, seed) + 0.16 * noise2(v.x * 3.7, v.z * 3.7 + v.y * 2, seed + 4);
      v.multiplyScalar(k); v.y *= 0.82;
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    const s = new Shape(), snow = C('#f3f6fb'), a = C('#6a6470'), b = C('#4b4653');
    s.add(g, (q, n) => (n.y > 0.42 ? snow : n.y > 0.1 ? a : b));
    return s.geo();
  }

  G.Look = { LOOKS, COLS, LIGHTS, NUMS, RAW, C, noiseTexture, makeSky, treeGeo, rockGeo };
})(window);
