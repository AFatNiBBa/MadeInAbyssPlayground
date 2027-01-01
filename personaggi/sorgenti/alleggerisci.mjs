/* Riduce i triangoli di un modello con forme di deformazione (bocca, ali) e lo scrive come modello.js.
     npm install --no-save @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer@1
     node personaggi/sorgenti/alleggerisci.mjs <ingresso.glb|modello.js> <uscita modello.js> [scarto]
   scarto = distanza massima dalla superficie originale, in unità del modello (predefinita .003).

   Se c'è uno scheletro, gli attributi _POSA* (posizione del vertice in altre pose) dicono come il corpo si piega:
   contano nella riduzione e non finiscono nel modello.

   Lo chiamano splitjaw.py e weeper.py. */
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { EXTTextureWebP, KHRMeshQuantization, KHRMaterialsClearcoat, KHRMaterialsSpecular } from '@gltf-transform/extensions';
import { prune, resample } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';

const [ingresso, uscita, scarto = '.003'] = process.argv.slice(2);
if (!uscita) throw new Error('uso: alleggerisci.mjs <ingresso> <uscita> [scarto]');
const TESTA = '(window.MODELLI_3D||(window.MODELLI_3D={})).';
const nome = path.basename(path.dirname(path.resolve(uscita)));

const PESO_NORMALE = .012, PESO_COLORE = .02;       // quanto contano rispetto a un'unità di distanza
const PESO_PIEGHE = .05, PIEGHE = /^(Ala|Membrana)(\.|$)/; // pieghe basse e larghe: si vedono solo dalle normali
const SNODATE = /Ala|Tronco|Scuti|Membrana|Orlo|Collare|Faringe/; // seguono le vertebre
const PASSO = Math.PI / 2, AMPIEZZA = .2;           // serpentina di prova: raggio di curva di circa 2 unità

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sm = x => (x = clamp(x), x * x * (3 - 2 * x));

/* Accompagna sotto le squame della nuca il retro di labbro, mandibola e gola. */
function rientra(nome, pos, forme) {
  const [rientro, alzata] = { 'Labbro carnoso': [.37, .76], Mandibola: [.085, .18], Gola: [.12, .18] }[nome] || [];
  if (!rientro) return false;
  for (let i = 0; i < pos.length; i += 3) {
    const [x, y, z] = pos.subarray(i, i + 3), w = sm((-z - .46) / .85) * sm((1.67 - Math.abs(x)) / .58);
    if (!w) continue;
    pos.set([x * (1 - .06 * w), y + (3.45 - y) * alzata * w, z * (1 - rientro * w)], i);
    for (const d of forme) d.set([d[i] * (1 - .12 * w), d[i + 1] * (1 - .62 * w), d[i + 2] * (1 - rientro * w)], i);
  }
  return true;
}
function normali(pos, indici) {
  const n = new Float32Array(pos.length);
  for (let t = 0; t < indici.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map(k => 3 * indici[t + k]);
    const [ux, uy, uz, vx, vy, vz] = [0, 1, 2].map(k => pos[c + k] - pos[b + k]).concat([0, 1, 2].map(k => pos[a + k] - pos[b + k]));
    const f = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const i of [a, b, c]) for (let k = 0; k < 3; k++) n[i + k] += f[k];
  }
  for (let i = 0; i < n.length; i += 3) {
    const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1;
    for (let k = 0; k < 3; k++) n[i + k] /= l;
  }
  return n;
}
const PESO_UV = .6;                                 // un'unità di texture è tutta l'immagine
/* Ogni canale è una quantità che il triangolo semplificato deve interpolare bene quanto la posizione:
   gli spostamenti e le normali di ogni forma e, dove il corpo si piega, la stessa superficie lungo quattro serpentine. */
