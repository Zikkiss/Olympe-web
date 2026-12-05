// Carte d'Hypnos, chargée par Iris (olympe/web/static/app.js) si Hypnos est chargé.
// Voir « Le contrat d'une carte » dans app.js. Tout est dans une fonction : les noms
// ci-dessous ne gênent pas ceux des autres dieux.

'use strict';

(() => {
  const { el, agir: act } = Iris;
  const boutonEnvoi = (texte, classe = 'btn') => el('button', {
    class: classe, type: 'button', text: texte, onclick: () => Iris.choisirFichier('hypnos') });

  // ---- La fenêtre « Mes réglages » : toutes les questions d'un coup -------------------
  const nombre = (form, nom) => {
    const v = form.elements[nom].value.trim();
    return v === '' ? null : Number(v.replace(',', '.'));
  };

  const caseACocher = (nom, texte, coche) => el('label', { class: 'champ-case', for: `champ-${nom}` },
    el('input', { id: `champ-${nom}`, name: nom, type: 'checkbox', checked: !!coche }),
    el('span', { text: texte }));

  /** Une liste déroulante avec son étiquette, dans le style des champs d'Iris. */
  const liste = (nom, etiquette, options, valeur, aide = null) => el('div', { class: 'champ' },
    el('label', { for: `champ-${nom}`, text: etiquette }),
    el('select', { id: `champ-${nom}`, name: nom, class: 'champ-select' },
      ...options.map(([v, t]) => el('option', { value: v, text: t, selected: v === valeur }))),
    aide ? el('span', { class: 'champ-aide', text: aide }) : null);

  function ouvrirReglages(f) {
    const L = f.limites;
    const minutes = (nom, etiquette, valeur, [min, max], aide = null) => Iris.champ(etiquette,
      { name: nom, type: 'number', inputmode: 'numeric', min, max, step: 1, required: true,
        value: valeur ?? '', placeholder: ' ' }, 'min', aide);
    const lieux = f.sites.map((site, i) => el('div', { class: 'fenetre-grille' },
      Iris.champ(site.site, { name: `nom-${i}`, type: 'text', required: true, maxlength: 40,
        value: site.nom || '', placeholder: 'ex. IUT' }, null, 'Le nom que tu lui donnes'),
      Iris.champ('Trajet', { name: `trajet-${i}`, type: 'number', inputmode: 'numeric', required: true,
        min: L.trajet[0], max: L.trajet[1], step: 1, value: site.trajet_min ?? '', placeholder: ' ' },
      'min', 'De chez toi jusqu’à ce lieu')));
    Iris.fenetre({
      titre: 'Mes réglages de sommeil',
      intro: 'Remplis tout une fois : Hypnos s’en sert pour te dire quand te lever et te coucher.',
      texteValider: 'Enregistrer',
      contenu: [
        el('p', { class: 'fenetre-section', text: 'Sommeil' }),
        el('div', { class: 'fenetre-grille' },
          Iris.champ('Durée de sommeil', { name: 'sommeil', type: 'number', inputmode: 'decimal', required: true,
            min: L.sommeil_min[0] / 60, max: L.sommeil_min[1] / 60, step: 0.25, placeholder: ' ',
            value: f.sommeil_min != null ? f.sommeil_min / 60 : '' }, 'h', 'Par exemple 7,5 pour 7 h 30'),
          minutes('endormissement', 'Pour t’endormir', f.endormissement_min, L.endormissement_min)),
        el('p', { class: 'fenetre-section', text: 'Le matin' }),
        el('div', { class: 'fenetre-grille' },
          minutes('preparation', 'Préparation', f.preparation_min, L.preparation_min, 'Douche, petit-déjeuner…'),
          minutes('marge', 'Marge', f.marge_min, L.marge_min, 'Pour arriver un peu en avance'),
          Iris.champ('Lever les jours sans cours', { name: 'lever_libre', type: 'time',
            value: f.lever_libre || '09:30' }, null, 'Week-ends, vacances')),
        lieux.length ? el('p', { class: 'fenetre-section', text: 'Tes lieux de cours' }) : null,
        ...lieux,
        el('p', { class: 'fenetre-section', text: 'Automatique' }),
        caseACocher('auto_reveil', 'Régler mon réveil tout seul chaque jour', f.auto_reveil),
        caseACocher('auto_rappel', 'Régler le rappel du coucher tout seul chaque soir', f.auto_rappel),
        el('p', { class: 'champ-aide', text: 'Sans case cochée, Hypnos te pose la question le soir.' }),
        el('p', { class: 'fenetre-section', text: 'La nuit' }),
        el('div', { class: 'fenetre-grille' },
          Iris.champ('Réveil en douceur', { name: 'douceur_min', type: 'number', inputmode: 'numeric', min: 0, max: 60,
            step: 1, value: f.douceur_min ?? 15, placeholder: ' ' }, 'min', 'La lumière monte avant le réveil (0 : jamais)'),
          (f.pieces || []).length ? liste('douceur_piece', 'Lumière du réveil', f.pieces.map((p) => [p, Iris.majuscule(p)]),
            f.douceur_piece) : null,
          liste('mode_nuit', 'À l’heure du coucher', [['proposer', 'Proposer ma routine du soir'],
            ['lancer', 'Lancer ma routine du soir'], ['non', 'Ne rien faire']], f.mode_nuit || 'proposer'),
          (f.routines || []).length ? liste('mode_nuit_routine', 'Routine du soir',
            f.routines.map((r) => [r, Iris.majuscule(r)]), f.mode_nuit_routine,
            '« Je vais dormir » la lance aussi') : null),
      ],
      valider: async (form) => {
        const sommeil = nombre(form, 'sommeil');
        const reponse = await act('hypnos_formulaire', {
          sommeil_min: sommeil == null ? null : Math.round(sommeil * 60),
          preparation_min: nombre(form, 'preparation'),
          endormissement_min: nombre(form, 'endormissement'),
          marge_min: nombre(form, 'marge'),
          lever_libre: form.elements.lever_libre.value || null,
          auto_reveil: form.elements.auto_reveil.checked,
          auto_rappel: form.elements.auto_rappel.checked,
          douceur_min: nombre(form, 'douceur_min'),
          douceur_piece: form.elements.douceur_piece ? form.elements.douceur_piece.value : null,
          mode_nuit: form.elements.mode_nuit.value,
          mode_nuit_routine: form.elements.mode_nuit_routine ? form.elements.mode_nuit_routine.value : null,
          sites: f.sites.map((site, i) => ({ exemple: site.exemple,
            nom: form.elements[`nom-${i}`].value.trim(), trajet_min: nombre(form, `trajet-${i}`) })),
        });
        // Refusé par Hypnos (« Je n'ai rien enregistré : … ») : la fenêtre reste ouverte
        return !(reponse && String(reponse.reply).startsWith("Je n'ai rien enregistré"));
      },
    });
  }

  const boutonReglages = (f, texte, classe) => f
    ? el('button', { class: classe, type: 'button', text: texte, onclick: () => ouvrirReglages(f) })
    : null;

  /** Un moment de la nuit : « Coucher 22 h 50 ». */
  function moment(classe, titre, heure, detail) {
    return el('div', { class: `sleep-moment ${classe}` },
      el('span', { class: 'sleep-label', text: titre }),
      el('span', { class: 'sleep-time', text: heure }),
      detail ? el('span', { class: 'sleep-detail', text: detail }) : null);
  }

  /** Les cours d'un jour demandé (« mon emploi du temps le 10/12 »). */
  function listeCours(v) {
    if (!v.cours.length) return [el('p', { class: 'section-title', text: Iris.majuscule(v.jour) }),
      el('p', { class: 'empty-note', text: 'Pas de cours ce jour-là.' })];
    return [
      el('p', { class: 'section-title', text: `Cours · ${v.jour}` }),
      el('ol', { class: 'sleep-cours' }, ...v.cours.map((c) => el('li', {},
        el('span', { class: 'sleep-cours-heure', text: `${c.heure} – ${c.fin}` }),
        el('span', { class: 'sleep-cours-titre', text: c.matiere ? `${c.titre} · ${c.matiere}` : c.titre }),
        c.lieu ? el('span', { class: 'sleep-cours-lieu', text: c.lieu }) : null))),
    ];
  }

  /** Coucher, lever, premier cours d'un jour (demain, ou le jour demandé). */
  function grille(z) {
    const cours = z.premier ? `${z.premier.titre}${z.premier.matiere ? ` · ${z.premier.matiere}` : ''}${z.premier.lieu ? ` · ${z.premier.lieu}` : ''}` : 'Pas de cours';
    return [
      el('p', { class: 'section-title', text: `Pour ${z.jour}` }),
      el('div', { class: 'sleep-grid' },
        moment('is-night', 'Coucher', z.coucher, 'la veille au soir'),
        moment('is-morning', 'Lever', z.lever, null),
        moment('is-course', z.premier ? 'Premier cours' : 'Journée', z.premier ? z.premier.heure : 'libre', cours)),
    ];
  }

  /** Ce qui est réglé (réveil, rappel du coucher), ou les boutons pour le régler. */
  function boutonReveil(z, auto) {
    if (!z.futur) return null;                         // jour passé : rien à régler
    const regler = (quoi, texte, classe) => el('button', { class: classe, type: 'button', text: texte,
      onclick: () => act('hypnos_reveil', { jour: z.date, quoi }) });
    const ok = (texte) => el('span', { class: 'sleep-ok', text: `${texte} ✓` });
    if (z.regle && z.rappel) return ok(`Réveil à ${z.lever} et rappel réglés`);
    // Le reste est fait par le mode automatique, le soir venu : on le dit au lieu d'un bouton
    if (!z.regle && !z.rappel && auto && auto.reveil && auto.rappel) return ok('Réglage automatique');
    if (z.regle) return [ok(`Réveil réglé à ${z.lever}`), regler('rappel', 'Ajouter le rappel du coucher', 'btn ghost')];
    if (z.rappel) return [ok('Rappel du coucher réglé'), regler('reveil', `Régler le réveil à ${z.lever}`, 'btn primary')];
    return regler('les deux', `Régler le réveil à ${z.lever}`, 'btn primary');
  }

  /** Les 7 dernières nuits : une barre par nuit (durée), le trait = ton objectif. */
  function blocSommeil(m) {
    if (!m || !m.nuits.some((n) => n.minutes)) return null;
    const max = Math.max(m.objectif_min || 0, ...m.nuits.map((n) => n.minutes || 0), 1) * 1.1;
    const hauteur = (min) => `${Math.round((100 * min) / max)}%`;
    const barres = el('div', { class: 'nuits', role: 'img',
      'aria-label': `Sommeil des 7 dernières nuits${m.bilan ? `, moyenne ${m.bilan.moyenne}` : ''}` },
    m.objectif_min ? el('span', { class: 'nuits-objectif', style: { bottom: `calc(1.3rem + (100% - 1.3rem) * ${(m.objectif_min / max).toFixed(3)})` },
      title: `Objectif : ${Math.floor(m.objectif_min / 60)} h ${String(m.objectif_min % 60).padStart(2, '0')}` }) : null,
    ...m.nuits.map((n) => el('div', { class: 'nuit' },
      el('div', { class: 'nuit-zone' }, n.minutes ? el('span', {
        class: `nuit-barre${n.estime ? ' estimee' : ''}${m.objectif_min && n.minutes < m.objectif_min - 30 ? ' courte' : ''}`,
        style: { height: hauteur(n.minutes) },
        title: `${n.coucher} → ${n.lever} (${Math.floor(n.minutes / 60)} h ${String(n.minutes % 60).padStart(2, '0')})${n.estime ? ', estimé' : ''}`,
      }) : null),
      el('span', { class: 'nuit-jour', text: n.jour }))));
    const b = m.bilan;
    return el('div', { class: 'sommeil-bloc' },
      el('p', { class: 'section-title', text: 'Mes nuits' }), barres,
      b ? el('p', { class: 'sommeil-resume', text: `Moyenne ${b.moyenne} · rythme ${b.regularite}${b.dette ? ` · il manque ${b.dette}` : ''}` }) : null);
  }

  function dessiner(s) {
    return [...dessinerPlan(s), blocSommeil(s.sleep && s.sleep.sommeil),
      el('div', { class: 'generic-actions' },
        el('button', { class: 'btn', type: 'button', text: 'Ouvrir Hypnos', onclick: () => Iris.ouvrirAppli('hypnos') }))].filter(Boolean);
  }

  function dessinerPlan(s) {
    const z = s.sleep;
    if (z && z.vue) {                                  // le jour qu'on vient de demander
      const v = z.vue;
      return [...(v.type === 'cours' ? listeCours(v) : grille(v)),
        el('div', { class: 'generic-actions' }, ...(v.type === 'plan' ? [boutonReveil(v, z.auto)].flat() : []),
          z.pret ? el('button', { class: 'btn ghost', type: 'button', text: 'Revenir à demain',
            onclick: () => act('hypnos_lever', { jour: 'demain' }) }) : null,
          boutonReglages(z.formulaire, 'Mes réglages', 'btn ghost'))];
    }
    if (!z || !z.pret) {
      return [el('p', { class: 'empty-note', text: z && !z.edt
        ? 'Envoie-moi ton emploi du temps (export .ics de ton ENT, ADE, Google Agenda…) : bouton ci-dessous, ou glisse le fichier sur la page.'
        : 'Il me manque quelques réglages : remplis-les d’un coup ci-dessous, ou demande-moi « à quelle heure je dois me lever demain ? » et je te pose les questions.' }),
      el('div', { class: 'generic-actions' }, z && !z.edt
        ? boutonEnvoi('Envoyer mon emploi du temps (.ics)', 'btn primary')
        : boutonReglages(z && z.formulaire, 'Remplir mes réglages', 'btn primary')
          || el('button', { class: 'btn', type: 'button', text: 'Commencer',
            onclick: () => act('hypnos_lever', { jour: 'demain' }) }))];
    }
    return [
      ...grille(z),
      el('div', { class: 'generic-actions' }, ...[boutonReveil(z, z.auto)].flat(),
      boutonReglages(z.formulaire, 'Mes réglages', 'btn ghost'),
      boutonEnvoi('Nouvel emploi du temps', 'btn ghost')),
    ];
  }

  Iris.carte('hypnos', {
    titre: 'Sommeil',
    donnees: (s) => [s.sleep],
    dessiner,
    ordre: 25,
    tuile: (s, f) => {
      const z = s.sleep;
      if (!z || !z.pret || f.god === 'hypnos') return null;
      return Iris.tuile('hypnos', z.regle ? 'réveil réglé' : null,
        el('span', { class: 'tile-line' }, el('span', { text: `Coucher ${z.coucher}` }),
          el('span', { class: 'big-num', text: z.lever })));
    },
  });
})();
