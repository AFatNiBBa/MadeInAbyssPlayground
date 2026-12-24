# Sottomarea

Gioco 3D originale a ondate (Three.js, script classici, si apre da `index.html`). Personaggi, creature e mondo sono nostri: non avvicinarli a opere esistenti.

- `index.html` carica `js/` (regole, comandi, mosse, nemici) e poi `grafica/js/`, che sostituisce modelli, mondo ed effetti: `stile.js` (Brina, arena, atmosfera, effetti), `modelli.js` (Madre Ottone, Sciro, creature). I modelli e il mondo definiti in `js/models.js` e `js/world.js` sono quindi in gran parte coperti.
- `grafica/js/zone.js`: le sei zone attorno alla città (blocchi, arredo, piante), correnti ascensionali, mappa in alto a destra, nomi dei luoghi, creature bloccate che riemergono. Raggio dell'arena: `RA` in `stile.js`; griglia: `NX`, `NY` in `js/world.js`.
- `grafica/js/esplora.js`: mondo della modalità Esplora (quattro ripiani, volume a celle `T`, luce calcolata `D`, superfici per blocchi, decorazioni `K`/`DECO`, zone `Z`). `esplora_gioco.js`: regole, salvataggio (`sottomarea_esplora`), mappa, e gli adattatori di `World`/`Game` attivi solo con `World.aperto`. `NX`/`NY` cambiano con la modalità.
- `grafica/js/forme.js`: piante, arredi e cornici come modelli 3D generati da codice. `Forme.geo(nome, 0|1)` (vicino/lontano), `Forme.mat(nome, luce)`; tabella `TAB` per vento, dissolvenza e luce propria. Niente cartonati incrociati: una specie nuova si aggiunge qui.
- `grafica/js/edifici.js`: superficie degli edifici rompibili. Collisioni e scavo restano su celle da 2 unità; la forma visibile è un campo continuo a 4 campioni per cella (`Edifici.forma`). Tipi: 1 roccia, 2 pietra, 3 sale, 4 legno, 5 corallo, 6 fregio, 7 tegole, 8 intonaco (nell'arena `VT` in `stile.js` li traduce dai tipi dei blocchi). `Crolli`: i pezzi senza appoggio cadono interi e si frantumano. Le tegole si reggono anche in diagonale (`DG`).
- `js/comandi.js`: `Input` (tastiera, mouse, controller) e pannello `Comandi`. Azioni in `AZIONI`, salvate in `sottomarea_comandi`. Nei testi a schermo scrivere `{azione}` e passarli a `Input.testo`, mai il nome di un tasto.
- `js/oggetti.js`: `Massi` (blocchi posati o lanciati che tornano nel mondo con `World.posa`; `World.restore`/`Esplora.ripara` li tolgono) e `Colla` (bava di Sciro, `collaT` sui nemici).
- `grafica/js/corpo.js`: pose con cinematica inversa. Brina appesa (`mode 'hang'`, `appesa` in `player.js`; `tiro` = braccio che spara), Sciro a sei zampe (`striscia`, `piega` per gli spigoli esterni, `nuova` per cambiare superficie).
- `grafica/blender/`: sorgenti dei modelli. Dopo una modifica: `blender -b --factory-startup -P grafica/blender/<brina|ottone|sciro>.py`, oppure `creature.py -- <lanternaio|spacca|tessi|campanaro>`. Scrivono in `grafica/js/`.
- `grafica/arte/`: tavole dipinte. `prepara.py -- <nomi>` le ripulisce, `node grafica/impacchetta.js` le incorpora.
- `prove/prova.js`: strumenti di prova da caricare a mano nella pagina (`nuova`, `vai`, `foto`, `pilota`; per Esplora `entra`, `scena`; `vetrina` mostra i modelli di forme.js). Non fa parte del gioco.
- Repo git locale (nessun remoto): la prima versione giocabile è il commit `9511da2`, niente cartelle di backup. Fare commit a ogni modifica compiuta.
- Blender: `C:\Program Files\Blender Foundation\Blender 4.5\blender.exe`, usato da riga di comando.
- Arte e suoni generati: leggere `docs/rfab-api.md` prima di usarli (chiave in `.env`, tetto di spesa, niente telefonate).
