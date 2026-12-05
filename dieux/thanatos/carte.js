// Carte de Thanatos : arrêt d'urgence (ce qui tourne, arrêt total, dieux bloqués, connexions, garde-fou).
// Chargée par Iris (olympe/web/static/app.js). Voir « Le contrat d'une carte » dans app.js.

'use strict';

(() => {
  const { el, agir: act, icone } = Iris;

  const DUREES = [[0, 'jusqu’à ce que je le débloque'], [15 * 60, '15 minutes'], [3600, '1 heure'],
    [3 * 3600, '3 heures'], [12 * 3600, '12 heures'], [86400, '24 heures']];

  function quand(epoch) {
    const d = new Date(epoch * 1000);
    const heure = `${d.getHours()} h ${String(d.getMinutes()).padStart(2, '0')}`;
    return d.toDateString() === new Date().toDateString() ? heure
      : `${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} ${heure}`;
  }

  // Petite fenêtre pour choisir le dieu à bloquer et pour combien de temps
  function bloquer(t) {
    const bloques = new Set((t.bloques || []).map((b) => b.nom));
    const libres = (t.dieux || []).filter((d) => !bloques.has(d.nom));
    if (!libres.length) return;
    Iris.fenetre({
      titre: 'Bloquer un dieu',
      intro: 'Il ne répondra plus (phrases, boutons, routines), et ce qu’il fait en ce moment est arrêté.',
      texteValider: 'Bloquer',
      contenu: [
        el('div', { class: 'champ' }, el('label', { for: 'champ-dieu', text: 'Dieu' }),
          el('select', { id: 'champ-dieu', name: 'dieu', class: 'champ-select' },
            ...libres.map((d) => el('option', { value: d.nom, text: d.titre })))),
        el('div', { class: 'champ' }, el('label', { for: 'champ-duree', text: 'Pendant' }),
          el('select', { id: 'champ-duree', name: 'duree', class: 'champ-select' },
            ...DUREES.map(([v, txt]) => el('option', { value: v, text: txt })))),
      ],
      valider: async (form) => {
        const duree = Number(form.elements.duree.value);
        await act('thanatos_bloquer', duree ? { dieu: form.elements.dieu.value, duree } : { dieu: form.elements.dieu.value });
      },
    });
  }

  function verrouiller() {
    Iris.fenetre({
      titre: 'Verrouiller Olympe ?',
      intro: 'Tous les appareils sont déconnectés, celui-ci compris : il faudra retaper le code PIN. '
        + 'Les codes invités ne marchent plus jusqu’à « Déverrouiller ».',
      texteValider: 'Verrouiller',
      valider: async () => { await act('thanatos_verrouiller', {}); },
    });
  }

  function dessiner(s) {
    const t = s.thanatos || {};
    const bloc = (titre, ...enfants) => el('section', { class: 'thanatos-bloc' }, el('p', { class: 'section-title', text: titre }), ...enfants);
    const enCours = s.en_cours || [];
    const tourne = enCours.length ? el('ul', { class: 'thanatos-liste' }, ...enCours.map((e) => el('li', {},
      icone(e.dieu), el('span', { class: 'thanatos-texte', text: e.texte }),
      el('button', { class: 'btn ghost small', type: 'button', text: 'Arrêter', onclick: () => act('stop', { cle: e.cle }) }))))
      : el('p', { class: 'empty-note', text: 'Rien ne tourne.' });
    const bloques = (t.bloques || []).length ? el('ul', { class: 'thanatos-liste' }, ...t.bloques.map((b) => el('li', {},
      icone(b.nom), el('span', { class: 'thanatos-texte', text: b.fin ? `${b.titre} · jusqu’à ${quand(b.fin)}` : b.titre }),
      el('button', { class: 'btn ghost small', type: 'button', text: 'Débloquer', onclick: () => act('thanatos_debloquer', { dieu: b.nom }) }))))
      : el('p', { class: 'empty-note', text: 'Aucun dieu bloqué.' });
    const connexions = t.acces ? el('div', { class: 'generic-actions' },
      el('button', { class: 'btn ghost', type: 'button', text: 'Déconnecter les autres', onclick: () => act('thanatos_deconnecter', {}) }),
      t.verrouille
        ? el('button', { class: 'btn primary', type: 'button', text: 'Déverrouiller', onclick: () => act('thanatos_deverrouiller', {}) })
        : el('button', { class: 'btn ghost', type: 'button', text: 'Verrouiller', onclick: verrouiller }))
      : el('p', { class: 'empty-note', text: 'Pas de code PIN : l’interface n’est pas protégée (OLYMPE_PIN dans .env).' });
    const journal = (t.journal || []).length ? el('ul', { class: 'thanatos-journal' }, ...t.journal.slice(0, 8).map((e) => el('li',
      { class: e.sorte === 'garde_fou' ? 'alerte' : '' },
      el('span', { class: 'thanatos-quand', text: quand(e.quand) }), el('span', { text: e.texte }))))
      : el('p', { class: 'empty-note', text: 'Rien pour l’instant.' });
    return [
      el('button', { class: 'thanatos-total', type: 'button', onclick: () => act('thanatos_arret_total', {}) },
        el('strong', { text: 'Arrêt total' }),
        el('span', { text: 'Tout ce qui tourne, minuteurs et actions programmées. Réveils et rappels gardés.' })),
      t.verrouille ? el('p', { class: 'thanatos-alerte', role: 'status', text: 'Olympe est verrouillé : codes invités suspendus.' }) : null,
      bloc('En ce moment', tourne),
      bloc('Dieux bloqués', bloques, el('div', { class: 'generic-actions' },
        el('button', { class: 'btn ghost', type: 'button', text: '+ Bloquer un dieu', onclick: () => bloquer(t) }),
        (t.bloques || []).length > 1 ? el('button', { class: 'btn ghost', type: 'button', text: 'Tout débloquer',
          onclick: () => act('thanatos_debloquer', { tout: true }) }) : null)),
      bloc('Connexions', connexions),
      bloc('Garde-fou', el('label', { class: 'champ-case' },
        el('input', { type: 'checkbox', checked: t.garde_fou !== false,
          onchange: (ev) => act('thanatos_garde_fou', { actif: ev.target.checked }) }),
        el('span', { text: 'Couper tout seul une routine qui s’emballe (relancée 5 fois en 2 min, ou 20 ordres en 1 min)' })),
      journal),
    ].filter(Boolean);
  }

  Iris.carte('thanatos', {
    titre: 'Stop',
    donnees: (s) => [s.thanatos, s.en_cours],
    dessiner,
    ordre: 95,
  });
})();
