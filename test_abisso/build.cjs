const fs = require('node:fs');
const {join} = require('node:path');
const root = join(__dirname,'..');
const index = fs.readFileSync(join(root,'index.html'),'utf8');
const models = [
  ['Reg','Lerkel','reg-made-in-abyss-highpoly-5b2a8b61c7ab414f97100977fe97f569','by-nc'],
  ['Bondrewd','Gh4xt3r','bondrewd-4ce7df89b9614a22bd8ba1eaa410a13a','by'],
  ['Faputa','kopsinz','faputa-made-in-abyss-animatable-bf23cc901cad47e18bb12bfa2d4a37a7','by']
];
const credits = '<section id="crediti3d" aria-label="Crediti dei modelli 3D">' +
  models.map(([name,author,slug,license]) => `<div>
    <a href="https://sketchfab.com/3d-models/${slug}" target="_blank" rel="noopener noreferrer" aria-label="Modello di ${name} su Sketchfab, autore ${author}">${author}</a>
    <a href="https://creativecommons.org/licenses/${license}/4.0/" target="_blank" rel="noopener noreferrer">CC ${license.toUpperCase()}</a>
  </div>`).join('') + '</section>';
const peaceful = `<div class="opzioni-prova">
  <label class="prova-libera"><input type="checkbox" id="senzaNemici"> Allenamento con manichini</label>
  <label class="prova-libera"><input type="checkbox" id="senzaRicarica"> Ricarica istantanea <small>Energia sempre piena</small></label>
</div>`;
const style = `#menu{justify-content:safe center}
.opzioni-prova{display:flex;flex-wrap:wrap;gap:8px 20px}
.prova-libera{display:flex;align-items:center;gap:9px;color:#ffe9bd;cursor:pointer;align-self:flex-start}
.prova-libera input{width:18px;height:18px;accent-color:#ffc477;cursor:pointer}
.prova-libera small{color:#bfe6e2}
#crediti3d{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:-1vh}
#crediti3d div{padding:0 12px;display:flex;flex-wrap:wrap;gap:3px 8px;align-items:baseline}
#crediti3d a{font-size:14px;color:#ffe9bd;text-underline-offset:3px}
#crediti3d a+a{font-size:11px;color:#bfe6e2;white-space:nowrap}
#crediti3d a:is(:hover,:focus-visible){color:white}`;
const test = index.replace('<h1>Sottomarea</h1>', '<h1>Abisso</h1>')
  .replace(/<p class="sub">[^<]*<\/p>/,'<p class="sub">Modelli Sketchfab · Materiali e animazioni adattati, avambracci di Reg modificati</p>')
  .replace('</style>',style+'</style>')
  .replace('<div class="row"><button id="play"',match=>peaceful+match)
  .replace('<div id="cards"></div>',match=>match+credits)
  .replace('<h2>In pausa</h2>', '<h2>In pausa</h2><label style="position:fixed;left:20px;bottom:20px;display:flex;align-items:center;gap:8px;cursor:pointer;color:#fff2ce;background:#102634bd;padding:10px 14px;border-radius:6px"><input id="foto" type="checkbox" style="width:18px;height:18px;accent-color:#ffd469">Modalità foto <small>· Esc per uscire</small></label>')
  .replace('</style>', 'body.foto> :not(canvas:first-child){display:none!important}body.foto,body.foto canvas{cursor:none!important}</style>')
  .replace('<title>Sottomarea','<title>Prova Abisso')
  .replace('for(const f of [\'js/util\'', "window.abisso={};for(const f of ['js/util'")
  .replace("'grafica/js/selva']", "'grafica/js/selva','test_abisso/brina','test_abisso/ottone','test_abisso/sciro','test_abisso/posa','test_abisso/sfera','test_abisso/inceneritore','test_abisso/sovraccarico','test_abisso/cavo','test_abisso/allenamento','test_abisso/far_caress','test_abisso/cast']")
  .replace('await caricaArte();init();','await caricaArte();await avviaAbisso();init();');
if (![peaceful,credits,style,'window.abisso={}',"test_abisso/cast",'await avviaAbisso()'].every(s=>test.includes(s))) throw Error('Struttura della pagina di prova cambiata');
fs.writeFileSync(join(root,'prova_abisso.html'),test);


