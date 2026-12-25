/* friends.js: other real people on the mountain. Everybody runs their own whole game and tells the others where they are fifteen
   times a second, so there is no host: when somebody goes, the rest carry on exactly as they were. What is shared: where people
   are, their kit, falls, lifts (friends share a chair, and one skipping takes everybody up), the time of day, the weather, and
   avalanches. What is not: the other skiers, who are different on every phone. */
import { ALL, WOOL } from './goods.js';
import * as THREE from 'three';
import { Net, newCode, cleanCode } from './net.js'; import { Save } from './save.js'; import { Doll } from './doll.js'; import { DT, ducking } from './ride.js';
const G = window.G, { clamp, lerp, wrap, smooth } = G, $ = (i) => document.getElementById(i), V = (x, y, z) => new THREE.Vector3(x, y, z);
const N = 24, LATE = 0.13, MOST = 4, HUES = ['#17a2d8', '#d8409a', '#b04ad6', '#2f9e4f'], num = (v, a, b, d = 0) => (Number.isFinite(v) ? clamp(v, a, b) : d), word = (s, n) => String(s === undefined || s === null ? '' : s).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
const BIT = { air: 1, sw: 2, grab: 4, down: 8, rail: 16, rise: 32, hop: 64, caught: 128, poling: 256, flapping: 512, hold: 1024, away: 2048, wing: 4096 };

export class Friends {
  constructor(game) { this.g = game; this.all = new Map(); this.asks = []; this.trust = new Set(); this.t = 0; this.st = 'off'; this.buf = new Float32Array(N); this.ui(); }
  get me() { const D = Save.d; D.net = D.net || {}; if (!D.net.code) D.net.code = newCode(); if (!D.net.tag) D.net.tag = newCode(8); return D.net; }
  get mates() { return [...this.all.values()].filter((m) => m.ok); }
  get on() { for (const m of this.all.values()) if (m.ok) return true; return false; }
  name() { return word(this.me.name, 14) || 'Skier'; }
  look() { const D = Save.d; return { kit: D.kit, wool: WOOL.has(D.hat) ? 1 : 0, hat: D.hat, gog: D.gog, ski: D.ski, brd: D.brd, hair: D.hair | 0, pony: D.pony | 0, bare: D.bare | 0, skin: D.skin | 0, board: D.board | 0, wing: D.wing || '' }; }

