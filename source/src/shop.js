/* shop.js: the kit screen. Tap anything to try it on; what you own you simply wear, the rest has a price. */
import { Save } from './save.js';
import { Purse, num } from './purse.js';
import { ALL, OUTFITS, HATS, GOGGLES, SKIS, BOARDS, WINGS, keyOf, stats } from './goods.js';
const G = window.G, A = G.Audio, $ = (i) => document.getElementById(i), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const TABS = [['skis', 'Skis', SKIS], ['boards', 'Boards', BOARDS], ['kits', 'Outfits', OUTFITS], ['hats', 'Hats', HATS], ['gogs', 'Goggles', GOGGLES], ['wings', 'Wings', WINGS], ['me', 'You', null]];
export class Shop {
  constructor(game) {
    this.g = game; this.tab = 'kits'; this.pick = null; for (const [id, name] of TABS) { const b = el('button', '', name); b.dataset.t = id; b.addEventListener('click', () => { A.fx('tap'); this.open(id); }); $('shoptabs').append(b); }
    $('shopbuy').addEventListener('click', () => this.buy());
  }
  worn(D = Save.d) { return { skis: D.ski || 's-hire', boards: D.brd || 'b-hire', kits: 'k-' + D.kit, hats: D.hat || 'h-helmet', gogs: D.gog || 'g-kit', wings: D.wing || '' }; }
  // what you would look like in the thing picked out
  trial() { const D = Save.d, o = { ...D }, p = this.pick && ALL.get(this.pick); if (this.tab === 'skis') o.board = 0; if (this.tab === 'boards') o.board = 1; if (p) this.wear(o, p); return o; }
  wear(o, p) { if (p.kind === 'ski') { o.ski = p.id; o.board = 0; } else if (p.kind === 'board') { o.brd = p.id; o.board = 1; } else if (p.kind === 'kit') o.kit = p.id; else if (p.kind === 'wing') o.wing = p.id; else if (p.kind === 'hat') { o.hat = p.id; } else o.gog = p.id; }
  open(tab = this.tab) { this.tab = tab; this.pick = null; this.g.dressMe(this.trial()); this.draw(true); }
  // leaving the shop: anything tried on and not paid for goes back on the rail
  close() { this.pick = null; const D = Save.d; this.g.kit(D.kit, D.board); }
  tap(key) { A.fx('tap'); const D = Save.d; if (Purse.owns(key)) { this.pick = null; this.wear(D, ALL.get(key)); this.g.kit(D.kit, D.board); } else { this.pick = this.pick === key ? null : key; this.g.dressMe(this.trial()); } this.draw(); }
  buy() { const p = this.pick; if (!p) return; if (!Purse.buy(p)) { A.fx('miss'); $('shopbuy').classList.remove('no'); void $('shopbuy').offsetWidth; $('shopbuy').classList.add('no'); return; } A.fx('buy'); const D = Save.d; this.wear(D, ALL.get(p)); this.pick = null; this.g.kit(D.kit, D.board); this.draw(); }
  look(g) { // a small picture of each thing, in its own colours
    if (g.kind === 'wing') return `linear-gradient(90deg,${g.c[1]} 13%,${g.c[0]} 13% 40%,${g.c[1]} 40% 60%,${g.c[0]} 60% 87%,${g.c[1]} 87%)`;
    if (g.kind === 'kit') { const k = G.KITS[g.id]; return `linear-gradient(135deg,${k.top} 46%,${k.pat ? `${k.p1} 46% 54%,${k.p2 || k.p1} 54% 62%` : `${k.trim} 46% 60%`},${k.leg} 62%)`; } if (g.kind === 'gog') { const k = G.KITS[Save.d.kit] || G.KITS.pepper; return `linear-gradient(160deg,#ffffff99,#ffffff00 42%),${g.lens || k.lens}`; }
    if (g.kind === 'hat') { const H = g.id.slice(2), k = G.KITS[Save.d.kit] || G.KITS.pepper, c = { helmet: [k.hat, k.hat], beanie: [k.hat, k.trim], santa: ['#c4202c', '#f8f6f0'], bunny: ['#f4f2ec', '#f2a0b8'], trapper: ['#5e4330', '#cdb591'], marmot: ['#9a6b3c', '#e6c894'], antlers: ['#7a5333', '#d8c3a0'], spikes: ['#ff3fa4', '#19d3c5'], horns: ['#eadfc6', '#8a6a34'], cowboy: ['#8a5a36', '#3b2415'], tophat: ['#15161a', '#a51f2b'], unicorn: ['#ffd36b', '#ff8fc6'], crown: ['#f0bd32', '#c4202c'] }[H]; return `linear-gradient(0deg,${c[1]} 30%,${c[0]} 30%)`; }
    const c = g.c || (() => { const k = G.KITS[Save.d.kit] || G.KITS.pepper; return [k.ski, k.edge, k.edge]; })(); return `linear-gradient(90deg,${c[2]} 14%,${c[1]} 14% 20%,${c[0]} 20% 78%,${c[1]} 78%)`;
  }
  draw(fresh) {
    const T = TABS.find((t) => t[0] === this.tab), me = this.tab === 'me', box = $('shoplist'), on = this.worn(), using = Save.d.board ? 'boards' : 'skis'; $('shopbal').textContent = num(Purse.has); for (const b of $('shoptabs').children) b.setAttribute('aria-pressed', b.dataset.t === this.tab); $('shopme').hidden = !me; box.classList.toggle('low', this.tab === 'skis' || this.tab === 'boards' || this.tab === 'wings'); box.hidden = me; $('shopfoot').hidden = me; if (me) return;
    if (fresh || box.dataset.t !== this.tab) { box.dataset.t = this.tab; box.textContent = ''; for (const g of T[2]) { const b = el('button'), i = el('i'), key = keyOf(g); b.dataset.k = key; i.style.background = this.look(g); b.append(i, el('span', '', g.name), el('em')); b.addEventListener('click', () => this.tap(key)); box.append(b); } box.scrollTop = 0; fresh = true; }
    for (const b of box.children) { const k = b.dataset.k, g = ALL.get(k), own = Purse.owns(k), worn = on[this.tab] === k && (this.tab === using || !(this.tab === 'skis' || this.tab === 'boards')); b.setAttribute('aria-pressed', this.pick ? this.pick === k : worn); const e = b.lastChild; e.className = own || g.need ? 'own' : 'coin'; e.textContent = own ? (worn ? 'On' : 'Yours') : g.need ? 'A prize' : num(g.price); b.classList.toggle('dear', !own && g.price > Purse.has); }
    if (fresh) { const b = [...box.children].find((b) => b.getAttribute('aria-pressed') === 'true'); if (b && b.offsetTop > box.clientHeight * 0.7) box.scrollTop = b.offsetTop - box.offsetTop - 40; } const sel = ALL.get(this.pick || on[this.tab]), gear = sel && sel.m; if (this.tab === 'wings' && !sel) { $('shopwhat').hidden = false; $('shopbars').hidden = true; $('shopwhat').textContent = 'Fly off any slope. Once you own one, a wing button appears when you have some speed or you’re in the air.'; } else $('shopwhat').hidden = !gear; $('shopbars').hidden = !gear; if (gear) { $('shopwhat').textContent = sel.what; const mine = stats(ALL.get(on[this.tab]) || sel), B = $('shopbars'); B.textContent = ''; stats(sel).forEach(([n, v], i) => { const d = el('div'), u = el('u'), f = el('b'), w = mine[i][1]; f.style.width = v * 10 + '%'; u.append(f); if (this.pick && Math.abs(v - w) > 0.15) { d.className = v > w ? 'up' : 'dn'; const m = el('s'); m.style.left = w * 10 + '%'; u.append(m); } d.append(el('span', '', n), u); B.append(d); }); }
    const buy = $('shopbuy'), p = this.pick && ALL.get(this.pick); buy.hidden = !p; if (p) { const short = p.price - Purse.has; buy.textContent = p.need ? p.need : short > 0 ? `${num(short)} more to buy this` : `Buy for ${num(p.price)}`; buy.classList.toggle('short', short > 0 || !!p.need); }
  }
}
