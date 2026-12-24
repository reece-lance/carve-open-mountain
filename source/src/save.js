/* save.js: progress lives in this browser. Opened inside Claude by somebody signed in, a copy also goes to their own private
   corner of the page's storage, so phone and laptop share it. Two copies are merged, never overwritten. */
const KEY = 'carve.open.v1';
const fresh = () => ({ v: 1, at: 0, pos: null, hour: 12.3, kit: 'pepper', board: 0, wool: 0, pony: 0, bare: 0, skin: 1, view: 0, set: { music: true, sfx: true, quality: 'auto', weather: 'auto', level: 1, slides: true }, races: {}, runs: {}, lifts: {}, goals: {}, seen: {}, park: 0, tot: { drop: 0, dist: 0, top: 0, slides: 0, buried: 0, crashes: 0, spins: 0, skill: 0, chain: 0 } });
export function merge(a, b) {
  const n = (b.at || 0) > (a.at || 0) ? b : a, o = n === b ? a : b, f = fresh(), out = { ...f, ...n, set: { ...f.set, ...n.set }, goals: { ...o.goals, ...n.goals }, seen: { ...o.seen, ...n.seen }, runs: { ...o.runs, ...n.runs }, lifts: { ...o.lifts, ...n.lifts }, races: {}, tot: {}, park: Math.max(a.park || 0, b.park || 0) };
  for (const k of new Set([...Object.keys(a.races || {}), ...Object.keys(b.races || {})])) { const p = (a.races || {})[k], q = (b.races || {})[k]; out.races[k] = p && q ? { t: Math.min(p.t, q.t), place: Math.min(p.place, q.place) } : p || q; }
  for (const k in f.tot) out.tot[k] = Math.max((a.tot || {})[k] || 0, (b.tot || {})[k] || 0); return out;
}
export const Save = {
  d: fresh(), db: null,
  load() { try { const t = localStorage.getItem(KEY); if (t) this.d = merge(fresh(), JSON.parse(t)); } catch (e) {} this.join(); },
  async join() { try { const c = window.claude; if (!c || !c.use) return; const [db, user] = await Promise.all([c.use('db'), c.use('user')]); if (!db || !user) return; const id = await user.id(); if (!id) return; this.db = db; this.id = id; const s = await this.doc().get(); if (s.metadata && s.metadata.fromCache && !s.exists) return; if (s.exists) { const pos = this.used ? this.d.pos : null; this.d = merge(this.d, s.data()); if (pos) this.d.pos = pos; this.local(); if (this.onchange) this.onchange(); } } catch (e) { this.db = null; } },
  doc() { return this.db.doc('data/users/' + this.id + '/open'); },
  local() { try { localStorage.setItem(KEY, JSON.stringify(this.d)); } catch (e) {} },
  save() { this.used = true; this.d.at = Date.now(); this.local(); clearTimeout(this.t); this.t = setTimeout(() => this.push(), 1500); },
  async push() { if (!this.db || this.busy) { this.again = !!this.db; return; } this.busy = true; try { await this.doc().set(JSON.parse(JSON.stringify(this.d))); } catch (e) {} this.busy = false; if (this.again) { this.again = false; this.push(); } },
};
