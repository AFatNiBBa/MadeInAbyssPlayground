/* Corpse Weeper giocabile. A terra cammina, in aria batte le ali finché dura l'energia e poi plana.
   Attacchi: artigli, affondo (lingua), richiamo. La picchiata non passa da atk: afferra la preda (preda), che resta appesa
   agli artigli finché non viene lasciata cadere. La lingua serve a nutrirsi: è corta e cura. */
const LINGUA = 2.8; // portata della lingua dalla testa
const COLLO = 1.2;  // di quanto gira la testa da un lato prima che debba girare anche il corpo

// Distanza di c dal tratto che parte da `da` lungo d per l unità
const distanzaDalTratto = (c: V3, da: V3, d: V3, l: number) => c.distanceTo(da.clone().addScaledVector(d, clamp(c.clone().sub(da).dot(d), 0, l)));

class Weeper extends Player {
  declare rig: CorpoWeeper;
  batte: boolean; bersagliato: V3; volto: number; // volto: direzione mostrata, segue face senza scatti
  linguata: { e: Enemy | null; o: V3 }; mirato: V3; // o: punto mirato rispetto a pos
  picchiata: { d: V3; t: number } | null;
  preda: Enemy | null; presaT: number; zampa: 'L' | 'R' | null;

  constructor(id: string) {
    super(id);
    Object.assign(this, { hw: .85, h: 2.5, picchiata: null, preda: null, presaT: 0, zampa: null });
  }
  center() { return V(this.pos.x, this.pos.y + 1.45, this.pos.z); }
  testa() { return this.pos.clone().addScaledVector(this.fwd(), .9).setY(this.pos.y + (this.ground ? 2.2 : 1.7)); }
  consuma(I: Ingressi) { return !this.ground; }
  disponibile(mossa: string) { return mossa !== 'q' || !this.ground; }
  sollevabile() { return super.sollevabile() && !this.picchiata; }
  trasportabile() { return false; }
  schiva() { super.schiva(); this.picchiata = null; }
  ignora(e: Enemy) { return e === this.preda; } // la preda la raggiunge solo la lingua
  release() { this.molla(); }
  dispose() { this.molla(); super.dispose(); }

  // ---- movimento ----
  muovi(dt: number, dir: V3, mag: number, sp: number, I: Ingressi) {
    this.batte = false;
    if (this.picchiata) return this.precipita(dt);
    const terra = this.ground;
    const v = terra ? sp : 17 * this.m.spd * (this.slowed > 0 ? .5 : 1), l = terra ? 13 : 2.6;
    this.vel.x = damp(this.vel.x, dir.x * v * mag, l, dt);
    this.vel.z = damp(this.vel.z, dir.z * v * mag, l, dt);
    if (mag > .1 && this.aimT <= 0) this.face += angDiff(this.face, Math.atan2(dir.x, dir.z)) * (1 - Math.exp(-(terra ? 12 : 4) * dt));
    if (terra && I.pJump) {
      this.vel.y = this.def.salto;
      this.airT = 1;
      this.rig.moto.slancio();
      this.colpoAla();
    } else if (!terra && I.jump && this.en > 1) {
      this.batte = true;
      this.en = Math.max(0, this.en - (this.preda ? 21 : 15) * dt);
      this.vel.y = damp(this.vel.y, 7.5, this.vel.y > 7.5 ? 2.5 : 5, dt); // lo slancio di salti e correnti cala piano
    } else this.vel.y = this.vel.y > -2.4 ? Math.max(-2.4, this.vel.y - (terra ? 38 : 21) * dt) : damp(this.vel.y, -2.4, 5, dt);
    return true;
  }
  colpoAla() {
    Snd.play('battito');
    FX.puff(this.pos, 3, 0xffffff, 3, .6);
  }
  tuffati() {
    const d = this.aimDir(this.center());
    d.y = Math.min(d.y, -.3); // sempre verso il basso
    this.picchiata = { d: d.normalize(), t: 1.6 };
    this.turn(this.punta(this.center()).f);
    this.atk = null;
    Snd.play('leap');
  }
  precipita(dt: number) {
    const p = this.picchiata;
    this.vel.copy(p.d).multiplyScalar(36);
    p.t -= dt;
    if (p.t <= 0) this.picchiata = null;
    return true;
  }
  appigli() { // dopo le collisioni: la picchiata finisce contro qualcosa
    const p = this.picchiata;
    if (!p) return;
    const c = this.center(), preda = G.enemies.some(e => !e.dead && !this.ignora(e) && e.bersaglio(c).distanceTo(c) < e.radius + 1.5);
    if (!preda && !this.ground && !this.hitN) return;
    this.picchiata = null;
    const presa = G.enemies.filter(e => !e.dead && e.born > .3 && e.trasportabile() && e.bersaglio(c).distanceTo(c) < e.radius + 1.8).sort((a, b) => a.center().distanceTo(c) - b.center().distanceTo(c))[0];
    const n = this.area(c.addScaledVector(p.d, 1), 2.8, presa ? 24 : 40, { heavy: !presa, knock: presa ? 0 : 11, up: presa ? 0 : 4, bleed: 2 });
    if (presa && !presa.dead) this.afferra(presa);
    FX.slash(this.center(), p.d, 2.8, this.def.color, .6);
    FX.puff(this.pos, 14, 0xffffff, 8, 1);
    G.shake(.5);
    Snd.play(n ? 'claw' : 'heavy');
    this.vel.set(p.d.x * 6, n ? 12 : 5, p.d.z * 6); // risale di slancio
    this.ground = false;
    this.airT = 1;
  }

