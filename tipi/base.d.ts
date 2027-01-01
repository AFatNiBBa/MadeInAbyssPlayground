// Tipi condivisi. Il gioco è fatto di script classici: ciò che un file dichiara in cima è visibile a tutti gli altri,
// e lo stesso vale per i tipi di questa cartella, che non producono codice.
declare const POST: typeof import('three/addons/postprocessing/EffectComposer.js') & typeof import('three/addons/postprocessing/RenderPass.js')
  & typeof import('three/addons/postprocessing/UnrealBloomPass.js') & typeof import('three/addons/postprocessing/OutputPass.js') & typeof import('three/addons/postprocessing/ShaderPass.js');

type V3 = THREE.Vector3;
type Terna = [number, number, number];
type Coppia = [number, number];
type Maglia<M extends THREE.Material = THREE.Material> = THREE.Mesh<THREE.BufferGeometry, M>;
type MagliaShader = Maglia<THREE.ShaderMaterial>;
type Istanze<M extends THREE.Material = THREE.MeshToonMaterial> = THREE.InstancedMesh<THREE.BufferGeometry, M>;
type Tela = CanvasRenderingContext2D;
type Uniforme<T = number> = { value: T };
type Caso = () => number;
type Lato = 'L' | 'R';
type Dizionario<T> = Record<string, T>;

// ---- posa: rotazioni [x, y, z] dei giunti; quelle omesse valgono 0 ----
type Posa = Dizionario<number[]>;
interface PosaInCorso { P: Posa; hy: number; ritmo: number; corsa: number; s: number; c: number; parete: boolean; quad: boolean }

// ---- comandi letti a ogni fotogramma: tenuti (e) e appena premuti (pE) ----
type Tasto = 'jump' | 'dash' | 'light' | 'heavy' | 'e' | 'c' | 'q' | 'v' | 'r' | 'f';
type Ingressi = { mx: number; my: number; lancioAuto?: boolean; lock?: boolean } & { [K in Tasto | `p${Capitalize<Tasto>}`]?: boolean };

// ---- combattimento ----
interface CorpoMobile {
  pos: V3; hw: number; h: number; vel: V3;
  ground?: boolean; hitN?: V3 | null; edge?: boolean; sal?: number; fly?: boolean; thrown?: number; mode?: string; st?: string;
}
type Ingombro = Pick<CorpoMobile, 'pos' | 'hw' | 'h'>;
interface OpzioniColpo {
  at?: V3; from?: V3; dir?: V3; color?: number; knock?: number; up?: number; pierce?: number; bleed?: number; burn?: number;
  crit?: boolean; heavy?: boolean; tick?: boolean; dot?: boolean;
}
interface Potenza { dmg: number; cd: number; en: number; spd: number; steal: number; beam: number; crit: number }
interface Battuta { t: number; fn: () => void; done?: boolean }
interface OpzioniAttacco { impatto?: number; forte?: boolean }
interface Attacco extends OpzioniAttacco { name: string; t: number; dur: number; hits: Battuta[] }
interface Urto { dist: number; point: V3; normal: V3; block: number }
interface Mira extends Partial<Urto> { type: 'enemy' | 'block' | 'ground' | 'none'; point: V3; e?: Enemy }
interface Proiettile {
  pos: V3; vel: V3; r: number; own: 'p' | 'e'; mesh: THREE.Object3D; life: number; t: number;
  look?: boolean; trail?: number; grav?: number; spin?: number; roll?: number; resta?: boolean;
  hit?(p: V3, e: Enemy | Player | null | undefined, v: V3): void;
}
interface Anello { p: V3; r: number; v: number; max: number; dmg: number; m: Maglia<THREE.MeshBasicMaterial>; done?: boolean }

interface SchedaPersonaggio {
  classe: new (id: string) => Player; build(): Rig;
  modello?: ModelloPersonaggio; carica?(): Promise<void>; // modello per Corpo3D, oppure caricamento proprio
  name: string; role: string; hp: number; speed: number; salto: number; color: number; desc: string; tip: string;
  raggi?: boolean; inquadratura?: number; distanza?: number; // distanza della telecamera rispetto al normale
  comuni?: Dizionario<string | null>;      // comandi comuni (jump, dash) con un altro nome, null se non li ha
  moves: [breve: string, nome: string, tasto: Tasto, ricarica?: number][];
}
interface SchedaNemico {
  name: string; build(): Rig; hp: number; radius: number; hw: number; h: number; hc: number; color: number;
  light?: boolean; boss?: boolean; fly?: boolean; ghost?: boolean; heavyW?: boolean; grav?: number;
}
// presa che trattiene un nemico, chiamata prima e dopo ogni suo passo
interface Vincolo { prima(dt: number): void; dopo(): void }

