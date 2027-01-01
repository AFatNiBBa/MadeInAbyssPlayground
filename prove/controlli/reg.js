// ---- telecamera libera ----
{
  const p = nuova('reg');
  p.face = 0;
  const dir = Cam.dir.clone(), { yaw } = Cam;
  Input.premi(Input.tasti.orbita);
  const camera = G.camera.position.clone(), mirino = Vista.mirino.clone();
  Vista.gira(1.5, .1);
  avanza(.5);
  ok(G.camera.position.distanceTo(camera) > 1, 'la telecamera gira attorno a Reg');
  ok(Vista.mirino.equals(mirino) && Cam.dir.angleTo(mirino.sub(p.center())) < .02, 'la mira resta sul punto lasciato, non segue la telecamera');
  ok(Vista.origineMira(p).distanceTo(p.center()) < 1e-6, 'il colpo parte dal personaggio');
  Input.premi(Input.tasti.orbita);
  ok(!Vista.orbita && Cam.yaw !== yaw, 'ricollegando, la mira prende la direzione della telecamera');
  verificato('orbita, mira e ricollegamento');
}

// ---- forma del cavo ----
{
  const cavo = new CavoReg(), N = 17;
  cavo.sag = .9;
  for (const b of [V(1, 2, -3), V(0, 15, 0), V(0, -4, 0), V(.002, 0, 0)]) {
    cavo.draw(V(), b, .024);
    const { position, normal } = cavo.geo.attributes;
    for (const i of [0, cavo.n]) {
      const centro = V();
      for (let j = 0; j < cavo.sides; j++) centro.addScaledVector(V().fromBufferAttribute(position, i * N + j), 1 / cavo.sides);
      ok(centro.distanceTo(i ? b : V()) < 1e-5, 'il cavo comincia e finisce dove deve');
    }
    for (let i = 0; i < normal.count; i++) circa(V().fromBufferAttribute(normal, i).length(), 1, 1e-5, 'normali del cavo');
  }
  cavo.free();
  const p = nuova('reg');
  for (const z of [6, 12, 20]) {
    const e = bersaglio(p, z), dir = V(), giro = avvolgi({ e, giro: 1 }, V(), .62, 96, dir);
    ok(giro.length === 97 && giro.every(v => Number.isFinite(v.length())), 'il cavo si avvolge attorno al nemico');
    e.remove();
  }
  verificato('traiettorie del cavo');
}

// ---- Inceneritore ----
{
  const p = nuova('reg');
  premi('pF', { f: true });
  avanza(CARICA + .1, { f: true });
  const F = p.sparo;
  ok(F?.partito && !F.sfera && F.tenuto, 'il raggio parte dopo la carica');
  avanza(3, { f: true });
  ok(p.sparo === F && p.beamA.visible, 'tenendo F il raggio continua');
  const { r1: esterno } = p.beamA.material.uniforms, { r1: interno } = p.beamB.material.uniforms;
  circa(interno.value / esterno.value, .32, 1e-6, 'nucleo e alone');
  ok(F.nuvole.length > 0 && F.nuvole.length < 24, 'nuvolette attorno al raggio');
  const e = bersaglio(p, 9), danni = [];
  const deal = p.deal;
  p.deal = (n, ...a) => { danni.push(n); return deal.call(p, n, ...a); };
  F.d.copy(e.center().sub(F.o).normalize());
  avanza(1, { f: true });
  ok(danni.filter(n => n === e).length === 1, 'chi entra nel raggio più tardi viene colpito, una volta sola');
  avanza(.3);
  ok(!p.sparo && !p.beamA.visible && !p.beamB.visible, 'al rilascio il raggio si spegne');

  const q = nuova('reg', { ricarica: false });
  q.en = 100;
  premi('pF');
  avanza(CARICA + .03);
  const da = q.pos.clone(), bocca = q.beamA.position.distanceTo(q.hand('R'));
  ok(bocca < .5, 'il raggio esce dal palmo');
  for (let i = 0; i < 12; i++) {
    avanza(1 / 60);
    for (const b of [q.beamA, q.beamB]) circa(b.position.distanceTo(q.hand('R')), bocca, .01, 'durante il rinculo il raggio resta sul palmo');
  }
  ok(q.pos.z < da.z - .3, 'il colpo normale ha il rinculo');
  avanza(1.2);
  ok(!q.sparo && !q.beamA.visible, 'il colpo normale finisce da solo');
  verificato('raggio tenuto, bersaglio tardivo, rilascio, rinculo e colpo normale');
}

