/* spare.js: leaves out of each picture what nobody could see in it: a sign so far away that it is smaller than a dot, and lists of things with nothing in them today.
   Each one costs a phone almost as much to ask for as a whole mountainside. */
import * as THREE from 'three';
const S = new THREE.Sphere(), at = new THREE.Vector3(); let small = 0;
THREE.Frustum.prototype.intersectsObject = function (o) {
  const h = o.boundingSphere !== undefined ? o : o.geometry; if (h.boundingSphere === null) h.computeBoundingSphere(); S.copy(h.boundingSphere).applyMatrix4(o.matrixWorld);
  if (small && !this.all && S.radius * S.radius < S.center.distanceToSquared(at) * small) return false; return this.intersectsSphere(S);
};
export class Spare {
  constructor(sun) { this.lists = []; this.next = 0; sun.shadow.getFrustum().all = true; } // a shadow is as big as the thing that casts it, however far off you are
  // one paint used both for single things and for things drawn by the hundred makes three.js think again about how to draw it at every change from one to the other: give each its own tin
  sort(o, m) {
    const k = o.isInstancedMesh ? (o.instanceColor ? 2 : 1) : o.isSkinnedMesh ? 3 : 0, home = m.userData.home || m, tins = home.tins || (home.tins = []); if (!tins[k]) { if (!tins.some(Boolean)) tins[k] = home; else { const c = (tins[k] = home.clone()); c.onBeforeCompile = home.onBeforeCompile; c.customProgramCacheKey = home.customProgramCacheKey; c.userData = { home }; } } if (tins[k] !== m) o.material = tins[k];
  }
  run(scene, camera, r) {
    const f = window.G.view.height / 2 / Math.tan((camera.fov * Math.PI) / 360), k = 1.5 / f; small = k * k; at.setFromMatrixPosition(camera.matrixWorld);
    if (--this.next < 0) { this.next = 150; this.lists.length = 0; scene.traverse((o) => { if (o.isInstancedMesh) this.lists.push(o); const m = o.material; /* see-through things with two sides are drawn twice and set up afresh each time, which none of these need: they are flat */ if (m && m.transparent && m.side === THREE.DoubleSide && m.forceSinglePass === false) { m.forceSinglePass = true; m.needsUpdate = true; } if (m && m.isMeshLambertMaterial) this.sort(o, m); }); } for (const o of this.lists) o.layers.mask = o.count ? 1 : 0;
  }
}
