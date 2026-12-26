/* Inceneritore: raggio dal palmo destro. this.sparo descrive il colpo in corso:
     partito       false durante la carica
     o, d, t       origine, direzione, tempo dalla partenza
     front         distanza raggiunta dal raggio; len lunghezza massima, limite oltre cui non si allarga
     blocchi, i    blocchi sul percorso [distanza, indice] e prossimo da distruggere
     tenuto, fine  con la ricarica istantanea il raggio dura finché si tiene il tasto; fine = istante del rilascio
     sfera         in sovraccarico il raggio diventa una sfera, vedi sfera.js */
const CARICA = .6, DURATA_RAGGIO = .95;
const RAGGIO_BOCCA = 1.25, APERTURA_RAGGIO = .085;

const fasciInceneritore = () => {
  const esterno = creaFascio(0x419eff, '.55', { lampo: 'vec3(.62,.91,1.)', alfa: '.39+.33*k' }) as FascioDorato;
  esterno.aura = auraDorata(esterno, false);
  return [esterno, creaFascio(0xffba24, '1.', { lampo: 'vec3(1.,.94,.53)' })];
};
const cenere = (p: V3) => {
  FX.puff(p, 5, 0x302d38, 4, 1.15);
  FX.puff(p, 3, 0x786960, 6, .68);
  FX.burst(p, 5, 0xffba39, 6, { size: .13, life: .45, grav: 5 });
};
// punto attorno al raggio: distanza lungo l'asse, angolo, distanza dall'asse
const attornoA = ({ o, d }: { o: V3; d: V3 }) => {
  const x = V().crossVectors(d, Math.abs(d.y) > .95 ? V(1, 0, 0) : UP).normalize(), y = V().crossVectors(d, x);
  return (t: number, a: number, r: number) => o.clone().addScaledVector(d, t).addScaledVector(x, Math.cos(a) * r).addScaledVector(y, Math.sin(a) * r);
};

