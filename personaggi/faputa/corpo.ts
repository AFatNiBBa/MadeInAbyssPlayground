// Corpo di Faputa: scheletro di comando con quattro braccia e andatura a sei appoggi
const MODELLO_FAPUTA = {
  id: 'faputa', altezza: 1.87, scalaGiunti: .94,
  giunti: {
    hips: [null, 0, 1.25, -.17], torso: ['hips', 0, .07, 0], head: ['torso', 0, .74, .45], jaw: ['head', 0, -.07, .14],
    aL: ['torso', .22, .63, .23], eL: ['aL', .025082, -.454687, .02], bL: ['torso', .17, .4, .23], fL: ['bL', .043041, -.341355, .04],
    aR: ['torso', -.22, .63, .23], eR: ['aR', -.025082, -.454687, .02], bR: ['torso', -.17, .4, .23], fR: ['bR', -.043041, -.341355, .04],
    lL: ['hips', .13, .05, 0], kL: ['lL', .07, -.506, .3], lR: ['hips', -.13, .05, 0], kR: ['lR', -.07, -.506, .3]
  },
  riposo: { aL: [-.15, 0, .5], aR: [-.15, 0, -.5], bL: [-.3, 0, .22], bR: [-.3, 0, -.22], eL: [-.6], eR: [-.6], fL: [-.75], fR: [-.75] },
  spina: 'spine.001', testa: 'spine.006',
  coscia: (s: Lato) => 'thigh.' + s,
  arti: (s: Lato) => ({ a: 'upper_arm.' + s, e: 'forearm.' + s, l: 'thigh.' + s, k: 'shin.' + s, b: 'upper_arm2.' + s, f: 'forearm2.' + s }),
  divarico: { a: .34, e: .27, b: .025, f: .01 }, avanti: .19, // separa le due paia di braccia
  sistema(scene: THREE.Group, ossa: Map<string, THREE.Bone>) {
    // I vincoli IK del .blend non passano in glTF. Mantieni la posa di
    // riposo e le matrici inverse mentre ripristini la catena deformante.
    for (const s of ['L', 'R']) for (const [figlio, padre] of [['hand.' + s, 'forearm.' + s], ['hand2.' + s, 'forearm2.' + s], [`shin.${s}.001`, 'shin.' + s]])
      ossa.get(padre).attach(ossa.get(figlio));
    scene.rotation.y = Math.PI;
  },
  materiale(mesh: Maglia<THREE.MeshStandardMaterial> | THREE.SkinnedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>) {
    const { name, map, side } = mesh.material;
    // Il guscio nero duplicato per il contorno non segue bene le pieghe.
    if (name === 'outline') mesh.visible = false;
    else (mesh as THREE.Mesh).material = new THREE.MeshBasicMaterial({ name, map, side });
  }
} as Partial<ModelloCaricato> as ModelloCaricato;

class CorpoFaputa extends Corpo3D {
  appoggi: ReturnType<typeof preparaAppoggi>;
  constructor() { super(MODELLO_FAPUTA); }
  prepara(ossa: Map<string, THREE.Bone>) { this.appoggi = preparaAppoggi(this, this.model, ossa); }
  azzera() { this.appoggi.reset(); }
  rifinisci(p: Faputa, dt: number) { this.appoggi(p, this.perno, dt); }
}

