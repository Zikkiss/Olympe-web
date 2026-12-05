// Carte d'Athéna : les dernières questions, calculs et conversions.
// Chargée par Iris (olympe/web/static/app.js). Voir « Le contrat d'une carte » dans app.js.

'use strict';

(() => {
  const { el } = Iris;
  const SORTES = { question: 'Question', calcul: 'Calcul', conversion: 'Conversion' };

  function dessiner(s) {
    const a = s.athena || {};
    const historique = a.historique || [];
    const etat = el('p', { class: 'athena-ia', text: a.ia
      ? `Questions générales : ${a.ia}. Calculs et conversions : sur place.`
      : 'Pas d’IA : seulement calculs et conversions (lance Olympe avec --llm groq ou ollama).' });
    if (!historique.length) {
      return [etat, el('p', { class: 'empty-note', text: 'Pose une question : « c’est quoi un trou noir ? », '
        + '« combien font 12 fois 7 ? », « convertis 10 km en miles ».' })];
    }
    return [etat, el('ul', { class: 'athena-liste' }, ...historique.map((h) => el('li', { class: `athena-s-${h.sorte}` },
      el('span', { class: 'athena-sorte', text: SORTES[h.sorte] || h.sorte }),
      el('p', { class: 'athena-question', text: h.question }),
      el('p', { class: 'athena-reponse', text: h.reponse }))))];
  }

  Iris.carte('athena', {
    titre: 'Savoir',
    donnees: (s) => [s.athena],
    dessiner,
    ordre: 85,
  });
})();
