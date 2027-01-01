/* Movimento del Corpse Weeper, calcolato fotogramma per fotogramma come quello di un uccello vero.
   Dal modello servono solo due pose: Idle (ali chiuse) e Glide (ali distese); il resto è qui.

   Da dove vengono le regole:
   - passo: un piede appoggiato resta fermo nel mondo; stacca prima il tallone e per ultime le dita, che poi pendono raccolte.
     In volo la zampa sale presto (apice a un terzo) e arretra appena prima di posarsi. L'appoggio occupa due terzi del
     ciclo camminando e meno di metà correndo; il tempo di volo cambia poco. (arXiv 0807.3225, PeerJ 15362)
   - testa: a ogni passo scatta in avanti nel doppio appoggio e poi resta ferma nel mondo mentre il corpo la raggiunge.
     Correndo l'oscillazione si riduce. (PMC3987125, Muybridge tav. 774) Lo sguardo si sposta a scatti, non scorre.
   - ali a terra: non sono da uccello. Il Corpse Weeper cammina a quattro appoggi, come un gorilla: gomito in avanti,
     avambraccio dritto, polso a terra e penne ripiegate in alto e indietro. Ogni polso si posa subito dopo la zampa opposta.
   - battito: giù ad ala distesa e spinta in avanti, su con il polso piegato; la punta segue in ritardo. (PMC3243385, JEB 218:2518)
   - atterraggio: corpo e coda si raddrizzano per frenare, zampe avanti. (Berg e Biewener 2010)

   Spazio "corpo": quello di rig.root, con i piedi a y = 0 e il muso verso +Z. */
interface ComandiWeeper {
  pos: V3; vel: V3; yaw: number; terra: boolean;
  batte?: number;                               // forza del battito: 0 plana, 1 sale
  picchia?: boolean; morto?: boolean;
  sguardo?: V3 | null;                          // punto da guardare; senza, si guarda attorno
  affondo?: { k: number; meta: V3; verso?: V3 } | null; // k da 0 a 1, le lingue sono tutte fuori a .46 e rientrano da .6; meta: dove arriva la punta, verso: punto mirato
  richiamo?: number;                            // avanzamento da 0 a 1
  colpo?: { k: number; piede: 'L' | 'R' | null } | null; // artigliata, k da 0 a 1: a segno verso .4; senza piede, tutti e due
  tesi?: boolean; stringe?: boolean;            // in volo: artigli protesi verso la preda, artigli chiusi su di lei
  lanciato?: boolean;                           // la rotazione del corpo la decide altri
}
interface PiedeWeeper { s: 'L' | 'R'; k: 1 | -1; fase: number; q: number; durata: number; da: V3; terra: V3; yaw: number; locale: V3; becca: number; stretta: number }
interface PolsoWeeper { s: 'L' | 'R'; k: 1 | -1; fase: number; q: number; durata: number; da: V3; terra: V3; locale: V3 }
interface PosaOsso { osso: THREE.Bone; chiusa: THREE.Quaternion; aperta: THREE.Quaternion; pc: V3; pa: V3; gruppo: 'corpo' | 'braccio' | 'avambraccio' | 'mano'; k: number }

const ASSE_X = V(1, 0, 0), ASSE_Z = V(0, 0, 1);
const OSSA_LINGUA = [1, 2, 3, 4, 5, 6, 7, 8], LINGUE = [ // quanto scarta di lato ognuna, con che ritardo, e la fase del suo dondolio
  { s: 'C', lato: .01, ritardo: .025, fase: 0 }, { s: 'L', lato: .1, ritardo: 0, fase: 2.1 }, { s: 'R', lato: -.09, ritardo: .05, fase: 4 }];
const campana = (a: number, b: number, c: number, d: number, x: number) => smooth(a, b, x) * (1 - smooth(c, d, x)); // sale fra a e b, scende fra c e d

class MotoWeeper {
  static GIU = .52;         // parte del battito in cui l'ala scende
  static FULCRO = V(0, 1.1, 0); // attorno a cui il corpo ruota in volo
  static PUGNO = .17;       // altezza dell'osso del polso quando la nocca tocca terra
  rig: CorpoWeeper; pose: PosaOsso[]; polsi: PolsoWeeper[]; carico = 0; // carico: quanto le ali reggono il corpo
  telai = new Map<string, THREE.Quaternion>();
  scapola: Record<'L' | 'R', V3>; // posto della spalla in fondo alla scapola quando regge il corpo: scivola un po' più in basso
  piedi: PiedeWeeper[]; riposo: { piede: THREE.Quaternion; testa: THREE.Quaternion; testaAria: THREE.Quaternion; punta: Record<'L' | 'R', V3> };
  aria = 0; tempoAria = 0; tempoTerra = 9; eraATerra = true; velY = 0; frena = 0;
  passo = 0; ampio = 0; corsa = 0;
  battito = .75; forza = 0; scocca = false;     // scocca: in questo fotogramma comincia un colpo verso il basso
  apertura = 0; alzo = 0; ventaglio = 0;
  beccheggio = 0; rollio = 0; giro = 0; yawPrima: number = null;
  molla = 0; mollaV = 0; piega = 0; piegaV = 0; velPrima = V(); // assorbimento verticale e inclinazione da accelerazione
  occhi = { yaw: 0, pitch: 0, tilt: 0 }; mira = { yaw: 0, pitch: 0, tilt: 0 }; attesa = 0;
  tempo = Math.random() * 9; calata = 0;

