// Personaggio giocabile: movimento, mira, danni e posa comuni. Ogni personaggio è una classe
// in personaggi/<nome>/ che estende questa e ne ridefinisce i metodi segnati come "punto di estensione".
const CHARS = {} as Dizionario<SchedaPersonaggio>; // schede dei personaggi, nell'ordine del menu

class Player {
  held?: MassoInMano | null; blade: number; wf: V3; // solo di alcuni personaggi
  id: string; mode: string; def: SchedaPersonaggio; rig: Rig; pos: V3; vel: V3; vp: V3; dashD: V3; wn: V3; hw: number; h: number; hp: number;
  maxhp: number; en: number; jumps: number; tick: number; comboT: number; combo: number; dashT: number; inv: number; phase: number; face: number;
  lunge: number; slowed: number; stickT: number; aimT: number; airT: number; hurtT: number; wB: number; cooling: number; lastS: number; sal: number;
  m: Potenza; cd: Dizionario<number>; atk: Attacco | null; beamA: MagliaShader; beamB: MagliaShader; ground: boolean; wW: boolean; gallop: boolean;
  beaming: boolean; edge: boolean; leaping: boolean; pf: boolean;
  posaSalvata: Giuntura[] | null; hitN: V3 | null;
  preso: Enemy | null; // creatura che lo tiene sollevato negli artigli
  static crea(id: string) { return new CHARS[id].classe(id); }

  constructor(id: string) {
    this.id = id;
    this.def = CHARS[id];
    this.rig = this.def.build();
    G.scene.add(this.rig.root);
    this.pos = V();
    this.vel = V();
    this.hw = .55;
    this.h = 2.1;
    this.maxhp = this.hp = this.def.hp;
    this.en = 100;
    this.m = { dmg: 1, cd: 1, en: 1, spd: 1, steal: 0, beam: 1, crit: .06 };
    this.mode = 'norm';
    this.jumps = 2;
    this.cd = {};
    this.atk = null;
    // tempi che scorrono e stato dell'animazione
    this.face = this.phase = this.inv = this.dashT = this.combo = this.comboT = this.tick = 0;
    this.hurtT = this.airT = this.aimT = this.stickT = this.slowed = this.lunge = 0;
  }

  // ---- punti di estensione ----
  mosse(dt: number, I: Ingressi, dir: V3) { }                       // attacchi e abilità
  completa(dt: number) { }                            // dopo la posa: ciò che dipende dalla posizione delle mani
  muovi(dt: number, dir: V3, mag: number, sp: number, I: Ingressi) { return false; } // movimenti speciali: true se sostituiscono quello normale
  appigli(I: Ingressi, dir: V3, mag: number, terra: boolean, fall: number) { }       // aggancio a muri e soffitti dopo le collisioni
  schiva() { this.release(); }                // prima di uno scatto
  release() { }                               // lascia ogni presa
  corre(I: Ingressi, mag: number) { return false; }             // corsa a tutta velocità
  consuma(I: Ingressi) { return I.f || I.q; }           // rallenta il recupero dell'energia
  ignora(e: Enemy) { return false; }                 // nemici esclusi da mira e colpi
  seguiNemico(e: Enemy, dt: number) { }                      // dopo ogni passo di un nemico
  quadrupede(parete: boolean) { return false; }
  posaPropria(A: PosaInCorso) { }                          // stati particolari, prima degli attacchi
  posaAttacco(A: PosaInCorso, nome: string, k: number) { }
  applicaPosa(P: Posa, dt: number, ritmo: number, quad: boolean) { this.rig.pose(P, dt, ritmo); }
  dopoPosa(dt: number) { }
  assetto(dt: number, up: V3, f: V3, p: V3) { }                   // corregge orientamento e appoggio del corpo
  sposta(dt: number) { World.move(this, dt); }                   // spostamento con le collisioni
  sollevabile() { return this.hp > 0 && ['norm', 'swing'].includes(this.mode); } // se le correnti ascensionali lo portano in alto
  trasportabile() { return this.hp > 0 && this.mode === 'norm'; } // se una creatura alata può afferrarlo e sollevarlo
  disponibile(mossa: string) { return true; }                   // false spegne la casella della mossa

