/* Splitjaw nemico. Stati (st):
     hunt   insegue; rest riprende fiato di lato dopo un attacco
     feed   morso in affondo; sweep frustata; reach si protende verso chi sta più in alto
     seek   va a una corrente; rise la risale; glide plana sul bersaglio; dive si tuffa */
interface Caccia { dt: number; d: V3; r: number; dy: number; ascesa: ReturnType<typeof Terreno.ascesa> } // d, r: direzione e distanza in piano; dy: quanto è più in alto
interface NodoVia { pos: V3; id: number; da?: NodoVia }

class SplitjawSelvatico extends Enemy {
  declare rig: CorpoSplitjaw;
  catena: Catena; durata: number; colpito: boolean; dir: V3; yawPrima: number;
  pausa: number;                                    // prima del prossimo attacco
  attacchi: number; frustaA: number;                // attacchi fatti, e a quale tocca alla frustata
  attesaSotto: number;                              // da quanto il bersaglio è fuori portata, più in alto
  cerca: number; risali: number;                    // attese prima di cercare o riprendere una corrente
  corrente: Corrente; scartata: Corrente; via: V3[]; bloccato: number;

  // Dalla seconda ondata emerge da una corrente a media distanza, se ce n'è una libera.
  static ingresso(p: V3, lv: number) {
    if (World.aperto || lv === 1) return p;
    const { x, z } = G.player.pos, libere = Terreno.correnti().filter(q => {
      const d = Math.hypot(q.x - x, q.z - z);
      return d > 14 && d < 54 && !World.box({ pos: V(q.x, 0, q.z), hw: 1.9, h: 3.85 });
    });
    if (!libere.length) return p;
    const q = pick(libere);
    return V(q.x, 0, q.z);
  }
  constructor(p: V3, lv: number) {
    super({ name: 'Crimson Splitjaw', build: () => CorpoSplitjaw.prendi(), hp: 285, heavyW: true, hw: 1.75, h: 3.75, hc: 1.95, radius: 2.16, color: 0xb83057 }, p, lv);
    const d = this.to();
    this.yaw = this.yawPrima = Math.atan2(d.x, d.z);
    Object.assign(this, { durata: 1, pausa: .42, attacchi: 0, frustaA: 4, attesaSotto: 0, cerca: 8, risali: 0, bloccato: 0 });
    this.rig.root.position.copy(p);
    this.rig.root.scale.setScalar(.001);
    this.catena = new Catena(this, this.rig);
    this.catena.decollo = p.y;
  }
  free() { this.rig.libera(); }
  center() { return this.catena ? this.pos.clone().add(this.catena.testa) : super.center(); }
  bersaglio(p: V3) { // testa o punto del corpo più vicino
    let q = this.center(), min = q.distanceToSquared(p);
    for (let i = 6; i < Catena.ULTIMA; i += 4) {
      const v = this.rig.punto(i), l = v.distanceToSquared(p);
      if (l < min) { min = l; q = v; }
    }
    return q;
  }
  near(p: V3) { return this.bersaglio(p); }
  sposta(dt: number) { Terreno.striscia(this.catena, dt); }
  trasportabile() { return false; }
  libero() { return this.st === 'idle' || this.st === 'hunt'; }
  attirato(dt: number) {
    this.vel.y = this.ground ? -1 : Math.max(-5, this.vel.y - 8 * dt);
    super.attirato(dt);
    this.catena.guida(dt);
  }
  impegnato() { return ['reach', 'seek', 'rise'].includes(this.st); }

  update(dt: number) {
    this.fly = true; // solo da qui: nasce a terra, poi la quota la decide lui
    if (!Terreno.ascesa(this.pos) || this.stT > 0 || this.bloccoT > 0) this.vel.y = Math.min(0, this.vel.y);
    super.update(dt);
  }
  ai(dt: number) {
    this.decidi(dt);
    this.catena.guida(dt);
  }

