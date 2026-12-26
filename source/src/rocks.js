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
  key: 'stone', vHead: 'varying vec3 vR;', vBegin: 'vR = position;', fHead: 'varying vec3 vR; uniform mediump sampler2DArray tSurf; vec3 rn_ = vec3(0.);',
  fColor: `vec3 wn_ = normalize(vWN), aw_ = pow(abs(wn_), vec3(4.)); aw_ /= aw_.x + aw_.y + aw_.z; vec3 q_ = vW / 2.7; // the same photograph of rock from three sides, blended where they meet
    vec4 x_ = texture(tSurf, vec3(q_.zy, 9.)), y_ = texture(tSurf, vec3(q_.xz, 9.)), z_ = texture(tSurf, vec3(q_.xy, 9.)), a_ = texture2D(uNoise, vW.xz * .31 + vW.y * .13), s_ = x_ * aw_.x + y_ * aw_.y + z_ * aw_.z; rn_ = (vec3(0., x_.g, x_.r) - vec3(0., .502, .502)) * aw_.x + (vec3(y_.r, 0., y_.g) - vec3(.502, 0., .502)) * aw_.y + (vec3(z_.r, z_.g, 0.) - vec3(.502, .502, 0.)) * aw_.z;
    vec3 st_ = mix(vec3(.12, .115, .12), vec3(.42, .395, .37), smoothstep(.15, .85, s_.b)) * (.62 + .6 * smoothstep(.15, .6, s_.a)) * (.8 + .4 * a_.r); st_ = mix(st_, vec3(.34, .29, .13), smoothstep(.60, .70, a_.b) * smoothstep(.45, .65, s_.b) * .5);
    float sn_ = smoothstep(.52, .66, wn_.y + (a_.r - .5) * .4 + (.5 - s_.a) * .45); sn_ = max(sn_, smoothstep(.13, .02, vR.y + (a_.g - .5) * .12) * .9); diffuseColor.rgb = mix(st_, vec3(.86, .90, .97), sn_);`,
  fNormal: `normal = normalize(normal - (viewMatrix * vec4(rn_ * (1. - sn_) * 2.6, 0.)).xyz);`,
  fLight: 'outgoingLight *= 1. + .35 * sn_;' });
