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
  Vista.mirino.set(6, 3, 42); // sempre lo stesso punto, anche se la telecamera si stava ancora assestando
  Vista.gira(giro, giro ? .4 : 0);
  avanza(.2, c);
  premi('p' + mossa[0].toUpperCase() + mossa.slice(1), { ...c, [mossa]: true });
  for (let i = 0; i < 8; i++) {
    avanza(.1, { ...c, [mossa]: i < 4 });
    S.push(p.face, ...p.pos.toArray(), ...p.vel.toArray(), ...Cam.dir.toArray(), ...G.shots.flatMap(s => s.vel.clone().normalize().toArray()));
  }
  Vista.scollega(false);
  return S;
};
for (const id of Object.keys(CHARS)) {
  for (const mossa of TASTI) for (const muove of [0, 1]) {
    const a = prova(id, mossa, muove, 0), b = prova(id, mossa, muove, -2.2);
    ok(a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < .02), `${id}, ${mossa}: segue il mirino e non la visuale`);
  }
  verificato(id);
}
// tenendo una mossa il personaggio si gira verso il mirino e ci resta, senza continuare a ruotare
for (const id of Object.keys(CHARS)) for (const mossa of TASTI.filter(t => t !== 'jump' && t !== 'dash')) {
  const p = nuova(id);
  World.grid.fill(-1);
  p.face = 0;
  Cam.pitch = -.3;
  avanza(.3);
  Vista.scollega(true);
  premi('p' + mossa[0].toUpperCase() + mossa.slice(1), { [mossa]: true });
  avanza(.8, { [mossa]: true });
  const face = p.face;
  avanza(.8, { [mossa]: true });
  ok(Math.abs(angDiff(face, p.face)) < .08, `${id}, ${mossa}: non gira su sé stesso (${angDiff(face, p.face).toFixed(2)})`);
  Vista.scollega(false);
}
verificato('nessuna deriva');
{
  // il mirino resta dove è stato lasciato
  const p = nuova('bondrewd');
  World.grid.fill(-1);
  p.face = 0;
  Cam.yaw = 1.5;
  Cam.pitch = -.15;
  avanza(1);
  const prima = p.aim(46).point.clone(), giusto = () => p.aim(46).point.distanceTo(prima);
  Vista.scollega(true);
  avanza(.1);
  ok(giusto() < .3, `scollegando la vista il mirino non si sposta (${giusto().toFixed(2)})`);
  ok(Math.hypot(Vista.schermo.x - innerWidth / 2, Vista.schermo.y - innerHeight / 2) < 12, 'e resta al centro dello schermo');
  ok(Math.abs(p.face) < .01, 'il personaggio non si gira da solo');
  Vista.gira(2, .2);
  avanza(1, { my: 1 });
  avanza(.3);
  ok(giusto() < .3, `né girando la vista e camminando (${giusto().toFixed(2)})`);
  const verso = Math.atan2(prima.x - p.pos.x, prima.z - p.pos.z);
  ok(Math.abs(angDiff(p.face, verso)) > .02, 'camminando guarda dove va');
  premi('pLight', { light: true });
  avanza(.12, { light: true }); // il pugno arriva dopo .07
  ok(Math.abs(angDiff(p.face, Math.atan2(prima.x - p.pos.x, prima.z - p.pos.z))) < .1, 'agendo si gira verso il mirino');
  // trascinato, sta sotto il dito
  avanza(1);
  for (const [x, y] of [[.3, .8], [.6, .7], [.5, .2]]) {
    Vista.trascina(innerWidth * x, innerHeight * y);
    avanza(1 / 60);
    ok(Math.hypot(Vista.schermo.x - innerWidth * x, Vista.schermo.y - innerHeight * y) < 8, 'il mirino segue il dito');
  }
  // Mira: un tocco aggancia e la vista resta libera, tenuto premuto sposta il mirino
  const e = bersaglio(p, 9);
  e.born = 1;
  Vista.trascina(...(v => [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight])(e.center().project(G.camera)));
  Input.I.lock = false;
  Input.agisci('lock');
  avanza(1 / 30);
  ok(Vista.orbita && Cam.target === e, 'Mira aggancia senza ricollegare la vista');
  e.pos.x += 5;
  avanza(1 / 30);
  ok(p.aim(46).e === e && Vista.mirino.distanceTo(e.center()) < .5, 'il mirino segue il nemico agganciato');
  Input.I.lock = true;
  Input.agisci('lock');
  const { x } = Vista.schermo, vista = Vista.direzione;
  Vista.gira(.12, 0);
  ok(Vista.schermo.x > x + 20 && Vista.direzione === vista && !Cam.target, 'tenendo Mira si sposta il mirino e non la vista');
  Input.I.lock = false;
  avanza(1 / 30);
  ok(!Cam.target && !Vista.tenuta, 'e rilasciandolo non aggancia');
  Vista.scollega(false);
  ok(!$('cross').style.left && !Vista.puntini.visible, 'ricollegando torna tutto come prima');
  verificato('mirino fermo, trascinato, agganciato');
}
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
