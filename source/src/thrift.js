/* thrift.js: things drawn by the hundred (chairs, pylons, piste poles, lamps) are sorted just before each picture is taken: first the ones
   whose shadow could fall inside the shadow picture, then the ones in view, and the rest are left out altogether. */
import * as THREE from 'three';
const F = new THREE.Frustum(), P = new THREE.Matrix4(), ax = new THREE.Vector3(), ay = new THREE.Vector3(), az = new THREE.Vector3(), T = new Float32Array(16);
export class Thrift {
  constructor() { this.moving = []; this.still = []; this.at = null; }
  // moving: filled in afresh every frame, with count set each time. still: filled once
  add(im, still, tight = 1) { // tight: how much of the shadow picture it is worth casting into. people on chairs are finely made, and their shadows only matter close by
    const g = im.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const o = { im, r: g.boundingSphere.center.length() + g.boundingSphere.radius, all: im.count, see: 1e9, cast: 1e9, tight }; (still ? this.still : this.moving).push(o); im.frustumCulled = false;
    im.onBeforeRender = () => { o.keep = im.count; im.count = Math.min(o.keep, o.see); }; im.onAfterRender = () => { im.count = o.keep; }; im.onBeforeShadow = () => { o.keep = im.count; im.count = Math.min(o.keep, o.cast); }; im.onAfterShadow = () => { im.count = o.keep; }; return im;
  }
  refill(im, n) { for (const o of this.still) if (o.im === im) { o.all = n; this.at = null; } }
  sort(o, n, pad) {
    const { im } = o, a = im.instanceMatrix.array, c = im.instanceColor && im.instanceColor.array, L = this.sun, S = this.half * o.tight, C = o.tight < 1 ? window.G.U.uFocus.value : L, R = o.r, pl = F.planes; let cast = 0, see = 0, moved = false;
    const swap = (i, j) => { if (i === j) return; moved = true; const p = i * 16, q = j * 16; T.set(a.subarray(p, p + 16)); a.copyWithin(p, q, q + 16); a.set(T, q); if (c) for (let k = 0; k < 3; k++) { const t = c[i * 3 + k]; c[i * 3 + k] = c[j * 3 + k]; c[j * 3 + k] = t; } };
    if (o.casts === undefined) o.casts = im.castShadow; if (o.casts) for (let i = 0; i < n; i++) { const q = i * 16, dx = a[q + 12] - C.x, dy = a[q + 13] - C.y, dz = a[q + 14] - C.z, s = Math.max(1, Math.abs(a[q + 5])) * R + pad; if (Math.abs(dx * ax.x + dy * ax.y + dz * ax.z) < S + s && Math.abs(dx * ay.x + dy * ay.y + dz * ay.z) < S + s) swap(i, cast++); }
    see = cast; for (let i = cast; i < n; i++) { const q = i * 16, x = a[q + 12], y = a[q + 13], z = a[q + 14], s = -(Math.max(1, Math.abs(a[q + 5])) * R + pad); let k = 0; for (; k < 5; k++) { const p = pl[k]; if (p.normal.x * x + p.normal.y * y + p.normal.z * z + p.constant < s) break; } if (k === 5) swap(i, see++); }
    o.cast = cast; o.see = see; im.castShadow = o.casts && cast > 0; return moved;
  }
  run(camera, light) {
    const L = light.shadow.camera; this.sun = light.target.position; this.half = L.right; az.copy(light.position).sub(light.target.position).normalize(); ax.set(0, 1, 0).cross(az).normalize(); ay.copy(az).cross(ax); camera.updateMatrixWorld(); camera.matrixWorldInverse.copy(camera.matrixWorld).invert(); F.setFromProjectionMatrix(P.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const o of this.moving) { const n = o.im.count; if (n && this.sort(o, n, 1)) { /* it is sent to the chip after this, with everything else that moved */ o.im.instanceMatrix.needsUpdate = true; if (o.im.instanceColor) o.im.instanceColor.needsUpdate = true; } if (!n) o.see = o.cast = 0; }
    // the ones that never move are only gone through again when you have moved or turned a little, with that much to spare
    const e = camera.matrixWorld.elements, f = camera.fov * camera.aspect, w = this.at; if (w && Math.hypot(e[12] - w[0], e[13] - w[1], e[14] - w[2]) < 25 && e[8] * w[3] + e[9] * w[4] + e[10] * w[5] > 0.9945 && Math.abs(f - w[6]) < 4 && Math.hypot(this.sun.x - w[7], this.sun.z - w[8]) < 25 && az.x * w[9] + az.y * w[10] + az.z * w[11] > 0.9995) return;
    this.at = [e[12], e[13], e[14], e[8], e[9], e[10], f, this.sun.x, this.sun.z, az.x, az.y, az.z]; const wide = this.wide || (this.wide = new THREE.PerspectiveCamera()); wide.fov = Math.min(150, camera.fov + 14); wide.aspect = (Math.tan((Math.min(150, (2 * Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect) * 180) / Math.PI + 14) * Math.PI) / 360)) / Math.tan((wide.fov * Math.PI) / 360); wide.near = camera.near; wide.far = camera.far; wide.updateProjectionMatrix(); F.setFromProjectionMatrix(P.multiplyMatrices(wide.projectionMatrix, camera.matrixWorldInverse));
    for (const o of this.still) if (o.all && this.sort(o, o.all, 28)) window.G.sent(o.im, o.all);
  }
}
