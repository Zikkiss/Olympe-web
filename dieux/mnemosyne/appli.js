// Mnémosyne, l'appli : le carnet, des listes (courses, à faire…) et des notes.
//
//   Barre du bas : [+ ajouter]  [ Listes | Notes ]   (⚙ Réglages en haut)
//   Listes : toutes les listes (ce qui reste à prendre) ; toucher une liste = l'ouvrir (cocher, ajouter, enlever)
//   Notes  : les notes, de la plus récente à la plus ancienne ; recherche ; toucher = effacer
//
// Tourne seule (--appli mnemosyne, zip, Olympe-web) ou ouverte depuis Olympe (static/socle.js). Données : data/carnet.json.
// À la voix depuis Olympe : « ajoute du lait à la liste de courses », « note que… », « qu'est-ce qu'il y a sur la liste ? ».

'use strict';

(() => {
  const { el, svg, agir, page, feuille, confirmer, toast, majuscule } = Appli;

  // ---- Icônes au trait ------------------------------------------------------------------------------
  const ICONES = {
    reglages: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
    plus: 'M12 5v14M5 12h14', coche: 'M5 12.5l4.5 4.5L19 7.5', croix: 'M6 6l12 12M18 6L6 18', poubelle: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
    listes: 'M9 6h11M9 12h11M9 18h11M4 5.5l1 1 2-2M4 11.5l1 1 2-2M4 17.5l1 1 2-2', notes: 'M5 3h10l4 4v14H5zM15 3v4h4M8 11h8M8 15h8M8 19h5',
    loupe: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4', balai: 'M14 3l-4 9M6 13h8l2 8H4zM8 17v4M12 17v4',
    olympe: 'M15.4 6.2L3 27h8.3zM16.6 6.2l3.3 11.4 9 9.4z', gauche: 'M15 5l-7 7 7 7',
  };
  const icone = (nom) => svg('svg', { viewBox: nom === 'olympe' ? '0 0 32 32' : '0 0 24 24', class: 'ic', 'aria-hidden': 'true' }, svg('path', { d: ICONES[nom] }));
  const boutonIcone = (nom, label, onclick, classe = '') => el('button', { type: 'button', class: `mn-ib ${classe}`, 'aria-label': label, title: label, onclick }, icone(nom));

  const morceaux = (texte) => texte.split(/\s*,\s*|\s+et\s+/).map((t) => t.trim()).filter(Boolean);
  const normaliser = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const restants = (l) => l.items.filter((i) => !i.coche).length;
  function quand(iso) {
    const d = new Date(iso); const j = new Date(); const hier = new Date(); hier.setDate(j.getDate() - 1);
    const h = `${d.getHours()} h ${String(d.getMinutes()).padStart(2, '0')}`;
    if (d.toDateString() === j.toDateString()) return `aujourd’hui, ${h}`;
    if (d.toDateString() === hier.toDateString()) return `hier, ${h}`;
    return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: d.getFullYear() === j.getFullYear() ? undefined : 'numeric' });
  }

  // ---- État de l'appli ---------------------------------------------------------------------------------
  const vue = { onglet: 'listes', ouverte: null, recherche: '' };
  let C = null;            // etat.carnet
  let refocus = false;

  function tete(titre, ...droite) {
    return el('header', { class: 'mn-tete' },
      Appli.olympe ? el('a', { class: 'mn-ib', href: './', 'aria-label': 'Retour à Olympe', title: 'Retour à Olympe' }, icone('olympe')) : null,
      boutonIcone('reglages', 'Réglages', reglages), el('h1', { text: titre }), ...droite);
  }

  // ======================================== LISTES ========================================
  function ecranListes() {
    const listes = C.listes || [];
    return el('div', { class: 'mn-ecran' },
      tete('Mes listes'),
      el('div', { class: 'mn-defile' },
        el('div', { class: 'mn-grille' }, ...listes.map((l) => {
          const n = restants(l); const total = l.items.length;
          return el('button', { type: 'button', class: `mn-liste${l.nom === C.derniere ? ' recente' : ''}`, onclick: () => { vue.ouverte = l.nom; Appli.redessiner(); } },
            el('span', { class: 'mn-liste-nom', text: majuscule(l.nom) }),
            el('span', { class: 'mn-apercu', text: l.items.filter((i) => !i.coche).slice(0, 3).map((i) => i.texte).join(', ') || (total ? 'Tout est coché' : 'Vide') }),
            el('span', { class: 'mn-compte' }, el('strong', { text: String(n) }), ` à prendre${total - n ? ` · ${total - n} coché${total - n > 1 ? 's' : ''}` : ''}`),
            total ? el('span', { class: 'mn-barre', role: 'img', 'aria-label': `${total - n} sur ${total} cochés` }, el('span', { style: { width: `${Math.round((100 * (total - n)) / total)}%` } })) : null);
        }),
        el('button', { type: 'button', class: 'mn-liste nouvelle', onclick: nouvelleListe }, icone('plus'), el('span', { text: 'Nouvelle liste' }))),
        el('p', { class: 'mn-note', text: 'À la voix : « ajoute du lait et des œufs à la liste de courses ».' })));
  }

  function ecranListe(l) {
    const aPrendre = l.items.filter((i) => !i.coche);
    const coches = l.items.filter((i) => i.coche);
    const entree = el('input', { type: 'text', maxlength: 300, placeholder: 'Lait, œufs, pain…', 'aria-label': `Ajouter à la liste ${l.nom}`, enterkeyhint: 'done',
      onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); ajouter(); } } });
    const ajouter = async () => {
      const v = entree.value.trim();
      if (!v) return;
      entree.value = '';
      refocus = true;
      await agir('liste_ajouter', { liste: l.nom, elements: morceaux(v) });
    };
    const ligne = (i) => el('li', { class: `mn-item${i.coche ? ' coche' : ''}` },
      el('button', { type: 'button', class: 'mn-case', role: 'checkbox', 'aria-checked': String(i.coche), 'aria-label': i.texte,
        onclick: () => agir('liste_cocher', { liste: l.nom, elements: [i.texte], coche: !i.coche }) }, icone('coche')),
      el('span', { class: 'mn-item-texte', text: i.texte }),
      boutonIcone('croix', `Enlever ${i.texte}`, () => agir('liste_retirer', { liste: l.nom, elements: [i.texte] }), 'petit'));
    return el('div', { class: 'mn-ecran' },
      el('header', { class: 'mn-tete' },
        boutonIcone('gauche', 'Toutes les listes', () => { vue.ouverte = null; Appli.redessiner(); }),
        el('h1', { text: majuscule(l.nom) }),
        boutonIcone('poubelle', 'Supprimer la liste', async () => {
          if (!await confirmer(`Supprimer la liste « ${l.nom} » et tout ce qu’il y a dessus ?`)) return;
          vue.ouverte = null;
          await agir('liste_supprimer', { liste: l.nom, confirme: true });
        })),
      el('div', { class: 'mn-defile' },
        el('div', { class: 'mn-ajout' }, entree, el('button', { type: 'button', class: 'mn-ib plein', 'aria-label': 'Ajouter', title: 'Ajouter', onclick: ajouter }, icone('plus'))),
        el('div', { class: 'mn-onglets' }, ...(C.listes || []).map((x) => el('button', { type: 'button', class: `mn-puce${x.nom === l.nom ? ' on' : ''}`,
          'aria-pressed': String(x.nom === l.nom), text: `${majuscule(x.nom)}${restants(x) ? ` · ${restants(x)}` : ''}`,
          onclick: () => { vue.ouverte = x.nom; Appli.redessiner(); } }))),
        l.items.length ? null : el('p', { class: 'mn-vide', text: 'Liste vide. Écris ci-dessus : plusieurs choses à la fois, séparées par des virgules.' }),
        aPrendre.length ? el('ul', { class: 'mn-items' }, ...aPrendre.map(ligne)) : null,
        coches.length ? el('div', { class: 'mn-sous' }, el('h2', { class: 'mn-h2', text: `Coché (${coches.length})` }),
          el('button', { type: 'button', class: 'mn-lien', onclick: () => agir('liste_vider', { liste: l.nom, coches: true }).then((r) => r && toast(r.reponse)) }, 'Enlever les cochés')) : null,
        coches.length ? el('ul', { class: 'mn-items' }, ...coches.map(ligne)) : null));
  }

  function nouvelleListe() {
    const champ = el('input', { type: 'text', name: 'nom', maxlength: 40, placeholder: 'Cadeaux de Noël, bricolage…', 'aria-label': 'Nom de la liste' });
    const creer = async () => {
      const nom = champ.value.trim();
      if (!nom) { champ.focus(); return; }
      d.close();
      const r = await agir('liste_creer', { liste: nom });
      if (!r) return;
      toast(r.reponse);
      const trouvee = (C.listes || []).find((l) => normaliser(l.nom) === normaliser(nom)) || (C.listes || []).find((l) => l.nom === C.derniere);
      if (trouvee) { vue.onglet = 'listes'; vue.ouverte = trouvee.nom; Appli.redessiner(); }
    };
    champ.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); creer(); } });
    const d = feuille({ titre: 'Nouvelle liste', contenu: [champ, el('button', { type: 'button', class: 'socle-btn plein mn-large', text: 'Créer', onclick: creer })] });
    champ.focus();
  }

  // ======================================== NOTES ========================================
  function ecranNotes() {
    let notes = C.notes || [];
    if (vue.recherche) { const q = normaliser(vue.recherche); notes = notes.filter((n) => normaliser(n.texte).includes(q)); }
    const recherche = el('div', { class: 'mn-recherche' }, icone('loupe'),
      el('input', { type: 'search', value: vue.recherche, placeholder: 'Chercher dans mes notes', 'aria-label': 'Chercher dans mes notes',
        oninput: (e) => { vue.recherche = e.target.value; const pos = e.target.selectionStart; Appli.redessiner(); const n = Appli.racine.querySelector('.mn-recherche input'); n.focus(); n.setSelectionRange(pos, pos); } }));
    return el('div', { class: 'mn-ecran' },
      tete('Mes notes'),
      el('div', { class: 'mn-defile' },
        (C.notes || []).length > 3 ? recherche : null,
        notes.length ? el('div', { class: 'mn-notes' }, ...notes.map((n) => el('button', { type: 'button', class: 'mn-carte-note', onclick: () => detailNote(n) },
          el('span', { class: 'mn-note-texte', text: n.texte }), el('span', { class: 'mn-petit', text: quand(n.quand) }))))
          : el('p', { class: 'mn-vide', text: vue.recherche ? 'Aucune note ne contient ces mots.' : 'Aucune note. Touche + ou dis « note que le code du portail est 1234 ».' }),
        (C.notes || []).length >= 50 ? el('p', { class: 'mn-note', text: 'Les 50 plus récentes.' }) : null));
  }

  function nouvelleNote() {
    const champ = el('textarea', { name: 'texte', maxlength: 300, rows: 4, placeholder: 'Le code du portail est 1234…', 'aria-label': 'La note' });
    const d = feuille({ titre: 'Nouvelle note', contenu: [champ, el('button', { type: 'button', class: 'socle-btn plein mn-large', text: 'Noter', onclick: async () => {
      const texte = champ.value.trim();
      if (!texte) { champ.focus(); return; }
      d.close();
      const r = await agir('note_ajouter', { texte });
      if (r) { vue.onglet = 'notes'; Appli.redessiner(); }
    } })] });
    champ.focus();
  }

  function detailNote(n) {
    const d = feuille({ titre: majuscule(quand(n.quand)), contenu: [
      el('p', { class: 'mn-note-pleine', text: n.texte }),
      el('button', { type: 'button', class: 'socle-btn mn-large', text: 'Copier', onclick: async () => {
        try { await navigator.clipboard.writeText(n.texte); toast('Copié.'); } catch { toast('Copie impossible ici.'); }
        d.close();
      } }),
      el('button', { type: 'button', class: 'socle-btn danger mn-large', onclick: async () => {
        d.close();
        if (await confirmer('Effacer cette note ?', 'Effacer')) agir('note_supprimer', { id: n.id });
      } }, icone('poubelle'), 'Effacer la note')] });
  }

  // ======================================== Réglages ========================================
  function reglages() {
    page({ titre: 'Réglages', contenu: () => [
      Appli.olympe ? el('a', { class: 'socle-btn mn-large', href: './' }, icone('olympe'), 'Retour à Olympe') : null,
      ...Appli.appareils('mn-h2'),
      el('h2', { class: 'mn-h2', text: 'Apparence' }),
      el('div', { class: 'mn-segments' }, ...[['auto', 'Automatique'], ['clair', 'Clair'], ['sombre', 'Sombre']].map(([k, t]) => el('button', {
        type: 'button', role: 'radio', 'aria-checked': String(Appli.theme.lire() === k), class: Appli.theme.lire() === k ? 'on' : '', text: t,
        onclick: () => { Appli.theme.changer(k); Appli.redessiner(); } }))),
      el('h2', { class: 'mn-h2', text: 'Notes' }),
      el('button', { type: 'button', class: 'socle-btn danger mn-large', disabled: !(C.notes || []).length, onclick: async () => {
        if (await confirmer(`Effacer tes ${(C.notes || []).length} notes ?`, 'Tout effacer')) agir('notes_effacer', { confirme: true }).then((r) => r && toast(r.reponse));
      } }, icone('balai'), 'Effacer toutes les notes'),
      el('p', { class: 'mn-petit centre', text: 'Mnémosyne · le carnet · une subordonnée d’Olympe' }),
    ] });
  }

  // ======================================== Barre du bas et racine ========================================
  function barre() {
    const onglet = (k, ic, label) => el('button', { type: 'button', class: `mn-onglet${vue.onglet === k ? ' on' : ''}`, 'aria-label': label, title: label,
      'aria-current': vue.onglet === k ? 'page' : null, onclick: () => { vue.onglet = k; vue.ouverte = null; Appli.redessiner(); } }, icone(ic));
    const ajouter = vue.onglet === 'notes' ? ['Nouvelle note', nouvelleNote] : vue.ouverte
      ? ['Ajouter à la liste', () => Appli.racine.querySelector('.mn-ajout input')?.focus()] : ['Nouvelle liste', nouvelleListe];
    return el('nav', { class: 'mn-barre-bas', 'aria-label': 'Mnémosyne' },
      el('button', { type: 'button', class: 'mn-rond plein', 'aria-label': ajouter[0], title: ajouter[0], onclick: ajouter[1] }, icone('plus')),
      el('div', { class: 'mn-capsule' }, onglet('listes', 'listes', 'Mes listes'), onglet('notes', 'notes', 'Mes notes')));
  }

  function dessiner(etat) {
    C = etat.carnet;
    if (!C) { Appli.racine.replaceChildren(el('p', { class: 'socle-attente', text: 'Mnémosyne n’est pas chargée.' })); return; }
    const ouverte = vue.onglet === 'listes' && vue.ouverte ? (C.listes || []).find((l) => l.nom === vue.ouverte) : null;
    if (vue.ouverte && !ouverte) vue.ouverte = null;                         // supprimée ailleurs
    const cle = `${vue.onglet}:${vue.ouverte || ''}`;
    const memeEcran = Appli.racine.dataset.ecran === cle;
    const garde = Appli.racine.querySelector('.mn-defile');
    const defilement = garde ? garde.scrollTop : 0;
    const ecran = vue.onglet === 'notes' ? ecranNotes() : ouverte ? ecranListe(ouverte) : ecranListes();
    Appli.racine.replaceChildren(ecran, barre());
    Appli.racine.dataset.ecran = cle;
    const nouveau = Appli.racine.querySelector('.mn-defile');
    if (nouveau && memeEcran) nouveau.scrollTop = defilement;
    if (refocus) { refocus = false; Appli.racine.querySelector('.mn-ajout input')?.focus(); }
  }

  // Retour du téléphone sur une liste ouverte : revenir à toutes les listes
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && vue.ouverte && !document.querySelector('.socle-page, dialog[open]')) { vue.ouverte = null; Appli.redessiner(); }
  });
  Appli.demarrer({ donnees: (etat) => etat.carnet, dessiner });
})();
