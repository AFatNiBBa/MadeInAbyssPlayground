// Modello del Corpse Weeper: ossa, materiali e le pose di partenza prese dal GLB. Il movimento è tutto in moto.ts.
interface PoseWeeper { chiusa: Map<string, PosaClip>; aperta: Map<string, PosaClip>; lingua: Map<string, PosaClip> }
interface PosaClip { position?: V3; quaternion?: THREE.Quaternion; scale?: V3 }

class CorpoWeeper extends Rig {
  static pose: PoseWeeper; static copia: () => THREE.Group;
  static riserva: CorpoWeeper[] = []; // corpi liberi
  model: THREE.Group; ossa: Ossa; moto: MotoWeeper;
  materiali: THREE.MeshStandardMaterial[]; luci: THREE.Color[];
  origine: { o: THREE.Bone; p: V3; q: THREE.Quaternion; s: V3 }[]; // ossa come escono dal modello

  static async carica() {
    const { clone } = await import('three/addons/utils/SkeletonUtils.js');
    const { scene, animations } = await Corpo3D.leggi('weeper');
    scene.traverse(o => {
      const m = o as Maglia<THREE.MeshStandardMaterial>;
      if (!m.isMesh) return;
      const { name, map, normalMap, roughnessMap, emissive } = m.material;
      // il piumaggio bianco sotto il sole brucerebbe: una tinta appena più bassa conserva i rilievi
      m.material = new THREE.MeshStandardMaterial({ name, map, normalMap, roughnessMap, emissive, roughness: roughnessMap ? 1 : .5, side: THREE.DoubleSide, color: /Ivory|Silk/.test(name) ? 0xebe9e7 : 0xffffff });
      m.frustumCulled = false; // le ali escono dalla scatola della posa di riposo
      m.castShadow = true;
    });
    const clip = (n: string) => animations.find(c => c.name === n);
    this.pose = { chiusa: this.istante(clip('Idle'), 0), aperta: this.istante(clip('Glide'), 0), lingua: this.istante(clip('Strike'), .5) };
    this.copia = () => clone(scene) as THREE.Group;
  }
  static istante(c: THREE.AnimationClip, k: number) { // valori di ogni osso a un istante dell'animazione, k da 0 a 1
    const r = new Map<string, PosaClip>(), inizio = Math.min(...c.tracks.map(t => t.times[0]));
    for (const t of c.tracks) {
      const { nodeName, propertyName } = THREE.PropertyBinding.parseTrackName(t.name), p = r.get(nodeName) || {};
      const v = (t as unknown as { createInterpolant(): THREE.Interpolant }).createInterpolant().evaluate(inizio + (c.duration - inizio) * k) as Float32Array;
      if (propertyName === 'quaternion') p.quaternion = new THREE.Quaternion().fromArray(v).normalize();
      else p[propertyName as 'position' | 'scale'] = V().fromArray(v);
      r.set(nodeName, p);
    }
    return r;
  }
  static posa(r: CorpoWeeper) { // le due pose estreme, osso per osso
    const { chiusa, aperta } = this.pose, L: PosaOsso[] = [];
    r.model.traverse(o => {
      const osso = o as THREE.Bone, c = chiusa.get(o.name), a = aperta.get(o.name);
      if (!osso.isBone || !(c || a || o.name.startsWith('Scapula'))) return;
      const ala = /^(Scapula|Humerus|Forearm|Carpus|CarpalFold|Primary|Secondary)/.exec(o.name)?.[1];
      L.push({
        osso, chiusa: (c?.quaternion || o.quaternion).clone(), aperta: (a?.quaternion || o.quaternion).clone(), pc: (c?.position || o.position).clone(), pa: (a?.position || o.position).clone(),
        gruppo: !ala ? 'corpo' : /Scapula|Humerus/.test(ala) ? 'braccio' : /Forearm|Secondary/.test(ala) ? 'avambraccio' : 'mano', k: /L$/.test(o.name) ? 1 : -1
      });
    });
    return L;
  }
  static lingua(r: CorpoWeeper, k: number) {
    for (const [n, { quaternion: q, position: p, scale: s }] of this.pose.lingua) {
      if (!n.startsWith('Tongue')) continue;
      const o = r.model.getObjectByName(n);
      if (q) o.quaternion.slerp(q, k);
      if (p) o.position.lerp(p, k);
      if (s) o.scale.lerp(s, k);
    }
  }
  static prendi() {
    const r = this.riserva.pop() || new CorpoWeeper();
    r.root.position.set(0, 0, 0);
    r.root.rotation.set(0, 0, 0);
    r.root.scale.setScalar(1);
    r.root.visible = true; // chi l'ha lasciato poteva essere a metà di un lampeggio
    r.flash(0);
    // un corpo riusato ha ancora l'ultima posa: MotoWeeper misura le ossa, quindi deve trovarle come nel modello
    for (const { o, p, q, s } of r.origine) { o.position.copy(p); o.quaternion.copy(q); o.scale.copy(s); }
    r.moto = new MotoWeeper(r); // il movimento riparte da capo con ogni nuova vita
    return r;
  }
  libera() { CorpoWeeper.riserva.push(this); }

  constructor() {
    super();
    this.model = CorpoWeeper.copia();
    this.root.add(this.model);
    this.ossa = Corpo3D.ossa(this.model);
    this.origine = [...this.ossa.values()].map(o => ({ o, p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone() }));
    const vesti = new Map<THREE.Material, THREE.MeshStandardMaterial>(); // materiali propri, per lampeggiare da solo
    this.model.traverse(o => {
      const m = o as Maglia<THREE.MeshStandardMaterial>;
      if (!m.isMesh) return;
      if (!vesti.has(m.material)) vesti.set(m.material, m.material.clone());
      m.material = vesti.get(m.material);
    });
    this.materiali = [...vesti.values()];
    this.luci = this.materiali.map(m => m.emissive.clone());
  }
  punto(osso: string) { return this.ossa.get(osso).getWorldPosition(V()); }
  flash(v: number, c = 0xffffff) {
    if (v === this.fl) return;
    this.fl = v;
    this.materiali.forEach((m, i) => m.emissive.copy(this.luci[i]).lerp(col(c), v * .7));
  }
}
