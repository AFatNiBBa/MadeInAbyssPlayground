// Materiali cel-shading, contorni e modelli costruiti da codice
let _grad: THREE.DataTexture; const GEO = {} as Record<'sph' | 'box' | 'cyl' | 'cone' | 'taper' | 'half' | 'tor' | 'thin' | 'hook' | 'ico' | 'ico1' | 'oct' | 'cap' | 'spike' | 'gear' | 'skirt', THREE.BufferGeometry>;
const RIM = (s: THREE.WebGLProgramParametersWithUniforms) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float rimv=1.-saturate(dot(normalize(vViewPosition),normal));outgoingLight+=diffuseColor.rgb*vec3(.75,.95,1.)*smoothstep(.62,.72,rimv)*.4;\n#include <opaque_fragment>`); };
function toonMat(color: number, o: THREE.MeshToonMaterialParameters = {}) {
  if (!_grad) { _grad = new THREE.DataTexture(new Uint8Array([105, 105, 175, 255, 255]), 5, 1, THREE.RedFormat); _grad.minFilter = _grad.magFilter = THREE.NearestFilter; _grad.needsUpdate = true; }
  const m = new THREE.MeshToonMaterial({ color, gradientMap: _grad, ...o }); m.onBeforeCompile = RIM; return m;
}
const FOGC = new THREE.Color(0x9fd3d2);
let _ol: THREE.ShaderMaterial; const outlineMat = (): THREE.ShaderMaterial => _ol || (_ol = new THREE.ShaderMaterial({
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
function smoothN(g: THREE.BufferGeometry) { // normali medie per contorni senza fessure
  if (g.attributes.sn) return g; const p = g.attributes.position, n = g.attributes.normal, m: Dizionario<V3> = {}, key = (i: number) => `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i); (m[k] || (m[k] = V())).add(V(n.getX(i), n.getY(i), n.getZ(i))); }
  const a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const v = m[key(i)].clone().normalize(); a.set([v.x, v.y, v.z], i * 3); }
  g.setAttribute('sn', new THREE.BufferAttribute(a, 3)); return g;
}
function initGeo() {
  Object.assign(GEO, {
    sph: new THREE.SphereGeometry(1, 24, 16), box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 18), cone: new THREE.ConeGeometry(1, 1, 16), taper: new THREE.CylinderGeometry(.65, 1, 1, 18),
    half: new THREE.SphereGeometry(1, 24, 12, 0, TAU, 0, Math.PI / 2), tor: new THREE.TorusGeometry(1, .16, 10, 28), thin: new THREE.TorusGeometry(1, .06, 8, 32), hook: new THREE.TorusGeometry(1, .17, 8, 20, Math.PI),
    ico: new THREE.IcosahedronGeometry(1, 0), ico1: new THREE.IcosahedronGeometry(1, 1), oct: new THREE.OctahedronGeometry(1, 0), cap: new THREE.CapsuleGeometry(1, 1, 6, 16), spike: new THREE.ConeGeometry(1, 1, 4), gear: null, skirt: new THREE.LatheGeometry([[.42, 1], [.5, .8], [.62, .45], [.95, .1], [1, 0], [.9, 0]].reverse().map(a => new THREE.Vector2(...a as Coppia)), 28)
  });
  const s = new THREE.Shape(); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, r = i % 4 < 2 ? 1 : .8; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  GEO.gear = new THREE.ExtrudeGeometry(s, { depth: .22, bevelEnabled: false }); GEO.gear.translate(0, 0, -.11);
}
class Rig {
  root: THREE.Group; base: THREE.Group; mats: THREE.MeshToonMaterial[]; j: Dizionario<THREE.Object3D>; x: Dizionario<THREE.Object3D>; rest: Posa;
  fl: number; pelle: THREE.MeshToonMaterial; pezzo: (nome: string, su: THREE.Object3D, M?: THREE.Matrix4) => THREE.Mesh; shell: THREE.Object3D; bell: THREE.Object3D;
  legs: THREE.Object3D[]; tail: THREE.Object3D[]; wing: Ala[]; core: Maglia<THREE.MeshBasicMaterial>; weak: Maglia<THREE.MeshBasicMaterial>;
  tent: THREE.Object3D[][];
  constructor() { this.root = new THREE.Group(); this.mats = []; this.j = {}; this.rest = {}; this.fl = 0; }
  mat(color: number, o?: THREE.MeshToonMaterialParameters) { const m = toonMat(color, o); m.userData.e = m.emissive.clone(); m.userData.i = m.emissiveIntensity; this.mats.push(m); return m; }
  glow(color: number, k = 2.2) { return new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) }); }
  joint(name: string, parent: THREE.Object3D | null, x: number, y: number, z: number) { const g = new THREE.Group(); g.position.set(x, y, z); (parent || this.root).add(g); this.j[name] = g; return g; }
  add<M extends THREE.Material>(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: M, p: number[] = [0, 0, 0], s: number | number[] = 1, r: number[] = [0, 0, 0], ol = true) {
    const m = new THREE.Mesh(geo, mat); m.position.set(...p as Terna); Array.isArray(s) ? m.scale.set(...s as Terna) : m.scale.setScalar(s); m.rotation.set(...r as Terna); m.castShadow = true; parent.add(m);
    if (ol && !(mat as THREE.Material as THREE.MeshBasicMaterial).isMeshBasicMaterial) m.add(new THREE.Mesh(smoothN(geo), outlineMat())); return m;
  }
  libera() { } // quando il personaggio lascia la scena
  pose(P: Posa, dt: number, l = 24) { for (const k in this.j) { const t = P[k] || this.rest[k] || [0, 0, 0], r = this.j[k].rotation; r.x = damp(r.x, t[0], l, dt); r.y = damp(r.y, t[1] || 0, l, dt); r.z = damp(r.z, t[2] || 0, l, dt); } }
  flash(v: number, c = 0xffffff) { if (v === this.fl) return; this.fl = v; for (const m of this.mats) { m.emissive.copy(m.userData.e).lerp(col(c), v); m.emissiveIntensity = lerp(m.userData.i, 1, v); } }
}
// ---------- creature ----------
let buildLanternaio = function (): Rig {
  const R = new Rig(), bell = R.mat(0x8f6be0, { transparent: true, opacity: .82 }), rim = R.mat(0xffa8c8), brass = R.mat(0xc79a48); const b = R.joint('bell', null, 0, 0, 0);
  R.add(b, GEO.half, bell, [0, 0, 0], [1.25, 1.1, 1.25]); R.add(b, GEO.tor, rim, [0, 0, 0], [1.2, 1.2, .9], [Math.PI / 2, 0, 0]); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; R.add(b, GEO.sph, rim, [Math.sin(a) * .8, .75, Math.cos(a) * .8], .13); }
  R.core = R.add(b, GEO.ico1, R.glow(0x7af0ff, 2), [0, -.15, 0], .42, [0, 0, 0]); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; R.add(b, GEO.cyl, brass, [Math.sin(a) * .5, -.15, Math.cos(a) * .5], [.04, .95, .04]); } R.add(b, GEO.cyl, brass, [0, -.65, 0], [.56, .1, .56]);
  R.tent = []; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; let p = b, chain = []; for (let k = 0; k < 5; k++) { const g = new THREE.Group(); k ? g.position.y = -.5 : g.position.set(Math.sin(a) * .95, -.05, Math.cos(a) * .95); p.add(g); R.add(g, GEO.cap, k % 2 ? rim : bell, [0, -.25, 0], [.09 - k * .012, .2, .09 - k * .012], [0, 0, 0], k < 3); chain.push(g); p = g; } R.tent.push(chain); } return R;
}
let buildSpaccachiglia = function (): Rig {
  const R = new Rig(), b = R.joint('body', null, 0, 1.5, 0), shell = R.mat(0x2f8f86), plate = R.mat(0xe8dcb8), red = R.mat(0xc8443a), dark = R.mat(0x5a2434), soft = R.mat(0xff8f9a);
  R.add(b, GEO.sph, red, [0, 0, 0], [1.7, .75, 1.35]); R.add(b, GEO.sph, soft, [0, .3, -.35], [1.2, .72, 1]); R.weak = R.add(b, GEO.ico1, R.glow(0xff5a80, 1.6), [0, .75, -.75], .4);
  R.shell = new THREE.Group(); b.add(R.shell); R.add(R.shell, GEO.half, shell, [0, .1, -.15], [1.95, 1.5, 1.6]); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; R.add(R.shell, GEO.cone, plate, [Math.sin(a) * 1.25, 1, Math.cos(a) * 1.05 - .15], [.25, .7, .25], [Math.cos(a) * .7, 0, -Math.sin(a) * .7]); } R.add(R.shell, GEO.box, plate, [0, .45, 1.35], [2.4, .85, .5], [-.35, 0, 0]); R.add(R.shell, GEO.cone, plate, [0, .8, 1.9], [.35, 1.2, .35], [1.1, 0, 0]);
  for (const s of [-1, 1]) { R.add(b, GEO.cyl, red, [s * .4, .35, 1.4], [.07, .5, .07], [.4, 0, 0]); R.add(b, GEO.sph, R.glow(0xffe060, 1.5), [s * .4, .62, 1.52], .13); const c = R.joint(s > 0 ? 'cL' : 'cR', b, s * 1.6, -.1, .8); R.add(c, GEO.cap, red, [s * .25, 0, .4], [.26, .5, .26], [Math.PI / 2, 0, 0]); R.add(c, GEO.sph, red, [s * .25, 0, 1.25], [.62, .5, .75]); R.add(c, GEO.cone, plate, [s * .02, .15, 2], [.2, .9, .3], [Math.PI / 2, 0, 0]); R.add(c, GEO.cone, plate, [s * .5, -.1, 1.95], [.17, .8, .25], [Math.PI / 2, 0, 0]); }
  R.legs = []; for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, g = new THREE.Group(); g.position.set(s * 1.3, -.2, .5 - Math.floor(i / 2) * .6); b.add(g); R.add(g, GEO.cap, red, [s * .45, .12, 0], [.16, .7, .16], [0, 0, s * -1.3]); R.add(g, GEO.cone, dark, [s * 1, -.55, 0], [.18, 1.5, .18], [Math.PI, 0, s * .15]); R.legs.push(g); } return R;
}
let buildTessisale = function (): Rig {
  const R = new Rig(), o: THREE.MeshToonMaterialParameters = {}, b = R.joint('body', null, 0, 1.15, 0), salt = R.mat(0xfbeef2, o), pink = R.mat(0xf09bb0, o), dark = R.mat(0x46406e, o);
  R.add(b, GEO.ico, pink, [0, 0, .25], [.55, .42, .6]); R.add(b, GEO.ico1, dark, [0, .3, -.8], [.75, .65, .9]); for (let i = 0; i < 9; i++) R.add(b, GEO.oct, i % 3 ? salt : pink, [Math.sin(i * 2.4) * .5, .75 + Math.cos(i) * .12, -.8 + Math.cos(i * 2.4) * .55], [.16, .55 + (i % 3) * .2, .16], [Math.cos(i * 2.4) * .6, 0, -Math.sin(i * 2.4) * .6]);
  for (let i = 0; i < 6; i++) R.add(b, GEO.sph, R.glow(0x8affd8, 1.8), [(i % 3 - 1) * .2, .1 + Math.floor(i / 3) * .14, .75 - Math.floor(i / 3) * .08], .065); for (const s of [-1, 1]) R.add(b, GEO.spike, salt, [s * .18, -.22, .85], [.08, .45, .08], [Math.PI - .4, 0, 0]);
  R.legs = []; for (let i = 0; i < 8; i++) { const s = i % 2 ? 1 : -1, k = Math.floor(i / 2), g = new THREE.Group(); g.position.set(s * .4, 0, .45 - k * .27); g.userData.y = s * (k - 1.5) * .42; g.rotation.y = g.userData.y; b.add(g); R.add(g, GEO.oct, dark, [s * .6, .4, 0], [.11, .78, .11], [0, 0, s * -.98]); R.add(g, GEO.oct, salt, [s * 1.4, -.15, 0], [.1, 1.05, .1], [0, 0, s * .22]); R.legs.push(g); } return R;
}
let buildCampanaro = function (): Rig {
  const R = new Rig(), b = R.joint('body', null, 0, 0, 0), top = R.mat(0x1d3c78), belly = R.mat(0xf0e2d0), gold = R.mat(0xe0a83c), coral = R.mat(0xe8625a);
  R.add(b, GEO.sph, top, [0, 0, 0], [2.6, 1.25, 4.2]); R.add(b, GEO.sph, belly, [0, -.3, .3], [2.3, 1.1, 3.7]); R.add(b, GEO.sph, belly, [0, -.2, 3.7], [1.5, .4, .7]);
  R.wing = []; for (const s of [-1, 1]) { let p = b, L = []; for (let i = 0; i < 4; i++) { const g = new THREE.Group(); g.position.set(i ? s * 1.9 : s * 1.7, 0, i ? -.35 : 0); p.add(g); R.add(g, GEO.sph, i % 2 ? top : top, [s * .9, 0, 0], [1.45, .42 - i * .08, 3 - i * .68]); if (i < 3) R.add(g, GEO.sph, R.glow(0x5ae8ff, 1.3), [s * .9, .4 - i * .08, .4], [.28, .06, .28]); L.push(g); p = g; } R.wing.push({ s, L }); R.add(b, GEO.sph, R.glow(0xffd860, 1.8), [s * 1.55, .45, 3], [.2, .26, .3]); R.add(b, GEO.cone, top, [s * 1, -.1, 4.7], [.3, 1.6, .22], [Math.PI / 2, 0, s * -.2]); }
  R.bell = new THREE.Group(); R.bell.position.set(0, -1.15, .3); b.add(R.bell); R.add(R.bell, new THREE.LatheGeometry([[.15, 0], [.75, -.15], [.95, -.9], [1.15, -1.5], [1.5, -1.9], [1.35, -1.9]].reverse().map(a => new THREE.Vector2(...a as Coppia)), 28), gold); R.core = R.add(R.bell, GEO.sph, R.glow(0xff8a40, 1.8), [0, -1.9, 0], .5); for (let i = 0; i < 6; i++) R.add(b, GEO.cone, coral, [Math.sin(i * 2) * .9, 1.15, 2 - i * .8], [.3, 1 + (i % 2) * .6, .3], [-.3, 0, Math.sin(i * 2) * -.3]);
  R.tail = []; let p = b; for (let i = 0; i < 9; i++) { const g = new THREE.Group(); g.position.z = i ? -.95 : -3.7; p.add(g); R.add(g, GEO.cap, i % 2 ? gold : top, [0, 0, -.5], [.32 - i * .028, .6, .32 - i * .028], [Math.PI / 2, 0, 0]); R.tail.push(g); p = g; } return R;
}
