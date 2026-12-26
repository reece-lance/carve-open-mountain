/* surf.js: what things are made of. One stack of thirteen repeating pictures - boards, timber, plaster, metal, cloth, snow, bark, wool,
   rubber, rock, masonry, crag, and a whole range of eroded ridges for the distance - shared by everything, so that wood looks like wood and steel like steel without a picture for each.
   Red and green say which way the surface tips, blue how light it is (half is level), alpha how high. Rock, masonry and crag come from
   public-domain (CC0) photographs by ambientCG and Poly Haven; the rest were made for the game (tools/tex/make.py). */
import * as THREE from 'three'; import DATA from './surf.webp.b64';
const G = window.G, S = 512, clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);
export const NAMES = ['boards', 'beam', 'plaster', 'metal', 'cloth', 'snow', 'bark', 'knit', 'grip', 'rock', 'stone', 'crag', 'ridge'];
// the last is paint: smooth, with the faintest marks of whatever it was put on
//            boards beam plaster metal cloth snow bark knit grip rock stone crag
const SIZE = [0.8, 0.7, 1.9, 1.1, 0.3, 1.5, 0.7, 0.24, 0.16, 3.2, 2.3, 46, 5200, 1.6]; // metres to one repeat
const LUM = [0.95, 0.9, 1, 0.8, 0.5, 0.7, 1.1, 1, 0.8, 1, 1, 1, 1, 0.3]; // how strongly it shows
const BUMP = [0.75, 0.5, 0.55, 0.3, 0.5, 0.55, 1.1, 0.7, 0.5, 1, 1, 1, 1, 0.12]; const GLOSS = [0.05, 0.05, 0.02, 0.5, 0.06, 0.05, 0.02, 0, 0.12, 0.05, 0.04, 0, 0, 0.42];
const STEEP = [5, 5, 3, 3, 3.4, 5, 5, 3, 4, 5, 6, 3, 9]; export const RELIEF = { S, h: null }; // the ridges are wanted as a shape as well
export async function loadSurf(U) {
  const im = new Image(); im.src = 'data:image/webp;base64,' + DATA; await im.decode(); const n = NAMES.length, c = document.createElement('canvas'); c.width = S * 2; c.height = S; const k = c.getContext('2d', { willReadFrequently: true }), out = new Uint8Array(S * S * 4 * n), A = S - 1;
  for (let l = 0; l < n; l++) { k.drawImage(im, 0, l * S, S * 2, S, 0, 0, S * 2, S); const d = k.getImageData(0, 0, S * 2, S).data, W = S * 2 * 4, H = (x, y) => d[(y & A) * W + (S + (x & A)) * 4], g = STEEP[l] * 0.5, o0 = l * S * S * 4;
    for (let y = 0; y < S; y++) { const r = y * W + S * 4, ru = ((y + 1) & A) * W + S * 4, rd = ((y - 1) & A) * W + S * 4; for (let x = 0; x < S; x++) { const o = o0 + (y * S + x) * 4; out[o] = clamp(128 + (d[r + ((x + 1) & A) * 4] - d[r + ((x - 1) & A) * 4]) * g); out[o + 1] = clamp(128 + (d[ru + x * 4] - d[rd + x * 4]) * g); out[o + 2] = d[y * W + x * 4]; out[o + 3] = d[r + x * 4]; } } }
  { const o0 = (n - 1) * S * S * 4, h = (RELIEF.h = new Uint8Array(S * S)); for (let i = 0; i < h.length; i++) h[i] = out[o0 + i * 4 + 3]; }
  const t = new THREE.DataArrayTexture(out, S, S, n); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 3; t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; U.tSurf.value = t; c.width = c.height = 1;
}
const F = (a) => `float[14](${a.map((v) => (+v).toFixed(3)).join(', ')})`;
// for anything whose shapes carry an `sf` number: which stuff it is and which way the grain runs (whole part), and how sheltered from the sky (fraction)
export const SURF = {
  vHead: 'attribute float sf; varying vec3 vSp, vSn; varying float vSf;', vEnd: 'vSp = position; vSn = normal; vSf = sf;',
  fHead: `uniform mediump sampler2DArray tSurf; varying vec3 vSp, vSn; varying float vSf; const float SIZE_[14] = ${F(SIZE)}, LUM_[14] = ${F(LUM)}, BUMP_[14] = ${F(BUMP)}, GLOSS_[14] = ${F(GLOSS)}; vec2 su_ = vec2(0.), sdx_, sdy_; vec4 st_s = vec4(.5); int sm_ = -1; float snear_ = 0., shut_ = 1.;
    void surfRead_() { float w_ = floor(vSf + 1e-3); shut_ = 1. - (vSf - w_); if (w_ < 1.) return; int k_ = int(w_ + .5) - 4; sm_ = k_ >> 2; int g_ = k_ & 3; float d_ = distance(vW, cameraPosition), z_ = 1. / SIZE_[sm_]; snear_ = 1. - smoothstep(34., 78., d_ * min(3., .5 + z_ * .5)); vec3 a_ = abs(vSn); int f_ = a_.y > max(a_.x, a_.z) ? 1 : a_.x > a_.z ? 0 : 2; vec3 dx_ = dFdx(vSp), dy_ = dFdy(vSp); if (snear_ <= 0.) return;
      int u_ = f_ == g_ ? (g_ + 1) % 3 : 3 - f_ - g_, v_ = f_ == g_ ? (g_ + 2) % 3 : g_; su_ = vec2(vSp[u_], vSp[v_]) * z_; sdx_ = vec2(dx_[u_], dx_[v_]) * z_; sdy_ = vec2(dy_[u_], dy_[v_]) * z_; st_s = textureGrad(tSurf, vec3(su_, sm_ == 13 ? 3. : float(sm_)), sdx_, sdy_); }
    // tip the normal by what the picture says, without needing to know how the thing has been turned: the screen says how the picture lies
    vec3 surfTip_(vec3 n) { mat3 vm_ = mat3(viewMatrix); vec3 px_ = vm_ * dFdx(vW), py_ = vm_ * dFdy(vW), a_ = cross(py_, n), b_ = cross(n, px_), t_ = a_ * sdx_.x + b_ * sdy_.x, s_ = a_ * sdx_.y + b_ * sdy_.y; float m_ = inversesqrt(max(max(dot(t_, t_), dot(s_, s_)), 1e-20)); vec2 q_ = (st_s.rg * 2. - 1.00392) * BUMP_[sm_] * snear_; return normalize(n - (t_ * q_.x + s_ * q_.y) * m_); }`,
  fColor: 'surfRead_(); if (sm_ >= 0) diffuseColor.rgb *= 1. + (st_s.b - .5) * 2. * LUM_[sm_] * snear_;',
  fNormal: 'if (snear_ > 0.) normal = surfTip_(normal);',
  // a little of the sun and the sky in anything smooth
  fLight: `{ float shine_ = sm_ < 0 ? 0. : GLOSS_[sm_] * (.6 + .8 * st_s.a); if (shine_ > .03) { vec3 n_ = normalize((vec4(normal, 0.) * viewMatrix).xyz), v_ = normalize(cameraPosition - vW), r_ = reflect(-v_, n_); float fr_ = .06 + .94 * pow(1. - max(dot(n_, v_), 0.), 5.); outgoingLight += shine_ * (uSunCol * min(sh_, sunny(vW)) * pow(max(dot(n_, normalize(v_ + uSunDir)), 0.), 60.) * 1.6 + uAir * mix(vec3(.75, .8, .88), vec3(.9, 1.05, 1.25), smoothstep(-.1, .4, r_.y)) * fr_ * 1.5 * shut_); } }`,
};
// name what a coloured shape is made of from its colour, unless told
const T = {}; NAMES.forEach((n, i) => (T[n] = i)); T.paint = 13; const hsl = { h: 0, s: 0, l: 0 };
G.STUFF = (c, hint) => { if (hint !== undefined && hint !== null) return hint === 'none' ? -1 : T[hint]; c.getHSL(hsl, THREE.SRGBColorSpace); const h = hsl.h * 360, { s, l } = hsl; if (l > 0.9) return s < 0.75 ? T.snow : T.paint; if (h > 8 && h < 46 && s > 0.14 && s < 0.68 && l > 0.1 && l < 0.74) return T.beam; if (l < 0.17) return T.grip; return s < 0.2 ? T.metal : T.paint; };
