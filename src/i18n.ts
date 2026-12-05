// Interfaccia bilingue italiano / inglese (SR-011)
export type Lang = 'it' | 'en';

const it = {
  appName: 'Corde Aeree',
  emptyTitle: 'Tira una corda, poi pizzicala.',
  emptyBody: 'Strumento «Disegna» e trascina con un dito, oppure appoggia due dita. Poi torna su «Suona» e passaci sopra.',
  trackOn: 'Attiva tracking', trackStarting: 'Avvio…', trackLive: 'AR attivo',
  trackTitle: 'Attiva webcam e tracking di mani e viso',
  help: 'Aiuto', options: 'Opzioni', close: 'Chiudi', langTitle: 'Switch to English',
  tool_play: 'Suona', tool_draw: 'Disegna', tool_move: 'Sposta', tool_erase: 'Cancella', tool_group: 'Gruppo',
  tip_play: 'Suona (1)', tip_draw: 'Disegna (2)', tip_move: 'Sposta / accorda (3)', tip_erase: 'Cancella (4)', tip_group: 'Raggruppa con il lazo (5)',
  rec: 'Rec', play: 'Play', stop: 'Stop', loop: 'Loop', tip_rec: 'Registra (R)', tip_playBtn: 'Riproduci (Spazio)',
  notesUnit: 'note',
  secSound: 'Suono', scale: 'Scala', root: 'Tonica', pitch: 'Intonazione', sustain: 'Sustain', reverb: 'Riverbero', volume: 'Volume', showNotes: 'Mostra le note',
  sc_libera: 'Libera (continua)', sc_cromatica: 'Cromatica', sc_maggiore: 'Maggiore', sc_minore: 'Minore naturale', sc_pentatonica: 'Pentatonica', sc_blues: 'Blues',
  secTracking: 'Tracking (AR)', camera: 'Camera', camFront: 'Frontale', camBack: 'Posteriore', mirror: 'Specchio', sens: 'Sensibilità pinch',
  handMarks: 'Marker mani', strum: 'Strum a mano aperta', palm: 'Cancella col palmo fermo', fist: 'Pugno raccoglie e sposta',
  secFace: 'Viso', face: 'Espressione dal viso', faceMarks: 'Marker viso', faceNote: 'Spento di default. Bocca aperta → più volume. Testa inclinata → vibrato. Il modello si scarica alla prima attivazione.',
  secScene: 'Scena', language: 'Lingua', demo: 'Arpa demo', export: 'Esporta JSON', import: 'Importa JSON', clearStrings: 'Svuota corde', clearRec: 'Cancella registrazione',
  about: 'Corde Aeree v{v} — {a}. Tracking: MediaPipe Tasks Vision (Apache 2.0), caricato solo all\'attivazione.',
  helpTitle: 'Come si suona',
  helpSub: 'Una corda corta suona acuta, una lunga grave. Più veloce passi, più forte suona.',
  helpTouch: 'Touch e mouse',
  helpTouchList: [
    '<b>Suona</b>: passa con un dito sopra le corde. Tieni premuto su una corda per spostarla; doppio tocco per cancellarla.',
    '<b>Riordina</b> mette le corde in fila dalla più grave alla più acuta; <b>Pulisci</b> (due tocchi) le cancella tutte.',
    '<b>Disegna</b>: trascina un dito da un capo all\'altro, oppure appoggia due dita e allargale: la corda resta tesa tra le dita.',
    '<b>Sposta</b>: trascina il corpo per muovere (tutto il gruppo); trascina un capo per allungare e riaccordare.',
    '<b>Cancella</b>: passa sopra le corde da eliminare.',
    '<b>Gruppo</b>: disegna un lazo attorno alle corde; tocca una corda del gruppo per separarlo.',
  ],
  helpHands: 'Mani (AR, dopo «Attiva tracking»)',
  helpHandsList: [
    '<b>Menu</b>: gira il palmo della mano sinistra verso la camera; il menu compare sul lato opposto dello schermo, fermo: con la destra tieni l\'indice su una voce (o fai pinch). Colonna interna: strumenti; esterna: Riordina, Rec, Play e Pulisci (Pulisci chiede una permanenza più lunga).',
    '<b>Suona</b>: le mani suonano soltanto. L\'indice teso pizzica, a mano aperta suonano tutte le dita.',
    '<b>Disegna</b>: pinch con entrambe le mani e allarga. Apri una mano: parte il conto alla rovescia e la corda si fissa. Apri anche l\'altra prima della fine: annullata.',
    '<b>Sposta</b>: pinch su una corda per spostarla (sul capo la riaccordi); pugno vicino alle corde le raccoglie e trascina.',
    '<b>Cancella</b>: pinch e passa sopra le corde, oppure tieni il palmo aperto fermo su una corda. <b>Gruppo</b>: pinch e disegna un lazo.',
    'Viso: bocca aperta = volume, testa inclinata = vibrato.',
  ],
  helpKeys: 'Tastiera',
  helpKeysLine: '<kbd>1</kbd>–<kbd>5</kbd> strumenti · <kbd>R</kbd> registra · <kbd>Spazio</kbd> play/stop · <kbd>A</kbd> riordina · <kbd>T</kbd> tracking · <kbd>L</kbd> lingua · <kbd>?</kbd> aiuto',
  gotIt: 'Ho capito',
  // messaggi
  stringDeleted: 'Corda cancellata', recorded: 'Registrate {n} note', recStart: 'Registrazione: suona!',
  trackActive: 'Tracking attivo ({d}). Indice teso per suonare, pinch per lo strumento.',
  errPermission: 'Permesso camera negato o non disponibile in questa vista. Su telefono apri la pagina via HTTPS.',
  errNoCamera: 'Nessuna camera trovata su questo dispositivo.',
  errCdn: 'Impossibile scaricare MediaPipe (rete o vista che blocca la CDN). Prova da GitHub Pages.',
  errHttps: 'La camera richiede HTTPS (o localhost). Apri la pagina da GitHub Pages o un server https.',
  errNoMedia: 'Questo browser o questa vista non permettono l\'accesso alla camera.',
  stCamera: 'Richiesta camera…', stModels: 'Caricamento modelli MediaPipe…', stFace: 'Caricamento modello viso…',
  harpAdded: 'Arpa aggiunta: è un gruppo, si sposta tutta insieme', stringsCleared: 'Corde rimosse', recCleared: 'Registrazione cancellata',
  imported: 'Importate {n} corde', badFile: 'File non valido: {e}',
  palmMenu: 'Menu sul palmo', menuHand: 'Mano del menu', handLeft: 'Sinistra', handRight: 'Destra', oneHandDraw: 'Corda anche con una mano',
  menuNote: 'Gira il palmo della mano del menu verso la camera: il menu compare sul lato opposto dello schermo e sceglie l\'altra mano (indice fermo o pinch). Se si apre con la mano sbagliata, cambia «Mano del menu».',
  pinchOther: 'Pinch con l\'altra mano',
  arrange: 'Riordina', clearAll: 'Pulisci', sure: 'Sicuro?', tip_arrange: 'Riordina le corde dalla più grave alla più acuta (A)', tip_clear: 'Cancella tutte le corde (tocca due volte)',
  arranged: 'Corde riordinate', clearedN: 'Rimosse {n} corde', cancelled: 'Corda annullata', commitHint: 'Apri anche l\'altra mano per annullare',
  snap: 'Forza note standard', snapNote: 'Le corde suonano solo note esatte (almeno cromatiche) e la lunghezza si aggancia alla nota.', sc_chitarra: 'Chitarra (Mi La Re Sol Si Mi)',
  trackRebuilt: 'Tracking delle mani riavviato (modalità CPU).', trackFailed: 'Il tracking delle mani si è bloccato: disattivalo e riattivalo.',
  frameError: 'Si è verificato un errore, l\'app continua. Se si ripete, ricarica la pagina.',
  canvasLabel: 'Area delle corde', toolsLabel: 'Strumenti',
};

