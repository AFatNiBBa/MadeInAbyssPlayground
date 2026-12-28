// sasso scheggiato: poliedro irregolare a facce piane
const scheggia = (n: number, d = 0) => { const g = new THREE.IcosahedronGeometry(.62, d), p = g.attributes.position, m: Dizionario<number> = {}; let s = 91 + n * 37; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(2)).join(), z = m[k] || (m[k] = .72 + r() * .5); p.setXYZ(i, p.getX(i) * z, p.getY(i) * z, p.getZ(i) * z); } g.computeVertexNormals(); return g; };
class Particles {
  n: number; i: number; d: Granello[]; geo: THREE.BufferGeometry; p: Float32Array; c: Float32Array; s: Float32Array; mesh: THREE.Points;
  constructor(n: number, additive: boolean) {
    this.n = n; this.i = 0; this.d = [];
    for (let i = 0; i < n; i++) this.d.push({ life: 0, max: 1, vx: 0, vy: 0, vz: 0, size: 1, grow: 0, drag: 0, grav: 0, a: 1 });
    const g = this.geo = new THREE.BufferGeometry(); this.p = new Float32Array(n * 3); this.c = new Float32Array(n * 4); this.s = new Float32Array(n);
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('aC', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('aS', new THREE.BufferAttribute(this.s, 1));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, ...(additive ? { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor } : {}),
      vertexShader: `attribute vec4 aC;attribute float aS;varying vec4 vC;void main(){vC=aC;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(260.,aS*720./max(.5,-m.z));}`,
      fragmentShader: additive
        ? `varying vec4 vC;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.0,d);a=a*a+smoothstep(.45,.3,d);gl_FragColor=vec4(vC.rgb*1.5,a*vC.a);}`
        : `varying vec4 vC;void main(){vec2 q=gl_PointCoord-.5;float d=length(q)*2.;if(d>1.)discard;float s=step(.35,length(q-vec2(-.12,-.14))*2.);gl_FragColor=vec4(vC.rgb*mix(1.18,.94,s),vC.a*smoothstep(1.,.9,d));}`
    });
    this.mesh = new THREE.Points(g, m); this.mesh.frustumCulled = false; G.scene.add(this.mesh);
  }
  emit(p: V3, v: V3, life: number, size: number, color: number, { grav = 0, drag = 0, grow = 0, a = 1 }: { grav?: number; drag?: number; grow?: number; a?: number } = {}) {
    const i = this.i = (this.i + 1) % this.n, q = this.d[i], c = col(color);
    q.life = q.max = life; q.vx = v.x; q.vy = v.y; q.vz = v.z; q.size = size; q.grow = grow; q.drag = drag; q.grav = grav; q.a = a;
    this.p.set([p.x, p.y, p.z], i * 3); this.c.set([c.r, c.g, c.b, a], i * 4);
  }
  update(dt: number) {
    for (let i = 0; i < this.n; i++) {
      const q = this.d[i]; if (q.life <= 0) { this.s[i] = 0; this.c[i * 4 + 3] = 0; continue; }
      q.life -= dt; const f = Math.exp(-q.drag * dt), k = Math.max(0, q.life / q.max); q.vx *= f; q.vy = q.vy * f - q.grav * dt; q.vz *= f;
      this.p[i * 3] += q.vx * dt; this.p[i * 3 + 1] += q.vy * dt; this.p[i * 3 + 2] += q.vz * dt;
      if (q.grav > 0 && this.p[i * 3 + 1] < .05) { this.p[i * 3 + 1] = .05; q.vy *= -.4; }
      this.s[i] = Math.max(0, q.size + q.grow * (1 - k)) * (q.grow > 0 ? 1 : Math.sqrt(k)); this.c[i * 4 + 3] = q.a * Math.min(1, k * 2);
    }
    for (const a of ['position', 'aC', 'aS']) this.geo.attributes[a].needsUpdate = true;
  }
}

function canvasTex(w: number, h: number, fn: (x: Tela, w: number, h: number) => void) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

