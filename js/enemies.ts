class Enemy {
  dead?: boolean; ghost?: boolean; size?: number;
  light: boolean; boss: boolean; fly: boolean; ground: boolean; edge: boolean; heavyW: boolean; hitP: boolean; hw: number; h: number; hc: number;
  radius: number; grav: number; hp: number; color: number; lv: number; maxhp: number; power: number; yaw: number; t: number; ph: number; fl: number;
  stT: number; bloccoT: number; bleedT: number; burnT: number; dt0: number; thrown: number; born: number; speed: number; orbit: number; dmin: number;
  ferma: number; showT: number; glowT: number; n: number; sal: number; side: number; avoid: number; name: string; st: string; build: () => Rig;
  pos: V3; vel: V3; mark: V3; av: V3; rig: Rig; vincolo: Vincolo | null; bar: HTMLDivElement; hitN: V3 | null; tana: Tana;
  esca: { p: V3; t: number } | null; // voce che lo attira: dove, e per quanto ancora
  free?(): void; // toglie ciò che la creatura lascia nel mondo
  // dove nasce, a partire dal punto scelto per l'ondata
  static ingresso(p: V3, lv: number) { return p; }
  // ogni creatura decide (ai) e si muove (anim) a modo suo
  ai(dt: number) { }
  anim(dt: number) { }
  constructor(o: SchedaNemico, p: V3, lv: number) {
    Object.assign(this, { light: false, boss: false, hw: .7, h: 1.6, hc: 1, radius: 1, grav: 30, fly: false }, o); this.pos = p.clone(); this.vel = V(); this.lv = lv; this.maxhp = this.hp = o.hp * (1 + (lv - 1) * .13); this.power = 1 + (lv - 1) * .07; this.rig = o.build(); G.scene.add(this.rig.root); this.yaw = rand(TAU); this.rig.root.rotation.order = 'YXZ'; this.st = 'idle'; this.t = rand(.4, 1.6); this.ph = rand(9); this.fl = 0; this.stT = 0; this.bloccoT = 0; this.vincolo = null; this.bleedT = 0; this.burnT = 0; this.dt0 = 0; this.thrown = 0; this.born = 0; this.speed = 0;
    FX.puff(p, 14, 0xb8e8e0, 6, 1.4); FX.arc(this.center(), G.camera.quaternion, .5, 0x90ffe8, .5, true, 4); this.bar = document.createElement('div'); this.bar.className = 'ebar'; this.bar.innerHTML = '<i></i>'; if (!this.boss) document.getElementById('nums').appendChild(this.bar);
  }
  center() { return V(this.pos.x, this.pos.y + this.hc, this.pos.z); }
  bersaglio(p: V3) { return this.center(); } // punto da colpire arrivando da p: il centro, salvo corpi lunghi
  near(p: V3) { const c = this.center(), d = p.clone().sub(c), L = d.length(); return L < .01 ? c : c.add(d.multiplyScalar(Math.min(1, this.radius * .8 / L))); }
  stagger(t: number) { if (this.boss) t *= .2; this.stT = Math.max(this.stT, t); if (t > .3 && !this.boss) { this.st = 'idle'; this.t = .5; } }
  mod(d: number, o: OpzioniColpo) { return d; }
  sposta(dt: number) { World.move(this, dt); }
  impegnato() { return false; } // sta facendo qualcosa che lo tiene lontano: non va riportato vicino al giocatore
  trasportabile() { return !this.boss && !this.heavyW && !this.vincolo && !(this.thrown > 0); } // una creatura alata può sollevarlo
  // Attirato da una voce: finché non ha altro da fare va a vedere da dove viene.
  libero() { return this.st === 'idle'; }
  attirato(dt: number) {
    const { p } = this.esca, d = p.clone().sub(this.pos), l = d.setY(0).length();
    if (l < 2.5 || (this.esca.t -= dt) <= 0) { this.esca = null; return; }
    d.divideScalar(l);
    if (!this.fly) return this.walk(d, 6, dt);
    this.look(d, dt);
    this.vel.lerp(d.multiplyScalar(7).setY(clamp(p.y + 1.5 - this.pos.y, -4, 4)), 1 - Math.exp(-3 * dt));
  }
  // un passo di gioco: vincolo = presa che lo trattiene (Far Caress, artigli), poi il cavo di Reg
  passo(dt: number) { const v = this.vincolo; v?.prima(dt); this.update(dt); if (this.dead) return; v?.dopo(); G.player.seguiNemico(this, dt); }
  dissolvi() { if (Duello.immortali) return; this.hp = 0; this.die(); }
  hit(dmg: number, o: OpzioniColpo = {}) {
    if (this.dead || this.born < .3) return 0; if (!o.dot) this.esca = null; const p = o.at || this.near(o.from || this.center()); dmg = this.mod(dmg, o); if (!Duello.immortali) this.hp -= dmg; this.fl = .1; this.showT = 3; if (o.bleed) this.bleedT = o.bleed; if (o.burn) this.burnT = o.burn;
    if (!o.dot) { const c = o.color || G.player.def.color; o.tick ? (FX.sprite(p, 1.7, c, .1), FX.burst(p, 4, c, 7)) : FX.hit(p, o.crit ? 0xffffff : c, o.heavy); if (o.knock && !this.boss) { const d = o.dir ? o.dir.clone() : this.center().sub(o.from); d.y = 0; d.normalize(); this.vel.addScaledVector(d, o.knock * (this.heavyW ? .3 : 1)); if (o.up) this.vel.y += o.up * (this.heavyW ? .3 : 1); } if (!o.tick && !this.heavyW) this.stT = Math.max(this.stT, o.heavy ? .5 : .22); }
    FX.number(p, Math.round(dmg), o.crit ? 'crit' : o.dot ? 'dot' : dmg > 28 ? 'big' : ''); if (this.hp <= 0) this.die(); return dmg;
  }
  die() {
    this.dead = true; G.kills++; const c = this.center(); Snd.play('die'); FX.sprite(c, this.radius * 7, this.color, .3); FX.sprite(c, this.radius * 9, this.color, .4, 'glow'); FX.burst(c, 60, this.color, 16, { size: .24, life: .9, grav: 8 }); FX.debris(c, 12, this.color, 12, .5 * this.radius); FX.puff(c, 14, 0xd0efe8, 7, 1.5); FX.arc(c, G.camera.quaternion, .5, this.color, .45, true, 6); G.shake(this.boss ? 1.5 : .45); if (this.boss) { G.slow(1.6, .2); Snd.play('toll'); } else G.stop(.05);
    if (Math.random() < .3 || this.boss) Game.orb(c); this.rig.root.removeFromParent(); this.bar.remove(); this.free?.();
  }
  remove() { this.dead = true; this.rig.root.removeFromParent(); this.bar.remove(); this.free?.(); }
  dist() { return this.center().distanceTo(G.player.center()); }
  to(out = V()) { return out.copy(G.player.pos).sub(this.pos).setY(0).normalize(); }
  look(d: V3, dt: number, l = 6) { this.yaw += angDiff(this.yaw, Math.atan2(d.x, d.z)) * (1 - Math.exp(-l * dt)); }
  f() { return V(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  walk(d: V3, s: number, dt: number) { if (this.hitN) { const n = this.hitN, t = V(-n.z, 0, n.x); this.side = t.dot(d) > 0 ? 1 : -1; this.avoid = .7; this.av = t.multiplyScalar(this.side); } if (this.avoid > 0) { this.avoid -= dt; d = this.av.clone().addScaledVector(d, .25).normalize(); } for (const e of G.enemies) if (e !== this && !e.dead && !e.fly) { const q = this.pos.clone().sub(e.pos).setY(0), L = q.length(); if (L < this.radius + e.radius && L > .01) d = d.clone().addScaledVector(q, 1.2 / L); } this.vel.x = damp(this.vel.x, d.x * s, 6, dt); this.vel.z = damp(this.vel.z, d.z * s, 6, dt); this.look(d, dt); }
  strike(p: V3, r: number, dmg: number, up = 2.6) { const q = G.player; if (Math.hypot(q.pos.x - p.x, q.pos.z - p.z) < r + .5 && q.pos.y - p.y < up && q.pos.y - p.y > -3) return q.hurt(dmg * this.power, p); return false; }
  update(dt: number) {
    this.born += dt; this.fl -= dt; this.showT = (this.showT || 0) - dt; this.dt0 += dt; if (this.dt0 > .5) { this.dt0 = 0; if (this.bleedT > 0) { this.bleedT -= .5; this.hit(3.5 * G.player.m.dmg, { dot: true }); FX.burst(this.center(), 5, 0xff5070, 4); } if (!this.dead && this.burnT > 0) { this.burnT -= .5; this.hit(4.5 * G.player.m.dmg, { dot: true }); FX.burst(this.center(), 8, 0xff8030, 4, { grav: -6 }); } if (this.dead) return; }
    const bloccato = this.bloccoT > 0; if (bloccato) this.bloccoT -= dt;
    if (this.thrown > 0) {
      this.thrown -= dt; const v = this.vel.clone(); this.sposta(dt); this.rig.root.rotation.x += dt * 14; FX.glow.emit(this.center(), V(), .35, .6, this.color); const o = G.enemies.find(e => e !== this && !e.dead && e.center().distanceTo(this.center()) < e.radius + this.radius); if (o || this.hitN || (this.ground && v.y < 1) || this.thrown <= 0) { this.thrown = 0; this.rig.root.rotation.x = 0; const c = this.center(); FX.hit(c, 0xffc080, true); FX.ground(this.pos, 1, 0xffc080, .4, 4); G.shake(.6); G.stop(.08); Snd.play('heavy'); for (const e of [...G.enemies]) if (!e.dead && (e === this || e.center().distanceTo(c) < 3.8 + e.radius)) G.player.deal(e, e === this ? 38 : 46, { heavy: true, knock: 10, from: c }); if (!this.dead) this.vel.multiplyScalar(-.15); }
    } else {
      this.rig.root.rotation.z = 0; const stop = bloccato || this.stT > 0; this.stT -= dt; if (this.born > .5 && G.player.hp > 0) { if (!stop || (this.boss && this.stT <= 0)) this.esca && this.libero() ? this.attirato(dt) : this.ai(bloccato ? dt * .35 : dt); else { this.vel.x = damp(this.vel.x, 0, 5, dt); this.vel.z = damp(this.vel.z, 0, 5, dt); if (this.fly) this.vel.y = damp(this.vel.y, bloccato && !this.boss ? -6 : 0, 5, dt); } }
      if (!this.fly) this.vel.y -= this.grav * dt; if (this.ghost) this.pos.addScaledVector(this.vel, dt); else this.sposta(dt);
    }
    this.speed = Math.hypot(this.vel.x, this.vel.z); this.rig.root.position.copy(this.pos); this.rig.root.rotation.y = this.yaw; this.rig.root.scale.setScalar(smooth(0, .5, this.born) * (this.size || 1)); this.rig.flash(this.fl > 0 ? .85 : this.glowT > 0 ? .45 : 0, this.fl > 0 ? 0xffffff : 0xff6030); this.glowT = (this.glowT || 0) - dt; this.anim(dt);
    if (!this.boss) { const v = this.center().add(V(0, this.radius + .9, 0)).project(G.camera), s = this.showT > 0 && v.z < 1; this.bar.style.opacity = s ? '1' : '0'; if (s) { this.bar.style.transform = `translate(${(v.x + 1) * innerWidth / 2 - 32}px,${(1 - v.y) * innerHeight / 2}px)`; (this.bar.firstChild as HTMLElement).style.width = this.hp / this.maxhp * 100 + '%'; } }
  }
}
// Lanternaio: medusa volante, folgori e scossa ad anello
class Lanternaio extends Enemy {
  alt: number;
  constructor(p: V3, lv: number) { super({ name: 'Lanternaio', build: buildLanternaio, hp: 62, light: true, fly: true, radius: 1.25, hw: .9, h: 1.8, hc: .3, color: 0x90d8ff }, p.clone().setY(9), lv); this.alt = rand(4.5, 8); this.orbit = pick([-1, 1]); }
  ai(dt: number) {
    const P = G.player, d = this.to(), L = Math.hypot(P.pos.x - this.pos.x, P.pos.z - this.pos.z), t = V(-d.z, 0, d.x).multiplyScalar(this.orbit); this.t -= dt; this.look(d, dt); let v = t.multiplyScalar(4.2).addScaledVector(d, clamp(L - 12, -5, 5)); if (this.hitN && Math.random() < .1) this.orbit *= -1;
    if (this.st === 'charge') { v.multiplyScalar(.1); this.glowT = .05; if (Math.random() < .6) { const q = this.center().add(randDir().multiplyScalar(2.3)); FX.glow.emit(q, this.center().sub(q).multiplyScalar(3), .3, .22, 0x90f0ff); } if (this.t <= 0) { const n = this.n++, a = this.center(), b = this.mark; FX.bolt(a, b, 0xb0f4ff, .13, .28); FX.bolt(a, b, 0xffffff, .05, .2); FX.hit(b, 0x90f0ff, true); FX.ground(b, .5, 0x90f0ff, .4, 3); Snd.play('zap'); this.strike(b, 2.6, 13); if (n < (this.lv > 4 ? 2 : 1)) this.target(.75); else { this.st = 'idle'; this.t = rand(2, 3.6); } } }
    else if (this.st === 'pulse') { v.set(0, 0, 0); this.glowT = .05; if (this.t <= 0) { const c = this.center(); FX.arc(c, G.camera.quaternion, 1, 0x90f0ff, .4, true, 5); for (let i = 0; i < 7; i++) FX.bolt(c, c.clone().add(randDir().multiplyScalar(5)), 0xb0f4ff, .06, .25); Snd.play('zap'); if (P.center().distanceTo(c) < 5.6) P.hurt(12 * this.power, c); this.st = 'idle'; this.t = rand(1.6, 3); } }
    else if (this.t <= 0) { if (this.dist() < 5) { this.st = 'pulse'; this.t = .7; Snd.play('charge'); } else { this.st = 'charge'; this.n = 0; this.target(1); } }
    v.y = ((this.st === 'pulse' ? this.pos.y : Math.max(P.pos.y, 0) + this.alt + Math.sin(G.time * 1.6 + this.ph)) - this.pos.y) * 1.6; this.vel.lerp(v, 1 - Math.exp(-3 * dt));
  }
  target(t: number) { const P = G.player; this.t = t; this.mark = P.pos.clone().addScaledVector(V(P.vel.x, 0, P.vel.z), .25); const h = World.ray(this.mark.clone().add(V(0, 1, 0)), V(0, -1, 0), 30); if (h) this.mark.y = h.point.y; FX.warn(this.mark, 2.6, t, 0x40c8ff); Snd.play('charge'); }
  anim(dt: number) { const s = Math.sin(G.time * 3 + this.ph); this.rig.j.bell.scale.set(1 + s * .07, 1 - s * .09, 1 + s * .07); this.rig.core.rotation.y += dt * 3; this.rig.core.scale.setScalar(.42 + (this.st !== 'idle' ? .16 : 0) + s * .03); this.rig.tent.forEach((c, i) => c.forEach((g, k) => { g.rotation.x = Math.sin(G.time * 2.6 - k * .7 + i) * .22 - this.vel.z * .012; g.rotation.z = Math.cos(G.time * 2.1 - k * .7 + i * 2) * .22; })); if (Math.random() < dt * 5) FX.glow.emit(this.center(), V(0, -1, 0), 1, .16, 0x90e8ff); }
}
// Spaccachiglia: granchio corazzato; la carica contro una rovina rompe il guscio
class Spaccachiglia extends Enemy {
  shell: number; snap: number; cd: V3;
  constructor(p: V3, lv: number) { super({ name: 'Spaccachiglia', build: buildSpaccachiglia, hp: 190, heavyW: true, radius: 1.9, hw: 1.35, h: 2.8, hc: 1.5, color: 0xe05a48 }, p, lv); this.shell = 90 + lv * 8; }
  mod(d: number, o: OpzioniColpo) { if (this.shell <= 0 || o.dot) return this.shell <= 0 ? d * 1.3 : d; const back = o.from ? this.f().dot(o.from.clone().sub(this.pos).setY(0).normalize()) < -.25 : false; if (back) return d * 1.5; this.shell -= d * (o.heavy ? .9 : .5); if (this.shell <= 0) { this.crack(); return d; } Snd.play('clank'); return d * Math.max(.25, o.pierce || 0); }
  crack() { this.shell = 0; this.rig.shell.visible = false; const c = this.center(); FX.debris(c, 26, 0x2f8f86, 14, .8); FX.debris(c, 10, 0xe8dcb8, 14, .6); FX.hit(c, 0xffe0b0, true); G.shake(.8); G.stop(.12); Snd.play('break'); Snd.play('heavy'); this.st = 'dazed'; this.t = 3; UI.toast('Corazza spezzata!'); }
  ai(dt: number) {
    const d = this.to(), L = Math.hypot(G.player.pos.x - this.pos.x, G.player.pos.z - this.pos.z); this.t -= dt; const still = () => { this.vel.x = damp(this.vel.x, 0, 8, dt); this.vel.z = damp(this.vel.z, 0, 8, dt); };
    switch (this.st) {
      case 'idle': this.walk(d, 4.3, dt); if (this.t <= 0) { if (L < 5.2) { this.st = Math.random() < .5 ? 'claw' : 'slam'; this.t = this.st === 'claw' ? .6 : .9; FX.warn(this.st === 'claw' ? this.pos.clone().addScaledVector(d, 2.6) : this.pos, this.st === 'claw' ? 2.8 : 5.4, this.t); } else if (L < 32) { this.st = 'aim'; this.t = .95; Snd.play('crab'); } else this.t = .4; } break;
      case 'aim': still(); this.look(d, dt, 7); this.glowT = .05; if (Math.random() < dt * 20) FX.puff(this.pos.clone().addScaledVector(this.f(), -1.5), 2, 0xd8d0b0, 5, 1); if (this.t <= 0) { this.st = 'charge'; this.t = 1.7; this.cd = this.f(); this.hitP = false; } break;
      case 'charge': { this.vel.x = this.cd.x * 27; this.vel.z = this.cd.z * 27; FX.puff(this.pos, 1, 0xd8d0b0, 5, 1.2); G.shake(.1); if (!this.hitP && this.dist() < 3) { this.hitP = this.strike(this.pos, 3, 24, 3); } if (this.hitN || this.edge) { this.vel.set(0, 6, 0); G.shake(.9); const n = World.blast(this.center().addScaledVector(this.cd, 2.2), 3.7, 16); if (n && this.shell > 0) this.crack(); else { this.st = 'dazed'; this.t = 1.6; Snd.play('heavy'); } } else if (this.t <= 0) { this.st = 'idle'; this.t = 1.4; } } break;
      case 'claw': still(); this.look(d, dt, 3); if (this.t <= 0) { const p = this.pos.clone().addScaledVector(this.f(), 2.6); this.snap = .3; Snd.play('swing'); Snd.play('clank'); FX.slash(this.center(), this.f(), 3.7, 0xff8060, 0); this.strike(p, 2.9, 15); this.st = 'idle'; this.t = 1.2; } break;
      case 'slam': still(); if (this.t <= 0) { G.shake(.8); Snd.play('heavy'); FX.puff(this.pos, 22, 0xe0d4b4, 11, 1.4); this.strike(this.pos, 5.4, 17, 1.6); Shots.ring(this.pos, 14, 17, 9, 0xff9060); this.st = 'idle'; this.t = 1.8; } break;
      case 'dazed': still(); if (Math.random() < dt * 9) FX.sprite(this.center().add(V(rand(-1, 1), 2, rand(-1, 1))), .8, 0xffe060, .25); if (this.t <= 0) { this.st = 'idle'; this.t = .8; } break;
    }
  }
  anim(dt: number) { const R = this.rig, r = this.speed * .55, w = G.time * (3 + this.speed * 1.1), s = this.st; R.legs.forEach((g, i) => { const k = clamp(r); g.rotation.x = Math.sin(w + i * 2.1) * .4 * k; g.rotation.z = Math.cos(w + i * 2.1) * .2 * k; }); this.snap = Math.max(0, (this.snap || 0) - dt); const P = { body: [s === 'charge' ? .3 : s === 'aim' ? .22 : s === 'dazed' ? .1 : s === 'slam' ? -.45 : 0, 0, s === 'dazed' ? Math.sin(G.time * 5) * .1 : 0], cL: [0, this.snap ? -.8 : s === 'claw' ? .8 : -.1, 0], cR: [0, this.snap ? .8 : s === 'claw' ? -.8 : .1, 0] }; if (s === 'slam') P.cL = P.cR = [-1.1]; R.pose(P, dt, 12); R.j.body.position.y = damp(R.j.body.position.y, s === 'dazed' ? 1 : s === 'slam' ? 2.2 : 1.5, 9, dt); }
}
// Tessisale: ragno di sale, trappole e schegge
class Tessisale extends Enemy {
  traps: any[];
  constructor(p: V3, lv: number) { super({ name: 'Tessisale', build: buildTessisale, hp: 74, light: true, radius: 1.15, hw: .75, h: 1.7, hc: 1.1, color: 0xf6a8c0 }, p, lv); this.traps = []; this.orbit = pick([-1, 1]); }
  ai(dt: number) {
    const P = G.player, d = this.to(), L = Math.hypot(P.pos.x - this.pos.x, P.pos.z - this.pos.z); this.t -= dt; const still = () => { this.vel.x = damp(this.vel.x, 0, 8, dt); this.vel.z = damp(this.vel.z, 0, 8, dt); };
    if (this.hitN && this.st === 'idle' && L > 6) this.vel.y = 8; // si arrampica
    switch (this.st) {
      case 'idle': this.walk(d.clone().multiplyScalar(clamp((L - 9) / 4, -1, 1)).addScaledVector(V(-d.z, 0, d.x), this.orbit * .7).normalize(), 7, dt); this.look(d, dt, 9); if (this.t <= 0) { const r = Math.random(); if (L < 13 && r < .4) { this.st = 'crouch'; this.t = .55; Snd.play('hiss'); } else if (r < .75) { this.st = 'spit'; this.t = .6; this.n = 3 + Math.floor(this.lv / 4); Snd.play('charge'); } else { this.st = 'trap'; this.t = .8; this.mark = P.pos.clone().addScaledVector(V(P.vel.x, 0, P.vel.z), .5).setY(World.aperto ? Math.floor(P.pos.y / 2 + .1) * 2 : 0); FX.warn(this.mark, 3.2, .8, 0xffa0d0); } } break;
      case 'crouch': still(); this.look(d, dt, 10); this.glowT = .05; if (this.t <= 0) { this.st = 'leap'; this.t = 1; this.vel.copy(d).multiplyScalar(Math.min(23, L * 2)); this.vel.y = 9.5 + Math.max(0, P.pos.y - this.pos.y) * .8; Snd.play('leap'); this.hitP = false; } break;
      case 'leap': if (!this.hitP && this.dist() < 2.3) { this.hitP = true; P.hurt(14 * this.power, this.pos); Snd.play('bite'); } if ((this.ground && this.t < .85) || this.t <= 0) { this.st = 'idle'; this.t = rand(1.2, 2.2); FX.puff(this.pos, 6); } break;
      case 'spit': still(); this.look(d, dt, 12); this.glowT = .05; if (this.t <= 0) { this.t = .17; const o = this.center().addScaledVector(this.f(), 1.1), m = new THREE.Mesh(GEO.oct, toonMat(0xffe0ee, { emissive: 0xff80b0, emissiveIntensity: .7 })); m.scale.set(.17, .17, .6); G.scene.add(m); const v = P.center().addScaledVector(P.vel, .12).sub(o).normalize().add(randDir().multiplyScalar(.05)).normalize(); Snd.play('crystal'); Shots.add({ pos: o, vel: v.multiplyScalar(27), r: .3, own: 'e', mesh: m, look: true, life: 2.5, trail: 0xff90c0, hit: (p, e) => { if (e) (e as Player).hurt(8 * this.power, o); FX.burst(p, 9, 0xffc0dc, 7); Snd.play('crystal'); } }); if (--this.n <= 0) { this.st = 'idle'; this.t = rand(1.6, 2.8); } } break;
      case 'trap': still(); if (this.t <= 0) { this.trap(this.mark); this.st = 'idle'; this.t = rand(1.4, 2.6); } break;
    }
  }
  trap(p: V3) { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0xffe4f0, transparent: true, opacity: .75, side: THREE.DoubleSide }); for (let i = 1; i < 5; i++) { const r = new THREE.Mesh(new THREE.RingGeometry(i * .78 - .05, i * .78, 8), m); r.rotation.x = -Math.PI / 2; g.add(r); } for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(GEO.box, m); b.scale.set(6.2, .03, .06); b.rotation.y = i * Math.PI / 4; g.add(b); } for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(GEO.oct, toonMat(0xffeef4)); c.scale.set(.16, rand(.3, .8), .16); c.position.set(Math.cos(i) * rand(1, 3), .2, Math.sin(i * 2.3) * 2.6); g.add(c); } g.position.set(p.x, .08, p.z); Snd.play('crystal'); FX.burst(p, 24, 0xffc0dc, 9); let tk = 0; FX.temp(g, 7, (o, k, dt) => { o.scale.setScalar(Math.min(1, k * 25) * Math.min(1, (1 - k) * 12)); const P = G.player; if (P.pos.y < 1 && Math.hypot(P.pos.x - p.x, P.pos.z - p.z) < 3.2) { P.slowed = .25; tk -= dt; if (tk <= 0) { tk = 1; P.hurt(5, null); } } }); }
  anim(dt: number) { const R = this.rig, k = clamp(this.speed / 4), w = G.time * 15, s = this.st; R.legs.forEach((g, i) => { const o = (i % 2 ? 0 : Math.PI) + Math.floor(i / 2) * 1.7, a = s === 'leap' ? .35 : 0; g.rotation.y = g.userData.y + Math.sin(w + o) * .33 * k; g.rotation.z = (i % 2 ? 1 : -1) * (Math.max(0, Math.cos(w + o)) * .28 * k + a); }); R.pose({ body: [s === 'crouch' ? -.3 : s === 'spit' ? .28 : s === 'leap' ? -.45 : 0, 0, 0] }, dt, 12); R.j.body.position.y = damp(R.j.body.position.y, s === 'crouch' ? .65 : 1.15 + Math.sin(G.time * 3 + this.ph) * .05, 12, dt); }
}
// Il Campanaro: manta colossale, tre fasi
class Campanaro extends Enemy {
  from: V3; tgt: V3; rp: V3; dv: V3 | null; phase: number; a: number; ring: number; lastA: string;
  constructor(p: V3, lv: number) { super({ name: 'Il Campanaro', build: buildCampanaro, hp: 1150, boss: true, fly: true, ghost: true, heavyW: true, radius: 3.6, hw: 2, h: 3, hc: 0, color: 0x5ac8f0 }, V(0, 34, -48), lv); this.phase = 1; this.st = 'enter'; this.t = 3; this.a = 0; this.lastA = ''; Snd.play('toll'); }
  mod(d: number) { return this.st === 'rest' ? d * 1.4 : d; }
  hit(d: number, o: OpzioniColpo) { const r = super.hit(d, o), k = this.hp / this.maxhp, ph = k < .33 ? 3 : k < .66 ? 2 : 1; if (!this.dead && ph > this.phase) { this.phase = ph; this.st = 'roar'; this.t = 1.6; Snd.play('toll'); G.shake(1.2); G.slow(.5, .3); UI.banner(ph === 2 ? 'La campana si incrina' : 'Ultimo rintocco', 'Il Campanaro si infuria'); for (let i = 0; i < ph - 1; i++) Game.spawn(pick(['lan', 'tes'])); } return r; }
  go(p: V3, sp: number, dt: number, l = 2) { const d = p.clone().sub(this.pos), L = d.length(); this.vel.lerp(d.normalize().multiplyScalar(Math.min(sp, L * 2)), 1 - Math.exp(-l * dt)); }
  ai(dt: number) {
    const P = G.player, F = 1 + (this.phase - 1) * .22, d = this.to(); this.t -= dt * F;
    switch (this.st) {
      case 'enter': this.go(V(0, 13, -20), 22, dt); this.look(d, dt, 2); if (this.t <= 0) this.next(); break;
      case 'roar': this.vel.multiplyScalar(.93); this.glowT = .05; if (this.t <= 0) { Shots.ring(V(this.pos.x, 0, this.pos.z), 19, 48, 14); this.next(); } break;
      case 'circle': { this.a += dt * .55 * F; this.go(V(P.pos.x * .75 + Math.cos(this.a) * 21, 12 + Math.sin(G.time) * 1.5, P.pos.z * .75 + Math.sin(this.a) * 21), 17 * F, dt); if (this.vel.length() > 2) this.look(this.vel, dt, 3); if (this.t <= 0) this.pickA(); } break;
      case 'toll': { this.go(V(P.pos.x * .8, 8, P.pos.z * .8), 13, dt); this.look(d, dt, 3); this.glowT = this.t < .5 ? .05 : 0; if (this.t <= 0) { this.n--; this.t = .95; this.ring = 1; Snd.play('toll'); const c = V(this.pos.x, 0, this.pos.z); Shots.ring(c, 17 * F, 46, 14 * this.power); FX.arc(this.center().add(V(0, -2, 0)), G.camera.quaternion, 1, 0xffc050, .6, true, 9); FX.bolt(this.center().add(V(0, -3, 0)), c, 0xffc050, .16, .25); FX.ground(c, 1, 0xffc050, .5, 8); G.shake(.6); if (this.n <= 0) this.rest(); } } break;
      case 'aim': this.go(this.from, 26, dt, 3); this.look(d, dt, 5); if (this.t < .85 && !this.dv) { this.dv = P.pos.clone().sub(this.pos).setY(0).normalize(); this.tgt = P.pos.clone(); Snd.play('charge'); for (let i = -1; i < 4; i++) FX.warn(V(P.pos.x, 0, P.pos.z).addScaledVector(this.dv, i * 7), 4.4, .85 / F); } if (this.dv) this.glowT = .05; if (this.t <= 0) { this.st = 'dive'; this.t = 2.1; this.hitP = false; Snd.play('leap'); Snd.play('throw'); } break;
      case 'dive': { const y = Math.max(1.9, this.tgt.y + 1.2), h = this.tgt.clone().sub(this.pos).setY(0), pass = h.dot(this.dv) < 0; this.vel.lerp(V(this.dv.x * 43, clamp(((pass ? 11 : y) - this.pos.y) * 3.4, -34, 14), this.dv.z * 43), 1 - Math.exp(-6 * dt)); this.look(this.dv, dt, 8); if (this.pos.y < 5) { FX.puff(V(this.pos.x, .3, this.pos.z), 3, 0xe0e8d0, 11, 1.7); G.shake(.4); World.blast(this.pos, 4, 5); } if (!this.hitP && P.center().distanceTo(this.pos) < 4.9) { this.hitP = P.hurt(24 * this.power, this.pos); } if (this.t <= 0 || Math.hypot(this.pos.x, this.pos.z) > World.R + 6) { if (--this.n > 0) this.startDive(); else this.rest(); } } break;
      case 'blast': this.go(V(this.pos.x, 9, this.pos.z), 8, dt); this.look(d, dt, 6); this.glowT = .05; if (this.t <= 0) { this.t = .5; const o = this.center().addScaledVector(this.f(), 4.6), k = this.phase + 2; Snd.play('perfect'); for (let i = 0; i < k; i++) { const m = new THREE.Mesh(GEO.tor, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb040).multiplyScalar(2) })); G.scene.add(m); const v = P.center().sub(o).normalize().applyAxisAngle(UP, (i - (k - 1) / 2) * .2); Shots.add({ pos: o.clone(), vel: v.multiplyScalar(25), r: .9, own: 'e', mesh: m, look: true, life: 3, trail: 0xffb040, hit: (p, e) => { (e as Player)?.hurt(11 * this.power, o); FX.hit(p, 0xffb040, true); World.blast(p, 1.7, 3); } }); } if (--this.n <= 0) this.rest(); } break;
      case 'rain': this.go(V(P.pos.x * .7, 17, P.pos.z * .7), 15, dt); this.yaw += dt * 2; this.glowT = .05; if (this.t <= 0) { this.t = .13; const p = Math.random() < .35 ? P.pos.clone().setY(0) : V(P.pos.x + rand(-15, 15), 0, P.pos.z + rand(-15, 15)); FX.warn(p, 2.3, .9, 0xff7050); G.after(.9, () => { if (G.state !== 'play') return; FX.bolt(p.clone().setY(40), p, 0xffd080, .32, .22); FX.hit(p.clone().setY(.6), 0xffb050, true); FX.ground(p, .5, 0xffb050, .35, 3); G.shake(.25); Snd.play('heavy'); if (!this.dead) this.strike(p, 2.3, 13); }); if (--this.n <= 0) this.rest(); } break;
      case 'rest': this.go(V(this.rp.x, 3.4, this.rp.z), 15, dt); this.look(d, dt, 1.5); if (Math.random() < dt * 8) FX.puff(this.center().add(randDir().multiplyScalar(3)), 1, 0xe0ffff, 2, .8); if (this.t <= 0) this.next(); break;
    }
  }
  next() { this.st = 'circle'; this.t = 2.2; const c = G.player.pos; this.a = Math.atan2(this.pos.z - c.z * .75, this.pos.x - c.x * .75); }
  rest() { this.st = 'rest'; this.t = 4.6; const r = Math.min(World.R - 12, Math.hypot(this.pos.x, this.pos.z)), a = Math.atan2(this.pos.z, this.pos.x); this.rp = V(Math.cos(a) * r, 0, Math.sin(a) * r); UI.toast('È stremato: attacca!'); }
  startDive() { this.st = 'aim'; this.t = 1.5; this.dv = null; const d = this.to().multiplyScalar(-26); this.from = G.player.pos.clone().add(d).setY(12); const r = Math.hypot(this.from.x, this.from.z); const m = World.R - 2; if (r > m) { this.from.x *= m / r; this.from.z *= m / r; } }
  pickA() { const o = ['toll', 'dive', 'blast', ...(this.phase > 1 ? ['rain'] : [])].filter(a => a !== this.lastA), a = this.lastA = pick(o); if (a === 'dive') { this.n = this.phase; this.startDive(); } else { this.st = a; this.n = { toll: 2 + this.phase, blast: 3 + this.phase, rain: 16 + this.phase * 7 }[a as 'toll' | 'blast' | 'rain']; this.t = a === 'rain' ? .9 : 1.1; } }
  anim(dt: number) { const R = this.rig, d = this.st === 'dive', w = G.time * (d ? 5 : 2.1); for (const { s, L } of R.wing) L.forEach((g, i) => g.rotation.z = s * (Math.sin(w - i * .65) * (d ? .1 : .24) + (d ? -.1 : 0))); R.tail.forEach((g, i) => { g.rotation.y = Math.sin(G.time * 1.9 - i * .5) * .17; g.rotation.x = Math.cos(G.time * 1.4 - i * .4) * .07; }); this.ring = Math.max(0, (this.ring || 0) - dt); R.bell.rotation.x = Math.sin(G.time * (this.ring ? 14 : 1.7)) * (this.ring ? .5 : .12); R.root.rotation.x = damp(R.root.rotation.x, clamp(-this.vel.y * .025, -.6, .6), 5, dt); }
}
const KIND: Dizionario<{ new (p: V3, lv: number): Enemy; ingresso(p: V3, lv: number): V3 }> = { lan: Lanternaio, spa: Spaccachiglia, tes: Tessisale, cam: Campanaro };
