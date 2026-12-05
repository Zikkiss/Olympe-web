// Carte d'Éris : ton Discord (salons suivis par le bot), les messages reçus, ceux qui te citent,
// les messages en attente d'envoi. Chargée par Iris (olympe/web/static/app.js), voir « Le contrat d'une carte ».
// Rien ne part sans le bouton « Envoyer » d'un message en attente (ou un « oui » dit à Olympe).

'use strict';

(() => {
  const { el, agir: act, fenetre, champ } = Iris;

  const heure = (iso, aujourdhui) => (iso.slice(0, 10) === aujourdhui
    ? `${Number(iso.slice(11, 13))} h ${iso.slice(14, 16)}`
    : `${Number(iso.slice(8, 10))}/${Number(iso.slice(5, 7))}`);

  const MODES = [['mentions', 'Quand on me cite'], ['tout', 'Tout'], ['rien', 'Rien']];

  function zoneTexte(etiquette) {
    return el('div', { class: 'champ' },
      el('label', { for: 'champ-eris-texte', text: etiquette }),
      el('textarea', { id: 'champ-eris-texte', name: 'texte', rows: 4, maxlength: 2000, required: true, class: 'eris-texte' }));
  }

  function nouveauMessage(e, salon = null) {
    const salons = e.salons || [];
    fenetre({
      titre: 'Écrire sur Discord',
      intro: 'Il sera préparé, puis posté seulement quand tu touches « Envoyer ».',
      contenu: [
        el('div', { class: 'champ' }, el('label', { for: 'champ-eris-salon', text: 'Salon' }),
          el('select', { id: 'champ-eris-salon', name: 'salon', class: 'champ-select', required: true },
            ...salons.map((s) => el('option', { value: s.id, text: `#${s.nom} · ${s.serveur}`, selected: salon && s.id === salon })))),
        zoneTexte('Message'),
      ],
      texteValider: 'Préparer',
      valider: async (form) => {
        const s = salons.find((x) => x.id === form.elements.salon.value);
        if (!s) return false;
        await act('eris_envoyer', { salon: s.nom, serveur: s.serveur, texte: form.elements.texte.value.trim() });
        return true;
      },
    });
  }

  function repondre(m) {
    fenetre({
      titre: `Répondre à ${m.nom}`,
      intro: `Dans #${(m.extra || {}).salon_nom || '?'}`,
      contenu: [zoneTexte('Réponse')],
      texteValider: 'Préparer',
      valider: async (form) => { await act('eris_repondre', { cle: m.cle, texte: form.elements.texte.value.trim() }); return true; },
    });
  }

  function dessiner(s) {
    const e = s.eris || {};
    const acces = e.connecteurs || [];
    const etat = acces.length
      ? el('ul', { class: 'eris-etat' }, ...acces.map((c) => el('li', { class: c.erreur ? 'erreur' : '' },
        el('span', { text: c.erreur ? `${c.titre} : ${c.erreur}`
          : `${c.titre} · ${(e.salons || []).length} salon${(e.salons || []).length > 1 ? 's' : ''}`
            + (c.maj ? ` · relevé à ${Number(c.maj.slice(0, 2))} h ${c.maj.slice(3)}` : '') }))))
      : el('p', { class: 'empty-note', text: 'Discord n’est pas relié : crée un bot et mets son jeton dans .env (DISCORD_BOT_TOKEN, voir README, « Éris »), puis redémarre Olympe.' });

    const attente = (e.en_attente || []).length ? el('section', { class: 'eris-attente' },
      el('p', { class: 'section-title', text: 'À envoyer' }),
      ...e.en_attente.map((x) => el('div', { class: 'eris-envoi' },
        el('p', {}, el('strong', { text: x.nom })),
        el('p', { class: 'eris-corps', text: x.texte }),
        el('div', { class: 'generic-actions' },
          el('button', { class: 'btn primary small', type: 'button', text: 'Envoyer', onclick: () => act('eris_confirmer', { envoi: x.id }) }),
          el('button', { class: 'btn ghost small', type: 'button', text: 'Annuler',
            onclick: () => act('eris_confirmer', { envoi: x.id, annuler: true }) }))))) : null;

    const lire = e.non_lus ? `Lire (${e.non_lus} non lu${e.non_lus > 1 ? 's' : ''})` : 'Quoi de neuf ?';
    const boutons = el('div', { class: 'generic-actions' },
      el('button', { class: 'btn primary', type: 'button', text: lire, onclick: () => act('eris_lire', {}) }),
      e.mentions ? el('button', { class: 'btn', type: 'button', text: `Mentions (${e.mentions})`,
        onclick: () => act('eris_lire', { mentions: true }) }) : null,
      acces.length && (e.salons || []).length
        ? el('button', { class: 'btn', type: 'button', text: 'Écrire', onclick: () => nouveauMessage(e) }) : null,
      el('label', { class: 'champ', for: 'champ-eris-mode' },
        el('span', { text: 'Annoncer : ' }),
        el('select', { id: 'champ-eris-mode', class: 'champ-select', onchange: (ev) => act('eris_annonces', { mode: ev.target.value }) },
          ...MODES.map(([v, t]) => el('option', { value: v, text: t, selected: e.mode === v })))));

    const messages = (e.messages || []).length
      ? el('ul', { class: 'eris-messages' }, ...e.messages.map((m) => el('li', { class: m.lu ? '' : 'non-lu' },
        el('div', { class: 'eris-tete' },
          el('span', { class: 'eris-salon', text: `#${(m.extra || {}).salon_nom || '?'}` }),
          el('strong', { class: 'eris-de', text: m.nom }),
          (m.extra || {}).mention ? el('span', { class: 'eris-mention', text: '@toi' }) : null,
          el('span', { class: 'eris-heure', text: heure(m.quand, e.aujourdhui) })),
        el('p', { class: 'eris-corps', text: m.texte }),
        el('button', { class: 'btn ghost small', type: 'button', text: 'Répondre', onclick: () => repondre(m) }))))
      : el('p', { class: 'empty-note', text: 'Aucun message pour l’instant.' });

    return [etat, attente, boutons, messages];
  }

  Iris.carte('eris', {
    titre: 'Discord',
    donnees: (s) => [s.eris],
    dessiner,
    ordre: 16,
  });
})();