  // ---- presa: la preda pende dagli artigli (vincolo sul nemico, prima e dopo il suo passo) ----
  afferra(e: Enemy) {
    this.preda = e;
    this.presaT = 0;
    e.vincolo = this;
    Snd.play('latch');
    UI.toast(Input.testo('Preda afferrata: {q} la lascia cadere, {light} si nutre'));
  }
  prima(dt: number) {
    const e = this.preda;
    this.presaT += dt;
    e.vel.set(0, 0, 0);
    e.bloccoT = Math.max(e.bloccoT, dt + .001);
  }
  dopo() {
    const e = this.preda, k = smooth(0, .35, this.presaT), prima = e.pos.clone();
    e.pos.lerp(this.pos.clone().setY(this.pos.y - e.h + .45), k);
    e.pos.y = Math.max(World.y0, e.pos.y);
    e.rig.root.position.copy(e.pos);
    if (this.presaT > 7 || this.ground || (this.presaT > .6 && World.box(e))) { e.pos.copy(prima); this.molla(); }
  }
  molla() { // la lascia andare senza farle male
    const e = this.preda;
    this.preda = null;
    if (e?.vincolo === this) e.vincolo = null;
  }
  lasciaCadere() { // chi cade si fa male, e ne fa a chi sta sotto
    const e = this.preda;
    this.molla();
    this.atk = null;
    e.thrown = 2.5;
    e.vel.copy(this.vel).multiplyScalar(.7).setY(-26);
    this.vel.y = Math.max(this.vel.y, 5); // alleggerito
    this.cd.q = Math.max(this.cd.q || 0, .6);
    Snd.play('throw');
  }

  // ---- mosse ----
  mosse(dt: number, I: Ingressi) {
    if (this.preda?.dead) this.molla();
    if (this.picchiata || this.dashT > 0) return;
    if (I.pQ && this.preda) return this.lasciaCadere();
    if (I.pQ && this.ground) UI.toast('La picchiata si fa in volo');
    if (I.pQ && !this.ground && this.ready('q', 2.4, 8)) return this.tuffati(); // interrompe ogni altra mossa
    const nutriti = (I.heavy || I.pHeavy) || (this.preda && (I.light || I.pLight)); // con una preda gli artigli sono occupati
    if ((I.light || I.pLight) && !this.preda && (!this.atk || this.atk.name === 'artigli')) this.chainCombo((['L', 'R', null] as const).map(z => () => this.colpisci(z)));
    if (this.atk) return;
    if (I.pE && this.ready('e', 10, 20)) this.attack('richiamo', 1.1, [[.2, () => this.richiama()]]);
    else if (nutriti && this.ready('heavy', 1.2)) {
      this.mira();
      this.attack('affondo', .6, [[.27, () => this.lingua()]]);
    }
  }
  colpisci(zampa: 'L' | 'R' | null) { // due artigliate, poi una con entrambe le zampe
    this.zampa = zampa;
    this.turn(this.punta(this.center()).f);
    this.attack('artigli', zampa ? .36 : .52, [[zampa ? .14 : .2, () => this.graffia(!zampa)]]);
  }
  graffia(forte: boolean) {
    const { d, f } = this.punta(this.center()), c = this.center().addScaledVector(d.normalize(), 1.5);
    this.turn(f);
    this.vel.addScaledVector(V(d.x, 0, d.z), this.ground ? (forte ? 9 : 5) : 2);
    if (!this.ground && this.vel.y < 0) this.vel.y = 1.5;
    Snd.play('claw');
    for (const i of forte ? [-1, 0, 1] : [0]) FX.slash(this.center().addScaledVector(d, .5), d, forte ? 2.6 : 2, this.def.color, (this.zampa === 'L' ? 1 : -1) * .7 + i * .4);
    if (this.area(c, forte ? 2.4 : 1.9, forte ? 25 : 13, { dir: d, knock: forte ? 10 : 3, up: forte ? 4 : 0, heavy: forte, bleed: forte ? 2 : 0 })) Snd.play('hit');
  }
  // Dove colpire partendo da `da`, e da che parte girare il corpo. Senza un nemico il corpo segue la vista: il punto mirato
  // guardando in basso è accanto ai piedi, e girarsi verso di lui lo farebbe voltare di scatto.
  punta(da: V3) {
    const m = this.aim(60), e = m.type === 'enemy' ? m.e : null, d = m.point.clone().sub(da), f = e ? e.center().sub(this.pos).setY(0) : V();
    if (f.length() < .8) f.copy(Cam.dir).setY(0);
    f.normalize();
    if (!e) { const { y } = d; d.copy(f).multiplyScalar(Math.max(d.dot(f), .35 * Math.abs(y))).setY(y); } // sempre davanti a sé
    return { e, d, f };
  }
  // La lingua va dove punta il mirino: ci arriva la testa, e il corpo gira solo di quanto il collo non basta.
  mira() {
    const m = this.preda ? null : this.aim(60), e = this.preda || (m.type === 'enemy' ? m.e : null);
    this.linguata = { e, o: (m ? m.point.clone() : e.center()).sub(this.pos) };
    this.segui();
  }
  segui() { // il bersaglio si muove con chi colpisce e con chi è colpito
    const L = this.linguata;
    if (L.e && !L.e.dead) L.o.copy(L.e.center()).sub(this.pos);
    const giro = angDiff(this.face, Math.atan2(L.o.x, L.o.z)), resto = Math.max(0, Math.abs(giro) - COLLO);
    this.face += Math.sign(giro) * resto * smooth(.35, .8, Math.hypot(L.o.x, L.o.z)); // sotto di sé basta chinare la testa
    this.aimT = Math.max(this.aimT, .1); // resta girato finché la lingua non è rientrata
    this.mirato = this.pos.clone().add(L.o);
    const da = this.testa(), d = this.mirato.clone().sub(da);
    this.bersagliato = da.add(L.e && L.e === this.preda ? d : d.clampLength(0, LINGUA));
  }
  lingua() {
    this.segui();
    const da = this.testa(), d = this.bersagliato.clone().sub(da).normalize(), muro = World.ray(da, d, LINGUA), l = muro?.block >= 0 ? muro.dist : LINGUA;
    Snd.play('lingua');
    const preda = this.preda || G.enemies.filter(e => !e.dead && distanzaDalTratto(e.bersaglio(da), da, d, l) < e.radius + .35).sort((a, b) => a.center().distanceTo(da) - b.center().distanceTo(da))[0];
    if (!preda) return;
    const tolti = this.deal(preda, this.preda ? 40 : 24, { at: preda.near(da), dir: d, knock: this.preda ? 0 : 2, bleed: 2 });
    this.heal(tolti * .35);
    G.stop(.045);
    G.shake(.2);
    Snd.play('hit');
  }
  richiama() { // attira e basta: chi lo sente viene a vedere
    const c = this.testa();
    Snd.play('lamento');
    for (let i = 0; i < 3; i++) G.after(i * .22, () => FX.arc(this.testa(), G.camera.quaternion, .8, 0xffb6c0, .8, true, 14));
    for (const e of G.enemies) if (!e.dead && !e.boss && !this.ignora(e) && e.bersaglio(c).distanceTo(c) < 32) e.esca = { p: this.pos.clone(), t: 5 };
  }