Object.assign(Reg.prototype, {
  caricaInceneritore() {
    if (this.en < 50 || this.cd.f > 0) { Snd.play('nope'); return; }
    this.release();
    this.sparo = { t: 0, partito: false, sovraccarico: this.sovraccarico } as Sparo;
    this.en = 0;
    this.cd.f = 18 * this.m.cd;
    Snd.play('faroCharge');
  },
  passoInceneritore(dt) {
    const F = this.sparo;
    F.t += dt;
    this.beaming = true;
    if (F.sfera) F.sfera.passo(this, dt);
    else if (F.partito) this.passoRaggio(dt, F);
    else { // carica: la posizione del palmo sarà nota dopo la posa, vedi dalPalmo
      F.punto = this.aim(60).point.clone();
      F.d = F.punto.clone().sub(this.center()).normalize();
      this.turn(F.d);
      const k = clamp(F.t / CARICA);
      Cam.kick = -k * .55;
      G.shake(.1 + k * .22);
      G.dark = k;
      if (!this.ground && this.mode === 'norm') this.vel.y = Math.max(this.vel.y, -2);
    }
  },
  // chiamato da CorpoReg quando il palmo è in posizione
  dalPalmo(o) {
    const F = this.sparo;
    if (F.partito) { // il rinculo sposta Reg: la base del raggio resta sulla mano
      for (const [mesh, r] of [[this.beamA, .073], [this.beamB, .037]] as [MagliaShader, number][]) {
        mesh.position.copy(o);
        mesh.material.uniforms.r0.value = r;
      }
      return;
    }
    const k = clamp(F.t / CARICA);
    for (let i = 0; i < 4; i++) {
      const delta = randDir().multiplyScalar(rand(.45, 1.8));
      FX.glow.emit(o.clone().add(delta), delta.clone().multiplyScalar(-4.5), .22, .04 + k * .07, 0xffbb43);
    }
    FX.sprite(o, .18 + k * .52, 0xffae30, .05, 'glow');
    if (F.t < CARICA) return;
    F.partito = true;
    F.t = 0;
    F.o = o;
    F.d = F.punto.clone().sub(o).normalize();
    if (F.sovraccarico) F.sfera = new Sfera(this, o); else this.sparaRaggio(F);
  },
  sparaRaggio(F) {
    const { o, d } = F, limite = World.aperto ? 120 : 1e9, raggio = (t: number) => RAGGIO_BOCCA + Math.min(t, limite) * APERTURA_RAGGIO;
    const len = World.aperto ? Esplora.uscita(o, d) + 30 : 420;
    Object.assign(F, {
      limite, raggio, len, vel: Math.max(340, len / .32), front: 0, i: 0, colpiti: new Set(), tenuto: this.tieniFascio, fine: null,
      arcoT: 0, scintille: 0, anello: 0, nuvole: [], attesa: 0, indice: 0, // effetti
      blocchi: World.aperto ? Esplora.cono(o, d, raggio, len) : []
    });
    if (!World.aperto) World.blocks.forEach((b, i) => {
      if (!b.on) return;
      const v = b.p.clone().sub(o), t = v.dot(d);
      if (t > 0 && v.addScaledVector(d, -t).length() < raggio(t) + .9) F.blocchi.push([t, i]);
    });
    F.blocchi.sort((a, b) => a[0] - b[0]);
    F.schegge = Math.min(1, 80 / Math.max(1, F.blocchi.length)); // quota di blocchi che lascia detriti
    if (this.mode === 'hang' || this.mode === 'ride') this.mode = 'norm';
    if (!F.tenuto) { // rinculo
      this.vel.copy(d).multiplyScalar(-21);
      this.vel.y = Math.max(5, this.vel.y * .5);
      this.lunge = .26;
      G.stop(.1);
      G.slow(.4, .4);
    }
    this.inv = Math.max(this.inv, .5);
    Snd.play('faroFire');
    G.shake(F.tenuto ? .15 : .85);
    Cam.kick = F.tenuto ? 0 : .65;
    FX.sprite(o, 4, 0xffdc67, .21);
    FX.sprite(o, 7, 0x76ceff, .28, 'glow');
    FX.burst(o, 36, 0x93eaff, 22, { size: .19, life: .5, dir: d, grav: 6 });
    if (!World.aperto) this.solco(F);
  },
  passoRaggio(dt, F) {
    if (F.tenuto && !this.tieniFascio && F.fine == null) F.fine = F.t;
    const termine = !F.tenuto ? DURATA_RAGGIO : F.fine == null ? Infinity : F.fine + .15;
    if (F.t >= termine) {
      this.sparo = null;
      this.beamA.visible = this.beamB.visible = false;
      return;
    }
    const impulso = F.t < .05 ? F.t / .05 * 1.35 : 1 + .35 * (1 - clamp((F.t - .05) / .1));
    const k = impulso * (termine === Infinity ? 1 : 1 - smooth(F.fine ?? .55, termine, F.t));
    F.front = Math.min(F.len, F.front + F.vel * dt);
    for (const mesh of [this.beamA, this.beamB]) {
      mesh.visible = true;
      mesh.position.copy(F.o);
      mesh.quaternion.setFromUnitVectors(UP, F.d);
      const u = mesh.material.uniforms;
      u.len.value = F.front;
      u.kl.value = F.limite;
      u.r1.value = F.raggio(F.front) * k * (mesh === this.beamA ? 1 : .32) * (1 + .06 * Math.sin(F.t * 70));
    }
    const largo = this.beamA.material.uniforms.r1.value, bordo = (t: number) => .073 + (largo - .073) * Math.min(1, t / Math.min(F.limite, F.front));
    this.polvere(F, dt, bordo);
    this.lampi(F, dt);
    this.scava(F);
    if (F.tenuto) for (const e of F.colpiti) if (e.dead) F.colpiti.delete(e);
    if (F.t <= .5 || (F.tenuto && F.fine == null)) this.investi(F);
    if (F.front > 3 && k > .45 && F.t >= F.arcoT) {
      F.arcoT = F.t + rand(.045, .09);
      this.scariche(F, bordo);
    }
    G.dark = .33 * k;
  },
  scava(F) {
    let n = 0, fumi = 0;
    while (F.i < F.blocchi.length && F.blocchi[F.i][0] < F.front) {
      const b = World.remove(F.blocchi[F.i++][1], Math.random() < F.schegge);
      if (b?.p && fumi < 6 && (n === 0 || Math.random() < F.schegge * .3)) { cenere(b.p); fumi++; }
      n++;
    }
    if (n) Snd.play('break');
  },
  investi(F) {
    for (const e of [...G.enemies]) {
      if (e.dead || F.colpiti.has(e)) continue;
      const p = e.center(), v = p.clone().sub(F.o), t = v.dot(F.d);
      if (t <= -e.radius || t >= F.front + e.radius || v.addScaledVector(F.d, -t).length() >= F.raggio(Math.max(0, t)) + e.radius) continue;
      F.colpiti.add(e);
      this.deal(e, 150 * this.m.beam, { heavy: true, knock: 24, up: 9, dir: F.d, pierce: 1, burn: 3, color: 0xffdc66 });
      cenere(p);
    }
  },

  // ---- effetti ----
  polvere(F, dt, bordo) { // ogni banco disegna una breve scia di sbuffi lungo un'elica
    const punto = attornoA(F);
    F.attesa -= dt;
    if (F.attesa <= 0) {
      F.attesa += rand(.045, .085);
      const vicino = F.indice++ % 3 !== 2;
      F.nuvole.push({
        eta: 0, vita: rand(.46, .93), ang: rand(0, TAU), inizio: vicino ? rand(1.7, 6) : rand(9, 32),
        corsa: rand(7, 19), giro: rand(2.6, 5.5), scala: rand(.48, 1.55), passo: 0
      });
    }
    for (const n of F.nuvole) {
      n.eta += dt;
      n.passo -= dt;
      const u = n.eta / n.vita;
      if (u >= 1 || n.passo > 0) continue;
      n.passo += 1 / 35;
      const t = n.inizio + u * n.corsa;
      if (t > F.front) continue;
      const a = n.ang + u * n.giro, r = bordo(t) + .18 + u * .44, v = F.d.clone().multiplyScalar(n.corsa / n.vita);
      const size = n.scala * (.6 + .16 * r) * Math.sqrt(Math.sin(Math.PI * u));
      for (let j = 0; j < 4; j++) FX.dust.emit(punto(t - j * .065, a - j * .115, r), v, .115, size * (1 - j * .15), j ? 0x292731 : 0x514b50, { a: .78, grow: .12 });
    }
    F.nuvole = F.nuvole.filter(n => n.eta < n.vita);
  },
  lampi(F, dt) { // anelli del lampo iniziale e scintille lungo il cono
    const { o, d } = F;
    while (F.anello < 8 && 4 + F.anello * F.anello * 1.7 < F.front) {
      const i = F.anello++, t = 4 + i * i * 1.7;
      FX.arc(o.clone().addScaledVector(d, t), new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d), F.raggio(t), i % 2 ? 0xffde87 : 0x74cfff, .5, true, 3.5 + t * .07);
    }
    F.scintille += dt * 480;
    while (F.scintille >= 1) {
      F.scintille--;
      const t = rand(0, Math.min(70, F.front)), p = o.clone().addScaledVector(d, t).add(randDir().multiplyScalar(F.raggio(t)));
      FX.glow.emit(p, d.clone().multiplyScalar(30).add(randDir().multiplyScalar(5)), .6, rand(.15, .45), Math.random() < .35 ? 0xffcd52 : 0x89deff, { grav: -2 });
    }
  },
  scariche(F, bordo) {
    const attorno = attornoA(F), punto = (t: number, a: number) => attorno(t, a, bordo(t));
    [8, 26, 85].forEach((max, i) => {
      const t = rand(1, Math.min(F.front - 1, max)), ang = rand(0, TAU);
      const a = punto(t, ang), b = punto(Math.min(F.front, t + rand(2, 7)), ang + rand(-.8, .8));
      FX.bolt(a, b, 0x378aff, .023 + i * .009, .115);
      if (i === 1) FX.bolt(b, punto(t + 1, ang + 1), 0x92eaff, .014, .08);
      FX.glow.emit(a, F.d.clone().multiplyScalar(23), .24, .19, 0xffdb60);
    });
  },
  solco({ o, d, raggio, len }) { // traccia incandescente dove il raggio tocca il suolo
    const f = V(d.x, 0, d.z), h = f.length();
    if (h < .05) return;
    f.divideScalar(h);
    const x = V(f.z, 0, -f.x), P: number[] = [], I: number[] = [];
    let n = 0;
    for (let t = 1; t < len; t += 1.5) {
      const r = raggio(t), y = o.y + d.y * t;
      if (Math.abs(y) >= r) continue;
      const w = Math.sqrt(r * r - y * y) * rand(.82, 1.05), c = o.clone().addScaledVector(d, t);
      if (Math.hypot(c.x, c.z) > World.R + 60) break;
      P.push(c.x + x.x * w, 0, c.z + x.z * w, c.x - x.x * w, 0, c.z - x.z * w);
      if (n) { const a = n * 2; I.push(a - 2, a - 1, a, a - 1, a + 1, a); }
      n++;
    }
    if (n < 2) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setIndex(I);
    const m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), mesh = new THREE.Mesh(g, m);
    const caldo = new THREE.Color(2.6, .75, .2), freddo = new THREE.Color(.1, .07, .09);
    mesh.position.y = .07;
    mesh.frustumCulled = false;
    m.color.copy(caldo);
    FX.temp(mesh, 7, (_, k) => {
      m.color.lerpColors(caldo, freddo, smooth(.02, .4, k));
      m.opacity = .8 * (1 - smooth(.6, 1, k));
      if (k >= .5 || Math.random() >= .5) return;
      const i = Math.floor(rand(n)) * 6;
      FX.glow.emit(V(lerp(P[i], P[i + 3], Math.random()), .1, lerp(P[i + 2], P[i + 5], Math.random())), V(0, rand(1, 4), 0), 1, .2, 0xff7030);
    });
  }
} satisfies Partial<Reg> & ThisType<Reg>);

