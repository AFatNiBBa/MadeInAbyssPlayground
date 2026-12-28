// Dati generati, caricati come semplici script .js
declare const MODELLI_3D: Dizionario<[direzioni: Dizionario<Terna>, glb: string | ArrayBuffer]>; // personaggi/*/modello.js
declare const POSA_FAPUTA: { // personaggi/faputa/posa.js
  bones: Dizionario<number[]>; eyes: Dizionario<[number, number, number, number]>; tail: number[]; center: number[]; feet: Dizionario<[rotazione: number[], calo: number]>;
};
declare const ARTE: Dizionario<string>; // grafica/js/arte.js
// grafica/js/m_*.js: J giunti [padre, x, y, z, rotazione], P parti con vertici in base64
// b giunto; in base64: vertici, normali, normali lisce, pesi delle quattro viste, indici; r vertici di riposo, si e sw pelle
interface ParteCreatura { b: string; p: string; n: string; s: string; w: string; i: string; r?: string; si?: string; sw?: string }
declare const MODELLI: Dizionario<{ J: Dizionario<[padre: string | null, x: number, y: number, z: number, r: number]>; P: Dizionario<ParteCreatura>; ossa?: string[] }>;
