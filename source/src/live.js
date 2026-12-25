/* live.js: Les Arcs as it is at this minute. The clock there, and the weather there, from Open-Meteo's free forecast service. Only asked
   for when somebody turns it on; the last answer is kept for a few hours in case there is no signal. */
import { Save } from './save.js';
import { HERE } from './place.js';
const $ = (i) => document.getElementById(i), WHERE = `https://api.open-meteo.com/v1/forecast?latitude=${HERE.live[0]}&longitude=${HERE.live[1]}&elevation=2100&current=temperature_2m,snowfall,cloud_cover,wind_speed_10m,weather_code&daily=snowfall_sum&forecast_days=1&timezone=Europe%2FParis`, AGAIN = 15 * 60, KEEP = 6 * 3600e3, { clamp } = window.G;
let clock = null; try { clock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }); } catch (e) {}
export class Live {
  constructor(game) { this.g = game; this.t = 0; this.next = 0; this.was = false; this.fresh = true; const L = Save.d.live; this.w = L && Date.now() - L.at < KEEP ? L : null; }
  get on() { return !!Save.d.set.live; }
  hour() { const d = new Date(); if (clock) try { const p = Object.fromEntries(clock.formatToParts(d).map((q) => [q.type, +q.value])); return (p.hour % 24) + p.minute / 60 + p.second / 3600; } catch (e) {} return ((d.getUTCHours() + 1) % 24) + d.getUTCMinutes() / 60; }
  // how much of the game's own weather that makes: 0 is a clear sky, 0.42 grey, and from about 0.6 it is snowing
  static wet(w) { const c = clamp(w.cloud / 100, 0, 1), snowing = w.snow > 0 || (w.code >= 71 && w.code <= 77) || w.code === 85 || w.code === 86; if (snowing) return clamp(0.66 + w.snow * 0.16, 0.66, 1); if (w.code === 45 || w.code === 48) return 0.6; if (w.code >= 51) return 0.62; return c < 0.25 ? 0 : c < 0.6 ? (c - 0.25) * 0.5 : 0.17 + (c - 0.6) * 0.75; }
  async ask() {
    if (this.busy) return; this.busy = true; this.next = 60; this.tell(); try { const stop = typeof AbortController === 'function' ? new AbortController() : null, tm = setTimeout(() => stop && stop.abort(), 9000), r = await fetch(WHERE, stop ? { signal: stop.signal } : {}); clearTimeout(tm); const o = await r.json(), c = o.current, num = (v, d) => (Number.isFinite(v) ? v : d); if (!c || !Number.isFinite(c.temperature_2m)) throw new Error('no weather'); this.w = { at: Date.now(), temp: clamp(c.temperature_2m, -60, 45), snow: clamp(num(c.snowfall, 0), 0, 20), cloud: clamp(num(c.cloud_cover, 0), 0, 100), wind: clamp(num(c.wind_speed_10m, 0), 0, 300), code: num(c.weather_code, 0) | 0, today: clamp(num(o.daily && o.daily.snowfall_sum && o.daily.snowfall_sum[0], 0), 0, 300) }; Save.d.live = this.w; Save.save(); this.next = AGAIN; this.failed = false; } catch (e) { this.failed = true; } this.busy = false; this.set(this.fresh && !this.failed); if (!this.failed) this.fresh = false; this.tell();
  }
  words() { const w = this.w; if (!w) return this.busy ? 'Asking how it is up there' : 'No answer from up there. Trying again in a minute'; const wet = Live.wet(w), sky = wet >= 0.66 ? (w.snow > 1 ? 'snowing hard' : 'snowing') : w.code === 45 || w.code === 48 ? 'in the cloud' : wet > 0.4 ? 'cloudy' : wet > 0.1 ? 'some cloud' : 'clear', h = this.hour(), t = String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor((h % 1) * 60)).padStart(2, '0'); return `${t} at ${HERE.name}, ${Math.round(w.temp) === 0 ? 0 : Math.round(w.temp)}° and ${sky}` + (w.today >= 1 ? `, with ${Math.round(w.today)} cm of new snow today` : ''); }
  set(now) { const S = this.g.sky; if (!this.w) return; S.want = Live.wet(this.w); if (now) { S.wet = S.want; S.last = null; } }
  tell() { const t = this.on ? this.words() : ''; for (const i of ['livetxt', 'livehome']) { const e = $(i); if (e && e.textContent !== t) e.textContent = t; } $('skyset').hidden = this.on; }
  // turned on or off
  flip(v) { Save.d.set.live = v ? 1 : 0; Save.save(); if (v) { this.was = false; this.fresh = true; this.next = 0; this.t = 0; this.update(0); } else this.stop(); this.tell(); }
  stop() { const S = this.g.sky; S.real = false; if (this.was) { this.was = false; S.auto = true; this.g.weather(); } }
  update(dt) {
    const g = this.g, S = g.sky, on = this.on && !g.friends.on; /* with friends about, everybody has the same sky */ if (!on) { if (this.was) this.stop(); return; } this.next -= dt; if (this.next <= 0 && !this.busy) this.ask(); this.t -= dt; if (this.t > 0 && this.was) return; this.t = 5; const first = !this.was; this.was = true; S.auto = false; S.real = true; const h = this.hour(); if (first || Math.abs(h - S.hour) > 0.02) { if (Math.abs(h - S.hour) > 0.2) S.last = null; S.hour = h; } this.set(first); this.tell();
  }
}
