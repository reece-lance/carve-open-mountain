/* finds.js: twenty-five golden marmots, hidden off the pistes: on knolls, in clearings, under cliffs. Real marmots sleep all winter.
   These whistle when somebody comes near. */
import * as THREE from 'three'; import { Save } from './save.js'; import { Purse } from './purse.js';
import { away } from './place.js'; import { AWAY } from './finds2.js';
const G = window.G, { clamp, wrap } = G, A = G.Audio, HEAR = 190;
const ARCS = [[3516, -2406], [-2256, -3004], [-2880, -2354], [-592, 818], [552, -1054], [2944, -170], [-436, -1158], [-254, -612], [370, -248], [1592, -898], [-2048, -1236], [-202, 1702], [1852, 454], [-1034, 1338], [1046, 1052], [370, -2380], [2398, -3238], [-436, -1990], [84, -1652], [-1008, -2874], [2242, -690], [370, 1702], [1670, -3056], [32, 1130], [1228, -1808]];
export const AT = away ? AWAY : ARCS, FROM = away ? 100 : 0 /* those of the second mountain are numbered from a hundred */, EACH = 80, HAT = 10;
export class Finds {
  constructor(game) {
    this.g = game; this.t = 0; this.next = 0; this.call = null; const s = new G.Shape().neat(), gold = '#f0b429', pale = '#ffd873', dark = '#c98a12'; for (const [x, y, z, r, h] of [[0, -0.1, 0, 0.62, 0.42], [0.1, 0.16, 0.05, 0.5, 0.3], [-0.06, 0.36, -0.02, 0.4, 0.26], [0.02, 0.53, 0.02, 0.33, 0.2]]) s.ball(r, r > 0.45 ? '#8f8880' : '#a39c94', x, y, z, 1, h / r, 0.9, 9);
    for (const [x, y, z, r] of [[-0.22, 0.13, 0.1, 0.3], [0.2, 0.42, -0.06, 0.2], [-0.12, 0.63, 0.1, 0.2]]) s.ball(r, '#f2f6fb', x, y, z, 1, 0.3, 0.8, 9);
    s.ball(0.27, gold, 0, 0.96, 0.04, 1.06, 1.4, 1, 14); s.ball(0.2, pale, 0, 0.92, -0.09, 0.92, 1.3, 0.85, 12); s.ball(0.165, gold, 0, 1.4, -0.05, 1.02, 0.86, 1.2, 14); s.ball(0.12, dark, 0, 1.475, -0.03, 1, 0.62, 1.15, 12); for (const k of [-1, 1]) s.ball(0.085, pale, k * 0.075, 1.345, -0.15, 1, 0.85, 1, 10); s.ball(0.07, dark, 0, 1.4, -0.215, 1, 0.62, 0.8, 10); s.ball(0.024, '#17181c', 0, 1.415, -0.272, 1.3, 0.8, 0.7, 8); for (const k of [-1, 1]) s.box(0.026, 0.07, 0.014, '#ffffff', k * 0.0145, 1.292, -0.235);
    for (const k of [-1, 1]) { s.ball(0.034, dark, k * 0.152, 1.485, 0.01, 0.7, 1, 0.9, 8); s.ball(0.024, '#17181c', k * 0.1, 1.44, -0.175, 0.8, 1, 0.8, 8); s.ball(0.07, dark, k * 0.13, 1.06, -0.23, 0.75, 0.8, 1.5, 8); s.ball(0.095, dark, k * 0.14, 0.66, -0.15, 0.85, 0.55, 1.7, 8); for (const q of [0, 1]) s.rod(k * 0.09, 1.355 - q * 0.02, -0.22, k * 0.24, 1.37 - q * 0.05, -0.2, 0.0035, '#fff3cf', 4); } s.ball(0.1, dark, 0, 0.68, 0.36, 0.9, 0.7, 2.5, 10); s.ball(0.08, '#6e4a12', 0, 0.7, 0.58, 0.9, 0.75, 1.3, 8);
    this.mat = G.dress(new THREE.MeshLambertMaterial({ vertexColors: true }), { key: 'gold', fLight: 'vec3 v_ = normalize(cameraPosition - vW), n_ = normalize((vec4(normal, 0.) * viewMatrix).xyz), r_ = reflect(-v_, n_); float au_ = smoothstep(.12, .4, vColor.r - vColor.b); outgoingLight += au_ * (diffuseColor.rgb * (.2 + .55 * smoothstep(-.3, .9, r_.y)) + vec3(1., .85, .5) * (pow(max(dot(r_, uSunDir), 0.), 22.) * 1.5 * uSunCol + pow(max(r_.y, 0.), 9.) * (.35 + .2 * sin(uTime * 2.6))));' });
    const geo = s.geo(), M = game.M; this.all = AT.map(([x, n], i) => { const m = new THREE.Mesh(geo, this.mat), y = M.h(x, n); m.position.set(x, y, -n); m.rotation.y = -M.downhill(x, n, 12); m.castShadow = true; m.visible = false; game.scene.add(m); return { i: i + FROM, x, n, y, m }; });
  }
  get got() { return (Save.d.finds = Save.d.finds || {}); }
  get count() { return Object.keys(this.got).filter((k) => (+k >= 100) === away).length; }
  total(second) { return Object.keys(this.got).filter((k) => (+k >= 100) === second).length; }
  near(s) { let b = null, d = 1e9; for (const f of this.all) if (!this.got[f.i]) { const q = Math.hypot(f.x - s.x, f.n - s.n); if (q < d) { d = q; b = f; } } if (b) b.d = d; return b; }
  // where the closest one is, roughly, for anybody who asks
  clue() { const s = this.g.me.s, b = this.near(s); if (!b) return 'You found every one'; const k = Math.round(((Math.atan2(b.x - s.x, b.n - s.n) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8, up = b.y - s.y; return `The closest is about ${b.d > 950 ? (b.d / 1000).toFixed(1) + ' km' : Math.round(b.d / 50) * 50 + ' m'} ${['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][k]} of you, ${Math.abs(up) < 40 ? 'about level' : up > 0 ? Math.round(up / 20) * 20 + ' m higher up' : Math.round(-up / 20) * 20 + ' m lower down'}`; }
  step() { const s = this.g.me.s, f = this.close; if (!f || this.got[f.i] || this.g.me.ride || Math.hypot(f.x - s.x, f.n - s.n) > 2.7 || s.y - f.y > 4) return; this.take(f); }
  take(f) {
    this.got[f.i] = 1; const n = this.count, g = this.g; Purse.earn(EACH); f.gone = 0.0001; A.fx('win'); A.fx('coin'); g.spray.confetti(f.x, f.y + 0.8, -f.n, 40); let more = ''; if (n === HAT) { (Save.d.own = Save.d.own || {})['h-marmot'] = 1; more = '. The marmot hat is yours'; } Save.save(); g.say('Golden marmot', `${n} of ${this.all.length}, +${EACH}${more}`);
  }
  update(dt) {
    const g = this.g, s = g.me.s; if ((this.t -= dt) < 0) { this.t = 0.25; for (const f of this.all) f.m.visible = (!this.got[f.i] || f.gone < 1) && Math.hypot(f.x - s.x, f.n - s.n) < 420; const b = this.near(s); this.close = b && b.d < 260 ? b : null; }
    for (const f of this.all) if (f.gone > 0 && f.gone < 1) { f.gone = Math.min(1, f.gone + dt * 1.5); f.m.rotation.y += dt * 22 * f.gone; f.m.position.y = f.y + f.gone * f.gone * 2.4; f.m.scale.setScalar(Math.max(0.001, 1 - f.gone ** 3)); if (f.gone >= 1) f.m.visible = false; }
    if (this.call && (this.call.t -= dt) < 0) this.call = null; const f = this.close; if (!f || g.me.ride || g.races.now) return; const d = Math.hypot(f.x - s.x, f.n - s.n); if (d > HEAR || (this.next -= dt) > 0) return; this.next = 2.2 + (d / HEAR) * 2.6; this.call = { f, t: 1.5 }; const a = wrap(Math.atan2(f.x - s.x, f.n - s.n) - g.cam.yaw); A.fx('marmot', { v: clamp(1 - d / HEAR, 0.1, 1) ** 1.3, p: Math.sin(a) * 0.85 });
  }
}
