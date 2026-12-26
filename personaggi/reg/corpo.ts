/* Corpo di Reg: scheletro di comando, avambracci che si staccano lungo i cavi, masso sulle mani,
   aspetto in sovraccarico e posa del cannone nel palmo destro. */
const MODELLO_REG = {
  id: 'reg', altezza: 1.94, scalaRadice: .92,
  giunti: {
    hips: [null, 0, .8, -.03], torso: ['hips', 0, .17, 0], head: ['torso', 0, .45, -.01],
    aL: ['torso', .2, .28, -.05], eL: ['aL', .001386, -.233769, -.03], lL: ['hips', .135, -.06, 0], kL: ['lL', .045, -.29, -.005],
    aR: ['torso', -.2, .28, -.05], eR: ['aR', -.001386, -.233769, -.03], lR: ['hips', -.135, -.06, 0], kR: ['lR', -.045, -.29, -.005]
  },
  riposo: { aL: [0, 0, .24], aR: [0, 0, -.24], eL: [-.3], eR: [-.3] },
  spina: 'spine.001', testa: 'spine.006',
  coscia: (s: Lato) => 'thigh.' + s,
  arti: (s: Lato) => ({ a: 'upper_arm.' + s, e: 'forearm.' + s, l: 'thigh.' + s, k: 'shin.' + s }),
  // verso l'osso successivo: le direzioni esportate non tengono conto dei guanti
  verso: (ossa: Map<string, THREE.Bone>, osso: THREE.Bone, g: string, s: string) => ossa.get({ a: 'forearm.', e: 'hand.', l: 'shin.', k: 'foot.' }[g] + s).getWorldPosition(V()).sub(osso.getWorldPosition(V())).normalize(),
  divarico: { a: .23, e: .12, l: .055, k: .025 },
  sistema(scene: THREE.Group, ossa: Map<string, THREE.Bone>, punto: (nome: string) => V3) {
    separaTessuto(scene, ossa);
    // Il modello è inclinato anche in posa di riposo: raddrizzalo.
    const x = punto('thigh.L').sub(punto('thigh.R')).normalize(), y = punto('spine.006').sub(punto('spine'));
    const z = V().crossVectors(x, y).normalize();
    y.crossVectors(z, x).normalize();
    scene.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)).invert();
  }
} as Partial<ModelloCaricato> as ModelloCaricato;

// La tuta ha alcuni pesi residui sull'avambraccio. Trasferiscili
// all'omero prima di clonare il modello. Nessuna modifica al .blend.
function separaTessuto(scene: THREE.Group, ossa: Map<string, THREE.Bone>) {
  scene.traverse(o => {
    const m = o as THREE.SkinnedMesh<THREE.BufferGeometry, THREE.Material>;
    if (!m.isSkinnedMesh || !/^Cloth/.test(m.material.name)) return;
    const giunti = m.skeleton.bones, pesi = m.geometry.attributes.skinIndex;
    for (const s of ['L', 'R']) {
      const avambraccio = ossa.get('forearm.' + s), omero = giunti.indexOf(ossa.get('upper_arm.' + s));
      const sposta = giunti.map((b: THREE.Bone) => { while (b && b !== avambraccio) b = b.parent as THREE.Bone; return !!b; });
      for (let i = 0; i < pesi.count; i++) for (let c = 0; c < 4; c++) if (sposta[pesi.getComponent(i, c)]) pesi.setComponent(i, c, omero);
    }
    pesi.needsUpdate = true;
  });
}

const ruotaNelMondo = (o: THREE.Object3D) => o.getWorldQuaternion(new THREE.Quaternion());
const base = (x: V3, y: V3, z: V3) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));

