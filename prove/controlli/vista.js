// Pulsante Vista: con la telecamera scollegata ogni azione segue il mirino, quindi girare la visuale non cambia nulla
const casuale = Math.random;
ZONE.correnti = [];
const prova = (id, mossa, muove, giro) => {
  Math.random = () => .37; // niente dispersione dei colpi: conta solo la direzione
  const p = nuova(id), c = muove ? { my: 1 } : {}, S = [];
  World.grid.fill(-1);
  p.face = 0;
  p.pos.y = 6;
  p.ground = false;
  avanza(.1, c);
  Vista.scollega(true);
  Vista.gira(giro, giro ? .4 : 0);
  avanza(.2, c);
  premi('p' + mossa[0].toUpperCase() + mossa.slice(1), { ...c, [mossa]: true });
  for (let i = 0; i < 8; i++) {
    avanza(.1, { ...c, [mossa]: i < 4 });
    S.push(p.face, ...p.pos.toArray(), ...p.vel.toArray(), ...Cam.dir.toArray(), ...G.shots.flatMap(s => s.vel.toArray()));
  }
  Vista.scollega(false);
  return S;
};
for (const id of Object.keys(CHARS)) {
  for (const mossa of TASTI) for (const muove of [0, 1]) {
    const a = prova(id, mossa, muove, 0), b = prova(id, mossa, muove, -2.2);
    ok(a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < .01), `${id}, ${mossa}: segue il mirino e non la visuale`);
  }
  verificato(id);
}
// tenendo una mossa il personaggio non insegue il proprio mirino
for (const id of Object.keys(CHARS)) for (const mossa of TASTI.filter(t => t !== 'jump' && t !== 'dash')) {
  const p = nuova(id);
  World.grid.fill(-1);
  p.face = 0;
  Cam.pitch = -.8;
  avanza(.05);
  Vista.scollega(true);
  premi('p' + mossa[0].toUpperCase() + mossa.slice(1), { [mossa]: true });
  avanza(1.5, { [mossa]: true });
  ok(Math.abs(angDiff(0, p.face)) < .03, `${id}, ${mossa}: resta girato dov'era (${p.face.toFixed(2)})`);
  Vista.scollega(false);
}
verificato('nessuna deriva');
Math.random = casuale;
{
  // minimappa: in alto ciò che la telecamera ha davanti; la freccia segue il personaggio, qualunque sia la vista
  const p = nuova('reg'), giri = [], tela = CanvasRenderingContext2D.prototype, { rotate } = tela;
  tela.rotate = function (a) { giri.push(a); rotate.call(this, a); };
  const angoli = () => { giri.length = 0; ZONE.mappa(); return [giri[0], giri[0] + giri[1]]; };
  p.face = .5;
  Cam.yaw = 1.2;
  let [mappa, freccia] = angoli();
  ok(Math.abs(mappa - 1.2) < 1e-6 && Math.abs(freccia - .7) < 1e-6, 'mappa con la vista, freccia col personaggio');
  Vista.scollega(true);
  const prima = Vista.direzione;
  Vista.gira(-1, 0);
  [mappa, freccia] = angoli();
  ok(Math.abs(mappa - prima - 1) < 1e-6 && Math.abs(mappa - freccia - .5) < 1e-6, 'anche con la vista scollegata');
  tela.rotate = rotate;
  Vista.scollega(false);
  verificato('minimappa');
}
{
  // il braccio di Reg appeso mira dove guarda lui, da qualunque parte stia la telecamera
  const mira = giro => {
    const p = nuova('reg');
    p.face = 0;
    Vista.scollega(true);
    Vista.gira(giro, 0);
    avanza(.1);
    p.mode = 'hang';
    p.appeso = p.appeso || {};
    p.tiro = p.tiro || 'R';
    let verso;
    const arto = IK.arto;
    IK.arto = (a, e, palmo, meta) => { verso = meta.clone(); };
    p.mira = 1;
    p.puntaBraccio(1 / 60);
    IK.arto = arto;
    p.mode = 'norm';
    Vista.scollega(false);
    return verso;
  };
  ok(mira(0).distanceTo(mira(-2.2)) < .15, 'il braccio di Reg segue il mirino');
  verificato('braccio di Reg');
}
