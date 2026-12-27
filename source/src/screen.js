/* screen.js: how the picture gets to the glass. The mountain is drawn to one side, at whatever sharpness the phone can manage at that moment, and then laid over the whole screen
   with its edges crisped up. Changing the sharpness is only a matter of using more or less of the same canvas, so it can happen on any frame and nobody sees it: there is never a pause
   while something is made afresh, and the snow, the shadows and the distance keep all their detail. */
import * as THREE from 'three'; import { flush } from './crowd.js';
const G = window.G, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export class Screen {
  constructor(r) {
    this.r = r; this.px = 1; this.out = 1; this.w = this.h = 1; this.off = false; G.view = this.view = { width: 1, height: 1 }; const gl = r.getContext();
    this.mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, k: { value: new THREE.Vector4(1, 1, 1, 1) }, s: { value: 0.5 } }, vertexShader: 'varying vec2 u; uniform vec4 k; void main() { u = (position.xy * .5 + .5) * k.xy; gl_Position = vec4(position.xy, 0., 1.); }',
      // sharpen, but only as far as the light and dark round each dot allow, so that nothing gets a halo
      fragmentShader: 'varying vec2 u; uniform sampler2D t; uniform vec4 k; uniform float s; void main() { vec2 m = k.xy - k.zw * .5, z = k.zw * .5; vec3 c = texture2D(t, clamp(u, z, m)).rgb, a = texture2D(t, clamp(u + vec2(0., k.w), z, m)).rgb, b = texture2D(t, clamp(u - vec2(0., k.w), z, m)).rgb, d = texture2D(t, clamp(u + vec2(k.z, 0.), z, m)).rgb, e = texture2D(t, clamp(u - vec2(k.z, 0.), z, m)).rgb; vec3 lo = min(c, min(min(a, b), min(d, e))), hi = max(c, max(max(a, b), max(d, e))); float g = dot(sqrt(clamp(min(lo, 1. - hi) / max(hi, .004), 0., 1.)), vec3(.25, .6, .15)) * -s; gl_FragColor = vec4(clamp((c + (a + b + d + e) * g) / (1. + 4. * g), 0., 1.), 1.); }' });
    // drawn with one look at each dot, the edges of things come out as stairs. this finds them in the finished picture and runs along them, which costs a phone far less than looking at every dot several times over
    this.soft = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: this.mat.uniforms, vertexShader: this.mat.vertexShader,
      fragmentShader: `varying vec2 u; uniform sampler2D t; uniform vec4 k; uniform float s; vec2 m, z; vec3 at(vec2 o) { return texture2D(t, clamp(u + o * k.zw, z, m)).rgb; }
      const vec3 L = vec3(.299, .587, .114); float lum(vec2 o) { return dot(at(o), L); }
      void main() { m = k.xy - k.zw * .5; z = k.zw * .5; vec3 c = at(vec2(0.)), a = at(vec2(0., 1.)), b = at(vec2(0., -1.)), d = at(vec2(1., 0.)), e = at(vec2(-1., 0.)); float lc = dot(c, L), la = dot(a, L), lb = dot(b, L), ld = dot(d, L), le = dot(e, L), lo = min(lc, min(min(la, lb), min(ld, le))), hi = max(lc, max(max(la, lb), max(ld, le))), r = hi - lo, edge = 0.;
        vec3 q = c; if (r > max(.03, hi * .1)) { edge = 1.; float nw = lum(vec2(-1., 1.)), ne = lum(vec2(1., 1.)), sw = lum(vec2(-1., -1.)), se = lum(vec2(1., -1.));
          // which way does the edge run, and on which side of this dot is it?
          bool flat_ = abs(nw + sw - 2. * le) + 2. * abs(la + lb - 2. * lc) + abs(ne + se - 2. * ld) >= abs(nw + ne - 2. * la) + 2. * abs(le + ld - 2. * lc) + abs(sw + se - 2. * lb); float up = flat_ ? la : ld, dn = flat_ ? lb : le, gu = abs(up - lc), gd = abs(dn - lc), side = gu >= gd ? 1. : -1., mid = .5 * (lc + (gu >= gd ? up : dn)), g = max(gu, gd) * .25; vec2 across = flat_ ? vec2(0., side) : vec2(side, 0.), along = flat_ ? vec2(1., 0.) : vec2(0., 1.), o = across * .5;
          // walk along it both ways until it ends
          float p1 = 1., p2 = 1., e1 = lum(o - along) - mid, e2 = lum(o + along) - mid; bool d1 = abs(e1) >= g, d2 = abs(e2) >= g; float st[6]; st[0] = 1.5; st[1] = 2.; st[2] = 2.; st[3] = 2.; st[4] = 4.; st[5] = 8.;
          for (int i = 0; i < 6; i++) { if (d1 && d2) break; if (!d1) { p1 += st[i]; e1 = lum(o - along * p1) - mid; d1 = abs(e1) >= g; } if (!d2) { p2 += st[i]; e2 = lum(o + along * p2) - mid; d2 = abs(e2) >= g; } }
          float near_ = min(p1, p2); bool good = (p1 < p2 ? e1 : e2) < 0. != lc - mid < 0.; float slide = good ? .5 - near_ / (p1 + p2) : 0.;
          // and a dot on its own is only a fleck
          float s1 = clamp(abs((2. * (la + lb + ld + le) + nw + ne + sw + se) / 12. - lc) / r, 0., 1.), s2 = (3. - 2. * s1) * s1 * s1; q = at(across * max(slide, s2 * s2 * .5)); }
        vec3 l3 = min(c, min(min(a, b), min(d, e))), h3 = max(c, max(max(a, b), max(d, e))); float g3 = dot(sqrt(clamp(min(l3, 1. - h3) / max(h3, .004), 0., 1.)), vec3(.25, .6, .15)) * -s * (1. - .75 * edge); gl_FragColor = vec4(clamp((q + (a + b + d + e) * g3) / (1. + 4. * g3), 0., 1.), 1.); }` });
    try { this.plain = matchMedia('(pointer: coarse)').matches && (window.devicePixelRatio || 1) >= 2; } catch (e) { this.plain = false; } /* a phone or a tablet, where the dots are tiny */
    this.quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), this.mat); this.quad.frustumCulled = false; this.stage = new THREE.Scene(); this.stage.matrixWorldAutoUpdate = false; this.stage.add(this.quad); this.eye = new THREE.Camera();
    // nothing but the finished colours is wanted afterwards. saying so saves a phone from writing out four depths for every dot, sixty times a second
    if (gl.blitFramebuffer && gl.invalidateFramebuffer) { const blit = gl.blitFramebuffer.bind(gl); gl.blitFramebuffer = (...a) => { const mine = this.busy; if (mine) gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]); blit(...a); if (mine) gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0]); }; }
  }
  // w, h: the size of the page. out: how many dots to a point the finished picture has
  size(w, h, out) {
    const r = this.r; this.out = out; this.w = w; this.h = h; r.setPixelRatio(out); r.setSize(w, h, false); this.at(this.px, true);
  }
  // the canvas to one side. an iPhone carries the whole of it in and out of memory however little of it is used, so it is made to measure; where the dots are small, two looks at each dot's edges do as well as four
  make(cap) {
    if (this.w < 2) return; const r = this.r, W = Math.max(1, Math.floor(this.w * cap)), H = Math.max(1, Math.floor(this.h * cap)), looks = this.looks !== undefined ? this.looks : this.plain ? 0 : cap > 1.7 ? 2 : 4; this.cap = cap; if (!this.rt || this.W !== W || this.H !== H || this.has !== looks) { if (this.rt) this.rt.dispose(); this.W = W; this.H = H; this.has = looks; this.made = (this.made || 0) + 1; const t = (this.rt = new THREE.WebGLRenderTarget(W, H, { samples: looks, depthBuffer: true, stencilBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.SRGBColorSpace, resolveDepthBuffer: false, resolveStencilBuffer: false })); t.texture.internalFormat = 'RGBA8'; t.isXRRenderTarget = true; /* three.js then treats it as it would the screen itself */ this.mat.uniforms.t.value = t.texture; r.initRenderTarget(t); /* made whole now, before only a part of it is used */ }
  }
  at(px, fresh) { this.px = clamp(px, 0.5, this.out); if (fresh || !this.rt || this.px > this.cap + 0.001 || this.px < this.cap * 0.8) this.make(Math.min(this.out, this.px * (this.px < (this.cap || 0) ? 1.04 : 1.1))); const k = Math.min(1, this.px / this.cap), v = this.view; v.width = Math.max(1, Math.round(this.W * k)); v.height = Math.max(1, Math.round(this.H * k)); }
  draw(scene, camera) {
    const { r, rt, view, W, H } = this; if (this.off || !rt) { this.view.width = r.domElement.width; this.view.height = r.domElement.height; scene.updateMatrixWorld(); flush(r, camera); return r.render(scene, camera); }
    if (scene.matrixWorldAutoUpdate) { scene.updateMatrixWorld(); scene.matrixWorldAutoUpdate = false; this.auto = true; } flush(r, camera); // everybody's joints go over before the drawing starts, never during it
    rt.width = view.width; rt.height = view.height; rt.viewport.set(0, 0, view.width, view.height); rt.scissor.set(0, 0, view.width, view.height); this.busy = true; try { r.setRenderTarget(rt); r.render(scene, camera); } finally { this.busy = false; if (this.auto) { scene.matrixWorldAutoUpdate = true; this.auto = false; } rt.width = W; rt.height = H; r.setRenderTarget(null); }
    this.quad.material = this.has ? this.mat : this.soft; const U = this.mat.uniforms, a = r.autoClear, sh = r.shadowMap.enabled; U.k.value.set(view.width / W, view.height / H, 1 / W, 1 / H); U.s.value = 0.09 + 0.09 * clamp((this.out - this.px) / 0.9, 0, 1); r.autoClear = false; r.shadowMap.enabled = false; r.render(this.stage, this.eye); r.autoClear = a; r.shadowMap.enabled = sh;
  }
}
// what the clock said between one picture and the next, tidied up. a screen shows pictures at an even beat, but a browser rounds the time it gives, and passing that on makes everything you ski past shiver
export class Beat {
  constructor() { this.P = 1 / 60; this.L = []; this.log = new Float32Array(1800); this.own = new Float32Array(1800); this.n = 0; }
  step(raw) { const L = this.L; if (raw < 0.12) { L.push(raw); if (L.length > 45) { const s = L.slice().sort((a, b) => a - b), m = s[s.length >> 2]; L.length = 0; const best = [1 / 120, 1 / 90, 1 / 60, 1 / 30].find((p) => Math.abs(m - p) < p * 0.12); if (best) this.P = best; } } const P = this.P, k = Math.max(1, Math.round(raw / P)); return k < 5 && Math.abs(raw - k * P) < P * 0.3 ? k * P : raw; }
  note(raw, own) { const i = this.n++ % this.log.length; this.log[i] = raw * 1000; this.own[i] = own; }
  // how it has been running: the last half minute or so
  report() { const n = Math.min(this.n, this.log.length); if (n < 60) return null; const a = Array.from(this.log.subarray(0, n)), b = Array.from(this.own.subarray(0, n)), P = this.P * 1000, S = (x) => x.slice().sort((p, q) => p - q), sa = S(a), sb = S(b), late = a.filter((v) => v > P * 1.45).length, ours = a.filter((v, i) => v > P * 1.45 && b[i] > P * 0.8).length; return { n, P, mean: a.reduce((p, q) => p + q, 0) / n, late: late / n, ours, bad: a.filter((v) => v > 50).length, most: sa[n - 1], own: sb[n >> 1], own95: sb[Math.floor(n * 0.95)], ownMost: sb[n - 1] }; }
}
// keeps the phone on the beat. a frame that comes late, and not because of our own sums, means there was too much to draw: ease off at once. creep back up only while there is nothing late at all
export class Pace {
  constructor(screen) { this.s = screen; this.lo = 1; this.hi = 2; this.reset(); }
  reset() { this.t = this.late = this.n = 0; this.calm = 0; this.top = 9; this.hold = 0; this.wait = 25; this.stuck = 0; this.from = null; this.blunt = 0; this.often = 0; }
  range(lo, hi, from) { this.lo = Math.min(lo, hi); this.hi = hi; this.s.at(clamp(from || this.s.px, this.lo, hi)); }
  // true when it has moved
  frame(raw, own, P) {
    if (raw > 0.25) { this.t = this.late = this.n = 0; return false; } this.n++; this.t += raw; this.hold -= raw; if (raw > P * 1.45 && own < P * 700) this.late++; if (this.t < 0.5) return false; const bad = this.late, n = this.n, s = this.s, was = s.px; this.t = this.late = this.n = 0;
    if (this.blunt > 0) this.blunt -= 0.5; const poor = bad >= 3 && bad > n * 0.08, often = (this.often += (bad / n - this.often) * 0.14), twice = (poor && this.poor && often > 0.055) || bad > n * 0.3; this.poor = poor; if (poor && !twice) { this.calm = Math.min(this.calm, 2); return false; } /* one rough half second is only something loading. two running are a phone that cannot keep up */ if (twice) { this.calm = 0; if (this.blunt > 0) { this.stuck++; return false; }
      // fewer dots and no better for it? then dots are not what is holding this phone up, and blurring the picture would be for nothing: put it back, and let something else give
      const F = this.from, f = bad / n; if (!F || was > F.px * 1.05) this.from = { px: was, f, n: 0 }; else if (was < F.px * 0.66 || was <= this.lo + 0.01) { if (f > F.f * 0.6 && f > 0.12) { if (++F.n >= 2) { this.blunt = 45; this.stuck += 4; this.from = null; this.top = 9; s.at(F.px * 0.94); return true; } return false; } F.n = 0; }
      if (was <= this.lo + 0.01) { this.stuck++; return false; } this.top = was * 0.97; this.hold = this.wait; this.wait = Math.min(240, this.wait * 1.6); s.at(Math.max(this.lo, was * (bad > n * 0.35 ? 0.8 : bad > n * 0.15 ? 0.88 : 0.94))); return true; }
    this.stuck = Math.max(0, this.stuck - 0.25); if (bad > 2 || often > 0.045) { this.calm = Math.max(0, this.calm - 1); return false; } /* the odd late one happens to everybody, and is no reason to stay blurred */ if (this.hold <= 0) this.top = 9; if (++this.calm < 6) return false; const up = Math.min(this.hi, this.top, was * 1.025); if (up > was + 0.003) { this.calm = 4; s.at(up); return true; } return false;
  }
}
