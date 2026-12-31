/* Corpse Weeper nemico. Stati (st):
     gira      vola in cerchio attorno al bersaglio, fuori portata
     richiamo  si ferma in aria e imita una voce: non fa nulla a chi la sente, raduna i compagni
     mira      prende la mira e segna a terra il punto dell'attacco; picchia vi si tuffa ad artigli tesi
     solleva   ha afferrato il giocatore: lo porta in alto, si nutre e lo lascia cadere
     terra     posato: è il momento di colpirlo; artigli tre artigliate, riparte torna in volo
   In branco si distribuiscono attorno al bersaglio e attaccano a turno; se uno è in difficoltà gli altri accorrono. */
class WeeperSelvatico extends Enemy {
  declare rig: CorpoWeeper;
  meta: V3; colpito: boolean; fatto: boolean; quota: number; durata: number; graffi: number; richiami: number;

  constructor(p: V3, lv: number) {
    super({ name: 'Corpse Weeper', build: () => CorpoWeeper.prendi(), hp: 95, fly: true, hw: .85, h: 2.5, hc: 1.45, radius: 1.45, color: 0xff7080 }, World.aperto ? p : p.clone().setY(9), lv);
    Object.assign(this, { quota: rand(6, 8.5), durata: 1, graffi: 0, richiami: rand(4, 7), orbit: pick([-1, 1]) });
  }
  free() { this.rig.libera(); }
  trasportabile() { return false; }
  impegnato() { return this.st === 'solleva'; }
  libero() { return this.st === 'idle' || this.st === 'gira'; }
  get compagni() { return G.enemies.filter(e => e !== this && !e.dead && e instanceof WeeperSelvatico) as WeeperSelvatico[]; }
  get nelPericolo() { return this.stT > .3 || !!this.vincolo || this.thrown > 0; }
  incalza(entro: number) { for (const c of this.compagni) if (c.st === 'gira') c.t = Math.min(c.t, entro); }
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
    const P = G.player, C = this.compagni, v = V(-d.z, 0, d.x).multiplyScalar(this.orbit * 9 * this.passoDiBranco(C)).addScaledVector(d, clamp((r - 12) * 1.4, -7, 11));
    if (this.hitN) { this.quota = Math.min(16, this.quota + dt * 9); this.orbit *= Math.random() < dt * 2 ? -1 : 1; } // scavalca o aggira i muri
    this.verso(v, 2.6, dt);
    this.sali(P.pos.y + this.quota, dt);
    this.look(this.vel.clone().setY(0).normalize(), dt, 4);
    const soccorre = C.some(c => c.nelPericolo);
    if ((this.t > 0 && !soccorre) || r > 24) return;
    if (!soccorre && C.some(c => ['mira', 'picchia', 'solleva'].includes(c.st))) { this.t = .35; return; } // aspetta il suo turno
    if (this.richiami <= 0 && r < 18) {
      this.richiami = rand(11, 15);
      this.inizia('richiamo', 1.2);
      Snd.play('lamento');
    } else if (this.scoperto(this.center())) {
      this.inizia('mira', .62);
      this.quota = rand(6, 8.5);
      this.mark = P.pos.clone();
      Snd.play('hiss');
    } else this.t = .5;
  }
  // In branco girano nello stesso verso: chi ha un compagno troppo vicino davanti rallenta, chi l'ha dietro accelera.
  passoDiBranco(C: WeeperSelvatico[]) {
    if (!C.length) return 1;
    this.orbit = [this, ...C].sort((a, b) => a.ph - b.ph)[0].orbit;
    const P = G.player.pos, giro = (e: Enemy) => Math.atan2(e.pos.z - P.z, e.pos.x - P.x), spazio = TAU / (C.length + 1) * .9;
    let k = 1;
    for (const c of C) {
      const v = angDiff(giro(this), giro(c)) * -this.orbit; // positivo: il compagno è avanti
      if (Math.abs(v) < spazio) k = v > 0 ? .55 : 1.4;
    }
    return k;
  }
  richiamo(dt: number, d: V3) {
    this.verso(V(), 5, dt);
    this.vel.y = damp(this.vel.y, 0, 5, dt);
    this.look(d, dt);
    if (Math.floor((this.t + dt) / .3) !== Math.floor(this.t / .3)) FX.arc(this.testa(), G.camera.quaternion, .8, 0xffb6c0, .7, true, 11);
    if (this.t <= 0) this.incalza(.2);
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
    if (!this.colpito && this.dist() < 2.5) {
      const P = G.player;
      this.colpito = P.hurt(11 * this.power, this.center());
      if (this.colpito) Snd.play('claw');
      if (this.colpito && P.trasportabile()) return this.afferra(P);
    }
    if (this.t > 0 && l > .7 && !this.hitN && !this.ground) return;
    FX.puff(this.pos, 12, 0xffffff, 8, 1);
    FX.ground(this.pos, .5, 0xffd0d4, .35, 4);
    Snd.play('heavy');
    this.vel.set(0, -2, 0);
    this.graffi = 0;
    this.inizia('terra', 1.1);
    this.incalza(.3); // mentre lui si rialza tocca a un compagno
  }
  afferra(P: Player) {
    P.afferrato(this);
    this.inizia('solleva', 2.4);
    Snd.play('latch');
    this.rig.moto.slancio();
    UI.toast(Input.testo('Ti ha afferrato: colpiscilo o usa {dash}'));
  }
  solleva(dt: number, d: V3) {
    const P = G.player;
    if (P.preso !== this) return this.inizia('gira', rand(1.4, 2.4));
    this.verso(this.f().multiplyScalar(5), 3, dt);
    this.vel.y = damp(this.vel.y, this.hitN || this.t < .3 ? 0 : 7, 4, dt);
    if (this.hitN) this.yaw += dt * 3;
    this.meta = P.center();
    if (!this.fatto && this.t < this.durata * .54) { // la lingua è fuori a .46
      this.fatto = true;
      Snd.play('lingua');
      P.hurt(6 * this.power, null);
    }
    if (this.t > 0) return;
    P.preso = null;
    P.vel.set(this.vel.x, -18, this.vel.z);
    for (const c of [this, ...this.compagni]) if (c === this || c.st === 'gira') c.inizia('gira', rand(3, 4.5)); // respiro per tutti
  }
  terra(dt: number, d: V3, r: number) {
    this.vel.y = -9; // vola senza gravità: qui scende da sé
    this.look(d, dt, 5);
    this.verso(d.clone().multiplyScalar(r > 2.6 ? 5.5 : r < 1.8 ? -3 : 0), 7, dt);
    if (this.t > 0) return;
    if (r < 4 && this.graffi < 1 && Math.abs(G.player.pos.y - this.pos.y) < 2.6) {
      this.inizia('artigli', 1.5);
      FX.warn(this.pos.clone().addScaledVector(d, 1.9), 2, .5, 0xff7080);
    } else this.inizia('riparte', .8);
  }
  artigli(dt: number, d: V3, r: number) { // tre colpi, uno per terzo della durata
    const u = clamp(1 - this.t / this.durata) * 3, n = Math.min(3, Math.floor(u + .6));
    this.vel.y = -9;
    this.look(d, dt, 3.5);
    this.verso(d.clone().multiplyScalar(r > 2.2 ? 3.4 : 0), 7, dt);
    if (n > this.graffi) { // a segno al 40% di ogni colpo
      this.graffi = n;
      const f = this.f();
      Snd.play('claw');
      FX.slash(this.center().addScaledVector(f, .6), f, 2, 0xff7080, n % 2 ? .7 : -.7);
      if (this.scoperto(this.center())) this.strike(this.pos.clone().addScaledVector(f, 1.8), 1.5, 7);
    }
    if (this.t <= 0) this.inizia('terra', .5);
  }
  riparte(dt: number, d: V3) { // si raccoglie e torna in volo
    if (!this.fatto) {
      this.vel.y = -9;
      this.verso(V(), 9, dt);
      this.look(d, dt, 5);
      if (this.t > .5) return;
      this.fatto = true;
      const f = this.f();
      Snd.play('battito');
      FX.puff(this.pos, 10, 0xffffff, 6, .8);
      this.rig.moto.slancio();
      this.vel.set(-f.x * 9, 11, -f.z * 9);
    }
    this.sali(G.player.pos.y + this.quota, dt);
    if (this.t <= 0) this.inizia('gira', rand(2, 3.6));
  }

  // ---- posa ----
  anim(dt: number) {
    const { rig, st } = this, k = clamp(1 - this.t / this.durata), incantato = this.stT > 0;
    const batte = st === 'mira' || st === 'richiamo' || st === 'riparte' || st === 'solleva' || this.vel.y > 1.2 || (st === 'gira' && Math.sin(G.time * .9 + this.ph) > .2);
    rig.moto.muovi(dt, {
      pos: this.pos, vel: this.vel, yaw: this.yaw, terra: this.ground, picchia: st === 'picchia', lanciato: this.thrown > 0,
      batte: batte || incantato ? .85 : 0,
      sguardo: G.player.center(),
      affondo: st === 'solleva' && this.meta ? { k, meta: this.meta } : null,
      richiamo: st === 'richiamo' ? k : undefined, colpo: st === 'artigli' && k < 1 ? { k: k * 3 % 1, piede: (['L', 'R', null] as const)[Math.floor(k * 3)] } : null,
      tesi: st === 'picchia', stringe: st === 'solleva'
    });
    if (rig.moto.scocca && !this.ground && this.dist() < 26) Snd.play('battito');
  }
}
KIND.weeper = WeeperSelvatico;
