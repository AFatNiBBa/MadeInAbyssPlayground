// I mondi di Esplora: si aprono, sono illuminati e a schermo non risultano neri
const immagine = () => {
  G.comp.render();
  const c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = 160; c.height = 90;
  x.drawImage(G.renderer.domElement, 0, 0, 160, 90);
  const d = x.getImageData(0, 0, 160, 90).data;
  let luce = 0, neri = 0;
  for (let i = 0; i < d.length; i += 4) { const l = (d[i] + d[i + 1] + d[i + 2]) / 3; luce += l; neri += l < 6; }
  return { luce: luce / 14400, neri: neri / 14400 };
};
const giusta = nome => {
  for (const l of ['sun', 'hemi']) ok(Number.isFinite(G[l].intensity) && G[l].intensity > .1, `luce ${l} valida: ${nome}`);
  const { luce, neri } = immagine();
  ok(luce > 40 && neri < .25, `immagine visibile: ${nome} (luminosità ${luce.toFixed(0)}, neri ${(neri * 100).toFixed(0)}%)`);
  return `${nome}: luminosità ${luce.toFixed(0)}, punti neri ${(neri * 100).toFixed(0)}%`;
};
nuova('reg');
verificato(giusta('Arena'));
Game.menu();
for (const mondo of [Massiccio, Selva]) {
  mondo.inizia(true);
  for (let i = 0; i < 80 && !(G.state === 'play' && World.aperto); i++) await new Promise(r => setTimeout(r, 250));
  ok(G.state === 'play' && World.aperto, 'si apre ' + mondo.nome);
  avanza(2);
  verificato(giusta(mondo.nome));
  Game.menu();
  avanza(.1);
}
verificato(giusta('Menu dopo Esplora'));
