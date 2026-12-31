// Ciò che la telecamera fa oltre a inseguire il personaggio (Cam in main.js):
// zoom con la rotella, orbita libera, apertura sulla sfera di Reg, modalità foto.
const Vista = {
  orbita: null, // { yaw, pitch } quando la telecamera è scollegata dalla mira
  foto: false,
  zoom: { menu: { meta: 1, k: 1, min: .28, max: 1.4 }, play: { meta: 1, k: 1, min: .34, max: 2 } },
  extra: 0,     // distanza aggiunta per inquadrare la sfera
  base: Cam.dist,

  init() {
    const badge = this.badge = document.createElement('span');
    badge.style.cssText = 'position:absolute;top:14px;left:50%;transform:translateX(-50%);padding:6px 12px;border-radius:6px;background:#082033da;color:#ffe9bd;font-size:13px';
    $('hud').append(badge);
    this.scollega(false);
    addEventListener('wheel', e => this.rotella(e), { passive: false });
    $('foto').onclick = () => this.fotografa(true);
    // In modalità foto un tasto o un clic non arrivano al gioco: Esc o il clic la chiudono.
    addEventListener('keydown', e => {
      if (!this.foto) return;
      e.stopImmediatePropagation();
      if (e.code === 'Escape') this.fotografa(false);
    }, true);
    addEventListener('mousedown', e => {
      if (!this.foto) return;
      e.stopImmediatePropagation();
      this.fotografa(false);
    }, true);
  },
  fotografa(on) {
    this.foto = on;
    document.body.classList.toggle('foto', on);
    if (on) $('foto').blur();
  },

  // ---- zoom ----
  rotella(e) {
    const z = this.zoom[G.state], panel = $('menu');
    if (!z || e.ctrlKey || e.metaKey || !e.deltaY || Comandi.aperto) return;
    // Lascia scorrere i comandi se il menu non entra nello schermo.
    if (G.state === 'menu' && panel.scrollHeight > panel.clientHeight + 1 && e.clientX < panel.getBoundingClientRect().left + panel.clientWidth * .04 + 530) return;
    e.preventDefault();
    const unita = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 100 : 1; // righe, pagine o pixel
    this.ingrandisci(Math.exp(clamp(e.deltaY * unita, -160, 160) * .0015));
  },
  ingrandisci(k) { // k > 1 allontana
    const z = this.zoom[G.state];
    if (z) z.meta = clamp(z.meta * k, z.min, z.max);
  },
  menu(t) {
    const z = this.zoom.menu, c = G.camera;
    Cam.menu(t);
    z.k = damp(z.k, z.meta, 14, Math.min(.1, t - (this.menuT ?? t)));
    this.menuT = t;
    c.position.lerp(V(0, G.player.def.inquadratura || 1.16, 0), 1 - z.k);
    c.updateMatrixWorld();
  },
  update(dt, real) {
    const z = this.zoom.play, sfera = (G.player as Reg).sparo?.sfera;
    z.k = damp(z.k, z.meta, 14, real);
    const apertura = sfera ? smooth(0, 1.9, sfera.tempo) * (1 - smooth(2.94, FINE_SFERA, sfera.tempo)) : 0;
    this.extra = damp(this.extra, (RAGGIO_SFERA * 2.1 - this.base) * apertura, apertura ? 12 : 5, real);
    Cam.dist = this.base * (G.player.def.distanza || 1) * Math.max(1, z.k) + this.extra;
    if (this.orbita) this.gira360(dt, real); else Cam.update(dt, real);
    // Avvicina anche l'offset di spalla lungo il segmento già libero da ostacoli.
    if (z.k >= 1 || !Cam.f || this.extra >= .1) return;
    const c = G.camera, distanza = c.position.distanceTo(Cam.f);
    if (distanza <= 1.1) return;
    c.position.lerp(Cam.f, 1 - Math.max(z.k, 1.1 / distanza));
    c.updateMatrixWorld();
  },

  // ---- orbita (pulsante Vista) ----
  // Serve a guardare le azioni da ogni lato: cambia solo l'inquadratura, mai il mirino, la direzione del personaggio o gli
  // assi dei comandi. Il mirino diventa ciò che il personaggio ha davanti. Per questo ogni azione si dirige con
  // Player.aim, Cam.dir, Cam.yaw o Vista.origineMira, mai con la posizione o l'orientamento di G.camera.
  scollega(on) {
    if (on) {
      this.orbita = { yaw: Cam.yaw, pitch: Cam.pitch };
      Cam.target = null;
      Cam.yaw = G.player.face;
      this.miraAvanti();
      this.badge.textContent = 'Telecamera libera · ' + Input.nome('orbita') + ' per ricollegare';
    } else if (this.orbita) {
      Object.assign(Cam, this.orbita);
      Cam.dir.copy(G.camera.getWorldDirection(V()));
      this.orbita = null;
    }
    this.badge.hidden = !on;
    $('cross').style.visibility = on ? 'hidden' : '';
  },
  commutaOrbita() { this.scollega(!this.orbita); },
  miraAvanti() { // la mira segue il personaggio
    const f = G.player.face, p = Cam.pitch;
    Cam.dir.set(Math.sin(f) * Math.cos(p), Math.sin(p), Math.cos(f) * Math.cos(p));
  },
  gira360(dt, real) {
    const { yaw, pitch, dir } = Cam;
    Object.assign(Cam, this.orbita, { dir: V(), kick: 0 });
    Cam.update(dt, real);
    Object.assign(Cam, { yaw, pitch, dir });
    this.miraAvanti();
  },
  gira(x, y) { Cam.turn.call(this.orbita || Cam, x, y); },
  aggancia() { this.scollega(false); Cam.toggleLock(); },
  get direzione() { return (this.orbita || Cam).yaw; }, // dove guarda la telecamera, anche scollegata: orienta la minimappa
  origineMira(p) { return this.orbita ? p.center() : G.camera.position; }
} as Partial<GestioneVista> as GestioneVista;