  dispose() {
    for (const o of [this.rig.root, this.beamA, this.beamB]) if (o) G.scene.remove(o);
    this.rig.libera();
    Snd.stopLoops();
  }

  center() { return V(this.pos.x, this.pos.y + 1.15, this.pos.z); }
  fwd() { return V(Math.sin(this.face), 0, Math.cos(this.face)); }
  turn(d: V3) { this.face = Math.atan2(d.x, d.z); this.aimT = .3; }
  ready(k: string, cd: number, cost = 0) {
    if ((this.cd[k] || 0) > 0 || this.en < cost) return false;
    this.cd[k] = cd * this.m.cd;
    this.en -= cost;
    return true;
  }

  // ---- mira ----
  aim(range = 46, assist = .05): Mira {
    return this.miraAgganciata(range) || this.miraLibera(range, assist);
  }
  miraAgganciata(range: number): Mira {
    const e = Cam.target;
    if (!e || e.dead || this.ignora(e)) return null;
    const c = this.center(), point = e.center(), d = point.clone().sub(c), L = d.length();
    if (L >= range + e.radius) return null;
    const muro = World.ray(c, d.divideScalar(L), L);
    return muro && muro.block >= 0 && muro.dist < L - e.radius ? null : { type: 'enemy', e, point };
  }
  miraLibera(range: number, assist: number): Mira {
    const o = Vista.origineMira(this), d = Cam.dir;
    const st = Math.max(0, this.center().sub(o).dot(d)) + .3; // la mira parte dal personaggio, non dalla camera
    const w = World.ray(o.clone().addScaledVector(d, st), d, range), wd = w ? w.dist + st : 1e9;
    let best = null, bs = 1;
    for (const e of G.enemies) {
      if (e.dead || this.ignora(e)) continue;
      const v = e.center().sub(o), t = v.dot(d);
      if (t < st - 1 || t - st > range + e.radius || t > wd + e.radius) continue;
      const s = v.addScaledVector(d, -t).length() / (e.radius + t * assist);
      if (s < bs) { bs = s; best = e; }
    }
    if (best) return { type: 'enemy', e: best, point: best.center() };
    if (w) return { type: w.block >= 0 ? 'block' : 'ground', ...w };
    return { type: 'none', point: o.clone().addScaledVector(d, st + range) };
  }
  aimDir(from: V3) { return this.aim(60).point.clone().sub(from).normalize(); }

