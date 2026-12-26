// Pose calcolate sul mondo: cinematica inversa degli arti, Brina appesa alle ancore, Sciro che striscia a sei zampe
const IK = {
  ruota(j, da, a, k) { const q = new THREE.Quaternion().setFromUnitVectors(da, a), p = j.parent.getWorldQuaternion(new THREE.Quaternion()); if (k < 1) q.slerp(new THREE.Quaternion(), 1 - k); j.quaternion.premultiply(p).premultiply(q).premultiply(p.invert()); j.updateWorldMatrix(false, true); },
  // porta la punta (locale a e) sul bersaglio; il gomito piega verso polo
  arto(a, e, punta, T, polo, k = 1) {
    if (k < .01) return; const S = a.getWorldPosition(V()), E = e.getWorldPosition(V()), M = e.localToWorld(punta.clone()), l1 = S.distanceTo(E), l2 = E.distanceTo(M), u = T.clone().sub(S), D = u.length() || .001, d = clamp(D, Math.abs(l1 - l2) + .02, (l1 + l2) * .998); u.divideScalar(D);
    const p = polo.clone().addScaledVector(u, -polo.dot(u)); if (p.lengthSq() < 1e-4) p.set(u.y, u.z, u.x).addScaledVector(u, -(u.x * u.y + u.y * u.z + u.z * u.x)); p.normalize(); const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), g = S.clone().addScaledVector(u, l1 * c).addScaledVector(p, l1 * Math.sqrt(1 - c * c));
    this.ruota(a, E.sub(S).normalize(), g.sub(S).normalize(), k); const E2 = e.getWorldPosition(V()); this.ruota(e, e.localToWorld(punta.clone()).sub(E2).normalize(), S.addScaledVector(u, d).sub(E2).normalize(), k);
  }
};
{ const PP = Player.prototype, BR = { L: V(BOCCA.x, BOCCA.y, 0), R: V(-BOCCA.x, BOCCA.y, 0) }, PIEDE = V(0, -.43, .02), an = PP.animate, dn = PP.drawHook;
  // punte degli arti di Sciro: il vertice più lontano dal giunto
  const PZ = {}; for (const chi of ['sciro', 'scheggia']) { const D = MODELLI[chi], Q = PZ[chi] = {}; for (const [n, m] of [['e', 'avanti'], ['f', 'avantiB'], ['k', 'stinco']]) for (const s of ['L', 'R']) { const J = D.J[n + s], P = b64(D.P[m + s].p, Float32Array); let b = null, d = 0; for (let i = 0; i < P.length; i += 3) { const v = V(P[i] - J[1], P[i + 1] - J[2], P[i + 2] - J[3]), l = v.length(); if (l > d) { d = l; b = v; } } Q[n + s] = b.applyAxisAngle(V(0, 0, 1), -J[4]); } }
  const MIS = { h: .37, z: -.52, b: .5, f: 1, a: 1, torso: 1.2, testa: -.92 }; // misure dell'andatura a sei zampe; un corpo diverso le dà in rig.zampe (fuori/avanti: correzione per a, b, l; gomito: quanto sporge)
  const ZAMPE = [['aL', 'eL', 1, .92, .5, 0, 0], ['bR', 'fR', -1, .82, -.16, 0, .42], ['lL', 'kL', 1, .8, -.98, 0, .62], ['aR', 'eR', -1, .92, .5, .5, .1], ['bL', 'fL', 1, .82, -.16, .5, .52], ['lR', 'kR', -1, .8, -.98, .5, .72]]; // giunti, lato, fuori, avanti, fase a trotto, fase a balzi

  // dove poggia un arto che si allunga da B lungo o, rispetto a una superficie di normale n
  PP.appoggio = function (B, o, n) {
    const L = o.length(), u = o.clone().divideScalar(L), g = n.clone().negate(), h = World.ray(B, u, L); if (h) return { p: h.point, n: h.normal };
    const E = B.clone().add(o), s = World.ray(E, g, 1.35); if (s) return { p: s.point, n: s.normal }; const w = World.ray(E.addScaledVector(g, 1.05), u.clone().negate(), L + .8); return w ? { p: w.point, n: w.normal } : null;
  };
  // mira immediata, prima dello sparo
  PP.punta = function (T) { const j = this.rig.j, t = this.tiro; this.rig.root.updateMatrixWorld(true); const S = j['a' + t].getWorldPosition(V()); IK.arto(j['a' + t], j['e' + t], BR[t], S.addScaledVector(T.clone().sub(S).normalize(), 2), V(0, -1, 0)); };

  PP.assetto = function (dt, up, f, p) {
    if (this.id === 'brina' && this.mode === 'hang') {
      const n = this.wn, su = n.y < -.5, D = Cam.dir, libero = !this.hook, H = this.H || (this.H = { due: true, s: 1 }), y = this.pos.y;
      if (su) { H.due = H.due ? D.y > .5 : D.y > .68; if (libero) this.tiro = 'R'; up.copy(UP); f.set(D.x, 0, D.z).normalize(); const x = V().crossVectors(UP, f), w = G.time * 1.5; if (!H.due) up.addScaledVector(x, -.13 + Math.sin(w) * .04).addScaledVector(f, Math.sin(w * .8) * .05).normalize(); else up.addScaledVector(f, Math.sin(w) * .035).normalize(); H.g = V(p.x, World.y0 > p.y ? p.y : Math.round(p.y / 2) * 2, p.z); p.copy(H.g).addScaledVector(up, H.due ? -1.72 : -1.86).addScaledVector(x, H.due ? 0 : -.2); }
      else {
        const v = D.dot(n), t = V().crossVectors(UP, n); H.due = H.due ? v < -.28 : v < -.45; H.g = p.clone().setY(y + 1.62); const oy = Math.sin(G.time * 1.7) * .012;
        if (H.due) { if (libero) this.tiro = 'R'; f.copy(n).negate(); up.copy(UP).addScaledVector(n, .36 + oy).normalize(); p.addScaledVector(n, .3).setY(y + .22); }
        else { // di fianco al muro, sporta in fuori: tiene la mano vicina alla parete e punta con l'altra
          if (libero) { const k = D.dot(t); if (Math.abs(k) > .22) H.s = Math.sign(k); } const z = clamp(v, 0, .75); f.copy(t).multiplyScalar(H.s).addScaledVector(n, z).normalize(); const sin = V().crossVectors(UP, f).dot(n) < 0; if (libero) this.tiro = sin ? 'R' : 'L'; up.copy(UP).addScaledVector(n, .52 + oy * 2).normalize(); p.addScaledVector(n, .3).setY(y + .2); }
      }
      f.addScaledVector(up, -f.dot(up)).normalize();
    } else if (this.tipo === 'sciro') {
      const z = this.Z || (this.Z = { q: 0, a: 0, b: 0, fz: 0, T: [], w: [] }), wall = this.mode === 'wall'; z.on = (wall || (this.gallop && this.ground)) && this.hp > 0; if (!z.on) { z.a = z.b = 0; z.pr = null; return; }
      z.n = up.clone(); z.f = f.clone(); z.R = p.clone(); const B = p.clone().addScaledVector(up, .5), ang = q => q ? clamp(Math.atan2(q.n.dot(f), q.n.dot(up)), -1.35, 1.35) : 0, A = ang(this.appoggio(B, f.clone().multiplyScalar(1.05), up)), C = ang(this.appoggio(B, f.clone().multiplyScalar(-.95), up));
      z.a = damp(z.a, (A + C) / 2, 15, dt); z.b = damp(z.b, A - C, 15, dt); const c = Math.cos(z.a), s = Math.sin(z.a), u = up.clone(); up.multiplyScalar(c).addScaledVector(f, s); f.multiplyScalar(c).addScaledVector(u, -s); if (z.b > 0) p.addScaledVector(up, .16 * z.b);
    }
  };

  PP.animate = function (dt, dir, mag) {
    const R = this.rig, j = R.j; if (this.salva) for (const [o, x, y, z, p] of this.salva) { o.rotation.set(x, y, z); if (p) o.position.copy(p); } this.salva = null; an.call(this, dt, dir, mag); if (this.id === 'ottone') return;
    this.salva = Object.values(j).map(o => [o, o.rotation.x, o.rotation.y, o.rotation.z, o === j.hips ? o.position.clone() : null]); if (this.id === 'brina') this.corpoBrina(dt); else this.corpoSciro(dt);
  };

  PP.corpoBrina = function (dt) {
    const R = this.rig, j = R.j, H = this.H || (this.H = { due: true, s: 1 }), su = this.mode === 'hang'; if (!su) { H.w = 0; H.G = null; if (!this.hook && this.mode !== 'norm') this.tiro = 'R'; else if (!this.hook) this.tiro = 'R'; }
    const h = this.hook, T = this.tiro, O = T === 'R' ? 'L' : 'R', C = this.center(), teso = h && h.st !== 'back', arma = !!h || (su && !H.due && !this.beaming && !this.held && !this.atk); this.mira = damp(this.mira || 0, arma ? 1 : 0, h ? 40 : 12, dt); const lib = !this.spinning;
    if (su) {
      H.w = damp(H.w || 0, 1, 16, dt); const n = this.wn, cielo = n.y < -.5, w = H.w, D = Cam.dir, piede = Math.sin(G.time * 1.5), f = V(0, 0, 1).applyQuaternion(R.root.quaternion), x = V(1, 0, 0).applyQuaternion(R.root.quaternion), k = this.presa || 0, alt = i => { const u = (k * .5 + i * .5) % 1, s = u < .5 ? u * 2 : 0; return { av: s ? s - .5 : .5 - (u - .5) * 2, su: Math.sin(s * Math.PI) }; }, muove = this.vel.lengthSq() > .5 ? 1 : 0; H.m = damp(H.m || 0, muove, 9, dt); const vd = muove ? (H.vd = this.vel.clone().normalize()) : H.vd || V();
      const set = (b, a, y = 0, z = 0) => { const r = j[b].rotation; r.set(lerp(r.x, a, w), lerp(r.y, y, w), lerp(r.z, z, w)); };
      if (!this.atk) set('torso', cielo ? -.06 : H.due ? .16 : .05, 0, 0); { const loc = D.clone().applyQuaternion(R.root.quaternion.clone().invert()); set('head', clamp(-Math.asin(clamp(loc.y, -1, 1)) * .75, -.75, .6), clamp(Math.atan2(loc.x, loc.z), -1.05, 1.05) * .85); }
      set('lL', cielo ? .12 + piede * .07 : 0); set('lR', cielo ? -.1 + piede * .09 : 0); set('kL', cielo ? .3 + piede * .05 : .3); set('kR', cielo ? .55 - piede * .08 : .5); if (!H.due && !this.atk && !this.held) { set('a' + T, .1, 0, T === 'L' ? .3 : -.3); } R.root.updateMatrixWorld(true);
      // appigli: i punti restano fissi sulla superficie, le mani si danno il cambio quando si sposta
      const t = cielo ? x : V().crossVectors(UP, n), G0 = H.g, mano = (s, i) => { const a = alt(i), p = G0.clone(); if (H.due) p.addScaledVector(t, (cielo ? 1 : -1) * (s === 'L' ? 1 : -1) * (cielo ? .2 : .21)); return p.addScaledVector(n, .13 + a.su * .16 * H.m).addScaledVector(vd, a.av * .36 * H.m); };
      H.G = H.G || {}; for (const [s, i] of H.due ? [['L', 0], ['R', 1]] : [[O, 0]]) { if ((h && s === T) || !lib) continue; const p = mano(s, i), g = H.G[s]; if (!g || g.distanceTo(p) > 2.5) H.G[s] = p; else g.lerp(p, 1 - Math.exp(-22 * dt)); const polo = cielo ? f.clone().multiplyScalar(-1).addScaledVector(x, s === 'L' ? .8 : -.8) : V(0, -1, 0).addScaledVector(n, .5); IK.arto(j['a' + s], j['e' + s], BR[s], H.G[s], polo, w); } if (!H.due) delete H.G[T];
      if (!cielo) { // piedi puntati contro la parete
        const base = G0.clone().setY(this.pos.y); for (const [s, i] of [['L', 1], ['R', 0]]) { const vicino = H.due || s === O, a = alt(i), l = s === 'L' ? 1 : -1, p = base.clone().addScaledVector(n, .1); if (H.due) p.addScaledVector(t, -l * .17).add(V(0, l > 0 ? .3 : .52, 0)).addScaledVector(vd, a.av * .3 * H.m); else if (vicino) p.addScaledVector(f, .16).add(V(0, .34, 0)).addScaledVector(vd, a.av * .3 * H.m); else p.copy(R.root.position).addScaledVector(n, .1 + piede * .03).addScaledVector(f, -.12 + piede * .05).add(V(0, .04, 0)); IK.arto(j['l' + s], j['k' + s], PIEDE, p, n.clone().multiplyScalar(.7).addScaledVector(f, H.due ? 0 : 1).add(V(0, .6, 0)), w * (vicino ? 1 : .8)); }
      }
    }
    if (this.mira > .01 && lib && !this.held) { R.root.updateMatrixWorld(true); const S = j['a' + T].getWorldPosition(V()), q = h ? h.pos : G.camera.position.clone().addScaledVector(Cam.dir, 34), d = q.clone().sub(S); if (d.length() > .4) { if (!su && !j.torso.userData.g) { j.torso.rotation.y = lerp(j.torso.rotation.y, T === 'R' ? .15 : -.15, this.mira); j.torso.updateWorldMatrix(false, true); } IK.arto(j['a' + T], j['e' + T], BR[T], S.addScaledVector(d.normalize(), 2), V(0, -1, 0), this.mira); } }
    const c = this.corda; if (c && lib) { R.root.updateMatrixWorld(true); const S = j['a' + c.arm].getWorldPosition(V()), d = c.pos.clone().sub(S); if (d.length() > .4) IK.arto(j['a' + c.arm], j['e' + c.arm], BR[c.arm], S.addScaledVector(d.normalize(), 2), V(0, -1, 0)); } // il braccio che regge la corda
  };

  PP.corpoSciro = function (dt) {
    const R = this.rig, j = R.j, z = this.Z, K = R.zampe || MIS; if (!z) return; const lotta = this.atk && this.atk.name !== 'bitten'; z.q = damp(z.q, z.on ? 1 : 0, z.on ? 16 : 11, dt); if (z.q < .01) { z.T = []; return; } const q = z.q, hs = this.mode === 'wall' ? this.vel.length() : Math.hypot(this.vel.x, this.vel.z), corsa = smooth(11, 17, hs), A = Math.min(.46, .1 + hs * .04) * smooth(.4, 3, hs) * K.a;
    if (!z.on) { return; } z.fz += dt * Math.min(3.5, hs / (4 * Math.max(.1, A))) * smooth(.3, 1.5, hs); const F = z.fz * TAU, pulsa = Math.sin(F * (corsa > .5 ? 1 : 2)), resp = Math.sin(G.time * 2.6), m = smooth(.4, 5, hs);
    // tronco: basso, disteso, spalle che rollano; la schiena si piega con la superficie
    const mix = (b, x, y, c) => { const r = j[b].rotation; r.set(lerp(r.x, x, q), lerp(r.y, y, q), lerp(r.z, c, q)); }, H = j.hips.position, amp = z.b * .62;
    H.y = lerp(H.y, K.h + resp * .012 + pulsa * .05 * m, q); H.z = lerp(H.z, K.z - pulsa * .06 * corsa, q); mix('hips', .1 + pulsa * .09 * corsa - z.b * .3, Math.sin(F) * .13 * m, Math.cos(F) * .07 * m);
    const td = lotta ? this.atk.name === 'claws' ? .35 : .5 : 0; mix('torso', K.torso - td - pulsa * .13 * corsa + amp, -Math.sin(F) * .24 * m, Math.sin(F + .6) * .16 * m); mix('head', K.testa + td * .6 + pulsa * .1 * m - amp * .55, Math.sin(F) * .14 * m + (1 - m) * Math.sin(G.time * .9) * .3, Math.sin(G.time * 1.3) * .08 * (1 - m)); if (!lotta) j.jaw.rotation.x = lerp(j.jaw.rotation.x, .16 + .12 * m + resp * .04, q);
    const lib = lotta ? 1 : 0; for (const [a, e, s] of ZAMPE) if (!(lib && a[0] !== 'l')) { const g = a[0] === 'l'; mix(a, g ? -1.5 : -1.35, 0, s * (g ? .7 : .85)); mix(e, g ? 1.5 : -.8, 0, 0); } R.root.updateMatrixWorld(true);
    const n = z.n, f = z.f, x = V().crossVectors(n, f), B = z.R.clone().addScaledVector(n, K.b), up = UP.clone().applyQuaternion(R.root.quaternion), passo = z.pr ? R.root.position.clone().sub(z.pr) : V(); z.pr = R.root.position.clone();
    ZAMPE.forEach(([a, e, s, fuori, av, f1, f2], i) => {
      z.w[i] = damp(z.w[i] ?? 1, lib && a[0] !== 'l' ? 0 : 1, 20, dt); const u = (z.fz + lerp(f1, f2, corsa > .5 ? 1 : 0)) % 1, st = u < .55, k = st ? u / .55 : (u - .55) / .45, dz = A * (st ? 1 - 2 * k : -1 + 2 * smooth(0, 1, k)), su = st ? 0 : Math.sin(k * Math.PI) * (.16 + .16 * m) * smooth(.4, 2, hs) * K.a, o = x.clone().multiplyScalar(s * (fuori * K.f * (K.fuori?.[a[0]] ?? 1) - Math.abs(dz) * .2)).addScaledVector(f, av * K.a + (K.avanti?.[a[0]] ?? 0) + dz), c = this.appoggio(B, o, n) || { p: z.R.clone().add(o), n }, T = c.p.clone().addScaledVector(c.n, .05 + su);
      const p = z.T[i]; if (!p || p.distanceTo(T) > 3.5) z.T[i] = T; else p.add(passo).lerp(T, 1 - Math.exp(-(st ? 34 : 26) * dt)); const fu = x.clone().multiplyScalar(s); IK.arto(j[a], j[e], PZ[this.id][e], z.T[i], up.clone().multiplyScalar(a[0] === 'l' ? .9 : 1).addScaledVector(fu, a[0] === 'b' && K.gomito || .65).addScaledVector(f, a[0] === 'l' ? .35 : a[0] === 'a' ? -.25 : 0), q * z.w[i]);
    });
  };
}
