// Oggetti di gioco che restano nel mondo: massi posati o lanciati, bava collosa di Sciro
const Massi = { // un blocco lasciato cade, si ferma dove trova appoggio e torna a far parte del mondo
  L: [], via() { this.L.forEach(q => G.scene.remove(q.m)); this.L = []; },
  cade(m, b, p, v) { if (!m.parent) G.scene.add(m); m.position.copy(p); this.L.push({ m, b, v: v.clone(), r: m.rotation.clone(), w: v.length() }); },
  libera(p) { // cella vuota più bassa sotto il punto
    let x = World.c(p.x), y = Math.max(Math.ceil(World.y0 / 2), Math.floor(p.y / 2)), z = World.c(p.z); const pieno = q => { const i = World.id(x, q, z); return i >= 0 && World.grid[i] >= 0; }; let k = 0; while (pieno(y) && k++ < 12) y++; while (y > World.y0 / 2 && y > 0 && !pieno(y - 1)) y--; return World.id(x, y, z) < 0 || (World.aperto && !pieno(y - 1)) ? null : [x, y, z];
  },
  update(dt) {
    for (const q of this.L) {
      const p = q.m.position; if (q.a) { q.t += dt; const k = Math.min(1, q.t / .1); p.lerpVectors(q.da, q.a, k); q.m.scale.setScalar(.8 + .1 * k); if (k < 1) continue; q.via = true; G.scene.remove(q.m); World.posa(...q.c, q.b); for (const e of [G.player, ...G.enemies]) if (e.pos.distanceTo(q.a) < 5 && World.box(e)) { const y = e.pos.y; e.pos.y = q.a.y + 1.01; if (World.box(e)) e.pos.y = y; } continue; }
      q.v.y -= 36 * dt; for (const a of ['x', 'z']) { const o = p[a]; p[a] += q.v[a] * dt; if (World.solid(p.x, p.y, p.z)) { p[a] = o; q.v[a] = 0; } } const giu = Math.max(-1.8, q.v.y * dt); p.y += giu; q.m.rotation.x += q.w * dt; q.m.rotation.z += q.w * .7 * dt; if (p.y < World.y0 - 6 || p.y < -30) { q.via = true; G.scene.remove(q.m); continue; }
      if (q.v.y < 0 && (p.y < World.y0 + .9 || World.solid(p.x, p.y - .9, p.z))) { const c = this.libera(p); if (!c) { q.via = true; G.scene.remove(q.m); FX.debris(p, 10, q.b.c, 9, .7); continue; } q.c = c; q.t = 0; q.da = p.clone(); q.a = V((c[0] - NX / 2 + .5) * 2, c[1] * 2 + 1, (c[2] - NX / 2 + .5) * 2); Snd.play('land'); if (q.v.y < -9) Snd.play('break'); FX.puff(q.a.clone().setY(q.a.y - .9), 7, 0xe0d4bc, 4, .9); G.shake(clamp(-q.v.y / 50, .05, .3)); }
    }
    if (this.L.some(q => q.via)) this.L = this.L.filter(q => !q.via);
  }
};

