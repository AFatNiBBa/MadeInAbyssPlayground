/* Il corpo dello Splitjaw come catena di vertebre, uguale per il personaggio e per il nemico.
   La testa sta sopra la posizione dell'animale (e.pos). Da lì il collo scende fino alla prima vertebra
   appoggiata (primo) e il resto del corpo la segue a terra, lungo la traccia lasciata al passaggio.
   Coordinate della catena: rispetto a e.pos, ruotate con l'animale e divise per SCALA. Traccia e contatti: nel mondo.
   Gli spostamenti sul terreno sono in terreno.ts, modello e materiali in corpo.ts. */

// ciò che la catena legge e muove: il personaggio o il nemico
interface Serpente extends CorpoMobile { yaw: number; st: string; t: number; durata: number }

const morbido = (x: number) => smooth(0, 1, x);

class Catena {
  static N = 75;
  static ULTIMA = Catena.N - 1;
  static PASSO = 18.5 / Catena.ULTIMA;        // distanza fra due vertebre nel modello
  static SCALA = 1.1;                         // dal modello al gioco
  static DS = Catena.PASSO * Catena.SCALA;    // distanza fra due vertebre nel gioco
  static ALZATA = 1.46;                       // alzata massima
  static COLLO = Catena.ALZATA * 8;           // lunghezza del collo tutto alzato, nel modello
  static MENTO = 1.46;                        // dal centro della testa al mento
  // spessore del corpo, un valore ogni quattro vertebre
  static SPESSORE = [1.36, 1.38, 1.31, 1.17, 1.11, 1.09, 1.11, 1.12, 1.11, 1.08, 1.03, .99, .9, .81, .71, .6, .48, .34, .22, .11];
  static raggio(i: number) {
    const j = Math.min(18, i >> 2);
    return lerp(Catena.SPESSORE[j], Catena.SPESSORE[j + 1], i * .25 - j);
  }
  // gradino più alto che la testa raggiunge a collo tutto alzato
  static PORTATA = (() => {
    const { PASSO, SCALA, COLLO, raggio } = Catena, n = Math.ceil(COLLO / PASSO);
    let h = (raggio(n) + .04 - raggio(0)) * SCALA;
    for (let i = 0; i < n; i++) {
      const s = i * PASSO, a = morbido((COLLO - s) / 2.25) * morbido((s - .35) / 2);
      h += Catena.DS * a / Math.hypot(a, 1 - a);
    }
    return h;
  })();

  e: Serpente; rig: CorpoSplitjaw;
  // postura, decisa da chi guida l'animale
  alzata = 0; velAlzata = 0; alzataColpo = 0;
  bocca = -.13; ali = 0; fase = 0; rollio = 0; beccheggio = 0; deriva = 0;
  // morso: la bocca si spalanca, si chiude di scatto e torna socchiusa
  serra = 0; addentato = false; scatto = false; // tempo di chiusura rimasto; già chiusa in questo morso; mascelle a contatto in questo istante
  inVolo = false; decollo = 0;              // decollo: quota da cui si è staccato
  // frustata: lato, quanto la coda è staccata da terra (0..1) e avanzamento (0..1)
  lato = 1; piega = 0; corsa = 0; posata = false; scia: V3[] = [];
  puoFrustare = false;
  // appoggio
  testa = V();                              // dalla posizione dell'animale alla testa
  primo = 0;                                // prima vertebra appoggiata
  appoggio = 0;                             // superficie a contatto: più è grande, più corre
  sale = false;                             // il corpo sta superando un dislivello
  verso: V3 | null = null;                  // ultima direzione di marcia
  quotaTesta: number | null = null;         // quota a cui alzare la testa per il prossimo gradino
  gradino: number | null = null;            // quota su cui trasferire l'appoggio
  quotaFronte = 0; velFronte = 0;           // quota del primo appoggio, che sale con continuità
  fronte = 0;                               // la stessa, mai sotto il terreno
  collo = 0; colloMax = 0; inclinazione = 0;

