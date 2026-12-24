# Sottomarea

Gioco 3D originale a ondate (Three.js, script classici, si apre da `index.html`). Personaggi, creature e mondo sono nostri: non avvicinarli a opere esistenti.

- `index.html` carica `js/` (regole, comandi, mosse, nemici) e poi `grafica/js/`, che sostituisce modelli, mondo ed effetti: `stile.js` (Brina, arena, atmosfera, effetti), `modelli.js` (Madre Ottone, Sciro, creature). I modelli e il mondo definiti in `js/models.js` e `js/world.js` sono quindi in gran parte coperti.
- `grafica/js/zone.js`: le sei zone attorno alla città (blocchi, arredo, piante), correnti ascensionali, mappa in alto a destra, nomi dei luoghi, creature bloccate che riemergono. Raggio dell'arena: `RA` in `stile.js`; griglia: `NX`, `NY` in `js/world.js`.
- `grafica/js/esplora.js`: mondo della modalità Esplora (quattro ripiani, volume a celle `T`, luce calcolata `D`, superfici per blocchi, decorazioni `K`/`DECO`, zone `Z`). `esplora_gioco.js`: regole, salvataggio (`sottomarea_esplora`), mappa, e gli adattatori di `World`/`Game` attivi solo con `World.aperto`. `NX`/`NY` cambiano con la modalità.
- `grafica/blender/`: sorgenti dei modelli. Dopo una modifica: `blender -b --factory-startup -P grafica/blender/<brina|ottone|sciro>.py`, oppure `creature.py -- <lanternaio|spacca|tessi|campanaro>`. Scrivono in `grafica/js/`.
- `grafica/arte/`: tavole dipinte. `prepara.py -- <nomi>` le ripulisce, `node grafica/impacchetta.js` le incorpora.
- `prove/prova.js`: strumenti di prova da caricare a mano nella pagina (`nuova`, `vai`, `foto`, `pilota`; per Esplora `entra`, `scena`). Non fa parte del gioco.
- `vecchio/`: versione precedente, giocabile. Non modificarla.
- Blender: `C:\Program Files\Blender Foundation\Blender 4.5\blender.exe`, usato da riga di comando.
- Arte e suoni generati: leggere `docs/rfab-api.md` prima di usarli (chiave in `.env`, tetto di spesa, niente telefonate).
