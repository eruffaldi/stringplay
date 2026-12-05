# StringPlay — Corde Aeree / Air Strings

**Emanuele Ruffaldi** · v0.5.0

▶ **Prova / Try it:** https://eruffaldi.github.io/stringplay/

> **EN** — Draw strings on screen and pluck them with your fingers (touch) or with your hands in front of the webcam (AR, MediaPipe). Move, retune, group and erase them with gestures; your face shapes the sound (open mouth = louder, tilted head = vibrato). Record and loop what you play. Single HTML file, Italian/English interface (IT/EN button or `L` key).

Strumento a corde nello spazio: disegni corde sullo schermo, le pizzichi con le dita (touch) o con le mani davanti alla webcam (AR), le sposti, le riaccordi, le raggruppi, le cancelli, e registri quello che suoni per riascoltarlo in loop. Opzionalmente il viso modula l'espressione (spento di default): bocca aperta alza il volume, testa inclinata aggiunge vibrato.

Un solo file HTML, nessun server necessario per la parte touch.

## Funzioni

- **Corde fisiche**: altezza ∝ 1/lunghezza (corda corta = acuta), quantizzazione opzionale (pentatonica, maggiore, minore, blues, cromatica, libera), tonica e trasposizione.
- **Suono**: sintesi Karplus-Strong in Web Audio, brillantezza dalla velocità del gesto, timbro dal punto di pizzico, panorama stereo dalla posizione, riverbero, compressore.
- **Strumenti** (uguali per touch e mani): Suona · Disegna · Sposta/accorda · Cancella · Gruppo (lazo).
- **Touch**: un dito suona/disegna; due dita in «Disegna» tendono una corda tra le dita; pressione lunga su una corda la afferra; doppio tocco la cancella.
- **AR (pulsante «Attiva tracking»)**: MediaPipe Hand + Face Landmarker, marker e segmenti di mani e viso.
  - **Menu sul palmo**: gira il palmo della mano sinistra verso la camera e il menu compare fermo sul lato opposto dello schermo, dove arriva comoda la mano destra: colonna interna con gli strumenti (Suona, Disegna, Sposta, Cancella, Gruppo), colonna esterna con i comandi (Riordina, Rec, Play, Pulisci). Scegli con l'indice destro tenuto fermo su un'icona o con un pinch; Pulisci vuole una permanenza più lunga e ignora il pinch. La mano del menu si può cambiare nelle opzioni.
  - **Suona**: le mani suonano e basta. Indice teso pizzica, mano aperta = strum con tutte le dita.
  - **Disegna**: pinch con entrambe le mani e allarga. Apri una mano: parte un conto alla rovescia di 0,7 s (anello verde) e la corda si fissa; apri anche l'altra prima della fine e la corda è annullata. Un pinch da solo resta in attesa e non crea nulla.
  - **Sposta**: pinch su una corda = afferra/sposta (sul capo la riaccorda); pugno = raccoglie e sposta un gruppo. **Cancella**: pinch e passa sopra, oppure palmo fermo. **Gruppo**: pinch e lazo.
- **Riordina** (dock, menu sul palmo, tasto `A`): corde in fila dalla più grave alla più acuta, note invariate. **Pulisci** (dock con due tocchi, menu sul palmo con permanenza lunga): cancella tutte le corde.
- **Forza note standard** (opzioni): solo note esatte e lunghezza agganciata alla nota; scala «Chitarra» con le note delle corde a vuoto.
- **Registrazione**: Rec, Play, Loop; gli eventi restano legati alle corde (se sposti o riaccordi, il playback segue la nota registrata).
- **Persistenza**: scena, registrazione e opzioni in localStorage; export/import JSON.
- **Bilingue**: italiano e inglese (pulsante IT/EN, menu Lingua nelle opzioni, tasto `L`); all'avvio segue la lingua del browser e poi ricorda la scelta. Anche i nomi delle note cambiano (Do/C).
- Tastiera: `1`–`5` strumenti, `R` registra, `Spazio` play/stop, `T` tracking, `L` lingua, `?` aiuto.

