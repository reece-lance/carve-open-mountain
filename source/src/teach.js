/* teach.js: the first minute, for somebody who has never played. One thing at a time, with the control it is about lit up, and each
   goes as soon as you have done it. Nothing stops, and anybody who already knows what they are doing is through it without noticing. */
import { Save } from './save.js'; import { Input } from './input.js';
const G = window.G, A = G.Audio, $ = (i) => document.getElementById(i);
export class Teach {
  constructor(game) { this.g = game; const k = Save.d.seen; this.i = k.taught || k.push || Save.d.tot.dist > 400 ? 99 : 0; this.t = 0; this.wait = 0.8; }
  get steps() {
    const keys = Input.using === 'keys', s = this.g.me.s, v = Math.hypot(s.vx, s.vn); return [
      { t: keys ? 'Press up to go' : 'Push up to go', d: keys ? 'Or W. It skates on the flat and tucks on a slope' : 'It skates on the flat and tucks on a slope', on: 'stick', way: 'u', ok: v > 5.5 },
      { t: 'Steer', d: keys ? 'With the left and right arrows' : 'Left and right on the same stick', on: 'stick', way: 'lr', ok: this.l && this.r },
      { t: keys ? 'Space to jump' : 'Jump', d: 'Steer in the air to spin, push up or down to flip', on: 'jump', ok: s.air && s.airT > 0.12 },
      { t: keys ? 'Down to stop' : 'Pull back to stop', d: 'Just keep it there', on: 'stick', way: 'd', ok: this.fast && v < 2.2 },
      { t: 'That’s everything', d: 'Race through the arch, ride any lift, or open the map', on: 'mapb', ok: this.t > 5 },
    ];
  }
  done() { document.body.classList.remove('teaching'); this.i = 99; Save.d.seen.taught = 1; Save.d.seen.push = 1; Save.save(); $('teach').hidden = true; this.light(''); }
  light(id) { if (this.lit === id) return; if (this.lit) $(this.lit).classList.remove('lit'); this.lit = id; if (id) $(id).classList.add('lit'); }
  update(dt) {
    if (this.i > 10) return; const g = this.g, s = g.me.s, e = $('teach'), busy = g.me.ride || g.races.now || g.jobs.now || g.sled.now || g.wing.now || g.maker.on; if (busy) return this.done(); if (s.down > 0) { e.hidden = true; this.light(''); return; } if ((this.wait -= dt) > 0) { e.hidden = true; this.light(''); return; } const L = this.steps, S = L[this.i]; if (!S) return this.done(); this.t += dt; const I = g.ctl || {}, v = Math.hypot(s.vx, s.vn); if (I.steer < -0.3 && v > 2) this.l = true; if (I.steer > 0.3 && v > 2) this.r = true; if (v > 5) this.fast = true;
    e.hidden = false; document.body.classList.add('teaching'); if (this.shown !== this.i) { this.shown = this.i; e.classList.remove('in'); void e.offsetWidth; e.classList.add('in'); } if (e.firstChild.textContent !== S.t) e.firstChild.textContent = S.t; if (e.lastChild.textContent !== S.d) e.lastChild.textContent = S.d; $('stick').dataset.way = S.way || ''; this.light(S.on);
    if (S.ok && this.t > 0.7) { if (this.i < L.length - 1) A.fx('star', 1); this.i++; this.t = 0; this.wait = 0.55; this.l = this.r = this.fast = false; if (this.i === 1) Save.d.seen.push = 1; } else if (this.t > 45) { this.i++; this.t = 0; }
  }
}
