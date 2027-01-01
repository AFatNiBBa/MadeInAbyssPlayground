// Comandi: tastiera, mouse e controller, tutti personalizzabili dal pannello Comandi. Lo schermo tattile è in tocco.js
const AZIONI: [azione: string, etichetta: string, tasto: string, pulsante?: number][] = [ // [azione, etichetta, tasto, pulsante del controller]
  ['su', 'Avanti', 'KeyW'], ['giu', 'Indietro', 'KeyS'], ['sx', 'Sinistra', 'KeyA'], ['dx', 'Destra', 'KeyD'], ['jump', 'Salta', 'Space', 0], ['dash', 'Schiva / corri', 'ShiftLeft', 1], ['light', 'Attacco leggero', 'm0', 2], ['heavy', 'Attacco pesante', 'm2', 3],
  ['e', 'Mossa 1', 'KeyE', 5], ['q', 'Mossa 2', 'KeyQ', 4], ['r', 'Mossa 3', 'KeyR', 6], ['c', 'Mossa 4', 'KeyC', 12], ['v', 'Mossa 5', 'KeyV', 15], ['f', 'Mossa speciale', 'KeyF', 7], ['lock', 'Aggancia la mira', 'Tab', 11], ['mappa', 'Mappa (Esplora)', 'KeyM', 8], ['pausa', 'Pausa', 'KeyP', 9],
  ['ritrai', 'Reg · Accorcia cavo', 'KeyZ'], ['estendi', 'Reg · Allunga cavo', 'KeyX'], ['orbita', 'Collega / scollega telecamera', 'KeyT', 10]
];
const Input = {
  k: {}, edge: {}, I: {} as Ingressi, prev: {}, lock: false, tasti: {}, pad: {}, fissi: { ArrowUp: 'su', ArrowDown: 'giu', ArrowLeft: 'sx', ArrowRight: 'dx', ShiftRight: 'dash', m1: 'lock' }, // seconde scelte, valide finché il tasto non serve ad altro
  base() { this.tasti = {}; this.pad = {}; for (const [a, , t, p] of AZIONI) { this.tasti[a] = t; if (p !== undefined) this.pad[a] = p; } this.indice(); },
  carica() { this.base(); const d = store.get('comandi', null); if (d) for (const [a, , , p] of AZIONI) { if (typeof d.tasti?.[a] === 'string') this.tasti[a] = d.tasti[a]; if (p !== undefined && Number.isInteger(d.pad?.[a])) this.pad[a] = d.pad[a]; } this.indice(); },
  indice() { this.inv = { ...this.fissi }; for (const a in this.tasti) this.inv[this.tasti[a]] = a; },
  salva() { this.indice(); store.set('comandi', { tasti: this.tasti, pad: this.pad }); this.k = {}; this.edge = {}; },
  azione(c) { return this.inv[c]; },
  lega(a, c, pad) { const M: Dizionario<string | number> = pad ? this.pad : this.tasti, altra = Object.keys(M).find(q => q !== a && M[q] === c); if (altra) M[altra] = M[a]; M[a] = c; this.salva(); return altra; }, // se il tasto era già preso, le due azioni se lo scambiano
  nomeTasto(c) { return { m0: 'Clic sx', m1: 'Clic centro', m2: 'Clic dx', Space: 'Spazio', ShiftLeft: 'Maiusc', ShiftRight: 'Maiusc dx', ControlLeft: 'Ctrl', ControlRight: 'Ctrl dx', AltLeft: 'Alt', AltRight: 'Alt Gr', Enter: 'Invio', Backspace: 'Canc. ind.', Delete: 'Canc', CapsLock: 'Bloc Maiusc', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Backquote: '\\', IntlBackslash: '<' }[c] || (/^m\d$/.test(c) ? 'Mouse ' + (+c[1] + 1) : c.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ')); },
  nomePad(b) { return ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Select', 'Start', 'L3', 'R3', 'Croce ↑', 'Croce ↓', 'Croce ←', 'Croce →'][b] || 'Tasto ' + b; },
  nome(a) { return Tocco.attivo && Tocco.nome(a) || this.nomeComando(a); },
  nomeComando(a) { return this.usePad && this.pad[a] !== undefined ? this.nomePad(this.pad[a]) : this.nomeTasto(this.tasti[a]); },
  testo(s) { return s.replace(/\{(\w+)\}/g, (_, a) => this.nome(a)); },
  dispositivo(p) { if (!!this.usePad === p) return; this.usePad = p; if (G.state === 'play') UI.skills(); },
  premi(c) { // c = codice del tasto o m0..m4
    this.k[c] = true; const a = this.inv[c]; if (!a) return; if (a !== 'mappa') this.agisci(a); this.dispositivo(false);
  },
  agisci(a) { // azione appena premuta, da qualunque dispositivo
    if (a === 'pausa') Game.pause();
    else if (G.state !== 'play') return;
    else if (a === 'lock') Vista.aggancia();
    else if (a === 'orbita') Vista.commutaOrbita();
    else if (a === 'mappa') { if (World.aperto) Esplora.carta(); }
    else this.edge[a] = true;
  },
  tiene(a) { return !!this.k[this.tasti[a]] || Tocco.tiene(a); },
  init() {
    this.carica(); addEventListener('keydown', e => { if (Comandi.aperto) return; if (G.state === 'play' && (this.inv[e.code] || e.code === 'Tab') && !e.metaKey && !/^F\d/.test(e.code)) e.preventDefault(); if (e.repeat) return; if (e.code === 'Escape') Game.pause(); else this.premi(e.code); });
    addEventListener('keyup', e => this.k[e.code] = false); addEventListener('blur', () => { this.k = {}; if (G.state === 'play') Game.pause(true); });
    const cv = G.renderer.domElement; cv.addEventListener('mousedown', e => { if (G.state !== 'play') return; if (!document.pointerLockElement) this.grab(); if (e.button) e.preventDefault(); this.premi('m' + e.button); });
    addEventListener('mouseup', e => { this.k['m' + e.button] = false; if (e.button > 2 && G.state === 'play') e.preventDefault(); }); addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('mousemove', e => { if (G.state === 'play' && (document.pointerLockElement || this.k.m0 || this.k.m2)) Vista.gira(e.movementX * .0023 * Cfg.sens, e.movementY * .0023 * Cfg.sens); });
    document.addEventListener('pointerlockchange', () => { const l = !!document.pointerLockElement; if (this.lock && !l && G.state === 'play') Game.pause(true); this.lock = l; }); Comandi.init(); Tocco.init();
  },
  grab() { if (Tocco.attivo) return Tocco.schermoIntero(); try { const p = G.renderer.domElement.requestPointerLock(); p?.catch?.(() => { }); } catch { } },
  controller() { return [...(navigator.getGamepads?.() || [])].find(Boolean); },
  read(dt) {
    const I = this.I, H: any = {}; for (const [a] of AZIONI) H[a] = false; for (const c in this.k) if (this.k[c] && this.inv[c]) H[this.inv[c]] = true; I.mx = H.dx - H.sx; I.my = H.su - H.giu; Tocco.leggi(I); for (const d of Tocco.dita.values()) if (d.azione) H[d.azione] = true; if (Tocco.corre) H.dash = true; const p = this.controller(); if (p) {
      const dz = (v: number) => Math.abs(v) < .16 ? 0 : v; if (dz(p.axes[0]) || dz(p.axes[1])) { I.mx = p.axes[0]; I.my = -p.axes[1]; this.dispositivo(true); } Vista.gira(dz(p.axes[2]) * dt * 3.3 * Cfg.sens, dz(p.axes[3]) * dt * 2.3 * Cfg.sens);
      for (const a in this.pad) { const d = !!p.buttons[this.pad[a]]?.pressed; if (d) H[a] = true; if (d && !this.prev[a]) { this.dispositivo(true); this.agisci(a); } this.prev[a] = d; }
    }
    for (const a of ['jump', 'dash', 'light', 'heavy', 'e', 'c', 'q', 'v', 'r', 'f']) { (I as any)[a] = H[a]; (I as any)['p' + a[0].toUpperCase() + a.slice(1)] = !!this.edge[a]; } I.lock = H.lock; this.edge = {}; return I;
  }
} as Partial<Dispositivi> as Dispositivi;
const Comandi = {
  aperto: false, attesa: null,
  init() { document.querySelectorAll<HTMLElement>('.tocomandi').forEach(b => b.onclick = () => this.apri()); $('comandiOk').onclick = () => this.chiudi(); $('comandiBase').onclick = () => { this.annulla(); Input.base(); Input.salva(); this.disegna(); this.dico('Comandi predefiniti ripristinati'); };
    addEventListener('keydown', e => { if (!this.aperto) return; if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); this.attesa ? this.annulla() : this.chiudi(); } else if (this.attesa) { e.preventDefault(); e.stopImmediatePropagation(); if (!this.attesa.pad && !e.repeat) this.prendi(e.code); } }, true);
    addEventListener('mousedown', e => { if (!this.attesa) return; e.preventDefault(); e.stopImmediatePropagation(); if (this.attesa.pad) return this.annulla(); this.prendi('m' + e.button); this.muto = true; setTimeout(() => this.muto = false, 350); }, true); addEventListener('click', e => { if (this.muto) { this.muto = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true); },
  dico(t) { $('comandiMsg').textContent = t; },
  apri() { this.da = G.state === 'pause' ? 'pause' : 'menu'; this.aperto = true; Snd.play('ui'); this.dico('Scegli una casella, poi premi il tasto che vuoi usare.'); this.disegna(); UI.show('comandi'); $('comandiOk').focus(); },
  chiudi() { this.annulla(); this.aperto = false; UI.nomi(); UI.show(this.da); },
  annulla() { if (!this.attesa) return; this.attesa = null; this.disegna(); this.dico('Scegli una casella, poi premi il tasto che vuoi usare.'); },
  chiede(a, pad) { this.attesa = { a, pad }; this.disegna(); const n = AZIONI.find(q => q[0] === a)[1]; if (pad && !Input.controller()) { this.dico('Nessun controller rilevato: collegalo e premi un pulsante. Esc annulla.'); } else this.dico(`${n}: premi ${pad ? 'un pulsante del controller' : 'un tasto o un pulsante del mouse'}. Esc annulla.`); if (pad) { let prima = Input.controller()?.buttons.map(b => b.pressed) || []; const giro = () => { if (this.attesa?.a !== a || !this.attesa.pad) return; const b = (Input.controller()?.buttons || []) as GamepadButton[]; for (let i = 0; i < b.length; i++) if (b[i].pressed && !prima[i]) return this.prendi(i); prima = b.map(q => q.pressed); requestAnimationFrame(giro); }; giro(); } },
  prendi(c) { const { a, pad } = this.attesa, et = (q: string) => AZIONI.find(z => z[0] === q)[1]; this.attesa = null; const altra = Input.lega(a, c, pad); this.disegna(); Snd.play('ui'); const nome = pad ? Input.nomePad(c as number) : Input.nomeTasto(c as string); this.dico(altra ? `${nome} era di “${et(altra)}”: le due azioni si sono scambiate il tasto.` : `${et(a)}: ${nome}`); $('comandiL').querySelector<HTMLElement>(`[data-a="${a}"][data-p="${+!!pad}"]`)?.focus(); },
  disegna() {
    const P = CHARS[Game.sel].moves, mossa = (a: string) => P.find(m => m[2] === a)?.[1].replace(/ \(.*/, ''), b = $('comandiL'); b.innerHTML = '<div class="ct"><span></span><b>Tastiera e mouse</b><b>Controller</b></div>'; for (const [a, n, , p] of AZIONI) {
      const r = document.createElement('div'), m = mossa(a), s = document.createElement('span'); r.className = 'cr'; s.textContent = n; if (m) { const i = document.createElement('i'); i.textContent = m; s.append(i); } r.append(s); for (const pad of [false, true]) { const q = document.createElement('button'), att = this.attesa?.a === a && !!this.attesa.pad === pad; q.dataset.a = a; q.dataset.p = pad ? '1' : '0'; if (pad && p === undefined) { q.disabled = true; q.textContent = ['su', 'giu', 'sx', 'dx'].includes(a) ? 'Levetta sx' : ''; } else { q.textContent = att ? 'Premi…' : pad ? Input.nomePad(Input.pad[a]) : Input.nomeTasto(Input.tasti[a]); q.setAttribute('aria-label', `${n}, ${q.textContent}. Cambia`); if (att) q.className = 'att'; q.onclick = () => this.chiede(a, pad); } r.append(q); } b.append(r); }
  }
} as PannelloComandi;