  // ---- danni e vita ----
  deal(e: Enemy, dmg: number, o: OpzioniColpo = {}) {
    const crit = Math.random() < this.m.crit, d = dmg * this.m.dmg * (crit ? 2 : 1) * rand(.93, 1.07);
    const r = e.hit(d, { from: this.center(), crit, ...o });
    if (r > 0) {
      G.combo++;
      G.comboT = 3;
      if (!o.tick) this.en = Math.min(100, this.en + 2.5);
      if (this.m.steal) this.heal(r * this.m.steal, true);
    }
    return r;
  }
  area(c: V3, r: number, dmg: number, o: OpzioniColpo = {}) {
    let n = 0;
    for (const e of [...G.enemies]) {
      if (e.dead || this.ignora(e) || e.bersaglio(c).distanceTo(c) >= r + e.radius) continue;
      this.deal(e, dmg, { at: e.near(c), ...o });
      n++;
    }
    if (n && !o.tick) { G.stop(o.heavy ? .09 : .045); G.shake(o.heavy ? .55 : .2); }
    return n;
  }
  heal(n: number, quiet?: boolean) {
    if (this.hp <= 0) return;
    this.hp = Math.min(this.maxhp, this.hp + n);
    if (quiet) return;
    FX.number(this.center(), '+' + Math.round(n), 'heal');
    Snd.play('heal');
    for (let i = 0; i < 16; i++) FX.glow.emit(this.center().add(randDir()), V(0, rand(1, 4), 0), .8, .2, 0x70ffa0);
  }
  hurt(dmg: number, from: V3) {
    if (this.hp <= 0 || G.state !== 'play') return false;
    if (this.inv > 0) {
      if (this.dashT > 0 && !this.pf) {
        this.pf = true;
        G.slow(.75, .28);
        this.en = Math.min(100, this.en + 25);
        Snd.play('perfect');
        UI.toast('Schivata perfetta!');
        FX.arc(this.center(), G.camera.quaternion, .5, 0x9fffff, .5, true, 7);
      }
      return false;
    }
    if (!Duello.immortali) this.hp -= dmg;
    this.inv = .55;
    this.hurtT = .3;
    G.shake(.6);
    G.stop(.06);
    Snd.play('hurt');
    UI.hurt();
    FX.hit(this.center(), 0xff6060, true);
    if (from && this.mode === 'norm') {
      this.vel.addScaledVector(this.pos.clone().sub(from).setY(0).normalize(), 11);
      this.vel.y = Math.max(this.vel.y, 5);
    }
    if (this.hp <= 0) { this.hp = 0; Game.over(); }
    return true;
  }

  // ---- attacchi ----
  attack(name: string, dur: number, hits: [number, () => void][], o: OpzioniAttacco = {}) {
    this.atk = { name, t: 0, dur, hits: hits.map(([t, fn]: [number, () => any]) => ({ t, fn })), ...o };
  }
  chainCombo(steps: (() => void)[]) {
    if (this.atk) { if (this.atk.t > this.atk.dur * .72) this.atk = null; else return false; }
    if (this.comboT <= 0) this.combo = 0;
    const s = steps[this.combo % steps.length];
    this.combo++;
    this.comboT = .8;
    s();
    return true;
  }
  punch(side: number, dmg: number, big?: boolean, colore = this.def.color) {
    const d = this.aimDir(this.center());
    this.turn(d);
    const c = this.center().addScaledVector(d, 1.5);
    if (this.mode === 'norm') this.vel.addScaledVector(V(d.x, 0, d.z), this.ground ? (big ? 9 : 5) : 2);
    if (!this.ground && this.vel.y < 0) this.vel.y = 1.5;
    Snd.play('swing');
    const n = this.area(c, big ? 2.4 : 1.8, dmg, { knock: big ? 13 : 3, up: big ? 5 : 0, heavy: big, dir: d });
    FX.slash(this.center().addScaledVector(d, .5), d, big ? 2.6 : 1.7, colore, side * 1.1);
    if (n) Snd.play(big ? 'heavy' : 'hit');
    return n;
  }

