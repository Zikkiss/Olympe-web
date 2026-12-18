// Arès dans Olympe : un résumé du jour et le bouton qui ouvre l'appli Arès (appli.js), telle quelle.
// À la voix : « lance ma séance », « j'ai fini ma séance », « j'ai mangé… », « j'ai bu un verre d'eau ».

'use strict';

(() => {
  const { el, agir } = Iris;
  const hm = (iso) => iso.slice(11, 16).replace(':', ' h ').replace(' h 00', ' h');

  function dessiner(etat) {
    const s = etat.sport;
    if (!s) return [];
    const jour = s.aujourdhui;
    const seances = s.seances.filter((x) => x.debut.slice(0, 10) === jour);
    const kcal = s.repas.filter((r) => r.date === jour).reduce((n, r) => n + (r.kcal * r.grammes) / 100, 0);
    const eau = s.eau[jour] || 0;
    const prochaine = s.seances.find((x) => x.id === s.prochaine);
    const ligne = (titre, valeur) => el('li', {}, el('span', { class: 'ar-c-petit', text: titre }), el('strong', { text: valeur }));
    return [el('div', { class: 'ar-c' },
      el('ul', { class: 'ar-c-chiffres' },
        ligne('Séances du jour', `${seances.filter((x) => x.faite).length}/${seances.length}`),
        ligne('Calories', `${Math.round(kcal)} / ${s.objectif_kcal}`),
        ligne('Eau', `${(eau / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} / ${(s.reglages.eau / 1000).toLocaleString('fr-FR')} L`)),
      prochaine ? el('p', { class: 'ar-c-prochaine', text: `Prochaine séance : ${prochaine.titre}, ${prochaine.debut.slice(0, 10) === jour ? 'aujourd’hui' : new Date(`${prochaine.debut.slice(0, 10)}T12:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric' })} à ${hm(prochaine.debut)}` }) : null,
      el('div', { class: 'ar-c-actions' },
        el('button', { type: 'button', class: 'btn primary', text: 'Ouvrir Arès', onclick: () => Iris.ouvrirAppli('ares') }),
        el('button', { type: 'button', class: 'btn ghost', text: '+ 250 ml d’eau', onclick: () => agir('ares_eau', { ml: 250 }) })))];
  }

  Iris.carte('ares', {
    titre: 'Sport',
    donnees: (etat) => [etat.sport && [etat.sport.seances, etat.sport.repas, etat.sport.eau, etat.sport.prochaine]],
    dessiner,
    ordre: 55,
    tuile: (etat, f) => {
      const s = etat.sport;
      if (!s || f.god === 'ares') return null;
      const x = s.seances.find((y) => y.id === s.prochaine);
      if (!x || x.debut.slice(0, 10) !== s.aujourdhui) return null;
      return Iris.tuile('ares', null, el('span', { class: 'tile-line' }, el('span', { text: x.titre }), el('span', { class: 'sub', text: hm(x.debut) })));
    },
  });
})();
