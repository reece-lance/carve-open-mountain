/* ground.js: draws the snow. The mountain is cut into square tiles, fine ones near the camera and coarser ones further off,
   built a few at a time so nothing ever stops. Light on the big shapes comes from maps, so a tile changing detail never flickers. */
import * as THREE from 'three'; import { makeSnow } from './snow.js'; import { netOf, placeRange, townsOf } from './range.js';
const G = window.G, { clamp, smooth, lerp } = G;
const N = 40, V = N + 3, BASE = 56, TOP = 7; // squares along a tile, vertices with a border, size of the finest tile, number of sizes

export class Ground {
  constructor(M, scene, U) {
    this.M = M; this.U = U; this.g = new THREE.Group(); scene.add(this.g); this.live = new Map(); this.pool = []; this.queue = []; this.H = new Float32Array(V * V);
    this.maps(); U.tSun = { value: this.tSun }; U.uSunK = this.k = { value: 0 }; U.uSunAt = { value: new THREE.Vector4(M.G, M.W / 2, M.H / 2, 0) }; U.uSunSize = { value: new THREE.Vector2(M.NX, M.NY) }; this.mat = this.snow(); this.idx = this.index(); this.skyline(scene);
  }
  // one picture of the whole mountain: which way it faces, where the sun reaches, and how thick the woods are. another for the pistes
  maps() {
    const { NX, NY, z, G: g, wood, TX, TY, sdf } = this.M, d = new Uint8Array(NX * NY * 4), p = new Uint8Array(NX * NY * 4), open = this.hollows(), nz = this.U.uNoise.value.image.data, NS = 256, blot = (u, v) => { const x = ((u - Math.floor(u)) * NS) | 0, y = ((v - Math.floor(v)) * NS) | 0; let s = 0; for (let b = -2; b <= 2; b += 2) for (let a = -2; a <= 2; a += 2) s += nz[(((y + b) & 255) * NS + ((x + a) & 255)) * 4]; return s / 9; };
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const q = j * NX + i, a = z[q + (i < NX - 1 ? 1 : 0)] - z[q - (i ? 1 : 0)], b = z[q + (j < NY - 1 ? NX : 0)] - z[q - (j ? NX : 0)], k = 1 / Math.hypot(a, 2 * g, b);
      d[q * 4] = 128 - a * k * 127; d[q * 4 + 1] = 128 - b * k * 127; d[q * 4 + 2] = open[q]; d[q * 4 + 3] = wood[Math.min(TY - 1, j >> 1) * TX + Math.min(TX - 1, i >> 1)]; { const l = (v) => Math.round(128 + clamp(v / 64, -1, 1) * 127); p[q * 4] = sdf[q]; p[q * 4 + 3] = blot((i - NX / 2 + 0.5) * g * 0.0021, (j - NY / 2 + 0.5) * g * 0.0021); p[q * 4 + 1] = l(sdf[q + (i < NX - 1 ? 1 : 0)] - sdf[q - (i ? 1 : 0)]); p[q * 4 + 2] = l(sdf[q + (j < NY - 1 ? NX : 0)] - sdf[q - (j ? NX : 0)]); }
    }
    const tex = (a, f, un, mip) => { const t = new THREE.DataTexture(a, NX, NY, f); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.unpackAlignment = un; if (mip) { t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; } t.needsUpdate = true; return t; };
    this.tMap = tex(d, THREE.RGBAFormat, 4, true); /* smaller copies for the distance, or far slopes sparkle as you move */ this.tPiste = tex(p, THREE.RGBAFormat, 4); this.sun = new Uint8Array(NX * NY * 2).fill(255); this.tSun = tex(this.sun, THREE.RGFormat, 1);
  }
  // how much sky each spot can see: less in a gully or at the foot of a slope, more on a crest. compare the height with the average round about, near and far
  hollows() {
    const { NX, NY, z, G: g } = this.M, out = new Float32Array(NX * NY), a = new Float32Array(NX * NY), b = new Float32Array(NX * NY);
    for (const [m, w, deep] of [[45, 0.3, 7], [130, 0.4, 24], [420, 0.3, 90]]) { const r = Math.max(1, Math.round(m / g)), k = 1 / (2 * r + 1);
      for (let j = 0; j < NY; j++) { const o = j * NX; let s = z[o] * (r + 1); for (let i = 1; i <= r; i++) s += z[o + Math.min(NX - 1, i)]; for (let i = 0; i < NX; i++) { a[o + i] = s * k; s += z[o + Math.min(NX - 1, i + r + 1)] - z[o + Math.max(0, i - r)]; } }
      const row = new Float64Array(NX); for (let i = 0; i < NX; i++) { row[i] = a[i] * (r + 1); for (let j = 1; j <= r; j++) row[i] += a[Math.min(NY - 1, j) * NX + i]; } for (let j = 0; j < NY; j++) { const p = Math.min(NY - 1, j + r + 1) * NX, q = Math.max(0, j - r) * NX, o = j * NX; for (let i = 0; i < NX; i++) { b[o + i] = row[i] * k; row[i] += a[p + i] - a[q + i]; } }
      for (let q = 0; q < out.length; q++) { const h = (b[q] - z[q]) / deep; out[q] += (w * h) / (1 + Math.abs(h)); } }
    for (let q = 0; q < out.length; q++) out[q] = clamp(191 - out[q] * 255, 0, 255); return out;
  }
  // where the mountain hides the sun: walk away from the sun, row by row, carrying the height of the shadow along.
  // the picture holds two versions side by side, the one you see and the next one. The next is worked out a few rows a
  // frame, sent to the graphics chip in thin strips, and then faded in, so there is never a busy moment and never a jump
  // the same for the mountains beyond the map, which is little enough to do in one go: red is the sun, green how much sky
  farShade(dir) {
    const { n, g, z } = this.M.far, D = this.farSun || (this.farSun = new Uint8Array(n * n * 4)), S = this.farS || (this.farS = new Float32Array(n * n)), sx = dir.x, sn = -dir.z, hyp = Math.hypot(sx, sn) || 1e-4; if (!this.tFar) { const t = (this.tFar = new THREE.DataTexture(D, n, n)), town = townsOf(this.M); this.uFar.value = t; t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let s = 0, k = 0; for (const [r, w] of [[2, 0.5], [6, 0.5]]) for (let a = 0; a < 8; a++) { const I = clamp(i + Math.round(Math.cos(a * 0.785) * r), 0, n - 1), J = clamp(j + Math.round(Math.sin(a * 0.785) * r), 0, n - 1); s += w * clamp((z[J * n + I] - z[j * n + i]) / (r * g), -0.6, 0.9); k += w; } D[(j * n + i) * 4 + 1] = clamp(205 - (s / k) * 420, 40, 255); D[(j * n + i) * 4 + 2] = town[j * n + i]; } }
    if (dir.y <= 0.01) { for (let q = 0; q < n * n; q++) D[q * 4] = 0; this.tFar.needsUpdate = true; return; } const alongX = Math.abs(sx) > Math.abs(sn), ux = sx / (alongX ? Math.abs(sx) : Math.abs(sn)), uj = -sn / (alongX ? Math.abs(sx) : Math.abs(sn)), fall = (g * Math.hypot(ux, uj) * dir.y) / hyp, step = (alongX ? ux : uj) > 0 ? -1 : 1, off = alongX ? uj : ux;
    for (let k = 0, a = step > 0 ? 0 : n - 1; k < n; k++, a += step) for (let b = 0; b < n; b++) { const q = alongX ? b * n + a : a * n + b; let sh = -1e4; if (k) { const f = clamp(b + off, 0, n - 1.001), i = f | 0, w = f - i, pa = a - step; sh = (alongX ? S[i * n + pa] * (1 - w) + S[(i + 1) * n + pa] * w : S[pa * n + i] * (1 - w) + S[pa * n + i + 1] * w) - fall; } const y = z[q]; S[q] = y > sh ? y : sh; D[q * 4] = clamp(255 - (sh - y) * 4, 0, 255); } this.tFar.needsUpdate = true;
  }
  shade(dir, now) { this.farShade(dir); this.job = { d: { x: dir.x, y: dir.y, z: dir.z }, k: 0, up: 0 }; if (now || !this.shaded) { this.shaded = true; this.work(0, 1e9); const T = this.next, D = this.sun; for (let q = 0; q < T.length; q++) D[q * 2] = D[q * 2 + 1] = T[q]; this.tSun.needsUpdate = true; this.k.value = this.to = 0; this.job = null; } }
  work(dt, rows) {
    const J = this.job; if (!J) { const to = this.to || 0, k = this.k; if (k.value !== to) k.value = clamp(k.value + Math.sign(to - k.value) * (dt / 2.2), 0, 1); return; }
    const { NX, NY, z, G: g } = this.M, S = this.sh || (this.sh = new Float32Array(NX * NY)), T = this.next || (this.next = new Uint8Array(NX * NY)), dir = J.d, sx = dir.x, sn = -dir.z, hyp = Math.hypot(sx, sn) || 1e-4;
    const alongX = Math.abs(sx) > Math.abs(sn), A = alongX ? NX : NY; if (!J.done) {
      if (dir.y <= 0.01) { T.fill(0); J.done = true; if (!rows) return; } else {
        const ux = sx / (alongX ? Math.abs(sx) : Math.abs(sn)), uj = -sn / (alongX ? Math.abs(sx) : Math.abs(sn)), fall = (g * Math.hypot(ux, uj) * dir.y) / hyp, B = alongX ? NY : NX, step = (alongX ? ux : uj) > 0 ? -1 : 1, off = alongX ? uj : ux, end = Math.min(A, J.k + (rows || Math.max(4, Math.ceil(dt * 700))));
        for (let k = J.k, a = step > 0 ? k : A - 1 - k; k < end; k++, a += step) for (let b = 0; b < B; b++) {
          const q = alongX ? b * NX + a : a * NX + b; let sh = -1e4; if (k) { const f = clamp(b + off, 0, B - 1.001), i = f | 0, w = f - i, pa = a - step; sh = (alongX ? S[i * NX + pa] * (1 - w) + S[(i + 1) * NX + pa] * w : S[pa * NX + i] * (1 - w) + S[pa * NX + i + 1] * w) - fall; }
          const y = z[q]; S[q] = y > sh ? y : sh; const v = 255 - (sh - y) * 26; T[q] = v < 0 ? 0 : v > 255 ? 255 : v;
        }
        J.k = end; if (end >= A) J.done = true; return;
      }
    }
    if (rows) return; const c = this.to ? 0 : 1, D = this.sun, y0 = J.up, y1 = Math.min(NY, y0 + Math.max(8, Math.ceil(dt * 900))); for (let q = y0 * NX, e = y1 * NX; q < e; q++) D[q * 2 + c] = T[q]; this.strip(y0, y1); J.up = y1; if (y1 >= NY) { this.to = c; this.job = null; }
  }
  strip(y0, y1) { // straight to the chip: only these rows, and without asking it anything, which would make a phone wait
    const r = this.r, t = r && r.properties.get(this.tSun).__webglTexture; if (!t) { this.tSun.needsUpdate = true; return; } const gl = r.getContext(), W = this.M.NX; r.state.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y0, W, y1 - y0, gl.RG, gl.UNSIGNED_BYTE, this.sun.subarray(y0 * W * 2, y1 * W * 2)); r.state.unbindTexture();
  }
  get busy() { return !!this.job || this.k.value !== (this.to || 0); }
  sunAt(x, n) { const { NX, NY, G: g, W, H } = this.M, q = (clamp(Math.round((H / 2 - n) / g), 0, NY - 1) * NX + clamp(Math.round((x + W / 2) / g), 0, NX - 1)) * 2, k = this.k.value; return (this.sun[q] * (1 - k) + this.sun[q + 1] * k) / 255 * G.overcast(x, -n); }

  snow() {
    const M = this.M, m = new THREE.MeshLambertMaterial({ color: '#ffffff' });
    return G.dress(m, {
      key: 'ground', uniforms: { ...(this.close = makeSnow()), tMap: { value: this.tMap }, tPiste: { value: this.tPiste }, uSpan: { value: new THREE.Vector4(M.G, M.W / 2, M.H / 2, 0) }, uSize: { value: new THREE.Vector2(M.NX, M.NY) }, uWood: (this.wood = { value: new THREE.Vector2(1500, 2500) }) },
      fHead: `uniform sampler2D tMap, tPiste, tGrain, tDrift, tCuts; uniform vec4 uSpan; uniform vec2 uSize, uWood; uniform mediump sampler2DArray tSurf; uniform float uFresh; uniform vec4 uBlow[4]; float fresh_ = 0.; // graphics chips round off when they blend a map, which would turn fine grooves into tiles: blend this one by hand
      vec4 edge_(vec2 uv) { vec2 p = uv * uSize - .5; ivec2 i = ivec2(floor(p)), m = ivec2(uSize) - 1; vec2 f = p - floor(p); return mix(mix(texelFetch(tPiste, clamp(i, ivec2(0), m), 0).rgba, texelFetch(tPiste, clamp(i + ivec2(1, 0), ivec2(0), m), 0).rgba, f.x), mix(texelFetch(tPiste, clamp(i + ivec2(0, 1), ivec2(0), m), 0).rgba, texelFetch(tPiste, clamp(i + ivec2(1, 1), ivec2(0), m), 0).rgba, f.x), f.y); }
      vec3 slope_(vec4 t) { return vec3(t.rg * 2. - 1.00392, t.b * 2. - 1.); }
      float hs(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`,
      fColor: `
        // nothing is looked up unless it can be seen: fine grain only close by, rock only where it is steep, forest only far away
        float dist_ = distance(vW, cameraPosition); vec2 px_ = dFdx(vW.xz), py_ = dFdy(vW.xz); vec2 uv_ = (vec2(vW.x + uSpan.y, vW.z + uSpan.z) / uSpan.x + .5) / uSize;
        vec4 map_ = texture2D(tMap, uv_); vec4 ed_ = dist_ < 170. ? edge_(uv_) : textureLod(tPiste, uv_, 0.); float sd_ = (ed_.r * 255. - 80.) * .25, fw_ = fwidth(sd_); vec2 sg_ = (ed_.gb * 255. - 128.) / 127.;
        vec4 nA_ = texture2D(uNoise, vW.xz * .012), nB_ = vec4(.5), nD_ = vec4(ed_.a, .5, .5, .5), rA_ = vec4(.5), rB_ = vec4(.5); vec2 cn_ = vW.xz * .085; if (dist_ < 700.) nB_ = texture2D(uNoise, cn_); // the broadest patches are worked out once and kept with the map
        float soft_ = clamp(dist_ * .02, .35, 6.); float groom_ = 1. - smoothstep(-soft_, soft_, sd_ + (nB_.r - .5) * 1.6);
        vec2 mn_ = (map_.rg * 255. - 128.) / 127.; vec3 big_ = normalize(vec3(mn_.x, sqrt(max(.02, 1. - dot(mn_, mn_))), mn_.y));
        float far_ = smoothstep(70., 190., dist_); vec3 wnA_ = normalize(mix(normalize(vWN), big_, far_)); vec2 cl_ = vW.xz / 2300.; float rib_ = smoothstep(260., 900., dist_) * (1. - groom_) * smoothstep(1750., 2250., vW.y); vec4 rl_ = vec4(.5); if (rib_ > .01) { rl_ = texture(tSurf, vec3(cl_, 12.)); wnA_ = normalize(wnA_ + vec3(-(rl_.r * 2. - 1.00392), 0., -(rl_.g * 2. - 1.00392)) * .5 * rib_); } // spurs and gullies too fine for the survey, on the slopes across the valley
        float up_ = wnA_.y, rock_ = 0.;
        bool sideX_ = abs(vWN.x) > abs(vWN.z), flat_ = up_ + (nA_.r - .5) * .16 > .74; vec2 cp_ = flat_ ? vW.xz : sideX_ ? vW.zy : vW.xy, cdx_ = flat_ ? px_ : sideX_ ? vec2(px_.y, dFdx(vW.y)) : vec2(px_.x, dFdx(vW.y)), cdy_ = flat_ ? py_ : sideX_ ? vec2(py_.y, dFdy(vW.y)) : vec2(py_.x, dFdy(vW.y)), // looked at from the front where it is steep and from above where it is not
           c1_ = vW.xz * .3846, c2_ = mat2(.8, .6, -.6, .8) * vW.xz * .061, c3_ = vW.xz * .0556, c4_ = vW.xz * .0333, c5_ = vW.xz * .031; // worked out here, for every pixel, so that the chip still knows how far apart its neighbours are
        // crags come from photographs of real ones: big slabs with snow lying on the ledges between them, and close to, the grain of the rock itself
        vec2 cA_ = cp_ / 41. + (nD_.r - .5) * .3, cB_ = mat2(.94, .34, -.34, .94) * cp_ / 212., cR_ = cp_ / vec2(6.4, 5.2); vec4 cr_ = vec4(.5), rk_ = vec4(.5); vec2 rt_ = vec2(0.);
        if (up_ < .975 && groom_ < .996) { rA_ = texture2D(uNoise, cp_ * vec2(.011, .019)); rB_ = texture2D(uNoise, cp_ * vec2(.06, .11)); float bare_ = up_ + (rB_.r - .5) * .16 + (rA_.r - .5) * .34 + (nD_.r - .5) * .18;
          if (bare_ < .88) { float wide_r = smoothstep(.22, .9, max(length(cdx_), length(cdy_))), rn_ = 1. - smoothstep(60., 210., dist_); if (wide_r < 1.) cr_ = textureGrad(tSurf, vec3(cA_, 11.), cdx_ / 41., cdy_ / 41.); if (wide_r > 0.) cr_ = mix(cr_, textureGrad(tSurf, vec3(cB_, 11.), cdx_ / 212., cdy_ / 212.), wide_r); if (rn_ > 0.) rk_ = mix(rk_, textureGrad(tSurf, vec3(cR_, 9.), cdx_ / 5.8, cdy_ / 5.8), rn_);
            float lie_ = cr_.a * .8 + (rk_.a - .5) * .35 + (rB_.r - .5) * .5 + .08; rock_ = smoothstep(.80, .70, bare_ + (cr_.a - .45) * .12) * (1. - groom_); rock_ *= 1. - smoothstep(.40, .56, lie_ + (up_ - .60) * 1.1); rock_ = smoothstep(.34, .62, rock_); /* rock or snow, and not a grey smudge in between */ rt_ = (cr_.rg * 2. - 1.) * .55 + (rk_.rg * 2. - 1.) * 1.15 * rn_; } }
        vec3 snow_ = vec3(.925, .945, .985) * (.955 + .07 * nA_.r + .03 * nD_.r);
        fresh_ = uFresh; if (uBlow[0].z > 1.5 && dist_ < 600.) for (int i = 0; i < 4; i++) fresh_ = max(fresh_, uBlow[i].w * (1. - smoothstep(.6, 1., length(vW.xz - uBlow[i].xy) / uBlow[i].z))); // under a snow machine
        // corduroy follows the edge of the piste, with a faint seam every pass of the piste basher
        float cord_ = 0., cloth_ = 0., used_ = smoothstep(.34, .62, nA_.r * .6 + nD_.r * .45);
        if (groom_ > .004 && dist_ < 420.) { float pass_ = sd_ / 4.6, seam_ = abs(fract(pass_) - .5);
          snow_ *= 1. - (1. - fresh_) * groom_ * (.022 * step(.5, fract(pass_ * .5)) + .03 * smoothstep(.45, .5, seam_)) * (1. - smoothstep(90., 420., dist_));
          float fine_ = 1. - smoothstep(.02, .06, fw_), wide_ = (1. - fine_) * (1. - smoothstep(.07, .26, fw_)); // where the distance grows evenly the lines run straight
          if (fine_ + wide_ > .004) { cloth_ = smoothstep(.8, .97, length(sg_)) * groom_ * (1. - .8 * used_) * (1. - fresh_); cord_ = sin(sd_ * 46.) * fine_ + sin(sd_ * 13.1) * wide_ * .7; } }
        // pistes get skied out: old tracks cross the corduroy, more in some places than others. off them, tracks thin out with distance and the wind has been at work
        float trod_ = mix(smoothstep(26., 2., sd_) * smoothstep(.4, .6, nD_.r) * .85, .3 + .7 * used_, groom_) * (1. - .93 * fresh_), wild_ = (1. - groom_) * (1. - rock_), blown_ = max(wild_, (1. - rock_) * fresh_ * .6) * mix(.3, 1., smoothstep(.42, .6, nA_.r)); snow_ *= 1. + .03 * fresh_; // fresh snow lies over everything
        float ka_ = 1. - smoothstep(80., 150., dist_), kb_ = 1. - smoothstep(330., 620., dist_), kc_ = 1. - smoothstep(420., 900., dist_); vec3 gr_ = vec3(0.), gs_ = vec3(0.), dr_ = vec3(0.), cu_ = vec3(0.);
        if (ka_ > 0.) gr_ = slope_(texture2D(tGrain, c1_)) * ka_;
        if (kb_ > 0.) gs_ = slope_(texture2D(tGrain, c2_)) * kb_;
        if (kc_ > 0.) { if (blown_ > .01) dr_ = slope_(texture2D(tDrift, c3_)) * kc_; if (trod_ > .01) cu_ = slope_(texture2D(tCuts, c4_)) * kc_; }
        snow_ *= 1. + gr_.z * .05 + cu_.z * .09 * trod_ + dr_.z * .035 * blown_; // hollows are a little darker
        snow_ *= 1. + .045 * cord_ * cloth_;
        // from far away a piste is a smooth, slightly brighter ribbon
        snow_ *= mix(.955, 1.03, groom_ * smoothstep(150., 700., dist_) + (1. - smoothstep(150., 700., dist_)));
        diffuseColor.rgb = snow_; if (rock_ > 0.) { vec3 stone_ = mix(vec3(.105, .10, .115), vec3(.43, .405, .385), smoothstep(.12, .86, cr_.b)); stone_ *= mix(vec3(.94, .97, 1.05), vec3(1.10, 1., .88), smoothstep(.35, .65, rA_.b * .6 + nD_.r * .4)); stone_ *= (.52 + .96 * rk_.b) * (.70 + .5 * smoothstep(.15, .6, rk_.a)) * (.86 + .28 * smoothstep(.3, .7, fract(vW.y * .045 + rA_.r * 1.7))); /* layers in the cliff */ diffuseColor.rgb = mix(snow_, stone_, rock_); }
        // beyond the last drawn trees the forest is painted onto the hillside
        float past_ = smoothstep(uWood.x, uWood.y, dist_), wk_ = max(past_, .6 * smoothstep(450., 1100., dist_)), wd_ = 0.; if (wk_ > 0.) { vec4 nE_ = texture2D(uNoise, c5_); wd_ = texture2D(tMap, uv_ + (nE_.gb - .5) * 3. / uSize + (nA_.gb - .5) * 1.5 / uSize).a * wk_; /* the survey of the woods is in squares: ragged edges look better */ wd_ = clamp(wd_ * 1.35 - (nE_.g - .5) * .7 * wd_, 0., 1.); vec3 trees_ = mix(vec3(.007, .020, .025), vec3(.092, .140, .158), smoothstep(.3, .8, nE_.r * .55 + nA_.r * .35 + nD_.r * .10)); diffuseColor.rgb = mix(diffuseColor.rgb, trees_, wd_ * .9); }
        vec2 sun2_ = texture2D(tSun, uv_).rg; float sunny0_ = mix(sun2_.x, sun2_.y, uSunK); float under_ = map_.a * (1. - past_) * .42;
        // the shadows of trees too far off to be given real ones: long stripes lying away from the sun, wherever there are trees on the sunny side
        float stripe_ = 0.; { float out_ = smoothstep(uNear * .75, uNear * 1.15, dist_) * (1. - past_) * (1. - smoothstep(1200., 2200., dist_)); if (out_ > .01 && uSunDir.y < .7) { vec2 sd2_ = normalize(uSunDir.xz + 1e-4), at2_ = uv_ + sd2_ * min(9., 3.2 / max(.12, uSunDir.y)) / uSpan.x / uSize; float dens_ = max(map_.a * .8, texture2D(tMap, at2_).a); if (dens_ > .03) { vec2 q_ = vec2(dot(vW.xz, sd2_) * .0115, dot(vW.xz, vec2(-sd2_.y, sd2_.x)) * .092); float st_ = texture2D(uNoise, q_).r * .72 + texture2D(uNoise, q_ * vec2(1.7, 2.3) + .37).g * .28; stripe_ = smoothstep(.63 - .3 * dens_, .71 - .3 * dens_, st_) * smoothstep(.03, .2, dens_) * out_ * (1. - rock_ * .7); } } }`,
      fNormal: `
        vec2 pn_ = gr_.xy * .34 * (1. - rock_) + gs_.xy * mix(.12, .3, wild_) + dr_.xy * .42 * blown_ + cu_.xy * .5 * trod_ * (1. - rock_) + (nA_.gb - .5) * .22 + (nB_.gb - .5) * .18 * wild_ + rock_ * (rB_.gb - .5) * .5; vec3 wn2_ = normalize(wnA_ + vec3(-pn_.x, 0., -pn_.y) - rock_ * (flat_ ? vec3(rt_.x, 0., rt_.y) : sideX_ ? vec3(0., rt_.y, rt_.x) : vec3(rt_.x, rt_.y, 0.)) + vec3(sg_.x, 0., sg_.y) * cord_ * .11 * cloth_);
        normal = normalize((viewMatrix * vec4(wn2_, 0.)).xyz);`,
      fLight: `
        vec3 view_ = normalize(cameraPosition - vW), half_ = normalize(view_ + uSunDir); float lit_ = smoothstep(.15, .85, sunny0_) * overcast_(vW.xz);
        float shape_ = 1. + (1. - rock_) * (dot(wnA_.xz, vec2(.55, .62)) * .5 + dot(wn2_.xz - wnA_.xz, normalize(uSunDir.xz + 1e-4)) * mix(1.25, .5, lit_) + (nA_.r - .5) * .16 + (nB_.r - .5) * .06 + (nD_.r - .5) * .16 + gr_.z * .1); shape_ = clamp(shape_ * mix(1., .7 + .6 * rl_.b, rib_) * mix(.5, 1.16, map_.b) * (.84 + .16 * sh_), .42, 1.5); // the sky is brighter on one side, which is what gives shaded snow its form
        vec3 direct_ = reflectedLight.directDiffuse * lit_ * (1. - under_ * .55) * (1. - stripe_ * .78); float sunny_ = clamp(dot(direct_, vec3(.4)) * 1.6, 0., 1.);
        outgoingLight = direct_ * mix(1.62, 1.1, rock_) + mix(reflectedLight.indirectDiffuse, vec3(dot(reflectedLight.indirectDiffuse, vec3(.3, .5, .2))), .2) * 1.16 * (1. - under_ * .5) * shape_; vec3 lamp_ = vec3(0.); if (uLampK > .01) lamp_ = lampSoft(vW, wn2_) * (1. - under_ * .5); outgoingLight += diffuseColor.rgb * lamp_ * mix(1.05, .8, rock_); outgoingLight = mix(outgoingLight, 1. - exp(-outgoingLight * 1.35), smoothstep(.45, 1.1, outgoingLight)); // snow scatters light until it glows
        // high up the wind is always lifting a little loose snow and running it along the ground in long wisps
        { float high_ = smoothstep(2050., 2500., vW.y) * (1. - smoothstep(180., 520., dist_)) * (1. - rock_ * .6); if (high_ > .01) { vec2 w_ = mat2(.92, -.39, .39, .92) * vW.xz; float gust_ = texture2D(uNoise, w_ * .0047 - vec2(uTime * .009, 0.)).r, s1_ = texture2D(uNoise, w_ * vec2(.0105, .083) - vec2(uTime * .115, 0.)).r, s2_ = texture2D(uNoise, w_ * vec2(.031, .27) - vec2(uTime * .30, uTime * .006)).g; float wisp_ = smoothstep(.50, .80, s1_ * .62 + s2_ * .42) * smoothstep(.42, .66, gust_) * high_ * (.45 + .55 * pow(1. - max(dot(view_, wnA_), 0.), 2.)); outgoingLight = mix(outgoingLight, uAir * 1.25 + uSunCol * .62 * lit_ * sh_, wisp_ * .62); } }
        // low sun glancing off the snow, and a little light coming through the crests
        outgoingLight += uSunCol * uSpec * pow(max(dot(wn2_, half_), 0.), 22.) * sunny_ * (1. - rock_) * 1.2;
        outgoingLight += uSunCol * .05 * pow(max(dot(-view_, uSunDir), 0.), 3.) * lit_ * (1. - rock_);
        // glitter: every crystal is a tiny mirror, and only the few that happen to point the right way flash. far off, the cells grow so they never get smaller than a pixel
        if (dist_ < 90. && rock_ < .95) { float lg_ = max(0., log2(max(length(abs(px_) + abs(py_)) * 26., .0001))), lo_ = floor(lg_); vec3 glim_ = vec3(0.);
        for (int k_ = 0; k_ < 2; k_++) { float z_ = exp2(-(lo_ + float(k_))) * 42.; vec2 gp_ = vW.xz * z_ + float(k_) * 17.3, cell_ = mod(floor(gp_), 611.); float a_ = hs(cell_), b_ = hs(cell_ + 7.7), c_ = hs(cell_ + 3.1); vec2 off_ = (vec2(a_, b_) - .5) * .5; float face_ = abs(fract(a_ * 9. + b_ * 5. + dot(view_, vec3(17., 23., 19.)) * (.6 + c_)) - .5) * 2.; float w_ = k_ == 0 ? 1. - fract(lg_) : fract(lg_);
          glim_ += w_ * smoothstep(.34, .06, length(fract(gp_) - .5 - off_)) * smoothstep(.965, 1., face_) * step(.55, c_) * mix(vec3(1.), .55 + .9 * vec3(a_, .75 - abs(a_ - .5), 1. - a_), .35); }
        outgoingLight += glim_ * (uSunCol * sunny_ * 2.6 + min(vec3(.10, .12, .16), dot(reflectedLight.indirectDiffuse, vec3(.4))) * (1. - sunny_) + lamp_ * .8) * (1. - smoothstep(30., 90., dist_)) * (1. - rock_) * (1. - groom_ * .35 * (1. - fresh_)); }`,
    });
  }
  index() { // the grid plus a skirt that hides the join between coarse and fine
    const a = [], W = N + 1, q = (i, j) => j * W + i, S = W * W; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const p = q(i, j); if ((i + j) % 2) a.push(p, p + W, p + 1, p + 1, p + W, p + W + 1); else a.push(p, p + W, p + W + 1, p, p + W + 1, p + 1); }
    const ring = this.ring = []; for (let i = 0; i < N; i++) ring.push(q(i, 0)); for (let j = 0; j < N; j++) ring.push(q(N, j)); for (let i = N; i > 0; i--) ring.push(q(i, N)); for (let j = N; j > 0; j--) ring.push(q(0, j));
    ring.forEach((v, k) => { const w = ring[(k + 1) % ring.length], s = S + k, t = S + ((k + 1) % ring.length); a.push(v, w, s, w, t, s); });
    // the same square with every second point left out, and with three in four: for ground so far off, or so even, that nobody could tell. all three share one list, and a square says which part of it to use
    this.part = [[0, a.length]]; for (const e of [2, 4]) { const from = a.length; for (let j = 0; j < N; j += e) for (let i = 0; i < N; i += e) { const p = q(i, j), r = q(i + e, j), s = q(i, j + e), t = q(i + e, j + e); if ((i / e + j / e) % 2) a.push(p, s, r, r, s, t); else a.push(p, s, t, p, t, r); }
      for (let k = 0; k < ring.length; k += e) { const v = ring[k], u = (k + e) % ring.length, w = ring[u], s = S + k, t = S + u; a.push(v, w, s, w, t, s); } this.part.push([from, a.length - from]); }
    return new THREE.BufferAttribute(new Uint16Array(a), 1);
  }
  build(key, L, i, j) {
    const M = this.M, size = BASE << L, st = size / N, x0 = i * size, n0 = j * size, H = this.H, W = N + 1, cnt = W * W + this.ring.length; let t = this.pool.pop();
    if (!t) { const g = new THREE.BufferGeometry(); g.setIndex(this.idx); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(cnt * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(cnt * 3), 3)); g.boundingSphere = new THREE.Sphere(); t = new THREE.Mesh(g, this.mat); t.receiveShadow = true; t.renderOrder = 0.3; t.matrixAutoUpdate = false; this.g.add(t); }
    const hx = M.W / 2, hn = M.H / 2, park = M.park, kicks = M.kicks, whales = M.whales, track = M.track, bag = M.bag, pond = M.pond; M.park = M.kicks = M.whales = M.track = M.bag = M.pond = null; for (let b = 0, q = 0; b < V; b++) for (let a = 0; a < V; a++, q++) H[q] = M.h(clamp(x0 + (a - 1) * st, -hx, hx), clamp(n0 - (b - 1) * st, -hn, hn)); M.park = park; M.kicks = kicks; M.whales = whales; M.track = track; M.bag = bag; M.pond = pond; // the park brings its own, finer snow
    const P = t.geometry.attributes.position, Q = t.geometry.attributes.normal, p = P.array, r = Q.array; let lo = 1e9, hi = -1e9;
    for (let b = 0, k = 0; b < W; b++) for (let a = 0; a < W; a++, k += 3) { const q = (b + 1) * V + a + 1, y = H[q], dx = (H[q + 1] - H[q - 1]) / (2 * st), dz = (H[q + V] - H[q - V]) / (2 * st), l = 1 / Math.hypot(dx, 1, dz); p[k] = clamp(x0 + a * st, -hx, hx); p[k + 1] = y; p[k + 2] = -clamp(n0 - b * st, -hn, hn); r[k] = -dx * l; r[k + 1] = l; r[k + 2] = -dz * l; if (y < lo) lo = y; if (y > hi) hi = y; }
    this.ring.forEach((v, k) => { const o = (W * W + k) * 3; for (let c = 0; c < 3; c++) { p[o + c] = p[v * 3 + c]; r[o + c] = r[v * 3 + c]; } p[o + 1] -= st * 3 + 2; }); P.needsUpdate = Q.needsUpdate = true;
    t.geometry.boundingSphere.center.set(x0 + size / 2, (lo + hi) / 2, -(n0 - size / 2)); t.geometry.boundingSphere.radius = Math.hypot(size * 0.72, (hi - lo) / 2 + st * 3); t.visible = true; t.userData = { key, L, off: this.rough(p, W) }; t.geometry.setDrawRange(...this.part[0]); this.live.set(key, t); return t;
  }
  // how far out the ground would be, at worst, with every second point left out, and with three in four
  rough(p, W) {
    const out = []; for (const e of [2, 4]) { const m = e / 2; let w = 0; for (let j = 0; j < W; j += m) for (let i = 0; i < W; i += m) { const u = i % e, v = j % e; if (!u && !v) continue; const y = p[(j * W + i) * 3 + 1]; let z; if (!v) z = (p[(j * W + i - m) * 3 + 1] + p[(j * W + i + m) * 3 + 1]) / 2; else if (!u) z = (p[((j - m) * W + i) * 3 + 1] + p[((j + m) * W + i) * 3 + 1]) / 2; else { const odd = ((i - m) / e + (j - m) / e) % 2; z = odd ? (p[((j + m) * W + i - m) * 3 + 1] + p[((j - m) * W + i + m) * 3 + 1]) / 2 : (p[((j - m) * W + i - m) * 3 + 1] + p[((j + m) * W + i + m) * 3 + 1]) / 2; } const d = Math.abs(y - z); if (d > w) w = d; } out.push(w); } out[1] += out[0]; return out;
  }
  // the snow exactly as it is drawn, flat facets and all, for anything that has to look as if it is lying on it
  surface(x, n, y) {
    const M = this.M; if (M.homesAt.get(((x + 8192) >> 6) * 4096 + ((n + 8192) >> 6))) return M.floor(x, n, y + 0.4); if ((M.park && M.park.add(x, n) > 0.001) || (M.kicks && M.kicks.add(x, n) > 0.001) || (M.whales && M.whales.add(x, n) > 0.001)) return M.h(x, n);
    const i = Math.floor(x / BASE), j = Math.ceil(n / BASE), t = this.live.get((i + 2000) * 1e4 + j + 2000); if (!t || !t.visible) return M.h(x, n);
    const st = BASE / N, a = (x - i * BASE) / st, b = (j * BASE - n) / st, I = Math.min(N - 1, a | 0), J = Math.min(N - 1, b | 0), u = a - I, v = b - J, p = t.geometry.attributes.position.array, k = (J * (N + 1) + I) * 3 + 1, A = p[k], B = p[k + 3], C = p[k + (N + 1) * 3], E = p[k + (N + 1) * 3 + 3];
    return (I + J) % 2 ? (u + v < 1 ? A + (B - A) * u + (C - A) * v : E + (C - E) * (1 - u) + (B - E) * (1 - v)) : v > u ? A + (E - C) * u + (C - A) * v : A + (B - A) * u + (E - B) * v;
  }
  // choose the tiles for this camera position. budget: milliseconds allowed for building new ones
  update(cx, cy, cn, budget = 4, detail = 1) {
    const want = [], need = [], M = this.M, hx = M.W / 2, hn = M.H / 2, live = this.live, keep = (this.keep ||= new Set()), out = (L, i, j) => { const S = BASE << L; return i * S >= hx || i * S + S <= -hx || j * S - S >= hn || j * S <= -hn; }, id = (L, i, j) => L * 1e8 + (i + 2000) * 1e4 + j + 2000; keep.clear();
    const kids = (i, j) => [[2 * i, 2 * j], [2 * i + 1, 2 * j], [2 * i, 2 * j - 1], [2 * i + 1, 2 * j - 1]];
    // The one rule here is that every bit of ground is covered in every frame. A square is drawn as itself, or as its four
    // quarters if they are all ready, or, if it is missing, as whatever finer pieces are left over from a moment ago.
    const finer = (L, i, j) => { if (out(L, i, j)) return true; const k = id(L, i, j); if (live.has(k)) { want.push(k); return true; } if (!L) return false; const at = want.length; for (const [a, b] of kids(i, j)) if (!finer(L - 1, a, b)) { want.length = at; return false; } return true; };
    const visit = (L, i, j) => { // tile covers x: i*size..+size, n: j*size-size..j*size. true when it is fully covered
      if (out(L, i, j)) return true; const size = BASE << L, x = i * size, n = j * size, dx = Math.max(0, x - cx, cx - x - size), dn = Math.max(0, n - size - cn, cn - n), d = Math.hypot(dx, dn), key = id(L, i, j), has = live.has(key);
      if (L > 0 && d < size * 0.85 * detail) {
        keep.add(key); const at = want.length; let ok = true; for (const [a, b] of kids(i, j)) ok = visit(L - 1, a, b) && ok; if (ok) { if (!has) need.push([1e6 + d, key, L, i, j]); return true; } // the big one underneath is always kept to hand, for when you have gone past
        want.length = at; if (has) { want.push(key); return true; } need.push([d + L * 30, key, L, i, j]); return false;
      }
      if (has) { want.push(key); return true; } need.push([d + L * 30, key, L, i, j]); return finer(L, i, j);
    };
    const S = BASE << (TOP - 1); for (let i = Math.floor(-hx / S); i <= Math.floor(hx / S); i++) for (let j = Math.ceil(-hn / S); j <= Math.ceil(hn / S) + 1; j++) if (!visit(TOP - 1, i, j)) { const k = id(TOP - 1, i, j); if (!live.has(k)) this.build(k, TOP - 1, i, j); want.push(k); } // nothing at all here yet: the coarsest one, straight away
    need.sort((a, b) => a[0] - b[0]); const t0 = performance.now(); let built = 0; for (const [, k, L, i, j] of need) { if (live.has(k)) continue; if (built && performance.now() - t0 > budget) break; this.build(k, L, i, j); live.get(k).visible = false; built++; }
    const show = (this.show ||= new Set()); show.clear(); for (const k of want) show.add(k); const full = live.size > 620; for (const [k, t] of live) { t.visible = show.has(k); if (t.visible) { // past two hundred metres its light comes from the maps, so only its outline counts: less than a dot of the screen is allowed
        const c = t.geometry.boundingSphere, half = (BASE << t.userData.L) / 2, d = Math.hypot(Math.max(0, Math.abs(c.center.x - cx) - half), Math.max(0, Math.abs(c.center.z + cn) - half)), o = t.userData.off, was = t.userData.e || 0, may = d * 0.0012, e = d < 192 ? 0 : o[1] < may * (was === 2 ? 1.15 : 1) ? 2 : o[0] < may * (was ? 1.15 : 1) ? 1 : 0; if (e !== was) { t.userData.e = e; t.geometry.setDrawRange(...this.part[e]); } }
      if (t.visible || keep.has(k)) { t.userData.age = 0; continue; } const a = (t.userData.age = (t.userData.age || 0) + 1); if (a > 300 || (full && a > 40)) { live.delete(k); this.pool.push(t); } }
    let left = 0; for (const n of need) if (n[0] < 1e6 && !live.has(n[1])) left++; return left;
  }

  // the rest of the Alps, from the same survey: Mont Blanc really is where it should be. see range.js
  skyline(scene) {
    const M = this.M, OUT = 960, hx = M.W / 2, hz = M.H / 2, X1 = hx + OUT, Z1 = hz + OUT, { P, T } = netOf(M), V = [], I = [], o = 40000; placeRange(this.U, M); for (let q = 0; q < P.length; q += 3) { const r = Math.hypot(P[q], P[q + 2]); V.push(P[q], P[q + 1] - smooth(0.92, 1.1, r / o) * 900 - (r * r) / 12.74e6, P[q + 2]); } // the world is round
    // our own mountain sits in a hole cut in it, and a band a kilometre wide joins the two
    const cut = (poly, a, v, more) => { const R = []; for (let q = 0; q < poly.length; q++) { const p = poly[q], n = poly[(q + 1) % poly.length], u = (p[a] - v) * more, w = (n[a] - v) * more; if (u >= 0) R.push(p); if (u * w < 0) { const t = u / (u - w); R.push([p[0] + (n[0] - p[0]) * t, p[1] + (n[1] - p[1]) * t, p[2] + (n[2] - p[2]) * t]); } } return R; };
    const bins = new Map(), C = 320, bin = (a, b, c) => { const x0 = Math.min(V[a * 3], V[b * 3], V[c * 3]), x1 = Math.max(V[a * 3], V[b * 3], V[c * 3]), z0 = Math.min(V[a * 3 + 2], V[b * 3 + 2], V[c * 3 + 2]), z1 = Math.max(V[a * 3 + 2], V[b * 3 + 2], V[c * 3 + 2]), m = 2400; if (x1 < -hx - m || x0 > hx + m || z1 < -hz - m || z0 > hz + m) return; for (let i = Math.floor(Math.max(x0, -hx - m) / C); i <= Math.floor(Math.min(x1, hx + m) / C); i++) for (let j = Math.floor(Math.max(z0, -hz - m) / C); j <= Math.floor(Math.min(z1, hz + m) / C); j++) { const k = i * 1000 + j, L = bins.get(k); if (L) L.push(a, b, c); else bins.set(k, [a, b, c]); } };
    for (let q = 0; q < T.length; q += 3) { const a = T[q], b = T[q + 1], c = T[q + 2]; bin(a, b, c); const x0 = Math.min(V[a * 3], V[b * 3], V[c * 3]), x1 = Math.max(V[a * 3], V[b * 3], V[c * 3]), z0 = Math.min(V[a * 3 + 2], V[b * 3 + 2], V[c * 3 + 2]), z1 = Math.max(V[a * 3 + 2], V[b * 3 + 2], V[c * 3 + 2]); if (x1 <= -X1 || x0 >= X1 || z1 <= -Z1 || z0 >= Z1) { I.push(a, b, c); continue; } if (x0 >= -X1 && x1 <= X1 && z0 >= -Z1 && z1 <= Z1) continue;
      const t = [a, b, c].map((e) => [V[e * 3], V[e * 3 + 1], V[e * 3 + 2]]), mid = cut(cut(t, 0, X1, -1), 0, -X1, 1); for (const p of [cut(t, 0, X1, 1), cut(t, 0, -X1, -1), mid.length ? cut(mid, 2, Z1, 1) : mid, mid.length ? cut(mid, 2, -Z1, -1) : mid]) { if (p.length < 3) continue; const v = V.length / 3; for (const e of p) V.push(...e); for (let e = 1; e < p.length - 1; e++) I.push(v, v + e, v + e + 1); } }
    const far = (x, z) => { const L = bins.get(Math.floor(x / C) * 1000 + Math.floor(z / C)); if (L) for (let q = 0; q < L.length; q += 3) { const a = L[q] * 3, b = L[q + 1] * 3, c = L[q + 2] * 3, ax = V[a], az = V[a + 2], ux = V[b] - ax, uz = V[b + 2] - az, vx = V[c] - ax, vz = V[c + 2] - az, d = ux * vz - uz * vx, s = ((x - ax) * vz - (z - az) * vx) / d, t = ((z - az) * ux - (x - ax) * uz) / d; if (s >= -1e-4 && t >= -1e-4 && s + t <= 1.0002) return V[a + 1] + s * (V[b + 1] - V[a + 1]) + t * (V[c + 1] - V[a + 1]); } return M.base(x, -z); };
    const edge = [], st = 64; for (let x = -hx; x < hx; x += st) edge.push([x, -hz]); for (let w = -hz; w < hz; w += st) edge.push([hx, w]); for (let x = hx; x > -hx; x -= st) edge.push([x, hz]); for (let w = hz; w > -hz; w -= st) edge.push([-hx, w]);
    const rows = [0, 40, 110, 220, 380, 600, OUT], K = edge.length, V0 = V.length / 3; for (const d of rows) for (const [x, w] of edge) { const X = (x * (hx + d)) / hx, Z = (w * (hz + d)) / hz, h = M.base(x, -w), k = smooth(0, 1, d / OUT); V.push(X, d ? h + (far(X, Z) - h) * k + (d === OUT ? 1.5 : 0) : h - 0.6, Z); }
    for (let r = 0; r < rows.length - 1; r++) for (let k = 0; k < K; k++) { const a = V0 + r * K + k, b = V0 + r * K + ((k + 1) % K), c = a + K, e = b + K; I.push(a, b, c, b, e, c); }
    this.outside = (x, n) => { const w = -n, d = Math.max(Math.abs(x) - hx, Math.abs(w) - hz); if (d <= 0) return M.base(x, n); if (d >= OUT) return far(x, w); const h = M.base((x * hx) / (hx + d), (n * hz) / (hz + d)); let r = 1; while (rows[r] < d) r++; const k = lerp(smooth(0, 1, rows[r - 1] / OUT), smooth(0, 1, rows[r] / OUT), (d - rows[r - 1]) / (rows[r] - rows[r - 1])); return h + (far(x, w) - h) * k; }; // how high the ground is past the edge of the map
    const all = new Float32Array(V), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(all, 3)); geo.setIndex(I); geo.computeVertexNormals(); { const N = geo.attributes.normal.array, B = new Int8Array((N.length / 3) * 4); for (let q = 0, e = 0; q < N.length; q += 3, e += 4) { B[e] = Math.round(N[q] * 127); B[e + 1] = Math.round(N[q + 1] * 127); B[e + 2] = Math.round(N[q + 2] * 127); } geo.setAttribute('normal', new THREE.BufferAttribute(B, 4, true)); }
    const n = M.far.n, g = M.far.g;
    const mat = G.dress(new THREE.MeshLambertMaterial({ color: '#ffffff' }), { key: 'far', // (tSurf: the same crags as close to, several times the size)
      // the same snow, rock and forest as the mountain you ski on, in the same light, so there is no telling where one stops
      fColor: `
        float d_ = distance(vW, cameraPosition), k1_ = 1. - smoothstep(9000., 24000., d_), k2_ = 1. - smoothstep(2200., 5200., d_); vec2 q2_ = vW.xz * .0101 + .37, q3_ = vW.xz * .043;
        vec4 a_ = texture2D(uNoise, vW.xz * .00042), b_ = texture2D(uNoise, vW.xz * .0021), c_ = vec4(.5), e_ = vec4(.5); if (k1_ > 0.) c_ = mix(c_, texture2D(uNoise, q2_), k1_); if (k2_ > 0.) e_ = mix(e_, texture2D(uNoise, q3_), k2_);
        // the real slopes, a dot every 38 m near by and every 90 m further off
        vec2 un_ = vec2(vW.x * uRange[0].x + uRange[0].y, vW.z * uRange[0].z + uRange[0].w), uf_ = vec2(vW.x * uRange[1].x + uRange[1].y, vW.z * uRange[1].z + uRange[1].w); vec2 in_ = smoothstep(vec2(.004), vec2(.05), vec2(un_.x, min(un_.y, 1. - un_.y))); vec4 rg_ = mix(texture(tRange, vec3(uf_, 1.)), texture(tRange, vec3(un_, 0.)), in_.x * in_.y);
        vec2 tip_ = rg_.rg * 2. - 1.00392; if (un_.x > 1.) tip_.x = -tip_.x; float flat_ = sqrt(max(.04, 1. - dot(tip_, tip_))); tip_ *= 1.5; tip_ /= max(1., length(tip_) * 1.06); vec3 w0_ = vec3(tip_.x, sqrt(max(.04, 1. - dot(tip_, tip_))), tip_.y); float steep_ = clamp((1. - w0_.y) * 4.5, .25, 1.4); vec2 bump_ = ((b_.gb - .5) * .16 + (c_.gb - .5) * .34 + (e_.gb - .5) * .3) * steep_; vec3 wn2_ = normalize(w0_ + vec3(-bump_.x, 0., -bump_.y));
        vec2 k_ = (abs(w0_.x) > abs(w0_.z) ? vW.zy : vW.xy) / 390. + b_.gb * .22; vec4 cr_ = mix(vec4(.5, .5, .5, .4), texture(tSurf, vec3(k_, 11.)), 1. - smoothstep(9000., 20000., d_)); float high_ = smoothstep(1500., 2300., vW.y + (a_.r - .5) * 500.);
        // bare rock where it is too steep for snow to lie, and along the crests the wind keeps clean
        float bare_ = flat_ - (rg_.b - .5) * .34 + (b_.r - .5) * .22 + (c_.r - .5) * .30 * k1_ + (e_.r - .5) * .14; float rock_ = smoothstep(.80, .70, bare_) * mix(.5, 1., high_); rock_ *= 1. - .85 * smoothstep(.42, .60, cr_.a * .75 + (c_.r - .5) * .45 + (flat_ - .60) * .9);
        vec3 snow_ = vec3(.925, .945, .985) * (.955 + .07 * b_.r + .03 * a_.r), stone_ = mix(vec3(.13, .12, .135), vec3(.44, .405, .39), clamp(cr_.b * .85 + b_.r * .3 - .12, 0., 1.)) * (.82 + .3 * smoothstep(.3, .7, fract(vW.y * .012 + b_.r * 1.7)));
        float wood_ = smoothstep(.40, .60, rg_.a + (c_.r - .5) * 1.5 * k1_ + (b_.b - .5) * .5 + (e_.g - .5) * .9 * k2_), crown_ = clamp(.5 + (c_.r - .5) * 1.5 + (e_.r - .5) * .9 + (b_.g - .5) * .5, 0., 1.);
        vec3 trees_ = mix(vec3(.005, .016, .021), vec3(.068, .108, .122), crown_ * crown_ * (.6 + .6 * high_)); /* real trees stand on the first kilometre and a half out there, so nearby only those are seen */ wood_ *= max(smoothstep(1150., 1500., max(abs(vW.x) - uEdge.x, abs(vW.z) - uEdge.y)), max(smoothstep(uWood.x, uWood.y, d_), .6 * smoothstep(450., 1100., d_)));
        // towns: a roof here and there by day, and after dark their lights
        vec4 fs_ = texture2D(tFar, ((vW.xz + uFarAt.x) / uFarAt.y + .5) / uFarAt.z); vec3 lights_ = vec3(0.); float roof_ = 0.; { float built_ = fs_.b * fs_.b * smoothstep(.90, .97, flat_) * (.12 + 1.5 * smoothstep(.40, .66, b_.r * .5 + texture2D(uNoise, vW.zx * .0061).g * .5)), stray_ = .012 * smoothstep(1750., 1300., vW.y) * smoothstep(.86, .95, flat_) * (1. - wood_); built_ *= smoothstep(1500., 2600., d_); stray_ *= smoothstep(1500., 2600., d_); if (built_ + stray_ > .004 && d_ < 26000.) {
          vec2 px_ = fwidth(vW.xz), g_ = vW.xz / 34., c0_ = floor(g_), f_ = fract(g_) - .5; float h_ = fract(sin(dot(mod(c0_, 971.), vec2(12.9898, 78.233))) * 43758.5453), h2_ = fract(h_ * 917.3), h3_ = fract(h_ * 5531.7), on_ = step(h_, min(.8, built_ * 1.1 + stray_)), big_ = clamp(max(px_.x, px_.y) / 34., 0., 1.);
          vec2 q_ = (f_ - (vec2(h2_, h3_) - .5) * .5) * 34.; roof_ = mix(on_ * step(max(abs(q_.x) / (6. + 6. * h2_), abs(q_.y) / (5. + 5. * h3_)), 1.), min(.8, built_ * 1.1 + stray_) * .3, smoothstep(.35, .9, big_));
          if (uNight > .01) { float r_ = max(5., length(px_) * .55), dot_ = on_ * smoothstep(r_, r_ * .3, length(q_)); lights_ = mix(vec3(1., .66, .32), vec3(.95, .93, .85), step(.72, h2_)) * mix(dot_ * (.4 + 1.5 * h3_ * h3_), min(.8, built_ * 1.1 + stray_) * .3, smoothstep(.45, 1., big_)) * uNight; lights_ += vec3(.16, .095, .045) * fs_.b * fs_.b * smoothstep(1500., 2600., d_) * uNight; /* and the glow of the streets on the snow */ } } }
        diffuseColor.rgb = mix(mix(snow_, stone_, rock_), trees_, wood_ * .92 * (1. - smoothstep(.05, .35, fs_.b))); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.16, .12, .10), vec3(.42, .40, .40), fract(vW.x * .0137 + vW.z * .0171)), roof_ * .75);`,
      fNormal: 'normal = normalize((viewMatrix * vec4(wn2_, 0.)).xyz);',
      fLight: `
        float shape_ = clamp((1. + (dot(wn2_.xz, vec2(.55, .62)) * .6 + (b_.r - .5) * .12) * (1. - rock_ * .5)) * mix(.55, 1.18, fs_.g) * mix(.45, 1.5, rg_.b), .3, 1.6);
        outgoingLight = reflectedLight.directDiffuse * smoothstep(.2, .8, fs_.r) * overcast_(vW.xz) * mix(1.5, 1.1, rock_) * mix(.72, 1.18, rg_.b) + mix(reflectedLight.indirectDiffuse, vec3(dot(reflectedLight.indirectDiffuse, vec3(.3, .5, .2))), .2) * 1.16 * shape_; outgoingLight = mix(outgoingLight, 1. - exp(-outgoingLight * 1.35), smoothstep(.45, 1.1, outgoingLight)); outgoingLight += lights_;`,
      // the air between: thicker the further off, and pooling in the valleys
      fAir: `vec3 rd_ = normalize(vW - cameraPosition), air_ = mix(mix(mix(uHor, uFog, .5), uMid, .3), uGlow, pow(max(dot(rd_, uSunDir), 0.), 5.) * .8); float thick_ = smoothstep(1800., 4500., d_) * (1. - exp(-d_ / 62000.)); thick_ = max(thick_, smoothstep(1100., 500., vW.y) * .2 * smoothstep(2500., 6000., d_)); gl_FragColor.rgb = mix(gl_FragColor.rgb, air_, thick_);`, fHead: 'uniform float uNight; uniform vec3 uHor, uMid; uniform vec2 uWood, uEdge; uniform mediump sampler2DArray tSurf, tRange; uniform vec4 uRange[2]; uniform sampler2D tFar; uniform vec3 uFarAt;', uniforms: { tFar: (this.uFar = { value: null }), uFarAt: { value: new THREE.Vector3(o, g, n) }, uWood: this.wood, uEdge: { value: new THREE.Vector2(this.M.W / 2, this.M.H / 2) } } });
    this.far = new THREE.Group(); scene.add(this.far); const parts = new Map(), W_ = ((n - 1) * g + 1) / 7; for (let i = 0; i < I.length; i += 3) { const k = Math.floor((all[I[i] * 3] + o) / W_) * 32 + Math.floor((all[I[i] * 3 + 2] + o) / W_); let c = parts.get(k); if (!c) parts.set(k, (c = [])); c.push(I[i], I[i + 1], I[i + 2]); }
    for (const c of parts.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', geo.attributes.position); g.setAttribute('normal', geo.attributes.normal); g.setIndex(c); const b = new THREE.Box3(), v = new THREE.Vector3(); for (const k of c) b.expandByPoint(v.fromArray(all, k * 3)); g.boundingBox = b; g.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); const m = new THREE.Mesh(g, mat); m.renderOrder = 0.35; m.matrixAutoUpdate = false; this.far.add(m); }
  }
}
