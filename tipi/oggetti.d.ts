// Oggetti condivisi del gioco: campi e metodi, compresi quelli che altri file aggiungono o ridefiniscono.

interface StatoGioco {
  shake(a: number): void;
  stop(t: number): void;
  slow(t: number, k?: number): void;
  after(t: number, fn: () => void): void;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  player: Player;
  enemies: Enemy[];
  shots: Proiettile[];
  rings: Anello[];
  timers: Battuta[];
  time: number;
  state: string;
  shakeAmt: number;
  stopT: number;
  slowT: number;
  slowK: number;
  combo: number;
  comboT: number;
  kills: number;
  hemi: THREE.HemisphereLight;
  sun: THREE.DirectionalLight;
  comp: EffectComposer;
  bloom: UnrealBloomPass;
  pr: number;
  acq: ShaderPass;
  dk: number;
  dark: number;
  manual: boolean;
}

interface Suono {
  init(): void;
  setVol(v: number): void;
  env(g: GainNode, t: number, a: number, peak: number, dur: number): void;
  tone(f0: number, f1: number, dur: number, o?: Nota<OscillatorType>): void;
  noise(f0: number, f1: number, dur: number, o?: Nota<BiquadFilterType> & { q?: number }): void;
  bell(f: number, v?: number, dur?: number): void;
  play(n: string): void;
  loop(n: string, on: boolean): void;
  stopLoops(): void;
  music(): void;
  ctx: AudioContext;
  vol: number;
  last: Dizionario<number>;
  loops: Dizionario<{ g: GainNode; nodes: AudioScheduledSourceNode[] }>;
  intensity: number;
  nextNote: number;
  step: number;
  master: GainNode;
  sfx: GainNode;
  mus: GainNode;
  noiseBuf: AudioBuffer;
  rev: ConvolverNode;
}

interface Effetti {
  init(): void;
  sprite(p: V3, size: number, color: number, dur?: number, tex?: string): void;
  arc(p: V3, quat: THREE.Quaternion, r: number, color: number, dur?: number, ring?: boolean, grow?: number): void;
  slash(p: V3, dir: V3, r: number, color: number, tilt?: number, dur?: number): void;
  ground(p: V3, r: number, color: number, dur?: number, grow?: number): void;
  burst(p: V3, n: number, color: number, speed?: number, o?: OpzioniScintille): void;
  puff(p: V3, n: number, color?: number, speed?: number, size?: number): void;
  hit(p: V3, color?: number, big?: boolean): void;
  debris(p: V3, n: number, color: THREE.Color | number, sp?: number, s?: number): void;
  temp(obj: THREE.Object3D, dur: number, fn: Temporaneo["fn"]): Temporaneo;
  bolt(a: V3, b: V3, color?: number, w?: number, dur?: number): void;
  warn(p: V3, r: number, dur: number, color?: number): Temporaneo;
  number(p: V3, n: number | string, cls?: string): void;
  clear(): void;
  update(dt: number): void;
  glow: Particles;
  dust: Particles;
  tex: Dizionario<THREE.CanvasTexture>;
  sprites: SpriteFX[];
  arcs: ArcoFX[];
  arcG: THREE.RingGeometry;
  ringG: THREE.RingGeometry;
  debN: number;
  deb: DetritoFX[];
  debI: number;
  debM: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshToonMaterial>;
  temps: Temporaneo[];
  nums: NumeroFX[];
  fumi: SpriteFX[];
  fi: number;
  dentro: boolean;
  pg: THREE.PlaneGeometry;
  discG: THREE.CircleGeometry;
}

