// Reg: comandi, colpi ravvicinati e pose. Il resto è diviso per abilità:
//   presa.js        cavi: aggancio, legatura, trascinamento, lancio
//   parete.js       appeso a muri e soffitti
//   sovraccarico.js balzi e spirali di cavi
//   inceneritore.js raggio; sfera.js la sua versione in sovraccarico
//   corpo.js        modello e braccia estensibili; cavo.js la treccia d'acciaio
const PALMO = { L: V(.135, -.4, 0), R: V(-.135, -.4, 0) }; // bocca dei cavi, locale all'avambraccio
const PIEDE = V(0, -.43, .02);

class Reg extends Player {
  declare rig: CorpoReg;
  static _masso: THREE.BufferGeometry; static geoMasso: () => THREE.BufferGeometry; // presa.ts
  cavi: { L: CavoReg; R: CavoReg }; tiro: Lato; hook: Gancio | null; presaSella: Gancio | null; held: MassoInMano | null; sparo: Sparo | null;
  sovraccarico: boolean; tieniFascio: boolean; tieni: boolean; slancio: Slancio | null; disteso: number; inclinazione: number; apertura: number;
  recupero: number; arcoT: number; impulsoT: number; rotazione: number; mira: number; zipT: number; presa: number; appeso: Appeso; rideE: Enemy;
  lanciando: Enemy | null;
  constructor(id: string) {
    super(id);
    this.cavi = { L: new CavoReg(), R: new CavoReg() };
    this.tiro = 'R';          // braccio che spara
    this.hook = null;         // mano lanciata, vedi presa.js
    this.held = null;         // masso sollevato: { mesh, b, t }
    this.presaSella = null;   // cavo che avvolge la creatura cavalcata
    this.sparo = null;        // Inceneritore in corso
    this.sovraccarico = false;
    this.azzeraSovraccarico();
    this.appeso = { due: true, s: 1 } as Appeso; // stato della posa alla parete
    [this.beamA, this.beamB] = fasciInceneritore();
  }
  dispose() {
    if (this.sparo?.sfera) this.sparo.sfera.libera();
    (this.beamA as FascioDorato).aura.dispose();
    this.cavi.L.free();
    this.cavi.R.free();
    if (this.held) G.scene.remove(this.held.mesh);
    super.dispose();
  }

  update(dt: number, I: Ingressi) {
    if (this.sparo?.sovraccarico) I = { mx: 0, my: 0, f: I.f }; // la sfera blocca ogni altro comando
    else I = this.comandiCavo(this.comandiSovraccarico(I, dt), dt);
    super.update(dt, I);
  }
  get legato() { return !!this.hook?.legato && this.hook.st === 'stuck'; }
  consuma(I: Ingressi) { return I.q; }
  ignora(e: Enemy) { return e === this.lanciando; }
  trasportabile() { return super.trasportabile() && !this.sparo && !this.sovraccarico && !this.legato; }
  schiva() { if (!this.legato) this.release(); } // la presa resiste a scatti e salti
  muovi(dt: number, dir: V3, mag: number, sp: number, I: Ingressi) {
    switch (this.mode) {
      case 'zip': this.volaAllaPresa(dt); return true;
      case 'ride': this.cavalca(dir, I); return true;
      case 'hang': this.muoviAppeso(dt, dir, mag, I); return true;
    }
    return false;
  }
  appigli(I: Ingressi, dir: V3, mag: number) {
    if (this.hitN && this.stickT <= 0 && this.dashT <= 0 && this.mode === 'norm' && mag > .1 && dir.dot(this.hitN) < -.4 && !this.ground && this.tiene(this.pos, this.hitN)) this.appendi(this.hitN);
  }

  mosse(dt: number, I: Ingressi) {
    if (this.mode === 'ride' && I.light && !this.sparo && !this.held) this.pugnoInGroppa();
    else if (I.light && !this.sparo) this.pugni();
    this.tieniFascio = !!I.f && Allenamento.istantaneo;
    this.comandiPresa(this.sparo ? {} as Ingressi : I);
    if (I.pF && !this.sparo) this.caricaInceneritore();
    if (this.sparo) this.passoInceneritore(dt);
    else this.beamA.visible = this.beamB.visible = false;
    if (this.held) this.reggi(dt);
    this.tendiCavo(dt);
    if (this.sovraccarico) this.passoSovraccarico(dt);
  }
  completa(dt: number) {
    this.passoPresa(dt);
    this.rig.braccia(this);
  }

