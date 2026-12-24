/* post.js: the long way round. When two phones are not allowed to talk straight to each other (mobile data, hotel Wi-Fi), messages go
   by way of a public message broker instead. Everything is scrambled with a key made from the friend code, and nothing is kept.
   This is just enough of MQTT 3.1.1 to join a topic, send to it and stay connected. */
const enc = new TextEncoder(), dec = new TextDecoder(), str = (s) => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
const packet = (head, body) => { let n = body.length; const h = [head]; do { h.push((n & 127) | (n > 127 ? 128 : 0)); n >>= 7; } while (n); const o = new Uint8Array(h.length + body.length); o.set(h); o.set(body, h.length); return o; };
class Broker {
  constructor(url, post) { const u = new URL(url); this.user = u.username; this.pass = u.password; u.username = u.password = ''; this.url = u.href; this.post = post; this.ok = false; this.wait = 1; this.dial(); }
  dial() {
    clearTimeout(this.rt); if (this.dead) return; let w; try { w = this.ws = new WebSocket(this.url, 'mqtt'); } catch (e) { return; } w.binaryType = 'arraybuffer'; this.rest = new Uint8Array(0); const mine = () => this.ws === w;
    w.onopen = () => { const f = 2 | (this.user ? 0xc0 : 0); this.raw(packet(0x10, [...str('MQTT'), 4, f, 0, 40, ...str('carve' + Math.random().toString(36).slice(2, 14)), ...(this.user ? [...str(this.user), ...str(this.pass)] : [])])); };
    w.onmessage = (e) => { if (mine()) this.read(new Uint8Array(e.data)); }; w.onclose = () => { if (!mine()) return; this.ok = false; clearInterval(this.beat); this.rt = setTimeout(() => this.dial(), this.wait * 1000); this.wait = Math.min(30, this.wait * 2); }; w.onerror = () => {};
  }
  raw(b) { if (this.ws && this.ws.readyState === 1 && this.ws.bufferedAmount < 60000) this.ws.send(b); }
  read(b) {
    const a = new Uint8Array(this.rest.length + b.length); a.set(this.rest); a.set(b, this.rest.length); let i = 0;
    while (i + 1 < a.length) { let n = 0, m = 0, j = i + 1, c; do { if (j >= a.length) { this.rest = a.slice(i); return; } c = a[j++]; n |= (c & 127) << m; m += 7; } while (c & 128); if (j + n > a.length) break; const k = a[i] >> 4;
      if (k === 2) { if (a[j + 1] === 0) { this.ok = true; this.wait = 1; clearInterval(this.beat); this.beat = setInterval(() => this.raw(new Uint8Array([0xc0, 0])), 25000); for (const t of this.post.topics.keys()) this.sub(t); } else this.ws.close(); }
      else if (k === 9) this.post.ready(this); else if (k === 3) { const tl = (a[j] << 8) | a[j + 1], q = (a[i] >> 1) & 3; this.post.got(dec.decode(a.subarray(j + 2, j + 2 + tl)), a.slice(j + 2 + tl + (q ? 2 : 0), j + n), this); }
      i = j + n; }
    this.rest = a.slice(i);
  }
  sub(t) { if (this.ok) this.raw(packet(0x82, [0, 1, ...str(t), 0])); } unsub(t) { if (this.ok) this.raw(packet(0xa2, [0, 2, ...str(t)])); }
  pub(t, b) { if (this.ok) this.raw(packet(0x30, new Uint8Array([...str(t), ...b]))); }
  close() { this.dead = true; clearTimeout(this.rt); clearInterval(this.beat); const w = this.ws; this.ws = null; this.ok = false; try { w.close(); } catch (e) {} }
}
const HELLO = 0, BYE = 1, SAY = 2, AT = 3;
export class Post {
  // on(code, id, kind, data): kind is 'here', 'bye', 'say' or 'at'
  constructor(urls, me, on) { this.topics = new Map(); this.me = me; this.on = on; this.urls = urls; this.brokers = []; }
  get up() { return this.brokers.some((b) => b.ok); }
  async join(code) {
    if ([...this.topics.values()].some((T) => T.code === code)) return; const T = { code, via: new Map(), last: 0 }; if (!window.crypto || !crypto.subtle) return;
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode('carve room ' + code))); T.key = await crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', enc.encode('carve key ' + code)), 'AES-GCM', false, ['encrypt', 'decrypt']); T.name = 'carve-open-mountain/' + Array.from(h.slice(0, 12), (v) => v.toString(16).padStart(2, '0')).join('');
    if (this.off || (this.want && !this.want.has(code))) return; this.topics.set(T.name, T); if (!this.brokers.length) this.brokers = this.urls.map((u) => new Broker(u, this)); else for (const b of this.brokers) b.sub(T.name); clearInterval(this.hb); this.hb = setInterval(() => { for (const t of this.topics.values()) this.send(t, HELLO, null, this.brokers); }, 4000);
  }
  room(code) { for (const T of this.topics.values()) if (T.code === code) return T; }
  quit(code) { const T = this.room(code); if (!T) return; this.send(T, BYE, null, this.brokers).then(() => { if (this.room(code) === T) return; for (const b of this.brokers) b.unsub(T.name); if (!this.topics.size) this.hang(); }); this.topics.delete(T.name); }
  hang() { clearInterval(this.hb); for (const b of this.brokers) b.close(); this.brokers = []; }
  redial() { for (const b of this.brokers) { clearInterval(b.beat); b.wait = 1; const w = b.ws; b.ws = null; b.ok = false; try { w.close(); } catch (e) {} b.dial(); } }
  ready(b) { for (const T of this.topics.values()) this.send(T, HELLO, null, [b]); }
  async send(T, kind, body, brokers) {
    const id = enc.encode(this.me), d = body || new Uint8Array(0), p = new Uint8Array(2 + id.length + d.length); p[0] = kind; p[1] = id.length; p.set(id, 2); p.set(d, 2 + id.length); const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, T.key, p)), o = new Uint8Array(12 + c.length); o.set(iv); o.set(c, 12); for (const b of brokers) b.pub(T.name, o);
  }
  // to these people, by whichever broker each was last heard on
  say(code, data, ids) { const T = this.room(code); if (T) this.send(T, SAY, enc.encode(JSON.stringify({ t: ids, d: data })), this.via(T, ids)); }
  at(code, buf, ids) { const T = this.room(code), now = performance.now(); if (!T || now - T.last < 118) return; T.last = now; this.send(T, AT, new Uint8Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)), this.via(T, ids)); }
  via(T, ids) { const s = new Set(); for (const i of ids) { const b = T.via.get(i); if (b && b.ok) s.add(b); else for (const q of this.brokers) s.add(q); } return s; }
  async got(topic, b, from) {
    const T = this.topics.get(topic); if (!T || b.length < 30 || b.length > 6000) return; let p; try { p = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, T.key, b.slice(12))); } catch (e) { return; }
    const n = p[1], id = dec.decode(p.subarray(2, 2 + n)), d = p.slice(2 + n); if (id === this.me || !id) return; const v = T.via.get(id); if (!v || !v.ok || p[0] === AT) T.via.set(id, v && v.ok ? v : from);
    if (p[0] === HELLO) { if (!v) { T.via.set(id, from); this.send(T, HELLO, null, [from]); } this.on(T.code, id, 'here'); } else if (p[0] === BYE) { T.via.delete(id); this.on(T.code, id, 'bye'); }
    else if (p[0] === AT) { if (d.length % 4 === 0) this.on(T.code, id, 'at', new Float32Array(d.buffer)); } else if (p[0] === SAY) { let m; try { m = JSON.parse(dec.decode(d)); } catch (e) { return; } if (!m || !Array.isArray(m.t) || !m.t.includes(this.me) || !m.d || typeof m.d.k !== 'string') return; const key = id + dec.decode(d) , now = performance.now(); if (T.seen && T.seen.k === key && now - T.seen.at < 800) return; T.seen = { k: key, at: now }; this.on(T.code, id, 'say', m.d); }
  }
}
