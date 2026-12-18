// Le socle des applis des dieux (appli.html) : chaque dieu-appli a sa propre page, plein écran.
//
// Une appli tourne seule (web_main.py --appli ares, zip, Olympe-web) ou ouverte depuis Olympe
// (appli.html?dieu=ares) : même serveur, mêmes données. Elle se déclare dans dieux/<nom>/appli.js :
//
//   Appli.demarrer({
//     donnees: (etat) => etat.sport,        // ce qui, s'il change, fait redessiner
//     dessiner: (etat) => {...},            // remplit Appli.racine (l'appli garde son propre état : onglet…)
//   });
//
// Outils : Appli.el / Appli.svg (créer des éléments), Appli.agir(intention, params) (une action ;
// renvoie {reponse, etat} une fois l'état relu), Appli.page({...}) (un écran par-dessus, avec retour),
// Appli.feuille({...}) (un panneau en bas), Appli.confirmer(texte), Appli.toast(texte),
// Appli.theme (automatique, clair, sombre), Appli.envoyerFichier(fichier) (un fichier pour ce dieu),
// Appli.appareils(classeTitre) (la section « Mes appareils » des réglages : le coffre),
// Appli.olympe (true si ouverte depuis Olympe).
//
// Sécurité : tout texte venant du serveur est inséré avec textContent (jamais innerHTML).

'use strict';

