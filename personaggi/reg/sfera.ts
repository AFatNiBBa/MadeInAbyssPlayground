// Inceneritore in sovraccarico: una sfera cresce dal palmo in ogni direzione, sbianca e collassa.
// Quanto si trova al suo interno viene distrutto. Reg resta fermo finché non è finita.
const RAGGIO_SFERA = 31.92;
const FINE_SFERA = 3.32, PIENA_SFERA = 2.25; // con la ricarica istantanea si ferma piena finché si tiene il tasto

class Sfera {
  o: V3; pos: V3; ground: boolean; tieni: boolean; lampo: boolean; sal: number; indice: number; fx: number; eta: number; tempo: number;
  blocchi: number[][]; mesh: MagliaShader; luce: THREE.PointLight; aura: THREE.ShaderMaterial;
  constructor(p: Reg, o: V3) {
    this.o = o.clone();
    this.pos = p.pos.clone();
    this.ground = p.ground;
    this.sal = p.sal || 0;
    this.tempo = this.eta = this.fx = this.indice = 0;
    this.tieni = p.tieniFascio;
    this.blocchi = this.trovaBlocchi();
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), materialeSfera());
    this.mesh.renderOrder = 3;
    this.luce = new THREE.PointLight(0xffc329, 1, 1, 1.5);
    this.mesh.add(this.luce);
    this.aura = auraDorata(this.mesh, true);
    this.mesh.position.copy(o);
    this.mesh.scale.setScalar(.18);
    G.scene.add(this.mesh);
    p.beamA.visible = p.beamB.visible = false;
    p.vel.set(0, 0, 0);
    p.slancio = null;
    p.dashT = 0;
    p.mode = 'norm';
    Snd.play('faroFire');
    FX.sprite(o, 4, 0xffde41, .28, 'glow');
    G.shake(.42);
  }
  libera() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.aura.dispose();
    this.luce.dispose();
  }
  static fase(t: number) {
    const collasso = smooth(2.77, FINE_SFERA, t);
    return { blu: smooth(.38, 1.92, t), bianco: smooth(2.36, 2.78, t), collasso, r: (.18 + (RAGGIO_SFERA - .18) * smooth(0, 2.14, t)) * (1 - collasso) };
  }
  // Ordina una sola volta le celle raggiungibili, anche nelle mappe Esplora: [distanza, indice]
  trovaBlocchi() {
    const { o } = this, lista = [], max = RAGGIO_SFERA + .95;
    if (!World.aperto) World.blocks.forEach((b, i) => {
      if (b.on && b.p.distanceTo(o) <= max) lista.push([b.p.distanceTo(o), i]);
    });
    else {
      const E = Esplora, H = E.NX / 2, da = (v: number) => Math.floor((v - max) / 2), a = (v: number) => (v + max) / 2;
      for (let y = Math.max(2, da(o.y)); y <= a(o.y); y++) for (let z = da(o.z); z <= a(o.z); z++) for (let x = da(o.x); x <= a(o.x); x++) {
        const i = E.id(x + H, y, z + H);
        if (i < 0 || !E.T[i]) continue;
        const d = Math.hypot(x * 2 + 1 - o.x, y * 2 + 1 - o.y, z * 2 + 1 - o.z);
        if (d <= max) lista.push([d, i]);
      }
    }
    return lista.sort((a, b) => a[0] - b[0]);
  }

  passo(p: Reg, dt: number) {
    this.eta += dt;
    this.tieni = this.tieni && p.tieniFascio;
    this.tempo = Math.min(this.tempo + dt, this.tieni ? PIENA_SFERA : FINE_SFERA);
    // Distruggendo il pavimento, Esplora tenta di scendere un gradino
    // e compensa alzando il modello. Conserva anche l'appoggio di partenza.
    p.pos.copy(this.pos);
    p.sal = this.sal;
    p.ground = this.ground;
    p.vel.set(0, 0, 0);
    p.inv = Math.max(p.inv, .08);
    if (this.tempo >= FINE_SFERA) return this.termina(p);
    const { r, blu, bianco, collasso } = Sfera.fase(this.tempo), { luce } = this, u = this.mesh.material.uniforms;
    this.mesh.scale.setScalar(r);
    u.tempo.value = this.eta;
    u.blu.value = blu;
    u.bianco.value = bianco;
    luce.color.setRGB(1 - blu * .85 + bianco * .85, .65 + blu * .15 + bianco * .2, .04 + .96 * blu);
    luce.intensity = 8 + Math.pow(r, 1.5) * 2;
    luce.distance = r * 1.8 + 4;
    G.dark = .18 + .24 * blu;
    if (collasso === 0) this.investi(r);
    this.fx -= dt;
    if (this.fx <= 0 && r > .55) { this.fx = .065; this.effetti(r, blu, collasso); }
    if (bianco > 0 && !this.lampo) {
      this.lampo = true;
      FX.sprite(this.o, 2 * RAGGIO_SFERA, 0x91edff, .47, 'glow');
      Snd.play('heavy');
    }
  }
  termina(p: Reg) {
    this.libera();
    FX.sprite(this.o, 3.8, 0xffffff, .24);
    FX.sprite(this.o, 8, 0x81dfff, .44, 'glow');
    FX.burst(this.o, 36, 0xbafaff, 11, { life: .5, size: .16 });
    G.shake(.44);
    p.sparo = null;
  }
  investi(r: number) {
    const { o, blocchi } = this;
    let fumi = 0;
    while (this.indice < blocchi.length && blocchi[this.indice][0] <= r + .95) {
      const b = World.remove(blocchi[this.indice++][1], false);
      if (b?.p && fumi < 4) { cenere(b.p); fumi++; }
    }
    for (const e of [...G.enemies]) {
      if (e.dead) continue;
      const c = e.center();
      if (c.distanceTo(o) > r + e.radius) continue;
      cenere(c);
      e.dissolvi();
    }
    G.shots = G.shots.filter(s => {
      if (s.pos.distanceTo(o) > r + (s.r || 0)) return true;
      s.mesh.removeFromParent();
      return false;
    });
    G.rings = G.rings.filter(onda => {
      const dr = Math.hypot(onda.p.x - o.x, onda.p.z - o.z) - onda.r;
      if (Math.hypot(dr, onda.p.y - o.y) > r) return true;
      onda.m.removeFromParent();
      return false;
    });
  }
  effetti(r: number, blu: number, collasso: number) {
    const { o } = this, w = .018 + .003 * r;
    for (let i = 0; i < 5; i++) {
      const a = randDir(), b = V().crossVectors(a, Math.abs(a.y) > .9 ? V(1, 0, 0) : UP).normalize();
      const punto = (t: number) => o.clone().addScaledVector(a, r * Math.cos(t)).addScaledVector(b, r * Math.sin(t));
      const da = punto(0), mezzo = punto(.29);
      FX.bolt(da, mezzo, 0x3c88ff, w, .14);
      FX.bolt(mezzo, punto(.58), 0xc0eeff, w * .72, .11);
      if (i % 2 === 0) FX.bolt(mezzo, punto(.44).addScaledVector(a, r * .13), 0x6daaff, w * .55, .1);
      FX.glow.emit(da, a.clone().multiplyScalar((collasso > 0 ? -1 : 1) * rand(5, 16)), .36, .18 + r * .015, blu > .7 ? 0x9afaff : 0xffda45);
      if (collasso > 0 || r <= 2) continue;
      const v = b.clone().multiplyScalar(rand(5, 10)).addScaledVector(a, 7);
      for (let j = 0; j < 4; j++) FX.dust.emit(punto(-j * .012), v, .39, rand(.3, 1.1) + r * .032, 0x443c48, { grow: .65, a: .72 });
    }
  }
}

