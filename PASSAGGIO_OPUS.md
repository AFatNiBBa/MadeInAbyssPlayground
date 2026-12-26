# Abisso · passaggio a Opus

> **Completato il 26 dicembre 2026.** Il gioco principale è `index.html`; la prova e il generatore citati qui sotto sono nel tag git `prova-abisso`. La struttura attuale è descritta in `CLAUDE.md`. Resta rinviato il punto 6.

Porta in bella copia le modifiche di Made in Abyss nella versione principale. Usa come riferimento giocabile `prova_abisso.html`. I punti 1–5 sono stati provati e approvati dall’utente. **Il punto 6, modalità fantasma di Faputa, è rinviato.** Non implementarlo ora. Fai un backup tra le modifiche come richiesto dall’utente.

## Stato verificato prima del passaggio

- `index.html` avvia ancora Sottomarea. `CLAUDE.md` descrive il progetto originale. Conserva una versione recuperabile dell’originale, compresi i suoi modelli e crediti.
- `test_abisso/build.cjs` parte dall’index corrente e genera esattamente il contenuto attuale di `prova_abisso.html`. Le differenze sono intenzionali. L’HTML di prova carica script esterni e da solo non basta.
- Backup (ora nel tag git `storico-abisso`) verificato file per file in `prove/abisso_pre_opus_20261226_073242.zip`. Contiene entrambe le pagine, js, grafica, test_abisso, docs e Anteprima_materiali. Per ripristinare, estrai in una cartella separata conservando i percorsi.

## Come integrare

1. Prima di cambiare l’index, conserva una prova funzionante per il confronto. Dopo la promozione, aggiorna o ritira il generatore. Le sue sostituzioni cercano il vecchio HTML e potrebbero duplicare controlli o inizializzazione. Mantieni l’avvio locale con script classici.
2. Usa `build.cjs` come elenco delle differenze HTML, CSS, crediti e ordine di caricamento. Dopo gli script di grafica, la prova carica da `test_abisso/` brina, ottone, sciro, posa, sfera, inceneritore, sovraccarico, cavo, allenamento, far_caress e cast. Inizializza `window.abisso` prima dei modelli. La sequenza finale è `await caricaArte(); await avviaAbisso(); init();`.
3. Parti da `test_abisso/cast.js`. Collega schede, modelli, animazioni, camera, comandi e mosse. Gli ID interni sono `brina` per Reg, `ottone` per Bondrewd e `sciro` per Faputa. Conserva i riferimenti esistenti o aggiornali insieme. Molte funzioni avvolgono metodi già definiti da js e grafica. Quando le integri direttamente, rimuovi il relativo aggancio per evitare doppi aggiornamenti, input duplicati e risorse non liberate.
4. Conserva le attribuzioni Sketchfab, i link e le licenze indicati nel generatore, incluso CC BY-NC per il modello di Reg. Verifica i percorsi dei dati e dei test dopo eventuali spostamenti. Aggiorna la documentazione finale. `test_abisso/PROVE.md` è un diario parziale e il suo punto 4 è già stato provato.

## Controlli di parità

- **Reg** — Inceneritore normale mantenibile, fulmini, nuvolette in movimento e alone giallo sfumato. Nessun vecchio cannone su G. R attiva il sovraccarico, F usa la sfera. Verifica partenza da terra, espansione, collasso e ripristino della camera.
- **Movimento e cavi** — Balzi lunghi, slancio con Spazio anche senza parete, posa orientata sul muro e spirali che si allargano con attacco primario. E lega o si aggancia anche a terra. Q accorcia, C raggiunge, V afferra e lancia, Z/X regolano la lunghezza. Salto e scatto conservano la presa. Prova trascinamento dei leggeri, oscillazione sui pesanti, sollevamento da parete, pugni sopra un nemico e oggetti nelle mani.
- **Bondrewd** — Far Caress sostituisce la vecchia cattura. E apre la mano ed estende l’ugello dalla manica. La rete scura spinge il bersaglio a terra o contro un muro. Seconda E comprime e stacca. La rete rimane visibile e il timer parte al distacco, 4,5 s o 1,5 sui boss. Controlla che le pieghe posteriori restino nascoste.
- **Faputa** — Conserva l’accucciata prima del movimento, i balzi e le animazioni delle quattro braccia.
- **Interfaccia** — Allenamento con manichini, ricarica istantanea, orbita e mira, pulsante Modalità foto in pausa. La foto nasconde HUD, menu e oscuramento mantenendo la scena ferma. Esc o clic riporta alla pausa.

## Verifica

I quattro test Node passavano prima del passaggio. Eseguili dalla radice e aggiorna gli eventuali percorsi interni se sposti le sorgenti.

```powershell
node test_abisso/check_reg.cjs
node test_abisso/check_sfera.cjs
node test_abisso/check_far_caress.cjs
node test_abisso/check_faputa.cjs
```

I test simulano parte del gioco. Confronta anche le due pagine in gioco, con e senza manichini, in arena ed Esplora. Verifica cambio personaggio, ritorno al menu e riavvio senza residui di rete, cavi o stati della camera. Segnala all’utente cosa hai verificato e quali differenze rimangono.
