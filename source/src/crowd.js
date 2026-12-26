/* crowd.js: everybody's joints on one sheet. three.js keeps a small picture of joints for each person and sends each one off in the middle of drawing; an iPhone has to put the whole
   picture down and pick it up again every time that happens. Here all of them go on one sheet, a row each, sent once before any drawing starts. */
import * as THREE from 'three';
const WIDE = 80, RING = 6, C = THREE.ShaderChunk, free = [], all = new Set(), M = new THREE.Matrix4(); export const sheets = { n: RING }; let rows = 0, data = null, tex = null, ring = [], turn = 0;
C.skinning_pars_vertex = `#ifdef USE_SKINNING
  uniform mat4 bindMatrix; uniform highp sampler2D boneTexture;
  mat4 getBoneMatrix(const in float i) { int x = int(i) * 4, y = int(bindMatrix[3][0] + .5); return mat4(texelFetch(boneTexture, ivec2(x, y), 0), texelFetch(boneTexture, ivec2(x + 1, y), 0), texelFetch(boneTexture, ivec2(x + 2, y), 0), texelFetch(boneTexture, ivec2(x + 3, y), 0)); }
#endif`;
C.skinning_vertex = `#ifdef USE_SKINNING
  { vec4 v_ = vec4(transformed, 1.); transformed = (boneMatX * v_ * skinWeight.x + boneMatY * v_ * skinWeight.y + boneMatZ * v_ * skinWeight.z + boneMatW * v_ * skinWeight.w).xyz; }
#endif`;
C.skinnormal_vertex = `#ifdef USE_SKINNING
  objectNormal = ((skinWeight.x * boneMatX + skinWeight.y * boneMatY + skinWeight.z * boneMatZ + skinWeight.w * boneMatW) * vec4(objectNormal, 0.)).xyz;
#endif`;
function sheet(n) { const h = Math.ceil(n / 32) * 32, d = new Float32Array(WIDE * 4 * h); if (data) d.set(data); data = d; for (const t of ring) t.dispose(); ring = Array.from({ length: RING }, () => new THREE.DataTexture(d, WIDE, h, THREE.RGBAFormat, THREE.FloatType)); tex = ring[0]; for (const s of all) s.boneTexture = tex; }
function join(s) { if (s.row !== undefined) return; s.row = free.length ? free.pop() : rows++; if (!tex || rows > tex.image.height) sheet(rows); s.boneTexture = tex; s.update = () => {}; s.computeBoneTexture = () => s; s.worn = []; all.add(s); s.dispose = () => { if (all.delete(s)) free.push(s.row); }; }
const bind = THREE.SkinnedMesh.prototype.bind; THREE.SkinnedMesh.prototype.bind = function (s, m) { join(s); bind.call(this, s, m || new THREE.Matrix4()); this.bindMatrix.makeTranslation(s.row, 0, 0); this.bindMatrixInverse.copy(this.bindMatrix).invert(); s.worn.push(this); };
// just before the drawing starts, once everybody is where they are going to be. several sheets are used in turn: an iPhone is still busy with the last picture or two, and writing on a sheet that one of
// those is using makes everything stand and wait until it has finished with it
export function flush(r) {
  if (!tex) return; for (const s of all) { if (!s.worn.some((m) => m.visible)) continue; let o = s.row * WIDE * 4; const B = s.bones, I = s.boneInverses; for (let i = 0; i < B.length && i < 20; i++, o += 16) M.multiplyMatrices(B[i].matrixWorld, I[i]).toArray(data, o); } tex = ring[(turn = (turn + 1) % sheets.n)]; for (const s of all) s.boneTexture = tex; tex.needsUpdate = true; r.initTexture(tex);
}