// ---- sovraccarico ----
{
  const p = nuova('reg'), da = p.pos.clone();
  premi('pR');
  ok(p.sovraccarico, 'R attiva');
  let disteso = 0, n = 0;
  premuti = {};
  avanza(1 / 60, { my: 1 });
  ok(p.slancio && p.vel.y > 0 && p.vel.z > 0, 'camminare diventa un balzo');
  while (!p.ground && n++ < 90) { avanza(1 / 60); disteso = Math.max(disteso, p.disteso); }
  const lungo = p.pos.z - da.z;
  ok(p.ground && lungo > 15 && lungo < 20, `balzo di ${lungo.toFixed(1)} metri`);
  ok(disteso === 1 && p.disteso === 0 && p.vel.z === 0, 'corpo disteso in volo, raccolto a terra');
  avanza(.5);
  const stretta = p.spirale('L', V(), 96).at(-1).distanceTo(p.center());
  avanza(.6, { light: true });
  const larga = p.spirale('L', V(), 96).at(-1).distanceTo(p.center());
  ok(larga > stretta + 2, `le spirali si allargano con l'attacco leggero (${stretta.toFixed(1)} → ${larga.toFixed(1)})`);
  for (const s of ['L', 'R']) ok(p.spirale(s, V(0, 1, 0), 96).every(v => Number.isFinite(v.length())), 'spirale ' + s);
  premi('pR');
  ok(!p.sovraccarico, 'R disattiva');

  // aggancio alla parete e slancio nel vuoto
  const q = nuova('reg');
  premi('pR');
  const piena = p => [1, 3, 5, 7].every(y => World.solid(p.x, y, p.z));
  const muro = World.blocks.filter(b => b.on && b.p.y > 3 && b.p.y < 7 && piena(b.p))
    .map(b => World.ray(q.center(), b.p.clone().setY(q.center().y).sub(q.center()).normalize(), 40))
    .filter(h => h && Math.abs(h.normal.y) < .4 && h.dist > 10 && piena(h.point.clone().addScaledVector(h.normal, -.5))).sort((a, b) => a.dist - b.dist)[0];
  ok(muro, 'c\'è una parete a tiro');
  mira(muro.point);
  premi('pJump', { jump: true });
  ok(q.slancio?.aggancio, 'Spazio slancia verso la parete');
  for (let i = 0; i < 120 && q.mode !== 'hang'; i++) avanza(1 / 60);
  ok(q.mode === 'hang' && q.sovraccarico, 'Reg si aggancia alla parete');
  avanza(.3);
  ok(q.mode === 'hang', 'e ci resta');
  verificato(`sovraccarico: balzo di ${lungo.toFixed(1)} m, spirali, aggancio alla parete, spegnimento`);
}

