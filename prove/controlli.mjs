/* Controlli automatici: aprono il gioco vero in un Edge senza finestra e ne verificano le mosse.
     node prove/controlli.mjs            tutti, in parallelo (circa mezzo minuto)
     node prove/controlli.mjs reg faputa solo quelli indicati
   Con PAGINA=dist/abisso.html provano la versione in un unico file, senza rete.
   Ogni file di prove/controlli/ è uno script eseguito nella pagina dopo comuni.js. */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const EDGE = process.env.EDGE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const QUI = path.dirname(fileURLToPath(import.meta.url)), CARTELLA = path.join(QUI, 'controlli');
const PAGINA = pathToFileURL(process.env.PAGINA ? path.resolve(process.env.PAGINA) : path.join(QUI, '..', 'index.html')).href;
const SENZA_RETE = process.env.PAGINA ? ['--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1'] : [];
const attendi = ms => new Promise(r => setTimeout(r, ms));
const leggi = nome => fs.readFileSync(path.join(CARTELLA, nome + '.js'), 'utf8');

async function collega(porta) {
  for (let i = 0; i < 60; i++) {
    await attendi(300);
    try {
      const pagine = await (await fetch(`http://127.0.0.1:${porta}/json`)).json(), pagina = pagine.find(p => p.url.startsWith('file:'));
      if (pagina) return new WebSocket(pagina.webSocketDebuggerUrl);
    } catch { /* il browser sta ancora partendo */ }
  }
  throw new Error('Edge non risponde');
}

async function esegui(nome, porta) {
  const profilo = fs.mkdtempSync(path.join(os.tmpdir(), 'abisso-'));
  const edge = spawn(EDGE, ['--headless=new', '--remote-debugging-port=' + porta, '--user-data-dir=' + profilo, '--window-size=1280,720', '--mute-audio', ...SENZA_RETE, PAGINA], { stdio: 'ignore' });
  const errori = [], risposte = new Map();
  let ws, id = 0;
  const chiama = (method, params = {}) => new Promise(r => { risposte.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const valuta = async codice => {
    const { result } = await chiama('Runtime.evaluate', { expression: `(async()=>{${codice}})()`, awaitPromise: true, returnByValue: true, userGesture: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  };
  try {
    ws = await collega(porta);
    await new Promise(r => { ws.onopen = r; });
    ws.onmessage = ({ data }) => {
      const m = JSON.parse(data);
      if (m.id) { risposte.get(m.id)?.(m); risposte.delete(m.id); }
      else if (m.method === 'Runtime.exceptionThrown') errori.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    };
    await chiama('Runtime.enable');
    let pronto = false;
    for (let i = 0; i < 90 && !pronto; i++) {
      await attendi(500);
      pronto = await valuta("return typeof G !== 'undefined' && G.state === 'menu' && !!G.player && !document.getElementById('load')");
    }
    if (!pronto) throw new Error('il gioco non si carica. ' + errori.join('\n'));
    const esito = await valuta(leggi('comuni') + '\n' + leggi(nome) + '\nreturn ESITI;');
    if (errori.length) throw new Error('errori nella pagina: ' + errori.join('\n'));
    return esito;
  } finally {
    if (ws?.readyState === 1) { chiama('Browser.close'); await attendi(500); }
    edge.kill();
    await attendi(300);
    try { fs.rmSync(profilo, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* file ancora in uso */ }
  }
}

const scelti = process.argv.slice(2);
const nomi = scelti.length ? scelti : fs.readdirSync(CARTELLA).map(f => path.parse(f).name).filter(n => n !== 'comuni');
const PORTA = 9400 + process.pid % 2000 * 10; // porte diverse a ogni lancio: due serie insieme non si disturbano
await Promise.all(nomi.map(async (nome, i) => {
  try {
    const esiti = await esegui(nome, PORTA + i);
    console.log(`OK ${nome}\n` + esiti.map(e => '   ' + e).join('\n'));
  } catch (e) {
    console.log(`ERRORE ${nome}\n   ${e.message}`);
    process.exitCode = 1;
  }
}));
process.exit();