function canali(pos, norm, colore, forme, formeNorm, nome, uv, pose) {
  const pesoN = PIEGHE.test(nome) ? PESO_PIEGHE : PESO_NORMALE;
  const L = [[norm, 3, 3, pesoN], ...forme.map(d => [d, 3, 3, 1]), ...formeNorm.map(d => [d, 3, 3, pesoN])];
  if (colore) L.push([colore, 3, 3, PESO_COLORE]);
  if (uv) L.push([uv, 2, 2, PESO_UV]);
  for (const p of pose) L.push([p.map((x, i) => x - pos[i]), 3, 3, 1]);
  if (SNODATE.test(nome)) for (const asse of [0, 1]) for (const fase of [0, PASSO]) {
    const piega = new Float32Array(pos.length / 3 * 2);
    for (let i = 0, j = 0; i < pos.length; i += 3, j += 2) {
      const a = PASSO * pos[i + 2] + fase, r = pos[i + asse] - (asse ? 3.45 : 0);
      piega[j] = AMPIEZZA * Math.sin(a);
      piega[j + 1] = -r * AMPIEZZA * PASSO * Math.cos(a); // la sezione ruota con la curva
    }
    L.push([piega, 2, 2, 1]);
  }
  const larghezza = L.reduce((s, c) => s + c[2], 0), n = pos.length / 3, dati = new Float32Array(n * larghezza);
  for (let i = 0; i < n; i++) {
    let j = i * larghezza;
    for (const [v, passo, quanti] of L) for (let k = 0; k < quanti; k++) dati[j++] = v[i * passo + k];
  }
  return { dati, larghezza, pesi: L.flatMap(c => Array(c[2]).fill(c[3])) };
}
// l'esportatore riusa gli stessi dati per parti uguali: ognuna si semplifica per conto suo
function separa(parte) {
  parte.setIndices(parte.getIndices().clone());
  for (const p of [parte, ...parte.listTargets()]) for (const s of p.listSemantics()) p.setAttribute(s, p.getAttribute(s).clone());
}
// la lingua nel gioco si allunga di molte volte e si curva: i suoi anelli restano tutti
function estensibili(nodo, parte) {
  const J = parte.getAttribute('JOINTS_0'), W = parte.getAttribute('WEIGHTS_0'), giunti = nodo.getSkin()?.listJoints();
  if (!J || !giunti?.some(o => /^Tongue/.test(o.getName()))) return null;
  return Uint8Array.from({ length: J.getCount() }, (_, i) => {
    const w = W.getElement(i, []);
    return +J.getElement(i, []).some((g, k) => w[k] > .05 && /^Tongue/.test(giunti[g].getName()));
  });
}
const breve = v => Int8Array.from(v, x => Math.round(clamp(x, -1, 1) * 127));

// pesi delle ossa in ottetti, con somma esatta
function ottavi(v) {
  const r = Uint8Array.from(v, x => Math.round(x * 255));
  for (let i = 0; i < r.length; i += 4) {
    let max = i;
    for (let k = i; k < i + 4; k++) if (r[k] > r[max]) max = k;
    r[max] += 255 - r[i] - r[i + 1] - r[i + 2] - r[i + 3];
  }
  return r;
}

function leggi() {
  if (!ingresso.endsWith('.js')) return [{}, fs.readFileSync(ingresso)];
  const testo = fs.readFileSync(ingresso, 'utf8').trim(), [ossa, glb] = JSON.parse(testo.slice(testo.indexOf('=[') + 1, -1));
  return [ossa, Buffer.from(glb, 'base64')];
}

