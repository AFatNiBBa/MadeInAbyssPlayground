/* Corpse Weeper giocabile. A terra cammina, in aria batte le ali finché dura l'energia e poi plana.
   Attacchi: affondo (lingua), ali (raffica), richiamo; picchiata è un tuffo, non passa da atk. */
const LINGUA = 6.2; // portata della lingua dalla testa

// Distanza di c dal tratto che parte da `da` lungo d per l unità
const distanzaDalTratto = (c: V3, da: V3, d: V3, l: number) => c.distanceTo(da.clone().addScaledVector(d, clamp(c.clone().sub(da).dot(d), 0, l)));

class Weeper extends Player {
  declare rig: CorpoWeeper;
  ali: number; rollio: number; beccheggio: number; batte: boolean; battuta: number; bersagliato: V3;
  picchiata: { d: V3; t: number } | null;
  ascolta: Map<Enemy, number>; // creature incantate dal richiamo -> fino a quando

  constructor(id: string) {
    super(id);
    Object.assign(this, { hw: .85, h: 2.5, ali: 0, rollio: 0, beccheggio: 0, battuta: 0, picchiata: null, ascolta: new Map() });
  }
  center() { return V(this.pos.x, this.pos.y + 1.45, this.pos.z); }
  testa() { return this.pos.clone().addScaledVector(this.fwd(), .9).setY(this.pos.y + (this.ground ? 2.2 : 1.7)); }
  consuma(I: Ingressi) { return !this.ground; }
  disponibile(mossa: string) { return mossa !== 'q' || !this.ground; }
  sollevabile() { return super.sollevabile() && !this.picchiata; }
  schiva() { super.schiva(); this.picchiata = null; }

  // ---- movimento ----
  muovi(dt: number, dir: V3, mag: number, sp: number, I: Ingressi) {
    this.batte = false;
    if (this.picchiata) return this.precipita(dt);
    const terra = this.ground, prima = this.face;
    const v = terra ? sp : 17 * this.m.spd * (this.slowed > 0 ? .5 : 1), l = terra ? 13 : 2.6;
    this.vel.x = damp(this.vel.x, dir.x * v * mag, l, dt);
    this.vel.z = damp(this.vel.z, dir.z * v * mag, l, dt);
    if (mag > .1 && this.aimT <= 0) this.face += angDiff(this.face, Math.atan2(dir.x, dir.z)) * (1 - Math.exp(-(terra ? 12 : 4) * dt));
    this.rollio = damp(this.rollio, terra ? 0 : clamp(-angDiff(prima, this.face) / Math.max(dt, .001) * .28, -.7, .7), 5, dt);
    if (terra && I.pJump) {
      this.vel.y = this.def.salto;
      this.airT = 1;
      this.colpoAla();
    } else if (!terra && I.jump && this.en > 1) {
      this.batte = true;
      this.en = Math.max(0, this.en - 15 * dt);
      this.vel.y = damp(this.vel.y, 7.5, this.vel.y > 7.5 ? 2.5 : 5, dt); // lo slancio di salti e correnti cala piano
    } else this.vel.y = this.vel.y > -2.4 ? Math.max(-2.4, this.vel.y - (terra ? 38 : 21) * dt) : damp(this.vel.y, -2.4, 5, dt);
    if (this.batte && (this.battuta -= dt) <= 0) this.colpoAla();
    return true;
  }
  colpoAla() {
    this.battuta = .42;
    Snd.play('battito');
    FX.puff(this.pos, 3, 0xffffff, 3, .6);
  }
  tuffati() {
    const d = this.aimDir(this.center());
    d.y = Math.min(d.y, -.3); // sempre verso il basso
    this.picchiata = { d: d.normalize(), t: 1.6 };
    this.turn(d);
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
    const n = this.area(c.addScaledVector(p.d, 1), 3.3, 42, { heavy: true, knock: 13, up: 5 });
    FX.ground(this.pos, .6, 0xffd0d4, .35, 5);
    FX.puff(this.pos, 14, 0xffffff, 8, 1);
    G.shake(.5);
    Snd.play('heavy');
    this.vel.set(p.d.x * 6, n ? 12 : 5, p.d.z * 6); // risale di slancio
    this.ground = false;
    this.airT = 1;
  }

