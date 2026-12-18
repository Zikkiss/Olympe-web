// Carte de Chronos, chargée par Iris (olympe/web/static/app.js) si Chronos est chargé.
// Voir « Le contrat d'une carte » dans app.js. Tout est dans une fonction : les noms
// ci-dessous ne gênent pas ceux des autres dieux.

'use strict';

(() => {
  const {
    el, icone: godIcon, trait: stroke, agir: act, majuscule: capitalize, pourcent: percent,
    guillemets: quote, deuxChiffres: pad2, NBSP, NARROW_NBSP, SVG_NS,
  } = Iris;

  // ---- Chronos : minuteurs, rappels, heure -----------------------------------------------

  const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

  /** 200 s -> « 3:20 » ; 3700 s -> « 1:01:40 » */
  function clock(totalSeconds) {
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    return h > 0 ? `${h}:${pad2(m)}:${pad2(s)}` : `${m}:${pad2(s)}`;
  }

  function drawChronos(state, focus) {
    if (focus.intent === 'get_time' || focus.intent === 'get_date') {
      const now = new Date();
      return [el('div', { class: 'clock' },
        el('span', { class: 'time', text: `${now.getHours()}:${pad2(now.getMinutes())}` }),
        el('span', { class: 'date', text: `${capitalize(JOURS[now.getDay()])} ${now.getDate()} ${MOIS[now.getMonth()]} ${now.getFullYear()}` }))];
    }
    const timers = state.timers || [];
    const reminders = state.reminders || [];
    const parts = [];
    parts.push(el('h3', { class: 'section-title' }, 'Minuteurs', timers.length
      ? el('button', { class: 'btn ghost', type: 'button', text: 'Tout annuler', onclick: () => act('cancel_timers') }) : null));
    parts.push(timers.length
      ? el('div', { class: 'timers' }, ...timers.map((t) => el('div', { class: 'timer-card' },
        el('span', { class: 'god', text: t.label }),
        el('span', { class: 'left', text: clock(t.remaining_s) }),
        el('div', { class: 'bar' }, el('span', { style: { width: `${100 - (100 * t.remaining_s) / (t.total_s || 1)}%` } })))))
      : el('p', { class: 'empty-note', text: `Aucun minuteur. Dis par exemple ${quote('minuteur de 5 minutes')}.` }));
    parts.push(el('h3', { class: 'section-title' }, 'Rappels et réveils', reminders.length
      ? el('button', { class: 'btn ghost', type: 'button', text: 'Tout annuler', onclick: () => act('cancel_reminders') }) : null));
    parts.push(reminders.length
      ? el('ul', { class: 'list' }, ...reminders.map((r) => el('li', {},
        el('span', { class: 'when', text: r.when }), el('span', { text: capitalize(r.label) }))))
      : el('p', { class: 'empty-note', text: `Aucun rappel. Dis par exemple ${quote('rappelle-moi dans 10 minutes d’appeler Paul')}.` }));
    return parts;
  }

  Iris.carte('chronos', {
    titre: 'Le temps',
    icone: 'chronos-sablier',
    donnees: (s, f) => [s.timers, s.reminders, f.intent, new Date().getSeconds()],
    dessiner: drawChronos,
    ordre: 20,
    tuile: (s) => {
      const timers = s.timers || [];
      const reminders = s.reminders || [];
      if (!timers.length && !reminders.length) return null;
      return Iris.tuile('chronos', null,
        timers.length ? el('span', { class: 'tile-line' }, el('span', { text: timers[0].label }), el('span', { class: 'big-num', text: clock(timers[0].remaining_s) })) : null,
        timers.length > 1 ? el('span', { class: 'sub', text: `et ${timers.length - 1} autre${timers.length > 2 ? 's' : ''}` }) : null,
        reminders.length ? el('span', { class: 'tile-line' }, el('span', { class: 'sub', text: capitalize(reminders[0].label) }), el('span', { class: 'sub', text: reminders[0].when })) : null);
    },
  });
})();
