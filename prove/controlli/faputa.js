// Faputa: si abbassa prima di camminare, a qualsiasi frequenza; salti e balzi restano immediati
for (const hz of [30, 60, 144]) {
  const p = nuova('faputa'), da = p.pos.clone();
  let n = 0;
  while (p.accuccia({ mx: 0, my: 1 }).my === 0) {
    avanza(1 / hz, { my: 1 }, hz);
    ok(++n < hz, `parte entro un secondo a ${hz} Hz`);
  }
  circa(n / hz, .115, .036, `attesa prima del passo a ${hz} Hz`);
  ok(p.pos.distanceTo(da) < .1, `resta ferma mentre si abbassa a ${hz} Hz`);
  avanza(1, { my: 1 }, hz);
  ok(p.pos.distanceTo(da) > 5, `poi cammina a ${hz} Hz`);
  avanza(1.2, {}, hz);
  ok(p.striscio.q < .1, `da ferma si rialza a ${hz} Hz`);
  avanza(.6, { c: true }, hz);
  ok(p.striscio.q > .9, `C la tiene bassa a ${hz} Hz`);
}
{
  const p = nuova('faputa'), va = { mx: 0, my: 1 };
  p.striscio.q = 0;
  ok(p.accuccia(va).my === 0, 'il primo passo aspetta');
  p.striscio.q = .9;
  ok(p.accuccia({ mx: 0, my: 0 }).my === 1 && p.accuccia({ mx: 0, my: 0 }).my === 0, 'un tocco breve produce un solo passo');
  p.striscio.q = 0;
  for (const k of ['pJump', 'pDash', 'pQ']) ok(p.accuccia({ ...va, [k]: true }).my === 1, k + ' non aspetta');
}
verificato('partenza, arresto, C, tocco breve, salto, scatto e balzo a 30, 60 e 144 Hz');

// Passo a sei zampe: fasi continue e sempre almeno due zampe a terra
for (const corsa of [0, .5, 1]) {
  const fasi = [[.04, 0], [.62, 1], [.21, 2], [.54, 0], [.12, 1], [.71, 2]];
  let minimo = 6;
  for (let i = 0; i < 1000; i++) {
    const passi = fasi.map(([fase, tipo]) => passoFaputa(i / 1000, fase, tipo, corsa));
    ok(passi.every(s => s.lift >= 0 && s.lift <= 1 && Math.abs(s.reach) < .25), 'alzata e allungo delle zampe');
    minimo = Math.min(minimo, passi.filter(s => !s.lift).length);
  }
  ok(minimo >= 2, `zampe a terra (${minimo}) con corsa ${corsa}`);
}
for (const lato of ['L', 'R']) {
  const [x, y, z, w] = POSA_FAPUTA.eyes['eye.' + lato], laterale = 2 * (x * y - z * w);
  circa(Math.abs(laterale), .347, .005, 'apertura degli occhi');
  ok(lato === 'L' ? laterale > 0 : laterale < 0, 'occhi simmetrici');
}
verificato('andatura a sei zampe e sguardo');
