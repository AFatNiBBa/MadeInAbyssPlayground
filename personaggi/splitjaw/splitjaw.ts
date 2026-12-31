// Splitjaw giocabile: striscia, si alza, morde in affondo, frusta con la coda e plana. Non salta e non scatta.
class Splitjaw extends Player {
  declare rig: CorpoSplitjaw;
  catena: Catena; yaw: number; st: string; t: number; durata: number; fly: boolean;
  quota: number;        // alzata scelta: resta quella finché non la si cambia
  colpiti: Set<Enemy>;  // da questo attacco

  constructor(id: string) {
    super(id);
    Object.assign(this, { hw: 1.75, h: 3.75, fly: true, ground: true, yaw: 0, st: 'idle', t: 0, durata: 1, quota: .8 });
    this.catena = new Catena(this, this.rig, this.quota);
  }
  center() { return this.pos.clone().add(this.catena.testa); }
  sposta(dt: number) { Terreno.striscia(this.catena, dt); }
  scatta() { }
  atterra() { }
  trasportabile() { return false; }
  sollevabile() { return false; } // nelle correnti sale da solo, vedi muovi
  disponibile(mossa: string) { return mossa !== 'heavy' || this.catena.puoFrustare; }

  muovi(dt: number, dir: V3, mag: number, sp: number, I: Ingressi) {
    const c = this.catena, ascesa = Terreno.ascesa(this.pos), sale = ascesa && !I.q;
    this.t -= dt;
    if (this.t <= 0) this.st = 'idle';
    this.quota = clamp(this.quota + dt * 1.07 * (+!!(I.jump || I.pJump) - +!!(I.e || I.pE)), 0, Catena.ALZATA);
    this.vel.y = sale ? Math.min(14, (ascesa.cima - this.pos.y) / dt) : this.ground ? -1 : I.q ? -20 : -2.2;
    const prima = this.yaw;
    if (this.st === 'idle' && (mag > .1 || Cam.target)) {
      const verso = Cam.target ? Cam.target.center().sub(this.pos) : dir;
      this.yaw += clamp(angDiff(this.yaw, Math.atan2(verso.x, verso.z)), -dt * 5, dt * 5);
    }
    this.face = this.yaw;
    c.rollio = damp(c.rollio, clamp((this.yaw - prima) / dt * .32, -1, 1), 7, dt);
    if (this.st === 'idle') this.attacca(I, !!sale);

    let v = mag * (this.ground ? c.velocita * sp / this.def.speed : 17);
    if (this.st === 'sweep') v = 0;
    if (this.st === 'feed') {
      dir = this.fwd();
      v = this.t > .55 ? 3 : this.t > .14 ? 26 : 5; // carica, affondo, frenata
    }
    this.vel.x = damp(this.vel.x, dir.x * v, 16, dt);
    this.vel.z = damp(this.vel.z, dir.z * v, 16, dt);
    c.guida(dt);
    return true;
  }
  attacca(I: Ingressi, sale: boolean) {
    const puo = this.catena.puoFrustare;
    if (I.pHeavy && !puo) UI.toast(this.ground ? 'Alzati su un appoggio stabile per la frustata' : 'La frustata richiede un appoggio a terra');
    if ((I.heavy || I.pHeavy) && puo && this.ground && !sale && this.ready('heavy', 1.45)) {
      this.inizia('sweep', 1.04);
      this.catena.preparaFrustata();
      Snd.play('swing');
    } else if ((I.light || I.pLight) && this.ready('light', 1.05)) {
      this.inizia('feed', .79);
      Snd.play('hiss');
    }
  }
  inizia(st: string, durata: number) {
    this.st = st;
    this.t = this.durata = durata;
    this.colpiti = new Set();
  }

  animate(dt: number) {
    const c = this.catena, { root } = this.rig, vola = !this.ground, morde = this.st === 'feed', menu = G.state === 'menu';
    if (vola && !c.inVolo) c.decollo = this.pos.y;
    c.inVolo = vola;
    c.fase += dt * 3;
    c.beccheggio = damp(c.beccheggio, clamp(-this.vel.y / 15, -.72, .69), 6, dt);
    c.deriva = damp(c.deriva, -c.rollio * .6, 5, dt);
    c.ali = damp(c.ali, vola ? 1 : 0, 9, dt);
    c.muoviBocca(morde, dt, 12);
    c.alza(vola || morde ? 0 : this.st === 'sweep' ? c.alzataColpo : this.quota, dt);
    c.avanzaFrustata();
    root.position.copy(this.pos);
    root.rotation.y = this.yaw;
    root.scale.setScalar(menu ? .34 : 1);
    c.posa(dt);
    this.rig.flash(this.hurtT > 0 ? .55 : 0);
    if (menu) return;
    if (morde) {
      const muso = this.rig.punto(0).addScaledVector(this.fwd(), 1.4);
      // chiude appena ha qualcuno fra le mascelle, altrimenti a vuoto a fine affondo
      if (!c.addentato && (this.t < .2 || (c.spalancata && this.aPortata(muso, 2).length))) c.addenta();
      if (c.scatto) {
        Snd.play('bite');
        this.colpisci(muso, 2);
      }
    }
    c.colpisci((p, r) => this.colpisci(p, r));
  }
  aPortata(p: V3, r: number) { // nemici non ancora colpiti da questo attacco, senza muri in mezzo
    if (World.solid(p.x, p.y, p.z)) return [];
    return G.enemies.filter(e => {
      if (e.dead || this.colpiti.has(e)) return false;
      const v = e.bersaglio(p).sub(p), l = v.length();
      return l <= e.radius + r && !(World.ray(p, v.normalize(), l)?.block >= 0);
    });
  }
  colpisci(p: V3, r: number) {
    const morde = this.st === 'feed';
    for (const e of this.aPortata(p, r)) {
      this.colpiti.add(e);
      const at = e.bersaglio(p);
      const dir = morde ? this.fwd() : V(-this.catena.lato, 0, .4).applyAxisAngle(UP, this.yaw).normalize();
      this.deal(e, morde ? 42 : 36, { at, dir, knock: morde ? 9 : 17 });
      if (!morde) Snd.play('swing');
    }
  }
}

CHARS.split = {
  classe: Splitjaw, build: () => CorpoSplitjaw.prendi(), carica: () => CorpoSplitjaw.carica(),
  name: 'Splitjaw', role: 'Predatore planante', hp: 285, speed: 7, salto: 0, color: 0xb83057, distanza: 2.1,
  desc: 'Mantieni l’altezza scelta. Più coda poggia a terra, più corri. Alzati per frustare.',
  comuni: { jump: 'Alzati', dash: null },
  moves: [['Morso', 'Morso in affondo', 'light', 1.05], ['Frustata', 'Frustata laterale', 'heavy', 1.45], ['Abbassati', 'Abbassati', 'e', 0], ['Picchiata', 'Picchiata', 'q', 0]],
  tip: 'Tieni premuto {jump} per alzarti o {e} per abbassarti. Rilascia per mantenere la quota. Le correnti ti sollevano automaticamente.'
};
