// Far Caress: l'ugello esce dalla manica destra e lancia una rete. La rete spinge il bersaglio contro
// una parete o a terra e resta collegata; alla seconda pressione si stringe e si stacca.
const APERTURA_CARESS = 1.5;

// Una rete lanciata. Fasi: ugello, volo, spinta, aperta, stretta, staccata.
class FarCaress {
  fase: string; t: number; raggio: number; altezza: number; durata: number; punto: V3; superficie: V3; pos: V3; dir: V3; normale: V3; piede: V3;
  dest: V3; bersaglio: Enemy | null; chiudi: boolean;
  static comando(p: Bondrewd) {
    if (p.hp <= 0) return;
    if (p.rete) { p.rete.chiudi = true; return; }
    if (p.cd.e > 0) return;
    p.rete = new FarCaress(p.aim(45, .08));
    p.turn(p.rete.punto.clone().sub(p.center()));
    Snd.play('clank');
  }
  constructor(mira: Mira) {
    this.vai('ugello');
    this.punto = mira.point.clone();
    this.bersaglio = mira.e;
    this.superficie = mira.normal;
    this.chiudi = false;
  }
  vai(fase: string) { this.fase = fase; this.t = 0; }
  get arrivo() { return this.bersaglio ? this.bersaglio.center() : this.punto; }
  libera() { if (this.bersaglio?.vincolo === this) this.bersaglio.vincolo = null; }

  passo(p: Bondrewd, dt: number, mano: V3) {
    this.t += dt;
    if (p.hp <= 0 || this.bersaglio?.dead) return this.termina(p);
    if (this.fase === 'ugello') {
      if (this.t < .18) return;
      this.lancia(mano);
    }
    switch (this.fase) {
      case 'volo': this.vola(p, dt); break;
      case 'spinta': this.spingi(dt); break;
      case 'aperta':
        if ((this.chiudi || this.pos.distanceTo(mano) > 55) && this.t >= .1) { this.vai('stretta'); Snd.play('reel'); }
        break;
      case 'stretta':
        if (this.t < .27) break;
        this.fase = 'staccata';
        this.durata = this.bersaglio?.boss ? 1.5 : 4.5;
        p.rig.farCaress.stacca(this);
        Snd.play('clank');
        this.termina(p);
    }
  }
  termina(p: Bondrewd) {
    if (this.fase !== 'staccata') this.libera();
    p.rete = null;
    p.cd.e = 5 * p.m.cd;
  }
  lancia(mano: V3) {
    this.pos = mano.clone();
    this.dir = this.punto.clone().sub(mano).normalize();
    this.normale = this.dir.clone().negate();
    this.raggio = 1;
    this.altezza = .15;
    this.vai('volo');
    Snd.play('net');
  }
  vola(p: Bondrewd, dt: number) {
    const d = this.arrivo.clone().sub(this.pos), dist = d.length(), passo = Math.min(dist, 46 * dt);
    if (dist > .001) d.normalize();
    const muro = dist > .001 && World.ray(this.pos, d, passo), prima = this.pos.clone();
    this.pos.addScaledVector(d, muro ? muro.dist : passo);
    let preso = null, vicino = Infinity;
    for (const e of G.enemies) {
      if (e.dead || e.vincolo) continue;
      const v = e.center().sub(prima), lungo = v.dot(d);
      if (lungo < -.1 || lungo > vicino || (muro && lungo > muro.dist)) continue;
      v.addScaledVector(d, -clamp(lungo, 0, passo));
      if (v.length() <= e.radius + .85 * APERTURA_CARESS * smooth(0, .16, this.t)) { preso = e; vicino = lungo; }
    }
    if (preso && this.afferra(preso)) return;
    if (!muro && dist > passo && this.t <= 1.3) return;
    // nessuno sulla traiettoria: si stende sulla superficie colpita
    const n = muro?.normal || this.superficie;
    if (!n) return this.termina(p);
    this.bersaglio = null;
    this.normale = n.clone();
    this.pos.copy(muro ? muro.point : this.punto);
    this.vai('aperta');
  }
  afferra(e: Enemy) { // sceglie dove schiacciare il bersaglio
    const c = e.center(), fronte = this.dir.clone().setY(0);
    const muro = fronte.lengthSq() > .01 && this.dir.y > -.45 && World.ray(c, fronte.normalize(), 12);
    const colpo = muro && Math.abs(muro.normal.y) < .5 ? muro : World.ray(c, V(0, -1, 0), 55);
    if (!colpo) return false;
    this.bersaglio = e;
    this.normale = colpo.normal.clone();
    this.piede = e.pos.clone();
    this.dest = colpo.point.clone().addScaledVector(UP, -e.hc);
    const aTerra = this.normale.y > .5;
    if (aTerra) this.dest.y = colpo.point.y + .025;
    else this.dest.addScaledVector(this.normale, e.hw + .025);
    this.raggio = Math.max(.65, e.radius, e.hw);
    this.altezza = aTerra ? e.h : e.hw * 2;
    this.vai('spinta');
    e.vincolo = this;
    return true;
  }
  spingi(dt: number) {
    const e = this.bersaglio, v = this.dest.clone().sub(this.piede);
    const prova = { pos: this.piede.clone(), hw: e.hw, h: e.h, fly: true, vel: v.clone().normalize().multiplyScalar(Math.min(34, v.length() / Math.max(dt, .001))) };
    World.move(prova, dt);
    const fermo = prova.pos.distanceTo(this.piede) < .001 && dt > 0;
    this.piede.copy(prova.pos);
    this.pos.copy(this.piede).addScaledVector(UP, e.hc);
    if (this.piede.distanceTo(this.dest) >= .04 && !fermo && this.t <= 1.8) return;
    if (this.normale.y > .5) this.pos.copy(this.piede);
    else this.pos.addScaledVector(this.normale, -e.hw);
    this.vai('aperta');
    FX.puff(this.pos, 6, 0x64596a, 3, .35);
    Snd.play('net');
  }

