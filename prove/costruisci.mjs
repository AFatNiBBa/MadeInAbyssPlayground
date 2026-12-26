/* Costruisce il gioco in un unico file HTML che funziona anche senza rete:
     node prove/costruisci.mjs [uscita.html]      (predefinita: dist/abisso.html)
   Three.js viene scaricato dagli stessi indirizzi usati da index.html e incorporato con i suoi moduli. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RADICE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const USCITA = path.resolve(process.argv[2] || path.join(RADICE, 'dist', 'abisso.html'));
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
const caricatori = [...fs.readFileSync(path.join(RADICE, 'personaggi/corpo3d.js'), 'utf8').matchAll(/import\('(three\/[^']+)'\)/g)].map(m => m[1]);
await Promise.all(['three', ...composizione.map(n => `three/addons/postprocessing/${n}.js`), ...caricatori].map(incorpora));
sostituisci(mappa, `<script type="importmap">${JSON.stringify({ imports: moduli })}</script>`);

// ---- script del gioco: restano testo finché Three.js non è pronto, poi partono nello stesso ordine ----
const testi = file.map(f => {
  const codice = fs.readFileSync(path.join(RADICE, f + '.js'), 'utf8').replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
  return `<script type="text/plain" data-file="${f}">${codice}\n//# sourceURL=${f}.js\n</script>`;
});
sostituisci("s.src=f+'.js';s.onload=ok;s.onerror=()=>no(new Error('File mancante: '+f+'.js'));document.body.appendChild(s)",
  "const t=document.querySelector('[data-file=\"'+f+'\"]');if(!t)return no(new Error('Parte mancante: '+f));s.textContent=t.textContent;t.remove();document.body.appendChild(s);s.remove();setTimeout(ok)");
sostituisci('Avvio non riuscito. Serve una connessione a Internet per caricare il motore 3D.', 'Avvio non riuscito: prova con un browser aggiornato.');
sostituisci('<script>\n(async()=>', testi.join('\n') + '\n<script>\n(async()=>');

fs.mkdirSync(path.dirname(USCITA), { recursive: true });
fs.writeFileSync(USCITA, html);
console.log(USCITA, (fs.statSync(USCITA).size / 1e6).toFixed(1), 'MB,', file.length, 'script,', Object.keys(moduli).length, 'moduli di Three.js');