  // ---- aggiornamento ----
  update(dt: number, I: Ingressi) {
    for (const k in this.cd) this.cd[k] = Math.max(0, this.cd[k] - dt);
    for (const k of ['inv', 'hurtT', 'aimT', 'stickT', 'slowed', 'comboT', 'lunge'] as const) this[k] = Math.max(0, this[k] - dt);
    this.en = Math.min(100, this.en + (this.consuma(I) ? 3 : 10 * this.m.en) * dt);
    // direzione dei comandi rispetto alla camera
    const f = V(Math.sin(Cam.yaw), 0, Math.cos(Cam.yaw)), r = V(-f.z, 0, f.x);
    const dir = f.multiplyScalar(I.my).addScaledVector(r, I.mx), mag = Math.min(1, dir.length());
    if (mag > .1) dir.normalize(); else dir.set(0, 0, 0);
    this.gallop = this.corre(I, mag);
    let sp = this.def.speed * this.m.spd * (this.gallop ? 1.75 : 1) * (this.slowed > 0 ? .45 : 1);
    if (this.beaming) sp *= .5;
    this.beaming = false;

    if (I.pDash && this.ready('dash', .75)) this.scatta(mag > .1 ? dir.clone() : this.fwd());
    if (this.trattenuto()) this.segueRapitore(dt);
    else if (this.dashT > 0) this.scatto(dt);
    else if (!this.muovi(dt, dir, mag, sp, I)) this.cammina(dt, dir, mag, sp, I);

    const terra = this.ground, fall = this.vel.y, salta = I.pJump || this.airT >= 1;
    if (this.mode !== 'ride') this.sposta(dt); else this.ground = false;
    if (this.ground) {
      if (!terra && fall < -12) this.atterra();
      this.jumps = 2;
      this.airT = 0;
      if (this.mode !== 'zip') this.mode = 'norm';
      this.leaping = false;
    } else this.airT += dt;
    this.appigli(I, dir, mag, terra && !salta, fall);

    const a = this.atk;
    if (a) {
      a.t += dt;
      for (const h of a.hits) if (!h.done && a.t >= h.t) { h.done = true; h.fn(); }
      if (a.t >= a.dur) this.atk = null;
    }
    this.mosse(dt, I, dir);
    this.animate(dt, mag);
    this.completa(dt);
  }
  // ---- sollevato da una creatura: ci si libera con uno scatto, un appiglio o colpendola ----
  afferrato(e: Enemy) {
    this.release();
    this.preso = e;
    this.ground = false;
    this.airT = 1;
  }
  trattenuto() {
    const e = this.preso;
    if (e && (e.dead || e.stT > 0 || e.vincolo || e.thrown > 0 || this.dashT > 0 || !this.trasportabile())) this.preso = null;
    return !!this.preso;
  }
  segueRapitore(dt: number) {
    const { pos } = this.preso;
    this.vel.set(pos.x, pos.y - this.h + .35, pos.z).sub(this.pos).divideScalar(Math.max(dt, .001)).clampLength(0, 40);
  }
  scatta(d: V3) {
    this.schiva();
    this.mode = 'norm';
    this.dashT = .24;
    this.inv = .36;
    this.pf = false;
    this.dashD = d;
    this.vel.copy(d).multiplyScalar(32);
    if (!this.atk) this.face = Math.atan2(d.x, d.z);
    Snd.play('dash');
    FX.puff(this.pos, 7);
  }
  scatto(dt: number) {
    this.dashT -= dt;
    this.vel.x = this.dashD.x * 32;
    this.vel.z = this.dashD.z * 32;
    this.vel.y = Math.max(-1, this.vel.y * .6);
    for (let i = 0; i < 2; i++) FX.glow.emit(this.center().add(randDir().multiplyScalar(.6)), V(), .3, .35, this.def.color);
    if (this.dashT <= 0) this.vel.multiplyScalar(.4);
  }
  cammina(dt: number, dir: V3, mag: number, sp: number, I: Ingressi) {
    const acc = this.lunge > 0 ? 0 : this.leaping ? 1.1 : this.ground ? 14 : 4.5;
    this.vel.x = damp(this.vel.x, dir.x * sp * mag, acc, dt);
    this.vel.z = damp(this.vel.z, dir.z * sp * mag, acc, dt);
    this.vel.y -= (this.vel.y > 0 && I.jump ? 26 : 38) * dt;
    this.vel.y = Math.max(this.vel.y, -45);
    if (mag > .1 && this.aimT <= 0) this.face += angDiff(this.face, Math.atan2(dir.x, dir.z)) * (1 - Math.exp(-14 * dt));
    const terra = this.ground || this.airT < .12;
    if (!I.pJump || !(terra || this.jumps > 0)) return;
    this.jumps = terra ? 1 : this.jumps - 1;
    this.vel.y = this.def.salto;
    this.airT = 1;
    Snd.play('jump');
    FX.puff(this.pos, 6);
    if (!terra) FX.ground(this.pos, .3, 0xcffff4, .3, 1.6);
  }
  atterra() { Snd.play('land'); FX.puff(this.pos, 8); }
  wallJump(dir: V3) { // se di fronte c'è un altro muro, il salto lo raggiunge
    const n = this.wn, h = World.ray(this.center().addScaledVector(n, .3), n, 16), far = h && h.block >= 0;
    this.vel.copy(n).multiplyScalar(far ? 21 : 13);
    this.vel.addScaledVector(dir.clone().addScaledVector(n, -dir.dot(n)), 7);
    this.vel.y = far ? 11 + h.dist * .35 : 14;
    this.face = Math.atan2(n.x, n.z);
    this.mode = 'norm';
    this.jumps = 1;
    this.stickT = .14;
    this.airT = 1;
    Snd.play('jump');
    FX.puff(this.center(), 8);
    FX.arc(this.center().addScaledVector(n, -.5), new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), n), .3, 0xcffff4, .3, true, 1.6);
  }

  // ---- animazione ----
  animate(dt: number, mag: number) {
    const R = this.rig, a = this.atk, parete = this.mode === 'wall' || this.mode === 'hang', quad = this.quadrupede(parete);
    const hs = this.mode === 'wall' ? this.vel.length() : Math.hypot(this.vel.x, this.vel.z);
    this.phase += hs * dt * (quad ? .75 : 1.05);
    // A: posa in costruzione. P = rotazioni dei giunti, hy = quota del bacino, ritmo = rapidità
    const A = { P: {}, hy: 0, ritmo: 22, corsa: clamp(hs / 9), s: Math.sin(this.phase), c: Math.cos(this.phase), parete, quad };
    const passo = Math.sign(A.s);
    if ((this.ground || parete) && hs > 1 && passo !== this.lastS) {
      this.lastS = passo;
      Snd.play('step');
      if (this.ground) FX.puff(this.pos, 1, 0xd8e4cc, 1.5, .35);
    }
    if (!quad) this.ground || parete ? this.posaPasso(A) : this.posaVolo(A);
    this.posaPropria(A);
    if (a) { A.ritmo = 34; this.posaAttacco(A, a.name, a.t / a.dur); }
    this.posaColpito(A);
    this.applicaPosa(A.P, dt, A.ritmo, quad);
    const J = R.j.hips;
    J.userData.y ??= J.position.y;
    J.position.y = damp(J.position.y, J.userData.y + A.hy, 18, dt);
    this.dopoPosa(dt);
    this.orienta(dt, parete);
    R.root.visible = !(this.inv > 0 && this.hurtT <= 0 && this.dashT <= 0 && this.mode !== 'ride' && Math.floor(G.time * 22) % 2 && this.hp > 0);
  }
  posaPasso(A: PosaInCorso) {
    const { P, s, c, corsa } = A, b = Math.sin(G.time * 2.4);
    P.lL = [-s * .95 * corsa];
    P.lR = [s * .95 * corsa];
    P.kL = [(.25 + Math.max(0, -c) * 1.3) * corsa];
    P.kR = [(.25 + Math.max(0, c) * 1.3) * corsa];
    P.aL = [s * .9 * corsa, 0, .2];
    P.aR = [-s * .9 * corsa, 0, -.2];
    P.eL = P.eR = [-.35 - corsa * .7];
    P.torso = [corsa * .28 + b * .02 * (1 - corsa), s * .13 * corsa];
    P.head = [-corsa * .2];
    A.hy = Math.abs(c) * .1 * corsa - corsa * .06;
  }
  posaVolo({ P }: { P: Posa }) {
    const u = this.vel.y > 0;
    P.lL = [u ? -.9 : -.35];
    P.lR = [u ? .3 : .2];
    P.kL = [u ? 1.3 : .6];
    P.kR = [.8];
    P.aL = [u ? -.3 : -.6, 0, u ? .5 : 1.2];
    P.aR = [u ? -.3 : -.6, 0, u ? -.5 : -1.2];
    P.torso = [.12];
  }
  posaPugno({ P }: { P: Posa }, destro: boolean, z: boolean) { // z = fase di caricamento
    const [a, e, b, f, q] = (destro ? ['aR', 'eR', 'aL', 'eL', 1] : ['aL', 'eL', 'aR', 'eR', -1]) as [string, string, string, string, number];
    P.torso = [.15, (z ? -.5 : .65) * q, 0];
    P[a] = [z ? .5 : -1.6];
    P[e] = [z ? -1.9 : -.05];
    P[b] = [-.5, 0, .3 * q];
    P[f] = [-1.7];
  }
  posaColpito(A: PosaInCorso) {
    const { P } = A;
    if (this.hurtT > 0) { P.torso = [-.4, .2]; P.head = [.3]; }
    if (this.dashT > 0 && !A.quad) { P.torso = [.7]; P.lL = [-.6]; P.lR = [.7]; P.aL = [.9, 0, .3]; P.aR = [.9, 0, -.3]; }
    if (this.hp <= 0) { P.torso = [1.2]; P.head = [.5]; P.lL = P.lR = [-1.2]; P.kL = P.kR = [2.2]; A.hy = -.55; }
  }
  orienta(dt: number, parete: boolean) { // anche in orizzontale sui muri
    const root = this.rig.root, n = this.wn, up = (parete ? n : UP).clone(), f = parete ? (this.wf || UP).clone() : this.fwd();
    f.addScaledVector(up, -f.dot(up));
    if (f.lengthSq() < .01) f.copy(parete ? UP : V(0, 0, 1));
    f.normalize();
    const p = !parete ? this.pos.clone() : n.y < -.5 ? V(this.pos.x, this.pos.y + this.h + .02, this.pos.z) : this.center().addScaledVector(n, -this.hw);
    this.assetto(dt, up, f, p);
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(up, f), up, f));
    root.quaternion.slerp(q, 1 - Math.exp(-20 * dt));
    // passando da una superficie all'altra il corpo segue in modo morbido
    this.vp = this.vp || this.pos.clone();
    if (parete !== this.wW) { this.wB = 0; this.wW = parete; }
    this.wB = Math.min(1, (this.wB || 0) + dt * 7);
    this.vp.lerp(p, this.wB);
    root.position.copy(this.vp);
  }
  // Le correzioni sul mondo (cinematica inversa) valgono per un solo fotogramma:
  // la posa di partenza si salva qui e si riprende al fotogramma dopo.
  salvaPosa() {
    const { hips } = this.rig.j;
    this.posaSalvata = Object.values(this.rig.j).map((o): Giuntura => [o, o.rotation.x, o.rotation.y, o.rotation.z, o === hips ? o.position.clone() : null]);
  }
  riprendiPosa() {
    for (const [o, x, y, z, p] of this.posaSalvata || []) { o.rotation.set(x, y, z); if (p) o.position.copy(p); }
    this.posaSalvata = null;
  }
}

