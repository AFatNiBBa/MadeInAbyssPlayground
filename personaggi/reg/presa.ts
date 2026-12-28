/* Le braccia estensibili di Reg. this.hook descrive la mano lanciata:
   kind    hit colpo a distanza, attach legatura, zip richiamo di Reg verso la presa, pull richiamo della presa
   st      out in volo, stuck agganciata, pend penzola dal cavo, back rientra
   pos     posizione della mano; e nemico, oppure point, n, block della superficie
   giro    0..1, quanto il cavo ha avvolto il nemico; braccio = lato che lo avvolge
   legato  il cavo tiene: len lunghezza, min distanza minima
   ri      mossa da lanciare al rientro; lancioAuto: appena preso, va lanciato (V) */
Object.assign(Reg.prototype, {
  hand(s = 'R') {
    this.rig.root.updateMatrixWorld(true);
    return this.rig.j['e' + s].localToWorld(PALMO[s].clone());
  },
  hookPoint(this: Reg, h = this.hook) { return h.e ? h.e.center() : h.point; },
  release() {
    if (this.hook) this.hook.st = 'back';
    if (this.mode === 'zip') this.mode = 'norm';
  },

  // ---- comandi ----
  // Filtra i comandi mentre un cavo è teso. A terra la locomozione rimane quella normale.
  comandiCavo(I, dt) {
    if (this.held) {
      if (this.held.lancioAuto) this.held.lancioAuto -= dt;
      return { ...I, pV: I.pV || this.held.lancioAuto <= 0, pHeavy: false, pC: false, pE: false, light: false, pF: false };
    }
    const h = this.hook;
    if (!h) return I.pV && !this.sparo ? { ...I, pV: false, pQ: true, lancioAuto: true } : I;
    if (h.st === 'back') return I;
    const i = { ...I };
    if (i.pV && h.e && !h.e.dead && (h.legato || h.giro != null || h.st === 'out') && this.mode !== 'zip') {
      i.pV = false;
      h.lancioAuto = true;
      if (h.legato) i.pQ = true; else h.kind = 'pull';
    }
    const delta = (Number(Input.tiene('estendi')) - Number(Input.tiene('ritrai'))) * dt * 14;
    if (h.st === 'pend') {
      if (delta) h.len = clamp((h.len ?? this.hand(this.tiro).sub(h.pos).length()) + delta, 1, 46);
      return i;
    }
    if (h.giro != null && h.giro < 1 && h.st === 'stuck') { // il cavo si sta ancora chiudendo
      if (i.pQ || i.pC) { h.kind = i.pC ? 'zip' : 'pull'; i.pQ = i.pC = false; }
      if (i.pE) { this.release(); i.pE = false; }
      return i;
    }
    return h.legato && !h.e?.dead ? this.comandiLegato(h, i, delta, dt) : i;
  },
  comandiLegato(h, i, delta, dt) {
    if (i.pE) { this.release(); i.pE = false; return i; }
    if (i.pC) {
      i.pC = false;
      h.lancioAuto = false;
      h.legato = false;
      h.kind = 'zip';
      this.mode = 'zip';
      this.zipT = 1.6;
      this.slancio = null;
      Snd.play('reel');
      return i;
    }
    if (i.pQ && h.e) { i.pQ = false; h.len = h.min; Snd.play('reel'); }
    if (h.lancioAuto && h.e && !h.e.light) h.lancioAuto = false;
    if (h.lancioAuto && h.e && this.center().sub(h.e.center()).length() <= h.min + .45) {
      this.release();
      this.lanciaNemico(h.e);
      return i;
    }
    if (delta && !h.lancioAuto) h.len = clamp(h.len + delta, h.min, 46);
    // Solo superfici e nemici pesanti possono sostenere il peso di Reg.
    if (h.e?.light) return i;
    if (this.mode === 'norm' && !this.ground) {
      this.lunge = Math.max(this.lunge, dt + .03);
      if (Math.hypot(i.mx, i.my) > .1) {
        const yaw = Cam.yaw - Math.atan2(i.mx, i.my);
        this.vel.x += Math.sin(yaw) * dt * 16;
        this.vel.z += Math.cos(yaw) * dt * 16;
      }
    }
    if (this.sovraccarico && this.slancio?.aggancio && this.slancio.tempo === 0) { // il balzo diventa un giro attorno alla presa
      const lato = V().crossVectors(UP, this.center().sub(this.hookPoint(h))).normalize();
      if (lato.lengthSq() > .01) {
        const v = Math.hypot(this.vel.x, this.vel.z) * (this.vel.dot(lato) < 0 ? -1 : 1);
        this.vel.x = lato.x * v;
        this.vel.z = lato.z * v;
        this.face = Math.atan2(this.vel.x, this.vel.z);
      }
    }
    return i;
  },
  comandiPresa(I) {
    this.tieni = I.heavy;
    let tira = I.pQ;
    if (tira && this.held) { tira = false; this.posa(); }
    const h = this.hook, nuovo = I.pHeavy ? 'hit' : I.pE ? 'attach' : I.pC ? 'zip' : tira ? 'pull' : null;
    if (h) {
      if (nuovo && this.mode !== 'zip') { h.st = 'back'; h.ri = nuovo; } // ripremuto: la mano rientra e riparte
      else if (h.st === 'pend' && !I.heavy) { h.st = 'back'; Snd.play('reel'); }
    } else if (I.pHeavy && this.ready('heavy', .3)) this.fire('hit');
    else if (I.pE && this.ready('e', .3)) this.fire('attach');
    else if (I.pC && this.ready('c', .5)) this.fire('zip');
    else if (tira && !this.held && this.ready('q', .5)) this.fire('pull');
    if (I.pV) { if (this.held) this.lanciaMasso(); else Snd.play('nope'); }
    if (I.lancioAuto && this.hook?.kind === 'pull') this.hook.lancioAuto = true;
  },

  // ---- volo della mano ----
  fire(kind) {
    const s = this.tiro, a = this.aim(46), j = this.rig.j;
    this.turn(a.point.clone().sub(this.pos));
    // mira immediata, prima dello sparo
    this.rig.root.updateMatrixWorld(true);
    const S = j['a' + s].getWorldPosition(V());
    IK.arto(j['a' + s], j['e' + s], PALMO[s], S.addScaledVector(a.point.clone().sub(S).normalize(), 2), V(0, -1, 0));
    const da = this.hand(s), d = a.point.clone().sub(da).normalize();
    this.hook = { kind, pos: da.clone(), st: 'out', e: a.e, type: a.type, point: a.point.clone(), n: a.normal, block: a.block } as Gancio;
    this.attack('throw', .35, []);
    Snd.play('chain');
    FX.sprite(da, 1.6, 0xffc070);
    for (let i = 0; i < 5; i++) FX.puff(da.clone().addScaledVector(d, i * .16), 1, 0xf4ead6, 2.2, .26);
    FX.sprite(da, .9, 0xffd890);
  },
  passoPresa(dt) {
    const h = this.hook;
    if (h?.giro != null && h.giro < 1 && h.st === 'stuck' && !h.e.dead) {
      h.giro = Math.min(1, h.giro + dt / .36);
      if (h.giro === 1) {
        if (h.kind === 'zip') this.parti(h);
        else {
          if (h.kind === 'pull') this.deal(h.e, 8, { at: h.pos });
          this.lega(h, h.kind === 'pull');
        }
      }
    }
    if (this.mode !== 'ride') this.presaSella = null;
    if (!h) return;
    this.muoviMano(h, dt);
    if (!this.hook) Snd.play('latch');
  },
  muoviMano(h, dt) {
    const cavo = this.cavi[this.tiro], hand = this.hand(this.tiro);
    if (h.e?.dead && h.st !== 'back') this.release();
    switch (h.st) {
      case 'out': {
        const T = this.hookPoint(h), d = T.clone().sub(h.pos), L = d.length(), s = 120 * dt;
        FX.glow.emit(h.pos, V(), .25, .35, 0xffc070);
        if (L <= s + (h.e ? h.e.radius * .6 : 0)) { h.pos.copy(T); this.tocca(h); }
        else h.pos.addScaledVector(d.normalize(), s);
      } break;
      case 'stuck': h.pos.copy(this.hookPoint(h)); break;
      case 'pend': this.penzola(h, hand, dt); break;
      default: {
        const d = hand.clone().sub(h.pos), L = d.length(), s = (h.ri ? 230 : 105) * dt;
        if (L <= s + .3) {
          this.hook = null;
          cavo.sag = 0;
          if (h.ri && !(h.ri === 'pull' && this.held)) this.fire(h.ri);
          return;
        }
        h.pos.addScaledVector(d.normalize(), s);
      }
    }
    const lente = h.st === 'pend' ? Math.min(Math.max(0, h.len - hand.distanceTo(h.pos)) * .5, Math.abs(hand.y - h.pos.y) * .45) : 0;
    cavo.sag = h.st === 'back' ? 1 : h.st === 'out' ? .3 : lente;
  },
  penzola(h, hand, dt) { // la mano resta appesa al cavo: cade, sbatte, dondola
    const v = h.v || (h.v = V()), p = h.pos, dentro = (q: V3) => q.y < World.y0 + .25 || World.solid(q.x, q.y - .2, q.z);
    h.len ||= Math.max(2, hand.distanceTo(p));
    v.y -= 32 * dt;
    v.multiplyScalar(Math.exp(-.35 * dt));
    for (const a of ['x', 'y', 'z'] as const) {
      const prima = p[a];
      p[a] += v[a] * dt;
      if (!dentro(p)) continue;
      if (Math.abs(v[a]) > 7) { Snd.play('clank'); FX.puff(p, 2, 0xe8dcc0, 2, .4); }
      p[a] = prima;
      v[a] *= -.25;
      if (a === 'y') { v.x *= .8; v.z *= .8; }
    }
    const d = p.clone().sub(hand), L = d.length();
    if (L <= h.len) return;
    d.divideScalar(L);
    p.copy(hand).addScaledVector(d, h.len);
    const r = v.dot(d);
    if (r > 0) v.addScaledVector(d, -r);
  },
  tocca(h) { // la mano arriva sul bersaglio
    if (h.e && h.kind !== 'hit') { // sui nemici il cavo si avvolge prima di tirare
      h.st = 'stuck';
      h.giro = 0;
      h.braccio = this.tiro;
      return;
    }
    if (h.type === 'none' && h.kind !== 'hit') { h.st = 'back'; return; }
    if (h.kind === 'attach') return this.lega(h, false);
    h.st = 'stuck';
    if (h.kind === 'zip') return this.parti(h);
    if (h.kind === 'pull') { h.st = 'back'; if (h.type === 'block') this.solleva(h); return; }
    if (h.type !== 'none') this.colpisci(h);
    if (!this.tieni) { h.st = 'back'; return; }
    h.st = 'pend';
    h.v = this.center().sub(h.pos).normalize().multiplyScalar(2);
    if (h.n) h.pos.addScaledVector(h.n, .35); else h.pos.addScaledVector(h.v, .2);
  },
  colpisci(h) {
    const p = h.pos.clone();
    if (h.e) {
      this.deal(h.e, 24, { knock: 10, dir: p.clone().sub(this.center()).normalize(), heavy: true });
      G.stop(.05);
      Snd.play('heavy');
    } else {
      FX.hit(p, 0xffe0a0);
      Snd.play('clank');
      FX.puff(p, 5);
      this.area(p, 1.5, 14, { knock: 6 });
    }
    G.shake(.25);
  },

  // ---- richiamo di Reg verso la presa ----
  parti(h) {
    h.st = 'stuck';
    Snd.play('latch');
    Snd.play('reel');
    FX.hit(h.pos.clone());
    this.mode = 'zip';
    this.zipT = 1.6;
    if (this.ground) this.vel.y = 5;
  },
  volaAllaPresa(dt) {
    const h = this.hook;
    if (!h || (this.zipT -= dt) < 0) { this.release(); this.mode = 'norm'; return; }
    const d = this.hookPoint(h).clone().sub(this.center()), L = d.length();
    this.vel.copy(d.normalize()).multiplyScalar(44);
    this.face = Math.atan2(d.x, d.z);
    FX.glow.emit(this.center(), V(), .3, .3, 0xffc070);
    if (L < (h.e ? h.e.radius + 1.4 : 1.7) || (this.hitN && L < 4)) this.arriva(h);
  },
  arriva(h) {
    this.release();
    if (h.e) return this.monta(h);
    if (h.type === 'block' && h.n && h.n.y < .5) {
      const prima = this.pos.clone();
      this.pos.copy(h.point).addScaledVector(h.n, h.n.y ? 0 : this.hw + .03);
      this.pos.y = Math.max(World.y0, h.point.y - (h.n.y ? this.h + .03 : 1.5));
      if (this.accosta(h.n)) return this.appendi(h.n);
      this.mode = 'norm';
      this.pos.copy(prima);
      this.vel.copy(h.n).multiplyScalar(4);
      this.vel.y = 9;
      this.stickT = .25;
      return;
    }
    this.mode = 'norm';
    this.vel.multiplyScalar(.25);
    this.vel.y = 9;
    this.jumps = 1;
  },
  monta(h) {
    const e = h.e;
    this.deal(e, 22, { heavy: true, knock: 0 });
    Snd.play('heavy');
    G.stop(.09);
    G.shake(.5);
    if (e.dead) { this.mode = 'norm'; this.vel.set(0, 12, 0); return; }
    this.mode = 'ride';
    this.rideE = e;
    if (h.giro === 1) this.presaSella = h;
    e.stagger(.5);
    UI.toast(Input.testo('Agganciata! Colpisci, poi {jump} per saltare via'));
  },

  // ---- legatura ----
  lega(h, corto) {
    h.legato = true;
    h.st = 'stuck';
    h.kind = 'attach';
    h.braccio = this.tiro;
    h.min = h.e ? h.e.radius + this.hw + .32 : 1.2;
    h.len = corto ? h.min : Math.max(h.min, this.center().sub(this.hookPoint(h)).length());
    Snd.play(corto ? 'reel' : 'latch');
  },
  // In volo il vincolo elimina la componente radiale della velocità e conserva la tangente.
  tendiCavo(dt) {
    const h = this.hook, e = h?.e;
    if (!this.legato || e?.dead || dt <= 0) return;
    // Sulla parete il vincolo si risolve dopo la gravità del bersaglio.
    if (e?.light && this.mode === 'hang') { e.stagger(.12); return; }
    const d = this.center().sub(this.hookPoint(h));
    // Trascina sul terreno anche durante il salto, senza sollevare la preda.
    const limite = e?.light ? Math.max(h.min, Math.sqrt(Math.max(0, h.len * h.len - d.y * d.y))) : h.len;
    if (e?.light) d.y = 0;
    const distanza = d.length(), extra = distanza - limite;
    if (distanza < .001) return;
    d.multiplyScalar(1 / distanza);
    if (e?.light) return this.trascina(e, d, distanza, extra, dt);
    if (extra <= 0) return;
    const radiale = this.vel.dot(d);
    if (radiale > 0) this.vel.addScaledVector(d, -radiale);
    // Correzione con collisioni, senza teletrasportarsi attraverso una parete.
    const prova = { pos: this.pos.clone(), hw: this.hw, h: this.h, ground: this.ground, vel: d.clone().multiplyScalar(-Math.min(extra / dt, 38)) };
    World.move(prova, dt);
    this.pos.copy(prova.pos);
    if (this.sovraccarico && !this.ground) this.face = Math.atan2(this.vel.x, this.vel.z);
  },
  trascina(e, d, distanza, extra, dt) {
    const { min, len } = this.hook;
    if (extra > 0) {
      const v = Math.min(48, extra / dt);
      e.vel.x = d.x * v;
      e.vel.z = d.z * v;
      e.stagger(.12);
      if (e.fly) e.vel.y = Math.min(e.vel.y, -6);
    } else if (len <= min + .1 || distanza < min) {
      const v = Math.min(14, (min - distanza) / dt);
      e.vel.x = v * d.x;
      e.vel.z = v * d.z;
    }
  },
  seguiNemico(e, dt) {
    const h = this.hook;
    if (!this.legato || h.e !== e) return;
    if (this.mode === 'hang' && e.light) this.sospendi(e, dt); else this.separa(e, dt);
    h.pos.copy(e.center());
    this.rig.braccia(this);
  },
  // Mantieni separati i due corpi anche quando il bersaglio si muove
  // dopo Reg. Se è contro un muro, arretra Reg della distanza residua.
  separa(e, dt) {
    if (e.pos.y >= this.pos.y + this.h || this.pos.y >= e.pos.y + e.h || dt <= 0) return;
    const d = e.pos.clone().sub(this.pos).setY(0), distanza = d.length(), manca = this.hook.min - distanza;
    if (manca <= 0) return;
    if (distanza < .001) d.copy(this.fwd()); else d.multiplyScalar(1 / distanza);
    const sposta = (corpo: Enemy | Reg, metri: number) => {
      const prova = { pos: corpo.pos.clone(), hw: corpo.hw, h: corpo.h, fly: true, vel: d.clone().multiplyScalar(metri / dt) };
      World.move(prova, dt);
      const delta = prova.pos.sub(corpo.pos);
      corpo.pos.add(delta);
      corpo.rig.root.position.add(delta);
      if (corpo === this) this.vp?.add(delta);
      return delta.dot(d);
    };
    if (!e.light) { sposta(this, -manca); return; }
    const residuo = manca - sposta(e, manca);
    if (residuo > .001) sposta(this, -residuo);
    const verso = e.vel.dot(d);
    if (verso < 0) e.vel.addScaledVector(d, -verso);
  },
  sospendi(e, dt) { // dalla parete il bersaglio leggero resta appeso al cavo
    if (dt <= 0) return;
    const { min, len } = this.hook, d = e.center().sub(this.center()), distanza = d.length();
    if (distanza < .001) d.set(0, -1, 0); else d.multiplyScalar(1 / distanza);
    const errore = clamp(distanza, min, len) - distanza;
    if (errore !== 0) {
      // Usa le collisioni del mondo anche durante il richiamo rapido con Q.
      const prova = { pos: e.pos.clone(), hw: e.hw, h: e.h, fly: true, vel: d.clone().multiplyScalar(clamp(errore / dt, -48, 48)) };
      World.move(prova, dt);
      e.rig.root.position.add(prova.pos.clone().sub(e.pos));
      e.pos.copy(prova.pos);
      if (prova.vel.y > 0) e.ground = false;
    }
    const v = e.vel.dot(d);
    if ((distanza >= len && v > 0) || (distanza <= min && v < 0)) e.vel.addScaledVector(d, -v);
  },

  // ---- masso sollevato ----
  solleva(h) {
    Snd.play('reel');
    const b = World.remove(h.block);
    if (!b) return;
    const mesh = new THREE.Mesh(Reg.geoMasso(), toonMat(0xffffff, { map: TX.pietra }));
    mesh.add(new THREE.Mesh(World.mesh.geometry, outlineMat()));
    mesh.scale.setScalar(.8);
    mesh.castShadow = true;
    mesh.position.copy(b.p);
    G.scene.add(mesh);
    this.held = { mesh, b, t: 0 };
    if (h.lancioAuto) this.held.lancioAuto = .18;
    Snd.play('break');
    G.shake(.3);
  },
  reggi(dt) { // la posizione definitiva la dà CorpoReg.appoggiMasso, sulle mani
    const p = this.held.mesh.position, s = this.center().addScaledVector(this.fwd(), 1.3).add(V(0, 1.9, 0));
    p.lerp(s, 1 - Math.exp(-13 * dt));
  },
  posa() { // lascia il masso accanto, non addosso
    const { mesh, b } = this.held, c = this.center(), p = mesh.position.clone(), d = p.clone().sub(c).setY(0);
    this.held = null;
    Snd.play('throw');
    if (d.length() < 2.3) for (const v of [this.fwd(), d.normalize(), V(1, 0, 0), V(-1, 0, 0), V(0, 0, 1), V(0, 0, -1)]) {
      const q = c.clone().addScaledVector(v, 2.4);
      if (v.lengthSq() > .5 && !World.solid(q.x, q.y, q.z)) { p.copy(q); break; }
    }
    Massi.cade(mesh, b, p, V());
  },
  slancia(da) { // gesto comune ai lanci: direzione verso la mira
    this.attack('smash', .4, []);
    Snd.play('throw');
    G.shake(.3);
    const d = this.aim(60, .07).point.clone().sub(da).normalize();
    this.turn(d);
    return d;
  },
  lanciaNemico(e) {
    this.lanciando = e; // la mira non deve agganciare il proiettile stesso
    const d = this.slancia(e.center());
    this.lanciando = null;
    e.thrown = 1.4;
    e.vel.copy(d).multiplyScalar(42);
  },
  lanciaMasso() {
    const { mesh, b } = this.held, pos = mesh.position.clone();
    this.held = null;
    Shots.add({
      pos, vel: this.slancia(pos).multiplyScalar(52), r: 1, own: 'p', mesh, spin: 9, life: 3, grav: 7, trail: 0xffc080, resta: true,
      hit: (p, e, v) => {
        this.area(p, 4.2, 58, { heavy: true, knock: 16, up: 7 });
        FX.debris(p, 5, b.c, 11, .5);
        const d = v.clone().normalize();
        for (let k = 0; k < 16 && World.solid(p.x, p.y, p.z); k++) p.addScaledVector(d, -.25);
        Massi.cade(mesh, b, p.clone().addScaledVector(d, -.3), d.multiplyScalar(-3).setY(3));
        FX.hit(p, 0xffc080, true);
        FX.puff(p, 16, 0xe0d4bc, 8, 1.6);
        FX.ground(p, 1, 0xffc080, .4, 5);
        G.shake(.7);
        Snd.play('break');
        Snd.play('heavy');
      }
    });
  }
} satisfies Partial<Reg> & ThisType<Reg>);

// cubo dell'arena con la trama della pietra più grande
Reg.geoMasso = () => {
  if (Reg._masso) return Reg._masso;
  const g = Reg._masso = World.mesh.geometry.clone(), u = g.attributes.uv;
  for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * .34 + .37, u.getY(i) * .34 + .16);
  return g;
};
