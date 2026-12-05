// Carte de Zeus, chargée par Iris (olympe/web/static/app.js) si Zeus est chargé.
// Voir « Le contrat d'une carte » dans app.js. Tout est dans une fonction : les noms
// ci-dessous ne gênent pas ceux des autres dieux.

'use strict';

(() => {
  const {
    el, icone: godIcon, trait: stroke, agir: act, majuscule: capitalize, pourcent: percent,
    guillemets: quote, deuxChiffres: pad2, NBSP, NARROW_NBSP, SVG_NS,
  } = Iris;

  // ---- Zeus : bilan, test système et machine ---------------------------------------------
  const TITRES = { test: 'Test système', status: 'Bilan', machine: 'Machine' };
  const DERNIER = { test: 'test', status: 'bilan', machine: 'contrôle de la machine' };

  // ---- Synchronisation des appareils (olympe/coffre) ---------------------------------------
  const ilYa = (t) => {
    const s = Math.max(0, Date.now() / 1000 - t);
    if (s < 60) return 'à l’instant';
    if (s < 3600) return `il y a ${Math.round(s / 60)} min`;
    if (s < 86400) return `il y a ${Math.round(s / 3600)} h`;
    return `le ${new Date(t * 1000).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}`;
  };

  function reglerAppareils(a) {
    Iris.fenetre({
      titre: 'Synchroniser les appareils',
      intro: 'Tes données (budget, listes, rappels, routines…) passent par un dépôt GitHub privé, chiffrées avec '
        + 'ta phrase secrète : chaque appareil y retrouve ce que les autres ont changé, même éteints. '
        + 'Même dépôt et même phrase sur chaque appareil. La phrase n’est pas gardée.',
      texteValider: a.reglee ? 'Relier de nouveau' : 'Relier cet appareil',
      contenu: [
        Iris.champ('Dépôt privé', { name: 'depot', required: true, autocomplete: 'off', placeholder: 'Zikkiss/Olympe-donnees',
          value: a.depot || '' }, null, 'Crée-le sur GitHub, en privé, vide.'),
        Iris.champ('Jeton GitHub', { name: 'jeton', type: 'password', required: true, autocomplete: 'off' }, null,
          'Jeton « fine-grained » limité à ce dépôt, permission « Contents » en lecture et écriture.'),
        Iris.champ('Phrase secrète', { name: 'phrase', type: 'password', required: true, minlength: 8, autocomplete: 'off' }, null,
          'Au moins 8 caractères. Perdue = coffre illisible : garde-la en lieu sûr.'),
        Iris.champ('Nom de cet appareil', { name: 'appareil', autocomplete: 'off', placeholder: 'PC, téléphone…',
          value: a.appareil || '' }),
        a.reglee ? el('button', { type: 'button', class: 'btn ghost', text: 'Arrêter la synchronisation ici',
          onclick: (event) => { act('zeus_synchro_oublier'); event.target.closest('dialog')?.close(); } }) : null,
      ],
      valider: async (form) => {
        const v = (n) => form.elements[n].value.trim();
        await act('zeus_synchro_regler', { depot: v('depot'), jeton: v('jeton'), phrase: form.elements.phrase.value, appareil: v('appareil') });
        return true;
      },
    });
  }

  function blocAppareils(a) {
    if (!a) return null;
    let texte;
    if (!a.reglee) texte = 'Les données restent sur cet appareil.';
    else if (a.en_cours) texte = 'Synchronisation…';
    else if (a.erreur) texte = `Problème : ${a.erreur}`;
    else texte = a.derniere ? `Synchronisé ${ilYa(a.derniere)} (${a.fichiers} fichiers) · ${a.appareil || ''}` : 'Relié au coffre';
    return el('div', { class: `zeus-appareils${a.erreur ? ' ko' : ''}` },
      el('h4', { text: 'Appareils' }),
      el('p', { text: texte }),
      el('div', { class: 'zeus-appareils-actions' },
        a.reglee ? el('button', { class: 'btn', type: 'button', text: 'Synchroniser', onclick: () => act('zeus_synchro') }) : null,
        el('button', { class: 'btn ghost', type: 'button', text: a.reglee ? 'Réglages' : 'Relier cet appareil', onclick: () => reglerAppareils(a) })));
  }

  function drawZeus(state) {
    const appareils = blocAppareils(state.appareils);
    const r = state.system;
    if (!r) return [el('p', { class: 'empty-note', text: `Demande ${quote('tout va bien ?')} ou ${quote('test système')}.` }), appareils];
    const bad = r.items.filter((i) => !i.ok).length;
    const verdict = bad === 0 ? 'Tout va bien' : `${bad} problème${bad > 1 ? 's' : ''}`;
    const when = new Date(r.at * 1000);
    return [
      el('div', { class: bad ? 'verdict bad' : 'verdict' }, el('span', { class: 'mark', text: bad ? '!' : '✓', 'aria-hidden': 'true' }),
        `${TITRES[r.kind] || 'Bilan'} : ${verdict}`,
        el('span', { class: 'god', text: `à ${when.getHours()} h ${pad2(when.getMinutes())}` })),
      el('ul', { class: 'list' }, ...r.items.map((i) => el('li', {},
        el('span', { class: i.ok ? 'ok' : 'ko', text: i.ok ? '✓' : '✗', 'aria-label': i.ok ? 'réussi' : 'problème' }),
        i.name ? el('span', { class: 'name', text: capitalize(i.name) }) : null,
        el('span', { text: i.detail })))),
      el('div', {}, el('button', { class: 'btn', type: 'button', text: r.kind === 'test' ? 'Relancer le test' : 'Lancer le test système', onclick: () => act('self_test') })),
      appareils,
    ];
  }

  Iris.carte('zeus', {
    titre: 'Supervision',
    donnees: (s) => [s.system, s.appareils],
    dessiner: (s) => drawZeus(s).filter(Boolean),
    montrer: (e) => ['self_test', 'system_status', 'zeus_machine', 'zeus_synchro'].includes(e.intent),   // « appareils » : la réponse suffit
    ordre: 50,
    tuile: (s, f) => {
      if (!s.system || f.god === 'zeus' || !s.system.items.some((i) => !i.ok)) return null;
      const bad = s.system.items.filter((i) => !i.ok).length;
      return Iris.tuile('zeus', null, el('span', { class: 'sub', text: `${bad} problème${bad > 1 ? 's' : ''} au dernier ${DERNIER[s.system.kind] || 'bilan'}` }));
    },
  });
})();