  constructor(rig: CorpoWeeper) {
    this.rig = rig;
    this.pose = CorpoWeeper.posa(rig);
    this.piedi = (['L', 'R'] as const).map((s, i) => ({ s, k: i ? -1 : 1, fase: i * .5, q: -1, durata: .25, da: V(), terra: V(), yaw: 0, locale: V(i ? -.36 : .36, .09, -.05), becca: 0, stretta: 0 }));
    this.polsi = this.piedi.map(({ s, k, fase }) => ({ s, k, fase: fase + .5 - .09, q: -1, durata: .25, da: V(), terra: V(), locale: V(k * .7, MotoWeeper.PUGNO, .85) }));
    this.scapola = { L: this.osso('Humerus.L').position.clone().multiplyScalar(1.3), R: this.osso('Humerus.R').position.clone().multiplyScalar(1.3) };
    this.ripiega();
    this.imposta(0, 0, 0);
    this.riposo = { piede: this.q('Foot.L'), testa: this.q('Head'), testaAria: null, punta: { L: this.p('Talon_1.L').sub(this.p('Foot.L')), R: this.p('Talon_1.R').sub(this.p('Foot.R')) } };
    this.imposta(1, 1, 1);
    this.riposo.testaAria = this.q('Head');
  }

  // ---- ossa nello spazio del corpo ----
  osso(n: string) { return this.rig.ossa.get(n); }
  qDi(o: THREE.Object3D): THREE.Quaternion { return o === this.rig.root || !o ? new THREE.Quaternion() : this.qDi(o.parent).multiply(o.quaternion); }
  pDi(o: THREE.Object3D): V3 { const p = V(); for (; o && o !== this.rig.root; o = o.parent) p.multiply(o.scale).applyQuaternion(o.quaternion).add(o.position); return p; }
  q(n: string) { return this.qDi(this.osso(n)); }
  p(n: string) { return this.pDi(this.osso(n)); }
  ruota(o: THREE.Object3D, r: THREE.Quaternion) { const g = this.qDi(o.parent); o.quaternion.premultiply(g).premultiply(r).premultiply(g.invert()); } // r nello spazio del corpo
  gira(n: string, asse: V3, a: number) { if (Math.abs(a) > .0005) this.ruota(this.osso(n), new THREE.Quaternion().setFromAxisAngle(asse, a)); }
  orienta(n: string, q: THREE.Quaternion) { const o = this.osso(n); o.quaternion.copy(this.qDi(o.parent).invert().multiply(q)); }
  punta(n: string, da: V3, a: V3, k = 1) { // porta la direzione `da` su `a`
    const r = new THREE.Quaternion().setFromUnitVectors(da.clone().normalize(), a.clone().normalize());
    this.ruota(this.osso(n), k < 1 ? new THREE.Quaternion().slerp(r, k) : r);
  }

