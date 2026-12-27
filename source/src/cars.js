/* cars.js: cars, vans and machines. Each shape was made once (site/source/cars) and packed with how sheltered every point of it is and what it is made of: paint, glass,
   rubber, metal, lamps, or the snow on top. There are three of each, the plainer ones for further away, and all the cars of one kind are drawn together. */
import * as THREE from 'three'; import { unpack } from './mountain.js'; import CARS from './cars.gz.b64';
const G = window.G, NEAR = 24, MID = 85, FAR = 330, ROOM = 40, KINDS = ['suv', 'hatch', 'wagon', 'van', 'basher', 'skidoo'], MANY = { basher: 5, skidoo: 8 }, SPREAD = { suv: [5.3, 1, 2.75], wagon: [5.5, 1, 2.75], van: [5.9, 1, 2.9], hatch: [4.4, 1, 2.6], basher: [4.8, 1, 6.6], skidoo: [1.3, 1, 3.2] }, dum = new THREE.Matrix4();
export const PAINTS = ['#a3141c', '#1b3f6b', '#4a5058', '#9aa0a8', '#eceff2', '#23262b', '#2f5b41', '#b9b09a', '#d2621c', '#2468a8', '#e4e7ea', '#6b7078', '#7d1f2a'].map((c) => new THREE.Color(c));
let shapes = null;
export async function garage() {
  const buf = await unpack(CARS), hl = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), at = 4 + hl; shapes = {};
  for (const k in H) shapes[k] = H[k].map(([n, m, p, q, c, ix]) => { const g = new THREE.BufferGeometry(), N = new THREE.InterleavedBuffer(new Int8Array(buf, at + q, n * 4), 4); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(new Int16Array(buf, at + p, n * 3), (v) => v / 4000), 3)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(N, 3, 0, true)); g.setAttribute('make', new THREE.InterleavedBufferAttribute(N, 1, 3, false)); g.setAttribute('hue', new THREE.BufferAttribute(new Uint8Array(buf, at + c, n * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, at + ix, m), 1)); g.computeBoundingSphere(); return g; });
  return shapes;
}
export const shape = (k, less = 0) => shapes[k][less];
// the same, for drawing many at once: each may have its own colour, and here none does
export const tinted = (g, n) => { const o = g.clone(); o.setAttribute('tint', new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(1), 4)); return o; };
/* paint, glass and the rest. the paint has a hard clear coat with the mountains and the sky in it; everything low down has been driven through salt and slush. make: see mesh.py */
export const gloss = (opt = {}) => G.dress(new THREE.MeshLambertMaterial({ color: '#ffffff' }), { key: 'gloss' + (opt.key || ''), uniforms: opt.uniforms,
  vHead: 'attribute float make; attribute vec4 hue; varying vec4 vHue; varying vec3 vR; varying float vMake;\n#ifdef USE_INSTANCING\nattribute vec4 tint;\n#endif\n' + (opt.vHead || ''),
  vBegin: `vHue = vec4(hue.rgb * hue.rgb, hue.a); vMake = make; vR = position;
    #ifdef USE_INSTANCING
      if (make < .5) vHue.rgb *= tint.rgb; if (make > 5.5 && make < 6.5 && tint.w < .5) transformed = vec3(0., .5, 0.); // this one has been cleared of snow
    #endif\n` + (opt.vBegin || ''),
  fHead: `varying vec4 vHue; varying vec3 vR; varying float vMake; uniform vec3 uTop, uHor; float muck_ = 0., mk_ = 0.; vec3 wn_;
    vec3 round_(vec3 r) { float h = r.y + (texture2D(uNoise, vec2(atan(r.x, r.z) * .32, .3)).r - .5) * .28; vec3 sky = mix(uHor, uTop, clamp(r.y * 1.5 + .1, 0., 1.)); sky *= sky; vec3 lie = uAir * 1.15 + uSunCol * .55 * sunOn_ * sh_; return mix(mix(lie, lie * vec3(.30, .34, .42), smoothstep(-.10, -.02, h)), sky, smoothstep(.05, .09, h)); }\n` + (opt.fHead || ''),
  fColor: `mk_ = floor(vMake + .5); wn_ = normalize(vWN); vec4 nz_ = texture2D(uNoise, vR.xz * .31 + vR.y * .23), n2_ = texture2D(uNoise, vec2(vR.x * 1.7, vR.y * .5) + vR.z * .4); bool snow_ = mk_ > 5.5 && mk_ < 6.5; vec3 c_ = vHue.rgb;
    if (!snow_) { muck_ = clamp(smoothstep(.72, .16, vR.y + (nz_.r - .5) * .5) * (.42 + .5 * n2_.g) + smoothstep(.62, .75, n2_.r) * .10, 0., 1.) * MUCK; if (mk_ > .5 && mk_ < 1.5) muck_ *= .5; c_ = mix(c_, vec3(.36, .355, .35), muck_ * .66);
      float fr_ = smoothstep(.35, .97, wn_.y) * smoothstep(.30, .85, nz_.g * .45 + texture2D(uNoise, vR.xz * 2.3 + vR.y).b * .55 + .10) * .62 * FROST; /* a dusting, thickest where it is flattest */ c_ = mix(c_, vec3(.80, .84, .90), fr_); muck_ = max(muck_, fr_); } else c_ *= .94 + .08 * nz_.b;
    diffuseColor.rgb = c_ * mix(1., vHue.a, snow_ ? .3 : .82);`.replace('MUCK', opt.muck === undefined ? '1.' : opt.muck.toFixed(2)).replace('FROST', opt.frost === undefined ? '1.' : opt.frost.toFixed(2)) + (opt.fColor || ''),
  fLight: `{ vec3 v_ = normalize(cameraPosition - vW), r_ = reflect(-v_, wn_), hv_ = normalize(v_ + uSunDir); float nv_ = max(dot(wn_, v_), 0.), f_ = pow(1. - nv_, 5.), nh_ = max(dot(wn_, hv_), 0.), cl_ = 1. - muck_, sun_ = sunOn_ * sh_, oc_ = .25 + .75 * vHue.a;
    if (mk_ < .5) outgoingLight += round_(r_) * (.085 + .75 * f_) * oc_ * cl_ + uSunCol * sun_ * cl_ * (pow(nh_, 700.) * 7. + pow(nh_, 40.) * .16);
    else if (mk_ < 1.5) outgoingLight = outgoingLight * .55 + round_(r_) * (.13 + .8 * f_) * cl_ + uSunCol * sun_ * cl_ * pow(nh_, 900.) * 9.;
    else if (mk_ < 2.5) outgoingLight += round_(r_) * (.012 + .10 * f_) * oc_;
    else if (mk_ < 3.5) outgoingLight = outgoingLight * .42 + round_(r_) * c_ * 1.05 * oc_ * cl_ + uSunCol * sun_ * cl_ * c_ * pow(nh_, 90.) * 2.2;
    else if (mk_ < 5.5 || (mk_ > 7.5 && mk_ < 8.5)) { /* a lamp: ribs behind a clear cover */ float rib_ = .55 + .45 * sin(vR.z * 260.) * sin(vR.y * 260.); outgoingLight = outgoingLight * (.45 + .5 * rib_) + round_(r_) * (.08 + .8 * f_) * cl_ + uSunCol * sun_ * pow(nh_, 700.) * 6. + c_ * uDark * (mk_ < 4.5 ? LAMP0 : LAMP1); } }`.replace('LAMP0', (opt.lamps || 0).toFixed(2)).replace('LAMP1', ((opt.lamps || 0) * 1.6).toFixed(2)).replace('uDark', opt.lamps ? 'smoothstep(.45, .1, uAir.g)' : '0.') + (opt.fLight || '') });
