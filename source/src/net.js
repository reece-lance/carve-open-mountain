/* net.js: finding a friend. Two phones that know the same five letters look for each other through a handful of public meeting
   points (Nostr relays, by way of Trystero), then talk straight to each other. The meeting points never see the game, only a
   scrambled hello, and there is no server of ours. Nobody is in charge: whoever is left when somebody goes simply carries on. */
import { joinRoom, getRelaySockets } from 'trystero';
const APP = 'carve-open-mountain/1', LETTERS = 'ABCDEFGHJKMNPQRTUVWXY'; // none that look like another letter or a number
export const newCode = (n = 5) => { const b = crypto.getRandomValues(new Uint32Array(n)); return Array.from(b, (v) => LETTERS[v % LETTERS.length]).join(''); };
export const cleanCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
export const Net = {
  rooms: new Map(), on: null, gen: 0,
  // on: { join(id), leave(id), msg(kind, data, id), bad(why, code) }. You can be in more than one room at once: your own, and the one your group is in
  join(code) {
    if (this.rooms.has(code)) return; const urls = window.CARVE_RELAYS, R = { ids: new Set(), code }, live = () => this.rooms.get(code) === R; this.rooms.set(code, R);
    try {
      const room = (R.room = joinRoom({ appId: APP, password: 'carve ' + code, identity: 'none', relayConfig: urls ? { urls } : { redundancy: 9 } }, code)); if (room.ready) room.ready.catch(() => {});
      R.say = room.makeAction('say'); R.at = room.makeAction('at');
      R.say.onMessage((d, c) => { if (live() && d && typeof d === 'object' && typeof d.k === 'string') this.on.msg(d.k, d, c.peerId); });
      R.at.onMessage((d, c) => { if (!live()) return; const b = d instanceof ArrayBuffer ? d : d && d.buffer ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : null; if (b && b.byteLength % 4 === 0) this.on.msg('at', new Float32Array(b), c.peerId); });
      room.onPeerJoin((c) => { if (live()) { R.ids.add(c.peerId); this.on.join(c.peerId); } }); room.onPeerLeave((c) => { if (live()) this.lost(R, c.peerId); });
      room.onError((e) => { if (!live()) return; if (e.code === 'peer-connect-failed') this.on.bad('blocked', code); else if (e.code === 'relay-failed') this.on.bad('relay', code); });
    } catch (e) { console.warn(e); setTimeout(() => live() && this.on.bad('relay', code), 0); }
  },
  lost(R, id) { if (R.ids.delete(id) && !this.has(id)) this.on.leave(id); },
  has(id) { for (const R of this.rooms.values()) if (R.ids.has(id)) return true; return false; },
  in(code) { const R = this.rooms.get(code); return R ? [...R.ids] : []; },
  quit(code) { const R = this.rooms.get(code); if (!R) return Promise.resolve(); this.rooms.delete(code); for (const id of [...R.ids]) this.lost(R, id); try { return Promise.resolve(R.room && R.room.leave()).catch(() => {}); } catch (e) { return Promise.resolve(); } },
  // after the phone has been asleep the old lines are dead: hang up and dial again
  async renew() { const all = [...this.rooms.keys()]; await Promise.all(all.map((c) => this.quit(c))); for (const c of all) this.join(c); },
  reachable() { try { return Object.values(getRelaySockets()).some((s) => s && s.readyState === 1); } catch (e) { return false; } },
  tell(k, data, ids) { this.out('say', { ...data, k }, ids); }, send(buf, ids) { this.out('at', buf, ids); },
  out(how, what, ids) { let left = new Set(ids); for (const R of this.rooms.values()) { if (!left.size) return; const to = [...left].filter((i) => R.ids.has(i)); if (!to.length || !R[how]) continue; for (const i of to) left.delete(i); try { R[how].send(what, { target: to }).catch(() => {}); } catch (e) {} } },
};
