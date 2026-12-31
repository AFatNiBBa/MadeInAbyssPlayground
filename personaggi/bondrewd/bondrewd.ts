// Bondrewd: mosse e pose
class Bondrewd extends Player {
  declare rig: CorpoBondrewd; blade: number; rinculo: number; puntaT: number; volley: number; scattoT: number; wasBeam: boolean; posaTenuta: Posa; rete: FarCaress | null;
  constructor(id: string) {
    super(id);
    this.beamA = creaFascio(0xff2050, '.6');
    this.beamB = creaFascio(0xffc0d0, '1.');
    this.blade = 0;        // secondi di lame ancora estratte
    this.rinculo = 0;      // rinculo delle reliquie
    this.puntaT = 0;       // le reliquie restano puntate dopo l'ultimo colpo
    this.volley = 0;       // colpi della raffica in corso
    this.cooling = 0;      // pausa tra una raffica e l'altra
  }

  mosse(dt: number, I: Ingressi) {
    this.cooling = Math.max(0, this.cooling - dt);
    if (I.pE) FarCaress.comando(this);
    const armato = this.blade > 0;
    this.lame(dt);
    if (I.light) this.pugni(armato);
    if (I.pHeavy && this.ready('heavy', .8)) this.spazzata();
    if (I.pR && this.ready('r', 14)) this.estrai();
    this.reliquie(dt, I.q);
    this.sparagmos(dt, I.f);
  }

  // ---- lame degli avambracci ----
  estrai() {
    this.blade = 9;
    Snd.play('ignite');
    this.attack('unsheathe', .4, []);
    FX.burst(this.center(), 40, 0xff7020, 12);
    FX.arc(this.center(), G.camera.quaternion, .5, 0xff8030, .4, true, 4);
    G.shake(.3);
  }
  lame(dt: number) {
    if (this.blade <= 0) return;
    this.blade -= dt;
    if (this.blade <= 0) Snd.play('clank');
    for (const s of ['L', 'R'] as const) if (Math.random() < dt * 30) FX.glow.emit(this.rig.j['e' + s].localToWorld(V(0, rand(-1.9, -.5), 0)), V(0, 1.5, 0), .4, .16, 0xff8030);
  }
  fendente(s: number, big?: boolean) {
    const d = this.aimDir(this.center());
    this.turn(d);
    this.vel.addScaledVector(V(d.x, 0, d.z), 6);
    if (!this.ground && this.vel.y < 0) this.vel.y = 1;
    Snd.play('blade');
    FX.slash(this.center(), d, big ? 5 : 3.9, 0xff6a20, s, .28);
    if (big) FX.slash(this.center(), d, 4.6, 0xffb040, -s, .28);
    const p = this.center().addScaledVector(d, 2.3);
    if (this.area(p, big ? 3.6 : 2.9, big ? 42 : 21, { knock: big ? 12 : 3, heavy: big, burn: 3, color: 0xff7a30 })) Snd.play(big ? 'heavy' : 'hit');
    FX.burst(p, 12, 0xff8030, 9, { grav: 6 });
  }
  pugni(armato: boolean) {
    const colpo = (nome: string, dur: number, t: number, fn: () => void) => () => this.attack(nome, dur, [[t, fn]]);
    this.chainCombo(armato ? [
      colpo('slashR', .3, .09, () => this.fendente(.5)),
      colpo('slashL', .3, .09, () => this.fendente(2.5)),
      colpo('cross', .5, .17, () => this.fendente(.8, true))
    ] : [
      colpo('punchR', .26, .07, () => this.punch(1, 12, false, 0xffe0a0)),
      colpo('punchL', .26, .07, () => this.punch(-1, 12, false, 0xffe0a0)),
      colpo('punchR', .26, .07, () => this.punch(1, 12, false, 0xffe0a0)),
      colpo('cross', .45, .15, () => this.punch(-1, 27, true, 0xffe0a0))
    ]);
  }

