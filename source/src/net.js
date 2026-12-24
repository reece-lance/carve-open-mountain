/* net.js: finding a friend. Two phones that know the same five letters look for each other through a handful of public meeting
   points (Nostr relays, by way of Trystero), then talk straight to each other. The meeting points never see the game, only a
   scrambled hello, and there is no server of ours. If a network will not let the two phones talk directly, the same messages go
   the long way round (post.js). Nobody is in charge: whoever is left when somebody goes simply carries on. */
import { joinRoom, getRelaySockets } from 'trystero'; import { Post } from './post.js';
const BROKERS = ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt', 'wss://public:public@public.cloud.shiftr.io/', 'wss://mqtt.eclipseprojects.io/mqtt'], GRACE = 5000; // how long a direct line gets before we settle for the long way
const ME = Array.from(crypto.getRandomValues(new Uint8Array(8)), (v) => v.toString(16).padStart(2, '0')).join(''); // who I am for as long as this page is open, whichever way the messages come
const APP = 'carve-open-mountain/1', LETTERS = 'ABCDEFGHJKMNPQRTUVWXY'; // none that look like another letter or a number
export const newCode = (n = 5) => { const b = crypto.getRandomValues(new Uint32Array(n)); return Array.from(b, (v) => LETTERS[v % LETTERS.length]).join(''); };
export const cleanCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
export const Net = {
  rooms: new Map(), on: null, gen: 0, post: null,
  // on: { join(id), leave(id), msg(kind, data, id), bad(why, code) }. You can be in more than one room at once: your own, and the one your group is in
  join(code) {
    if (this.rooms.has(code)) return; const urls = window.CARVE_RELAYS, R = { ids: new Map(), names: new Map(), far: new Map(), code } /* ids: person to line, names: line to person */, live = () => this.rooms.get(code) === R; this.rooms.set(code, R); this.mail(code);
    if (typeof RTCPeerConnection === 'undefined') return; // this browser cannot do direct lines at all
    try {
      const room = (R.room = joinRoom({ appId: APP, password: 'carve ' + code, identity: 'none', relayConfig: urls ? { urls } : { redundancy: 9 } }, code)); if (room.ready) room.ready.catch(() => {});
      R.say = room.makeAction('say'); R.at = room.makeAction('at');
      R.say.onMessage((d, c) => { if (!live() || !d || typeof d !== 'object' || typeof d.k !== 'string') return; if (d.k === '#') { const u = String(d.u).slice(0, 24); if (u === ME) return; R.names.set(c.peerId, u); R.ids.set(u, c.peerId); this.on.join(u); return; } const u = R.names.get(c.peerId); if (u) this.on.msg(d.k, d, u); });
      R.at.onMessage((d, c) => { if (!live()) return; const b = d instanceof ArrayBuffer ? d : d && d.buffer ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : null; const u = R.names.get(c.peerId); if (u && b && b.byteLength % 4 === 0) this.on.msg('at', new Float32Array(b), u); });
      room.onPeerJoin((c) => { if (live()) R.say.send({ k: '#', u: ME }, { target: c.peerId }).catch(() => {}); }); room.onPeerLeave((c) => { const u = R.names.get(c.peerId); R.names.delete(c.peerId); if (live() && u && R.ids.get(u) === c.peerId) this.lost(R, u); });
      room.onError((e) => { if (!live()) return; if (e.code === 'peer-connect-failed') this.on.bad('blocked', code); else if (e.code === 'relay-failed') this.on.bad('relay', code); });
    } catch (e) { console.warn(e); setTimeout(() => live() && this.on.bad('relay', code), 0); }
  },
  // the long way round: always listening, only used for people we have no direct line to
  mail(code) {
    if (!this.post) { this.post = new Post(window.CARVE_POST || BROKERS, ME, (c, id, kind, d) => this.letter(c, id, kind, d)); setInterval(() => this.sweep(), 1000); } this.post.want = new Set(this.rooms.keys()); this.post.join(code).catch(() => {});
  },
  letter(code, id, kind, d) {
    const R = this.rooms.get(code); if (!R) return; const now = performance.now(); let f = R.far.get(id); if (kind === 'bye') { if (f) { R.far.delete(id); if (f.on && !this.keep(id)) this.on.leave(id); } return; }
    if (!f) R.far.set(id, (f = { first: now, on: false })); f.last = now; if (kind === 'here') return; if (!f.on) { f.on = true; if (!this.direct(id)) this.on.join(id); } this.on.msg(kind === 'at' ? 'at' : d.k, d, id);
  },
  sweep() { const now = performance.now(); for (const R of this.rooms.values()) for (const [id, f] of R.far) { if (now - f.last > 13000) { R.far.delete(id); if (f.on && !this.keep(id)) this.on.leave(id); } else if (!f.on && now - f.first > GRACE) { f.on = true; if (!this.direct(id)) this.on.join(id); } } },
  direct(id) { for (const R of this.rooms.values()) if (R.ids.has(id)) return true; return false; },
  lost(R, id) { if (!R.ids.delete(id)) return; for (const Q of this.rooms.values()) { const f = Q.far.get(id); if (f) { f.on = true; f.last = Math.min(f.last, performance.now() - 7000); } } if (!this.has(id)) this.on.leave(id); }, // still in the post? then carry on that way
  keep(id) { if (this.direct(id)) return true; let k = false; for (const R of this.rooms.values()) { const f = R.far.get(id); if (f) k = f.on = true; } return k; }, // still about in another room?
  has(id) { if (this.direct(id)) return true; for (const R of this.rooms.values()) { const f = R.far.get(id); if (f && f.on) return true; } return false; },
  in(code) { const R = this.rooms.get(code); return R ? [...new Set([...R.ids.keys(), ...[...R.far].filter(([, f]) => f.on).map(([i]) => i)])] : []; },
  quit(code) { const R = this.rooms.get(code); if (!R) return Promise.resolve(); this.rooms.delete(code); if (this.post) { this.post.want = new Set(this.rooms.keys()); this.post.quit(code); } for (const id of new Set([...R.ids.keys(), ...R.far.keys()])) { const was = R.ids.has(id) || R.far.get(id).on; if (was && !this.keep(id)) this.on.leave(id); } R.ids.clear(); R.names.clear(); R.far.clear(); try { return Promise.resolve(R.room && R.room.leave()).catch(() => {}); } catch (e) { return Promise.resolve(); } },
  // after the phone has been asleep the old lines are dead: hang up and dial again
  async renew() { if (this.post) this.post.redial(); const all = [...this.rooms.keys()]; await Promise.all(all.map((c) => this.quit(c))); for (const c of all) this.join(c); },
  reachable() { try { if (this.post && this.post.up) return true; return Object.values(getRelaySockets()).some((s) => s && s.readyState === 1); } catch (e) { return false; } },
  tell(k, data, ids) { this.out('say', { ...data, k }, ids); }, send(buf, ids) { this.out('at', buf, ids); },
  out(how, what, ids) { let left = new Set(ids); for (const R of this.rooms.values()) { if (!left.size) return; const to = [...left].filter((i) => R.ids.has(i)); if (!to.length || !R[how]) continue; for (const i of to) left.delete(i); try { R[how].send(what, { target: to.map((i) => R.ids.get(i)) }).catch(() => {}); } catch (e) {} }
    if (left.size && this.post) for (const [code, R] of this.rooms) { const to = [...left].filter((i) => R.far.has(i)); if (!to.length) continue; for (const i of to) left.delete(i); this.post[how](code, what, to); } },
};
