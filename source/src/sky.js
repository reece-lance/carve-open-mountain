/* sky.js: the sun where it really is over Les Arcs at the end of December, the light it gives, and the weather. */
import * as THREE from 'three';
const G = window.G, { lerp, smooth, clamp } = G;
const { LOOKS, RAW, C, NUMS, COLS, LIGHTS } = G.Look, U = G.U;
// longer views than the first game, and a sunrise to match the sunset
Object.assign(LOOKS.day, { top: '#2660ad', mid: '#6ba6de', hor: '#d9e9f4', fogD: 0.000038, sunI: 3.1, skyI: 1.25, cloud: 0.3, spec: 0.3, sea: 0 }); Object.assign(LOOKS.sunset, { fogD: 0.00008, sea: 0, cloud: 0.45 }); Object.assign(LOOKS.dawn, { fogD: 0.00008, sea: 0 }); Object.assign(LOOKS.night, { fogD: 0.0002, sea: 0, flood: 0, sunI: 1.1, skyI: 1.05, snow: 0 }); Object.assign(LOOKS.storm, { fogD: 0.0024 });
// the light at either end of the day: blue in the shade and warm in the sun, as it is, and not violet all over
Object.assign(LOOKS.sunset, { top: '#2a4288', mid: '#a0739b', hor: '#ffb07c', fog: '#d0a29c', sky: '#7088c6', ground: '#a29bb2', sun: '#ffb287' }); Object.assign(LOOKS.dawn, { top: '#3866b4', mid: '#b0a3cd', hor: '#ffd3b2', fog: '#cdc4cd', sky: '#86a5e0', ground: '#aeb0ca', sun: '#ffc8a8' });
LOOKS.day.snow = LOOKS.sunset.snow = LOOKS.dawn.snow = 0; LOOKS.grey = { ...LOOKS.storm, fogD: 0.0005, snow: 0.12, skyI: 1.9, sunI: 1.15, cloud: 0.95 };
const P = {}; for (const n in LOOKS) { const o = (P[n] = {}); for (const k of COLS) o[k] = RAW(LOOKS[n][k]); for (const k of LIGHTS) o[k] = C(LOOKS[n][k]); for (const k of NUMS) o[k] = LOOKS[n][k]; }
const LAT = (45.5755 * Math.PI) / 180, DEC = (-23.3 * Math.PI) / 180;

