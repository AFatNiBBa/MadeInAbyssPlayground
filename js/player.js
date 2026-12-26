const CHARS = {
  brina: { name: 'Brina', role: 'Palombara · mobilità e distruzione', build: buildBrina, hp: 120, speed: 11, color: 0xffb050, desc: 'Due argani, due ancore e la lampada di un faro spento. Vola tra le rovine e scava tutto ciò che la intralcia.',
    moves: [['', 'Pugni d’ancora', 'light'], ['', 'Ancora a distanza', 'heavy', .55], ['', 'Aggancia / dondola', 'e', .3], ['', 'Vola al bersaglio', 'c', .5], ['', 'Tira a te / posa', 'q', .5], ['', 'Lancia la presa', 'v', .3], ['', 'Mulinello (tieni)', 'r', 0], ['', 'Faro Rosso', 'f', 7]], tip: 'Salta contro un muro per aggrapparti: guarda altrove per mirare con l’altro braccio, {jump} per lanciarti. Tieni premuto {heavy} per lasciare l’ancora penzolante, ripremi {q} per posare ciò che reggi.' },
  ottone: { name: 'Madre Ottone', role: 'Orologiaia · arsenale meccanico', build: buildOttone, hp: 110, speed: 10.5, color: 0xff8a40, desc: 'Porcellana, molle e lancette roventi. Costruì l’orologio della città; ora ne porta addosso i pezzi migliori.',
    moves: [['', 'Pugni / Lancette', 'light'], ['', 'Coda a pendolo', 'heavy', .8], ['', 'Rete di molle', 'e', 5], ['', 'Torretta a cucù (tieni)', 'q', 0], ['', 'Lancette roventi', 'r', 14], ['', 'Laser di rubino (tieni)', 'f', 0]], tip: 'Con le lancette fuori i pugni diventano fendenti ampi che incendiano.' },
  sciro: { name: 'Sciro', role: 'Creatura di vetro · ferocia pura', build: buildSciro, hp: 100, speed: 12, color: 0x50d0ff, desc: 'Nata dalle vetrate della cattedrale sommersa. Quattro braccia, sei appoggi e una fame antichissima.',
    moves: [['', 'Raffica di pugni (tieni)', 'light'], ['', 'Artigli', 'heavy', .5], ['', 'Morso (cura)', 'e', 2.6], ['', 'Balzo potente', 'q', .7], ['', 'Bava di vetro', 'r', 6]], tip: 'Tieni {dash} per correre su sei arti e passare da pavimento a muri e soffitti. La bava incolla al suolo le creature.' }
};
const yawQ = y => new THREE.Quaternion().setFromAxisAngle(UP, y);

