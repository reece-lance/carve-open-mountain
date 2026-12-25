/* audio.js: every sound is made on the spot with Web Audio: wind, edges, landings, bells and the music.
   Nothing plays until the first tap, which is the rule on iPhone. */
(function (root) {
  const G = root.G;
  const { clamp, rng } = G;

  // chords in semitones above the root, a tempo and a mood for each run
  const TUNES = {
    menu: { bpm: 84, root: 50, ch: [[0, 7, 12, 16], [-3, 4, 9, 12], [-7, 0, 5, 9], [-5, 2, 7, 11]], wave: 'triangle', drums: 0, seed: 3 },
    minis: { bpm: 92, root: 53, ch: [[0, 4, 7, 11], [-3, 0, 4, 7], [-7, -3, 0, 4], [-5, -1, 2, 7]], wave: 'sine', drums: 0.55, seed: 9 },
    renard: { bpm: 112, root: 50, ch: [[0, 4, 7, 14], [-5, 2, 7, 11], [-3, 4, 9, 12], [-7, 0, 5, 9]], wave: 'triangle', drums: 0.8, seed: 21 },
    lac: { bpm: 104, root: 45, ch: [[0, 3, 7, 10], [-4, 3, 8, 12], [3, 7, 10, 15], [-2, 5, 10, 14]], wave: 'sawtooth', drums: 0.9, seed: 33 },
    malgovert: { bpm: 126, root: 43, ch: [[0, 3, 7, 12], [0, 3, 8, 12], [-2, 3, 7, 10], [-4, 0, 3, 8]], wave: 'sawtooth', drums: 1, seed: 41 },
    apres: { bpm: 124, root: 48, ch: [[-3, 4, 9, 12], [-7, 0, 5, 9], [0, 4, 7, 12], [-5, 2, 7, 11]], wave: 'sawtooth', drums: 1.1, seed: 77, party: true },
    aiguille: { bpm: 120, root: 48, ch: [[0, 7, 12, 16], [-5, 2, 7, 11], [-3, 4, 7, 12], [-7, 0, 4, 9]], wave: 'triangle', drums: 0.95, seed: 57 },
  };

  const A = {
    ctx: null, on: { music: true, sfx: true },
    // call from inside a tap or key press
    wake() { if (this.broken) return; try { this.begin(); } catch (e) { this.fail(e); } },
    fail(e) { if ((this.slips = (this.slips || 0) + 1) < 30 && this.ctx) { if (this.slips === 1) console.info('a sound was skipped:', String(e && e.message)); return; } /* one bad number is no reason to go quiet for the rest of the day */ console.warn('sound is off:', e); this.broken = true; clearInterval(this.timer); this.ctx = null; },
    begin() {
      if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) {} // mixes with the player's own music
      const c = (this.ctx = new AC());
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; this.comp = comp; comp.connect(c.destination);
      this.master = c.createGain(); this.master.gain.value = 2.1; this.master.connect(comp);
      this.mus = c.createGain(); this.mus.gain.value = 0; this.wall = c.createBiquadFilter(); this.wall.type = 'lowpass'; this.wall.frequency.value = 18000; this.wall.Q.value = 0.5; this.yard = c.createGain(); this.mus.connect(this.wall); this.wall.connect(this.yard); this.yard.connect(this.master);
      this.sfx = c.createGain(); this.sfx.gain.value = this.on.sfx ? 2.4 : 0; this.sfx.connect(this.master);
      // two seconds of noise, reused by everything windy
      const nb = (this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const loop = (type, f, q) => { const s = c.createBufferSource(); s.buffer = nb; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(this.sfx); s.start(0, Math.random()); return { f: fl.frequency, g: g.gain }; };
      this.wind = loop('bandpass', 500, 0.6); this.edge = loop('bandpass', 2600, 0.9); this.glide = loop('lowpass', 500, 0.3); this.crowdN = loop('bandpass', 900, 0.7); this.deep = loop('lowpass', 95, 0.9); this.hiss = loop('bandpass', 420, 0.4);
      // motors: two low, slightly different notes with the top taken off, and noise on top
      const motor = (f, k, cut, dirt) => { const g = c.createGain(), l = c.createBiquadFilter(), p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); g.gain.value = 0; l.type = 'lowpass'; l.frequency.value = cut; for (const q of [1, k]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f * q; o.connect(l); o.start(0); } if (dirt) { const n = c.createBufferSource(), h = c.createGain(); n.buffer = nb; n.loop = true; h.gain.value = dirt; n.connect(h); h.connect(l); n.start(0); } l.connect(g); g.connect(p); p.connect(this.sfx); return { g: g.gain, p: p.pan || { setTargetAtTime() {} } }; }; this.hum = motor(48, 2.01, 210, 0.3); this.eng = motor(33, 1.51, 260, 0.9);
      // an echo and a short hall for the music
      const dl = c.createDelay(1); dl.delayTime.value = 0.36; const fb = c.createGain(); fb.gain.value = 0.34; const lp = c.createBiquadFilter(); lp.frequency.value = 2300; dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(this.mus); this.echo = dl;
      const ir = c.createBuffer(2, c.sampleRate * 1.6, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const q = ir.getChannelData(ch); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3); }
      const cv = c.createConvolver(); cv.buffer = ir; const wet = c.createGain(); wet.gain.value = 0.35; cv.connect(wet); wet.connect(this.mus); this.hall = cv;
      this.setOn(this.on); this.play(this.want || 'menu');
      clearInterval(this.timer); this.timer = setInterval(() => this.tick(), 70);
    },
    sleep() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); },
    setOn(o) {
      Object.assign(this.on, o); if (!this.ctx) return; const t = this.ctx.currentTime;
      this.mus.gain.setTargetAtTime(this.on.music ? 2.1 : 0, t, 0.25); this.sfx.gain.setTargetAtTime(this.on.sfx ? 2.4 : 0, t, 0.05);
    },
    play(name) {
      this.want = name; if (!this.ctx) return;
      const T = TUNES[name] || TUNES.menu; if (this.tune === T) return;
      this.tune = T; this.step = 0; this.next = this.t0 = this.ctx.currentTime + 0.12; this.r = rng(T.seed); this.level = T.drums ? 0.4 : 0;
      this.arp = Array.from({ length: 32 }, () => (this.r() < 0.62 ? (this.r() * 4) | 0 : -1)); this.oct = Array.from({ length: 32 }, () => (this.r() < 0.3 ? 24 : 12));
    },
    voice(type, note, t, len, vol, cut, out, det) {
      const c = this.ctx, o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
      o.type = type; o.frequency.value = 440 * Math.pow(2, (note - 69) / 12); if (det) o.detune.value = det;
      f.type = 'lowpass'; f.frequency.setValueAtTime(cut, t); f.frequency.exponentialRampToValueAtTime(Math.max(120, cut * 0.35), t + len);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.02, len * 0.2)); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
      o.connect(f); f.connect(g); for (const d of out) g.connect(d); o.start(t); o.stop(t + len + 0.03);
    },
    hit(t, type, f, len, vol, out, f2) {
      const c = this.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; fl.type = type; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + len);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len); s.connect(fl); fl.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + len + 0.02);
    },
    tick() {
      const c = this.ctx; if (!c || c.state !== 'running' || !this.tune || !this.on.music) { if (c) this.next = Math.max(this.next || 0, c.currentTime + 0.1); return; }
      const T = this.tune, s16 = 60 / T.bpm / 4; if (this.next < c.currentTime - 0.3) this.next = c.currentTime + 0.05;
      while (this.next < c.currentTime + 0.22) {
        const i = this.step, t = this.next, bar = Math.floor(i / 16), ch = T.ch[bar % 4], b = i % 16, k = T.party ? 0.95 : this.level;
        if (b === 0) for (const n of ch) for (const d of [-7, 7]) this.pad(T.root + 12 + n, t, s16 * 17, d);
        const a = this.arp[(i + (bar % 8 > 3 ? 7 : 0)) % 32]; if (a >= 0 && (b % 2 === 0 || k > 0.6)) this.voice(T.wave, T.root + ch[a] + this.oct[i % 32], t, 0.42, T.wave === 'sawtooth' ? 0.045 : 0.1, 900 + 2600 * k, [this.mus, this.echo, this.hall]);
        if (T.drums && k > 0.15) {
          if (b === 0 || b === 6 || b === 10 || (k > 0.75 && b === 14)) this.voice('sine', T.root - 12 + ch[0], t, 0.3, 0.26, 500, [this.mus]);
          if (b % 8 === 0 || (k > 0.7 && b % 4 === 0)) this.kick(t, 0.5 * T.drums);
          if (b % 8 === 4) this.hit(t, 'highpass', 1700, 0.14, 0.13 * T.drums, this.mus);
          if (T.party) { /* an open hat and a bass note between the kicks, stabs, and a tune over every other eight bars */ if (b % 4 === 2) { this.hit(t, 'highpass', 6200, 0.13, 0.09, this.mus); this.voice('sawtooth', T.root - 12 + ch[0], t, 0.2, 0.17, 700, [this.mus]); } if ([0, 3, 6, 11, 14].includes(b)) for (const n of ch) this.voice('sawtooth', T.root + 12 + n, t, 0.17, 0.035, 2600, [this.mus, this.hall]); if (bar % 16 > 7) { const m = [12, -1, 11, -1, 7, -1, -1, 9, -1, 7, -1, 4, -1, -1, 7, -1][(b + (bar % 2) * 2) % 16]; if (m >= 0) this.voice('square', T.root + 24 + m + (ch[0] === -5 && m === 12 ? -1 : 0), t, 0.24, 0.04, 3200, [this.mus, this.echo]); } if (bar % 8 === 7 && b >= 12) this.hit(t, 'highpass', 1500, 0.1, 0.05 + (b - 12) * 0.03, this.mus); }
          if (b % 2 === (k > 0.5 ? 0 : 1)) this.hit(t, 'highpass', 7500, 0.035, 0.05 * T.drums, this.mus);
        }
        this.next += s16; this.step++;
      }
    },
    // how far off the music is: 1 is right there, 0 is through the trees
    room(k) { if (!this.ctx) return; const t = this.ctx.currentTime; this.wall.frequency.setTargetAtTime(k >= 1 ? 18000 : 170 * Math.pow(70, k), t, 0.15); this.yard.gain.setTargetAtTime(k >= 1 ? 1 : 0.05 + k * k * 0.95, t, 0.15); },
    beat(dt = 0) { const T = this.tune; if (T && T.party && this.ctx && this.ctx.state === 'running' && this.on.music) { const b = ((this.ctx.currentTime - this.t0) * T.bpm) / 60; if (b > 0 && b < 1e6) return (this.b0 = b); } return (this.b0 = (this.b0 || 0) + (dt * 124) / 60); },
    pad(n, t, len, det) {
      const c = this.ctx, o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(); o.type = 'sawtooth'; o.detune.value = det; o.frequency.value = 440 * Math.pow(2, (n - 69) / 12);
      f.type = 'lowpass'; f.frequency.value = 620 + 700 * (this.level || 0); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.022, t + len * 0.35); g.gain.linearRampToValueAtTime(0.0001, t + len * 1.12);
      o.connect(f); f.connect(g); g.connect(this.mus); g.connect(this.hall); o.start(t); o.stop(t + len * 1.15);
    },
    kick(t, v) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(135, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.24); o.connect(g); g.connect(this.mus); o.start(t); o.stop(t + 0.26); },

    // continuous sounds follow the skier
    ride(speed, slip, air, brake, crowd, level) {
      if (!Number.isFinite(speed + slip + brake)) return;
      const c = this.ctx; if (!c) return; const t = c.currentTime, v = clamp(speed / 34, 0, 1);
      const S = this.soft || 0, gust = (this.gust || 0) * (0.55 + 0.45 * Math.sin(t * 0.43) * Math.sin(t * 0.17 + 1)); this.wind.g.setTargetAtTime((0.02 + gust * 0.075 + v * v * 0.3) * (air ? 1.35 : 1), t, 0.1); this.wind.f.setTargetAtTime(320 + v * 900, t, 0.15);
      this.edge.g.setTargetAtTime(air ? 0 : clamp(slip * 1.5 + brake * 0.6, 0, 1) * clamp(speed / 12, 0, 1) * 0.3 * (1 - S * 0.45), t, 0.04); this.edge.f.setTargetAtTime((1700 + v * 1600) * (this.board ? 0.62 : 1) * (1 - S * 0.6), t, 0.1); // a board scrapes lower
      this.glide.g.setTargetAtTime(air ? 0 : v * (0.16 + S * 0.2), t, 0.06); this.glide.f.setTargetAtTime(260 + v * 700, t, 0.1);
      this.crowdN.g.setTargetAtTime(crowd * 0.16, t, 0.3); if (level !== undefined) this.level = level;
    },
    // a snowmobile: two notes that climb with the revs, and a rasp. k is how hard it is pulling, rev from 0 to 1
    // rushing along: runners on ice, a trolley on a wire
    rush(k, hz = 300) { const c = this.ctx; if (!c) return; if (!this.rsh) { if (!k) return; const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = this.noise; n.loop = true; f.type = 'bandpass'; f.Q.value = 0.8; g.gain.value = 0; n.connect(f); f.connect(g); g.connect(this.sfx); n.start(0); this.rsh = { g: g.gain, f: f.frequency }; } const t = c.currentTime; this.rsh.g.setTargetAtTime(k * 0.5, t, 0.08); this.rsh.f.setTargetAtTime(hz, t, 0.1); },
    engine(k, rev) { const c = this.ctx; if (!c) return; if (!this.moto) { if (!k) return; const g = c.createGain(), l = c.createBiquadFilter(), sh = c.createWaveShaper(), O = []; g.gain.value = 0; l.type = 'lowpass'; l.frequency.value = 500; l.Q.value = 1.2; const w = new Float32Array(257); for (let i = 0; i < 257; i++) w[i] = Math.tanh((i / 128 - 1) * 2.6); sh.curve = w; for (const [q, t, v] of [[1, 'sawtooth', 0.55], [1.503, 'sawtooth', 0.3], [0.5, 'square', 0.35]]) { const o = c.createOscillator(), v0 = c.createGain(); o.type = t; o.frequency.value = 60 * q; v0.gain.value = v; o.connect(v0); v0.connect(l); o.start(0); O.push([o.frequency, q]); } const n = c.createBufferSource(), h = c.createGain(); n.buffer = this.noise; n.loop = true; h.gain.value = 0.22; n.connect(h); h.connect(l); n.start(0); l.connect(sh); sh.connect(g); g.connect(this.sfx); this.moto = { g: g.gain, l: l.frequency, O }; } const t = c.currentTime, f = 46 + rev * 150 + Math.sin(t * 31) * 2.5 * (1 - rev); this.moto.g.setTargetAtTime(k * (0.035 + rev * 0.05), t, k ? 0.05 : 0.12); this.moto.l.setTargetAtTime(260 + rev * 1900 * (0.4 + 0.6 * k), t, 0.06); for (const [o, q] of this.moto.O) o.setTargetAtTime(f * q, t, 0.05); },
    // what is round about: machinery, engines, soft snow and the wind up high
    scene(o) { const c = this.ctx; if (!c || !this.hum) return; const t = c.currentTime; this.hum.g.setTargetAtTime(o.hum * 0.075, t, 0.25); this.hum.p.setTargetAtTime(o.hp, t, 0.2); this.eng.g.setTargetAtTime(o.eng * 0.15, t, 0.25); this.eng.p.setTargetAtTime(o.ep, t, 0.2); this.soft = o.soft; this.gust = o.gust; },
    // a helicopter: blades chopping at low noise, and a thin whine on top. k is how loud, p how far to one side
    heli(k, p) { const c = this.ctx; if (!c) return; if (!this.chop) { if (k < 0.004) return; const n = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(), am = c.createGain(), lfo = c.createOscillator(), dp = c.createGain(), o = c.createOscillator(), og = c.createGain(), pan = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); n.buffer = this.noise; n.loop = true; l.type = 'lowpass'; l.frequency.value = 210; l.Q.value = 1.4; am.gain.value = 0.55; lfo.type = 'sawtooth'; lfo.frequency.value = 13.2; dp.gain.value = 0.5; lfo.connect(dp); dp.connect(am.gain); n.connect(l); l.connect(am); am.connect(g); o.type = 'triangle'; o.frequency.value = 742; og.gain.value = 0.012; o.connect(og); og.connect(g); g.gain.value = 0; g.connect(pan); pan.connect(this.sfx); n.start(0); lfo.start(0); o.start(0); this.chop = { g: g.gain, l: l.frequency, p: pan.pan || { setTargetAtTime() {} } }; } const t = c.currentTime; this.chop.g.setTargetAtTime(k * 0.95, t, 0.2); this.chop.l.setTargetAtTime(120 + k * 260, t, 0.3); this.chop.p.setTargetAtTime(clamp(p, -1, 1), t, 0.2); },
    // snow machines: a big fan, and water hissing out of the nozzles round it
    guns(k, p) { const c = this.ctx; if (!c) return; if (!this.blower) { if (k < 0.004) return; const n = c.createBufferSource(), l = c.createBiquadFilter(), h = c.createBiquadFilter(), hg = c.createGain(), g = c.createGain(), o = c.createOscillator(), og = c.createGain(), pan = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); n.buffer = this.noise; n.loop = true; l.type = 'bandpass'; l.frequency.value = 340; l.Q.value = 0.6; h.type = 'highpass'; h.frequency.value = 3400; hg.gain.value = 0.16; o.type = 'sawtooth'; o.frequency.value = 98; og.gain.value = 0.035; n.connect(l); l.connect(g); n.connect(h); h.connect(hg); hg.connect(g); o.connect(og); og.connect(l); g.gain.value = 0; g.connect(pan); pan.connect(this.sfx); n.start(0); o.start(0); this.blower = { g: g.gain, p: pan.pan || { setTargetAtTime() {} } }; } const t = c.currentTime; this.blower.g.setTargetAtTime(k * 0.34, t, 0.25); this.blower.p.setTargetAtTime(clamp(p, -1, 1), t, 0.2); },
    // sleigh bells: a handful of tiny ones, shaken about five times a second
    bells(k, p) { const c = this.ctx; if (!c || k < 0.01) return; const t = c.currentTime; if (t < (this.shook || 0)) return; const odd = (this.shakes = (this.shakes || 0) + 1) % 2; this.shook = t + (odd ? 0.19 : 0.17); const g = c.createGain(), pan = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); if (pan.pan) pan.pan.value = clamp(p, -1, 1); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(k * (odd ? 0.05 : 0.034), t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26); g.connect(pan); pan.connect(this.sfx); for (const f of [3520, 4430, 5270, 6480, 7910]) { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f * (1 + (Math.random() - 0.5) * 0.02); o.connect(g); o.start(t); o.stop(t + 0.28); } },
    rumble(k) { const c = this.ctx; if (!c) return; const t = c.currentTime; this.deep.g.setTargetAtTime(k * 1.5, t, 0.25); this.hiss.g.setTargetAtTime(k * k * 0.5, t, 0.3); },
    quiet() { if (this.ctx) { this.engine(0, 0); this.heli(0, 0); this.guns(0, 0); this.ride(0, 0, false, 0, 0); this.scene({ hum: 0, hp: 0, eng: 0, ep: 0, soft: 0, gust: 0 }); } if (this.wind) this.wind.g.setTargetAtTime(0, this.ctx.currentTime, 0.2); },
    bell(notes, gap, vol, type) { const c = this.ctx; if (!c) return; notes.forEach((n, i) => this.voice(type || 'triangle', n, c.currentTime + i * gap, 0.5, vol, 5000, [this.sfx])); },
    // the thing in the woods: a long growl that opens up and falls away, and its feet
    roar(k = 1) {
      const c = this.ctx; if (!c || k <= 0.02) return; const t = c.currentTime, L = 1.9, g = c.createGain(), a = c.createBiquadFilter(), b = c.createBiquadFilter(), am = c.createGain(), lf = c.createOscillator(), lg = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5 * k, t + 0.22); g.gain.setValueAtTime(0.5 * k, t + 0.9); g.gain.exponentialRampToValueAtTime(0.0008, t + L);
      a.type = 'bandpass'; a.Q.value = 2.2; a.frequency.setValueAtTime(240, t); a.frequency.linearRampToValueAtTime(760, t + 0.4); a.frequency.exponentialRampToValueAtTime(210, t + L); b.type = 'lowpass'; b.frequency.value = 420; lf.frequency.value = 27; lg.gain.value = 0.45; am.gain.value = 0.6; lf.connect(lg); lg.connect(am.gain); lf.start(t); lf.stop(t + L);
      for (const [f, v] of [[62, 0.9], [67, 0.7], [94, 0.4]]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 0.8, t); o.frequency.linearRampToValueAtTime(f * 1.5, t + 0.35); o.frequency.exponentialRampToValueAtTime(f * 0.6, t + L); const q = c.createGain(); q.gain.value = v; o.connect(q); q.connect(am); o.start(t); o.stop(t + L); } am.connect(a); am.connect(b); a.connect(g); b.connect(g); g.connect(this.sfx); this.hit(t + 0.05, 'bandpass', 500, 1.5, 0.35 * k, this.sfx, 180);
    },
    // a firework, heard from a way off: up it goes, bang, and the fizzing bits
    rocket(k, v = 1, pan = 0) {
      const c = this.ctx; if (!c) return; const t = c.currentTime, p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); if (p.pan) p.pan.value = pan; p.connect(this.sfx);
      if (k === 'whistle') { const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(900 + Math.random() * 300, t); o.frequency.exponentialRampToValueAtTime(2300 + Math.random() * 500, t + 1); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.12 * v * 3, t + 0.15); g.gain.exponentialRampToValueAtTime(0.0008, t + 1.1); o.connect(g); g.connect(p); o.start(t); o.stop(t + 1.15); }
      else if (k === 'bang') { this.hit(t, 'lowpass', 210, 0.7, 0.95 * v, p, 45); this.hit(t, 'bandpass', 1300, 0.12, 0.5 * v, p, 400); this.hit(t + 0.16, 'lowpass', 380, 0.9, 0.2 * v, p, 90); }
      else for (let i = 0; i < 16; i++) this.hit(t + Math.random() * 1.1, 'highpass', 3500 + Math.random() * 3000, 0.03, 0.22 * v * Math.random(), p);
    },
    splash(k = 1) { const c = this.ctx; if (!c) return; const t = c.currentTime; this.hit(t, 'bandpass', 900 + 900 * k, 0.16 + 0.5 * k, 0.5 * k + 0.05, this.sfx, 380); this.hit(t, 'highpass', 2600, 0.12 + 0.35 * k, 0.24 * k, this.sfx); if (k > 0.8) { this.hit(t, 'lowpass', 260, 0.5, 0.8, this.sfx, 60); for (let i = 0; i < 5; i++) this.hit(t + 0.35 + i * 0.13, 'bandpass', 700 + Math.random() * 900, 0.07, 0.14, this.sfx, 1400); } },
    whoomph() { const c = this.ctx; if (!c) return; const t = c.currentTime; this.hit(t, 'lowpass', 320, 0.5, 0.9, this.sfx, 50); this.hit(t + 0.05, 'bandpass', 900, 1.1, 0.22, this.sfx, 260); this.hit(t + 0.3, 'bandpass', 500, 0.9, 0.12, this.sfx, 200); },
    thud(k = 1) { const c = this.ctx; if (!c) return; const t = c.currentTime; this.hit(t, 'lowpass', 150, 0.24, 0.8 * k, this.sfx, 45); this.hit(t + 0.02, 'highpass', 2200, 0.12, 0.08 * k, this.sfx); },
    fx(name, k = 1) {
      if (k && typeof k === 'object') for (const q in k) if (typeof k[q] === 'number' && !Number.isFinite(k[q])) k[q] = q === 'k' ? 1 : 0; if (k !== k) k = 1;
      const c = this.ctx; if (!c) return; const t = c.currentTime;
      if (name === 'gate') this.bell([76 + Math.min(12, k) * 1, 83 + Math.min(12, k)], 0.05, 0.13);
      else if (name === 'miss') this.voice('sawtooth', 45, t, 0.28, 0.12, 500, [this.sfx]);
      else if (name === 'jump') this.hit(t, 'bandpass', 500, 0.28, 0.4, this.sfx, 2200);
      else if (name === 'duck') { this.hit(t, 'bandpass', 700, 0.3, 0.45, this.sfx, 180); this.hit(t + 0.05, 'highpass', 3000, 0.12, 0.16, this.sfx); }
      else if (name === 'pole') { this.hit(t, 'bandpass', 2600, 0.05, 0.16 * k, this.sfx, 1500); this.hit(t + 0.03, 'highpass', 3200, 0.12 + 0.1 * k, 0.07 * k, this.sfx); }
      else if (name === 'net') { this.hit(t, 'bandpass', 700, 0.22, clamp(0.16 + k * 0.03, 0, 0.6), this.sfx, 180); for (let i = 0; i < 3; i++) this.hit(t + 0.05 + i * 0.07, 'bandpass', 2400 - i * 300, 0.05, 0.1, this.sfx, 900); }
      else if (name === 'foot') { this.hit(t, 'lowpass', 620, 0.1, 0.24, this.sfx, 200); this.hit(t + 0.04, 'highpass', 2600, 0.22, 0.09, this.sfx); }
      else if (name === 'clip') for (let i = 0; i < 4; i++) this.hit(t + 0.18 + i * 0.09, 'bandpass', 3600 + i * 240, 0.025, 0.2, this.sfx, 3000);
      else if (name === 'land') { this.hit(t, 'lowpass', 420, 0.26, clamp(0.25 + k * 0.05, 0, 0.9), this.sfx, 90); this.hit(t, 'highpass', 2500, 0.2, 0.12, this.sfx); }
      else if (name === 'crash') { this.hit(t, 'lowpass', 900, 0.6, 0.95, this.sfx, 90); this.hit(t + 0.12, 'bandpass', 1500, 0.5, 0.35, this.sfx, 400); this.hit(t + 0.35, 'lowpass', 500, 0.4, 0.4, this.sfx, 80); }
      else if (name === 'trick') this.bell([72, 76, 79, 84].slice(0, 2 + Math.min(2, k)), 0.07, 0.13);
      else if (name === 'crack') { this.hit(t, 'lowpass', 240, 1.1, 1.1, this.sfx, 45); this.hit(t, 'bandpass', 1900, 0.09, 0.8, this.sfx, 700); this.hit(t + 0.13, 'bandpass', 1200, 0.16, 0.5, this.sfx, 300); }
      else if (name === 'rail') { this.hit(t, 'bandpass', 3200, 0.09, 0.5, this.sfx, 2200); this.voice('triangle', 88, t, 0.35, 0.07, 6000, [this.sfx]); this.hit(t + 0.05, 'bandpass', 2600, 0.5, 0.16, this.sfx, 1800); }
      else if (name === 'close') this.hit(t, 'bandpass', 1500, 0.2, 0.3, this.sfx, 500);
      else if (name === 'beep') this.voice('triangle', k ? 81 : 69, t, k ? 0.6 : 0.22, 0.26, 6000, [this.sfx]);
      else if (name === 'tap') this.voice('triangle', 78, t, 0.08, 0.1, 5000, [this.sfx]);
      else if (name === 'star') this.bell([79 + k * 4, 86 + k * 4], 0.08, 0.17);
      else if (name === 'bark') { const p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); if (p.pan) p.pan.value = clamp(k.p, -1, 1); p.connect(this.sfx); const f = (430 + Math.random() * 50) * k.k, m = c.createGain(); for (const [q, w, u] of [[820, 5, 1], [1550, 6, 0.55], [2700, 7, 0.22]]) { const b = c.createBiquadFilter(), z = c.createGain(); b.type = 'bandpass'; b.frequency.setValueAtTime(q * 0.8 * k.k, t); b.frequency.linearRampToValueAtTime(q * 1.15 * k.k, t + 0.05); b.frequency.linearRampToValueAtTime(q * 0.75 * k.k, t + 0.16); b.Q.value = w; z.gain.value = u; m.connect(b); b.connect(z); z.connect(p); } m.gain.setValueAtTime(0.0001, t); m.gain.exponentialRampToValueAtTime(1.5 * k.v, t + 0.012); m.gain.exponentialRampToValueAtTime(0.7 * k.v, t + 0.07); m.gain.exponentialRampToValueAtTime(0.001, t + 0.17); for (const [r, y] of [[1, 'sawtooth'], [1.51, 'square']]) { const o = c.createOscillator(); o.type = y; o.frequency.setValueAtTime(f * r * 0.7, t); o.frequency.exponentialRampToValueAtTime(f * r * 1.2, t + 0.035); o.frequency.exponentialRampToValueAtTime(f * r * 0.55, t + 0.17); o.connect(m); o.start(t); o.stop(t + 0.19); } this.hit(t, 'bandpass', 1500 * k.k, 0.07, 0.22 * k.v, p, 700); }
      else if (name === 'marmot') { const p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); if (p.pan) p.pan.value = clamp(k.p, -1, 1); p.connect(this.sfx); for (const [d, f, l] of [[0, 2950, 0.11], [0.17, 2850, 0.1], [0.32, 2780, 0.19]]) { const o = c.createOscillator(), g = c.createGain(), at = t + d; o.type = 'sine'; o.frequency.setValueAtTime(f * 0.86, at); o.frequency.exponentialRampToValueAtTime(f, at + 0.03); o.frequency.exponentialRampToValueAtTime(f * 0.78, at + l); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.16 * k.v, at + 0.015); g.gain.exponentialRampToValueAtTime(0.0008, at + l); o.connect(g); g.connect(p); g.connect(this.hall); o.start(at); o.stop(at + l + 0.02); } }
      else if (name === 'chough' || name === 'swish') { const p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); if (p.pan) p.pan.value = clamp(k.p, -1, 1); p.connect(this.sfx); if (name === 'swish') { this.hit(t, 'bandpass', 700, 0.34, 0.3 * k.v, p, 1900); this.hit(t + 0.1, 'bandpass', 2300, 0.3, 0.16 * k.v, p, 600); } else for (let i = 0, d = 0; i < 2 + ((Math.random() * 3) | 0); i++, d += 0.16 + Math.random() * 0.22) { const o = c.createOscillator(), g = c.createGain(), at = t + d, f = 2500 + Math.random() * 700; o.type = 'triangle'; o.frequency.setValueAtTime(f * 1.25, at); o.frequency.exponentialRampToValueAtTime(f, at + 0.05); o.frequency.exponentialRampToValueAtTime(f * 0.72, at + 0.15); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.09 * k.v + 0.0002, at + 0.015); g.gain.exponentialRampToValueAtTime(0.0002, at + 0.16); o.connect(g); g.connect(p); o.start(at); o.stop(at + 0.18); } }
      else if (name === 'boom') { const p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); if (p.pan) p.pan.value = clamp(k.p, -1, 1); p.connect(this.sfx); this.hit(t, 'lowpass', 160 + 260 * k.v, 0.9, 0.75 * k.v, p, 40); this.hit(t, 'bandpass', 900, 0.07, 0.3 * k.v * k.v, p, 300); if (Math.random() < 0.4) for (let i = 0; i < 9; i++) this.hit(t + 0.5 + Math.random() * 0.7, 'highpass', 3600, 0.03, 0.1 * k.v * k.v, p); }
      else if (name === 'sheave') for (let i = 0; i < 4; i++) { this.hit(t + i * 0.085, 'bandpass', 620 + (i % 2) * 130, 0.06, 0.2, this.sfx, 300); this.hit(t + i * 0.085, 'lowpass', 190, 0.09, 0.24, this.sfx, 90); }
      else if (name === 'coin') this.bell([88, 95], 0.06, 0.09);
      else if (name === 'buy') { this.bell([76, 83, 88, 95], 0.06, 0.15); this.hit(t, 'highpass', 5200, 0.12, 0.12, this.sfx); }
      else if (name === 'win') this.bell([67, 72, 76, 79, 84], 0.11, 0.2);
      else if (name === 'lose') this.bell([67, 64, 60], 0.16, 0.14);
    },
  };
  // if any sound call fails, carry on in silence
  for (const k of ['ride', 'engine', 'heli', 'bells', 'guns', 'scene', 'rumble', 'quiet', 'roar', 'thud', 'whoomph', 'splash', 'rocket', 'fx', 'play', 'setOn', 'tick', 'sleep']) { const f = A[k]; A[k] = function (...a) { if (this.broken) return; try { return f.apply(this, a); } catch (e) { this.fail(e); } }; }
  G.Audio = A;
})(window);
