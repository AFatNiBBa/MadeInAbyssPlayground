# Abisso

Gioco 3D a ondate, con una modalità esplorativa, fatto con Three.js. È un progetto amatoriale, gratuito e senza scopo di lucro.

**Progetto di fan non ufficiale.** Non è affiliato, approvato o sponsorizzato dagli autori o dai titolari dei diritti di *Made in Abyss*. Nomi e personaggi dell'opera appartengono ai rispettivi titolari, e questo repository non concede alcun diritto su di essi.

## Avvio

Con Node installato:

```
npm install
npm run build
```

Poi aprire `index.html` nel browser. Serve la connessione, perché Three.js viene caricato da jsDelivr. `npm run unico` crea invece `dist/abisso.html`, un unico file che funziona senza rete.

## Duelli e Splitjaw

Dal menu si può sostituire alle ondate un duello: un avversario alla volta, e quando muore ne arriva un altro della stessa specie. La vita infinita vale per entrambi e si cambia anche in pausa.

Il Crimson Splitjaw è sia personaggio sia nemico. Non salta e non scatta: tenendo premuto Alzati o Abbassati sceglie l'altezza del collo, che resta quella al rilascio. Più corpo poggia a terra, più corre. La frustata richiede il collo alzato e un appoggio stabile, e nelle correnti ascensionali sale da solo.

## Corpse Weeper

Anche lui è sia personaggio sia nemico. Vola tenendo premuto Vola finché ha energia, poi plana. Colpisce con gli artigli. La Picchiata, solo in volo, afferra le prede non troppo grosse e le porta via: ripetendola le lascia cadere, facendo male a loro e a chi sta sotto. La lingua è corta e serve a nutrirsi: ferisce la preda e cura. Il Richiamo imita una voce e attira chi la sente, senza altri effetti.

Da nemico caccia in coppia (tranne nei duelli): gira in cerchio dall'alto, si tuffa dove compare il segno e, se prende il giocatore, lo solleva. Ci si libera con uno scatto o colpendolo. È vulnerabile quando è posato a terra.

## Cosa viene da dove

| Parte | Origine | Licenza |
|---|---|---|
| Codice, mondo, creature e interfaccia | Questo progetto (parte del materiale è generata con IA) | [PolyForm Noncommercial 1.0.0](LICENSE.md) |
| Modello di Reg | [Lerkel, su Sketchfab](https://sketchfab.com/3d-models/reg-made-in-abyss-highpoly-5b2a8b61c7ab414f97100977fe97f569) | [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) |
| Modello di Bondrewd | [Gh4xt3r, su Sketchfab](https://sketchfab.com/3d-models/bondrewd-4ce7df89b9614a22bd8ba1eaa410a13a) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Modello di Faputa | [kopsinz, su Sketchfab](https://sketchfab.com/3d-models/faputa-made-in-abyss-animatable-bf23cc901cad47e18bb12bfa2d4a37a7) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Modelli dello Splitjaw e del Corpse Weeper | Generati con IA (GPT Astra 6.3) per questo progetto | [PolyForm Noncommercial 1.0.0](LICENSE.md) |
| Three.js | [three.js](https://github.com/mrdoob/three.js) | MIT |

I modelli usati dal gioco sono stati modificati: materiali e animazioni adattati al gioco, avambracci di Reg rifatti. Gli originali, solo rinominati, sono in `personaggi/sorgenti/blend/`, insieme ai sorgenti dello Splitjaw e del Corpse Weeper.

## Uso

Sono ammessi solo usi non commerciali, nei termini della licenza. Il progetto è fornito così com'è, senza garanzie. Chi lo riusa risponde dell'uso che ne fa e deve rispettare la legge, le licenze dei modelli e i diritti dei terzi.
