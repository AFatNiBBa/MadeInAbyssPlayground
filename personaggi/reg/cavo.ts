// Cavi d'acciaio delle braccia di Reg

// Treccia d'acciaio periodica: due famiglie di fili diagonali si alternano
// sopra e sotto agli incroci. La stessa trama genera il rilievo speculare.
function tramaAcciaio() {
  const N = 256, data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const a = 4 * (x + y) / N, b = 4 * (x - y) / N;
    const u = a - Math.floor(a), v = b - Math.floor(b);
    const t = (Math.floor(a) + Math.floor(b)) & 1 ? u : v;
    const edge = Math.min(u, 1 - u, v, 1 - v);
    const val = 110 + 85 * Math.sin(Math.PI * t) + 28 * Math.sin(6 * Math.PI * t) - 56 * Math.max(0, 1 - edge * 16);
    const i = 4 * (y * N + x);
    data[i] = val; data[i + 1] = val + 5; data[i + 2] = val + 10; data[i + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, N, N);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

// Tubo continuo, con sezione circolare e flessione variabile durante il recupero.
class CavoReg {
  geo: THREE.BufferGeometry; n: number; sides: number; sag: number; tex: THREE.DataTexture; m: Maglia<THREE.MeshStandardMaterial>;
  alone: MagliaShader;
  constructor() {
    const n = 96, sides = 16, geo = this.geo = new THREE.BufferGeometry(), idx = [];
    this.n = n; this.sides = sides; this.sag = 0;
    const stride = sides + 1;
    const uv = new THREE.BufferAttribute(new Float32Array((n + 1) * stride * 2), 2);
    for (let i = 0; i <= n; i++) for (let j = 0; j <= sides; j++) uv.setXY(i * stride + j, j / sides, i / n);
    geo.setAttribute('uv', uv);
    for (const key of ['position', 'normal']) geo.setAttribute(key,
      new THREE.BufferAttribute(new Float32Array((n + 1) * stride * 3), 3).setUsage(THREE.DynamicDrawUsage));
    for (let i = 0; i < n; i++) for (let j = 0; j < sides; j++) {
      const a = i * stride + j, b = a + 1;
      idx.push(a, b, a + stride, b, b + stride, a + stride);
    }
    geo.setIndex(idx);
    this.tex = tramaAcciaio();
    this.m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x909aa4, map: this.tex,
      bumpMap: this.tex, bumpScale: .0018, metalness: .56, roughness: .33 }));
    this.m.frustumCulled = false;
    this.hide();
    G.scene.add(this.m);
  }
  draw(a: V3, b: V3, r: number, path?: V3[], ombra = false) {
    if (ombra || this.alone) this.ombra(ombra);
    const d = b.clone().sub(a), len = d.length();
    this.tex.repeat.y = len / (2 * Math.PI * r);
    const sag = Math.min(this.sag, len * .1) * Math.min(1, Math.hypot(d.x, d.z) / len * 3);
    const x = V(-d.z, 0, d.x);
    if (x.lengthSq() < 1e-12) x.set(1, 0, 0);
    x.normalize();
    const p = V(), t = V(), y = V(), normal = V(), { position, normal: normals } = this.geo.attributes;
    for (let i = 0; i <= this.n; i++) {
      const u = i / this.n;
      p.lerpVectors(a, b, u); p.y -= 16 * sag * u * u * (1 - u) * (1 - u);
      t.copy(d); t.y -= 32 * sag * u * (1 - u) * (1 - 2 * u);
      if (path) {
        p.copy(path[i]);
        t.subVectors(path[Math.min(i + 1, this.n)], path[Math.max(0, i - 1)]).normalize();
        if (!i) x.crossVectors(t, Math.abs(t.y) > .95 ? V(1, 0, 0) : UP).normalize();
        else x.addScaledVector(t, -x.dot(t)).normalize();
      }
      y.crossVectors(t, x).normalize();
      for (let j = 0; j <= this.sides; j++) {
        const angle = 2 * Math.PI * j / this.sides, k = i * (this.sides + 1) + j;
        normal.copy(x).multiplyScalar(Math.cos(angle)).addScaledVector(y, Math.sin(angle));
        position.setXYZ(k, p.x + r * normal.x, p.y + r * normal.y, p.z + r * normal.z);
        normals.setXYZ(k, normal.x, normal.y, normal.z);
      }
    }
    position.needsUpdate = normals.needsUpdate = true;
    this.m.visible = true;
  }
  // alone scuro del sovraccarico
  ombra(on: boolean) {
    if (!this.alone) {
      const mat = new THREE.ShaderMaterial({
        uniforms: { t: World.t }, transparent: true, side: THREE.DoubleSide, depthWrite: false,
        vertexShader: `varying vec2 st; uniform float t;
          void main(){
            st=uv;
            float d=.067+.021*sin(uv.y*165.-t*11.)+.012*cos(uv.x*12.566+uv.y*83.+t*9.);
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position+normal*d,1.);
          }`,
        fragmentShader: `varying vec2 st;uniform float t;
          void main(){
            float f=.5+.5*sin(st.y*122.-t*10.+2.*sin(st.x*6.283+st.y*83.+t*4.));
            gl_FragColor=vec4(.019,.012,.035,(.075+.19*f)*smoothstep(0.,.04,st.y)*(1.-smoothstep(.96,1.,st.y)));
          }`
      });
      this.alone = new THREE.Mesh(this.geo, mat);
      this.alone.frustumCulled = false;
      this.m.add(this.alone);
    }
    this.alone.visible = on;
    this.m.material.color.setHex(on ? 0x211c29 : 0x909aa4);
  }
  hide() { this.m.visible = false; this.sag = 0; }
  free() { this.alone?.material.dispose(); this.m.removeFromParent(); this.geo.dispose(); this.m.material.dispose(); this.tex.dispose(); }
}