  // ---- animazione ----
  animate(dt: number, mag: number) {
    const { rig, atk: a, picchiata } = this, k = a ? clamp(a.t / a.dur) : 0, menu = G.state === 'menu';
    this.volto ??= this.face;
    this.volto += clamp(angDiff(this.volto, this.face) * (1 - Math.exp(-22 * dt)), -10 * dt, 10 * dt);
    if (a?.name === 'affondo') this.segui();
    rig.moto.muovi(dt, {
      pos: this.pos, vel: menu ? V() : this.vel, yaw: this.volto, terra: menu || this.ground, picchia: !!picchiata, morto: this.hp <= 0,
      batte: this.batte || this.dashT > 0 ? 1 : this.vel.y > 3 ? .7 : 0,
      sguardo: Cam.target?.center(),
      affondo: a?.name === 'affondo' && this.bersagliato ? { k, meta: this.bersagliato, verso: this.mirato } : null,
      richiamo: a?.name === 'richiamo' ? k : undefined, colpo: a?.name === 'artigli' ? { k, piede: this.zampa } : null,
      tesi: picchiata?.t < 1.45, stringe: !!this.preda
    });
    if (rig.moto.scocca && !this.ground) this.colpoAla();
    rig.flash(this.hurtT > 0 ? .55 : 0);
    rig.root.visible = !(this.inv > 0 && this.hurtT <= 0 && this.dashT <= 0 && Math.floor(G.time * 22) % 2 && this.hp > 0);
  }
}

CHARS.weeper = {
  classe: Weeper, build: () => CorpoWeeper.prendi(), carica: () => CorpoWeeper.carica(),
  name: 'Corpse Weeper', role: 'Imitatore alato', hp: 105, speed: 8, salto: 14, color: 0xff7080, distanza: 1.35,
  desc: 'Vola finché hai energia, poi plana. Attira le prede imitando le voci, afferrale in picchiata e lasciale cadere, o nutriti con la lingua.',
  comuni: { jump: 'Vola' },
  moves: [['Artigli', 'Artigli', 'light', 0], ['Lingua', 'Lingua (cura)', 'heavy', 1.2], ['Richiamo', 'Richiamo', 'e', 10], ['Picchiata', 'Picchiata e presa', 'q', 2.4]],
  tip: 'Tieni premuto {jump} per batter le ali. In volo {q} si tuffa e afferra: premilo di nuovo per lasciar cadere la preda.'
};
