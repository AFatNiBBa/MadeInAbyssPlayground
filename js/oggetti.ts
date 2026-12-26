// Oggetti di gioco che restano nel mondo: massi posati o lanciati
const Massi = { // un blocco lasciato cade, si ferma dove trova appoggio e torna a far parte del mondo
  L: [], via() { this.L.forEach(q => G.scene.remove(q.m)); this.L = []; },
  cade(m, b, p, v) { if (!m.parent) G.scene.add(m); m.position.copy(p); this.L.push({ m, b, v: v.clone(), r: m.rotation.clone(), w: v.length() }); },
  libera(p) { // cella vuota più bassa sotto il punto
    let x = World.c(p.x), y = Math.max(Math.ceil(World.y0 / 2), Math.floor(p.y / 2)), z = World.c(p.z); const pieno = (q: number) => { const i = World.id(x, q, z); return i >= 0 && World.grid[i] >= 0; }; let k = 0; while (pieno(y) && k++ < 12) y++; while (y > World.y0 / 2 && y > 0 && !pieno(y - 1)) y--; return World.id(x, y, z) < 0 || (World.aperto && !pieno(y - 1)) ? null : [x, y, z];
  },
  update(dt) {
    for (const q of this.L) {
      const p = q.m.position; if (q.a) { q.t += dt; const k = Math.min(1, q.t / .1); p.lerpVectors(q.da, q.a, k); q.m.scale.setScalar(.8 + .1 * k); if (k < 1) continue; q.via = true; G.scene.remove(q.m); World.posa(...q.c, q.b); for (const e of [G.player, ...G.enemies]) if (e.pos.distanceTo(q.a) < 5 && World.box(e)) { const y = e.pos.y; e.pos.y = q.a.y + 1.01; if (World.box(e)) e.pos.y = y; } continue; }
      q.v.y -= 36 * dt; for (const a of ['x', 'z'] as const) { const o = p[a]; p[a] += q.v[a] * dt; if (World.solid(p.x, p.y, p.z)) { p[a] = o; q.v[a] = 0; } } const giu = Math.max(-1.8, q.v.y * dt); p.y += giu; q.m.rotation.x += q.w * dt; q.m.rotation.z += q.w * .7 * dt; if (p.y < World.y0 - 6 || p.y < -30) { q.via = true; G.scene.remove(q.m); continue; }
      if (q.v.y < 0 && (p.y < World.y0 + .9 || World.solid(p.x, p.y - .9, p.z))) { const c = this.libera(p); if (!c) { q.via = true; G.scene.remove(q.m); FX.debris(p, 10, q.b.c, 9, .7); continue; } q.c = c; q.t = 0; q.da = p.clone(); q.a = V((c[0] - NX / 2 + .5) * 2, c[1] * 2 + 1, (c[2] - NX / 2 + .5) * 2); Snd.play('land'); if (q.v.y < -9) Snd.play('break'); FX.puff(q.a.clone().setY(q.a.y - .9), 7, 0xe0d4bc, 4, .9); G.shake(clamp(-q.v.y / 50, .05, .3)); }
    }
    if (this.L.some(q => q.via)) this.L = this.L.filter(q => !q.via);
  }
} as MassiLiberi;

{ const u = Shots.update, c = Shots.clear; Shots.update = function (dt) { u.call(this, dt); Massi.update(dt); }; Shots.clear = function () { c.call(this); Massi.L.forEach(q => { const k = Massi.libera(q.m.position); G.scene.remove(q.m); if (k) World.posa(...k, q.b); }); Massi.L = []; }; }
