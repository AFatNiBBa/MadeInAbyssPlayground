# Abisso

Gioco 3D a ondate (Three.js, TypeScript compilato in script classici, si apre da `index.html`) con Reg, Bondrewd, Faputa, il Crimson Splitjaw e il Corpse Weeper di Made in Abyss. Progetto di fan non commerciale, licenza in `LICENSE.md`. Creature, mondo e interfaccia vengono da Sottomarea, il gioco originale da cui è nato.

Versioni recuperabili, come tag git: `sottomarea` (gioco originale con Brina, Madre Ottone, Sciro e Scheggia, e il suo CLAUDE.md) e `prova-abisso` (la prova dei personaggi prima del riordino), `storico-abisso` (le versioni intermedie di quella prova: un commit per ogni vecchio zip di `prove/`). Per vederne un file: `git show prova-abisso:test_abisso/cast.js`.

## TypeScript

- Si modificano i `.ts`, mai `build/`. Dopo ogni modifica `npm run build` (o `npm run watch`): il codice compilato va in `build/`, non versionato, ed è quello che `index.html` carica. Su una copia nuova: `npm install`, poi `npm run build`.
- Nessun `import`/`export` nei `.ts`: ogni file resta uno script globale, caricato nell'ordine dell'elenco in `index.html`.
- Restano `.js`, caricati dal loro posto, i dati generati: `arte`, `m_*`, `modello`, `posa`. I loro tipi sono in `tipi/dati.d.ts`.
- `tipi/`: `base.d.ts` forme dei dati, `oggetti.d.ts` oggetti globali (`G`, `World`, `Game`, `Mondo`…), `mosse.d.ts` metodi aggiunti a Reg e Faputa con `Object.assign`, `forme.d.ts` costruttore delle forme. Un campo o un metodo nuovo va dichiarato lì, altrimenti `tsc` lo segnala: è lo scopo.
- Evitare `any`. `strictNullChecks` è spento (circa 740 segnalazioni): un valore che può essere `null` non viene segnalato.
- `skipLibCheck` nasconde anche gli errori dentro `tipi/`: dopo averli modificati, `npx tsc --noEmit --skipLibCheck false` e guardare solo le righe che iniziano con `tipi`.

## Personaggi