export type Key = keyof typeof it;
type Dict = { [K in Key]: (typeof it)[K] extends string[] ? string[] : string };

const en: Dict = {
  appName: 'Air Strings',
  emptyTitle: 'Stretch a string, then pluck it.',
  emptyBody: 'Pick «Draw» and drag with one finger, or place two fingers. Then switch back to «Pluck» and sweep across it.',
  trackOn: 'Start tracking', trackStarting: 'Starting…', trackLive: 'AR live',
  trackTitle: 'Turn on webcam with hand and face tracking',
  help: 'Help', options: 'Options', close: 'Close', langTitle: 'Passa all\'italiano',
  tool_play: 'Pluck', tool_draw: 'Draw', tool_move: 'Move', tool_erase: 'Erase', tool_group: 'Group',
  tip_play: 'Pluck (1)', tip_draw: 'Draw (2)', tip_move: 'Move / tune (3)', tip_erase: 'Erase (4)', tip_group: 'Group with lasso (5)',
  rec: 'Rec', play: 'Play', stop: 'Stop', loop: 'Loop', tip_rec: 'Record (R)', tip_playBtn: 'Play back (Space)',
  notesUnit: 'notes',
  secSound: 'Sound', scale: 'Scale', root: 'Key', pitch: 'Transpose', sustain: 'Sustain', reverb: 'Reverb', volume: 'Volume', showNotes: 'Show notes',
  sc_libera: 'Free (continuous)', sc_cromatica: 'Chromatic', sc_maggiore: 'Major', sc_minore: 'Natural minor', sc_pentatonica: 'Pentatonic', sc_blues: 'Blues',
  secTracking: 'Tracking (AR)', camera: 'Camera', camFront: 'Front', camBack: 'Rear', mirror: 'Mirror', sens: 'Pinch sensitivity',
  handMarks: 'Hand markers', strum: 'Open-hand strum', palm: 'Erase with still palm', fist: 'Fist gathers and moves',
  secFace: 'Face', face: 'Face expression', faceMarks: 'Face markers', faceNote: 'Off by default. Open mouth → louder. Tilted head → vibrato. The model downloads when first turned on.',
  secScene: 'Scene', language: 'Language', demo: 'Demo harp', export: 'Export JSON', import: 'Import JSON', clearStrings: 'Clear strings', clearRec: 'Delete recording',
  about: 'Air Strings v{v} — {a}. Tracking: MediaPipe Tasks Vision (Apache 2.0), loaded only when turned on.',
  helpTitle: 'How to play',
  helpSub: 'A short string sounds high, a long one low. The faster you sweep, the louder it plays.',
  helpTouch: 'Touch and mouse',
  helpTouchList: [
    '<b>Pluck</b>: sweep a finger across the strings. Press and hold a string to move it; double-tap to delete it.',
    '<b>Arrange</b> lines the strings up from lowest to highest; <b>Clear</b> (two taps) deletes them all.',
    '<b>Draw</b>: drag a finger from one end to the other, or place two fingers and spread them: the string stays stretched between them.',
    '<b>Move</b>: drag the body to move it (the whole group); drag an end to lengthen and retune.',
    '<b>Erase</b>: sweep across the strings to remove.',
    '<b>Group</b>: draw a lasso around strings; tap a grouped string to split the group.',
  ],
  helpHands: 'Hands (AR, after «Start tracking»)',
  helpHandsList: [
    '<b>Menu</b>: turn your left palm towards the camera; the menu appears, fixed, on the opposite side of the screen: with the right hand hold the index finger on an item (or pinch). Inner column: tools; outer column: Arrange, Rec, Play and Clear (Clear needs a longer hold).',
    '<b>Pluck</b>: hands only play. An extended index finger plucks, with an open hand every finger plays.',
    '<b>Draw</b>: pinch with both hands and spread. Open one hand: a countdown starts and the string is placed. Open the other one too before it ends: cancelled.',
    '<b>Move</b>: pinch a string to move it (on an end to retune); a fist near strings gathers and drags them.',
    '<b>Erase</b>: pinch and sweep across strings, or hold an open palm still on a string. <b>Group</b>: pinch and draw a lasso.',
    'Face: open mouth = volume, tilted head = vibrato.',
  ],
  helpKeys: 'Keyboard',
  helpKeysLine: '<kbd>1</kbd>–<kbd>5</kbd> tools · <kbd>R</kbd> record · <kbd>Space</kbd> play/stop · <kbd>A</kbd> arrange · <kbd>T</kbd> tracking · <kbd>L</kbd> language · <kbd>?</kbd> help',
  gotIt: 'Got it',
  stringDeleted: 'String deleted', recorded: 'Recorded {n} notes', recStart: 'Recording: play!',
  trackActive: 'Tracking on ({d}). Point your index finger to play, pinch for the tool.',
  errPermission: 'Camera permission denied or not available in this view. On a phone open the page over HTTPS.',
  errNoCamera: 'No camera found on this device.',
  errCdn: 'Could not download MediaPipe (network, or the view blocks the CDN). Try from GitHub Pages.',
  errHttps: 'The camera needs HTTPS (or localhost). Open the page from GitHub Pages or an https server.',
  errNoMedia: 'This browser or view does not allow camera access.',
  stCamera: 'Requesting camera…', stModels: 'Loading MediaPipe models…', stFace: 'Loading face model…',
  harpAdded: 'Harp added: it is a group, it moves as one', stringsCleared: 'Strings removed', recCleared: 'Recording deleted',
  imported: 'Imported {n} strings', badFile: 'Invalid file: {e}',
  palmMenu: 'Palm menu', menuHand: 'Menu hand', handLeft: 'Left', handRight: 'Right', oneHandDraw: 'One-hand strings too',
  menuNote: 'Turn the menu hand palm towards the camera: the menu appears on the opposite side of the screen and the other hand picks (hold the index finger or pinch). If it opens with the wrong hand, change «Menu hand».',
  pinchOther: 'Pinch with the other hand',
  arrange: 'Arrange', clearAll: 'Clear', sure: 'Sure?', tip_arrange: 'Arrange strings from lowest to highest (A)', tip_clear: 'Delete all strings (tap twice)',
  arranged: 'Strings arranged', clearedN: 'Removed {n} strings', cancelled: 'String cancelled', commitHint: 'Open the other hand too to cancel',
  snap: 'Snap to standard notes', snapNote: 'Strings play exact notes only (at least chromatic) and their length snaps to the note.', sc_chitarra: 'Guitar (E A D G B E)',
  trackRebuilt: 'Hand tracking restarted (CPU mode).', trackFailed: 'Hand tracking got stuck: turn it off and on again.',
  frameError: 'Something went wrong, the app keeps running. If it repeats, reload the page.',
  canvasLabel: 'String area', toolsLabel: 'Tools',
};

