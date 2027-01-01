/* Comandi per schermi tattili. Si attivano al primo tocco e si spengono appena si usa mouse o tastiera.
     metà sinistra   levetta che nasce sotto il dito; spinta oltre il bordo corre
     metà destra     trascinando si gira la telecamera, con due dita si regola la distanza
     mirino          con la vista scollegata si trascina
     pulsanti        le mosse del personaggio (le caselle di #skills), salto, schivata e servizio;
                     tenendone uno premuto e trascinando si continua a mirare */
const SERVIZIO = [['jump', 'Salta'], ['dash', 'Schiva'], ['ritrai', 'Cavo −'], ['estendi', 'Cavo +'], ['lock', 'Mira'], ['orbita', 'Vista'], ['pausa', 'Pausa']];
// distanza del centro di ogni pulsante dall'angolo in basso a destra, in pixel
const POSTI: { mosse: Coppia[] } & { [azione: string]: number[] | Coppia[] } = {
  light: [58, 58], heavy: [134, 42], dash: [118, 102], jump: [56, 138],
  mosse: [[196, 42], [184, 103], [150, 160], [100, 198], [40, 202], [256, 42]], ritrai: [246, 103], estendi: [212, 160]
};

const Tocco = {
  attivo: false,
  dita: new Map(), // pointerId → { tipo: levetta | vista | azione, x, y, ... }
  RAGGIO: 52, CORSA: 1.35,

  init() {
    const levetta = this.levetta = document.createElement('div');
    levetta.id = 'levetta';
    levetta.innerHTML = '<i></i>';
    $('hud').append(levetta);
    for (const [tipo, fn] of [['pointerdown', 'giu'], ['pointermove', 'muovi'], ['pointerup', 'su'], ['pointercancel', 'su']] as const) addEventListener(tipo, e => this[fn](e), true);
    // niente scorrimento, zoom della pagina o clic simulati durante il gioco
    addEventListener('touchstart', e => { if ((G.state === 'play' || (e.target as HTMLElement).closest?.('[data-tocco]')) && e.cancelable) e.preventDefault(); }, { passive: false, capture: true });
    addEventListener('keydown', () => this.usa(false));
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.dita.clear(); if (G.state === 'play') Game.pause(true); } });
    $('mappa').dataset.tocco = 'mappa';
    this.usa(matchMedia('(pointer:coarse)').matches);
  },
  usa(on) {
    if (this.attivo === on) return;
    this.attivo = on;
    document.body.classList.toggle('tocco', on);
    this.dita.clear();
    if (UI.sk || G.state === 'menu') UI.nomi();
  },
  // a tutto schermo e in orizzontale, dove il telefono lo permette
  async schermoIntero() {
    if (!this.attivo || document.fullscreenElement) return;
    try {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      await screen.orientation.lock('landscape');
    } catch { /* non disponibile, per esempio su iPhone: si gioca nella pagina */ }
  },

  // ---- pulsanti ----
  // il trattino nel nome breve di una mossa segna dove può andare a capo
  nome(a) { return G.player?.def.moves.find(m => m[2] === a)?.[0].replace('-', '') || SERVIZIO.find(s => s[0] === a)?.[1]; },
  disponi() { // dopo UI.skills: le caselle delle mosse diventano pulsanti rotondi
    const box = $('skills');
    if (!this.attivo) return;
    // chi rinuncia a un comando comune (def.comuni) ne lascia il posto alla prima mossa
    const { moves, comuni = {} } = G.player.def, liberi = [...(comuni.dash === null ? [POSTI.dash as number[]] : []), ...POSTI.mosse];
    for (const e of box.children as Iterable<HTMLElement>) {
      const a = e.dataset.k;
      e.dataset.tocco = a;
      (e.lastChild as HTMLElement).innerHTML = moves.find(m => m[2] === a)[0].replace('-', '&shy;');
      this.metti(e, POSTI[a] as number[] || liberi.shift());
    }
    for (const [a, nome] of SERVIZIO) {
      if ((a === 'ritrai' || a === 'estendi') && !(G.player as Reg).cavi || comuni[a] === null) continue;
      const e = document.createElement('div');
      e.className = 'servizio';
      e.dataset.tocco = a;
      e.textContent = comuni[a] || nome;
      if (POSTI[a]) this.metti(e, POSTI[a] as number[]);
      box.append(e);
    }
  },
  metti(e, [x, y]) { e.style.right = x + 'px'; e.style.bottom = y + 'px'; },

  // ---- dita ----
  giu(e) {
    if (e.pointerType === 'mouse') return this.usa(false);
    this.usa(true);
    if (G.state !== 'play') return;
    const { clientX: x, clientY: y } = e, pulsante = (e.target as HTMLElement).closest?.<HTMLElement>('[data-tocco]');
    const dito: Dito = { tipo: 'vista', x, y };
    if (pulsante) {
      Object.assign(dito, { tipo: 'azione', azione: pulsante.dataset.tocco, pulsante });
      pulsante.classList.add('giu');
      Input.agisci(dito.azione);
    } else if (Vista.sulMirino(x, y)) dito.tipo = 'mirino';
    else if (x < innerWidth * .45 && !this.trova('levetta')) {
      Object.assign(dito, { tipo: 'levetta', x0: x, y0: y });
      this.levetta.style.cssText = `left:${x}px;top:${y}px`;
      this.levetta.classList.add('on');
      this.pomello(0, 0);
    }
    if (G.state === 'play') this.dita.set(e.pointerId, dito); else pulsante?.classList.remove('giu'); // il pulsante ha messo in pausa
  },
  muovi(e) {
    const dito = this.dita.get(e.pointerId);
    if (!dito) return;
    const { clientX: x, clientY: y } = e, altro = dito.tipo === 'vista' && [...this.dita.values()].find(d => d !== dito && d.tipo === 'vista');
    if (dito.tipo === 'levetta') this.pomello(x - dito.x0, y - dito.y0);
    else if (dito.tipo === 'mirino') Vista.trascina(x, y);
    else if (altro) Vista.ingrandisci(Math.hypot(dito.x - altro.x, dito.y - altro.y) / Math.max(1, Math.hypot(x - altro.x, y - altro.y)));
    else if (G.state === 'play') Vista.gira((x - dito.x) * .0062 * Cfg.sens, (y - dito.y) * .0052 * Cfg.sens);
    dito.x = x;
    dito.y = y;
  },
  su(e) {
    const dito = this.dita.get(e.pointerId);
    if (!dito) return;
    this.dita.delete(e.pointerId);
    dito.pulsante?.classList.remove('giu');
    if (dito.tipo === 'levetta') this.levetta.classList.remove('on');
  },
  trova(tipo) { for (const d of this.dita.values()) if (d.tipo === tipo) return d; },
  pomello(dx, dy) {
    const k = Math.min(1, this.RAGGIO / (Math.hypot(dx, dy) || 1));
    (this.levetta.firstChild as HTMLElement).style.transform = `translate(${dx * k}px,${dy * k}px)`;
  },

  // ---- lettura, da Input ----
  tiene(a) {
    for (const d of this.dita.values()) if (d.azione === a) return true;
    return a === 'dash' && this.corre;
  },
  leggi(I) {
    const d = this.trova('levetta');
    this.corre = false;
    if (!d) { this.levetta.classList.remove('on'); return; }
    const dx = (d.x - d.x0) / this.RAGGIO, dy = (d.y0 - d.y) / this.RAGGIO, L = Math.hypot(dx, dy);
    this.corre = L > this.CORSA;
    this.levetta.classList.toggle('corre', this.corre);
    if (L < .16) return;
    I.mx = dx / Math.max(1, L);
    I.my = dy / Math.max(1, L);
  }
} as ComandiTocco;
