# Abisso

Gioco 3D a ondate (Three.js, script classici, si apre da `index.html`) con Reg, Bondrewd e Faputa di Made in Abyss. Progetto di fan non commerciale, licenza in `LICENSE.md`. Creature, mondo e interfaccia vengono da Sottomarea, il gioco originale da cui è nato.

Versioni recuperabili, come tag git: `sottomarea` (gioco originale con Brina, Madre Ottone, Sciro e Scheggia, e il suo CLAUDE.md) e `prova-abisso` (la prova dei personaggi prima del riordino), `storico-abisso` (le versioni intermedie di quella prova: un commit per ogni vecchio zip di `prove/`). Per vederne un file: `git show prova-abisso:test_abisso/cast.js`.

## Personaggi

- `js/player.js`: `Player`, la base comune (movimento, salti, scatto, pareti, energia, mira, danni) e `Shots`. Ogni personaggio è una sottoclasse che ridefinisce i ganci segnati nella classe; `CHARS.<id>` ne dà scheda, comandi, classe e modello; `Player.crea(id)` la istanzia. Niente funzioni che avvolgono metodi altrui: si ridefinisce il metodo e si chiama `super`. I file di mosse aggiunti con `Object.assign(Reg.prototype, …)` non possono usare `super`.
- `personaggi/corpo3d.js`: `Corpo3D`, il modello GLB guidato dai giunti del gioco (`rig.j`), con cloni, materiali e liberazione della memoria; `IK` per gli arti. `modello.js` contiene ossa e GLB in base64: non aprirlo intero, è una riga da molti MB.
- `personaggi/reg/`: `reg.js` classe e comandi, `corpo.js` posa, `presa.js` braccia estensibili (stati di `hook` descritti in testa), `cavo.js` disegno dei cavi, `parete.js`, `sovraccarico.js`, `inceneritore.js` (stati di `sparo` in testa), `sfera.js`.
- `personaggi/bondrewd/`: `bondrewd.js`, `corpo.js`, `far_caress.js` (fasi: ugello, volo, spinta, aperta, stretta, staccata).
- `personaggi/faputa/`: `faputa.js`, `corpo.js` (passo a sei zampe), `parete.js` (pareti e soffitti), `posa.js` (generata).
- `personaggi/sorgenti/`: script Blender che generano `modello.js` e `posa.js` dai .blend in `~/Downloads/models` (mai modificarli). `export.py` e `posa.py` scrivono nel gioco, `diag.py` e `arms_test.py` controllano; con `USCITA=<cartella>` scrivono altrove.
- Attribuzioni e licenze Sketchfab stanno sotto le schede del menu, in `index.html`: vanno conservate. Il modello di Reg è CC BY-NC.
- Reg e Faputa sono bambini: sempre coperti, mai sessualizzati.
- Rinviata, da non fare senza che venga chiesta: la modalità fantasma di Faputa. Prima di iniziarla chiedere i dettagli.

## Gioco e mondo

