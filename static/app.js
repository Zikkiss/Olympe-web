// Iris, l'interface d'Olympe : JavaScript pur, sans bibliothèque.
//
// Principe : toutes les secondes, on demande au serveur « où en es-tu ? »
// (GET /api/state) et on redessine ce qui a changé. Chaque réponse d'Olympe
// dit quel dieu a parlé (event.god) : la scène affiche alors sa carte.
//
// Ce fichier ne connaît AUCUN dieu. Au démarrage, il demande au serveur la
// liste des dieux chargés (GET /api/dieux) puis charge l'interface de chacun :
// olympe/dieux/<nom>/interface/carte.js (et carte.css). Une carte s'enregistre
// avec Iris.carte(nom, {...}) (voir « Le contrat d'une carte » plus bas).
// Un dieu sans carte a une carte générique ; le menu ouvre n'importe quel dieu.
//
// Sécurité : tout texte venant du serveur est inséré avec textContent (jamais
// innerHTML). Seules les icônes, écrites par nous, passent par innerHTML.

'use strict';

const NBSP = ' ';
const NARROW_NBSP = ' ';
const SVG_NS = 'http://www.w3.org/2000/svg';
const BACK_HOME_MS = 2 * 60 * 1000;     // sans nouvelle demande, retour à l'accueil après 2 min
const ACCUEIL = 'accueil';
const OUVRIR_DIEU = 'ouvrir_dieu';     // « Hélios » tout court : la carte du dieu et son menu

const $ = (selector) => document.querySelector(selector);
const logEl = $('#log');
const formEl = $('#form');
const inputEl = $('#text');
const statusEl = $('#status');
const stageTitleEl = $('#stage-title');
const stageBodyEl = $('#stage-body');
const homeBtn = $('#home');
const railEl = $('#rail');
const micBtn = $('#mic');
const reglagesBtn = $('#reglages-btn');
const filEl = $('#fil');
const mainEl = $('#main');
const replierBtn = $('#replier');
const menuBtn = $('#menu-btn');
const menuEl = $('#menu');
const sonnerieEl = $('#sonnerie');

let lastEventId = 0;
let online = null;
let latest = {};                // dernier état reçu du serveur
const log = [];                 // tous les messages de la conversation (300 au plus)
let colleEnBas = true;          // le fil suit les nouveaux messages (sauf si on remonte le lire)
let focus = { god: ACCUEIL, intent: null, at: Date.now() };
let drawnStage = '';            // signature de la scène dessinée (pour ne redessiner que si ça change)
let drawnRail = '';
let dieux = null;               // dieux chargés, d'après le serveur : [{nom, titre, carte, style}]
let appli = null;               // appli autonome (web_main.py --appli ploutos) : {nom, titre}, sinon null
const CARTES = {};              // nom du dieu -> sa carte (Iris.carte)

// ---- Petits outils -----------------------------------------------------------------

/** Crée un élément : el('li', {class: 'row', text: 'Salon'}, enfant1, enfant2) */
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'style') Object.assign(node.style, value);   // jamais d'attribut style (interdit par la CSP)
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (value === true) node.setAttribute(key, '');
    else if (value !== false && value != null) node.setAttribute(key, value);
  }
  node.append(...children.filter((c) => c != null && c !== false));
  return node;
}

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const percent = (value) => `${value}${NARROW_NBSP}%`;
const quote = (text) => `«${NBSP}${text}${NBSP}»`;
const pad2 = (n) => String(n).padStart(2, '0');

/** Icône d'un dieu (icons.js). Sans icône validée : une simple facette neutre. */
function godIcon(name, extraClass = '') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 32 32');
  svg.setAttribute('class', `god-icon ${extraClass}`.trim());
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = (window.GOD_ICONS || {})[name]
    || '<path class="gf-n" d="M16 4l10 12-10 12L6 16z"/><path class="gf-b" d="M16 4l10 12H16z"/><circle cx="16" cy="16" r="2" class="gf-a"/>';
  return svg;
}

/** Petit dessin au trait (icônes de commande : lecture, micro...). */
function stroke(paths, viewBox = '0 0 24 24') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = paths;
  return svg;
}
const MIC = '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>';

/** Appel au serveur ; lève une Error avec un message lisible en cas de problème. */
async function request(path, body) {
  const options = body === undefined
    ? {}
    : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
  const response = await fetch(path, options);
  let data = {};
  try { data = await response.json(); } catch { /* réponse sans JSON */ }
  if (response.status === 401 && path !== '/api/login') showLogin();   // code PIN demandé
  if (!response.ok) throw new Error(data.error || `Erreur ${response.status}`);
  return data;
}

/** fetch() échoue avec une TypeError quand le serveur est injoignable. */
const describeError = (error) =>
  error instanceof TypeError ? 'Impossible de joindre Olympe.' : error.message;

// ---- Le contrat d'une carte ----------------------------------------------------------
//
// Iris.carte('nom-du-dieu', {            // exemple
//   titre: 'Sommeil',                     // ou une fonction (état) -> texte
//   icone: 'nom-du-dieu',                 // facultatif (par défaut : le nom du dieu)
//   donnees: (etat, focus) => [...],      // ce qui, s'il change, fait redessiner la carte
//   dessiner: (etat, focus) => [...],     // les éléments de la carte sur la scène
//   animer: (etat) => {},                 // facultatif : appelé chaque seconde (barre de lecture...)
//   montrer: (evenement) => true,         // facultatif : afficher la carte après cette réponse ?
//                                         //   true, false, ou 'accueil' (montrer l'accueil)
//   accueil: (etat) => [...],             // facultatif : sa section sur l'accueil
//   ordreAccueil: 10,                     // place de cette section (petit = en haut)
//   tuile: (etat, focus) => Iris.tuile(...) ou null,   // facultatif : sa tuile dans « En cours »
//   ordre: 10,                            // place de la tuile dans « En cours »
//   raccourcis: false,                    // facultatif : ne pas ajouter ses raccourcis (menu « Dieux »)
//                                         //   sous la carte quand on l'ouvre par son nom (« Hélios »)
// });
// focus = { god, intent } : le dieu affiché et la dernière intention.
//
// Outils pour les cartes : Iris.el (créer un élément), Iris.agir(intention, params)
// (renvoie la réponse du serveur, ou null en cas d'erreur), Iris.fenetre({...}) et
// Iris.champ(...) pour un formulaire dans une fenêtre (voir plus bas).

