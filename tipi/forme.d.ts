// Costruttore di modelli a facce di grafica/js/forme.ts: accumula vertici, colori e texture, poi chiude in una geometria
interface Mod {
  P: Terna[]; N: Terna[]; C: number[][]; F: number[]; I: number[]; q: number; lay: number; glow: number; M: THREE.Matrix4 | null; r: Caso;
  rr(a: number, b: number): number;
  mat(n?: string): this;
  luce(g: number): this;
  v(p: Terna, n: Terna | null, c: Terna): number;
  t(a: number, b: number, c: number): void;
  in(pos: Terna, rot: Terna | null, s: number | Terna, f: () => void): this;
  tubo(L: Terna[], rad: number | ((t: number) => number), n: number, c0: Terna, c1?: Terna, punta?: boolean): this;
  foglia(o: Terna, d: Terna, su: Terna, L: number, w: number, c0: Terna, c1: Terna, arco?: number, seg?: number, nn?: Terna | null, forma?: (t: number) => number): this;
  rombo(o: Terna, d: Terna, su: Terna, L: number, w: number, c0: Terna, c1: Terna, nn?: Terna): this;
  tornio(prof: number[][], n: number, c: Terna | ((t: number, a: number) => Terna), f?: (a: number, t: number) => number, dentro?: number): this;
  palla(c: Terna, r: Terna | number, det: number, col: Terna | ((v: Terna) => Terna), bozza?: number): this;
  geo(g: THREE.BufferGeometry, c: Terna | ((v: Terna) => Terna)): this;
  box(c: Terna, s: Terna, col?: Terna, rot?: Terna): this;
  sasso(c: Terna, r: number, col: Terna): this;
  zolla(r: number, n?: number): this;
  chiudi(vento?: number, giu?: boolean): THREE.BufferGeometry;
}
interface StrumentiForme {
  H(h: number): Terna;
  mx(a: Terna, b: Terna, t: number): Terna;
  add(a: Terna, b: Terna, k?: number): Terna;
  sub(a: Terna, b: Terna): Terna;
  dot(a: Terna, b: Terna): number;
  cro(a: Terna, b: Terna): Terna;
  nor(a: Terna): Terna;
  pol(a: number, y?: number, r?: number): Terna;
  curva(f: (t: number) => Terna, n: number): Terna[];
  chioma(m: Mod, c: Terna, r: Terna, n: number, lf: number, col: Terna[], piatta?: number): void;
  fiore(m: Mod, c: Terna, n: Terna, r: number, col: Terna, cuore: Terna, np?: number): void;
  ramo(m: Mod, o: Terna, d: Terna, L: number, r: number, prof: number, c0: Terna, c1: Terna, foglia: ((p: Terna, d: Terna) => void) | null, apre?: number, n?: number): void;
  UP3: Terna;
}
