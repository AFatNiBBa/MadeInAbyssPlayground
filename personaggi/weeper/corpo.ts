/* Modello del Corpse Weeper. Ha scheletro e animazioni proprie nel GLB, quindi non usa i giunti di Corpo3D:
   le animazioni si mescolano per peso (mostra). I ritocchi a mano sulle ossa (passo, tendi) vengono dopo e valgono
   per un solo fotogramma: il mixer riscrive un osso solo se la sua animazione cambia, quindi si annullano da sé. */
type AzioneWeeper = 'Idle' | 'Glide' | 'Flight' | 'Strike' | 'Open_Wings';

class CorpoWeeper extends Rig {
  static scena: THREE.Group; static clip: THREE.AnimationClip[]; static copia: () => THREE.Group;
  static riserva: CorpoWeeper[] = []; // corpi liberi
  model: THREE.Group; ossa: Ossa; mixer: THREE.AnimationMixer; azioni: Record<AzioneWeeper, THREE.AnimationAction>;
  pesi: Dizionario<number>; ritocchi: { osso: THREE.Bone; p: V3; q: THREE.Quaternion; s: V3 }[]; materiali: THREE.MeshStandardMaterial[]; luci: THREE.Color[];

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
    for (const c of animations) { // in Blender partono dal fotogramma 1: senza toglierlo i cicli scatterebbero
      const inizio = Math.min(...c.tracks.map(t => t.times[0]));
      for (const t of c.tracks) t.shift(-inizio);
      c.resetDuration();
    }
    this.clip = animations;
    this.copia = () => clone(scene) as THREE.Group;
  }
  static prendi() {
    const r = this.riserva.pop() || new CorpoWeeper();
    r.root.position.set(0, 0, 0);
    r.root.rotation.set(0, 0, 0);
    r.root.scale.setScalar(1);
    r.root.visible = true; // chi l'ha lasciato poteva essere a metà di un lampeggio
    r.flash(0);
    r.pesi = {};
    r.mostra({ Idle: 1 }, 0);
    return r;
  }
  libera() { CorpoWeeper.riserva.push(this); }

  constructor() {
    super();
    this.model = CorpoWeeper.copia();
    this.ritocchi = [];
    this.root.add(this.model);
    this.ossa = Corpo3D.ossa(this.model);
    const vesti = new Map<THREE.Material, THREE.MeshStandardMaterial>(); // materiali propri, per lampeggiare da solo
    this.model.traverse(o => {
      const m = o as Maglia<THREE.MeshStandardMaterial>;
      if (!m.isMesh) return;
      if (!vesti.has(m.material)) vesti.set(m.material, m.material.clone());
      m.material = vesti.get(m.material);
    });
    this.materiali = [...vesti.values()];
    this.luci = this.materiali.map(m => m.emissive.clone());
    this.mixer = new THREE.AnimationMixer(this.model);
    this.azioni = {} as typeof this.azioni;
    for (const c of CorpoWeeper.clip) {
      const a = this.azioni[c.name as AzioneWeeper] = this.mixer.clipAction(c);
      a.play().setEffectiveWeight(0);
    }
    this.azioni.Strike.paused = this.azioni.Open_Wings.paused = true; // queste le scorre chi le usa, con scorri
  }
  // Porta i pesi verso quelli richiesti (gli altri a zero) e fa avanzare le animazioni in ciclo.
  mostra(pesi: Partial<Record<AzioneWeeper, number>>, dt: number, rapidita = 9, battito = 1) {
    for (const { osso, p, q, s } of this.ritocchi) { osso.position.copy(p); osso.quaternion.copy(q); osso.scale.copy(s); }
    this.ritocchi = [];
    const { pesi: P } = this, nomi = Object.keys(this.azioni) as AzioneWeeper[], subito = !Object.keys(P).length;
    for (const n of nomi) P[n] = subito ? pesi[n] || 0 : damp(P[n], pesi[n] || 0, rapidita, dt);
    const somma = nomi.reduce((s, n) => s + P[n], 0) || 1;
    for (const n of nomi) this.azioni[n].setEffectiveWeight(P[n] / somma);
    this.azioni.Flight.timeScale = battito;
    this.mixer.update(dt);
  }
  scorri(n: AzioneWeeper, k: number) { const a = this.azioni[n]; a.time = clamp(k) * a.getClip().duration; } // k da 0 a 1
  ritocca(nome: string) {
    const osso = this.ossa.get(nome);
    this.ritocchi.unshift({ osso, p: osso.position.clone(), q: osso.quaternion.clone(), s: osso.scale.clone() });
    return osso;
  }
  // Zampe alternate; ampiezza da 0 a 1.
  passo(fase: number, ampiezza: number) {
    if (ampiezza < .01) return;
    for (const [s, k] of [['L', 1], ['R', -1]] as const) {
      const a = Math.sin(fase) * k * ampiezza, su = Math.max(0, Math.cos(fase) * k) * ampiezza;
      this.ritocca('Thigh.' + s).rotateX(a * .5 - su * .3);
      this.ritocca('Tarsus.' + s).rotateX(su * .7);
      this.ritocca('Foot.' + s).rotateX(-a * .5 - su * .4);
    }
    this.ritocca('Pelvis').position.y += Math.abs(Math.cos(fase)) * .07 * ampiezza;
  }
  // Durante l'affondo gira la testa verso p e allunga la lingua fin lì. Nell'animazione scende verso terra.
  tendi(p: V3, k: number) {
    if (k < .01) return;
    this.root.updateWorldMatrix(true, true);
    const testa = this.ritocca('Head'), lingua = this.ritocca('Tongue_01'), da = this.punto('Head'), verso = p.clone().sub(da);
    const punta = () => this.punto('Tongue_05').sub(da), gira = (quanto: number) => IK.ruota(testa, punta().normalize(), verso.clone().normalize(), quanto);
    gira(k);
    lingua.scale.y *= lerp(1, clamp((verso.length() - .5) / Math.max(.2, punta().length() - .5), 1, 9), k);
    lingua.updateWorldMatrix(false, true);
    gira(k); // allungandosi la lingua cambia direzione rispetto alla testa
  }
  punto(osso: string) { return this.ossa.get(osso).getWorldPosition(V()); }
  flash(v: number, c = 0xffffff) {
    if (v === this.fl) return;
    this.fl = v;
    this.materiali.forEach((m, i) => m.emissive.copy(this.luci[i]).lerp(col(c), v * .7));
  }
}