interface MondoArena {
  id(x: number, y: number, z: number): number;
  c(v: number): number;
  at(x: number, y: number, z: number): number;
  solid(x: number, y: number, z: number): boolean;
  box(b: Ingombro): boolean;
  libera(b: Ingombro, dt: number): void;
  move(b: CorpoMobile, dt: number): void;
  ray(o: V3, d: V3, max: number): Urto | null;
  put(x: number, y: number, z: number, c: THREE.Color): void;
  remove(k: number, fx?: boolean): Scavato | null;
  blast(p: V3, r: number, max?: number): number;
  collapse(): void;
  restore(): void;
  build(): void;
  update(dt: number): void;
  posa(x: number, y: number, z: number, b: Scavato): boolean;
  unito(s: Blocco, seen: Uint8Array): Blocco[];
  usa(ap: boolean): void;
  R: number;
  y0: number;
  t: Uniforme;
  grid: Int32Array;
  blocks: Blocco[];
  dirty: boolean;
  chk: number;
  aperto: boolean;
  vol: Uint8Array;
  ed: Edifici;
  mesh: THREE.InstancedMesh;
  tipo(x: number, y: number, z: number): number; // tipo di edificio della cella, 0 se nessuno
  legati: Dizionario<((vivo: boolean) => void)[]>;
  erbe: [Istanze, number, THREE.BufferGeometry, THREE.BufferGeometry][];
  casc: THREE.ShaderMaterial;
  cascate: MagliaShader[];
  umore: Uniforme;
  cyl: MagliaShader;
  cielo: MagliaShader;
  rays: Maglia<THREE.MeshBasicMaterial>[];
  fishN: number;
  fish: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshToonMaterial>;
  ogg: THREE.Object3D[];
  te: number;
  nBase: number;
}

interface Colpi {
  add(s: Omit<Proiettile, "t"> & { t?: number }): Proiettile;
  update(dt: number): void;
  ring(p: V3, v: number, max: number, dmg: number, color?: number): void;
  clear(): void;
  rg: THREE.TorusGeometry;
}

interface MassiLiberi {
  via(): void;
  cade(m: Maglia<THREE.MeshToonMaterial>, b: Scavato, p: V3, v: V3): void;
  libera(p: V3): Terna;
  update(dt: number): void;
  L: MassoLibero[];
}

interface Dispositivi {
  base(): void;
  carica(): void;
  indice(): void;
  salva(): void;
  azione(c: string): string;
  lega(a: string, c: string | number, pad?: boolean): string;
  nomeTasto(c: string): string;
  nomePad(b: number): string;
  nome(a: string): string;
  nomeComando(a: string): string;
  testo(s: string): string;
  dispositivo(p: boolean): void;
  premi(c: string): void;
  agisci(a: string): void;
  tiene(a: string): boolean;
  init(): void;
  usePad?: boolean; // si sta giocando con il controller
  grab(): void;
  controller(): Gamepad | undefined;
  read(dt: number): Ingressi;
  k: Dizionario<boolean>;
  edge: Dizionario<boolean>;
  I: Ingressi;
  prev: Dizionario<boolean>;
  lock: boolean;
  tasti: Dizionario<string>;
  pad: Dizionario<number>;
  fissi: Dizionario<string>;
  inv: Dizionario<string>;
}

interface PannelloComandi {
  init(): void;
  dico(t: string): void;
  apri(): void;
  chiudi(): void;
  annulla(): void;
  chiede(a: string, pad: boolean): void;
  prendi(c: string | number): void;
  disegna(): void;
  aperto: boolean;
  attesa: { a: string; pad: boolean } | null;
  muto?: boolean; // ignora il clic che ha appena assegnato un pulsante del mouse
  da: string;
}

interface ComandiTocco {
  init(): void;
  usa(on: boolean): void;
  schermoIntero(): Promise<void>;
  nome(a: string): string;
  disponi(): void;
  metti(e: HTMLElement, posto: number[]): void;
  corre: boolean;
  giu(e: PointerEvent): void;
  muovi(e: PointerEvent): void;
  su(e: PointerEvent): void;
  trova(tipo: string): Dito | undefined;
  pomello(dx: number, dy: number): void;
  tiene(a: string): boolean;
  leggi(I: Ingressi): void;
  attivo: boolean;
  dita: Map<number, Dito>;
  RAGGIO: number;
  CORSA: number;
  levetta: HTMLDivElement;
}

