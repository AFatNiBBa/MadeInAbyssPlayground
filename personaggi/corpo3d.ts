// Modelli 3D dei personaggi: il gioco anima uno scheletro di comando (rig.j, pochi giunti) e
// Corpo3D ne riporta l'orientamento sulle ossa del modello GLB. Ogni personaggio descrive il proprio
// modello in un oggetto M e aggiunge i dettagli in una sottoclasse.

// Cinematica inversa
const IK = {
  ruota(j, da, a, k) {
    const q = new THREE.Quaternion().setFromUnitVectors(da, a), p = j.parent.getWorldQuaternion(new THREE.Quaternion());
    if (k < 1) q.slerp(new THREE.Quaternion(), 1 - k);
    j.quaternion.premultiply(p).premultiply(q).premultiply(p.invert());
    j.updateWorldMatrix(false, true);
  },
  // porta la punta (locale a e) sul bersaglio T; il gomito piega verso polo
  arto(a, e, punta, T, polo, k = 1) {
    if (k < .01) return;
    const S = a.getWorldPosition(V()), E = e.getWorldPosition(V()), M = e.localToWorld(punta.clone());
    const l1 = S.distanceTo(E), l2 = E.distanceTo(M), u = T.clone().sub(S), D = u.length() || .001;
    const d = clamp(D, Math.abs(l1 - l2) + .02, (l1 + l2) * .998);
    u.divideScalar(D);
    const p = polo.clone().addScaledVector(u, -polo.dot(u));
    if (p.lengthSq() < 1e-4) p.set(u.y, u.z, u.x).addScaledVector(u, -(u.x * u.y + u.y * u.z + u.z * u.x));
    p.normalize();
    const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
    const g = S.clone().addScaledVector(u, l1 * c).addScaledVector(p, l1 * Math.sqrt(1 - c * c));
    this.ruota(a, E.sub(S).normalize(), g.sub(S).normalize(), k);
    const E2 = e.getWorldPosition(V());
    this.ruota(e, e.localToWorld(punta.clone()).sub(E2).normalize(), S.addScaledVector(u, d).sub(E2).normalize(), k);
  }
} as CinematicaInversa;

/* Campi di M:
   id           chiave del modello in MODELLI_3D
   altezza      statura nel gioco
   giunti       scheletro di comando: nome -> [genitore, x, y, z], posizioni locali
   scalaGiunti  scala dei soli giunti; scalaRadice scala giunti e modello
   riposo       rotazioni di riposo dei giunti
   coscia(s)    osso della coscia; spina e testa: ossa guidate da torso e head
   arti(s)      giunto -> osso, per lato 'L' o 'R'
   verso(...)   facoltativo: direzione dell'osso a riposo, se non quella esportata
   divarico     quanto si aprono gli arti rispetto alla posa del gioco; avanti: z delle braccia
   sistema(scene, ossa, punto)  correzioni al modello appena caricato
   materiale(mesh)              correzioni ai materiali */
class Corpo3D extends Rig {
  ossa: Ossa; posto: V3; model: THREE.Group; perno: THREE.Group; guide: Guida[]; scala: number; bacino: V3;
  static ossa(gruppo: THREE.Group) {
    const m: Ossa = new Map();
    gruppo.traverse(o => { if ((o as THREE.Bone).isBone) m.set(o.userData.name || o.name, o as THREE.Bone); });
    return m;
  }
  static async leggi(id: string) {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const [direzioni, dati] = MODELLI_3D[id];
    delete MODELLI_3D[id];
    const glb = typeof dati === 'string' ? Uint8Array.from(atob(dati), c => c.charCodeAt(0)).buffer : dati; // già binario nella versione in un unico file
    const { scene, animations } = await new GLTFLoader().parseAsync(glb, '');
    return { scene, animations, direzioni };
  }
  static async carica(M: ModelloCaricato) {
    const { clone } = await import('three/addons/utils/SkeletonUtils.js');
    const { scene, direzioni } = await this.leggi(M.id);
    const ossa = this.ossa(scene), punto = (n: string) => ossa.get(n).getWorldPosition(V());
    M.sistema?.(scene, ossa, punto);
    scene.updateMatrixWorld(true);
    // Il centro della scatola includerebbe coda e mantello: usa il bacino.
    M.centro = punto(M.coscia('L')).lerp(punto(M.coscia('R')), .5);
    scene.traverse(o => {
      if (!(o as THREE.Mesh).isMesh) return;
      o.frustumCulled = false;
      o.castShadow = true;
      M.materiale?.(o as Maglia<THREE.MeshStandardMaterial>);
    });
    Object.assign(M, { scene, direzioni, copia: () => clone(scene) });
  }

