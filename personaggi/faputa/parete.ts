// Faputa a sei zampe: striscia su pavimenti, muri e soffitti, girando attorno agli spigoli
const ASSI = ['x', 'y', 'z'] as const;
// Punte degli arti dello scheletro di comando, locali a gomito e ginocchio
const PUNTE: Dizionario<V3> = {
  eL: V(-.101303, -.662286, .073128), eR: V(.101406, -.66224, .073508),
  fL: V(-.107412, -.563296, .060381), fR: V(.107412, -.563296, .060381),
  kL: V(.091458, -.785857, .192251), kR: V(-.091669, -.785855, .192181)
};
// Giunti, lato, distanza di fianco, distanza in avanti, fase al trotto, fase al galoppo
const ZAMPE: [base: string, punta: string, lato: number, fianco: number, avanti: number, trotto: number, galoppo: number][] = [
  ['aL', 'eL', 1, .92, .5, 0, 0], ['bR', 'fR', -1, .82, -.16, 0, .42], ['lL', 'kL', 1, .8, -.98, 0, .62],
  ['aR', 'eR', -1, .92, .5, .5, .1], ['bL', 'fL', 1, .82, -.16, .5, .52], ['lR', 'kR', -1, .8, -.98, .5, .72]
];

Object.assign(Faputa.prototype, {
  // da una superficie di normale n a quella oltre lo spigolo, di normale a
  piega(n, m, a, Q) {
    const i = ASSI.find(k => a[k]), j = ASSI.find(k => n[k]), giu = (v: number) => Math.floor(v / 2) * 2, p = this.pos.clone();
    const E = a[i] > 0 ? giu(Q[i]) : giu(Q[i]) + 2, N0 = n[j] > 0 ? giu(Q[j]) + 2 : giu(Q[j]), dentro = N0 - n[j] * .5;
    if (i === 'y') { p.y = a.y > 0 ? E + .01 : E - this.h - .02; p[j] = dentro; }
    else { p[i] = E + a[i] * (this.hw + .03); if (j === 'y') p.y = dentro - 1.15; else p[j] = dentro; }
    if (p.y < World.y0 || World.box({ pos: p, hw: this.hw, h: this.h })) return false;
    this.pos.copy(p);
    const k = m.dot(a);
    this.nuova(a, m.clone().addScaledVector(a, -k).addScaledVector(n, -k));
    return true;
  },
  // cambia superficie e continua a muoversi nello stesso verso finché il comando non cambia
  nuova(n, m) {
    if (this.wB >= 1 || !this.wB) Snd.play('claw');
    this.wB = 0;
    this.jumps = 2;
    if (n.y > .5) {
      this.mode = 'norm';
      this.ground = true;
      this.wW = false;
      this.vel.copy(m).setY(0).multiplyScalar(12);
      if (Math.hypot(m.x, m.z) > .3) this.face = Math.atan2(m.x, m.z);
      this.airT = 0;
      this.segui = null;
      return;
    }
    this.mode = 'wall';
    this.wW = true;
    this.wn = n.clone();
    this.wf = m.clone().normalize();
    this.leaping = false;
    this.ground = false;
    this.segui = { d: this.dirI.clone(), m: m.clone().normalize() };
  },
  // dal suolo: testa contro il soffitto, oppure oltre il ciglio a testa in giù
  gira(I, dir, terra, fall) {
    this.dirI = dir.clone();
    if (this.stickT > 0 || this.dashT > 0 || this.atk) return;
    if (I.dash && !this.ground && fall > 2 && this.vel.y <= 0 && World.solid(this.pos.x, this.pos.y + this.h + .25, this.pos.z))
      return this.nuova(V(0, -1, 0), dir.lengthSq() ? dir.clone() : this.fwd());
    if (!this.gallop || !terra || this.ground) return;
    const a = Math.abs(dir.x) > Math.abs(dir.z) ? V(Math.sign(dir.x), 0, 0) : V(0, 0, Math.sign(dir.z)), Q = V(this.pos.x, this.pos.y - .5, this.pos.z);
    if (World.solid(Q.x, Q.y, Q.z) || !World.solid(Q.x - a.x * 1.1, Q.y, Q.z - a.z * 1.1)) return;
    if (World.solid(Q.x, Q.y - 2.1, Q.z) || Q.y - 2.1 < World.y0) return;
    this.piega(UP, dir, a, Q);
  },
  striscia(dt, dir, mag, sp, I) {
    const n = this.wn, su = n.y < -.5;
    this.dirI = dir.clone();
    if (I.pJump) {
      I.pJump = false;
      if (!su) return this.wallJump(dir);
      this.mode = 'norm';
      this.vel.copy(dir).multiplyScalar(9);
      this.vel.y = -6;
      this.stickT = .3;
      this.jumps = 1;
      this.airT = 1;
      Snd.play('jump');
      return;
    }
    // m = verso del moto lungo la superficie
    let m;
    if (mag < .1) { m = V(); this.segui = null; }
    else if (this.segui && dir.dot(this.segui.d) > .8) m = this.segui.m.clone();
    else {
      this.segui = null;
      m = dir.clone();
      if (!su) { const verso = -dir.dot(n); m.addScaledVector(n, verso); m.y = Math.abs(verso) > .15 ? verso : 0; }
    }
    const C = this.center(), pieno = (v: V3) => World.solid(v.x, v.y, v.z);
    const assi = ASSI.filter(k => !n[k] && Math.abs(m[k]) > .15).sort((a, b) => Math.abs(m[b]) - Math.abs(m[a])).map(k => { const v = V(); v[k] = Math.sign(m[k]); return v; });
    const Q = su ? V(C.x, this.pos.y + this.h + .5, C.z) : C.clone().addScaledVector(n, -this.hw - .5);
    if (!pieno(Q)) { // spigolo esterno
      for (const a of assi) if (pieno(Q.clone().addScaledVector(a, -1.1)) && this.piega(n, m, a, Q)) return;
      const giu = !su && World.solid(Q.x, this.pos.y + .1, Q.z);
      if (!giu || !assi.length) {
        this.mode = 'norm';
        if (m.y > .3) { this.vel.y = 9; this.vel.addScaledVector(n, -7); }
        return;
      }
    }
    for (const a of assi) { // angolo interno
      const u = a.y > 0 ? V(C.x, this.pos.y + this.h + .2, C.z) : C.clone().addScaledVector(a, this.hw + .25);
      if (a.y < 0 || !pieno(u)) continue;
      const k = m.dot(a);
      return this.nuova(a.clone().negate(), m.clone().addScaledVector(a, -k).addScaledVector(n, k));
    }
    this.vel.copy(m).multiplyScalar(sp * mag).addScaledVector(n, -2);
    if (mag > .1 && m.lengthSq() > .01) {
      this.wf = m.clone().normalize();
      if (Math.random() < dt * 12) FX.puff(C.addScaledVector(n, -.5), 1, 0xd8f0f0, 2, .35);
    }
    if (this.vel.y < 0 && this.pos.y < World.y0 + .1) this.mode = 'norm';
  },

  // dove poggia un arto che si allunga da B lungo o, rispetto a una superficie di normale n
  appoggio(B, o, n) {
    const L = o.length(), u = o.clone().divideScalar(L), g = n.clone().negate(), esito = (h: Urto) => ({ p: h.point, n: h.normal });
    const davanti = World.ray(B, u, L);
    if (davanti) return esito(davanti);
    const E = B.clone().add(o), sotto = World.ray(E, g, 1.35);
    if (sotto) return esito(sotto);
    const spigolo = World.ray(E.addScaledVector(g, 1.05), u.clone().negate(), L + .8);
    return spigolo ? esito(spigolo) : null;
  },
  // il corpo si inclina secondo la superficie davanti e dietro
  assetto(dt, up, f, p) {
    const z = this.striscio;
    z.on = (this.mode === 'wall' || (this.gallop && this.ground)) && this.hp > 0;
    if (!z.on) { z.a = z.b = 0; z.pr = null; return; }
    z.n = up.clone();
    z.f = f.clone();
    z.R = p.clone();
    const B = p.clone().addScaledVector(up, .5), pendenza = (d: number) => {
      const q = this.appoggio(B, f.clone().multiplyScalar(d), up);
      return q ? clamp(Math.atan2(q.n.dot(f), q.n.dot(up)), -1.35, 1.35) : 0;
    };
    const avanti = pendenza(1.05), dietro = pendenza(-.95);
    z.a = damp(z.a, (avanti + dietro) / 2, 15, dt);
    z.b = damp(z.b, avanti - dietro, 15, dt);
    const c = Math.cos(z.a), s = Math.sin(z.a), u = up.clone();
    up.multiplyScalar(c).addScaledVector(f, s);
    f.multiplyScalar(c).addScaledVector(u, -s);
    if (z.b > 0) p.addScaledVector(up, .16 * z.b);
  },
  // tronco basso e disteso, arti che si danno il cambio sugli appoggi
  seiZampe(dt) {
    const R = this.rig, j = R.j, z = this.striscio, lotta = this.atk && this.atk.name !== 'bitten';
    const q = z.q = damp(z.q, z.on ? 1 : 0, z.on ? 16 : 11, dt);
    if (q < .01) { z.T = []; return; }
    if (!z.on) return;
    const hs = this.mode === 'wall' ? this.vel.length() : Math.hypot(this.vel.x, this.vel.z), corsa = smooth(11, 17, hs);
    const A = Math.min(.46, .1 + hs * .04) * smooth(.4, 3, hs), m = smooth(.4, 5, hs);
    z.fz += dt * Math.min(3.5, hs / (4 * Math.max(.1, A))) * smooth(.3, 1.5, hs);
    const F = z.fz * TAU, pulsa = Math.sin(F * (corsa > .5 ? 1 : 2)), respiro = Math.sin(G.time * 2.6);
    const mix = (g: string, x: number, y: number, c: number) => { const r = j[g].rotation; r.set(lerp(r.x, x, q), lerp(r.y, y, q), lerp(r.z, c, q)); };
    const H = j.hips.position, amp = z.b * .62;
    H.y = lerp(H.y, .37 + respiro * .012 + pulsa * .05 * m, q);
    H.z = lerp(H.z, -.52 - pulsa * .06 * corsa, q);
    mix('hips', .1 + pulsa * .09 * corsa - z.b * .3, Math.sin(F) * .13 * m, Math.cos(F) * .07 * m);
    const td = lotta ? this.atk.name === 'claws' ? .35 : .5 : 0;
    mix('torso', 1.2 - td - pulsa * .13 * corsa + amp, -Math.sin(F) * .24 * m, Math.sin(F + .6) * .16 * m);
    mix('head', -.92 + td * .6 + pulsa * .1 * m - amp * .55, Math.sin(F) * .14 * m + (1 - m) * Math.sin(G.time * .9) * .3, Math.sin(G.time * 1.3) * .08 * (1 - m));
    if (!lotta) j.jaw.rotation.x = lerp(j.jaw.rotation.x, .16 + .12 * m + respiro * .04, q);
    const libera = (a: string) => lotta && a[0] !== 'l'; // le braccia impegnate a colpire non poggiano
    for (const [a, e, s] of ZAMPE) {
      if (libera(a)) continue;
      const gamba = a[0] === 'l';
      mix(a, gamba ? -1.5 : -1.35, 0, s * (gamba ? .7 : .85));
      mix(e, gamba ? 1.5 : -.8, 0, 0);
    }
    R.root.updateMatrixWorld(true);
    const { n, f } = z, x = V().crossVectors(n, f), B = z.R.clone().addScaledVector(n, .5), up = UP.clone().applyQuaternion(R.root.quaternion);
    const spostamento = z.pr ? R.root.position.clone().sub(z.pr) : V();
    z.pr = R.root.position.clone();
    ZAMPE.forEach(([a, e, s, fuori, avanti, trotto, galoppo], i) => {
      z.w[i] = damp(z.w[i] ?? 1, libera(a) ? 0 : 1, 20, dt);
      const u = (z.fz + lerp(trotto, galoppo, corsa > .5 ? 1 : 0)) % 1, terra = u < .55, k = terra ? u / .55 : (u - .55) / .45;
      const dz = A * (terra ? 1 - 2 * k : -1 + 2 * smooth(0, 1, k)), alzata = terra ? 0 : Math.sin(k * Math.PI) * (.16 + .16 * m) * smooth(.4, 2, hs);
      const o = x.clone().multiplyScalar(s * (fuori - Math.abs(dz) * .2)).addScaledVector(f, avanti + dz);
      const c = this.appoggio(B, o, n) || { p: z.R.clone().add(o), n }, T = c.p.clone().addScaledVector(c.n, .05 + alzata), p = z.T[i];
      if (!p || p.distanceTo(T) > 3.5) z.T[i] = T;
      else p.add(spostamento).lerp(T, 1 - Math.exp(-(terra ? 34 : 26) * dt));
      const polo = up.clone().multiplyScalar(a[0] === 'l' ? .9 : 1).addScaledVector(x, s * .65).addScaledVector(f, a[0] === 'l' ? .35 : a[0] === 'a' ? -.25 : 0);
      IK.arto(j[a], j[e], PUNTE[e], z.T[i], polo, q * z.w[i]);
    });
  }
} satisfies Partial<Faputa> & ThisType<Faputa>);
