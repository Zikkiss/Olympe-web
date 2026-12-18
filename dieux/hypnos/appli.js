// Hypnos, l'appli : le sommeil, d'après l'emploi du temps.
//
//   Barre du bas : [lune : je vais dormir / je suis levé]  [ Ce soir | Semaine | Nuits ]   (⚙ Réglages en haut)
//   Ce soir  : à quelle heure se coucher et se lever pour demain, le premier cours, le réveil (réglé ou non)
//   Semaine  : les 7 prochains jours (lever, coucher, cours) ; toucher un jour = ses cours, régler son réveil
//   Nuits    : les 7 dernières nuits (durée, objectif), moyenne, régularité, sommeil en retard
//   Réglages : durées, trajets, lever des jours libres, automatique, réveil en douceur ; emploi du temps (.ics)
//
// Tourne seule (--appli hypnos, zip, Olympe-web) ou ouverte depuis Olympe (static/socle.js).
// Données : data/hypnos.json, data/sommeil.json, data/emploi_du_temps.ics.

'use strict';

(() => {
  const { el, svg, agir, page, toast, majuscule } = Appli;

  // ---- Icônes au trait ------------------------------------------------------------------------------
  const ICONES = {
    reglages: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
    lune: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z', soleil: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
    ciel: 'M12 3v2M5.6 5.6L7 7M3 12h2M19 12h2M17 7l1.4-1.4M7 16a5 5 0 1 1 10 0M3 20h18', calendrier: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
    barres: 'M5 20V11M10 20V5M15 20v-7M20 20V8', reveil: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2.5 1.5M4 4l3-2M20 4l-3-2',
    olympe: 'M15.4 6.2L3 27h8.3zM16.6 6.2l3.3 11.4 9 9.4z', fichier: 'M14 3H6v18h12V7zM14 3v4h4M9 13h6M9 17h6', ok: 'M5 12.5l4.5 4.5L19 7.5',
  };
  const icone = (nom) => svg('svg', { viewBox: nom === 'olympe' ? '0 0 32 32' : '0 0 24 24', class: 'ic', 'aria-hidden': 'true' }, svg('path', { d: ICONES[nom] }));
  const boutonIcone = (nom, label, onclick, classe = '') => el('button', { type: 'button', class: `hy-ib ${classe}`, 'aria-label': label, title: label, onclick }, icone(nom));

  // ---- Formats ----------------------------------------------------------------------------------------
  const heure = (t) => t || '—';                                       // Hypnos écrit déjà « 7 h 05 »
  const minutesDe = (t) => { const m = String(t).match(/(\d{1,2})\s*(?:h|:)\s*(\d{0,2})/); return m ? Number(m[1]) * 60 + Number(m[2] || 0) : 0; };
  const duree = (min) => `${Math.floor(min / 60)} h ${String(Math.round(min % 60)).padStart(2, '0')}`;
  const dateDe = (iso) => new Date(`${iso}T12:00:00`);
  /** L'heure du coucher d'un plan, en Date : la veille au soir (ou après minuit, le jour même). */
  function momentCoucher(p) {
    const d = dateDe(p.date); const min = minutesDe(p.coucher);
    if (min >= 12 * 60) d.setDate(d.getDate() - 1);
    d.setHours(Math.floor(min / 60), min % 60, 0, 0);
    return d;
  }
  function momentLever(p) { const d = dateDe(p.date); const min = minutesDe(p.lever); d.setHours(Math.floor(min / 60), min % 60, 0, 0); return d; }
  function dans(moment) {
    const min = Math.round((moment - Date.now()) / 60000);
    if (min < -5) return null;
    if (min <= 0) return 'maintenant';
    return min < 60 ? `dans ${min} min` : `dans ${duree(min)}`;
  }

  // ---- État de l'appli ---------------------------------------------------------------------------------
  const vue = { onglet: 'soir' };
  let Z = null;            // etat.sleep

  function tete(titre, ...droite) {
    return el('header', { class: 'hy-tete' },
      Appli.olympe ? el('a', { class: 'hy-ib', href: './', 'aria-label': 'Retour à Olympe', title: 'Retour à Olympe' }, icone('olympe')) : null,
      boutonIcone('reglages', 'Réglages', reglages), el('h1', { text: titre }), ...droite);
  }

  // ======================================== CE SOIR ========================================
  function ecranSoir() {
    if (!Z.pret) return el('div', { class: 'hy-ecran' }, tete('Hypnos'), el('div', { class: 'hy-defile' }, accueil()));
    const couche = Z.sommeil && Z.sommeil.couche;
    return el('div', { class: 'hy-ecran' },
      tete(couche ? 'Bonne nuit' : 'Ce soir'),
      el('div', { class: 'hy-defile' },
        couche ? heroNuit() : heroSoir(Z),
        carteCours(Z),
        carteReveil(Z),
        el('div', { class: 'hy-auto' },
          interrupteur('Réveil réglé tout seul chaque jour', Z.auto.reveil, (v) => agir('hypnos_auto', { reveil: v })),
          interrupteur('Rappel du coucher chaque soir', Z.auto.rappel, (v) => agir('hypnos_auto', { rappel: v }))),
        el('p', { class: 'hy-note', text: 'D’après ton emploi du temps, ton trajet et ta préparation : tout se change dans les réglages.' })));
  }

  /** Premier lancement : il manque l'emploi du temps, ou des réglages. */
  function accueil() {
    const sansEdt = !Z.edt;
    return [
      el('div', { class: 'hy-accueil' },
        el('div', { class: 'hy-astre', 'aria-hidden': 'true' }, icone('lune')),
        el('h2', { class: 'hy-titre', text: sansEdt ? 'Ton emploi du temps d’abord' : 'Encore quelques réglages' }),
        el('p', { class: 'hy-petit', text: sansEdt
          ? 'Exporte-le en .ics depuis ton ENT, ADE ou Google Agenda : Hypnos en déduit chaque soir l’heure du coucher et du lever.'
          : 'Ta durée de sommeil, ta préparation, tes trajets : une fois, et Hypnos s’occupe du reste.' })),
      sansEdt ? boutonFichier('Choisir mon emploi du temps (.ics)', 'socle-btn plein hy-large')
        : el('button', { type: 'button', class: 'socle-btn plein hy-large', text: 'Remplir mes réglages', onclick: reglagesSommeil }),
    ];
  }

  function boutonFichier(texte, classe) {
    const entree = el('input', { type: 'file', accept: '.ics,text/calendar', hidden: true, onchange: async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const r = await Appli.envoyerFichier(f);
      if (r && r.reply) toast(r.reply);
    } });
    return el('label', { class: classe }, icone('fichier'), el('span', { text: texte }), entree);
  }

  /** Coucher et lever de demain, autour d'un arc de nuit. */
  function heroSoir(p) {
    const coucher = momentCoucher(p); const lever = momentLever(p);
    const nuit = Math.round((lever - coucher) / 60000);
    const quand = dans(coucher);
    return el('section', { class: 'hy-hero', 'aria-label': `Coucher à ${heure(p.coucher)}, lever à ${heure(p.lever)}` },
      arcNuit(coucher, lever),
      el('div', { class: 'hy-hero-centre' },
        el('span', { class: 'hy-petit', text: 'Couche-toi à' }),
        el('strong', { class: 'hy-gros', text: heure(p.coucher) }),
        quand ? el('span', { class: 'hy-or', text: quand }) : null),
      el('div', { class: 'hy-hero-bas' },
        el('div', {}, el('span', { class: 'hy-petit', text: 'Lever' }), el('strong', { text: heure(p.lever) })),
        el('div', {}, el('span', { class: 'hy-petit', text: 'Nuit' }), el('strong', { text: duree(nuit) })),
        el('div', {}, el('span', { class: 'hy-petit', text: 'Pour' }), el('strong', { text: majuscule(p.jour) }))));
  }

  /** Couché : depuis quand, et le lever prévu. */
  function heroNuit() {
    const n = Z.sommeil.nuits[Z.sommeil.nuits.length - 1] || {};
    return el('section', { class: 'hy-hero nuit' },
      el('div', { class: 'hy-astre grand', 'aria-hidden': 'true' }, icone('lune')),
      el('div', { class: 'hy-hero-centre' },
        el('span', { class: 'hy-petit', text: 'Lever prévu à' }),
        el('strong', { class: 'hy-gros', text: heure(Z.lever) }),
        el('span', { class: 'hy-or', text: n.coucher ? `couché à ${heure(n.coucher)}` : 'bonne nuit' })));
  }

  /** L'arc de la nuit : du coucher (à gauche) au lever (à droite) ; le point = maintenant. */
  function arcNuit(coucher, lever) {
    const L = 300; const H = 150; const r = 128; const cx = L / 2; const cy = H - 6;
    const debut = coucher.getTime() - 6 * 3600000;             // l'arc couvre 6 h avant le coucher, jusqu'au lever
    const p = Math.min(1, Math.max(0, (Date.now() - debut) / (lever - debut)));
    const pc = (coucher - debut) / (lever - debut);
    const point = (t) => { const a = Math.PI * (1 - t); return [cx + r * Math.cos(a), cy - r * Math.sin(a)]; };
    const [xc, yc] = point(pc); const [xn, yn] = point(p);
    const [x0, y0] = point(0); const [x1, y1] = point(1);
    return svg('svg', { class: 'hy-arc', viewBox: `0 0 ${L} ${H}`, 'aria-hidden': 'true' },
      svg('path', { class: 'piste', d: `M${x0} ${y0} A${r} ${r} 0 0 1 ${x1} ${y1}` }),
      svg('path', { class: 'sommeil', d: `M${xc.toFixed(1)} ${yc.toFixed(1)} A${r} ${r} 0 0 1 ${x1} ${y1}` }),
      ...[[0.12, 0.3], [0.33, 0.12], [0.62, 0.2], [0.85, 0.08]].map(([t, h]) => {
        const [x, y] = point(t); return svg('circle', { class: 'etoile', cx: x.toFixed(1), cy: (y - 18 - 40 * h).toFixed(1), r: 1.6 });
      }),
      svg('circle', { class: 'maintenant', cx: xn.toFixed(1), cy: yn.toFixed(1), r: 7 }));
  }

  function carteCours(p) {
    const c = p.premier;
    return el('div', { class: 'hy-carte' },
      el('span', { class: 'hy-pastille', 'aria-hidden': 'true' }, icone('calendrier')),
      el('div', { class: 'hy-texte' },
        el('span', { class: 'hy-nom', text: c ? `${heure(c.heure)} · ${c.matiere || c.titre}` : (p.motif ? majuscule(p.motif) : 'Pas de cours') }),
        el('span', { class: 'hy-petit', text: c ? [c.matiere ? c.titre : null, c.lieu].filter(Boolean).join(' · ') || 'Premier cours' : 'Journée libre : lever plus tard' })));
  }

  function carteReveil(p) {
    if (!p.futur) return null;
    const regler = (quoi, texte, plein) => el('button', { type: 'button', class: `socle-btn${plein ? ' plein' : ''}`, text: texte,
      onclick: () => agir('hypnos_reveil', { jour: p.date, quoi }).then((r) => r && toast(r.reponse)) });
    let etat; let boutons = [];
    if (p.regle && p.rappel) etat = `Réveil à ${heure(p.lever)} et rappel du coucher réglés`;
    else if (!p.regle && !p.rappel && Z.auto.reveil && Z.auto.rappel) etat = 'Réglés tout seuls, le soir venu';
    else if (p.regle) { etat = `Réveil réglé à ${heure(p.lever)}`; boutons = [regler('rappel', 'Ajouter le rappel', false)]; }
    else if (p.rappel) { etat = 'Rappel du coucher réglé'; boutons = [regler('reveil', `Réveil à ${heure(p.lever)}`, true)]; }
    else { etat = 'Pas encore de réveil'; boutons = [regler('les deux', `Régler le réveil à ${heure(p.lever)}`, true)]; }
    const fait = p.regle || p.rappel || (Z.auto.reveil && Z.auto.rappel);
    return el('div', { class: `hy-carte${fait ? ' fait' : ''}` },
      el('span', { class: 'hy-pastille', 'aria-hidden': 'true' }, icone(fait ? 'ok' : 'reveil')),
      el('div', { class: 'hy-texte' }, el('span', { class: 'hy-nom', text: etat }),
        boutons.length ? el('div', { class: 'hy-actions' }, ...boutons) : null));
  }

  function interrupteur(texte, valeur, changer) {
    return el('label', { class: 'hy-interrupteur' }, el('span', { text: texte }),
      el('input', { type: 'checkbox', role: 'switch', checked: !!valeur, onchange: (e) => changer(e.target.checked).then((r) => r && toast(r.reponse)) }));
  }

  // ======================================== SEMAINE ========================================
  function ecranSemaine() {
    const jours = Z.semaine || [];
    return el('div', { class: 'hy-ecran' },
      tete('Semaine'),
      el('div', { class: 'hy-defile' },
        jours.length ? el('div', { class: 'hy-jours' }, ...jours.map((j) => (j.manque ? el('button', { type: 'button', class: 'hy-jour libre', onclick: reglagesSommeil },
          el('span', { class: 'hy-date' }, el('span', { class: 'hy-petit', text: dateDe(j.date).toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '') }),
            el('strong', { text: String(dateDe(j.date).getDate()) })),
          el('span', { class: 'hy-texte' }, el('span', { class: 'hy-nom', text: 'Un réglage manque' }),
            el('span', { class: 'hy-petit', text: 'Lieu de cours ou lever des jours libres : touche pour compléter' }))) : el('button', { type: 'button', class: `hy-jour${j.premier ? '' : ' libre'}`, onclick: () => pageJour(j) },
          el('span', { class: 'hy-date' }, el('span', { class: 'hy-petit', text: dateDe(j.date).toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '') }),
            el('strong', { text: String(dateDe(j.date).getDate()) })),
          el('span', { class: 'hy-texte' },
            el('span', { class: 'hy-nom', text: j.premier ? `${j.cours.length} cours · dès ${heure(j.premier.heure)}` : majuscule(j.motif || 'pas de cours') }),
            el('span', { class: 'hy-petit', text: j.premier ? (j.premier.matiere || j.premier.titre) : 'lever libre' })),
          el('span', { class: 'hy-heures' },
            el('span', { class: 'hy-lever' }, icone('soleil'), heure(j.lever)),
            el('span', { class: 'hy-petit' }, icone('lune'), heure(j.coucher))),
          j.regle ? el('span', { class: 'hy-regle', 'aria-label': 'Réveil réglé', title: 'Réveil réglé' }, icone('reveil')) : null))))
          : el('p', { class: 'hy-vide', text: 'Pas de semaine à montrer : il manque l’emploi du temps ou des réglages.' }),
        el('p', { class: 'hy-note', text: 'Le coucher s’entend la veille au soir. Touche un jour pour ses cours et son réveil.' })));
  }

  function pageJour(j) {
    page({ titre: majuscule(j.jour), contenu: () => {
      const a = (Z.semaine || []).find((x) => x.date === j.date) || j;
      return [
        el('div', { class: 'hy-duo' },
          el('div', {}, el('span', { class: 'hy-petit', text: 'Coucher (la veille)' }), el('strong', { text: heure(a.coucher) })),
          el('div', {}, el('span', { class: 'hy-petit', text: 'Lever' }), el('strong', { text: heure(a.lever) }))),
        a.cours.length ? el('ol', { class: 'hy-cours' }, ...a.cours.map((c) => el('li', {},
          el('span', { class: 'hy-cours-heure', text: `${heure(c.heure)} – ${heure(c.fin)}` }),
          el('span', { class: 'hy-nom', text: c.matiere ? `${c.matiere}` : c.titre }),
          el('span', { class: 'hy-petit', text: [c.matiere ? c.titre : null, c.lieu].filter(Boolean).join(' · ') }))))
          : el('p', { class: 'hy-vide', text: majuscule(a.motif || 'pas de cours ce jour-là') }),
        carteReveil(a),
      ];
    } });
  }

  // ======================================== NUITS ========================================
  function ecranNuits() {
    const m = Z.sommeil;
    const nuits = (m && m.nuits) || [];
    const avecDuree = nuits.filter((n) => n.minutes);
    return el('div', { class: 'hy-ecran' },
      tete('Mes nuits'),
      el('div', { class: 'hy-defile' },
        avecDuree.length ? graphique(m) : el('p', { class: 'hy-vide', text: 'Pas encore de nuit notée. Dis « je vais dormir » le soir et « je suis levé » le matin, ou touche la lune en bas.' }),
        m && m.bilan ? el('div', { class: 'hy-bilan' },
          el('div', {}, el('span', { class: 'hy-petit', text: 'Moyenne' }), el('strong', { text: m.bilan.moyenne })),
          el('div', {}, el('span', { class: 'hy-petit', text: 'Rythme' }), el('strong', { text: majuscule(m.bilan.regularite) })),
          el('div', {}, el('span', { class: 'hy-petit', text: 'En retard' }), el('strong', { text: m.bilan.dette || 'rien' }))) : null,
        avecDuree.length ? el('div', { class: 'hy-liste' }, ...[...nuits].reverse().filter((n) => n.minutes).map((n) => el('div', { class: 'hy-ligne' },
          el('span', { class: 'hy-nom', text: majuscule(n.jour) }),
          el('span', { class: 'hy-petit', text: `${heure(n.coucher)} → ${heure(n.lever)}${n.estime ? ' · estimé' : ''}` }),
          el('strong', { class: m.objectif_min && n.minutes < m.objectif_min - 30 ? 'court' : '', text: duree(n.minutes) })))) : null,
        el('p', { class: 'hy-note', text: 'Un oubli ? Hypnos estime le coucher ou le lever d’après ta dernière activité avec Olympe.' })));
  }

  function graphique(m) {
    const max = Math.max(m.objectif_min || 0, ...m.nuits.map((n) => n.minutes || 0), 1) * 1.12;
    const objectif = m.objectif_min ? el('span', { class: 'hy-objectif', style: { bottom: `${((100 * m.objectif_min) / max).toFixed(1)}%` } },
      el('span', { text: duree(m.objectif_min) })) : null;
    return el('div', { class: 'hy-graphe', role: 'img', 'aria-label': `Sommeil des 7 dernières nuits${m.bilan ? `, moyenne ${m.bilan.moyenne}` : ''}` },
      el('div', { class: 'hy-zone' }, objectif, ...m.nuits.map((n) => el('div', { class: 'hy-col' },
        n.minutes ? el('span', { class: `hy-barre${n.estime ? ' estimee' : ''}${m.objectif_min && n.minutes < m.objectif_min - 30 ? ' courte' : ''}`,
          style: { height: `${((100 * n.minutes) / max).toFixed(1)}%` }, title: `${n.coucher} → ${n.lever}` }) : null))),
      el('div', { class: 'hy-axe' }, ...m.nuits.map((n) => el('span', { text: n.jour }))));
  }

  // ======================================== Réglages ========================================
  function reglages() {
    page({ titre: 'Réglages', contenu: () => [
      Appli.olympe ? el('a', { class: 'socle-btn hy-large', href: './' }, icone('olympe'), 'Retour à Olympe') : null,
      el('h2', { class: 'hy-h2', text: 'Sommeil' }),
      el('button', { type: 'button', class: 'socle-btn hy-large', onclick: reglagesSommeil, disabled: !Z.formulaire }, icone('lune'), 'Durées, trajets, réveil'),
      Z.formulaire ? null : el('p', { class: 'hy-petit', text: 'Envoie d’abord ton emploi du temps.' }),
      el('h2', { class: 'hy-h2', text: 'Emploi du temps' }),
      el('p', { class: 'hy-petit', text: Z.edt === false ? 'Aucun pour l’instant.' : 'Un nouveau fichier remplace l’ancien.' }),
      boutonFichier(Z.edt === false ? 'Choisir mon emploi du temps (.ics)' : 'Nouvel emploi du temps (.ics)', 'socle-btn hy-large'),
      ...Appli.appareils('hy-h2'),
      el('h2', { class: 'hy-h2', text: 'Apparence' }),
      el('div', { class: 'hy-segments' }, ...[['auto', 'Automatique'], ['clair', 'Clair'], ['sombre', 'Sombre']].map(([k, t]) => el('button', {
        type: 'button', role: 'radio', 'aria-checked': String(Appli.theme.lire() === k), class: Appli.theme.lire() === k ? 'on' : '', text: t,
        onclick: () => { Appli.theme.changer(k); Appli.redessiner(); } }))),
      el('p', { class: 'hy-petit centre', text: 'Hypnos · le sommeil · une subordonnée d’Olympe' }),
    ] });
  }

  /** Toutes les questions d'un coup (même formulaire que la carte d'Olympe : hypnos_formulaire). */
  function reglagesSommeil() {
    const f = Z.formulaire;
    if (!f) return;
    const L = f.limites;
    const champ = (nom, etiquette, attrs, unite = null, aide = null) => el('label', { class: 'hy-champ' }, el('span', { text: etiquette }),
      el('span', { class: 'hy-champ-ligne' }, el('input', { name: nom, ...attrs }), unite ? el('span', { class: 'hy-petit', text: unite }) : null),
      aide ? el('span', { class: 'hy-aide', text: aide }) : null);
    const minutes = (nom, etiquette, valeur, [min, max], aide) => champ(nom, etiquette, { type: 'number', inputmode: 'numeric', min, max, step: 1, value: valeur ?? '' }, 'min', aide);
    const choix = (nom, etiquette, options, valeur) => el('label', { class: 'hy-champ' }, el('span', { text: etiquette }),
      el('select', { name: nom }, ...options.map(([v, t]) => el('option', { value: v, text: t, selected: v === valeur }))));
    const caseAC = (nom, texte, coche) => el('label', { class: 'hy-interrupteur' }, el('span', { text: texte }), el('input', { type: 'checkbox', role: 'switch', name: nom, checked: !!coche }));
    const nombre = (c, nom) => { const n = c.querySelector(`[name="${nom}"]`); const v = n ? n.value.trim() : ''; return v === '' ? null : Number(v.replace(',', '.')); };
    page({ titre: 'Mon sommeil', action: { texte: 'Enregistrer', faire: async (c) => {
      const q = (nom) => c.querySelector(`[name="${nom}"]`);
      const sommeil = nombre(c, 'sommeil');
      const r = await agir('hypnos_formulaire', {
        sommeil_min: sommeil == null ? null : Math.round(sommeil * 60),
        preparation_min: nombre(c, 'preparation'), endormissement_min: nombre(c, 'endormissement'), marge_min: nombre(c, 'marge'),
        lever_libre: q('lever_libre').value || null, auto_reveil: q('auto_reveil').checked, auto_rappel: q('auto_rappel').checked,
        douceur_min: nombre(c, 'douceur_min'), douceur_piece: q('douceur_piece') ? q('douceur_piece').value : null,
        mode_nuit: q('mode_nuit').value, mode_nuit_routine: q('mode_nuit_routine') ? q('mode_nuit_routine').value : null,
        sites: f.sites.map((s, i) => ({ exemple: s.exemple, nom: q(`nom-${i}`).value.trim(), trajet_min: nombre(c, `trajet-${i}`) })),
      });
      if (!r) return false;
      toast(r.reponse);
      return !String(r.reponse).startsWith('Je n\'ai rien enregistré');
    } }, contenu: [
      el('h2', { class: 'hy-h2', text: 'Sommeil' }),
      el('div', { class: 'hy-grille' },
        champ('sommeil', 'Durée de sommeil', { type: 'number', inputmode: 'decimal', min: L.sommeil_min[0] / 60, max: L.sommeil_min[1] / 60, step: 0.25,
          value: f.sommeil_min != null ? f.sommeil_min / 60 : '' }, 'h', '7,5 pour 7 h 30'),
        minutes('endormissement', 'Pour t’endormir', f.endormissement_min, L.endormissement_min)),
      el('h2', { class: 'hy-h2', text: 'Le matin' }),
      el('div', { class: 'hy-grille' },
        minutes('preparation', 'Préparation', f.preparation_min, L.preparation_min, 'Douche, petit-déjeuner…'),
        minutes('marge', 'Marge', f.marge_min, L.marge_min, 'Pour arriver en avance'),
        champ('lever_libre', 'Lever sans cours', { type: 'time', value: f.lever_libre || '09:30' }, null, 'Week-ends, vacances')),
      f.sites.length ? el('h2', { class: 'hy-h2', text: 'Tes lieux de cours' }) : null,
      ...f.sites.map((s, i) => el('div', { class: 'hy-grille' },
        champ(`nom-${i}`, s.site, { type: 'text', maxlength: 40, value: s.nom || '', placeholder: 'ex. IUT' }, null, 'Le nom que tu lui donnes'),
        champ(`trajet-${i}`, 'Trajet', { type: 'number', inputmode: 'numeric', min: L.trajet[0], max: L.trajet[1], step: 1, value: s.trajet_min ?? '' }, 'min'))),
      el('h2', { class: 'hy-h2', text: 'Automatique' }),
      caseAC('auto_reveil', 'Régler mon réveil tout seul', f.auto_reveil),
      caseAC('auto_rappel', 'Régler le rappel du coucher tout seul', f.auto_rappel),
      el('h2', { class: 'hy-h2', text: 'La nuit' }),
      el('div', { class: 'hy-grille' },
        minutes('douceur_min', 'Réveil en douceur', f.douceur_min ?? 15, [0, 60], 'La lumière monte avant (0 : jamais)'),
        (f.pieces || []).length ? choix('douceur_piece', 'Lumière du réveil', f.pieces.map((p) => [p, majuscule(p)]), f.douceur_piece) : null),
      choix('mode_nuit', 'À l’heure du coucher', [['proposer', 'Proposer ma routine du soir'], ['lancer', 'Lancer ma routine du soir'], ['non', 'Ne rien faire']], f.mode_nuit || 'proposer'),
      (f.routines || []).length ? choix('mode_nuit_routine', 'Routine du soir', f.routines.map((r) => [r, majuscule(r)]), f.mode_nuit_routine) : null,
    ] });
  }

  // ======================================== Barre du bas et racine ========================================
  function barre() {
    const couche = Z.sommeil && Z.sommeil.couche;
    const onglet = (k, ic, label) => el('button', { type: 'button', class: `hy-onglet${vue.onglet === k ? ' on' : ''}`, 'aria-label': label, title: label,
      'aria-current': vue.onglet === k ? 'page' : null, onclick: () => { vue.onglet = k; Appli.redessiner(); } }, icone(ic));
    return el('nav', { class: 'hy-barre-bas', 'aria-label': 'Hypnos' },
      el('button', { type: 'button', class: 'hy-rond plein', 'aria-label': couche ? 'Je suis levé' : 'Je vais dormir', title: couche ? 'Je suis levé' : 'Je vais dormir',
        onclick: () => agir(couche ? 'hypnos_debout' : 'hypnos_dodo').then((r) => r && toast(r.reponse)) }, icone(couche ? 'soleil' : 'lune')),
      el('div', { class: 'hy-capsule' }, onglet('soir', 'ciel', 'Ce soir'), onglet('semaine', 'calendrier', 'Semaine'), onglet('nuits', 'barres', 'Mes nuits')));
  }

  function dessiner(etat) {
    Z = etat.sleep;
    if (!Z) { Appli.racine.replaceChildren(el('p', { class: 'socle-attente', text: 'Hypnos n’est pas chargé.' })); return; }
    const memeEcran = Appli.racine.dataset.onglet === vue.onglet;
    const garde = Appli.racine.querySelector('.hy-defile');
    const defilement = garde ? garde.scrollTop : 0;
    const ecran = { soir: ecranSoir, semaine: ecranSemaine, nuits: ecranNuits }[vue.onglet]();
    Appli.racine.replaceChildren(ecran, barre());
    Appli.racine.dataset.onglet = vue.onglet;
    const nouveau = Appli.racine.querySelector('.hy-defile');
    if (nouveau && memeEcran) nouveau.scrollTop = defilement;
  }

  // L'heure passe : le compte à rebours et le point de l'arc avancent (sans attendre un changement de données)
  setInterval(() => { if (Z && vue.onglet === 'soir' && !document.querySelector('.socle-page')) Appli.redessiner(); }, 60000);
  Appli.demarrer({ donnees: (etat) => etat.sleep, dessiner });
})();