function enregistrerCarte(nom, def) {
  CARTES[nom] = { icone: nom, ordre: 50, ordreAccueil: 50, ...def };
  drawnStage = '';
  drawnRail = '';
}

/** Tuile du rail « En cours » pour un dieu : icône, nom, petit texte, lignes. */
function tuile(nom, petit, ...lignes) {
  const carte = CARTES[nom] || {};
  return tile(nom, carte.icone || nom, titreDuDieu(nom), petit, ...lignes);
}

/** Appelle le code d'une carte : s'il plante, on le note et on continue sans lui
    (une carte en panne ne doit jamais faire tomber toute l'interface). */
function protege(nom, quoi, fn, defaut) {
  try {
    return fn();
  } catch (error) {
    console.error(`Carte de ${nom} (${quoi}) :`, error);
    return defaut;
  }
}

const titreDuDieu = (nom) => (dieux || []).find((d) => d.nom === nom)?.titre || capitalize(nom);

// ---- Fenêtre (formulaire par-dessus la page) ------------------------------------------
// Iris.fenetre({ titre, intro, contenu: [éléments], texteValider, valider: async (form) => ..., annuler })
// ouvre une fenêtre modale (<dialog>) : Échap ou « Annuler » la ferment (annuler: false : pas de
// bouton « Annuler », pour une fenêtre qui agit tout de suite et se ferme par « Fermer »). « Valider »
// vérifie d'abord les champs (required, min, max...) ; si valider() renvoie false,
// la fenêtre reste ouverte.

let fenetreOuverte = null;

function fenetre({ titre, intro = null, contenu = [], texteValider = 'Valider', valider = () => true,
  annuler = true }) {
  if (fenetreOuverte) fenetreOuverte.close();
  const boutonValider = el('button', { type: 'submit', class: 'btn primary', text: texteValider });
  const form = el('form', { class: 'fenetre-form', novalidate: true },
    el('h2', { class: 'fenetre-titre', text: titre }),
    intro ? el('p', { class: 'fenetre-intro', text: intro }) : null,
    ...contenu,
    el('div', { class: 'fenetre-actions' },
      annuler ? el('button', { type: 'button', class: 'btn ghost', text: 'Annuler', onclick: () => dialog.close() }) : null,
      boutonValider));
  const dialog = el('dialog', { class: 'fenetre', 'aria-label': titre }, form);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;          // le navigateur montre le champ à corriger
    boutonValider.disabled = true;
    try {
      const ok = await valider(form);
      if (ok !== false) dialog.close();
    } finally {
      boutonValider.disabled = false;
    }
  });
  dialog.addEventListener('close', () => { dialog.remove(); if (fenetreOuverte === dialog) fenetreOuverte = null; });
  document.body.append(dialog);
  fenetreOuverte = dialog;
  dialog.showModal();
  return dialog;
}

/** Un champ de formulaire avec son étiquette : Iris.champ('Sommeil', {name, type, min...}, 'h'). */
function champ(etiquette, attrs, unite = null, aide = null) {
  const id = `champ-${attrs.name}`;
  return el('div', { class: 'champ' },
    el('label', { for: id, text: etiquette }),
    // l'unité (« min », « h ») est toujours réservée, même vide : les champs restent alignés
    el('div', { class: 'champ-ligne' }, el('input', { id, ...attrs }),
      el('span', { class: 'champ-unite', text: unite || '', 'aria-hidden': unite ? false : 'true' })),
    aide ? el('span', { class: 'champ-aide', text: aide }) : null);
}

// Ce que les cartes des dieux peuvent utiliser
window.Iris = Object.freeze({
  carte: enregistrerCarte,
  choisirFichier: (nom) => choisirFichier(nom),
  envoyerFichier: (nom, fichier) => envoyerFichier(nom, fichier),
  ouvrirAppli: (nom) => ouvrirAppli(nom),
  tuile,
  el,
  icone: godIcon,
  trait: stroke,
  agir: act,
  fenetre,
  champ,
  majuscule: capitalize,
  pourcent: percent,
  guillemets: quote,
  deuxChiffres: pad2,
  NBSP,
  NARROW_NBSP,
  SVG_NS,
});

// ---- Code PIN ------------------------------------------------------------------------

const loginEl = $('#login');
const pinEl = $('#pin');
const loginErrorEl = $('#login-error');

function showLogin() {
  if (!loginEl.hidden) return;
  loginEl.hidden = false;
  loginErrorEl.textContent = '';
  pinEl.value = '';
  pinEl.focus();
}

// ---- Accès invité (Hécate) : un badge, et pas de réglages ------------------------------
const inviteBadge = $('#invite-badge');

async function verifierSession() {
  try {
    const s = await request('/api/session');
    const invite = s.role === 'invite';
    document.body.classList.toggle('invite', invite);
    inviteBadge.hidden = !invite;
    if (invite) {
      const fin = s.expire ? new Date(s.expire * 1000) : null;
      inviteBadge.textContent = `Invité · ${s.nom || ''}`;
      inviteBadge.title = fin ? `Accès jusqu’au ${fin.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}` : '';
    }
  } catch { /* pas grave : on réessaiera */ }
}

$('#login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  try {
    await request('/api/login', { pin: pinEl.value });
    loginEl.hidden = true;
    verifierSession();
    refresh();
  } catch (error) {
    loginErrorEl.textContent = describeError(error);
    pinEl.select();
  }
});

// ---- Conversation : tout le fil, le plus récent en bas ----------------------------------

function messageItem(event) {
  const kind = event.kind === 'speak' ? 'notice' : event.kind;   // user | heard | olympe | notice
  if (kind === 'heard') return el('li', { class: 'heard', text: `compris : ${quote(event.text)}`, title: event.time });
  const item = el('li', { class: event.erreur ? `${kind} error` : kind, title: event.time });
  if (kind === 'user' && event.source === 'voice') {
    item.append(el('span', { class: 'said', title: 'dit à voix haute' }, stroke(MIC)));
  }
  item.append(event.text);
  return item;
}

/** Descend tout en bas du fil (le dernier message, juste au-dessus de la carte). */
function descendreFil() {
  filEl.scrollTop = filEl.scrollHeight;
  colleEnBas = true;
}

