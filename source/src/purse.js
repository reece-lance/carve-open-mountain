/* purse.js: points are money. What you have ever earned and ever spent are kept apart, and only ever go up, so two copies of a save
   can be put together without inventing a balance that was never there. */
import { Save } from './save.js';
import { ALL } from './goods.js';
const G = window.G, { clamp } = G, START = 500;
export const num = (v) => Math.round(v).toLocaleString('en-GB');
export const Purse = {
  get has() { const T = Save.d.tot; return Math.max(0, START + (T.earn || 0) - (T.spent || 0)); },
  earn(n) { n = Math.round(n); if (n > 0) { Save.d.tot.earn = (Save.d.tot.earn || 0) + n; Save.save(); } return n; },
  pay(n) { n = Math.round(n); if (n > this.has) return false; if (n > 0) { Save.d.tot.spent = (Save.d.tot.spent || 0) + n; Save.save(); } return true; },
  owns(key) { const g = ALL.get(key); return !!g && ((!g.price && !g.need) || !!(Save.d.own || {})[key]); },
  buy(key) { const g = ALL.get(key); if (!g || this.owns(key)) return !!g; if (g.need || !this.pay(g.price)) return false; (Save.d.own = Save.d.own || {})[key] = 1; Save.save(); return true; },
  // what things cost. a lift goes by how high it takes you, a jump across the map by how far
  fare(l) { return l.kind === 'magic_carpet' ? 5 : Math.round((12 + Math.max(0, l.yb - l.ya) / 16 + (l.air === 3 ? 15 : l.air === 2 ? 5 : 0)) / 5) * 5; },
  trip(s, x, n, up) { return clamp(Math.round((45 + Math.hypot(x - s.x, n - s.n) / 70 + Math.max(0, up) / 14) / 10) * 10, 50, 200); },
  // a race pays by level and place, more on a longer course and much more the first time you win it at that level
  // out of thirty-two: something for the first sixteen
  crowd(place, level, len, first, again) { return Math.round(([220, 420, 800][level] || 220) * Math.max(0, 1 - (place - 1) / 16) ** 1.4 * clamp(len / 3200, 0.8, 1.7) * (first ? 1.6 : 1) * Math.max(0.35, 0.8 ** again) / 5) * 5; },
  prize(place, level, len, first, again) { return Math.round((([65, 140, 300][level] || 65) * ([1, 0.5, 0.28, 0.1][place - 1] || 0) * clamp(len / 1400, 0.6, 1.35) * (first ? 2 : 1) * Math.max(0.3, 0.75 ** again)) / 5) * 5; },
  piste: { green: 10, blue: 15, red: 25, black: 40 },
};