class Player {
  constructor(id) {
    this.id = id; this.def = CHARS[id]; this.tipo = this.def.tipo || id; /* tipo: di chi usa mosse e movimento */ this.rig = this.def.build(); G.scene.add(this.rig.root); this.pos = V(0, 0, 0); this.vel = V(); this.hw = .55; this.h = 2.1;
    this.maxhp = this.hp = this.def.hp; this.en = 100; this.face = 0; this.mode = 'norm'; this.cd = {}; this.jumps = 2; this.phase = 0; this.inv = 0; this.dashT = 0; this.combo = 0; this.comboT = 0; this.tick = 0; this.hurtT = 0; this.airT = 0; this.stepT = 0; this.blade = 0; this.aimT = 0; this.stickT = 0; this.side = 1; this.slowed = 0; this.lunge = 0;
    this.up = UP.clone(); this.atk = null; this.tiro = 'R'; this.m = { dmg: 1, cd: 1, en: 1, spd: 1, steal: 0, beam: 1, crit: .06 };
    if (id === 'brina') { this.chains = { L: new Chain(), R: new Chain() }; const r = this.hookRig = new Rig(); this.hookM = r.root; anchorMesh(r, r.root, r.mat(0x5d7488), 1.3); this.hookM.visible = false; G.scene.add(r.root); { const q = new Rig(); anchorMesh(q, q.root, q.mat(0x5d7488), 1.3); this.cordaM = q.root; q.root.visible = false; G.scene.add(q.root); } this.corda = null; this.spinM = []; for (let i = 0; i < 2; i++) { const q = new Rig(); anchorMesh(q, q.root, q.mat(0x5d7488), 1.5); q.root.visible = false; G.scene.add(q.root); this.spinM.push(q.root); } this.hook = null; this.held = null; }
    const beam = (c, hot) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 28, 40, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: World.t, c: { value: new THREE.Color(c) }, r0: { value: .3 }, r1: { value: 1 }, len: { value: 1 }, kl: { value: 1e9 } }, vertexShader: `uniform float r0,r1,len,kl;varying vec2 u;varying float f;void main(){float y=position.y+.5;float r=mix(r0,r1,min(1.,y*len/min(len,kl)));vec3 p=vec3(position.x*r,y*len,position.z*r);u=vec2(uv.x,y*len);vec4 m=modelViewMatrix*vec4(p,1.);vec3 n=normalize(normalMatrix*vec3(position.x,0.,position.z));f=abs(dot(n,normalize(m.xyz)));gl_Position=projectionMatrix*m;}`, fragmentShader: `uniform vec3 c;uniform float t;varying vec2 u;varying float f;${NOISE}void main(){float n=ns(vec2(u.x*14.,u.y*.35-t*26.));float k=smoothstep(.25,.75,n);gl_FragColor=vec4(mix(c*1.6,vec3(1.,.85,.75)*2.2,k*(.45+.55*f)*${hot}),(.66+.34*k)*smoothstep(0.,1.2,u.y));}` })); m.frustumCulled = false; m.visible = false; G.scene.add(m); return m; };
    if (id === 'brina') { this.beamA = beam(0xff2015, '.55'); this.beamB = beam(0xff7050, '1.'); } if (id === 'ottone') { this.beamA = beam(0xff2050, '.6'); this.beamB = beam(0xffc0d0, '1.'); }
  }
  dispose() { [this.rig.root, this.hookM, this.cordaM, this.beamA, this.beamB, ...(this.spinM || []), this.held?.mesh].forEach(o => o && G.scene.remove(o)); this.faro = null; if (this.chains) { this.chains.L.free(); this.chains.R.free(); } Snd.stopLoops(); }
  center() { return V(this.pos.x, this.pos.y + 1.15, this.pos.z); }
  ready(k, cd, cost = 0) { if ((this.cd[k] || 0) > 0 || this.en < cost) return false; this.cd[k] = cd * this.m.cd; this.en -= cost; return true; }
  // ---- mira ----
  aim(range = 46, assist = .05) {
    const o = G.camera.position, d = Cam.dir, st = Math.max(0, this.center().sub(o).dot(d)) + .3, w = World.ray(o.clone().addScaledVector(d, st), d, range); const wd = w ? w.dist + st : 1e9; let best = null, bs = 1;
    for (const e of G.enemies) { if (e.dead || e === this.held?.e) continue; const v = e.center().sub(o), t = v.dot(d); if (t < st - 1 || t - st > range + e.radius || t > wd + e.radius) continue; const perp = v.addScaledVector(d, -t).length(), s = perp / (e.radius + t * assist); if (s < bs) { bs = s; best = e; } }
    if (best) return { type: 'enemy', e: best, point: best.center() };
    if (w) return { type: w.block >= 0 ? 'block' : 'ground', ...w }; return { type: 'none', point: o.clone().addScaledVector(d, st + range) };
  }
  aimDir(from) { return this.aim(60).point.clone().sub(from).normalize(); }
  hand(n = 'R') { const v = V(0, -.45, 0); this.rig.root.updateMatrixWorld(true); return this.rig.j['e' + n].localToWorld(v); }
  turn(d) { this.face = Math.atan2(d.x, d.z); this.aimT = .3; }
  fwd() { return V(Math.sin(this.face), 0, Math.cos(this.face)); }
  deal(e, dmg, o = {}) {
    const crit = Math.random() < this.m.crit, d = dmg * this.m.dmg * (crit ? 2 : 1) * rand(.93, 1.07), r = e.hit(d, { from: this.center(), crit, ...o }); if (r > 0) { G.combo++; G.comboT = 3; if (!o.tick) this.en = Math.min(100, this.en + 2.5); if (this.m.steal) this.heal(r * this.m.steal, true); } return r;
  }
  area(c, r, dmg, o = {}) { let n = 0; for (const e of [...G.enemies]) if (!e.dead && e !== this.held?.e && e.center().distanceTo(c) < r + e.radius) { this.deal(e, dmg, { at: e.near(c), ...o }); n++; } if (n && !o.tick) { G.stop(o.heavy ? .09 : .045); G.shake(o.heavy ? .55 : .2); } return n; }
  heal(n, quiet) { if (this.hp <= 0) return; this.hp = Math.min(this.maxhp, this.hp + n); if (!quiet) { FX.number(this.center(), '+' + Math.round(n), 'heal'); Snd.play('heal'); for (let i = 0; i < 16; i++) FX.glow.emit(this.center().add(randDir()), V(0, rand(1, 4), 0), .8, .2, 0x70ffa0); } }
  hurt(dmg, from) {
    if (this.hp <= 0 || G.state !== 'play') return false; if (this.inv > 0) { if (this.dashT > 0 && !this.pf) { this.pf = true; G.slow(.75, .28); this.en = Math.min(100, this.en + 25); Snd.play('perfect'); UI.toast('Schivata perfetta!'); FX.arc(this.center(), G.camera.quaternion, .5, 0x9fffff, .5, true, 7); } return false; }
    this.hp -= dmg; this.inv = .55; this.hurtT = .3; G.shake(.6); G.stop(.06); Snd.play('hurt'); UI.hurt(); FX.hit(this.center(), 0xff6060, true); if (from && this.mode === 'norm') { const d = this.pos.clone().sub(from).setY(0).normalize(); this.vel.addScaledVector(d, 11); this.vel.y = Math.max(this.vel.y, 5); }
    if (this.hp <= 0) { this.hp = 0; Game.over(); } return true;
  }
  attack(name, dur, hits, o = {}) { this.atk = { name, t: 0, dur, hits: hits.map(h => ({ t: h[0], fn: h[1] })), ...o }; }
  // ---- aggiornamento ----
  update(dt, I) {
    for (const k in this.cd) this.cd[k] = Math.max(0, this.cd[k] - dt); for (const k of ['inv', 'hurtT', 'aimT', 'stickT', 'slowed', 'comboT', 'lunge']) this[k] = Math.max(0, this[k] - dt); if ((!I.f || this.id === 'brina') && !I.q) this.en = Math.min(100, this.en + 10 * this.m.en * dt); else this.en = Math.min(100, this.en + 3 * dt);
    const f = V(Math.sin(Cam.yaw), 0, Math.cos(Cam.yaw)), r = V(-f.z, 0, f.x), dir = f.multiplyScalar(I.my).addScaledVector(r, I.mx), mag = Math.min(1, dir.length()); if (mag > .1) dir.normalize(); else dir.set(0, 0, 0);
    this.gallop = this.tipo === 'sciro' && I.dash && mag > .1 && this.dashT <= 0; let sp = this.def.speed * this.m.spd * (this.gallop ? 1.75 : 1) * (this.slowed > 0 ? .45 : 1); if (this.beaming) sp *= .5;
    this.beaming = false; this.spinning = false;
    if (I.pDash && this.ready('dash', .75)) { const d = mag > .1 ? dir.clone() : this.fwd(); this.release(); this.mode = 'norm'; this.dashT = .24; this.inv = .36; this.pf = false; this.dashD = d; this.vel.copy(d).multiplyScalar(32); if (!this.atk) this.face = Math.atan2(d.x, d.z); Snd.play('dash'); FX.puff(this.pos, 7); }
    if (this.dashT > 0) { this.dashT -= dt; this.vel.x = this.dashD.x * 32; this.vel.z = this.dashD.z * 32; this.vel.y = Math.max(-1, this.vel.y * .6); for (let i = 0; i < 2; i++) FX.glow.emit(this.center().add(randDir().multiplyScalar(.6)), V(), .3, .35, this.def.color); if (this.dashT <= 0) this.vel.multiplyScalar(.4); }
    else if (this.mode === 'wall') this.wallMove(dt, dir, mag, sp, I);
    else if (this.mode === 'zip') { const h = this.hook, p = h ? this.hookPoint() : null; if (!h || (this.zipT -= dt) < 0) { this.release(); this.mode = 'norm'; } else { const d = p.clone().sub(this.center()), L = d.length(); this.vel.copy(d.normalize()).multiplyScalar(44); this.face = Math.atan2(d.x, d.z); FX.glow.emit(this.center(), V(), .3, .3, 0xffc070); if (L < (h.e ? h.e.radius + 1.4 : 1.7) || (this.hitN && L < 4)) this.arrive(h); } }
    else if (this.mode === 'ride') { const e = this.rideE; if (!e || e.dead) { this.mode = 'norm'; this.vel.y = 9; } else if (!this.sella(e)) { this.mode = 'norm'; this.vel.set(0, 6, 0); this.stickT = .2; } else { this.vel.set(0, 0, 0); this.inv = Math.max(this.inv, .1); if (I.pJump) { this.mode = 'norm'; this.vel.set(dir.x * 10, 15, dir.z * 10); this.jumps = 1; Snd.play('jump'); I.pJump = false; } } }
    else if (this.mode === 'hang') this.appesa(dt, dir, mag, I);
    else {
      const acc = this.lunge > 0 ? 0 : this.leaping ? 1.1 : this.ground ? 14 : this.mode === 'swing' ? 1.2 : 4.5; if (this.mode !== 'swing') { this.vel.x = damp(this.vel.x, dir.x * sp * mag, acc, dt); this.vel.z = damp(this.vel.z, dir.z * sp * mag, acc, dt); } else { this.vel.x += dir.x * 26 * dt; this.vel.z += dir.z * 26 * dt; }
      this.vel.y -= (this.vel.y > 0 && I.jump ? 26 : 38) * dt; this.vel.y = Math.max(this.vel.y, -45); if (mag > .1 && this.aimT <= 0) this.face += angDiff(this.face, Math.atan2(dir.x, dir.z)) * (1 - Math.exp(-14 * dt));
      if (this.mode === 'swing') this.swing(dt, I);
      if (I.pJump && (this.ground || this.airT < .12 || this.jumps > 0)) { const g = this.ground || this.airT < .12; this.jumps = g ? 1 : this.jumps - 1; this.vel.y = this.tipo === 'sciro' ? 17.5 : 15; this.airT = 1; Snd.play('jump'); FX.puff(this.pos, 6); if (!g) FX.ground(this.pos, .3, 0xcffff4, .3, 1.6); }
    }
    const wasG = this.ground, fall = this.vel.y, salta = I.pJump || this.airT >= 1; if (this.mode !== 'ride') World.move(this, dt); else this.ground = false; if (this.ground) { if (!wasG && fall < -12) { Snd.play('land'); FX.puff(this.pos, 8); if (this.leaping) { this.area(this.pos, 4.5, 24, { heavy: true, knock: 9 }); FX.ground(this.pos, 1, 0x60e0ff, .4, 5); G.shake(.4); } } this.jumps = 2; this.airT = 0; if (this.mode !== 'zip' && this.mode !== 'swing') this.mode = 'norm'; this.leaping = false; } else this.airT += dt;
    // aggancio ai muri
    if (this.hitN && this.stickT <= 0 && this.dashT <= 0 && this.id === 'brina' && this.mode === 'norm' && mag > .1 && dir.dot(this.hitN) < -.4 && !this.ground && this.tiene(this.pos, this.hitN)) this.appendi(this.hitN);
    if (this.tipo === 'sciro' && this.mode === 'norm') this.gira(I, dir, wasG && !salta, fall);
    if (this.hitN && this.stickT <= 0 && this.dashT <= 0 && this.tipo === 'sciro' && this.mode === 'norm' && mag > .1 && dir.dot(this.hitN) < -.2 && (!this.ground || this.gallop)) { this.segui = null; this.wf = UP.clone(); this.mode = 'wall'; this.wn = this.hitN.clone(); this.jumps = 2; this.vel.y = Math.max(this.vel.y, 5); this.pos.y += .06; Snd.play('step'); }
    if (this.leaping) for (const e of G.enemies) if (!e.dead && !this.leapHit.has(e) && e.center().distanceTo(this.center()) < e.radius + 1.6) { this.leapHit.add(e); this.deal(e, 26, { heavy: true, knock: 10 }); Snd.play('heavy'); G.stop(.07); }
    if (this.atk) { const a = this.atk; a.t += dt; for (const h of a.hits) if (!h.done && a.t >= h.t) { h.done = true; h.fn(); } if (a.t >= a.dur) this.atk = null; }
    this[this.tipo](dt, I, dir); this.animate(dt, dir, mag); if (this.chains) this.drawHook(dt);
  }
  // ---- Brina: appesa con le ancore a muri e soffitti ----
  tiene(p, n) { return n.y < -.5 ? World.solid(p.x, p.y + this.h + .5, p.z) : World.solid(p.x - n.x * (this.hw + .5), p.y + 1.5, p.z - n.z * (this.hw + .5)); }
  accosta(n) { // punto libero più vicino lungo la superficie; false se non ci sta
    const p = this.pos, o = p.clone(), v = V(), T = n.y ? [V(1, 0, 0), V(0, 0, 1)] : [V(-n.z, 0, n.x), UP], ok = () => !World.box({ pos: p, hw: this.hw, h: this.h }) && this.tiene(p, n);
    for (let r = 0; r <= 2.1; r += .35) for (let i = 0, m = r ? 12 : 1; i < m; i++) { v.copy(T[0]).multiplyScalar(Math.cos(i / m * TAU) * r).addScaledVector(T[1], Math.sin(i / m * TAU) * r); p.copy(o).add(v); if (p.y >= World.y0 && ok()) return true; } return false;
  }
  appendi(n) {
    this.mode = 'hang'; this.wn = n.clone(); this.vel.set(0, 0, 0); this.jumps = 2; this.leaping = false; this.ground = false; this.airT = 0; if (n.y > -.5) { const h = World.ray(V(this.pos.x, this.pos.y + 1.5, this.pos.z), n.clone().negate(), 2); if (h) this.pos.addScaledVector(n, this.hw + .03 - h.dist); }
    Snd.play('latch'); const q = n.y < -.5 ? V(this.pos.x, this.pos.y + this.h, this.pos.z) : V(this.pos.x, this.pos.y + 1.5, this.pos.z).addScaledVector(n, -this.hw); FX.puff(q, 3, 0xe8dcc0, 2, .4); FX.sprite(q, 1, 0xffd890, .08);
  }
  appesa(dt, dir, mag, I) { // si sposta una mano dopo l'altra; da lì mira, spara e si lancia
    const n = this.wn, su = n.y < -.5, via = Cam.dir.dot(n); this.vel.set(0, 0, 0); this.jumps = 2; if (!this.tiene(this.pos, n)) { this.mode = 'norm'; return; }
    if (I.pJump) {
      I.pJump = false; this.release(); if (su || via > .1) { this.mode = 'norm'; this.vel.copy(Cam.dir).multiplyScalar(su ? 17 : 23); this.vel.y = su ? Math.min(-2, this.vel.y) : Math.max(5, this.vel.y + 6); this.face = Math.atan2(Cam.dir.x, Cam.dir.z); this.stickT = .16; this.jumps = 1; this.airT = 1; this.lunge = .18; Snd.play('jump'); FX.puff(this.center(), 6); }
      else if (dir.dot(n) > .2) this.wallJump(dir); else { this.mode = 'norm'; this.vel.copy(n).multiplyScalar(2.5); this.vel.y = 15.5; this.stickT = .3; this.jumps = 1; this.airT = 1; Snd.play('jump'); FX.puff(this.center(), 5); } return;
    }
    if (mag < .1 || this.beaming || this.faro) return; const s = 4.8 * this.m.spd * mag, m = dir.clone(); if (!su) { const into = -dir.dot(n); m.addScaledVector(n, into); m.y = Math.abs(into) > .15 ? into : 0; }
    const ok = v => this.tiene(this.pos.clone().addScaledVector(v, .3), n); if (!su && m.y > .3 && !ok(V(0, 1, 0))) { this.mode = 'norm'; this.vel.copy(n).multiplyScalar(-3); this.vel.y = 13; this.stickT = .3; Snd.play('jump'); return; } // in cima si issa sul bordo
    for (const a of ['x', 'y', 'z']) if (m[a] && !ok(V().setComponent('xyz'.indexOf(a), Math.sign(m[a])))) m[a] = 0; this.vel.copy(m).multiplyScalar(s); const k = this.presa || 0; this.presa = k + this.vel.length() * dt * 1.15; if (Math.floor(k) !== Math.floor(this.presa)) Snd.play('step');
  }
  // ---- Sciro: striscia su pavimenti, muri e soffitti, girando attorno agli spigoli ----
  piega(n, m, a, Q) { // da una superficie di normale n a quella oltre lo spigolo, di normale a
    const i = ['x', 'y', 'z'].find(k => a[k]), j = ['x', 'y', 'z'].find(k => n[k]), giu = v => Math.floor(v / 2) * 2, E = a[i] > 0 ? giu(Q[i]) : giu(Q[i]) + 2, N0 = n[j] > 0 ? giu(Q[j]) + 2 : giu(Q[j]), p = this.pos.clone(), dentro = N0 - n[j] * .5;
    if (i === 'y') { p.y = a.y > 0 ? E + .01 : E - this.h - .02; p[j] = dentro; } else { p[i] = E + a[i] * (this.hw + .03); if (j === 'y') p.y = dentro - 1.15; else p[j] = dentro; }
    if (p.y < World.y0 || World.box({ pos: p, hw: this.hw, h: this.h })) return false; this.pos.copy(p); const k = m.dot(a); this.nuova(a, m.clone().addScaledVector(a, -k).addScaledVector(n, -k)); return true;
  }
  nuova(n, m) { // cambia superficie e continua a muoversi nello stesso verso finché il comando non cambia
    if (this.wB >= 1 || !this.wB) Snd.play('claw'); this.wB = 0; if (n.y > .5) { this.mode = 'norm'; this.ground = true; this.wW = false; this.vel.copy(m).setY(0).multiplyScalar(12); if (Math.hypot(m.x, m.z) > .3) this.face = Math.atan2(m.x, m.z); this.airT = 0; this.jumps = 2; this.segui = null; return; }
    this.mode = 'wall'; this.wW = true; this.wn = n.clone(); this.wf = m.clone().normalize(); this.jumps = 2; this.leaping = false; this.ground = false; this.segui = { d: this.dirI.clone(), m: m.clone().normalize() };
  }
  gira(I, dir, terra, fall) {
    this.dirI = dir.clone(); if (this.stickT > 0 || this.dashT > 0 || this.atk) return;
    if (I.dash && !this.ground && fall > 2 && this.vel.y <= 0 && World.solid(this.pos.x, this.pos.y + this.h + .25, this.pos.z)) return this.nuova(V(0, -1, 0), dir.lengthSq() ? dir.clone() : this.fwd()); // testa contro il soffitto
    if (!this.gallop || !terra || this.ground) return; const x = Math.abs(dir.x) > Math.abs(dir.z), a = x ? V(Math.sign(dir.x), 0, 0) : V(0, 0, Math.sign(dir.z)), Q = V(this.pos.x, this.pos.y - .5, this.pos.z); if (World.solid(Q.x, Q.y, Q.z) || !World.solid(Q.x - a.x * 1.1, Q.y, Q.z - a.z * 1.1) || World.solid(Q.x, Q.y - 2.1, Q.z) || Q.y - 2.1 < World.y0) return; this.piega(UP, dir, a, Q); // oltre il ciglio si cala a testa in giù
  }
  striscia(dt, dir, mag, sp, I) {
    const n = this.wn, su = n.y < -.5; this.dirI = dir.clone(); if (I.pJump) { I.pJump = false; if (!su) return this.wallJump(dir); this.mode = 'norm'; this.vel.copy(dir).multiplyScalar(9); this.vel.y = -6; this.stickT = .3; this.jumps = 1; this.airT = 1; Snd.play('jump'); return; }
    let m; if (mag < .1) { m = V(); this.segui = null; } else if (this.segui && dir.dot(this.segui.d) > .8) m = this.segui.m.clone(); else { this.segui = null; m = dir.clone(); if (!su) { const into = -dir.dot(n); m.addScaledVector(n, into); m.y = Math.abs(into) > .15 ? into : 0; } }
    const C = this.center(), ax = ['x', 'y', 'z'].filter(k => !n[k] && Math.abs(m[k]) > .15).sort((a, b) => Math.abs(m[b]) - Math.abs(m[a])).map(k => { const v = V(); v[k] = Math.sign(m[k]); return v; }), Q = su ? V(C.x, this.pos.y + this.h + .5, C.z) : C.clone().addScaledVector(n, -this.hw - .5), S = v => World.solid(v.x, v.y, v.z);
    if (!S(Q)) { for (const a of ax) if (S(Q.clone().addScaledVector(a, -1.1)) && this.piega(n, m, a, Q)) return; const giu = !su && World.solid(Q.x, this.pos.y + .1, Q.z); if (!giu || !ax.length) { this.mode = 'norm'; if (m.y > .3) { this.vel.y = 9; this.vel.addScaledVector(n, -7); } return; } } // spigolo esterno
    for (const a of ax) { const u = a.y > 0 ? V(C.x, this.pos.y + this.h + .2, C.z) : C.clone().addScaledVector(a, this.hw + .25); if (a.y < 0 || !S(u)) continue; const k = m.dot(a); this.nuova(a.clone().negate(), m.clone().addScaledVector(a, -k).addScaledVector(n, k)); return; } // angolo interno
    this.vel.copy(m).multiplyScalar(sp * mag).addScaledVector(n, -2); if (mag > .1 && m.lengthSq() > .01) { this.wf = m.clone().normalize(); if (Math.random() < dt * 12) FX.puff(C.addScaledVector(n, -.5), 1, 0xd8f0f0, 2, .35); } if (this.vel.y < 0 && this.pos.y < World.y0 + .1) this.mode = 'norm';
  }
  wallMove(dt, dir, mag, sp, I) {
    if (this.tipo === 'sciro') return this.striscia(dt, dir, mag, sp, I);
    const n = this.wn, into = -dir.dot(n), tan = dir.clone().addScaledVector(n, into), up = Math.abs(into) > .15 ? into : 0; const moving = mag > .1;
    const at = y => World.solid(this.pos.x - n.x * (this.hw + .5), this.pos.y + y, this.pos.z - n.z * (this.hw + .5)); if (I.pJump) { I.pJump = false; this.wallJump(dir); return; }
    if (!at(.9) && !at(.1)) { this.mode = 'norm'; if (this.vel.y > 1) { this.vel.y = 11; this.vel.addScaledVector(n, -7); } return; }
    if (!moving && this.id === 'brina') { this.mode = 'norm'; this.vel.addScaledVector(n, 1.5); return; } const s = sp * (this.tipo === 'sciro' ? 1 : .95);
    this.vel.copy(tan).multiplyScalar(s * mag); this.vel.y = up * s * mag; this.vel.addScaledVector(n, -2); if (moving) { this.wf = V(this.vel.x, this.vel.y, this.vel.z).addScaledVector(n, 2).normalize(); if (Math.random() < dt * 12) FX.puff(this.pos.clone().addScaledVector(n, -.5), 1, 0xe8dcc0, 2, .4); } if (this.vel.y < 0 && this.pos.y < .1) this.mode = 'norm';
  }
  wallJump(dir) { // se di fronte c'è un altro muro, il salto lo raggiunge
    const n = this.wn, h = World.ray(this.center().addScaledVector(n, .3), n, 16); const far = h && h.block >= 0; this.vel.copy(n).multiplyScalar(far ? 21 : 13); this.vel.addScaledVector(dir.clone().addScaledVector(n, -dir.dot(n)), 7); this.vel.y = far ? 11 + h.dist * .35 : 14; this.face = Math.atan2(n.x, n.z); this.mode = 'norm'; this.jumps = 1; this.stickT = .14; this.airT = 1; Snd.play('jump'); FX.puff(this.center(), 8); FX.arc(this.center().addScaledVector(n, -.5), new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), n), .3, 0xcffff4, .3, true, 1.6);
    if (far) { this.wallTo = .7; }
  }
  punch(side, dmg, big, col0 = this.def.color) {
    const d = this.aimDir(this.center()); this.turn(d); const c = this.center().addScaledVector(d, 1.5); if (this.mode === 'norm') this.vel.addScaledVector(V(d.x, 0, d.z), this.ground ? (big ? 9 : 5) : 2); if (!this.ground && this.vel.y < 0) this.vel.y = 1.5;
    Snd.play('swing'); const n = this.area(c, big ? 2.4 : 1.8, dmg, { knock: big ? 13 : 3, up: big ? 5 : 0, heavy: big, dir: d }); FX.slash(this.center().addScaledVector(d, .5), d, big ? 2.6 : 1.7, col0, side * 1.1); if (n) Snd.play(big ? 'heavy' : 'hit'); return n;
  }
  chainCombo(steps) { if (this.atk) { if (this.atk.t > this.atk.dur * .72) this.atk = null; else return false; } if (this.comboT <= 0) this.combo = 0; const s = steps[this.combo % steps.length]; this.combo++; this.comboT = .8; s(); return true; }
  // ================= BRINA =================
  brina(dt, I, dir) {
    if (this.faro) I.light = I.r = I.pHeavy = I.pE = I.pC = I.pQ = I.pV = false;
    if (this.wallTo > 0) this.wallTo -= dt;
    if (I.light && !this.spinning) this.chainCombo([
      () => this.attack('punchR', .3, [[.08, () => this.punch(1, 14)]]), () => this.attack('punchL', .3, [[.08, () => this.punch(-1, 14)]]),
      () => this.attack('smash', .55, [[.2, () => { this.punch(1, 32, true); const p = this.center().addScaledVector(this.fwd(), 1.8); FX.ground(V(p.x, this.pos.y, p.z), .5, 0xffb050, .35, 3); G.shake(.35); }]])]);
    this.tieni = I.heavy; if (I.pQ && this.held) { I.pQ = false; this.posa(); }
    const nuovo = I.pHeavy ? 'hit' : I.pE ? 'attach' : I.pC ? 'zip' : I.pQ ? 'pull' : null, K = this.hook;
    if (K && nuovo && !['swing', 'zip'].includes(this.mode)) { K.st = 'back'; K.ri = nuovo; } // ripremuto: richiama l'ancora e la rilancia
    else if (K?.st === 'pend' && !I.heavy) { K.st = 'back'; Snd.play('reel'); }
    if (!this.hook) { if (I.pHeavy && this.ready('heavy', .3)) this.fire('hit'); else if (I.pE && this.ready('e', .3)) this.fire('attach'); else if (I.pC && this.ready('c', .5)) this.fire('zip'); else if (I.pQ && !this.held && this.ready('q', .5)) this.fire('pull'); } else if (this.mode === 'swing') {
      if (I.pE) { this.vel.y += 6; this.release(); } // stacca
      else if (I.pC) { this.riunisci(); this.hook.kind = 'zip'; this.mode = 'zip'; this.zipT = 1.6; Snd.play('reel'); } // dalla corda si vola al punto agganciato
      else if (I.pHeavy || I.pQ) { // un braccio regge la corda, l'altro spara
        const k = I.pHeavy ? 'hit' : 'pull'; if (this.corda?.st === 'stuck') { this.hook.st = 'back'; this.hook.ri = k; } else if (this.ready(k === 'hit' ? 'heavy' : 'q', .3)) { this.viaCorda(); this.corda = this.hook; this.corda.arm = this.tiro; this.tiro = this.tiro === 'R' ? 'L' : 'R'; this.hook = null; this.fire(k); }
      }
    }
    if (I.pV) { if (this.held) this.throwHeld(); else Snd.play('nope'); }
    // mulinello
    if (I.r && !this.hook && this.en > 1) { this.spinning = true; this.en -= 13 * dt; this.sa = (this.sa || 0) + dt * 15; this.spr = damp(this.spr || .5, 5.4, 7, dt); this.tick -= dt; if (!this.ground && this.mode === 'norm') this.vel.y = Math.max(this.vel.y, -4); const c = this.center(); this.spinM.forEach((m, i) => { const a = this.sa + i * Math.PI; m.visible = true; m.position.set(c.x + Math.sin(a) * this.spr, c.y + Math.sin(a * 2) * .2, c.z + Math.cos(a) * this.spr); m.rotation.set(-Math.PI / 2, a, 0, 'YXZ'); FX.glow.emit(m.position, V(), .28, .45, 0xffb050); this.chains[i ? 'L' : 'R'].set(this.hand(i ? 'L' : 'R'), m.position); }); if (this.tick <= 0) { this.tick = .16; if (this.area(c, this.spr + .3, 11, { knock: 6 })) Snd.play('hit'); FX.arc(V(c.x, c.y, c.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, this.sa)), this.spr, 0xffb050, .24); } }
    else { this.spr = .5; this.spinM.forEach(m => m.visible = false); if (!this.hook) { this.chains.L.hide(); this.chains.R.hide(); } } Snd.loop('spin', this.spinning);
    // faro rosso: un colpo solo, dalla lente fino oltre il bordo della mappa
    if (I.pF && !this.faro && !this.spinning) { if (this.en >= 50 && this.ready('f', 7, 50)) { this.release(); this.faro = { t: 0, fired: false }; Snd.play('faroCharge'); } else Snd.play('nope'); }
    if (this.faro) this.faroStep(dt); else this.beamA.visible = this.beamB.visible = false;
    if (this.held) this.carry(dt);
  }
  faroStep(dt) {
    const F = this.faro, W = .085, KL = World.aperto ? 120 : 1e9, LEN = F.len || 270, RAG = t => R0 + Math.min(t, KL) * W, CH = .6, DUR = .95, R0 = 1.25; F.t += dt; this.beaming = true;
    if (!F.fired) { // carica: la luce converge nella lente
      const o = this.center().addScaledVector(this.fwd(), 1.1).add(V(0, .1, 0)), d = this.aimDir(o), k = clamp(F.t / CH); this.turn(d); Cam.kick = -k * .55; G.shake(.1 + k * .22); G.dark = k; if (!this.ground && this.mode === 'norm') this.vel.y = Math.max(this.vel.y, -2);
      for (let i = 0; i < 5; i++) { const q = randDir().multiplyScalar(rand(2, 5)); FX.glow.emit(o.clone().add(q), q.clone().multiplyScalar(-4.5), .22, .1 + k * .22, pick([0xff3020, 0xff9050])); }
      FX.sprite(o, .8 + k * 3, 0xff3020, .05, 'glow'); F.ring = (F.ring || 0) - dt; if (F.ring <= 0) { F.ring = .16; FX.arc(o, G.camera.quaternion, 3.6 - k, 0xff5030, .2, true, -2.6); }
      if (F.t < CH) return; F.fired = true; F.t = 0; F.o = o; F.d = d; F.hit = new Set(); F.front = 0; F.i = 0; F.len = World.aperto ? Esplora.uscita(o, d) + 30 : 420; F.vel = Math.max(340, F.len / .32); return this.faroVia(o, d, R0, W, KL, RAG);
    }
    this.faroFascio(dt, F, R0, W, KL, LEN, DUR, RAG);
  }
  faroVia(o, d, R0, W, KL, RAG) { // lo sparo: raccoglie ciò che sta nel fascio, fino all'uscita dal mondo
    const F = this.faro, LEN = F.len; {
      F.blocks = World.aperto ? Esplora.cono(o, d, RAG, LEN) : []; if (!World.aperto) World.blocks.forEach((b, i) => { if (!b.on) return; const v = b.p.clone().sub(o), t = v.dot(d); if (t > 0 && v.addScaledVector(d, -t).length() < RAG(t) + .9) F.blocks.push([t, i]); }); F.blocks.sort((x, y) => x[0] - y[0]); F.fx = Math.min(1, 80 / (F.blocks.length || 1));
      if (['wall', 'hang', 'ride'].includes(this.mode)) this.mode = 'norm'; this.vel.copy(d).multiplyScalar(-21); this.vel.y = Math.max(5, this.vel.y * .5); this.lunge = .26; this.inv = Math.max(this.inv, .5); // rinculo
      Snd.play('faroFire'); G.stop(.13); G.slow(.4, .4); G.shake(1.6); Cam.kick = 1; UI.flash();
      FX.sprite(o, 11, 0xff5030, .3); FX.sprite(o, 16, 0xff3020, .4, 'glow'); FX.burst(o, 70, 0xff6030, 26, { size: .28, life: .8, dir: d, grav: 6 }); for (let i = 0; i < 14; i++) FX.puff(this.pos.clone().addScaledVector(d, -1.5).addScaledVector(V(d.z, 0, -d.x), rand(-3, 3)).setY(this.pos.y), 1, 0xe8d8c0, 9, .8); FX.ground(this.pos, 1, 0xff6040, .5, 9);
      const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d); for (let i = 0; i < 8; i++) { const t = 4 + i * i * 1.7; G.after(t / 320, () => FX.arc(o.clone().addScaledVector(d, t), q, R0 + t * W, i % 2 ? 0xffc0a0 : 0xff4030, .5, true, 3.5 + t * .07)); }
      if (!World.aperto) this.scorch(o, d, R0, W, LEN);
    }
  }
  faroFascio(dt, F, R0, W, KL, LEN, DUR, RAG) {
    F.front = Math.min(LEN, F.front + F.vel * dt); const { o, d } = F, L = F.front, env = F.t < .05 ? F.t / .05 * 1.35 : lerp(1.35, 1, clamp((F.t - .05) / .1)) * (1 - smooth(.55, DUR, F.t)), q = new THREE.Quaternion().setFromUnitVectors(UP, d);
    for (const [m, k] of [[this.beamA, 1], [this.beamB, .55]]) { m.visible = env > .01; m.position.copy(o); m.quaternion.copy(q); const u = m.material.uniforms, j = k * env * (1 + Math.sin(G.time * 70) * .06); u.r0.value = R0 * j; u.r1.value = RAG(L) * j; u.len.value = L; u.kl.value = KL; }
    let n = 0; while (F.i < F.blocks.length && F.blocks[F.i][0] < L) { World.remove(F.blocks[F.i++][1], Math.random() < F.fx); n++; } if (n) Snd.play('break');
    for (const e of [...G.enemies]) { if (e.dead || F.hit.has(e) || F.t > .5) continue; const v = e.center().sub(o), t = v.dot(d); if (t > -e.radius && t < L + e.radius && v.addScaledVector(d, -t).length() < RAG(Math.max(0, t)) + e.radius) { F.hit.add(e); if (e.held) { e.held = false; this.held = null; } this.deal(e, 150 * this.m.beam, { heavy: true, knock: 24, up: 9, dir: d, pierce: 1, burn: 3, color: 0xff5030 }); G.shake(1.2); } }
    for (let i = 0; i < 8; i++) { const t = rand(Math.min(L, 70)); FX.glow.emit(o.clone().addScaledVector(d, t).add(randDir().multiplyScalar(R0 + t * W)), d.clone().multiplyScalar(30).add(randDir().multiplyScalar(5)), .6, rand(.15, .45), pick([0xff3020, 0xff8040, 0xffc080]), { grav: -2 }); }
    G.shake(.7 * env); G.dark = env; G.red = env; if (F.t >= DUR) { this.faro = null; this.beamA.visible = this.beamB.visible = false; }
  }
  scorch(o, d, R0, W, LEN) { // solco incandescente dove il raggio tocca il suolo
    const f = V(d.x, 0, d.z), h = f.length(); if (h < .05) return; f.divideScalar(h); const x = V(f.z, 0, -f.x), P = [], I = []; let n = 0;
    for (let t = 1; t < LEN; t += 1.5) { const r = R0 + t * W, y = o.y + d.y * t; if (Math.abs(y) >= r) continue; const w = Math.sqrt(r * r - y * y) * rand(.82, 1.05), c = o.clone().addScaledVector(d, t); if (Math.hypot(c.x, c.z) > World.R + 60) break; P.push(c.x + x.x * w, 0, c.z + x.z * w, c.x - x.x * w, 0, c.z - x.z * w); if (n) { const a = n * 2; I.push(a - 2, a - 1, a, a - 1, a + 1, a); } n++; } if (n < 2) return;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), hot = new THREE.Color(2.6, .75, .2), cold = new THREE.Color(.1, .07, .09), M = new THREE.Mesh(g, m); M.position.y = .07; M.frustumCulled = false; m.color.copy(hot);
    FX.temp(M, 7, (_, k) => { m.color.lerpColors(hot, cold, smooth(.02, .4, k)); m.opacity = .8 * (1 - smooth(.6, 1, k)); if (k < .5 && Math.random() < .5) { const i = Math.floor(rand(n)) * 6; FX.glow.emit(V(lerp(P[i], P[i + 3], Math.random()), .1, lerp(P[i + 2], P[i + 5], Math.random())), V(0, rand(1, 4), 0), 1, .2, 0xff7030); } });
  }
  fire(kind) {
    const a = this.aim(46), T = this.tiro, from = this.hand(T); this.turn(a.point.clone().sub(this.pos)); this.hook = { kind, pos: from.clone(), st: 'out', e: a.e, type: a.type, point: a.point.clone(), n: a.normal, block: a.block, t: 0 }; if (a.e) this.hook.off = V(); this.attack('throw', .35, []); Snd.play('chain'); FX.sprite(from, 1.6, 0xffc070); this.rig['anc' + T].visible = false; this.hookM.visible = true;
  }
  // corda: l'ancora che regge il dondolio mentre l'altro braccio usa la seconda (hook, tiro)
  viaCorda() { const c = this.corda; if (!c) return; this.corda = null; this.cordaM.visible = false; this.chains[c.arm].hide(); this.rig['anc' + c.arm].visible = true; }
  riunisci() { // torna a un'ancora sola: quella della corda
    const c = this.corda; if (!c) return; if (this.hook) { this.chains[this.tiro].hide(); this.rig['anc' + this.tiro].visible = true; } this.hook = c; this.tiro = c.arm; this.corda = null; this.cordaM.visible = false; this.hookM.visible = true;
  }
  tiraCorda(dt) {
    const c = this.corda, hand = this.hand(c.arm); if (c.st === 'stuck' && (c.e?.dead || this.mode !== 'swing')) { c.st = 'back'; if (this.mode === 'swing') this.mode = 'norm'; }
    if (c.st === 'stuck') c.pos.copy(this.hookPoint(c)); else { const d = hand.clone().sub(c.pos), L = d.length(), s = 105 * dt; if (L <= s + .3) return this.viaCorda(); c.pos.addScaledVector(d.normalize(), s); }
    this.cordaM.visible = true; this.cordaM.scale.copy(this.hookM.scale); this.cordaM.position.copy(c.pos); const d = c.pos.clone().sub(hand); if (d.lengthSq() > .01) this.cordaM.quaternion.setFromUnitVectors(V(0, -1, 0), d.normalize()); this.chains[c.arm].set(hand, c.pos, c.st === 'back' ? 1 : 0);
  }
  hookPoint(h = this.hook) { return h.e ? h.e.center() : h.point; }
  release() { if (this.hook && this.hook.st !== 'back') this.hook.st = 'back'; if (this.corda) this.corda.st = 'back'; if (this.mode === 'swing' || this.mode === 'zip') this.mode = 'norm'; }
  drawHook(dt) {
    if (this.corda) this.tiraCorda(dt); if (!this.hook) this.riunisci(); const h = this.hook, T0 = this.tiro, cat = this.chains[T0]; if (!h) { this.hookM.visible = false; this.rig.ancR.visible = !this.spinning; this.rig.ancL.visible = !this.spinning; return; } const hand = this.hand(T0); h.t += dt; if (h.e?.dead && h.st !== 'back') { if (this.corda) h.st = 'back'; else this.release(); }
    if (h.st === 'out') { const T = this.hookPoint(), d = T.clone().sub(h.pos), L = d.length(), s = 120 * dt; FX.glow.emit(h.pos, V(), .25, .35, 0xffc070); if (L <= s + (h.e ? h.e.radius * .6 : 0)) { h.pos.copy(T); this.land(h); } else h.pos.addScaledVector(d.normalize(), s); }
    else if (h.st === 'stuck') h.pos.copy(this.hookPoint()); else if (h.st === 'pend') this.penzola(h, hand, dt); else { const d = hand.clone().sub(h.pos), L = d.length(), s = (h.ri ? 230 : 105) * dt; if (L <= s + .3) { this.hook = null; cat.hide(); this.rig['anc' + T0].visible = true; this.hookM.visible = false; if (h.ri && !(h.ri === 'pull' && this.held)) this.fire(h.ri); else this.riunisci(); return; } h.pos.addScaledVector(d.normalize(), s); }
    this.hookM.position.copy(h.pos); const d = h.pos.clone().sub(hand); if (d.lengthSq() > .01) this.hookM.quaternion.setFromUnitVectors(V(0, -1, 0), d.normalize()); const lente = h.st === 'pend' ? Math.min(Math.max(0, h.len - hand.distanceTo(h.pos)) * .5, Math.abs(hand.y - h.pos.y) * .45) : 0; cat.set(hand, h.pos, h.st === 'back' ? 1 : h.st === 'out' ? .3 : lente);
  }
  penzola(h, hand, dt) { // l'ancora resta appesa alla catena: cade, sbatte, dondola
    const v = h.v || (h.v = V()); h.len ||= Math.max(2, hand.distanceTo(h.pos)); v.y -= 32 * dt; v.multiplyScalar(Math.exp(-.35 * dt)); const p = h.pos, fondo = q => q.y < World.y0 + .25 || World.solid(q.x, q.y - .2, q.z);
    for (const a of ['x', 'y', 'z']) { const o = p[a]; p[a] += v[a] * dt; if (fondo(p)) { if (Math.abs(v[a]) > 7) { Snd.play('clank'); FX.puff(p, 2, 0xe8dcc0, 2, .4); } p[a] = o; v[a] *= -.25; if (a === 'y') { v.x *= .8; v.z *= .8; } } }
    const d = p.clone().sub(hand), L = d.length(); if (L > h.len) { d.divideScalar(L); p.copy(hand).addScaledVector(d, h.len); const r = v.dot(d); if (r > 0) v.addScaledVector(d, -r); }
  }
  land(h) {
    const p = h.pos.clone(), libera = () => { if (!this.tieni) { h.st = 'back'; return; } h.st = 'pend'; h.v = this.center().sub(p).normalize().multiplyScalar(2); if (h.n) h.pos.addScaledVector(h.n, .35); else h.pos.addScaledVector(h.v, .2); }; h.st = 'stuck'; if (h.type === 'none' && h.kind === 'hit') return libera(); if (h.type === 'none' || (h.type === 'ground' && h.kind !== 'zip' && h.kind !== 'hit')) { h.st = 'back'; return; }
    if (h.kind === 'hit') { if (h.e) { this.deal(h.e, 24, { knock: 10, dir: p.clone().sub(this.center()).normalize(), heavy: true }); G.stop(.05); Snd.play('heavy'); } else { FX.hit(p, 0xffe0a0); Snd.play('clank'); FX.puff(p, 5); this.area(p, 1.5, 14, { knock: 6 }); } G.shake(.25); libera(); }
    else if (h.kind === 'attach') { Snd.play('latch'); FX.hit(p); this.mode = 'swing'; h.len = Math.max(3, this.center().distanceTo(p) * .92); h.min = Math.max(3, h.len * .62); if (this.ground) this.vel.y = 9; }
    else if (h.kind === 'zip') { Snd.play('latch'); Snd.play('reel'); FX.hit(p); this.mode = 'zip'; this.zipT = 1.6; if (this.ground) this.vel.y = 5; }
    else if (h.kind === 'pull') { Snd.play('reel'); h.st = 'back';
      if (h.e) { const e = h.e; this.deal(e, 8, { at: p }); if (!e.dead) { if (e.light) { this.held = { e, mesh: null, t: 0 }; e.held = true; } else if (!e.boss) { e.vel.copy(this.pos).sub(e.pos).setY(0).normalize().multiplyScalar(24); e.vel.y = 5; e.stagger(.8); } else { e.stagger(.3); UI.toast('Troppo pesante da trascinare'); } } }
      else if (h.type === 'block') { const b = World.remove(h.block); if (b) { const m = new THREE.Mesh(World.mesh.geometry, World.mesh.material.clone()); m.material.color.copy(b.c); m.material.onBeforeCompile = RIM; m.add(new THREE.Mesh(World.mesh.geometry, outlineMat())); m.scale.setScalar(.8); m.castShadow = true; m.position.copy(b.p); G.scene.add(m); this.held = { mesh: m, b, t: 0 }; Snd.play('break'); G.shake(.3); } } }
  }
  arrive(h) {
    this.release(); if (h.e) { const e = h.e; this.deal(e, 22, { heavy: true, knock: 0 }); Snd.play('heavy'); G.stop(.09); G.shake(.5); if (!e.dead) { this.mode = 'ride'; this.rideE = e; e.stagger(.5); UI.toast(Input.testo('Agganciata! Colpisci, poi {jump} per saltare via')); } else { this.mode = 'norm'; this.vel.set(0, 12, 0); } }
    else if (h.type === 'block' && h.n && h.n.y < .5) { const prima = this.pos.clone(); this.pos.copy(h.point).addScaledVector(h.n, h.n.y ? 0 : this.hw + .03); this.pos.y = Math.max(World.y0, h.point.y - (h.n.y ? this.h + .03 : 1.5)); if (this.accosta(h.n)) this.appendi(h.n); else { this.mode = 'norm'; this.pos.copy(prima); this.vel.copy(h.n).multiplyScalar(4); this.vel.y = 9; this.stickT = .25; } } else { this.mode = 'norm'; this.vel.multiplyScalar(.25); this.vel.y = 9; this.jumps = 1; }
  }
  swing(dt, I) { const h = this.corda?.st === 'stuck' ? this.corda : this.hook; if (!h || h.st !== 'stuck') { this.mode = 'norm'; return; } if (I.pJump) { I.pJump = false; this.release(); this.mode = 'norm'; this.vel.multiplyScalar(1.15); this.vel.y = Math.max(this.vel.y + 6, 11); this.jumps = 1; Snd.play('jump'); return; } h.len = Math.max(h.min, h.len - 6 * dt); const d = this.hookPoint(h).clone().sub(this.center()), L = d.length(); d.normalize(); if (L > h.len) { const o = -this.vel.dot(d); if (o > 0) this.vel.addScaledVector(d, o); this.vel.addScaledVector(d, Math.min(45, (L - h.len) * 60) * dt * 3); } if (this.vel.length() > 34) this.vel.setLength(34); }
  carry(dt) { const h = this.held; h.t += dt; if (h.e && (h.e.dead || h.t > 6)) { h.e.held = false; this.held = null; return; } const s = this.center().addScaledVector(this.fwd(), 1.3).add(V(0, 1.9, 0)), o = h.e ? h.e.pos : h.mesh.position; if (h.e) s.y -= h.e.hc; o.lerp(s, 1 - Math.exp(-13 * dt)); if (h.mesh) h.mesh.rotation.y += dt; }
  sella(e) { // in groppa, nel punto libero più vicino alla cima; false se la creatura è incastrata tra le pareti
    const c = e.center(), r = e.radius, o = this.pos.clone(), f = e.rig.root.rotation.y, prova = (a, h, k) => { this.pos.set(c.x + Math.sin(f + a) * r * k, Math.max(World.y0, c.y + r * h), c.z + Math.cos(f + a) * r * k); return !World.box(this); };
    if (prova(0, .75, 0)) return true; for (const [h, k] of [[.45, .45], [.15, .8], [.75, .8], [-.2, 1.05], [.4, 1.2]]) for (let i = 0; i < 8; i++) if (prova(Math.PI + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .785, h, k)) return true; this.pos.copy(o); return false;
  }
  posa() { // lascia sul posto ciò che regge
    const h = this.held; this.held = null; Snd.play('throw'); if (h.e) { h.e.held = false; h.e.vel.set(0, 0, 0); return; } const p = h.mesh.position.clone(), c = this.center(), d = p.clone().sub(c).setY(0); if (d.length() < 2.3) { for (const v of [this.fwd(), d.normalize(), V(1, 0, 0), V(-1, 0, 0), V(0, 0, 1), V(0, 0, -1)]) { const q = c.clone().addScaledVector(v, 2.4); if (v.lengthSq() > .5 && !World.solid(q.x, q.y, q.z)) { p.copy(q); break; } } } Massi.cade(h.mesh, h.b, p, V()); // accanto, non addosso
  }
  throwHeld() {
    const h = this.held; this.held = null; this.attack('smash', .4, []); Snd.play('throw'); G.shake(.3); const from = h.e ? h.e.center() : h.mesh.position.clone(), a = this.aim(60, .07), d = a.point.clone().sub(from).normalize(); this.turn(d); if (h.e) { h.e.held = false; h.e.thrown = 1.4; h.e.vel.copy(d).multiplyScalar(42); return; }
    Shots.add({ pos: from, vel: d.multiplyScalar(52), r: 1, own: 'p', mesh: h.mesh, spin: 9, life: 3, grav: 7, trail: 0xffc080, resta: true, hit: (p, e, v) => { this.area(p, 4.2, 58, { heavy: true, knock: 16, up: 7 }); FX.debris(p, 5, h.b.c, 11, .5); { const i = v.clone().normalize(); let k = 0; while (World.solid(p.x, p.y, p.z) && k++ < 16) p.addScaledVector(i, -.25); Massi.cade(h.mesh, h.b, p.clone().addScaledVector(i, -.3), i.multiplyScalar(-3).setY(3)); } FX.hit(p, 0xffc080, true); FX.puff(p, 16, 0xe0d4bc, 8, 1.6); FX.ground(p, 1, 0xffc080, .4, 5); G.shake(.7); Snd.play('break'); Snd.play('heavy'); } });
  }
  // ================= MADRE OTTONE =================
  ottone(dt, I) {
    const B = this.blade > 0; if (B) { this.blade -= dt; if (this.blade <= 0) Snd.play('clank'); for (const n of ['L', 'R']) if (Math.random() < dt * 30) FX.glow.emit(this.rig.j['e' + n].localToWorld(V(0, rand(-1.9, -.5), 0)), V(0, 1.5, 0), .4, .16, 0xff8030); }
    const cut = (s, big) => { const d = this.aimDir(this.center()); this.turn(d); this.vel.addScaledVector(V(d.x, 0, d.z), 6); if (!this.ground && this.vel.y < 0) this.vel.y = 1; Snd.play('blade'); FX.slash(this.center(), d, big ? 5 : 3.9, 0xff6a20, s, .28); if (big) FX.slash(this.center(), d, 4.6, 0xffb040, -s, .28); const p = this.center().addScaledVector(d, 2.3); if (this.area(p, big ? 3.6 : 2.9, big ? 42 : 21, { knock: big ? 12 : 3, heavy: big, burn: 3, color: 0xff7a30 })) Snd.play(big ? 'heavy' : 'hit'); FX.burst(p, 12, 0xff8030, 9, { grav: 6 }); };
    if (I.light) this.chainCombo(B ? [() => this.attack('slashR', .3, [[.09, () => cut(.5)]]), () => this.attack('slashL', .3, [[.09, () => cut(2.5)]]), () => this.attack('cross', .5, [[.17, () => cut(.8, true)]])]
      : [() => this.attack('punchR', .26, [[.07, () => this.punch(1, 12, false, 0xffe0a0)]]), () => this.attack('punchL', .26, [[.07, () => this.punch(-1, 12, false, 0xffe0a0)]]), () => this.attack('punchR', .26, [[.07, () => this.punch(1, 12, false, 0xffe0a0)]]), () => this.attack('cross', .45, [[.15, () => this.punch(-1, 27, true, 0xffe0a0)]])]);
    if (I.pHeavy && this.ready('heavy', .8)) { const f = Cam.dir.clone().setY(0).normalize(); this.turn(f); this.attack('tail', .55, [[.18, () => { const c = this.center(); Snd.play('swing'); Snd.play('throw'); FX.arc(c.clone().add(V(0, -.2, 0)), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, this.face)), 4.6, 0xffd060, .3); FX.arc(c.clone().add(V(0, -.2, 0)), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, this.face + Math.PI)), 4.6, 0xffd060, .3); if (this.area(c, 4.6, 31, { heavy: true, knock: 17, up: 5 })) Snd.play('heavy'); }]]); }
    if (I.pE && this.ready('e', 5)) { const o = this.center().addScaledVector(Cam.dir, 1), a = this.aim(45, .08); this.turn(a.point.clone().sub(o)); this.attack('throw', .35, []); Snd.play('net'); const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe07a).multiplyScalar(1.5) }); for (let i = 1; i < 4; i++) g.add(Object.assign(new THREE.Mesh(GEO.thin, m), {})), g.children[i - 1].scale.set(i * .36, i * .36, .6); for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(GEO.box, m); b.scale.set(2.1, .035, .035); b.rotation.z = i * Math.PI / 4; g.add(b); } G.scene.add(g); Shots.add({ pos: o, vel: a.point.clone().sub(o).normalize().multiplyScalar(46), r: .9, own: 'p', mesh: g, look: true, roll: 8, life: 2, trail: 0xffe07a, hit: p => { let n = 0; for (const e of G.enemies) if (!e.dead && e.center().distanceTo(p) < 4.5 + e.radius) { e.net(e.boss ? 1.5 : 4.5); n++; } FX.hit(p, 0xffe07a, true); FX.arc(p, G.camera.quaternion, 1, 0xffe07a, .4, true, 4); Snd.play('net'); if (n) UI.toast('Intrappolati!'); } }); }
    if (I.pR && this.ready('r', 14)) { this.blade = 9; Snd.play('ignite'); this.attack('unsheathe', .4, []); FX.burst(this.center(), 40, 0xff7020, 12); FX.arc(this.center(), G.camera.quaternion, .5, 0xff8030, .4, true, 4); G.shake(.3); }
    this.rig.blades.forEach(b => { b.visible = this.blade > 0 || b.scale.y > .05; b.scale.y = damp(b.scale.y, this.blade > 0 ? 1 : .001, 14, dt); });
    // torretta
    const T = this.rig.turret; this.rig.root.updateMatrixWorld(true); this.kick = damp(this.kick || 0, 0, 14, dt); const muzzle = T.localToWorld(V(0, 0, .55)); const tq = I.q || this.turA > 0 ? new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), this.aim(55, .13).point.clone().sub(T.getWorldPosition(V())).normalize()) : this.rig.root.quaternion.clone(); T.quaternion.slerp(T.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(tq), 1 - Math.exp(-18 * dt)); T.scale.z = 1 - this.kick * .3; this.turA = Math.max(0, (this.turA || 0) - dt);
    if (I.q && this.en > 2 && this.ready('tur', .115, 1.5)) { this.turA = .4; this.kick = 1; const a = this.aim(55, .13), d = a.point.clone().sub(muzzle).normalize().add(randDir().multiplyScalar(.018)).normalize(); Snd.play('shot'); FX.sprite(muzzle, 1.1, 0xffc040, .07); const m = new THREE.Mesh(GEO.oct, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc040).multiplyScalar(2.4) })); m.scale.set(.09, .09, .5); G.scene.add(m); Shots.add({ pos: muzzle, vel: d.multiplyScalar(80), r: .35, own: 'p', mesh: m, look: true, life: 1, hit: (p, e) => { if (e) { this.deal(e, 7.5, { at: p, knock: 1, tick: true, color: 0xffc040 }); Snd.play('hit'); } FX.burst(p, 6, 0xffc040, 6); } }); }
    // laser concentrato
    const on = I.f && this.en > (this.wasBeam ? 1 : 10); if (on) { this.beaming = true; this.en -= 20 * dt; this.rig.root.updateMatrixWorld(true); const o = this.rig.lens.getWorldPosition(V()), d = this.aimDir(o), h = World.ray(o, d, 60), L = h ? h.dist : 60; this.turn(d); if (!this.wasBeam) Snd.play('ignite'); const q = new THREE.Quaternion().setFromUnitVectors(UP, d); for (const [m, k] of [[this.beamA, .15], [this.beamB, .06]]) { m.visible = true; m.position.copy(o); m.quaternion.copy(q); const u = m.material.uniforms; u.r0.value = u.r1.value = k * (1 + Math.sin(G.time * 70) * .2); u.len.value = L; } const e = o.clone().addScaledVector(d, L); FX.sprite(e, 1.2, 0xff4070, .06); FX.burst(e, 2, 0xff5080, 9); FX.sprite(o, .7, 0xff3060, .05, 'glow'); this.tick -= dt; if (this.tick <= 0) { this.tick = .1; for (const e of [...G.enemies]) { if (e.dead) continue; const v = e.center().sub(o), t = v.dot(d); if (t > 0 && t < L + e.radius && v.clone().addScaledVector(d, -t).length() < e.radius + .25) { const at = o.clone().addScaledVector(d, Math.max(0, t - e.radius)); this.deal(e, 9.5 * this.m.beam, { at, tick: true, pierce: 1, color: 0xff4070 }); FX.sprite(at, 1.6, 0xff4070, .08); } } } } else this.beamA.visible = this.beamB.visible = false; this.wasBeam = on; Snd.loop('laser', on);
  }
  // ================= SCIRO =================
  sciro(dt, I, dir) {
    if (I.light && !this.atk) { const s = this.combo++ % 4; this.attack('flurry' + s, .085, [[.02, () => { const d = this.aimDir(this.center()); this.turn(d); if (this.mode === 'norm') this.vel.addScaledVector(V(d.x, 0, d.z), 1.8); if (!this.ground && this.mode === 'norm') this.vel.y = Math.max(this.vel.y, -1); const c = this.center().addScaledVector(d, 1.5), w = c.clone().add(randDir().multiplyScalar(.6)); FX.sprite(w, 1.3, 0x60d8ff, .08); if (s % 2) Snd.play('swing'); if (this.area(c, 1.8, 7.5, { knock: 1.4, tick: true, dir: d, color: 0x80e8ff })) { Snd.play('hit'); G.stop(.018); G.shake(.12); } }]]); }
    if (I.pHeavy && this.ready('heavy', .5)) { const cut = s => { const d = this.aimDir(this.center()); this.turn(d); if (this.mode === 'norm') this.vel.addScaledVector(V(d.x, 0, d.z), 9); Snd.play('claw'); for (let i = -1; i < 2; i++) FX.slash(this.center().add(V(0, i * .3, 0)), d, 3.1 + i * .2, i ? 0x9a60ff : 0x60f0ff, s, .25); if (this.area(this.center().addScaledVector(d, 1.8), 2.6, 21, { knock: 5, bleed: 4, color: 0x9a80ff })) Snd.play('hit'); }; this.attack('claws', .42, [[.08, () => cut(.7)], [.24, () => cut(2.4)]]); }
    if (I.pE && this.ready('e', 2.6)) { const a = this.aim(13, .16), d = a.point.clone().sub(this.center()).normalize(); this.turn(d); this.mode = 'norm'; this.stickT = .2; this.vel.copy(d).multiplyScalar(a.type === 'enemy' ? 27 : 17); this.lunge = .38; this.inv = Math.max(this.inv, .25); Snd.play('dash'); let bit = false; const bite = () => { if (bit) return; const c = this.center().addScaledVector(this.fwd(), 1); const e = G.enemies.find(e => !e.dead && e.center().distanceTo(c) < e.radius + 1.9); if (!e) return; bit = true; this.lunge = 0; this.deal(e, 38, { heavy: true, knock: 5, bleed: 4, color: 0xff6080 }); this.vel.multiplyScalar(.1); Snd.play('bite'); this.heal(11); G.stop(.12); G.shake(.5); this.atk && (this.atk.name = 'bitten'); FX.burst(e.near(c), 24, 0xff5070, 11); }; this.attack('bite', .5, [.06, .12, .18, .24, .3, .36, .42].map(t => [t, bite])); }
    if (I.pQ && this.ready('q', .7)) { const d = this.mode === 'wall' && Cam.dir.dot(this.wn) < .1 ? Cam.dir.clone().addScaledVector(this.wn, .6 - Cam.dir.dot(this.wn)).normalize() : Cam.dir.clone(); const g = this.mode !== 'wall'; if (g) d.y = Math.max(d.y, .12); this.mode = 'norm'; this.ground = false; this.stickT = .12; this.vel.copy(d).multiplyScalar(38); this.vel.y += g ? 8 : 5; if (g) this.pos.y += .05; this.face = Math.atan2(d.x, d.z); this.leaping = true; this.leapHit = new Set(); this.airT = 1; Snd.play('leap'); FX.puff(this.pos, 16, 0xd0f0f0, 6, 1); FX.ground(this.pos, .5, 0x60e0ff, .35, 3); G.shake(.3); }
    if (I.pR && this.ready('r', 6)) { const o = this.center().addScaledVector(this.fwd(), .7).add(V(0, .3, 0)), a = this.aim(34, .1), d = a.point.clone().sub(o), L = d.length(), t = clamp(L / 30, .2, 1.1); this.turn(d); this.attack('sputo', .4, []); Colla.lancia(o, d.divideScalar(t).add(V(0, 11 * t, 0))); }
    if (this.leaping || this.gallop) FX.glow.emit(this.center().add(randDir().multiplyScalar(.5)), V(), .35, .3, pick([0x3cc8ee, 0x9a50f0, 0x30d0a0]));
  }
  // ================= ANIMAZIONE =================
  animate(dt, dir, mag) {
    const R = this.rig, P = {}, hs = this.mode === 'wall' ? this.vel.length() : Math.hypot(this.vel.x, this.vel.z), run = clamp(hs / 9), wall = this.mode === 'wall' || this.mode === 'hang', quad = this.tipo === 'sciro' && (wall || this.gallop || this.leaping) && !(this.atk && !this.gallop && !wall); this.phase += hs * dt * (quad ? .75 : 1.05); const s = Math.sin(this.phase), c = Math.cos(this.phase), b = Math.sin(G.time * 2.4), S = Math.sign(s); let hy = 0, rate = 22;
    if ((this.ground || wall) && hs > 1 && S !== this.lastS) { this.lastS = S; Snd.play('step'); if (this.ground) FX.puff(this.pos, 1, 0xd8e4cc, 1.5, .35); }
    if (quad) { P.torso = [1.22 + s * .05, 0, 0]; P.head = [-1.05]; const w = this.leaping && !wall ? 0 : run, g = (o, k) => [-1.22 + Math.sin(this.phase + o) * .75 * w - (this.leaping ? k * .8 : 0), 0, 0]; P.aL = g(0, 1); P.aR = g(Math.PI, 1); P.bL = g(2.2, -.5); P.bR = g(5.3, -.5); for (const [n, z] of [['aL', .35], ['aR', -.35], ['bL', .65], ['bR', -.65]]) P[n][2] = z; P.eL = P.eR = P.fL = P.fR = [-.25]; P.lL = [Math.sin(this.phase + 1) * .7 * w + .1]; P.lR = [Math.sin(this.phase + 4) * .7 * w + .1]; P.kL = P.kR = [.35]; hy = -.12; }
    else if (this.ground || wall) { P.lL = [-s * .95 * run]; P.lR = [s * .95 * run]; P.kL = [(.25 + Math.max(0, -c) * 1.3) * run]; P.kR = [(.25 + Math.max(0, c) * 1.3) * run]; P.aL = [s * .9 * run, 0, .2]; P.aR = [-s * .9 * run, 0, -.2]; P.eL = P.eR = [-.35 - run * .7]; P.torso = [run * .28 + b * .02 * (1 - run), s * .13 * run]; P.head = [-run * .2]; hy = Math.abs(c) * .1 * run - run * .06; if (this.tipo === 'sciro') { P.bL = [-s * .6 * run - .2, 0, .3]; P.bR = [s * .6 * run - .2, 0, -.3]; } }
    else { const u = this.vel.y > 0; P.lL = [u ? -.9 : -.35]; P.lR = [u ? .3 : .2]; P.kL = [u ? 1.3 : .6]; P.kR = [.8]; P.aL = [u ? -.3 : -.6, 0, u ? .5 : 1.2]; P.aR = [u ? -.3 : -.6, 0, u ? -.5 : -1.2]; P.torso = [.12]; if (this.tipo === 'sciro') { P.bL = [-.5, 0, .8]; P.bR = [-.5, 0, -.8]; } }
    if (this.mode === 'swing' || this.mode === 'zip') { P.aR = [-2.9]; P.eR = [0]; P.lL = [.5]; P.lR = [.2]; P.kL = [.8]; if (this.mode === 'zip') { P.torso = [.8]; P.aR = [-2.2]; } }
    if (this.held) { P.aL = [-2.7, 0, -.25]; P.aR = [-2.7, 0, .25]; P.eL = P.eR = [-.2]; }
    if (this.spinning) { P.aL = [0, 0, 1.55]; P.aR = [0, 0, -1.55]; P.eL = P.eR = [0]; }
    if (this.beaming && this.id === 'brina') { P.aR = [-1.15, .2, .1]; P.aL = [-1.3, -.5, -.1]; P.eL = [-.6]; P.eR = [-.7]; P.torso = [.12, 0, 0]; } if (this.beaming && this.id === 'ottone') { P.aR = [-2, 0, .3]; P.eR = [-1.5]; P.aL = [.4, 0, .4]; P.torso = [.1]; }
    const a = this.atk; if (a) { const k = a.t / a.dur, z = k < .22; rate = 34; switch (a.name) {
      case 'punchR': P.torso = [.15, z ? -.5 : .65, 0]; P.aR = [z ? .5 : -1.6]; P.eR = [z ? -1.9 : -.05]; P.aL = [-.5, 0, .3]; P.eL = [-1.7]; break; case 'punchL': P.torso = [.15, z ? .5 : -.65, 0]; P.aL = [z ? .5 : -1.6]; P.eL = [z ? -1.9 : -.05]; P.aR = [-.5, 0, -.3]; P.eR = [-1.7]; break;
      case 'smash': P.torso = [k < .35 ? -.4 : .65]; P.aL = [k < .35 ? -2.9 : -.7, 0, -.15]; P.aR = [k < .35 ? -2.9 : -.7, 0, .15]; P.eL = P.eR = [k < .35 ? -.5 : 0]; break; case 'throw': P.torso = [.1, k < .2 ? -.6 : .5, 0]; P.aR = [k < .2 ? 1 : -1.6]; P.eR = [k < .2 ? -1.4 : 0]; break;
      case 'slashR': P.torso = [.1, k < .28 ? -.8 : .9, 0]; P.aR = [-1.4, 0, k < .28 ? -1.4 : .7]; P.eR = [-.05]; P.aL = [.4, 0, .7]; break; case 'slashL': P.torso = [.1, k < .28 ? .8 : -.9, 0]; P.aL = [-1.4, 0, k < .28 ? 1.4 : -.7]; P.eL = [-.05]; P.aR = [.4, 0, -.7]; break;
      case 'cross': { const w = k < .33; P.torso = [w ? -.25 : .4]; P.aL = [w ? -2.4 : -1.1, 0, w ? 1 : -.7]; P.aR = [w ? -2.4 : -1.1, 0, w ? -1 : .7]; P.eL = P.eR = [w ? -.7 : 0]; } break; case 'unsheathe': P.aL = [-.3, 0, 1.4]; P.aR = [-.3, 0, -1.4]; P.eL = P.eR = [0]; P.torso = [-.2]; P.head = [-.2]; break; case 'tail': P.torso = [.5]; P.aL = [.5, 0, .9]; P.aR = [.5, 0, -.9]; break;
      case 'claws': { const w = k < .5; P.torso = [.35, w ? -.7 : .7]; for (const [n, q] of [['aL', 1], ['aR', -1], ['bL', 1], ['bR', -1]]) P[n] = [w === q < 0 ? -1.9 : -.6, 0, q * (w === q < 0 ? -.4 : .9)]; P.eL = P.eR = P.fL = P.fR = [-.2]; } break; case 'bite': P.torso = [.9]; P.head = [-.8]; P.jaw = [.8]; P.aL = [-2, 0, .7]; P.aR = [-2, 0, -.7]; P.bL = [-1.6, 0, .6]; P.bR = [-1.6, 0, -.6]; P.lL = P.lR = [.7]; break; case 'sputo': P.torso = [k < .3 ? -.35 : .5]; P.head = [k < .3 ? -.5 : .25]; P.jaw = [k < .3 ? .2 : .95]; P.aL = [.5, 0, .9]; P.aR = [.5, 0, -.9]; break; case 'bitten': P.torso = [.6, Math.sin(G.time * 45) * .3]; P.head = [-.2, Math.sin(G.time * 45) * .4]; P.jaw = [0]; P.aL = [-1.4, 0, -.2]; P.aR = [-1.4, 0, .2]; break;
      default: if (a.name.startsWith('flurry')) { rate = 60; const i = +a.name[6], N = ['aR', 'bL', 'aL', 'bR'], el = { a: 'e', b: 'f' }; P.torso = [.22, i % 3 ? -.35 : .35]; N.forEach((n, q) => { const on = q === i; P[n] = [on ? -1.65 : -.6, 0, n[1] === 'L' ? .15 : -.15]; P[el[n[0]] + n[1]] = [on ? 0 : -1.9]; }); } } }
    if (this.hurtT > 0) { P.torso = [-.4, .2]; P.head = [.3]; } if (this.dashT > 0 && !quad) { P.torso = [.7]; P.lL = [-.6]; P.lR = [.7]; P.aL = [.9, 0, .3]; P.aR = [.9, 0, -.3]; }
    if (this.hp <= 0) { P.torso = [1.2]; P.head = [.5]; P.lL = P.lR = [-1.2]; P.kL = P.kR = [2.2]; hy = -.55; }
    R.pose(P, dt, rate); const J = R.j.hips; J.userData.y ??= J.position.y; J.position.y = damp(J.position.y, J.userData.y + hy, 18, dt);
    if (this.id === 'brina') { const on = this.beaming, t = on ? [[-.15, .35, .75], [0, 0, 0]] : R.lampRest; for (let i = 0; i < 3; i++) { const x = 'xyz'[i]; R.lamp.position[x] = damp(R.lamp.position[x], t[0][i], 16, dt); R.lamp.rotation[x] = damp(R.lamp.rotation[x], t[1][i], 16, dt); } }
    if (this.id === 'ottone') { R.key.rotation.z += dt * (2 + run * 6); R.hand1.rotation.z -= dt * 2; R.hand2.rotation.z -= dt * .3; const T = a?.name === 'tail'; R.tail.forEach((t, i) => { const w = T ? 0 : .13; t.rotation.y = damp(t.rotation.y, Math.sin(G.time * 2.2 - i * .5) * w - clamp(angDiff(this.lf || this.face, this.face) * 2, -.2, .2), 14, dt); t.rotation.x = damp(t.rotation.x, T ? 0 : i < 4 ? .3 : -.42, T ? 26 : 9, dt); }); if (T) J.rotation.y = smooth(.12, .8, a.t / a.dur) * TAU; this.lf = this.face; }
    // orientamento: anche in orizzontale sui muri
    const up = (wall ? this.wn : UP).clone(), f = wall ? (this.wf || UP).clone() : this.fwd(); f.addScaledVector(up, -f.dot(up)); if (f.lengthSq() < .01) f.copy(wall ? UP : V(0, 0, 1)); f.normalize(); const tp = !wall ? this.pos.clone() : this.wn.y < -.5 ? V(this.pos.x, this.pos.y + this.h + .02, this.pos.z) : this.center().addScaledVector(this.wn, -this.hw); this.assetto?.(dt, up, f, tp); const x = V().crossVectors(up, f), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, up, f)); R.root.quaternion.slerp(q, 1 - Math.exp(-20 * dt)); this.vp = this.vp || this.pos.clone(); if (wall !== this.wW) { this.wB = 0; this.wW = wall; } this.wB = Math.min(1, (this.wB || 0) + dt * 7); this.vp.lerp(tp, this.wB >= 1 ? 1 : this.wB); R.root.position.copy(this.vp);
    R.flash(this.hurtT > .15 ? .8 : 0, 0xff4040); R.root.visible = !(this.inv > 0 && this.hurtT <= 0 && this.dashT <= 0 && this.mode !== 'ride' && Math.floor(G.time * 22) % 2 && this.hp > 0);
  }
}
const Shots = {
  add(s) { s.t = 0; s.mesh.position.copy(s.pos); if (!s.mesh.parent) G.scene.add(s.mesh); G.shots.push(s); return s; },
  update(dt) {
    G.shots = G.shots.filter(s => {
      s.t += dt; if (s.grav) s.vel.y -= s.grav * dt; const L = s.vel.length() * dt, n = Math.max(1, Math.ceil(L / .7)); let end = s.t > s.life, e = null;
      for (let i = 0; i < n && !end; i++) { s.pos.addScaledVector(s.vel, dt / n); if (s.own === 'p') { e = G.enemies.find(e => !e.dead && !e.held && e.center().distanceTo(s.pos) < e.radius + s.r); } else if (G.player.hp > 0 && G.player.center().distanceTo(s.pos) < s.r + .8) e = G.player; if (e || s.pos.y < .1 || (World.solid(s.pos.x, s.pos.y, s.pos.z) && s.t > .04)) end = true; }
      s.mesh.position.copy(s.pos); if (s.look) { s.mesh.quaternion.setFromUnitVectors(V(0, 0, 1), s.vel.clone().normalize()); if (s.roll) s.mesh.rotateZ(s.t * s.roll); } else if (s.spin) { s.mesh.rotation.x += s.spin * dt; s.mesh.rotation.z += s.spin * .6 * dt; } if (s.trail) FX.glow.emit(s.pos, V(), .3, .4, s.trail); if (end) { s.hit?.(s.pos.clone(), e, s.vel); if (!s.resta) G.scene.remove(s.mesh); } return !end;
    });
    G.rings = G.rings.filter(r => { r.r += r.v * dt; const p = G.player, d = Math.hypot(p.pos.x - r.p.x, p.pos.z - r.p.z); r.m.scale.set(r.r, r.r, 2.2 + r.r * .02); r.m.material.opacity = 1 - r.r / r.max; if (!r.done && Math.abs(d - r.r) < 1 && Math.abs(p.pos.y - r.p.y) < 1.3) { r.done = true; p.hurt(r.dmg, r.p); } if (r.r > r.max) { G.scene.remove(r.m); return false; } return true; });
  },
  ring(p, v, max, dmg, color = 0xffc050) { const m = new THREE.Mesh(this.rg || (this.rg = new THREE.TorusGeometry(1, .012, 8, 90)), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2), transparent: true, depthWrite: false })); m.rotation.x = Math.PI / 2; m.position.set(p.x, p.y + .5, p.z); G.scene.add(m); G.rings.push({ p: p.clone(), r: .5, v, max, dmg, m }); },
  clear() { G.shots.forEach(s => G.scene.remove(s.mesh)); G.rings.forEach(s => G.scene.remove(s.m)); G.shots = []; G.rings = []; }
};