function renderLog(forcer = false) {
  if (log.length === 0) {
    logEl.replaceChildren(el('li', {
      class: 'empty',
      text: `Dis ${quote('Olympe')} ou écris, par exemple ${quote('quel temps demain ?')} ou ${quote('allume le salon')}.`,
    }));
    return;
  }
  logEl.replaceChildren(...log.map(messageItem));
  // On ne fait pas sauter la lecture de quelqu'un qui est remonté dans le fil
  if (colleEnBas || forcer) descendreFil();
}

// Remonter dans le fil le « décolle » du bas ; y redescendre le recolle
filEl.addEventListener('scroll', () => {
  colleEnBas = filEl.scrollHeight - filEl.scrollTop - filEl.clientHeight < 48;
});
// La place du fil change (carte repliée, clavier du téléphone, fenêtre) : on reste en bas
if (window.ResizeObserver) new ResizeObserver(() => { if (colleEnBas) descendreFil(); }).observe(filEl);

// ---- Carte repliable : une ligne, pour laisser la place à la conversation ----------------
function replier(replie) {
  mainEl.classList.toggle('replie', replie);
  replierBtn.setAttribute('aria-expanded', String(!replie));
  const texte = replie ? 'Déplier la carte' : 'Replier la carte';
  replierBtn.setAttribute('aria-label', texte);
  replierBtn.title = texte;
  try { localStorage.setItem('olympe-carte-repliee', replie ? '1' : '0'); } catch { /* navigation privée */ }
}

replierBtn.addEventListener('click', () => replier(!mainEl.classList.contains('replie')));
try { replier(localStorage.getItem('olympe-carte-repliee') === '1'); } catch { replier(false); }

function localNotice(text) {
  log.push({ kind: 'speak', text, time: '', erreur: true });
  renderLog(true);
}

// ---- Quel dieu montrer sur la scène après une réponse ? --------------------------------

function renderEvents(events) {
  const fresh = events.filter((event) => event.id > lastEventId);   // évite les doublons si deux requêtes se croisent
  if (fresh.length === 0) return;
  const deToi = fresh.some((event) => event.kind === 'user');      // tu viens de parler : on redescend
  for (const event of fresh) {
    log.push(event);
    lastEventId = event.id;
    // « Hélios » : on a nommé un dieu -> sa carte (ou la carte générique) et son menu
    if (event.kind === 'olympe' && event.intent === OUVRIR_DIEU && event.god) {
      setFocus(event.god, OUVRIR_DIEU);
      continue;
    }
    const carte = event.kind === 'olympe' && CARTES[event.god];
    if (!carte) continue;                 // un dieu sans carte ne change pas la scène
    const montrer = carte.montrer ? protege(event.god, 'montrer', () => carte.montrer(event), false) : true;
    if (montrer === ACCUEIL) setFocus(ACCUEIL, event.intent);
    else if (montrer) setFocus(event.god, event.intent);
  }
  if (log.length > 300) log.splice(0, log.length - 300);
  renderLog(deToi);
}

formEl.addEventListener('submit', async (submitEvent) => {
  submitEvent.preventDefault();
  const text = inputEl.value.trim();
  if (!text) return;
  const button = formEl.querySelector('button[type=submit]');
  inputEl.value = '';
  button.disabled = true;
  try {
    await request('/api/command', { text });
  } catch (error) {
    localNotice(describeError(error));
    inputEl.value = text;          // on rend la phrase pour qu'elle puisse être renvoyée
  } finally {
    button.disabled = false;
    inputEl.focus();
    refresh();
  }
});

// ---- Micro -----------------------------------------------------------------------------------
// Deux micros possibles :
//  - celui de CET appareil (téléphone, PC…) : la page enregistre, le serveur transcrit (Whisper)
//    et la réponse est lue par le navigateur. Les navigateurs ne le permettent qu'en https ou
//    sur localhost ;
//  - celui du PC où tourne Olympe (option --voix ou menu ⚙) : le bouton dit « écoute maintenant ».

const SILENCE_MS = 1200;          // fin de phrase : 1,2 s de silence après avoir parlé
const ATTENTE_MAX_MS = 6000;      // personne ne parle : on abandonne
const PHRASE_MAX_MS = 15000;      // une commande ne dure pas plus