  vertebre = Catena.punti(); traccia = Catena.punti(); contatti = Catena.punti();
  suolo = new Float32Array(Catena.N); profilo = new Float32Array(Catena.N); arco = new Float32Array(Catena.N);
  staccata = true;                          // non ancora a terra: la traccia va ricreata
  scarto = 1;                               // lato da cui aggirare il proprio corpo
  asse = V();
  static punti() { return Array.from({ length: Catena.N }, () => V()); }

  constructor(e: Serpente, rig: CorpoSplitjaw, alzata = 0) {
    this.e = e;
    this.rig = rig;
    this.alzata = alzata;
    this.posa(0, true);
  }

  // ---- postura e frustata ----
  get velocita() { return 3.2 + 13.8 * clamp(this.appoggio / 19); }
  alza(quanto: number, dt: number) { // molla smorzata verso l'alzata richiesta
    const w = this.e.st === 'feed' ? 19 : 13, d = this.alzata - clamp(quanto, 0, Catena.ALZATA);
    const spinta = (this.velAlzata + w * d) * dt, calo = Math.exp(-w * dt);
    this.velAlzata = (this.velAlzata - w * spinta) * calo;
    this.alzata = clamp(this.alzata + (d + spinta) * calo - d, 0, Catena.ALZATA);
  }
  muoviBocca(spalanca: boolean, dt: number, rapidita: number) {
    const prima = this.bocca;
    if (!spalanca) this.addentato = false;
    if (this.serra > 0) {
      this.serra -= dt;
      this.bocca = damp(this.bocca, -1, 24, dt);
    } else this.bocca = damp(this.bocca, spalanca && !this.addentato ? 1 : -.13, rapidita, dt);
    this.scatto = prima > -.6 && this.bocca <= -.6; // il danno del morso si dà qui
  }
  get spalancata() { return this.bocca > .85 && this.serra <= 0; }
  addenta() {
    if (this.serra > 0) return;
    this.serra = .2;
    this.addentato = true;
  }
  preparaFrustata() {
    this.lato *= -1;
    this.alzataColpo = this.alzata;
    this.velAlzata = 0;
    this.e.vel.x = this.e.vel.z = 0;
  }
  avanzaFrustata() {
    const { e } = this, u = this.corsa = clamp(1 - e.t / e.durata);
    this.piega = e.st === 'sweep' && e.ground ? smooth(0, .27, u) * (1 - smooth(.68, 1, u)) : 0;
  }
  // Passa a colpo i punti attraversati dalla coda, fino al primo muro.
  colpisci(colpo: (p: V3, r: number) => void) {
    const { e } = this, prima = this.scia, ora: V3[] = this.scia = [];
    if (e.st !== 'sweep' || !e.ground || this.piega <= .001) return;
    for (let i = this.primo + 3; i <= Catena.ULTIMA; i++) {
      const p = ora[i] = this.rig.punto(i);
      if (World.solid(p.x, p.y, p.z)) break;
      if (this.corsa < .29 || this.corsa > .62) continue;
      const da = prima[i] || p, n = Math.max(1, Math.ceil(da.distanceTo(p) / .48));
      for (let j = 1; j <= n; j++) colpo(da.clone().lerp(p, j / n), 1.32 - .62 * i / Catena.ULTIMA);
    }
  }

