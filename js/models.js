// Materiali cel-shading, contorni e modelli costruiti da codice
let _grad; const GEO = {};
const RIM = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float rimv=1.-saturate(dot(normalize(vViewPosition),normal));outgoingLight+=diffuseColor.rgb*vec3(.75,.95,1.)*smoothstep(.62,.72,rimv)*.4;\n#include <opaque_fragment>`); };
function toonMat(color, o = {}) {
  if (!_grad) { _grad = new THREE.DataTexture(new Uint8Array([105, 105, 175, 255, 255]), 5, 1, THREE.RedFormat); _grad.minFilter = _grad.magFilter = THREE.NearestFilter; _grad.needsUpdate = true; }
  const m = new THREE.MeshToonMaterial({ color, gradientMap: _grad, ...o }); m.onBeforeCompile = RIM; return m;
}
const FOGC = new THREE.Color(0x9fd3d2);
let _ol; const outlineMat = () => _ol || (_ol = new THREE.ShaderMaterial({
  side: THREE.BackSide, uniforms: { f: { value: FOGC } },
  vertexShader: `attribute vec3 sn;varying float d;void main(){vec4 p=vec4(position,1.);vec3 n=sn;
  #ifdef USE_INSTANCING
  p=instanceMatrix*p;
  #endif
  vec4 m=modelViewMatrix*p;d=-m.z;vec3 w=normalize(normalMatrix*n);m.xyz+=w*clamp(d,3.,26.)*.0034;gl_Position=projectionMatrix*m;}`,
  fragmentShader: `uniform vec3 f;varying float d;void main(){gl_FragColor=vec4(mix(vec3(.035,.05,.12),f,smoothstep(35.,125.,d)),1.);
  #include <colorspace_fragment>
  }`
}));
function smoothN(g) { // normali medie per contorni senza fessure
  if (g.attributes.sn) return g; const p = g.attributes.position, n = g.attributes.normal, m = {}, key = i => `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i); (m[k] || (m[k] = V())).add(V(n.getX(i), n.getY(i), n.getZ(i))); }
  const a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const v = m[key(i)].clone().normalize(); a.set([v.x, v.y, v.z], i * 3); }
  g.setAttribute('sn', new THREE.BufferAttribute(a, 3)); return g;
}
function initGeo() {
  Object.assign(GEO, {
    sph: new THREE.SphereGeometry(1, 24, 16), box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 18), cone: new THREE.ConeGeometry(1, 1, 16), taper: new THREE.CylinderGeometry(.65, 1, 1, 18),
    half: new THREE.SphereGeometry(1, 24, 12, 0, TAU, 0, Math.PI / 2), tor: new THREE.TorusGeometry(1, .16, 10, 28), thin: new THREE.TorusGeometry(1, .06, 8, 32), hook: new THREE.TorusGeometry(1, .17, 8, 20, Math.PI),
    ico: new THREE.IcosahedronGeometry(1, 0), ico1: new THREE.IcosahedronGeometry(1, 1), oct: new THREE.OctahedronGeometry(1, 0), cap: new THREE.CapsuleGeometry(1, 1, 6, 16), spike: new THREE.ConeGeometry(1, 1, 4), gear: null, skirt: new THREE.LatheGeometry([[.42, 1], [.5, .8], [.62, .45], [.95, .1], [1, 0], [.9, 0]].reverse().map(a => new THREE.Vector2(...a)), 28)
  });
  const s = new THREE.Shape(); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, r = i % 4 < 2 ? 1 : .8; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  GEO.gear = new THREE.ExtrudeGeometry(s, { depth: .22, bevelEnabled: false }); GEO.gear.translate(0, 0, -.11);
}
class Rig {
  constructor() { this.root = new THREE.Group(); this.mats = []; this.j = {}; this.rest = {}; this.fl = 0; }
  mat(color, o) { const m = toonMat(color, o); m.userData.e = m.emissive.clone(); m.userData.i = m.emissiveIntensity; this.mats.push(m); return m; }
  glow(color, k = 2.2) { return new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) }); }
  joint(name, parent, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); (parent || this.root).add(g); this.j[name] = g; return g; }
  add(parent, geo, mat, p = [0, 0, 0], s = 1, r = [0, 0, 0], ol = true) {
    const m = new THREE.Mesh(geo, mat); m.position.set(...p); Array.isArray(s) ? m.scale.set(...s) : m.scale.setScalar(s); m.rotation.set(...r); m.castShadow = true; parent.add(m);
    if (ol && !mat.isMeshBasicMaterial) m.add(new THREE.Mesh(smoothN(geo), outlineMat())); return m;
  }
  pose(P, dt, l = 24) { for (const k in this.j) { const t = P[k] || this.rest[k] || [0, 0, 0], r = this.j[k].rotation; r.x = damp(r.x, t[0], l, dt); r.y = damp(r.y, t[1] || 0, l, dt); r.z = damp(r.z, t[2] || 0, l, dt); } }
  flash(v, c = 0xffffff) { if (v === this.fl) return; this.fl = v; for (const m of this.mats) { m.emissive.copy(m.userData.e).lerp(col(c), v); m.emissiveIntensity = lerp(m.userData.i, 1, v); } }
}
function anchorMesh(rig, parent, mat, s = 1) {
  const g = new THREE.Group(); parent.add(g); g.scale.setScalar(s);
  rig.add(g, GEO.tor, mat, [0, .1, 0], .13); rig.add(g, GEO.cyl, mat, [0, -.3, 0], [.07, .75, .07]); rig.add(g, GEO.cyl, mat, [0, -.08, 0], [.055, .55, .055], [0, 0, Math.PI / 2]);
  rig.add(g, GEO.hook, mat, [0, -.36, 0], [.38, .38, .5], [Math.PI, 0, 0]); for (const s of [-1, 1]) rig.add(g, GEO.spike, mat, [s * .4, -.32, 0], [.14, .3, .09], [0, 0, s * -.35]); return g;
}
function humanoid(R, { hip = 1, torso = .75, sh = .42, arm = .42, leg = .5, lw = .18 }) {
  const h = R.joint('hips', null, 0, hip, 0), t = R.joint('torso', h, 0, 0, 0); R.joint('head', t, 0, torso, 0);
  for (const [n, s] of [['L', 1], ['R', -1]]) { R.joint('e' + n, R.joint('a' + n, t, s * sh, torso - .1, 0), 0, -arm, 0); R.joint('k' + n, R.joint('l' + n, h, s * lw, 0, 0), 0, -leg, 0); }
}
function buildBrina() {
  const R = new Rig(); humanoid(R, { hip: 1.02, torso: .82, sh: .52, arm: .42, leg: .5, lw: .22 }); const j = R.j;
  const suit = R.mat(0xe2673c), dark = R.mat(0x20365c), brass = R.mat(0xf0b44c), cream = R.mat(0xfff0d0), iron = R.mat(0x5d7488), skin = R.mat(0xc98560), hair = R.mat(0x35d0c0);
  R.add(j.torso, GEO.cap, suit, [0, .38, 0], [.4, .36, .32]); R.add(j.hips, GEO.sph, dark, [0, 0, 0], [.38, .24, .32]); R.add(j.torso, GEO.cyl, brass, [0, .08, 0], [.42, .12, .35]); R.add(j.torso, GEO.box, cream, [0, .1, .35], [.2, .2, .08]);
  R.add(j.torso, GEO.taper, brass, [0, .74, 0], [.5, .16, .42]); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; R.add(j.torso, GEO.sph, cream, [Math.sin(a) * .42, .77, Math.cos(a) * .36], .045); }
  // volto, casco aperto da palombaro, treccia
  R.add(j.head, GEO.sph, skin, [0, .32, .05], [.29, .31, .28]); R.add(j.head, GEO.sph, hair, [0, .4, -.02], [.32, .29, .29]); for (const s of [-1, 0, 1]) R.add(j.head, GEO.cone, hair, [s * .15, .47, .25], [.1, .24, .07], [Math.PI - .25, 0, s * .4]);
  const eyeW = new THREE.MeshBasicMaterial({ color: 0xfffaf0 }), eye = new THREE.MeshBasicMaterial({ color: 0x7a2c12 }), ink = new THREE.MeshBasicMaterial({ color: 0x1a1420 });
  for (const s of [-1, 1]) { R.add(j.head, GEO.sph, eyeW, [s * .115, .3, .3], [.062, .075, .03]); R.add(j.head, GEO.sph, eye, [s * .115, .295, .32], [.04, .058, .022]); R.add(j.head, GEO.sph, eyeW, [s * .1, .32, .343], .013); R.add(j.head, GEO.box, ink, [s * .115, .378, .315], [.14, .02, .03], [0, 0, s * .12]); }
  R.add(j.head, GEO.box, ink, [0, .165, .305], [.08, .012, .02]);
  R.add(j.head, GEO.tor, brass, [0, .34, .04], [.4, .43, .7]); R.add(j.head, GEO.sph, brass, [0, .36, -.16], [.42, .44, .33]); for (const s of [-1, 1]) { R.add(j.head, GEO.cyl, iron, [s * .43, .34, -.02], [.14, .1, .14], [0, 0, Math.PI / 2]); } R.add(j.head, GEO.cyl, brass, [0, .82, -.12], [.07, .14, .07]); R.add(j.head, GEO.sph, R.glow(0xffc860), [0, .92, -.12], .07);
  // argani sulla schiena
  for (const s of [-1, 1]) { R.add(j.torso, GEO.cyl, iron, [s * .27, .4, -.42], [.23, .2, .23], [0, 0, Math.PI / 2]); R.add(j.torso, GEO.gear, brass, [s * .41, .4, -.42], [.25, .25, .25], [0, Math.PI / 2, 0]); }
  for (const n of ['L', 'R']) {
    const s = n === 'L' ? 1 : -1; R.add(j['a' + n], GEO.sph, brass, [0, 0, 0], [.21, .19, .21]); R.add(j['a' + n], GEO.cap, suit, [0, -.22, 0], [.13, .2, .13]); R.add(j['e' + n], GEO.cap, suit, [0, -.14, 0], [.14, .16, .14]); R.add(j['e' + n], GEO.cyl, brass, [0, -.27, 0], [.17, .1, .17]); R.add(j['e' + n], GEO.sph, dark, [0, -.4, 0], [.15, .16, .15]);
    j['anchor' + n] = anchorMesh(R, j['e' + n], iron, .95); j['anchor' + n].position.set(0, -.5, 0); R['anc' + n] = j['anchor' + n]; delete j['anchor' + n];
    R.add(j['l' + n], GEO.cap, suit, [0, -.24, 0], [.18, .24, .18]); R.add(j['k' + n], GEO.cap, dark, [0, -.18, 0], [.16, .18, .16]); R.add(j['k' + n], GEO.box, brass, [0, -.43, .07], [.32, .18, .48]);
  }
  // Faro Rosso: lampada da faro portatile
  const L = R.lamp = new THREE.Group(); j.torso.add(L); R.add(L, GEO.cyl, dark, [0, 0, 0], [.17, .6, .17], [Math.PI / 2, 0, 0]); R.add(L, GEO.cone, brass, [0, 0, .4], [.36, .4, .36], [-Math.PI / 2, 0, 0]); R.add(L, GEO.cyl, R.glow(0xff2a20, 2), [0, 0, .6], [.27, .03, .27], [Math.PI / 2, 0, 0]); R.add(L, GEO.thin, brass, [0, 0, .62], .32);
  R.lampRest = [[-.35, .4, -.7], [-1.2, 0, .4]]; L.position.set(...R.lampRest[0]); L.rotation.set(...R.lampRest[1]); R.iron = iron;
  R.rest = { aL: [0, 0, .2], aR: [0, 0, -.2], eL: [-.35], eR: [-.35] }; return R;
}
function buildOttone() {
  const R = new Rig(); humanoid(R, { hip: 1.2, torso: .85, sh: .38, arm: .46, leg: .6, lw: .16 }); const j = R.j;
  const porc = R.mat(0xfff6ea), teal = R.mat(0x177e80), gold = R.mat(0xe9b949), plum = R.mat(0x71315f), rose = R.mat(0xe87f8a), wood = R.mat(0x9b5638); const ink = new THREE.MeshBasicMaterial({ color: 0x241328 });
  R.add(j.torso, GEO.cap, teal, [0, .42, 0], [.29, .42, .23]); R.add(j.torso, GEO.cyl, porc, [0, .5, .19], [.21, .06, .21], [Math.PI / 2, 0, 0]); R.add(j.torso, GEO.thin, gold, [0, .5, .22], .22); R.hand1 = R.add(j.torso, GEO.box, ink, [0, .5, .235], [.02, .3, .02]); R.hand2 = R.add(j.torso, GEO.box, ink, [0, .5, .24], [.03, .18, .02]);
  R.add(j.hips, GEO.skirt, plum, [0, -.58, 0], [.66, .72, .6]); R.add(j.hips, GEO.thin, gold, [0, -.52, 0], [.64, .58, 1], [Math.PI / 2, 0, 0]); R.add(j.torso, GEO.cyl, gold, [0, .1, 0], [.3, .1, .26]);
  // volto di porcellana, cappello a pendola, monocolo di rubino
  R.add(j.torso, GEO.cyl, gold, [0, .87, 0], [.1, .16, .1]); R.add(j.head, GEO.sph, porc, [0, .32, .02], [.26, .31, .26]); for (const s of [-1, 1]) { R.add(j.head, GEO.sph, rose, [s * .15, .24, .215], [.05, .03, .02], [0, 0, 0], false); R.add(j.head, GEO.tor, plum, [s * .32, .36, -.03], [.16, .2, .8]); }
  R.add(j.head, GEO.box, ink, [.1, .33, .268], [.11, .022, .02], [0, 0, -.15]); R.add(j.head, GEO.box, rose, [0, .17, .24], [.07, .025, .02]); R.add(j.head, GEO.tor, gold, [-.11, .34, .27], .085); R.lens = R.add(j.head, GEO.sph, R.glow(0xff3355, 1.8), [-.11, .34, .275], [.065, .065, .025]);
  R.add(j.head, GEO.sph, plum, [0, .44, -.06], [.31, .26, .28]); R.add(j.head, GEO.cyl, teal, [0, .67, -.03], [.4, .05, .4]); R.add(j.head, GEO.taper, teal, [0, .83, -.03], [.27, .3, .27]); R.add(j.head, GEO.gear, gold, [.2, .82, .14], .15, [0, .6, 0]);
  const key = R.key = new THREE.Group(); key.position.set(0, .45, -.3); j.torso.add(key); R.add(key, GEO.cyl, gold, [0, 0, -.12], [.05, .3, .05], [Math.PI / 2, 0, 0]); for (const s of [-1, 1]) R.add(key, GEO.tor, gold, [s * .17, 0, -.3], [.16, .13, .5]);
  R.blades = [];
  for (const n of ['L', 'R']) {
    R.add(j['a' + n], GEO.sph, gold, [0, 0, 0], .15); R.add(j['a' + n], GEO.sph, teal, [0, -.12, 0], [.19, .2, .19]); R.add(j['a' + n], GEO.cap, porc, [0, -.3, 0], [.085, .18, .085]); R.add(j['e' + n], GEO.sph, gold, [0, 0, 0], .1); R.add(j['e' + n], GEO.cap, porc, [0, -.2, 0], [.09, .2, .09]); R.add(j['e' + n], GEO.sph, plum, [0, -.43, 0], [.12, .13, .12]);
    const b = new THREE.Group(); j['e' + n].add(b); b.position.y = -.4; R.add(b, GEO.box, R.glow(0xff7020, 2.4), [0, -.7, 0], [.035, 1.35, .13], [0, 0, 0], false); R.add(b, GEO.oct, R.glow(0xffa030, 2.4), [0, -1.4, 0], [.05, .34, .2], [0, 0, 0], false); R.add(b, GEO.thin, R.glow(0xff7020, 2), [0, -1.02, 0], [.14, .14, .5], [0, Math.PI / 2, 0], false); b.scale.y = .001; b.visible = false; R.blades.push(b);
    R.add(j['l' + n], GEO.cap, porc, [0, -.3, 0], [.1, .3, .1]); R.add(j['k' + n], GEO.sph, gold, [0, 0, 0], .11); R.add(j['k' + n], GEO.cap, porc, [0, -.26, 0], [.09, .26, .09]); R.add(j['k' + n], GEO.box, teal, [0, -.54, .06], [.17, .12, .34]);
  }
  // coda a pendolo
  R.tail = []; let p = j.hips; for (let i = 0; i < 8; i++) { const t = new THREE.Group(); t.position.set(0, i ? 0 : .05, i ? -.26 : -.25); p.add(t); R.add(t, GEO.sph, i % 2 ? gold : teal, [0, 0, -.13], [.1 - i * .005, .1 - i * .005, .16]); R.tail.push(t); p = t; }
  R.tip = new THREE.Group(); R.tip.position.z = -.4; p.add(R.tip); R.add(R.tip, GEO.cyl, gold, [0, 0, 0], [.32, .09, .32]); R.add(R.tip, GEO.cyl, plum, [0, 0, 0], [.22, .12, .22]);
  // torretta a cucù
  const T = R.turret = new THREE.Group(); T.position.set(-.45, 1.12, -.05); j.torso.add(T); R.add(T, GEO.box, wood, [0, 0, 0], [.3, .28, .36]); for (const s of [-1, 1]) R.add(T, GEO.box, plum, [s * .1, .2, 0], [.28, .05, .44], [0, 0, s * -.65]); R.add(T, GEO.cyl, gold, [0, 0, .28], [.07, .3, .07], [Math.PI / 2, 0, 0]); R.add(T, GEO.sph, R.glow(0xffc040, 1.6), [0, .06, .19], [.05, .05, .02]); R.add(j.torso, GEO.cyl, gold, [-.42, .9, -.05], [.04, .3, .04]);
  R.rest = { aL: [0, 0, .22], aR: [0, 0, -.22], eL: [-.5], eR: [-.5] }; return R;
}
function buildSciro() {
  const R = new Rig(); humanoid(R, { hip: .98, torso: .9, sh: .46, arm: .44, leg: .48, lw: .24 }); const j = R.j;
  const o = {}, blue = R.mat(0x2450d8, o), vio = R.mat(0x7a35c8, o), cyan = R.mat(0x3cc8ee, o), green = R.mat(0x20b088, o), lead = R.mat(0x232a48, o), am = R.glow(0xffa028, 2);
  R.add(j.torso, GEO.ico, blue, [0, .56, 0], [.5, .46, .36]); R.add(j.torso, GEO.oct, vio, [0, .16, 0], [.32, .36, .26]); R.add(j.torso, GEO.oct, am, [0, .54, .29], [.15, .22, .12]); R.add(j.torso, GEO.thin, lead, [0, .54, .3], [.22, .3, .8]); R.add(j.hips, GEO.ico, lead, [0, 0, 0], [.32, .2, .26]);
  R.add(j.head, GEO.ico, cyan, [0, .24, .08], [.29, .28, .32]); R.add(j.head, GEO.oct, blue, [0, .3, .28], [.16, .13, .26]); const jaw = R.joint('jaw', j.head, 0, .12, .06); R.add(jaw, GEO.oct, vio, [0, -.03, .18], [.2, .1, .28]);
  for (const s of [-1, 1]) { R.add(j.head, GEO.oct, am, [s * .17, .31, .27], [.07, .045, .06], [0, 0, s * .4]); for (let i = 0; i < 3; i++) R.add(jaw, GEO.spike, cyan, [s * (.05 + i * .045), .06, .36 - i * .08], [.025, .12, .025], [0, 0, 0], false); }
  for (let i = 0; i < 9; i++) { const a = (i - 4) / 4; R.add(j.head, GEO.spike, [blue, vio, green, cyan][i % 4], [a * .3, .5 - Math.abs(a) * .2, -.12], [.09, .62 - Math.abs(a) * .2, .06], [-.55, 0, -a * 1.1]); }
  for (let i = 0; i < 3; i++) R.add(j.torso, GEO.spike, [vio, green, cyan][i], [0, .8 - i * .24, -.36], [.11, .42 - i * .06, .07], [-1.1, 0, 0]);
  for (const [n, s] of [['L', 1], ['R', -1]]) {
    R.joint('f' + n, R.joint('b' + n, j.torso, s * .38, .4, -.02), 0, -.42, 0);
    for (const [a, e, c, c2] of [['a', 'e', blue, cyan], ['b', 'f', vio, green]]) {
      R.add(j[a + n], GEO.ico, lead, [0, 0, 0], .16); R.add(j[a + n], GEO.oct, c, [0, -.2, 0], [.13, .3, .13]); R.add(j[e + n], GEO.oct, c2, [0, -.17, 0], [.15, .3, .15]); R.add(j[e + n], GEO.ico, c, [0, -.42, 0], .14);
      for (let i = -1; i < 2; i++) R.add(j[e + n], GEO.spike, cyan, [i * .075, -.62, .04], [.033, .3, .045], [Math.PI, 0, 0]);
    }
    R.add(j['l' + n], GEO.oct, blue, [0, -.22, 0], [.18, .36, .18]); R.add(j['k' + n], GEO.oct, vio, [0, -.18, 0], [.13, .34, .13]); R.add(j['k' + n], GEO.oct, cyan, [0, -.43, .1], [.12, .09, .26]);
  }
  R.rest = { aL: [0, 0, .5], aR: [0, 0, -.5], bL: [0, 0, .25], bR: [0, 0, -.25], eL: [-.7], eR: [-.7], fL: [-.6], fR: [-.6] }; return R;
}
// ---------- creature ----------
function buildLanternaio() {
  const R = new Rig(), bell = R.mat(0x8f6be0, { transparent: true, opacity: .82 }), rim = R.mat(0xffa8c8), brass = R.mat(0xc79a48); const b = R.joint('bell', null, 0, 0, 0);
  R.add(b, GEO.half, bell, [0, 0, 0], [1.25, 1.1, 1.25]); R.add(b, GEO.tor, rim, [0, 0, 0], [1.2, 1.2, .9], [Math.PI / 2, 0, 0]); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; R.add(b, GEO.sph, rim, [Math.sin(a) * .8, .75, Math.cos(a) * .8], .13); }
  R.core = R.add(b, GEO.ico1, R.glow(0x7af0ff, 2), [0, -.15, 0], .42, [0, 0, 0]); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; R.add(b, GEO.cyl, brass, [Math.sin(a) * .5, -.15, Math.cos(a) * .5], [.04, .95, .04]); } R.add(b, GEO.cyl, brass, [0, -.65, 0], [.56, .1, .56]);
  R.tent = []; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; let p = b, chain = []; for (let k = 0; k < 5; k++) { const g = new THREE.Group(); k ? g.position.y = -.5 : g.position.set(Math.sin(a) * .95, -.05, Math.cos(a) * .95); p.add(g); R.add(g, GEO.cap, k % 2 ? rim : bell, [0, -.25, 0], [.09 - k * .012, .2, .09 - k * .012], [0, 0, 0], k < 3); chain.push(g); p = g; } R.tent.push(chain); } return R;
}
function buildSpaccachiglia() {
  const R = new Rig(), b = R.joint('body', null, 0, 1.5, 0), shell = R.mat(0x2f8f86), plate = R.mat(0xe8dcb8), red = R.mat(0xc8443a), dark = R.mat(0x5a2434), soft = R.mat(0xff8f9a);
  R.add(b, GEO.sph, red, [0, 0, 0], [1.7, .75, 1.35]); R.add(b, GEO.sph, soft, [0, .3, -.35], [1.2, .72, 1]); R.weak = R.add(b, GEO.ico1, R.glow(0xff5a80, 1.6), [0, .75, -.75], .4);
  R.shell = new THREE.Group(); b.add(R.shell); R.add(R.shell, GEO.half, shell, [0, .1, -.15], [1.95, 1.5, 1.6]); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; R.add(R.shell, GEO.cone, plate, [Math.sin(a) * 1.25, 1, Math.cos(a) * 1.05 - .15], [.25, .7, .25], [Math.cos(a) * .7, 0, -Math.sin(a) * .7]); } R.add(R.shell, GEO.box, plate, [0, .45, 1.35], [2.4, .85, .5], [-.35, 0, 0]); R.add(R.shell, GEO.cone, plate, [0, .8, 1.9], [.35, 1.2, .35], [1.1, 0, 0]);
  for (const s of [-1, 1]) { R.add(b, GEO.cyl, red, [s * .4, .35, 1.4], [.07, .5, .07], [.4, 0, 0]); R.add(b, GEO.sph, R.glow(0xffe060, 1.5), [s * .4, .62, 1.52], .13); const c = R.joint(s > 0 ? 'cL' : 'cR', b, s * 1.6, -.1, .8); R.add(c, GEO.cap, red, [s * .25, 0, .4], [.26, .5, .26], [Math.PI / 2, 0, 0]); R.add(c, GEO.sph, red, [s * .25, 0, 1.25], [.62, .5, .75]); R.add(c, GEO.cone, plate, [s * .02, .15, 2], [.2, .9, .3], [Math.PI / 2, 0, 0]); R.add(c, GEO.cone, plate, [s * .5, -.1, 1.95], [.17, .8, .25], [Math.PI / 2, 0, 0]); }
  R.legs = []; for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, g = new THREE.Group(); g.position.set(s * 1.3, -.2, .5 - Math.floor(i / 2) * .6); b.add(g); R.add(g, GEO.cap, red, [s * .45, .12, 0], [.16, .7, .16], [0, 0, s * -1.3]); R.add(g, GEO.cone, dark, [s * 1, -.55, 0], [.18, 1.5, .18], [Math.PI, 0, s * .15]); R.legs.push(g); } return R;
}
function buildTessisale() {
  const R = new Rig(), o = {}, b = R.joint('body', null, 0, 1.15, 0), salt = R.mat(0xfbeef2, o), pink = R.mat(0xf09bb0, o), dark = R.mat(0x46406e, o);
  R.add(b, GEO.ico, pink, [0, 0, .25], [.55, .42, .6]); R.add(b, GEO.ico1, dark, [0, .3, -.8], [.75, .65, .9]); for (let i = 0; i < 9; i++) R.add(b, GEO.oct, i % 3 ? salt : pink, [Math.sin(i * 2.4) * .5, .75 + Math.cos(i) * .12, -.8 + Math.cos(i * 2.4) * .55], [.16, .55 + (i % 3) * .2, .16], [Math.cos(i * 2.4) * .6, 0, -Math.sin(i * 2.4) * .6]);
  for (let i = 0; i < 6; i++) R.add(b, GEO.sph, R.glow(0x8affd8, 1.8), [(i % 3 - 1) * .2, .1 + Math.floor(i / 3) * .14, .75 - Math.floor(i / 3) * .08], .065); for (const s of [-1, 1]) R.add(b, GEO.spike, salt, [s * .18, -.22, .85], [.08, .45, .08], [Math.PI - .4, 0, 0]);
  R.legs = []; for (let i = 0; i < 8; i++) { const s = i % 2 ? 1 : -1, k = Math.floor(i / 2), g = new THREE.Group(); g.position.set(s * .4, 0, .45 - k * .27); g.userData.y = s * (k - 1.5) * .42; g.rotation.y = g.userData.y; b.add(g); R.add(g, GEO.oct, dark, [s * .6, .4, 0], [.11, .78, .11], [0, 0, s * -.98]); R.add(g, GEO.oct, salt, [s * 1.4, -.15, 0], [.1, 1.05, .1], [0, 0, s * .22]); R.legs.push(g); } return R;
}
function buildCampanaro() {
  const R = new Rig(), b = R.joint('body', null, 0, 0, 0), top = R.mat(0x1d3c78), belly = R.mat(0xf0e2d0), gold = R.mat(0xe0a83c), coral = R.mat(0xe8625a);
  R.add(b, GEO.sph, top, [0, 0, 0], [2.6, 1.25, 4.2]); R.add(b, GEO.sph, belly, [0, -.3, .3], [2.3, 1.1, 3.7]); R.add(b, GEO.sph, belly, [0, -.2, 3.7], [1.5, .4, .7]);
  R.wing = []; for (const s of [-1, 1]) { let p = b, L = []; for (let i = 0; i < 4; i++) { const g = new THREE.Group(); g.position.set(i ? s * 1.9 : s * 1.7, 0, i ? -.35 : 0); p.add(g); R.add(g, GEO.sph, i % 2 ? top : top, [s * .9, 0, 0], [1.45, .42 - i * .08, 3 - i * .68]); if (i < 3) R.add(g, GEO.sph, R.glow(0x5ae8ff, 1.3), [s * .9, .4 - i * .08, .4], [.28, .06, .28]); L.push(g); p = g; } R.wing.push({ s, L }); R.add(b, GEO.sph, R.glow(0xffd860, 1.8), [s * 1.55, .45, 3], [.2, .26, .3]); R.add(b, GEO.cone, top, [s * 1, -.1, 4.7], [.3, 1.6, .22], [Math.PI / 2, 0, s * -.2]); }
  R.bell = new THREE.Group(); R.bell.position.set(0, -1.15, .3); b.add(R.bell); R.add(R.bell, new THREE.LatheGeometry([[.15, 0], [.75, -.15], [.95, -.9], [1.15, -1.5], [1.5, -1.9], [1.35, -1.9]].reverse().map(a => new THREE.Vector2(...a)), 28), gold); R.core = R.add(R.bell, GEO.sph, R.glow(0xff8a40, 1.8), [0, -1.9, 0], .5); for (let i = 0; i < 6; i++) R.add(b, GEO.cone, coral, [Math.sin(i * 2) * .9, 1.15, 2 - i * .8], [.3, 1 + (i % 2) * .6, .3], [-.3, 0, Math.sin(i * 2) * -.3]);
  R.tail = []; let p = b; for (let i = 0; i < 9; i++) { const g = new THREE.Group(); g.position.z = i ? -.95 : -3.7; p.add(g); R.add(g, GEO.cap, i % 2 ? gold : top, [0, 0, -.5], [.32 - i * .028, .6, .32 - i * .028], [Math.PI / 2, 0, 0]); R.tail.push(g); p = g; } return R;
}
class Chain {
  constructor() { const m = toonMat(0xb8c8d0); this.n = 150; this.m = new THREE.InstancedMesh(new THREE.TorusGeometry(.13, .04, 6, 10), m, this.n); this.m.frustumCulled = false; this.m.visible = false; this.m.castShadow = true; G.scene.add(this.m); }
  set(a, b, sag = 0) {
    this.m.visible = true; const L = a.distanceTo(b), n = Math.min(this.n, Math.max(2, Math.floor(L / .24))), d = b.clone().sub(a).normalize(), q0 = new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), d), qx = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2), M = new THREE.Matrix4(), s = V(1.35, .8, 1), p = V();
    for (let i = 0; i < n; i++) { const k = i / (n - 1); p.lerpVectors(a, b, k); p.y -= Math.sin(k * Math.PI) * sag; const q = q0.clone(); if (i % 2) q.multiply(qx); M.compose(p, q, s); this.m.setMatrixAt(i, M); } this.m.count = n; this.m.instanceMatrix.needsUpdate = true;
  }
  hide() { this.m.visible = false; }
  free() { G.scene.remove(this.m); }
}