  // ---- decisioni ----
  inizia(st: string, durata: number) {
    this.st = st;
    this.t = this.durata = durata;
    this.colpito = false;
  }
  riprendiFiato() { this.inizia('rest', .63); this.pausa = 1.24; }
  verso(v: V3, k: number, rapidita: number, dt: number) {
    this.vel.x = damp(this.vel.x, v.x * k, rapidita, dt);
    this.vel.z = damp(this.vel.z, v.z * k, rapidita, dt);
  }
  // gira di lato al bersaglio, tenendosi a una certa distanza
  affianca(d: V3, laterale: number, avanti: number, dt: number) { this.verso(V(d.z, 0, -d.x).multiplyScalar(this.catena.lato * laterale).addScaledVector(d, avanti), 1, 7, dt); }

  decidi(dt: number) {
    const p = this.pos, q = G.player.pos, r = Math.hypot(q.x - p.x, q.z - p.z), dy = p.y - q.y, ascesa = Terreno.ascesa(p);
    const C: Caccia = { dt, d: this.to(), r, dy, ascesa };
    this.t -= dt;
    this.pausa -= dt;
    this.cerca -= dt;
    this.risali -= dt;
    if (this.st === 'idle') this.st = 'hunt';
    if (this.st === 'seek' && this.attesaSotto > 0 && dy >= -2.35) { // il bersaglio è sceso
      this.st = 'hunt';
      this.cerca = 8;
      this.attesaSotto = 0;
    }
    if (ascesa && this.risali <= 0 && ['hunt', 'seek', 'reach'].includes(this.st) && p.y < ascesa.cima - .12 && this.troppoBasso(C)) {
      this.inizia('rise', 5.5);
      Snd.play('leap');
      FX.puff(p, 10, 0xc3fff9, 4, 1);
    }
    if (this.st === 'rise' && this.risale(C)) return;
    this.vel.y = this.ground ? -1 : Math.max(-5, Math.min(-1, this.vel.y - 8 * dt));
    if (this.st === 'glide') this.plana(C);
    else if (this.st === 'dive') this.siTuffa(C);
    else if (this.st === 'sweep') {
      this.verso(C.d, 0, 20, dt);
      if (this.t <= 0 || !this.ground) this.riprendiFiato();
    } else if (this.st === 'rest') this.riposa(C);
    else if (this.st === 'feed') this.affonda(C);
    else if (this.st === 'seek' && this.raggiungeCorrente(C)) return;
    else if (this.ground && dy < -2.35) this.siProtende(C);
    else this.insegue(C);
  }
  troppoBasso({ r, dy }: Caccia) { return dy < Math.min(11, 4 + r * .07); }

  // ---- in volo ----
  risale(C: Caccia) { // false quando è abbastanza in alto: comincia a planare
    const { ascesa, d, r, dt } = C, p = this.pos;
    const urta = this.t < this.durata - .32 && this.vel.y === 0;
    if (ascesa && this.t > 0 && this.troppoBasso(C) && ascesa.cima > p.y + .06 && !urta) {
      this.vel.y = Math.min(12, (ascesa.cima - p.y) / dt);
      const q = ascesa.corrente;
      if (q) this.verso(V(q.x - p.x, 0, q.z - p.z), 2.4, 13, dt); else this.verso(d, 1.2, 6, dt);
      this.look(d, dt);
      return true;
    }
    this.attesaSotto = 0;
    this.inizia('glide', Math.max(1.45, r / 15 + .8));
    this.risali = 5;
    this.cerca = 19;
    return false;
  }
  plana({ d, r, dt }: Caccia) {
    this.vel.y = -.78;
    this.look(d, dt);
    this.verso(d, Math.min(16, r * 1.35), 6, dt);
    if (this.ground) return this.riprendiFiato();
    if (this.t > 0 && r >= 9) return;
    this.inizia('dive', 1.55);
    this.mark = G.player.pos.clone();
    this.dir = d.clone();
    FX.warn(this.mark, 2.1, .36, 0xff825d);
    Snd.play('hiss');
  }
  siTuffa({ dt }: Caccia) {
    if (this.t > 1.2) { // si ferma un attimo, il segno a terra avverte
      this.verso(this.dir, 1, 6, dt);
      this.vel.y = -1;
      return;
    }
    const v = this.mark.clone().sub(this.pos), l = v.length();
    this.vel.copy(v.normalize().multiplyScalar(Math.min(31, l / dt)));
    this.vel.y = Math.min(0, this.vel.y);
    if (this.t > 0 && l >= .55 && !this.hitN && !(this.ground && l < 2)) return;
    this.ferisce(this.center(), 2.15, 22);
    this.catena.addenta();
    this.vel.set(0, 0, 0);
    this.riprendiFiato();
  }