- `js/player.ts`: `Player`, la base comune (movimento, salti, scatto, pareti, energia, mira, danni) e `Shots`. Ogni personaggio è una sottoclasse che ridefinisce i ganci segnati nella classe; `CHARS.<id>` ne dà scheda, comandi, classe e modello; `Player.crea(id)` la istanzia. Niente funzioni che avvolgono metodi altrui: si ridefinisce il metodo e si chiama `super`. I file di mosse aggiunti con `Object.assign(Reg.prototype, …)` non possono usare `super`.
- `personaggi/corpo3d.ts`: `Corpo3D`, il modello GLB guidato dai giunti del gioco (`rig.j`), con cloni, materiali e liberazione della memoria; `IK` per gli arti. `modello.js` contiene ossa e GLB in base64: non aprirlo intero, è una riga da molti MB.
- `personaggi/reg/`: `reg.ts` classe e comandi, `corpo.ts` posa, `presa.ts` braccia estensibili (stati di `hook` descritti in testa), `cavo.ts` disegno dei cavi, `parete.ts`, `sovraccarico.ts`, `inceneritore.ts` (stati di `sparo` in testa), `sfera.ts`.
- `personaggi/bondrewd/`: `bondrewd.ts`, `corpo.ts`, `far_caress.ts` (fasi: ugello, volo, spinta, aperta, stretta, staccata).
- `personaggi/faputa/`: `faputa.ts`, `corpo.ts` (passo a sei zampe), `parete.ts` (pareti e soffitti), `posa.js` (generata).
- `personaggi/splitjaw/`: personaggio e nemico con lo stesso corpo. `catena.ts` (`Catena`: 75 vertebre, postura, contatti, frustata, posa; senza scheletro nel GLB), `terreno.ts` (`Terreno`: gradini, discese, correnti; sostituisce `World.move` tramite `sposta`), `materiali.ts` (colori e shader), `corpo.ts` (`CorpoSplitjaw`, modello condiviso e riserva di corpi), `splitjaw.ts` (giocabile), `nemico.ts` (`SplitjawSelvatico`, stati in testa). Non usa `Corpo3D`: carica il modello con `CHARS.split.carica`.
- `personaggi/weeper/`: personaggio e nemico. `corpo.ts` (`CorpoWeeper`: scheletro, materiali e le pose di partenza prese dal GLB), `moto.ts` (`MotoWeeper`: tutto il movimento, calcolato da uno stato `ComandiWeeper` uguale per giocatore e nemico; ogni fotogramma riparte da `imposta`, quindi i ritocchi alle ossa non si accumulano; ritmo e ampiezza del passo in `falcata` e `appoggio`, del battito in `battuta`), `weeper.ts` (volo, lingua, raffica, richiamo, picchiata), `nemico.ts` (`WeeperSelvatico`: un metodo per ogni stato). Modello da `blend/weeper.blend` con `personaggi/sorgenti/weeper.py`.
- Ciò che distingue Splitjaw e Corpse Weeper nel codice comune passa da punti di estensione, mai da controlli sull'id: `sposta`, `sollevabile`, `disponibile` in `Player`; `ingresso`, `bersaglio`, `sposta`, `impegnato` in `Enemy`; `comuni` e `distanza` nella scheda.
- `personaggi/splitjaw/modello.js` si genera da `blend/splitjaw.blend` con `personaggi/sorgenti/splitjaw.py` (istruzioni in testa): raddrizza il corpo, che nel gioco è piegato da `Catena`, e come `weeper.py` chiama `alleggerisci.mjs` per ridurre i triangoli.
- `personaggi/sorgenti/`: script Blender che generano `modello.js` e `posa.js` dagli originali di Sketchfab in `blend/` (`reg`, `bondrewd`, `faputa`: mai modificarli né risalvarli; texture già incorporate, nessun file esterno). Con Blender 4.5.2 il risultato è identico byte per byte: prima `export.py`, poi `posa.py`, che legge il modello generato. `export.py` e `posa.py` scrivono nel gioco, `diag.py` e `arms_test.py` controllano; con `USCITA=<cartella>` scrivono altrove.
- Attribuzioni e licenze Sketchfab stanno sotto le schede del menu, in `index.html`: vanno conservate. Il modello di Reg è CC BY-NC.
- Reg e Faputa sono bambini: sempre coperti, mai sessualizzati.
- Rinviata, da non fare senza che venga chiesta: la modalità fantasma di Faputa. Prima di iniziarla chiedere i dettagli.

## Gioco e mondo

