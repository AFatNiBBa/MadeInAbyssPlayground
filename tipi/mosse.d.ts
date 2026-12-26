// Metodi aggiunti alle classi dei personaggi dai file di mosse, con Object.assign(<Classe>.prototype, …).

interface Reg {
  hand(s?: Lato): V3;
  hookPoint(h?: Gancio): V3;
  release(): void;
  comandiCavo(I: Ingressi, dt: number): Ingressi;
  comandiLegato(h: Gancio, i: Ingressi, delta: number, dt: number): Ingressi;
  comandiPresa(I: Ingressi): void;
  fire(kind: string): void;
  passoPresa(dt: number): void;
  muoviMano(h: Gancio, dt: number): void;
  penzola(h: Gancio, hand: V3, dt: number): void;
  tocca(h: Gancio): void;
  colpisci(h: Gancio): void;
  parti(h: Gancio): void;
  volaAllaPresa(dt: number): void;
  arriva(h: Gancio): void;
  monta(h: Gancio): void;
  lega(h: Gancio, corto: boolean): void;
  tendiCavo(dt: number): void;
  trascina(e: Enemy, d: V3, distanza: number, extra: number, dt: number): void;
  seguiNemico(e: Enemy, dt: number): void;
  separa(e: Enemy, dt: number): void;
  sospendi(e: Enemy, dt: number): void;
  solleva(h: Gancio): void;
  reggi(dt: number): void;
  posa(): void;
  slancia(da: V3): V3;
  lanciaNemico(e: Enemy): void;
  lanciaMasso(): void;
  tiene(p: V3, n: V3): boolean;
  accosta(n: V3): boolean;
  appendi(n: V3): void;
  muoviAppeso(dt: number, dir: V3, mag: number, I: Ingressi): void;
  staccati(dir: V3, su: boolean): void;
  assetto(dt: number, up: V3, f: V3, p: V3): void;
  posaParete(dt: number): void;
  azzeraSovraccarico(): void;
  commutaSovraccarico(): void;
  raggioSpirale(): number;
  comandiSovraccarico(I: Ingressi, dt: number): Ingressi;
  balza(i: Ingressi, salto: boolean, muro: boolean): void;
  passoSovraccarico(dt: number): void;
  posaSovraccarico(): void;
  spirale(s: string, start: V3, n: number): V3[];
  caricaInceneritore(): void;
  passoInceneritore(dt: number): void;
  dalPalmo(o: V3): void;
  sparaRaggio(F: Sparo): void;
  passoRaggio(dt: number, F: Sparo): void;
  scava(F: Sparo): void;
  investi(F: Sparo): void;
  polvere(F: Sparo, dt: number, bordo: (t: number) => number): void;
  lampi(F: Sparo, dt: number): void;
  scariche(F: Sparo, bordo: (t: number) => number): void;
  solco(F: Sparo): void;
}

interface Faputa {
  piega(n: V3, m: V3, a: V3, Q: V3): boolean;
  nuova(n: V3, m: V3): void;
  gira(I: Ingressi, dir: V3, terra: boolean, fall: number): boolean | void;
  striscia(dt: number, dir: V3, mag: number, sp: number, I: Ingressi): void;
  appoggio(B: V3, o: V3, n: V3): { n: V3; p: V3 } | null;
  assetto(dt: number, up: V3, f: V3, p: V3): void;
  seiZampe(dt: number): void;
}
