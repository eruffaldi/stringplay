# Corde Aeree — Specifica requisiti, tracciabilità e rischi

Autore: Emanuele Ruffaldi · Versione: 0.5.2

## 1. Requisiti utente (UR)

| ID | Requisito |
|----|-----------|
| UR-001 | L'utente disegna corde sullo schermo tirandole tra due punti (dita, mouse o mani) e le piazza dove vuole. |
| UR-002 | L'utente suona le corde attraversandole con un dito, come corde di chitarra/arpa; l'altezza dipende dalla lunghezza. |
| UR-003 | L'utente cancella, sposta, riaccorda e raggruppa le corde con gesti. |
| UR-004 | Modalità touch (telefono/tablet/mouse) con una o due dita secondo lo strumento. |
| UR-005 | Modalità AR: su pulsante si attiva la webcam e si vedono mani e viso con marker e segmenti; si interagisce con le mani. |
| UR-006 | L'espressione del viso modula il suono (bocca → volume, inclinazione testa → vibrato). |
| UR-007 | Registrazione e riproduzione (anche in loop) di ciò che si suona. |
| UR-009 | Interfaccia bilingue italiano/inglese, commutabile in qualsiasi momento. |
| UR-010 | In AR si cambia modalità senza toccare lo schermo: il palmo della mano sinistra apre un menu, la destra sceglie. |
| UR-011 | In AR una nuova corda nasce da due pinch, uno per mano (una mano sola crea confusione). |
| UR-012 | In «Suona» le mani suonano soltanto: nessuna creazione, selezione, spostamento o cancellazione. |
| UR-013 | Comando (touch e AR) per riordinare le corde sullo schermo. |
| UR-014 | Durante la creazione di una corda a due mani si può annullare: aprire una mano avvia il conto alla rovescia, aprire anche l'altra annulla. |
| UR-015 | Comando (touch e AR) per ripulire tutto. |
| UR-016 | Opzione per forzare le corde su note standard. |
| UR-008 | Un solo file HTML con nome dell'autore, versione e pannello opzioni; funziona anche su cellulare. |

## 2. Requisiti di sistema (SR)

