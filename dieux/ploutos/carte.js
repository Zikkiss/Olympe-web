// Ploutos dans Olympe : où en est le mois, et le bouton qui ouvre l'appli Ploutos (appli.js), telle quelle.
// À la voix : « j'ai dépensé 12 € en courses », « j'ai reçu 300 € », « il me reste combien ? »,
// « mes dépenses du mois », « annule la dernière dépense ».

'use strict';

(() => {
  const { el } = Iris;
  const euros = (v) => (Math.abs(v - Math.round(v)) < 0.005
    ? `${Math.round(v).toLocaleString('fr-FR')} €`
    : `${v.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`);
  const pourcent = (v, max) => Math.min(100, Math.round((100 * v) / max));

  function barre(depense, budget) {
    const p = budget ? pourcent(depense, budget) : 0;
    return el('div', { class: `budget-barre${p >= 100 ? ' depasse' : p >= 80 ? ' alerte' : ''}`,
      role: 'img', 'aria-label': budget ? `${p} % du budget` : 'pas de budget' },
    el('span', { style: { width: `${budget ? p : 0}%` } }));
  }

  function dessiner(etat) {
    const b = etat.budget;
    if (!b) return [];
    const reste = b.budget ? b.budget - b.depense : null;
    const ligne = (titre, valeur) => el('li', {}, el('span', { class: 'pl-c-petit', text: titre }), el('strong', { text: valeur }));
    return [el('div', { class: 'pl-c' },
      el('ul', { class: 'pl-c-chiffres' },
        ligne('Dépensé ce mois-ci', euros(b.depense)),
        ligne(reste == null ? 'Budget' : reste >= 0 ? 'Il reste' : 'Dépassé de', reste == null ? '—' : euros(Math.abs(reste))),
        ligne('Reçu', euros(b.revenus))),
      b.budget ? barre(b.depense, b.budget) : null,
      el('div', { class: 'pl-c-actions' },
        el('button', { type: 'button', class: 'btn primary', text: 'Ouvrir Ploutos', onclick: () => Iris.ouvrirAppli('ploutos') })))];
  }

  Iris.carte('ploutos', {
    titre: 'Budget',
    donnees: (s) => [s.budget && [s.budget.depense, s.budget.revenus, s.budget.budget]],
    dessiner,
    ordre: 60,
    tuile: (s, f) => {
      const b = s.budget;
      if (!b || !b.budget || f.god === 'ploutos') return null;
      return Iris.tuile('ploutos', null, el('span', { class: 'tile-line' },
        el('span', { text: `${euros(b.depense)} / ${euros(b.budget)}` }),
        el('span', { class: 'sub', text: `${pourcent(b.depense, b.budget)} %` })), barre(b.depense, b.budget));
    },
  });
})();
