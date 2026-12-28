/* Modello dello Splitjaw. A differenza dei personaggi di corpo3d.ts non ha scheletro nel GLB: il corpo è diritto lungo -Z
   e segue le vertebre di Catena. La testa è rigida; bocca, ali, lingua e antenne sono forme del modello. */
interface PezzoSplitjaw { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial; snodato: boolean; gruppo: 'testa' | 'corpo'; gesto?: 'antenna' | 'lingua' }

class CorpoSplitjaw extends Rig {
  static ASSE = 3.45;        // quota dell'asse del corpo nel modello
  static pezzi: PezzoSplitjaw[];
  static riserva: CorpoSplitjaw[] = []; // corpi liberi: crearne uno costa, morire e rinascere no
  model: THREE.Group; ossa: THREE.Bone[]; muso: Maglia[]; tronco: Maglia[]; denti: Maglia[]; gesti: { o: Maglia; antenna: boolean; lato: number }[];
  materiali: THREE.MeshStandardMaterial[]; luci: THREE.Color[];

  // ---- caricamento: le geometrie si preparano una volta e sono condivise ----
  static async carica() {
    const { scene } = await Corpo3D.leggi('splitjaw');
    this.pezzi = [];
    scene.traverse(o => { if ((o as THREE.Mesh).isMesh) this.pezzi.push(this.pezzo(o as Maglia<THREE.MeshStandardMaterial>)); });
    const cranio = this.pezzi.find(p => p.geo.name === 'Pelle_del_cranio');
    this.pezzi.push({ geo: this.nuca(), mat: cranio.mat, snodato: false, gruppo: 'testa' });
  }
  static pezzo(o: Maglia<THREE.MeshStandardMaterial>): PezzoSplitjaw {
    const { geometry: geo, material: mat } = o, { PASSO, ULTIMA } = Catena;
    const nome = geo.name = o.name, corpo = /Ala|Tronco|Scuti|Membrana|Orlo|Collare/.test(o.parent.name + nome), gola = mat.name === 'Faringe';
    if (mat.name.startsWith('Scaglie')) geo.setAttribute('riposo', this.riposo(geo, o.morphTargetDictionary?.Aperta));
    if (gola || mat.name === 'Mucosa') this.sfuma(geo);
    if (corpo) this.lega(geo, z => clamp(-z / PASSO, 0, ULTIMA));
    // l'imbocco della gola resta fermo con la bocca, il condotto segue il collo
    else if (gola) this.lega(geo, z => { const s = Math.max(0, -z); return s * morbido((s - 1.1) / 1.16) / PASSO; });
    return { geo, mat, snodato: corpo || gola, gruppo: corpo ? 'corpo' : 'testa', gesto: /Antenna|Biforcazione/.test(nome) ? 'antenna' : /Lingua/.test(nome) ? 'lingua' : undefined };
  }
  static riposo(geo: THREE.BufferGeometry, aperta?: number) {
    const r = geo.attributes.position.clone(), d = geo.morphAttributes.position?.[aperta];
    if (d) for (let i = 0; i < r.count; i++) r.setXYZ(i, r.getX(i) + d.getX(i), r.getY(i) + d.getY(i), r.getZ(i) + d.getZ(i));
    return r;
  }
  static sfuma(geo: THREE.BufferGeometry) { // tiene la sola ombreggiatura, il colore lo dà il materiale
    const c = geo.attributes.color;
    geo.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: c.count * 3 }, (_, i) => c.getX(Math.floor(i / 3)) / .34420367), 3));
  }
  static lega(geo: THREE.BufferGeometry, vertebra: (z: number) => number) { // ogni vertice fra due vertebre
    const { position: p } = geo.attributes, I = new Uint16Array(p.count * 4), W = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i++) {
      const f = vertebra(p.getZ(i)), j = Math.min(Catena.ULTIMA - 1, Math.floor(f));
      I.set([j, j + 1], 4 * i);
      W.set([1 - (f - j), f - j], 4 * i);
    }
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4));
  }
  static nuca() { // chiude il retro del cranio dove il collo si piega
    const g = new THREE.SphereGeometry(1, 40, 26, Math.PI, Math.PI);
    g.scale(1.47, 1.16, 1.17);
    g.translate(0, 3.43, -.65);
    g.setAttribute('riposo', g.attributes.position.clone());
    return g;
  }

  // ---- istanze ----
  static prendi() {
    const r = this.riserva.pop() || new CorpoSplitjaw();
    r.root.position.set(0, 0, 0);
    r.root.rotation.set(0, 0, 0);
    r.root.scale.setScalar(1);
    r.flash(0);
    return r;
  }
  libera() { CorpoSplitjaw.riserva.push(this); }

  constructor() {
    super();
    const { ASSE, pezzi } = CorpoSplitjaw, { N, PASSO, SCALA } = Catena;
    const model = this.model = new THREE.Group(), testa = new THREE.Group(), scala = new THREE.Group();
    scala.scale.setScalar(SCALA);
    testa.position.y = -ASSE;
    this.root.add(scala.add(model.add(testa)));
    this.ossa = Array.from({ length: N }, () => new THREE.Bone());
    const scheletro = new THREE.Skeleton(this.ossa, this.ossa.map((_, i) => new THREE.Matrix4().makeTranslation(0, -ASSE, i * PASSO)));
    const vesti = new Map<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>(); // ogni corpo ha i suoi materiali, per lampeggiare da solo
    for (const { mat } of pezzi) if (!vesti.has(mat)) vesti.set(mat, PelleSplitjaw.veste(mat));
    this.materiali = [...vesti.values()];
    this.luci = this.materiali.map(m => m.emissive.clone());
    this.muso = []; this.tronco = []; this.denti = []; this.gesti = [];
    for (const { geo, mat, snodato, gruppo, gesto } of pezzi) {
      const o = snodato ? new THREE.SkinnedMesh(geo, vesti.get(mat)) : new THREE.Mesh(geo, vesti.get(mat));
      if (o instanceof THREE.SkinnedMesh) {
        o.bind(scheletro, new THREE.Matrix4());
        o.bindMode = THREE.DetachedBindMode; // le vertebre sono già nelle coordinate di model
      }
      o.frustumCulled = false;
      (snodato ? model : testa).add(o);
      if (o.morphTargetInfluences) (gruppo === 'corpo' ? this.tronco : this.muso).push(o);
      if (mat.name === 'Smalto') this.denti.push(o);
      if (gesto) this.gesti.push({ o, antenna: gesto === 'antenna', lato: Math.sign(geo.attributes.position.getX(0)) });
    }
  }
  // Forme: 0 e 1 sono bocca chiusa e spalancata, o ali a metà e aperte; 2 è il gesto di lingua e antenne.
  esprimi({ bocca, ali, fase }: Catena) {
    for (const { morphTargetInfluences: k } of this.muso) { k[0] = Math.max(0, -bocca); k[1] = Math.max(0, bocca); }
    for (const { morphTargetInfluences: k } of this.tronco) { k[0] = Math.min(ali / .48, (1 - ali) / .52); k[1] = Math.max(0, (ali - .48) / .52); }
    for (const o of this.denti) o.visible = bocca > -.67;
    for (const { o, antenna, lato } of this.gesti) o.morphTargetInfluences[2] = antenna
      ? .4 * Math.sin(2 * fase + lato * .61) + .33 * ali
      : morbido((bocca + .5) / .6) * (.54 + .4 * Math.sin(fase * 3));
  }
  punto(i: number) { return this.model.localToWorld(this.ossa[i].position.clone()); }
  flash(v: number, c = 0xffffff) { this.materiali.forEach((m, i) => m.emissive.copy(this.luci[i]).lerp(col(c), v * .52)); }
}
