// Creature: monta i modelli di Blender (m_*.js) sugli scheletri del gioco e li dipinge con le tavole
// viste della tavola: f fronte, s fianco (guarda a sinistra), d dorso = [centro x, y dei piedi, pixel per unità]; a alto = [cx, cy, sx, sy]
const TAVOLE: Dizionario<{ w: number; f: number[]; s?: number[]; d?: number[]; a?: number[]; k?: number; luce?: string }> = {
  lanternaio: { f: [512, 290, 211], w: 1024, luce: 'smoothstep(.12,.3,t.b-t.r)*smoothstep(.75,.9,t.g)*1.3' },
  spacca: { f: [257, 782, 165], s: [830, 782, 165], a: [1296, 446, 135, 190], w: 1536 },
  tessi: { f: [290, 775, 205], s: [799, 775, 205], a: [1272, 458, 196, 213], w: 1536, luce: 'smoothstep(.12,.25,t.g-t.r)*1.2' },
  campanaro: { f: [1080, 430, 56], a: [349, 680, 42, 42], w: 1536, luce: 'smoothstep(.25,.5,t.b-t.r)*smoothstep(.55,.75,t.g)*1.6' }
};
const POSA = new Set(['body', 'cL', 'cR', 'bell']); // giunti mossi dalle animazioni
const _gm: Dizionario<THREE.BufferGeometry> = {};
function geoModello(nome: string, parte: string) {
  const id = nome + parte; if (_gm[id]) return _gm[id]; const d = MODELLI[nome].P[parte], g = new THREE.BufferGeometry(), P = b64(d.p, Float32Array), f = (a: Int8Array) => Float32Array.from(a, v => v / 127), n = P.length / 3, N = f(b64(d.n, Int8Array)), W = Float32Array.from(b64(d.w, Uint8Array), v => v / 100), A = d.r ? b64(d.r, Float32Array) : P.slice(), S = f(b64(d.s, Int8Array));
  for (const q of [N, S]) for (let i = 0; i < n * 3; i += 3) if (Math.abs(q[i]) + Math.abs(q[i + 1]) + Math.abs(q[i + 2]) < .1) q[i + 1] = 1; // triangoli degeneri
  if (parte === 'guscio' || parte === 'bordo') for (let i = 0; i < n; i++) if (P[i * 3 + 2] < -1 && N[i * 3 + 2] < -.4) { W.set([0, 1, 0, 0], i * 4); A[i * 3 + 1] = 1.35 + (P[i * 3 + 1] - .9) * .6; A[i * 3 + 2] = P[i * 3] * .6 - .1; }
  if (parte === 'corna') for (let i = 0; i < n; i++) { const sx = Math.sign(P[i * 3]), cx = sx * 1.72 - P[i * 3], cy = 1.75 - P[i * 3 + 1], c = (cx * N[i * 3] + cy * N[i * 3 + 1]) / Math.hypot(cx, cy) > .45; A[i * 3] = c ? sx * .3 : sx * 3.2; A[i * 3 + 1] = c ? -.72 : .09; }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('sn', new THREE.BufferAttribute(S, 3)); g.setAttribute('aR', new THREE.BufferAttribute(A, 3)); g.setAttribute('aN', new THREE.BufferAttribute(N, 3)); g.setAttribute('aW', new THREE.BufferAttribute(W, 4)); g.setIndex(new THREE.BufferAttribute(b64(d.i, Uint16Array), 1));
  if (d.si) { g.setAttribute('skinIndex', new THREE.BufferAttribute(b64(d.si, Uint8Array), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(b64(d.sw, Uint8Array), 4, true)); } return _gm[id] = g;
}
function matTavola(R: Rig, nome: string) {
  const T = TAVOLE[nome], m = R.mat(0xffffff), F = (v: number) => Number(v).toFixed(2), fv = (v: number[], x: string) => v ? `texture2D(tP,vec2((${F(v[0])}+${x}*${F(v[2])})/${T.w}.,1.-(${F(v[1])}-vR.y*${F(v[2])})/1024.))` : 'vec4(0.)', tex = { value: TX[nome] };
  const col = `vec3 q=vN/max(length(vN),.05);float a=vW.x*(pow(vW.z<.01?abs(q.z):max(q.z,0.),3.)+.02*max(q.z,0.)+.001),b=vW.z*(pow(max(-q.z,0.),3.)+.02*max(-q.z,0.)),s=vW.y*(pow(abs(q.x),3.)*1.3+.0005),k=vW.w*(pow(abs(q.y),3.)*1.2+.0005);vec4 t=(${fv(T.f, 'vR.x')}*a+${fv(T.d, '-vR.x')}*b+${fv(T.s, '-vR.z')}*s+${T.a ? `texture2D(tP,vec2((${F(T.a[0])}+vR.x*${F(T.a[2])})/${T.w}.,1.-(${F(T.a[1])}+vR.z*${F(T.a[3])})/1024.))` : 'vec4(0.)'}*k)/max(a+b+s+k,1e-5);t.rgb*=${F(T.k || 1.12)};${T.luce ? `lume=${T.luce};` : ''}`;
  m.onBeforeCompile = (s: THREE.WebGLProgramParametersWithUniforms) => { RIM(s); s.uniforms.tP = tex; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aR,aN;attribute vec4 aW;varying vec3 vR,vN;varying vec4 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=aR;vN=aN;vW=aW;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tP;varying vec3 vR,vN;varying vec4 vW;').replace('#include <map_fragment>', 'float lume=0.;' + col + 'diffuseColor.rgb*=t.rgb;').replace('#include <opaque_fragment>', 'outgoingLight=min(outgoingLight,vec3(.95))+diffuseColor.rgb*lume;\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'tav' + nome; return m;
}
function monta(nome: string, scala = 1, salta: string[] = []) { // scheletro + pezzi; R.x = perni che la posa non tocca
  const R = new Rig(), D = MODELLI[nome], base = new THREE.Group(), J: Dizionario<THREE.Object3D> = {}; R.x = {}; R.base = base; R.root.add(base);
  for (const n in D.J) { const [p, x, y, z, a] = D.J[n], b = D.P[n] || nome !== 'campanaro' ? new THREE.Group() : new THREE.Bone(), par = p ? J[p] : base; par.add(b); R.root.updateMatrixWorld(true); b.position.copy(par.worldToLocal(V(x, y, z))); b.rotation.z = a - (p ? D.J[p][4] : 0); b.updateMatrixWorld(true); J[n] = b; (POSA.has(n) ? R.j : R.x)[n] = b; }
  R.pelle = matTavola(R, nome); const inv: Dizionario<THREE.Matrix4> = {}; for (const n in J) inv[n] = J[n].matrixWorld.clone().invert();
  R.pezzo = (n, su, M) => { const g = geoModello(nome, n), m = new THREE.Mesh(g, R.pelle); m.castShadow = true; m.add(new THREE.Mesh(g, _ol)); if (M) M.decompose(m.position, m.quaternion, m.scale); su.add(m); return m; };
  for (const n in D.P) { if (salta.includes(n)) continue; const d = D.P[n]; if (d.si) { const bones = (D.ossa || ['body', ...['L', 'R'].flatMap(s => [0, 1, 2, 3].map(i => `w${s}${i}`))]).map(k => J[k] as THREE.Bone), sk = new THREE.Skeleton(bones); for (const mt of [R.pelle, _ol]) { const m = new THREE.SkinnedMesh(geoModello(nome, n), mt); m.frustumCulled = false; m.castShadow = !(mt as THREE.ShaderMaterial).isShaderMaterial; base.add(m); m.bind(sk, new THREE.Matrix4()); } } else R.pezzo(n, J[d.b], inv[d.b]); }
  for (const n in J) J[n].rotation.set(0, 0, 0); base.scale.setScalar(scala); return R;
}
// ---------- creature ----------
buildLanternaio = function () {
  const R = monta('lanternaio', .92, [0, 1, 2, 3, 4].map(k => 'tent' + k)), b = R.j.bell; R.pelle.side = THREE.DoubleSide; R.core = R.add(R.x.cage, GEO.ico1, R.glow(0xa8f4ff, 1.5), [0, -.32, 0], .42); const nucleo = new THREE.Group(); nucleo.scale.setScalar(.5); nucleo.position.y = -.3; R.x.cage.add(nucleo); nucleo.add(R.core); R.core.position.set(0, 0, 0);
  const al = new THREE.Sprite(new THREE.SpriteMaterial({ map: FX.tex.glow, color: 0x8ceaff, transparent: true, opacity: .5, depthWrite: false, blending: THREE.AdditiveBlending })); al.scale.setScalar(2.6); al.position.y = -.3; R.x.cage.add(al);
  R.tent = []; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + .2; let p = b; const L = []; for (let k = 0; k < 5; k++) { const g = new THREE.Group(); if (k) g.position.y = -.62; else { g.position.set(Math.sin(a) * .98, .02, Math.cos(a) * .98); g.userData.a = a; } p.add(g); const m = R.pezzo('tent' + k, g); m.position.y = .62 * k; m.rotation.y = a; L.push(g); p = g; } R.tent.push(L); } return R;
};
buildSpaccachiglia = function () {
  const R = monta('spacca'), b = R.j.body, giallo = R.glow(0xf4c840, 1.1), nero = new THREE.MeshBasicMaterial({ color: 0x1c0d0a }); R.shell = R.x.shell; R.legs = [0, 1, 2, 3, 4, 5].map(i => R.x['g' + i]); R.weak = R.add(b, GEO.ico1, R.glow(0xff6a88, 1.5), [0, .66, -.35], [.42, .2, .42]);
  for (const s of [-1, 1]) { R.add(b, GEO.sph, giallo, [s * .51, .33, -1.5 + 2.93], [.062, .072, .04]); R.add(b, GEO.sph, nero, [s * .51, .33, 1.465], [.018, .045, .015]); } return R;
};
buildTessisale = function () {
  const R = monta('tessi', 1, ['zampa']); R.legs = []; for (let i = 0; i < 8; i++) { const s = i % 2 ? 1 : -1, k = Math.floor(i / 2), g = new THREE.Group(), v = new THREE.Group(); g.position.set(s * .28, -.1, .42 - k * .24); g.userData.y = s * (k - 1.5) * .46; g.rotation.y = g.userData.y; if (s < 0) v.rotation.y = Math.PI; g.add(v); R.pezzo('zampa', v).position.y = -1.05; R.j.body.add(g); R.legs.push(g); } return R;
};
buildCampanaro = function () {
  const R = monta('campanaro', 1.18), x = R.x; R.wing = ([['L', 1], ['R', -1]] as [Lato, number][]).map(([n, s]) => ({ s, L: [0, 1, 2, 3].map(i => x['w' + n + i]) })); R.bell = R.j.bell; delete R.j.bell; R.tail = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => x['t' + i]); const m = R.mat(0x8a6a34); R.add(R.bell, GEO.sph, m, [0, -3.15, 0], [.36, .4, .36]); R.core = R.add(R.bell, GEO.sph, R.glow(0xffa050, 1.5), [0, -2.75, 0], [.95, .1, .95], [0, 0, 0], false);
  for (const s of [-1, 1]) { R.add(R.j.body, GEO.sph, R.glow(0xffc84a, 1.3), [s * .62, .12, 4.42], [.13, .17, .2], [0, s * .6, 0]); R.add(R.j.body, GEO.sph, new THREE.MeshBasicMaterial({ color: 0x20140c }), [s * .67, .12, 4.56], [.05, .13, .07]); } return R;
};
// lampo dei colpi: sulle superfici dipinte basta una velatura, non un bianco pieno
{ const f0 = Rig.prototype.flash; Rig.prototype.flash = function (v, c) { f0.call(this, v * .17, c); }; }
// prepara in anticipo modelli e programmi grafici, così la prima comparsa di ogni creatura non fa singhiozzare il gioco
function precarica() {
  const L = [buildLanternaio, buildSpaccachiglia, buildTessisale, buildCampanaro, ...Object.values(CHARS).map(c => c.build)].map((b, i) => { const r = b(); r.root.position.set((i - 3) * 3, 1, -6); G.scene.add(r.root); return r; }), p = G.camera.position.clone(), q = G.camera.quaternion.clone();
  L.forEach(r => r.root.traverse((o: THREE.Object3D) => o.frustumCulled = false)); G.camera.position.set(0, 3, 12); G.camera.lookAt(0, 2, -6); G.comp.render(); G.camera.position.copy(p); G.camera.quaternion.copy(q); L.forEach(r => r.root.removeFromParent());
}