const microNavigateurPossible = () => Boolean(window.isSecureContext && navigator.mediaDevices
  && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
let enregistrement = null;        // { arreter } pendant qu'on enregistre

// Dictée du navigateur (Olympe-web, sans serveur) : « micro » vaut « navigateur » dans l'état
const Dictee = window.SpeechRecognition || window.webkitSpeechRecognition;
const dicteeNavigateur = () => Boolean(Dictee && latest && latest.micro === 'navigateur');

function dicterIci() {
  const reco = new Dictee();
  reco.lang = 'fr-FR';
  reco.interimResults = false;
  reco.maxAlternatives = 1;
  let texte = '';
  reco.onresult = (e) => { texte = e.results[0][0].transcript; };
  reco.onerror = (e) => { if (e.error === 'not-allowed') localNotice('Micro refusé : autorise-le pour cette page.'); };
  reco.onend = async () => {
    enregistrement = null;
    renderStatus(latest && latest.iris);
    if (!texte) { localNotice('Je n’ai rien entendu.'); return; }
    try {
      const reponse = await request('/api/command', { text: texte });
      lireAVoixHaute(reponse.reply);
    } catch (error) {
      localNotice(describeError(error));
    } finally {
      refresh();
    }
  };
  enregistrement = { arreter: () => reco.stop() };
  renderStatus(latest && latest.iris);
  reco.start();
}

function lireAVoixHaute(texte) {
  if (!window.speechSynthesis || !texte) return;
  const phrase = new SpeechSynthesisUtterance(texte);
  phrase.lang = 'fr-FR';
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(phrase);
}

const enBase64 = (blob) => new Promise((resolve, reject) => {
  const lecteur = new FileReader();
  lecteur.onload = () => resolve(String(lecteur.result).split(',')[1] || '');
  lecteur.onerror = () => reject(lecteur.error);
  lecteur.readAsDataURL(blob);
});

async function ecouterIci() {
  let flux;
  try {
    flux = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  } catch {
    localNotice('Micro refusé : autorise-le pour cette page dans le navigateur.');
    return;
  }
  const morceaux = [];
  const recorder = new MediaRecorder(flux);
  recorder.ondataavailable = (e) => { if (e.data.size) morceaux.push(e.data); };
  // Détection du silence : on mesure le volume plusieurs fois par seconde
  const contexte = new AudioContext();
  const analyse = contexte.createAnalyser();
  analyse.fftSize = 1024;
  contexte.createMediaStreamSource(flux).connect(analyse);
  const echantillons = new Float32Array(analyse.fftSize);
  const debut = performance.now();
  let aParle = false; let dernierSon = debut; let annule = false;
  const fini = new Promise((resolve) => { recorder.onstop = resolve; });
  const arreter = (abandon = false) => {
    annule = annule || abandon;
    if (recorder.state === 'recording') recorder.stop();
  };
  enregistrement = { arreter };
  renderStatus(latest && latest.iris);
  // setInterval (pas requestAnimationFrame) : continue même si l'onglet passe en arrière-plan
  const surveiller = () => {
    if (recorder.state !== 'recording') { clearInterval(minuterie); return; }
    analyse.getFloatTimeDomainData(echantillons);
    const volume = Math.sqrt(echantillons.reduce((s, v) => s + v * v, 0) / echantillons.length);
    const maintenant = performance.now();
    if (volume > 0.02) { aParle = true; dernierSon = maintenant; }
    if (aParle && maintenant - dernierSon > SILENCE_MS) arreter();
    else if (!aParle && maintenant - debut > ATTENTE_MAX_MS) arreter(true);
    else if (maintenant - debut > PHRASE_MAX_MS) arreter();
  };
  recorder.start();
  const minuterie = setInterval(surveiller, 100);
  await fini;
  flux.getTracks().forEach((piste) => piste.stop());
  contexte.close();
  enregistrement = { envoi: true };
  renderStatus(latest && latest.iris);
  try {
    if (annule || !aParle) { localNotice('Je n’ai rien entendu.'); return; }
    const audio = await enBase64(new Blob(morceaux, { type: recorder.mimeType }));
    const reponse = await request('/api/ecoute', { audio, type: recorder.mimeType });
    lireAVoixHaute(reponse.reply);
  } catch (error) {
    localNotice(describeError(error));
  } finally {
    enregistrement = null;
    refresh();
  }
}

micBtn.addEventListener('click', async () => {
  if (enregistrement && enregistrement.arreter) { enregistrement.arreter(); return; }   // re-clic : fin
  if (enregistrement) return;                                                      // envoi en cours
  const serveurPret = latest && latest.micro === 'pret';
  const voixDuPc = latest && latest.iris && latest.iris.state !== 'off';
  if (dicteeNavigateur()) { dicterIci(); return; }
  if (serveurPret && microNavigateurPossible()) { ecouterIci(); return; }
  if (voixDuPc) {
    try {
      await request('/api/listen', {});
    } catch (error) {
      localNotice(describeError(error));
    }
    refresh();
    return;
  }
  localNotice(serveurPret
    ? `Le micro de la page demande https : ouvre https://${window.location.hostname}:8443 (si Olympe y est ouvert).`
    : 'La reconnaissance vocale se prépare sur le serveur…');
});

// ---- Réglages d'Iris (⚙) : ampoules réelles ou simulées, voix du PC -------------------------

function choixRadio(nom, valeur, texte, coche, desactive) {
  return el('label', { class: 'champ-case' },
    el('input', { type: 'radio', name: nom, value: valeur, checked: coche, disabled: desactive }),
    el('span', { text: texte }));
}

async function ouvrirReglagesIris() {
  let r;
  try {
    r = await request('/api/iris');
  } catch (error) {
    localNotice(describeError(error));
    return;
  }
  if (r.navigateur) { ouvrirReglagesNavigateur(r); return; }
  const L = r.lumieres; const V = r.voix;
  const imposeL = L.source === 'option'; const imposeV = V.source === 'option';
  const aide = (texte, classe = 'champ-aide') => (texte ? el('p', { class: classe, text: texte }) : null);
  const etatLumieres = L.erreur || (L.actif === 'homeassistant' ? 'En ce moment : ampoules réelles ✓'
    : 'En ce moment : lumières simulées.');
  const etatVoix = V.erreur || (V.active ? `En ce moment : Iris écoute le micro du PC ✓${V.eveil === 'vosk'
    ? ' (mot d’éveil léger : Whisper ne se réveille que pour « Iris » ou « Olympe »)' : ''}` : 'En ce moment : voix du PC éteinte.');
  const micro = { pret: 'prêt ✓', chargement: 'en préparation…', absent: 'pas installé sur le serveur',
    erreur: 'en panne' }[r.micro_serveur] || r.micro_serveur;
  fenetre({
    titre: 'Réglages d’Iris',
    intro: 'Gardés pour les prochains lancements : « python3 web_main.py » suffit.',
    texteValider: r.peut_redemarrer ? 'Enregistrer et redémarrer' : 'Enregistrer',
    contenu: [
      el('p', { class: 'fenetre-section', text: 'Ampoules' }),
      choixRadio('lumieres', 'homeassistant', 'Réelles (Home Assistant)', L.choix === 'homeassistant', imposeL),
      choixRadio('lumieres', 'fake', 'Simulées (pour essayer sans ampoules)', L.choix !== 'homeassistant', imposeL),
      aide(etatLumieres, L.erreur ? 'champ-aide champ-erreur' : 'champ-aide'),
      !r.ha_configure ? aide('Home Assistant n’est pas encore renseigné : HA_URL et HA_TOKEN dans .env, '
        + 'et les pièces dans lumieres.yaml (voir python3 scripts/home_assistant.py).') : null,
      imposeL ? aide('Imposé au lancement par l’option --lights.') : null,
      el('p', { class: 'fenetre-section', text: 'Voix' }),
      el('label', { class: 'champ-case' },
        el('input', { type: 'checkbox', name: 'voix', checked: V.choix, disabled: imposeV }),
        el('span', { text: 'Écouter le micro du PC : « Olympe, … » ou « Iris, … »' })),
      aide(etatVoix, V.erreur ? 'champ-aide champ-erreur' : 'champ-aide'),
      imposeV ? aide('Imposé au lancement par l’option --voix / --no-voix.') : null,
      aide(`Micro de cette page (bouton 🎤) : ${micro}${microNavigateurPossible() ? ''
        : ` — ici, il faut la page en https : https://${window.location.hostname}:8443`}.`),
    ],
    valider: async (form) => {
      const choix = {};
      const lum = form.querySelector('input[name=lumieres]:checked');
      if (!imposeL && lum) choix.lumieres = lum.value;
      if (!imposeV) choix.voix = form.elements.voix.checked;
      if (!Object.keys(choix).length) return true;
      try {
        const res = await request('/api/iris', choix);
        if (res.redemarrage) localNotice('Olympe redémarre… la page se reconnecte toute seule.');
      } catch (error) {
        localNotice(describeError(error));
        return false;
      }
      return true;
    },
  });
}

/** Olympe-web : les réglages de CET appareil (le .env d'un ordinateur), gardés dans le navigateur. */
function ouvrirReglagesNavigateur(r) {
  const a = r.appareil; const L = r.lumieres;
  const aide = (texte, classe = 'champ-aide') => (texte ? el('p', { class: classe, text: texte }) : null);
  const secret = (nom, etiquette, renseigne, note) => champ(etiquette, { name: nom, type: 'password', autocomplete: 'off',
    placeholder: renseigne ? 'déjà renseigné (laisse vide pour le garder)' : '' }, null, note);
  fenetre({
    titre: 'Réglages de cet appareil',
    intro: 'Gardés dans ce navigateur, seulement sur cet appareil (ils ne voyagent pas avec la synchronisation).',
    texteValider: 'Enregistrer',
    contenu: [
      champ('Ta ville (météo d’Éole)', { name: 'OLYMPE_VILLE', autocomplete: 'off', value: a.OLYMPE_VILLE || '' }),
      el('p', { class: 'fenetre-section', text: 'Ampoules' }),
      choixRadio('OLYMPE_LUMIERES', 'homeassistant', 'Réelles (Home Assistant)', a.OLYMPE_LUMIERES === 'homeassistant'),
      choixRadio('OLYMPE_LUMIERES', 'fake', 'Simulées', a.OLYMPE_LUMIERES !== 'homeassistant'),
      aide(L.erreur || (L.actif === 'homeassistant' ? 'En ce moment : ampoules réelles ✓' : 'En ce moment : lumières simulées.'),
        L.erreur ? 'champ-aide champ-erreur' : 'champ-aide'),
      champ('Adresse de Home Assistant', { name: 'HA_URL', type: 'url', autocomplete: 'off', placeholder: 'https://…',
        value: a.HA_URL || '' }, null, 'En https, joignable depuis ce téléphone, avec cette page autorisée '
        + '(cors_allowed_origins dans la configuration de Home Assistant).'),
      secret('HA_TOKEN', 'Jeton de Home Assistant', a.HA_TOKEN),
      el('p', { class: 'fenetre-section', text: 'Renfort IA (facultatif)' }),
      secret('GROQ_API_KEY', 'Clé Groq', a.GROQ_API_KEY, 'Pour les questions que les règles ne comprennent pas.'),
    ],
    valider: async (form) => {
      const appareil = {};
      for (const nom of ['OLYMPE_VILLE', 'HA_URL', 'HA_TOKEN', 'GROQ_API_KEY']) appareil[nom] = form.elements[nom].value;
      const lum = form.querySelector('input[name=OLYMPE_LUMIERES]:checked');
      if (lum) appareil.OLYMPE_LUMIERES = lum.value;
      try {
        await request('/api/iris', { appareil });
        localNotice('Réglages enregistrés.');
      } catch (error) {
        localNotice(describeError(error));
        return false;
      }
      return true;
    },
  });
}

reglagesBtn.addEventListener('click', ouvrirReglagesIris);

// ---- Fichiers envoyés à un dieu (un emploi du temps .ics, par exemple) -------------------------
// Un dieu déclare les extensions qu'il accepte (/api/dieux : « fichiers »). On peut lui
// envoyer un fichier avec un bouton de sa carte (Iris.choisirFichier) ou en le glissant
// n'importe où sur la page. Le fichier voyage en JSON, comme toute requête POST.

const MAX_FICHIER = 2 * 1024 * 1024;
const extension = (nom) => (nom.match(/\.[^.]+$/) || [''])[0].toLowerCase();
const dieuPourFichier = (nom) => (dieux || []).find((d) => (d.fichiers || []).includes(extension(nom)));

async function envoyerFichier(nom, fichier) {
  if (fichier.size > MAX_FICHIER) {
    localNotice(`« ${fichier.name} » est trop gros (2 Mo au plus).`);
    return;
  }
  try {
    const contenu = await fichier.text();
    await request(`/api/dieux/${encodeURIComponent(nom)}/fichier`, { nom: fichier.name, contenu });
    setFocus(nom);                              // la carte du dieu montre le résultat
  } catch (error) {
    localNotice(describeError(error));
  }
  refresh();
}

/** Ouvre le sélecteur de fichiers, limité aux extensions que ce dieu accepte. */
function choisirFichier(nom) {
  const dieu = (dieux || []).find((d) => d.nom === nom);
  const champ = el('input', { type: 'file', accept: (dieu?.fichiers || []).join(','), hidden: true,
    onchange: () => { if (champ.files[0]) envoyerFichier(nom, champ.files[0]); champ.remove(); } });
  document.body.append(champ);
  champ.click();
}

// Glisser-déposer : partout sur la page, vers le dieu qui accepte ce type de fichier
const avecFichiers = (event) => [...(event.dataTransfer?.types || [])].includes('Files');
let profondeurGlisser = 0;
document.addEventListener('dragenter', (event) => {
  if (!avecFichiers(event)) return;
  profondeurGlisser += 1;
  document.body.classList.add('depot');
});
document.addEventListener('dragleave', (event) => {
  if (!avecFichiers(event)) return;
  profondeurGlisser = Math.max(0, profondeurGlisser - 1);
  if (profondeurGlisser === 0) document.body.classList.remove('depot');
});
document.addEventListener('dragover', (event) => { if (avecFichiers(event)) event.preventDefault(); });
document.addEventListener('drop', (event) => {
  if (!avecFichiers(event)) return;
  event.preventDefault();
  profondeurGlisser = 0;
  document.body.classList.remove('depot');
  for (const fichier of event.dataTransfer.files) {
    const dieu = dieuPourFichier(fichier.name);
    if (dieu) envoyerFichier(dieu.nom, fichier);
    else localNotice(`Aucun dieu n'accepte « ${fichier.name} ».`);
  }
});

/** Exécute une action d'Olympe (allumer, morceau suivant...) puis rafraîchit. */
async function act(name, params = {}) {
  let reponse = null;
  try {
    reponse = await request('/api/intent', { name, params });
  } catch (error) {
    localNotice(describeError(error));
  }
  refresh();
  return reponse;
}


// ---- La scène ------------------------------------------------------------------------

function setFocus(god, intent = null) {
  focus = { god, intent, at: Date.now() };
  drawnStage = '';                     // redessiner, même si les données n'ont pas changé
  stageBodyEl.classList.remove('enter');
  void stageBodyEl.offsetWidth;        // relance l'animation d'entrée
  stageBodyEl.classList.add('enter');
  renderStage();
  renderRail();
}

homeBtn.addEventListener('click', () => setFocus(ACCUEIL));

/** Les cartes des dieux chargés, dans l'ordre demandé. */
function cartes(ordre) {
  return Object.entries(CARTES)
    .filter(([nom]) => !dieux || dieux.some((d) => d.nom === nom))
    .sort(([, a], [, b]) => a[ordre] - b[ordre]);
}

/** L'accueil : chaque dieu y ajoute sa section (Hélios les pièces, Héphaïstos les routines...). */
const ACCUEIL_VUE = {
  titre: 'Accueil',
  icone: 'iris',
  donnees: (s) => cartes('ordreAccueil').filter(([, c]) => c.accueil)
    .map(([nom, c]) => [nom, protege(nom, 'donnees', () => c.donnees(s, focus), null)]),
  dessiner: (s) => {
    const sections = cartes('ordreAccueil').filter(([, c]) => c.accueil)
      .flatMap(([nom, c]) => protege(nom, 'accueil', () => c.accueil(s), null) || []);
    return sections.length ? sections : [el('p', { class: 'empty-note', text: dieux && dieux.length
      ? `Olympe est prêt. Parle-lui, ou ouvre le menu pour aller voir un dieu.`
      : `Olympe est prêt. Dis ${quote('Olympe')} pour commencer.` })];
  },
};

/** Carte d'un dieu qui n'a pas (encore) la sienne : sa dernière réponse. */
function carteGenerique(nom) {
  const derniere = () => [...log].reverse().find((e) => e.kind === 'olympe' && e.god === nom);
  return {
    titre: titreDuDieu(nom),
    icone: nom,
    donnees: () => [derniere()?.id],
    dessiner: () => {
      const e = derniere();
      const actions = actionsDuDieu(nom);
      return [el('p', { class: e ? 'generic-reply' : 'empty-note',
        text: e ? e.text : `${titreDuDieu(nom)} n'a pas encore de carte. Parle-lui dans la conversation.` }),
      actions.length ? el('div', { class: 'generic-actions' }, ...actions.map((a) => boutonAction(a, 'btn'))) : null];
    },
  };
}

/** Les raccourcis d'un dieu (déclarés par ses skills, envoyés par /api/dieux). */
const actionsDuDieu = (nom) => (dieux || []).find((d) => d.nom === nom)?.actions || [];

function boutonAction(action, classe, avant = null) {
  return el('button', { class: classe, type: 'button', text: action.label,
    onclick: () => { if (avant) avant(); act(action.intent, action.params); } });
}

function vueCourante() {
  // Appli autonome : son dieu tient lieu d'accueil, on ne le quitte jamais
  if (focus.god === ACCUEIL) return appli ? vueDuDieu(appli.nom) : ACCUEIL_VUE;
  return vueDuDieu(focus.god);
}

function vueDuDieu(nom) {
  const carte = CARTES[nom];
  if (!carte) return carteGenerique(nom);
  // Chaque appel est protégé : si la carte plante, on montre la carte générique
  const generique = carteGenerique(nom);
  return {
    ...carte,
    titre: (s) => protege(nom, 'titre', () => (typeof carte.titre === 'function' ? carte.titre(s) : carte.titre), generique.titre),
    donnees: (s, f) => protege(nom, 'donnees', () => carte.donnees(s, f), ['panne']),
    dessiner: (s, f) => {
      const dessin = protege(nom, 'dessiner', () => carte.dessiner(s, f), null);
      if (!dessin) return generique.dessiner();
      // Ouverte par son nom : ses raccourcis (son menu) sous la carte, sauf si elle les montre déjà
      const actions = f && f.intent === OUVRIR_DIEU && carte.raccourcis !== false ? actionsDuDieu(nom) : [];
      return actions.length ? [...dessin, el('div', { class: 'generic-actions menu-du-dieu' },
        ...actions.map((a) => boutonAction(a, 'chip')))] : dessin;
    },
    animer: carte.animer ? (s) => protege(nom, 'animer', () => carte.animer(s)) : null,
  };
}

function renderStage() {
  if (focus.god !== ACCUEIL && Date.now() - focus.at > BACK_HOME_MS) focus = { god: ACCUEIL, intent: null, at: Date.now() };
  const vue = vueCourante();
  // Pendant qu'on fait glisser un curseur de la scène, on ne redessine pas
  if (stageBodyEl.contains(document.activeElement) && document.activeElement.type === 'range') return;
  const signature = JSON.stringify([focus.god, vue.donnees(latest, focus)]);
  if (signature === drawnStage) {
    if (vue.animer) vue.animer(latest);
    return;
  }
  drawnStage = signature;
  const titre = typeof vue.titre === 'function' ? vue.titre(latest) : vue.titre;
  const sousTitre = focus.god === ACCUEIL || titre === titreDuDieu(focus.god) ? null
    : el('span', { class: 'god', text: titreDuDieu(focus.god) });
  stageTitleEl.replaceChildren(godIcon(vue.icone), titre, sousTitre || '');
  homeBtn.hidden = focus.god === ACCUEIL;
  stageBodyEl.replaceChildren(...vue.dessiner(latest, focus));
}

// ---- Le rail « En cours » -----------------------------------------------------------------

function tile(god, icon, name, small, ...lines) {
  return el('button', {
    class: focus.god === god ? 'tile is-focus' : 'tile', type: 'button',
    'aria-label': `Afficher ${name}`, onclick: () => setFocus(god),
  }, el('span', { class: 'tile-head' }, godIcon(icon), name, small ? el('small', { text: small }) : null), ...lines);
}

/** Ce qui tourne et peut être arrêté (sauf ce qui sonne : c'est dans le bandeau). */
function tuileEnCours() {
  const items = (latest.en_cours || []).filter((e) => !e.sonne);
  if (!items.length) return null;
  return el('div', { class: 'tile tile-stop' },
    el('span', { class: 'tile-head' }, 'En ce moment'),
    ...items.map((e) => el('div', { class: 'stop-line' },
      godIcon((CARTES[e.dieu] && CARTES[e.dieu].icone) || e.dieu), el('span', { class: 'stop-text', text: e.texte }),
      el('button', { class: 'btn ghost small', type: 'button', text: 'Arrêter',
        'aria-label': `Arrêter : ${e.texte}`, onclick: () => act('stop', { cle: e.cle }) }))));
}

function renderRail() {
  const tiles = [tuileEnCours(), ...cartes('ordre').filter(([, c]) => c.tuile)
    .map(([nom, c]) => protege(nom, 'tuile', () => c.tuile(latest, focus), null))].filter(Boolean);
  const content = tiles.length ? tiles : [el('p', { class: 'rail-empty', text: 'Rien en cours.' })];
  const signature = content.map((t) => t.outerHTML).join('');
  if (signature === drawnRail) return;
  drawnRail = signature;
  railEl.replaceChildren(...content);
}

// ---- Le menu : ouvrir un dieu sans passer par la conversation -------------------------------

/** Un dieu qui a sa propre appli (dieux/<nom>/appli.js) s'ouvre en plein écran, tel quel. */
const aSonAppli = (nom) => Boolean((dieux || []).find((d) => d.nom === nom && d.appli));
function ouvrirAppli(nom) { location.href = `appli.html?dieu=${encodeURIComponent(nom)}`; }

function renderMenu() {
  const entree = (nom, titre, icone) => el('li', {}, el('button', {
    type: 'button', class: focus.god === nom ? 'menu-item is-focus' : 'menu-item',
    onclick: () => { fermerMenu(); if (aSonAppli(nom)) ouvrirAppli(nom); else setFocus(nom); },
  }, godIcon(icone), titre),
  actionsDuDieu(nom).length ? el('div', { class: 'menu-actions' },
    ...actionsDuDieu(nom).map((a) => boutonAction(a, 'chip', fermerMenu))) : null);
  menuEl.replaceChildren(el('ul', {},
    entree(ACCUEIL, 'Accueil', 'iris'),
    ...(dieux || []).map((d) => entree(d.nom, d.titre, (CARTES[d.nom] && CARTES[d.nom].icone) || d.nom))));
}

function ouvrirMenu() {
  renderMenu();
  menuEl.hidden = false;
  menuBtn.setAttribute('aria-expanded', 'true');
  menuEl.querySelector('button')?.focus();
}

function fermerMenu() {
  menuEl.hidden = true;
  menuBtn.setAttribute('aria-expanded', 'false');
}

menuBtn.addEventListener('click', () => (menuEl.hidden ? ouvrirMenu() : fermerMenu()));
document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !menuEl.hidden) { fermerMenu(); menuBtn.focus(); } });
document.addEventListener('click', (event) => {
  if (!menuEl.hidden && !menuEl.contains(event.target) && !menuBtn.contains(event.target)) fermerMenu();
});