  /* ---------- meeting ---------- */
  // Everybody has a room of their own, named after their code, and waits there. A group lives in one of its members' rooms, and
  // carries on there when that person drops out, in case it was only a tunnel; if they choose to go, the rest move to another's.
  get ids() { return this.mates.map((m) => m.id); }
  wait() { Net.on = Net.on || { join: (id) => this.joined(id), leave: (id) => this.left(id), msg: (k, d, id) => this.hear(k, d, id), bad: (w, c) => this.bad(w, c) }; if (this.st === 'off') this.st = 'wait'; this.group = this.group || this.me.code; Net.join(this.me.code); }
  ask(code) {
    code = cleanCode(code); if (code.length !== 5) return this.note('A code is five letters.'); if (code === this.me.code) return this.note('That’s your own code. Your friend needs to type it in.'); { const k = this.asks.find((m) => m.code === code); if (k) return this.accept(k); } this.wait(); this.stop(); this.wanted = code; this.st = 'ask'; this.note('Looking for your friend…'); Net.join(code); for (const id of Net.in(code)) this.hi(id);
    const slow = (n) => { this.lt = setTimeout(() => { if (this.st !== 'ask' || Net.in(code).length) return; this.note(!Net.reachable() ? 'Can’t reach the meeting point. Check your signal.' : n ? 'Still nothing. Is your friend’s game open, on this same page? If it is, check you both have signal.' : 'Still looking. Your friend needs the game open, on this same page.'); slow(n + 1); }, n ? 14000 : 9000); }; slow(0); this.show();
  }
  stop() { clearTimeout(this.lt); const w = this.wanted; this.wanted = null; if (this.st === 'ask') { this.st = 'wait'; if (w && w !== this.me.code && w !== this.group) Net.quit(w); } this.note(''); }
  bad(w, code) { if (this.on || Net.in(code).length) return; const mine = this.st === 'ask' && code === this.wanted; if (w === 'blocked') this.note((mine ? 'Found your friend' : 'A friend tried to join') + ', but one of your networks won’t let the phones connect. Try Wi-Fi on both.'); else if (mine) this.note('Can’t reach the meeting point. Check your signal, or play at reece-lance.github.io/carve-open-mountain.'); }
  hi(id) { Net.tell('hi', { v: 1, name: this.name(), code: this.me.code, tag: this.me.tag, look: this.look(), want: this.wanted || '' }, [id]); }
  joined(id) { if (!this.all.has(id)) this.all.set(id, { id, ok: false, name: 'A friend', q: [], look: null }); this.hi(id); if (this.st === 'ask' && Net.in(this.wanted).includes(id)) this.note('Found them. Waiting for a yes…'); this.show(); }
  part(m) { if (m.sail) { m.sail.parent.remove(m.sail); m.sail = null; } if (m.sk) m.sk.remove(); if (m.el) m.el.remove(); m.sk = m.el = m.doll = m.lift = null; m.v = null; m.q = []; m.ok = false; m.t0 = m.lag = m.d = m.sent = undefined; }
  left(id) { const m = this.all.get(id); if (!m) return; const was = m.ok; this.part(m); this.all.delete(id); this.asks = this.asks.filter((a) => a !== m); if (was) this.gone(m); else if (this.st === 'ask' && !Net.in(this.wanted).length) this.note('Lost them. Still looking…'); this.show(); this.banner(); }
  gone(m) { this.g.say(m.name + ' has gone', this.on ? '' : 'You carry on from here'); if (!this.on) { this.st = 'wait'; this.group = this.me.code; } } // the room they were in stays open, so they are back at once if it was only their signal
  hear(k, d, id) {
    let m = this.all.get(id); if (!m) { this.joined(id); m = this.all.get(id); } if (k === 'at') { if (m.ok) this.heardAt(m, d); return; }
    if (k === 'hi') {
      m.name = word(d.name, 14) || 'A friend'; m.code = cleanCode(d.code); m.tag = word(d.tag, 12); m.look = this.dress(d.look); const want = cleanCode(d.want); if (m.ok) return;
      if (this.trust.has(m.tag) || (want && this.wanted === m.code)) return this.accept(m); // back again, or you have both typed each other's code
      if (want && want !== m.code && (want === this.me.code || want === this.group) && !this.asks.includes(m)) { if (this.mates.length + 1 >= MOST) return Net.tell('no', { full: 1 }, [id]); this.asks.push(m); this.banner(); G.Audio.fx('beep', 1); } this.show(); return;
    }
    if (k === 'no') { if (this.st === 'ask') { this.stop(); this.note(d.full ? 'Their group is full: four at most.' : m.name + ' said not now.'); this.show(); } return; }
    if (k === 'ok') { // you are in, and these are the others
      const asked = this.st === 'ask' && Net.in(this.wanted).includes(id); if (!m.tag || !(asked || this.trust.has(m.tag) || m.ok)) return; if (m.sent === undefined) this.yes(m); const n = m.sent, N2 = num(d.n, 0, 9), theirs = cleanCode(d.group), fresh = !this.on; this.trust.add(m.tag); for (const t of Array.isArray(d.with) ? d.with.slice(0, 4) : []) this.trust.add(word(t, 12)); clearTimeout(this.lt); const wanted = this.wanted; this.wanted = null; if (theirs.length === 5 && theirs !== this.group && (N2 > n || (N2 === n && theirs < this.group) )) this.shift(theirs, m); this.meet(m); for (const o of this.all.values()) if (o.tag && this.trust.has(o.tag)) this.meet(o); this.tidy(); if (asked && fresh) this.g.friendsIn(m); return;
    }
    if (!m.ok) return; if (k === 'move') { const c = cleanCode(d.group); for (const t of Array.isArray(d.with) ? d.with.slice(0, 4) : []) this.trust.add(word(t, 12)); if (c.length === 5) { this.group = c; Net.join(c); this.tidy(); } this.show(); }
    else if (k === 'and') { this.trust.add(word(d.tag, 12)); for (const o of this.all.values()) if (o.tag === d.tag) this.meet(o); this.asks = this.asks.filter((a) => a.tag !== d.tag); this.banner(); }
    else if (k === 'bye') { this.trust.delete(m.tag); const own = m.code === this.group; this.part(m); this.gone(m); if (own && this.on) { const next = [this.me, ...this.mates].sort((a, b) => (a.tag < b.tag ? -1 : 1))[0].code; this.group = next; Net.join(next); } this.tidy(); this.show(); }
    else if (k === 'look') { m.look = this.dress(d.look); if (d.name) m.name = word(d.name, 14) || m.name; if (m.sk) { m.sk.remove(); m.sk = null; } this.show(); }
    else if (k === 'fall') m.fall = { vx: num(d.vx, -60, 60), vy: num(d.vy, -60, 60), vn: num(d.vn, -60, 60), spinV: num(d.sv, -20, 20), flipV: num(d.fv, -20, 20), hit: num(d.hit, 0, 40), trip: num(d.trip, 0, 1) };
    else if (k === 'stunt') this.g.stunts.heard(m, d); else if (k === 'race') this.g.together.hear(m, d); else if (k === 'skip') this.g.friendSkip(this.g.M.lifts[d.l | 0], m); else if (k === 'sky') this.sky(d); else if (k === 'slide') { const S = this.g.slides, x = num(d.x, -5400, 5400), n = num(d.n, -4200, 4200); if (Save.d.set.slides && !(S.live && !S.live.end)) { S.start(x, n, num(d.size, 0.3, 1.5, 1)); if (Math.hypot(x - this.g.me.s.x, n - this.g.me.s.n) < 260) S.fresh = true; else this.g.say('Avalanche', 'Set off by ' + m.name); S.theirs = true; } }
  }
  accept(m) { const others = this.ids; Net.tell('and', { tag: m.tag }, others); this.yes(m); this.asks = this.asks.filter((a) => a !== m); this.trust.add(m.tag); this.meet(m); this.banner(); this.show(); this.shareSky(); }
  // both sides say yes, with how many they are; the smaller group moves to the bigger one's room (or, level, to the room that comes first), so both come to the same answer
  yes(m) { m.sent = this.st === 'ask' && !this.on ? 0 : this.mates.length + 1; Net.tell('ok', { group: this.group, n: m.sent, with: [this.me.tag, ...this.mates.map((o) => o.tag)] }, [m.id]); }
  shift(code, m) { Net.tell('move', { group: code, with: [m.tag] }, this.ids.filter((i) => i !== m.id)); this.group = code; Net.join(code); }
  refuse(m) { Net.tell('no', {}, [m.id]); this.asks = this.asks.filter((a) => a !== m); this.banner(); }
  meet(m) { if (m.ok) return; const used = new Set(this.mates.map((o) => o.hue)); m.hue = HUES.find((h) => !used.has(h)); m.ok = true; m.q = []; m.since = performance.now(); this.st = this.st === 'ask' ? 'ask' : 'in'; if (!this.wanted) this.st = 'in'; const P = (Save.d.pals = (Save.d.pals || []).filter((p) => p.code !== m.code)); if (m.code && m.code.length === 5) P.unshift({ name: m.name, code: m.code }); P.length = Math.min(P.length, 6); Save.save(); this.g.say(m.name + ' is here', 'Find them on the map'); G.Audio.fx('win'); this.note(''); this.show(); }
  // hang up on rooms nobody needs any more, once everybody has got to the right one
  tidy(n = 0) { clearTimeout(this.tt); const there = Net.in(this.group), all = this.group === this.me.code && !this.on ? true : this.mates.every((m) => there.includes(m.id)); if (all || n > 12) { for (const c of [...Net.rooms.keys()]) if (c !== this.me.code && c !== this.group && c !== this.wanted) Net.quit(c); } else this.tt = setTimeout(() => this.tidy(n + 1), 2500); }
  leave() { if (this.st === 'ask') { this.stop(); return this.show(); } Net.tell('bye', {}, this.ids); this.trust.clear(); for (const m of this.all.values()) this.part(m); this.asks = []; this.st = 'wait'; const old = this.group; this.group = this.me.code; if (old !== this.group) setTimeout(() => { if (this.group !== old && this.wanted !== old) Net.quit(old); }, 400); this.banner(); this.show(); this.g.say('On your own again', ''); }
  // the phone has been asleep or in another app: if everybody has gone quiet, ring round again
  back() { if (this.st === 'off') return; clearTimeout(this.bt); this.bt = setTimeout(() => { if (document.hidden) return; const quiet = this.mates.length ? this.mates.every((m) => performance.now() / 1000 - (m.heard || 0) > 4) : !Net.reachable() || this.trust.size > 0 && !this.on; if (quiet) Net.renew(); }, 3500); }
  dress(o) { o = o || {}; const K = G.KITS[word(o.kit, 20)] && !/^(p\d|me-)/.test(o.kit) ? o.kit : 'pepper'; const pick = (v, kind, or) => { const g = ALL.get(word(v, 20)); return g && g.kind === kind ? g.id : or; }; return { kit: K, wool: o.wool ? 1 : 0, hat: pick(o.hat, 'hat', o.wool ? 'h-beanie' : 'h-helmet'), gog: pick(o.gog, 'gog', 'g-kit'), ski: pick(o.ski, 'ski', 's-hire'), brd: pick(o.brd, 'board', 'b-hire'), hair: clamp(o.hair | 0, 0, 5), pony: o.pony ? 1 : 0, bare: o.bare ? 1 : 0, skin: clamp(o.skin | 0, 0, 5), board: o.board ? 1 : 0, wing: pick(o.wing, 'wing', 'w-breeze') }; }

