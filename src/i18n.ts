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
  secFace: 'Viso', face: 'Espressione dal viso', faceMarks: 'Marker viso', faceNote: 'Bocca aperta → più volume. Testa inclinata → vibrato.',
  secScene: 'Scena', language: 'Lingua', demo: 'Arpa demo', export: 'Esporta JSON', import: 'Importa JSON', clearStrings: 'Svuota corde', clearRec: 'Cancella registrazione',
  about: 'Corde Aeree v{v} — {a}. Tracking: MediaPipe Tasks Vision (Apache 2.0), caricato solo all\'attivazione.',
  helpTitle: 'Come si suona',
  helpSub: 'Una corda corta suona acuta, una lunga grave. Più veloce passi, più forte suona.',
  helpTouch: 'Touch e mouse',
  helpTouchList: [
    '<b>Suona</b>: passa con un dito sopra le corde. Tieni premuto su una corda per spostarla; doppio tocco per cancellarla.',
    '<b>Disegna</b>: trascina un dito da un capo all\'altro, oppure appoggia due dita e allargale: la corda resta tesa tra le dita.',
    '<b>Sposta</b>: trascina il corpo per muovere (tutto il gruppo); trascina un capo per allungare e riaccordare.',
    '<b>Cancella</b>: passa sopra le corde da eliminare.',
    '<b>Gruppo</b>: disegna un lazo attorno alle corde; tocca una corda del gruppo per separarlo.',
  ],
  helpHands: 'Mani (AR, dopo «Attiva tracking»)',
  helpHandsList: [
    '<b>Menu</b>: gira il palmo della mano sinistra verso la camera; con la destra scegli strumento, Rec o Play tenendo l\'indice sopra un\'icona o con un pinch.',
    '<b>Nuova corda</b>: pinch con entrambe le mani, allarga e rilascia: la corda resta tesa tra i due pinch.',
    'L\'indice teso pizzica le corde che attraversa; a mano aperta suonano tutte le dita.',
    '<b>Pinch</b> con una mano su una corda: la afferra e sposta (sul capo la riaccorda); in «Cancella» e «Gruppo» esegue lo strumento.',
    '<b>Pugno</b> vicino alle corde: le raccoglie in un gruppo e le trascina.',
    '<b>Palmo aperto fermo</b> su una corda per un attimo: la cancella.',
    'Viso: bocca aperta = volume, testa inclinata = vibrato.',
  ],
  helpKeys: 'Tastiera',
  helpKeysLine: '<kbd>1</kbd>–<kbd>5</kbd> strumenti · <kbd>R</kbd> registra · <kbd>Spazio</kbd> play/stop · <kbd>T</kbd> tracking · <kbd>L</kbd> lingua · <kbd>?</kbd> aiuto',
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
  menuNote: 'Gira il palmo della mano del menu verso la camera: compare il menu, sceglie l\'altra mano (indice fermo o pinch). Se si apre con la mano sbagliata, cambia «Mano del menu».',
  pinchOther: 'Pinch con l\'altra mano',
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
  secFace: 'Face', face: 'Face expression', faceMarks: 'Face markers', faceNote: 'Open mouth → louder. Tilted head → vibrato.',
  secScene: 'Scene', language: 'Language', demo: 'Demo harp', export: 'Export JSON', import: 'Import JSON', clearStrings: 'Clear strings', clearRec: 'Delete recording',
  about: 'Air Strings v{v} — {a}. Tracking: MediaPipe Tasks Vision (Apache 2.0), loaded only when turned on.',
  helpTitle: 'How to play',
  helpSub: 'A short string sounds high, a long one low. The faster you sweep, the louder it plays.',
  helpTouch: 'Touch and mouse',
  helpTouchList: [
    '<b>Pluck</b>: sweep a finger across the strings. Press and hold a string to move it; double-tap to delete it.',
    '<b>Draw</b>: drag a finger from one end to the other, or place two fingers and spread them: the string stays stretched between them.',
    '<b>Move</b>: drag the body to move it (the whole group); drag an end to lengthen and retune.',
    '<b>Erase</b>: sweep across the strings to remove.',
    '<b>Group</b>: draw a lasso around strings; tap a grouped string to split the group.',
  ],
  helpHands: 'Hands (AR, after «Start tracking»)',
  helpHandsList: [
    '<b>Menu</b>: turn your left palm towards the camera; with the right hand pick a tool, Rec or Play by holding the index finger over an icon or pinching.',
    '<b>New string</b>: pinch with both hands, spread and release: the string stays stretched between the two pinches.',
    'An extended index finger plucks the strings it crosses; with an open hand every finger plays.',
    'One-hand <b>pinch</b> on a string grabs and moves it (on an end it retunes); in «Erase» and «Group» it runs the tool.',
    '<b>Fist</b> near strings: gathers them into a group and drags them.',
    '<b>Open palm held still</b> on a string for a moment: deletes it.',
    'Face: open mouth = volume, tilted head = vibrato.',
  ],
  helpKeys: 'Keyboard',
  helpKeysLine: '<kbd>1</kbd>–<kbd>5</kbd> tools · <kbd>R</kbd> record · <kbd>Space</kbd> play/stop · <kbd>T</kbd> tracking · <kbd>L</kbd> language · <kbd>?</kbd> help',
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
  menuNote: 'Turn the menu hand palm towards the camera: the menu appears, the other hand picks (hold the index finger or pinch). If it opens with the wrong hand, change «Menu hand».',
  pinchOther: 'Pinch with the other hand',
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