// Porta le ossa nella posa accucciata del modello e appoggia mani e piedi al suolo o alle pareti
function preparaAppoggi(rig: CorpoFaputa, model: THREE.Group, bones: Map<string, THREE.Bone>) {
  const T = THREE, root = rig.root, pose = POSA_FAPUTA, Q = () => new T.Quaternion();
  const tracks = Object.entries(pose.bones).map(([name, data]) => {
    const b = bones.get(name);
    // I Damped Track degli occhi non sono esportati nel glTF.
    if (pose.eyes[name]) b.quaternion.fromArray(pose.eyes[name]).normalize();
    return { b, tail: name.startsWith('tail'), pos: V().fromArray(data),
      rot: Q().fromArray(data, 3).normalize(), size: V().fromArray(data, 7),
      rest: b.position.clone(), q: b.quaternion.clone(), s: b.scale.clone() };
  });
  const tail = bones.get('tail'), head = bones.get('spine.006');
  const tailFrame = model.quaternion.clone().multiply(Q().fromArray(pose.tail, 3));
  const neutral = Q();
  // Spalla, gomito, polso, x/z di appoggio, fase, alzata, apertura del gomito.
  // Le zampe centrali sostengono il busto mentre le posteriori spingono.
  const limbs = ([
    ['upper_arm.L', 'forearm.L', 'hand.L', .16, .76, .04, .143, -.40],
    ['upper_arm2.L', 'forearm2.L', 'hand2.L', .30, .33, .62, .093, .05],
    ['thigh.L', 'shin.L', 'shin.L.001', .32, -.24, .21, .115, .37],
    ['upper_arm.R', 'forearm.R', 'hand.R', -.265, .67, .54, .164, -.40],
    ['upper_arm2.R', 'forearm2.R', 'hand2.R', -.335, .24, .12, .098, .05],
    ['thigh.R', 'shin.R', 'shin.R.001', -.31, -.29, .71, .123, .37]
  ] as [string, string, string, number, number, number, number, number][]).map(([a, e, w, x, z, phase, h, bend], i) => {
    const [rot, drop] = pose.feet[w];
    return { a: bones.get(a), e: bones.get(e), w: bones.get(w), x, z, phase, h, bend,
      paw: model.quaternion.clone().multiply(Q().fromArray(rot)), drop, kind: i % 3 };
  });
  let motion = 0, cycle = 0, body = 0, offset: V3;
  const crawl = (p: Faputa, pivot: THREE.Group, dt: number) => {
    offset ??= model.position.clone();
    const z = p.striscio;
    if (!z || z.q < .01) { motion = body = cycle = 0; return; }
    const normal = UP.clone().applyQuaternion(root.quaternion);
    const tangent = p.vel.clone().addScaledVector(normal, -p.vel.dot(normal));
    const speed = tangent.length(), run = smooth(5, 18, speed);
    motion = damp(motion, smooth(.15, 2.4, speed), 16, dt);
    body = damp(body, p.atk ? 0 : 1, p.atk ? 36 : 20, dt);
    const low = smooth(.03, .98, z.q), crouch = low * body, walk = crouch * motion;
    const rate = Math.min(4.7, speed / (1.25 + run * .85));
    cycle = (cycle + dt * rate) % 1;
    const wave = cycle * TAU, bounce = -Math.cos(2 * wave) * (.019 + .023 * run) * walk;
    const scale = model.scale.x;
    // Conserva l'intera posa di partenza, comprese le asimmetrie del busto.
    pivot.quaternion.slerp(neutral, crouch);
    pivot.position.lerp(V(0, pose.center[1] * scale, 0), crouch);
    model.position.lerp(V(pose.center[0], .035 - pose.center[1], pose.center[2]).multiplyScalar(scale), crouch);
    pivot.position.x += .037 * Math.sin(wave) * walk;
    pivot.position.y += bounce - .055 * walk;
    pivot.rotation.z += .047 * Math.sin(wave + .4) * walk;
    pivot.rotation.y += .087 * Math.sin(wave - .5) * walk;
    for (const t of tracks) {
      const mix = t.tail ? low : crouch;
      t.b.position.lerp(t.pos, mix);
      t.b.quaternion.slerp(t.rot, mix);
      t.b.scale.lerp(t.size, mix);
    }
    head.rotation.z -= .038 * Math.sin(wave + .4) * walk;
    head.rotation.x += .035 * Math.cos(2 * wave - .6) * walk;
    const goal = root.getWorldQuaternion(Q()).multiply(tailFrame);
    const parent = tail.parent.getWorldQuaternion(Q());
    tail.quaternion.slerp(parent.invert().multiply(goal), low);
    tail.rotation.z += .055 * Math.sin(wave - 1.1) * walk;
    if (walk < .001) return;
    const forward = V(0, 0, 1).applyQuaternion(root.quaternion);
    const right = V(1, 0, 0).applyQuaternion(root.quaternion);
    const travel = speed > .12 ? tangent.normalize() : forward;
    const base = root.getWorldPosition(V()), probe = base.clone().addScaledVector(normal, .52);
    root.updateMatrixWorld(true);
    for (const l of limbs) {
      const step = passoFaputa(cycle, l.phase, l.kind, run);
      const side = Math.sign(l.x);
      const off = right.clone().multiplyScalar(l.x + side * .04 * step.lift)
        .addScaledVector(forward, l.z).addScaledVector(travel, step.reach);
      const hit = p.appoggio(probe, off, normal);
      const surface = hit?.n || normal;
      const target = (hit?.p || base.clone().add(off)).clone()
        .addScaledVector(surface, l.drop * scale + .005)
        .addScaledVector(normal, step.lift * l.h * (1 + .36 * run));
      // Quando si gira o cambia la pendenza, accorcia il passo sul piano
      // d'appoggio prima che l'IK sollevi una zampa fuori portata.
      const shoulder = l.a.getWorldPosition(V()), elbow = l.e.getWorldPosition(V());
      const reach = .988 * (shoulder.distanceTo(elbow) + elbow.distanceTo(l.w.getWorldPosition(V())));
      const flat = target.clone().sub(shoulder), altitude = flat.dot(surface);
      flat.addScaledVector(surface, -altitude);
      const span = Math.sqrt(Math.max(0, reach * reach - altitude * altitude));
      if (flat.lengthSq() > span * span) target.addScaledVector(flat, span / flat.length() - 1);
      const pole = right.clone().multiplyScalar(side).addScaledVector(normal, .64)
        .addScaledVector(forward, l.bend);
      // Risolvi fino al polso. Il palmo resta orientato verso la superficie
      // invece di ruotare con il gomito e piantare le dita nel pavimento.
      IK.arto(l.a, l.e, l.w.position, target, pole, walk);
      const paw = Q().setFromUnitVectors(normal, surface).multiply(root.quaternion).multiply(l.paw);
      const local = l.w.parent.getWorldQuaternion(Q()).invert().multiply(paw);
      l.w.quaternion.slerp(local, walk);
    }
  };
  crawl.reset = () => {
    if (offset) model.position.copy(offset);
    for (const t of tracks) {
      t.b.position.copy(t.rest);
      t.b.quaternion.copy(t.q);
      t.b.scale.copy(t.s);
    }
  };
  return crawl;
}

// Fase di appoggio più lunga per le mani centrali, recupero ad arco.
function passoFaputa(cycle: number, phase: number, kind: number, run: number) {
  const u = (cycle + phase) % 1;
  const support = [.65, .71, .67][kind] - .115 * run;
  const length = [.175, .155, .19][kind] * (1 + .23 * run);
  if (u < support) return { reach: length * (1 - 2 * u / support), lift: 0 };
  const t = (u - support) / (1 - support);
  return { reach: length * (2 * smooth(0, 1, t) - 1), lift: Math.sin(Math.PI * t)**2 };
}