  /* ---------- where everybody is ---------- */
  tell() { // my own news
    const g = this.g, s = g.me.s, b = this.buf, r = g.me.ride; let f = 0; for (const k in BIT) if (k === 'away' ? document.hidden : k === 'caught' ? g.me.caught : k === 'wing' ? !!g.wing.now : k === 'down' ? s.down > 0 : k === 'rise' ? s.rise > 0 : k === 'rail' ? !!s.rail : s[k]) f |= BIT[k];
    b.set([(performance.now() / 1000) % 512, s.x, s.y, s.n, r ? 0 : s.vx, r ? 0 : s.vy, r ? 0 : s.vn, s.yaw, s.lean, s.pitch || 0, s.spin, s.flip + (s.tip || 0), s.slip || 0, f, (s.foot | 0) + (s.grabK | 0) * 8, s.stride || 0, s.po || 0, s.flap || 0, r && r.l ? r.l.id : -1, r && r.m ? r.m.d : 0, r ? r.seat | 0 : 0, r && r.m ? r.m.v : 0, s.land || 0, s.airT || 0]); Net.send(b, this.ids);
  }
  heardAt(m, d) {
    if (d.length < N) return; for (let i = 0; i < N; i++) if (!Number.isFinite(d[i])) return; const now = performance.now() / 1000; let t = d[0]; if (m.t0 === undefined || Math.abs(t + m.wrap - m.t0) > 256) { m.wrap = m.t0 === undefined ? 0 : t + m.wrap < m.t0 ? m.wrap + 512 : m.wrap; } t += m.wrap; m.t0 = t; if (m.q.length && t <= m.q[m.q.length - 1].t) return; /* late in the post */ const lag = now - t; m.lag = m.lag === undefined || lag < m.lag ? lag : m.lag + Math.min(0.02, (lag - m.lag) * 0.05); // the quickest message is the best guess at the clock
    const M = this.g.M; m.q.push({ t, x: clamp(d[1], -M.W / 2, M.W / 2), y: d[2], n: clamp(d[3], -M.H / 2, M.H / 2), vx: d[4], vy: d[5], vn: d[6], yaw: d[7], lean: clamp(d[8], -1.5, 1.5), pitch: clamp(d[9], -1, 1), spin: d[10], flip: d[11], slip: d[12], f: d[13] | 0, foot: d[14] & 7, gk: (d[14] >> 3) & 7, stride: d[15], po: d[16], flap: d[17], lift: d[18] | 0, d: d[19], seat: clamp(d[20] | 0, 0, 5), v: clamp(d[21], 0, 60), land: d[22], airT: d[23] }); if (m.q.length > 40) m.q.shift(); m.heard = now;
  }
  tick(dt) {
    if (!this.on) { if (this.all.size) this.tags(); return; } const g = this.g, s = g.me.s, now = performance.now() / 1000; this.t -= dt; const still = !g.me.ride && Math.hypot(s.vx, s.vn) < 0.2 && !s.air && !(s.down > 0); if (this.t <= 0) { this.t = still ? 0.2 : 1 / 15; this.tell(); } if ((this.sk8 = (this.sk8 || 0) - dt) <= 0) { this.sk8 = 5; this.shareSky(true); }
    if (s.fall && !this.fell && s.down > 0) { const F = s.fall; Net.tell('fall', { vx: F.vx, vy: F.vy, vn: F.vn, sv: F.spinV, fv: F.flipV, hit: F.hit, trip: F.trip }, this.ids); } this.fell = !!s.fall && s.down > 0;
    for (const m of this.mates) this.move(m, dt, now); this.tags();
  }
  move(m, dt, now) {
    const Q = m.q; if (!Q.length) return; const g = this.g, M = g.M, T = now - m.lag - (m.late = lerp(m.late || LATE, Net.direct(m.id) ? LATE : 0.32, Math.min(1, dt * 2))); while (Q.length > 2 && Q[1].t < T) Q.shift(); const a = Q[0], b = Q[1] || a, k = b === a ? 0 : clamp((T - a.t) / (b.t - a.t || 1), 0, 1), L = (p) => lerp(a[p], b[p], k), W = (p) => a[p] + wrap(b[p] - a[p]) * k, far = Math.hypot(b.x - a.x, b.n - a.n) > 25, c = k > 0.5 || far ? b : a; m.gone = now - m.heard; const o = (m.v || (m.v = {})), f = c.f; for (const p in BIT) o[p] = !!(f & BIT[p]);
    const ex = clamp(T - b.t, 0, 0.35); o.x = far ? b.x : L('x') + (b === a || T > b.t ? b.vx * ex : 0); o.n = far ? b.n : L('n') + (b === a || T > b.t ? b.vn * ex : 0); o.vx = L('vx'); o.vn = L('vn'); o.vy = L('vy'); o.yaw = W('yaw'); o.lean = L('lean'); o.pitch = L('pitch'); o.spin = Math.abs(b.spin - a.spin) > 2.5 ? b.spin : L('spin'); o.flip = Math.abs(b.flip - a.flip) > 2.5 ? b.flip : L('flip'); o.slip = L('slip'); o.foot = c.foot; o.grabK = c.gk; o.stride = c.stride; o.po = b.po < a.po ? c.po : L('po'); o.flap = c.flap; o.land = c.land; o.airT = c.airT; o.speed = Math.hypot(o.vx, o.vn); if (m.gone > 1.2) o.speed = o.vx = o.vn = 0;
    // the snow under them is the same snow, so near the ground trust ours
    const y = far ? b.y : L('y') + (T > b.t ? b.vy * ex : 0), h = M.floor(o.x, o.n, y + 0.6); o.y = o.air || o.rail ? Math.max(y, h) : Math.abs(y - h) < 1.6 ? h : y; const l = c.lift >= 0 ? M.lifts[c.lift] : null; m.lift = l; if (l) this.rideWith(m, l, a, b, k, T, dt, o); else m.d = undefined;
    if (!m.sk) { const L0 = m.look || this.dress({}); m.sk = new G.Skier(g.scene, g.outfit(L0), '', false, L0.board); m.sk.mesh.castShadow = true; } const me = g.me.s, D = Math.hypot(o.x - me.x, o.n - me.n), sk = m.sk; m.dist = D; o.duck = l || D > 60 ? 0 : ducking(M, o);
    if (o.down && !m.doll && !m.fell) { const F = m.fall || { vx: o.vx, vy: 0, vn: o.vn, hit: 3, trip: 0.4 }; m.doll = new Doll(M, sk, { x: o.x, y: o.y, n: o.n, vx: F.vx, vy: F.vy, vn: F.vn, fall: F }); m.fell = true; m.fa = 0; m.fall = null; } if (!o.down) { m.fell = false; m.doll = null; } const P = { x: o.x, y: o.y, n: o.n }; if (m.doll) { m.fa += Math.min(dt, 0.1); while (m.fa >= DT) { m.fa -= DT; m.doll.step(DT); } m.doll.put(P); }
    const [gx, gn] = M.slope(o.x, o.n, 0.8), up = l && l.air ? V(0, 1, 0) : V(-gx, 1, gn).normalize(), cabin = l && l.air > 1; sk.show(!cabin && !(m.gone > 40)); if (cabin) return; sk.distance(D);
    sk.pose({ ...o, x: P.x, y: P.y, z: -P.n, down: m.doll ? 2 : 0, doll: m.doll || undefined, speed: l ? 0 : o.speed, moving: !l && o.speed > 0.4, steer: o.lean, sw: o.sw ? 1 : 0, sit: (!!l && l.air === 1) || o.wing, tow: !!l && !l.air && !l.belt, bar: m.lap === undefined ? 1 : m.lap, foot: l && sk.board ? 2 : o.foot, stride: l ? 0 : o.stride, gap: 0, done: false, spinV: 0 }, up, dt || 0.0001);
    if (o.wing) { if (!m.sail) m.sail = g.wing.make((m.look || {}).wing || 'w-breeze'); g.wing.place(m.sail, P, o.yaw, o.lean * 1.5, 0); } else if (m.sail) m.sail.visible = false; m.at = P;
  }
  // on a lift: worked out along the cable instead of from their position, so they sit still in their seat
  rideWith(m, l, a, b, k, T, dt, o) {
    const g = this.g, w = g.town, r = g.me.ride, want = b.lift === l.id && a.lift === l.id ? lerp(a.d, b.d, k) + clamp(T - b.t, 0, 0.5) * b.v : b.lift === l.id ? b.d : a.d; m.d = m.d === undefined || Math.abs(want - m.d) > 30 ? want : m.d + b.v * dt + (want - m.d - b.v * dt) * Math.min(1, dt * 4); m.vlift = b.v; const same = r && r.l === l && r.m, d = same ? r.m.d - (this.apart(l) ? (b.seat - (r.seat | 0)) * r.m.gp : 0) : m.d, q = V(0, 0, 0), tow = !l.air && !l.belt; w.along(l, clamp(d - (tow ? 1.9 * smooth(0, 6, d) : 0), 0, l.dist), 1, q); o.x = q.x; o.n = -q.z; o.yaw = l.yaw; o.air = false; o.lean = o.pitch = o.spin = o.flip = 0; m.seat = b.seat;
    if (l.air === 1) { const e = w.seatAt(l, b.seat); o.x += l.un * e; o.n -= l.ux * e; o.y = q.y - 3.24; m.lap = w.lap(l, d); } else if (l.air) o.y = q.y - 4.2; else { o.y = this.g.M.h(o.x, o.n) + (tow ? 0 : 0.1); if (tow) o.yaw = w.way(l, d); if (l.kind === 't-bar') { const e = b.seat ? -0.42 : 0.42; o.x += l.un * e; o.n -= l.ux * e; } } m.rideD = d; m.lap0 = m.lap;
  }
  apart(l) { return !l.air && l.kind !== 't-bar'; } // everything else that tows takes one at a time, so friends are on the next one along
   // is there a friend already on this lift to go and sit next to?
  onLift(l) { return this.mates.find((m) => m.lift === l && m.d !== undefined && m.d < l.dist - 12 && m.gone < 3); }
  freeSeat(l) { const used = new Set(this.mates.filter((m) => m.lift === l).map((m) => m.seat | 0)); let i = 0; while (used.has(i)) i++; return i; }