class CorpoReg extends Corpo3D {
  arti: Arto[]; piedi: Piede[]; materiali: Vestito[]; oscuro: boolean; cannone: Cannone;
  constructor() { super(MODELLO_REG); }
  completa(ossa: Map<string, THREE.Bone>) {
    this.preparaBraccia(ossa);
    this.preparaPiedi(ossa);
    this.preparaOmbra();
    this.preparaCannone(ossa);
  }
  azzera() { for (const { f, home, passacavo } of this.arti) { f.position.copy(home); passacavo.visible = false; } }
  rifinisci(p: Reg) {
    this.vesti(p.sovraccarico && p.hp > 0);
    this.appoggiaPiedi(p);
    const o = this.puntaCannone(p.sparo);
    if (o) p.dalPalmo(o);
  }
  libera() {
    super.libera();
    for (const { ombra } of this.materiali) ombra.dispose();
    for (const aggiunto of [this.cannone.luce, ...this.arti.map(a => a.passacavo)]) aggiunto.traverse(o => {
      (o as THREE.Mesh).geometry?.dispose();
      ((o as THREE.Mesh).material as THREE.Material)?.dispose();
    });
  }

  // ---- braccia: l'avambraccio trasla con tutti i suoi discendenti (polso, dita e sportelli) ----
  preparaBraccia(ossa: Map<string, THREE.Bone>) {
    const acciaio = new THREE.MeshStandardMaterial({ color: 0x938776, metalness: .65, roughness: .31 });
    this.arti = (['L', 'R'] as const).map(s => {
      const f = ossa.get('forearm.' + s), hand = ossa.get('hand.' + s);
      // Il perno è dentro la forcella del gomito. Un passacavo arrotondato
      // riempie la forcella anche quando il filo arriva di sbieco.
      const passacavo = new THREE.Group(), collo = new THREE.Mesh(new THREE.CylinderGeometry(.076, .056, .16, 16), acciaio);
      collo.position.y = .045;
      passacavo.add(new THREE.Mesh(new THREE.SphereGeometry(.084, 16, 12), acciaio), collo);
      passacavo.visible = false;
      f.add(passacavo);
      return {
        s, f, hand, passacavo, omero: ossa.get('upper_arm.' + s), home: f.position.clone(),
        asse: hand.position.clone().normalize(), reach: this.scala * (hand.position.length() + .3) // dal gomito alla punta delle dita
      };
    });
  }
  // La fisica fornisce il punto di contatto della mano, non quello del gomito.
  braccia(p: Reg) {
    this.root.updateMatrixWorld(true);
    const appoggi = p.held && this.appoggiMasso(p.held);
    for (const arto of this.arti) {
      arto.passacavo.visible = false;
      if (appoggi) this.sorreggi(arto, p.held.mesh, appoggi[arto.s], p.cavi[arto.s]);
      else this.stendi(arto, p);
    }
  }
  stendi({ s, f, home, asse, reach, passacavo }: Arto, p: Reg) {
    const cavo = p.cavi[s], start = f.parent.localToWorld(home.clone()), lancia = p.hook && p.tiro === s, dir = V(), end = V();
    const presa = this.presaChiusa(p, s);
    let path: V3[];
    if (p.hp > 0 && presa) path = avvolgi(presa, start, reach, cavo.n, dir);
    else if (p.hp > 0 && p.sovraccarico && p.mode !== 'ride' && !p.sparo && !lancia) {
      path = p.spirale(s, start, cavo.n);
      dir.subVectors(path[cavo.n], path[cavo.n - 1]).normalize();
    } else {
      const distanza = lancia ? dir.subVectors(p.hook.pos, start).length() : 0;
      if (distanza <= reach + .001) { cavo.hide(); return; }
      end.copy(p.hook.pos).addScaledVector(dir.divideScalar(distanza), -reach);
    }
    if (path) end.copy(path[cavo.n]);
    const q = ruotaNelMondo(f);
    f.quaternion.setFromUnitVectors(asse.clone().applyQuaternion(q), dir).multiply(q).premultiply(ruotaNelMondo(f.parent).invert());
    f.position.copy(f.parent.worldToLocal(end.clone()));
    passacavo.visible = true;
    f.updateMatrixWorld(true);
    cavo.draw(start, end, (path && p.sovraccarico ? .064 : .054) * this.scala, path, p.sovraccarico);
  }
  presaChiusa(p: Reg, s: string) { // cavo avvolto attorno a un nemico con il braccio s
    return [p.presaSella, p.hook].find(h => h?.braccio === s && h.e && !h.e.dead && (h.st === 'stuck' || h === p.presaSella));
  }

