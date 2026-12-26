/* Costruisce il gioco in un unico file HTML che funziona anche senza rete:
     npm run unico                                (compila e costruisce)
     node prove/costruisci.mjs [uscita.html]      (predefinita: dist/abisso.html, dal codice già compilato in build/)
   Three.js viene scaricato dagli stessi indirizzi usati da index.html e incorporato con i suoi moduli.
   Le parti sono compresse (gzip, senza perdita) e si aprono all'avvio: il file resta sotto i 30 MB. */
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const RADICE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const USCITA = path.resolve(process.argv[2] || path.join(RADICE, 'dist', 'abisso.html'));
// dati generati al loro posto, codice compilato in build/ (npm run build), come in index.html
const percorso = f => path.join(RADICE, /\/(arte|m_\w+|modello|posa)$/.test(f) ? '' : 'build', f + '.js');
let html = fs.readFileSync(path.join(RADICE, 'index.html'), 'utf8');
const sostituisci = (da, a) => {
  if (html.split(da).length !== 2) throw new Error('index.html è cambiato, non trovo: ' + String(da).slice(0, 80));
  html = html.replace(da, () => a);
};

// ---- moduli di Three.js: ogni import relativo diventa un nome della importmap ----
const mappa = html.match(/<script type="importmap">(.*?)<\/script>/)[0];
const { imports } = JSON.parse(mappa.replace(/<\/?script[^>]*>/g, ''));
const indirizzo = nome => imports[nome] || imports['three/addons/'] + nome.slice('three/addons/'.length);
const moduli = {};
async function incorpora(nome) {
  if (nome in moduli) return;
  moduli[nome] = '';
  const url = indirizzo(nome), r = await fetch(url);
  if (!r.ok) throw new Error(url + ': ' + r.status);
  let testo = await r.text();
  const figli = [];
  testo = testo.replace(/(\bfrom\s*|\bimport\s*)(['"])([^'"\n]+)\2/g, (tutto, prima, q, da) => {
    if (!/^(\.|three)/.test(da)) return tutto;
    const figlio = da.startsWith('.') ? nomeDi(new URL(da, url).href) : da;
    figli.push(figlio);
    return `${prima}'${figlio}'`;
  });
  moduli[nome] = 'data:text/javascript;base64,' + Buffer.from(testo).toString('base64');
  await Promise.all(figli.map(incorpora));
}
const nomeDi = url => url.startsWith(imports['three/addons/']) ? 'three/addons/' + url.slice(imports['three/addons/'].length) : url === imports.three ? 'three' : (imports['nucleo/' + path.basename(url)] = url, 'nucleo/' + path.basename(url));
const composizione = html.match(/\[('EffectComposer'[^\]]*)\]/)[1].match(/\w+/g);
const file = html.match(/for\(const f of \[([^\]]*)\]\)/)[1].match(/[\w/]+/g);
const caricatori = [...fs.readFileSync(percorso('personaggi/corpo3d'), 'utf8').matchAll(/import\('(three\/[^']+)'\)/g)].map(m => m[1]);
await Promise.all(['three', ...composizione.map(n => `three/addons/postprocessing/${n}.js`), ...caricatori].map(incorpora));
sostituisci(mappa + '\n', '');

// ---- parti del gioco: compresse, si aprono e partono nello stesso ordine quando Three.js è pronto ----
const comprimi = dati => gzipSync(dati, { level: 9 }).toString('base64');
const raggruppa = b => {
  const n = b.length >> 2, r = Buffer.alloc(b.length); // la lunghezza di un GLB è sempre multipla di 4
  for (let i = 0; i < b.length; i++) r[(i & 3) * n + (i >> 2)] = b[i];
  return r;
};
const parti = file.flatMap(f => {
  const codice = fs.readFileSync(percorso(f), 'utf8').trim();
  const modello = f.match(/^personaggi\/(\w+)\/modello$/)?.[1];
  if (!modello) return [`<script type="text/plain" data-parte="${f}">${comprimi(codice + `\n//# sourceURL=${f}.js`)}</script>`];
  // il GLB si comprime molto meglio in binario, con i byte dei numeri raggruppati per posizione
  const [ossa, glb] = JSON.parse(codice.slice(codice.indexOf('=[') + 1, -1));
  return [`<script type="text/plain" data-parte="${f}">${comprimi(`(window.MODELLI_3D||(window.MODELLI_3D={})).${modello}=[${JSON.stringify(ossa)},null];`)}</script>`,
    `<script type="text/plain" data-glb="${modello}">${comprimi(raggruppa(Buffer.from(glb, 'base64')))}</script>`];
});
const apri = `
 const apri=async(q,come)=>{const t=document.querySelector(q);if(!t)throw new Error('Parte mancante: '+q);
  const b=Uint8Array.from(atob(t.textContent),c=>c.charCodeAt(0));t.remove();
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip')))[come]()};
 const mappa=document.createElement('script');mappa.type='importmap';mappa.textContent=await apri('[data-parte=three]','text');document.head.append(mappa);
 const glb=async n=>{const r=new Uint8Array(await apri('[data-glb="'+n+'"]','arrayBuffer')),b=new Uint8Array(r.length),m=r.length>>2;for(let i=0;i<r.length;i++)b[i]=r[(i&3)*m+(i>>2)];return b.buffer};`;
parti.push(`<script type="text/plain" data-parte="three">${comprimi(JSON.stringify({ imports: moduli }))}</script>`);
sostituisci('(async()=>{try{', '(async()=>{try{' + apri);
sostituisci(/await new Promise\(\(ok,no\)=>\{const s=document\.createElement\('script'\);.*?document\.body\.appendChild\(s\)\}\);/,
  `{const s=document.createElement('script');s.textContent=await apri('[data-parte="'+f+'"]','text');document.body.appendChild(s);s.remove()}
 for(const n in MODELLI_3D)MODELLI_3D[n][1]=await glb(n);`);
sostituisci("(window.POST?'Avvio non riuscito.':'Avvio non riuscito. Serve una connessione a Internet per caricare il motore 3D.')", "'Avvio non riuscito: prova con un browser aggiornato.'");
sostituisci('<script>\n(async()=>', parti.join('\n') + '\n<script>\n(async()=>');

fs.mkdirSync(path.dirname(USCITA), { recursive: true });
fs.writeFileSync(USCITA, html);
console.log(USCITA, (fs.statSync(USCITA).size / 1e6).toFixed(1), 'MB,', file.length, 'script,', Object.keys(moduli).length, 'moduli di Three.js');