## HTTPS e camera

La webcam funziona solo in contesto sicuro: `https://` oppure `http://localhost`. Per usarla dal telefono pubblica `dist/index.html` su **GitHub Pages** (HTTPS gratuito) e apri il link. Dentro viste incorporate (iframe/anteprime) la camera o la CDN possono essere bloccate: in quel caso l'app resta in modalità touch e lo segnala.

Il file `index.html` nella root del repository è la build pubblicata: GitHub Pages lo serve da Settings → Pages → *Deploy from a branch* → `main` / `(root)`, all'indirizzo https://eruffaldi.github.io/stringplay/. Per rigenerarlo: `make pages` (oppure `npm run pages`), poi commit e push.

## Uso locale

Tutto passa da `make` e Docker, senza dipendenze sull'host:

```sh
make test    # typecheck + unit test nel container
make build   # test, poi dist/index.html e dist/corde-aeree-v<versione>.html
make dev     # watch + server su http://localhost:3000 (camera ok su localhost)
make pages   # test + build, aggiorna index.html in root per GitHub Pages
make clean
```

## Architettura

```
src/
  core/geometry.ts     intersezioni, distanze, lazo, mapping object-fit cover
  core/strings.ts      modello corde, intonazione, scale, gruppi, serializzazione
  core/synth.ts        Karplus-Strong puro (testabile)
  core/gestures.ts     pinch/pugno/mano aperta con isteresi, bocca e roll del viso
  core/interaction.ts  logica strumenti comune a touch e mani
  core/recorder.ts     registrazione e scheduling playback
  core/payload.ts      codifica Base64 del bundle
  audio.ts             motore Web Audio
  tracking.ts          camera + MediaPipe caricato su richiesta
  i18n.ts              dizionari italiano/inglese e applicazione al DOM
  index.ts             UI, rendering canvas, input
  index.html           shell + CSS
scripts/bundle.ts      esbuild → Base64 → singolo HTML (--pages: anche index.html in root)
scripts/e2e/menu.cjs   test end-to-end AR (Playwright): camera finta e mani simulate pilotate dal test
  core/palmmenu.ts     menu a ventaglio sul palmo (apertura, permanenza, pinch)
```

**Strategia di payload: Base64** (opzione A, decodifica più rapida). Il bundle è ~55 KiB, quindi il guadagno di Base85 (~8%) sarebbe trascurabile. Il payload sta in `<script id="app-payload" type="text/plain">`, viene decodificato dopo `DOMContentLoaded` e caricato come modulo ES da Blob URL, così la shell e il CSS si disegnano subito.

Requisiti, tracciabilità test e rischi: vedi [SPEC.md](SPEC.md).

## Attribuzioni e licenze

- **MediaPipe Tasks Vision** `@mediapipe/tasks-vision@0.10.14` (Google) — Apache License 2.0. Caricato a runtime da `cdn.jsdelivr.net` solo quando si attiva il tracking; non incluso nel file. https://github.com/google-ai-edge/mediapipe
- **Modelli** `hand_landmarker.task` e `face_landmarker.task` (Google) — Apache License 2.0, scaricati a runtime da `storage.googleapis.com/mediapipe-models`. Model card: https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker
- Algoritmo **Karplus-Strong** (K. Karplus, A. Strong, 1983): implementazione originale in questo progetto.
- Strumenti di build (non inclusi nell'output): esbuild (MIT), TypeScript (Apache 2.0), Vitest (MIT), tsx (MIT).

Nessun font, immagine o campione audio esterno: icone SVG e suoni sono generati nel progetto.

```
Copyright 2023 The MediaPipe Authors.
Licensed under the Apache License, Version 2.0 (the "License"); you may not use
this file except in compliance with the License. You may obtain a copy of the
License at http://www.apache.org/licenses/LICENSE-2.0
Unless required by applicable law or agreed to in writing, software distributed
under the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR
CONDITIONS OF ANY KIND, either express or implied.
```
