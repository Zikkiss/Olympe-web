// Carte d'Hermès : tes messageries (mail, SMS…), les messages reçus, les envois en attente et tes contacts.
// Chargée par Iris (olympe/web/static/app.js). Voir « Le contrat d'une carte » dans app.js.
// Rien ne part sans le bouton « Envoyer » d'un message en attente (ou un « oui » dit à Olympe).

'use strict';

(() => {
  const { el, agir: act, fenetre, champ } = Iris;

  const heure = (iso, aujourdhui) => (iso.slice(0, 10) === aujourdhui
    ? `${Number(iso.slice(11, 13))} h ${iso.slice(14, 16)}`
    : `${Number(iso.slice(8, 10))}/${Number(iso.slice(5, 7))}`);

  function zoneTexte(nom, etiquette, requis = true) {
    return el('div', { class: 'champ' },
      el('label', { for: `champ-${nom}`, text: etiquette }),
      el('textarea', { id: `champ-${nom}`, name: nom, rows: 4, maxlength: 2000, required: requis, class: 'hermes-texte' }));
  }

  function nouveauMessage(h, a = '') {
    const canaux = h.connecteurs || [];
    fenetre({
      titre: 'Nouveau message',
      intro: 'Il sera préparé, puis envoyé seulement quand tu touches « Envoyer ».',
      contenu: [
        champ('À', { name: 'a', type: 'text', required: true, value: a, list: 'hermes-contacts',
          placeholder: 'Léa, 06 12 34 56 78 ou lea@exemple.fr' }),
        el('datalist', { id: 'hermes-contacts' }, ...(h.contacts || []).map((c) => el('option', { value: c.nom }))),
        el('div', { class: 'champ' }, el('label', { for: 'champ-canal', text: 'Par' }),
          el('select', { id: 'champ-canal', name: 'canal', class: 'champ-select' },
            el('option', { value: '', text: 'Au choix (selon le contact)' }),
            ...canaux.map((c) => el('option', { value: c.nom, text: c.titre })))),
        champ('Objet (mail)', { name: 'objet', type: 'text', maxlength: 120 }),
        zoneTexte('texte', 'Message'),
      ],
      texteValider: 'Préparer',
      valider: async (form) => {
        const params = { a: form.elements.a.value.trim(), texte: form.elements.texte.value.trim() };
        if (form.elements.canal.value) params.canal = form.elements.canal.value;
        if (form.elements.objet.value.trim()) params.objet = form.elements.objet.value.trim();
        await act('hermes_envoyer', params);
        return true;
      },
    });
  }

  function repondre(m) {
    fenetre({
      titre: `Répondre à ${m.nom}`,
      intro: m.objet ? `Re : ${m.objet}` : null,
      contenu: [zoneTexte('texte', 'Réponse')],
      texteValider: 'Préparer',
      valider: async (form) => { await act('hermes_repondre', { cle: m.cle, texte: form.elements.texte.value.trim() }); return true; },
    });
  }

  function nouveauContact() {
    fenetre({
      titre: 'Nouveau contact',
      contenu: [
        champ('Nom', { name: 'nom', type: 'text', required: true, maxlength: 60, placeholder: 'Léa' }),
        champ('Téléphone', { name: 'numero', type: 'tel', placeholder: '06 12 34 56 78' }),
        champ('Mail', { name: 'mail', type: 'email', placeholder: 'lea@exemple.fr' }),
      ],
      texteValider: 'Enregistrer',
      valider: async (form) => {
        const params = { nom: form.elements.nom.value.trim() };
        if (form.elements.numero.value.trim()) params.numero = form.elements.numero.value.trim();
        if (form.elements.mail.value.trim()) params.mail = form.elements.mail.value.trim();
        await act('hermes_contact', params);
        return true;
      },
    });
  }

  function dessiner(s) {
    const h = s.hermes || {};
    const canaux = h.connecteurs || [];
    const etat = canaux.length
      ? el('ul', { class: 'hermes-canaux' }, ...canaux.map((c) => el('li', { class: c.erreur ? 'erreur' : '' },
        el('span', { class: 'hermes-canal', text: c.titre }),
        el('span', { text: c.erreur ? c.erreur : (c.maj ? `relevé à ${Number(c.maj.slice(0, 2))} h ${c.maj.slice(3)}` : 'relié') }))))
      : el('p', { class: 'empty-note', text: 'Aucune messagerie reliée : ajoute tes réglages mail ou SMS dans .env (voir README, « Hermès »), puis redémarre Olympe.' });

    const attente = (h.en_attente || []).length ? el('section', { class: 'hermes-attente' },
      el('p', { class: 'section-title', text: 'À envoyer' }),
      ...h.en_attente.map((e) => el('div', { class: 'hermes-envoi' },
        el('p', {}, el('strong', { text: `À ${e.nom}` }), el('span', { class: 'hermes-canal', text: e.canal.toUpperCase() })),
        e.objet ? el('p', { class: 'hermes-objet', text: e.objet }) : null,
        el('p', { class: 'hermes-corps', text: e.texte }),
        el('div', { class: 'generic-actions' },
          el('button', { class: 'btn primary small', type: 'button', text: 'Envoyer', onclick: () => act('hermes_confirmer', { envoi: e.id }) }),
          el('button', { class: 'btn ghost small', type: 'button', text: 'Annuler',
            onclick: () => act('hermes_confirmer', { envoi: e.id, annuler: true }) }))))) : null;

    const boutons = el('div', { class: 'generic-actions' },
      el('button', { class: 'btn primary', type: 'button', text: h.non_lus ? `Lire (${h.non_lus} non lu${h.non_lus > 1 ? 's' : ''})` : 'Mes messages',
        onclick: () => act('hermes_lire', {}) }),
      canaux.length ? el('button', { class: 'btn', type: 'button', text: 'Nouveau message', onclick: () => nouveauMessage(h) }) : null,
      el('label', { class: 'champ-case' },
        el('input', { type: 'checkbox', checked: Boolean(h.annonces), onchange: (e) => act('hermes_annonces', { actif: e.target.checked }) }),
        el('span', { text: 'Annoncer les nouveaux messages (sauf la nuit)' })));

    const messages = (h.messages || []).length
      ? el('ul', { class: 'hermes-messages' }, ...h.messages.map((m) => el('li', { class: m.lu ? '' : 'non-lu' },
        el('div', { class: 'hermes-tete' },
          el('span', { class: 'hermes-canal', text: m.canal.toUpperCase() }),
          el('strong', { class: 'hermes-de', text: m.nom }),
          el('span', { class: 'hermes-heure', text: heure(m.quand, h.aujourdhui) })),
        m.objet ? el('p', { class: 'hermes-objet', text: m.objet }) : null,
        el('p', { class: 'hermes-corps', text: m.texte }),
        el('button', { class: 'btn ghost small', type: 'button', text: 'Répondre', onclick: () => repondre(m) }))))
      : el('p', { class: 'empty-note', text: 'Aucun message reçu pour l’instant.' });

    const contacts = el('section', { class: 'hermes-contacts' },
      el('p', { class: 'section-title', text: 'Contacts' }),
      (h.contacts || []).length ? el('ul', {}, ...h.contacts.map((c) => el('li', {},
        el('strong', { text: c.nom }),
        el('span', { text: [c.sms, c.mail].filter(Boolean).join(' · ') }),
        canaux.length ? el('button', { class: 'btn ghost small', type: 'button', text: 'Écrire', onclick: () => nouveauMessage(h, c.nom) }) : null,
        el('button', { class: 'btn ghost small', type: 'button', text: '✕', 'aria-label': `Supprimer ${c.nom}`,
          onclick: () => act('hermes_oublier', { nom: c.nom }) }))))
        : el('p', { class: 'empty-note', text: 'Dis « ajoute Léa au 06 12 34 56 78 dans mes contacts », ou :' }),
      el('button', { class: 'btn small', type: 'button', text: '+ Contact', onclick: nouveauContact }));

    return [etat, attente, boutons, messages, contacts,
      el('div', { class: 'generic-actions' },
        el('button', { class: 'btn', type: 'button', text: 'Ouvrir Hermès', onclick: () => Iris.ouvrirAppli('hermes') }))];
  }

  Iris.carte('hermes', {
    titre: 'Messages',
    donnees: (s) => [s.hermes],
    dessiner,
    ordre: 15,
  });
})();
