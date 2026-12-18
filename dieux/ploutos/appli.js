// Ploutos, l'appli : le budget, à la drachme Π.
//
//   Barre du bas : [+ opération]  [ Le mois | Opérations | Chaque mois ]  [Budgets]   (⚙ Réglages en haut)
//   Le mois      : ce qui reste (jauge), par jour, catégories, dernières opérations ; mois précédents
//   Opérations   : tout le mois par jour, filtres (dépenses, revenus, une catégorie), recherche ; toucher = modifier
//   Chaque mois  : abonnements, loyer, salaire… et ce qui reste une fois tout payé
//   Budgets      : budget du mois et par catégorie (alerte à 80 %, 100 %), synchronisation avec Olympe (appli seule)
//
// Tourne seule (APK, zip, --appli ploutos) ou ouverte depuis Olympe (static/socle.js). Données : data/budget.json.

'use strict';

(() => {
  const { el, svg, agir, page, feuille, confirmer, toast, majuscule } = Appli;

  // ---- Icônes au trait ------------------------------------------------------------------------------
  const ICONES = {
    reglages: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
    plus: 'M12 5v14M5 12h14', gauche: 'M15 5l-7 7 7 7', droite: 'M9 5l7 7-7 7', jauge: 'M4 15a8 8 0 1 1 16 0M12 15l4-5',
    liste: 'M8 6h12M8 12h12M8 18h12M4 6h.5M4 12h.5M4 18h.5', repete: 'M4 12a8 8 0 0 1 13.7-5.7L20 8M20 4v4h-4M20 12a8 8 0 0 1-13.7 5.7L4 16M4 20v-4h4',
    cible: 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', loupe: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
    synchro: 'M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4', poubelle: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
    olympe: 'M15.4 6.2L3 27h8.3zM16.6 6.2l3.3 11.4 9 9.4z', croix: 'M6 6l12 12M18 6L6 18',
  };
  const icone = (nom) => svg('svg', { viewBox: nom === 'olympe' ? '0 0 32 32' : '0 0 24 24', class: 'ic', 'aria-hidden': 'true' }, svg('path', { d: ICONES[nom] }));
  const boutonIcone = (nom, label, onclick, classe = '') => el('button', { type: 'button', class: `pl-ib ${classe}`, 'aria-label': label, title: label, onclick }, icone(nom));

  // ---- Formats ----------------------------------------------------------------------------------------
  const euros = (v) => (Math.abs(v - Math.round(v)) < 0.005
    ? `${Math.round(v).toLocaleString('fr-FR')} €`
    : `${v.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`);
  const date = (s) => new Date(`${s.slice(0, 10)}T12:00:00`);
  const nomMois = (m) => majuscule(date(`${m}-15`).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }));
  const moisVoisin = (m, n) => { const d = date(`${m}-15`); d.setMonth(d.getMonth() + n); return d.toISOString().slice(0, 7); };
  const nomJour = (s, auj) => {
    const d = date(s); const t = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric' });
    return s === auj ? `Aujourd’hui · ${t}` : majuscule(t.replace(/ 1$/, ' 1er'));
  };
  function ilYa(secondes) {
    const m = Math.max(0, Math.round((Date.now() / 1000 - secondes) / 60));
    return m < 1 ? 'à l’instant' : m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${Math.round(m / 60)} h` : `il y a ${Math.round(m / 1440)} j`;
  }
  const normaliser = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^\w\s%]/g, ' ').replace(/\s+/g, ' ').trim();
  const nombre = (v) => { const n = Number(String(v).replace(/\s/g, '').replace(',', '.')); return v === '' || v == null || Number.isNaN(n) ? null : n; };

  // ---- État de l'appli ---------------------------------------------------------------------------------
  const vue = { onglet: 'mois', mois: null, filtre: 'tout', recherche: null };
  let B = null;            // etat.budget

  function duMois(m) {
    const ops = B.historique.filter((o) => o.date.startsWith(m));
    const depense = ops.filter((o) => !o.revenu).reduce((n, o) => n + o.montant, 0);
    const revenus = ops.filter((o) => o.revenu).reduce((n, o) => n + o.montant, 0);
    const parCat = {};
    for (const o of ops) if (!o.revenu) parCat[o.categorie || 'autres'] = (parCat[o.categorie || 'autres'] || 0) + o.montant;
    return { ops, depense: Math.round(depense * 100) / 100, revenus: Math.round(revenus * 100) / 100, parCat };
  }

  // ---- Petits composants ---------------------------------------------------------------------------------
  function pastille(o) {
    return el('span', { class: `pl-pastille${o.revenu ? ' revenu' : ''}`, 'aria-hidden': 'true', text: String(Number(o.date.slice(8, 10))) });
  }
  function ligneOperation(o) {
    const nom = o.libelle || (o.revenu ? 'Revenu' : majuscule(o.categorie || 'dépense'));
    return el('button', { type: 'button', class: `pl-op${o.revenu ? ' revenu' : ''}`, onclick: () => editeurOperation(o) },
      pastille(o),
      el('span', { class: 'pl-op-texte' }, el('span', { class: 'pl-op-nom', text: nom }),
        el('span', { class: 'pl-petit', text: o.revenu ? 'Revenu' : majuscule(o.categorie || 'autres') + (o.recurrent != null || o.rec_uid ? ' · chaque mois' : '') })),
      el('span', { class: 'pl-op-montant', text: `${o.revenu ? '+' : '−'}${euros(o.montant)}` }));
  }
  function tete(titre, ...droite) {
    return el('header', { class: 'pl-tete' },
      Appli.olympe ? el('a', { class: 'pl-ib', href: './', 'aria-label': 'Retour à Olympe', title: 'Retour à Olympe' }, icone('olympe')) : null,
      boutonIcone('reglages', 'Réglages', reglages), el('h1', { text: titre }), ...droite);
  }
  function jauge(depense, budget, bas) {
    const taille = 206; const ep = 16; const r = (taille - 2 * 14 - ep) / 2; const tour = 2 * Math.PI * r; const c = taille / 2;
    const p = budget ? Math.min(1, depense / budget) : 0;
    const depasse = budget && depense > budget;
    const reste = budget ? budget - depense : null;
    return el('div', { class: `pl-jauge${depasse ? ' depasse' : ''}` },
      svg('svg', { viewBox: `0 0 ${taille} ${taille}`, 'aria-hidden': 'true' },
        svg('circle', { cx: c, cy: c, r: r + ep / 2 + 7, class: 'pointilles' }),
        svg('circle', { cx: c, cy: c, r, class: 'piste', 'stroke-width': ep }),
        budget ? svg('circle', { cx: c, cy: c, r, class: 'arc', 'stroke-width': ep, 'stroke-dasharray': `${(p * tour).toFixed(1)} ${tour.toFixed(1)}`,
          transform: `rotate(-90 ${c} ${c})` }) : null),
      el('div', { class: 'pl-jauge-centre' },
        el('span', { class: 'pl-petit', text: budget ? (depasse ? 'Dépassé de' : 'Il reste') : 'Dépensé' }),
        (() => { const t = euros(Math.abs(reste ?? depense)); return el('strong', { class: `pl-gros${t.length > 9 ? ' tres-long' : t.length > 6 ? ' long' : ''}`, text: t }); })(),
        bas));
  }

  // ======================================== LE MOIS ========================================
  function ecranMois() {
    const m = vue.mois || B.mois;
    const courant = m === B.mois;
    const { ops, depense, revenus, parCat } = duMois(m);
    const budget = B.budgets.total || null;
    const parJour = courant && budget && budget > depense ? (budget - depense) / B.jours_restants : null;
    const bas = budget ? (parJour ? el('span', { class: 'pl-or', text: `≈ ${euros(parJour)} / jour` }) : null)
      : el('button', { type: 'button', class: 'pl-lien', text: 'Fixer un budget', onclick: () => feuilleBudget(null) });
    const cats = Object.entries(parCat).sort((a, b) => b[1] - a[1]);
    return el('div', { class: 'pl-ecran' },
      tete(nomMois(m), boutonIcone('gauche', 'Mois précédent', () => { vue.mois = moisVoisin(m, -1); Appli.redessiner(); }),
        boutonIcone('droite', 'Mois suivant', () => { vue.mois = moisVoisin(m, 1); Appli.redessiner(); }, courant ? 'cache' : '')),
      el('div', { class: 'pl-defile' },
        ligneSynchro(),
        jauge(depense, budget, bas),
        el('p', { class: 'pl-sous', text: [budget ? `${euros(depense)} dépensés sur ${euros(budget)}` : `${euros(depense)} dépensés`,
          courant ? `${B.jours_restants} jour${B.jours_restants > 1 ? 's' : ''} restant${B.jours_restants > 1 ? 's' : ''}` : null,
          revenus ? `reçu ${euros(revenus)}` : null].filter(Boolean).join(' · ') }),
        cats.length ? el('div', { class: 'pl-puces' }, ...cats.map(([c, v]) => {
          const bud = B.budgets[c]; const pct = bud ? Math.round((100 * v) / bud) : null;
          return el('button', { type: 'button', class: `pl-puce${pct >= 100 ? ' depasse' : ''}`, onclick: () => { vue.onglet = 'ops'; vue.mois = m; vue.filtre = c; Appli.redessiner(); } },
            el('span', { class: 'pl-petit', text: majuscule(c) }), el('strong', { text: euros(v) }), pct != null ? el('span', { class: 'pl-pct', text: `${pct} %` }) : null);
        })) : el('p', { class: 'pl-vide', text: courant ? 'Aucune dépense ce mois-ci. Touche + pour en noter une.' : 'Aucune dépense ce mois-là.' }),
        ops.length ? el('h2', { class: 'pl-h2', text: 'Récemment' }) : null,
        ops.length ? el('div', { class: 'pl-ops' }, ...ops.slice(0, 6).map(ligneOperation)) : null,
        ops.length > 6 ? el('button', { type: 'button', class: 'pl-lien centre', text: `Voir les ${ops.length} opérations`, onclick: () => { vue.onglet = 'ops'; vue.mois = m; Appli.redessiner(); } }) : null));
  }

  function ligneSynchro() {
    const sy = B.synchro;
    if (!sy) return null;
    const texte = !sy.reglee ? 'Pas relié à Olympe' : sy.erreur ? `Hors ligne : ${sy.erreur}`
      : sy.derniere ? `Synchronisé avec Olympe ${ilYa(sy.derniere)}` : 'Relié à Olympe';
    return el('p', { class: `pl-synchro${sy.reglee ? (sy.erreur ? ' hors-ligne' : ' ok') : ''}` }, el('span', { class: 'pl-point', 'aria-hidden': 'true' }), texte,
      el('button', { type: 'button', class: 'pl-lien', text: sy.reglee ? 'Synchroniser' : 'Relier', onclick: () => (sy.reglee ? agir('ploutos_synchro').then((r) => r && toast(r.reponse)) : reglerSynchro()) }));
  }

  // ======================================== OPÉRATIONS ========================================
  function ecranOperations() {
    const m = vue.mois || B.mois;
    let { ops } = duMois(m);
    const cats = [...new Set(ops.filter((o) => !o.revenu).map((o) => o.categorie || 'autres'))];
    if (vue.filtre === 'depenses') ops = ops.filter((o) => !o.revenu);
    else if (vue.filtre === 'revenus') ops = ops.filter((o) => o.revenu);
    else if (vue.filtre !== 'tout') ops = ops.filter((o) => !o.revenu && (o.categorie || 'autres') === vue.filtre);
    if (vue.recherche) { const q = normaliser(vue.recherche); ops = ops.filter((o) => normaliser(`${o.libelle} ${o.categorie || ''}`).includes(q)); }
    const jours = [];
    for (const o of ops) { const j = jours[jours.length - 1]; if (j && j.date === o.date) j.ops.push(o); else jours.push({ date: o.date, ops: [o] }); }
    const filtre = (k, t) => el('button', { type: 'button', class: `pl-filtre${vue.filtre === k ? ' on' : ''}`, 'aria-pressed': String(vue.filtre === k), text: t,
      onclick: () => { vue.filtre = k; Appli.redessiner(); } });
    const recherche = vue.recherche !== null ? el('div', { class: 'pl-recherche' }, icone('loupe'),
      el('input', { type: 'search', value: vue.recherche, placeholder: 'Chercher (Lidl, loyer…)', 'aria-label': 'Chercher une opération',
        oninput: (e) => { vue.recherche = e.target.value; const pos = e.target.selectionStart; Appli.redessiner(); const n = Appli.racine.querySelector('.pl-recherche input'); n.focus(); n.setSelectionRange(pos, pos); } }),
      boutonIcone('croix', 'Fermer la recherche', () => { vue.recherche = null; Appli.redessiner(); })) : null;
    return el('div', { class: 'pl-ecran' },
      tete(m === B.mois ? 'Opérations' : nomMois(m), boutonIcone('loupe', 'Chercher', () => { vue.recherche = vue.recherche === null ? '' : null; Appli.redessiner(); })),
      el('div', { class: 'pl-defile' },
        recherche,
        el('div', { class: 'pl-filtres' }, filtre('tout', 'Tout'), filtre('depenses', 'Dépenses'), filtre('revenus', 'Revenus'), ...cats.map((c) => filtre(c, majuscule(c)))),
        ...jours.flatMap((j) => {
          const total = j.ops.reduce((n, o) => n + (o.revenu ? o.montant : -o.montant), 0);
          return [el('div', { class: 'pl-jour' }, el('h2', { class: 'pl-h2', text: nomJour(j.date, B.aujourdhui) }),
            el('span', { class: 'pl-petit', text: `${total >= 0 ? '+' : '−'}${euros(Math.abs(total))}` })),
          el('div', { class: 'pl-ops' }, ...j.ops.map(ligneOperation))];
        }),
        jours.length ? el('p', { class: 'pl-note', text: 'Touche une opération pour changer son nom, sa catégorie, sa date ou son montant.' })
          : el('p', { class: 'pl-vide', text: 'Aucune opération.' })));
  }

  // ======================================== CHAQUE MOIS ========================================
  function ecranMensuel() {
    const recs = [...B.abonnements].sort((a, b) => (b.revenu - a.revenu) || (a.jour - b.jour));
    const revenus = recs.filter((r) => r.revenu).reduce((n, r) => n + r.montant, 0);
    const fixes = recs.filter((r) => !r.revenu).reduce((n, r) => n + r.montant, 0);
    return el('div', { class: 'pl-ecran' },
      tete('Chaque mois', boutonIcone('plus', 'Ajouter une opération mensuelle', editeurMensuel, 'plein')),
      el('div', { class: 'pl-defile' },
        el('div', { class: 'pl-bilan' },
          el('div', {}, el('span', { class: 'pl-petit', text: 'Revenus' }), el('strong', { class: 'pl-revenu', text: `+${euros(revenus)}` })),
          el('div', {}, el('span', { class: 'pl-petit', text: 'Dépenses fixes' }), el('strong', { text: `−${euros(fixes)}` })),
          revenus ? el('p', { class: 'pl-petit pleine', text: revenus >= fixes ? `Il reste ${euros(revenus - fixes)} par mois une fois tout payé.` : `Il manque ${euros(fixes - revenus)} par mois.` }) : null),
        recs.length ? el('div', { class: 'pl-ops' }, ...recs.map((r) => el('button', { type: 'button', class: `pl-op${r.revenu ? ' revenu' : ''}`, onclick: () => feuilleMensuel(r) },
          el('span', { class: `pl-pastille${r.revenu ? ' revenu' : ''}`, 'aria-hidden': 'true', text: r.jour === 31 ? 'fin' : String(r.jour) }),
          el('span', { class: 'pl-op-texte' }, el('span', { class: 'pl-op-nom', text: r.libelle }),
            el('span', { class: 'pl-petit', text: r.jour === 31 ? 'le dernier jour du mois' : r.jour === 1 ? 'le 1er de chaque mois' : `le ${r.jour} de chaque mois` })),
          el('span', { class: 'pl-op-montant', text: `${r.revenu ? '+' : '−'}${euros(r.montant)}` })))) : el('p', { class: 'pl-vide', text: 'Aucun abonnement, loyer ni salaire. Touche + pour en ajouter.' }),
        el('p', { class: 'pl-note', text: 'Ajoutés tout seuls à leur jour ; les mois manqués sont rattrapés.' })));
  }

  function feuilleMensuel(r) {
    const d = feuille({ titre: r.libelle, contenu: [
      el('p', { class: 'pl-petit centre', text: `${r.revenu ? 'Reçu' : 'Payé'} ${r.jour === 31 ? 'le dernier jour' : `le ${r.jour}`} de chaque mois : ${euros(r.montant)}` }),
      el('button', { type: 'button', class: 'socle-btn danger pl-large', onclick: async () => {
        d.close();
        if (await confirmer(`Ne plus ajouter ${r.libelle} chaque mois ?`, 'Arrêter')) agir('ploutos_abonnement_supprimer', { id: r.id });
      } }, icone('poubelle'), 'Ne plus l’ajouter chaque mois')] });
  }

  // ======================================== BUDGETS ========================================
  function ecranBudgets() {
    const { depense, parCat } = duMois(B.mois);
    const lignes = [['total', 'Total du mois', depense, B.budgets.total]];
    const cats = new Set([...Object.keys(parCat), ...Object.keys(B.budgets).filter((c) => c !== 'total')]);
    for (const c of [...cats].sort((a, b) => (B.budgets[b] ? 1 : 0) - (B.budgets[a] ? 1 : 0) || (parCat[b] || 0) - (parCat[a] || 0))) {
      lignes.push([c, majuscule(c), parCat[c] || 0, B.budgets[c]]);
    }
    return el('div', { class: 'pl-ecran' },
      tete('Budgets', boutonIcone('plus', 'Fixer un budget', () => feuilleBudget(null), 'plein')),
      el('div', { class: 'pl-defile' },
        el('div', { class: 'pl-budgets' }, ...lignes.map(([cle, nom, dep, bud]) => {
          const p = bud ? Math.min(100, (100 * dep) / bud) : 0;
          const etat = bud && dep > bud ? 'depasse' : bud && dep >= 0.8 * bud ? 'alerte' : '';
          return el('button', { type: 'button', class: `pl-budget ${etat}`, onclick: () => feuilleBudget(cle === 'total' ? null : cle) },
            el('span', { class: 'pl-budget-tete' }, el('span', { class: 'pl-op-nom', text: nom }),
              el('span', { class: 'pl-petit' }, `${euros(dep)} / `, el('strong', { text: bud ? euros(bud) : 'pas de budget' }))),
            el('span', { class: 'pl-barre', role: 'img', 'aria-label': bud ? `${Math.round((100 * dep) / bud)} %` : 'pas de budget' }, el('span', { style: { width: `${p}%` } })));
        })),
        el('p', { class: 'pl-note', text: 'Ploutos prévient à 80 % et à 100 %.' }),
        B.synchro ? el('div', { class: 'pl-carte-synchro' }, icone('synchro'),
          el('div', { class: 'pl-op-texte' }, el('span', { class: 'pl-op-nom', text: B.synchro.reglee ? 'Relié à Olympe' : 'Pas relié à Olympe' }),
            el('span', { class: 'pl-petit', text: B.synchro.reglee ? 'Le budget du téléphone et celui d’Olympe sont réunis.' : 'Relie Ploutos à Olympe pour retrouver le même budget partout.' })),
          el('button', { type: 'button', class: 'socle-btn', text: B.synchro.reglee ? 'Synchroniser' : 'Relier',
            onclick: () => (B.synchro.reglee ? agir('ploutos_synchro').then((r) => r && toast(r.reponse)) : reglerSynchro()) })) : null));
  }

  function feuilleBudget(categorie) {
    let choisie = categorie;
    const actuel = () => (choisie ? B.budgets[choisie] : B.budgets.total);
    const montant = el('input', { type: 'text', inputmode: 'decimal', value: actuel() ? String(actuel()).replace('.', ',') : '', placeholder: '600', 'aria-label': 'Montant par mois' });
    const choix = el('select', { 'aria-label': 'Budget de', onchange: (e) => { choisie = e.target.value || null; montant.value = actuel() ? String(actuel()).replace('.', ',') : ''; } },
      el('option', { value: '', text: 'Tout le mois', selected: !categorie }),
      ...B.liste_categories.map((c) => el('option', { value: c, text: majuscule(c), selected: c === categorie })));
    const d = feuille({ titre: 'Budget du mois', contenu: [
      el('label', { class: 'pl-champ' }, el('span', { text: 'Pour' }), choix),
      el('label', { class: 'pl-champ' }, el('span', { text: 'Montant par mois' }), el('div', { class: 'pl-champ-ligne' }, montant, el('span', { class: 'pl-petit', text: '€' }))),
      el('button', { type: 'button', class: 'socle-btn plein pl-large', text: 'Enregistrer', onclick: async () => {
        const v = nombre(montant.value);
        if (v == null || v <= 0) { montant.focus(); return; }
        d.close();
        await agir('ploutos_budget', { montant: String(v), categorie: choisie || undefined });
      } }),
      actuel() ? el('button', { type: 'button', class: 'socle-btn texte danger', text: 'Plus de budget', onclick: async () => {
        d.close(); await agir('ploutos_budget', { montant: null, categorie: choisie || undefined });
      } }) : null] });
  }

  // ======================================== Éditeurs ========================================
  function choixCategorie(valeur, vide) {
    const select = el('select', { name: 'categorie', 'aria-label': 'Catégorie' },
      vide ? el('option', { value: '', text: vide }) : null,
      ...B.liste_categories.map((c) => el('option', { value: c, text: majuscule(c), selected: c === valeur })));
    const autre = el('label', { class: 'pl-champ', hidden: true }, el('span', { text: 'Nom de la nouvelle catégorie' }),
      el('input', { type: 'text', name: 'autre', maxlength: 30, placeholder: 'animaux, cadeaux…' }));
    select.addEventListener('change', () => { autre.hidden = select.value !== 'autres'; });
    return { select, autre, noeud: el('div', { class: 'pl-champs' }, el('label', { class: 'pl-champ' }, el('span', { text: 'Catégorie' }), select), autre) };
  }

  function editeurOperation(o = null) {
    let revenu = o ? o.revenu : false;
    const cat = choixCategorie(o ? o.categorie : '', o ? null : 'Celle du nom (retenue ou devinée)');
    const nomsConnus = Object.keys(B.noms || {});
    const id = `pl-noms-${Math.random().toString(36).slice(2)}`;
    let touchee = false;
    cat.select.addEventListener('change', () => { touchee = true; });
    const type = el('div', { class: 'pl-segments', role: 'radiogroup', 'aria-label': 'Type' });
    const majType = () => type.replaceChildren(...[[false, 'Dépense'], [true, 'Revenu']].map(([v, t]) => el('button', {
      type: 'button', role: 'radio', 'aria-checked': String(revenu === v), class: revenu === v ? 'on' : '', text: t,
      onclick: () => { revenu = v; majType(); cat.noeud.hidden = revenu; } })));
    majType();
    cat.noeud.hidden = revenu;
    page({
      titre: o ? 'Modifier l’opération' : 'Nouvelle opération',
      action: { texte: o ? 'Enregistrer' : 'Noter', faire: async (c) => {
        const f = (n) => c.querySelector(`[name=${n}]`);
        const montant = nombre(f('montant').value);
        if (!montant || montant <= 0) { toast('Indique un montant.'); f('montant').focus(); return false; }
        const params = { montant: String(montant), libelle: f('libelle').value.trim(), date: f('date').value,
          categorie: revenu ? undefined : f('categorie').value || undefined, autre: !revenu && f('autre').value.trim() ? f('autre').value.trim() : undefined };
        const r = o ? await agir('ploutos_modifier', { ...params, id: o.id }) : await agir('ploutos_depense', { ...params, revenu });
        if (r) toast(r.reponse);
        return r !== null;
      } },
      contenu: [
        el('label', { class: 'pl-montant' }, el('span', { class: 'sr', text: 'Montant' }),
          el('input', { type: 'text', inputmode: 'decimal', name: 'montant', value: o ? String(o.montant).replace('.', ',') : '', placeholder: '0,00', autocomplete: 'off' }),
          el('span', { text: '€' })),
        o ? null : type,
        el('label', { class: 'pl-champ' }, el('span', { text: 'Nom' }),
          el('input', { type: 'text', name: 'libelle', maxlength: 80, list: id, value: o ? o.libelle : '', placeholder: 'Lidl, Netflix, pharmacie…', autocomplete: 'off',
            oninput: (e) => { const r = (B.noms || {})[normaliser(e.target.value)]; if (!touchee && !o) { cat.select.value = r || ''; cat.autre.hidden = cat.select.value !== 'autres'; } } })),
        el('datalist', { id }, ...nomsConnus.slice(0, 200).map((n) => el('option', { value: n }))),
        cat.noeud,
        el('label', { class: 'pl-champ' }, el('span', { text: 'Date' }), el('input', { type: 'date', name: 'date', value: o ? o.date : B.aujourdhui })),
        o ? el('button', { type: 'button', class: 'socle-btn danger pl-large', onclick: async (e) => {
          if (!await confirmer(`Supprimer ${o.libelle || 'cette opération'} (${euros(o.montant)}) ?`)) return;
          await agir('ploutos_annuler', { id: o.id });
          e.target.closest('.socle-page').querySelector('[aria-label=Retour]').click();
        } }, icone('poubelle'), 'Supprimer l’opération') : null,
      ],
    });
    requestAnimationFrame(() => document.querySelector('.socle-page:last-of-type [name=montant]')?.focus());
  }

  function editeurMensuel() {
    let revenu = false;
    const type = el('div', { class: 'pl-segments', role: 'radiogroup', 'aria-label': 'Type' });
    const majType = () => type.replaceChildren(...[[false, 'Dépense'], [true, 'Revenu']].map(([v, t]) => el('button', {
      type: 'button', role: 'radio', 'aria-checked': String(revenu === v), class: revenu === v ? 'on' : '', text: t, onclick: () => { revenu = v; majType(); } })));
    majType();
    page({ titre: 'Chaque mois', action: { texte: 'Ajouter', faire: async (c) => {
      const f = (n) => c.querySelector(`[name=${n}]`);
      const montant = nombre(f('montant').value);
      if (!montant || montant <= 0) { toast('Indique un montant.'); return false; }
      const r = await agir('ploutos_abonnement', { montant: String(montant), libelle: f('libelle').value.trim() || (revenu ? 'Revenu' : 'Abonnement'),
        jour: Number(f('jour').value), revenu });
      if (r) toast(r.reponse);
      return r !== null;
    } }, contenu: [
      el('label', { class: 'pl-montant' }, el('span', { class: 'sr', text: 'Montant' }),
        el('input', { type: 'text', inputmode: 'decimal', name: 'montant', placeholder: '0,00', autocomplete: 'off' }), el('span', { text: '€' })),
      type,
      el('label', { class: 'pl-champ' }, el('span', { text: 'Nom' }), el('input', { type: 'text', name: 'libelle', maxlength: 80, placeholder: 'Loyer, Spotify, salaire…' })),
      el('label', { class: 'pl-champ' }, el('span', { text: 'Jour du mois' }),
        el('select', { name: 'jour' }, ...Array.from({ length: 31 }, (_, i) => el('option', { value: i + 1, text: i === 30 ? 'Le dernier jour' : i === 0 ? 'Le 1er' : `Le ${i + 1}`,
          selected: i + 1 === Number(B.aujourdhui.slice(8, 10)) })))),
    ] });
  }

  function reglerSynchro() {
    const sy = B.synchro || {};
    const d = feuille({ titre: 'Synchronisation avec Olympe', contenu: [
      el('p', { class: 'pl-petit', text: 'L’adresse d’Olympe (ex. https://192.168.1.20:8443) et son code PIN. Le budget du téléphone et celui d’Olympe sont alors réunis, à chaque changement et toutes les 5 minutes.' }),
      el('label', { class: 'pl-champ' }, el('span', { text: 'Adresse d’Olympe' }), el('input', { type: 'url', name: 'adresse', value: sy.adresse || '', placeholder: 'https://…' })),
      el('label', { class: 'pl-champ' }, el('span', { text: 'Code PIN' }), el('input', { type: 'password', name: 'code', inputmode: 'numeric', autocomplete: 'off' })),
      el('button', { type: 'button', class: 'socle-btn plein pl-large', text: 'Relier', onclick: async () => {
        const r = await agir('ploutos_synchro_regler', { adresse: d.querySelector('[name=adresse]').value.trim(), code: d.querySelector('[name=code]').value });
        if (r) { toast(r.reponse); d.close(); }
      } }),
      sy.reglee ? el('button', { type: 'button', class: 'socle-btn texte danger', text: 'Arrêter la synchronisation', onclick: async () => { d.close(); await agir('ploutos_synchro_oublier'); } }) : null] });
  }

  // ---- Réglages : catégories, thème, Olympe ----------------------------------------------------------------
  function reglages() {
    page({ titre: 'Réglages', contenu: () => [
      Appli.olympe ? el('a', { class: 'socle-btn pl-large', href: './' }, icone('olympe'), 'Retour à Olympe') : null,
      el('h2', { class: 'pl-h2', text: 'Catégories' }),
      el('p', { class: 'pl-petit', text: `De base : ${B.liste_categories.filter((c) => !B.categories_creees.includes(c)).join(', ')}.` }),
      B.categories_creees.length ? el('div', { class: 'pl-ops' }, ...B.categories_creees.map((c) => el('div', { class: 'pl-op statique' },
        el('span', { class: 'pl-op-texte' }, el('span', { class: 'pl-op-nom', text: majuscule(c) })),
        boutonIcone('poubelle', `Supprimer la catégorie ${c}`, async () => {
          if (await confirmer(`Supprimer la catégorie ${c} ? Ses dépenses passent dans « autres ».`)) agir('ploutos_categorie_supprimer', { nom: c }).then((r) => r && toast(r.reponse));
        })))) : null,
      el('div', { class: 'pl-champ-ligne' }, el('input', { type: 'text', name: 'nouvelle', maxlength: 30, placeholder: 'Nouvelle catégorie (animaux…)', 'aria-label': 'Nouvelle catégorie' }),
        el('button', { type: 'button', class: 'socle-btn', text: 'Créer', onclick: async (e) => {
          const champ = e.target.parentElement.querySelector('input');
          if (!champ.value.trim()) return;
          const r = await agir('ploutos_categorie_creer', { nom: champ.value.trim() });
          if (r) { toast(r.reponse.split('.')[0]); champ.value = ''; }
        } })),
      ...Appli.appareils('pl-h2'),
      el('h2', { class: 'pl-h2', text: 'Apparence' }),
      el('div', { class: 'pl-segments' }, ...[['auto', 'Automatique'], ['clair', 'Clair'], ['sombre', 'Sombre']].map(([k, t]) => el('button', {
        type: 'button', role: 'radio', 'aria-checked': String(Appli.theme.lire() === k), class: Appli.theme.lire() === k ? 'on' : '', text: t,
        onclick: () => { Appli.theme.changer(k); Appli.redessiner(); } }))),
      B.synchro ? el('h2', { class: 'pl-h2', text: 'Olympe' }) : null,
      B.synchro ? el('button', { type: 'button', class: 'socle-btn pl-large', onclick: reglerSynchro }, icone('synchro'), B.synchro.reglee ? 'Synchronisation' : 'Relier à Olympe') : null,
      el('p', { class: 'pl-petit centre', text: 'Ploutos · la drachme Π · une subordonnée d’Olympe' }),
    ] });
  }

  // ======================================== Barre du bas et racine ========================================
  function barre() {
    const onglet = (k, ic, label) => el('button', { type: 'button', class: `pl-onglet${vue.onglet === k ? ' on' : ''}`, 'aria-label': label, title: label,
      'aria-current': vue.onglet === k ? 'page' : null, onclick: () => { vue.onglet = k; if (k !== 'ops') vue.filtre = 'tout'; Appli.redessiner(); } }, icone(ic));
    return el('nav', { class: 'pl-barre-bas', 'aria-label': 'Ploutos' },
      el('button', { type: 'button', class: 'pl-rond plein', 'aria-label': 'Nouvelle opération', title: 'Nouvelle opération', onclick: () => editeurOperation() }, icone('plus')),
      el('div', { class: 'pl-capsule' }, onglet('mois', 'jauge', 'Le mois'), onglet('ops', 'liste', 'Opérations'), onglet('mensuel', 'repete', 'Chaque mois')),
      el('button', { type: 'button', class: `pl-rond${vue.onglet === 'budgets' ? ' on' : ''}`, 'aria-label': 'Budgets', title: 'Budgets',
        'aria-current': vue.onglet === 'budgets' ? 'page' : null, onclick: () => { vue.onglet = 'budgets'; Appli.redessiner(); } }, icone('cible')));
  }

  function dessiner(etat) {
    B = etat.budget;
    if (!B) { Appli.racine.replaceChildren(el('p', { class: 'socle-attente', text: 'Ploutos n’est pas chargé.' })); return; }
    const memeEcran = Appli.racine.dataset.onglet === vue.onglet;
    const garde = Appli.racine.querySelector('.pl-defile');
    const defilement = garde ? garde.scrollTop : 0;
    const ecran = { mois: ecranMois, ops: ecranOperations, mensuel: ecranMensuel, budgets: ecranBudgets }[vue.onglet]();
    Appli.racine.replaceChildren(ecran, barre());
    Appli.racine.dataset.onglet = vue.onglet;
    const nouveau = Appli.racine.querySelector('.pl-defile');
    if (nouveau && memeEcran) nouveau.scrollTop = defilement;
  }

  Appli.demarrer({ donnees: (etat) => etat.budget, dessiner });
})();
