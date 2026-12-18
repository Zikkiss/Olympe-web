// Hermès, l'appli : les messageries (mail, SMS…), les messages reçus, les envois à confirmer et les contacts.
//
//   Barre du bas : [+ écrire]  [ Messages | Contacts ]   (⚙ Réglages en haut)
//   Messages : à envoyer (Envoyer / Annuler), puis les messages reçus (non lus d'abord marqués), filtre par messagerie ;
//              toucher = le lire en entier (marqué lu) et répondre
//   Contacts : nom, téléphone, mail ; écrire, supprimer, ajouter
//   Rien ne part sans le bouton « Envoyer » (ou un « oui » dit à Olympe).
//
// Tourne seule (--appli hermes, zip) ou ouverte depuis Olympe (static/socle.js).
// Messageries : reliées dans ⚙ Réglages (mail : adresse + mot de passe, serveurs devinés ; SMS : le téléphone).

'use strict';

(() => {
  const { el, svg, agir, page, confirmer, toast, majuscule } = Appli;

  // ---- Icônes au trait ------------------------------------------------------------------------------
  const ICONES = {
    reglages: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
    plume: 'M20 4C13 4 7 9 6 17l-2 3M6 17c5 0 9-2 11-6M9 13c3 0 6-1 8-3', boite: 'M3 13h5l1.5 3h5L16 13h5M5 5h14l2 8v6H3v-6z',
    contacts: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M17 11a3 3 0 1 0 0-6M22 21a6 6 0 0 0-4-5.6',
    envoyer: 'M4 12l16-8-6 16-3-7z', retour: 'M9 14l-5-5 5-5M4 9h10a6 6 0 0 1 0 12h-3', poubelle: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
    plus: 'M12 5v14M5 12h14', olympe: 'M15.4 6.2L3 27h8.3zM16.6 6.2l3.3 11.4 9 9.4z', croix: 'M6 6l12 12M18 6L6 18', mail: 'M3 6h18v12H3zM3 7l9 7 9-7', sms: 'M4 5h16v11H9l-5 4z',
  };
  const icone = (nom) => svg('svg', { viewBox: nom === 'olympe' ? '0 0 32 32' : '0 0 24 24', class: 'ic', 'aria-hidden': 'true' }, svg('path', { d: ICONES[nom] }));
  const boutonIcone = (nom, label, onclick, classe = '') => el('button', { type: 'button', class: `he-ib ${classe}`, 'aria-label': label, title: label, onclick }, icone(nom));

  const quand = (iso) => {
    if (iso.slice(0, 10) === M.aujourdhui) return `${Number(iso.slice(11, 13))} h ${iso.slice(14, 16)}`;
    return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  };
  const initiales = (nom) => nom.replace(/[^\p{L}\p{N} ]/gu, '').split(' ').filter(Boolean).slice(0, 2).map((m) => m[0]).join('').toUpperCase() || '#';
  const teinte = (nom) => [...nom].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 360, 7);
  function avatar(nom) {
    const a = el('span', { class: 'he-avatar', 'aria-hidden': 'true' }, initiales(nom));
    a.style.setProperty('--teinte', String(teinte(nom)));          // une couleur par personne, stable
    return a;
  }
  const titreCanal = (c) => ((M.connecteurs || []).find((x) => x.nom === c) || {}).titre || c.toUpperCase();

  // ---- État de l'appli ---------------------------------------------------------------------------------
  const vue = { onglet: 'messages', filtre: 'tout' };
  let M = null;            // etat.hermes

  function tete(titre, ...droite) {
    return el('header', { class: 'he-tete' },
      Appli.olympe ? el('a', { class: 'he-ib', href: './', 'aria-label': 'Retour à Olympe', title: 'Retour à Olympe' }, icone('olympe')) : null,
      boutonIcone('reglages', 'Réglages', reglages), el('h1', { text: titre }), ...droite);
  }

  // ======================================== MESSAGES ========================================
  function ecranMessages() {
    const canaux = M.connecteurs || [];
    let messages = M.messages || [];
    if (vue.filtre !== 'tout') messages = messages.filter((m) => m.canal === vue.filtre);
    const filtre = (k, t) => el('button', { type: 'button', class: `he-filtre${vue.filtre === k ? ' on' : ''}`, 'aria-pressed': String(vue.filtre === k), text: t,
      onclick: () => { vue.filtre = k; Appli.redessiner(); } });
    return el('div', { class: 'he-ecran' },
      tete(M.non_lus ? `Messages · ${M.non_lus}` : 'Messages'),
      el('div', { class: 'he-defile' },
        canaux.length ? null : pasRelie(),
        ...(M.en_attente || []).map(carteEnvoi),
        canaux.length > 1 ? el('div', { class: 'he-filtres' }, filtre('tout', 'Tout'), ...canaux.map((c) => filtre(c.nom, c.titre))) : null,
        messages.length ? el('div', { class: 'he-liste' }, ...messages.map(ligneMessage))
          : el('p', { class: 'he-vide', text: canaux.length ? 'Aucun message reçu pour l’instant.' : '' }),
        canaux.some((c) => c.erreur) ? el('p', { class: 'he-note erreur', text: canaux.filter((c) => c.erreur).map((c) => `${c.titre} : ${c.erreur}`).join(' · ') }) : null));
  }

  function pasRelie() {
    return el('div', { class: 'he-accueil' },
      el('span', { class: 'he-astre', 'aria-hidden': 'true' }, icone('plume')),
      el('h2', { class: 'he-h2', text: 'Aucune messagerie reliée' }),
      el('p', { class: 'he-petit', text: 'Ton adresse mail et son mot de passe suffisent : Hermès trouve le reste.' }),
      el('button', { type: 'button', class: 'socle-btn plein', onclick: reglages }, icone('mail'), 'Relier ma messagerie'));
  }

  function ligneMessage(m) {
    return el('button', { type: 'button', class: `he-message${m.lu ? '' : ' non-lu'}`, onclick: () => lire(m) },
      avatar(m.nom),
      el('span', { class: 'he-texte' },
        el('span', { class: 'he-ligne1' }, el('span', { class: 'he-nom', text: m.nom }), el('span', { class: 'he-quand', text: quand(m.quand) })),
        m.objet ? el('span', { class: 'he-objet', text: m.objet }) : null,
        el('span', { class: 'he-apercu', text: m.texte })),
      el('span', { class: 'he-canal', title: titreCanal(m.canal) }, icone(m.canal === 'sms' ? 'sms' : 'mail')));
  }

  function carteEnvoi(e) {
    return el('section', { class: 'he-envoi', 'aria-label': `Message à envoyer à ${e.nom}` },
      el('p', { class: 'he-petit' }, el('strong', { text: 'À envoyer' }), ` · ${titreCanal(e.canal)} à ${e.nom}`),
      e.objet ? el('p', { class: 'he-objet', text: e.objet }) : null,
      el('p', { class: 'he-corps', text: e.texte }),
      el('div', { class: 'he-actions' },
        el('button', { type: 'button', class: 'socle-btn plein', onclick: () => agir('hermes_confirmer', { envoi: e.id }).then((r) => r && toast(r.reponse)) }, icone('envoyer'), 'Envoyer'),
        el('button', { type: 'button', class: 'socle-btn', text: 'Annuler', onclick: () => agir('hermes_confirmer', { envoi: e.id, annuler: true }) })));
  }

  function lire(m) {
    if (!m.lu) agir('hermes_vu', { cle: m.cle });
    page({ titre: m.nom, contenu: [
      el('div', { class: 'he-lecture' },
        el('div', { class: 'he-lecture-tete' }, avatar(m.nom), el('div', { class: 'he-texte' },
          el('strong', { text: m.nom }), el('span', { class: 'he-petit', text: `${titreCanal(m.canal)} · ${quand(m.quand)}` }))),
        m.objet ? el('h2', { class: 'he-h2', text: m.objet }) : null,
        el('p', { class: 'he-corps plein', text: m.texte })),
      (M.connecteurs || []).length ? el('button', { type: 'button', class: 'socle-btn plein he-large', onclick: () => ecrire({ repondre: m }) }, icone('retour'), 'Répondre') : null,
    ] });
  }

  /** Écrire (ou répondre) : le message est préparé, puis attend « Envoyer » dans Messages. */
  function ecrire({ a = '', repondre = null } = {}) {
    const canaux = M.connecteurs || [];
    page({ titre: repondre ? `Répondre à ${repondre.nom}` : 'Nouveau message', action: { texte: 'Préparer', faire: async (c) => {
      const f = (n) => c.querySelector(`[name=${n}]`);
      const texte = f('texte').value.trim();
      if (!texte) { toast('Écris le message.'); f('texte').focus(); return false; }
      let r;
      if (repondre) r = await agir('hermes_repondre', { cle: repondre.cle, texte });
      else {
        const params = { a: f('a').value.trim(), texte };
        if (!params.a) { toast('À qui ?'); f('a').focus(); return false; }
        if (f('canal').value) params.canal = f('canal').value;
        if (f('objet') && f('objet').value.trim()) params.objet = f('objet').value.trim();
        r = await agir('hermes_envoyer', params);
      }
      if (!r) return false;
      toast(String(r.reponse).split('?')[0].slice(0, 120));
      vue.onglet = 'messages';
      document.querySelectorAll('.socle-page').forEach((n) => n !== c.closest('.socle-page') && n.querySelector('[aria-label=Retour]').click());
      Appli.redessiner();
      return true;
    } }, contenu: [
      repondre ? el('p', { class: 'he-petit', text: repondre.objet ? `Re : ${repondre.objet}` : `${titreCanal(repondre.canal)} · ${repondre.nom}` }) : [
        el('label', { class: 'he-champ' }, el('span', { text: 'À' }),
          el('input', { type: 'text', name: 'a', value: a, list: 'he-contacts', placeholder: 'Léa, 06 12 34 56 78 ou lea@exemple.fr', autocomplete: 'off' })),
        el('datalist', { id: 'he-contacts' }, ...(M.contacts || []).map((x) => el('option', { value: x.nom }))),
        el('label', { class: 'he-champ' }, el('span', { text: 'Par' }),
          el('select', { name: 'canal' }, el('option', { value: '', text: 'Au choix (selon le contact)' }), ...canaux.map((x) => el('option', { value: x.nom, text: x.titre })))),
        canaux.some((x) => x.nom === 'mail') ? el('label', { class: 'he-champ' }, el('span', { text: 'Objet (mail)' }), el('input', { type: 'text', name: 'objet', maxlength: 120 })) : null,
      ],
      el('label', { class: 'he-champ' }, el('span', { text: 'Message' }), el('textarea', { name: 'texte', rows: 7, maxlength: 2000 })),
      el('p', { class: 'he-note', text: 'Préparé seulement : il part quand tu touches « Envoyer » dans Messages.' }),
    ].flat() });
    requestAnimationFrame(() => document.querySelector(`.socle-page:last-of-type [name=${repondre || a ? 'texte' : 'a'}]`)?.focus());
  }

  // ======================================== CONTACTS ========================================
  function ecranContacts() {
    const contacts = M.contacts || [];
    const peutEcrire = (M.connecteurs || []).length > 0;
    return el('div', { class: 'he-ecran' },
      tete('Contacts', boutonIcone('plus', 'Nouveau contact', () => editeurContact(), 'plein')),
      el('div', { class: 'he-defile' },
        contacts.length ? el('div', { class: 'he-liste' }, ...contacts.map((c) => el('div', { class: 'he-contact' },
          avatar(c.nom),
          el('span', { class: 'he-texte' }, el('span', { class: 'he-nom', text: c.nom }),
            el('span', { class: 'he-petit', text: [c.sms, c.mail].filter(Boolean).join(' · ') || '—' })),
          peutEcrire ? boutonIcone('plume', `Écrire à ${c.nom}`, () => ecrire({ a: c.nom })) : null,
          boutonIcone('poubelle', `Supprimer ${c.nom}`, async () => {
            if (await confirmer(`Supprimer ${c.nom} de tes contacts ?`)) agir('hermes_oublier', { nom: c.nom }).then((r) => r && toast(r.reponse));
          }, 'pale'))))
          : el('p', { class: 'he-vide', text: 'Aucun contact. Touche + ou dis « ajoute Léa au 06 12 34 56 78 dans mes contacts ».' }),
        el('p', { class: 'he-note', text: 'Un contact sert à écrire « à Léa » plutôt qu’à un numéro, et à reconnaître qui t’écrit.' })));
  }

  function editeurContact() {
    page({ titre: 'Nouveau contact', action: { texte: 'Enregistrer', faire: async (c) => {
      const f = (n) => c.querySelector(`[name=${n}]`).value.trim();
      if (!f('nom')) { toast('Indique un nom.'); return false; }
      if (!f('numero') && !f('mail')) { toast('Un téléphone ou un mail.'); return false; }
      const params = { nom: f('nom') };
      if (f('numero')) params.numero = f('numero');
      if (f('mail')) params.mail = f('mail');
      const r = await agir('hermes_contact', params);
      if (r) toast(r.reponse);
      return r !== null;
    } }, contenu: [
      el('label', { class: 'he-champ' }, el('span', { text: 'Nom' }), el('input', { type: 'text', name: 'nom', maxlength: 60, placeholder: 'Léa' })),
      el('label', { class: 'he-champ' }, el('span', { text: 'Téléphone' }), el('input', { type: 'tel', name: 'numero', placeholder: '06 12 34 56 78' })),
      el('label', { class: 'he-champ' }, el('span', { text: 'Mail' }), el('input', { type: 'email', name: 'mail', placeholder: 'lea@exemple.fr' })),
    ] });
    requestAnimationFrame(() => document.querySelector('.socle-page:last-of-type [name=nom]')?.focus());
  }

  // ---- Relier une messagerie (essayée avant d'être gardée) ------------------------------------------
  // Ces messageries refusent le mot de passe habituel : un « mot de passe d'application » se crée ici
  const MDP_APPLI = {
    'gmail.com': 'https://myaccount.google.com/apppasswords', 'googlemail.com': 'https://myaccount.google.com/apppasswords',
    'outlook.com': 'https://account.live.com/proofs/AppPassword', 'outlook.fr': 'https://account.live.com/proofs/AppPassword',
    'hotmail.com': 'https://account.live.com/proofs/AppPassword', 'hotmail.fr': 'https://account.live.com/proofs/AppPassword',
    'live.com': 'https://account.live.com/proofs/AppPassword', 'live.fr': 'https://account.live.com/proofs/AppPassword',
    'yahoo.com': 'https://login.yahoo.com/account/security', 'yahoo.fr': 'https://login.yahoo.com/account/security',
    'icloud.com': 'https://account.apple.com/account/manage', 'me.com': 'https://account.apple.com/account/manage',
  };

  function blocCanal(canal) {
    const c = (M.connecteurs || []).find((x) => x.nom === canal);
    const relie = c ? el('div', { class: `he-contact${c.erreur ? ' erreur' : ''}` },
      el('span', { class: 'he-pastille', 'aria-hidden': 'true' }, icone(canal === 'sms' ? 'sms' : 'mail')),
      el('span', { class: 'he-texte' }, el('span', { class: 'he-nom', text: c.compte || c.titre }),
        el('span', { class: 'he-petit', text: c.erreur || (c.maj ? `relevé à ${Number(c.maj.slice(0, 2))} h ${c.maj.slice(3)}` : 'relié') })),
      boutonIcone('croix', `Délier ${c.titre}`, async () => {
        if (await confirmer(`Délier ${c.titre} de cet appareil ?`, 'Délier')) agir('hermes_relier', { canal, effacer: true }).then((r) => r && toast(r.reponse));
      }, 'pale')) : null;
    const champ = (nom, etiquette, attrs = {}) => el('label', { class: 'he-champ' }, el('span', { text: etiquette }), el('input', { name: nom, autocomplete: 'off', ...attrs }));
    const aide = el('p', { class: 'he-aide' });
    const form = el('form', { class: 'he-relier', onsubmit: async (e) => {
      e.preventDefault();
      const f = e.currentTarget;
      const params = { canal };
      for (const n of f.querySelectorAll('input')) params[n.name] = n.value.trim();
      const bouton = f.querySelector('button[type=submit]');
      bouton.disabled = true; bouton.textContent = 'Essai de connexion…';
      const r = await agir('hermes_relier', params);
      bouton.disabled = false; bouton.textContent = c ? 'Changer' : 'Relier';
      if (r) toast(r.reponse);
    } });
    if (canal === 'mail') {
      const adresse = champ('adresse', 'Adresse mail', { type: 'email', value: c ? c.compte || '' : '', placeholder: 'prenom.nom@gmail.com', autocomplete: 'email',
        oninput: (e) => {
          const lien = MDP_APPLI[(e.target.value.split('@')[1] || '').toLowerCase()];
          aide.replaceChildren(...(lien ? ['Cette messagerie demande un « mot de passe d’application » : ',
            el('a', { href: lien, target: '_blank', rel: 'noopener', text: 'le créer ici' }), ', puis le coller ci-dessous.'] : []));
        } });
      form.append(adresse, aide,
        champ('mot_de_passe', c ? 'Mot de passe (vide : inchangé)' : 'Mot de passe', { type: 'password', autocomplete: 'current-password' }),
        el('details', { class: 'he-avance' }, el('summary', { text: 'Serveurs, si Hermès ne les trouve pas' }),
          champ('imap', 'Serveur IMAP (lire)', { placeholder: 'imap.exemple.fr' }),
          champ('smtp', 'Serveur SMTP (envoyer)', { placeholder: 'smtp.exemple.fr:465' }),
          champ('utilisateur', 'Identifiant, s’il diffère de l’adresse')));
    } else {
      form.append(
        el('p', { class: 'he-petit', text: 'Ton téléphone Android envoie les SMS, avec l’application libre « SMS Gateway for Android », en mode « Local Server » : recopie ce qu’elle affiche.' }),
        champ('url', 'Adresse du téléphone', { type: 'url', value: c ? c.compte || '' : '', placeholder: 'http://192.168.1.30:8080' }),
        champ('utilisateur', 'Utilisateur', { placeholder: 'sms' }),
        champ('mot_de_passe', c ? 'Mot de passe (vide : inchangé)' : 'Mot de passe', { type: 'password' }));
    }
    form.append(el('button', { type: 'submit', class: `socle-btn${c ? '' : ' plein'} he-large`, text: c ? 'Changer' : 'Relier' }));
    return [relie, c ? el('details', { class: 'he-changer' }, el('summary', { text: canal === 'mail' ? 'Changer de compte ou de mot de passe' : 'Changer de téléphone' }), form) : form];
  }

  // ======================================== Réglages ========================================
  function reglages() {
    page({ titre: 'Réglages', contenu: () => [
      Appli.olympe ? el('a', { class: 'socle-btn he-large', href: './' }, icone('olympe'), 'Retour à Olympe') : null,
      el('h2', { class: 'he-h2', text: 'Mail' }),
      blocCanal('mail'),
      el('h2', { class: 'he-h2', text: 'SMS' }),
      blocCanal('sms'),
      el('p', { class: 'he-petit', text: 'Mots de passe gardés sur cet appareil seulement, jamais dans le coffre.' }),
      el('h2', { class: 'he-h2', text: 'Annonces' }),
      el('div', { class: 'he-bloc' }, el('label', { class: 'he-interrupteur' }, el('span', { text: 'Annoncer les nouveaux messages à voix haute (sauf la nuit)' }),
        el('input', { type: 'checkbox', role: 'switch', checked: !!M.annonces, onchange: (e) => agir('hermes_annonces', { actif: e.target.checked }).then((r) => r && toast(r.reponse)) }))),
      ...Appli.appareils('he-h2'),
      el('h2', { class: 'he-h2', text: 'Apparence' }),
      el('div', { class: 'he-segments' }, ...[['auto', 'Automatique'], ['clair', 'Clair'], ['sombre', 'Sombre']].map(([k, t]) => el('button', {
        type: 'button', role: 'radio', 'aria-checked': String(Appli.theme.lire() === k), class: Appli.theme.lire() === k ? 'on' : '', text: t,
        onclick: () => { Appli.theme.changer(k); Appli.redessiner(); } }))),
      el('p', { class: 'he-petit centre', text: 'Hermès · les messages · une subordonnée d’Olympe' }),
    ].flat() });
  }

  // ======================================== Barre du bas et racine ========================================
  function barre() {
    const onglet = (k, ic, label, badge) => el('button', { type: 'button', class: `he-onglet${vue.onglet === k ? ' on' : ''}`, 'aria-label': label, title: label,
      'aria-current': vue.onglet === k ? 'page' : null, onclick: () => { vue.onglet = k; Appli.redessiner(); } }, icone(ic),
    badge ? el('span', { class: 'he-badge', text: String(badge) }) : null);
    const peutEcrire = (M.connecteurs || []).length > 0;
    return el('nav', { class: 'he-barre-bas', 'aria-label': 'Hermès' },
      el('button', { type: 'button', class: 'he-rond plein', 'aria-label': peutEcrire ? 'Écrire un message' : 'Nouveau contact', title: peutEcrire ? 'Écrire un message' : 'Nouveau contact',
        onclick: () => (peutEcrire ? ecrire() : editeurContact()) }, icone(peutEcrire ? 'plume' : 'contacts')),
      el('div', { class: 'he-capsule' }, onglet('messages', 'boite', 'Messages', M.non_lus + (M.en_attente || []).length), onglet('contacts', 'contacts', 'Contacts')));
  }

  function dessiner(etat) {
    M = etat.hermes;
    if (!M) { Appli.racine.replaceChildren(el('p', { class: 'socle-attente', text: 'Hermès n’est pas chargé.' })); return; }
    const memeEcran = Appli.racine.dataset.onglet === vue.onglet;
    const garde = Appli.racine.querySelector('.he-defile');
    const defilement = garde ? garde.scrollTop : 0;
    Appli.racine.replaceChildren(vue.onglet === 'contacts' ? ecranContacts() : ecranMessages(), barre());
    Appli.racine.dataset.onglet = vue.onglet;
    const nouveau = Appli.racine.querySelector('.he-defile');
    if (nouveau && memeEcran) nouveau.scrollTop = defilement;
  }

  Appli.demarrer({ donnees: (etat) => etat.hermes, dessiner });
})();