  // ---- colpi ravvicinati ----
  pugni() {
    this.chainCombo([
      () => this.attack('punchR', .3, [[.08, () => this.punch(1, 14)]]),
      () => this.attack('punchL', .3, [[.08, () => this.punch(-1, 14)]]),
      () => this.attack('smash', .55, [[.2, () => {
        this.punch(1, 32, true);
        const p = this.center().addScaledVector(this.fwd(), 1.8);
        FX.ground(V(p.x, this.pos.y, p.z), .5, 0xffb050, .35, 3);
        G.shake(.35);
      }]])
    ]);
  }
  pugnoInGroppa() {
    const e = this.rideE;
    if (!e || e.dead) return;
    const colpo = (forte: boolean) => () => {
      const impatto = forte ? .22 : .13;
      this.attack('pugnoSella', forte ? .56 : .35, [[impatto, () => {
        if (this.mode !== 'ride' || this.rideE !== e || e.dead) return;
        this.deal(e, forte ? 32 : 14, { at: e.near(this.center()), heavy: forte, knock: 0 });
        Snd.play(forte ? 'heavy' : 'hit');
        G.shake(forte ? .38 : .13);
      }]], { impatto, forte });
    };
    this.chainCombo([colpo(false), colpo(false), colpo(true)]);
  }

  // ---- in groppa a una creatura ----
  cavalca(dir: V3, I: Ingressi) {
    const e = this.rideE;
    if (!e || e.dead) { this.mode = 'norm'; this.vel.y = 9; return; }
    if (!this.sella(e)) { this.mode = 'norm'; this.vel.set(0, 6, 0); this.stickT = .2; return; }
    this.vel.set(0, 0, 0);
    this.inv = Math.max(this.inv, .1);
    if (!I.pJump) return;
    I.pJump = false;
    this.mode = 'norm';
    this.vel.set(dir.x * 10, 15, dir.z * 10);
    this.jumps = 1;
    Snd.play('jump');
  }
  sella(e: Enemy) { // nel punto libero più vicino alla cima; false se la creatura è incastrata tra le pareti
    const c = e.center(), r = e.radius, prima = this.pos.clone(), giro = e.rig.root.rotation.y;
    const prova = (a: number, h: number, k: number) => {
      this.pos.set(c.x + Math.sin(giro + a) * r * k, Math.max(World.y0, c.y + r * h), c.z + Math.cos(giro + a) * r * k);
      return !World.box(this);
    };
    if (prova(0, .75, 0)) return true;
    for (const [h, k] of [[.45, .45], [.15, .8], [.75, .8], [-.2, 1.05], [.4, 1.2]])
      for (let i = 0; i < 8; i++) if (prova(Math.PI + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .785, h, k)) return true;
    this.pos.copy(prima);
    return false;
  }

