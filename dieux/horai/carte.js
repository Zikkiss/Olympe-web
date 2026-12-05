// Carte d'Hôrai, chargée par Iris (olympe/web/static/app.js) si Hôrai est chargé.
// Voir « Le contrat d'une carte » dans app.js. Le résumé : une ligne par dieu, avec son icône ;
// puis l'agenda des 14 prochains jours (rendez-vous dictés et Google Agenda).

'use strict';

(() => {
  const { el, icone: godIcon, agir: act, majuscule: capitalize } = Iris;

  const JOUR = { weekday: 'long', day: 'numeric', month: 'long' };

  function agenda(h) {
    const rdv = h.agenda || [];
    const g = h.google || {};
    const parJour = new Map();
    for (const r of rdv) {
      const j = r.debut.slice(0, 10);
      if (!parJour.has(j)) parJour.set(j, []);
      parJour.get(j).push(r);
    }
    const etat = !g.actif ? 'Google Agenda : non relié (adresse iCal secrète dans .env, voir README).'
      : g.erreur ? `Google Agenda : ${g.erreur}`
        : g.maj ? `Google Agenda lu à ${Number(g.maj.slice(0, 2))} h ${g.maj.slice(3)}.` : 'Google Agenda : lecture en cours…';
    return el('section', { class: 'horai-agenda' },
      el('p', { class: 'section-title', text: 'Agenda' }),
      parJour.size ? el('div', { class: 'horai-jours' }, ...[...parJour].map(([j, liste]) => el('div', {},
        el('p', { class: 'horai-jour', text: capitalize(new Date(`${j}T12:00:00`).toLocaleDateString('fr-FR', JOUR)) }),
        el('ul', { class: 'horai-rdv' }, ...liste.map((r) => el('li', {},
          el('span', { class: 'horai-heure', text: r.heure ? `${Number(r.debut.slice(11, 13))} h ${r.debut.slice(14, 16)}` : 'Journée' }),
          el('span', { class: 'horai-quoi', text: r.titre }),
          r.source === 'google'
            ? el('span', { class: 'horai-source', text: 'Google' })
            : el('button', { type: 'button', class: 'btn ghost small', text: '✕', 'aria-label': `Retirer ${r.titre}`,
              onclick: () => act('agenda_annuler', { id: r.id }) })))))))
        : el('p', { class: 'empty-note', text: 'Rien dans les 14 prochains jours. Dis par exemple « dentiste jeudi à 14 h à mon agenda ».' }),
      el('p', { class: 'horai-google', text: etat }));
  }

  function dessiner(s) {
    const h = s.horai || {};
    const d = h.dernier;
    const boutons = el('div', { class: 'generic-actions' },
      el('button', { class: 'btn primary', type: 'button', text: 'Ma journée',
        onclick: () => act('horai_resume', { jour: "aujourd'hui" }) }),
      el('button', { class: 'btn', type: 'button', text: 'Demain',
        onclick: () => act('horai_resume', { jour: 'demain' }) }),
      el('label', { class: 'champ-case horai-auto' },
        el('input', { type: 'checkbox', checked: Boolean(h.auto),
          onchange: (e) => act('horai_auto', { actif: e.target.checked }) }),
        el('span', { text: 'Le dire tout seul le matin, après le réveil' })),
      el('button', { class: 'btn', type: 'button', text: 'Ouvrir Hôrai', onclick: () => Iris.ouvrirAppli('horai') }));
    if (!d) return [el('p', { class: 'empty-note', text: 'Demande « quoi de prévu aujourd’hui ? » ou touche « Ma journée ».' }), boutons, agenda(h)];
    const jour = new Date(`${d.jour}T12:00:00`).toLocaleDateString('fr-FR', JOUR);
    return [
      el('p', { class: 'section-title', text: `${capitalize(jour)} · résumé de ${Number(d.quand.slice(0, 2))} h ${d.quand.slice(3)}` }),
      d.parts.length ? el('ul', { class: 'horai-liste' }, ...d.parts.map((p) => el('li', {},
        godIcon(p.dieu), el('div', {}, el('span', { class: 'horai-titre', text: p.titre }),
          el('span', { class: 'horai-texte', text: p.texte })))))
        : el('p', { class: 'empty-note', text: 'Rien de prévu.' }),
      boutons,
      agenda(h),
    ];
  }

  Iris.carte('horai', {
    titre: 'Ma journée',
    donnees: (s) => [s.horai],
    dessiner,
    ordre: 5,
  });
})();