- `index.html` carica `js/` (regole, comandi, nemici), poi `grafica/js/`, poi `personaggi/`. `grafica/js/stile.ts` (arena, atmosfera, effetti) e `modelli.ts` (creature) sostituiscono modelli e mondo di `js/models.ts` e `js/world.ts`, che sono quindi in gran parte coperti.
- `js/vista.ts`: `Vista`, tutto ciò che la telecamera fa oltre a inseguire (zoom, orbita libera, apertura sulla sfera, modalità foto). `js/allenamento.ts`: manichini e ricarica istantanea. `js/duello.ts`: `Duello`, un avversario alla volta al posto delle ondate, vita infinita per entrambi (`Duello.immortali`).
- `grafica/js/zone.ts`: le sei zone attorno alla città (blocchi, arredo, piante), correnti ascensionali, mappa in alto a destra, nomi dei luoghi, creature bloccate che riemergono. Raggio dell'arena: `RA` in `stile.ts`; griglia: `NX`, `NY` in `js/world.ts`.
- `grafica/js/esplora.ts`: mondo della modalità Esplora (quattro ripiani, volume a celle `T`, luce calcolata `D`, superfici per blocchi, decorazioni `K`/`DECO`, zone `Z`). `esplora_gioco.ts`: regole, salvataggio (`sottomarea_esplora`), mappa, e gli adattatori di `World`/`Game` attivi solo con `World.aperto`. `NX`/`NY` cambiano con la modalità.
- I mondi di Esplora sono due oggetti: `Massiccio` (`esplora.ts`) e `Selva` (`selva.ts`); `Esplora` è un `let` che indica quello attivo. `Mondi.L` li elenca nella schermata di scelta; ognuno ha la sua `chiave` di salvataggio. Un mondo nuovo deriva da `Object.create({ ...Massiccio })`, mai dal Massiccio vivo: ne erediterebbe `pronto`, volume e scena. Si ridefiniscono `genera`, `posti`, `contorno`, `glsl`, `luce`, `fauna`, `pulviscolo`, `dopo` e le tabelle `DECO`, `LUCI`, `TINTA` (ricolora gli strati di texture), `SAT`.
- `grafica/js/forme_selva.ts`: specie della Selva, registrate in `Forme.TAB`; `Forme.tesa` genera una liana tesa tra due punti. Le misure per la semina stanno in `K`, in testa a `selva.ts`.
- `grafica/js/forme.ts`: piante, arredi e cornici come modelli 3D generati da codice. `Forme.geo(nome, 0|1)` (vicino/lontano), `Forme.mat(nome, luce)`; tabella `TAB` per vento, dissolvenza e luce propria. Niente cartonati incrociati: una specie nuova si aggiunge qui.
- `grafica/js/edifici.ts`: superficie degli edifici rompibili. Collisioni e scavo restano su celle da 2 unità; la forma visibile è un campo continuo a 4 campioni per cella (`Edifici.forma`). Tipi: 1 roccia, 2 pietra, 3 sale, 4 legno, 5 corallo, 6 fregio, 7 tegole, 8 intonaco (nell'arena `VT` in `stile.ts` li traduce dai tipi dei blocchi). `Crolli`: i pezzi senza appoggio cadono interi e si frantumano. Le tegole si reggono anche in diagonale (`DG`).
- `js/comandi.ts`: `Input` (tastiera, mouse, controller) e pannello `Comandi`. Azioni in `AZIONI`, salvate in `sottomarea_comandi`. Nei testi a schermo scrivere `{azione}` e passarli a `Input.testo`, mai il nome di un tasto.
- `js/tocco.ts`: `Tocco`, comandi per schermi tattili (levetta, vista, pulsanti ricavati dalle caselle di `#skills`). Il primo elemento di ogni voce di `moves` è il nome breve scritto sul pulsante; `Input.agisci(azione)` e `Input.tiene(azione)` valgono per ogni dispositivo. Stili `body.tocco` in `index.html`.
- `js/oggetti.ts`: `Massi` (blocchi posati o lanciati che tornano nel mondo con `World.posa`; `World.restore`/`Esplora.ripara` li tolgono).
- `grafica/blender/`: sorgenti dei modelli di Sottomarea. Il gioco usa ancora le creature: `blender -b --factory-startup -P grafica/blender/creature.py -- <lanternaio|spacca|tessi|campanaro>`, scrive in `grafica/js/`. I personaggi originali, con sorgenti, tavole e volti, sono solo nel tag `sottomarea`.
- `grafica/arte/`: tavole dipinte. `prepara.py -- <nomi>` le ripulisce, `node grafica/impacchetta.js` le incorpora.
- `prove/prova.js`: strumenti di prova da caricare a mano nella pagina (`nuova`, `vai`, `foto`, `pilota`; per Esplora `entra(id, mondo)`, `scena`; `vetrina` mostra i modelli di forme.js). Non fa parte del gioco.
- `npm run prova`, oppure `node prove/controlli.mjs [nomi]` dopo aver compilato: controlli automatici sul gioco vero, in un Edge senza finestra (circa mezzo minuto). Uno script per argomento in `prove/controlli/`. Da lanciare dopo ogni modifica a personaggi, comandi o telecamera.
- `npm run unico` (compila e lancia `prove/costruisci.mjs`): gioco in un unico file che funziona senza rete, `dist/abisso.html` (non versionato). Uno script nuovo va aggiunto solo all'elenco in `index.html`. Prova: `PAGINA=dist/abisso.html node prove/controlli.mjs`.
- Repo git con remoto pubblico `origin` (GitHub): niente cartelle di backup, fare commit a ogni modifica compiuta, push solo quando viene chiesto.
- Blender: `C:\Program Files\Blender Foundation\Blender 4.5\blender.exe`, usato da riga di comando.
- Arte e suoni generati: leggere `docs/rfab-api.md` prima di usarli (chiave in `.env`, tetto di spesa, niente telefonate).