  // ---- masso sollevato ----
  // Misura una volta i due punti di contatto sulla faccia inferiore del masso.
  // I punti sono locali al masso, quindi non scivolano quando Reg si gira.
  appoggiMasso(held: MassoInMano) {
    const m = held.mesh, { root, scala } = this;
    if (!held.appoggi) {
      const g = m.geometry;
      if (!g.boundingBox) g.computeBoundingBox();
      const box = g.boundingBox, c = box.getCenter(V()), fondo = box.min.y * m.scale.y;
      const largo = Math.min(.31, (box.max.x - box.min.x) * m.scale.x * .24);
      m.position.set(0, 0, 0);
      m.quaternion.identity();
      m.updateMatrixWorld(true);
      held.appoggi = {} as Record<Lato, V3>;
      for (const s of ['L', 'R'] as const) {
        const da = V(c.x * m.scale.x + (s === 'L' ? 1 : -1) * largo, fondo - 1, c.z * m.scale.z);
        const hit = new THREE.Raycaster(da, UP).intersectObject(m, false)[0];
        held.appoggi[s] = hit ? hit.point.clone() : da.setY(fondo);
      }
    }
    m.quaternion.copy(root.quaternion);
    // Limite comune ai due polsi, tenendo conto dell'asimmetria della pietra.
    let quota = Infinity;
    for (const { s, omero, f, hand, home } of this.arti) {
      f.position.copy(home);
      const [spalla, gomito, polso] = [omero, f, hand].map(o => root.worldToLocal(o.getWorldPosition(V())));
      const lungo = (spalla.distanceTo(gomito) + gomito.distanceTo(polso)) * .987, punto = held.appoggi[s];
      const dx = punto.x - spalla.x, dz = punto.z + .12 - .0705 * scala - spalla.z;
      quota = Math.min(quota, spalla.y + Math.sqrt(Math.max(0, lungo ** 2 - dx ** 2 - dz ** 2)) + .028 * scala - punto.y);
    }
    m.position.copy(V(0, quota, .12).applyMatrix4(root.matrixWorld));
    m.updateMatrixWorld(true);
    return held.appoggi;
  }
  sorreggi({ s, f, home, hand, omero }: { s: string; f: THREE.Bone; home: V3; hand: THREE.Bone; omero: THREE.Bone }, mesh: Maglia<THREE.MeshToonMaterial>, punto: V3, cavo: CavoReg) {
    const q = this.root.quaternion, segno = s === 'L' ? 1 : -1, asse = (x: number, y: number, z: number) => V(x, y, z).applyQuaternion(q);
    const up = asse(0, 1, 0), avanti = asse(0, 0, 1);
    f.position.copy(home);
    cavo.hide();
    const polso = punto.clone().applyQuaternion(q).add(mesh.position).addScaledVector(up, -.028 * this.scala).addScaledVector(avanti, -.0705 * this.scala);
    IK.arto(omero, f, hand.position, polso, asse(segno, 0, 0).addScaledVector(avanti, .35));
    // Palmi rivolti in alto, dita in avanti.
    const x = up.multiplyScalar(segno);
    hand.quaternion.copy(ruotaNelMondo(f).invert()).multiply(base(x, avanti, V().crossVectors(x, avanti)));
    f.updateMatrixWorld(true);
  }

  // ---- piedi piatti a terra quando è accucciato o in groppa ----
  preparaPiedi(ossa: Map<string, THREE.Bone>) {
    this.piedi = ['foot.L', 'foot.R'].map(n => {
      const osso = ossa.get(n);
      return { osso, q: osso.quaternion.clone(), mondo: ruotaNelMondo(osso), altezza: this.root.worldToLocal(osso.getWorldPosition(V())).y };
    });
  }
  appoggiaPiedi(p: Reg) {
    const vivo = p.hp > 0, scarica = p.sovraccarico && vivo;
    if (!scarica && !(p.mode === 'ride' && vivo)) {
      for (const { osso, q } of this.piedi) osso.quaternion.copy(q);
      return;
    }
    this.perno.position.y = this.posto.y;
    this.perno.quaternion.identity();
    // Appoggio calcolato lungo la verticale locale anche alla parete.
    let quota = Infinity;
    for (const { osso, mondo, altezza } of this.piedi) {
      osso.quaternion.copy(ruotaNelMondo(osso.parent).invert()).multiply(this.root.quaternion).multiply(mondo);
      quota = Math.min(quota, this.root.worldToLocal(osso.getWorldPosition(V())).y - altezza);
    }
    if (!scarica || !p.disteso) this.perno.position.y -= quota;
  }