  // ---- vincolo sul nemico, prima e dopo il suo passo ----
  prima(dt: number) {
    const e = this.bersaglio;
    e.vel.set(0, 0, 0);
    e.bloccoT = Math.max(e.bloccoT, dt + .001);
  }
  dopo() {
    const e = this.bersaglio, corpo = e.rig.root, n = this.normale;
    e.pos.copy(this.piede);
    e.vel.set(0, 0, 0);
    corpo.position.copy(e.pos);
    if (this.fase !== 'stretta' && this.fase !== 'staccata') return;
    // Comprimi lungo la normale al piano, senza spostare la base dei piedi.
    const k = this.fase === 'staccata' ? 1 : smooth(0, .27, this.t);
    if (n.y > .5) { corpo.scale.y *= 1 - .36 * k; return; }
    const locale = n.clone().applyQuaternion(corpo.quaternion.clone().invert());
    corpo.scale.x *= 1 - .28 * k * locale.x ** 2;
    corpo.scale.z *= 1 - .28 * k * locale.z ** 2;
    corpo.position.addScaledVector(n, -.24 * e.hw * k);
  }
}

// Un'unica superficie elastica aperta sul fondo. Le coordinate della trama
// restano solidali con la membrana mentre questa si allarga e si appiattisce.
function membranaCaress() {
  const N = 36, M = 64;
  const g = new THREE.PlaneGeometry(1, 1, M, N);
  const a = g.attributes.position;
  (a as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
  const mat = new THREE.ShaderMaterial({
    // Le pieghe vicine occultano quelle posteriori. I fori vengono scartati nello shader.
    side: THREE.DoubleSide, transparent: true, depthTest: true, depthWrite: true,
    uniforms: { opacita: { value: 1 } },
    vertexShader: `
      varying vec2 st;
      varying vec3 v;
      void main(){
        st=vec2(uv.x,1.-uv.y);
        vec4 mv=modelViewMatrix*vec4(position,1.);
        v=mv.xyz;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `
      uniform float opacita;
      varying vec2 st;
      varying vec3 v;
      float hash(vec2 p){return fract(sin(dot(p,vec2(41.71,73.43)))*17361.24);}
      void main(){
        float a=st.x*6.2831853;
        float t=st.y;
        vec2 uv=vec2(st.x*11.+.37*sin(11.*t+2.*a),t*5.+.29*sin(4.*a+5.*t)+.19*cos(7.*a));
        vec2 id=floor(uv);
        float d=9.;
        for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
          vec2 off=vec2(float(i),float(j)),cell=id+off;
          cell.x=mod(cell.x,11.);
          vec2 q=fract(uv)-off-.5;
          q+=.29*(vec2(hash(cell),hash(cell+7.))-.5);
          q.x+=q.y*(hash(cell+4.)-.5)*.8;
          float taille=.23+.22*hash(cell+3.);
          d=min(d,length(q*vec2(1.,.86))-taille);
        }
        d=max(d,max(.22-t,t-.97)*4.);
        float aa=max(.008,fwidth(d));
        float masque=smoothstep(-aa,aa,d);
        vec3 n=normalize(cross(dFdx(v),dFdy(v)));
        float eclat=pow(abs(dot(n,normalize(vec3(.4,.8,.25)))),6.);
        vec3 c=vec3(.034,.024,.044)+vec3(.062,.047,.081)*eclat;
        c+=vec3(.105,.078,.108)*exp(-abs(d-.045)*19.);
        if(masque<.03)discard;
        gl_FragColor=vec4(c,masque*opacita);
      }`
  });
  const mesh = new THREE.Mesh(g, mat) as unknown as ReteCaress;
  mesh.frustumCulled = false;
  mesh.stendi = (r: FarCaress, mano: V3, k: number) => {
    const n = r.normale, x = V().crossVectors(Math.abs(n.y) > .96 ? V(0, 0, 1) : UP, n).normalize();
    const y = V().crossVectors(n, x), v = V();
    const volo = r.fase === 'volo', inizio = volo ? .12 + .88 * smooth(0, .16, r.t) : 1;
    const largo = r.raggio * (2.12 * APERTURA_CARESS * (1 - k) + 1.39 * k) * inizio;
    const h = r.altezza * (1.17 - .43 * k) + .1;
    const apice = r.pos.clone().addScaledVector(n, h);
    const bordo = r.pos.clone().addScaledVector(n, .035), cupola = V();
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const curva = Math.sin(u * Math.PI * .5);
      const quota = h * (Math.sqrt(1 - curva**4) - 1) + .035;
      const raggio = largo * curva;
      for (let j = 0; j <= M; j++) {
        const ang = j / M * Math.PI * 2;
        const irregolare = 1 + .088 * Math.sin(5 * ang + u * 3) + .066 * Math.cos(9 * ang - u * 4) + .04 * Math.sin(15 * ang);
        const dx = Math.cos(ang) * irregolare, dy = Math.sin(ang) * irregolare;
        const raggiunto = .011 + (largo - .011) * u**2.3;

        v.lerpVectors(mano, bordo, u).addScaledVector(x, dx * raggiunto).addScaledVector(y, dy * raggiunto);
        if (!volo) {
          cupola.copy(apice).addScaledVector(n, quota)
            .addScaledVector(x, dx * raggio).addScaledVector(y, dy * raggio);
          // La bocca resta contro la superficie anche con un tiro radente.
          const peso = k + (1 - k) * smooth(.32, .93, u);
          v.lerp(cupola, peso);
        }
        a.setXYZ(i * (M + 1) + j, v.x, v.y, v.z);
      }
    }
    a.needsUpdate = true;
    return apice;
  };
  return mesh;
}

// Ugello metallico a sezione esagonale: lamelle nel tratto mobile, bocca con feritoia
function formaUgello() {
  const ugello = new THREE.Group(), punta = new THREE.Group();
  const acciaio = new THREE.MeshStandardMaterial({ color: 0x544958, metalness: .74, roughness: .36 });
  const nero = new THREE.MeshStandardMaterial({ color: 0x17121c, roughness: .64 });
  const bordo = new THREE.MeshStandardMaterial({ color: 0xb19778, metalness: .65, roughness: .31 });
  const base = new THREE.Group(), testa = new THREE.Group();
  ugello.add(base, testa);
  // Sezione comune a lamelle e testa, mantenendo la lunghezza originale.
  base.scale.set(.05 / .041, .0195 / .016, 1);
  testa.scale.set(.05 / .059, .0195 / .023, 1);
  // Sezione esagonale schiacciata, con feritoia incassata nella bocca.
  function sezione(w: number, h: number, z: number, l: number, mat: THREE.MeshStandardMaterial, foro: boolean | 'incavo' = false) {
    const sagoma = new THREE.Shape();
    sagoma.moveTo(-w, 0);
    for (const [x, y] of [[-.55, -1], [.55, -1], [1, 0], [.55, 1], [-.55, 1]]) sagoma.lineTo(w * x, h * y);
    sagoma.closePath();
    if (foro) {
      const taglio = new THREE.Path();
      if (foro === 'incavo') {
        taglio.moveTo(-.05, 0);
        for (const [x, y] of [[-.028, .017], [.028, .017], [.05, 0], [.028, -.017], [-.028, -.017]]) taglio.lineTo(x, y);
      } else {
        taglio.moveTo(-.024, -.007);
        taglio.lineTo(.024, -.007);
        taglio.absarc(.024, 0, .007, -Math.PI / 2, Math.PI / 2, false);
        taglio.lineTo(-.024, .007);
        taglio.absarc(-.024, 0, .007, Math.PI / 2, Math.PI * 1.5, false);
      }
      taglio.closePath();
      sagoma.holes.push(taglio);
    }
    const geo = new THREE.ExtrudeGeometry(sagoma, { depth: l, bevelSegments: 1, bevelSize: .001, bevelThickness: .001 });
    const m = new THREE.Mesh(geo, mat);
    m.position.z = z;
    (z < .121 ? base : testa).add(m);
  }
  // Ogni lamella attraversa tutto lo spessore del tratto mobile.
  function dettaglio(x: number, y: number, z: number, w: number, h: number, l: number, mat: THREE.MeshStandardMaterial, angolo = 0) {
    const pezzo = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), mat);
    pezzo.position.set(x, y, z);
    pezzo.rotation.y = angolo;
    (z < .121 ? base : testa).add(pezzo);
  }
  for (let i = 0; i < 6; i++) {
    const z = -.043 + i * .025;
    const profilo = new THREE.Shape();
    profilo.moveTo(-.07, 0);
    for (const [x, y] of [[-.038, -.035], [0, -.037], [.038, -.035], [.07, 0], [.038, .035], [0, .037], [-.038, .035]]) profilo.lineTo(x, y);
    profilo.closePath();
    const geo = new THREE.ExtrudeGeometry(profilo, { depth: .017, bevelSegments: 1, bevelSize: .0015, bevelThickness: .0015 });
    const p = geo.attributes.position;
    for (let j = 0; j < p.count; j++) p.setZ(j, p.getZ(j) + .018 * (1 - Math.abs(p.getX(j)) / .07));
    geo.computeVertexNormals();
    const lamella = new THREE.Mesh(geo, [acciaio, nero]);
    lamella.scale.set(.041 / .07, .016 / .037, 1);
    lamella.position.z = z;
    base.add(lamella);
    for (const lato of [-1, 1]) {
      dettaglio(lato * .011, .016, z + .012, .024, .002, .003, bordo, lato * .41);
    }
    sezione(.035, .012, z + .019, .012, nero);
  }
  for (const lato of [-1, 1]) {
    dettaglio(lato * .031, .023, .167, .004, .003, .085, bordo);
    // Sperone sfaccettato sullo spigolo tra le lamelle e la bocca.
    const sperone = new THREE.Mesh(new THREE.OctahedronGeometry(1), bordo);
    sperone.scale.set(.009, .009, .023);
    sperone.position.set(lato * .059, 0, .135);
    sperone.rotation.y = -lato * .16;
    testa.add(sperone);
  }
  sezione(.041, .016, -.049, .008, bordo);
  sezione(.041, .016, .106, .011, acciaio);
  sezione(.041, .016, .117, .004, bordo);
  sezione(.059, .023, .121, .078, acciaio);
  sezione(.059, .023, .201, .003, nero);
  sezione(.059, .023, .206, .009, acciaio, true);
  sezione(.059, .023, .217, .007, nero, 'incavo');
  sezione(.061, .026, .226, .005, bordo, 'incavo');
  punta.position.z = .215;
  ugello.add(punta);
  return { ugello, punta, materiali: [acciaio, nero, bordo] };
}

// L'ugello sul braccio destro, la posa della mano e le reti visibili
class UgelloFarCaress {
  spalla: THREE.Bone; gomito: THREE.Bone; polso: THREE.Bone; ugello: THREE.Group; punta: THREE.Group; gruppo: THREE.Group;
  materiali: THREE.MeshStandardMaterial[]; staccate: Staccata[]; rete: ReteCaress; filo: MagliaShader; riposo: THREE.Quaternion; dita: DitoUgello[];
  attiva: FarCaress | null;
  constructor(ossa: Map<string, THREE.Bone>) {
    this.spalla = ossa.get('arm right shoulder 2');
    this.gomito = ossa.get('arm right elbow');
    this.polso = ossa.get('arm right wrist');
    Object.assign(this, formaUgello());
    this.gruppo = new THREE.Group();
    this.staccate = [];
    this.rete = membranaCaress();
    this.filo = new THREE.Mesh(new THREE.CylinderGeometry(.018, .011, 1, 12), this.rete.material);
    // Campiona la zona continua della rete vicino alla bocca, senza fori.
    const uv = this.filo.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1);
    this.gruppo.add(this.filo, this.rete);
    // La manica segue l'avambraccio. Il polso rimane libero di piegarsi.
    this.gomito.add(this.ugello);
    this.ugello.rotation.x = -Math.PI / 2;
    this.ugello.scale.setScalar(1.65);
    this.ugello.visible = false;
    this.riposo = this.polso.quaternion.clone();
    this.dita = [.38, .29, .085, -.12, -.36].map((angolo, i) => {
      const osso = ossa.get('arm right finger ' + (i + 1) + 'a');
      return { osso, angolo, base: osso.quaternion.clone() };
    });
  }
  posaMano(k: number) {
    this.polso.quaternion.copy(this.riposo);
    this.polso.rotateX(1.24 * k);
    for (const { osso, angolo, base } of this.dita) {
      osso.quaternion.copy(base);
      osso.rotateZ(angolo * k);
    }
  }
  puntaBraccio(arrivo: V3, k: number) {
    const wp = (b: THREE.Bone) => b.getWorldPosition(V()), { spalla, gomito, polso } = this;
    IK.ruota(spalla, wp(gomito).sub(wp(spalla)).normalize(), arrivo.clone().sub(wp(spalla)).normalize().addScaledVector(UP, -.29).normalize(), k);
    IK.ruota(gomito, wp(polso).sub(wp(gomito)).normalize(), arrivo.clone().sub(wp(gomito)).normalize(), k);
    this.posaMano(k);
    this.ugello.position.set(0, polso.position.y - .12 - .31 * (1 - k), -.105);
  }
  aggiorna(p: Bondrewd, dt: number) {
    const { ugello, rete, filo, gruppo } = this, r = this.attiva = p.rete;
    if (ugello.visible) this.posaMano(0);
    ugello.visible = false;
    this.dissolvi(dt);
    gruppo.visible = !!r || this.staccate.length > 0;
    if (!gruppo.visible) return;
    if (!gruppo.parent) G.scene.add(gruppo);
    filo.visible = rete.visible = false;
    if (!r) return;
    this.puntaBraccio(r.arrivo, r.fase === 'ugello' ? smooth(0, .17, r.t + dt) : 1);
    ugello.visible = true;
    const bocca = this.punta.getWorldPosition(V());
    r.passo(p, dt, bocca);
    if (!p.rete) { ugello.visible = false; this.posaMano(0); return; }
    if (!r.pos) return;
    rete.visible = true;
    const k = r.fase === 'stretta' ? smooth(0, .25, r.t) : 0, apice = rete.stendi(r, bocca, k);
    if (!k) return;
    const delta = apice.sub(bocca).multiplyScalar(k);
    filo.visible = true;
    filo.position.copy(bocca).addScaledVector(delta, .5);
    filo.scale.y = delta.length();
    filo.quaternion.setFromUnitVectors(UP, delta.normalize());
  }
  stacca(r: FarCaress) { // la rete resta sul bersaglio, l'ugello ne prepara un'altra
    this.rete.stendi(r, r.pos, 1);
    this.rete.visible = true;
    this.staccate.push({ mesh: this.rete, r });
    this.rete = membranaCaress();
    this.filo.material = this.rete.material;
    this.rete.visible = false;
    this.gruppo.add(this.rete);
  }
  dissolvi(dt: number) {
    this.staccate = this.staccate.filter(({ mesh, r }) => {
      r.durata -= dt;
      mesh.material.uniforms.opacita.value = smooth(0, .3, r.durata);
      if (!r.bersaglio?.dead && r.durata > 0) return true;
      r.libera();
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
      return false;
    });
  }
  libera() {
    this.attiva?.libera();
    for (const { r } of this.staccate) r.libera();
    for (const o of [this.ugello, this.gruppo]) {
      o.removeFromParent();
      o.traverse(m => { if ((m as THREE.Mesh).isMesh) (m as THREE.Mesh).geometry.dispose(); });
    }
    for (const m of [...this.materiali, this.rete.material, ...this.staccate.map(s => s.mesh.material)]) m.dispose();
  }
}
