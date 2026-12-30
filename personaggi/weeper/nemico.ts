/* Corpse Weeper nemico. Stati (st):
     gira      vola in cerchio attorno al bersaglio, fuori portata
     richiamo  si ferma in aria e imita una voce: chi la sente da vicino e allo scoperto rallenta
     mira      prende la mira e segna a terra il punto dell'attacco; picchia vi si tuffa
     terra     posato: è il momento di colpirlo; affondo lingua, raffica colpo d'ali con cui riparte */
class WeeperSelvatico extends Enemy {
  declare rig: CorpoWeeper;
  meta: V3; colpito: boolean; fatto: boolean; quota: number; durata: number; affondi: number; richiami: number;

  constructor(p: V3, lv: number) {
    super({ name: 'Corpse Weeper', build: () => CorpoWeeper.prendi(), hp: 110, fly: true, hw: .85, h: 2.5, hc: 1.45, radius: 1.45, color: 0xff7080 }, World.aperto ? p : p.clone().setY(9), lv);
    Object.assign(this, { quota: rand(6, 8.5), durata: 1, affondi: 0, richiami: rand(4, 7), orbit: pick([-1, 1]) });
  }
  free() { this.rig.libera(); }
  inizia(st: string, durata: number) {
    this.st = st;
    this.t = this.durata = durata;
    this.colpito = this.fatto = false;
  }
  testa() { return this.pos.clone().addScaledVector(this.f(), .9).setY(this.pos.y + (this.ground ? 2.2 : 1.7)); }
  verso(v: V3, l: number, dt: number) { this.vel.x = damp(this.vel.x, v.x, l, dt); this.vel.z = damp(this.vel.z, v.z, l, dt); }
  scoperto(da: V3) { // nessun muro fra da e il giocatore
    const v = G.player.center().sub(da), l = v.length();
    return !(World.ray(da, v.normalize(), l)?.block >= 0);
  }

  ai(dt: number) {
    const P = G.player, d = this.to(), r = Math.hypot(P.pos.x - this.pos.x, P.pos.z - this.pos.z);
    this.t -= dt;
    this.richiami -= dt;
    if (this.st === 'idle') this.inizia(this.ground ? 'terra' : 'gira', this.ground ? 1.4 : rand(1.2, 2.4)); // all'inizio e dopo uno stordimento
    (this[this.st as 'gira'])(dt, d, r);
  }
  sali(alt: number, dt: number) { this.vel.y = damp(this.vel.y, clamp((alt - this.pos.y) * 1.6, -5, 8), 4, dt); }