(() => {
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const $ = (s) => document.querySelector(s);
  const racine = $('#appli');
  const params = new URLSearchParams(location.search);

  function el(tag, attrs = {}, ...enfants) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k === 'style') Object.assign(n.style, v);          // jamais d'attribut style (CSP)
      else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
      else if (v === true) n.setAttribute(k, '');
      else if (v !== false && v != null) n.setAttribute(k, v);
    }
    n.append(...enfants.flat().filter((c) => c != null && c !== false));
    return n;
  }

  function svg(tag, attrs = {}, ...enfants) {
    const n = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
      else if (v != null && v !== false) n.setAttribute(k, v);
    }
    n.append(...enfants.flat().filter((c) => c != null && c !== false).map((c) => (typeof c === 'string' ? document.createTextNode(c) : c)));
    return n;
  }

  // ---- Serveur -----------------------------------------------------------------------------------
  async function requete(chemin, corps) {
    const options = corps === undefined ? {}
      : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) };
    const r = await fetch(chemin, options);
    let data = {};
    try { data = await r.json(); } catch { /* sans JSON */ }
    if (r.status === 401 && chemin !== '/api/login') demanderPin();
    if (!r.ok) throw new Error(data.error || `Erreur ${r.status}`);
    return data;
  }

  // ---- Toast -------------------------------------------------------------------------------------
  let minuterieToast = null;
  function toast(texte) {
    const t = $('#socle-toast');
    t.textContent = texte;
    t.hidden = false;
    clearTimeout(minuterieToast);
    minuterieToast = setTimeout(() => { t.hidden = true; }, 3200);
  }

  // ---- Écrans par-dessus (pages) et panneaux du bas (feuilles) -------------------------------------
  const pile = [];         // pages ouvertes (la dernière est au-dessus)

  function page({ titre, contenu, action = null, classe = '', majAJour = null }) {
    const corps = el('div', { class: 'socle-page-corps' });
    const remplir = () => {
      const c = typeof contenu === 'function' ? contenu(etat) : contenu;
      corps.replaceChildren(...[].concat(c).filter(Boolean));
    };
    const fermer = () => {
      const i = pile.indexOf(p);
      if (i >= 0) pile.splice(i, 1);
      noeud.classList.add('sort');
      setTimeout(() => noeud.remove(), 180);
      (pile[pile.length - 1]?.noeud || racine).querySelector('button, [tabindex]')?.focus?.();
    };
    const bouton = action ? el('button', { type: 'button', class: 'socle-btn texte fort', text: action.texte,
      onclick: async (e) => {
        const b = e.currentTarget;               // currentTarget redevient null après un await
        b.disabled = true;
        try { if ((await action.faire(corps)) !== false) fermer(); } finally { b.disabled = false; }
      } }) : null;
    const noeud = el('section', { class: `socle-page ${classe}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': titre },
      el('header', { class: 'socle-page-tete' },
        el('button', { type: 'button', class: 'socle-icone', 'aria-label': 'Retour', title: 'Retour', onclick: () => fermer() },
          svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: 'M15 5l-7 7 7 7' }))),
        el('h1', { text: titre }), bouton || el('span')),
      corps);
    const p = { noeud, fermer, remplir: majAJour ? () => majAJour(corps, etat) : (typeof contenu === 'function' ? remplir : null) };
    remplir();
    pile.push(p);
    document.body.append(noeud);
    noeud.querySelector('h1').setAttribute('tabindex', '-1');
    noeud.querySelector('h1').focus();
    return p;
  }

  function feuille({ titre, contenu, fermer: surFermer = null }) {
    const d = el('dialog', { class: 'socle-feuille', 'aria-label': titre || 'Panneau' },
      el('div', { class: 'socle-poignee', 'aria-hidden': 'true' }),
      titre ? el('h2', { text: titre }) : null, ...[].concat(contenu).filter(Boolean));
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); });         // clic sur le fond
    d.addEventListener('close', () => { d.remove(); if (surFermer) surFermer(); });
    document.body.append(d);
    d.showModal();
    return d;
  }

  function confirmer(texte, action = 'Supprimer') {
    return new Promise((ok) => {
      let reponse = false;
      const d = el('dialog', { class: 'socle-alerte', role: 'alertdialog', 'aria-label': texte },
        el('p', { text: texte }),
        el('div', { class: 'socle-alerte-actions' },
          el('button', { type: 'button', class: 'socle-btn texte', text: 'Annuler', onclick: () => d.close() }),
          el('button', { type: 'button', class: 'socle-btn texte danger', text: action, onclick: () => { reponse = true; d.close(); } })));
      d.addEventListener('close', () => { d.remove(); ok(reponse); });
      document.body.append(d);
      d.showModal();
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && pile.length && !document.querySelector('dialog[open]')) { e.preventDefault(); pile[pile.length - 1].fermer(); }
  });


  // ---- Mes appareils : le coffre (même réglage que la carte de Zeus, aussi dans une appli seule) ------
  function ilYa(secondes) {
    const s = Math.max(0, Date.now() / 1000 - secondes);
    if (s < 90) return 'à l’instant';
    if (s < 3600) return `il y a ${Math.round(s / 60)} min`;
    if (s < 86400) return `il y a ${Math.round(s / 3600)} h`;
    return `le ${new Date(secondes * 1000).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`;
  }

  function relierAppareils(a) {
    const champ = (titre, attrs) => el('label', { class: 'socle-champ' }, el('span', { text: titre }), el('input', { autocomplete: 'off', ...attrs }));
    const erreur = el('p', { class: 'socle-erreur', role: 'alert' });
    const d = feuille({ titre: 'Mes appareils', contenu: [
      el('p', { class: 'socle-note', text: 'Tes données passent par un dépôt GitHub privé, chiffrées avec ta phrase secrète. Même dépôt et même phrase sur chaque appareil.' }),
      el('form', { class: 'socle-formulaire', onsubmit: async (e) => {
        e.preventDefault();
        const f = e.target.elements;
        const bouton = e.target.querySelector('button[type=submit]');
        bouton.disabled = true; erreur.textContent = '';
        const r = await agir('zeus_synchro_regler', { depot: f.depot.value.trim(), jeton: f.jeton.value.trim(), phrase: f.phrase.value, appareil: f.appareil.value.trim() });
        bouton.disabled = false;
        if (!r) return;
        if (r.etat.appareils && r.etat.appareils.reglee && !r.reponse.startsWith('Synchronisation impossible')) { toast(r.reponse); d.close(); }
        else erreur.textContent = r.reponse;
      } },
        champ('Dépôt privé', { name: 'depot', required: true, placeholder: 'Zikkiss/Olympe-donnees', value: a.depot || '' }),
        champ('Jeton GitHub', { name: 'jeton', type: 'password', required: true }),
        champ('Phrase secrète', { name: 'phrase', type: 'password', required: true, minlength: 8 }),
        champ('Nom de cet appareil', { name: 'appareil', placeholder: 'Téléphone, PC…', value: a.appareil || '' }),
        erreur,
        el('button', { type: 'submit', class: 'socle-btn plein', text: a.reglee ? 'Relier de nouveau' : 'Relier cet appareil' })),
      a.reglee ? el('button', { type: 'button', class: 'socle-btn texte danger', text: 'Arrêter la synchronisation ici', onclick: async () => {
        d.close();
        const r = await agir('zeus_synchro_oublier');
        if (r) toast(r.reponse);
      } }) : null] });
  }

  /** Pour les réglages d'une appli : « Mes appareils » (titre avec la classe de l'appli), ou rien si le coffre n'est pas là. */
  function appareils(classeTitre = '') {
    const a = etat.appareils;
    if (!a) return [];
    let texte = 'Les données restent sur cet appareil.';
    if (a.reglee) texte = a.en_cours ? 'Synchronisation…' : a.erreur ? `Problème : ${a.erreur}`
      : a.derniere ? `Synchronisé ${ilYa(a.derniere)} · ${a.appareil || 'cet appareil'}` : 'Relié au coffre.';
    return [
      el('h2', { class: classeTitre, text: 'Mes appareils' }),
      el('p', { class: `socle-note${a.reglee && a.erreur ? ' ko' : ''}`, text: texte }),
      el('div', { class: 'socle-rangee' },
        a.reglee ? el('button', { type: 'button', class: 'socle-btn plein', text: 'Synchroniser', onclick: async () => {
          const r = await agir('zeus_synchro');
          if (r) toast(r.reponse);
        } }) : null,
        el('button', { type: 'button', class: 'socle-btn', text: a.reglee ? 'Réglages' : 'Relier mes appareils', onclick: () => relierAppareils(a) })),
    ];
  }

  // ---- Thème : automatique (celui du téléphone), clair ou sombre -----------------------------------
  const THEMES = ['auto', 'clair', 'sombre'];
  let nom = params.get('dieu');
  const cleTheme = () => `olympe-theme-${nom}`;
  let themeEnMemoire = null;
  const theme = {
    lire() {
      if (themeEnMemoire) return themeEnMemoire;
      try { const t = localStorage.getItem(cleTheme()); return THEMES.includes(t) ? t : 'auto'; } catch { return 'auto'; }
    },
    changer(t) {
      themeEnMemoire = t;
      try { localStorage.setItem(cleTheme(), t); } catch { /* navigation privée */ }
      appliquerTheme();
    },
  };
  function appliquerTheme() {
    const t = theme.lire();
    if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
    requestAnimationFrame(() => {
      const fond = getComputedStyle(document.body).backgroundColor;
      if (fond) document.querySelector('meta[name="theme-color"]').setAttribute('content', fond);
    });
  }
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', appliquerTheme);

  // ---- Code PIN ------------------------------------------------------------------------------------
  function demanderPin() {
    const d = $('#socle-login');
    if (d.open) return;
    $('#socle-login-erreur').textContent = '';
    d.showModal();
    $('#socle-pin').focus();
  }
  $('#socle-login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await requete('/api/login', { pin: $('#socle-pin').value });
      $('#socle-login').close();
      rafraichir();
    } catch (err) {
      $('#socle-login-erreur').textContent = err.message;
    }
  });

  // ---- État et boucle ------------------------------------------------------------------------------
  let appli = null;
  let etat = {};
  let signature = '';

  function dessiner(forcer = false) {
    if (!appli) return;
    const sig = JSON.stringify([appli.donnees ? appli.donnees(etat) : etat, etat.appareils]);   // + Mes appareils (réglages)
    if (!forcer && sig === signature) return;
    signature = sig;
    try {
      appli.dessiner(etat);
      for (const p of pile) if (p.remplir) p.remplir();
    } catch (err) {
      console.error(`Appli ${nom} :`, err);
    }
  }

  async function rafraichir() {
    try {
      etat = await requete('/api/state?after=999999999');
      dessiner();
      return etat;
    } catch { return etat; }
  }

  async function agir(intention, p = {}) {
    try {
      const r = await requete('/api/intent', { name: intention, params: p });
      await rafraichir();
      return { reponse: r.reply, etat };
    } catch (err) {
      toast(err instanceof TypeError ? 'Impossible de joindre le serveur.' : err.message);
      return null;
    }
  }

  /** Envoie un fichier texte au dieu de l'appli (emploi du temps .ics…), comme le glisser-déposer d'Olympe. */
  async function envoyerFichier(fichier) {
    if (fichier.size > 2 * 1024 * 1024) { toast(`« ${fichier.name} » est trop gros (2 Mo au plus).`); return null; }
    try {
      const r = await requete(`/api/dieux/${encodeURIComponent(nom)}/fichier`, { nom: fichier.name, contenu: await fichier.text() });
      await rafraichir();
      return r;
    } catch (err) {
      toast(err.message);
      return null;
    }
  }

  async function boucle() {
    if (!$('#socle-login').open && document.visibilityState === 'visible') await rafraichir();
    setTimeout(boucle, 2000);
  }

  function charger(tag, attrs) {
    return new Promise((ok) => { document.head.append(el(tag, { ...attrs, onload: ok, onerror: ok })); });
  }

  async function lancer() {
    let infos;
    try { infos = await requete('/api/dieux'); } catch { infos = null; }
    if (!infos) { racine.replaceChildren(el('p', { class: 'socle-attente', text: 'Code PIN requis…' })); setTimeout(lancer, 1500); return; }
    nom = nom || (infos.appli && infos.appli.nom);
    const dieu = (infos.dieux || []).find((d) => d.nom === nom);
    if (!dieu || !dieu.appli) {
      racine.replaceChildren(el('p', { class: 'socle-attente', text: 'Cette appli n’existe pas ici.' }),
        el('a', { class: 'socle-btn', href: './', text: 'Ouvrir Olympe' }));
      return;
    }
    Appli.nom = nom;
    Appli.titre = dieu.titre;
    Appli.olympe = !infos.appli;                 // ouverte depuis Olympe (pas en appli seule)
    document.title = dieu.titre;
    document.body.classList.add(`appli-${nom}`);
    const base = `dieux/${encodeURIComponent(nom)}/`;
    $('#favicon').href = `${base}${dieu.icone_appli ? 'appli.svg' : 'icone.svg'}`;
    $('#manifeste').href = `manifest.webmanifest?dieu=${encodeURIComponent(nom)}`;
    appliquerTheme();
    await Promise.all([dieu.theme ? charger('link', { rel: 'stylesheet', href: `${base}appli.css` }) : null,
      charger('script', { src: `${base}appli.js` })]);
    appliquerTheme();
    await rafraichir();
    boucle();
  }

  window.Appli = {
    racine, el, svg, agir, page, feuille, confirmer, toast, theme, envoyerFichier, appareils,
    majuscule: (t) => t.charAt(0).toUpperCase() + t.slice(1),
    get etat() { return etat; },
    demarrer(def) { appli = def; racine.replaceChildren(); dessiner(true); },
    redessiner() { dessiner(true); },
    olympe: false, nom: null, titre: null,
  };

  lancer();
})();
