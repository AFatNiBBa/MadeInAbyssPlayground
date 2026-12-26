// La sfera del sovraccarico: crescita, distruzione, mantenimento, collasso e pulizia a frequenze diverse
circa(Sfera.fase(PIENA_SFERA).r, RAGGIO_SFERA, 1e-9, 'raggio della sfera piena');
circa(Sfera.fase(FINE_SFERA).r, 0, 1e-9, 'raggio a collasso finito');
ok(Sfera.fase(0).blu === 0 && Sfera.fase(2.2).blu === 1 && Sfera.fase(2.8).bianco === 1, 'colori della sfera');

for (const hz of [30, 60, 120]) for (const tieni of [true, false]) {
  const nome = `a ${hz} Hz, tasto ${tieni ? 'tenuto' : 'rilasciato'}`, p = nuova('reg', { ricarica: tieni });
  p.en = 100;
  premi('pR', {}, hz);
  ok(p.sovraccarico, 'R attiva il sovraccarico ' + nome);
  const vicino = bersaglio(p, 6), lontano = bersaglio(p, 48), figli = G.scene.children.length;
  premi('pF', { f: true }, hz);
  for (let i = 0; i < hz && !p.sparo?.sfera; i++) avanza(1 / hz, { f: tieni }, hz);
  const sfera = p.sparo.sfera, inizio = p.pos.clone(), { blocchi } = sfera;
  ok(sfera, 'F apre la sfera ' + nome);
  ok(blocchi.length > 50, 'ci sono blocchi da distruggere ' + nome);
  avanza(1, { f: tieni }, hz);
  ok(!G.enemies.includes(vicino) && G.enemies.includes(lontano), 'la sfera prende prima chi è vicino ' + nome);
  ok(World.blocks[blocchi.at(-1)[1]].on, 'i blocchi lontani resistono ancora ' + nome);
  avanza(4, { f: tieni }, hz);
  if (tieni) {
    ok(p.sparo?.sfera === sfera, 'tenendo F la sfera resta aperta ' + nome);
    circa(sfera.tempo, PIENA_SFERA, 1e-9, 'fase in cui si ferma');
    avanza(1.5, {}, hz);
  }
  ok(!p.sparo && !sfera.mesh.parent, 'la sfera finisce e viene tolta ' + nome);
  ok(blocchi.every(([, i]) => !World.blocks[i].on), 'tutto ciò che era nel raggio è distrutto ' + nome);
  ok(G.enemies.includes(lontano), 'fuori dal raggio non succede nulla ' + nome);
  ok(p.pos.distanceTo(inizio) < .5, 'Reg resta al suo posto ' + nome);
  avanza(2, {}, hz);
  ok(Vista.extra < .1, 'la telecamera torna alla sua distanza ' + nome);
  ok(G.scene.children.length <= figli + 40, 'nessun residuo in scena ' + nome);
}
verificato('espansione, impatti, mantenimento, collasso e pulizia a 30, 60 e 120 Hz');