await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions([EXTTextureWebP, KHRMeshQuantization, KHRMaterialsClearcoat, KHRMaterialsSpecular]);
const [ossa, glb] = leggi(), doc = await io.readBinary(glb), radice = doc.getRoot();
doc.createExtension(KHRMeshQuantization).setRequired(true);
let prima = 0, dopo = 0;
for (const nodo of radice.listNodes()) for (const parte of nodo.getMesh()?.listPrimitives() || []) {
  separa(parte);
  const P = parte.getAttribute('POSITION'), N = parte.getAttribute('NORMAL'), C = parte.getAttribute('COLOR_0');
  const indici = new Uint32Array(parte.getIndices().getArray()), pos = P.getArray().slice(), forme = parte.listTargets();
  const spostamenti = forme.map(f => f.getAttribute('POSITION').getArray().slice());
  const norm = rientra(nodo.getName(), pos, spostamenti) ? normali(pos, indici) : N.getArray();
  const colore = C && Float32Array.from({ length: C.getCount() * 3 }, (_, i) => C.getElement(i / 3 | 0, [])[i % 3]);
  const unite = nodo.getMesh().listPrimitives().length > 1 || /Palato|Faringe/.test(nodo.getName()); // il bordo in comune non deve aprirsi
  const altri = parte.listSemantics().filter(s => !/^(POSITION|NORMAL|COLOR_0|TANGENT|_)/.test(s)); // UV, ossa e pesi
  const uv = parte.getAttribute('TEXCOORD_0')?.getArray(), pose = parte.listSemantics().filter(s => s.startsWith('_POSA')).map(s => parte.getAttribute(s).getArray());
  const { dati, larghezza, pesi } = canali(pos, norm, colore, spostamenti, forme.map(f => f.getAttribute('NORMAL').getArray()), nodo.getName(), uv, pose);
  const [scelti] = MeshoptSimplifier.simplifyWithAttributes(indici, pos, 3, dati, larghezza, pesi, estensibili(nodo, parte), 0, +scarto, unite ? ['ErrorAbsolute', 'LockBorder'] : ['ErrorAbsolute']);
  const [nuovo, quanti] = MeshoptSimplifier.compactMesh(scelti); // vertice vecchio -> nuovo, 2^32-1 se non serve più
  const tieni = (v, k) => {
    const r = new v.constructor(quanti * k);
    nuovo.forEach((a, i) => { if (a !== 0xffffffff) r.set(v.subarray(i * k, i * k + k), a * k); });
    return r;
  };
  parte.getIndices().setArray(quanti < 65535 ? Uint16Array.from(scelti) : scelti);
  P.setArray(tieni(pos, 3));
  N.setArray(breve(tieni(norm, 3))).setNormalized(true);
  C?.setType('VEC3').setArray(Uint16Array.from(tieni(colore, 3), x => Math.round(clamp(x) * 65535))).setNormalized(true);
  for (const s of altri) {
    const a = parte.getAttribute(s), v = tieni(a.getArray(), a.getElementSize());
    if (s.startsWith('WEIGHTS')) a.setArray(ottavi(v)).setNormalized(true); else a.setArray(v);
  }
  for (const s of parte.listSemantics()) if (/^(TANGENT|_)/.test(s)) parte.setAttribute(s, null); // le tangenti le ricava lo shader
  forme.forEach((f, i) => {
    f.getAttribute('POSITION').setArray(tieni(spostamenti[i], 3));
    const n = f.getAttribute('NORMAL');
    const dn = tieni(n.getArray(), 3);
    if (dn.every(x => Math.abs(x) <= 1)) n.setArray(breve(dn)).setNormalized(true); else n.setArray(dn); // le ali che si aprono superano 1
    // dove la forma non muove quasi nulla bastano i vertici che si spostano
    for (const a of [f.getAttribute('POSITION'), n]) {
      const v = a.getArray();
      let fermi = 0;
      for (let j = 0; j < v.length; j += 3) if (!v[j] && !v[j + 1] && !v[j + 2]) fermi++;
      a.setSparse(fermi > quanti * .4);
    }
  });
  prima += indici.length / 3;
  dopo += scelti.length / 3;
  console.log(nodo.getName().padEnd(20), indici.length / 3, '→', scelti.length / 3);
}
await doc.transform(resample(), prune()); // via anche i fotogrammi che non cambiano nulla
const leggero = Buffer.from(await io.writeBinary(doc));
fs.writeFileSync(uscita, `${TESTA}${nome}=${JSON.stringify([ossa, leggero.toString('base64')])};`);
console.log(`${prima} → ${dopo} triangoli, ${(glb.length / 1e6).toFixed(1)} → ${(leggero.length / 1e6).toFixed(1)} MB`);
