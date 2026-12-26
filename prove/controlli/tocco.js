// Schermo tattile: levetta, corsa, vista, pulsanti, più dita insieme, mappa e pausa
const dito = (tipo, id, x, y, su = document.elementFromPoint(x, y) || document.body) =>
  su.dispatchEvent(new PointerEvent('pointer' + tipo, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true }));
const tasto = a => {
  const r = document.querySelector(`#skills [data-tocco="${a}"]`).getBoundingClientRect();
  return [r.left + r.width / 2, r.top + r.height / 2];
};
Input.read = leggiVero; // questa prova passa dai comandi veri
Tocco.usa(true);

for (const id of Object.keys(CHARS)) {
  const p = nuova(id, { manichini: true });
  const caselle = [...document.querySelectorAll('#skills>*')].map(e => ({ a: e.dataset.tocco, r: e.getBoundingClientRect() }));
  for (const m of p.def.moves) ok(caselle.some(c => c.a === m[2]), `pulsante ${m[1]} per ${id}`);
  for (const { a, r } of caselle) {
    ok(r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, `${a} dentro lo schermo (${id})`);
    ok(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('[data-tocco]')?.dataset.tocco === a, `${a} raggiungibile (${id})`);
    for (const c of caselle) if (c.a !== a) ok(Math.hypot(r.left + r.width / 2 - c.r.left - c.r.width / 2, r.top + r.height / 2 - c.r.top - c.r.height / 2) > 40, `${a} e ${c.a} separati (${id})`);
  }
}
verificato('pulsanti di tutti i personaggi dentro lo schermo, separati e raggiungibili');

{
  const p = nuova('bondrewd'), da = p.pos.clone();
  dito('down', 1, 150, 400);
  dito('move', 1, 150, 360);
  avanza(1);
  const passo = p.pos.distanceTo(da);
  ok(p.pos.z - da.z > 2 && !Input.I.dash, 'levetta in avanti: cammina');
  dito('move', 1, 150, 300);
  const qui = p.pos.clone();
  avanza(1);
  ok(Input.I.dash && p.pos.distanceTo(qui) >= passo, 'oltre il bordo corre');
  const { yaw } = Cam;
  dito('down', 2, 800, 200);
  dito('move', 2, 900, 200);
  avanza(.1);
  ok(Math.abs(Cam.yaw - yaw) > .3 && Input.I.my > .9, 'il secondo dito gira la vista mentre si cammina');
  dito('up', 2, 900, 200);
  dito('up', 1, 150, 300);
  avanza(.1);
  ok(!Input.I.my && !Input.I.dash && !Tocco.dita.size, 'al rilascio si ferma');
  dito('down', 3, 700, 200); dito('down', 4, 800, 200);
  dito('move', 4, 750, 200);
  ok(Vista.zoom.play.meta > 1.5, 'pizzicando la vista si allontana');
  dito('up', 3, 700, 200); dito('up', 4, 750, 200);
}
{
  const p = nuova('reg');
  dito('down', 1, ...tasto('jump'));
  avanza(.1);
  ok(!p.ground && Input.I.jump, 'pulsante del salto');
  dito('up', 1, ...tasto('jump'));
  avanza(1.2);
  const { yaw } = Cam, [x, y] = tasto('f');
  dito('down', 1, x, y);
  avanza(CARICA + .2);
  dito('move', 1, x - 60, y);
  avanza(.5);
  ok(p.sparo?.partito && Cam.yaw !== yaw, 'tenendo il pulsante il raggio continua e si può mirare');
  dito('up', 1, x - 60, y);
  avanza(.4);
  ok(!p.sparo, 'al rilascio il raggio si spegne');
  dito('down', 1, ...tasto('estendi'));
  ok(Input.tiene('estendi') && !Input.tiene('ritrai'), 'pulsanti del cavo');
  dito('up', 1, ...tasto('estendi'));
  dito('down', 1, ...tasto('pausa'));
  ok(G.state === 'pause' && !Tocco.dita.size, 'pausa');
  Game.resume();
  ok(G.state === 'play' && !document.pointerLockElement, 'si riprende senza catturare il mouse');
  ok(Input.testo('{jump}') === 'Salta' && Input.testo('{f}') === 'Inceneritore', 'i testi nominano i pulsanti');
  dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'mouse' }));
  ok(!Tocco.attivo && Input.nome('jump') === 'Spazio', 'col mouse tornano i comandi da tastiera');
}
verificato('levetta, corsa, vista, zoom a due dita, mosse tenute, cavo, pausa e ritorno al mouse');