- `index.html` carica `js/` (regole, comandi, nemici), poi `grafica/js/`, poi `personaggi/`. `grafica/js/stile.js` (arena, atmosfera, effetti) e `modelli.js` (creature) sostituiscono modelli e mondo di `js/models.js` e `js/world.js`, che sono quindi in gran parte coperti.
- `js/vista.js`: `Vista`, tutto ciò che la telecamera fa oltre a inseguire (zoom, orbita libera, apertura sulla sfera, modalità foto). `js/allenamento.js`: manichini e ricarica istantanea.
- `grafica/js/zone.js`: le sei zone attorno alla città (blocchi, arredo, piante), correnti ascensionali, mappa in alto a destra, nomi dei luoghi, creature bloccate che riemergono. Raggio dell'arena: `RA` in `stile.js`; griglia: `NX`, `NY` in `js/world.js`.
- `grafica/js/esplora.js`: mondo della modalità Esplora (quattro ripiani, volume a celle `T`, luce calcolata `D`, superfici per blocchi, decorazioni `K`/`DECO`, zone `Z`). `esplora_gioco.js`: regole, salvataggio (`sottomarea_esplora`), mappa, e gli adattatori di `World`/`Game` attivi solo con `World.aperto`. `NX`/`NY` cambiano con la modalità.
- I mondi di Esplora sono due oggetti: `Massiccio` (`esplora.js`) e `Selva` (`selva.js`); `Esplora` è un `let` che indica quello attivo. `Mondi.L` li elenca nella schermata di scelta; ognuno ha la sua `chiave` di salvataggio. Un mondo nuovo deriva da `Object.create({ ...Massiccio })`, mai dal Massiccio vivo: ne erediterebbe `pronto`, volume e scena. Si ridefiniscono `genera`, `posti`, `contorno`, `glsl`, `luce`, `fauna`, `pulviscolo`, `dopo` e le tabelle `DECO`, `LUCI`, `TINTA` (ricolora gli strati di texture), `SAT`.
- `grafica/js/forme_selva.js`: specie della Selva, registrate in `Forme.TAB`; `Forme.tesa` genera una liana tesa tra due punti. Le misure per la semina stanno in `K`, in testa a `selva.js`.
- `grafica/js/forme.js`: piante, arredi e cornici come modelli 3D generati da codice. `Forme.geo(nome, 0|1)` (vicino/lontano), `Forme.mat(nome, luce)`; tabella `TAB` per vento, dissolvenza e luce propria. Niente cartonati incrociati: una specie nuova si aggiunge qui.
- `grafica/js/edifici.js`: superficie degli edifici rompibili. Collisioni e scavo restano su celle da 2 unità; la forma visibile è un campo continuo a 4 campioni per cella (`Edifici.forma`). Tipi: 1 roccia, 2 pietra, 3 sale, 4 legno, 5 corallo, 6 fregio, 7 tegole, 8 intonaco (nell'arena `VT` in `stile.js` li traduce dai tipi dei blocchi). `Crolli`: i pezzi senza appoggio cadono interi e si frantumano. Le tegole si reggono anche in diagonale (`DG`).
- `js/comandi.js`: `Input` (tastiera, mouse, controller) e pannello `Comandi`. Azioni in `AZIONI`, salvate in `sottomarea_comandi`. Nei testi a schermo scrivere `{azione}` e passarli a `Input.testo`, mai il nome di un tasto.
- `js/tocco.js`: `Tocco`, comandi per schermi tattili (levetta, vista, pulsanti ricavati dalle caselle di `#skills`). Il primo elemento di ogni voce di `moves` è il nome breve scritto sul pulsante; `Input.agisci(azione)` e `Input.tiene(azione)` valgono per ogni dispositivo. Stili `body.tocco` in `index.html`.
- `js/oggetti.js`: `Massi` (blocchi posati o lanciati che tornano nel mondo con `World.posa`; `World.restore`/`Esplora.ripara` li tolgono).
- `grafica/blender/`: sorgenti dei modelli di Sottomarea. Il gioco usa ancora le creature: `blender -b --factory-startup -P grafica/blender/creature.py -- <lanternaio|spacca|tessi|campanaro>`, scrive in `grafica/js/`. I personaggi originali, con sorgenti, tavole e volti, sono solo nel tag `sottomarea`.
- `grafica/arte/`: tavole dipinte. `prepara.py -- <nomi>` le ripulisce, `node grafica/impacchetta.js` le incorpora.
- `prove/prova.js`: strumenti di prova da caricare a mano nella pagina (`nuova`, `vai`, `foto`, `pilota`; per Esplora `entra(id, mondo)`, `scena`; `vetrina` mostra i modelli di forme.js). Non fa parte del gioco.
- `node prove/controlli.mjs [nomi]`: controlli automatici sul gioco vero, in un Edge senza finestra (circa mezzo minuto). Uno script per argomento in `prove/controlli/`. Da lanciare dopo ogni modifica a personaggi, comandi o telecamera.
- `node prove/costruisci.mjs`: gioco in un unico file che funziona senza rete, `dist/abisso.html` (non versionato). Uno script nuovo va aggiunto solo all'elenco in `index.html`. Prova: `PAGINA=dist/abisso.html node prove/controlli.mjs`.
- Repo git locale (nessun remoto): niente cartelle di backup, fare commit a ogni modifica compiuta.
- Blender: `C:\Program Files\Blender Foundation\Blender 4.5\blender.exe`, usato da riga di comando.
- Arte e suoni generati: leggere `docs/rfab-api.md` prima di usarli (chiave in `.env`, tetto di spesa, niente telefonate).