  // ---- traccia ----
  // Rimette le vertebre alla giusta distanza, con curve non troppo strette e senza che il corpo si attraversi.
  distendi(primo: number) {
    const { N, DS, SCALA, raggio } = Catena, T = this.traccia, n = N - primo, d = V();
    for (let giro = 0; giro < 6; giro++) {
      for (let i = 1; i < N; i++) {
        const a = T[i - 1], b = T[i];
        let yaw = Math.atan2(b.x - a.x, b.z - a.z);
        if (i > 1) {
          const c = T[i - 2], prima = Math.atan2(a.x - c.x, a.z - c.z);
          const limite = .15 / Math.max(.58, raggio(Math.min(Catena.ULTIMA, primo + i)));
          yaw = prima + clamp(angDiff(prima, yaw), -limite, limite);
        }
        b.set(a.x + DS * Math.sin(yaw), 0, a.z + DS * Math.cos(yaw));
      }
      let mosso = false;
      for (let i = 0; i < n; i++) for (let j = i + 4; j < n; j++) {
        const a = T[i], b = T[j], minima = (raggio(primo + i) + raggio(primo + j)) * SCALA * 1.05;
        if ((j - i) * DS < minima * 1.35 || Math.abs(a.x - b.x) > minima || Math.abs(a.z - b.z) > minima) continue;
        const l = a.distanceTo(b);
        if (l >= minima - .001 || giro === 5) continue;
        mosso = true;
        d.subVectors(b, a).normalize().multiplyScalar(Math.min(.14, (minima - l) * .68));
        for (let k = Math.max(i + 1, j - 4); k <= Math.min(n - 1, j + 4); k++) T[k].addScaledVector(d, 1 - Math.abs(j - k) * .2);
      }
      if (!mosso) return;
    }
  }
  // Dopo la frustata la coda resta dove è arrivata: da qui in poi la guida il terreno.
  posaCoda() {
    const { N, DS } = Catena, { primo, vertebre: C, traccia: T } = this, d = V();
    for (let j = 1; j < N; j++) {
      const i = primo + j;
      if (i < N) d.subVectors(C[i], C[i - 1]).setY(0).applyAxisAngle(UP, this.e.yaw).setLength(DS);
      T[j].copy(T[j - 1]).add(d);
    }
    this.distendi(primo);
    this.posata = true;
  }
  // Prima di ogni spostamento: spinge dal punto d'appoggio più basso e gira attorno al proprio corpo.
  guida(dt: number) {
    const { e } = this, v = V(e.vel.x, 0, e.vel.z), rapidita = v.length();
    if (this.staccata || !e.ground || this.piega > .01 || rapidita < .01) return;
    v.normalize();
    this.spingi(v, rapidita, dt);
    this.aggira(v, rapidita, dt);
  }
  libero(i: number, spostamento: V3) { // la vertebra i può spostarsi senza entrare in un blocco
    const c = this.contatti[i], r = Catena.raggio(i);
    return !World.box({ pos: c.clone().add(spostamento).setY(c.y + .08), hw: r * .83, h: r * 1.5 });
  }
  spingi(v: V3, rapidita: number, dt: number) {
    const { primo, contatti: C } = this;
    let motrice = -1, quota = Infinity;
    for (let i = primo; i < Catena.N; i++) {
      if (C[i].y >= quota - .25 || !Number.isFinite(C[i].y) || !this.libero(i, v.clone().multiplyScalar(Math.max(.18, rapidita * dt)))) continue;
      quota = C[i].y;
      motrice = i;
    }
    if (motrice <= primo + 1) return;
    const davanti = C[motrice - 1], lungo = isFinite(davanti.y) ? davanti.clone().sub(C[motrice]).normalize() : v;
    const avanti = lungo.clone().setY(0).normalize(), k = clamp((motrice - primo) / 15);
    // la trazione segue la curva del corpo e in salita perde velocità
    const spinta = v.clone().lerp(avanti, .43 * Math.max(0, v.dot(avanti)) * k).normalize();
    spinta.multiplyScalar(rapidita * (1 - .38 * Math.abs(lungo.y) * k));
    if (!this.libero(motrice, spinta.clone().multiplyScalar(dt))) return;
    this.e.vel.x = spinta.x;
    this.e.vel.z = spinta.z;
    const n = Math.min(Catena.ULTIMA, motrice - primo);
    for (let j = 1; j <= n; j++) this.traccia[j].addScaledVector(spinta, dt * j / n * .7);
  }
  aggira(v: V3, rapidita: number, dt: number) {
    const { DS, SCALA, raggio } = Catena, { primo, traccia: T } = this, n = V(v.z, 0, -v.x), d = V();
    let ferma = false;
    for (let j = 1; j < Catena.N - primo; j++) {
      d.subVectors(T[j], T[0]);
      const avanti = d.dot(v), fianco = d.dot(n), spazio = SCALA * (raggio(primo) + raggio(primo + j)) * 1.06;
      if (avanti <= 0 || avanti > spazio + Math.max(2, rapidita * .3) || Math.abs(fianco) >= spazio) continue;
      if (Math.abs(fianco) > .08 && j <= 3) this.scarto = Math.sign(fianco);
      const s = Math.abs(fianco) > .28 ? Math.sign(fianco) : this.scarto;
      if (j * DS >= spazio * 1.35 && Math.hypot(fianco, Math.max(0, avanti - rapidita * dt - .15)) < spazio) ferma = true;
      T[j].addScaledVector(n, s * Math.min(spazio - Math.abs(fianco), dt * 8 * Math.min(1, j * .22)));
    }
    if (ferma) this.e.vel.x = this.e.vel.z = 0;
  }

