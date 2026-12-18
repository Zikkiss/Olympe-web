// Carte d'Hécate : codes invités, appareils connectés, journal des accès.
// Chargée par Iris (olympe/web/static/app.js). Voir « Le contrat d'une carte » dans app.js.

'use strict';

(() => {
  const { el, agir: act, majuscule: capitalize } = Iris;

  const DUREES = [[3600, '1 heure'], [3 * 3600, '3 heures'], [12 * 3600, '12 heures'], [86400, '24 heures'],
    [3 * 86400, '3 jours'], [7 * 86400, '1 semaine'], [30 * 86400, '30 jours']];

  function quand(epoch) {
    if (!epoch) return '—';
    const d = new Date(epoch * 1000);
    const auj = new Date();
    const memeJour = d.toDateString() === auj.toDateString();
    const heure = `${d.getHours()} h ${String(d.getMinutes()).padStart(2, '0')}`;
    return memeJour ? `aujourd’hui ${heure}` : `${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} ${heure}`;
  }

  function nouveauCode(h) {
    Iris.fenetre({
      titre: 'Nouveau code invité',
      intro: 'Un code à 6 chiffres, à taper sur la page d’Olympe à la place du code PIN. Il n’ouvre que ce que tu coches.',
      texteValider: 'Créer le code',
      contenu: [
        Iris.champ('Pour qui ?', { name: 'nom', type: 'text', maxlength: 30, placeholder: 'Paul', required: true }),
        el('div', { class: 'champ' }, el('label', { for: 'champ-duree', text: 'Valable' }),
          el('select', { id: 'champ-duree', name: 'duree', class: 'champ-select' },
            ...DUREES.map(([v, t]) => el('option', { value: v, text: t, selected: v === 86400 })))),
        el('p', { class: 'fenetre-section', text: 'Peut utiliser' }),
        ...(h.dieux || []).map((d) => el('label', { class: 'champ-case' },
          el('input', { type: 'checkbox', name: 'dieux', value: d.nom, checked: ['helios', 'orphee'].includes(d.nom) }),
          el('span', { text: d.titre }))),
      ],
      valider: async (form) => {
        const dieux = [...form.querySelectorAll('input[name=dieux]:checked')].map((i) => i.value);
        if (!dieux.length) return false;
        await act('hecate_inviter', { nom: form.elements.nom.value.trim(), duree: Number(form.elements.duree.value), dieux });
        return true;
      },
    });
  }

  function dessiner(s) {
    const h = s.hecate || {};
    if (!h.actif) {
      return [el('p', { class: 'empty-note', text: 'Les codes invités ont besoin du code PIN de l’interface, qui n’est pas réglé ici.' })];
    }
    const titres = Object.fromEntries((h.dieux || []).map((d) => [d.nom, d.titre]));
    const bloc = (titre, ...enfants) => el('section', { class: 'hecate-bloc' }, el('p', { class: 'section-title', text: titre }), ...enfants);
    const code = h.nouveau_code ? el('div', { class: 'hecate-code', role: 'status' },
      el('span', { text: `Code de ${h.nouveau_code.nom}` }),
      el('strong', { text: h.nouveau_code.code.replace(/(\d{3})(\d{3})/, '$1 $2') }),
      el('span', { class: 'hecate-aide', text: 'Affiché 10 minutes : note-le ou donne-le maintenant.' })) : null;
    const invites = (h.invites || []).length ? el('ul', { class: 'hecate-liste' }, ...h.invites.map((i) => el('li', {},
      el('div', {}, el('span', { class: 'hecate-nom', text: i.nom }),
        el('span', { class: 'hecate-detail', text: `${i.dieux.map((d) => titres[d] || d).join(', ')} · jusqu’à ${quand(i.expire)}`
          + (i.appareils ? ` · ${i.appareils} appareil${i.appareils > 1 ? 's' : ''}` : '') })),
      el('button', { class: 'btn ghost small', type: 'button', text: 'Révoquer', onclick: () => act('hecate_revoquer', { id: i.id, nom: i.nom }) }))))
      : el('p', { class: 'empty-note', text: 'Aucun code invité.' });
    const appareils = el('ul', { class: 'hecate-liste' }, ...(h.appareils || []).map((a) => el('li', {},
      el('div', {}, el('span', { class: 'hecate-nom', text: a.appareil }),
        el('span', { class: 'hecate-detail', text: `${a.invite ? `invité ${a.invite}` : 'propriétaire'}${a.ip ? ` · ${a.ip}` : ''} · vu ${quand(a.vu)}` })),
      el('button', { class: 'btn ghost small', type: 'button', text: 'Déconnecter', title: 'Il devra retaper un code',
        onclick: () => act('hecate_deconnecter', { id: a.id }) }))));
    const journal = el('ul', { class: 'hecate-journal' }, ...(h.journal || []).slice(0, 15).map((e) => el('li',
      { class: ['code_faux', 'blocage', 'refus'].includes(e.type) ? 'alerte' : '' },
      el('span', { class: 'hecate-quand', text: quand(e.quand) }), el('span', { text: e.texte + (e.ip ? ` (${e.ip})` : '') }))));
    return [
      code,
      bloc('Codes invités', invites, el('div', { class: 'generic-actions' },
        el('button', { class: 'btn primary', type: 'button', text: '+ Code invité', onclick: () => nouveauCode(h) }))),
      bloc('Appareils connectés', appareils),
      bloc('Journal des accès', (h.journal || []).length ? journal : el('p', { class: 'empty-note', text: 'Rien pour l’instant.' })),
    ].filter(Boolean);
  }

  Iris.carte('hecate', {
    titre: 'Accès',
    donnees: (s) => [s.hecate],
    dessiner,
    ordre: 80,
  });
})();