export class Cars {
  constructor(game) {
    this.g = game; this.M = game.M; this.lots = new Map(); this.all = []; this.dirty = true; this.x = this.n = 1e9; this.mat = gloss(); this.sets = {};
    for (const k of KINDS) this.sets[k] = [0, 1, 2].map((i) => { const g = shape(k, i).clone(), t = new THREE.InstancedBufferAttribute(new Float32Array((MANY[k] || ROOM) * 4), 4); t.setUsage(THREE.DynamicDrawUsage); g.setAttribute('tint', t); const m = new THREE.InstancedMesh(g, this.mat, MANY[k] || ROOM); m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = i < 2; m.receiveShadow = true; m.matrixAutoUpdate = false; game.scene.add(m); return m; });
    // the dark under a car, which is what makes it stand on the ground
    const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'), im = q.createImageData(64, 64); for (let i = 0; i < 4096; i++) { const x = Math.abs((i % 64) - 31.5) / 31.5, y = Math.abs((i >> 6) - 31.5) / 31.5, f = (v) => { const t = Math.min(1, Math.max(0, (1 - v) / 0.42)); return t * t * (3 - 2 * t); }; im.data[i * 4 + 3] = 255 * f(x) * f(y); } q.putImageData(im, 0, 0);
    const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); this.under = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: '#0b1220', transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, fog: false }), ROOM * 2); this.under.count = 0; this.under.frustumCulled = false; this.under.renderOrder = 0.4; this.under.matrixAutoUpdate = false; game.scene.add(this.under);
  }
  // can one stand here, and how does it sit on the snow? x, n: its middle. yaw: which way its nose points
  sit(x, n, yaw, kind = 'suv') {
    const M = this.M, s = Math.sin(yaw), c = Math.cos(yaw), l = { van: 1.55, basher: 2.2, skidoo: 1.1 }[kind] || 1.3, w = { basher: 1.4, skidoo: 0.4 }[kind] || 0.76, h = (a, b) => M.h(x + s * a + c * b, n + c * a - s * b), a = h(l, w), b = h(l, -w), d = h(-l, w), e = h(-l, -w), up = (a + b - d - e) / (4 * l), side = (a + d - b - e) / (4 * w); if (Math.abs(up) > 0.17 || Math.abs(side) > 0.13 || Math.abs(a + e - b - d) > 0.16) return null;
    const X = new THREE.Vector3(s, up, -c).normalize(), Z = new THREE.Vector3(c, side, s), Y = new THREE.Vector3().crossVectors(Z, X).normalize(); if (Y.y < 0) Y.negate(); Z.crossVectors(X, Y); return (MANY[kind] ? new THREE.Matrix4().makeBasis(Z, Y, X.negate()) : new THREE.Matrix4().makeBasis(X, Y, Z)).setPosition(x, (a + b + d + e) / 4 - 0.045, -n);
  }
  put(k, L) { if (L.length) { this.lots.set(k, L); this.dirty = true; } }
  drop(k) { if (this.lots.delete(k)) this.dirty = true; }
  update(x, n) {
    if (!this.dirty && Math.hypot(x - this.x, n - this.n) < 3) return; this.x = x; this.n = n; this.dirty = false; const S = this.sets; for (const k of KINDS) for (const m of S[k]) m.count = 0; let u = 0;
    const L = []; for (const a of this.lots.values()) for (const c of a) { c.d = Math.hypot(c.x - x, c.n - n); if (c.d < FAR) L.push(c); } L.sort((a, b) => a.d - b.d);
    for (const c of L) { const m = S[c.kind][c.d < NEAR ? 0 : c.d < MID ? 1 : 2]; if (m.count >= (MANY[c.kind] || ROOM)) continue; const i = m.count++; m.setMatrixAt(i, c.m); const t = m.geometry.attributes.tint; t.setXYZW(i, c.tint.r, c.tint.g, c.tint.b, c.snow ? 1 : 0); if (c.d < 130 && u < ROOM * 2) this.under.setMatrixAt(u++, dum.makeScale(...(SPREAD[c.kind] || SPREAD.suv)).premultiply(c.m).setPosition(c.m.elements[12], c.m.elements[13] + 0.075, c.m.elements[14])); }
    this.under.count = u; this.under.visible = u > 0; if (u) this.under.instanceMatrix.needsUpdate = true; for (const k of KINDS) for (const m of S[k]) { m.visible = m.count > 0; if (m.count) { G.sent(m); const t = m.geometry.attributes.tint; t.clearUpdateRanges(); t.addUpdateRange(0, m.count * 4); t.needsUpdate = true; } }
  }
}