// ---- modelli dei personaggi, vedi corpo3d.ts ----
type Ossa = Map<string, THREE.Bone>;
type Giunto = [padre: string | null, x: number, y: number, z: number];
type Giuntura = [giunto: THREE.Object3D, x: number, y: number, z: number, posto: V3 | null]; // posa messa da parte
interface Misura { scala: number; suolo: number }
interface ModelloPersonaggio {
  id: string; altezza: number; giunti: Dizionario<Giunto>; riposo: Posa; scalaGiunti?: number; scalaRadice?: number;
  spina: string; testa: string; coscia(s: Lato): string; arti(s: Lato): Dizionario<string>;
  verso?(ossa: Ossa, osso: THREE.Bone, giunto: string, s: Lato): V3;
  divarico: Dizionario<number>; avanti?: number;
  sistema?(scene: THREE.Group, ossa: Ossa, punto: (nome: string) => V3): void;
  materiale?(m: Maglia<THREE.MeshStandardMaterial>): void;
}
// ciò che Corpo3D.carica aggiunge al modello
interface ModelloCaricato extends ModelloPersonaggio { centro: V3; scene: THREE.Group; direzioni: Dizionario<Terna>; copia(): THREE.Group; misura?: Misura }
interface Guida { osso: THREE.Bone; giunto: THREE.Object3D; scarto: THREE.Quaternion }

// ---- corpi dei personaggi ----
interface Arto { s: Lato; f: THREE.Bone; hand: THREE.Bone; passacavo: THREE.Object3D; omero: THREE.Bone; home: V3; asse: V3; reach: number }
interface Piede { osso: THREE.Bone; q: THREE.Quaternion; mondo: THREE.Quaternion; altezza: number }
interface Vestito { o: THREE.Mesh; normale: THREE.MeshStandardMaterial; ombra: THREE.MeshStandardMaterial }
interface DitoCannone { osso: THREE.Bone; asse: V3; riposo: THREE.Quaternion; verso: V3 }
interface Cannone {
  luce: Maglia<THREE.MeshBasicMaterial>; bocca: V3; dita: DitoCannone[]; hand: THREE.Bone; sinistra: THREE.Bone;
  braccio: THREE.Bone; gomito: THREE.Bone; braccioS: THREE.Bone; gomitoS: THREE.Bone; riposo: THREE.Quaternion; riposoS: THREE.Quaternion;
}
interface DitoUgello { osso: THREE.Bone; angolo: number; base: THREE.Quaternion }
// membrana di Far Caress: stendi la adatta al bersaglio e ne restituisce l'apice
type ReteCaress = MagliaShader & { stendi(r: FarCaress, mano: V3, k: number): V3 };
interface Staccata { mesh: MagliaShader; r: FarCaress }
interface Ala { s: number; L: THREE.Object3D[] }

// ---- Reg ----
type FascioDorato = MagliaShader & { aura?: THREE.ShaderMaterial };
interface Gancio extends Partial<Urto> {
  kind: string; st: string; type: Mira['type']; pos: V3; point: V3; v: V3; braccio: Lato; ri: string;
  e?: Enemy; n?: V3; len: number; min: number; giro: number; lancioAuto?: boolean; legato?: boolean;
}
interface MassoInMano { mesh: Maglia<THREE.MeshToonMaterial>; b: Scavato; t: number; appoggi?: Record<Lato, V3>; lancioAuto?: number }
interface Slancio { tempo: number; durata: number; aggancio: boolean }
interface Appeso { due: boolean; s: number; w: number; G: Partial<Record<Lato, V3>> | null; g: V3; m: number; vd: V3 }
interface Spirale { eta: number; vita: number; ang: number; inizio: number; corsa: number; giro: number; scala: number; passo: number }
interface Sparo {
  t: number; partito: boolean; sovraccarico: boolean; punto: V3; d: V3; o: V3; limite: number; raggio(t: number): number; len: number; vel: number; front: number;
  i: number; colpiti: Set<Enemy>; tenuto: boolean; fine: number | null; arcoT: number; scintille: number; anello: number; nuvole: Spirale[]; attesa: number;
  indice: number; blocchi: number[][]; schegge: number; sfera?: Sfera;
}
// ---- Faputa sulle pareti ----
interface Striscio { on: boolean; q: number; a: number; b: number; fz: number; T: V3[]; w: number[]; pr: V3 | null; n: V3; f: V3; R: V3 }
interface Segui { d: V3; m: V3 }

