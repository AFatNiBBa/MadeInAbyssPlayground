// Corpse Weeper: volo, mosse, richiamo, picchiata; il nemico gira, si tuffa, colpisce e si può evitare al riparo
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
  const preda = bersaglio(p, 5), vita = preda.hp;
  preda.born = 1;
  Cam.target = preda;
  premi('pLight');
  avanza(.8);
  const normale = vita - preda.hp;
  ok(normale > 0, 'la lingua arriva a cinque metri');
  premi('pE');
  avanza(1.2);
  ok(p.ascolta.has(preda) && preda.stT > 0, 'il richiamo incanta');
  const prima = preda.hp;
  p.en = 100;
  premi('pLight');
  avanza(.7);
  ok(prima - preda.hp > normale * 1.3 && !p.ascolta.has(preda), 'chi ascolta subisce di più, una volta');
  premi('pHeavy');
  avanza(.35);
  ok(!p.ground && p.vel.y > 0, 'la raffica lo solleva');
  p.pos.y = 14;
  p.cd.q = 0;
  const alta = preda.hp;
  premi('pQ');
  ok(p.picchiata, 'picchiata');
  avanza(1.2);
  ok(!p.picchiata && preda.hp < alta, 'la picchiata colpisce e finisce');
  Cam.target = null;
  verificato('lingua, richiamo, raffica e picchiata');
}
{
  const p = nuova('reg');
  World.grid.fill(-1);
  p.maxhp = p.hp = 1e5;
  const e = new KIND.weeper(V(10, 0, 10), 1), stati = new Set();
  G.enemies.push(e);
  for (let i = 0; i < 60 * 45; i++) { avanza(1 / 60); stati.add(e.st); }
  for (const s of ['gira', 'mira', 'picchia', 'terra', 'affondo', 'raffica', 'richiamo']) ok(stati.has(s), 'stato ' + s);
  ok(p.hp < 1e5, 'ferisce chi sta fermo');
  ok(Number.isFinite(e.pos.y) && e.pos.y < 40, 'resta nel mondo');
  // un muro in mezzo ripara dalla voce
  p.slowed = 0;
  p.pos.set(0, .01, 0);
  e.pos.set(0, .01, 9);
  for (let x = -4; x <= 4; x += 2) for (let y = 0; y < 5; y++) World.grid[World.id(World.c(x), y, World.c(5))] = 0;
  e.inizia('richiamo', 1.5);
  avanza(1.2);
  ok(p.slowed <= 0, 'il muro ripara dalla voce');
  World.grid.fill(-1);
  p.pos.set(0, .01, 0);
  e.pos.set(0, .01, 9);
  e.inizia('richiamo', 1.5);
  avanza(1.2);
  ok(p.slowed > 0, 'allo scoperto rallenta');
  e.remove();
  verificato('nemico: stati, danni e riparo dalla voce');
}