const FX = {
  init() {
    this.glow = new Particles(3500, true); this.dust = new Particles(1800, false);
    const star = canvasTex(256, 256, (x: CanvasRenderingContext2D, w: number) => {
      x.translate(w / 2, w / 2); x.fillStyle = '#fff'; x.beginPath();
      for (let i = 0; i < 24; i++) { const r = i % 2 ? 22 : (i % 6 ? 65 : 124), a = i / 24 * TAU; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.fill();
    });
    const glow = canvasTex(128, 128, (x: CanvasRenderingContext2D, w: number) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(.3, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); });
    this.tex = { star, glow };
    this.sprites = []; for (let i = 0; i < 50; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: star, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.visible = false; G.scene.add(s); this.sprites.push({ s, t: 0, d: 1 }); }
    // archi di spada e onde
    const arcG = new THREE.RingGeometry(.55, 1, 40, 1, 0, Math.PI * 1.25), ringG = new THREE.RingGeometry(.86, 1, 64);
    this.arcs = []; for (let i = 0; i < 40; i++) {
      const m = new THREE.Mesh(arcG, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color() }, k: { value: 0 }, full: { value: 0 } },
        vertexShader: `varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `uniform vec3 c;uniform float k,full;varying vec2 q;void main(){float r=length(q);float a=atan(q.y,q.x);if(a<0.)a+=6.2832;float u=a/3.927;float w=smoothstep(k*2.-1.,k*2.-.2,u)*step(u,k*2.6);float e=smoothstep(.55+.4*(1.-u),1.,r);float v=mix(w*e,1.-k,full);gl_FragColor=vec4(mix(c,vec3(1.),pow(e,5.)*.75)*1.5,v*(1.-k*.6));}`
      }));
      m.visible = false; m.frustumCulled = false; G.scene.add(m); this.arcs.push({ m, t: 0, d: 1, r: 1, g: 0 });
    }
    this.arcG = arcG; this.ringG = ringG;
    // detriti
    this.debN = 420; this.deb = []; this.debI = 0; this.debM = new THREE.InstancedMesh(scheggia(0), toonMat(0xffffff), this.debN); this.debM.frustumCulled = false; this.debM.castShadow = true;
    const z = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < this.debN; i++) { this.deb.push({ t: 0, p: V(), v: V(), r: V(), w: V(), s: 1 }); this.debM.setMatrixAt(i, z); this.debM.setColorAt(i, col(0xffffff)); } G.scene.add(this.debM);
    this.temps = []; this.nums = []; const box = document.getElementById('nums');
    for (let i = 0; i < 40; i++) { const e = document.createElement('b'); box.appendChild(e); this.nums.push({ e, t: 0, p: V() }); }
  },
  sprite(p, size, color, dur = .15, tex = 'star') {
    const q = this.sprites.find(s => s.t <= 0) || this.sprites[0]; q.t = q.d = dur; q.size = size; q.s.visible = true; q.s.position.copy(p); q.s.material.map = this.tex[tex]; q.s.material.color.copy(col(color)).multiplyScalar(2); q.s.material.blending = tex === 'glow' ? THREE.AdditiveBlending : THREE.NormalBlending; q.s.material.rotation = rand(TAU);
  },
  arc(p, quat, r, color, dur = .22, ring = false, grow = 0) {
    const q = this.arcs.find(s => s.t <= 0) || this.arcs[0]; q.t = q.d = dur; q.r = r; q.g = grow; q.m.geometry = ring ? this.ringG : this.arcG; q.m.material.uniforms.full.value = ring ? 1 : 0; q.m.material.uniforms.c.value.copy(col(color)); q.m.position.copy(p); q.m.quaternion.copy(quat); q.m.scale.setScalar(r); q.m.material.uniforms.k.value = 0; q.m.visible = true;
  },
  slash(p, dir, r, color, tilt = 0, dur = .22) { // arco nel piano di "dir", inclinato
    const z = V().crossVectors(dir, V().crossVectors(UP, dir).normalize()).normalize(), y = V().crossVectors(z, dir).normalize();
    const m = new THREE.Matrix4().makeBasis(y.clone(), dir.clone(), V().crossVectors(y, dir)); const q = new THREE.Quaternion().setFromRotationMatrix(m);
    q.premultiply(new THREE.Quaternion().setFromAxisAngle(dir, tilt)); this.arc(p, q, r, color, dur);
  },
  ground(p, r, color, dur = .4, grow = 1) { this.arc(V(p.x, p.y + .12, p.z), new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2), r, color, dur, true, grow); },
  burst(p, n, color, speed = 8, { size = .16, life = .5, grav = 12, dir = null, spread = 1, drag = 1.5 }: { size?: number; life?: number; grav?: number; dir?: V3 | null; spread?: number; drag?: number } = {}) {
    for (let i = 0; i < n; i++) { const v = randDir().multiplyScalar(speed * rand(.3, 1) * spread); if (dir) v.addScaledVector(dir, speed * rand(.4, 1)); this.glow.emit(p, v, life * rand(.5, 1.2), size * rand(.6, 1.4), color, { grav, drag }); }
  },
  puff(p, n, color = 0xd8e4dc, speed = 3, size = .5) { for (let i = 0; i < n; i++) { const v = randDir().multiplyScalar(speed * rand(.3, 1)); v.y = Math.abs(v.y) * .6; this.dust.emit(p, v, rand(.35, .8), size * rand(.4, .9), color, { drag: 3, grow: size, a: .7 }); } },
  hit(p, color = 0xffd890, big = false) { this.sprite(p, big ? 5.5 : 2.8, color, big ? .2 : .12); this.sprite(p, big ? 7 : 3, color, .16, 'glow'); this.burst(p, big ? 34 : 12, color, big ? 16 : 10); if (big) { this.puff(p, 8); this.arc(p, G.camera.quaternion, .6, color, .3, true, 5); } },
  debris(p, n, color, sp = 7, s = .5) { for (let i = 0; i < n; i++) { const k = this.debI = (this.debI + 1) % this.debN, d = this.deb[k]; d.t = rand(1.2, 2.4); d.p.copy(p).add(V(rand(-.8, .8), rand(-.8, .8), rand(-.8, .8))); d.v.copy(randDir()).multiplyScalar(sp * rand(.3, 1)); d.v.y = Math.abs(d.v.y) + 2; d.w.copy(randDir()).multiplyScalar(9); d.s = s * rand(.4, 1.2); this.debM.setColorAt(k, typeof color === 'object' ? color : col(color)); } this.debM.instanceColor.needsUpdate = true; },
  temp(obj, dur, fn) { G.scene.add(obj); const t = { obj, t: 0, d: dur, fn }; this.temps.push(t); return t; },
  bolt(a, b, color = 0xbff4ff, w = .1, dur = .18) {
    const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: col(color).clone().multiplyScalar(3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }); let p = a.clone(); const n = Math.max(4, Math.floor(a.distanceTo(b) / 1.3));
    for (let i = 1; i <= n; i++) { const q = a.clone().lerp(b, i / n); if (i < n) q.add(randDir().multiplyScalar(.7)); const s = new THREE.Mesh(GEO.cyl, m); s.position.copy(p).lerp(q, .5); s.scale.set(w, p.distanceTo(q) + .05, w); s.quaternion.setFromUnitVectors(UP, q.clone().sub(p).normalize()); g.add(s); p = q; }
    this.temp(g, dur, (o, k) => { m.opacity = 1 - k; });
  },
  warn(p, r, dur, color = 0xff5a3c) { // segnale di attacco a terra
    const m = new THREE.Mesh(this.ringG, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.set(p.x, p.y + .15, p.z); m.scale.setScalar(r);
    const f = new THREE.Mesh(this.discG || (this.discG = new THREE.CircleGeometry(1, 40)), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .3, depthWrite: false })); m.add(f);
    return this.temp(m, dur, (o, k) => { f.scale.setScalar(Math.max(.01, k)); });
  },
  number(p, n, cls = '') { const q = this.nums.reduce((a, b) => a.t < b.t ? a : b); q.t = .8; q.p.copy(p).add(V(rand(-.5, .5), rand(.2, .9), rand(-.5, .5))); q.e.textContent = String(n); q.e.className = cls; },
  clear() { this.temps.forEach(t => G.scene.remove(t.obj)); this.temps = []; },
  update(dt) {
    this.glow.update(dt); this.dust.update(dt);
    for (const q of this.sprites) if (q.t > 0) { q.t -= dt; const k = Math.max(0, q.t / q.d); q.s.scale.setScalar(q.size * (1.25 - k * .5)); q.s.material.opacity = k; if (q.t <= 0) q.s.visible = false; }
    for (const q of this.arcs) if (q.t > 0) { q.t -= dt; const k = 1 - Math.max(0, q.t / q.d); q.m.material.uniforms.k.value = k; q.m.scale.setScalar(q.r + q.g * k); if (q.t <= 0) q.m.visible = false; }
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
    this.deb.forEach((d, i) => { if (d.t <= 0) return; d.t -= dt; d.v.y -= 24 * dt; d.p.addScaledVector(d.v, dt); if (d.v.y < 0 && (d.p.y < World.y0 + d.s * .3 || World.solid(d.p.x, d.p.y - d.s * .3, d.p.z))) { d.p.y = World.solid(d.p.x, d.p.y - d.s * .3, d.p.z) ? Math.floor((d.p.y - d.s * .3) / 2) * 2 + 2 + d.s * .3 : World.y0 + d.s * .3; d.v.y *= -.35; d.v.x *= .6; d.v.z *= .6; d.w.multiplyScalar(.6); } d.r.addScaledVector(d.w, dt); M.compose(d.p, Q.setFromEuler(E.set(d.r.x, d.r.y, d.r.z)), V(1, .55 + (i % 5) * .13, .75 + (i % 3) * .2).multiplyScalar(d.t > 0 ? d.s * Math.min(1, d.t * 3) : 0)); this.debM.setMatrixAt(i, M); }); this.debM.instanceMatrix.needsUpdate = true;
    this.temps = this.temps.filter(t => { t.t += dt; const k = t.t / t.d; if (k >= 1) { G.scene.remove(t.obj); return false; } t.fn?.(t.obj, k, dt); return true; });
    const w = innerWidth / 2, h = innerHeight / 2, v = V();
    for (const q of this.nums) { if (q.t > 0) { q.t -= dt; q.p.y += dt * 2; v.copy(q.p).project(G.camera); const s = q.t > .7 ? 1.5 : 1; q.e.style.opacity = String(v.z < 1 ? Math.min(1, q.t * 3) : 0); q.e.style.transform = `translate(${w + v.x * w}px,${h - v.y * h}px) translate(-50%,-50%) scale(${s})`; } else if (q.e.style.opacity !== '0') q.e.style.opacity = '0'; }
  }
} as Partial<Effetti> as Effetti;
