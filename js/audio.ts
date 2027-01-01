// Tutti i suoni sono sintetizzati con WebAudio: nessun file esterno
const Snd = {
  ctx: null, vol: .6, last: {}, loops: {}, intensity: 0, nextNote: 0, step: 0,
  init() {
    if (this.ctx) { this.ctx.resume(); return; }
    const c = this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    this.master = c.createGain(); this.master.gain.value = this.vol;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 6;
    this.master.connect(comp); comp.connect(c.destination);
    this.sfx = c.createGain(); this.sfx.connect(this.master);
    this.mus = c.createGain(); this.mus.gain.value = .5; this.mus.connect(this.master);
    const n = c.sampleRate * 2, b = this.noiseBuf = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const ir = c.createBuffer(2, c.sampleRate * 2.6, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const x = ir.getChannelData(ch); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / x.length, 3); }
    this.rev = c.createConvolver(); this.rev.buffer = ir;
    const rg = c.createGain(); rg.gain.value = .35; this.rev.connect(rg); rg.connect(this.master);
    this.nextNote = c.currentTime + .1;
  },
  setVol(v) { this.vol = v; if (this.master) this.master.gain.value = v; },
  env(g, t, a, peak, dur) { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + dur); },
  tone(f0, f1, dur, { type = 'sine', v = .3, a = .004, d = 0, rev = 0, bus }: Nota<OscillatorType> = {}) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime + d, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    this.env(g, t, a, v, dur); o.connect(g); g.connect(bus || this.sfx); if (rev) g.connect(this.rev);
    o.start(t); o.stop(t + dur + a + .05);
  },
  noise(f0, f1, dur, { type = 'bandpass', q = 1, v = .4, a = .003, d = 0, rev = 0, bus }: Nota<BiquadFilterType> & { q?: number } = {}) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime + d, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; s.loop = true; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    this.env(g, t, a, v, dur); s.connect(f); f.connect(g); g.connect(bus || this.sfx); if (rev) g.connect(this.rev);
    s.start(t, Math.random()); s.stop(t + dur + a + .05);
  },
  bell(f, v = .3, dur = 2.5) { [1, 2.01, 2.76, 5.4, 8.9].forEach((m, i) => this.tone(f * m, f * m * .995, dur / (1 + i * .6), { v: v / (1 + i), rev: 1 })); },
  play(n) {
    if (!this.ctx) return; const t = performance.now(); if (t - (this.last[n] || 0) < 45) return; this.last[n] = t;
    const r = rand(.92, 1.08), T = this.tone.bind(this), N = this.noise.bind(this);
    ({
      hit() { N(1800 * r, 300, .1, { v: .5 }); T(190 * r, 55, .13, { type: 'triangle', v: .5 }); },
      heavy() { N(900, 90, .3, { v: .7, rev: 1 }); T(130 * r, 32, .4, { v: .8 }); T(620 * r, 200, .12, { type: 'square', v: .12 }); },
      clank() { [820, 1310, 2140].forEach(f => T(f * r, f * r * .98, .22, { type: 'triangle', v: .13, rev: 1 })); N(4000, 2000, .05, { v: .25 }); },
      swing() { N(500 * r, 1800, .13, { q: 2, v: .22 }); },
      chain() { for (let i = 0; i < 7; i++) T(1500 * rand(.8, 1.3), 1200, .03, { type: 'square', v: .05, d: i * .028 }); N(700, 2600, .2, { q: 3, v: .25 }); },
      latch() { this.play('clank'); T(90, 45, .2, { v: .5 }); },
      reel() { for (let i = 0; i < 10; i++) T(420 + i * 45, 300, .025, { type: 'sawtooth', v: .06, d: i * .03 }); N(400, 2400, .35, { q: 1.5, v: .3 }); },
      throw() { N(300, 1600, .3, { q: 1.5, v: .5 }); T(100, 230, .2, { v: .3 }); },
      jump() { N(300, 900, .12, { v: .18 }); T(180, 330, .11, { v: .15 }); },
      leap() { N(200, 2200, .35, { v: .4, q: 1.4 }); T(80, 310, .25, { v: .4 }); },
      dash() { N(2600, 400, .22, { q: 1.2, v: .35 }); },
      land() { N(300, 80, .13, { v: .35 }); },
      step() { N(420 * r, 160, .05, { v: .1 }); },
      blade() { N(3000 * r, 7000, .16, { q: 3, v: .3 }); T(900 * r, 300, .14, { type: 'sawtooth', v: .1 }); },
      ignite() { N(400, 4500, .5, { q: .8, v: .4, rev: 1 }); T(110, 440, .4, { type: 'sawtooth', v: .15 }); },
      claw() { for (let i = 0; i < 3; i++) N(5200 * r, 1500, .1, { q: 5, v: .4, d: i * .025 }); },
      bite() { N(1200, 200, .07, { v: .7 }); N(2500, 500, .1, { v: .5, d: .07 }); T(150, 50, .2, { type: 'square', v: .2 }); },
      heal() { [523, 659, 880].forEach((f, i) => T(f, f, .3, { v: .1, d: i * .06, rev: 1 })); },
      net() { T(300, 1200, .2, { type: 'triangle', v: .25 }); for (let i = 0; i < 5; i++) T(700 + i * 200, 500, .08, { type: 'triangle', v: .1, d: i * .03 }); },
      canto() { const f = rand(1500, 2900), n = Math.floor(rand(2, 6)), g = rand(.8, 1.35); for (let i = 0; i < n; i++) T(f * (i % 2 ? g : 1), f * (i % 2 ? 1 : g), .07, { v: .025, d: i * .1, rev: 1 }); },
      shot() { T(900 * r, 160, .08, { type: 'square', v: .14 }); N(3000, 700, .06, { v: .25 }); },
      zap() { for (let i = 0; i < 5; i++) N(rand(2000, 6000), 800, .05, { v: .5, d: i * .035, q: 4 }); T(70, 40, .3, { type: 'sawtooth', v: .3, rev: 1 }); },
      charge() { T(120, 900, .8, { type: 'sine', v: .14, a: .3 }); },
      crab() { T(75 * r, 48, .7, { type: 'sawtooth', v: .3, a: .08, rev: 1 }); N(200, 90, .6, { v: .3 }); },
      hiss() { N(5200, 2600, .45, { q: 2, v: .2, a: .06 }); for (let i = 0; i < 6; i++) T(1800 * rand(.8, 1.4), 900, .02, { v: .1, d: i * .05 }); },
      battito() { N(420 * r, 90, .2, { q: .8, v: .32 }); }, // colpo d'ala
      lingua() { N(900 * r, 3200, .09, { q: 3, v: .3 }); T(520 * r, 180, .12, { type: 'triangle', v: .2 }); },
      lamento() { // un richiamo che sembra una voce umana
        [[430, 640, 0, .32], [660, 520, .3, .3], [540, 330, .62, .75]].forEach(([a, b, d, n]) => { T(a * r, b * r, n, { type: 'triangle', v: .2, a: .07, d, rev: 1 }); T(a * r * 2.01, b * r * 1.98, n, { v: .07, a: .09, d, rev: 1 }); });
      },
      crystal() { [1800, 2700, 3900].forEach(f => T(f * r, f * .9, .22, { v: .08, rev: 1 })); },
      break() { N(1400, 120, .4, { v: .55, rev: 1 }); T(90 * r, 30, .3, { v: .4 }); },
      die() { N(2200, 100, .6, { v: .5, rev: 1 }); T(400 * r, 40, .6, { type: 'triangle', v: .3, rev: 1 }); },
      hurt() { T(240, 80, .25, { type: 'sawtooth', v: .3 }); N(800, 200, .2, { v: .5 }); },
      perfect() { T(1200, 200, .6, { v: .2, rev: 1 }); this.bell(740, .12, 1.4); },
      faroCharge() { T(55, 220, .62, { type: 'sawtooth', v: .28, a: .1 }); T(220, 1760, .6, { v: .16, a: .3 }); N(300, 5000, .6, { q: 2, v: .3, a: .35 }); },
      faroFire() { // tuono, sirena da nebbia e coda lunga
        N(6000, 60, 1.5, { type: 'lowpass', v: 1, rev: 1 }); N(900, 200, .9, { v: .7, rev: 1 }); T(150, 22, 1.5, { v: 1 }); T(75, 30, 1.2, { type: 'square', v: .3 });
        [87, 130.5, 174].forEach(f => T(f, f * .94, 1.7, { type: 'sawtooth', v: .17, a: .03, rev: 1 })); T(1900, 90, .5, { type: 'sawtooth', v: .2, rev: 1 }); },
      toll() { this.bell(98, .6, 4); N(150, 50, 1, { v: .3, rev: 1 }); },
      wave() { this.bell(196, .3, 3); T(65, 98, 1.4, { type: 'sawtooth', v: .15, a: .4, rev: 1 }); },
      ui() { T(660, 880, .08, { type: 'triangle', v: .15 }); },
      nope() { T(180, 130, .12, { type: 'square', v: .08 }); }
    } as Dizionario<(this: Suono) => void>)[n]?.call?.(this);
  },
  loop(n, on) { // fasci continui
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    if (on && !this.loops[n]) {
      const g = c.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(n === 'beam' ? .4 : .2, t + .12); g.connect(this.sfx); g.connect(this.rev);
      const nodes: AudioScheduledSourceNode[] = [];
      const osc = (f: number, type: OscillatorType, v: number) => { const o = c.createOscillator(), h = c.createGain(); o.type = type; o.frequency.value = f; h.gain.value = v; o.connect(h); h.connect(g); o.start(); nodes.push(o); return o; };
      if (n === 'beam') { osc(48, 'sawtooth', .5); osc(72.5, 'sawtooth', .3); osc(145, 'square', .08); }
      else if (n === 'laser') { osc(740, 'sawtooth', .15); osc(747, 'sawtooth', .15); osc(110, 'triangle', .4); }
      else { osc(60, 'triangle', .4); }
      const s = c.createBufferSource(), f = c.createBiquadFilter(), h = c.createGain(); s.buffer = this.noiseBuf; s.loop = true;
      f.type = 'bandpass'; f.frequency.value = n === 'beam' ? 700 : n === 'laser' ? 4500 : 900; h.gain.value = .5; s.connect(f); f.connect(h); h.connect(g); s.start(); nodes.push(s);
      this.loops[n] = { g, nodes };
    } else if (!on && this.loops[n]) {
      const L = this.loops[n]; delete this.loops[n]; L.g.gain.cancelScheduledValues(t); L.g.gain.setTargetAtTime(.0001, t, .06); L.nodes.forEach(o => o.stop(t + .4));
    }
  },
  stopLoops() { Object.keys(this.loops).forEach(k => this.loop(k, false)); },
  music() { // colonna sonora generativa: più nemici, più ritmo
    if (!this.ctx) return; const c = this.ctx; if (c.currentTime > this.nextNote + 1) this.nextNote = c.currentTime + .05;
    const chords = [[50, 57, 62, 65, 69], [46, 53, 58, 62, 69], [53, 60, 65, 69, 72], [48, 55, 60, 64, 67], [43, 50, 58, 62, 67], [46, 53, 58, 65, 70], [45, 52, 57, 61, 64], [45, 52, 57, 64, 67]];
    const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
    while (this.nextNote < c.currentTime + .15) {
      const d = this.nextNote - c.currentTime, s = this.step % 16, ch = chords[Math.floor(this.step / 16) % 8], I = this.intensity, o = { bus: this.mus, d, rev: 1 };
      if (s === 0) ch.slice(0, 4).forEach(m => this.tone(hz(m), hz(m) * 1.002, 3, { ...o, type: 'triangle', v: .07, a: .5 }));
      if ([0, 3, 6, 8, 11, 14].includes(s) || (I > .6 && s % 2 === 0)) this.tone(hz(ch[(s * 7 + this.step) % 5] + 12), hz(ch[(s * 7 + this.step) % 5] + 12), .6, { ...o, v: .06 + .03 * I });
      if (I > .1 && (s === 0 || s === 8 || (I > .6 && s === 11))) this.tone(120, 38, .28, { bus: this.mus, d, v: .5 * I + .15 });
      if (I > .3 && s % 8 === 4) this.noise(1700, 500, .16, { bus: this.mus, d, v: .22 * I, rev: 1 });
      if (I > .2 && s % 2 === 0) { this.noise(8000, 6000, .03, { bus: this.mus, d, v: .07 }); this.tone(hz(ch[0] - 12), hz(ch[0] - 12), .2, { bus: this.mus, d, type: 'sawtooth', v: .09 * I }); }
      this.step++; this.nextNote += lerp(.17, .125, I);
    }
  }
} as Suono;
