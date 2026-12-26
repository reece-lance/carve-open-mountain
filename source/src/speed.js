/* speed.js: how the game is running on this phone, in plain numbers, and a short test of what costs it the most. For somebody to look at, or to send in a screenshot. */
import { Save } from './save.js';
const G = window.G, $ = (i) => document.getElementById(i), wait = (ms) => new Promise((r) => setTimeout(r, ms)), f1 = (v) => (Math.round(v * 10) / 10).toFixed(1);
export class Speed {
  constructor(game) { this.g = game; $('spgo').addEventListener('click', () => this.test()); }
  open() { this.lines(); $('spout').innerHTML = ''; $('spnote').textContent = ''; }
  row(ul, a, b) { const d = document.createElement('div'), x = document.createElement('dt'), y = document.createElement('dd'); x.textContent = a; y.textContent = b; d.append(x, y); ul.append(d); }
  lines() {
    const g = this.g, R = g.beat.report(), S = g.screen, ul = $('spd'), tier = Save.d.set.quality === 'auto' ? 'Automatic ' + (g.tier + 1) : Save.d.set.quality === 'high' ? 'Best' + (g.give ? ', eased ' + g.give : '') : 'Fastest'; ul.innerHTML = ''; if (!R) this.row(ul, 'Ski for half a minute first', ''); else {
      this.row(ul, 'Pictures a second', f1(1000 / R.mean) + (g.capped ? ' (held at 30)' : '')); this.row(ul, 'Late ones', f1(R.late * 100) + '%'); this.row(ul, 'Pauses you’d notice', String(R.bad)); this.row(ul, 'Longest', Math.round(R.most) + ' ms'); this.row(ul, 'Our sums', f1(R.own) + ', ' + f1(R.own95) + ', ' + Math.round(R.ownMost) + ' ms'); }
    this.row(ul, 'Sharpness', S.px.toFixed(2) + ' of ' + S.out.toFixed(2)); this.row(ul, 'Quality', tier); this.row(ul, 'Screen', S.w + ' × ' + S.h + ' at ' + (window.devicePixelRatio || 1)); this.row(ul, 'Version', ($('upd').textContent.match(/\d\d? \w+ \d{4} at [\d:]+/) || [''])[0].replace(/ \d{4} at/, ','));
  }
  // three pictures for every one that is shown, for a second or so: the phone has to run flat out, so what comes back is how long a picture really takes, whichever part of the phone is the slow one
  async test() {
    const g = this.g, gl = g.r.getContext(), S = g.screen, ul = $('spout'), F = g.forest, was = S.px, looks = S.looks, out = [], all = [], N = 3; if (this.busy) return; this.busy = true; $('spgo').disabled = true; $('spnote').textContent = 'Testing. Give it twenty seconds.'; ul.innerHTML = '';
    const frame = () => new Promise((r) => requestAnimationFrame(r)), time = async () => { let t = 0, own = 0; for (let i = 0; i < 24; i++) { const a = await frame(); if (i === 6) { t = a; own = 0; } const b = performance.now(); for (let k = 0; k < N; k++) g.render(0); own += performance.now() - b; } return [((await frame()) - t) / 18 / N, own / 18 / N]; }, hide = (list) => { const L = list.filter((o) => o && o.visible); for (const o of L) o.visible = false; return () => { for (const o of L) o.visible = true; }; };
    try { S.at(Math.min(2, S.out), true); await time(); const row = async (name) => out.push([name, ...(await time())]); await row('Everything'); S.at(S.out, true); await row('Sharpest'); S.at(1, true); await row('Softest'); S.at(Math.min(2, S.out)); S.looks = 4; S.at(S.px, true); await row('Smoother edges'); S.looks = 0; S.at(S.px, true); await row('Rough edges'); S.looks = looks; S.at(S.px, true);
      { const M = g.r.shadowMap, a = M.autoUpdate; M.autoUpdate = false; await row('Without shadows'); M.autoUpdate = a; }
      const without = async (name, list) => { const back = hide(list); await row(name); back(); }; await without('Without trees', [...F.z, ...F.a, ...F.b, ...F.c, ...[...F.far.values()], ...[...F.blocks.values()].map((q) => q.m)]); await without('Without snow', [g.ground.g]); await without('No far mountains', [g.ground.far]); g.scene.traverse((o) => { if (o.isSkinnedMesh || (o.isInstancedMesh && /^suit/.test(o.material.customProgramCacheKey ? o.material.customProgramCacheKey() : ''))) all.push(o); }); await without('Without people', all); await without('Without buildings', [...g.town.tiles.values()]); await without('Nothing at all', g.scene.children.filter((o) => !o.isLight)); this.last = out;
      for (const [k, v, o] of out) this.row(ul, k, f1(v) + ' ms (' + f1(o) + ')'); $('spnote').textContent = 'Done. A screenshot of this shows what your phone finds hardest.'; } catch (e) { $('spnote').textContent = 'That didn’t work: ' + String(e && e.message).slice(0, 90); } S.looks = looks; S.at(was, true); g.render(0); this.busy = false; $('spgo').disabled = false;
  }
}