  // ---- a terra ----
  riposa({ d, r, dt }: Caccia) {
    if (r < .55) d.copy(this.f());
    this.look(d, dt, 3.8);
    this.affianca(d, 3.6, clamp((r - 5) * 1.45, -4, 2), dt);
    if (this.t <= 0) this.st = 'hunt';
  }
  affonda({ d, r, dt }: Caccia) { // anticipa il bersaglio ma gira piano: uno scarto all'ultimo lo evita
    const mira = G.player.pos.clone().addScaledVector(G.player.vel, clamp(r / 37, 0, .24)).sub(this.pos).setY(0), giro = (r > 5 ? 4.7 : 1.55) * dt;
    this.yaw += clamp(angDiff(this.yaw, Math.atan2(mira.x, mira.z)), -giro, giro);
    this.verso(this.f(), lerp(Math.min(5, r * .52), clamp(10 + r * 2, 15, 29), smooth(.15, .91, this.catena.bocca)), 13, dt);
    // se ha addentato aspetta che le mascelle si chiudano, altrimenti le chiude a vuoto
    const c = this.catena, mancato = this.t <= 0 || (this.hitN && this.t < 1.1) || this.f().dot(d) < -.08;
    if (!this.colpito && (c.addentato ? c.serra > 0 : !mancato)) return;
    if (!c.addentato) c.addenta();
    this.riprendiFiato();
  }
  siProtende({ d, r, dy, dt }: Caccia) {
    if (this.st !== 'reach') this.cerca = 0;
    this.attesaSotto += dt;
    if ((-dy > 9.6 || this.attesaSotto > 3.1) && this.cerca <= 0 && this.scegliCorrente()) return;
    this.st = 'reach';
    this.look(d, dt, 9);
    this.verso(d, clamp((r - 3.1) * 3, -3, 10), 10, dt);
    const testa = this.center(), v = G.player.center().sub(testa), l = v.length();
    if (r >= 5.7 || Math.abs(v.y) >= 2.05 || this.pausa > 0 || !this.catena.spalancata || World.ray(testa, v.normalize(), l)?.block >= 0) return;
    this.colpito = false;
    if (this.raggiunge(testa.addScaledVector(this.f(), 1.1), 2.48)) this.catena.addenta();
  }
  insegue(C: Caccia) {
    const { d, r, dy, dt } = C, c = this.catena;
    if (this.st === 'reach') this.st = 'hunt';
    this.attesaSotto = 0;
    if (r < 1.6 && this.ground) return this.verso(this.f(), -5, 10, dt);
    if (this.pausa <= 0 && Math.abs(dy) < 3.8 && this.ground && this.f().dot(d) > .53 && r < 16 && this.attacca(C)) return;
    if (this.cerca <= 0 && this.ground && (r > 4 || Duello.attivo)) {
      this.cerca = 8;
      if (this.scegliCorrente()) return;
    }
    if (this.hitN) { // costeggia la parete
      this.avoid = .75;
      this.av = V(-this.hitN.z, 0, this.hitN.x);
      if (this.av.dot(d) < 0) this.av.negate();
    }
    if (this.avoid > 0) { this.avoid -= dt; d.copy(this.av); }
    const angolo = angDiff(this.yaw, Math.atan2(d.x, d.z));
    this.yaw += clamp(angolo, -3.85 * dt, 3.85 * dt);
    if (r < 6.5 && this.pausa > 0) this.affianca(d, 3.1, clamp((r - 4) * 2, -3, 3), dt);
    else this.verso(this.f(), c.velocita * clamp(r / 9, .5, 1) * clamp(1 - Math.abs(angolo) * .34, .32, 1), 8, dt);
  }
  attacca({ d, r, dt }: Caccia) { // quasi sempre morde, ogni quattro o sei attacchi frusta
    const c = this.catena, q = G.player.pos, frusta = this.attacchi + 1 >= this.frustaA && c.puoFrustare;
    if (frusta && r < 6.4) {
      if (this.speed >= 5.4 || r >= 5.7) { // prima si ferma alla distanza giusta
        this.look(d, dt, 6);
        this.verso(d, clamp((r - 4) * 3, -3, 4), 9, dt);
        return true;
      }
      this.attacchi++;
      this.frustaA = this.attacchi + 4 + Math.floor(rand(3));
      c.preparaFrustata();
      this.inizia('sweep', 1.06);
      FX.warn(q.clone(), 1.7, .44, 0xeb5671);
      Snd.play('swing');
      return true;
    }
    if (frusta ? r <= 11 : c.alzata <= .74) return false;
    this.attacchi++;
    this.inizia('feed', 1.42);
    Snd.play('hiss');
    FX.warn(q.clone(), 2.1, clamp(r / 25, .29, .62), 0xff653b);
    return true;
  }