// Cono di luce lungo l'asse Y, con rumore che scorre. o.lampo = colore delle creste, o.alfa = opacità in funzione di k
function creaFascio(colore: number, forza: string, o: { alfa?: string; lampo?: string } = {}) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 28, 40, true), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { t: World.t, c: { value: new THREE.Color(colore) }, r0: { value: .3 }, r1: { value: 1 }, len: { value: 1 }, kl: { value: 1e9 } },
    vertexShader: `
      uniform float r0,r1,len,kl;
      varying vec2 u;
      varying float f;
      void main(){
        float y=position.y+.5;
        float r=mix(r0,r1,min(1.,y*len/min(len,kl)));
        vec3 p=vec3(position.x*r,y*len,position.z*r);
        u=vec2(uv.x,y*len);
        vec4 m=modelViewMatrix*vec4(p,1.);
        vec3 n=normalize(normalMatrix*vec3(position.x,0.,position.z));
        f=abs(dot(n,normalize(m.xyz)));
        gl_Position=projectionMatrix*m;
      }`,
    fragmentShader: `
      uniform vec3 c;
      uniform float t;
      varying vec2 u;
      varying float f;
      ${NOISE}
      void main(){
        float n=ns(vec2(u.x*14.,u.y*.35-t*26.));
        float k=smoothstep(.25,.75,n);
        gl_FragColor=vec4(mix(c*1.6,${o.lampo || 'vec3(1.,.85,.75)'}*2.2,k*(.45+.55*f)*${forza}),(${o.alfa || '.66+.34*k'})*smoothstep(0.,1.2,u.y));
      }`
  }));
  m.frustumCulled = false;
  m.visible = false;
  G.scene.add(m);
  return m;
}

