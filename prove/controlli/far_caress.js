// Far Caress: la rete si apre, resta aperta, si stringe alla seconda pressione e trattiene per il tempo giusto
for (const hz of [30, 60, 120]) for (const boss of [true, false]) {
  const nome = `a ${hz} Hz${boss ? ', boss' : ''}`, p = nuova('bondrewd'), e = bersaglio(p, 10, { boss });
  avanza(.3, {}, hz);
  mira(e.center());
  premi('pE', {}, hz);
  const rete = p.rete;
  ok(rete?.fase === 'ugello' && rete.bersaglio === e, 'E prende di mira il nemico ' + nome);
  avanza(6, {}, hz);
  ok(rete.fase === 'aperta' && p.rete === rete, 'la rete resta aperta finché non si preme di nuovo ' + nome);
  ok(e.vincolo === rete && rete.durata === undefined, 'il tempo non parte prima del distacco ' + nome);
  premi('pE', {}, hz);
  avanza(.15, {}, hz);
  ok(rete.fase === 'stretta', 'seconda pressione: la rete si stringe ' + nome);
  for (let i = 0; i < hz && p.rete; i++) step(1 / hz);
  ok(!p.rete && rete.fase === 'staccata' && p.rig.farCaress.staccate.length === 1, 'la rete si stacca ' + nome);
  const durata = boss ? 1.5 : 4.5;
  avanza(durata - .25, {}, hz);
  ok(e.vincolo === rete, 'il nemico è ancora fermo ' + nome);
  avanza(.4, {}, hz);
  ok(!e.vincolo && !p.rig.farCaress.staccate.length, `il nemico è libero dopo ${durata} secondi ` + nome);
}
verificato('apertura, attesa, stretta, distacco e durata su nemici e boss a 30, 60 e 120 Hz');

const p = nuova('bondrewd');
const ossa = Corpo3D.ossa(p.rig.model);
for (const nome of ['shoulder 2', 'elbow', 'wrist', 'finger 3a']) ok(ossa.has('arm right ' + nome), 'osso ' + nome);
const e = bersaglio(p, 10);
mira(e.center());
premi('pE');
avanza(1);
e.remove();
e.dead = true;
avanza(.2);
ok(!p.rete, 'se il bersaglio sparisce la rete si chiude');
verificato('ossa del braccio destro e bersaglio perso');
