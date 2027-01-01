// Cambio di personaggio, menu e nuove partite: niente deve restare in scena, in memoria o nella telecamera
const conta = () => [G.scene.children.length, G.renderer.info.memory.geometries, G.renderer.info.memory.textures];
const mosse = {
  reg() {
    premi('pE'); avanza(.8); premi('pQ'); avanza(.5);
    premi('pR'); avanza(.5, { light: true });
    premi('pF', { f: true }); avanza(1.3, { f: true });
  },
  bondrewd() {
    premi('pE'); avanza(1); premi('pE'); avanza(.5); premi('pE'); avanza(.6);
    avanza(.3, { q: true, f: true });
  },
  faputa() { premi('pR', { my: 1, dash: true }); avanza(.6, { light: true }); },
  weeper() {
    G.enemies.push(new KIND.weeper(V(6, 0, 12), 1));
    premi('pLight'); avanza(.7); premi('pE'); avanza(1.2);
    premi('pJump', { jump: true }); avanza(1, { jump: true }); premi('pQ'); avanza(1);
  }
};
const giro = () => {
  for (const id of Object.keys(mosse)) {
    Game.preview(id);
    avanza(.1);
    nuova(id, { manichini: true });
    mosse[id]();
    Input.premi(Input.tasti.orbita);
    ok(Vista.orbita, 'orbita attiva');
    avanza(.1);
    Game.pause();
    $('foto').onclick();
    ok(Vista.foto && document.body.classList.contains('foto'), 'modalità foto');
    Vista.fotografa(false);
    Game.resume();
    G.comp.render();
    Game.menu();
    avanza(.1);
    ok(!Vista.orbita && !Vista.foto && G.state === 'menu', 'telecamera ripristinata dopo ' + id);
    ok(!G.enemies.length && !G.shots.length, 'arena vuota dopo ' + id);
  }
  G.comp.render();
  return conta();
};
giro();
const prima = giro();
for (let i = 0; i < 3; i++) await new Promise(r => setTimeout(r)), giro();
const dopo = conta();
// poche geometrie nascono al primo uso, a seconda del caso: un vero residuo crescerebbe a ogni giro
ok(dopo.every((n, i) => n <= prima[i] + 5), `oggetti, geometrie e texture stabili (${prima} → ${dopo})`);
verificato(`cinque giri di ${Object.keys(mosse).length} personaggi: oggetti, geometrie, texture ${prima} → ${dopo}`);
