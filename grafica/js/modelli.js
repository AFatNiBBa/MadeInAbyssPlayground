// Monta i modelli di Blender (m_*.js) sugli scheletri del gioco e li dipinge con le tavole
// viste della tavola: f fronte, s fianco (guarda a sinistra), d dorso = [centro x, y dei piedi, pixel per unità]; a alto = [cx, cy, sx, sy]
const TAVOLE = {
  ottone: { f: [333, 990, 322], s: [767, 990, 322], d: [1175, 990, 322], w: 1536 },
  sciro: { f: [278, 948, 350], s: [828, 948, 350], d: [1256, 948, 350], w: 1536, luce: 'smoothstep(.45,.7,t.r-t.b)*1.1' },
  scheggia: { f: [311, 965, 400], s: [765, 965, 400], d: [1235, 965, 400], w: 1536, k: 1.5 },
  lanternaio: { f: [512, 290, 211], w: 1024, luce: 'smoothstep(.12,.3,t.b-t.r)*smoothstep(.75,.9,t.g)*1.3' },
  spacca: { f: [257, 782, 165], s: [830, 782, 165], a: [1296, 446, 135, 190], w: 1536 },
  tessi: { f: [290, 775, 205], s: [799, 775, 205], a: [1272, 458, 196, 213], w: 1536, luce: 'smoothstep(.12,.25,t.g-t.r)*1.2' },
  campanaro: { f: [1080, 430, 56], a: [349, 680, 42, 42], w: 1536, luce: 'smoothstep(.25,.5,t.b-t.r)*smoothstep(.55,.75,t.g)*1.6' }
};
const PESI = { ottone: { gonna: [1, 0, 1, 0], busto: [1, 0, 1, 0], collo: [1, 0, 1, 0], capelli: [0, 1, 1, 0] } }, POSA = new Set(['hips', 'torso', 'head', 'jaw', 'aL', 'aR', 'bL', 'bR', 'eL', 'eR', 'fL', 'fR', 'lL', 'lR', 'kL', 'kR', 'mL', 'mR', 'body', 'cL', 'cR', 'bell']);
// volti dipinti a parte: colore t dal punto vR della testa in posa di riposo
const VOLTI = {
  ottone: `vec2 u=vec2((512.+vR.x*4600.)/1024.,1.-(460.-(vR.y-2.605)*3600.)/1024.);vec3 pelle=texture2D(tP,vec2(.5,.62)).rgb;vec4 t=texture2D(tP,clamp(u,.01,.99));float bo=smoothstep(.095,.108,abs(vR.x))+step(vR.z,.03)+smoothstep(2.482,2.472,vR.y);t.rgb=mix(t.rgb,pelle,clamp(bo,0.,1.))*1.06;t.rgb=mix(t.rgb,vec3(.1,.032,.05),smoothstep(-.005,-.02,vR.z)*step(2.5,vR.y));`,
  // uB = apertura degli occhi
  scheggia: `vec2 k=vec2(vR.x*2400.,512.-(vR.y-1.92)*2400.);vec3 pelle=texture2D(tP,vec2(.5,.06)).rgb;vec4 t=texture2D(tP,vec2(clamp((512.+k.x)/1024.,.01,.99),1.-clamp(k.y/1024.,.01,.99)));float ax=abs(k.x);
    if(uB<.99){vec2 e=vec2((ax-227.)/174.,(508.-k.y)/165.);float lid=mix(-.75,1.1,uB)-e.x*e.x*mix(-.3,.7,uB),in1=step(length(e),1.03);t.rgb=mix(t.rgb,pelle*vec3(.95,.89,.87),in1*max(step(lid,e.y),step(uB,.3)));t.rgb=mix(t.rgb,vec3(.03,.012,.012),smoothstep(.13,.08,abs(e.y-lid))*smoothstep(1.,.93,abs(e.x)));}t.rgb=mix(t.rgb,pelle,smoothstep(.04,.02,vR.z))*1.12;if(vR.z<-.5)t.rgb*=vec3(.72,.62,.64);lume=step(.55,t.r-t.b)*.3;`
};
const _gm = {};
function geoModello(nome, parte) {
  const id = nome + parte; if (_gm[id]) return _gm[id]; const d = MODELLI[nome].P[parte], g = new THREE.BufferGeometry(), P = b64(d.p, Float32Array), f = a => Float32Array.from(a, v => v / 127), n = P.length / 3, N = f(b64(d.n, Int8Array)), W = Float32Array.from(b64(d.w, Uint8Array), v => v / 100), A = d.r ? b64(d.r, Float32Array) : P.slice(), S = f(b64(d.s, Int8Array)), pw = PESI[nome]?.[parte]; if (pw) for (let i = 0; i < W.length; i++) W[i] = pw[i % 4];
  for (const q of [N, S]) for (let i = 0; i < n * 3; i += 3) if (Math.abs(q[i]) + Math.abs(q[i + 1]) + Math.abs(q[i + 2]) < .1) q[i + 1] = 1; // triangoli degeneri
  if (parte === 'capelli') for (let i = 0; i < n; i++) A[i * 3 + 2] = Math.min(A[i * 3 + 2], .02);
  if (parte === 'guscio' || parte === 'bordo') for (let i = 0; i < n; i++) if (P[i * 3 + 2] < -1 && N[i * 3 + 2] < -.4) { W.set([0, 1, 0, 0], i * 4); A[i * 3 + 1] = 1.35 + (P[i * 3 + 1] - .9) * .6; A[i * 3 + 2] = P[i * 3] * .6 - .1; }
  if (parte === 'corna') for (let i = 0; i < n; i++) { const sx = Math.sign(P[i * 3]), cx = sx * 1.72 - P[i * 3], cy = 1.75 - P[i * 3 + 1], c = (cx * N[i * 3] + cy * N[i * 3 + 1]) / Math.hypot(cx, cy) > .45; A[i * 3] = c ? sx * .3 : sx * 3.2; A[i * 3 + 1] = c ? -.72 : .09; }
  if (parte === 'volto') for (let i = 0; i < n; i++) { const v = V(P[i * 3], (P[i * 3 + 1] - 2.62) * .55, P[i * 3 + 2] + .04).normalize(); N[i * 3] = v.x; N[i * 3 + 1] = v.y; N[i * 3 + 2] = v.z; }
  if (parte === 'testa' && nome === 'scheggia') for (let i = 0; i < n; i++) { const v = V(A[i * 3], (A[i * 3 + 1] - 1.96) * .5, A[i * 3 + 2] + .08).normalize(); N[i * 3] = v.x; N[i * 3 + 1] = v.y; N[i * 3 + 2] = v.z; }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('sn', new THREE.BufferAttribute(S, 3)); g.setAttribute('aR', new THREE.BufferAttribute(A, 3)); g.setAttribute('aN', new THREE.BufferAttribute(N, 3)); g.setAttribute('aW', new THREE.BufferAttribute(W, 4)); g.setIndex(new THREE.BufferAttribute(b64(d.i, Uint16Array), 1));
  if (d.si) { g.setAttribute('skinIndex', new THREE.BufferAttribute(b64(d.si, Uint8Array), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(b64(d.sw, Uint8Array), 4, true)); } return _gm[id] = g;
}
function matTavola(R, nome, volto, o = {}) {
  const T = TAVOLE[nome], m = R.mat(0xffffff, o), F = v => Number(v).toFixed(2), fv = (v, x) => v ? `texture2D(tP,vec2((${F(v[0])}+${x}*${F(v[2])})/${T.w}.,1.-(${F(v[1])}-vR.y*${F(v[2])})/1024.))` : 'vec4(0.)', tex = { value: TX[volto ? nome + '_v' : nome] };
  const col = volto ? VOLTI[nome]
    : `vec3 q=vN/max(length(vN),.05);float a=vW.x*(pow(vW.z<.01?abs(q.z):max(q.z,0.),3.)+.02*max(q.z,0.)+.001),b=vW.z*(pow(max(-q.z,0.),3.)+.02*max(-q.z,0.)),s=vW.y*(pow(abs(q.x),3.)*1.3+.0005),k=vW.w*(pow(abs(q.y),3.)*1.2+.0005);vec4 t=(${fv(T.f, 'vR.x')}*a+${fv(T.d, '-vR.x')}*b+${fv(T.s, '-vR.z')}*s+${T.a ? `texture2D(tP,vec2((${F(T.a[0])}+vR.x*${F(T.a[2])})/${T.w}.,1.-(${F(T.a[1])}+vR.z*${F(T.a[3])})/1024.))` : 'vec4(0.)'}*k)/max(a+b+s+k,1e-5);t.rgb*=${F(T.k || 1.12)};${T.luce ? `lume=${T.luce};` : ''}`;
  m.onBeforeCompile = s => { RIM(s); s.uniforms.tP = tex; s.uniforms.uB = BATTITO; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aR,aN;attribute vec4 aW;varying vec3 vR,vN;varying vec4 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=aR;vN=aN;vW=aW;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tP;uniform float uB;varying vec3 vR,vN;varying vec4 vW;').replace('#include <map_fragment>', 'float lume=0.;' + col + 'diffuseColor.rgb*=t.rgb;').replace('#include <opaque_fragment>', 'outgoingLight=min(outgoingLight,vec3(.95))+diffuseColor.rgb*lume;\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'tav' + nome + !!volto; return m;
}
// pelo a ciocche: vR = (lungo la ciocca, di traverso, tinta); tinta 2 = incavo dell'orecchio
let _olP; const olPelo = () => { if (!_olP) { _olP = olMat(); _olP.uniforms.c = { value: new THREE.Color(0x0c1326) }; } return _olP; };
function matPelo(R) {
  const m = R.mat(0xffffff);
  m.onBeforeCompile = s => { RIM(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aR;varying vec3 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=aR;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vR;').replace('#include <map_fragment>', `float fi=sin(vR.y*7.+vR.z*40.+vR.x*2.5),ti=step(.5,fract(vR.z*7.3)),de=abs(fract(vR.y*2.5+vR.z*9.)-.5);vec3 pe=mix(vec3(.030,.046,.125),mix(vec3(.052,.092,.235),vec3(.070,.125,.290),ti),smoothstep(.10,.13,vR.x+.05*fi));float lu=smoothstep(.0,.015,.055-abs(vR.x-.36+de*.12))*step(vR.z,.95);pe=mix(pe,vec3(.22,.36,.62),lu*.75);pe=mix(pe,vec3(.62,.62,.68),step(.64,vR.z)*smoothstep(.0,.03,vR.x-.5-de*.35));if(vR.z>1.5)pe=mix(vec3(.30,.17,.15),vec3(.52,.42,.38),abs(vR.y));diffuseColor.rgb*=pe;`); };
  m.customProgramCacheKey = () => 'pelo'; return m;
}
function monta(nome, scala = 1, salta = []) { // scheletro + pezzi; R.x = perni che la posa non tocca
  const R = new Rig(), D = MODELLI[nome], base = new THREE.Group(), J = {}; R.x = {}; R.base = base; R.root.add(base);
  for (const n in D.J) { const [p, x, y, z, a] = D.J[n], b = D.P[n] || nome !== 'campanaro' ? new THREE.Group() : new THREE.Bone(), par = p ? J[p] : base; par.add(b); R.root.updateMatrixWorld(true); b.position.copy(par.worldToLocal(V(x, y, z))); b.rotation.z = a - (p ? D.J[p][4] : 0); b.updateMatrixWorld(true); J[n] = b; (POSA.has(n) ? R.j : R.x)[n] = b; }
  R.pelle = matTavola(R, nome); if (VOLTI[nome]) R.viso = matTavola(R, nome, true); if (nome === 'scheggia') { R.unghia = R.mat(0xb8a888); R.pelo = matPelo(R); } const inv = {}; for (const n in J) inv[n] = J[n].matrixWorld.clone().invert();
  R.pezzo = (n, su, M) => { const g = geoModello(nome, n), m = new THREE.Mesh(g, [R.pelle, R.viso, R.unghia, R.pelo][D.P[n].mat]); m.castShadow = true; m.add(new THREE.Mesh(g, D.P[n].mat === 3 ? olPelo() : _ol)); if (M) M.decompose(m.position, m.quaternion, m.scale); su.add(m); return m; };
  for (const n in D.P) { if (salta.includes(n)) continue; const d = D.P[n]; if (d.si) { const bones = (D.ossa || ['body', ...['L', 'R'].flatMap(s => [0, 1, 2, 3].map(i => `w${s}${i}`))]).map(k => J[k]), sk = new THREE.Skeleton(bones); for (const mt of d.mat === 3 ? [R.pelo, olPelo()] : [d.mat === 1 ? R.viso : R.pelle, _ol]) { const m = new THREE.SkinnedMesh(geoModello(nome, n), mt); m.frustumCulled = false; m.castShadow = !mt.isShaderMaterial; base.add(m); m.bind(sk, new THREE.Matrix4()); } } else R.pezzo(n, J[d.b], inv[d.b]); }
  for (const n in J) J[n].rotation.set(0, 0, 0); base.scale.setScalar(scala); return R;
}
const OTTONE = 0xb98a3c;
// ---------- Madre Ottone ----------
CHARS.ottone.build = buildOttone = function () {
  const R = monta('ottone', .86), j = R.j, gold = R.mat(OTTONE), teal = R.mat(0x24575a), plum = R.mat(0x5e3248), wood = R.mat(0x7d4a32), avorio = R.mat(0xf3ead6), ink = new THREE.MeshBasicMaterial({ color: 0x2a1712 });
  // quadrante con lancette vere sopra quelle dipinte
  const q = new THREE.Group(); q.position.set(0, .36, .162); j.torso.add(q); R.add(q, GEO.cyl, avorio, [0, 0, -.004], [.062, .012, .062], [Math.PI / 2, 0, 0], false);
  const lancetta = (l, w) => { const s = new THREE.Shape(); s.moveTo(-w * .4, -.012); s.lineTo(-w, l * .55); s.lineTo(0, l); s.lineTo(w, l * .55); s.lineTo(w * .4, -.012); return new THREE.ShapeGeometry(s); };
  R.hand1 = new THREE.Mesh(lancetta(.085, .005), ink); R.hand1.position.z = .008; R.hand2 = new THREE.Mesh(lancetta(.056, .008), ink); R.hand2.position.z = .006; q.add(R.hand1, R.hand2); R.add(q, GEO.sph, gold, [0, 0, .008], .008, [0, 0, 0], false);
  R.lens = R.add(j.head, GEO.sph, R.glow(0x9c1526, 1), [.071, .205, .15], [.035, .035, .012]); R.add(j.head, GEO.sph, R.glow(0xffb0a0, 1.1), [.06, .219, .161], [.008, .006, .003], [0, 0, .6]); R.key = R.x.chiave;
  // lancette roventi: due lancette da orologio, traforate
  const sh = new THREE.Shape(); sh.moveTo(-.02, 0); sh.lineTo(-.03, .75); sh.quadraticCurveTo(-.17, .9, 0, 1.12); sh.quadraticCurveTo(.17, .9, .03, .75); sh.lineTo(.02, 0); const bu = new THREE.Path(); bu.absarc(0, .92, .05, 0, TAU); sh.holes.push(bu); const la = new THREE.ExtrudeGeometry(sh, { depth: .02, bevelEnabled: false }).translate(0, 0, -.01).rotateZ(Math.PI).rotateY(Math.PI / 2), pu = new THREE.ConeGeometry(.045, .55, 4).rotateX(Math.PI).translate(0, -1.33, 0); R.blades = [];
  for (const n of ['L', 'R']) { const b = new THREE.Group(); j['e' + n].add(b); b.position.y = -.5; b.add(new THREE.Mesh(la, R.glow(0xff7020, 2.1)), new THREE.Mesh(pu, R.glow(0xffb050, 2.2))); b.scale.y = .001; b.visible = false; R.blades.push(b); }
  // coda a pendolo: vertebre d'ottone sotto l'orlo della gonna
  R.tail = []; let p = j.hips; for (let i = 0; i < 8; i++) { const t = new THREE.Group(); t.position.set(0, i ? 0 : -.32, i ? -.25 : -.3); p.add(t); R.add(t, GEO.cap, i % 2 ? gold : teal, [0, 0, -.12], [.055 - i * .003, .07, .055 - i * .003], [Math.PI / 2, 0, 0]); R.tail.push(t); p = t; }
  R.tip = new THREE.Group(); R.tip.position.z = -.36; p.add(R.tip); R.add(R.tip, GEO.cyl, gold, [0, 0, 0], [.27, .07, .27]); R.add(R.tip, GEO.thin, plum, [0, .036, 0], [.2, .2, .4], [Math.PI / 2, 0, 0]); R.add(R.tip, GEO.sph, gold, [0, .03, 0], [.08, .05, .08]);
  // torretta a cucù su un'asta che sale dalla schiena
  const T = R.turret = new THREE.Group(); T.position.set(-.44, .74, -.1); T.scale.setScalar(.78); j.torso.add(T); R.add(T, GEO.box, wood, [0, 0, 0], [.27, .26, .32]); for (const s of [-1, 1]) R.add(T, GEO.box, plum, [s * .09, .19, 0], [.27, .045, .4], [0, 0, s * -.65]); R.add(T, GEO.cyl, gold, [0, -.02, .26], [.055, .28, .055], [Math.PI / 2, 0, 0]); R.add(T, GEO.tor, gold, [0, -.02, .4], [.06, .06, .16]); R.add(T, GEO.cyl, avorio, [0, .1, .165], [.06, .02, .06], [Math.PI / 2, 0, 0]); for (const s of [-1, 1]) R.add(T, GEO.cone, wood, [s * .07, -.24, 0], [.03, .1, .03]); R.add(j.torso, GEO.cyl, gold, [-.28, .52, -.13], [.018, .46, .018], [0, 0, .85]);
  R.vivo = p => R.lens.material.color.setHex(p.beaming ? 0xff2848 : 0x9c1526).multiplyScalar(p.beaming ? 2.2 : 1); R.rest = { aL: [0, 0, .3], aR: [0, 0, -.3], eL: [-.35], eR: [-.35] };
  // movimenti a scatti, come un orologio: la posa di riposo avanza un dente alla volta
  const pz = R.pose; let tic = 0, tenuta = null; R.pose = function (P, dt, l) { tic -= dt; if (l > 23 || !tenuta || tic <= 0) { tic = .085; tenuta = P; if (l < 23 && !P.head) P.head = [0, Math.round(Math.sin(G.time * .7) * 2) * .16, Math.round(Math.sin(G.time * 1.1) * 1.4) * .07]; } pz.call(this, tenuta, dt, l > 23 ? l : 38); }; return R;
};
// ---------- Sciro ----------
CHARS.sciro.build = buildSciro = function () {
  const R = monta('sciro', .94), pz = R.pose; R.cresta = Object.keys(R.x).filter(k => /^c\d$/.test(k)).map(k => ({ g: R.x[k], s: Math.sign(MODELLI.sciro.J[k][1]) })); const h0 = R.j.hips.position.y; R.j.hips.userData.y = h0; R.apre = 0;
  R.pose = function (P, dt, l) { // a sei arti il busto curvo si abbassa meno e gli arti toccano terra
    const quad = P.torso?.[0] > 1.05 && P.kL?.[0] === .35 && P.head?.[0] === -1.05; R.j.hips.userData.y = h0 - (quad ? .42 : 0); if (quad) { P.torso[0] -= .66; P.head = [-.36]; for (const n of ['aL', 'aR', 'bL', 'bR']) P[n][0] += .72; P.lL[0] -= .55; P.lR[0] -= .55; P.kL = [.75]; P.kR = [.75]; } pz.call(this, P, dt, l); };
  R.vivo = (p, dt) => { const v = p.atk || p.leaping ? 1 : p.gallop ? .45 : .08 + .05 * Math.sin(G.time * 2); R.apre = damp(R.apre, v, v > R.apre ? 22 : 5, dt); for (const [i, c] of R.cresta.entries()) c.g.rotation.set(R.apre * (.55 - i * .03) + Math.sin(G.time * 3 + i) * .015, 0, -c.s * R.apre * .38); };
  R.rest = { aL: [-.15, 0, .5], aR: [-.15, 0, -.5], bL: [-.3, 0, .22], bR: [-.3, 0, -.22], eL: [-.6], eR: [-.6], fL: [-.75], fR: [-.75] }; return R;
};
// ---------- Scheggia: mosse e movimento di Sciro (tipo), corpo da ragazza lupo ----------
CHARS.scheggia = { ...CHARS.sciro, tipo: 'sciro', name: 'Scheggia', role: 'Ragazza lupo · prova', color: 0x7fa8ff, desc: 'Cresciuta da sola dove la città finisce e comincia il bosco. Quattro braccia, un mantello di stracci cuciti a mano e pochissima voglia di farsi pettinare.' };
CHARS.scheggia.build = function () {
  const R = monta('scheggia', .86), pz = R.pose, j = R.j, x = R.x, h0 = j.hips.position.y, ciuffi = [0, 1, 2].map(i => x['c' + i]); j.hips.userData.y = h0; R.apre = 0; R.zampe = { h: .5, z: -.25, b: .42, f: .5, a: .5, torso: 1.42, testa: -1.15, fuori: { a: .8, b: 1.6 }, avanti: { a: .3, b: -.05 }, gomito: 1.6 };
  const bocca = new THREE.Group(); bocca.position.set(0, -.004, .012); j.jaw.add(bocca); const b = new THREE.Mesh(GEO.sph, new THREE.MeshBasicMaterial({ color: 0x5a1a22 })); b.scale.set(.036, .032, .014); bocca.add(b); for (const s of [-1, 1]) { const d = new THREE.Mesh(GEO.cone, new THREE.MeshBasicMaterial({ color: 0xfffaf0 })); d.scale.set(.009, .022, .006); d.position.set(s * .018, .018, .013); d.rotation.x = Math.PI; bocca.add(d); }
  R.pose = function (P, dt, l) {
    const quad = P.torso?.[0] > 1.05 && P.kL?.[0] === .35 && P.head?.[0] === -1.05; j.hips.userData.y = h0 - (quad ? .2 : 0); if (quad) { P.torso[0] -= .4; P.head = [-.7]; for (const n of ['aL', 'aR', 'bL', 'bR']) P[n][0] += .3; }
    for (const n of ['lL', 'lR']) if (P[n]) P[n][0] = clamp(P[n][0], -.85, .85);
    // braccia dietro: a riposo il primo tratto va indietro e in fuori, il secondo riporta la mano di fianco, fuori dalle braccia davanti; quando colpiscono si distendono
    for (const s of ['L', 'R']) { const b = P['b' + s], q = s === 'L' ? 1 : -1; if (!b) continue; const w = quad ? .55 : smooth(-.55, -1.3, b[0]); if (!quad && !w) { b[0] = Math.max(b[0], -.45); if (P['a' + s]) P['a' + s][0] = Math.min(P['a' + s][0], .3); } const co = quad ? 0 : clamp((-(P['e' + s]?.[0] || 0) - .35) / .7) * (1 - w); b[0] += (1.05 + .35 * co) * (1 - w); b[2] = q * Math.max(q * (b[2] || 0), .78 - .43 * w + .3 * co); P['m' + s] = [lerp(-.6, -.12, w), 0, -q * .3 * (1 - w)]; }
    pz.call(this, P, dt, l);
  };
  let bt = 2, or = 1, tw = 0; const qi = new THREE.Quaternion(), E = new THREE.Euler(), I0 = new THREE.Quaternion();
  R.vivo = (p, dt) => {
    const v = p.atk || p.leaping ? 1 : p.gallop ? .45 : .08; R.apre = damp(R.apre, v, v > R.apre ? 22 : 5, dt); ciuffi.forEach((c, i) => c.rotation.set(R.apre * .3 + Math.sin(G.time * 3 + i) * .05, 0, [.1, -1, 1][i] * R.apre * .3));
    // la criniera resta stesa lungo la schiena, si solleva in corsa e ondeggia
    const sp = clamp(Math.hypot(p.vel.x, p.vel.y * .6, p.vel.z) / 16), t = G.time; R.vento = damp(R.vento || 0, sp, 5, dt); const u = R.vento, f = 2.2 + u * 5; x.q0.quaternion.slerpQuaternions(I0, qi.copy(j.head.quaternion).invert(), .85); E.set(u * .22 + Math.sin(t * f) * .03 * (1 + u), 0, Math.sin(t * f * .6) * .035); x.q0.quaternion.multiply(qi.setFromEuler(E));
    x.q1.rotation.set(u * .3 + Math.sin(t * f - .9) * (.03 + u * .07), 0, Math.sin(t * f * .6 - .8) * .05); x.q2.rotation.set(u * .22 + Math.sin(t * f - 1.8) * (.04 + u * .11), 0, Math.sin(t * f * .6 - 1.6) * .06);
    // orecchie: basse all'indietro quando attacca, ogni tanto un guizzo
    if ((or -= dt) < 0) { or = rand(1.2, 4); tw = 1; } tw = damp(tw, 0, 7, dt); for (const [n, s] of [['oL', 1], ['oR', -1]]) x[n].rotation.set(-R.apre * .55, 0, -s * R.apre * .3 + (s > 0 ? 1 : .4) * Math.sin(t * 38) * tw * .16);
    if ((bt -= dt) < -.16) bt = rand(1.4, 4); BATTITO.value = bt < 0 ? Math.max(.06, Math.abs(bt + .08) / .08) : 1; const a = clamp(j.jaw.rotation.x * 1.5); bocca.visible = a > .12; bocca.scale.set(.75 + a * .5, .6 + a * .6, 1);
  };
  R.rest = { aL: [-.45, 0, .36], aR: [-.45, 0, -.36], bL: [.85, 0, .78], bR: [.85, 0, -.78], mL: [-.6, 0, -.3], mR: [-.6, 0, .3], eL: [-1.15], eR: [-1.15], fL: [-.45], fR: [-.45] }; return R;
};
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
  const R = monta('campanaro', 1.18), x = R.x; R.wing = [['L', 1], ['R', -1]].map(([n, s]) => ({ s, L: [0, 1, 2, 3].map(i => x['w' + n + i]) })); R.bell = R.j.bell; delete R.j.bell; R.tail = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => x['t' + i]); const m = R.mat(0x8a6a34); R.add(R.bell, GEO.sph, m, [0, -3.15, 0], [.36, .4, .36]); R.core = R.add(R.bell, GEO.sph, R.glow(0xffa050, 1.5), [0, -2.75, 0], [.95, .1, .95], [0, 0, 0], false);
  for (const s of [-1, 1]) { R.add(R.j.body, GEO.sph, R.glow(0xffc84a, 1.3), [s * .62, .12, 4.42], [.13, .17, .2], [0, s * .6, 0]); R.add(R.j.body, GEO.sph, new THREE.MeshBasicMaterial({ color: 0x20140c }), [s * .67, .12, 4.56], [.05, .13, .07]); } return R;
};
// lampo dei colpi: sulle superfici dipinte basta una velatura, non un bianco pieno
{ const f0 = Rig.prototype.flash; Rig.prototype.flash = function (v, c) { f0.call(this, v * .17, c); }; }
// prepara in anticipo modelli e programmi grafici, così la prima comparsa di ogni creatura non fa singhiozzare il gioco
function precarica() {
  const L = [buildLanternaio, buildSpaccachiglia, buildTessisale, buildCampanaro, ...Object.values(CHARS).map(c => c.build)].map((b, i) => { const r = b(); r.root.position.set((i - 3) * 3, 1, -6); G.scene.add(r.root); return r; }), p = G.camera.position.clone(), q = G.camera.quaternion.clone();
  L.forEach(r => r.root.traverse(o => o.frustumCulled = false)); G.camera.position.set(0, 3, 12); G.camera.lookAt(0, 2, -6); G.comp.render(); G.camera.position.copy(p); G.camera.quaternion.copy(q); L.forEach(r => r.root.removeFromParent());
}