interface Archivio {
  get(k: string, d: any): any;
  set(k: string, v: any): void;
}

interface Telecamera {
  turn(x: number, y: number): void;
  toggleLock(): void;
  update(dt: number, real: number): void;
  menu(t: number): void;
  yaw: number;
  pitch: number;
  dist: number;
  dir: V3;
  target: Enemy | null;
  fov: number;
  kick: number;
  f: V3;
  oy: number;
  sl: number;
  L: number;
}

interface Partita {
  menu(): void;
  preview(id: string): void;
  clean(): void;
  start(): void;
  next(): void;
  posto(): V3;
  spawn(k: string): Enemy | null;
  orb(p: V3): void;
  update(dt: number): void;
  upgrade(): void;
  resume(): void;
  pause(force?: boolean): void;
  over(): void;
  wave: number;
  queue: string[];
  orbs: Perlina[];
  sel: string;
  best: number;
  clear: boolean;
  spT: number;
}

interface Interfaccia {
  show(id: string): void;
  cards(): void;
  nomi(): void;
  skills(): void;
  banner(a: string, b: string): void;
  toast(t: string): void;
  flash(): void;
  hurt(): void;
  update(): void;
  sk: HTMLDivElement[];
}

interface GestioneVista {
  init(): void;
  fotografa(on: boolean): void;
  rotella(e: WheelEvent): void;
  ingrandisci(k: number): void;
  menu(t: number): void;
  update(dt: number, real: number): void;
  scollega(on: boolean): void;
  commutaOrbita(): void;
  miraAlPunto(): void;
  sottoSchermo(x: number, y: number, oltre?: boolean): V3;
  sulMirino(x: number, y: number): boolean;
  trascina(x: number, y: number): void;
  segno(): void;
  nascondiSegno(): void;
  mirino: V3;
  schermo: { x: number; y: number } | null;
  tenuta: { mossa: number } | null; // Mira tenuto premuto: quanto ha spostato il mirino
  puntini: THREE.Points;
  readonly direzione: number;
  gira360(dt: number, real: number): void;
  gira(x: number, y: number): void;
  aggancia(): void;
  origineMira(p: Player): V3;
  orbita: { yaw: number; pitch: number } | null;
  foto: boolean;
  zoom: Dizionario<Ingrandimento>;
  extra: number;
  base: number;
  badge: HTMLSpanElement;
  menuT: number;
}

interface ModoAllenamento {
  init(): void;
  prima(p: Player, dt: number): void;
  dopo(p: Player): void;
  disponi(p: Player, dt: number): void;
  manichini: boolean;
  istantaneo: boolean;
  attesa: number;
  per: Player;
}

interface GestioneDuello {
  init(): void;
  imposta(specie: string | null): void;
  update(dt: number): void;
  stato(): string;
  readonly attivo: boolean;
  readonly immortali: boolean; // nessuno dei due perde vita
  readonly nome: string;
  specie: string | null;
  infinita: boolean;
  attesa: number; // prima che arrivi il prossimo avversario
  scelta: HTMLSelectElement;
}

interface Zone {
  a(x: number, z: number): number;
  nome(x: number, z: number): string;
  blocchi(put: Posatore, rnd: Caso, portico: Cinque, cono: Cinque, caso: (a: number, b: number) => number): void;
  piante(specie: (n: string) => void, pianta: (t: string, x: number, y: number, z: number, r: number, s: number, k?: number, tint?: number) => void, rnd: Caso, vuoto: (x: number, z: number) => boolean): void;
  arredo(S: THREE.Scene, lega: (k: number, f: (vivo: boolean) => void) => void, rnd: Caso): void;
  update(dt: number): void;
  mappa(): void;
  L: ZonaArena[];
  correnti: Corrente[];
  pozze: Terna[];
  moti: ((dt: number, t: number) => void)[];
  acqua: THREE.ShaderMaterial;
  su: boolean;
  tq: number;
  tm: number;
  base: HTMLCanvasElement;
  qui: string;
}

