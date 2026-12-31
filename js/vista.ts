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
  // assi dei comandi. Il mirino resta fermo sul punto del mondo in cui è stato lasciato (`mirino`): il personaggio ci si gira
  // quando agisce, come con la vista collegata. Per questo ogni azione si dirige con Player.aim, Cam.dir, Cam.yaw o
  // Vista.origineMira, mai con la posizione o l'orientamento di G.camera.
  scollega(on) {
    if (on && !this.orbita) {
      this.mirino = this.sottoSchermo(innerWidth / 2, innerHeight / 2, true);
      this.orbita = { yaw: Cam.yaw, pitch: Cam.pitch };
      this.miraAlPunto();
      this.badge.textContent = 'Telecamera libera · ' + Input.nome('orbita') + ' per ricollegare';
    } else if (!on && this.orbita) {
      Object.assign(Cam, this.orbita);
      Cam.dir.copy(G.camera.getWorldDirection(V()));
      this.orbita = this.tenuta = null;
      this.nascondiSegno();
    }
    this.badge.hidden = !on;
  },
  commutaOrbita() { this.scollega(!this.orbita); },
  gira360(dt, real) {
    const { yaw, pitch, dir, target } = Cam;
    Object.assign(Cam, this.orbita, { dir: V(), target: null, kick: 0 });
    Cam.update(dt, real);
    Object.assign(Cam, { yaw, pitch, dir, target: target?.dead ? null : target });
    if (this.tenuta && !Input.I.lock) { // Mira rilasciato: se non ha spostato il mirino era un tocco, quindi aggancia
      if (this.tenuta.mossa < .04) Cam.toggleLock();
      this.tenuta = null;
    }
    this.miraAlPunto();
    this.segno();
  },
  gira(x, y) {
    if (!this.tenuta || !this.schermo) return Cam.turn.call(this.orbita || Cam, x, y);
    const k = innerHeight / 2 / Math.tan(G.camera.fov * Math.PI / 360); // pixel per radiante
    this.tenuta.mossa += Math.abs(x) + Math.abs(y);
    if (this.tenuta.mossa >= .04) this.trascina(clamp(this.schermo.x + x * k, 0, innerWidth), clamp(this.schermo.y + y * k, 0, innerHeight));
  },
  aggancia() { if (this.orbita) this.tenuta = { mossa: 0 }; else Cam.toggleLock(); },

  // ---- mirino con la vista scollegata ----
  miraAlPunto() { // un nemico agganciato lo porta con sé
    if (Cam.target) this.mirino.copy(Cam.target.center());
    const d = this.mirino.clone().sub(G.player.center());
    if (d.length() > .3) Cam.dir.copy(d.normalize());
  },
  // Ciò che sta sotto un punto dello schermo. `oltre`: solo da dove sta il personaggio in poi, come la mira normale.
  sottoSchermo(x, y, oltre) {
    const C = G.camera, P = G.player, o = C.position, d = V(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2, .5).unproject(C).sub(o).normalize();
    const da = oltre ? Math.max(0, P.center().sub(o).dot(d)) + .3 : .5, muro = World.ray(o.clone().addScaledVector(d, da), d, 60);
    let t = da + (muro ? muro.dist : 46);
    for (const e of G.enemies) {
      if (e.dead || P.ignora(e)) continue;
      const v = e.center().sub(o), u = v.dot(d);
      if (u > da && u < t && v.addScaledVector(d, -u).length() < e.radius) t = u;
    }
    return o.clone().addScaledVector(d, t);
  },
  sulMirino(x, y) { return !!this.schermo && Math.hypot(x - this.schermo.x, y - this.schermo.y) < 46; },
  trascina(x, y) {
    Cam.target = null;
    this.mirino = this.sottoSchermo(x, y);
    this.schermo = { x, y };
    this.miraAlPunto();
  },
  segno() { // il mirino sullo schermo e una fila di puntini dal personaggio a ciò che colpirebbe
    if (G.state !== 'play') return;
    if (!this.puntini) {
      const k = document.createElement('canvas'), c = k.getContext('2d');
      k.width = k.height = 32;
      for (const [colore, r] of [['#17304a', 15], ['#fff0c8', 9]] as const) { // col bordo scuro si leggono su ogni sfondo
        c.fillStyle = colore;
        c.beginPath();
        c.arc(16, 16, r, 0, TAU);
        c.fill();
      }
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(48 * 3), 3));
      this.puntini = new THREE.Points(g, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(k), sizeAttenuation: false, transparent: true, opacity: .9, depthTest: false, depthWrite: false, fog: false }));
      this.puntini.frustumCulled = false;
      this.puntini.renderOrder = 50;
      G.scene.add(this.puntini);
    }
    const P = G.player, mira = P.aim(46), c = P.center(), fine = mira.type === 'none' ? this.mirino : mira.point, v = fine.clone().sub(c), L = v.length(), n = clamp(Math.floor((L - 1.2) / 1.1), 0, 48);
    const a = this.puntini.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < n; i++) { const p = c.clone().addScaledVector(v, (1.2 + (L - 1.2) * i / n) / L); a.setXYZ(i, p.x, p.y, p.z); }
    a.needsUpdate = true;
    this.puntini.geometry.setDrawRange(0, n);
    (this.puntini.material as THREE.PointsMaterial).size = 7 * G.pr;
    this.puntini.visible = true;
    // fuori vista resta sul bordo, dalla parte giusta
    const q = this.mirino.clone().project(G.camera), verso = q.z > 1 ? -1 : 1, k = Math.max(Math.abs(q.x) / .94, Math.abs(q.y) / .88, verso < 0 ? 0 : 1) * verso;
    this.schermo = { x: (q.x / k + 1) * innerWidth / 2, y: (1 - q.y / k) * innerHeight / 2 };
    Object.assign($('cross').style, { transition: 'none', left: this.schermo.x + 'px', top: this.schermo.y + 'px' });
  },
  nascondiSegno() {
    if (this.puntini) this.puntini.visible = false;
    this.schermo = null;
    Object.assign($('cross').style, { transition: '', left: '', top: '' });
  },
  get direzione() { return (this.orbita || Cam).yaw; }, // dove guarda la telecamera, anche scollegata: orienta la minimappa
  origineMira(p) { return this.orbita ? p.center() : G.camera.position; }
} as Partial<GestioneVista> as GestioneVista;
