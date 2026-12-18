// Arès, l'appli : RaFit à l'identique (mêmes écrans, mêmes gestes), au style du bouclier Λ.
//
//   Barre du bas : [code-barres]  [ Agenda | Séances | Alimentation ]  [Corps]   (⚙ Réglages en haut de chaque écran)
//   Agenda       : le jour (anneaux kcal, séances, eau, alertes) et sa frise horaire (séances, repas)
//   Séances      : Planning (à venir, historique), Programmes, Progression des charges
//   Alimentation : calories restantes, macros, repas du jour, eau ; ajout (base, historique, code-barres, saisie manuelle)
//   Corps        : alertes, carte musculaire, courbes (une zone ou comparaison en %), dernières mesures, objectifs
//
// Tourne seule ou ouverte depuis Olympe (static/socle.js) ; les données sont celles d'Arès (data/ares.json).

'use strict';

(() => {
  const { el, svg, agir, page, feuille, confirmer, toast, majuscule } = Appli;

  // ---- Données de référence (comme RaFit) ---------------------------------------------------------
  const SORTES = { musculation: 'Musculation', cardio: 'Cardio', course: 'Course à pied', velo: 'Vélo', natation: 'Natation',
    mobilite: 'Mobilité / Yoga', sport_co: 'Sport collectif', autre: 'Autre' };
  const REPAS = { petit_dej: ['Petit-déjeuner', 8], dejeuner: ['Déjeuner', 12], collation: ['Collation', 16], diner: ['Dîner', 20] };
  const PARTIES = {
    poids: ['Poids', 'Poids', 'kg'], gras: ['Masse grasse', '% gras', '%'], cou: ['Cou', 'Cou', 'cm'], epaules: ['Épaules', 'Épaules', 'cm'],
    poitrine: ['Poitrine', 'Poitrine', 'cm'], taille: ['Tour de taille', 'Taille', 'cm'], hanches: ['Hanches', 'Hanches', 'cm'],
    bras_g: ['Bras gauche', 'Bras G', 'cm'], bras_d: ['Bras droit', 'Bras D', 'cm'], avant_bras_g: ['Avant-bras gauche', 'Av-bras G', 'cm'],
    avant_bras_d: ['Avant-bras droit', 'Av-bras D', 'cm'], cuisse_g: ['Cuisse gauche', 'Cuisse G', 'cm'], cuisse_d: ['Cuisse droite', 'Cuisse D', 'cm'],
    mollet_g: ['Mollet gauche', 'Mollet G', 'cm'], mollet_d: ['Mollet droit', 'Mollet D', 'cm'],
  };
  const SECTIONS_MESURES = [['Général', ['poids', 'gras']], ['Tronc', ['cou', 'epaules', 'poitrine', 'taille', 'hanches']],
    ['Bras', ['bras_g', 'bras_d', 'avant_bras_g', 'avant_bras_d']], ['Jambes', ['cuisse_g', 'cuisse_d', 'mollet_g', 'mollet_d']]];
  const MUSCLES = { pectoraux: 'Pectoraux', epaules: 'Épaules', trapezes: 'Trapèzes', biceps: 'Biceps', triceps: 'Triceps',
    avant_bras: 'Avant-bras', abdos: 'Abdominaux', obliques: 'Obliques', dorsaux: 'Dorsaux', lombaires: 'Lombaires',
    fessiers: 'Fessiers', quadriceps: 'Quadriceps', adducteurs: 'Adducteurs', ischios: 'Ischio-jambiers', mollets: 'Mollets' };
  const MESURE = { biceps: ['bras_g', 'bras_d'], triceps: ['bras_g', 'bras_d'], avant_bras: ['avant_bras_g', 'avant_bras_d'],
    quadriceps: ['cuisse_g', 'cuisse_d'], adducteurs: ['cuisse_g', 'cuisse_d'], ischios: ['cuisse_g', 'cuisse_d'],
    fessiers: ['cuisse_g', 'cuisse_d'], mollets: ['mollet_g', 'mollet_d'], pectoraux: ['poitrine', 'poitrine'],
    epaules: ['epaules', 'epaules'], trapezes: ['cou', 'cou'], abdos: ['taille', 'taille'], obliques: ['taille', 'taille'] };
  const CHARGES = { aucun: 'Pas travaillé', faible: 'Très peu (< 4 séries/sem.)', modere: 'Modéré (4–10)', optimal: 'Optimal (10–20)', eleve: 'Beaucoup (> 20)' };
  const CROISSANCES = { aucun: 'Pas de mesure', retard: 'En retard sur le reste', equilibre: 'Équilibré', avance: 'Plus rapide que le reste' };
  const ACTIVITES = { sedentaire: 'Sédentaire', legere: '1–2 séances / sem.', moderee: '3–4 séances / sem.', elevee: '5–6 séances / sem.', athlete: '2 séances / jour' };
  const BUTS = { seche: 'Perte de gras', maintien: 'Maintien', masse: 'Prise de muscle' };
  const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
  const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  const PERIODES = { m1: ['1 M', 1], m3: ['3 M', 3], m6: ['6 M', 6], a1: ['1 A', 12], tout: ['Tout', null] };
  const PALETTE = ['#d8483f', '#3f7fd0', '#4a9a43', '#d98a2b', '#8f4fb3', '#2a9fb0', '#8a6a4a', '#c8457a'];

  // ---- Icônes au trait (24 × 24) -------------------------------------------------------------------
  const ICONES = {
    reglages: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
    calendrier: 'M4 5h16v15H4zM4 9h16M8 3v4M16 3v4',
    halteres: 'M6 7v10M18 7v10M3 9.5v5M21 9.5v5M6 12h12',
    repas: 'M7 3v8a2 2 0 0 0 4 0V3M9 11v10M16 3c-1.7 0-3 2-3 5s1 4 3 4v9',
    corps: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
    code: 'M4 6v12M7 6v12M10 6v12M14 6v12M18 6v12M20 6v12M3 4h3M3 20h3M18 4h3M18 20h3',
    plus: 'M12 5v14M5 12h14', moins: 'M5 12h14', gauche: 'M15 5l-7 7 7 7', droite: 'M9 5l7 7-7 7',
    coche: 'M5 12.5l4.5 4.5L19 7.5', cercle: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
    drapeau: 'M5 21V4M5 4h11l-2 4 2 4H5', poubelle: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
    olympe: 'M15.4 6.2L3 27h8.3zM16.6 6.2l3.3 11.4 9 9.4z', loupe: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
    crayon: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4', goutte: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z',
    alerte: 'M12 3l9 16H3zM12 10v4M12 17v.5', bouclier: 'M12 3l7 3v6c0 4-3 7.5-7 9-4-1.5-7-5-7-9V6z',
    soleil: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 1v3M12 20v3M4.2 4.2l2 2M17.8 17.8l2 2M1 12h3M20 12h3',
    lune: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z', tasse: 'M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h2a2 2 0 0 1 0 4h-2',
    pomme: 'M12 7c-2-2-7-1.5-7 4s3.5 9 5 9 1.5-.8 2-.8 .5.8 2 .8 5-3.5 5-9-5-6-7-4zM12 7c0-2 1-3.5 3-4',
    zoom: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4M11 8v6M8 11h6',
  };
  const ICONE_SORTE = { musculation: 'halteres', cardio: 'goutte', course: 'corps', velo: 'cercle', natation: 'goutte',
    mobilite: 'corps', sport_co: 'cercle', autre: 'cercle' };
  const ICONE_REPAS = { petit_dej: 'soleil', dejeuner: 'soleil', collation: 'pomme', diner: 'lune' };
  const icone = (nom, classe = '') => svg('svg', { viewBox: nom === 'olympe' ? '0 0 32 32' : '0 0 24 24', class: `ic ${classe}`, 'aria-hidden': 'true' },
    svg('path', { d: ICONES[nom] }));
  const boutonIcone = (nom, label, onclick, classe = '') => el('button', { type: 'button', class: `ar-ib ${classe}`, 'aria-label': label, title: label, onclick }, icone(nom));

  // ---- Formats (comme RaFit) ------------------------------------------------------------------------
  const fmt1 = (v) => Number(v).toLocaleString('fr-FR', { maximumFractionDigits: 1 });
  const signe = (v, d = 1) => `${v >= 0 ? '+' : '−'}${Number(Math.abs(v)).toLocaleString('fr-FR', { maximumFractionDigits: d })}`;
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const date = (s) => new Date(s.length <= 10 ? `${s}T12:00:00` : s);
  const plusJours = (s, n) => { const d = date(s); d.setDate(d.getDate() + n); return iso(d); };
  const hm = (s) => `${Number(s.slice(11, 13))}:${s.slice(14, 16)}`;
  const finDe = (x) => { const d = new Date(x.debut); d.setMinutes(d.getMinutes() + x.duree); return d; };
  function jourLabel(s, auj) {
    if (s.slice(0, 10) === auj) return 'Aujourd’hui';
    const d = date(s.slice(0, 10));
    return `${JOURS[(d.getDay() + 6) % 7].slice(0, 3)}. ${d.getDate()} ${MOIS[d.getMonth()]}`;
  }
  const dateCourte = (s) => { const d = date(s); return `${d.getDate()} ${MOIS[d.getMonth()]}`; };
  const jjmm = (s) => `${s.slice(8, 10)}/${s.slice(5, 7)}`;
  const nombre = (v) => { const n = Number(String(v).replace(',', '.')); return v === '' || v == null || Number.isNaN(n) ? null : n; };

  // ---- État de l'appli (gardé quand elle se redessine) -----------------------------------------------
  const vue = { onglet: 'agenda', jourAgenda: null, jourRepas: null, seances: 'planning', exercice: null,
    carte: 'series', choixMuscle: null, zone: null, comparer: false, compares: ['bras_d', 'poitrine', 'cuisse_d', 'taille'], periode: 'm3' };
  let S = null;              // l'état d'Arès (etat.sport)
  const auj = () => S.aujourdhui;

  // ---- Petits composants (comme common.dart) ------------------------------------------------------------
  function anneau(progres, couleur, taille, epaisseur, ...centre) {
    const r = (taille - epaisseur) / 2; const tour = 2 * Math.PI * r; const p = Number.isFinite(progres) ? progres : 0;
    return el('div', { class: 'ar-anneau', style: { width: `${taille}px`, height: `${taille}px` } },
      svg('svg', { viewBox: `0 0 ${taille} ${taille}`, 'aria-hidden': 'true' },
        svg('circle', { cx: taille / 2, cy: taille / 2, r, class: 'piste', stroke: couleur, 'stroke-width': epaisseur }),
        svg('circle', { cx: taille / 2, cy: taille / 2, r, class: 'arc', stroke: couleur, 'stroke-width': epaisseur,
          'stroke-dasharray': `${(Math.min(1, p) * tour).toFixed(1)} ${tour.toFixed(1)}`, transform: `rotate(-90 ${taille / 2} ${taille / 2})` }),
        p > 1 ? svg('circle', { cx: taille / 2, cy: taille / 2, r, class: 'arc trop', 'stroke-width': epaisseur / 2,
          'stroke-dasharray': `${(Math.min(1, p - 1) * tour).toFixed(1)} ${tour.toFixed(1)}`, transform: `rotate(-90 ${taille / 2} ${taille / 2})` }) : null),
      el('div', { class: 'ar-anneau-centre' }, ...centre));
  }
  const carte = (classe, ...enfants) => el('div', { class: `ar-carte ${classe}` }, ...enfants);
  const titreSection = (texte, ...droite) => el('div', { class: 'ar-section' }, el('h2', { text: texte }), ...droite);
  function barreMacro(label, valeur, objectif, classe) {
    const p = objectif > 0 ? Math.min(100, (100 * valeur) / objectif) : 0;
    return el('div', { class: `ar-macro ${classe}` },
      el('div', { class: 'ar-macro-tete' }, el('span', { text: label }), el('span', { class: 'ar-petit', text: `${Math.round(valeur)} / ${Math.round(objectif)} g` })),
      el('div', { class: 'ar-barre', role: 'img', 'aria-label': `${label} : ${Math.round(valeur)} sur ${objectif} g` }, el('span', { style: { width: `${p}%` } })));
  }
  function stepper(label, valeur, unite, pas, changer, { min = 0, max = 99999 } = {}) {
    return el('div', { class: 'ar-ligne-reglage' }, el('span', { text: label }),
      el('div', { class: 'ar-stepper' },
        boutonIcone('moins', `${label} : moins ${pas}`, () => valeur - pas >= min && changer(valeur - pas)),
        el('strong', { text: `${valeur} ${unite}` }),
        boutonIcone('plus', `${label} : plus ${pas}`, () => valeur + pas <= max && changer(valeur + pas))));
  }
  function interrupteur(label, valeur, changer, sous = null) {
    const id = `int-${label.replace(/\W+/g, '-')}`;
    return el('label', { class: 'ar-ligne-reglage interrupteur', for: id },
      el('span', {}, el('span', { text: label }), sous ? el('span', { class: 'ar-petit bloc', text: sous }) : null),
      el('input', { type: 'checkbox', role: 'switch', id, checked: valeur, onchange: (e) => changer(e.target.checked) }));
  }
  function segments(options, valeur, changer, label) {
    return el('div', { class: 'ar-segments', role: 'radiogroup', 'aria-label': label }, ...Object.entries(options).map(([k, v]) => el('button', {
      type: 'button', role: 'radio', 'aria-checked': String(k === valeur), class: k === valeur ? 'on' : '', onclick: () => changer(k) }, v)));
  }
  function choix(label, nom, options, valeur, changer = null) {
    return el('label', { class: 'ar-champ' }, el('span', { text: label }),
      el('select', { name: nom, onchange: changer ? (e) => changer(e.target.value) : null },
        ...Object.entries(options).map(([k, v]) => el('option', { value: k, text: v, selected: k === valeur }))));
  }
  const champ = (label, attrs, suffixe = null) => el('label', { class: 'ar-champ' }, el('span', { text: label }),
    el('div', { class: 'ar-champ-ligne' }, el('input', attrs), suffixe ? el('span', { class: 'ar-suffixe', text: suffixe }) : null));
  const champNombre = (label, nom, valeur, suffixe, extra = {}) => champ(label, { type: 'text', inputmode: 'decimal', name: nom,
    value: valeur == null ? '' : String(valeur).replace('.', ','), autocomplete: 'off', ...extra }, suffixe);

  // Glisser vers la gauche pour supprimer (comme Dismissible), avec confirmation
  function glisserPourSupprimer(noeud, texte, supprimer) {
    let x0 = null; let dx = 0;
    noeud.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') { x0 = e.clientX; dx = 0; } });
    noeud.addEventListener('pointermove', (e) => {
      if (x0 === null) return;
      dx = Math.min(0, e.clientX - x0);
      if (dx < -8) { noeud.style.transform = `translateX(${dx}px)`; noeud.classList.add('glisse'); }
    });
    const fin = async () => {
      if (x0 === null) return;
      x0 = null;
      noeud.style.transform = '';
      noeud.classList.remove('glisse');
      if (dx < -90 && await confirmer(texte)) supprimer();
    };
    noeud.addEventListener('pointerup', fin);
    noeud.addEventListener('pointercancel', fin);
  }

  // ---- Courbes (fl_chart, à la main) -----------------------------------------------------------------
  // series : [{points: [{x: 'AAAA-MM-JJ', y}], couleur, pointilles}] ; lignes : [{y, couleur, texte}]
  function courbe(series, { hauteur = 220, unite = '', lignes = [] } = {}) {
    const tous = series.flatMap((s) => s.points);
    if (!tous.length) return el('p', { class: 'ar-vide-centre', text: 'Pas de données sur la période' });
    const L = 340; const H = hauteur; const m = { g: 38, d: 10, h: 12, b: 24 };
    const t = (x) => date(x).getTime();
    const xs = tous.map((p) => t(p.x)); const ys = tous.map((p) => p.y).concat(lignes.map((l) => l.y));
    let [y0, y1] = [Math.min(...ys), Math.max(...ys)];
    const marge = Math.max((y1 - y0) * 0.12, 0.5); y0 -= marge; y1 += marge;
    let [x0, x1] = [Math.min(...xs), Math.max(...xs)];
    if (x1 === x0) { x0 -= 86400000; x1 += 86400000; }
    const X = (v) => m.g + ((v - x0) / (x1 - x0)) * (L - m.g - m.d);
    const Y = (v) => m.h + (1 - (v - y0) / (y1 - y0)) * (H - m.h - m.b);
    const pasY = (y1 - y0) / 4;
    const graduations = [0, 1, 2, 3, 4].map((i) => y0 + pasY * i);
    const jours = (x1 - x0) / 86400000;
    const pasX = [1, 2, 3, 7, 14, 30, 61, 91, 182, 365].find((d) => jours / d <= 4) || 730;
    const reperes = [];
    for (let v = x0 + pasX * 86400000; v < x1; v += pasX * 86400000) reperes.push(v);
    const lisse = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${X(t(p.x)).toFixed(1)} ${Y(p.y).toFixed(1)}`).join('');
    return svg('svg', { viewBox: `0 0 ${L} ${H}`, class: 'ar-courbe', role: 'img', 'aria-label': `Courbe (${unite})` },
      ...graduations.map((v) => svg('g', {}, svg('line', { x1: m.g, x2: L - m.d, y1: Y(v), y2: Y(v), class: 'grille' }),
        svg('text', { x: m.g - 5, y: Y(v) + 3.5, class: 'axe', 'text-anchor': 'end' }, fmt1(v)))),
      ...reperes.map((v) => svg('text', { x: X(v), y: H - 6, class: 'axe', 'text-anchor': 'middle' }, jjmm(iso(new Date(v))))),
      unite ? svg('text', { x: 2, y: 9, class: 'axe' }, unite) : null,
      ...lignes.map((l) => svg('g', {}, svg('line', { x1: m.g, x2: L - m.d, y1: Y(l.y), y2: Y(l.y), class: `ligne ${l.classe || ''}` }),
        l.texte ? svg('text', { x: m.g + 4, y: Y(l.y) - 4, class: `axe ${l.classe || ''}` }, l.texte) : null)),
      ...series.flatMap((s) => [
        s.aire ? svg('path', { d: `${lisse(s.points)}L${X(t(s.points[s.points.length - 1].x))} ${H - m.b}L${X(t(s.points[0].x))} ${H - m.b}Z`, class: 'aire', fill: s.couleur }) : null,
        svg('path', { d: lisse(s.points), class: `trace${s.pointilles ? ' pointilles' : ''}`, stroke: s.couleur }),
        ...s.points.map((p) => svg('circle', { cx: X(t(p.x)), cy: Y(p.y), r: 3.2, fill: s.couleur },
          svg('title', {}, `${dateCourte(p.x)} : ${fmt1(p.y)} ${unite}`)))]));
  }

  // ======================================== AGENDA (dashboard) ========================================
  const HEURE = 64; const PREMIERE = 5;

  function ecranAgenda() {
    const jour = vue.jourAgenda || auj();
    const seances = S.seances.filter((x) => x.debut.slice(0, 10) === jour);
    const repas = S.repas.filter((r) => r.date === jour);
    const mange = repas.reduce((n, r) => n + (r.kcal * r.grammes) / 100, 0);
    const faites = seances.filter((x) => x.faite).length;
    const alertes = S.alertes.filter((a) => a.gravite >= 1).length;
    const eau = S.eau[jour] || 0;
    const r = S.reglages;
    const date0 = el('input', { type: 'date', class: 'ar-date-cachee', value: jour, 'aria-label': 'Choisir le jour',
      onchange: (e) => { if (e.target.value) { vue.jourAgenda = e.target.value; Appli.redessiner(); } } });
    const chiffre = (valeur, legende, classe, onclick = null, label = null) => el(onclick ? 'button' : 'div', {
      class: `ar-chiffre ${classe}`, type: onclick ? 'button' : null, onclick, 'aria-label': label },
    el('strong', { text: valeur }), el('span', { text: legende }));
    const chiffreEau = chiffre(`${fmt1(eau / 1000)} L`, 'eau · +250', 'eau', null, 'Eau : + 250 ml (appui long : − 250 ml)');
    chiffreEau.setAttribute('role', 'button');
    chiffreEau.tabIndex = 0;
    appuiLong(chiffreEau, () => agir('ares_eau', { ml: 250, date: jour }), () => eau > 0 && agir('ares_eau', { ml: -250, date: jour }));
    return el('div', { class: 'ar-ecran agenda' },
      el('header', { class: 'ar-tete' }, ...boutonsHaut(),
        el('div', { class: 'ar-ib-date' }, boutonIcone('calendrier', 'Choisir un jour', () => (date0.showPicker ? date0.showPicker() : date0.click())), date0),
        el('div', { class: 'ar-flex' }),
        el('div', { class: 'ar-jours' },
          boutonIcone('gauche', 'Jour précédent', () => { vue.jourAgenda = plusJours(jour, -1); Appli.redessiner(); }),
          el('button', { type: 'button', class: 'ar-jour-label', text: jourLabel(jour, auj()), onclick: () => { vue.jourAgenda = null; Appli.redessiner(); } }),
          boutonIcone('droite', 'Jour suivant', () => { vue.jourAgenda = plusJours(jour, 1); Appli.redessiner(); })),
        el('div', { class: 'ar-flex' }),
        boutonIcone('plus', 'Nouvelle séance', () => editeurSeance(null, debutPropose(jour)), 'plein seance')),
      el('div', { class: 'ar-chiffres' },
        chiffre(`${Math.round(mange)}`, `/ ${r.kcal} kcal`, 'repas'),
        chiffre(`${faites}/${seances.length}`, 'séances', 'seance'),
        chiffreEau,
        chiffre(`${alertes}`, 'alertes', alertes ? 'alerte' : 'ok', () => { vue.onglet = 'corps'; Appli.redessiner(); }, `${alertes} alertes : voir le corps`)),
      frise(jour, seances, repas));
  }

  function appuiLong(noeud, court, long) {
    let minuterie = null; let longFait = false;
    noeud.addEventListener('pointerdown', () => { longFait = false; minuterie = setTimeout(() => { longFait = true; long(); }, 550); });
    const stop = () => clearTimeout(minuterie);
    noeud.addEventListener('pointerup', stop); noeud.addEventListener('pointerleave', stop);
    noeud.addEventListener('click', () => { if (!longFait) court(); });
    noeud.addEventListener('contextmenu', (e) => { e.preventDefault(); });
  }

  function debutPropose(jour) {
    const n = new Date();
    if (jour === auj()) {
      n.setHours(n.getHours() + 1);
      if (n.getMinutes() < 30) n.setMinutes(30); else { n.setHours(n.getHours() + 1); n.setMinutes(0); }
      return `${iso(n)}T${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}`;
    }
    return `${jour}T18:00`;
  }

  function frise(jour, seances, repas) {
    const items = [];
    for (const x of seances) {
      items.push({ debut: new Date(x.debut), fin: finDe(x), titre: x.titre, sous: `${hm(x.debut)} · ${x.duree} min`, sorte: 'seance', icone: ICONE_SORTE[x.sorte], seance: x });
    }
    for (const [cle, [nom, heure]] of Object.entries(REPAS)) {
      const ici = repas.filter((r) => r.repas === cle);
      if (!ici.length) continue;
      const d = date(jour); d.setHours(heure, 0, 0, 0);
      const f = new Date(d); f.setMinutes(30);
      items.push({ debut: d, fin: f, titre: nom, sous: `${Math.round(ici.reduce((n, r) => n + (r.kcal * r.grammes) / 100, 0))} kcal · ${ici.length} aliment(s)`,
        sorte: 'repas', icone: ICONE_REPAS[cle], repas: cle });
    }
    items.sort((a, b) => a.debut - b.debut);
    // Colonnes quand des blocs se chevauchent (comme _layout)
    const places = []; let groupe = []; let fins = []; let finGroupe = null;
    const vider = () => { const n = Math.max(1, fins.length); places.push(...groupe.map(([it, c]) => [it, c, n])); groupe = []; fins = []; };
    for (const it of items) {
      if (finGroupe === null || it.debut >= finGroupe) vider();
      const fin = new Date(Math.max(it.fin, it.debut.getTime() + 40 * 60000));
      const libre = fins.findIndex((f) => f <= it.debut);
      if (libre >= 0) { fins[libre] = fin; groupe.push([it, libre]); } else { fins.push(fin); groupe.push([it, fins.length - 1]); }
      if (finGroupe === null || fin > finGroupe) finGroupe = fin;
    }
    vider();
    const debutJour = date(jour); debutJour.setHours(PREMIERE, 0, 0, 0);
    const y = (d) => ((d - debutJour) / 3600000) * HEURE;
    const contenu = el('div', { class: 'ar-frise-contenu', style: { height: `${(24 - PREMIERE) * HEURE + 10}px` } },
      ...Array.from({ length: 24 - PREMIERE }, (_, h) => el('div', { class: 'ar-heure', style: { top: `${h * HEURE}px` } },
        el('span', { text: `${h + PREMIERE}:00` }), el('i'))),
      ...places.map(([it, col, n]) => {
        const bloc = el('div', { class: `ar-bloc ${it.sorte}${it.seance && it.seance.faite ? ' faite' : ''}`, role: 'button', tabindex: '0',
          style: { top: `${Math.max(0, y(it.debut)) + 7}px`, height: `${Math.min(24 * HEURE, Math.max(40, y(it.fin) - y(it.debut))) - 2}px`,
            left: `calc(64px + (100% - 72px) / ${n} * ${col})`, width: `calc((100% - 72px) / ${n} - 4px)` },
          onclick: () => (it.seance ? editeurSeance(it.seance) : ajoutAliment(it.repas, jour)),
          onkeydown: (e) => { if (e.key === 'Enter') e.currentTarget.click(); } },
        icone(it.icone), el('div', { class: 'ar-bloc-texte' }, el('strong', { text: it.titre }), el('span', { text: it.sous })),
        it.seance ? el('button', { type: 'button', class: 'ar-bloc-coche', 'aria-pressed': String(it.seance.faite),
          'aria-label': it.seance.faite ? 'Séance effectuée (annuler)' : 'Marquer comme effectuée',
          onclick: (e) => { e.stopPropagation(); agir('ares_terminer', { id: it.seance.id }); } }, icone(it.seance.faite ? 'coche' : 'cercle')) : null);
        return bloc;
      }),
      jour === auj() ? (() => {
        const n = new Date();
        return el('div', { class: 'ar-maintenant', style: { top: `${y(n) + 1}px` }, 'aria-hidden': 'true' },
          el('span', { text: `${n.getHours()}:${String(n.getMinutes()).padStart(2, '0')}` }), el('b'), el('i'));
      })() : null,
      items.length ? null : el('p', { class: 'ar-libre', style: { top: `${3 * HEURE}px` },
        text: 'Journée libre. Ajoute une séance avec + ou un repas depuis l’onglet Alimentation.' }));
    const zone = el('div', { class: 'ar-frise' }, contenu);
    requestAnimationFrame(() => {
      if (zone.dataset.place) return;
      zone.dataset.place = '1';
      const h = jour === auj() ? new Date().getHours() - 1 : 7;
      zone.scrollTop = Math.max(0, Math.min(18, h - PREMIERE)) * HEURE;
    });
    return zone;
  }

  // ======================================== SÉANCES ========================================
  function ecranSeances() {
    const contenu = { planning: planning, programmes: programmes, progression: progression }[vue.seances]();
    return el('div', { class: 'ar-ecran' },
      el('header', { class: 'ar-tete' }, ...boutonsHaut(), el('h1', { text: 'Séances' }), el('div', { class: 'ar-flex' }),
        boutonIcone('plus', 'Nouvelle séance', () => { const n = new Date(); n.setHours(n.getHours() + 1, 0, 0, 0); editeurSeance(null, `${iso(n)}T${String(n.getHours()).padStart(2, '0')}:00`); }, 'plein seance')),
      el('div', { class: 'ar-onglets-haut', role: 'tablist' }, ...Object.entries({ planning: 'Planning', programmes: 'Programmes', progression: 'Progression' })
        .map(([k, v]) => el('button', { type: 'button', role: 'tab', 'aria-selected': String(k === vue.seances), class: k === vue.seances ? 'on' : '', text: v,
          onclick: () => { vue.seances = k; Appli.redessiner(); } }))),
      el('div', { class: 'ar-defile' }, ...contenu));
  }

  function tuileSeance(x) {
    const ligne = el('div', { class: 'ar-tuile', role: 'button', tabindex: '0', onclick: () => editeurSeance(x),
      onkeydown: (e) => { if (e.key === 'Enter') editeurSeance(x); } },
    el('span', { class: 'ar-pastille seance' }, icone(ICONE_SORTE[x.sorte])),
    el('div', { class: 'ar-tuile-texte' }, el('strong', { text: x.titre }),
      el('span', { class: 'ar-petit', text: `${jourLabel(x.debut, auj())} · ${hm(x.debut)} · ${x.duree} min${x.exercices.length ? ` · ${x.exercices.length} exo` : ''}${x.programme ? ' · programme' : ''}` })),
    el('button', { type: 'button', class: `ar-ib coche${x.faite ? ' oui' : ''}`, 'aria-pressed': String(x.faite),
      'aria-label': x.faite ? `${x.titre} : effectuée (annuler)` : `${x.titre} : marquer comme effectuée`,
      onclick: (e) => { e.stopPropagation(); agir('ares_terminer', { id: x.id }); } }, icone(x.faite ? 'coche' : 'cercle')));
    glisserPourSupprimer(ligne, `Supprimer « ${x.titre} » ?`, () => agir('ares_supprimer', { quoi: 'seance', id: x.id }));
    return ligne;
  }

  function planning() {
    const maintenant = new Date();
    const avenir = S.seances.filter((x) => finDe(x) >= maintenant).sort((a, b) => a.debut.localeCompare(b.debut));
    const passees = S.seances.filter((x) => finDe(x) < maintenant).sort((a, b) => b.debut.localeCompare(a.debut)).slice(0, 60);
    return [titreSection('À venir'), avenir.length ? el('div', { class: 'ar-liste' }, ...avenir.map(tuileSeance)) : el('p', { class: 'ar-vide', text: 'Aucune séance prévue' }),
      passees.length ? titreSection('Historique') : null, passees.length ? el('div', { class: 'ar-liste' }, ...passees.map(tuileSeance)) : null];
  }

  function programmes() {
    return [el('p', { class: 'ar-vide', text: 'Un programme crée automatiquement tes séances pour les 4 prochaines semaines.' }),
      el('div', { class: 'ar-liste' }, ...S.programmes.map((p) => el('div', { class: 'ar-tuile', role: 'button', tabindex: '0', onclick: () => editeurProgramme(p) },
        el('span', { class: `ar-pastille seance${p.actif === false ? ' eteinte' : ''}` }, icone(ICONE_SORTE[p.sorte])),
        el('div', { class: 'ar-tuile-texte' }, el('strong', { text: p.titre }),
          el('span', { class: 'ar-petit', text: `${p.jours.map((j) => JOURS[j - 1].slice(0, 3).toLowerCase()).join(', ')} · ${Number(p.heure.slice(0, 2))}:${p.heure.slice(3)} · ${p.duree} min` })),
        el('input', { type: 'checkbox', role: 'switch', class: 'ar-switch', checked: p.actif !== false, 'aria-label': `${p.titre} actif`,
          onclick: (e) => e.stopPropagation(),
          onchange: (e) => agir('ares_programme', { ...p, actif: e.target.checked }) })))),
      el('button', { type: 'button', class: 'socle-btn plein ar-large seance', onclick: () => editeurProgramme(null) }, icone('plus'), 'Nouveau programme')];
  }

  function progression() {
    const noms = Object.keys(S.progression).filter((n) => S.progression[n].length);
    if (!noms.length) return [el('p', { class: 'ar-vide-centre', text: 'Ajoute des exercices avec une charge à tes séances pour voir ta progression ici.' })];
    if (!noms.includes(vue.exercice)) [vue.exercice] = noms;
    const h = S.progression[vue.exercice];
    const record = Math.max(...h.map((x) => x.max));
    const stat = (label, valeur) => el('div', { class: 'ar-stat' }, el('strong', { text: valeur }), el('span', { class: 'ar-petit', text: label }));
    return [choix('Exercice', 'exercice', Object.fromEntries(noms.map((n) => [n, n])), vue.exercice, (v) => { vue.exercice = v; Appli.redessiner(); }),
      el('div', { class: 'ar-stats' }, stat('Record', `${fmt1(record)} kg`), stat('Progression', `${signe(h[h.length - 1].max - h[0].max)} kg`),
        stat('1RM estimé', `${fmt1(h[h.length - 1].rm)} kg`)),
      carte('seance', h.length < 2 ? el('p', { class: 'ar-vide-centre', text: 'Il faut au moins 2 séances pour tracer la courbe.' })
        : courbe([{ points: h.map((x) => ({ x: x.date, y: x.max })), couleur: 'var(--c-seance)' },
          { points: h.map((x) => ({ x: x.date, y: x.rm })), couleur: 'var(--c-agenda)', pointilles: true }], { unite: 'kg', hauteur: 210 })),
      el('p', { class: 'ar-petit', text: 'Rouge : charge max · Bleu pointillé : 1RM estimé (Epley)' }),
      el('div', { class: 'ar-liste dense' }, ...h.slice().reverse().map((x) => el('div', { class: 'ar-tuile statique' },
        el('div', { class: 'ar-tuile-texte' }, el('span', { text: dateCourte(x.date) }), el('span', { class: 'ar-petit', text: `Volume ${x.volume} kg` })),
        el('strong', { text: `${fmt1(x.max)} kg` }))))];
  }

  // ---- Éditeur de séance (plein écran) ---------------------------------------------------------------
  function editeurExercices(exercices) {
    const liste = el('div', { class: 'ar-exos' });
    const noms = Object.keys(S.progression);
    const id = `noms-${Math.random().toString(36).slice(2)}`;
    const ajouter = (e = { nom: '', series: 3, reps: 10, kg: 0 }) => {
      const c = el('div', { class: 'ar-carte ar-exo' },
        el('div', { class: 'ar-exo-tete' },
          champ('Exercice (ex. Développé couché)', { type: 'text', name: 'nom', value: e.nom, list: id, maxlength: 60, autocomplete: 'off' }),
          boutonIcone('poubelle', 'Retirer cet exercice', () => c.remove())),
        el('div', { class: 'ar-exo-chiffres' }, champNombre('Séries', 'series', e.series), champNombre('Reps', 'reps', e.reps),
          champNombre('Charge', 'kg', e.kg || '', 'kg')));
      liste.append(c);
    };
    exercices.forEach((e) => ajouter(e));
    return { noeud: el('div', {}, el('datalist', { id }, ...noms.map((n) => el('option', { value: n }))), liste,
      el('button', { type: 'button', class: 'socle-btn texte', onclick: () => ajouter() }, icone('plus'), 'Ajouter un exercice')),
    lire: () => [...liste.children].map((c) => ({ nom: c.querySelector('[name=nom]').value.trim(), series: nombre(c.querySelector('[name=series]').value) || 0,
      reps: nombre(c.querySelector('[name=reps]').value) || 0, kg: nombre(c.querySelector('[name=kg]').value) || 0 })).filter((e) => e.nom) };
  }

  function editeurSeance(x, debutDefaut = null) {
    const debut = x ? x.debut : debutDefaut;
    let duree = x ? x.duree : 60;
    const exos = editeurExercices(x ? x.exercices : []);
    const dureeNoeud = el('div');
    const majDuree = () => dureeNoeud.replaceChildren(stepper('Durée', duree, 'min', 5, (v) => { duree = v; majDuree(); }, { min: 5, max: 300 }));
    majDuree();
    page({
      titre: x ? 'Modifier' : 'Nouvelle séance',
      action: { texte: 'Enregistrer', faire: async (c) => {
        const f = (n) => c.querySelector(`[name=${n}]`);
        const sorte = f('sorte').value;
        const params = { titre: f('titre').value.trim() || SORTES[sorte], sorte, date: f('date').value, heure: f('heure').value,
          debut: `${f('date').value}T${f('heure').value}`, duree, faite: f('faite').checked, notes: f('notes').value, exercices: exos.lire() };
        if (x) params.id = x.id;
        return (await agir('ares_seance', params)) !== null;
      } },
      contenu: [
        champ('Titre (ex. Push day)', { type: 'text', name: 'titre', value: x ? x.titre : '', maxlength: 60 }),
        choix('Type', 'sorte', SORTES, x ? x.sorte : 'musculation'),
        el('div', { class: 'ar-ligne-reglage' }, el('span', { text: 'Début' }),
          el('div', { class: 'ar-date-heure' }, el('input', { type: 'date', name: 'date', value: debut.slice(0, 10), 'aria-label': 'Date' }),
            el('input', { type: 'time', name: 'heure', value: debut.slice(11, 16), 'aria-label': 'Heure' }))),
        dureeNoeud,
        el('label', { class: 'ar-ligne-reglage interrupteur' }, el('span', { text: 'Séance effectuée' }),
          el('input', { type: 'checkbox', role: 'switch', name: 'faite', checked: x ? x.faite : false })),
        titreSection('Exercices'), exos.noeud,
        el('label', { class: 'ar-champ' }, el('span', { text: 'Notes (ressenti, objectifs…)' }),
          el('textarea', { name: 'notes', rows: 3, maxlength: 500 }, x ? x.notes : '')),
        x ? el('button', { type: 'button', class: 'socle-btn ar-large danger', onclick: async (e) => {
          if (!await confirmer('Supprimer cette séance ?')) return;
          await agir('ares_supprimer', { quoi: 'seance', id: x.id });
          e.target.closest('.socle-page').querySelector('[aria-label=Retour]').click();
        } }, icone('poubelle'), 'Supprimer la séance') : null,
      ],
    });
  }

  function editeurProgramme(p) {
    const jours = new Set(p ? p.jours : [1, 4]);
    let duree = p ? p.duree : 60;
    const exos = editeurExercices(p ? p.exercices : []);
    const dureeNoeud = el('div');
    const majDuree = () => dureeNoeud.replaceChildren(stepper('Durée', duree, 'min', 5, (v) => { duree = v; majDuree(); }, { min: 5, max: 300 }));
    majDuree();
    page({
      titre: p ? 'Programme' : 'Nouveau programme',
      action: { texte: 'Enregistrer', faire: async (c) => {
        const f = (n) => c.querySelector(`[name=${n}]`);
        if (!jours.size) { toast('Choisis au moins un jour.'); return false; }
        const sorte = f('sorte').value;
        const params = { titre: f('titre').value.trim() || SORTES[sorte], sorte, jours: [...jours].sort(), heure: f('heure').value, duree,
          actif: f('actif').checked, exercices: exos.lire() };
        if (p) params.id = p.id;
        return (await agir('ares_programme', params)) !== null;
      } },
      contenu: [
        champ('Nom (ex. Push, Jambes…)', { type: 'text', name: 'titre', value: p ? p.titre : '', maxlength: 60 }),
        choix('Type', 'sorte', SORTES, p ? p.sorte : 'musculation'),
        el('span', { class: 'ar-etiquette', text: 'Jours' }),
        el('div', { class: 'ar-puces' }, ...JOURS.map((j, i) => el('button', { type: 'button', class: `ar-puce${jours.has(i + 1) ? ' on' : ''}`,
          'aria-pressed': String(jours.has(i + 1)), text: j.slice(0, 3).toLowerCase(),
          onclick: (e) => { if (jours.has(i + 1)) jours.delete(i + 1); else jours.add(i + 1); e.target.classList.toggle('on'); e.target.setAttribute('aria-pressed', String(jours.has(i + 1))); } }))),
        el('div', { class: 'ar-ligne-reglage' }, el('span', { text: 'Heure' }), el('input', { type: 'time', name: 'heure', value: p ? p.heure : '18:00', 'aria-label': 'Heure' })),
        dureeNoeud,
        el('label', { class: 'ar-ligne-reglage interrupteur' }, el('span', { text: 'Actif' }),
          el('input', { type: 'checkbox', role: 'switch', name: 'actif', checked: p ? p.actif !== false : true })),
        titreSection('Exercices du programme'), exos.noeud,
        p ? el('button', { type: 'button', class: 'socle-btn ar-large danger', onclick: async (e) => {
          if (!await confirmer('Supprimer ce programme ?')) return;
          await agir('ares_programme_supprimer', { id: p.id });
          e.target.closest('.socle-page').querySelector('[aria-label=Retour]').click();
        } }, icone('poubelle'), 'Supprimer le programme et ses séances à venir') : null,
      ],
    });
  }

  // ======================================== ALIMENTATION ========================================
  function ecranAlimentation() {
    const jour = vue.jourRepas || auj();
    const r = S.reglages;
    const repas = S.repas.filter((x) => x.date === jour);
    const t = { kcal: 0, p: 0, g: 0, l: 0 };
    for (const x of repas) for (const k of Object.keys(t)) t[k] += (x[k] * x.grammes) / 100;
    const brule = S.brules[jour] || 0;
    const objectif = r.kcal + (r.ajouter_brule ? brule : 0);
    const reste = objectif - t.kcal;
    const eau = S.eau[jour] || 0;
    return el('div', { class: 'ar-ecran' },
      el('header', { class: 'ar-tete' }, ...boutonsHaut(), el('h1', { class: 'ar-titre-repas', text: 'Alimentation' })),
      el('div', { class: 'ar-defile' },
        carte('repas',
          el('div', { class: 'ar-jours large' },
            boutonIcone('gauche', 'Jour précédent', () => { vue.jourRepas = plusJours(jour, -1); Appli.redessiner(); }),
            el('button', { type: 'button', class: 'ar-jour-label', text: jourLabel(jour, auj()), onclick: () => { vue.jourRepas = null; Appli.redessiner(); } }),
            boutonIcone('droite', 'Jour suivant', () => { vue.jourRepas = plusJours(jour, 1); Appli.redessiner(); })),
          el('div', { class: 'ar-bilan' },
            anneau(objectif > 0 ? t.kcal / objectif : 0, reste >= 0 ? 'var(--c-repas)' : 'var(--c-danger)', 132, 3,
              el('strong', { class: 'grand', text: `${Math.abs(Math.round(reste)).toLocaleString('fr-FR')}` }),
              el('span', { class: `ar-petit${reste < 0 ? ' danger' : ''}`, text: reste >= 0 ? 'kcal restantes' : 'kcal en trop' })),
            el('div', { class: 'ar-macros' }, barreMacro('Protéines', t.p, r.proteines, 'proteines'), barreMacro('Glucides', t.g, r.glucides, 'glucides'),
              barreMacro('Lipides', t.l, r.lipides, 'lipides'),
              el('p', { class: 'ar-petit ar-italique', text: `${Math.round(t.kcal)} mangées · ${Math.round(brule)} brûlées · objectif ${Math.round(objectif)}` })))),
        carte('repas serre', ...Object.entries(REPAS).map(([cle, [nom]]) => {
          const ici = repas.filter((x) => x.repas === cle);
          const kcal = ici.reduce((n, x) => n + (x.kcal * x.grammes) / 100, 0);
          return el('div', { class: 'ar-repas' },
            el('div', { class: 'ar-repas-tete' }, icone(ICONE_REPAS[cle]), el('strong', { text: nom }), el('div', { class: 'ar-flex' }),
              ici.length ? el('span', { class: 'ar-petit', text: `${Math.round(kcal)} kcal` }) : null,
              boutonIcone('plus', `Ajouter au ${nom.toLowerCase()}`, () => ajoutAliment(cle, jour), 'repas')),
            ...ici.map((x) => el('button', { type: 'button', class: 'ar-aliment', onclick: () => editerEntree(x) },
              x.source === 'code' ? icone('code', 'mini') : null,
              el('span', { class: 'ar-aliment-nom' }, x.nom, el('span', { class: 'ar-petit', text: `  ${Math.round(x.grammes)} g` })),
              el('strong', { text: `${Math.round((x.kcal * x.grammes) / 100)} kcal` }))));
        })),
        carte('eau',
          el('div', { class: 'ar-eau' }, anneau(eau / r.eau, 'var(--c-eau)', 52, 3, icone('goutte', 'eau')),
            el('strong', { class: 'ar-flex', text: `${(eau / 1000).toFixed(2).replace('.', ',')} / ${(r.eau / 1000).toFixed(1).replace('.', ',')} L d’eau` }),
            boutonIcone('moins', '− 250 ml', () => eau > 0 && agir('ares_eau', { ml: -250, date: jour })),
            el('button', { type: 'button', class: 'socle-btn plein eau', text: '+250 ml', onclick: () => agir('ares_eau', { ml: 250, date: jour }) })))));
  }

  // Choix de la quantité (et du repas) : PortionSheet
  function feuillePortion(item, { grammes, repas, action, faire, supprimer = null }) {
    let g = grammes; let r = repas;
    const kcal = el('strong', { class: 'ar-kcal-grand' });
    const macros = el('div', { class: 'ar-pgl' });
    const saisie = el('input', { type: 'text', inputmode: 'decimal', value: String(Math.round(g)), 'aria-label': 'Quantité en grammes',
      oninput: (e) => { const v = nombre(e.target.value); if (v && v > 0) { g = v; maj(false); } } });
    const maj = (champ = true) => {
      kcal.textContent = `${Math.round((item.kcal * g) / 100)} kcal`;
      macros.replaceChildren(el('span', { class: 'p', text: `P ${fmt1((item.p * g) / 100)} g` }), el('span', { class: 'g', text: `G ${fmt1((item.g * g) / 100)} g` }),
        el('span', { class: 'l', text: `L ${fmt1((item.l * g) / 100)} g` }));
      if (champ) saisie.value = String(Math.round(g));
    };
    const regler = (v) => { g = Math.min(5000, Math.max(1, v)); maj(); };
    maj();
    const d = feuille({ titre: item.nom, contenu: [
      el('div', { class: 'ar-portion' }, kcal, macros,
        el('div', { class: 'ar-portion-g' }, boutonIcone('moins', 'Moins 10 g', () => regler(g - 10)),
          el('div', { class: 'ar-champ-ligne court' }, saisie, el('span', { class: 'ar-suffixe', text: 'g' })),
          boutonIcone('plus', 'Plus 10 g', () => regler(g + 10))),
        el('div', { class: 'ar-puces centre' }, ...[0.5, 1, 1.5, 2].map((m) => el('button', { type: 'button', class: 'ar-puce',
          text: m === 1 ? '1 portion' : `×${fmt1(m)}`, onclick: () => regler(Math.round((item.portion || 100) * m)) }))),
        el('select', { class: 'ar-select', 'aria-label': 'Repas', onchange: (e) => { r = e.target.value; } },
          ...Object.entries(REPAS).map(([k, [n]]) => el('option', { value: k, text: n, selected: k === r }))),
        el('button', { type: 'button', class: 'socle-btn plein repas ar-large', text: action, onclick: async () => { d.close(); await faire(g, r); } }),
        supprimer ? el('button', { type: 'button', class: 'socle-btn texte danger', text: 'Supprimer', onclick: async () => { d.close(); await supprimer(); } }) : null)] });
  }

  function editerEntree(x) {
    feuillePortion({ nom: x.nom, kcal: x.kcal, p: x.p, g: x.g, l: x.l, portion: x.grammes }, {
      grammes: x.grammes, repas: x.repas, action: 'Enregistrer',
      faire: (g, r) => agir('ares_repas_modifier', { id: x.id, grammes: g, repas: r }),
      supprimer: () => agir('ares_supprimer', { quoi: 'repas', id: x.id }),
    });
  }

  function repasDuMoment() {
    const h = new Date().getHours();
    return h < 11 ? 'petit_dej' : h < 15 ? 'dejeuner' : h < 18 ? 'collation' : 'diner';
  }

  async function chargerAliments() {
    if (!chargerAliments.promesse) {
      chargerAliments.promesse = fetch('dieux/ares/donnees/aliments.json').then((r) => (r.ok ? r.json() : [])).catch(() => []);
    }
    return chargerAliments.promesse;
  }
  const normaliser = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/œ/g, 'oe').trim();

  function ajouter(item, grammes, repas, jour, source) {
    return agir('ares_manger', { aliment: item.nom, kcal: item.kcal, p: item.p, g: item.g, l: item.l, grammes, repas, date: jour, source })
      .then((r) => { if (r) toast(`${item.nom} ajouté`); return r; });
  }

  // Ajout d'aliments : AddFoodScreen
  function ajoutAliment(repasInitial = null, jour = null) {
    jour = jour || vue.jourRepas || auj();
    let repas = repasInitial || repasDuMoment();
    let q = '';
    let base = [];
    const choisir = (item, source = 'base') => feuillePortion(item, { grammes: item.portion || 100, repas, action: 'Ajouter',
      faire: (g, r) => ajouter(item, g, r, jour, source) });
    const ligne = (i, portion = false) => el('button', { type: 'button', class: 'ar-resultat', onclick: () => choisir(i) },
      el('span', { class: 'ar-tuile-texte' }, el('span', { text: i.nom }),
        el('span', { class: 'ar-petit', text: portion ? `${Math.round((i.kcal * i.portion) / 100)} kcal · ${Math.round(i.portion)} g` : `${Math.round(i.kcal)} kcal / 100 g` })),
      icone('plus', 'repas'));
    const resultats = el('div', { class: 'ar-resultats' });
    const majResultats = () => {
      const n = normaliser(q);
      const trouves = n ? base.filter((a) => normaliser(a.nom).includes(n) || (a.alias || []).some((x) => normaliser(x).includes(n))) : base;
      resultats.replaceChildren(...[
        !q && S.recents.length ? titreSection('Historique') : null, ...(!q ? S.recents.map((i) => ligne(i, true)) : []),
        titreSection(q ? 'Résultats' : 'Aliments courants'),
        !trouves.length ? el('button', { type: 'button', class: 'ar-resultat', onclick: () => saisieManuelle(q, repas, jour) },
          icone('plus'), el('span', { text: `Créer « ${q} »` })) : null,
        ...trouves.map((i) => ligne(i))].filter(Boolean));
    };
    const segRepas = el('div');
    const majSeg = () => segRepas.replaceChildren(segments(Object.fromEntries(Object.entries(REPAS).map(([k, [n]]) => [k, n])), repas,
      (k) => { repas = k; majSeg(); p.noeud.querySelector('h1').textContent = REPAS[repas][0]; }, 'Repas'));
    majSeg();
    const p = page({ titre: REPAS[repas][0], contenu: [segRepas,
      el('div', { class: 'ar-gros-boutons' },
        el('button', { type: 'button', class: 'ar-gros', onclick: () => scannerCode(repas, jour) }, icone('code'), el('span', { text: 'Code-barres' })),
        el('button', { type: 'button', class: 'ar-gros', onclick: () => saisieManuelle(q, repas, jour) }, icone('crayon'), el('span', { text: 'Saisie manuelle' }))),
      el('div', { class: 'ar-recherche' }, icone('loupe'), el('input', { type: 'search', placeholder: 'Rechercher un aliment', 'aria-label': 'Rechercher un aliment',
        oninput: (e) => { q = e.target.value; majResultats(); } })),
      resultats] });
    chargerAliments().then((b) => { base = b; majResultats(); });
    majResultats();
  }

  // Saisie manuelle : valeurs pour la quantité mangée (converties pour 100 g)
  function saisieManuelle(nomInitial, repas, jour) {
    page({ titre: 'Saisie manuelle', action: { texte: 'Ajouter', faire: async (c) => {
      const v = (n) => nombre(c.querySelector(`[name=${n}]`).value);
      const nom = c.querySelector('[name=nom]').value.trim();
      const g = v('grammes') > 0 ? v('grammes') : 100;
      if (!nom || v('kcal') == null) { toast('Indique au moins le nom et les calories.'); return false; }
      const f = 100 / g;
      return (await ajouter({ nom, kcal: v('kcal') * f, p: (v('p') || 0) * f, g: (v('g') || 0) * f, l: (v('l') || 0) * f }, g, repas, jour, 'libre')) !== null;
    } }, contenu: [
      champ('Nom', { type: 'text', name: 'nom', value: nomInitial || '', maxlength: 80 }),
      champNombre('Quantité', 'grammes', 100, 'g'), champNombre('Calories (pour cette quantité)', 'kcal', null, 'kcal'),
      titreSection('Macros (optionnel)'), champNombre('Protéines', 'p', null, 'g'), champNombre('Glucides', 'g', null, 'g'), champNombre('Lipides', 'l', null, 'g')] });
  }

  // Code-barres : la caméra si le navigateur sait lire les codes (BarcodeDetector), sinon le taper
  function scannerCode(repas, jour) {
    let flux = null;
    const video = el('video', { class: 'ar-video', playsinline: true, muted: true });
    const arreter = () => { if (flux) flux.getTracks().forEach((t) => t.stop()); flux = null; };
    const chercher = async (code) => {
      arreter();
      p.fermer();
      toast(`Recherche du produit ${code}…`);
      const r = await agir('ares_produit', { code });
      const produit = r && r.etat.sport.produit;
      if (!produit || produit.erreur) {
        toast(produit && produit.erreur === 'reseau' ? 'Pas de connexion Internet ?' : 'Produit introuvable : saisis-le manuellement.');
        if (produit && produit.erreur === 'inconnu') saisieManuelle('', repas, jour);
        return;
      }
      feuillePortion(produit, { grammes: produit.portion || 100, repas, action: 'Ajouter', faire: (g, rr) => ajouter(produit, g, rr, jour, 'code') });
    };
    const saisie = el('input', { type: 'text', inputmode: 'numeric', placeholder: '3017620422003', 'aria-label': 'Code-barres', autocomplete: 'off' });
    const p = page({ titre: 'Scanner un code-barres', classe: 'ar-page-code', contenu: [
      'BarcodeDetector' in window ? el('div', { class: 'ar-viseur' }, video, el('div', { class: 'ar-cadre' }), el('p', { text: 'Vise le code-barres du produit' })) : null,
      el('p', { class: 'ar-petit', text: 'BarcodeDetector' in window ? 'Ou tape le code :' : 'Ton navigateur ne sait pas lire les codes avec la caméra : tape le code.' }),
      el('div', { class: 'ar-champ-ligne' }, saisie, el('button', { type: 'button', class: 'socle-btn plein repas', text: 'Chercher',
        onclick: () => { const c = saisie.value.replace(/\D/g, ''); if (c.length >= 8) chercher(c); else toast('Code trop court.'); } }))] });
    const fermer = p.fermer;
    p.fermer = () => { arreter(); fermer(); };
    p.noeud.querySelector('[aria-label=Retour]').onclick = () => p.fermer();
    if ('BarcodeDetector' in window) {
      (async () => {
        try {
          flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
          video.srcObject = flux; await video.play();
          const detecteur = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
          const lire = async () => {
            if (!flux) return;
            const codes = await detecteur.detect(video).catch(() => []);
            if (codes.length) { chercher(codes[0].rawValue); return; }
            requestAnimationFrame(lire);
          };
          lire();
        } catch { arreter(); }
      })();
    }
  }

  // ======================================== CORPS ========================================
  function ecranCorps() {
    const mesurees = Object.keys(PARTIES).filter((p) => S.mesures.some((m) => m.partie === p));
    if (mesurees.length && !mesurees.includes(vue.zone)) [vue.zone] = mesurees;
    const tete = el('header', { class: 'ar-tete' }, ...boutonsHaut(), el('h1', { text: 'Corps' }), el('div', { class: 'ar-flex' }),
      boutonIcone('drapeau', 'Objectifs', ecranObjectifs), boutonIcone('plus', 'Nouvelles mesures', nouvellesMesures, 'plein seance'));
    if (!S.mesures.length) {
      return el('div', { class: 'ar-ecran' }, tete, el('div', { class: 'ar-defile' },
        el('div', { class: 'ar-vide-grand' }, icone('corps', 'grand'), el('h2', { text: 'Aucune mensuration' }),
          el('p', { text: 'Ajoute ton poids et tes tours (bras, cuisses, taille…) pour suivre ton évolution et recevoir des alertes de déséquilibre.' }),
          el('button', { type: 'button', class: 'socle-btn plein seance', text: 'Prendre mes mesures', onclick: nouvellesMesures })),
        S.seances.length ? titreSection('Carte musculaire') : null, S.seances.length ? carteMusculaire() : null));
    }
    return el('div', { class: 'ar-ecran' }, tete, el('div', { class: 'ar-defile' },
      S.alertes.length ? titreSection('Alertes') : carte('ok', el('div', { class: 'ar-ok' }, icone('bouclier'), el('strong', { text: 'Aucune alerte : progression équilibrée' }))),
      ...S.alertes.map(carteAlerte),
      titreSection('Carte musculaire'), carteMusculaire(),
      graphiqueCorps(mesurees),
      titreSection('Dernières mesures'),
      el('div', { class: 'ar-grille' }, ...mesurees.map(cellule))));
  }

  function carteAlerte(a) {
    const classe = a.gravite === 2 ? 'critique' : a.gravite === 1 ? 'attention' : a.sorte === 'atteint' ? 'reussi' : 'info';
    const ic = { trop_vite: 'droite', trop_lent: 'moins', mauvais_sens: 'gauche', asymetrie: 'corps', taille: 'alerte', atteint: 'drapeau',
      echeance: 'calendrier', sante: 'goutte' }[a.sorte] || 'alerte';
    return carte(`alerte ${classe}`, el('div', { class: 'ar-alerte' }, icone(ic), el('div', {}, el('strong', { text: a.titre }), el('p', { text: a.message }))));
  }

  function cellule(p) {
    const s = S.mesures.filter((m) => m.partie === p);
    const der = s[s.length - 1];
    const ref = plusJours(der.date, -30);
    const avant = s.filter((m) => m.date <= ref);
    const base = avant.length ? avant[avant.length - 1] : s[0];
    const ecart = base.id === der.id ? null : der.valeur - base.valeur;
    const [nom, , u] = PARTIES[p];
    return el('button', { type: 'button', class: 'ar-cellule', onclick: () => historiquePartie(p) },
      el('span', { class: 'ar-petit', text: nom }), el('strong', { text: `${fmt1(der.valeur)} ${u}` }),
      p === 'gras' ? el('span', { class: 'ar-petit fort', text: categorieGras(der.valeur) }) : null,
      ecart != null && p !== 'gras' ? el('span', { class: `ar-petit fort ${ecart === 0 ? '' : ecart > 0 ? 'hausse' : 'baisse'}`, text: `${signe(ecart)} ${u} / 30 j` }) : null);
  }

  function categorieGras(pct) {
    const seuils = S.reglages.sexe === 'femme' ? [14, 21, 25, 32] : [6, 14, 18, 25];
    return ['Très bas', 'Athlétique', 'Forme', 'Moyenne'][seuils.findIndex((x) => pct < x)] || 'Élevée';
  }

  function graphiqueCorps(mesurees) {
    const mois = PERIODES[vue.periode][1];
    const debut = mois == null ? null : (() => { const d = date(auj()); d.setMonth(d.getMonth() - mois); return iso(d); })();
    const serie = (p) => S.mesures.filter((m) => m.partie === p && (!debut || m.date >= debut));
    let graphe;
    if (!vue.comparer) {
      const s = serie(vue.zone);
      const objectif = S.objectifs.find((o) => o.partie === vue.zone);
      graphe = s.length ? courbe([{ points: s.map((m) => ({ x: m.date, y: m.valeur })), couleur: 'var(--c-seance)', aire: true }],
        { unite: PARTIES[vue.zone][2], lignes: objectif ? [{ y: objectif.cible, classe: 'objectif', texte: `Objectif ${fmt1(objectif.cible)} ${PARTIES[vue.zone][2]}` }] : [] })
        : el('p', { class: 'ar-vide-centre', text: 'Pas de données sur la période' });
    } else {
      const choisies = mesurees.filter((p) => vue.compares.includes(p));
      const series = choisies.map((p, i) => {
        const s = serie(p);
        if (!s.length || s[0].valeur <= 0) return null;
        return { nom: PARTIES[p][1], couleur: PALETTE[i % PALETTE.length], points: s.map((m) => ({ x: m.date, y: ((m.valeur - s[0].valeur) / s[0].valeur) * 100 })) };
      }).filter(Boolean);
      graphe = series.length ? el('div', {}, courbe(series, { unite: '%', lignes: [{ y: 0, classe: 'zero' }] }),
        el('div', { class: 'ar-legende' }, ...series.map((s) => el('span', {}, el('i', { style: { background: s.couleur } }), s.nom))))
        : el('p', { class: 'ar-vide-centre', text: choisies.length ? 'Pas de données sur la période' : 'Sélectionne des zones' });
    }
    return carte('seance graphe',
      segments({ une: 'Une zone', comparer: 'Comparer (%)' }, vue.comparer ? 'comparer' : 'une', (k) => { vue.comparer = k === 'comparer'; Appli.redessiner(); }, 'Affichage'),
      el('div', { class: 'ar-puces defile' }, ...mesurees.map((p) => {
        const on = vue.comparer ? vue.compares.includes(p) : vue.zone === p;
        return el('button', { type: 'button', class: `ar-puce${on ? ' on' : ''}`, 'aria-pressed': String(on), text: PARTIES[p][1], onclick: () => {
          if (!vue.comparer) vue.zone = p;
          else if (vue.compares.includes(p)) vue.compares = vue.compares.filter((x) => x !== p);
          else vue.compares.push(p);
          Appli.redessiner();
        } });
      })),
      graphe,
      segments(Object.fromEntries(Object.entries(PERIODES).map(([k, [n]]) => [k, n])), vue.periode, (k) => { vue.periode = k; Appli.redessiner(); }, 'Période'));
  }

  function historiquePartie(p) {
    const [nom, , u] = PARTIES[p];
    page({ titre: nom, contenu: () => {
      const s = S.mesures.filter((m) => m.partie === p).slice().reverse();
      return [el('div', { class: 'ar-liste' }, ...s.map((m, i) => {
        const ecart = i + 1 < s.length ? m.valeur - s[i + 1].valeur : null;
        const ligne = el('div', { class: 'ar-tuile statique' },
          el('div', { class: 'ar-tuile-texte' }, el('span', { text: jourLabel(m.date, auj()) })),
          ecart != null ? el('span', { class: `ar-petit ${ecart >= 0 ? 'hausse' : 'baisse'}`, text: signe(ecart) }) : null,
          el('strong', { text: `${fmt1(m.valeur)} ${u}` }),
          boutonIcone('poubelle', 'Supprimer cette mesure', async () => { if (await confirmer('Supprimer cette mesure ?')) agir('ares_supprimer', { quoi: 'mesure', id: m.id }); }));
        glisserPourSupprimer(ligne, 'Supprimer cette mesure ?', () => agir('ares_supprimer', { quoi: 'mesure', id: m.id }));
        return ligne;
      })), s.length ? null : el('p', { class: 'ar-vide', text: 'Plus aucune mesure.' })];
    } });
  }

  function nouvellesMesures() {
    const dernieres = {};
    for (const m of S.mesures) dernieres[m.partie] = m.valeur;
    page({ titre: 'Nouvelles mesures', action: { texte: 'Enregistrer', faire: async (c) => {
      const valeurs = {};
      for (const p of Object.keys(PARTIES)) { const v = nombre(c.querySelector(`[name=${p}]`).value); if (v && v > 0) valeurs[p] = v; }
      if (!Object.keys(valeurs).length) return true;
      const r = await agir('ares_mesures', { date: c.querySelector('[name=date]').value, valeurs });
      if (r) toast(r.reponse);
      return r !== null;
    } }, contenu: [
      el('div', { class: 'ar-ligne-reglage' }, el('span', { text: 'Date' }), el('input', { type: 'date', name: 'date', value: auj(), max: auj(), 'aria-label': 'Date' })),
      el('p', { class: 'ar-petit', text: 'Astuce : mesure toujours au même moment (ex. le matin à jeun), muscle relâché, au point le plus large.' }),
      ...SECTIONS_MESURES.flatMap(([titre, parties]) => [titreSection(titre),
        ...parties.map((p) => champNombre(PARTIES[p][0], p, null, PARTIES[p][2], { placeholder: dernieres[p] != null ? `Dernière : ${fmt1(dernieres[p])}` : '' }))]),
    ] });
  }

  function ecranObjectifs() {
    page({ titre: 'Objectifs', contenu: () => [
      el('p', { class: 'ar-vide', text: 'Avec une échéance, Arès calcule le rythme nécessaire et t’alerte si tu es trop lent, trop rapide ou si tu t’éloignes de l’objectif.' }),
      el('div', { class: 'ar-liste' }, ...Object.entries(PARTIES).map(([p, [nom, , u]]) => {
        const o = S.objectifs.find((x) => x.partie === p);
        return el('button', { type: 'button', class: 'ar-tuile', onclick: () => feuilleObjectif(p, o) },
          el('div', { class: 'ar-tuile-texte' }, el('span', { text: nom }), o && o.echeance ? el('span', { class: 'ar-petit', text: `Échéance : ${jourLabel(o.echeance, auj())}` }) : null),
          el('strong', { text: o ? `${fmt1(o.cible)} ${u}` : '—' }));
      }))] });
  }

  function feuilleObjectif(p, o) {
    const [nom, , u] = PARTIES[p];
    const actuel = [...S.mesures].reverse().find((m) => m.partie === p);
    const dans90 = plusJours(auj(), 90);
    const cible = el('input', { type: 'text', inputmode: 'decimal', value: o ? String(o.cible).replace('.', ',') : '', 'aria-label': 'Objectif' });
    const echeance = el('input', { type: 'date', value: o && o.echeance ? o.echeance : dans90, min: auj(), 'aria-label': 'Échéance' });
    const avecEcheance = el('input', { type: 'checkbox', role: 'switch', checked: o ? Boolean(o.echeance) : true, onchange: (e) => { echeance.hidden = !e.target.checked; } });
    echeance.hidden = !avecEcheance.checked;
    const d = feuille({ titre: nom, contenu: [
      actuel ? el('p', { class: 'ar-petit centre', text: `Actuel : ${fmt1(actuel.valeur)} ${u}` }) : null,
      el('label', { class: 'ar-champ' }, el('span', { text: 'Objectif' }), el('div', { class: 'ar-champ-ligne' }, cible, el('span', { class: 'ar-suffixe', text: u }))),
      el('label', { class: 'ar-ligne-reglage interrupteur' }, el('span', { text: 'Échéance' }), avecEcheance), echeance,
      el('button', { type: 'button', class: 'socle-btn plein seance ar-large', text: 'Enregistrer', onclick: async () => {
        const v = nombre(cible.value);
        if (v == null) return;
        d.close();
        await agir('ares_objectif', { partie: p, cible: v, echeance: avecEcheance.checked ? echeance.value : undefined });
      } }),
      o ? el('button', { type: 'button', class: 'socle-btn texte danger', text: 'Supprimer l’objectif', onclick: async () => { d.close(); await agir('ares_objectif', { partie: p, cible: null }); } }) : null] });
  }

  // ---- Carte musculaire (planche anatomique : react-native-body-highlighter, licence MIT) ---------------
  let atlas = null;
  function niveauCharge(n) { return n < 0.5 ? 'aucun' : n < 4 ? 'faible' : n < 10 ? 'modere' : n <= 20 ? 'optimal' : 'eleve'; }
  function niveauCroissance(muscle, gauche) {
    const partie = MESURE[muscle] && MESURE[muscle][gauche ? 0 : 1];
    const v = partie ? S.croissance.variations[partie] : undefined;
    if (v === undefined) return ['aucun', null, partie];
    const e = v - S.croissance.reference;
    return [e > S.croissance.seuil ? 'avance' : e < -S.croissance.seuil ? 'retard' : 'equilibre', v, partie];
  }

  function carteMusculaire() {
    const bloc = carte('seance carte-muscles');
    const details = el('p', { class: 'ar-details' });
    const figures = el('div', { class: 'ar-figures' }, el('p', { class: 'ar-vide-centre', text: 'Chargement…' }));
    const dessinerFigures = () => {
      const vues = atlas[S.reglages.sexe === 'femme' ? 'femme' : 'homme'];
      figures.replaceChildren(...[['face', 'Avant'], ['dos', 'Arrière']].map(([cote, nom]) => {
        const v = vues[cote];
        return el('figure', {}, el('figcaption', { class: 'ar-petit', text: nom }),
          svg('svg', { viewBox: v.vue.join(' '), class: 'ar-planche', role: 'img', 'aria-label': `Vue ${nom.toLowerCase()}` },
            svg('path', { d: v.contour, class: 'peau' }),
            ...v.parties.map((p) => {
              if (!p.m) return svg('path', { d: p.d, class: p.c ? 'cheveux' : 'peau' });
              const gauche = p.g === 1;
              const niv = vue.carte === 'series' ? niveauCharge(S.series[p.m] || 0) : niveauCroissance(p.m, gauche)[0];
              const choisi = vue.choixMuscle && vue.choixMuscle.m === p.m && (p.g === undefined || vue.choixMuscle.g === undefined || vue.choixMuscle.g === p.g);
              return svg('path', { d: p.d, class: `muscle n-${niv}${choisi ? ' choisi' : ''}`,
                onclick: () => { vue.choixMuscle = { m: p.m, g: p.g }; dessinerFigures(); majDetails(); } });
            })));
      }));
    };
    const majDetails = () => {
      const c = vue.choixMuscle;
      if (!c) {
        const tries = Object.entries(S.series).sort((a, b) => b[1] - a[1]);
        details.replaceChildren(vue.carte === 'series' && tries[0][1] > 0
          ? `Le plus travaillé : ${MUSCLES[tries[0][0]]} (${fmt1(tries[0][1])} séries/sem.) · le moins : ${MUSCLES[tries[tries.length - 1][0]]} (${fmt1(tries[tries.length - 1][1])}). Touche un muscle pour le détail.`
          : 'Touche un muscle pour voir le détail.');
        return;
      }
      const cote = c.g === undefined ? '' : c.g === 1 ? ' gauche' : ' droit';
      let info;
      if (vue.carte === 'series') {
        const v = S.series[c.m] || 0;
        info = `${fmt1(v)} séries / semaine — ${CHARGES[niveauCharge(v)]}`;
      } else {
        const [niv, v, partie] = niveauCroissance(c.m, c.g === 1);
        info = v == null ? (partie ? `Pas assez de mesures de « ${PARTIES[partie][0]} » (2 semaines minimum).` : 'Aucune mensuration ne correspond à ce muscle.')
          : `${signe(v)} % en 8 sem. (${PARTIES[partie][0]}), contre ${signe(S.croissance.reference)} % pour le reste — ${CROISSANCES[niv]}`;
      }
      details.replaceChildren(el('strong', { text: `${MUSCLES[c.m]}${cote} : ` }), info);
    };
    bloc.append(segments({ series: 'Entraînement', croissance: 'Croissance' }, vue.carte, (k) => { vue.carte = k; Appli.redessiner(); }, 'Coloration'),
      el('p', { class: 'ar-petit', text: vue.carte === 'series' ? 'Séries par semaine sur les 4 dernières semaines, d’après les exercices de tes séances.'
        : 'Croissance des mensurations sur 8 semaines comparée au reste du corps (gauche et droite séparés).' }),
      figures, details,
      el('div', { class: 'ar-legende' }, ...Object.entries(vue.carte === 'series' ? CHARGES : CROISSANCES).map(([k, n]) => el('span', {}, el('i', { class: `n-${k}` }), n))));
    majDetails();
    if (atlas) dessinerFigures();
    else fetch('dieux/ares/donnees/anatomie.json').then((r) => r.json()).then((a) => { atlas = a; dessinerFigures(); }).catch(() => figures.replaceChildren(el('p', { class: 'ar-vide-centre', text: 'Planche indisponible.' })));
    return bloc;
  }

  // ======================================== RÉGLAGES ========================================
  function reglages() {
    const regler = (cle, valeur) => agir('ares_reglages', { [cle]: valeur });
    page({ titre: 'Réglages', contenu: () => {
      const r = S.reglages; const b = S.besoins;
      const entete = (t) => el('h3', { class: 'ar-entete', text: t });
      return [
        Appli.olympe ? el('a', { class: 'socle-btn ar-large', href: './' }, icone('olympe'), 'Retour à Olympe') : null,
        entete('Profil'),
        el('div', { class: 'ar-ligne-reglage' }, el('span', {}, 'Sexe', el('span', { class: 'ar-petit bloc', text: 'Silhouette, besoins caloriques, repères de masse grasse et de tour de taille.' })),
          segments({ homme: 'Homme', femme: 'Femme' }, r.sexe, (k) => regler('sexe', k), 'Sexe')),
        stepper('Âge', r.age, 'ans', 1, (v) => regler('age', v), { min: 10, max: 100 }),
        stepper('Taille', Math.round(r.taille), 'cm', 1, (v) => regler('taille', v), { min: 100, max: 250 }),
        entete('Objectifs nutrition'),
        stepper('Calories', r.kcal, 'kcal', 50, (v) => regler('kcal', v)), stepper('Protéines', r.proteines, 'g', 5, (v) => regler('proteines', v)),
        stepper('Glucides', r.glucides, 'g', 5, (v) => regler('glucides', v)), stepper('Lipides', r.lipides, 'g', 5, (v) => regler('lipides', v)),
        stepper('Eau', r.eau, 'ml', 250, (v) => regler('eau', v)),
        interrupteur('Ajouter les calories brûlées à l’objectif', r.ajouter_brule, (v) => regler('ajouter_brule', v)),
        entete('Calculer mes besoins'),
        el('div', { class: 'ar-ligne-reglage' }, el('span', { text: 'Poids (dernière mesure)' }), el('strong', { text: `${fmt1(S.poids)} kg` })),
        choix('Activité', 'activite', ACTIVITES, r.activite, (v) => regler('activite', v)),
        choix('Objectif', 'but', BUTS, r.but, (v) => regler('but', v)),
        el('div', { class: 'ar-ligne-reglage' }, el('span', {}, `Suggestion : ${b.kcal} kcal`, el('span', { class: 'ar-petit bloc', text: `P ${b.proteines} g · G ${b.glucides} g · L ${b.lipides} g` })),
          el('button', { type: 'button', class: 'socle-btn', text: 'Appliquer', onclick: () => agir('ares_besoins', { appliquer: true }) })),
        el('p', { class: 'ar-petit', text: 'Formule de Mifflin-St Jeor (selon sexe, âge, taille, poids), 2 g de protéines/kg, lipides 0,9 g/kg (homme) ou 1 g/kg (femme), jamais sous 1 500 / 1 200 kcal. C’est un point de départ : ajuste selon l’évolution de ton poids.' }),
        entete('Séances'),
        choix('Rappel avant séance (dit par Olympe)', 'rappel', { 0: 'Aucun', 15: '15 min', 30: '30 min', 60: '1 h', 120: '2 h' }, String(r.rappel), (v) => regler('rappel', Number(v))),
        entete('Alertes de croissance'),
        curseur('Seuil de déséquilibre', r.seuil_equilibre, 1, 10, 'pts', (v) => regler('seuil_equilibre', v)),
        curseur('Seuil d’asymétrie G/D', r.seuil_asymetrie, 1, 15, '%', (v) => regler('seuil_asymetrie', v)),
        el('p', { class: 'ar-petit', text: 'Une zone déclenche une alerte si sa croissance sur 8 semaines s’écarte de plus du seuil (en points de %) de la médiane des autres zones.' }),
        ...Appli.appareils('ar-entete'),
        entete('Apparence'),
        segments({ auto: 'Automatique', clair: 'Clair', sombre: 'Sombre' }, Appli.theme.lire(), (k) => { Appli.theme.changer(k); Appli.redessiner(); }, 'Thème'),
        entete('Données'),
        Appli.etat.appareils ? null : el('p', { class: 'ar-petit', text: Appli.olympe ? 'Tes données sont celles d’Olympe : Zeus les synchronise entre tes appareils (« synchroniser les appareils »).'
          : 'Tes données restent sur cet appareil. Pour les retrouver ailleurs, connecte Arès à Olympe (synchronisation des appareils).' }),
        el('button', { type: 'button', class: 'ar-tuile', onclick: async () => {
          if (await confirmer('Remplacer les données actuelles par les données de démo ?', 'Charger')) { await agir('ares_demo'); toast('Données de démo chargées'); }
        } }, icone('halteres'), el('div', { class: 'ar-tuile-texte' }, el('span', { text: 'Charger des données de démo' }),
          el('span', { class: 'ar-petit', text: '3 mois de séances, mensurations, repas et objectifs pour tester l’appli. Remplace les données actuelles.' }))),
        el('button', { type: 'button', class: 'ar-tuile danger', onclick: async () => {
          if (await confirmer('Effacer définitivement toutes les données ?', 'Effacer')) { await agir('ares_effacer'); toast('Données effacées'); }
        } }, icone('poubelle'), el('div', { class: 'ar-tuile-texte' }, el('span', { text: 'Effacer toutes les données' }),
          el('span', { class: 'ar-petit', text: 'Séances, mesures, repas, objectifs et programmes. Les réglages sont conservés.' }))),
        el('p', { class: 'ar-petit centre', text: 'Arès · d’après RaFit' }),
        el('p', { class: 'ar-petit centre', text: 'Tracés anatomiques : react-native-body-highlighter (licence MIT, © 2022 ELABBASSI Hicham). Valeurs nutritionnelles : moyennes indicatives et Open Food Facts (ODbL).' }),
      ];
    } });
  }

  function curseur(label, valeur, min, max, unite, changer) {
    const texte = el('span', { text: `${label} : ${fmt1(valeur)} ${unite}` });
    return el('label', { class: 'ar-curseur' }, texte, el('input', { type: 'range', min, max, step: 0.5, value: valeur,
      oninput: (e) => { texte.textContent = `${label} : ${fmt1(Number(e.target.value))} ${unite}`; },
      onchange: (e) => changer(Number(e.target.value)) }));
  }

  // ======================================== Barre du bas et racine ========================================
  const boutonsHaut = () => [Appli.olympe ? el('a', { class: 'ar-ib', href: './', 'aria-label': 'Retour à Olympe', title: 'Retour à Olympe' }, icone('olympe')) : null,
    boutonIcone('reglages', 'Réglages', reglages)].filter(Boolean);

  function barre() {
    const onglet = (k, ic, label) => el('button', { type: 'button', class: `ar-onglet${vue.onglet === k ? ' on' : ''}`, 'aria-label': label, title: label,
      'aria-current': vue.onglet === k ? 'page' : null, onclick: () => { vue.onglet = k; Appli.redessiner(); window.scrollTo(0, 0); } }, icone(ic));
    return el('nav', { class: 'ar-barre-bas', 'aria-label': 'Arès' },
      el('button', { type: 'button', class: 'ar-rond', 'aria-label': 'Scanner un code-barres', title: 'Scanner un code-barres', onclick: () => scannerCode(repasDuMoment(), auj()) }, icone('code')),
      el('div', { class: 'ar-capsule' }, onglet('agenda', 'calendrier', 'Agenda'), onglet('seances', 'halteres', 'Séances'), onglet('repas', 'repas', 'Alimentation')),
      el('button', { type: 'button', class: `ar-rond${vue.onglet === 'corps' ? ' on' : ''}`, 'aria-label': 'Corps', title: 'Corps',
        'aria-current': vue.onglet === 'corps' ? 'page' : null, onclick: () => { vue.onglet = 'corps'; Appli.redessiner(); } }, icone('corps')));
  }

  function dessiner(etat) {
    S = etat.sport;
    if (!S) { Appli.racine.replaceChildren(el('p', { class: 'socle-attente', text: 'Arès n’est pas chargé.' })); return; }
    // Même écran qu'avant : on garde où on en était dans la page
    const memeEcran = Appli.racine.dataset.onglet === `${vue.onglet}-${vue.seances}`;
    const garde = Appli.racine.querySelector('.ar-defile, .ar-frise');
    const defilement = garde ? garde.scrollTop : 0;
    const ecran = { agenda: ecranAgenda, seances: ecranSeances, repas: ecranAlimentation, corps: ecranCorps }[vue.onglet]();
    Appli.racine.replaceChildren(ecran, barre());
    Appli.racine.dataset.onglet = `${vue.onglet}-${vue.seances}`;
    const nouveau = Appli.racine.querySelector('.ar-defile, .ar-frise');
    if (nouveau && memeEcran) { nouveau.dataset.place = '1'; nouveau.scrollTop = defilement; }
  }

  Appli.demarrer({ donnees: (etat) => etat.sport, dessiner });
})();