  // ---- coda ----
  spazzata() {
    this.turn(Cam.dir.clone().setY(0).normalize());
    this.attack('tail', .55, [[.18, () => {
      const c = this.center();
      Snd.play('swing');
      Snd.play('throw');
      for (const giro of [0, Math.PI]) FX.arc(c.clone().add(V(0, -.2, 0)), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, this.face + giro)), 4.6, 0xffd060, .3);
      if (this.area(c, 4.6, 31, { heavy: true, knock: 17, up: 5 })) Snd.play('heavy');
    }]]);
  }

  // ---- raffiche di tre colpi, poi una pausa di raffreddamento ----
  reliquie(dt: number, tenuto: boolean) {
    const T = this.rig.reliquie, spara = tenuto && !this.cooling;
    this.rig.root.updateMatrixWorld(true);
    this.rinculo = damp(this.rinculo, 0, 14, dt);
    const bocca = T.localToWorld(V(0, 0, .55)), mira = () => this.aim(55, .13).point.clone();
    const verso = spara || this.puntaT > 0
      ? new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), mira().sub(T.getWorldPosition(V())).normalize())
      : this.rig.root.quaternion.clone();
    T.quaternion.slerp(T.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(verso), 1 - Math.exp(-18 * dt));
    T.scale.z = 1 - this.rinculo * .3;
    this.puntaT = Math.max(0, this.puntaT - dt);
    if (spara && this.en > 2 && this.ready('tur', .115, 1.5)) {
      this.puntaT = .4;
      this.rinculo = 1;
      this.colpoReliquia(bocca, mira().sub(bocca).normalize().add(randDir().multiplyScalar(.018)).normalize());
      if (++this.volley === 3) { this.volley = 0; this.cooling = .52; }
    }
    if (!tenuto) this.volley = 0;
  }
  colpoReliquia(da: V3, d: V3) {
    Snd.play('shot');
    FX.sprite(da, 1.1, 0xffc040, .07);
    const mesh = new THREE.Mesh(GEO.oct, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc040).multiplyScalar(2.4) }));
    mesh.scale.set(.09, .09, .5);
    G.scene.add(mesh);
    Shots.add({
      pos: da, vel: d.multiplyScalar(80), r: .35, own: 'p', mesh, look: true, life: 1,
      hit: (p, e) => {
        if (e) { this.deal(e as Enemy, 7.5, { at: p, knock: 1, tick: true, color: 0xffc040 }); Snd.play('hit'); }
        FX.burst(p, 6, 0xffc040, 6);
      }
    });
  }

  // ---- Sparagmos: raggio continuo dalla visiera ----
  sparagmos(dt: number, tenuto: boolean) {
    const on = tenuto && this.en > (this.wasBeam ? 1 : 10);
    if (on) this.raggio(dt); else this.beamA.visible = this.beamB.visible = false;
    this.wasBeam = on;
    Snd.loop('laser', on);
  }
  raggio(dt: number) {
    this.beaming = true;
    this.en -= 20 * dt;
    this.rig.root.updateMatrixWorld(true);
    const o = this.rig.visiera.getWorldPosition(V()), d = this.aimDir(o), h = World.ray(o, d, 60), L = h ? h.dist : 60;
    this.turn(this.aimDir(this.center())); // dal centro e non dalla visiera: con la vista scollegata il mirino segue lui, e girerebbe su sé stesso
    if (!this.wasBeam) Snd.play('ignite');
    for (const [m, k] of [[this.beamA, .15], [this.beamB, .06]] as [MagliaShader, number][]) {
      const u = m.material.uniforms;
      m.visible = true;
      m.position.copy(o);
      m.quaternion.setFromUnitVectors(UP, d);
      u.r0.value = u.r1.value = k * (1 + Math.sin(G.time * 70) * .2);
      u.len.value = L;
    }
    const fine = o.clone().addScaledVector(d, L);
    FX.sprite(fine, 1.2, 0xff4070, .06);
    FX.burst(fine, 2, 0xff5080, 9);
    FX.sprite(o, .7, 0xff3060, .05, 'glow');
    this.tick -= dt;
    if (this.tick > 0) return;
    this.tick = .1;
    for (const e of [...G.enemies]) {
      if (e.dead) continue;
      const v = e.center().sub(o), t = v.dot(d);
      if (t <= 0 || t >= L + e.radius || v.addScaledVector(d, -t).length() >= e.radius + .25) continue;
      const at = o.clone().addScaledVector(d, Math.max(0, t - e.radius));
      this.deal(e, 9.5 * this.m.beam, { at, tick: true, pierce: 1, color: 0xff4070 });
      FX.sprite(at, 1.6, 0xff4070, .08);
    }
  }

  // ---- pose ----
  animate(dt: number, mag: number) {
    super.animate(dt, mag);
    this.rig.segui(this, dt);
  }
  posaPropria({ P }: { P: Posa }) {
    if (this.beaming) { P.aR = [-2, 0, .3]; P.eR = [-1.5]; P.aL = [.4, 0, .4]; P.torso = [.1]; }
  }
  posaAttacco(A: PosaInCorso, nome: string, k: number) {
    const { P } = A;
    switch (nome) {
      case 'punchR': case 'punchL': this.posaPugno(A, nome === 'punchR', k < .22); break;
      case 'slashR': case 'slashL': {
        const [a, e, b, q] = nome === 'slashR' ? ['aR', 'eR', 'aL', 1] : ['aL', 'eL', 'aR', -1], carica = k < .28;
        P.torso = [.1, (carica ? -.8 : .9) * q, 0];
        P[a] = [-1.4, 0, (carica ? -1.4 : .7) * q];
        P[e] = [-.05];
        P[b] = [.4, 0, .7 * q];
      } break;
      case 'cross': {
        const carica = k < .33;
        P.torso = [carica ? -.25 : .4];
        P.aL = [carica ? -2.4 : -1.1, 0, carica ? 1 : -.7];
        P.aR = [carica ? -2.4 : -1.1, 0, carica ? -1 : .7];
        P.eL = P.eR = [carica ? -.7 : 0];
      } break;
      case 'unsheathe': P.aL = [-.3, 0, 1.4]; P.aR = [-.3, 0, -1.4]; P.eL = P.eR = [0]; P.torso = [-.2]; P.head = [-.2]; break;
      case 'tail': P.torso = [.5]; P.aL = [.5, 0, .9]; P.aR = [.5, 0, -.9]; break;
    }
  }
  // Movimenti a scatti: fuori dagli attacchi la posa avanza un passo alla volta.
  applicaPosa(P: Posa, dt: number, ritmo: number) {
    const rapida = ritmo > 23;
    this.scattoT = (this.scattoT || 0) - dt;
    if (rapida || !this.posaTenuta || this.scattoT <= 0) {
      this.scattoT = .085;
      this.posaTenuta = P;
      if (!rapida && !P.head) P.head = [0, Math.round(Math.sin(G.time * .7) * 2) * .16, Math.round(Math.sin(G.time * 1.1) * 1.4) * .07];
    }
    this.rig.pose(this.posaTenuta, dt, rapida ? ritmo : 38);
  }
  dopoPosa() { // con la coda il corpo fa un giro completo
    const a = this.atk;
    if (a?.name === 'tail') this.rig.j.hips.rotation.y = smooth(.12, .8, a.t / a.dur) * TAU;
  }
}

CHARS.bondrewd = {
  classe: Bondrewd, modello: MODELLO_BONDREWD, build: () => new CorpoBondrewd(),
  name: 'Bondrewd', role: 'Fischietto bianco · reliquie', hp: 110, speed: 10.5, salto: 15, raggi: true, color: 0xff8a40,
  desc: 'Combina il colpo di coda con le armi degli avambracci. Sparagmos concentra il danno in un raggio continuo.',
  moves: [['Pugni', 'Pugni / fendenti', 'light'], ['Coda', 'Spazzata di coda', 'heavy', .8], ['Far Caress', 'Far Caress', 'e', 5], ['Reliquie', 'Raffica di reliquie', 'q', 0], ['Lame', 'Lame degli avambracci', 'r', 14], ['Sparag-mos', 'Sparagmos', 'f', 0]],
  tip: 'Premi {e} per spingere il bersaglio contro terra o un muro con Far Caress. Premi di nuovo {e} per stringere e staccare la rete. Tieni {f} per mantenere il raggio.'
};