  // ---- aspetto in sovraccarico: corpo scuro, iridi ad anello luminoso ----
  preparaOmbra() {
    this.materiali = [];
    this.oscuro = false;
    this.model.traverse(q => {
      const o = q as Maglia<THREE.MeshStandardMaterial>;
      if (!o.isMesh || !o.material?.color) return;
      const normale = o.material, ombra = normale.clone();
      ombra.color.multiplyScalar(.072);
      ombra.emissive?.multiplyScalar(.08);
      if (['Pupil', 'WhiteEyes', 'ColorEyes'].includes(normale.name)) {
        ombra.color.setHex(0x020108);
        ombra.emissive?.setHex(0);
        ombra.metalness = 0;
        ombra.roughness = 1;
      }
      if (normale.name === 'ColorEyes') irideAnello(o.geometry, ombra);
      this.materiali.push({ o, normale, ombra });
    });
  }
  vesti(oscuro: boolean) {
    if (oscuro === this.oscuro) return;
    this.oscuro = oscuro;
    for (const { o, normale, ombra } of this.materiali) o.material = oscuro ? ombra : normale;
  }

  // ---- cannone ----
  // L'asse della canna è -X nel sistema locale di hand.R. Il centro della
  // superficie HandCannon è misurato nel GLB, indipendentemente dalla scala.
  preparaCannone(ossa: Map<string, THREE.Bone>) {
    const osso = (n: string) => ossa.get(n), hand = osso('hand.R'), sinistra = osso('hand.L');
    const luce = new THREE.Mesh(new THREE.SphereGeometry(.037, 16, 10), new THREE.MeshBasicMaterial({ color: 0xffcb58, toneMapped: false }));
    const bocca = V(-.028, .0705, .002);
    luce.position.copy(bocca);
    luce.visible = false;
    hand.add(luce);
    const dita: DitoCannone[] = [];
    ['thumb', 'index', 'middle', 'ring', 'pinky'].forEach((nome, i) => [1, 2, 3].forEach(n => {
      const dito = osso(nome + n + '.R'), figlio = dito?.children.find(c => (c as THREE.Bone).isBone);
      if (figlio) dita.push({
        osso: dito, asse: figlio.position.clone().normalize(), riposo: dito.quaternion.clone(),
        verso: V(-.12, 1, n === 1 ? [1.65, .58, .17, -.23, -.76][i] : 0).normalize()
      });
    }));
    this.cannone = {
      luce, bocca, dita, hand, sinistra, braccio: osso('upper_arm.R'), gomito: osso('forearm.R'), braccioS: osso('upper_arm.L'), gomitoS: osso('forearm.L'),
      riposo: hand.quaternion.clone(), riposoS: sinistra.quaternion.clone()
    };
  }
  // Palmo destro verso il bersaglio, mano sinistra a sostegno. Restituisce il punto da cui esce il raggio.
  puntaCannone(sparo: Sparo | null) {
    const { luce, bocca, dita, hand, sinistra, braccio, gomito, braccioS, gomitoS, riposo, riposoS } = this.cannone;
    hand.quaternion.copy(riposo);
    sinistra.quaternion.copy(riposoS);
    for (const f of dita) f.osso.quaternion.copy(f.riposo);
    luce.visible = !!sparo;
    if (!sparo?.d) return null;
    const { d } = sparo, k = sparo.partito ? 1 : smooth(0, .19, sparo.t), wp = (b: THREE.Bone) => b.getWorldPosition(V());
    const destra = V().crossVectors(d, UP).normalize(), up = V().crossVectors(destra, d).normalize();
    const punta = (b: THREE.Bone, fine: THREE.Bone, verso: V3) => IK.ruota(b, wp(fine).sub(wp(b)).normalize(), verso.normalize(), k);
    const orienta = (b: THREE.Bone, q: THREE.Quaternion) => {
      b.quaternion.slerp(ruotaNelMondo(b.parent).invert().multiply(q), k);
      b.updateWorldMatrix(false, true);
    };
    // Lieve flessione del gomito, con il braccio destro davanti alla spalla.
    punta(braccio, gomito, d.clone().addScaledVector(up, -.18).addScaledVector(destra, -.13));
    punta(gomito, hand, d.clone().addScaledVector(up, .17));
    const palmo = base(d.clone().negate(), up, destra.clone().negate());
    orienta(hand, palmo);
    for (const { osso, asse, verso } of dita) IK.ruota(osso, asse.clone().applyQuaternion(ruotaNelMondo(osso)), verso.clone().applyQuaternion(palmo), k);
    const sostegno = wp(gomito).lerp(wp(hand), .19).addScaledVector(up, -.074);
    IK.arto(braccioS, gomitoS, sinistra.position, sostegno, destra.clone().negate().addScaledVector(up, -.65), k);
    // Palmo sinistro sotto l'avambraccio, dita rivolte verso l'esterno.
    orienta(sinistra, base(up, destra, d));
    if (!sparo.partito) luce.scale.setScalar(1 + clamp(sparo.t / CARICA) * .65);
    return hand.localToWorld(bocca.clone());
  }
}