const DICTS: Record<Lang, Dict> = { it: it as Dict, en };

let lang: Lang = 'it';
export const getLang = (): Lang => lang;
export function setLang(l: Lang): void { lang = l; }

/** SSR-I18N-1: lingua iniziale da preferenza salvata, altrimenti dal browser (italiano → it, tutto il resto → en) */
export function detectLang(saved: string | undefined, browser: readonly string[]): Lang {
  if (saved === 'it' || saved === 'en') return saved;
  return browser.some(b => /^it\b/i.test(b)) ? 'it' : 'en';
}

/** SSR-I18N-2: testo tradotto con sostituzione {var}; chiave mancante → italiano */
export function t(key: Key, vars: Record<string, string | number> = {}, l: Lang = lang): string {
  const raw = DICTS[l][key] ?? DICTS.it[key];
  const s = Array.isArray(raw) ? raw.join('\n') : raw;
  return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`));
}

export const NOTE_NAMES_EN = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export function list(key: Key, l: Lang = lang): string[] {
  const raw = DICTS[l][key];
  return Array.isArray(raw) ? raw : [raw];
}

export function missingKeys(): string[] {
  return (Object.keys(it) as Key[]).filter(k => !(k in en) || Array.isArray(it[k]) !== Array.isArray(en[k]) || (Array.isArray(it[k]) && (it[k] as string[]).length !== (en[k] as string[]).length));
}

/** applica le traduzioni agli elementi marcati con data-i18n / data-i18n-title / data-i18n-aria / data-i18n-list */
export function applyDom(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n as Key); });
  root.querySelectorAll<HTMLElement>('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.dataset.i18nHtml as Key); });
  root.querySelectorAll<HTMLElement>('[data-i18n-title]').forEach(el => { el.title = t(el.dataset.i18nTitle as Key); });
  root.querySelectorAll<HTMLElement>('[data-i18n-aria]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nAria as Key)); });
  root.querySelectorAll<HTMLElement>('[data-i18n-list]').forEach(el => {
    // contenuto statico del dizionario (non input utente): innerHTML sicuro
    el.innerHTML = list(el.dataset.i18nList as Key).map(s => `<li>${s}</li>`).join('');
  });
}