  gira(dt: number, d: V3, r: number) {
    const P = G.player, v = V(-d.z, 0, d.x).multiplyScalar(this.orbit * 9).addScaledVector(d, clamp((r - 12) * 1.4, -7, 11));
    if (this.hitN) { this.quota = Math.min(16, this.quota + dt * 9); this.orbit *= Math.random() < dt * 2 ? -1 : 1; } // scavalca o aggira i muri
    this.verso(v, 2.6, dt);
    this.sali(P.pos.y + this.quota, dt);
    this.look(this.vel.clone().setY(0).normalize(), dt, 4);
    if (this.t > 0 || r > 24) return;
    if (this.richiami <= 0 && r < 18) {
      this.richiami = rand(11, 15);
      this.inizia('richiamo', 1.5);
      Snd.play('lamento');
    } else if (this.scoperto(this.center())) {
      this.inizia('mira', .62);
      this.quota = rand(6, 8.5);
      this.mark = P.pos.clone();
      Snd.play('hiss');
    } else this.t = .5;
  }
  richiamo(dt: number, d: V3) {
    this.verso(V(), 5, dt);
    this.vel.y = damp(this.vel.y, 0, 5, dt);
    this.look(d, dt);
    if (Math.floor((this.t + dt) / .3) !== Math.floor(this.t / .3)) FX.arc(this.testa(), G.camera.quaternion, .8, 0xffb6c0, .7, true, 11);
    if (!this.fatto && this.t < .5) {
      this.fatto = true;
      const P = G.player, da = this.testa();
      if (P.hp > 0 && P.center().distanceTo(da) < 19 && this.scoperto(da)) {
        P.slowed = Math.max(P.slowed, 1.9);
        UI.toast('Quella voce… non è umana');
        FX.arc(P.center(), G.camera.quaternion, 2, 0xffb6c0, .5, true, -2);
      }
    }
    if (this.t <= 0) this.inizia('gira', .5);
  }
  mira(dt: number) { // segue il bersaglio, poi fissa il punto e lo segna: da lì in poi basta cambiare direzione
    const P = G.player;
    if (!this.fatto) this.mark.copy(P.pos).addScaledVector(P.vel.clone().setY(0), .24 + this.dist() / 32);
    if (!this.fatto && this.t < .24) {
      this.fatto = true;
      FX.warn(this.mark, 2.6, .24 + this.pos.distanceTo(this.mark) / 32, 0xff7080);
    }
    const v = this.mark.clone().sub(this.pos);
    this.verso(V(), 5, dt);
    this.vel.y = damp(this.vel.y, 2.5, 5, dt);
    this.look(v.setY(0).normalize(), dt, 9);
    if (this.t <= 0) { this.inizia('picchia', 1.3); Snd.play('leap'); }
  }
  picchia(dt: number) {
    const v = this.mark.clone().sub(this.pos), l = v.length();
    this.vel.copy(v.normalize().multiplyScalar(Math.min(32, l / dt)));
    if (!this.colpito && this.dist() < 2.5) this.colpito = G.player.hurt(19 * this.power, this.center());
    if (this.t > 0 && l > .7 && !this.hitN && !this.ground) return;
    FX.puff(this.pos, 12, 0xffffff, 8, 1);
    FX.ground(this.pos, .5, 0xffd0d4, .35, 4);
    Snd.play('heavy');
    this.vel.set(0, -2, 0);
    this.affondi = 0;
    this.inizia('terra', 1.1);
  }
  terra(dt: number, d: V3, r: number) {
    this.vel.y = -9; // vola senza gravità: qui scende da sé
    this.look(d, dt, 5);
    this.verso(d.clone().multiplyScalar(r > 4.8 ? 5 : r < 2.6 ? -3 : 0), 7, dt);
    if (this.t > 0) return;
    if (r < 5.6 && this.affondi < 2 && Math.abs(G.player.pos.y - this.pos.y) < 4) {
      this.affondi++;
      this.inizia('affondo', .95);
    } else {
      this.inizia('raffica', .8);
      FX.warn(this.pos.clone().addScaledVector(d, 2.6), 3.8, .42, 0xffc0c8);
    }
  }
  affondo(dt: number, d: V3) {
    const k = 1 - this.t / this.durata;
    this.vel.y = -9;
    this.verso(V(), 9, dt);
    if (k < .3) { // poi la direzione è decisa: ci si può scansare
      this.look(d, dt, 9);
      const da = this.testa(), v = G.player.center().sub(da);
      this.meta = da.addScaledVector(v.normalize(), LINGUA);
    }
    if (!this.fatto && k > .46) {
      this.fatto = true;
      const da = this.testa(), v = this.meta.clone().sub(da).normalize();
      Snd.play('lingua');
      if (distanzaDalTratto(G.player.center(), da, v, LINGUA) < .95 && this.scoperto(da)) G.player.hurt(14 * this.power, da);
    }
    if (this.t <= 0) this.inizia('terra', .55);
  }
  raffica(dt: number, d: V3, r: number) {
    if (!this.fatto) {
      this.vel.y = -9;
      this.verso(V(), 9, dt);
      this.look(d, dt, 5);
      if (this.t > .4) return;
      this.fatto = true;
      const P = G.player, f = this.f();
      Snd.play('dash');
      Snd.play('battito');
      FX.puff(this.pos.clone().addScaledVector(f, 2), 16, 0xffffff, 10, 1);
      if (r < 6.4 && Math.abs(P.pos.y - this.pos.y) < 3.5 && (r < 2 || f.dot(d) > .4) && this.scoperto(this.center()) && P.hurt(8 * this.power, this.center())) P.vel.addScaledVector(d, 12);
      this.rig.moto.slancio();
      this.vel.set(-f.x * 9, 11, -f.z * 9);
    }
    this.sali(G.player.pos.y + this.quota, dt);
    if (this.t <= 0) this.inizia('gira', rand(2, 3.6));
  }

  // ---- posa ----
  anim(dt: number) {
    const { rig, st } = this, k = clamp(1 - this.t / this.durata), incantato = this.stT > 0;
    const batte = st === 'mira' || st === 'richiamo' || st === 'raffica' || this.vel.y > 1.2 || (st === 'gira' && Math.sin(G.time * .9 + this.ph) > .2);
    rig.moto.muovi(dt, {
      pos: this.pos, vel: this.vel, yaw: this.yaw, terra: this.ground, picchia: st === 'picchia', lanciato: this.thrown > 0,
      batte: batte || incantato ? .85 : 0,
      sguardo: G.player.center(),
      affondo: st === 'affondo' && this.meta ? { k, meta: this.meta } : null,
      richiamo: st === 'richiamo' ? k : undefined, raffica: st === 'raffica' && this.ground ? k : undefined
    });
    if (rig.moto.scocca && !this.ground && this.dist() < 26) Snd.play('battito');
  }
}
KIND.weeper = WeeperSelvatico;
