// Corpse Weeper: volo, mosse, richiamo, picchiata; il nemico gira, si tuffa, colpisce e si può evitare al riparo
ZONE.correnti = [];
{
  const p = nuova('weeper', { ricarica: false });
  World.grid.fill(-1);
  avanza(.5);
  ok(p.ground && !p.disponibile('q'), 'a terra niente picchiata');
  premi('pJump', { jump: true });
  avanza(2, { jump: true });
  const alto = p.pos.y;
  ok(alto > 10 && p.en < 90, 'batte le ali e consuma energia');
  avanza(2);
  ok(p.pos.y < alto && p.vel.y > -3 && !p.ground, 'plana lentamente');
  avanza(12, { jump: true });
  ok(p.en < 12 && p.vel.y < 6, 'senza energia non sale più');
  verificato('volo, energia e planata');
}
{
  const p = nuova('weeper', { ricarica: false });
  World.grid.fill(-1);
  avanza(.3);
  const preda = bersaglio(p, 5), vita = preda.hp;
  preda.born = 1;
  Cam.target = preda;
  premi('pLight');
  avanza(.8);
  const normale = vita - preda.hp;
  ok(normale > 0, 'la lingua arriva a cinque metri');
  premi('pE');
  avanza(1.2);
  ok(p.ascolta.has(preda) && preda.stT > 0, 'il richiamo incanta');
  const prima = preda.hp;
  p.en = 100;
  premi('pLight');
  avanza(.7);
  ok(prima - preda.hp > normale * 1.3 && !p.ascolta.has(preda), 'chi ascolta subisce di più, una volta');
  premi('pHeavy');
  avanza(.35);
  ok(!p.ground && p.vel.y > 0, 'la raffica lo solleva');
  p.pos.y = 14;
  p.cd.q = 0;
  const alta = preda.hp;
  premi('pQ');
  ok(p.picchiata, 'picchiata');
  avanza(1.2);
  ok(!p.picchiata && preda.hp < alta, 'la picchiata colpisce e finisce');
  Cam.target = null;
  verificato('lingua, richiamo, raffica e picchiata');
}
{
  const p = nuova('reg');
  World.grid.fill(-1);
  p.maxhp = p.hp = 1e5;
  const e = new KIND.weeper(V(10, 0, 10), 1), stati = new Set();
  G.enemies.push(e);
  for (let i = 0; i < 60 * 45; i++) { avanza(1 / 60); stati.add(e.st); }
  for (const s of ['gira', 'mira', 'picchia', 'terra', 'affondo', 'raffica', 'richiamo']) ok(stati.has(s), 'stato ' + s);
  ok(p.hp < 1e5, 'ferisce chi sta fermo');
  ok(Number.isFinite(e.pos.y) && e.pos.y < 40, 'resta nel mondo');
  // un muro in mezzo ripara dalla voce
  p.slowed = 0;
  p.pos.set(0, .01, 0);
  e.pos.set(0, .01, 9);
  for (let x = -4; x <= 4; x += 2) for (let y = 0; y < 5; y++) World.grid[World.id(World.c(x), y, World.c(5))] = 0;
  e.inizia('richiamo', 1.5);
  avanza(1.2);
  ok(p.slowed <= 0, 'il muro ripara dalla voce');
  World.grid.fill(-1);
  p.pos.set(0, .01, 0);
  e.pos.set(0, .01, 9);
  e.inizia('richiamo', 1.5);
  avanza(1.2);
  ok(p.slowed > 0, 'allo scoperto rallenta');
  e.remove();
  verificato('nemico: stati, danni e riparo dalla voce');
}
{
  // il movimento: piedi fermi quando appoggiano, testa che si ferma a ogni passo, lingua che rientra
  const r = CorpoWeeper.prendi(), m = r.moto, dt = 1 / 120, pos = V(0, 0, -12);
  G.scene.add(r.root);
  const marcia = (v, durata) => {
    const prima = {}, vel = V(0, 0, v), scivola = [], testa = [], scapola = [];
    let h = null, polsi = 0, gomito = 9;
    for (let t = 0; t < durata; t += dt) {
      pos.addScaledVector(vel, dt);
      m.muovi(dt, { pos, vel, yaw: 0, terra: true });
      for (const p of m.piedi) {
        const q = p.q < 0 ? r.punto('Talon_1.' + p.s) : null;
        if (q && prima[p.s] && t > 1) scivola.push(Math.hypot(q.x - prima[p.s].x, q.z - prima[p.s].z) / dt);
        prima[p.s] = q;
      }
      for (const b of m.polsi) { // anche le ali reggono il corpo
        const q = b.q < 0 ? r.punto('Carpus.' + b.s) : null, n = 'polso' + b.s;
        if (q && prima[n] && t > 1) { scivola.push(q.distanceTo(prima[n]) / dt); polsi++; }
        if (t > 1) gomito = Math.min(gomito, r.punto('Forearm.' + b.s).z - r.punto('Humerus.' + b.s).z);
        prima[n] = q;
        if (t > 1) scapola.push(r.punto('Humerus.' + b.s).z - r.punto('Scapula.' + b.s).z);
      }
      const k = r.punto('Head');
      if (h && t > 1) testa.push((k.z - h.z) / dt);
      h = k;
    }
    scivola.sort((a, b) => a - b);
    return { scivola: scivola[Math.floor(scivola.length * .95)], testa, polsi, gomito, scapola: Math.max(...scapola) - Math.min(...scapola) };
  };
  for (const v of [2.2, 5, 8]) {
    const { scivola, testa, polsi, gomito, scapola } = marcia(v, 3);
    ok(scapola > .08, `a ${v} la scapola accompagna il passo (${scapola.toFixed(2)})`);
    ok(polsi > 100 && gomito > 0, `a ${v} cammina sui polsi con il gomito in avanti (${polsi}, ${gomito.toFixed(2)})`);
    ok(scivola < v * .12, `a ${v} i piedi non scivolano (${scivola.toFixed(2)})`);
    if (v < 3) ok(Math.min(...testa) < v * .35 && Math.max(...testa) > v * 1.5, 'camminando la testa scatta e si ferma');
  }
  const meta = pos.clone().add(V(0, 1.2, 5)), fermo = V();
  let vicina = 9;
  for (let k = 0; k <= 1; k += dt / .6) { m.muovi(dt, { pos, vel: fermo, yaw: 0, terra: true, affondo: { k, meta } }); vicina = Math.min(vicina, r.punto('Tongue_05').distanceTo(meta)); }
  ok(vicina < .3, 'la lingua tocca il bersaglio (' + vicina.toFixed(2) + ')');
  m.muovi(dt, { pos, vel: fermo, yaw: 0, terra: true });
  ok(r.punto('Tongue_05').distanceTo(r.punto('Head')) < 1.2, 'la lingua rientra');
  const t0 = performance.now();
  for (let i = 0; i < 300; i++) m.muovi(dt, { pos, vel: fermo, yaw: 0, terra: false, batte: 1 });
  console.log('movimento: ' + ((performance.now() - t0) / 300).toFixed(2) + ' ms a fotogramma');
  G.scene.remove(r.root);
  r.libera();
  verificato('movimento');
}
