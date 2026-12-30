// Splitjaw: postura e attacchi, gradini, mosse non disponibili, duello con vita infinita e ricomparsa
ZONE.correnti = [];
{
  World.grid.fill(-1);
  const p = nuova('split'), c = p.catena;
  World.grid.fill(-1);
  avanza(1, { e: true });
  avanza(.4, { my: 1 });
  const aTerra = p.vel.z;
  ok(!c.puoFrustare && !p.disponibile('heavy'), 'niente frustata da terra');
  premi('pDash');
  ok(p.dashT <= 0, 'niente scatto');
  avanza(.8, { jump: true });
  avanza(.5, { my: 1 });
  circa(c.alzata, p.quota, .03, 'quota mantenuta in movimento');
  ok(p.vel.z < aTerra && c.puoFrustare, 'meno appoggio, meno velocità');

  const accanto = bersaglio(p, 4);
  accanto.born = 1;
  premi('pHeavy');
  ok(p.st === 'sweep', 'frustata da alzato');
  avanza(1.2);
  ok(p.colpiti.has(accanto), 'la coda colpisce chi sta davanti');
  accanto.remove();
  premi('pLight');
  avanza(.38);
  ok(p.st === 'feed' && p.vel.z > aTerra, 'morso in affondo');
  avanza(1);

  // la bocca si spalanca, si chiude di scatto facendo danno e torna socchiusa
  const preda = bersaglio(p, 5), { hp } = preda, fasi = [];
  let ferita = null;
  preda.born = 1;
  premi('pLight');
  for (let i = 0; i < 90; i++) {
    avanza(1 / 60);
    fasi.push(c.bocca);
    if (ferita === null && preda.hp < hp) ferita = c.bocca;
  }
  const aperta = fasi.findIndex(b => b > .85), chiusa = fasi.findIndex(b => b < -.9);
  ok(aperta >= 0 && chiusa > aperta && !fasi.slice(chiusa).some(b => b > 0), 'aperta, poi chiusa, senza riaprirsi');
  ok(ferita !== null && ferita < -.5, 'il danno arriva a bocca chiusa');
  circa(fasi.at(-1), -.13, .02, 'torna socchiusa');
  preda.remove();
  verificato('altezza, velocità, frustata, affondo e chiusura del morso');
}

// Un blocco misura due unità. Ogni prova riparte da un corpo nuovo.
for (const [profilo, angolo] of [[[1], 0], [[5], 0], [[5], .55], [[1, 2, 3, 4, 5], 0], [[6], 0]]) {
  World.grid.fill(-1);
  profilo.forEach((h, i) => { for (const x of [-2, 0]) for (let y = 0; y < h; y++) World.grid[World.id(World.c(x), y, World.c(6 + 2 * i))] = 0; });
  G.player.dispose();
  const p = G.player = Player.crea('split'), fine = 10 + 2 * profilo.length, altezza = 2 * Math.max(...profilo);
  Cam.yaw = p.yaw = angolo;
  p.pos.set(-Math.tan(angolo) * 7, .001, 0);
  p.catena.posa(0, true);
  let cima = 0;
  for (let i = 0; i < 210 && p.pos.z < fine; i++) {
    p.update(1 / 30, { mx: 0, my: 1 });
    cima = Math.max(cima, p.pos.y);
  }
  if (altezza <= Catena.PORTATA) {
    circa(cima, altezza, .02, 'raggiunge la cima');
    ok(p.pos.z >= fine, 'oltrepassa il gradino');
  } else ok(p.pos.z < 6 && cima < .02, 'parete irraggiungibile');
}
verificato('gradini bassi, alti, diagonali, scala e limite di portata');

{
  const scelta = $('avversario'), vivi = () => G.enemies.filter(e => !e.dead);
  spunta('senzaNemici', true);
  scelta.value = 'split';
  scelta.onchange();
  ok(!$('senzaNemici').checked && !Allenamento.manichini, 'il duello esclude i manichini');
  Game.sel = 'reg';
  Game.start();
  avanza(1);
  const [rivale] = vivi();
  ok(vivi().length === 1 && rivale instanceof KIND.split, 'un solo Splitjaw');
  $('vitaPausa').click();
  const { hp } = rivale, mia = G.player.hp;
  avanza(.5);
  rivale.hit(50);
  G.player.inv = 0;
  G.player.hurt(20, rivale.pos);
  rivale.dissolvi();
  ok(!rivale.dead && rivale.hp === hp && G.player.hp === mia, 'vita infinita per entrambi');
  $('vitaPausa').click();
  rivale.dissolvi();
  avanza(2.4);
  ok(vivi().length === 1 && vivi()[0] !== rivale && vivi()[0] instanceof KIND.split, 'ricomparsa');
  Game.menu();
  ok(!Duello.attivo && $('rigaVita').hidden, 'il duello finisce tornando al menu');
  verificato('duello, vita infinita e ricomparsa');
}