  // ---- pose ----
  animate(dt: number, mag: number) {
    const vivo = this.hp > 0;
    this.riprendiPosa();
    super.animate(dt, mag);
    this.salvaPosa();
    if (this.mode === 'hang') this.posaParete(dt); else { this.appeso.w = 0; this.appeso.G = null; if (!this.hook) this.tiro = 'R'; }
    this.puntaBraccio(dt);
    if (this.sparo?.sfera && vivo) this.rig.root.visible = true;
    if (this.mode === 'ride' && vivo) this.posaInGroppa();
    else if (this.sovraccarico && vivo) this.posaSovraccarico();
    this.rig.segui(this, dt);
  }
  posaPropria({ P }: { P: Posa }) {
    if (this.mode === 'zip') { P.torso = [.8]; P.aR = [-2.2]; P.eR = [0]; P.lL = [.5]; P.lR = [.2]; P.kL = [.8]; }
    if (this.held) { P.aL = [-2.7, 0, -.25]; P.aR = [-2.7, 0, .25]; P.eL = P.eR = [-.2]; }
    if (this.beaming) { P.aR = [-1.15, .2, .1]; P.aL = [-1.3, -.5, -.1]; P.eL = [-.6]; P.eR = [-.7]; P.torso = [.12, 0, 0]; }
  }
  posaAttacco(A: PosaInCorso, nome: string, k: number) {
    const { P } = A;
    switch (nome) {
      case 'punchR': case 'punchL': this.posaPugno(A, nome === 'punchR', k < .22); break;
      case 'smash': {
        const carica = k < .35;
        P.torso = [carica ? -.4 : .65];
        P.aL = [carica ? -2.9 : -.7, 0, -.15];
        P.aR = [carica ? -2.9 : -.7, 0, .15];
        P.eL = P.eR = [carica ? -.5 : 0];
      } break;
      case 'throw': {
        const carica = k < .2;
        P.torso = [.1, carica ? -.6 : .5, 0];
        P.aR = [carica ? 1 : -1.6];
        P.eR = [carica ? -1.4 : 0];
      }
    }
  }
  // il braccio che spara segue la mira
  puntaBraccio(dt: number) {
    const h = this.hook, T = this.tiro, j = this.rig.j, appeso = this.mode === 'hang';
    const mira = h || (appeso && !this.appeso.due && !this.beaming && !this.held && !this.atk);
    this.mira = damp(this.mira || 0, mira ? 1 : 0, h ? 40 : 12, dt);
    if (this.mira <= .01 || this.held) return;
    this.rig.root.updateMatrixWorld(true);
    const S = j['a' + T].getWorldPosition(V()), d = (h ? h.pos.clone() : Vista.origineMira(this).clone().addScaledVector(Cam.dir, 34)).sub(S);
    if (d.length() <= .4) return;
    if (!appeso) {
      j.torso.rotation.y = lerp(j.torso.rotation.y, T === 'R' ? .15 : -.15, this.mira);
      j.torso.updateWorldMatrix(false, true);
    }
    IK.arto(j['a' + T], j['e' + T], PALMO[T], S.addScaledVector(d.normalize(), 2), V(0, -1, 0), this.mira);
  }
  posaInGroppa() {
    const j = this.rig.j, a = this.atk?.name === 'pugnoSella' ? this.atk : null, u = a ? a.t / a.impatto : 0;
    const carica = a ? smooth(0, .42, u) * (1 - smooth(.42, .82, u)) : 0;
    const colpo = a ? smooth(.42, 1, u) * (1 - smooth(1, 1.92, u)) : 0;
    const legato = this.presaSella?.braccio || this.tiro, libero = legato === 'L' ? -1 : 1;
    j.hips.rotation.set(0, 0, 0);
    j.torso.rotation.set(.36 - .23 * carica + colpo * (a?.forte ? .9 : .73), libero * (.36 * carica - .29 * colpo), 0);
    j.head.rotation.set(-.27, 0, 0);
    for (const s of ['L', 'R'] as const) {
      const lato = s === 'L' ? 1 : -1, tiene = legato === s;
      j['a' + s].rotation.set(tiene ? -.48 : -.15 + .62 * carica - .84 * colpo, 0, lato * (tiene ? .16 : .32 + .42 * carica - .28 * colpo));
      j['e' + s].rotation.set(tiene ? -.24 : -.93 - 1.18 * carica + .88 * colpo, 0, 0);
      j['l' + s].rotation.set(-.64, 0, lato * .34);
      j['k' + s].rotation.set(1.13, 0, 0);
    }
    this.rig.root.updateMatrixWorld(true);
  }
}

CHARS.reg = {
  classe: Reg, modello: MODELLO_REG, build: () => new CorpoReg(),
  name: 'Reg', role: 'Cyborg · braccia estensibili', hp: 120, speed: 11, salto: 15, raggi: true, color: 0xffb050,
  desc: 'In sovraccarico avanzi a balzi. Tieni premuto l’attacco leggero per allargare i cavi. L’Inceneritore genera una sfera distruttiva.',
  moves: [['Pugni', 'Pugni meccanici', 'light'], ['Pugno lungo', 'Pugno telescopico', 'heavy', .55], ['Presa', 'Presa e oscillazione', 'e', .3], ['Raggiungi', 'Richiamo del braccio', 'c', .5], ['Afferra', 'Afferra / lascia', 'q', .5], ['Lancio', 'Lancio', 'v', .3], ['Sovrac-carico', 'Sovraccarico (attiva / disattiva)', 'r', 0], ['Incene-ritore', 'Inceneritore', 'f', 18]],
  tip: 'Tieni {heavy} per lasciare il braccio disteso. {ritrai} accorcia il cavo, {estendi} lo allunga. {e} lega o sgancia, {q} tira, {c} ti porta alla presa, {v} afferra e lancia.'
};