// ---- Sonnerie : un bandeau et un bip tant qu'un minuteur ou un réveil sonne ------------------

let audio = null;               // créé au premier clic : les navigateurs ne jouent pas de son avant
let dernierBip = 0;

function debloquerSon() {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
  } catch { audio = null; }
}
document.addEventListener('pointerdown', debloquerSon);
document.addEventListener('keydown', debloquerSon);

/** Deux bips courts, fabriqués par le navigateur (aucun fichier son). */
function bip() {
  if (!audio || audio.state !== 'running') return;
  const t = audio.currentTime;
  for (const debut of [0, 0.25]) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, t + debut);
    gain.gain.exponentialRampToValueAtTime(0.25, t + debut + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + debut + 0.18);
    osc.connect(gain).connect(audio.destination);
    osc.start(t + debut);
    osc.stop(t + debut + 0.2);
  }
}

function renderSonnerie() {
  const sonnent = (latest.en_cours || []).filter((e) => e.sonne);
  const signature = JSON.stringify(sonnent.map((e) => [e.cle, e.texte]));
  if (signature !== sonnerieEl.dataset.signature) {
    sonnerieEl.dataset.signature = signature;
    sonnerieEl.replaceChildren(...sonnent.map((e) => el('div', { class: 'sonnerie-ligne' },
      el('span', { class: 'sonnerie-icone', 'aria-hidden': 'true', text: '⏰' }),
      el('span', { class: 'sonnerie-texte', text: e.texte }),
      el('button', { class: 'btn primary', type: 'button', text: 'Arrêter',
        onclick: () => act('stop', { cle: e.cle }) }))));
    sonnerieEl.hidden = sonnent.length === 0;
  }
  if (sonnent.length && Date.now() - dernierBip > 1500) {
    dernierBip = Date.now();
    bip();
  }
}