  // ---- posa ----
  posa(dt: number, daCapo = false) {
    this.rig.esprimi(this);
    if (this.inVolo) this.posaVolo(); else this.posaTerra(dt, daCapo);
    this.staccata = this.inVolo;
    this.testa = this.vertebre[0].clone().multiplyScalar(Catena.SCALA).applyAxisAngle(UP, this.e.yaw);
    this.orienta();
  }
  posaVolo() {
    const { N, PASSO, SCALA, raggio } = Catena, { vertebre: C, fase: t } = this, d = V();
    this.verso = this.quotaTesta = this.gradino = null;
    this.puoFrustare = false;
    C[0].set(0, 1.78, 0);
    for (let i = 1; i < N; i++) {
      const x = i / Catena.ULTIMA, k = morbido((i * .25 - .55) / 1.7);
      const a = k * (this.deriva * (.32 + x * .68) + this.rollio * x * .78 + .23 * x * Math.sin(5 * x - t * .82));
      const b = k * (this.beccheggio * (.56 + .27 * x) + .105 * Math.sin(6 * x - t) * x);
      C[i].copy(C[i - 1]).addScaledVector(d.set(Math.sin(a) * Math.cos(b), Math.sin(b), -Math.cos(a) * Math.cos(b)), PASSO);
      C[i].y = Math.max(C[i].y, raggio(i) - Math.max(0, this.e.pos.y - this.decollo) / SCALA); // non sfonda il punto di decollo
    }
  }
  posaTerra(dt: number, daCapo: boolean) {
    const { e, traccia: T } = this, h = e.pos;
    const richiesto = this.alzata < .0001 ? 0 : this.alzata * 8;
    daCapo ||= this.staccata || Math.hypot(h.x - T[0].x, h.z - T[0].z) > 3;
    if (daCapo || e.st !== 'sweep' || this.corsa < .3) this.posata = false;
    const primo = Math.ceil(richiesto / Catena.PASSO);
    if (daCapo) this.primo = primo;
    T[0].copy(h).setY(0);
    if (daCapo) for (let i = 1; i < Catena.N; i++) {
      const a = e.yaw + .52 * Math.sin(i * .073);
      T[i].copy(T[i - 1]).addScaledVector(V(-Math.sin(a), 0, -Math.cos(a)), Catena.DS);
    }
    this.distendi(this.primo);
    this.seguiTerreno(dt, daCapo, richiesto, primo);
    const colloMosso = this.scegliCollo(dt, daCapo, richiesto), sostegno = this.adagia();
    const base = this.inclina(dt, daCapo, colloMosso);
    this.ergi(base);
    this.puoFrustare = !this.sale && e.ground && this.primo >= 23 && Number.isFinite(this.contatti[this.primo].y) && sostegno > 1.5;
    if (this.piega > .0001) this.frusta(base);
  }
  // Quota del terreno sotto ogni vertebra della traccia, raccordata in rampe davanti ai gradini.
  seguiTerreno(dt: number, daCapo: boolean, richiesto: number, primo: number) {
    const { N, DS, SCALA, PORTATA } = Catena, { traccia: T, suolo: S, profilo: P, arco } = this, y = this.e.pos.y;
    for (let j = 0; j < N; j++) {
      const { x, z } = T[j], r = Catena.raggio(Math.min(Catena.ULTIMA, primo + j)) * SCALA;
      S[j] = Terreno.raggiungibile(x, z, y, r * .88) ?? -1e4;
      if (S[j] > y + .1 && World.solid(x, S[j] + .1, z)) S[j] = y;
      P[j] = S[j] < -100 ? y - PORTATA : S[j];
    }
    if (daCapo || Math.abs(this.quotaFronte - y) > PORTATA + .05) {
      this.quotaFronte = y;
      this.velFronte = 0;
      this.collo = richiesto;
    }
    // Il primo appoggio passa sul gradino solo al contatto, accelerando e frenando con gradualità.
    P[0] = Math.max(P[0], y, this.gradino ?? -Infinity);
    const meta = P[0], manca = meta - this.quotaFronte;
    this.velFronte += clamp(clamp(manca * 13, -13, 11.5) - this.velFronte, -dt * 68, dt * 68);
    this.quotaFronte += clamp(this.velFronte * dt, Math.min(0, manca), Math.max(0, manca));
    if (Math.abs(meta - this.quotaFronte) < .04) { this.quotaFronte = meta; this.velFronte = 0; }
    this.fronte = P[0] = Math.max(S[0], this.quotaFronte);
    for (let j = 1; j < N; j++) P[j] = Math.max(P[j], P[j - 1] - DS * 1.46);
    for (let j = N - 2; j >= 0; j--) P[j] = Math.max(P[j], P[j + 1] - DS * 1.46);
    for (let j = 1; j < N - 1; j++) P[j] = Math.max(S[j], (P[j - 1] + 2 * P[j] + P[j + 1]) * .25);
    for (let j = 1; j < N; j++) arco[j] = arco[j - 1] + Math.hypot(DS, P[j] - P[j - 1]);
  }
  /* Quanto collo si può alzare. Su un dislivello serve prima per arrivare al bordo; finché una parte del corpo
     è ancora sotto, quella parte ne trattiene un po', e l'alzata scelta torna man mano che il corpo sale. */
  scegliCollo(dt: number, daCapo: boolean, richiesto: number) {
    const { DS, SCALA, COLLO } = Catena, { e, suolo: S, profilo: P } = this, y = e.pos.y;
    const tratto = Math.max(2.4, richiesto * SCALA * .92);
    let carico = 0, salto = 0;
    for (let j = 0; j < Catena.N && j * DS < tratto; j++) {
      if (S[j] < -100) continue;
      const sotto = Math.max(0, P[0] - S[j]);
      carico = Math.max(carico, sotto * (1 - morbido(j * DS / tratto)));
      salto = Math.max(salto, sotto);
    }
    const bordo = Math.max(0, (this.quotaTesta ?? y) - y);
    const perSalire = bordo > 0 ? Math.min(COLLO, (bordo + 2.98 * morbido(bordo / 1.6)) / SCALA) : 0;
    const giaSalito = Math.max(0, this.quotaFronte - y) / SCALA; // su gradini vicini lo stesso tratto non conta due volte
    const max = this.colloMax = Math.min(COLLO, Math.max(0, richiesto - carico / SCALA, perSalire - giaSalito));
    if (daCapo) this.collo = max;
    else if (e.st === 'sweep') this.collo = Math.min(this.collo, richiesto);
    else {
      const morde = e.st === 'feed';
      this.collo += clamp(max - this.collo, -dt * (morde ? 40 : 12), dt * (morde ? 24 : bordo > .01 ? 10.8 : salto > .15 ? 5.8 : 12));
    }
    if (Math.abs(max - this.collo) < .003) this.collo = max;
    this.collo = clamp(this.collo, 0, COLLO);
    this.sale = bordo > .01 || carico > .05 || Math.abs(this.quotaFronte - y) > .15;
    return bordo > .01 || carico > .05;
  }
  // Stende sulla traccia le vertebre a terra e misura i contatti. Restituisce la lunghezza di corpo robusto in appoggio.
  adagia() {
    const { N, PASSO, DS, SCALA, raggio } = Catena, { e, traccia: T, arco, profilo: P, contatti } = this, h = e.pos;
    const primo = this.primo = Math.ceil(this.collo / PASSO), resto = primo - this.collo / PASSO;
    let sostegno = 0;
    this.appoggio = 0;
    for (let i = primo, k = 0; i < N; i++) {
      const s = (i - primo + resto) * DS, r = raggio(i), q = this.vertebre[i];
      while (k < N - 2 && arco[k + 1] < s) k++;
      const f = clamp((s - arco[k]) / (arco[k + 1] - arco[k])), y = lerp(P[k], P[k + 1], f);
      q.copy(T[k]).lerp(T[k + 1], f).sub(h).applyAxisAngle(UP, -e.yaw).multiplyScalar(1 / SCALA);
      q.y = (y - h.y) / SCALA + r + .04 + .36 * (1 - morbido(i / 12));
      contatti[i].set(0, Infinity, 0);
      if (Math.abs(y - this.suolo[k]) >= .24 || (this.piega && i > primo + 6)) continue;
      contatti[i].copy(q).multiplyScalar(SCALA).applyAxisAngle(UP, e.yaw).add(h).setY(y);
      this.appoggio += DS * r;
      if (r > .58) sostegno += DS;
    }
    return sostegno;
  }
  // Direzione orizzontale del corpo alla base del collo e inclinazione della salita.
  inclina(dt: number, daCapo: boolean, inSalita: boolean) {
    const { vertebre: C, primo } = this, a = C[primo], b = C[primo + 3];
    const salita = Math.atan2(Math.max(0, a.y - b.y), Math.max(.01, Math.hypot(a.x - b.x, a.z - b.z)));
    if (daCapo) this.inclinazione = 0;
    this.inclinazione += clamp((inSalita ? salita : 0) - this.inclinazione, -dt * 3.1, dt * 3.1);
    return a.clone().sub(C[primo + 4]).setY(0).normalize();
  }
  // Su una salita il collo prosegue la pendenza con un'unica curva, senza fare una seconda gobba.
  raccorda(d: V3, base: V3, s: number) {
    if (this.inclinazione <= .001) return;
    const L = this.collo, f = morbido((L - s) / Math.max(1.4, L * .6));
    const angolo = lerp(this.inclinazione, Math.PI * .5, morbido((L - s) / 2.25)) * morbido((s - .25) / 1.9);
    const meta = V(base.x * (1 - f), 0, lerp(base.z, 1, f)).normalize().multiplyScalar(Math.cos(angolo)).setY(Math.sin(angolo));
    d.lerp(meta, morbido(this.inclinazione / .98)).normalize();
  }
  // Alza il collo e lo piega finché il baricentro cade sulla parte appoggiata.
  ergi(base: V3) {
    const { PASSO } = Catena, { vertebre: C, primo, collo: L } = this, d = V();
    let x = 0, z = (this.e.st === 'reach' ? .17 : -.19) * morbido(L / 5);
    for (let giro = 0; giro < 5; giro++) {
      for (let i = primo - 1; i >= 0; i--) {
        const s = i * PASSO, a = morbido((L - s) / 2.25) * morbido((s - .35) / 2) * morbido(L / 4);
        const f = morbido((L - s) / Math.max(1.3, L * .64)); // verso la testa il collo guarda avanti
        d.set(base.x * (1 - f) * (1 - a) + x * a, a, lerp(base.z, 1, f) * (1 - a) + z * a).normalize();
        this.raccorda(d, base, s);
        C[i].copy(C[i + 1]).addScaledVector(d, PASSO);
      }
      const { manca, verso } = this.sbilanciamento();
      if (manca <= .01) return;
      const k = Math.min(.21, manca * .32);
      x += verso.x * k;
      z += verso.z * k;
    }
  }
  sbilanciamento() {
    const { N, raggio } = Catena, { vertebre: C } = this, baricentro = V(), d = V(), verso = V();
    let massa = 0, manca = 100;
    for (let i = 0; i < N; i++) {
      const m = raggio(i) ** 2 * (i < 9 ? 1.38 : 1); // la testa pesa di più
      baricentro.addScaledVector(C[i], m);
      massa += m;
    }
    baricentro.multiplyScalar(1 / massa).setY(0);
    for (let i = this.primo; i < N && raggio(i) > .68; i++) {
      const l = d.copy(C[i]).setY(0).sub(baricentro).length() - raggio(i) * .85;
      if (l < manca) { manca = l; verso.copy(d).normalize(); }
    }
    return { manca, verso };
  }
  // La coda si raccoglie di lato, la curva corre verso la punta e la fa scattare oltre il bersaglio.
  frusta(base: V3) {
    const { N, PASSO, raggio } = Catena, { vertebre: C, primo, piega, corsa, lato } = this, PI = Math.PI, d = V();
    const collo = C.slice(0, primo + 1).map(p => p.clone()), prima = C[primo].clone();
    let yaw = lato * PI;
    for (let i = primo + 1; i < N; i++) {
      const u = (i - primo) / (Catena.ULTIMA - primo), t = corsa - .109 * u;
      const carica = morbido(t / .22), scatto = morbido((t - .235) / .225);
      const punta = .94 * morbido((u - .72) / .28) * (1 - morbido((t - .27) / .1));
      const meta = lato * (PI - 1.74 * carica - 2.53 * scatto + punta + .23 * Math.sin(6.28 * u - 9 * t) + .65 * (1 - morbido(u / .22)));
      const su = (.13 * Math.cos(PI * u) + .16 * Math.sin(6.28 * u - 6 * t) * (1 - .72 * scatto) + .34 * morbido((u - .83) / .17)) * morbido(u / .3);
      d.subVectors(C[i], prima).normalize();
      prima.copy(C[i]);
      const aTerra = Math.atan2(d.x, d.z);
      yaw += angDiff(yaw, aTerra);
      const a = this.posata ? aTerra + angDiff(aTerra, meta) * piega : lerp(yaw, meta, piega);
      const y = lerp(d.y, Math.sin(su), piega), xz = Math.sqrt(Math.max(0, 1 - y * y));
      C[i].copy(C[i - 1]).addScaledVector(d.set(Math.sin(a) * xz, y, Math.cos(a) * xz), PASSO);
      C[i].y = Math.max(raggio(i), C[i].y);
    }
    if (!this.posata && corsa >= .62) this.posaCoda();
    // la base del collo si scosta dalla coda che passa
    const via = C[primo].clone().sub(C[primo + 3]).setY(0).normalize();
    for (let i = primo - 1; i >= 0; i--) {
      const t = (primo - i - .5) * PASSO, alto = Math.min(PI * .5, t / 1.72, (i + .5) * PASSO / 1.55);
      const f = morbido((t - 1.6) / Math.max(1, primo * PASSO - 3.5));
      const meta = V(via.x * (1 - f), 0, lerp(via.z, 1, f)).normalize().multiplyScalar(Math.cos(alto)).setY(Math.sin(alto));
      d.copy(collo[i]).sub(collo[i + 1]).normalize().lerp(meta, morbido(piega * 1.6)).normalize();
      this.raccorda(d, base, i * PASSO);
      C[i].copy(C[i + 1]).addScaledVector(d, PASSO);
    }
  }
  // Dalla catena alle ossa: ogni vertebra guarda lungo il corpo e a terra tiene il ventre in basso.
  orienta() {
    const { N } = Catena, { vertebre: C, asse } = this, d = V(), n = V(), m = new THREE.Matrix4();
    asse.set(1, 0, 0);
    this.rig.model.position.copy(C[0]);
    this.rig.ossa.forEach((osso, i) => {
      osso.position.subVectors(C[i], C[0]);
      d.subVectors(C[Math.min(N - 1, i + 2)], C[Math.max(0, i - 2)]).normalize();
      if (i < 5) d.lerp(n.set(0, 0, -1), 1 - morbido(i / 5)).normalize();
      asse.addScaledVector(d, -asse.dot(d)).normalize();
      const fianco = V().crossVectors(d, UP);
      if (!this.inVolo && i > this.primo + 1 && fianco.lengthSq() > .03) {
        fianco.normalize();
        const torsione = Math.atan2(d.dot(n.crossVectors(asse, fianco)), asse.dot(fianco));
        asse.applyAxisAngle(d, clamp(torsione, -.16, .16)).normalize();
      }
      n.crossVectors(asse, d).normalize();
      osso.quaternion.setFromRotationMatrix(m.makeBasis(asse, n, d.negate()));
      osso.rotateZ(this.rollio * .23 * this.ali * morbido(i / 16));
      osso.updateMatrixWorld(true);
    });
    this.rig.model.updateMatrixWorld(true);
  }
}