// Il guscio esterno usa la stessa geometria e gli stessi parametri dell'attacco.
// La distanza dal profilo è misurata perpendicolarmente al raggio visivo.
function auraDorata(mesh: MagliaShader, sfera: boolean) {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    uniforms: mesh.material.uniforms,
    defines: sfera ? { SFERA: 1 } : {},
    vertexShader: `
      varying vec3 vista,origine,asse;
      uniform float r0,r1,len,kl;
      void main(){
        origine=modelViewMatrix[3].xyz;
        asse=modelViewMatrix[1].xyz;
        #ifdef SFERA
          vec3 p=position*1.105;
        #else
          float y=(position.y+.5)*len;
          float r=mix(r0,r1,min(1.,y/max(.001,min(len,kl))));
          vec3 p=vec3(position.x*r*1.18,y,position.z*r*1.18);
        #endif
        vista=(modelViewMatrix*vec4(p,1.)).xyz;
        gl_Position=projectionMatrix*vec4(vista,1.);
      }`,
    fragmentShader: `
      varying vec3 vista,origine,asse;
      uniform float r0,r1,len,kl,t,tempo,bianco;
      void main(){
        vec3 ray=normalize(vista);
        vec3 a=cross(ray,origine);
        #ifdef SFERA
          float d=length(a)/max(.001,length(asse))-1.;
          float orologio=tempo;
          float forza=1.-.84*bianco;
        #else
          vec3 b=cross(ray,asse);
          float L=max(.001,min(len,kl));
          // Interpola fra i due raggi normalizzati per la larghezza del cono.
          vec3 inizio=a/max(.001,r0);
          vec3 fine=(a+b*L)/max(.001,r1);
          vec3 delta=fine-inizio;
          float k=clamp(-dot(inizio,delta)/max(.000001,dot(delta,delta)),0.,1.);
          float dist=length(inizio+k*delta);
          if(len>L){
            float y=clamp(-dot(a,b)/max(.000001,dot(b,b)),L,len);
            dist=min(dist,length(a+b*y)/max(.001,r1));
          }
          float d=(dist-1.)*.56;
          float orologio=t;
          float forza=smoothstep(.01,.22,r1);
        #endif
        float bagliore=exp(-abs(d)*34.)*(1.-smoothstep(.065,.098,abs(d)));
        float guizzo=.93+.07*sin(orologio*8.+ray.y*35.+ray.x*19.);
        vec3 oro=mix(vec3(1.,.47,.07),vec3(1.,.93,.32),bagliore);
        float alfa=.68*bagliore*forza*guizzo;
        gl_FragColor=vec4(oro,alfa);
      }`
  });
  const alone = new THREE.Mesh(mesh.geometry, m);
  alone.frustumCulled = false;
  alone.renderOrder = mesh.renderOrder + 1;
  mesh.add(alone);
  return m;
}