// ---- Chargement des dieux ------------------------------------------------------------------

/** Ajoute un fichier (script ou feuille de style) d'un dieu et attend qu'il soit chargé. */
function charger(tag, attrs) {
  return new Promise((resolve) => {
    const node = el(tag, { ...attrs, onload: resolve, onerror: resolve });   // un dieu en panne ne bloque pas les autres
    document.head.append(node);
  });
}

async function chargerDieux() {
  const data = await request('/api/dieux');
  const attente = [];
  for (const dieu of data.dieux) {
    Object.assign(window.GOD_ICONS = window.GOD_ICONS || {}, dieu.icones);
    const base = `dieux/${encodeURIComponent(dieu.nom)}/`;     // relatif : marche aussi publiée (Olympe-web)
    if (dieu.style) attente.push(charger('link', { rel: 'stylesheet', href: `${base}carte.css` }));
    if (dieu.carte) attente.push(charger('script', { src: `${base}carte.js` }));
  }
  await Promise.all(attente);
  dieux = data.dieux;
  if (data.appli && !appli) devenirAppli(data.appli, data.dieux.find((d) => d.nom === data.appli.nom) || {});
  drawnStage = '';
  drawnRail = '';
}

/** Appli autonome : la page prend le nom, l'icône et le thème du dieu, sans menu ni réglages d'Olympe. */
function devenirAppli(a, dieu) {
  appli = a;
  const base = `dieux/${encodeURIComponent(a.nom)}/`;
  document.body.classList.add('appli', `appli-${a.nom}`);
  document.title = a.titre;
  $('#nom-appli').textContent = a.titre;
  $('#logo').replaceWith(godIcon(a.nom, 'logo'));
  $('#favicon').href = `${base}${dieu.icone_appli ? 'appli.svg' : 'icone.svg'}`;
  inputEl.placeholder = `Écris à ${a.titre}…`;
  $('#fil').setAttribute('aria-label', `Conversation avec ${a.titre}`);
  if (dieu.theme) {
    charger('link', { rel: 'stylesheet', href: `${base}appli.css` }).then(couleurBarre);
    themeBtn.hidden = false;
    appliquerTheme(lireTheme());
  }
}