| ID | Requisito | Deriva da |
|----|-----------|-----------|
| SR-001 | Le corde sono segmenti con frequenza f = f₀·L₀/L, limitata a 55–1760 Hz e opzionalmente quantizzata a una scala. | UR-001, UR-002 |
| SR-002 | Il suono è sintetizzato con Karplus-Strong (Web Audio), con brillantezza dalla velocità del gesto e timbro dalla posizione del pizzico. | UR-002 |
| SR-003 | Un pizzico avviene quando la traiettoria di un puntatore attraversa una corda; cooldown 70 ms per coppia puntatore/corda. | UR-002 |
| SR-004 | Strumenti: Suona, Disegna, Sposta, Cancella, Gruppo; comuni a touch e mani. | UR-003, UR-004 |
| SR-005 | Tracking con MediaPipe Tasks Vision (Hand + Face Landmarker), caricato da CDN solo alla pressione di «Attiva tracking». | UR-005 |
| SR-006 | Gesti mano: indice teso pizzica, pinch esegue lo strumento, pinch a due mani tende una corda, pugno raccoglie e sposta, palmo fermo cancella, mano aperta = strum. | UR-003, UR-005 |
| SR-007 | Il viso produce guadagno 0.55–1.5 e vibrato 0–60 cent. | UR-006 |
| SR-008 | La registrazione salva eventi (tempo, corda, frequenza, velocità, pan, posizione); il player li riemette con o senza loop. | UR-007 |
| SR-009 | Il build produce un singolo HTML con bundle Base64 differito; scena, registrazione e opzioni persistono in localStorage ed esportabili in JSON. | UR-008 |
| SR-011 | Tutti i testi (etichette, tooltip, aiuto, messaggi, nomi delle note Do/C) vengono da un dizionario it/en; lingua iniziale dalla preferenza salvata o dal browser (italiano → it, altrimenti en); pulsante IT/EN, menu nelle opzioni e tasto L. | UR-009 |
| SR-012 | Menu sul palmo: si apre se la mano del menu (sinistra di default, configurabile) è aperta con il palmo verso la camera per ≥250 ms, si chiude dopo 350 ms senza palmo; voci in colonne fisse sul lato opposto dello schermo rispetto alla mano del menu (lato deciso all'apertura; colonna interna: 5 strumenti; esterna: Riordina, Rec, Play, Pulisci), compattate in altezza sugli schermi bassi; scelta con l'indice dell'altra mano fermo 550 ms o con un pinch; pausa di 700 ms dopo ogni scelta; mentre è aperto le mani non suonano né modificano. | UR-010 |
| SR-013 | Un pinch nel vuoto resta «in attesa» (anello pulsante con suggerimento) e diventa corda solo quando l'altra mano fa pinch; al rilascio la corda resta tra i due pinch. Il pinch su una corda la afferra/sposta/riaccorda. Opzione «Corda anche con una mano» per il vecchio comportamento. | UR-011 |
| SR-014 | In «Suona» pinch, pugno e palmo non hanno effetto; restano il pizzico e il menu. Pugno attivo solo in Sposta/Gruppo, palmo fermo solo in Cancella. La corda a due mani nasce solo in «Disegna». | UR-012 |
| SR-015 | Riordina: corde ordinate per frequenza crescente, parallele ed equidistanti (max 90 px), centrate, lunghezze e note invariate, verticali se ci stanno; transizione animata 450 ms. Pulsante nel dock, voce del menu sul palmo, tasto A. | UR-013 |
| SR-016 | Conferma della corda a due mani: alla prima apertura il capo si blocca e parte un conto alla rovescia di 700 ms (anello verde), l'altra mano può ancora tendere; scaduto il tempo la corda è fissata. Se anche la seconda mano si apre prima, la corda è annullata (messaggio e vibrazione). Durante la costruzione il menu sul palmo non si apre. | UR-014 |
| SR-017 | Pulisci: rimuove tutte le corde (la registrazione resta). Touch: due tocchi entro 2,5 s («Sicuro?»). AR: voce del menu che richiede 1,4 s di permanenza; il pinch non basta. | UR-015 |
| SR-018 | «Forza note standard»: scala almeno cromatica e lunghezza agganciata alla nota esatta (capo fisso, l'altro scorre lungo la direzione), anche quando si allunga una corda; all'attivazione aggancia le corde esistenti. Nuova scala «Chitarra» (Mi La Re Sol Si, tonica ignorata). | UR-016 |
| SR-019 | Viso disattivato di default (anche per opzioni salvate prima della v0.5): il modello Face Landmarker si scarica solo alla prima attivazione. | UR-006 |
| SR-020 | Robustezza: il ciclo di disegno si riprogramma per primo e un errore in un fotogramma non lo ferma (messaggio una sola volta); massimo 24 pizzichi per fotogramma; massimo 40 voci audio (la più vecchia sfuma); cache dei campioni limitata a ~24 MB con LRU; il playback dopo una pausa >250 ms riprende senza recuperare le note perse; dopo il background (telefono bloccato, scheda nascosta) video e camera vengono ripresi o riaperti automaticamente. | UR-008 |
| SR-021 | Più persone e tracking bloccato: su computer MediaPipe cerca fino a 4 mani e l'app usa le 2 più vicine (più grandi), su telefono 2; etichette duplicate rese uniche. Landmark identici per 45 fotogrammi (mano «fantasma» rimasta agganciata) → azzeramento del tracking interno. 5 errori consecutivi del riconoscitore (es. contesto GPU perso) → ricostruzione su CPU con messaggio, invece di restare muto. | UR-005 |
| SR-010 | Layout responsive (dock su due righe sotto 640 px), safe-area iOS, nessuno scroll orizzontale. | UR-008 |

## 3. Requisiti di sottosistema (SSR) e matrice di tracciabilità

| SSR | Descrizione | SR | Test (`src/tests/app.test.ts`) |
|-----|-------------|----|------|
| SSR-GEO-1 | Intersezione segmento-segmento | SR-003 | `SSR-GEO-1 intersezione segmenti incrociati e paralleli` |
| SSR-GEO-2 | Distanza punto-segmento | SR-004 | `SSR-GEO-2 distanza punto-segmento con clamp agli estremi` |
| SSR-GEO-3 | Punto nel poligono (lazo) | SR-004 | `SSR-GEO-3 punto nel lazo` |
| SSR-GEO-4 | Mapping landmark → schermo con object-fit cover e specchio | SR-005 | `SSR-GEO-4 mapping object-fit cover con specchio` |
| SSR-STR-1 | Frequenza inversamente proporzionale alla lunghezza, con limiti | SR-001 | `SSR-STR-1 metà lunghezza = ottava sopra` |
| SSR-STR-2 | Quantizzazione in scala e nomi delle note | SR-001 | `SSR-STR-2 quantizzazione in scala` |
| SSR-STR-3 | Spostamento di gruppo | SR-004 | `SSR-STR-3 lo spostamento trascina il gruppo` |
| SSR-STR-4 | Gruppi, separazione, serializzazione robusta | SR-004, SR-009 | `SSR-STR-4 gruppo/separazione e serializzazione` |
| SSR-AUD-1 | Buffer KS finito, limitato, decrescente | SR-002 | `SSR-AUD-1 durata, ampiezza limitata e decadimento` |
| SSR-AUD-2 | Intonazione KS entro ±1.5% | SR-002 | `SSR-AUD-2 la periodicità corrisponde alla frequenza` |
| SSR-GES-1 | Dita estese / pugno | SR-006 | `SSR-GES-1 dita estese vs pugno` |
| SSR-GES-2 | Pinch con isteresi, pose stabili 120 ms | SR-006 | `SSR-GES-2 pinch con isteresi e pose stabili` |
| SSR-FACE-1/2 | Apertura bocca e roll della testa | SR-007 | `SSR-FACE-1/2 bocca e inclinazione` |
| SSR-REC-1 | Finestra eventi con loop | SR-008 | `SSR-REC-1 finestra di eventi con e senza loop` |
| SSR-REC-2 | Tempi relativi, fine riproduzione | SR-008 | `SSR-REC-2 registrazione con tempi relativi e player che termina` |
| SSR-INT-1 | Pizzico per attraversamento con cooldown | SR-003 | `SSR-INT-1 attraversare una corda la pizzica una volta` |
| SSR-INT-2 | Disegno singolo/due puntatori, stretch e move | SR-004, SR-006 | `SSR-INT-2 …` (2 test) |
| SSR-INT-3 | Gomma per attraversamento | SR-004 | `SSR-INT-3 gomma per attraversamento` |
| SSR-INT-4 | Lazo e pugno raggruppano | SR-004, SR-006 | `SSR-INT-4 lazo raggruppa, pugno raccoglie` |
| SSR-I18N-1 | Scelta lingua iniziale | SR-011 | `SSR-I18N-1 lingua iniziale: preferenza salvata, poi browser` |
| SSR-I18N-2 | Dizionari completi e speculari, variabili {n} | SR-011 | `SSR-I18N-2 traduzioni complete e sostituzione variabili` |
| SSR-I18N-3 | Ogni chiave data-i18n dell'HTML esiste | SR-011 | `SSR-I18N-3 ogni chiave usata nell'HTML esiste nel dizionario` |
| SSR-GES-3 | Palmo verso la camera dal prodotto vettoriale delle nocche, con margine | SR-012 | `SSR-GES-3/4 palmo verso la camera e mano reale` |
| SSR-GES-4 | Mano reale = etichetta MediaPipe (verificato dal vivo: il menu compariva sulla destra con l'etichetta invertita); geometria del palmo invertita con camera frontale | SR-012 | idem |
| SSR-MENU-1 | Ventaglio dentro lo schermo | SR-012 | `SSR-MENU-1 ventaglio sopra il palmo, dentro lo schermo` |
| SSR-MENU-2 | Isteresi apertura/chiusura, permanenza, pinch, pausa | SR-012 | `SSR-MENU-2 apertura ritardata, scelta per permanenza o pinch, chiusura con tolleranza` |
| SSR-INT-5 | Pinch in attesa e corda a due pinch | SR-013 | `SSR-INT-5 pinch singolo in attesa non crea corde, il secondo pinch sì` |
| SSR-INT-6 | Conto alla rovescia e annullamento della corda a due mani | SR-016 | `SSR-INT-6 aprire una mano avvia…`, `SSR-INT-6 aprire anche la seconda mano…` |
| SSR-STR-5 | Aggancio della lunghezza alla nota, scala chitarra | SR-018 | `SSR-STR-5 note standard: lunghezza agganciata alla nota` |
| SSR-STR-6 | Layout di riordino | SR-015 | `SSR-STR-6 riordino: dal grave all'acuto, lunghezze invariate, dentro lo schermo` |
| SSR-MENU-3 | Due archi, voce lenta per Pulisci | SR-017 | `SSR-MENU-3 due archi e voce lenta per l'azione distruttiva` |
| SSR-MENU-4 | Colonne sul lato opposto, dentro lo schermo, lato fisso | SR-012 | `SSR-MENU-4 …` (2 test) |
| SSR-REC-3 | Nessun recupero di note dopo una pausa lunga | SR-020 | `SSR-REC-3 dopo una pausa lunga il loop non recupera le note perse` |
| SSR-TRK-5 | Scelta delle 2 mani più vicine, etichette uniche | SR-021 | `SSR-TRK-5 con più di 2 mani si usano le 2 più vicine, etichette uniche` |
| SSR-TRK-6 | Rilevamento del tracking congelato | SR-021 | `SSR-TRK-6 landmark identici per 45 fotogrammi…` |
| SSR-PKG-1 | Codifica/decodifica Base64 UTF-8 del payload | SR-009 | `SSR-PKG-1 codifica/decodifica base64 UTF-8` |

SR-005, SR-006, SR-012, SR-013 sono verificati end-to-end da `scripts/e2e/menu.cjs`: Chromium con camera finta e MediaPipe sostituito da `fake_mediapipe_live.mjs`, pilotato dal test con mani simulate. Controlli (19): palmo sinistro apre il menu sul lato destro dello schermo, palmo destro e dorso no; viso spento di default; scelta di «Disegna»; corda a due pinch fissata solo dopo il conto alla rovescia; doppia apertura annulla; pinch singolo non crea; in «Suona» pinch e pugno non aprono operazioni e l'indice pizzica; Riordina ordina dal grave all'acuto; Pulisci ignora una permanenza breve e scatta con quella lunga; nessun errore console. Il doppio tocco di «Pulisci» in touch è verificato con Playwright mobile. SR-010 verificato con screenshot Playwright a 1280×800 e iPhone 13 (overflow orizzontale = 0). Il tracking reale con i modelli MediaPipe va provato a mano su HTTPS.

## 4. Rischi e mitigazioni

| Rischio | Req | Mitigazione |
|---------|-----|-------------|
| La camera richiede contesto sicuro (HTTPS/localhost); in iframe o in anteprima può essere bloccata. | SR-005 | Tracking opzionale su pulsante; controllo `isSecureContext`; messaggi d'errore espliciti; l'app resta pienamente usabile in touch. Distribuzione consigliata via GitHub Pages. |
| CDN MediaPipe o modelli (jsdelivr, storage.googleapis.com) irraggiungibili. | SR-005 | Caricamento solo su richiesta, errore gestito, nessun impatto sul resto; versione fissata 0.10.14. |
| Carico CPU/GPU su telefoni. | SR-005 | Delegate GPU con fallback CPU; viso ogni 2 frame; inferenza solo su frame video nuovi; viso disattivabile. |
| Falsi positivi dei gesti (pinch tremolante, cancellazioni involontarie). | SR-006 | Isteresi pinch, pose stabili 120 ms, smoothing esponenziale, cancellazione col palmo solo da fermo con indicatore di progresso; ogni gesto disattivabile. |
| Policy autoplay dei browser. | SR-002 | AudioContext creato/ripreso al primo gesto dell'utente. |
| Blocco del main thread nella sintesi. | SR-002 | Buffer KS cache-ati per (frequenza, velocità, posizione) con LRU 96; durata max 6 s. |
| Clipping con molte corde insieme. | SR-002 | Compressore dinamico sul master. |
| Salti di tracking che generano pizzichi spuri. | SR-003 | Spostamenti >400 px in un frame ignorati; cooldown per corda. |
| localStorage assente (navigazione privata, iframe). | SR-009 | Tutti gli accessi in try/catch; export/import JSON come alternativa. |
| Testo non tradotto o incompleto dopo modifiche future. | SR-011 | Test che confronta i dizionari it/en e verifica le chiavi usate nell'HTML. |
| Mano sinistra/destra invertite dal modello (dipende dalla camera). | SR-012 | Inversione delle etichette per la camera frontale documentata e testata; opzione «Mano del menu» per correggere a mano. |
| Menu aperto per errore mentre si suona a mano aperta. | SR-012 | Serve palmo verso la camera, mano del menu specifica e 250 ms di stabilità; disattivabile. |
| Pulizia accidentale di tutte le corde. | SR-017 | Conferma a due tocchi in touch, permanenza lunga e niente pinch in AR. |
| Corda creata per sbaglio aprendo le mani. | SR-016 | Conto alla rovescia con anello visibile e annullamento con la seconda mano. |
| Blocco dell'app al ritorno dal background con il loop attivo: tutte le note perse suonate insieme (riprodotto: 882 ms di blocco dopo 10 min, con pause più lunghe blocco totale). | SR-020 | Recupero disattivato oltre 250 ms, limite di voci e di pizzichi per fotogramma. Verificato da `scripts/e2e/stress.cjs`: 60 fps subito dopo un salto di 10 minuti. |
| Schermo congelato dopo un errore in un fotogramma. | SR-020 | Ciclo riprogrammato prima del lavoro, eccezioni catturate. |
| Camera ferma dopo il blocco del telefono. | SR-020 | Watchdog: riprende il video in pausa e riapre la traccia chiusa (verificato con Playwright). |
| Tracking che si blocca quando più persone si alternano (MediaPipe resta agganciato alle mani della prima persona o a una mano fantasma). | SR-021 | 4 mani cercate e scelta delle 2 più vicine, azzeramento su congelamento, ricostruzione su errori. `scripts/e2e/chaos.cjs`: 30 s di mani che compaiono e spariscono con etichette scambiate, poi verifica che non resti nulla appeso e che menu, corde e ricostruzione funzionino. Il comportamento interno del modello reale va verificato dal vivo. |
| Parsing del payload Base64 blocca il primo render. | SR-009 | Payload in `<script type="text/plain">`, decodifica dopo DOMContentLoaded, caricamento come modulo da Blob URL. |
