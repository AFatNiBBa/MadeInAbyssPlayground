// Reg appeso a muri e soffitti
Object.assign(Reg.prototype, {
  tiene(p, n) { // c'è superficie a cui aggrapparsi?
    return n.y < -.5 ? World.solid(p.x, p.y + this.h + .5, p.z) : World.solid(p.x - n.x * (this.hw + .5), p.y + 1.5, p.z - n.z * (this.hw + .5));
  },
  accosta(n) { // punto libero più vicino lungo la superficie; false se non ci sta
    const p = this.pos, o = p.clone(), v = V(), [a, b] = n.y ? [V(1, 0, 0), V(0, 0, 1)] : [V(-n.z, 0, n.x), UP];
    for (let r = 0; r <= 2.1; r += .35) for (let i = 0, m = r ? 12 : 1; i < m; i++) {
      v.copy(a).multiplyScalar(Math.cos(i / m * TAU) * r).addScaledVector(b, Math.sin(i / m * TAU) * r);
      p.copy(o).add(v);
      if (p.y >= World.y0 && !World.box({ pos: p, hw: this.hw, h: this.h }) && this.tiene(p, n)) return true;
    }
    return false;
  },
  appendi(n) {
    this.mode = 'hang';
    this.wn = n.clone();
    this.vel.set(0, 0, 0);
    this.jumps = 2;
    this.leaping = false;
    this.ground = false;
    this.airT = 0;
    if (n.y > -.5) {
      const h = World.ray(V(this.pos.x, this.pos.y + 1.5, this.pos.z), n.clone().negate(), 2);
      if (h) this.pos.addScaledVector(n, this.hw + .03 - h.dist);
    }
    Snd.play('latch');
    const q = n.y < -.5 ? V(this.pos.x, this.pos.y + this.h, this.pos.z) : V(this.pos.x, this.pos.y + 1.5, this.pos.z).addScaledVector(n, -this.hw);
    FX.puff(q, 3, 0xe8dcc0, 2, .4);
    FX.sprite(q, 1, 0xffd890, .08);
  },
  muoviAppeso(dt, dir, mag, I) { // si sposta una mano dopo l'altra; da lì mira, spara e si lancia
    const n = this.wn, su = n.y < -.5;
    this.vel.set(0, 0, 0);
    this.jumps = 2;
    if (!this.tiene(this.pos, n)) { this.mode = 'norm'; return; }
    if (I.pJump) { I.pJump = false; this.staccati(dir, su); return; }
    if (mag < .1 || this.beaming || this.sparo) return;
    const m = dir.clone(), tiene = (v: V3) => this.tiene(this.pos.clone().addScaledVector(v, .3), n);
    if (!su) { const verso = -dir.dot(n); m.addScaledVector(n, verso); m.y = Math.abs(verso) > .15 ? verso : 0; }
    if (!su && m.y > .3 && !tiene(V(0, 1, 0))) { // in cima si issa sul bordo
      this.mode = 'norm';
      this.vel.copy(n).multiplyScalar(-3);
      this.vel.y = 13;
      this.stickT = .3;
      Snd.play('jump');
      return;
    }
    for (const a of ['x', 'y', 'z'] as const) if (m[a] && !tiene(V().setComponent('xyz'.indexOf(a), Math.sign(m[a])))) m[a] = 0;
    this.vel.copy(m).multiplyScalar(4.8 * this.m.spd * mag);
    const k = this.presa || 0; // bracciate percorse
    this.presa = k + this.vel.length() * dt * 1.15;
    if (Math.floor(k) !== Math.floor(this.presa)) Snd.play('step');
  },
  staccati(dir, su) {
    const n = this.wn;
    this.release();
    if (su || Cam.dir.dot(n) > .1) { // verso lo sguardo
      this.mode = 'norm';
      this.vel.copy(Cam.dir).multiplyScalar(su ? 17 : 23);
      this.vel.y = su ? Math.min(-2, this.vel.y) : Math.max(5, this.vel.y + 6);
      this.face = Math.atan2(Cam.dir.x, Cam.dir.z);
      this.stickT = .16;
      this.jumps = 1;
      this.airT = 1;
      this.lunge = .18;
      Snd.play('jump');
      FX.puff(this.center(), 6);
    } else if (dir.dot(n) > .2) this.wallJump(dir);
    else { // su, restando accanto al muro
      this.mode = 'norm';
      this.vel.copy(n).multiplyScalar(2.5);
      this.vel.y = 15.5;
      this.stickT = .3;
      this.jumps = 1;
      this.airT = 1;
      Snd.play('jump');
      FX.puff(this.center(), 5);
    }
  },

  // ---- pose. appeso: due = entrambe le mani sulla superficie, s = lato, g = presa principale ----
  assetto(dt, up, f, p) {
    if (this.mode !== 'hang') return;
    const n = this.wn, su = n.y < -.5, D = Cam.dir, H = this.appeso, y = this.pos.y, libero = !this.hook;
    if (su) {
      H.due = D.y > (H.due ? .5 : .68);
      if (libero) this.tiro = 'R';
      up.copy(UP);
      f.set(D.x, 0, D.z).normalize();
      const x = V().crossVectors(UP, f), w = G.time * 1.5;
      if (H.due) up.addScaledVector(f, Math.sin(w) * .035).normalize();
      else up.addScaledVector(x, -.13 + Math.sin(w) * .04).addScaledVector(f, Math.sin(w * .8) * .05).normalize();
      H.g = V(p.x, World.y0 > p.y ? p.y : Math.round(p.y / 2) * 2, p.z);
      p.copy(H.g).addScaledVector(up, H.due ? -1.72 : -1.86).addScaledVector(x, H.due ? 0 : -.2);
    } else {
      const v = D.dot(n), t = V().crossVectors(UP, n), oy = Math.sin(G.time * 1.7) * .012;
      H.due = v < (H.due ? -.28 : -.45);
      H.g = p.clone().setY(y + 1.62);
      if (H.due) {
        if (libero) this.tiro = 'R';
        f.copy(n).negate();
        up.copy(UP).addScaledVector(n, .36 + oy).normalize();
        p.addScaledVector(n, .3).setY(y + .22);
      } else { // di fianco al muro, sporto in fuori: tiene una mano vicina alla parete e punta con l'altra
        const k = D.dot(t);
        if (libero && Math.abs(k) > .22) H.s = Math.sign(k);
        f.copy(t).multiplyScalar(H.s).addScaledVector(n, clamp(v, 0, .75)).normalize();
        if (libero) this.tiro = V().crossVectors(UP, f).dot(n) < 0 ? 'R' : 'L';
        up.copy(UP).addScaledVector(n, .52 + oy * 2).normalize();
        p.addScaledVector(n, .3).setY(y + .2);
      }
    }
    f.addScaledVector(up, -f.dot(up)).normalize();
  },
  posaParete(dt) {
    const R = this.rig, j = R.j, H = this.appeso, n = this.wn, soffitto = n.y < -.5, h = this.hook, T = this.tiro, O = T === 'R' ? 'L' : 'R';
    const w = H.w = damp(H.w || 0, 1, 16, dt), onda = Math.sin(G.time * 1.5), k = this.presa || 0;
    const f = V(0, 0, 1).applyQuaternion(R.root.quaternion), x = V(1, 0, 0).applyQuaternion(R.root.quaternion);
    const bracciata = (i: number) => { // avanzamento e distacco della mano i
      const u = (k * .5 + i * .5) % 1, s = u < .5 ? u * 2 : 0;
      return { av: s ? s - .5 : .5 - (u - .5) * 2, su: Math.sin(s * Math.PI) };
    };
    const muove = this.vel.lengthSq() > .5 ? 1 : 0, vd = muove ? (H.vd = this.vel.clone().normalize()) : H.vd || V();
    H.m = damp(H.m || 0, muove, 9, dt);
    const ruota = (g: string, a: number, y = 0, z = 0) => { const r = j[g].rotation; r.set(lerp(r.x, a, w), lerp(r.y, y, w), lerp(r.z, z, w)); };
    if (!this.atk) ruota('torso', soffitto ? -.06 : H.due ? .16 : .05);
    const sguardo = Cam.dir.clone().applyQuaternion(R.root.quaternion.clone().invert());
    ruota('head', clamp(-Math.asin(clamp(sguardo.y, -1, 1)) * .75, -.75, .6), clamp(Math.atan2(sguardo.x, sguardo.z), -1.05, 1.05) * .85);
    ruota('lL', soffitto ? .12 + onda * .07 : 0);
    ruota('lR', soffitto ? -.1 + onda * .09 : 0);
    ruota('kL', soffitto ? .3 + onda * .05 : .3);
    ruota('kR', soffitto ? .55 - onda * .08 : .5);
    if (!H.due && !this.atk && !this.held) ruota('a' + T, .1, 0, T === 'L' ? .3 : -.3);
    R.root.updateMatrixWorld(true);

    // appigli: i punti restano fissi sulla superficie, le mani si danno il cambio quando si sposta
    const t = soffitto ? x : V().crossVectors(UP, n);
    H.G = H.G || {};
    for (const [s, i] of (H.due ? [['L', 0], ['R', 1]] : [[O, 0]]) as [Lato, number][]) {
      if (h && s === T) continue;
      const a = bracciata(i), p = H.g.clone(), lato = s === 'L' ? 1 : -1;
      if (H.due) p.addScaledVector(t, (soffitto ? .2 : -.21) * lato);
      p.addScaledVector(n, .13 + a.su * .16 * H.m).addScaledVector(vd, a.av * .36 * H.m);
      const g = H.G[s];
      if (!g || g.distanceTo(p) > 2.5) H.G[s] = p; else g.lerp(p, 1 - Math.exp(-22 * dt));
      const polo = soffitto ? f.clone().multiplyScalar(-1).addScaledVector(x, lato * .8) : V(0, -1, 0).addScaledVector(n, .5);
      IK.arto(j['a' + s], j['e' + s], PALMO[s], H.G[s], polo, w);
    }
    if (!H.due) delete H.G[T];
    if (soffitto) return;

    // piedi puntati contro la parete
    for (const [s, i] of [['L', 1], ['R', 0]] as [Lato, number][]) {
      const vicino = H.due || s === O, a = bracciata(i), lato = s === 'L' ? 1 : -1, p = H.g.clone().setY(this.pos.y).addScaledVector(n, .1);
      if (H.due) p.addScaledVector(t, -lato * .17).add(V(0, lato > 0 ? .3 : .52, 0)).addScaledVector(vd, a.av * .3 * H.m);
      else if (vicino) p.addScaledVector(f, .16).add(V(0, .34, 0)).addScaledVector(vd, a.av * .3 * H.m);
      else p.copy(R.root.position).addScaledVector(n, .1 + onda * .03).addScaledVector(f, -.12 + onda * .05).add(V(0, .04, 0));
      IK.arto(j['l' + s], j['k' + s], PIEDE, p, n.clone().multiplyScalar(.7).addScaledVector(f, H.due ? 0 : 1).add(V(0, .6, 0)), w * (vicino ? 1 : .8));
    }
  }
} satisfies Partial<Reg> & ThisType<Reg>);
