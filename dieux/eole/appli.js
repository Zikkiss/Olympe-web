// Éole, l'appli : la météo (Open-Meteo), chez toi ou ailleurs.
//
//   Un écran : le temps qu'il fait (dessin, température, ressenti), le conseil (parapluie, manteau),
//   les 7 jours (toucher un jour = son détail : pluie, vent, soleil), et « Une autre ville ? » avec les dernières.
//   Chez toi : réglé ici (une ville, ou la position du téléphone ; enregistré dans data/parametres.json),
//   sinon OLYMPE_VILLE du .env ; sans rien, l'appli le demande au premier lancement.
//
// Tourne seule (--appli eole, zip, Olympe-web) ou ouverte depuis Olympe (static/socle.js).

'use strict';

(() => {
  const { el, svg, agir, page, toast, majuscule } = Appli;

  // ---- Icônes au trait ------------------------------------------------------------------------------
  const ICONES = {
    reglages: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
    loupe: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4', maison: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', epingle: 'M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
    goutte: 'M12 3s6 6.7 6 11a6 6 0 0 1-12 0c0-4.3 6-11 6-11z', vent: 'M3 8h11a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h8', lever: 'M3 18h18M7 18a5 5 0 0 1 10 0M12 7V3M9 5l3-3 3 3',
    coucher: 'M3 18h18M7 18a5 5 0 0 1 10 0M12 3v4M9 5l3 3 3-3', droite: 'M5 12h14M13 6l6 6-6 6', olympe: 'M15.4 6.2L3 27h8.3zM16.6 6.2l3.3 11.4 9 9.4z', croix: 'M6 6l12 12M18 6L6 18',
  };
  const icone = (nom) => svg('svg', { viewBox: nom === 'olympe' ? '0 0 32 32' : '0 0 24 24', class: 'ic', 'aria-hidden': 'true' }, svg('path', { d: ICONES[nom] }));
  const boutonIcone = (nom, label, onclick, classe = '') => el('button', { type: 'button', class: `eo-ib ${classe}`, 'aria-label': label, title: label, onclick }, icone(nom));

  /** Le dessin du temps d'après le code météo (WMO) : soleil, nuages, pluie, neige, orage, brouillard. */
  function dessinTemps(code, classe = '') {
    const p = (d, c, w = 3.5) => svg('path', { d, class: c, 'stroke-width': w });
    const soleil = [svg('circle', { cx: 32, cy: 32, r: 10, class: 'soleil', 'stroke-width': 4 }), p('M32 8v6M32 50v6M8 32h6M50 32h6M15 15l4 4M45 45l4 4M15 49l4-4M45 19l4-4', 'soleil', 4)];
    const nuage = (y = 0) => p(`M18 ${40 + y}h28a10 10 0 0 0 0-20 14 14 0 0 0-26.6-3A11 11 0 0 0 18 ${40 + y}z`, 'nuage');
    let dedans;
    if (code <= 1) dedans = soleil;
    else if (code === 2) dedans = [svg('circle', { cx: 24, cy: 22, r: 8, class: 'soleil', 'stroke-width': 3.5 }), p('M24 6v4M8 22h4M12.7 10.7l2.8 2.8M35.3 10.7l-2.8 2.8', 'soleil'), nuage(6)];
    else if (code === 3) dedans = [nuage(2)];
    else if (code === 45 || code === 48) dedans = [p('M12 24h40M8 32h48M14 40h36M20 48h24', 'nuage')];
    else if ([71, 73, 75, 77, 85, 86].includes(code)) dedans = [nuage(-4), p('M22 48h.01M32 53h.01M42 47h.01M27 58h.01M38 59h.01', 'flocon', 5)];
    else if (code >= 95) dedans = [nuage(-4), p('M33 40l-6 10h8l-5 10', 'eclair')];
    else dedans = [nuage(-4), p('M23 45l-3 8M33 45l-3 8M43 45l-3 8', 'pluie')];
    return svg('svg', { viewBox: '0 0 64 64', class: `eo-dessin ${classe}`, 'aria-hidden': 'true' }, ...dedans);
  }
  const ambiance = (code) => (code <= 1 ? 'clair' : code <= 3 ? 'nuageux' : code === 45 || code === 48 ? 'brume'
    : [71, 73, 75, 77, 85, 86].includes(code) ? 'neige' : code >= 95 ? 'orage' : 'pluie');

  // ---- Dernières villes (sur cet appareil seulement) ----------------------------------------------------
  const CLE = 'olympe-eole-villes';
  let villesEnMemoire = null;
  function villes() {
    if (villesEnMemoire) return villesEnMemoire;
    try { const v = JSON.parse(localStorage.getItem(CLE) || '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 6) : []; } catch { return []; }
  }
  function retenir(v) {
    villesEnMemoire = [v, ...villes().filter((x) => x.toLowerCase() !== v.toLowerCase())].slice(0, 6);
    try { localStorage.setItem(CLE, JSON.stringify(villesEnMemoire)); } catch { /* navigation privée */ }
  }

  // ---- État de l'appli ---------------------------------------------------------------------------------
  const vue = { ailleurs: false, jour: 0 };
  let E = null;            // { maison, meteo, weather }

  async function chercher(ville) {
    const v = ville.trim();
    if (!v) return;
    const r = await agir('get_weather', { city: v, day: 'semaine' });
    if (!r) return;
    if (/^Météo indisponible|^Pour quelle ville/.test(r.reponse)) { toast(r.reponse); return; }
    const w = r.etat.weather;
    if (w) retenir(w.place);
    vue.ailleurs = true; vue.jour = 0;
    Appli.redessiner();
  }

  function affichee() {
    if (vue.ailleurs && E.weather) return E.weather;
    return E.meteo || E.weather || null;
  }

  // ======================================== Écran ========================================
  function ecran() {
    const w = affichee();
    const chezMoi = !vue.ailleurs && E.meteo;
    return el('div', { class: `eo-ecran ${w ? `ciel-${ambiance(vue.jour === 0 ? w.current.code : w.days[vue.jour].code)}` : ''}` },
      el('header', { class: 'eo-tete' },
        Appli.olympe ? el('a', { class: 'eo-ib', href: './', 'aria-label': 'Retour à Olympe', title: 'Retour à Olympe' }, icone('olympe')) : null,
        el('h1', {}, w ? icone(chezMoi ? 'maison' : 'epingle') : null, w ? w.place : 'Éole'),
        boutonIcone('reglages', 'Réglages', reglages)),
      el('div', { class: 'eo-defile' },
        w ? [heros(w), conseil(w.days[vue.jour]), semaine(w)] : E.maison ? el('p', { class: 'eo-vide', text: 'Prévisions en cours de chargement…' }) : accueil(),
        w || E.maison ? recherche(w) : null));
  }

  /** « Chez toi » : une ville tapée, ou la position du téléphone (une seule fois, gardée dans Olympe). */
  async function maison(params) {
    const r = await agir('eole_maison', params);
    if (r) toast(r.reponse);
    if (r && /^C'est noté/.test(r.reponse)) { vue.ailleurs = false; vue.jour = 0; Appli.redessiner(); }
    return r;
  }

  function maPosition(bouton) {
    if (!navigator.geolocation) { toast('Ce navigateur ne donne pas la position : tape ta ville.'); return; }
    bouton.disabled = true;
    bouton.lastChild.textContent = 'Position en cours…';
    navigator.geolocation.getCurrentPosition(
      (pos) => maison({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }).finally(() => { bouton.disabled = false; }),
      (err) => {
        bouton.disabled = false; bouton.lastChild.textContent = 'Utiliser ma position';
        toast(err.code === 1 ? 'Position refusée : tape ta ville.' : window.isSecureContext ? 'Position introuvable : tape ta ville.'
          : 'La position ne marche qu’en https (ou sur l’ordinateur d’Olympe) : tape ta ville.');
      },
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 });
  }

  function champMaison(texteBouton) {
    const champ = el('input', { type: 'text', placeholder: 'Ta ville', 'aria-label': 'Ta ville', autocomplete: 'address-level2', enterkeyhint: 'done',
      onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); maison({ ville: champ.value }); } } });
    const position = el('button', { type: 'button', class: 'socle-btn eo-large', onclick: (e) => maPosition(e.currentTarget) }, icone('epingle'), el('span', { text: 'Utiliser ma position' }));
    return [
      el('div', { class: 'eo-champ' }, icone('maison'), champ,
        el('button', { type: 'button', class: 'eo-ib plein', 'aria-label': texteBouton, title: texteBouton, onclick: () => maison({ ville: champ.value }) }, icone('droite'))),
      position,
    ];
  }

  function accueil() {
    return el('section', { class: 'eo-accueil' },
      dessinTemps(1, 'grand'),
      el('h2', { class: 'eo-titre', text: 'Où es-tu ?' }),
      el('p', { class: 'eo-petit', text: 'Ta ville, une fois : Éole te donnera sa météo à chaque ouverture, et Olympe aussi.' }),
      ...champMaison('Enregistrer ma ville'));
  }

  function heros(w) {
    const j = w.days[vue.jour];
    const maintenant = vue.jour === 0;
    return el('section', { class: 'eo-heros' },
      dessinTemps(maintenant ? w.current.code : j.code, 'grand'),
      el('div', { class: 'eo-heros-texte' },
        el('span', { class: 'eo-jour', text: majuscule(j.label) }),
        maintenant ? el('strong', { class: 'eo-gros', text: `${w.current.temperature}°` })
          : el('strong', { class: 'eo-gros' }, `${j.max}°`, el('span', { class: 'eo-min', text: ` / ${j.min}°` })),
        el('span', { class: 'eo-description', text: majuscule(maintenant ? w.current.description : j.description) }),
        el('span', { class: 'eo-petit', text: maintenant ? `Ressenti ${w.current.feels}° · de ${j.min}° à ${j.max}°` : `de ${j.min}° à ${j.max}°` })));
  }

  function conseil(j) {
    const quoi = j.snow ? 'neige' : 'pluie';
    const [titre, ton] = j.umbrella === 'oui' ? ['Prends un parapluie', 'fort'] : j.umbrella === 'peut-être' ? ['Un parapluie, au cas où', 'moyen']
      : [j.max <= 12 ? 'Prends un manteau' : j.max <= 18 ? 'Une veste suffira' : 'Pas besoin de parapluie', 'calme'];
    return el('section', { class: `eo-conseil ${ton}` },
      el('strong', { text: titre }),
      el('div', { class: 'eo-mesures' },
        el('span', {}, icone('goutte'), `${j.rain_p} %${j.rain_mm >= 0.5 ? ` · ${String(j.rain_mm).replace('.', ',')} mm` : ''}`),
        el('span', {}, icone('vent'), `${j.wind} km/h`),
        el('span', {}, icone('lever'), j.sunrise), el('span', {}, icone('coucher'), j.sunset)));
  }

  function semaine(w) {
    const tout = w.days.flatMap((d) => [d.min, d.max]);
    const bas = Math.min(...tout); const haut = Math.max(...tout); const ecart = Math.max(1, haut - bas);
    return el('section', { class: 'eo-semaine', 'aria-label': '7 jours' },
      ...w.days.map((d, i) => el('button', { type: 'button', class: `eo-jour-ligne${i === vue.jour ? ' choisi' : ''}`, 'aria-pressed': String(i === vue.jour),
        onclick: () => { vue.jour = i; Appli.redessiner(); } },
      el('span', { class: 'eo-court', text: d.short }),
      dessinTemps(d.code, 'petit'),
      el('span', { class: 'eo-pluie', text: d.rain_p >= 20 ? `${d.rain_p} %` : '' }),
      el('span', { class: 'eo-min-j', text: `${d.min}°` }),
      el('span', { class: 'eo-plage', 'aria-hidden': 'true' }, el('span', { style: { left: `${(100 * (d.min - bas)) / ecart}%`, right: `${(100 * (haut - d.max)) / ecart}%` } })),
      el('span', { class: 'eo-max-j', text: `${d.max}°` }))));
  }

  function recherche(w) {
    const champ = el('input', { type: 'search', placeholder: 'Une autre ville ?', 'aria-label': 'Une autre ville', enterkeyhint: 'search',
      onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); chercher(champ.value); } } });
    const v = villes().filter((x) => !w || x.toLowerCase() !== w.place.toLowerCase());
    return el('section', { class: 'eo-chercher' },
      el('div', { class: 'eo-champ' }, icone('loupe'), champ),
      el('div', { class: 'eo-puces' },
        vue.ailleurs && E.meteo ? el('button', { type: 'button', class: 'eo-puce maison', onclick: () => { vue.ailleurs = false; vue.jour = 0; Appli.redessiner(); } }, icone('maison'), E.meteo.place) : null,
        ...v.map((x) => el('button', { type: 'button', class: 'eo-puce', onclick: () => chercher(x) }, icone('epingle'), x))));
  }

  function reglages() {
    page({ titre: 'Réglages', contenu: () => [
      Appli.olympe ? el('a', { class: 'socle-btn eo-large', href: './' }, icone('olympe'), 'Retour à Olympe') : null,
      el('h2', { class: 'eo-h2', text: 'Chez toi' }),
      el('p', { class: 'eo-petit', text: E.maison ? (E.position ? 'Ta position (prise depuis ce téléphone).' : E.maison) : 'Pas encore réglé.' }),
      ...champMaison('Changer de ville'),
      E.maison ? el('button', { type: 'button', class: 'socle-btn eo-large', onclick: () => maison({ effacer: true }) }, icone('croix'), 'Oublier') : null,
      villes().length ? el('button', { type: 'button', class: 'socle-btn eo-large', onclick: () => {
        villesEnMemoire = [];
        try { localStorage.removeItem(CLE); } catch { /* rien */ }
        toast('Dernières villes effacées.'); Appli.redessiner();
      } }, icone('croix'), 'Effacer les dernières villes') : null,
      ...Appli.appareils('eo-h2'),
      el('h2', { class: 'eo-h2', text: 'Apparence' }),
      el('div', { class: 'eo-segments' }, ...[['auto', 'Automatique'], ['clair', 'Clair'], ['sombre', 'Sombre']].map(([k, t]) => el('button', {
        type: 'button', role: 'radio', 'aria-checked': String(Appli.theme.lire() === k), class: Appli.theme.lire() === k ? 'on' : '', text: t,
        onclick: () => { Appli.theme.changer(k); Appli.redessiner(); } }))),
      el('p', { class: 'eo-petit centre', text: 'Éole · la météo (Open-Meteo) · une subordonnée d’Olympe' }),
    ] });
  }

  function dessiner(etat) {
    E = { maison: (etat.eole || {}).maison, position: !!(etat.eole || {}).position, meteo: etat.meteo || null, weather: etat.weather || null };
    const champ = Appli.racine.querySelector('.eo-champ input');
    const garde = champ && document.activeElement === champ ? champ.value : null;
    Appli.racine.replaceChildren(ecran());
    if (garde !== null) { const n = Appli.racine.querySelector('.eo-champ input'); n.value = garde; n.focus(); }
  }

  Appli.demarrer({ donnees: (etat) => [etat.eole, etat.meteo && { ...etat.meteo, at: 0 }, etat.weather && { ...etat.weather, at: 0 }], dessiner });
})();