// ---- cavi ----
const lega = (p, e) => {
  mira(e.center());
  premi('pE');
  for (let i = 0; i < 90 && !p.hook?.legato; i++) avanza(1 / 60);
  ok(p.hook?.legato && p.hook.e === e, 'E lega il nemico');
  return p.hook;
};
for (const leggero of [true, false]) {
  const nome = leggero ? 'leggero' : 'pesante', p = nuova('reg'), e = bersaglio(p, 10, { leggero });
  avanza(.3);
  const h = lega(p, e);
  if (leggero) {
    premi('pQ');
    ok(h.len === h.min, 'Q accorcia');
    avanza(1);
    circa(e.pos.distanceTo(p.pos), h.min, .5, 'il nemico leggero arriva vicino');
    Input.k[Input.tasti.estendi] = true;
    avanza(.4);
    Input.k[Input.tasti.estendi] = false;
    ok(h.len > h.min + 2, 'X allunga');
    Input.k[Input.tasti.ritrai] = true;
    avanza(1);
    Input.k[Input.tasti.ritrai] = false;
    circa(h.len, h.min, 1e-6, 'Z accorcia');
  }
  const { x, z } = e.pos, da = p.pos.clone();
  h.len = leggero ? h.min : 7;
  if (leggero) avanza(1, { my: -1 }); else avanza(.6);
  if (leggero) ok(Math.hypot(e.pos.x - x, e.pos.z - z) > 2, 'camminando Reg trascina il nemico leggero');
  else ok(Math.hypot(e.pos.x - x, e.pos.z - z) < .1 && p.pos.distanceTo(da) > 1, 'il nemico pesante non si muove: è Reg ad avvicinarsi');
  premi('pJump', { jump: true });
  avanza(.3);
  ok(p.hook === h && h.legato, 'saltando la presa resta, nemico ' + nome);
  avanza(1);
  premi('pDash');
  avanza(.3);
  ok(p.hook === h && h.legato, 'scattando la presa resta, nemico ' + nome);
  premi('pE');
  ok(!p.hook || p.hook.st === 'back', 'E scioglie, nemico ' + nome);
}
{
  const p = nuova('reg'), e = bersaglio(p, 12);
  avanza(.3);
  mira(e.center());
  premi('pV');
  avanza(.3);
  Cam.pitch = .4; // il lancio segue la mira: verso l'alto, non a terra
  for (let i = 0; i < 180 && !(e.thrown > 0); i++) avanza(1 / 60);
  ok(e.thrown > 0 && e.vel.length() > 20, 'V afferra da lontano e lancia');
}
verificato('E, Q, Z, X, V, salto e scatto su nemici leggeri e pesanti');

// ---- in groppa ----
{
  const p = nuova('reg'), e = bersaglio(p, 10, { leggero: false });
  avanza(.3);
  lega(p, e);
  premi('pC');
  for (let i = 0; i < 90 && p.mode !== 'ride'; i++) avanza(1 / 60);
  ok(p.mode === 'ride' && p.rideE === e && p.presaSella, 'C porta in groppa, il cavo resta avvolto');
  let colpi = 0;
  const deal = p.deal;
  p.deal = (...a) => { colpi++; return deal.apply(p, a); };
  avanza(1.5, { light: true });
  ok(colpi >= 3, 'pugni dalla groppa');
  premi('pJump');
  avanza(.1);
  ok(p.mode !== 'ride' && !p.presaSella, 'Spazio salta via');
  verificato('groppa e pugni');
}

// ---- masso tra le mani ----
{
  const p = nuova('reg'), b = World.blocks.filter(b => b.on && b.p.y > 1 && b.p.y < 6)
    .map(b => ({ b, h: World.ray(p.center(), b.p.clone().sub(p.center()).normalize(), 40) })).filter(({ h }) => h).sort((a, b) => a.h.dist - b.h.dist)[0];
  mira(b.h.point);
  premi('pQ');
  for (let i = 0; i < 90 && !p.held; i++) avanza(1 / 60);
  ok(p.held, 'Q stacca un blocco');
  avanza(1);
  const centro = p.held.mesh.position;
  for (const s of ['L', 'R']) ok(p.hand(s).distanceTo(centro) < 1.6, `la mano ${s} regge il masso`);
  premi('pV');
  avanza(.1);
  ok(!p.held && G.shots.length, 'V lo lancia');
  verificato('masso retto con due mani e lanciato');
}

// ---- nemico appeso alla parete ----
for (const hz of [30, 60, 120]) {
  const p = nuova('reg'), e = bersaglio(p, 3), alto = p.center().clone();
  Object.assign(p, { center: () => alto, hook: { min: 1.8, len: 7, e, legato: true, st: 'stuck', pos: V() } });
  alto.y = 15;
  e.pos.set(alto.x, 0, alto.z);
  const attesa = len => {
    p.hook.len = len;
    for (let i = 0; i < 2 * hz; i++) { e.vel.y -= 30 / hz; e.pos.addScaledVector(e.vel, 1 / hz); p.sospendi(e, 1 / hz); }
    circa(alto.y - e.center().y, len, .01, `distanza dal nemico appeso a ${hz} Hz`);
  };
  attesa(7); attesa(1.8); attesa(10);
}
verificato('sollevamento, sospensione e discesa a 30, 60 e 120 Hz');
