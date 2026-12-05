// Carte de Mnémosyne : tes listes (courses, à faire…) et tes notes.
// Chargée par Iris (olympe/web/static/app.js). Voir « Le contrat d'une carte » dans app.js.

'use strict';

(() => {
  const { el, agir: act, majuscule: capitalize } = Iris;
  let choisie = null;              // la liste touchée dans les onglets (sinon : celle dont on parle)
  let derniereVue = null;          // la « dernière » du serveur : si elle change, on la suit
  let refocus = null;              // après un ajout, on remet le curseur dans le bon champ

  const morceaux = (texte) => texte.split(/\s*,\s*|\s+et\s+/).map((t) => t.trim()).filter(Boolean);

  function champAjout(id, placeholder, envoyer) {
    const input = el('input', { id, type: 'text', maxlength: 300, placeholder, class: 'carnet-saisie',
      'aria-label': placeholder });
    const valider = () => {
      const v = input.value.trim();
      if (!v) return;
      input.value = '';
      refocus = id;
      envoyer(v);
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); valider(); } });
    return el('div', { class: 'carnet-ajout' }, input,
      el('button', { class: 'btn small', type: 'button', text: 'Ajouter', onclick: valider }));
  }

  function nouvelleListe() {
    Iris.fenetre({
      titre: 'Nouvelle liste',
      contenu: [Iris.champ('Nom', { name: 'nom', type: 'text', required: true, maxlength: 40, placeholder: 'cadeaux de Noël' })],
      texteValider: 'Créer',
      valider: async (form) => {
        const nom = form.elements.nom.value.trim();
        await act('liste_creer', { liste: nom });
        choisie = nom.toLowerCase();
        return true;
      },
    });
  }

  function blocListes(c) {
    const listes = c.listes || [];
    if (c.derniere !== derniereVue) { derniereVue = c.derniere; choisie = null; }
    const nom = listes.some((l) => l.nom === choisie) ? choisie : c.derniere;
    const liste = listes.find((l) => l.nom === nom) || listes[0];
    if (!liste) return null;
    const restants = (l) => l.items.filter((i) => !i.coche).length;
    const onglets = el('div', { class: 'carnet-onglets', role: 'tablist' },
      ...listes.map((l) => el('button', { type: 'button', role: 'tab', class: `chip${l.nom === liste.nom ? ' on' : ''}`,
        'aria-selected': String(l.nom === liste.nom), text: `${capitalize(l.nom)}${restants(l) ? ` · ${restants(l)}` : ''}`,
        onclick: () => { choisie = l.nom; } })),   // la carte se redessine au tour suivant (1 s)
      el('button', { type: 'button', class: 'chip', text: '+ Liste', title: 'Nouvelle liste', onclick: nouvelleListe }));
    const items = liste.items.length ? el('ul', { class: 'carnet-items' }, ...liste.items.map((i) => el('li', { class: i.coche ? 'coche' : '' },
      el('label', { class: 'champ-case' },
        el('input', { type: 'checkbox', checked: i.coche,
          onchange: (e) => act('liste_cocher', { liste: liste.nom, elements: [i.texte], coche: e.target.checked }) }),
        el('span', { text: i.texte })),
      el('button', { type: 'button', class: 'btn ghost small', text: '✕', title: 'Enlever', 'aria-label': `Enlever ${i.texte}`,
        onclick: () => act('liste_retirer', { liste: liste.nom, elements: [i.texte] }) }))))
      : el('p', { class: 'empty-note', text: 'Liste vide.' });
    const supprimer = el('button', { type: 'button', class: 'btn ghost small', text: 'Supprimer la liste', onclick: () => {
      if (supprimer.dataset.sur !== '1') { supprimer.dataset.sur = '1'; supprimer.textContent = 'Confirmer la suppression'; return; }
      act('liste_supprimer', { liste: liste.nom, confirme: true });
      choisie = null;
    } });
    return el('section', { class: 'carnet-bloc' }, onglets,
      champAjout('carnet-liste', `Ajouter à « ${liste.nom} » (lait, œufs…)`,
        (v) => act('liste_ajouter', { liste: liste.nom, elements: morceaux(v) })),
      items,
      el('div', { class: 'carnet-actions' },
        liste.items.some((i) => i.coche) ? el('button', { type: 'button', class: 'btn ghost small', text: 'Enlever les cochés',
          onclick: () => act('liste_vider', { liste: liste.nom, coches: true }) }) : null,
        supprimer));
  }

  function blocNotes(c) {
    const notes = c.notes || [];
    return el('section', { class: 'carnet-bloc' },
      el('p', { class: 'section-title', text: 'Notes' }),
      champAjout('carnet-note', 'Nouvelle note…', (v) => act('note_ajouter', { texte: v })),
      notes.length ? el('ul', { class: 'carnet-notes' }, ...notes.map((n) => el('li', {},
        el('span', { class: 'carnet-note-texte', text: n.texte }),
        el('span', { class: 'carnet-note-date', text: new Date(n.quand).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) }),
        el('button', { type: 'button', class: 'btn ghost small', text: '✕', 'aria-label': `Effacer la note ${n.texte}`,
          onclick: () => act('note_supprimer', { id: n.id }) }))))
        : el('p', { class: 'empty-note', text: 'Aucune note. Dis par exemple « note que… ».' }));
  }

  function dessiner(s) {
    const c = s.carnet || {};
    if (refocus) {
      const id = refocus;
      refocus = null;
      setTimeout(() => document.getElementById(id)?.focus(), 0);
    }
    return [blocListes(c), blocNotes(c),
      el('div', { class: 'generic-actions' },
        el('button', { class: 'btn', type: 'button', text: 'Ouvrir le carnet', onclick: () => Iris.ouvrirAppli('mnemosyne') }))].filter(Boolean);
  }

  Iris.carte('mnemosyne', {
    titre: 'Mes listes',
    donnees: (s) => [s.carnet, choisie],
    dessiner,
    montrer: (e) => /^(liste|listes|note|notes)_/.test(e.intent || ''),
    ordre: 40,
    tuile: (s, f) => {
      const courses = ((s.carnet || {}).listes || []).find((l) => l.nom === 'courses');
      const n = courses ? courses.items.filter((i) => !i.coche).length : 0;
      if (!n || f.god === 'mnemosyne') return null;
      return Iris.tuile('mnemosyne', null, el('span', { class: 'tile-line' },
        el('span', { text: `Courses : ${n} article${n > 1 ? 's' : ''}` })));
    },
  });
})();
