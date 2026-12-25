/* rocks.js: boulders. A ball with slices taken off it and roughened, then broken stone, lichen and settled snow painted on by the
   graphics chip, by which way each bit of it faces. */
import * as THREE from 'three';
const G = window.G, { clamp } = G;
export function boulder(seed) {
  const r = G.rng(seed), ico = new THREE.IcosahedronGeometry(1, 5), p = ico.attributes.position, map = new Map(), P = [], I = []; for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 1e4)).join(); let j = map.get(k); if (j === undefined) { j = P.length; map.set(k, j); P.push(new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i))); } I.push(j); }
  const cuts = []; for (let i = 0; i < 13; i++) { const v = new THREE.Vector3(r() * 2 - 1, (r() * 2 - 1) * 0.8, r() * 2 - 1).normalize(); cuts.push([v, 0.66 + r() * 0.24]); } const ph = Array.from({ length: 9 }, () => r() * 6.28), n3 = (v, f) => Math.sin(v.x * f + ph[0]) * Math.sin(v.y * f * 1.1 + ph[1]) * Math.sin(v.z * f * 0.9 + ph[2]) + 0.5 * Math.sin(v.x * f * 2.3 + ph[3] + v.y * f) * Math.sin(v.z * f * 2.1 + ph[4]);
  for (const v of P) { for (const [n, d] of cuts) { const q = v.dot(n); if (q > d) v.addScaledVector(n, -(q - d) * 0.94); } v.multiplyScalar(1 + 0.045 * n3(v, 4.2) + 0.018 * n3(v, 11)); v.y = v.y * 0.72 + 0.3; v.x *= 1.12; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P.flatMap((v) => [v.x, v.y, v.z]), 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
export const stone = () => G.dress(new THREE.MeshLambertMaterial({ color: '#ffffff' }), {
  key: 'stone', vHead: 'varying vec3 vR;', vBegin: 'vR = position;', fHead: 'varying vec3 vR;',
  fColor: `vec3 wn_ = normalize(vWN), aw_ = pow(abs(wn_), vec3(3.)); aw_ /= aw_.x + aw_.y + aw_.z; vec3 q_ = vW * .31;
    vec4 a_ = texture2D(uNoise, q_.zy) * aw_.x + texture2D(uNoise, q_.xz) * aw_.y + texture2D(uNoise, q_.xy) * aw_.z, b_ = texture2D(uNoise, q_.zy * 4.7 + .3) * aw_.x + texture2D(uNoise, q_.xz * 4.7 + .3) * aw_.y + texture2D(uNoise, q_.xy * 4.7 + .3) * aw_.z;
    float cr_ = smoothstep(.0, .055, abs(a_.g - .5)) * .5 + .5 * smoothstep(.0, .05, abs(b_.r - .47)); vec3 st_ = mix(vec3(.13, .125, .125), vec3(.33, .30, .27), smoothstep(.3, .7, a_.r)) * (.62 + .76 * b_.g) * mix(.42, 1., cr_); st_ = mix(st_, vec3(.36, .27, .10), smoothstep(.62, .70, b_.b) * smoothstep(.5, .62, a_.b) * .55);
    float sn_ = smoothstep(.50, .66, wn_.y + (b_.r - .5) * .5 + (a_.r - .5) * .35 - .1 * (1. - cr_)); sn_ = max(sn_, smoothstep(.13, .02, vR.y + (b_.g - .5) * .12) * .9); diffuseColor.rgb = mix(st_, vec3(.80, .85, .93), sn_);`,
  fNormal: `{ vec3 d_ = vec3(b_.g - texture2D(uNoise, q_.zy * 4.7 + vec2(.31, .3)).g * aw_.x - texture2D(uNoise, q_.xz * 4.7 + vec2(.31, .3)).g * aw_.y - texture2D(uNoise, q_.xy * 4.7 + vec2(.31, .3)).g * aw_.z, b_.r - .5, a_.b - .5); normal = normalize(normal + (viewMatrix * vec4(d_ * (1. - sn_) * vec3(5., 1.1, 1.1), 0.)).xyz); }`,
  fLight: 'outgoingLight *= 1. + .35 * sn_;' });