  /* ---------- the same sky ---------- */
  // one of the group keeps the time and the rest drift towards it. when that one goes, the next in line does it
  shareSky(quiet) { if (!this.on) return; const S = this.g.sky; if (quiet && this.mates.some((m) => m.tag < this.me.tag && m.gone < 6)) return; Net.tell('sky', { h: S.hour, w: S.wet, a: S.want, u: S.auto !== false ? 1 : 0, n: S.next, set: quiet ? 0 : 1 }, this.ids); }
  sky(d) { const S = this.g.sky, h = num(d.h, 0, 24, S.hour); let e = h - S.hour; e = ((e + 36) % 24) - 12; if (Math.abs(e) > 0.12) { S.hour = h; S.last = null; } else S.hour = (S.hour + e * 0.5 + 24) % 24; S.want = num(d.a, 0, 1, S.want); if (d.set || Math.abs(num(d.w, 0, 1, S.wet) - S.wet) > 0.15) S.wet = num(d.w, 0, 1, S.wet); S.next = Math.max(20, num(d.n, 0, 900, 200)); }

  /* ---------- what you see ---------- */
  tags() { // a name over every friend, or at the edge of the screen pointing to them
    const g = this.g, box = $('tags'), c = g.camera, hide = g.mode !== 'play'; box.hidden = hide; if (hide) return; const w = box.clientWidth || innerWidth, h = box.clientHeight || innerHeight;
    for (const m of this.mates) { if (!m.v || !m.q.length) continue; let e = m.el; if (!e) { e = m.el = document.createElement('div'); e.className = 'tag'; e.append(document.createElement('i'), document.createElement('b'), document.createElement('span')); e.style.setProperty('--h', m.hue); box.append(e); } const P = m.at || m.v, p = V(P.x, (P.y || 0) + 2.15, -P.n).project(c), back = p.z > 1; let x = (p.x * 0.5 + 0.5) * w, y = (-p.y * 0.5 + 0.5) * h; if (back) { x = w - x; y = h; } const top = innerWidth < 700 ? 144 : 92, X = clamp(x, 58, w - 58), Y = clamp(y, top, h * 0.62), edge = back || Math.abs(X - x) > 1 || Math.abs(Y - y) > 1; e.classList.toggle('edge', edge); if (edge) e.firstChild.style.transform = `rotate(${Math.atan2(y - Y, x - X) + Math.PI / 2}rad)`; e.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px) translate(-50%,-100%)`; const far = m.dist || 0, t = m.gone > 2.5 ? 'away' : m.lift && far > 12 ? 'on ' + (m.lift.name || 'a lift') : far > 25 ? (far > 950 ? (far / 1000).toFixed(1) + ' km' : Math.round(far / 10) * 10 + ' m') : ''; if (e.children[1].textContent !== m.name) e.children[1].textContent = m.name; if (e.lastChild.textContent !== t) e.lastChild.textContent = t; }
  }
  banner() { const a = this.asks[0], b = $('knock'); b.hidden = !a; if (a) $('knockname').textContent = a.name; }
  note(t) { $('fnote').textContent = t; }
  ui() {
    $('fname').addEventListener('change', () => { this.me.name = word($('fname').value, 14); $('fname').value = this.me.name; Save.save(); if (this.on) Net.tell('look', { look: this.look(), name: this.name() }, this.ids); });
    $('fgo').addEventListener('click', () => { $('fcode').blur(); this.ask($('fcode').value); }); $('fcode').addEventListener('input', () => { $('fcode').value = cleanCode($('fcode').value); }); $('fcode').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') $('fgo').click(); }); $('fname').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') $('fname').blur(); });
    $('fshare').addEventListener('click', async () => { const c = this.group || this.me.code, url = location.origin.startsWith('http') && /github\.io$/.test(location.hostname) ? location.origin + location.pathname + '?join=' + c : 'https://reece-lance.github.io/carve-open-mountain/?join=' + c, text = `Come skiing with me on Carve. My code is ${c}`; try { if (navigator.share) { await navigator.share({ title: 'Carve Open Mountain', text, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; } try { await navigator.clipboard.writeText(text + ' ' + url); this.note('Copied. Send it to your friend.'); } catch (e) { this.note('Tell your friend: ' + c); } });
    $('fleave').addEventListener('click', () => this.leave()); $('knockyes').addEventListener('click', () => { if (this.asks[0]) this.accept(this.asks[0]); }); $('knockno').addEventListener('click', () => { if (this.asks[0]) this.refuse(this.asks[0]); });
  }
  openCard() { $('fname').value = this.me.name || ''; if (this.st === 'off') this.wait(); Save.save(); this.show(); }
  show() {
    if (!$('fmine')) return; $('fmine').textContent = this.group || this.me.code; $('fwhose').textContent = this.on ? 'Your group’s code' : 'Your code'; const L = this.mates, ul = $('flist'); ul.innerHTML = ''; for (const m of L) { const li = document.createElement('li'), i = document.createElement('i'), b = document.createElement('b'), go = document.createElement('button'); i.style.background = m.hue; b.textContent = m.name; go.className = 'btn'; go.textContent = 'Go to them'; go.addEventListener('click', () => this.g.toFriend(m)); li.append(i, b, go); ul.append(li); } ul.hidden = !L.length; $('fleave').hidden = !L.length && this.st !== 'ask'; $('fleave').textContent = L.length ? 'Ski on your own again' : 'Stop looking'; $('fjoin').hidden = L.length > 0;
    const P = $('fpals'); P.innerHTML = ''; for (const p of L.length ? [] : Save.d.pals || []) { const b = document.createElement('button'); b.className = 'btn'; b.textContent = p.name; b.addEventListener('click', () => { $('fcode').value = p.code; this.ask(p.code); }); P.append(b); } P.hidden = !P.children.length;
  }
}