  // ---- mosse ----
  mosse(dt: number, I: Ingressi) {
    for (const [e, fine] of this.ascolta) if (e.dead || G.time > fine) this.ascolta.delete(e);
    if (this.picchiata || this.dashT > 0) return;
    if (I.pQ && this.ground) UI.toast('La picchiata si fa in volo');
    if (I.pQ && !this.ground && this.ready('q', 2.4, 8)) return this.tuffati(); // interrompe ogni altra mossa
    if (this.atk) return;
    if (I.pE && this.ready('e', 10, 20)) this.attack('richiamo', 1.1, [[.2, () => this.richiama()]]);
    else if ((I.heavy || I.pHeavy) && this.ready('heavy', 1.5, 10)) this.attack('ali', .6, [[.16, () => this.raffica()]]);
    else if ((I.light || I.pLight) && this.ready('light', .7)) {
      this.mira();
      this.attack('affondo', .6, [[.27, () => this.lingua()]]);
    }
  }
  mira() {
    const m = this.aim(60), da = this.testa(), d = m.point.clone().sub(da), l = Math.min(LINGUA, d.length());
    this.turn(d);
    this.bersagliato = this.testa().addScaledVector(d.normalize(), l);
  }
  lingua() {
    this.mira();
    const da = this.testa(), d = this.bersagliato.clone().sub(da).normalize(), muro = World.ray(da, d, LINGUA), l = muro?.block >= 0 ? muro.dist : LINGUA;
    Snd.play('lingua');
    let n = 0;
    for (const e of [...G.enemies]) {
      const c = e.bersaglio(da);
      if (e.dead || this.ignora(e) || distanzaDalTratto(c, da, d, l) > e.radius + .35) continue;
      const incantato = this.ascolta.delete(e); // chi ascolta non si difende
      this.deal(e, incantato ? 48 : 27, { at: e.near(da), dir: d, knock: 2, heavy: incantato, bleed: 2 });
      n++;
    }
    if (n) { G.stop(.045); G.shake(.2); Snd.play('hit'); }
  }
  raffica() {
    const f = this.aimDir(this.center()).setY(0).normalize(), c = this.center();
    this.turn(f);
    this.colpoAla();
    Snd.play('dash');
    for (let i = 0; i < 26; i++) FX.glow.emit(c.clone().add(randDir().multiplyScalar(1.4)), f.clone().multiplyScalar(rand(12, 24)).add(randDir().multiplyScalar(4)), .4, .3, i % 3 ? 0xffffff : 0xff8890);
    FX.puff(this.pos.clone().addScaledVector(f, 2), 12, 0xffffff, 9, 1);
    for (const e of [...G.enemies]) {
      const v = e.bersaglio(c).sub(c), l = v.length();
      if (e.dead || this.ignora(e) || l > 8 + e.radius || (l > 2.5 && v.setY(0).normalize().dot(f) < .35)) continue;
      this.deal(e, 18, { at: e.near(c), dir: f, knock: 24, up: 6, heavy: true });
    }
    this.vel.addScaledVector(f, -9); // il contraccolpo lo solleva
    this.vel.y = Math.max(this.vel.y, 9);
    this.airT = 1;
  }
  richiama() {
    const c = this.testa();
    Snd.play('lamento');
    for (let i = 0; i < 3; i++) G.after(i * .22, () => FX.arc(this.testa(), G.camera.quaternion, .8, 0xffb6c0, .8, true, 14));
    for (const e of G.enemies) {
      if (e.dead || this.ignora(e) || e.bersaglio(c).distanceTo(c) > 22) continue;
      e.stagger(2.6);
      this.ascolta.set(e, G.time + (e.boss ? .6 : 2.6));
      FX.sprite(e.center().add(V(0, e.radius + .6, 0)), 1.4, 0xffb6c0, .8, 'glow');
    }
  }

  // ---- animazione ----
  animate(dt: number, mag: number) {
    const { rig, atk: a } = this, { root } = rig, vola = !this.ground && this.airT > .08, morto = this.hp <= 0;
    const v = Math.hypot(this.vel.x, this.vel.z), sale = this.batte || this.vel.y > 3 || a?.name === 'ali' || this.dashT > 0;
    const affondo = a?.name === 'affondo' ? a.t / a.dur : 0, forza = Math.sin(Math.PI * clamp((affondo - .1) / .75));
    if (affondo) rig.scorri('Strike', .17 + .72 * affondo);
    if (this.picchiata) rig.scorri('Open_Wings', .4);
    rig.mostra(this.picchiata ? { Open_Wings: 1 } : vola || a?.name === 'ali' ? (sale ? { Flight: 1 } : { Glide: 1 }) : affondo ? { Strike: 1 } : { Idle: 1 }, dt, affondo ? 26 : 10, a?.name === 'ali' ? 2.1 : 1.7);
    if (vola) rig.scorri('Strike', .17 + .72 * affondo);
    this.phase += v * dt * 1.5;
    if (!vola) rig.passo(this.phase, clamp(v / 6));
    this.beccheggio = damp(this.beccheggio, this.picchiata ? -Math.asin(this.picchiata.d.y) : vola ? clamp(-this.vel.y * .035, -.45, .5) : morto ? .5 : 0, 9, dt);
    root.rotation.order = 'YXZ';
    root.rotation.set(this.beccheggio, this.face, vola ? this.rollio : 0);
    root.position.copy(this.pos);
    if (affondo && this.bersagliato) rig.tendi(this.bersagliato, forza);
    if (a?.name === 'richiamo') rig.ritocca('Neck_03').rotateX(-.55 * Math.sin(Math.PI * a.t / a.dur)); // alza la testa
    rig.flash(this.hurtT > 0 ? .55 : 0);
    root.visible = !(this.inv > 0 && this.hurtT <= 0 && this.dashT <= 0 && Math.floor(G.time * 22) % 2 && !morto);
  }
}

CHARS.weeper = {
  classe: Weeper, build: () => CorpoWeeper.prendi(), carica: () => CorpoWeeper.carica(),
  name: 'Corpse Weeper', role: 'Imitatore alato', hp: 105, speed: 8, salto: 14, color: 0xff7080, distanza: 1.35,
  desc: 'Vola finché hai energia, poi plana. Imita le voci per incantare le prede e colpiscile mentre ascoltano.',
  comuni: { jump: 'Vola' },
  moves: [['Lingua', 'Affondo di lingua', 'light', .7], ['Raffica', 'Raffica d’ali', 'heavy', 1.5], ['Richiamo', 'Richiamo', 'e', 10], ['Picchiata', 'Picchiata', 'q', 2.4]],
  tip: 'Tieni premuto {jump} per batter le ali. Dopo il richiamo ({e}) la lingua ({light}) fa molto più male a chi sta ascoltando.'
};