// Proiettili e onde d'urto a terra
const Shots = {
  add(s) { s.t = 0; s.mesh.position.copy(s.pos); if (!s.mesh.parent) G.scene.add(s.mesh); G.shots.push(s as Proiettile); return s as Proiettile; },
  update(dt) {
    G.shots = G.shots.filter(s => {
      s.t += dt; if (s.grav) s.vel.y -= s.grav * dt; const L = s.vel.length() * dt, n = Math.max(1, Math.ceil(L / .7)); let end = s.t > s.life, e = null;
      for (let i = 0; i < n && !end; i++) { s.pos.addScaledVector(s.vel, dt / n); if (s.own === 'p') { e = G.enemies.find(e => !e.dead && e.bersaglio(s.pos).distanceTo(s.pos) < e.radius + s.r); } else if (G.player.hp > 0 && G.player.center().distanceTo(s.pos) < s.r + .8) e = G.player; if (e || s.pos.y < .1 || (World.solid(s.pos.x, s.pos.y, s.pos.z) && s.t > .04)) end = true; }
      s.mesh.position.copy(s.pos); if (s.look) { s.mesh.quaternion.setFromUnitVectors(V(0, 0, 1), s.vel.clone().normalize()); if (s.roll) s.mesh.rotateZ(s.t * s.roll); } else if (s.spin) { s.mesh.rotation.x += s.spin * dt; s.mesh.rotation.z += s.spin * .6 * dt; } if (s.trail) FX.glow.emit(s.pos, V(), .3, .4, s.trail); if (end) { s.hit?.(s.pos.clone(), e, s.vel); if (!s.resta) G.scene.remove(s.mesh); } return !end;
    });
    G.rings = G.rings.filter(r => { r.r += r.v * dt; const p = G.player, d = Math.hypot(p.pos.x - r.p.x, p.pos.z - r.p.z); r.m.scale.set(r.r, r.r, 2.2 + r.r * .02); r.m.material.opacity = 1 - r.r / r.max; if (!r.done && Math.abs(d - r.r) < 1 && Math.abs(p.pos.y - r.p.y) < 1.3) { r.done = true; p.hurt(r.dmg, r.p); } if (r.r > r.max) { G.scene.remove(r.m); return false; } return true; });
  },
  ring(p, v, max, dmg, color = 0xffc050) { const m = new THREE.Mesh(this.rg || (this.rg = new THREE.TorusGeometry(1, .012, 8, 90)), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2), transparent: true, depthWrite: false })); m.rotation.x = Math.PI / 2; m.position.set(p.x, p.y + .5, p.z); G.scene.add(m); G.rings.push({ p: p.clone(), r: .5, v, max, dmg, m }); },
  clear() { G.shots.forEach(s => G.scene.remove(s.mesh)); G.rings.forEach(s => G.scene.remove(s.m)); G.shots = []; G.rings = []; }
} as Colpi;
