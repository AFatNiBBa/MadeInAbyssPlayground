// Faputa: mosse e pose
const BRACCIA = ['aR', 'bL', 'aL', 'bR']; // ordine dei pugni nella raffica

class Faputa extends Player {
  declare rig: CorpoFaputa; striscio: Striscio; primoPasso: Ingressi | null; dirI: V3; wf: V3; leapHit: Set<Enemy>; segui: Segui | null;
  constructor(id: string) {
    super(id);
    this.striscio = { on: false, q: 0, a: 0, b: 0, fz: 0, T: [], w: [] } as Striscio; // andatura a sei zampe, vedi parete.js
  }

  update(dt: number, I: Ingressi) { super.update(dt, this.accuccia(I)); }
  // Prima di camminare Faputa si abbassa: il passo parte quando la posa è quasi completa,
  // indipendentemente dagli FPS. Salti, scatti e balzi restano immediati.
  accuccia(I: Ingressi) {
    if (G.state !== 'play' || !this.ground || this.mode !== 'norm' || this.hp <= 0 || this.dashT > 0 || this.leaping || I.pDash || I.pJump || I.pQ) {
      this.primoPasso = null;
      return I;
    }
    const muove = Math.hypot(I.mx, I.my) > .1;
    if (this.striscio.q < .82 && (muove || this.primoPasso)) {
      if (muove) this.primoPasso = { mx: I.mx, my: I.my };
      return { ...I, mx: 0, my: 0 };
    }
    // Anche un tocco breve deve produrre un passo.
    const primo = this.primoPasso;
    this.primoPasso = null;
    return primo && !muove ? { ...I, ...primo } : I;
  }
  corre(I: Ingressi, mag: number) { return I.dash && mag > .1 && this.dashT <= 0; }
  muovi(dt: number, dir: V3, mag: number, sp: number, I: Ingressi) {
    if (this.mode !== 'wall') return false;
    this.striscia(dt, dir, mag, sp, I);
    return true;
  }
  atterra() {
    super.atterra();
    if (!this.leaping) return;
    this.area(this.pos, 4.5, 24, { heavy: true, knock: 9 });
    FX.ground(this.pos, 1, 0x60e0ff, .4, 5);
    G.shake(.4);
  }
  appigli(I: Ingressi, dir: V3, mag: number, terra: boolean, fall: number) {
    if (this.mode === 'norm') this.gira(I, dir, terra, fall);
    if (this.hitN && this.stickT <= 0 && this.dashT <= 0 && this.mode === 'norm' && mag > .1 && dir.dot(this.hitN) < -.2 && (!this.ground || this.gallop)) {
      this.segui = null;
      this.wf = UP.clone();
      this.mode = 'wall';
      this.wn = this.hitN.clone();
      this.jumps = 2;
      this.vel.y = Math.max(this.vel.y, 5);
      this.pos.y += .06;
      Snd.play('step');
    }
    if (this.leaping) for (const e of G.enemies) {
      if (e.dead || this.leapHit.has(e) || e.center().distanceTo(this.center()) >= e.radius + 1.6) continue;
      this.leapHit.add(e);
      this.deal(e, 26, { heavy: true, knock: 10 });
      Snd.play('heavy');
      G.stop(.07);
    }
  }