const Colla = { // pozza che trattiene chi ci cammina sopra; si prosciuga da sola
  L: [], R: 3.7, DUR: 9, PRESA: 4.5,
  mat() { if (this._m) return this._m; const m = toonMat(0x58d6c8, { transparent: true, opacity: .86, emissive: 0x2a5f8c, emissiveIntensity: .35 }); m.onBeforeCompile = s => { RIM(s); s.uniforms.uT = World.t; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;varying vec3 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=position;transformed.y+=sin(uT*2.6+position.x*2.1+position.z*1.7)*.035*smoothstep(0.,.2,position.y);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uT;varying vec3 vB;${NOISE}`).replace('#include <opaque_fragment>', 'float q=ns(vB.xz*1.9+uT*.16),z=ns(vB.xz*4.3-uT*.2);outgoingLight=mix(outgoingLight,vec3(.5,.34,.85),smoothstep(.45,.75,q)*.5);outgoingLight+=vec3(.75,.95,1.)*smoothstep(.8,.9,z)*.5;\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'colla'; return this._m = m; },
  goccia() { return this._g || (this._g = new THREE.SphereGeometry(1, 14, 10)); },
  lancia(o, v) { const m = new THREE.Mesh(this.goccia(), this.mat()); m.scale.set(.34, .34, .5); G.scene.add(m); Snd.play('sputo'); FX.puff(o, 3, 0x9ae8e0, 2, .4); Shots.add({ pos: o.clone(), vel: v, r: .5, own: 'p', mesh: m, look: true, life: 4, grav: 22, trail: 0x60e8d8, hit: (p, e, w) => { const q = p.clone().addScaledVector(w.clone().normalize(), -.6); if (e) { e.collaT = this.PRESA; G.player.deal(e, 6, { at: p, tick: true, color: 0x70f0e0 }); } this.stendi(q); } }); },
  stendi(p) { // si adagia sul terreno seguendone i dislivelli
    const giu = V(0, -1, 0), h = World.ray(p, giu, 60); if (!h) return; const c = h.point.clone(), R = this.R, P = [0, .3, 0], I = [], A = 40, N = 7, se = rand(9), quota = (x, z) => { const q = World.ray(V(c.x + x, c.y + 1.4, c.z + z), giu, 5); return q ? clamp(q.point.y - c.y, -3, 1.4) : -2; };
    for (let i = 1; i <= N; i++) for (let a = 0; a < A; a++) { const t = a / A * TAU, k = i / N, r = R * k * (1 + k * (.13 * Math.sin(t * 3 + se) + .1 * Math.sin(t * 5 + se * 2) + .06 * Math.sin(t * 9 + se))), x = Math.cos(t) * r, z = Math.sin(t) * r; P.push(x, quota(x, z) + (i === N ? .0 : .1 + .2 * Math.sqrt(1 - k * k) + .05 * Math.sin(t * 7 + i * 2)), z); const n = b => 1 + (i - 1) * A + (b % A); if (i === 1) I.push(0, n(a + 1), n(a)); else { const o = b => 1 + (i - 2) * A + (b % A); I.push(o(a), o(a + 1), n(a), o(a + 1), n(a + 1), n(a)); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, this.mat()); m.position.copy(c); m.receiveShadow = true; m.scale.setScalar(.1); G.scene.add(m); this.L.push({ m, c, t: 0, presi: new Map() }); if (this.L.length > 4) this.L[0].t = Math.max(this.L[0].t, this.DUR - .5); Snd.play('colla'); FX.puff(c, 8, 0x9ae8e0, 5, .8); FX.burst(c, 22, 0x70f0e0, 8, { grav: 16 }); FX.ground(c, .6, 0x70f0e0, .35, 3); G.shake(.15);
  },
  fili(e) { const g = new THREE.Group(), y = this._f || (this._f = new THREE.CylinderGeometry(.35, 1, 1, 6, 1).translate(0, .5, 0)); for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(y, this.mat()); m.userData.a = i / 7 * TAU + rand(.5); g.add(m); } G.scene.add(g); return g; },
  sgancia(q) { q.presi.forEach(k => { if (k.f) G.scene.remove(k.f); k.f = null; }); },
  via() { this.L.forEach(q => { this.sgancia(q); G.scene.remove(q.m); q.m.geometry.dispose(); }); this.L = []; },
  update(dt) {
    for (const q of this.L) {
      q.t += dt; const k = Math.min(1, q.t / .28), f = clamp((this.DUR - q.t) / .8), s = (1 + .25 * Math.sin(k * Math.PI)) * smooth(0, 1, k); q.m.scale.set(Math.max(.05, s * (.35 + .65 * f)), Math.max(.03, s * f), Math.max(.05, s * (.35 + .65 * f))); if (q.t >= this.DUR) { q.fine = true; this.sgancia(q); G.scene.remove(q.m); q.m.geometry.dispose(); continue; }
      if (Math.random() < dt * 5) FX.glow.emit(q.c.clone().add(V(rand(-2.5, 2.5), .3, rand(-2.5, 2.5))), V(0, rand(.4, 1.2), 0), .8, .12, 0x80f0e0);
      for (const e of G.enemies) { if (e.dead || e.held || e.thrown > 0) continue; let p = q.presi.get(e); const d = Math.hypot(e.pos.x - q.c.x, e.pos.z - q.c.z), y = e.pos.y - q.c.y, max = e.boss ? 1.6 : this.PRESA; if (!p) { if (e.fly || d > this.R * f + e.hw * .5 || y > .9 || y < -2.4 || q.t < .15) continue; q.presi.set(e, p = { t: 0, x: e.pos.x, z: e.pos.z, f: this.fili(e) }); Snd.play('colla'); if (!e.boss) { e.st = 'idle'; e.t = .6; } } if (p.t >= max) { if (p.f) { G.scene.remove(p.f); p.f = null; } continue; }
        p.t += dt; e.collaT = Math.max(e.collaT || 0, .12); if (!e.boss) { const o = Math.exp(-14 * dt); e.vel.x *= o; e.vel.z *= o; e.vel.y = Math.min(e.vel.y, 0); e.pos.x += clamp(p.x - e.pos.x, -.25, .25); e.pos.z += clamp(p.z - e.pos.z, -.25, .25); if (Math.abs(p.x - e.pos.x) + Math.abs(p.z - e.pos.z) > 1.2) { p.x = e.pos.x; p.z = e.pos.z; } }
        const b = e.center(), lung = V(); p.f.children.forEach((m, i) => { const a = m.userData.a, r = e.radius * 1.15 + .3; m.position.set(e.pos.x + Math.cos(a) * r, q.c.y + .1, e.pos.z + Math.sin(a) * r); lung.set(b.x + Math.cos(a) * e.radius * .5, b.y + Math.sin(G.time * 9 + i * 2) * .2 - .1, b.z + Math.sin(a) * e.radius * .5).sub(m.position); const l = lung.length(); m.quaternion.setFromUnitVectors(UP, lung.divideScalar(l)); const w = .15 * (1 - .4 * p.t / max); m.scale.set(w, l, w); }); if (p.t >= max || e.dead) { G.scene.remove(p.f); p.f = null; } }
      q.presi.forEach((p, e) => { if (e.dead && p.f) { G.scene.remove(p.f); p.f = null; } });
    }
    if (this.L.some(q => q.fine)) this.L = this.L.filter(q => !q.fine);
  }
};
{ const u = Shots.update, c = Shots.clear; Shots.update = function (dt) { u.call(this, dt); Massi.update(dt); Colla.update(dt); }; Shots.clear = function () { c.call(this); Colla.via(); Massi.L.forEach(q => { const k = Massi.libera(q.m.position); G.scene.remove(q.m); if (k) World.posa(...k, q.b); }); Massi.L = []; }; }