  // ---- verso una corrente ----
  scegliCorrente() { // la più comoda fra le raggiungibili, tenendo conto di dove porta
    const p = this.pos, b = G.player.pos;
    const costo = (q: Corrente) => Math.hypot(p.x - q.x, p.z - q.z) + .68 * Math.hypot(b.x - q.x, b.z - q.z)
      + 30 * Math.max(0, b.y + 2 - (q.y || 0) - q.h) + (q === this.scartata ? 160 : 0);
    const vicine = Terreno.correnti().filter(q => p.y > (q.y || 0) - 1 && p.y < (q.y || 0) + q.h - 1).sort((a, c) => costo(a) - costo(c));
    for (const q of vicine.slice(0, 5)) {
      const via = this.percorso(q);
      if (!via) continue;
      this.corrente = q;
      this.via = via;
      this.inizia('seek', 5 + via.length * .37);
      this.bloccato = 0;
      return true;
    }
    this.cerca = 2;
    return false;
  }
  percorso(q: Corrente) { // ricerca in ampiezza sulle celle libere alla quota attuale; dal fondo verso l'inizio
    const { hw, h, pos } = this, coda: NodoVia[] = [{ pos, id: 0 }], visti = new Set([0]);
    for (let n = 0; n < coda.length && n < 5500; n++) {
      const a = coda[n];
      if (Math.hypot(a.pos.x - q.x, a.pos.z - q.z) < 1.9) {
        const via = [V(q.x, pos.y, q.z)];
        for (let k = a; k.da; k = k.da) via.push(k.pos);
        return via;
      }
      for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const id = a.id + x + z * 4096;
        if (visti.has(id)) continue;
        visti.add(id);
        const b = a.pos.clone().add(V(CELL * x, 0, CELL * z));
        const fuori = World.aperto ? !World.solid(b.x, b.y - .2, b.z) : Math.hypot(b.x, b.z) > World.R - hw;
        if (!fuori && !World.box({ pos: b, hw, h })) coda.push({ pos: b, id, da: a });
      }
    }
    return null;
  }
  raggiungeCorrente({ dt }: Caccia) { // false se rinuncia
    this.bloccato = this.hitN ? this.bloccato + dt : 0;
    if (this.t < 0 || this.bloccato > .55) {
      this.scartata = this.corrente;
      this.st = 'hunt';
      this.cerca = 0;
      return false;
    }
    const v = V(), verso = (q: { x: number; z: number }) => v.set(q.x - this.pos.x, 0, q.z - this.pos.z).length();
    while (this.via.length && verso(this.via.at(-1)) <= .62) this.via.pop();
    if (!this.via.length) verso(this.corrente);
    this.look(v, dt, 9);
    this.verso(v.normalize(), 12, 16, dt);
    return true;
  }

  // ---- colpi e posa ----
  raggiunge(p: V3, r: number) {
    if (this.colpito || this.stT > 0 || this.bloccoT > 0 || this.thrown > 0 || G.player.hp <= 0) return false;
    const v = G.player.center().sub(p), l = v.length();
    return l <= r && !World.solid(p.x, p.y, p.z) && !(World.ray(p, v.normalize(), l)?.block >= 0);
  }
  ferisce(p: V3, r: number, danno: number) { // al massimo una volta per attacco
    if (!this.raggiunge(p, r)) return;
    this.colpito = true;
    if (!G.player.hurt(danno * this.power, p)) return;
    FX.hit(p, this.color, true);
    G.shake(.36);
  }
  anim(dt: number) {
    const c = this.catena, { st } = this, vola = ['rise', 'glide', 'dive'].includes(st) || (!this.ground && this.born > .6);
    if (vola && !c.inVolo) c.decollo = this.pos.y;
    c.inVolo = vola;
    c.fase += dt * (2.9 + this.speed * .09);
    const giro = angDiff(this.yawPrima, this.yaw) / Math.max(.001, dt), locale = this.vel.clone().applyAxisAngle(UP, -this.yaw);
    this.yawPrima = this.yaw;
    c.rollio = damp(c.rollio, clamp(giro * .4, -1, 1), 6, dt);
    c.deriva = damp(c.deriva, clamp(-locale.x / 12, -.9, .9), 5, dt);
    c.beccheggio = damp(c.beccheggio, clamp(-this.vel.y / 15, -.72, .69), 5.5, dt);
    c.ali = damp(c.ali, vola ? 1 : 0, 9, dt);
    const b = G.player.center(), r = Math.hypot(b.x - this.pos.x, b.z - this.pos.z), morde = st === 'feed';
    const spalanca = morde || st === 'dive' || (st === 'reach' && r < 6 && this.pausa < .35);
    c.muoviBocca(spalanca, dt, morde ? 10 : 14);
    c.alza(this.alzata(b, r), dt);
    c.avanzaFrustata();
    c.posa(dt);
    this.hc = c.testa.y;
    c.colpisci((p, raggio) => this.ferisce(p, raggio + .65, 16));
    if (c.scatto) this.chiudeLaBocca();
    if (!morde || c.addentato || !c.spalancata) return;
    const muso = this.rig.punto(0), f = this.f(), v = b.clone().sub(muso);
    if (v.dot(f) > -.35 && Math.abs(v.y) < 1.9 && !(World.ray(muso, f, 2.1)?.block >= 0) && this.raggiunge(muso.addScaledVector(f, 1.38), 1.93)) c.addenta();
  }
  chiudeLaBocca() {
    Snd.play('bite');
    if (this.st === 'feed') this.ferisce(this.rig.punto(0).addScaledVector(this.f(), 1.38), 1.93, 23);
    else if (this.st === 'reach') {
      this.ferisce(this.center().addScaledVector(this.f(), 1.1), 2.48, 22);
      this.pausa = this.colpito ? 1.15 : .6;
      if (this.colpito) this.attesaSotto = 0;
    }
  }
  alzata(b: V3, r: number) { // b = centro del bersaglio, r = distanza in piano
    const { st, catena: c } = this, y = b.y - this.pos.y;
    if (st === 'feed') return lerp(clamp((y - 1.6) / 7), .93, smooth(2, 12, r - this.speed * .13));
    if (st === 'sweep') return c.alzataColpo;
    if (st === 'reach') return clamp(c.alzata + (b.y - this.center().y) * .133, .54, 1.46);
    if (st === 'seek') return .23;
    if (c.inVolo) return 0;
    const postura = .81 + .16 * smooth(2, 13, r) + clamp((y - 1) / 7, -.36, .42) - .095 * Math.abs(c.rollio);
    return clamp(postura, .46, 1.08) * (1 - smooth(11, 21, r)); // da lontano corre basso
  }
}
KIND.split = SplitjawSelvatico;
