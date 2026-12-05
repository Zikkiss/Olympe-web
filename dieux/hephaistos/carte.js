// Carte d’Héphaïstos, chargée par Iris (olympe/web/static/app.js) si Héphaïstos est chargé.
// Voir « Le contrat d'une carte » dans app.js. Tout est dans une fonction : les noms
// ci-dessous ne gênent pas ceux des autres dieux.
//
// Deux choses ici :
//  - la carte « Routines » : la liste, avec Lancer / Modifier / activer ou non, et « Nouvelle routine » ;
//  - l'éditeur (une fenêtre Iris.fenetre) : déclencheurs, « seulement si », actions.
// L'éditeur ne connaît aucun dieu : tout ce qu'il propose vient du catalogue envoyé
// par Héphaïstos (state.routines_catalogue) : faits, moments, événements, actions et
// leurs réglages. Un nouveau dieu apparaît donc dans l'éditeur sans rien changer ici.
// Les actions sont rangées par dieu (deux menus : le dieu, puis son action). Un dieu
// peut déclarer un « formulaire » (Skill.formulaires) : des cases « lesquelles ? » avec
// un bouton « toutes », puis une ou plusieurs actions à cocher (ex. les lumières d'Hélios).

'use strict';

(() => {
  const { el, icone: godIcon, agir: act, majuscule: capitalize, guillemets: quote } = Iris;

  const JOURS = [['lun', 'L'], ['mar', 'M'], ['mer', 'M'], ['jeu', 'J'], ['ven', 'V'], ['sam', 'S'], ['dim', 'D']];
  const JOURS_LONGS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
  const SORTES = [
    ['phrase', 'Quand je dis…'],
    ['heure', 'À une heure'],
    ['moment', 'À un moment (soleil, réveil…)'],
    ['apres', 'Après…'],
    ['quand', 'Quand ça devient vrai…'],
  ];
  const ERREUR = 'Je n’ai rien enregistré';
  const ERREUR_DROITE = "Je n'ai rien enregistré";

  let dernierEtat = {};           // dernier état reçu : l'éditeur y lit le catalogue

  // ---- Petits outils de formulaire ---------------------------------------------------------
  const copie = (objet) => JSON.parse(JSON.stringify(objet));
  const court = (texte) => String(texte || '').split(' (')[0].split('. ')[0];

  function choix(options, valeur, quandChange, attrs = {}) {
    const select = el('select', attrs, ...options.map((o) => (o.groupe
      ? el('optgroup', { label: o.groupe }, ...o.options.map(([v, t]) => el('option', { value: v, text: t, selected: v === valeur })))
      : el('option', { value: o[0], text: o[1], selected: o[0] === valeur }))));
    select.addEventListener('change', () => quandChange(select.value));
    return select;
  }

  function saisie(attrs, quandChange, evenement = 'input') {
    const input = el('input', attrs);
    input.addEventListener(evenement, () => quandChange(input.type === 'checkbox' ? input.checked : input.value));
    return input;
  }

  const bouton = (texte, onclick, classe = 'btn ghost small', attrs = {}) =>
    el('button', { type: 'button', class: classe, text: texte, onclick, ...attrs });

  // ---- Une condition (aussi utilisée par « Quand ça devient vrai… ») ----------------------------
  /** c = {fait, op, valeur} ; modifiée sur place, puis rafraichir() redessine. */
  function editeurCondition(c, catalogue, rafraichir) {
    const faits = catalogue.faits || [];
    if (!faits.length) return el('span', { class: 'ed-aide', text: 'Aucun fait disponible.' });
    let fait = faits.find((f) => f.cle === c.fait);
    if (!fait) {
      fait = faits[0];
      Object.assign(c, valeurParDefaut(fait));
    }
    // Les faits regroupés par sujet (« meteo », « lumiere »…) pour une liste plus lisible
    const groupes = {};
    for (const f of faits) (groupes[f.cle.split('.')[0]] ||= []).push([f.cle, f.titre]);
    const NOMS = { moment: 'Moment', meteo: 'Météo', lumiere: 'Lumières', lumieres: 'Lumières', cours: 'Cours',
      musique: 'Musique', chronos: 'Minuteurs', sonnerie: 'Minuteurs', en_cours: 'En cours', utilise: 'Dieux utilisés' };
    const liste = Object.entries(groupes).map(([g, options]) => ({ groupe: NOMS[g] || capitalize(g), options }));
    const selectFait = choix(liste, fait.cle, (cle) => {
      Object.assign(c, valeurParDefaut(faits.find((f) => f.cle === cle)));
      rafraichir();
    }, { 'aria-label': 'Ce qu’il faut vérifier' });

    const parties = [selectFait];
    if (fait.type === 'bool') {
      const oui = c.valeur === true || c.valeur === 'oui';
      parties.push(choix([['oui', 'oui'], ['non', 'non']], (c.op === '!=') !== oui ? 'oui' : 'non',
        (v) => { c.op = '='; c.valeur = v === 'oui'; }, { 'aria-label': 'Vrai ou faux' }));
    } else if (fait.type === 'choix') {
      parties.push(choix([['=', 'est'], ['!=', 'n’est pas']], c.op === '!=' ? '!=' : '=', (v) => { c.op = v; },
        { 'aria-label': 'Comparaison' }));
      parties.push(choix(fait.choix.map(([v, t]) => [v, t]), c.valeur, (v) => { c.valeur = v; }, { 'aria-label': 'Valeur' }));
    } else {
      const type = fait.type === 'heure' ? 'time' : 'number';
      const ops = [['<', 'moins de'], ['>', 'plus de'], ['=', 'égal à'], ['entre', 'entre']];
      parties.push(choix(fait.type === 'heure' ? [['entre', 'entre'], ['<', 'avant'], ['>=', 'après']] : ops, c.op,
        (v) => {
          c.op = v;
          if (v === 'entre' && !Array.isArray(c.valeur)) c.valeur = [c.valeur, c.valeur];
          if (v !== 'entre' && Array.isArray(c.valeur)) c.valeur = c.valeur[0];
          rafraichir();
        }, { 'aria-label': 'Comparaison' }));
      const champ = (valeur, i) => saisie({ type, value: valeur ?? '', step: type === 'number' ? 'any' : null,
        required: true, 'aria-label': 'Valeur', class: 'ed-court' }, (v) => {
        const lu = type === 'number' ? Number(v) : v;
        if (Array.isArray(c.valeur)) c.valeur[i] = lu; else c.valeur = lu;
      });
      if (c.op === 'entre') parties.push(champ(c.valeur[0], 0), el('span', { text: 'et' }), champ(c.valeur[1], 1));
      else parties.push(champ(c.valeur, 0));
      if (fait.unite) parties.push(el('span', { class: 'ed-aide', text: fait.unite }));
    }
    return el('div', { class: 'ed-ligne-contenu' }, ...parties);
  }

  function valeurParDefaut(fait) {
    if (!fait) return { fait: '', op: '=', valeur: true };
    if (fait.type === 'bool') return { fait: fait.cle, op: '=', valeur: true };
    if (fait.type === 'choix') return { fait: fait.cle, op: '=', valeur: (fait.choix[0] || [''])[0] };
    if (fait.type === 'heure') return { fait: fait.cle, op: 'entre', valeur: ['18:00', '23:00'] };
    return { fait: fait.cle, op: '<', valeur: 5 };
  }

  // ---- Un déclencheur ------------------------------------------------------------------------
  function declencheurParDefaut(sorte, catalogue) {
    if (sorte === 'phrase') return { phrase: [''] };
    if (sorte === 'heure') return { heure: '07:00' };
    if (sorte === 'moment') return { moment: ((catalogue.moments || [])[0] || {}).cle || '', decalage_min: 0 };
    if (sorte === 'apres') {
      const ev = (catalogue.evenements || [])[0];
      return { apres: ev ? { evenement: ev.cle } : { intention: ((catalogue.intentions || [])[0] || {}).nom } };
    }
    return { quand: valeurParDefaut((catalogue.faits || [])[0]) };
  }

  const sorteDe = (t) => SORTES.map(([s]) => s).find((s) => s in t);

  function editeurDeclencheur(t, catalogue, rafraichir) {
    const sorte = sorteDe(t);
    if (sorte === 'phrase') {
      return saisie({ type: 'text', value: (t.phrase || []).join(', '), required: true, placeholder: 'bonne nuit, je vais dormir',
        'aria-label': 'Phrases (séparées par des virgules)' },
      (v) => { t.phrase = v.split(',').map((p) => p.trim()).filter(Boolean); });
    }
    if (sorte === 'heure') {
      const uneDate = Boolean(t.date);
      const jours = t.jours || JOURS.map(([j]) => j);
      const parties = [saisie({ type: 'time', value: t.heure, required: true, 'aria-label': 'Heure', class: 'ed-court' },
        (v) => { t.heure = v; })];
      parties.push(el('label', { class: 'ed-case' }, saisie({ type: 'checkbox', checked: uneDate }, (v) => {
        if (v) { t.date = new Date().toISOString().slice(0, 10); delete t.jours; } else delete t.date;
        rafraichir();
      }, 'change'), 'une seule date'));
      if (uneDate) {
        parties.push(saisie({ type: 'date', value: t.date, required: true, 'aria-label': 'Date' }, (v) => { t.date = v; }));
      } else {
        parties.push(el('span', { class: 'ed-jours', role: 'group', 'aria-label': 'Jours' }, ...JOURS.map(([j, lettre], i) => {
          const on = jours.includes(j);
          return bouton(lettre, () => {
            const liste = on ? jours.filter((x) => x !== j) : [...jours, j];
            if (!liste.length) return;                       // au moins un jour
            t.jours = JOURS.map(([x]) => x).filter((x) => liste.includes(x));
            if (t.jours.length === 7) delete t.jours;
            rafraichir();
          }, `ed-jour${on ? ' on' : ''}`, { 'aria-pressed': String(on), title: JOURS_LONGS[i] });
        })));
      }
      return el('div', { class: 'ed-ligne-contenu' }, ...parties);
    }
    if (sorte === 'moment') {
      const moments = catalogue.moments || [];
      if (!moments.length) {
        return el('span', { class: 'ed-aide', text: 'Aucun moment disponible : règle ta ville (OLYMPE_VILLE) pour le soleil, '
          + 'ou ton emploi du temps pour Hypnos.' });
      }
      const d = t.decalage_min || 0;
      return el('div', { class: 'ed-ligne-contenu' },
        saisie({ type: 'number', min: 0, max: 720, value: Math.abs(d), 'aria-label': 'Minutes', class: 'ed-court' },
          (v) => { t.decalage_min = (t.decalage_min < 0 ? -1 : 1) * Math.abs(Number(v) || 0); }),
        el('span', { text: 'min' }),
        choix([['avant', 'avant'], ['apres', 'après']], d < 0 ? 'avant' : 'apres',
          (v) => { t.decalage_min = (v === 'avant' ? -1 : 1) * Math.abs(t.decalage_min || 0); }, { 'aria-label': 'Avant ou après' }),
        choix(moments.map((m) => [m.cle, m.titre]), t.moment, (v) => { t.moment = v; }, { 'aria-label': 'Moment' }));
    }
    if (sorte === 'apres') {
      const valeur = t.apres.evenement ? `evenement:${t.apres.evenement}` : `intention:${t.apres.intention}`;
      return choix([
        { groupe: 'Événements', options: (catalogue.evenements || []).map((e) => [`evenement:${e.cle}`, e.titre]) },
        { groupe: 'Après une action', options: (catalogue.intentions || []).map((i) => [`intention:${i.nom}`, i.titre]) },
      ], valeur, (v) => {
        const [genre, nom] = v.split(/:(.*)/s);
        t.apres = { [genre]: nom };
      }, { 'aria-label': 'Après quoi' });
    }
    return editeurCondition(t.quand, catalogue, rafraichir);
  }

  // ---- Une action ---------------------------------------------------------------------------
  function actionParDefaut(kind, catalogue) {
    if (kind === 'dire') return { dire: '' };
    if (kind === 'attendre') return { attendre: 60 };
    const intention = (catalogue.intentions || []).find((i) => i.nom === kind);
    const params = {};
    for (const [nom, p] of Object.entries((intention || {}).params || {})) {
      if (p.type === 'bool' && p.required) params[nom] = true;
      if (p.type === 'rooms' && p.required) params[nom] = [];
    }
    const f = (intention || {}).formulaire;
    if (f && (f.reglages || []).length) Object.assign(params, copie(f.reglages[0].params || {}));
    return { [kind]: params };
  }

  function champParametre(nom, p, params, catalogue) {
    const etiquette = capitalize(court(p.description) || nom);
    const valeur = params[nom];
    const mettre = (v) => { if (v === '' || v === null || v === undefined) delete params[nom]; else params[nom] = v; };
    let controle;
    if (p.type === 'rooms') {
      const pieces = catalogue.pieces || [];
      const choisies = valeur || [];
      controle = el('span', { class: 'ed-pieces' }, ...pieces.map((piece) => el('label', { class: 'ed-case' },
        saisie({ type: 'checkbox', checked: choisies.includes(piece) }, (v) => {
          const liste = new Set(params[nom] || []);
          if (v) liste.add(piece); else liste.delete(piece);
          params[nom] = pieces.filter((x) => liste.has(x));
        }, 'change'), capitalize(piece))));
    } else if (p.type === 'bool') {
      controle = choix([['', '—'], ['true', 'oui'], ['false', 'non']], valeur === undefined ? '' : String(valeur),
        (v) => mettre(v === '' ? undefined : v === 'true'));
    } else if (p.type === 'int') {
      controle = saisie({ type: 'number', min: p.min, max: p.max, value: valeur ?? '', class: 'ed-court' },
        (v) => mettre(v === '' ? undefined : Number(v)));
    } else if (p.choices) {
      controle = choix([['', '—'], ...p.choices.map((c) => [c, c])], valeur ?? '', (v) => mettre(v || undefined));
    } else {
      controle = saisie({ type: 'text', value: valeur ?? '' }, (v) => mettre(v.trim() || undefined));
    }
    return el('label', { class: 'ed-param' }, el('span', { text: etiquette }), controle);
  }

  // ---- Un formulaire déclaré par un dieu (ex. Lumières : lesquelles, puis quoi) -------------------
  const memes = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const accord = (params, fixes) => Object.entries(fixes || {}).every(([k, v]) => memes(params[k], v));
  const contredit = (fixesA, fixesB) => Object.entries(fixesA || {}).some(([k, v]) => k in (fixesB || {}) && !memes(fixesB[k], v));

  function editeurFormulaire(f, params, rafraichir) {
    const parties = [];
    if (f.cible) {
      const groupes = f.cible.groupes || [];
      const tout = groupes.find((g) => g.param === f.cible.tout_param) || groupes[0];
      const toutChoisi = Boolean(tout && tout.options.length)
        && tout.options.every(([v]) => (params[tout.param] || []).includes(v))
        && groupes.every((g) => g === tout || !(params[g.param] || []).length);
      const aucuneChoisie = groupes.every((g) => !(params[g.param] || []).length);
      const tout_ = () => {
        params[tout.param] = tout.options.map(([v]) => v);
        for (const g of groupes) if (g !== tout) delete params[g.param];
        rafraichir();
      };
      const aucune = () => {
        params[tout.param] = [];
        for (const g of groupes) if (g !== tout) delete params[g.param];
        rafraichir();
      };
      // Deux boutons côte à côte (« Toutes les lumières » / « Aucune »), puis une tuile par lumière
      const boutons = el('div', { class: 'ed-segments', role: 'group', 'aria-label': f.cible.titre || 'Lesquelles' },
        bouton(f.cible.toutes || 'Toutes', tout_, `ed-segment${toutChoisi ? ' on' : ''}`, { 'aria-pressed': String(toutChoisi) }),
        bouton(f.cible.aucune || 'Aucune', aucune, `ed-segment${aucuneChoisie ? ' on' : ''}`, { 'aria-pressed': String(aucuneChoisie) }));
      const tuiles = groupes.filter((g) => g.options.length).map((g) => el('div', { class: 'ed-groupe' },
        groupes.length > 1 ? el('span', { class: 'ed-aide', text: g.titre }) : null,
        el('div', { class: 'ed-tuiles' }, ...g.options.map(([v, texte]) => {
          const on = (params[g.param] || []).includes(v);
          return el('button', { type: 'button', class: `ed-tuile${on ? ' on' : ''}`, 'aria-pressed': String(on),
            onclick: () => {
              const liste = new Set(params[g.param] || []);
              if (on) liste.delete(v); else liste.add(v);
              const ordre = g.options.map(([x]) => x).filter((x) => liste.has(x));
              if (ordre.length || g === tout) params[g.param] = ordre; else delete params[g.param];
              rafraichir();
            } },
          el('span', { class: 'ed-tuile-nom', text: texte }),
          el('span', { class: 'ed-tuile-etat', text: on ? '✓ Choisie' : 'Non choisie' }));
        }))));
      parties.push(el('div', { class: 'ed-bloc' },
        el('div', { class: 'ed-bloc-tete' }, el('span', { class: 'ed-bloc-titre', text: f.cible.titre || 'Lesquelles ?' })),
        boutons, ...tuiles));
    }
    const reglages = f.reglages || [];
    if (reglages.length) {
      const coche = (r) => accord(params, r.params) && (!r.champ || params[r.champ.param] !== undefined);
      const compris = (r) => !r.champ && reglages.some((x) => x !== r && x.champ && coche(x) && accord(r.params, x.params));
      const lignes = reglages.map((r) => {
        const estCoche = coche(r);
        const inclus = estCoche && compris(r);
        const caseR = saisie({ type: 'checkbox', checked: estCoche, disabled: inclus }, (v) => {
          if (v) {
            Object.assign(params, copie(r.params || {}));
            if (r.champ && params[r.champ.param] === undefined) params[r.champ.param] = r.champ.defaut;
            for (const x of reglages) if (x !== r && x.champ && contredit(r.params, x.params)) delete params[x.champ.param];
          } else if (r.champ) delete params[r.champ.param];
          rafraichir();                             // une case sans valeur ne se décoche pas : on choisit l'autre
        }, 'change');
        const ligneR = [el('label', { class: 'ed-case', title: inclus ? 'Compris dans l’action cochée plus bas' : null },
          caseR, r.titre)];
        if (r.champ && estCoche) ligneR.push(champReglage(r.champ, params));
        return el('div', { class: 'ed-reglage' }, ...ligneR);
      });
      parties.push(el('div', { class: 'ed-bloc' },
        el('div', { class: 'ed-bloc-tete' }, el('span', { class: 'ed-bloc-titre', text: f.reglages_titre || 'Que faire ?' })),
        ...lignes));
    }
    return el('div', { class: 'ed-formulaire' }, ...parties);
  }

  function champReglage(champ, params) {
    const nom = champ.param;
    if (champ.type === 'couleur') {
      const pastilles = el('span', { class: 'ed-pastilles', role: 'radiogroup', 'aria-label': 'Couleur' });
      const dessinerPastilles = () => pastilles.replaceChildren(...(champ.options || []).map(([v, texte, teinte]) => {
        const on = params[nom] === v;
        return el('button', { type: 'button', class: `ed-pastille${on ? ' on' : ''}`, role: 'radio', 'aria-checked': String(on),
          'aria-label': texte, title: texte, style: { backgroundColor: teinte },
          onclick: () => { params[nom] = v; dessinerPastilles(); } });
      }));
      dessinerPastilles();
      return pastilles;
    }
    if (champ.type === 'pourcent') {
      const valeur = el('span', { class: 'ed-valeur', text: `${params[nom]} %` });
      const curseur = saisie({ type: 'range', min: champ.min ?? 1, max: champ.max ?? 100, value: params[nom],
        'aria-label': 'Luminosité', class: 'ed-curseur' }, (v) => { params[nom] = Number(v); valeur.textContent = `${v} %`; });
      return el('span', { class: 'ed-ligne-contenu ed-curseur-ligne' }, curseur, valeur);
    }
    if (champ.options) return choix(champ.options.map(([v, t]) => [v, t]), params[nom], (v) => { params[nom] = v; });
    return saisie({ type: 'text', value: params[nom] ?? '' }, (v) => { params[nom] = v; });
  }

  function editeurAction(a, catalogue, rafraichir) {
    const kind = Object.keys(a)[0];
    if (kind === 'dire') {
      return saisie({ type: 'text', value: a.dire, required: true, placeholder: 'Bonne nuit !', 'aria-label': 'Phrase à dire' },
        (v) => { a.dire = v; });
    }
    if (kind === 'attendre') {
      const minutes = a.attendre % 60 === 0;
      const unite = { v: minutes ? 'min' : 's' };
      const nombre = saisie({ type: 'number', min: 1, max: 3600, required: true, class: 'ed-court',
        value: minutes ? a.attendre / 60 : a.attendre, 'aria-label': 'Durée' },
      (v) => { a.attendre = Math.min(3600, (Number(v) || 0) * (unite.v === 'min' ? 60 : 1)); });
      return el('div', { class: 'ed-ligne-contenu' }, nombre,
        choix([['min', 'minutes'], ['s', 'secondes']], unite.v, (v) => {
          unite.v = v;
          a.attendre = Math.min(3600, (Number(nombre.value) || 0) * (v === 'min' ? 60 : 1));
        }, { 'aria-label': 'Unité' }));
    }
    const intention = (catalogue.intentions || []).find((i) => i.nom === kind);
    const params = a[kind] || (a[kind] = {});
    if (intention && intention.formulaire) return editeurFormulaire(intention.formulaire, params, rafraichir);
    const champs = Object.entries((intention || {}).params || {}).map(([nom, p]) => champParametre(nom, p, params, catalogue));
    return champs.length ? el('div', { class: 'ed-params' }, ...champs) : el('span', { class: 'ed-aide', text: 'Rien à régler.' });
  }

  /** Les actions rangées par dieu : [{nom, titre, actions: [[intention, texte]]}], Héphaïstos d'abord. */
  function actionsParDieu(catalogue) {
    const dieux = new Map([['hephaistos', { nom: 'hephaistos', titre: 'Héphaïstos',
      actions: [['dire', 'Dire une phrase'], ['attendre', 'Attendre']] }]]);
    for (const x of catalogue.intentions || []) {
      const nom = x.dieu || 'olympe';
      if (!dieux.has(nom)) dieux.set(nom, { nom, titre: x.dieu_titre || capitalize(nom), actions: [] });
      dieux.get(nom).actions.push([x.nom, x.titre]);
    }
    const [premier, ...autres] = dieux.values();
    autres.forEach((d) => d.actions.sort((a, b) => a[1].localeCompare(b[1], 'fr')));
    return [premier, ...autres.sort((a, b) => a.titre.localeCompare(b.titre, 'fr'))];
  }

  /** Ce qui manque dans les actions (« Lumières : choisis lesquelles »), ou ''. */
  function manque(def, catalogue) {
    for (const [i, a] of def.actions.entries()) {
      const kind = Object.keys(a)[0];
      const intention = (catalogue.intentions || []).find((x) => x.nom === kind);
      const f = intention && intention.formulaire;
      if (f && f.cible && !(f.cible.groupes || []).some((g) => (a[kind][g.param] || []).length)) {
        return `Action ${i + 1} (${f.titre || intention.titre}) : choisis ${String(f.cible.titre || 'lesquelles').replace(/ ?\?$/, '').toLowerCase()}.`;
      }
    }
    return '';
  }

  // ---- L'éditeur complet ----------------------------------------------------------------------
  function ouvrirEditeur(existante = null) {
    const catalogue = dernierEtat.routines_catalogue || {};
    const def = existante ? copie(existante.definition) : {
      nom: '', declencheurs: [{ phrase: [''] }], conditions: [], actions: [{ dire: '' }],
    };
    def.conditions ||= [];
    const corps = el('div', { class: 'editeur-routine' });
    const erreur = el('p', { class: 'champ-aide champ-erreur', role: 'alert', hidden: true });

    function ligne(contenu, actions) {
      return el('div', { class: 'ed-ligne' }, el('div', { class: 'ed-ligne-corps' }, contenu),
        el('div', { class: 'ed-ligne-actions' }, ...actions));
    }

    function section(titre, aide, lignes, ajout) {
      return el('section', { class: 'ed-section' },
        el('p', { class: 'fenetre-section', text: titre }), aide ? el('p', { class: 'ed-aide', text: aide }) : null,
        ...lignes, ajout);
    }

    function dessiner() {
      const sorteOptions = SORTES.filter(([s]) => s !== 'moment' || (catalogue.moments || []).length);
      const declencheurs = def.declencheurs.map((t, i) => ligne(
        el('div', { class: 'ed-pile' },
          choix(sorteOptions, sorteDe(t), (s) => { def.declencheurs[i] = declencheurParDefaut(s, catalogue); dessiner(); },
            { 'aria-label': 'Type de déclencheur', class: 'ed-sorte' }),
          editeurDeclencheur(t, catalogue, dessiner)),
        [bouton('✕', () => { def.declencheurs.splice(i, 1); dessiner(); }, 'btn ghost small',
          { 'aria-label': 'Retirer ce déclencheur', title: 'Retirer' })]));
      const conditions = def.conditions.map((c, i) => ligne(editeurCondition(c, catalogue, dessiner),
        [bouton('✕', () => { def.conditions.splice(i, 1); dessiner(); }, 'btn ghost small',
          { 'aria-label': 'Retirer cette condition', title: 'Retirer' })]));
      const parDieu = actionsParDieu(catalogue);
      const actions = def.actions.map((a, i) => {
        const kind = Object.keys(a)[0];
        const dieu = parDieu.find((d) => d.actions.some(([k]) => k === kind)) || parDieu[0];
        const changer = (k) => { def.actions[i] = actionParDefaut(k, catalogue); dessiner(); };
        return ligne(
          el('div', { class: 'ed-pile' },
            el('div', { class: 'ed-ligne-contenu' }, el('span', { class: 'ed-numero', text: String(i + 1) }),
              choix(parDieu.map((d) => [d.nom, d.titre]), dieu.nom,
                (nom) => changer(parDieu.find((d) => d.nom === nom).actions[0][0]),
                { 'aria-label': `Action ${i + 1} : dieu`, class: 'ed-sorte' }),
              choix(dieu.actions, kind, changer, { 'aria-label': `Action ${i + 1} : quoi` })),
            editeurAction(a, catalogue, dessiner)),
        [bouton('↑', () => { [def.actions[i - 1], def.actions[i]] = [def.actions[i], def.actions[i - 1]]; dessiner(); },
          'btn ghost small', { disabled: i === 0, 'aria-label': 'Monter', title: 'Monter' }),
        bouton('↓', () => { [def.actions[i + 1], def.actions[i]] = [def.actions[i], def.actions[i + 1]]; dessiner(); },
          'btn ghost small', { disabled: i === def.actions.length - 1, 'aria-label': 'Descendre', title: 'Descendre' }),
        bouton('✕', () => { def.actions.splice(i, 1); dessiner(); }, 'btn ghost small',
          { disabled: def.actions.length === 1, 'aria-label': 'Retirer cette action', title: 'Retirer' })]);
      });

      corps.replaceChildren(
        el('div', { class: 'champ' }, el('label', { for: 'ed-nom', text: 'Nom' }),
          saisie({ id: 'ed-nom', type: 'text', value: def.nom, required: true, maxlength: 60, placeholder: 'Réveil doux' },
            (v) => { def.nom = v; })),
        section('Se lance', 'Un seul suffit. Sans déclencheur, la routine se lance par son nom.', declencheurs,
          bouton('+ Déclencheur', () => { def.declencheurs.push(declencheurParDefaut('heure', catalogue)); dessiner(); })),
        section('Seulement si', def.conditions.length ? 'Toutes doivent être vraies au moment de lancer.'
          : 'Facultatif : par exemple « il pleut », « la cuisine est éteinte », « entre 18 h et 23 h ».', conditions,
        bouton('+ Condition', () => { def.conditions.push(valeurParDefaut((catalogue.faits || [])[0])); dessiner(); })),
        section('Fait', 'Dans l’ordre, de haut en bas.', actions,
          bouton('+ Action', () => { def.actions.push({ dire: '' }); dessiner(); })),
        ...(existante ? [supprimer()] : []),
        erreur);
    }

    function supprimer() {
      const b = bouton(existante.source === 'exemple' ? 'Supprimer cet exemple' : 'Supprimer la routine', async () => {
        if (b.dataset.sur !== '1') {
          b.dataset.sur = '1';
          b.textContent = 'Confirmer la suppression';
          return;
        }
        await act('routine_supprimer', { name: existante.name, confirme: true });
        dialog.close();
      }, 'btn ghost small ed-supprimer');
      return el('div', { class: 'ed-bas' }, b);
    }

    dessiner();
    const dialog = Iris.fenetre({
      titre: existante ? `Modifier · ${existante.name}` : 'Nouvelle routine',
      contenu: [corps],
      texteValider: existante ? 'Enregistrer' : 'Créer',
      valider: async () => {
        const probleme = manque(def, catalogue);
        if (probleme) {
          erreur.textContent = probleme;
          erreur.hidden = false;
          erreur.scrollIntoView({ block: 'nearest' });
          return false;
        }
        const routine = copie(def);
        routine.nom = routine.nom.trim();
        if (existante && existante.active === false) routine.active = false;
        if (!routine.conditions.length) delete routine.conditions;
        const reponse = await act('routine_enregistrer', { routine, ancien_nom: existante ? existante.name : null });
        const texte = reponse ? String(reponse.reply || '') : 'Olympe ne répond pas.';
        if (!reponse || texte.startsWith(ERREUR) || texte.startsWith(ERREUR_DROITE)) {
          erreur.textContent = texte;
          erreur.hidden = false;
          erreur.scrollIntoView({ block: 'nearest' });
          return false;                         // la fenêtre reste ouverte
        }
        return true;
      },
    });
  }

  // ---- La carte -------------------------------------------------------------------------------
  function routinesBar(state) {
    const routines = state.routines || [];
    return el('div', { class: 'routines' },
      el('span', { class: 'label' }, godIcon('hephaistos'), 'Routines'),
      ...routines.filter((r) => r.active !== false).map((r) => el('button', {
        class: 'btn', type: 'button', text: capitalize(r.name), title: (r.resume?.declencheurs || r.phrases.map(quote)).join(' · '),
        onclick: () => act('run_routine', { name: r.name }),
      })),
      modifiable(state) ? el('button', { class: 'btn ghost', type: 'button', text: '+ Nouvelle', title: 'Créer une routine',
        onclick: () => ouvrirEditeur() }) : null);
  }

  const modifiable = (state) => Boolean(state.routines_catalogue && state.routines_catalogue.modifiable);

  const ouvertes = new Set();        // routines dont on montre le détail (gardé d'un dessin à l'autre)

  /** Une routine = une ligne du tableau (nom | déclenchement | boutons) + son détail, déplié au clic. */
  function lignesRoutine(r, state) {
    const resume = r.resume || { declencheurs: r.phrases.map((p) => `quand je dis ${quote(p)}`), conditions: [], actions: [] };
    const active = r.active !== false;
    const interrupteur = el('button', { type: 'button', role: 'switch', class: `interrupteur${active ? ' on' : ''}`,
      'aria-checked': String(active), 'aria-label': `Routine ${r.name} : se lance toute seule`,
      title: active ? 'Active : se lance toute seule' : 'Désactivée : seulement à la main',
      onclick: () => act('routine_activer', { name: r.name, active: !active }) }, el('span'));
    const detail = el('tr', { class: 'routine-detail', hidden: !ouvertes.has(r.name) },
      el('td', { colspan: '3' },
        el('p', { class: 'routine-fait', text: `Fait : ${resume.actions.join(' → ')}` }),
        r.dernier ? el('p', { class: 'routine-dernier', text: `Dernier lancement : ${r.dernier}` }) : null));
    const ouvrir = el('button', { type: 'button', class: 'routine-nom', 'aria-expanded': String(ouvertes.has(r.name)),
      title: 'Voir ce qu’elle fait', onclick: () => {
        const ouverte = detail.hidden;
        if (ouverte) ouvertes.add(r.name); else ouvertes.delete(r.name);
        detail.hidden = !ouverte;
        ouvrir.setAttribute('aria-expanded', String(ouverte));
      } }, el('span', { class: 'routine-chevron', 'aria-hidden': 'true', text: '›' }), capitalize(r.name));
    const ligne = el('tr', { class: `routine${active ? '' : ' inactive'}` },
      el('td', { class: 'routine-col-nom' }, ouvrir,
        r.source === 'exemple' ? el('span', { class: 'routine-tag', text: 'exemple' }) : null,
        active ? null : el('span', { class: 'routine-tag', text: 'désactivée' })),
      el('td', { class: 'routine-col-quand' },
        el('span', { class: 'routine-quand', text: capitalize(resume.declencheurs.join(' ou ')) }),
        resume.conditions.length ? el('span', { class: 'routine-si', text: `seulement si ${resume.conditions.join(' et ')}` }) : null),
      el('td', { class: 'routine-col-boutons' }, el('span', { class: 'routine-boutons' },
        bouton('▶ Lancer', () => act('run_routine', { name: r.name }), 'btn small', { 'aria-label': `Lancer ${r.name}` }),
        modifiable(state) ? bouton('Modifier', () => ouvrirEditeur(r), 'btn ghost small', { 'aria-label': `Modifier ${r.name}` }) : null,
        modifiable(state) ? interrupteur : null)));
    return [ligne, detail];
  }

  function carte(state) {
    dernierEtat = state;
    const routines = state.routines || [];
    const actives = routines.filter((r) => r.active !== false).length;
    return [
      routines.length ? el('p', { class: 'routines-compte',
        text: `Tu as ${routines.length} routine${routines.length > 1 ? 's' : ''}`
          + (actives === routines.length ? '.' : `, dont ${actives} active${actives > 1 ? 's' : ''}.`) }) : null,
      routines.length ? el('div', { class: 'table-routines-cadre' }, el('table', { class: 'table-routines' },
        el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: 'Routine' }), el('th', { scope: 'col', text: 'Déclenchement' }),
          el('th', { scope: 'col' }, el('span', { class: 'sr-only', text: 'Actions' })))),
        el('tbody', {}, ...routines.flatMap((r) => lignesRoutine(r, state)))))
        : el('p', { class: 'empty-note', text: `Aucune routine. Crée-en une ici, ou dis par exemple ${quote('crée une routine')}.` }),
      modifiable(state) ? el('div', { class: 'generic-actions' },
        el('button', { class: 'btn primary', type: 'button', text: '+ Nouvelle routine', onclick: () => ouvrirEditeur() })) : null,
    ];
  }

  Iris.carte('hephaistos', {
    titre: 'Routines',
    donnees: (s) => { dernierEtat = s; return [s.routines, modifiable(s)]; },
    dessiner: carte,
    montrer: (evenement) => (['routine_creer', 'routine_lister', 'routine_enregistrer', 'routine_supprimer',
      'routine_activer'].includes(evenement.intent) ? true : 'accueil'),
    accueil: (s) => { dernierEtat = s; return (s.routines || []).length || modifiable(s) ? [routinesBar(s)] : []; },
    ordreAccueil: 90,
  });
})();