  mosse(dt: number, I: Ingressi) {
    if (I.pR && this.ready('r', 6)) this.grido();
    if (I.light && !this.atk) this.raffica();
    if (I.pHeavy && this.ready('heavy', .5)) this.artigli();
    if (I.pE && this.ready('e', 2.6)) this.morso();
    if (I.pQ && this.ready('q', .7)) this.balzo();
    if (this.leaping || this.gallop) FX.glow.emit(this.center().add(randDir().multiplyScalar(.5)), V(), .35, .3, pick([0x3cc8ee, 0x9a50f0, 0x30d0a0]));
  }
  grido() {
    this.attack('grido', .45, [[.14, () => {
      const c = this.center();
      this.area(c, 6, 26, { from: c, heavy: true });
      FX.burst(c, 36, 0xff653b, 9);
      G.shake(.32);
      Snd.play('claw');
    }]]);
  }
  raffica() {
    const s = this.combo++ % 4;
    this.attack('flurry' + s, .085, [[.02, () => {
      const d = this.aimDir(this.center());
      this.turn(d);
      if (this.mode === 'norm') this.vel.addScaledVector(V(d.x, 0, d.z), 1.8);
      if (!this.ground && this.mode === 'norm') this.vel.y = Math.max(this.vel.y, -1);
      const c = this.center().addScaledVector(d, 1.5);
      FX.sprite(c.clone().add(randDir().multiplyScalar(.6)), 1.3, 0x60d8ff, .08);
      if (s % 2) Snd.play('swing');
      if (this.area(c, 1.8, 7.5, { knock: 1.4, tick: true, dir: d, color: 0x80e8ff })) { Snd.play('hit'); G.stop(.018); G.shake(.12); }
    }]]);
  }
  artigli() {
    const taglio = (s: number) => {
      const d = this.aimDir(this.center());
      this.turn(d);
      if (this.mode === 'norm') this.vel.addScaledVector(V(d.x, 0, d.z), 9);
      Snd.play('claw');
      for (let i = -1; i < 2; i++) FX.slash(this.center().add(V(0, i * .3, 0)), d, 3.1 + i * .2, i ? 0x9a60ff : 0x60f0ff, s, .25);
      if (this.area(this.center().addScaledVector(d, 1.8), 2.6, 21, { knock: 5, bleed: 4, color: 0x9a80ff })) Snd.play('hit');
    };
    this.attack('claws', .42, [[.08, () => taglio(.7)], [.24, () => taglio(2.4)]]);
  }
  morso() {
    const a = this.aim(13, .16), d = a.point.clone().sub(this.center()).normalize();
    this.turn(d);
    this.mode = 'norm';
    this.stickT = .2;
    this.vel.copy(d).multiplyScalar(a.type === 'enemy' ? 27 : 17);
    this.lunge = .38;
    this.inv = Math.max(this.inv, .25);
    Snd.play('dash');
    let preso = false;
    const addenta = () => {
      if (preso) return;
      const c = this.center().addScaledVector(this.fwd(), 1), e = G.enemies.find(e => !e.dead && e.center().distanceTo(c) < e.radius + 1.9);
      if (!e) return;
      preso = true;
      this.lunge = 0;
      this.deal(e, 38, { heavy: true, knock: 5, bleed: 4, color: 0xff6080 });
      this.vel.multiplyScalar(.1);
      Snd.play('bite');
      this.heal(11);
      G.stop(.12);
      G.shake(.5);
      if (this.atk) this.atk.name = 'bitten';
      FX.burst(e.near(c), 24, 0xff5070, 11);
    };
    this.attack('bite', .5, [.06, .12, .18, .24, .3, .36, .42].map(t => [t, addenta]));
  }
  balzo() {
    const parete = this.mode === 'wall', d = Cam.dir.clone();
    if (!parete) d.y = Math.max(d.y, .12);
    else if (d.dot(this.wn) < .1) d.addScaledVector(this.wn, .6 - d.dot(this.wn)).normalize(); // via dal muro
    this.mode = 'norm';
    this.ground = false;
    this.stickT = .12;
    this.vel.copy(d).multiplyScalar(38);
    this.vel.y += parete ? 5 : 8;
    if (!parete) this.pos.y += .05;
    this.face = Math.atan2(d.x, d.z);
    this.leaping = true;
    this.leapHit = new Set();
    this.airT = 1;
    Snd.play('leap');
    FX.puff(this.pos, 16, 0xd0f0f0, 6, 1);
    FX.ground(this.pos, .5, 0x60e0ff, .35, 3);
    G.shake(.3);
  }