// ---- Thème d'une appli autonome : automatique (celui du téléphone), clair ou sombre ---------
const themeBtn = $('#theme-btn');
const THEMES = { auto: 'automatique', clair: 'clair', sombre: 'sombre' };
const cleTheme = () => `olympe-theme-${appli ? appli.nom : ''}`;

let themeChoisi = null;          // retenu aussi en mémoire : en navigation privée, localStorage refuse

function lireTheme() {
  if (themeChoisi) return themeChoisi;
  try { const t = localStorage.getItem(cleTheme()); return THEMES[t] ? t : 'auto'; } catch { return 'auto'; }
}

function appliquerTheme(theme) {
  if (theme === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
  const texte = `Thème : ${THEMES[theme]} (changer)`;
  themeBtn.setAttribute('aria-label', texte);
  themeBtn.title = texte;
  couleurBarre();
}

/** La barre du téléphone prend la couleur du fond de l'appli. */
function couleurBarre() {
  const fond = getComputedStyle(document.body).backgroundColor;
  if (fond) document.querySelector('meta[name="theme-color"]').setAttribute('content', fond);
}

themeBtn.addEventListener('click', () => {
  const ordre = Object.keys(THEMES);
  const suivant = ordre[(ordre.indexOf(lireTheme()) + 1) % ordre.length];
  themeChoisi = suivant;
  try { localStorage.setItem(cleTheme(), suivant); } catch { /* navigation privée : le choix dure le temps de la page */ }
  appliquerTheme(suivant);
});
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', couleurBarre);

// ---- État d'Iris et connexion ----------------------------------------------------------------

const IRIS_TEXT = {
  listening: `À l’écoute : dis ${quote('Olympe')} ou ${quote('Iris')}`,
  heard: 'Je t’écoute…',
  thinking: 'Olympe réfléchit…',
  speaking: 'Olympe parle…',
};

function renderStatus(iris) {
  let cls; let text;
  if (online === false) { cls = 'offline'; text = 'Hors ligne : le serveur ne répond plus.'; }
  else if (!iris || iris.state === 'off') { cls = 'online'; text = 'Connectée'; }
  else if (iris.push_to_talk && iris.state === 'listening') { cls = 'heard'; text = 'Parle, je t’écoute…'; }
  else { cls = iris.state; text = IRIS_TEXT[iris.state] || 'Connectée'; }
  if (statusEl.textContent !== text) statusEl.textContent = text;
  statusEl.className = `status ${cls}`;
  const voice = Boolean(iris && iris.state !== 'off');
  const microServeur = Boolean(latest && latest.micro && latest.micro !== 'absent' && latest.micro !== 'navigateur');
  micBtn.hidden = !voice && !microServeur && !dicteeNavigateur();
  if (enregistrement && enregistrement.arreter) {
    statusEl.textContent = 'Parle, je t’écoute… (touche 🎤 pour finir)';
    statusEl.className = 'status heard';
  } else if (enregistrement) {
    statusEl.textContent = IRIS_TEXT.thinking || 'Je réfléchis…';
    statusEl.className = 'status thinking';
  }
  micBtn.classList.toggle('on', Boolean((iris && iris.push_to_talk) || enregistrement));
}

// ---- Nouvelle version du serveur : la page se recharge toute seule ---------------------------
// Après une mise à jour (« mets-toi à jour », git pull + redémarrage), le serveur a un nouveau
// code mais la page garde l'ancien (app.js, cartes des dieux). On retient la version vue au
// chargement ; si le serveur en annonce une autre, on recharge, sans couper une saisie en cours.
let versionDeLaPage = null;

function rechargerSiNouvelleVersion(version) {
  if (!version) return;
  if (versionDeLaPage === null) { versionDeLaPage = version; return; }
  if (version === versionDeLaPage) return;
  const occupe = inputEl.value.trim() !== '' || fenetreOuverte || (enregistrement !== null);
  if (occupe) return;                      // on réessaiera au prochain tour (1 s)
  try { sessionStorage.setItem('olympe-maj', `${versionDeLaPage} → ${version}`); } catch { /* navigation privée */ }
  window.location.reload();
}

function annoncerMiseAJour() {
  let texte = null;
  try {
    texte = sessionStorage.getItem('olympe-maj');
    sessionStorage.removeItem('olympe-maj');
  } catch { /* navigation privée */ }
  if (texte) localNotice(`Olympe a été mis à jour (${texte}) : page rechargée.`);
}

async function refresh() {
  try {
    if (dieux === null) await chargerDieux();
    const state = await request(`/api/state?after=${lastEventId}`);
    online = true;
    rechargerSiNouvelleVersion(state.version);
    latest = state;
    $('#version').textContent = state.version || '';
    renderEvents(state.events);
    renderSonnerie();
    renderStage();
    renderRail();
    renderStatus(state.iris);
  } catch {
    if (loginEl.hidden) { online = false; renderStatus(null); }   // en attente du code : ce n'est pas une panne
  }
}

async function loop() {
  if (loginEl.hidden) await refresh();      // pas de requêtes tant que le code n'est pas saisi
  setTimeout(loop, 1000);     // le prochain tour part APRÈS la fin du précédent : pas d'embouteillage
}

renderLog();
annoncerMiseAJour();
verifierSession();
loop();
