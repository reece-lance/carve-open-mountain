/* chat.js: something to say to the friends you are skiing with. Eight ready-made phrases and a rocket, so nobody has to type with gloves on: they
   come up over your head on everybody's screen, and you put a hand up. */
import * as THREE from 'three'; import { Net } from './net.js'; import { Save } from './save.js';
const G = window.G, A = G.Audio, $ = (i) => document.getElementById(i), LINES = ['Follow me', 'Wait for me', 'Over here', 'Race you down', 'Next lift?', 'Nice one', 'Watch out', 'Ha ha', 'Firework'], LAST = 4.5;
export class Chat {
  constructor(game) {
    this.g = game; this.up = 0; this.mine = null; this.rest = 0; const w = $('sayw'); LINES.forEach((t, i) => { const b = document.createElement('button'); b.textContent = t; b.addEventListener('click', () => this.tell(i)); w.append(b); });
    $('sayb').addEventListener('click', () => this.toggle()); addEventListener('keydown', (e) => { if (e.repeat || e.metaKey || e.ctrlKey || !this.g.on() || !this.g.friends.on) return; if (e.code === 'KeyT') this.toggle(); else if (this.open && /^Digit[1-9]$/.test(e.code)) this.tell(+e.code[5] - 1); });
  }
  get open() { return !$('sayw').hidden; }
  toggle(v = !this.open) { $('sayw').hidden = !v; if (v) A.fx('tap'); this.left = 7; }
  tell(i) { this.toggle(false); const now = performance.now(); if (now < this.rest) return; this.rest = now + (i === 8 ? 1800 : 700); this.up = 1.7; if (i === 8) { const s = this.g.me.s; this.g.fireworks.rocket(s.x, s.n, s.y); } else this.mine = { t: LINES[i], left: LAST }; A.fx('gate', 1); Net.tell('say', { i }, this.g.friends.ids); }
  heard(m, d) { const t = LINES[d.i | 0], now = performance.now(); if (!t || !(d.i >= 0) || now < (m.hush || 0)) return; m.hush = now + 400; if (t === 'Firework') { if (m.v && this.g.on()) this.g.fireworks.rocket(m.v.x, m.v.n, m.v.y); return; } m.said = { t, left: LAST }; if (this.g.on()) A.fx('gate', 4); }
  tick(dt) {
    const g = this.g, on = g.friends.on && g.mode === 'play' && !g.shooting; if ($('sayb').hidden === on) $('sayb').hidden = !on; if (!on && this.open) this.toggle(false); if (this.open && (this.left -= dt) < 0) this.toggle(false); if (this.up > 0) this.up -= dt; for (const m of g.friends.mates) if (m.said && (m.said.left -= dt) < 0) m.said = null;
    let e = this.el; if (this.mine && ((this.mine.left -= dt) < 0 || !on)) this.mine = null; if (!this.mine) { if (e) e.hidden = true; return; } if (!e) { e = this.el = document.createElement('div'); e.className = 'tag me'; e.append(document.createElement('em')); $('tags').append(e); } e.hidden = false; if (e.firstChild.textContent !== this.mine.t) e.firstChild.textContent = this.mine.t;
    const box = $('tags'), w = box.clientWidth || innerWidth, h = box.clientHeight || innerHeight, P = g.me.view, p = new THREE.Vector3(P.x, P.y + 2.2, -P.n).project(g.camera), inside = Save.d.view === 2 || p.z > 1; const x = inside ? w / 2 : Math.max(70, Math.min(w - 70, (p.x * 0.5 + 0.5) * w)), y = inside ? h * 0.72 : Math.max(190, Math.min(h * 0.7, (-p.y * 0.5 + 0.5) * h)); e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;
  }
}