export class Sky {
  // the shadow picture. its depth is what gets read, by hardware that can compare and blend; the colours are never looked at, so they are kept as small as they can be
  shades(n) { const L = this.sun.shadow; if (L.map) { if (L.map.width === n) return; L.map.depthTexture.dispose(); L.map.dispose(); } const d = new THREE.DepthTexture(n, n, THREE.UnsignedShortType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; L.mapSize.set(n, n); L.map = new THREE.WebGLRenderTarget(n, n, { format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: d, generateMipmaps: false }); L.camera.updateProjectionMatrix(); U.tShade = U.tShade || { value: null }; U.tShade.value = d; }
  constructor(scene, renderer) {
    this.r = renderer; U.uNoise.value = G.Look.noiseTexture(); this.dome = G.Look.makeSky(); scene.add(this.dome);
    this.sun = new THREE.DirectionalLight('#fff', 2); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); const c = this.sun.shadow.camera; c.near = 10; c.far = 460; this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.05; this.size = 0; this.shades(2048);
    this.hemi = new THREE.HemisphereLight('#fff', '#fff', 1); scene.add(this.sun, this.sun.target, this.hemi);
    this.hour = 10.2; this.rate = 24 / (40 * 60); /* a day lasts forty minutes */ this.wet = 0; this.want = 0; this.next = 240; this.dir = new THREE.Vector3(); this.mix = {}; for (const k of [...COLS, ...LIGHTS]) this.mix[k] = new THREE.Color();
    this.flakes(scene); this.f = new THREE.Vector3(); this.place();
  }
  place() { // true solar time, near enough
    const a = ((this.hour - 12.55) / 12) * Math.PI, el = Math.asin(Math.sin(LAT) * Math.sin(DEC) + Math.cos(LAT) * Math.cos(DEC) * Math.cos(a)), az = Math.atan2(Math.sin(a), Math.cos(a) * Math.sin(LAT) - Math.tan(DEC) * Math.cos(LAT)); // measured from south towards west
    this.el = (el * 180) / Math.PI; this.az = az; const day = this.el > -5; // after dark the moon takes over, high in the south
    if (day) { const e = Math.max(el, 0.02); this.dir.set(-Math.sin(az) * Math.cos(e), Math.sin(e), Math.cos(az) * Math.cos(e)); } else this.dir.set(-0.35, 0.72, 0.6).normalize(); this.moon = !day;
  }
  light() {
    const e = this.el, am = this.hour < 12, low = am ? P.dawn : P.sunset, m = this.mix, W = P.storm, Y = P.grey, w = this.wet, a = smooth(-7, -1, e), b = smooth(5, 15, e), c = smooth(0.05, 0.5, w), d = smooth(0.55, 1, w), dark = 1 - smooth(-6, 4, e) * 0.86 - 0.14 * smooth(4, 14, e);
    const three = (k, f) => f(f(P.night[k], low[k], a), P.day[k], b); const col = (k) => { m[k].copy(P.night[k]).lerp(low[k], a).lerp(P.day[k], b); const g = Y[k].clone().lerp(W[k], d); g.multiplyScalar(1 - dark * 0.82).lerp(P.night[k], dark * 0.5); /* a snowy night is still a blue one */ return m[k].lerp(g, c); }, num = (k) => lerp(three(k, lerp), lerp(Y[k], W[k], d) * (/I$/.test(k) ? 1 - dark * 0.7 : 1), c);
    U.uTop.value.copy(col('top')); U.uMid.value.copy(col('mid')); U.uHor.value.copy(col('hor')); U.uFog.value.copy(col('fog')); U.uGlow.value.copy(col('glow')); this.sun.color.copy(col('sun')); this.hemi.color.copy(col('sky')); this.hemi.groundColor.copy(col('ground'));
    const fade = this.moon ? smooth(-5, -8, e) * 0.9 : smooth(-1.5, 3, e); this.sun.intensity = num('sunI') * fade; this.hemi.intensity = num('skyI'); { /* eyes get used to the shade: it is brighter and less blue once you are in it */ const k = (this.eye || 0) * smooth(0, 8, e) * (1 - smooth(0.2, 0.6, w)); if (k > 0) { for (const h of [this.hemi.color, this.hemi.groundColor]) { const l = h.r * 0.3 + h.g * 0.55 + h.b * 0.15; h.r = lerp(h.r, l * 1.02, 0.52 * k); h.g = lerp(h.g, l * 1.01, 0.52 * k); h.b = lerp(h.b, l, 0.52 * k); } this.hemi.intensity *= 1 + 1.12 * k; this.sun.intensity *= 1 - 0.22 * k; } } U.uSunCol.value.copy(this.sun.color).multiplyScalar(this.sun.intensity / 3); U.uAir.value.copy(this.hemi.groundColor).lerp(this.hemi.color, 0.55).multiplyScalar(this.hemi.intensity / Math.PI); U.uNight.value = 1 - smooth(-8, 0, e);
    U.uFogD.value = num('fogD'); U.uHaze.value = lerp(0.86, 1, smooth(0.4, 0.9, w)); U.uCloud.value = num('cloud'); U.uStars.value = lerp(P.night.stars * (1 - smooth(-8, 0, e)), 0, c); U.uSea.value = 0; U.uSnow.value = num('snow'); U.uFlood.value = 0; U.uSpec.value = num('spec'); U.uDisc.value = num('disc'); U.uSunDir.value.copy(this.dir); { /* on a fine day a few clouds trail their shadows over the slopes; on a grey one there are none to see */ const D = U.uDrift.value; D.z = lerp(0.74, 0.4, dark) * (1 - smooth(0.3, 0.6, w)); D.w = 1 - lerp(0.17, 0.42, smooth(0, 0.35, w)) - 0.06; } this.snowing = num('snow'); this.dark = 1 - smooth(-4, 5, e);
  }
  flakes(scene) {
    const N = 5200, p = new Float32Array(N * 3), r = G.rng(5); for (let i = 0; i < N * 3; i++) p[i] = r(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.fall = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { ...U, uPx: { value: 1 }, uCam: { value: new THREE.Vector3() } }, transparent: true, depthWrite: false,
      vertexShader: G.LIT + `uniform vec3 uCam, uWind, uFog; uniform float uTime, uSnow, uPx; varying float vA; varying vec3 vL; void main() { vec3 box = vec3(38., 24., 38.); vec3 q = position * box + uWind + vec3(sin(uTime * .8 + position.y * 30.), 0., cos(uTime * .7 + position.x * 30.)) * .5; q = mod(q - uCam + box * .5, box) - box * .5; vec4 mv = viewMatrix * vec4(q + uCam, 1.); gl_Position = projectionMatrix * mv; float d = -mv.z; gl_PointSize = clamp(uPx * (.055 + .055 * position.x) / max(d, .5), 1.2, 30.); vA = step(position.z, uSnow) * smoothstep(19., 11., d) * smoothstep(.6, 2.2, d) * .85; vec3 l_ = litAt(q + uCam, .55); vL = max(l_ + dot(l_, vec3(.3)), uFog * 2.1 + .025); }`,
      fragmentShader: 'varying float vA; varying vec3 vL; void main() { float a = smoothstep(.5, .12, length(gl_PointCoord - .5)) * vA; if (a < .01) discard; gl_FragColor = linearToOutputTexel(vec4(min(vec3(1.), vL), a)); }' })); this.fall.frustumCulled = false; this.fall.renderOrder = 20; scene.add(this.fall);
  }
  update(dt, cam, focus, ground, back = 0) {
    U.uTime.value += dt; this.hour = (this.hour + (this.real ? dt / 3600 : dt * this.rate * (this.el < -7 ? 3.5 : 1))) % 24; // nights go quicker
    if (this.auto !== false) { this.next -= dt; if (this.next < 0) { this.next = 150 + Math.random() * 330; const q = Math.random(); this.want = q < 0.55 ? 0 : q < 0.8 ? 0.42 : 0.7 + Math.random() * 0.3; } } this.wet += clamp(this.want - this.wet, -dt / 40, dt / 40);
    { const v = this.v || (this.v = new THREE.Vector3()); cam.getWorldDirection(v); const l = Math.hypot(v.x, v.z) || 1; let lit = 0; for (const [d, q] of [[0, 0.3], [18, 0.3], [45, 0.25], [110, 0.15]]) lit += q * ground.sunAt(focus.x + (v.x / l) * d, -(focus.z + (v.z / l) * d)); const want = 1 - clamp(lit, 0, 1); this.eye = this.eye === undefined || dt > 0.5 ? want : lerp(this.eye, want, 1 - Math.exp(-dt * 0.9)); }
    this.place(); this.light(); const w = U.uWind.value, blow = 1 + this.snowing * 5; w.x += dt * blow * 0.9; w.y -= dt * (1.7 + this.snowing * 2.6); w.z += dt * blow * 0.4; U.uDrift.value.x = (U.uDrift.value.x - dt * 0.0027) % 1; U.uDrift.value.y = (U.uDrift.value.y - dt * 0.0009) % 1;
    if (!this.last || (!ground.busy && this.last.distanceTo(this.dir) > 0.012)) { ground.shade(this.dir, !this.last); this.last = this.dir.clone(); } ground.work(dt);
    this.dome.position.copy(cam.position); this.fall.visible = this.snowing > 0.02; this.fall.material.uniforms.uCam.value.copy(cam.position); this.fall.material.uniforms.uPx.value = this.r.domElement.height / Math.tan((cam.fov * Math.PI) / 360) / 2;
    const S = this.reach || 58, sc = this.sun.shadow.camera; if (this.size !== S) { this.size = S; sc.right = sc.top = S; sc.left = sc.bottom = -S; sc.updateProjectionMatrix(); }
    const px = (2 * S) / this.sun.shadow.mapSize.x, f = this.f.copy(focus); f.x += this.ahead ? this.ahead.x * S * 0.5 * (1 - 2 * back) : 0; f.z += this.ahead ? this.ahead.z * S * 0.5 * (1 - 2 * back) : 0; for (const k of ['x', 'y', 'z']) f[k] = Math.round(f[k] / px / 8) * px * 8;
    this.sun.target.position.copy(f); this.sun.position.copy(f).addScaledVector(this.dir, 230); this.sun.target.updateMatrixWorld(); U.uFocus.value.copy(focus); U.uNear.value = S; this.here = ground.sunAt(focus.x, -focus.z);
  }
}
