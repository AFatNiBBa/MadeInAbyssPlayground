// Corpse Weeper: volo, artigli, lingua, richiamo, presa in picchiata; il nemico afferra, artiglia e caccia in coppia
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
  const preda = bersaglio(p, 2.4);
  preda.born = 1;
  Cam.target = preda;
  let vita = preda.hp;
  for (let i = 0; i < 3; i++) { premi('pLight'); avanza(.4); }
  ok(vita - preda.hp > 25 && p.combo >= 2, 'artigli in serie');
  preda.hp = preda.maxhp = 400;
  preda.pos.set(0, .01, p.pos.z + 6);
  preda.vel.set(0, 0, 0);
  preda.bleedT = 0;
  vita = preda.hp;
  premi('pHeavy');
  avanza(.7);
  ok(preda.hp === vita, 'la lingua non arriva a sei metri');
  p.en = 100;
  premi('pE');
  avanza(.3);
  ok(preda.esca && preda.stT <= 0 && !(preda.bloccoT > 0), 'il richiamo attira senza altri effetti');
  avanza(1);
  preda.esca = null;
  // picchiata, presa, lingua, caduta
  p.pos.set(0, 14, 0);
  p.vel.set(0, 0, 0);
  p.ground = false;
  preda.pos.set(0, .01, 8);
  p.cd.q = 0;
  p.en = 100;
  p.hp = p.maxhp - 50;
  avanza(1 / 60);
  premi('pQ');
  ok(p.picchiata, 'picchiata');
  avanza(1, { jump: true });
  ok(p.preda === preda && preda.vincolo === p, 'la picchiata afferra');
  avanza(1, { jump: true });
  ok(preda.pos.y > 2 && Math.hypot(preda.pos.x - p.pos.x, preda.pos.z - p.pos.z) < .5, 'la preda viene sollevata');
  vita = preda.hp;
  const mia = p.hp;
  premi('pLight', { jump: true });
  avanza(.6, { jump: true });
  ok(preda.hp < vita && p.hp > mia, 'la lingua nutre');
  vita = preda.hp;
  preda.bleedT = 0;
  premi('pQ');
  ok(!p.preda && !preda.vincolo && preda.thrown > 0, 'la lascia cadere');
  avanza(1.6);
  ok(preda.hp < vita - 20 && preda.pos.y < 1, 'cadendo si fa male');
  Cam.target = null;
  verificato('artigli, lingua, richiamo, presa');
}
{
  // la lingua va al mirino con la testa; il corpo gira solo di quanto il collo non basta
  for (const cammina of [0, 1]) for (const gradi of [0, 45, -65, 90, -135, 180]) {
    const p = nuova('weeper', { ricarica: false }), a = gradi / 57.3, c = cammina ? { my: 1 } : {};
    World.grid.fill(-1);
    p.face = Cam.yaw = 0;
    avanza(.5, c);
    const o = V(Math.sin(a) * 2, 0, Math.cos(a) * 2);
    p.aim = () => ({ type: 'ground', point: p.pos.clone().add(o) });
    premi('pHeavy', c);
    let giro = 0, scatto = 0, volto = p.volto, storta = 9;
    while (p.atk?.name === 'affondo') {
      const t = p.atk.t;
      avanza(1 / 60, c);
      giro = Math.max(giro, Math.abs(p.volto));
      scatto = Math.max(scatto, Math.abs(p.volto - volto) * 60);
      volto = p.volto;
      if (t > .27 && t < .35) { const b = p.rig.punto('Tongue_C_1'), d = p.pos.clone().add(o).sub(b); storta = Math.min(storta, p.rig.punto('Tongue_C_8').sub(b).angleTo(d)); }
    }
    const serve = Math.max(0, Math.abs(a) - 1.2);
    ok(Math.abs(giro - serve) < .12 && scatto < 10.5, `mirino a ${gradi}°: il corpo gira ${giro.toFixed(2)}, serviva ${serve.toFixed(2)}`);
    ok(storta < .12, `mirino a ${gradi}°: la lingua ci va (${storta.toFixed(2)})`);
  }
  // un punto ai propri piedi non fa girare il corpo
  const p = nuova('weeper', { ricarica: false });
  p.face = 0;
  p.aim = () => ({ type: 'ground', point: p.pos.clone().add(V(0, 0, -.2)) });
  premi('pHeavy');
  avanza(.4);
  ok(Math.abs(p.face) < .05, 'ai propri piedi china solo la testa');
  // gli artigli invece girano tutto il corpo verso il mirino
  for (const gradi of [90, 180]) {
    const p = nuova('weeper', { ricarica: false }), a = gradi / 57.3;
    p.face = 0;
    p.aim = () => ({ type: 'ground', point: p.pos.clone().add(V(Math.sin(a) * 3, 0, Math.cos(a) * 3)) });
    premi('pLight');
    avanza(.3);
    ok(Math.abs(angDiff(p.volto, a)) < .1, `artigli verso il mirino a ${gradi}°`);
  }
  verificato('la testa segue il mirino, il corpo quanto basta');
}
{
  const p = nuova('reg');
  World.grid.fill(-1);
  p.maxhp = p.hp = 1e5;
  const e = new KIND.weeper(V(10, 0, 10), 1), stati = new Set();
  G.enemies.push(e);
  let alto = 0, rallentato = 0;
  for (let i = 0; i < 60 * 60; i++) { avanza(1 / 60); stati.add(e.st); rallentato = Math.max(rallentato, p.slowed); if (p.preso) alto = Math.max(alto, p.pos.y); }
  for (const s of ['gira', 'mira', 'picchia', 'solleva', 'richiamo']) ok(stati.has(s), 'stato ' + s);
  ok(p.hp < 1e5 && alto > 4, `afferra chi sta fermo e lo solleva (${alto.toFixed(1)})`);
  ok(!rallentato, 'la voce non rallenta');
  ok(Number.isFinite(e.pos.y) && e.pos.y < 40, 'resta nel mondo');
  // ci si libera con uno scatto o colpendolo
  const prendi = () => { avanza(1); p.pos.set(0, 6, 0); p.dashT = p.cd.dash = p.inv = 0; p.mode = 'norm'; e.stT = 0; e.pos.set(0, 8, 0); e.afferra(p); avanza(.2); ok(p.preso === e, 'preso'); };
  prendi();
  premi('pDash');
  ok(!p.preso, 'lo scatto libera');
  prendi();
  e.hit(5);
  avanza(.05);
  ok(!p.preso, 'colpirlo libera');
  // posato vicino: artigli, poi riparte
  p.pos.set(0, .01, 0);
  avanza(1);
  e.pos.set(0, .01, 2.6);
  e.stT = 0;
  e.graffi = 0;
  e.inizia('terra', .1);
  p.inv = 0;
  const vita = p.hp;
  stati.clear();
  for (let i = 0; i < 60 * 4; i++) { avanza(1 / 60); stati.add(e.st); }
  ok(stati.has('artigli') && stati.has('riparte') && p.hp < vita, 'artiglia e riparte');
  // in coppia: mai due tuffi insieme, e si tengono lontani
  const f = new KIND.weeper(V(-10, 0, 10), 1);
  G.enemies.push(f);
  let insieme = 0, colpi = 0;
  for (let i = 0; i < 60 * 40; i++) {
    avanza(1 / 60);
    const n = [e, f].filter(q => ['mira', 'picchia', 'solleva'].includes(q.st)).length;
    if (n === 2) insieme++;
    if (n) colpi++;
  }
  ok(colpi > 100 && insieme < 60, `in coppia attaccano a turno (${insieme}/${colpi})`);
  e.remove();
  f.remove();
  verificato('nemico: presa, artigli, coppia');
}
{
  // un corpo riusato riparte sempre dalla stessa posa
  const misura = () => {
    const p = nuova('weeper');
    World.grid.fill(-1);
    p.face = 0;
    avanza(.5, { jump: true });
    avanza(4);
    return ['Humerus.L', 'Forearm.L', 'Carpus.L', 'Head', 'Foot.R'].flatMap(n => { const o = p.rig.ossa.get(n); return [o.position.length(), o.scale.length()]; });
  };
  const prima = misura();
  for (let i = 0; i < 6; i++) misura();
  ok(misura().every((v, i) => Math.abs(v - prima[i]) < .02), 'le ossa non si spostano ricaricando');
  verificato('ricaricamenti');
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
  let vicina = 9, storta = 0;
  for (let k = 0; k <= 1; k += dt / .6) { m.muovi(dt, { pos, vel: fermo, yaw: 0, terra: true, affondo: { k, meta } }); { const a = r.punto('Tongue_C_1'); vicina = Math.min(vicina, r.punto('Tongue_C_8').sub(a).multiplyScalar(8 / 7).add(a).distanceTo(meta)); if (k > .42 && k < .6) storta = Math.max(storta, r.punto('Tongue_C_8').sub(a).angleTo(a.clone().sub(r.punto('Head')))); } }
  ok(storta < .06, 'la lingua esce dritta dal muso (' + storta.toFixed(3) + ')');
  ok(vicina < .3, 'la lingua tocca il bersaglio (' + vicina.toFixed(2) + ')');
  m.muovi(dt, { pos, vel: fermo, yaw: 0, terra: true });
  for (const s of 'CLR') ok(r.punto(`Tongue_${s}_8`).distanceTo(r.punto('Head')) < 1.2, 'la lingua rientra: ' + s);
  const t0 = performance.now();
  for (let i = 0; i < 300; i++) m.muovi(dt, { pos, vel: fermo, yaw: 0, terra: false, batte: 1 });
  console.log('movimento: ' + ((performance.now() - t0) / 300).toFixed(2) + ' ms a fotogramma');
  G.scene.remove(r.root);
  r.libera();
  verificato('movimento');
}