// ---- mondo ----
interface Blocco { x: number; y: number; z: number; i: number; on: boolean; c: THREE.Color; p: V3; t?: number; v?: number }
// c, t, da, a: cella d'arrivo e passaggio finale, quando ha trovato appoggio
type Scavato = Pick<Blocco, 'p' | 'c' | 'on' | 't'> & Partial<Blocco>; // ciò che resta di una cella tolta, nell'arena o in Esplora
interface MassoLibero { m: Maglia<THREE.MeshToonMaterial>; b: Scavato; v: V3; r: THREE.Euler; w: number; c?: Terna; t?: number; da?: V3; a?: V3; via?: boolean }
interface Crollo { g: THREE.Group; m: Maglia<THREE.MeshToonMaterial>; v: V3; w: V3; t: number; punti: V3[]; colore: THREE.Color; n: number; via?: boolean }
interface Corrente { x: number; z: number; h: number; r: number; y?: number; l?: number }
interface ZonaArena { n: string; x: number; z: number; r: number; c: number; neb: number }
interface Pianta { m: THREE.Matrix4; k: number; c: THREE.Color }
type Cinque = (a: number, b: number, c: number, d: number, e: number, f?: number) => void;
type Cella = (x: number, y: number, z: number) => number;
type Posatore = (x: number, y: number, z: number, t?: number) => void;

// ---- Esplora ----
interface Zona { n: string; l: number; x: number; z: number; r: number; f: number; top: number; neb: number; su?: number }
interface Pannello { x: number; y: number; z: number; nx: number; nz: number; tipo: number }
interface Lanterna { i: number; n: string; l: number; p: V3; b?: Maglia; s?: THREE.Sprite; on?: boolean } // b, s, on: da scena() in poi
interface Tana { p: V3; l: number; k: string[]; fine: number; e: Enemy[] | null }
interface Fungo { x: number; z: number; y: number; h?: number; r?: number; R?: number }
interface Perla { p: V3; z: number; i?: number; l?: number; m?: THREE.Object3D; on?: boolean }
// decorazioni di un settore: geometrie vicina e lontana, cella d'appoggio di ogni copia, scale delle copie nascoste
type IstanzeMondo = Istanze & { G2: THREE.BufferGeometry[]; cel: Int32Array; via?: Map<number, number> | null };
interface Settore { g: THREE.Group; l: number; x: number; z: number; y: number; d: number; v?: number }
interface Salvataggio { lum: number[]; per: number[]; zone: number[]; pot: number[]; qui: number; tolte?: number[]; poste?: number[] }
type Probabilita = Dizionario<number>;
interface Decoro { g?: Probabilita; o?: Probabilita; p?: Probabilita; s?: Probabilita; c?: Probabilita }
type MettiDecoro = (tipo: string, x: number, y: number, z: number, ry: number, scala: number, i: number, fisso?: number) => void;

// ---- suoni: d = ritardo, a = attacco, rev = riverbero ----
interface Nota<T> { type?: T; v?: number; a?: number; d?: number; rev?: number; bus?: AudioNode }

// ---- effetti ----
interface OpzioniGranello { grav?: number; drag?: number; grow?: number; a?: number }
interface OpzioniScintille { size?: number; life?: number; grav?: number; dir?: V3 | null; spread?: number; drag?: number }
interface Granello { life: number; max: number; vx: number; vy: number; vz: number; size: number; grow: number; drag: number; grav: number; a: number }
interface DetritoFX { t: number; p: V3; v: V3; r: V3; w: V3; s: number }
interface ArcoFX { m: MagliaShader; t: number; d: number; r: number; g: number }
interface SpriteFX { s: THREE.Sprite; t: number; d: number; size?: number; v?: V3; z?: number; w?: number }
interface NumeroFX { e: HTMLElement; t: number; p: V3 }
interface Temporaneo { obj: THREE.Object3D; t: number; d: number; fn(o: any, k: number, dt: number): void }
interface Ingrandimento { meta: number; k: number; min: number; max: number }
type EffectComposer = import('three/addons/postprocessing/EffectComposer.js').EffectComposer;
type UnrealBloomPass = import('three/addons/postprocessing/UnrealBloomPass.js').UnrealBloomPass;
type ShaderPass = import('three/addons/postprocessing/ShaderPass.js').ShaderPass;

// ---- interfaccia ----
interface Perlina { m: Maglia<THREE.MeshBasicMaterial>; v: V3; t: number }
type Potenziamento = [nome: string, effetto: string, applica: (m: Potenza, p: Player) => void, disponibile?: (p: Player) => boolean] & { base?: (m: Potenza, p: Player) => void };
interface Dito { tipo?: string; azione?: string; pulsante?: HTMLElement; x0?: number; y0?: number; x: number; y: number }
type VoceForma = [disegno: string, vento?: number, giu?: number, alta?: number, luce?: number, soglia?: number];
