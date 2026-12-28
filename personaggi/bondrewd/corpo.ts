// Corpo di Bondrewd: scheletro di comando, coda, lembi del mantello, ugello di Far Caress
const MODELLO_BONDREWD = {
  id: 'bondrewd', altezza: 2.45, scalaGiunti: .86,
  giunti: {
    hips: [null, 0, 1.72, 0], torso: ['hips', 0, .04, 0], head: ['torso', 0, .66, 0],
    aL: ['torso', .19, .45, -.02], eL: ['aL', -.000902, -.392702, 0], lL: ['hips', .08, -.22, 0], kL: ['lL', 0, -.594, 0],
    aR: ['torso', -.19, .45, -.02], eR: ['aR', .000902, -.392702, 0], lR: ['hips', -.08, -.22, 0], kR: ['lR', 0, -.594, 0]
  },
  riposo: { aL: [0, 0, .3], aR: [0, 0, -.3], eL: [-.35], eR: [-.35] },
  spina: 'spine lower', testa: 'head neck upper',
  coscia: (s: Lato) => `leg ${LATO[s]} thigh`,
  arti: (s: Lato) => ({ a: `arm ${LATO[s]} shoulder 2`, e: `arm ${LATO[s]} elbow`, l: `leg ${LATO[s]} thigh`, k: `leg ${LATO[s]} knee` }),
  divarico: { a: .1, e: .09 },
  materiale({ material: m }: Maglia<THREE.MeshStandardMaterial>) {
    if (!m.name.startsWith('38_mesh')) return; // visiera e lame accese
    m.emissive.setHex(0xb347ff);
    m.emissiveIntensity = 1.8;
  }
} as Partial<ModelloCaricato> as ModelloCaricato;
const LATO = { L: 'left', R: 'right' };

class CorpoBondrewd extends Corpo3D {
  mantello: (p: Bondrewd, passo: number, dt: number) => void; farCaress: UgelloFarCaress; reliquie: THREE.Group; visiera: THREE.Group;
  constructor() {
    super(MODELLO_BONDREWD);
    // punti da cui partono le reliquie e il raggio
    this.reliquie = new THREE.Group();
    this.reliquie.position.set(-.44, .74, -.1);
    this.reliquie.scale.setScalar(.78);
    this.j.torso.add(this.reliquie);
    this.visiera = new THREE.Group();
    this.visiera.position.set(.071, .205, .15);
    this.j.head.add(this.visiera);
  }
  prepara(ossa: Map<string, THREE.Bone>) {
    this.mantello = preparaMantello(ossa);
    this.farCaress = new UgelloFarCaress(ossa);
  }
  ondeggia(p: Bondrewd, passo: number) {
    this.perno.position.x += .048 * passo * Math.sin(p.phase);
    this.perno.rotation.y += .14 * passo * Math.sin(p.phase);
    this.perno.rotation.z += .06 * passo * Math.cos(p.phase);
  }
  rifinisci(p: Bondrewd, dt: number, passo: number) {
    this.mantello(p, passo, dt);
    this.farCaress.aggiorna(p, dt);
  }
  libera() { super.libera(); this.farCaress.libera(); }
}

// Gli assi locali delle ossa di Bondrewd non coincidono con quelli del gioco.
// Riporta gli assi del personaggio nello spazio del genitore in posa neutra.
function preparaMantello(bones: Map<string, THREE.Bone>) {
  const q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ');
  function channel(name: string) {
    const bone = bones.get(name), rest = bone.quaternion.clone();
    const frame = bone.parent.getWorldQuaternion(new THREE.Quaternion()), inv = frame.clone().invert();
    return (x: number, y: number, z = 0) => {
      q.setFromEuler(e.set(x, y, z, 'YXZ'));
      bone.quaternion.copy(inv).multiply(q).multiply(frame).multiply(rest);
    };
  }
  const tail = Array.from({ length: 8 }, (_, i) => channel('tail 0' + (i + 1)));
  const panels: { rotate: (x: number, y: number, z?: number) => void; sign: number; depth: number; weight: number }[] = [];
  for (const side of ['left', 'right']) for (const strip of ['a', 'b', 'c'])
    for (let i = 1; i <= 3; i++) panels.push({ rotate: channel('skirt ' + side + ' ' + strip + ' ' + i),
      sign: side === 'left' ? 1 : -1, depth: i, weight: strip === 'b' ? .72 : 1 });
  let turn = 0, last: number, whip = 0;
  return (p: Bondrewd, speed: number, dt: number) => {
    const t = G.time, phase = p.phase;
    turn = damp(turn, clamp(angDiff(last ?? p.face, p.face) / Math.max(.001, dt), -5, 5), 9, dt);
    last = p.face;
    const hit = p.atk?.name === 'tail' ? Math.sin(Math.PI * clamp(p.atk.t / p.atk.dur)) : 0;
    whip = damp(whip, hit, 22, dt);
    tail.forEach((rotate, i) => {
      const wave = t * 2.25 + phase * .14 - i * .68;
      const yaw = (.12 + speed * .04) * Math.sin(wave) + .038 * turn + whip * .26 * Math.cos(i * .38);
      // Solleva la punta e piega la catena lateralmente anziché torcerla.
      rotate((i === 0 ? .12 : .032) + .023 * Math.cos(wave) + whip * .036, yaw);
    });
    for (const { rotate, sign, depth, weight } of panels) {
      const step = Math.sin(phase - .24 * (depth - 1)) * speed * sign;
      rotate(weight * step * (depth === 1 ? .60 : .14) - .035 * speed,
        sign * .03 * speed, sign * (.025 + .055 * Math.abs(step)));
    }
  };
}
