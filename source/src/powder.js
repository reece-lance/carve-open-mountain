/* powder.js: fresh snow. It builds up while it snows and buries the corduroy and everybody's tracks; skiers pack it down through the day
   and the piste bashers clear it in the evening. Some nights it snows until morning, and then the sky clears just as the sun comes up. */
import { Save } from './save.js';
const G = window.G, { clamp } = G, R = Math.random;
export class Powder {
  constructor(game) { this.g = game; this.k = 0; this.last = game.sky.hour; this.dump = false; this.t = 0; if (Save.d.tot.dist > 3000 && R() < 0.3) { this.k = 0.95; this.first = true; } }
  update(dt, play) {
    const g = this.g, sky = g.sky, h = sky.hour, was = this.last; this.last = h; if (g.mode === 'home') { this.set(); return; }
    if (sky.snowing > 0.12) this.k += (dt * sky.snowing) / 65; else if (h > 18.5 && h < 23.5) this.k -= dt / 30; else if (h > 9.5 && h < 17.5) this.k -= dt / 460; this.k = clamp(this.k, 0, 1);
    // one night in three or so. not when the weather is somebody else's business
    if (was < 1 && h >= 1 && was < h) this.dump = sky.auto !== false && !sky.real && !g.friends.on && R() < 0.38; if (this.dump) { if (h < 6) { sky.want = 0.95; sky.next = 60; } else { this.dump = false; sky.want = 0; sky.next = 420; } }
    if (play && this.k > 0.6 && ((was < 8.1 && h >= 8.1) || (this.first && (this.t += dt) > 7)) && sky.wet < 0.5 && !g.races.now) { this.first = false; g.say('Powder day', 'It snowed all night, and nobody’s been down yet'); G.Audio.fx('star', 1); } this.set();
  }
  set() { G.U.uFresh.value = this.k * this.k * (3 - 2 * this.k); this.g.M.powder = this.g.races.now || (this.g.contest && this.g.contest.now) ? 0 : this.k; }
}
