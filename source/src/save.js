/* save.js: progress lives in this browser. Opened inside Claude by somebody signed in, a copy also goes to their own private
   corner of the page's storage, so phone and laptop share it. Two copies are merged, never overwritten. */
const KEY = 'carve.open.v1';
const fresh = () => ({ v: 1, at: 0, pos: null, hour: 12.3, kit: 'pepper', board: 0, wool: 0, pony: 0, bare: 0, skin: 1, view: 0, set: { music: true, sfx: true, quality: 'auto', weather: 'auto', level: 1, slides: true }, races: {}, runs: {}, lifts: {}, goals: {}, seen: {}, stunt: {}, finds: {}, park: 0, tot: { drop: 0, dist: 0, top: 0, slides: 0, buried: 0, crashes: 0, spins: 0, skill: 0, chain: 0, earn: 0, spent: 0, jobs: 0 } });
// the first evening's points came far too easily: they count for a tenth of what they did, and everybody starts with a little cash
// scores were made a good deal harder to come by on Christmas Day, so old bests come down to the same scale. money and everything bought with it stays
function harder(D) { if (!D || D.coin !== 1) return D; D.coin = 2; const T = D.tot; T.skill = Math.round((T.skill || 0) * 0.25); T.chain = Math.round((T.chain || 0) * 0.2); D.park = Math.round((D.park || 0) * 0.2); return D; }
export function settle(D) { if (!D) return D; if (D.coin) return harder(D); D.coin = 1; const T = D.tot; T.skill = Math.round((T.skill || 0) / 12); T.chain = Math.round((T.chain || 0) / 12); D.park = Math.round((D.park || 0) / 12); T.earn = T.spent = 0; D.own = D.own || {}; const n = Object.keys(D.goals || {}).length; for (const [k, v] of [['k-patrol', 5], ['k-neon', 10], ['k-summit', 15]]) if (n >= v || D.kit === k.slice(2)) D.own[k] = 1; /* prizes already won stay yours */ D.hat = D.wool ? 'h-beanie' : 'h-helmet'; D.gog = 'g-kit'; D.ski = 's-hire'; D.brd = 'b-hire'; return harder(D); }
export function merge(a, b) {
  settle(a); settle(b);
  const n = (b.at || 0) > (a.at || 0) ? b : a, o = n === b ? a : b, f = fresh(), out = { ...f, ...n, set: { ...f.set, ...n.set }, own: { ...o.own, ...n.own }, wins: { ...o.wins, ...n.wins }, goals: { ...o.goals, ...n.goals }, finds: { ...o.finds, ...n.finds }, seen: { ...o.seen, ...n.seen }, runs: { ...o.runs, ...n.runs }, lifts: { ...o.lifts, ...n.lifts }, races: {}, tot: {}, stunt: {}, park: Math.max(a.park || 0, b.park || 0) };
  for (const k of new Set([...Object.keys(a.races || {}), ...Object.keys(b.races || {})])) { const p = (a.races || {})[k], q = (b.races || {})[k]; out.races[k] = p && q ? { t: Math.min(p.t, q.t), place: Math.min(p.place, q.place) } : p || q; }
  for (const s of [a.stunt, b.stunt]) for (const k in s || {}) if (s[k] > (out.stunt[k] || 0)) out.stunt[k] = s[k];
  for (const k in f.tot) out.tot[k] = Math.max((a.tot || {})[k] || 0, (b.tot || {})[k] || 0); return out;
}
export const Save = {
  d: fresh(), db: null,
  load() { try { const t = localStorage.getItem(KEY); this.had = !!t; if (t) this.d = merge(fresh(), JSON.parse(t)); } catch (e) {} this.join(); },
  // put on the Home Screen, the game has a cupboard of its own and starts empty. but both can see this shelf, on most phones, so a spare copy is left there
  async find() { if (this.had || !window.caches) return; try { const c = await caches.open('carve-save'), r = await c.match('save'); if (r) { const o = JSON.parse(await r.text()); if (o && o.d && o.d.v === 1) { this.d = merge(fresh(), o.d); if (o.g) localStorage.setItem('carve.open.ghosts', o.g); this.local(); } } } catch (e) {} },
  spare() { if (!window.caches || this.st) return; this.st = setTimeout(async () => { this.st = 0; try { const c = await caches.open('carve-save'); await c.put('save', new Response(JSON.stringify({ d: this.d, g: localStorage.getItem('carve.open.ghosts') }))); } catch (e) {} }, 4000); },
  async join() { try { const c = window.claude; if (!c || !c.use) return; const [db, user] = await Promise.all([c.use('db'), c.use('user')]); if (!db || !user) return; const id = await user.id(); if (!id) return; this.db = db; this.id = id; const s = await this.doc().get(); if (s.metadata && s.metadata.fromCache && !s.exists) return; if (s.exists) { const pos = this.used ? this.d.pos : null; this.d = merge(this.d, s.data()); if (pos) this.d.pos = pos; this.local(); if (this.onchange) this.onchange(); } } catch (e) { this.db = null; } },
  doc() { return this.db.doc('data/users/' + this.id + '/open'); },
  local() { try { localStorage.setItem(KEY, JSON.stringify(this.d)); } catch (e) {} },
  save() { this.used = true; this.d.at = Date.now(); this.local(); this.spare(); clearTimeout(this.t); this.t = setTimeout(() => this.push(), 1500); },
  // everything, squeezed into a line of text that can be sent to yourself and put back anywhere
  async code() { const D = this.d, o = { ...D, pos: null }; delete o.net; /* who you are to your friends stays with this phone */ const z = new Response(new Blob([JSON.stringify(o)]).stream().pipeThrough(new CompressionStream('deflate-raw'))), b = new Uint8Array(await z.arrayBuffer()); let t = ''; for (const c of b) t += String.fromCharCode(c); return 'C1' + btoa(t).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
  // put one back. nothing is lost by it: the two are joined, and the better of each thing is kept
  async restore(text) {
    const m = /C1([A-Za-z0-9_-]{40,60000})/.exec(String(text).replace(/\s+/g, '')); if (!m) return false; try { const s = atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), b = Uint8Array.from(s, (c) => c.charCodeAt(0)), r = new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))), o = JSON.parse(await r.text()); if (!o || o.v !== 1 || typeof o.tot !== 'object') return false; const f = fresh(), clean = {}; for (const k of [...Object.keys(f), 'coin', 'own', 'wins', 'hat', 'gog', 'ski', 'brd', 'hair', 'pals', 'wing', 'mine']) if (k in o && typeof o[k] === typeof (k in f && f[k] !== null ? f[k] : o[k])) clean[k] = o[k]; for (const k in clean.tot) if (!Number.isFinite(clean.tot[k])) delete clean.tot[k]; for (const k in clean.stunt || {}) if (!Number.isFinite(clean.stunt[k])) delete clean.stunt[k]; clean.at = Date.now() + 1; const net = this.d.net, pos = this.d.pos; this.d = merge(this.d, clean); if (net) this.d.net = net; this.d.pos = pos; this.save(); if (this.onchange) this.onchange(); return true; } catch (e) { return false; }
  },
  async push() { if (!this.db || this.busy) { this.again = !!this.db; return; } this.busy = true; try { await this.doc().set(JSON.parse(JSON.stringify(this.d))); } catch (e) {} this.busy = false; if (this.again) { this.again = false; this.push(); } },
};