interface CatalogoForme {
  geo(n: string, q?: number): THREE.BufferGeometry;
  strati(): THREE.DataArrayTexture;
  lt(m?: Mondo): string;
  mat(n: string, luce?: Mondo): THREE.MeshToonMaterial;
  tesa(d: V3, molle: number, r: number, seme: number, fiori: Terna[] | null): THREE.BufferGeometry;
  STRATI: string[];
  _g: Dizionario<THREE.BufferGeometry>;
  _m: Dizionario<THREE.MeshToonMaterial>;
  TAB: Dizionario<VoceForma>;
  S: Dizionario<(m: Mod) => void>;
  util: StrumentiForme;
  Mod: new (seme: number, q: number) => Mod;
  SC: string;
  _t: THREE.DataArrayTexture;
}

interface GestioneCrolli {
  via(): void;
  stacca(ed: Edifici, celle: number[][], colore: THREE.Color): void;
  polvere(p: V3, punti: V3[], colore: THREE.Color, forza: number): void;
  update(dt: number): void;
  L: Crollo[];
}

interface Mondo {
  id(x: number, y: number, z: number): number;
  liv(y: number): number;
  zona(l: number, x: number, z: number): number;
  c2w(v: number): number;
  genera(): void;
  pannelli(P: Posatore, get: (x: number, y: number, z: number) => number): void;
  illumina(): void;
  lume(x: number, y: number, z: number, r: number, ch: number, f: number): void;
  luceA(p: V3): number;
  glsl(): string;
  tabelle(): void;
  roccia(l: number, y: number): Terna;
  maglia(ci: number): void;
  materiali(): void;
  decoBase(l: number): Decoro;
  suTipo(t: number, lu: number, dz: Decoro | null, base: Decoro): Dizionario<number>;
  sottoTipo(t: number, dz: Decoro | null, base: Decoro): Dizionario<number> | null;
  pareteTipo(t: number, dz: Decoro | null, base: Decoro): Dizionario<number>;
  sommerso(zi: number, X: number, Y: number, Z: number, i: number, metti: MettiDecoro): boolean;
  drappi(metti: MettiDecoro): void;
  arreda(): void;
  tetti(): void;
  posti(): void;
  acque(acqua: (x: number, y: number, z: number, r: number) => void): void;
  scena(): void;
  contorno(w: (v: number) => number): void;
  costruisci(avanza?: (testo: string) => void): Promise<void>;
  vuoto(): Salvataggio;
  salva(): void;
  sporca(x: number, y: number, z: number): void;
  togli(k: number, fx?: boolean): Scavato | null;
  frana(): void;
  posa(x: number, y: number, z: number, t: number): boolean;
  uscita(o: V3, d: V3): number;
  ripara(): void;
  cono(o: V3, d: V3, RAG: (t: number) => number, L: number): number[][];
  pieno(i: number): void;
  inizia(nuovo: boolean): Promise<void>;
  entra(nuovo: boolean): Promise<void>;
  nidi(): void;
  portaA(i: number): void;
  cade(): void;
  livelloDi(y: number): number;
  vedi(): void;
  fauna(t: number): void;
  pulviscolo(dt: number, c: V3, lv: number): void;
  update(dt: number): void;
  luce(r: number): void;
  disegnaMappe(): void;
  segni(x: Tela, l: number, X: (v: number) => number, Z: (v: number) => number, k?: number): void;
  freccia(x: CanvasRenderingContext2D, X: number, Z: number, s: number): void;
  mini(l: number): void;
  carta(): void;
  chiave: string;
  nome: string;
  RAGGIO: number;
  NX: number;
  NY: number;
  LIV: number[];
  NOMI: string[];
  MACCHIE: Terna[][];
  POZZI: Terna[][];
  PONTI: number[][];
  Z: Zona[];
  STRATI: string[];
  LAT: number[];
  CIMA: number[];
  CX: number;
  CY: number;
  K: Dizionario<any[]>;
  DECO: Dizionario<Decoro>;
  PARETI: number[];
  TENDA: string;
  ACQUA: string[];
  FRASI: string[];
  FINE: string;
  colori: number[];
  testo: string;
  avvio: boolean;
  gr: THREE.Group;
  mag: (Maglia<THREE.MeshToonMaterial> | undefined)[];
  tolte: Map<number, number>;
  coda: Set<number>;
  nuove: number[];
  gRag: THREE.PlaneGeometry | null;
  um: number | null;
  pl: number | null;
  nb: THREE.Color | null;
  legate: Map<number, [IstanzeMondo, number][]> | null;
  potate: Set<IstanzeMondo> | null;
  poste: Set<number> | null;
  OFF: Float32Array;
  NRM: Int8Array;
  OCC: Uint8Array;
  T: Uint8Array;
  scale: { l: number; x: number; z: number }[];
  H: Int16Array[];
  C: Int16Array[];
  PZ: Uint8Array[];
  IZ: Uint8Array[];
  col: { l: number; x: number; z: number }[];
  sospesa: number;
  pan: Pannello[];
  lanterne: Lanterna[];
  correnti: Corrente[];
  perle: Perla[];
  tane: Tana[];
  D: Uint8Array;
  tL: THREE.Data3DTexture;
  uL: { value: THREE.Data3DTexture };
  uPL: Uniforme;
  GL: string;
  mat: THREE.MeshToonMaterial;
  sett: Dizionario<Settore[]>;
  nCarte: number;
  accesa: THREE.MeshBasicMaterial;
  spento: THREE.MeshToonMaterial;
  acq: THREE.ShaderMaterial;
  livAcqua: number;
  raggi: Maglia<THREE.MeshBasicMaterial>[];
  casc: MagliaShader[];
  pesci: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshToonMaterial>;
  fondale: THREE.Group;
  ed: Edifici;
  grid: Int32Array;
  tele: HTMLCanvasElement[];
  pronto: boolean;
  ms: number;
  dati: Salvataggio;
  sicuro: V3;
  zq: number;
  te: number;
  su: boolean;
  tq: number;
  tm: number;
  ts: number;
  tc: number;
  rnd: Caso;
  sd(l: number, x: number, z: number): number; // distanza dal bordo del ripiano
  get(x: number, y: number, z: number): number;
  giu(x: number, y: number, z: number): number;
  terra(l: number, x: number, z: number): number;
  metti: MettiDecoro;
  dopo?(): void;
  LARGO?: number;
  FOLTO?: number[];
  LUCI?: Dizionario<number[]>;
  TINTA?: string;
  SAT?: number;
}

interface ElencoMondi {
  apri(): void;
  L: Mondo[];
}

interface MondoSelva extends Mondo {
  aPiedi(): Set<number>;
  Q(x: number, z: number): number; // quota del suolo
  dopo(): void;
  QA: number;
  SAT: number;
  LARGO: number;
  TINTA: string;
  FOLTO: number[];
  LUCI: { fungoC: number[]; fungoR: number[]; fungoV: number[]; glicine: number[] };
  FIUME: number[][];
  GR: ({ r: number; scala: number; x: number; z: number } | { r: number; x: number; z: number })[];
  funghi: Fungo[];
  min: Fungo[];
  ponti: number[][];
  NF: number;
  farf: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  casaF: number[][];
  tese: Maglia<THREE.MeshToonMaterial>[];
  vy: number;
}

interface CinematicaInversa {
  ruota(j: THREE.Object3D, da: V3, a: V3, k: number): void;
  arto(a: THREE.Object3D, e: THREE.Object3D, punta: V3, T: V3, polo: V3, k?: number): void;
}

