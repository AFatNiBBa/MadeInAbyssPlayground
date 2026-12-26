// Strumenti comuni ai controlli: il tempo avanza solo con avanza(), i comandi arrivano da qui.
G.manual = true;
await new Promise(r => setTimeout(r, 200)); // lascia finire il fotogramma in corso
Input.grab = () => {};

const ESITI = [];
const ok = (vero, testo) => { if (!vero) throw new Error('non verificato: ' + testo); };
const circa = (a, b, toll, testo) => ok(Math.abs(a - b) <= toll, `${testo} (${(+a).toFixed(4)} invece di ${b} ± ${toll})`);
const verificato = testo => ESITI.push(testo);

const TASTI = ['jump', 'dash', 'light', 'heavy', 'e', 'c', 'q', 'v', 'r', 'f'];
let tenuti = {}, premuti = {};
const leggiVero = Input.read;
Input.read = () => {
  const I = Input.I;
  I.mx = I.my = 0;
  for (const k of TASTI) { I[k] = false; I['p' + k[0].toUpperCase() + k.slice(1)] = false; }
  Object.assign(I, tenuti, premuti);
  premuti = {};
  return I;
};
const avanza = (secondi, tieni = {}, hz = 60) => { tenuti = tieni; for (let i = 0; i < Math.round(secondi * hz); i++) step(1 / hz); };
const premi = (azione, tieni = {}, hz = 60) => { premuti = { [azione]: true }; tenuti = tieni; step(1 / hz); };

const spunta = (id, on) => { $(id).checked = on; $(id).onchange(); };
// Partita nuova senza nemici. ricarica = ricarica istantanea
const nuova = (id, { manichini = false, ricarica = true } = {}) => {
  spunta('senzaNemici', true);
  spunta('senzaRicarica', ricarica);
  Game.sel = id;
  Game.start();
  Allenamento.manichini = manichini;
  Cam.yaw = Cam.pitch = 0;
  avanza(.5);
  if (!manichini) for (const e of [...G.enemies]) e.remove();
  return G.player;
};
// Nemico finto che non agisce: davanti a chi gioca, a z metri
const bersaglio = (p, z, { leggero = true, boss = false } = {}) => {
  const e = new BoaAllenamento(p.pos.clone().add(V(0, 0, z)));
  e.light = leggero;
  e.boss = boss;
  G.enemies.push(e);
  return e;
};
// Punta la telecamera; girando si sposta anche lei, quindi si corregge più volte
const mira = punto => {
  for (let i = 0; i < 12; i++) {
    Cam.update(.1, .1);
    const d = punto.clone().sub(G.camera.position);
    Cam.yaw = Math.atan2(d.x, d.z);
    Cam.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
  }
  Cam.update(.1, .1);
};
