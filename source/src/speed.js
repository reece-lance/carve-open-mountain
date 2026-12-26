/* speed.js: how the game is running on this phone, in plain numbers, and a short test of what costs it the most. For somebody to look at, or to send in a screenshot. */
import { Save } from './save.js';
const G = window.G, $ = (i) => document.getElementById(i), wait = (ms) => new Promise((r) => setTimeout(r, ms)), f1 = (v) => (Math.round(v * 10) / 10).toFixed(1);
export class Speed {
  constructor(game) { this.g = game; $('spgo').addEventListener('click', () => this.test()); }
  open() { this.lines(); $('spout').innerHTML = ''; $('spnote').textContent = ''; }
  row(ul, a, b) { const d = document.createElement('div'), x = document.createElement('dt'), y = document.createElement('dd'); x.textContent = a; y.textContent = b; d.append(x, y); ul.append(d); }
  lines() {
    const g = this.g, R = g.beat.report(), S = g.screen, ul = $('spd'), tier = Save.d.set.quality === 'auto' ? 'Automatic ' + (g.tier + 1) : Save.d.set.quality === 'high' ? 'Best' : 'Fastest'; ul.innerHTML = ''; if (!R) this.row(ul, 'Ski for half a minute first', ''); else {
      this.row(ul, 'Pictures a second', f1(1000 / R.mean) + (g.capped ? ' (held at 30)' : '')); this.row(ul, 'Late ones', f1(R.late * 100) + '%'); this.row(ul, 'Pauses you’d notice', String(R.bad)); this.row(ul, 'Longest', Math.round(R.most) + ' ms'); this.row(ul, 'Our sums', f1(R.own) + ', ' + f1(R.own95) + ', ' + Math.round(R.ownMost) + ' ms'); }
    this.row(ul, 'Sharpness', S.px.toFixed(2) + ' of ' + S.out.toFixed(2)); this.row(ul, 'Quality', tier); this.row(ul, 'Screen', S.w + ' × ' + S.h + ' at ' + (window.devicePixelRatio || 1)); this.row(ul, 'Version', ($('upd').textContent.match(/\d\d? \w+ \d{4} at [\d:]+/) || [''])[0].replace(/ \d{4} at/, ','));
  }
  async test() {
    const g = this.g, gl = g.r.getContext(), S = g.screen, b = new Uint8Array(4), ul = $('spout'), F = g.forest, was = S.px, out = [], all = []; if (this.busy) return; this.busy = true; $('spgo').disabled = true; $('spnote').textContent = 'Testing. Give it ten seconds.'; ul.innerHTML = '';
    // draw, then ask for one dot back: the answer cannot come until everything has been drawn
    const time = async () => { const L = []; for (let i = 0; i < 9; i++) { const t = performance.now(); g.render(0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); L.push(performance.now() - t); } await wait(30); L.sort((p, q) => p - q); return L[4]; }, hide = (list) => { const L = list.filter((o) => o && o.visible); for (const o of L) o.visible = false; return () => { for (const o of L) o.visible = true; }; };
    try { await time(); const full = await time(); out.push(['Everything', full]); S.at(1); out.push(['At sharpness 1', await time()]); S.at(S.out); out.push(['As sharp as it goes', await time()]); S.at(was);
      { const M = g.r.shadowMap, a = M.autoUpdate; M.autoUpdate = false; out.push(['Without shadows', await time()]); M.autoUpdate = a; }
      const without = async (name, list) => { const back = hide(list); out.push([name, await time()]); back(); }; await without('Without trees', [...F.z, ...F.a, ...F.b, ...F.c, ...[...F.far.values()], ...[...F.blocks.values()].map((q) => q.m)]); await without('Without the snow', [g.ground.g]); await without('Without far mountains', [g.ground.far]); g.scene.traverse((o) => { if (o.isSkinnedMesh || (o.isInstancedMesh && /^suit/.test(o.material.customProgramCacheKey ? o.material.customProgramCacheKey() : ''))) all.push(o); }); await without('Without people', all); await without('Without buildings', [...g.town.tiles.values()]); await without('Nothing at all', g.scene.children.filter((o) => !o.isLight)); this.last = out;
      for (const [k, v] of out) this.row(ul, k, f1(v) + ' ms'); $('spnote').textContent = 'Done. A screenshot of this shows what your phone finds hardest.'; } catch (e) { $('spnote').textContent = 'That didn’t work: ' + String(e && e.message).slice(0, 90); } S.at(was); g.render(0); this.busy = false; $('spgo').disabled = false;
  }
}