  // ---- pose ----
  animate(dt: number, mag: number) {
    // Accucciata usa la posa a sei zampe senza attivare la corsa o la scalata.
    const corsa = this.gallop, bassa = G.state === 'play' && this.ground && this.mode === 'norm' && this.hp > 0 &&
      (Input.I.c || this.primoPasso || mag > .1 || Math.hypot(this.vel.x, this.vel.z) > .22);
    if (bassa) this.gallop = true;
    this.riprendiPosa();
    super.animate(dt, mag);
    this.salvaPosa();
    this.seiZampe(dt);
    this.gallop = corsa;
    this.rig.segui(this, dt);
  }
  quadrupede(parete: boolean) { return parete || ((this.gallop || this.leaping) && !(this.atk && !this.gallop)); }
  posaPropria(A: PosaInCorso) {
    const { P, s, corsa } = A;
    if (!A.quad) {
      P.bL = this.ground ? [-s * .6 * corsa - .2, 0, .3] : [-.5, 0, .8];
      P.bR = this.ground ? [s * .6 * corsa - .2, 0, -.3] : [-.5, 0, -.8];
      return;
    }
    const balzo = this.leaping && !A.parete, w = balzo ? 0 : corsa;
    const arto = (fase: number, k: number, z: number) => [-1.22 + Math.sin(this.phase + fase) * .75 * w - (this.leaping ? k * .8 : 0), 0, z];
    P.torso = [1.22 + s * .05, 0, 0];
    P.head = [-1.05];
    P.aL = arto(0, 1, .35);
    P.aR = arto(Math.PI, 1, -.35);
    P.bL = arto(2.2, -.5, .65);
    P.bR = arto(5.3, -.5, -.65);
    P.eL = P.eR = P.fL = P.fR = [-.25];
    P.lL = [Math.sin(this.phase + 1) * .7 * w + .1];
    P.lR = [Math.sin(this.phase + 4) * .7 * w + .1];
    P.kL = P.kR = [.35];
    A.hy = -.12;
  }
  posaAttacco(A: PosaInCorso, nome: string, k: number) {
    const { P } = A;
    switch (nome) {
      case 'claws': {
        const prima = k < .5;
        P.torso = [.35, prima ? -.7 : .7];
        for (const [n, q] of [['aL', 1], ['aR', -1], ['bL', 1], ['bR', -1]] as [string, number][]) {
          const alto = prima === q < 0;
          P[n] = [alto ? -1.9 : -.6, 0, q * (alto ? -.4 : .9)];
        }
        P.eL = P.eR = P.fL = P.fR = [-.2];
      } break;
      case 'bite': P.torso = [.9]; P.head = [-.8]; P.jaw = [.8]; P.aL = [-2, 0, .7]; P.aR = [-2, 0, -.7]; P.bL = [-1.6, 0, .6]; P.bR = [-1.6, 0, -.6]; P.lL = P.lR = [.7]; break;
      case 'bitten': {
        const w = Math.sin(G.time * 45);
        P.torso = [.6, w * .3]; P.head = [-.2, w * .4]; P.jaw = [0]; P.aL = [-1.4, 0, -.2]; P.aR = [-1.4, 0, .2];
      } break;
      case 'grido': P.torso = [k < .3 ? -.35 : .5]; P.head = [k < .3 ? -.5 : .25]; P.jaw = [k < .3 ? .2 : .95]; P.aL = [.5, 0, .9]; P.aR = [.5, 0, -.9]; break;
      default: { // flurry0..3
        const i = +nome[6];
        A.ritmo = 60;
        P.torso = [.22, i % 3 ? -.35 : .35];
        BRACCIA.forEach((n, q) => {
          P[n] = [q === i ? -1.65 : -.6, 0, n[1] === 'L' ? .15 : -.15];
          P[(n[0] === 'a' ? 'e' : 'f') + n[1]] = [q === i ? 0 : -1.9];
        });
      }
    }
  }
  applicaPosa(P: Posa, dt: number, ritmo: number, quad?: boolean) { // a sei arti il busto curvo si abbassa meno e gli arti toccano terra
    const bassa = quad && !this.atk && this.hurtT <= 0 && this.hp > 0, bacino = this.rig.j.hips;
    bacino.userData.y = MODELLO_FAPUTA.giunti.hips[2] - (bassa ? .42 : 0);
    if (bassa) {
      P.torso[0] -= .66;
      P.head = [-.36];
      for (const n of BRACCIA) P[n][0] += .72;
      P.lL[0] -= .55;
      P.lR[0] -= .55;
      P.kL = P.kR = [.75];
    }
    this.rig.pose(P, dt, ritmo);
  }
}

CHARS.faputa = {
  classe: Faputa, modello: MODELLO_FAPUTA, build: () => new CorpoFaputa(),
  name: 'Faputa', role: 'Principessa degli Hollow · assalto', hp: 100, speed: 12, salto: 17.5, color: 0x50d0ff,
  desc: 'Attacca con quattro braccia e rigenerati divorando i nemici. Il grido colpisce chi ti circonda.',
  moves: [['Raffica', 'Raffica a quattro braccia', 'light'], ['Artigli', 'Artigli', 'heavy', .5], ['Morso', 'Morso rigenerante', 'e', 2.6], ['Balzo', 'Balzo', 'q', .7], ['Grido', 'Grido di Faputa', 'r', 6], ['Giù', 'Abbassati (tieni)', 'c']],
  tip: 'Faputa si abbassa prima di muoversi. Tieni {c} per restare bassa da ferma, {dash} per correre su pareti e soffitti. Con {q} balzi nella direzione dello sguardo.'
};
