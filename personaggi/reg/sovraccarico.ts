// Sovraccarico (R lo attiva e lo spegne): Reg avanza a balzi e i cavi gli girano attorno a spirale.
//   slancio       balzo in corso { tempo, durata, aggancio }; aggancio = può attaccarsi a un muro
//   recupero      pausa a terra tra un balzo e l'altro
//   apertura      0..1, quanto l'attacco leggero allarga le spirali
//   inclinazione  0..1, quanto le spirali si dispongono lungo la traiettoria
//   disteso       1 in aria: il corpo si allunga
Object.assign(Reg.prototype, {
  azzeraSovraccarico() {
    this.slancio = null;
    this.recupero = this.apertura = this.inclinazione = this.disteso = 0;
    this.rotazione = this.impulsoT = this.arcoT = 0;
  },
  commutaSovraccarico() {
    this.sovraccarico = !this.sovraccarico;
    this.azzeraSovraccarico();
    this.lunge = 0;
    if (this.sovraccarico) {
      if (this.held) this.posa();
      this.release();
      this.hook = this.atk = null;
      this.dashT = 0;
    }
    Snd.play(this.sovraccarico ? 'ignite' : 'reel');
    UI.toast(this.sovraccarico ? 'Sovraccarico' : 'Sovraccarico disattivato');
  },
  raggioSpirale() { return 1.28 + 3.42 * this.apertura; },

  // ---- comandi: camminare diventa una serie di balzi ----
  comandiSovraccarico(I, dt) {
    const i = { ...I, r: false };
    if (I.pR && this.hp > 0 && G.state === 'play') this.commutaSovraccarico();
    if (!this.sovraccarico || this.hp <= 0) return i;
    if (this.mode === 'ride') { this.apertura = 0; return i; }
    this.apertura = damp(this.apertura, i.light ? 1 : 0, 12, dt);
    i.light = i.pDash = false;
    const muro = this.mode === 'hang';
    if (!muro && this.mode !== 'norm') { this.slancio = null; return i; }
    const salto = i.pJump && (muro || this.ground || this.jumps > 0);
    i.pJump = i.jump = false;
    this.recupero = Math.max(0, this.recupero - dt);
    if (muro && !salto) { i.mx = i.my = 0; return i; }
    if (salto || (this.ground && !this.recupero && Math.hypot(i.mx, i.my) > .1)) this.balza(i, salto, muro);
    if (this.slancio || this.recupero) i.mx = i.my = 0;
    return i;
  },
  balza(i, salto, muro) {
    let yaw = Cam.yaw - Math.atan2(i.mx, i.my), vy = i.dash ? 14.5 : 12.8;
    let speed = this.def.speed * this.m.spd * (i.dash ? 3.15 : 2.45) * (this.slowed > 0 ? .45 : 1);
    if (salto) { // verso lo sguardo
      const d = Cam.dir.clone().normalize();
      if (muro) { // guardando il muro di partenza, rimbalza verso l'esterno
        const dot = d.dot(this.wn);
        if (dot < .24) d.addScaledVector(this.wn, Math.max(.24, -dot) - dot);
        this.mode = 'norm';
      }
      d.y = clamp(d.y, 0, .72);
      d.normalize();
      yaw = Math.atan2(d.x, d.z);
      const h = World.ray(this.center(), d, 42), piano = Math.hypot(d.x, d.z);
      if (h && Math.abs(h.normal.y) < .4) {
        // Mantieni l'arco di un balzo normale e aggiungi la quota del bersaglio.
        speed = Math.max(speed, h.dist * piano / (2 * vy / 38 - .05));
        vy += speed * d.y / Math.max(.1, piano);
      } else { speed *= 1.32; vy += 5; }
      this.jumps = muro || this.ground ? 1 : this.jumps - 1;
      this.airT = 1;
      Snd.play('jump');
    }
    this.face = yaw;
    this.vel.set(Math.sin(yaw) * speed, vy, Math.cos(yaw) * speed);
    this.slancio = { tempo: 0, durata: 2 * vy / 38, aggancio: salto };
    this.lunge = this.stickT = this.slancio.durata + .06;
    this.ground = false;
    FX.puff(this.pos, 3, 0x867b70, 2, .32);
  },

  // ---- balzo in corso, colpi e scariche delle spirali ----
  passoSovraccarico(dt) {
    const b = this.slancio;
    if (b) {
      b.tempo += dt;
      if (b.aggancio && this.hitN && Math.abs(this.hitN.y) < .4 && this.tiene(this.pos, this.hitN)) {
        this.appendi(this.hitN);
        this.stickT = 0;
      }
      if (this.ground || this.hitN || b.tempo > b.durata + .08) {
        this.slancio = null;
        this.lunge = 0;
        if (this.ground) { this.vel.x = this.vel.z = 0; this.recupero = .09; }
      }
    }
    const inAria = !this.ground && this.mode !== 'hang' && this.mode !== 'ride';
    this.disteso = inAria ? 1 : 0;
    this.inclinazione = clamp(this.inclinazione + (inAria ? 1 : -1) * dt * 7);
    this.rotazione += dt;
    if (this.sparo || this.hp <= 0) return;
    this.impulsoT -= dt;
    this.arcoT -= dt;
    const c = this.mode === 'hang' ? this.center().addScaledVector(this.wn, .3) : this.pos.clone().addScaledVector(UP, .7);
    if (this.impulsoT <= 0 && this.apertura > .1 && !this.hook && !this.held && this.mode !== 'ride') {
      this.impulsoT = .16;
      if (this.area(c, this.raggioSpirale() + .45, 11, { knock: 6 })) Snd.play('hit');
    }
    if (this.arcoT <= 0) {
      this.arcoT = rand(.065, .14);
      const a = randDir(), b = randDir(), punta = c.clone().addScaledVector(a, rand(1.05, 2.1));
      FX.bolt(c.clone().addScaledVector(b, .46), punta, 0xb7eaff, .023, .12);
      FX.bolt(punta, c.clone().addScaledVector(b, 1.3), 0x726fff, .012, .09);
    }
  },

  posaSovraccarico() { // accucciato a terra e sulle pareti, disteso in volo
    const { root, j } = this.rig, k = this.disteso, spara = !!this.sparo;
    if (this.mode === 'hang') {
      const n = this.wn, x = V().crossVectors(n, Math.abs(n.y) > .9 ? this.fwd() : UP).normalize();
      root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, n, V().crossVectors(x, n)));
      root.position.copy(this.center()).addScaledVector(n, n.y < -.9 ? 1.15 - this.h : -this.hw);
    }
    j.hips.rotation.set(0, 0, 0);
    j.torso.rotation.set(spara ? .55 : 1.12 + k * (.45 - .012 * this.vel.y), 0, 0);
    j.head.rotation.set(spara ? -.48 : -.91 - .39 * k, 0, 0);
    for (const s of ['L', 'R']) {
      const lato = s === 'L' ? 1 : -1;
      j['l' + s].rotation.set(-1.36 + k * (2.68 + .13 * lato), 0, (.61 - .49 * k) * lato);
      j['k' + s].rotation.set(2.42 - k * (2.07 + .19 * lato), 0, 0);
      j['a' + s].rotation.set(-.62 + .51 * k, 0, (1.02 - .55 * k) * lato);
      j['e' + s].rotation.set(-.35, 0, 0);
    }
    root.updateMatrixWorld(true);
  },

  // percorso di un cavo attorno al corpo, dal gomito alla mano: n + 1 punti
  spirale(s, start, n) {
    const t = this.rotazione, side = s === 'L' ? 1 : -1, r = this.raggioSpirale(), k = this.inclinazione, path = [start.clone()];
    // Inclina il piano di rotazione fino a disporlo attorno alla traiettoria.
    const pitch = k * (Math.PI / 2 - Math.atan2(this.vel.y, Math.max(1, Math.hypot(this.vel.x, this.vel.z))));
    const sin = Math.sin(pitch), cos = Math.cos(pitch);
    for (let i = 1; i <= n; i++) {
      const u = i / n, a = t * 5.7 + u * 10.4 + (side < 0 ? Math.PI : 0);
      const rho = (.54 + (r - .54) * u) * (1 + .055 * Math.sin(3 * a + t));
      const h = .34 + (.52 + .3 * Math.sin(a * 1.6 + t + side)) * (1 - u) + .16 * Math.sin(a + t) + .11 * side;
      const z = rho * Math.cos(a), asse = (h - .74) * (1 - k) + k * (1.9 * u - .95);
      const v = V(rho * Math.sin(a), .74 + asse * cos - z * sin, asse * sin + z * cos).applyMatrix4(this.rig.root.matrixWorld);
      path.push(v.lerp(start, 1 - smooth(0, .15, u)));
    }
    return path;
  }
} satisfies Partial<Reg> & ThisType<Reg>);