  // Orienta un osso dell'ala: `dir` lungo l'osso, `penne` verso il bordo d'uscita. Il riferimento è l'ala aperta.
  static base(dir: V3, penne: V3) {
    const y = dir.clone().normalize(), z = penne.clone().addScaledVector(y, -penne.dot(y)).normalize();
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(y, z), y, z));
  }
  telaio(n: string, dir: V3, penne: V3, k = 1) {
    const o = this.osso(n), q = this.qDi(o.parent).invert().multiply(MotoWeeper.base(dir, penne)).multiply(this.telai.get(n));
    k < 1 ? o.quaternion.slerp(q, k) : o.quaternion.copy(q);
  }
  // Ala che regge il corpo, in quattro segmenti: la scapola scende lungo il fianco e segue il polso, il braccio va in avanti
  // fino al gomito, l'avambraccio scende al polso a terra, la mano sta ripiegata in alto e indietro.
  braccio(s: 'L' | 'R', lato: number, polso: V3, k = 1) {
    const o = this.osso('Humerus.' + s), cima = this.p('Scapula.' + s);
    this.punta('Scapula.' + s, this.p('Humerus.' + s).sub(cima), V(lato * .42, -1, clamp((polso.z - .85) * .55, -.4, .4)), k);
    o.position.lerp(this.scapola[s], k);
    const spalla = this.p('Humerus.' + s), l1 = this.osso('Forearm.' + s).position.length(), l2 = this.osso('Carpus.' + s).position.length();
    const d = polso.clone().sub(spalla), D = clamp(d.length(), l2 - l1 + .05, (l1 + l2) * .995);
    d.normalize();
    const x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), avanti = V(lato * .12, .25, 1);
    avanti.addScaledVector(d, -avanti.dot(d)).normalize();
    const omero = d.clone().multiplyScalar(x).addScaledVector(avanti, Math.sqrt(Math.max(0, l1 * l1 - x * x)));
    const avambraccio = d.multiplyScalar(D).sub(omero).normalize(), penne = omero.clone().negate();
    penne.addScaledVector(avambraccio, -penne.dot(avambraccio)).normalize();
    // la mano punta sempre in alto e indietro, comunque sia inclinato l'avambraccio
    const verso = V(0, .74, -.67), piega = clamp(Math.atan2(verso.dot(penne), verso.dot(avambraccio)), 1.9, 2.85);
    const gira = (a: number, fuori: number) => [avambraccio.clone().multiplyScalar(Math.cos(a)).addScaledVector(penne, Math.sin(a)).add(V(lato * fuori, 0, 0)), penne.clone().multiplyScalar(Math.cos(a)).addScaledVector(avambraccio, -Math.sin(a))] as const;
    this.telaio('Humerus.' + s, omero, avambraccio, k);
    this.telaio('Forearm.' + s, avambraccio, penne, k);
    this.telaio('Carpus.' + s, ...gira(piega, .34), k);
    this.telaio('CarpalFold.' + s, ...gira(piega / 2, 0), k); // la nocca sta a metà della piega
  }
  ripiega() { // le ali chiuse sono quelle appoggiate
    const Y = (n: string) => UP.clone().applyQuaternion(this.q(n));
    const posa = (n: string) => { const o = this.osso(n); return this.pose.find(p => p.osso === o); }, due = (i: number) => String(i).padStart(2, '0');
    this.imposta(0, 1, 1);
    for (const { s } of this.piedi) {
      for (const [n, penna] of [['Humerus.', 'Secondary_01.'], ['Forearm.', 'Secondary_14.'], ['Carpus.', 'Secondary_14.'], ['CarpalFold.', 'Secondary_14.']])
        this.telai.set(n + s, MotoWeeper.base(Y(n + s), Y(penna + s)).invert().multiply(this.q(n + s)));
      // le penne si chiudono a ventaglio restando nel piano dell'ala: remiganti verso la mano, secondarie verso il gomito
      const mano = Y('Carpus.' + s), braccio = Y('Forearm.' + s), penne = Y('Secondary_14.' + s);
      const chiudi = (n: string, asse: V3, a: number) => { this.gira(n, asse.normalize(), a); posa(n).chiusa = this.osso(n).quaternion.clone(); };
      for (let i = 1; i <= 11; i++) chiudi(`Primary_${due(i)}.${s}`, V().crossVectors(mano, penne), -.72 * Y(`Primary_${due(i)}.${s}`).angleTo(mano));
      for (let i = 1; i <= 14; i++) chiudi(`Secondary_${due(i)}.${s}`, V().crossVectors(braccio, penne), i > 5 ? lerp(-.1, .8, (i - 6) / 8) : 1.4); // quelle accanto al gomito non devono superarlo
    }
    this.imposta(0, 0, 0);
    for (const { s, k, locale } of this.polsi) {
      this.braccio(s, k, locale);
      for (const n of ['Scapula.', 'Humerus.', 'Forearm.', 'Carpus.', 'CarpalFold.']) posa(n + s).chiusa = this.osso(n + s).quaternion.clone();
      posa('Humerus.' + s).pc = this.osso('Humerus.' + s).position.clone();
    }
  }

  // Posa di base: corpo fra terra e volo, ali fra chiuse e aperte. Il polso può essere più chiuso della spalla.
  imposta(corpo: number, ala: number, polso: number, sbilancio = 0) {
    for (const { osso, chiusa, aperta, pc, pa, gruppo, k } of this.pose) {
      const lato = sbilancio * k, t = gruppo === 'corpo' ? corpo : clamp(gruppo === 'braccio' ? ala : gruppo === 'avambraccio' ? (ala + polso) / 2 - lato : polso - lato);
      osso.quaternion.slerpQuaternions(chiusa, aperta, t);
      osso.position.lerpVectors(pc, pa, t);
      osso.scale.setScalar(1);                 // la lingua si allunga scalando l'osso
    }
  }

  // Colpo d'ala immediato, per staccarsi da terra.
  slancio() { this.battito = 0; this.forza = 1; }

  muovi(dt: number, s: ComandiWeeper) {
    dt = Math.min(dt, .05);
    this.tempo += dt;
    const { rig } = this, v = Math.hypot(s.vel.x, s.vel.z), fermo = dt <= 0;
    this.stato(dt, s, v);
    this.disponi(s);
    const batti = this.battuta(dt, s, v);
    this.imposta(smooth(0, 1, this.aria), this.apertura - .12 * batti.piega, this.apertura - .62 * batti.piega, clamp(this.rollio, -1, 1) * .22);
    const testa = this.p('Head');               // dove starebbe la testa se il corpo non si muovesse
    this.bacino(dt, s, v, batti);
    this.ali(batti, s);
    for (const b of this.polsi) this.polso(b, dt, s, v);
    this.coda(batti);
    for (const p of this.piedi) this.zampa(p, dt, s, v);
    this.collo(testa, s, v, batti, dt);
    if (s.affondo) this.lingua(s.affondo);
    if (!fermo) { this.velPrima.copy(s.vel); this.velY = s.vel.y; }
    rig.root.updateMatrixWorld(true);
  }

  // ---- stato generale ----
  stato(dt: number, s: ComandiWeeper, v: number) {
    const { terra } = s;
    if (this.yawPrima === null) { this.yawPrima = s.yaw; this.velPrima.copy(s.vel); this.aria = terra ? 0 : 1; this.apertura = this.aria; }
    if (terra) { this.tempoTerra += dt; this.tempoAria = 0; } else { this.tempoAria += dt; this.tempoTerra = 0; }
    if (terra && !this.eraATerra) this.tocca();
    if (!terra && this.eraATerra) for (const p of this.piedi) p.locale.copy(this.versoCorpo(p.terra));
    this.eraATerra = terra;
    this.aria = damp(this.aria, terra ? 0 : 1, terra ? 9 : 11, dt);
    const giro = dt > 0 ? clamp(angDiff(this.yawPrima, s.yaw) / dt, -9, 9) : 0;
    this.giro = damp(this.giro, giro, 8, dt);
    this.yawPrima = s.yaw;
    this.corsa = damp(this.corsa, terra ? smooth(4, 8.5, v) : 0, 6, dt);
    this.ampio = damp(this.ampio, terra ? smooth(.15, 1.8, v) : 0, 9, dt);

    const quota = terra ? 0 : World.ray(s.pos.clone().setY(s.pos.y + .4), V(0, -1, 0), 6)?.dist ?? 6;
    this.frena = damp(this.frena, !terra && !s.picchia && s.vel.y < -.4 && this.tempoAria > .3 ? 1 - smooth(1.6, 5, quota) : 0, 7, dt);

    // il corpo resta indietro quando accelera e molleggia quando frena
    const acc = dt > 0 ? s.vel.clone().sub(this.velPrima).divideScalar(dt).setY(0).dot(V(Math.sin(s.yaw), 0, Math.cos(s.yaw))) : 0;
    this.piegaV += ((clamp(-acc * .006, -.22, .22) * (1 - this.aria) - this.piega) * 120 - this.piegaV * 15) * dt;
    this.piega += this.piegaV * dt;
    this.mollaV += (-this.molla * 170 - this.mollaV * 15) * dt;
    this.molla = clamp(this.molla + this.mollaV * dt, -.34, .12);

    const lento = 1 - smooth(2, 13, v);
    const pitch = s.morto ? .5 : s.picchia ? Math.atan2(-s.vel.y, v) : this.aria * (.05 - .5 * lento - .16 * this.forza - .45 * this.frena + clamp(-s.vel.y * .012, -.12, .2));
    this.beccheggio = damp(this.beccheggio, pitch, s.picchia ? 11 : 5.5, dt);
    this.rollio = damp(this.rollio, terra ? 0 : clamp(-this.giro * .3, -.75, .75), 5, dt);
  }
  tocca() { // atterra: le ginocchia assorbono, i piedi cercano l'appoggio
    this.mollaV -= clamp(-this.velY / 14, .15, 1) * 3.6;
    for (const b of this.polsi) { b.da.copy(this.rig.punto('Carpus.' + b.s)); b.q = 0; b.durata = .24 + b.fase * .08; }
    for (const p of this.piedi) { p.da.copy(this.versoMondo(p.locale)); p.q = 0; p.durata = .11 + p.fase * .1; }
  }
  disponi({ pos, yaw, lanciato }: ComandiWeeper) {
    const { root } = this.rig, { FULCRO } = MotoWeeper;
    root.rotation.order = 'YXZ';
    if (lanciato) return;
    root.rotation.set(this.beccheggio, yaw, this.rollio);
    root.position.copy(pos).add(FULCRO).sub(FULCRO.clone().applyEuler(root.rotation));
    root.updateMatrixWorld(true);
  }
  versoCorpo(p: V3) { return this.rig.root.worldToLocal(p.clone()); }
  versoMondo(p: V3) { return this.rig.root.localToWorld(p.clone()); }

  // ---- ali ----
  battuta(dt: number, s: ComandiWeeper, v: number) {
    const { GIU } = MotoWeeper;
    const forza = s.terra || s.picchia ? 0 : Math.max(s.batte || 0, this.frena * .75);
    this.forza = damp(this.forza, forza, forza > this.forza ? 10 : 5, dt);
    const prima = this.battito;
    if (this.forza > .02) this.battito = (this.battito + dt * lerp(1.9, 2.9, clamp(this.forza))) % 1;
    this.scocca = this.battito < prima && this.forza > .35;
    // subito dopo l'atterraggio le ali restano aperte un attimo, poi si richiudono
    const posate = .5 * (1 - smooth(.04, .22, this.tempoTerra));
    const apertura = s.terra ? posate : s.picchia ? .42 : 1;
    this.apertura = damp(this.apertura, apertura, apertura > this.apertura ? 12 : 6.5, dt);
    this.alzo = damp(this.alzo, s.terra ? 0 : s.picchia ? .3 : .1 + .38 * this.frena, 7, dt);
    this.ventaglio = damp(this.ventaglio, s.terra ? 0 : clamp(this.frena + .5 * (1 - smooth(3, 12, v)) + .25 * this.forza + .1), 7, dt);
    // fase w: 0 ala in alto, .5 in basso; la discesa e la risalita hanno durate diverse
    const w = (f: number) => (f = (f % 1 + 1) % 1, f < GIU ? .5 * f / GIU : .5 + .5 * (f - GIU) / (1 - GIU));
    const onda = (ritardo: number) => Math.cos(TAU * w(this.battito - ritardo)), f = this.battito, su = f > GIU ? (f - GIU) / (1 - GIU) : 0;
    return { onda, spinta: Math.sin(TAU * w(f)), piega: Math.sin(Math.PI * su) ** 1.4 * this.forza };
  }
  ali({ onda, spinta }: ReturnType<MotoWeeper['battuta']>, s: ComandiWeeper) {
    const F = this.forza, A = .74 * F, base = this.alzo + .14 * F, aperta = smooth(.1, .8, this.apertura);
    const tremito = s.richiamo !== undefined ? .05 * Math.sin(this.tempo * 34) * Math.sin(Math.PI * s.richiamo) : 0;
    const spalla = onda(0), gomito = onda(.045) - spalla, polso = onda(.1) - onda(.045);
    const aliante = this.aria * (1 - clamp(F)) * Math.sin(this.tempo * 1.7) * .025; // piccole correzioni planando
    for (const { s: l, k } of this.piedi) {
      this.gira('Scapula.' + l, ASSE_Z, k * .16 * A * spalla);               // la spalla accompagna il colpo
      this.gira('Humerus.' + l, ASSE_X, .3 * F * spinta);                    // giù col bordo d'attacco basso, su alzato
      this.gira('Humerus.' + l, UP, k * (.26 * F * spalla + .1 * this.frena)); // indietro in alto, avanti in basso
      this.gira('Humerus.' + l, ASSE_Z, k * (base + .84 * A * spalla + tremito + aliante * k));
      this.gira('Forearm.' + l, ASSE_Z, k * A * 1.1 * gomito);
      this.gira('Carpus.' + l, ASSE_Z, k * (A * 1.3 * polso + .07 * aperta * this.aria));
      const g = this.q('Carpus.' + l), gi = g.clone().invert(), r = new THREE.Quaternion();
      for (let i = 1; i <= 11; i++) { // le remiganti si flettono sotto carico, di più verso la punta
        const o = this.osso(`Primary_${String(i).padStart(2, '0')}.${l}`);
        r.setFromAxisAngle(ASSE_Z, k * (1 - i / 15) * (.2 * F * spinta + .06 * aperta * this.aria));
        o.quaternion.premultiply(g).premultiply(r).premultiply(gi);
      }
    }
  }
  coda({ spinta }: ReturnType<MotoWeeper['battuta']>) {
    const passo = Math.cos(TAU * this.passo) * this.ampio;
    this.gira('Tail', ASSE_X, -.42 * this.frena + .09 * this.forza * spinta - .5 * this.piega + .03 * Math.sin(this.tempo * 1.3) + this.molla * .8);
    this.gira('Tail', UP, clamp(this.giro * .07, -.35, .35) + .07 * passo);
    this.gira('Tail', ASSE_Z, -this.rollio * .4);
    for (const { s: l, k } of this.piedi) for (let i = 1; i <= 5; i++) this.gira(`Fan_0${i}.${l}`, UP, -k * i * .1 * this.ventaglio);
  }

  // ---- corpo ----
  bacino(dt: number, s: ComandiWeeper, v: number, { onda }: ReturnType<MotoWeeper['battuta']>) {
    const { corsa, ampio, passo } = this, D = this.appoggio(v), bacino = this.osso('Pelvis'), a = 1 - this.aria;
    const lato = Math.cos(TAU * (passo - D / 2)) * ampio, meta = Math.cos(2 * TAU * (passo - D / 2)) * ampio; // 1 a metà dell'appoggio
    const k = s.affondo?.k ?? 0, carica = campana(0, .3, .33, .45, k), lancio = campana(.33, .46, .62, .96, k);
    // camminando il corpo passa alto sulla zampa tesa, correndo ci affonda sopra
    bacino.position.y += a * (lerp(.028, -.05, corsa) * meta + .05 * ampio - .06 * corsa + this.molla - .05 * carica + .008 * Math.sin(this.tempo * 2.1)) - this.aria * .1 * this.forza * onda(.12);
    bacino.position.x += a * lerp(.055, .02, corsa) * lato;
    bacino.position.z += a * (-.1 * carica + .16 * lancio);
    const imbardata = -.09 * Math.cos(TAU * passo) * ampio, inclina = a * (.05 * ampio + .13 * corsa + this.piega - .1 * carica + .2 * lancio) - (s.richiamo !== undefined ? .16 * Math.sin(Math.PI * s.richiamo) : 0) - (s.colpo ? .2 * campana(0, .3, .6, 1, s.colpo.k) : 0);
    this.gira('Pelvis', ASSE_X, inclina);
    this.gira('Pelvis', UP, imbardata);
    this.gira('Pelvis', ASSE_Z, .06 * lato);
    this.gira('Chest', ASSE_Z, -.045 * lato); // le spalle compensano il bacino
    this.gira('Chest', UP, -imbardata * .8);
    // se un piede piantato è lontano il corpo si abbassa quanto basta per arrivarci
    if (a < .5) return;
    const mezzo = Math.min(.55, D * this.falcata(v) / 2) * ampio, alta = this.lunga * .985;
    let cala = this.p('Thigh.L').y - .09 - Math.sqrt(alta * alta - mezzo * mezzo); // quanto serve al passo in corso
    for (const p of this.piedi) {
      if (p.q >= 0) continue;
      const anca = this.p('Thigh.' + p.s), f = this.versoCorpo(p.terra), r = Math.hypot(anca.x - f.x, anca.z - f.z), libero = .3 * smooth(.6, 1, ((this.passo + p.fase) % 1) / D) * ampio; // il tallone alzato aggiunge portata
      cala = Math.max(cala, anca.y - f.y - libero - Math.sqrt(Math.max(.02, alta * alta - r * r)));
    }
    this.calata = damp(this.calata, clamp(cala, 0, .3), 25, dt);
    bacino.position.y -= this.calata;
  }
  get lunga() { return this.osso('Tarsus.L').position.length() + this.osso('Foot.L').position.length(); }

  // ---- passo ----
  falcata(v: number) { return Math.min(2.3, .5 + .29 * v); }
  frequenza(v: number) { return v / this.falcata(v); }
  appoggio(v: number) { return lerp(.66, .44, smooth(2, 8.5, v)); }
  zampa(p: PiedeWeeper, dt: number, s: ComandiWeeper, v: number) {
    if (p === this.piedi[0] && s.terra && v > .25) this.passo = (this.passo + dt * this.frequenza(v)) % 1;
    const dir = s.terra ? this.piedeATerra(p, dt, s, v) : this.piedeInVolo(p, dt, s);
    if (s.colpo && (s.colpo.piede || p.s) === p.s) this.artiglia(p, s, s.colpo.k);
    this.piega2(p, dir);
  }
  // La zampa si carica contro il corpo, scatta in avanti ad artigli aperti e si chiude tirando a sé.
  artiglia(p: PiedeWeeper, s: ComandiWeeper, k: number) {
    const anca = this.p('Thigh.' + p.s), tira = smooth(.45, .75, k), via = campana(0, .14, .78, 1, k);
    const m = V(p.k * .04, -.42, .12).lerp(V(p.k * -.04, -.2, .8), smooth(.2, .38, k)).lerp(V(p.k * -.06, -.6, .3), tira).add(anca);
    p.locale.lerp(m, via);
    p.becca = lerp(p.becca, lerp(-.75, .7, tira), via);
    p.stretta = lerp(p.stretta, tira, via);
    if (!s.terra) return;
    p.q = -1; // riparte da dove si riappoggia
    p.terra.copy(this.versoMondo(V(p.k * .36, 0, -.03))).setY(s.pos.y + .09);
    p.yaw = s.yaw;
  }
  piedeATerra(p: PiedeWeeper, dt: number, s: ComandiWeeper, v: number) {
    const D = this.appoggio(v), cammina = v > .25, f = (this.passo + p.fase) % 1, T = 1 / Math.max(.2, this.frequenza(v)), altro = this.piedi[p.k > 0 ? 1 : 0];
    const cos = Math.cos(s.yaw), sin = Math.sin(s.yaw), x = p.k * lerp(.36, .17, this.ampio), z = lerp(-.03, -.16, smooth(2, 5, v));
    const casa = V(s.pos.x + x * cos + z * sin, s.pos.y + .09, s.pos.z - x * sin + z * cos); // sotto l'anca
    if (p.terra.distanceToSquared(casa) > 6 && p.q < 0) { p.terra.copy(casa); p.yaw = s.yaw; }
    const parte = (durata: number) => { p.q = 0; p.durata = durata; p.da.copy(p.terra); };
    if (p.q < 0) {
      if (cammina ? f >= D : altro.q < 0 && (p.terra.distanceTo(casa) > .17 || Math.abs(angDiff(p.yaw, s.yaw)) > .5)) parte(cammina ? (1 - D) * T : .26);
    }
    let becca = 0, stretta = 0;
    const m = p.terra.clone();
    if (p.q >= 0) {
      p.q = Math.min(1, cammina && f >= D ? Math.max(p.q, (f - D) / (1 - D)) : p.q + dt / p.durata);
      const q = p.q, meta = casa.clone().addScaledVector(s.vel.clone().setY(0), cammina ? (1 - q) * p.durata + D * T * .5 : 0);
      const avanti = smooth(.02, .9, q) + .05 * campana(.7, .9, .9, 1, q); // supera appena il punto e torna indietro
      m.lerpVectors(p.da, meta, avanti);
      const passo = p.da.distanceTo(meta);
      m.y = lerp(p.da.y, meta.y, smooth(0, .8, q)) + Math.sin(Math.PI * q ** .62) * clamp(.1 + passo * .12, .1, .36);
      becca = .85 * (1 - smooth(0, .16, q)) + 1.15 * campana(.02, .2, .3, .72, q) - .3 * campana(.6, .84, .88, 1, q);
      becca *= clamp(passo / .8, .25, 1);
      stretta = campana(.05, .3, .45, .8, q);
      if (q >= 1) { p.q = -1; p.terra.copy(meta); p.yaw = s.yaw; becca = 0; }
    } else if (cammina) becca = .85 * smooth(.62, 1, f / D); // il tallone si alza, le dita restano giù
    p.becca = damp(p.becca, becca, 40, dt);
    p.stretta = damp(p.stretta, stretta, 25, dt);
    const l = this.versoCorpo(m), b = Math.max(0, p.becca) * (p.q < 0 ? 1 : 1 - smooth(.25, .8, p.q));
    const giro = p.q < 0 ? angDiff(s.yaw, p.yaw) : 0, punta = this.riposo.punta[p.s].clone().applyAxisAngle(UP, giro + p.k * .12);
    l.add(punta).sub(punta.applyAxisAngle(ASSE_X.clone().applyAxisAngle(UP, giro + p.k * .12), b)); // ruota sull'ultima falange, che resta a terra
    p.locale.copy(l);
    return giro;
  }
  piedeInVolo(p: PiedeWeeper, dt: number, s: ComandiWeeper) {
    const anca = this.p('Thigh.' + p.s), { frena } = this, spinta = s.picchia ? 0 : 1 - smooth(.08, .26, this.tempoAria);
    const m = V(-p.k * .06, -.16, -.6).lerp(V(p.k * .02, -.52, .42), frena).lerp(V(0, -.74, -.24), spinta);
    if (s.tesi) m.set(p.k * -.04, -.34, .74); else if (s.stringe) m.set(p.k * -.12, -.78, .06);
    m.add(anca);
    m.y += .02 * Math.sin(this.tempo * 3 + p.fase * 5);
    p.locale.lerp(m, 1 - Math.exp(-(spinta > .3 ? 26 : 8) * dt));
    p.becca = damp(p.becca, s.tesi ? -.6 : s.stringe ? .5 : lerp(2.1, -.35, frena) * (1 - .4 * spinta), 8, dt);
    p.stretta = damp(p.stretta, s.tesi ? 0 : s.stringe ? 1 : .8 * (1 - frena), s.stringe ? 20 : 8, dt);
    p.q = -1;
    return 0;
  }
  piega2(p: PiedeWeeper, yaw: number) { // due segmenti: la caviglia degli uccelli piega all'indietro
    const anca = this.p('Thigh.' + p.s), l1 = this.osso('Tarsus.' + p.s).position.length(), l2 = this.osso('Foot.' + p.s).position.length();
    const d = p.locale.clone().sub(anca), D = clamp(d.length(), .16, (l1 + l2) * .995);
    d.normalize();
    const x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), y = Math.sqrt(Math.max(0, l1 * l1 - x * x)), dietro = V().crossVectors(ASSE_X, d).normalize();
    const caviglia = d.clone().multiplyScalar(x).addScaledVector(dietro, y);
    this.punta('Thigh.' + p.s, this.p('Tarsus.' + p.s).sub(anca), caviglia);
    const a = this.p('Tarsus.' + p.s), piede = anca.clone().addScaledVector(d, D);
    this.punta('Tarsus.' + p.s, this.p('Foot.' + p.s).sub(a), piede.sub(a));
    const giro = new THREE.Quaternion().setFromAxisAngle(UP, yaw + p.k * .12), asse = ASSE_X.clone().applyQuaternion(giro);
    this.orienta('Foot.' + p.s, new THREE.Quaternion().setFromAxisAngle(asse, p.becca).multiply(giro).multiply(this.riposo.piede));
    const appoggiate = p.q < 0 && this.eraATerra ? -Math.max(0, p.becca) : 0;
    for (let i = 0; i < 4; i++) {
      const verso = i === 3 ? -1 : 1, n = `Digit_${i}.${p.s}`;
      this.gira(n, asse, verso * .75 * p.stretta);
      if (i === 0 || i === 2) this.gira(n, UP, (i ? -1 : 1) * p.k * .3 * p.stretta); // le dita si chiudono a mazzo
      this.gira(`Talon_${i}.${p.s}`, asse, verso * .6 * p.stretta + (i < 3 ? appoggiate : 0));
    }
  }

  // Polso: come il piede, resta fermo nel mondo finché regge e poi scavalca in avanti piegando il gomito.
  polso(b: PolsoWeeper, dt: number, s: ComandiWeeper, v: number) {
    const regge = s.terra;
    this.carico = damp(this.carico, regge ? 1 : 0, regge ? 7 : 14, dt);
    if (!regge) { b.q = -1; b.terra.copy(this.rig.punto('Carpus.' + b.s)); return; }
    const D = this.appoggio(v), cammina = v > .25, f = (this.passo + b.fase) % 1, T = 1 / Math.max(.2, this.frequenza(v)), altro = this.polsi[b.k > 0 ? 1 : 0];
    const cos = Math.cos(s.yaw), sin = Math.sin(s.yaw), x = b.k * lerp(.7, .56, this.ampio), z = lerp(.85, .92, smooth(2, 7, v));
    const casa = V(s.pos.x + x * cos + z * sin, s.pos.y + MotoWeeper.PUGNO, s.pos.z - x * sin + z * cos), lontano = b.terra.distanceTo(casa);
    if (lontano > 2.4 && b.q < 0) b.terra.copy(casa);
    if (b.q < 0 && (cammina ? f >= D || lontano > 1.3 : altro.q < 0 && lontano > .22)) { b.q = 0; b.durata = cammina ? (1 - D) * T : .3; b.da.copy(b.terra); }
    const m = b.terra.clone();
    if (b.q >= 0) {
      b.q = Math.min(1, cammina && f >= D ? Math.max(b.q, (f - D) / (1 - D)) : b.q + dt / b.durata);
      const meta = casa.addScaledVector(s.vel.clone().setY(0), cammina ? (1 - b.q) * b.durata + D * T * .5 : 0);
      m.lerpVectors(b.da, meta, smooth(0, .94, b.q));
      m.y += Math.sin(Math.PI * b.q ** .8) * clamp(.1 + b.da.distanceTo(meta) * .13, .1, .34);
      if (b.q >= 1) { b.q = -1; b.terra.copy(meta); m.copy(meta); }
    }
    b.locale.copy(this.versoCorpo(m));
    this.braccio(b.s, b.k, b.locale, smooth(0, .95, this.carico));
  }

  // ---- testa ----
  guarda(dt: number, s: ComandiWeeper, v: number) { // scatti brevi e poi ferma, come fanno gli uccelli
    const { mira: M, occhi: O } = this, meta = s.affondo?.meta || s.sguardo;
    this.attesa -= dt;
    if (meta) {
      // per la lingua l'angolo si misura dalla base del collo: la testa si sposta mentre gira
      const d = (s.affondo?.verso || meta).clone().sub(this.rig.punto(s.affondo ? 'Neck_01' : 'Head')), yaw = clamp(angDiff(s.yaw, Math.atan2(d.x, d.z)), -1.25, 1.25) * (s.affondo ? smooth(.1, .6, Math.hypot(d.x, d.z)) : 1), pitch = clamp(-Math.atan2(d.y, Math.hypot(d.x, d.z)), -.8, .9);
      if (s.affondo || Math.abs(yaw - M.yaw) > .16 || Math.abs(pitch - M.pitch) > .14) { M.yaw = yaw; M.pitch = pitch; }
      if (this.attesa <= 0) { this.attesa = rand(.9, 2.6); M.tilt = s.affondo || v > 3 ? 0 : pick([0, 0, .24, -.24]); }
    } else if (this.attesa <= 0) {
      const quieto = 1 - smooth(1, 5, v);
      this.attesa = rand(.45, 1.9);
      M.yaw = rand(-.95, .95) * lerp(.15, 1, quieto);
      M.pitch = rand(-.2, .28) * quieto;
      M.tilt = pick([0, 0, 0, .28, -.28]) * quieto;
    }
    const l = s.affondo ? 26 : 19;
    O.yaw = damp(O.yaw, M.yaw, l, dt);
    O.pitch = damp(O.pitch, M.pitch, l, dt);
    O.tilt = damp(O.tilt, M.tilt, 13, dt);
  }
  dondolo(v: number) { // -1..1: scatto in avanti dal contatto del piede, poi ferma nel mondo mentre il corpo avanza
    const u = 2 * this.passo % 1, SCATTO = .42;
    return u < SCATTO ? 2 * smooth(0, SCATTO, u) - 1 : 1 - 2 * (u - SCATTO) / (1 - SCATTO);
  }
  collo(base: V3, s: ComandiWeeper, v: number, { onda }: ReturnType<MotoWeeper['battuta']>, dt: number) {
    this.guarda(dt, s, v);
    const { corsa, ampio, occhi: O } = this, a = 1 - this.aria, m = base.clone(), k = s.affondo?.k ?? 0;
    const carica = campana(0, .3, .33, .45, k), lancio = campana(.33, .46, .62, .96, k), voce = s.richiamo === undefined ? 0 : campana(0, .25, .75, 1, s.richiamo);
    const marcia = s.vel.clone().setY(0).applyAxisAngle(UP, -s.yaw).normalize();
    m.addScaledVector(marcia, a * ampio * (Math.min(.2, .145 * this.falcata(v)) * (1 - .7 * corsa) * this.dondolo(v) + .03 * (1 - corsa)));
    m.y += a * (-.12 * corsa + .45 * this.molla) + .2 * voce + .012 * Math.sin(this.tempo * 1.9);
    m.z += a * .16 * corsa - .12 * voce;
    m.x += O.yaw * .07;
    if (s.affondo) {
      const perno = this.p('Neck_01'), piega = campana(0, .3, .8, 1, k); // il collo porta la testa dalla parte del bersaglio
      m.sub(perno).applyAxisAngle(UP, O.yaw * .75 * piega).add(perno);
      this.gira('Neck_01', UP, O.yaw * .25 * piega);
      const d = this.versoCorpo(s.affondo.meta).sub(m).normalize();
      m.addScaledVector(d, -.34 * carica + .5 * lancio);
      m.y += .1 * carica;
    }
    this.gira('Neck_02', UP, O.yaw * .25);
    for (let giro = 0; giro < 4; giro++) for (const n of ['Neck_03', 'Neck_02', 'Neck_01']) {
      const p = this.p(n);
      this.punta(n, this.p('Head').sub(p), m.clone().sub(p), n === 'Neck_03' ? .55 : .8);
    }
    // la testa resta in piano qualunque cosa faccia il corpo
    const Q = () => new THREE.Quaternion(), dritta = Q().setFromEuler(new THREE.Euler(this.beccheggio, 0, this.rollio, 'YXZ')).invert();
    const q = Q().slerp(dritta, s.lanciato || s.morto ? 0 : s.picchia ? .3 : .9);
    q.multiply(Q().setFromEuler(new THREE.Euler(O.pitch - .34 * campana(.82, .91, .93, 1, k) - .75 * voce + (voce && .05 * Math.sin(this.tempo * 26)), O.yaw, O.tilt, 'YXZ')));
    this.orienta('Head', q.multiply(Q().slerpQuaternions(this.riposo.testa, this.riposo.testaAria, smooth(0, 1, this.aria))));
    // per usare la lingua punta il muso: nuca, bocca e bersaglio su una linea sola, così la lingua esce dritta
    if (s.affondo) {
      const nuca = this.p('Head');
      this.punta('Head', this.p('Tongue_C_1').sub(nuca), this.versoCorpo(s.affondo.meta).sub(nuca), campana(0, .32, .8, 1, k));
    }
    for (const { s: l, k: lato } of this.piedi) this.gira('Ear.' + l, ASSE_Z, lato * (.25 * voce - .3 * (carica + lancio) + .08 * Math.sin(this.tempo * 2.7 + lato)));
  }
  /* Le lingue sono tre. Escono insieme, dritte sulla linea del muso già puntato da `collo`, fino al bersaglio (k .35-.46);
     da .6 la bocca le risucchia come spaghetti: perdono tensione e pendono, oscillano verso il collo accorciandosi sempre più in fretta
     con la coda in ritardo, l'ultimo pezzo scatta in fuori e sparisce; poi la testa si rialza (`collo`). */
  lingua({ k, meta }: { k: number; meta: V3 }) {
    if (k < .35) return;
    const da = this.p('Tongue_C_1'), v = this.versoCorpo(meta).sub(da), dir = v.clone().normalize(), testa = this.osso('Head');
    const destra = V(1, 0, 0).applyQuaternion(this.q('Head')), giu = V(0, -1, 0), cade = Math.acos(clamp(dir.dot(giu), -1, 1));
    const perno = V().crossVectors(dir, giu).addScaledVector(destra, .15); perno.addScaledVector(dir, -perno.dot(dir)).normalize(); // attorno a cui ricadono
    const n = OSSA_LINGUA.length, tratto = this.p('Tongue_C_2').distanceTo(da), corta = tratto * n, tesa = v.length() * .95;
    const r = clamp((k - .6) / .4), suolo = this.aria > .5 ? -99 : Math.min(.05, da.y + v.y);
    LINGUE.forEach(({ s, lato, ritardo, fase }) => {
      const nomi = OSSA_LINGUA.map(i => `Tongue_${s}_${i}`), base = this.p(nomi[0]), q = this.q(nomi[0]), prima = UP.clone().applyQuaternion(q), riposo = prima.clone();
      const t = Math.max(0, r - ritardo), lungo = k < .6 ? lerp(corta, tesa, smooth(.35, .46, k)) : Math.max(corta, tesa * (1 - Math.pow(Math.min(1, t / .78), 1.7)));
      const grosso = lerp(1, Math.min(1.5, 1.1 * Math.sqrt(tesa / lungo)), smooth(0, .3, lungo - corta)), fine = smooth(.84, .94, r), libera = smooth(0, .3, t);
      const C = [base], passi = 4, passo = lungo / n / passi, x = base.clone(), d = V(), fianco = V();
      for (let i = 1; i <= n * passi; i++) {
        const u = (i - .5) / n / passi, segue = t - .2 * u; // la coda fa le stesse cose un po' dopo
        const pende = (cade + .42) * smooth(0, .58, segue) + .1 * u * libera * Math.sin(TAU * 1.9 * segue + fase), scatto = 2.1 * u * smooth(.56, .74, t);
        const apre = lato * (libera * (.5 + u) + 3 * u * smooth(.5, .72, t)) + .07 * u * libera * Math.sin(TAU * 1.5 * segue + fase * 1.7);
        d.copy(dir).applyAxisAngle(perno, pende - scatto); fianco.copy(perno).multiplyScalar(Math.sin(apre));
        x.addScaledVector(d, passo * Math.cos(apre)).addScaledVector(fianco, passo);
        if (x.y < suolo) x.y = suolo;
        if (i % passi === 0) C.push(x.clone().lerp(base.clone().addScaledVector(riposo, tratto * i / passi), fine));
      }
      nomi.forEach((nome, i) => { // ogni osso parte dall'orientamento del precedente: così la lingua si ripiega senza avvitarsi
        const o = this.osso(nome), d = C[i + 1].clone().sub(C[i]), lunga = d.length();
        d.normalize();
        q.premultiply(new THREE.Quaternion().setFromUnitVectors(prima, d)); prima.copy(d);
        this.orienta(nome, q);
        o.position.copy(testa.worldToLocal(this.rig.root.localToWorld(C[i].clone())));
        o.scale.set(grosso, lunga / tratto, grosso);
      });
    });
  }
}
