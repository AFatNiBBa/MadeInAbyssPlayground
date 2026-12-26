# Reality Fabricator (rfab.ai): immagini, suoni, video

- Base URL: `https://api.rfab.ai`. Documentazione completa: https://rfab.ai/llms-full.txt (leggere la parte che serve prima di iniziare un lavoro).
- Autenticazione: header `X-API-Key`, valore nella variabile `RFAB_API_KEY` del file `.env` (escluso da git). Non scrivere mai la chiave altrove.
- Al servizio va solo il testo del lavoro (prompt) ed eventuali immagini generate per il gioco. Mai codice, contenuto di file, password o dati privati.

## Regole di spesa
- 50.000 token = 1 $. Saldo: `GET /api/tokens/balance`.
- **Tetto totale approvato: 2,80 $ (140.000 token)**, applicato da `grafica/genera.js`. Un'immagine costa circa 2.400 token. Chiedere all'utente prima di superarlo; avvisarlo se il saldo sta finendo.

## Contenuti
Solo il mondo originale di Sottomarea (Brina, Madre Ottone, Sciro, creature nostre). Nei prompt niente nomi di anime, studi, artisti o personaggi esistenti.

## Immagini
- `POST /api/image-generation/generate` `{ prompt, modelId: "openai:gpt-image-2", width, height, async: true }`, poi `GET /api/image-generation/job/:jobId` fino a `completed`. URL permanenti.
- Non indicare `quality`: il livello predefinito basta. Per migliorare cambiare prompt o modello (`GET /api/image-generation/models`).
- Sprite e risorse: `{ style: "pixel-art" }` o `{ style: "game-assets" }`; `alphaRegion` per cornici HUD con finestra trasparente; `POST /api/image-generation/isolate-figure` per ritagli trasparenti.
- Un solo paragrafo di stile (e uno per personaggio) all'inizio di ogni prompt della serie.
- Testate: generare più grande e ritagliare, mai stirare. Testi e pulsanti: scritte in HTML sopra l'immagine.
- Animazioni di caricamento: "Transparent Looping Animation" nella documentazione (verde, ffmpeg, `.webm`).

## Altro
- Video: `POST /api/image-generation/generate-video` `{ imageUrl, prompt, duration }`, modello predefinito, stesso polling (`result.videoUrl`). Descrivere solo ciò che si muove; "camera locked" per camera ferma. Riferimenti: `videoUrls` / `audioUrls`.
- Suoni: `POST /api/tools/sound-effect` `{ text, seconds, loop }`, 200 token al secondo.
- Guardare un video: `POST /api/tools/watch-video` `{ videoUrl, question }`.
- MCP: `https://api.rfab.ai/api/mcp` con la chiave come Bearer token.
- Personaggio coerente: `GET /api/character-lab/guide`, `POST /api/character-lab/labs`, `POST /labs/<id>/run {}` (circa 1 $).
- Modello VTuber 2.5D: `GET /api/cutelab/guide`, prezzi da `GET /api/cutelab/estimate` da mostrare prima, `POST /api/cutelab/jobs`; il rig (`/jobs/<id>/rig`) solo dopo l'ok dell'utente.
- Scaricare video: `POST /api/downloader/jobs`. Montaggio: `GET /api/video-editor/guide`, `/transcribe`, `/cut`.

## Telefonate
L'utente non vuole telefonate.