// Coordinate dell'iride nello spazio di riposo, prima dello skinning, per disegnarvi un anello.
function irideAnello(geo: THREE.BufferGeometry, m: THREE.MeshStandardMaterial) {
  const a = geo.attributes.position, occhi = [new THREE.Box3(), new THREE.Box3()], v = V(), q = V();
  geo.computeBoundingBox();
  const mezzo = geo.boundingBox.getCenter(V()).x, occhio = (i: number) => occhi[+(v.fromBufferAttribute(a, i).x > mezzo)];
  for (let i = 0; i < a.count; i++) occhio(i).expandByPoint(v);
  const uv = new THREE.BufferAttribute(new Float32Array(a.count * 2), 2);
  for (let i = 0; i < a.count; i++) {
    occhio(i).getParameter(v, q);
    uv.setXY(i, 2 * q.x - 1, 2 * q.y - 1);
  }
  geo.setAttribute('iride', uv);
  m.onBeforeCompile = (shader: THREE.WebGLProgramParametersWithUniforms) => {
    shader.vertexShader = 'attribute vec2 iride; varying vec2 occhio;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nocchio=iride;');
    shader.fragmentShader = 'varying vec2 occhio;\n' + shader.fragmentShader.replace('#include <opaque_fragment>',
      'float bordo=abs(length(occhio)-.84); outgoingLight=vec3(.001)+vec3(.91,.97,1.)*(3.*exp(-bordo*26.)+.55*exp(-bordo*7.));\n#include <opaque_fragment>');
  };
}

// Percorso del cavo attorno a un nemico. Il tratto finale è l'avambraccio: la corda termina al gomito
// e la distanza fra gomito e prima spira è esattamente la lunghezza fino alla mano. dir riceve il verso della mano.
function avvolgi(h: Gancio, start: V3, reach: number, n: number, dir: V3) {
  const c = h.e.center(), r = Math.max(h.e.radius * 1.04, reach * .8), asse = start.clone().sub(c).normalize();
  if (asse.lengthSq() < .001) asse.set(0, 0, 1);
  const lato = V().crossVectors(Math.abs(asse.y) > .92 ? V(0, 0, 1) : UP, asse).normalize();
  if (h.braccio === 'L') lato.negate();
  const angolo = TAU - 2 * Math.asin(reach / (2 * r)), giro = angolo * smooth(0, 1, h.giro);
  const punto = (a: number) => c.clone().addScaledVector(asse, r * Math.cos(a)).addScaledVector(lato, r * Math.sin(a));
  const ingresso = punto(0), path = [], m = Math.floor(n / 3);
  dir.subVectors(punto(giro + TAU - angolo), punto(giro)).normalize();
  const lasco = h.legato ? Math.min(1.4, Math.max(0, h.len - start.distanceTo(c)) * .32) : 0;
  for (let i = 0; i <= n; i++) {
    const v = i < m ? start.clone().lerp(ingresso, i / m) : punto(giro * (i - m) / (n - m));
    if (i < m) v.y -= lasco * Math.sin(Math.PI * i / m);
    path.push(v);
  }
  return path;
}