  constructor(M: ModelloCaricato) {
    super();
    this.scheletro(M);
    const model = this.model = M.copia(), ossa = this.ossa = Corpo3D.ossa(model);
    this.root.add(model);
    model.updateWorldMatrix(true, true);
    this.prepara(ossa);
    const guide = this.guide = this.collega(M);
    // Tutti gli orientamenti di riposo sono già letti: muovere una spalla prima
    // di leggere il gomito falserebbe la correzione dell'avambraccio.
    const Q = new THREE.Quaternion();
    for (const { osso, scarto } of guide) osso.quaternion.copy(osso.parent.getWorldQuaternion(Q).invert().multiply(scarto));
    // Misura una volta sola, con le gambe distese e i piedi in appoggio.
    if (!M.misura) {
      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model, true);
      M.misura = { scala: M.altezza / (box.max.y - box.min.y), suolo: box.min.y };
    }
    const { scala, suolo } = M.misura;
    this.scala = scala;
    model.scale.setScalar(scala);
    model.position.set(-M.centro.x, -suolo, -M.centro.z).multiplyScalar(scala);
    // Il modello ruota attorno al bacino. La prima vertebra sopra il bacino non trascina le cosce.
    this.posto = V(0, (M.centro.y - suolo) * scala, 0);
    this.bacino = this.j.hips.position.clone();
    this.perno = new THREE.Group();
    this.perno.position.copy(this.posto);
    this.root.add(this.perno);
    this.perno.add(model);
    model.position.sub(this.posto);
    guide.unshift(...[[M.spina, 'torso'], [M.testa, 'head']].map(([n, g]) => {
      const osso = ossa.get(n);
      return { osso, giunto: this.j[g], scarto: osso.getWorldQuaternion(new THREE.Quaternion()) };
    }));
    this.completa(ossa);
  }
  // punti di estensione
  prepara(ossa: Map<string, THREE.Bone>) { }        // modello appena copiato, ancora nella posa originale
  completa(ossa: Map<string, THREE.Bone>) { }       // modello misurato e collegato
  azzera() { }             // prima di seguire lo scheletro
  ondeggia(p: Player, passo: number) { }   // moto del bacino
  rifinisci(p: Player, dt: number, passo: number) { } // dopo aver seguito lo scheletro
  libera() { this.model.traverse(o => (o as THREE.SkinnedMesh).skeleton?.dispose()); } // geometrie e materiali del modello sono condivisi

  scheletro(M: ModelloPersonaggio) {
    let radice = this.root;
    if (M.scalaRadice) this.root.scale.setScalar(M.scalaRadice);
    else { radice = new THREE.Group(); radice.scale.setScalar(M.scalaGiunti); this.root.add(radice); }
    for (const [n, [padre, x, y, z]] of Object.entries(M.giunti)) this.joint(n, padre ? this.j[padre] : radice, x, y, z);
    this.rest = M.riposo;
  }
  collega(M: ModelloCaricato) {
    const guide: Guida[] = [];
    for (const s of ['L', 'R'] as const) for (const [g, nome] of Object.entries(M.arti(s))) {
      const osso = this.ossa.get(nome), giunto = this.j[g + s];
      if (!osso || !giunto) throw Error(`${M.id}: manca ${nome} o ${g + s}`);
      const verso = M.verso?.(this.ossa, osso, g, s) || V(...M.direzioni[nome]).normalize().applyQuaternion(M.scene.quaternion);
      const asse = V((s === 'L' ? 1 : -1) * (M.divarico[g] || 0), -1, 'ae'.includes(g) ? M.avanti || 0 : 0).normalize();
      guide.push({ osso, giunto, scarto: new THREE.Quaternion().setFromUnitVectors(verso, asse).multiply(osso.getWorldQuaternion(new THREE.Quaternion())) });
    }
    return guide;
  }
  segui(p: Player, dt: number) {
    const { hips } = this.j, padre = new THREE.Quaternion(), meta = new THREE.Quaternion();
    this.azzera();
    this.perno.position.copy(hips.position).sub(this.bacino).multiply(hips.parent.scale).add(this.posto);
    this.perno.quaternion.copy(hips.quaternion);
    const passo = p.ground ? clamp(Math.hypot(p.vel.x, p.vel.z) / 9) : 0;
    this.ondeggia(p, passo);
    for (const { osso, giunto, scarto } of this.guide) {
      giunto.getWorldQuaternion(meta).multiply(scarto);
      osso.parent.getWorldQuaternion(padre);
      osso.quaternion.copy(padre.invert().multiply(meta));
    }
    this.rifinisci(p, dt, passo);
  }
}