function materialeSfera() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { tempo: { value: 0 }, blu: { value: 0 }, bianco: { value: 0 } },
    vertexShader: `
      varying vec3 p;
      varying vec3 vista;
      varying vec3 n;
      void main(){
        p=position;
        n=normalMatrix*normal;
        vec4 v=modelViewMatrix*vec4(position,1.);
        vista=-v.xyz;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: NOISE +`
      uniform float tempo,blu,bianco;
      varying vec3 p;
      varying vec3 vista;
      varying vec3 n;
      void main(){
        vec3 q=normalize(p);
        float bordo=1.-abs(dot(normalize(n),normalize(vista)));
        float onda=fbm(q.xy*3.8+q.z*1.7+vec2(.31,-.68)*tempo);
        float nube=fbm(q.zy*7.+onda*2.7+q.x*2.+vec2(-.49,.22)*tempo);
        float vapore=smoothstep(.35,.76,nube+.18*onda);
        float corona=smoothstep(.46,.97,bordo+.15*(nube-.5));
        float vena=pow(1.-abs(sin(q.y*13.+onda*6.-tempo*3.)),6.);
        vec3 oro=mix(vec3(1.,.32,.006),vec3(1.,1.,.24),.32+.68*vapore);
        vec3 gelo=mix(vec3(.012,.14,.82),vec3(.39,.92,1.),vapore);
        vec3 c=mix(oro,gelo,blu);
        c+=vec3(.58,.8,1.)*(vena*.28+pow(vapore,4.)*.52)*blu;
        c=mix(c,mix(vec3(1.,.45,.04),vec3(.7,1.,1.),blu*blu),corona);
        c=mix(c,vec3(1.),bianco);
        float a=mix(.96,.14+.32*vapore+.45*corona,blu);
        a=mix(a,1.,bianco);
        gl_FragColor=vec4(c,gl_FrontFacing?a:a*.38);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}
