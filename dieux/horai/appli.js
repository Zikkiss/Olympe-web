// Hôrai, l'appli : les Heures, l'agenda et le résumé de la journée.
//
//   Barre du bas : [+ rendez-vous]  [ Aujourd'hui | Mois | À venir ]   (⚙ Réglages en haut)
//   Aujourd'hui : la date, le prochain rendez-vous, la journée heure par heure, le résumé (Olympe : de tous les dieux)
//   Mois        : le calendrier du mois, un point par jour chargé ; toucher un jour = ses rendez-vous
//   À venir     : deux mois de rendez-vous, jour par jour ; toucher = le détail (retirer)
//   Réglages    : le résumé dit tout seul le matin, Google Agenda (lecture : l'adresse iCal se colle ici), apparence
//
// Tourne seule (--appli horai, zip, Olympe-web) ou ouverte depuis Olympe (static/socle.js). Données : data/agenda.json.

'use strict';

(() => {
  const { el, svg, agir, page, confirmer, toast, majuscule } = Appli;

  // ---- Icônes au trait ------------------------------------------------------------------------------
  const ICONES = {
    reglages: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
    plus: 'M12 5v14M5 12h14', gauche: 'M15 5l-7 7 7 7', droite: 'M9 5l7 7-7 7', poubelle: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
    soleil: 'M3 18h18M7 18a5 5 0 0 1 10 0M12 7V4M5.6 10.6L3.5 8.5M18.4 10.6l2.1-2.1', grille: 'M4 5h16v15H4zM4 10h16M9 10v10M15 10v10M8 3v3M16 3v3',
    liste: 'M8 6h12M8 12h12M8 18h12M4 6h.5M4 12h.5M4 18h.5', horloge: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
    olympe: 'M15.4 6.2L3 27h8.3zM16.6 6.2l3.3 11.4 9 9.4z', etoile: 'M12 3l2 5 5 2-5 2-2 5-2-5-5-2 5-2z',
  };
  const icone = (nom) => svg('svg', { viewBox: nom === 'olympe' ? '0 0 32 32' : '0 0 24 24', class: 'ic', 'aria-hidden': 'true' }, svg('path', { d: ICONES[nom] }));
  const boutonIcone = (nom, label, onclick, classe = '') => el('button', { type: 'button', class: `ho-ib ${classe}`, 'aria-label': label, title: label, onclick }, icone(nom));

  // ---- Dates --------------------------------------------------------------------------------------------
  const dateDe = (iso) => new Date(`${iso.slice(0, 10)}T12:00:00`);
  const isoDe = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const ajouterJours = (iso, n) => { const d = dateDe(iso); d.setDate(d.getDate() + n); return isoDe(d); };
  const heureDe = (r) => (r.heure ? `${Number(r.debut.slice(11, 13))} h ${r.debut.slice(14, 16)}` : 'Journée');
  const nomJour = (iso) => {
    if (iso === H.aujourdhui) return 'Aujourd’hui';
    if (iso === ajouterJours(H.aujourdhui, 1)) return 'Demain';
    return majuscule(dateDe(iso).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }));
  };
  const nomMois = (m) => majuscule(dateDe(`${m}-15`).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }));
  const moisVoisin = (m, n) => { const d = dateDe(`${m}-15`); d.setMonth(d.getMonth() + n); return isoDe(d).slice(0, 7); };
  function dans(r) {
    if (!r.heure) return null;
    const min = Math.round((new Date(r.debut) - Date.now()) / 60000);
    if (min < 0) return 'en cours';
    if (min < 60) return `dans ${min} min`;
    if (min < 24 * 60) return `dans ${Math.floor(min / 60)} h${min % 60 ? ` ${String(min % 60).padStart(2, '0')}` : ''}`;
    return null;
  }

  // ---- État de l'appli ---------------------------------------------------------------------------------
  const vue = { onglet: 'jour', mois: null, choisi: null };
  let H = null;            // etat.horai

  const duJour = (iso) => (H.calendrier || []).filter((r) => r.debut.startsWith(iso));
  const aVenir = () => (H.calendrier || []).filter((r) => r.debut.slice(0, 10) > H.aujourdhui
    || (r.debut.slice(0, 10) === H.aujourdhui && (!r.heure || new Date(r.debut) >= Date.now() - 3600000)));

  function tete(titre, ...droite) {
    return el('header', { class: 'ho-tete' },
      Appli.olympe ? el('a', { class: 'ho-ib', href: './', 'aria-label': 'Retour à Olympe', title: 'Retour à Olympe' }, icone('olympe')) : null,
      boutonIcone('reglages', 'Réglages', reglages), el('h1', { text: titre }), ...droite);
  }

  function ligneRdv(r) {
    return el('button', { type: 'button', class: `ho-rdv${r.source === 'google' ? ' google' : ''}${r.heure ? '' : ' journee'}`, onclick: () => detail(r) },
      el('span', { class: 'ho-heure', text: heureDe(r) }),
      el('span', { class: 'ho-trait', 'aria-hidden': 'true' }),
      el('span', { class: 'ho-texte' }, el('span', { class: 'ho-nom', text: majuscule(r.titre) }),
        r.source === 'google' ? el('span', { class: 'ho-petit', text: 'Google Agenda' }) : null));
  }

  // ======================================== AUJOURD'HUI ========================================
  function ecranJour() {
    const aujourd = duJour(H.aujourdhui);
    const prochain = aVenir().find((r) => r.heure && new Date(r.debut) >= Date.now() - 5 * 60000);
    const demain = duJour(ajouterJours(H.aujourdhui, 1));
    const d = H.dernier;
    const date = dateDe(H.aujourdhui);
    return el('div', { class: 'ho-ecran' },
      tete('Aujourd’hui'),
      el('div', { class: 'ho-defile' },
        el('section', { class: 'ho-hero' },
          el('span', { class: 'ho-jour-semaine', text: majuscule(date.toLocaleDateString('fr-FR', { weekday: 'long' })) }),
          el('strong', { class: 'ho-gros', text: date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) }),
          prochain ? el('div', { class: 'ho-prochain' }, icone('horloge'),
            el('span', {}, el('strong', { text: majuscule(prochain.titre) }), ` · ${prochain.debut.slice(0, 10) === H.aujourdhui ? '' : `${nomJour(prochain.debut.slice(0, 10)).toLowerCase()} `}${heureDe(prochain)}`),
            dans(prochain) ? el('span', { class: 'ho-accent', text: dans(prochain) }) : null)
            : el('p', { class: 'ho-petit', text: 'Rien de prévu à une heure précise.' })),
        el('h2', { class: 'ho-h2', text: aujourd.length ? `${aujourd.length} rendez-vous aujourd’hui` : 'Journée libre' }),
        aujourd.length ? el('div', { class: 'ho-liste' }, ...aujourd.map(ligneRdv))
          : el('p', { class: 'ho-vide', text: 'Touche + pour noter un rendez-vous, ou dis « dentiste jeudi à 14 h ».' }),
        d ? resume(d) : null,
        el('div', { class: 'ho-actions' },
          el('button', { type: 'button', class: 'socle-btn plein', onclick: () => agir('horai_resume', { jour: 'aujourd\'hui' }) }, icone('etoile'), 'Ma journée'),
          el('button', { type: 'button', class: 'socle-btn', text: 'Et demain ?', onclick: () => agir('horai_resume', { jour: 'demain' }) })),
        demain.length ? el('h2', { class: 'ho-h2', text: 'Demain' }) : null,
        demain.length ? el('div', { class: 'ho-liste' }, ...demain.map(ligneRdv)) : null));
  }

  function resume(d) {
    const quand = `${Number(d.quand.slice(0, 2))} h ${d.quand.slice(3)}`;
    return el('section', { class: 'ho-resume' },
      el('p', { class: 'ho-petit', text: `${nomJour(d.jour)} · résumé de ${quand}` }),
      d.parts.length ? el('ul', {}, ...d.parts.map((p) => el('li', {}, el('strong', { text: p.titre }), el('span', { text: p.texte }))))
        : el('p', { class: 'ho-vide', text: 'Rien de prévu.' }));
  }

  // ======================================== MOIS ========================================
  function ecranMois() {
    const m = vue.mois || H.aujourdhui.slice(0, 7);
    const choisi = vue.choisi && vue.choisi.startsWith(m) ? vue.choisi : (m === H.aujourdhui.slice(0, 7) ? H.aujourdhui : `${m}-01`);
    const premier = dateDe(`${m}-01`);
    const decalage = (premier.getDay() + 6) % 7;                                    // lundi en premier
    const nb = new Date(premier.getFullYear(), premier.getMonth() + 1, 0).getDate();
    const cases = [];
    for (let i = 0; i < decalage; i++) cases.push(el('span', { class: 'ho-case vide', 'aria-hidden': 'true' }));
    for (let j = 1; j <= nb; j++) {
      const iso = `${m}-${String(j).padStart(2, '0')}`;
      const n = duJour(iso).length;
      cases.push(el('button', { type: 'button', class: `ho-case${iso === H.aujourdhui ? ' auj' : ''}${iso === choisi ? ' choisi' : ''}${iso < H.aujourdhui ? ' passe' : ''}`,
        'aria-label': `${nomJour(iso)}${n ? `, ${n} rendez-vous` : ''}`, 'aria-pressed': String(iso === choisi),
        onclick: () => { vue.choisi = iso; Appli.redessiner(); } },
      el('span', { text: String(j) }),
      el('span', { class: 'ho-points', 'aria-hidden': 'true' }, ...Array.from({ length: Math.min(n, 3) }, () => el('i')))));
    }
    const liste = duJour(choisi);
    return el('div', { class: 'ho-ecran' },
      tete(nomMois(m), boutonIcone('gauche', 'Mois précédent', () => { vue.mois = moisVoisin(m, -1); vue.choisi = null; Appli.redessiner(); }),
        boutonIcone('droite', 'Mois suivant', () => { vue.mois = moisVoisin(m, 1); vue.choisi = null; Appli.redessiner(); })),
      el('div', { class: 'ho-defile' },
        el('div', { class: 'ho-calendrier' },
          ...['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'].map((j) => el('span', { class: 'ho-entete', text: j })), ...cases),
        el('div', { class: 'ho-jour-titre' }, el('h2', { class: 'ho-h2', text: nomJour(choisi) }),
          choisi >= H.aujourdhui ? el('button', { type: 'button', class: 'ho-lien', text: 'Ajouter', onclick: () => editeur(choisi) }) : null),
        liste.length ? el('div', { class: 'ho-liste' }, ...liste.map(ligneRdv)) : el('p', { class: 'ho-vide', text: 'Rien ce jour-là.' }),
        el('p', { class: 'ho-note', text: 'L’appli voit de la semaine dernière à deux mois devant.' })));
  }

  // ======================================== À VENIR ========================================
  function ecranAVenir() {
    const jours = [];
    for (const r of aVenir()) {
      const j = r.debut.slice(0, 10); const dernier = jours[jours.length - 1];
      if (dernier && dernier.iso === j) dernier.rdv.push(r); else jours.push({ iso: j, rdv: [r] });
    }
    const g = H.google || {};
    return el('div', { class: 'ho-ecran' },
      tete('À venir'),
      el('div', { class: 'ho-defile' },
        ...jours.flatMap((j) => [el('h2', { class: 'ho-h2 ho-sticky', text: nomJour(j.iso) }), el('div', { class: 'ho-liste' }, ...j.rdv.map(ligneRdv))]),
        jours.length ? null : el('p', { class: 'ho-vide', text: 'Rien dans les deux prochains mois. Touche + pour noter un rendez-vous.' }),
        el('p', { class: 'ho-note', text: g.actif ? (g.erreur ? `Google Agenda : ${g.erreur}` : 'Avec Google Agenda (lecture seule).') : 'Rendez-vous dictés à Olympe ou notés ici.' })));
  }

  // ======================================== Détail et éditeur ========================================
  function detail(r) {
    const jour = r.debut.slice(0, 10);
    page({ titre: majuscule(r.titre), contenu: [
      el('div', { class: 'ho-detail' },
        el('span', { class: 'ho-petit', text: nomJour(jour) }),
        el('strong', { class: 'ho-gros', text: heureDe(r) }),
        dans(r) ? el('span', { class: 'ho-accent', text: dans(r) }) : null),
      r.source === 'google'
        ? el('p', { class: 'ho-note', text: 'Vient de Google Agenda : à changer ou supprimer dans Google Agenda.' })
        : [el('p', { class: 'ho-note', text: r.heure ? 'Avec Olympe complet, Chronos te le rappelle une heure avant.' : 'Toute la journée.' }),
          el('button', { type: 'button', class: 'socle-btn ho-large', onclick: () => editeur(jour, r) }, 'Changer'),
          el('button', { type: 'button', class: 'socle-btn danger ho-large', onclick: async (e) => {
            if (!await confirmer(`Retirer « ${r.titre} » de l’agenda ?`, 'Retirer')) return;
            const rep = await agir('agenda_annuler', { id: r.id });
            if (rep) toast(rep.reponse);
            e.target.closest('.socle-page').querySelector('[aria-label=Retour]').click();
          } }, icone('poubelle'), 'Retirer de l’agenda')],
    ].flat() });
  }

  /** Nouveau rendez-vous (ou « changer » : on retire l'ancien une fois le nouveau noté). */
  function editeur(jour = null, ancien = null) {
    let journee = ancien ? !ancien.heure : false;
    const champHeure = el('label', { class: 'ho-champ' }, el('span', { text: 'Heure' }),
      el('input', { type: 'time', name: 'heure', value: ancien && ancien.heure ? ancien.debut.slice(11, 16) : '' }));
    champHeure.hidden = journee;
    const bascule = el('label', { class: 'ho-interrupteur' }, el('span', { text: 'Toute la journée' }),
      el('input', { type: 'checkbox', role: 'switch', checked: journee, onchange: (e) => { journee = e.target.checked; champHeure.hidden = journee; } }));
    page({ titre: ancien ? 'Changer le rendez-vous' : 'Nouveau rendez-vous', action: { texte: ancien ? 'Enregistrer' : 'Noter', faire: async (c) => {
      const titre = c.querySelector('[name=titre]').value.trim();
      const date = c.querySelector('[name=date]').value;
      const h = c.querySelector('[name=heure]').value;
      if (!titre) { toast('Indique ce que c’est.'); c.querySelector('[name=titre]').focus(); return false; }
      if (!date) { toast('Choisis un jour.'); return false; }
      if (!journee && !h) { toast('Choisis une heure, ou « toute la journée ».'); return false; }
      const p = { titre, jour: date };
      if (!journee) { p.heure = Number(h.slice(0, 2)); p.minute = Number(h.slice(3, 5)); }
      const r = await agir('agenda_ajouter', p);
      if (!r) return false;
      if (!/^C'est noté/.test(r.reponse)) { toast(r.reponse); return false; }
      if (ancien) await agir('agenda_annuler', { id: ancien.id });
      toast(ancien ? 'Rendez-vous changé.' : r.reponse);
      if (ancien) document.querySelectorAll('.socle-page').forEach((n) => n.querySelector('[aria-label=Retour]').click());
      return true;
    } }, contenu: [
      el('label', { class: 'ho-champ' }, el('span', { text: 'Quoi' }),
        el('input', { type: 'text', name: 'titre', maxlength: 80, value: ancien ? ancien.titre : '', placeholder: 'Dentiste, anniversaire de Léa…', autocomplete: 'off' })),
      el('label', { class: 'ho-champ' }, el('span', { text: 'Jour' }),
        el('input', { type: 'date', name: 'date', min: H.aujourdhui, value: ancien ? ancien.debut.slice(0, 10) : (jour || H.aujourdhui) })),
      bascule, champHeure,
    ] });
    requestAnimationFrame(() => document.querySelector('.socle-page:last-of-type [name=titre]')?.focus());
  }

  /** Coller l'adresse iCal secrète : Hôrai l'essaie avant de la garder (sur cet appareil seulement). */
  function relierGoogle(dejaRelie) {
    const champ = el('textarea', { rows: 3, placeholder: 'https://calendar.google.com/calendar/ical/…/basic.ics', 'aria-label': 'Adresse secrète au format iCal',
      autocomplete: 'off', spellcheck: false });
    const bouton = el('button', { type: 'button', class: 'socle-btn plein ho-large', text: dejaRelie ? 'Changer l’adresse' : 'Relier', onclick: async () => {
      if (!champ.value.trim()) { champ.focus(); return; }
      bouton.disabled = true; bouton.textContent = 'Lecture de l’agenda…';
      const r = await agir('horai_google', { adresse: champ.value });
      bouton.disabled = false; bouton.textContent = dejaRelie ? 'Changer l’adresse' : 'Relier';
      if (r) toast(r.reponse);
      if (r && /^Google Agenda est relié/.test(r.reponse)) champ.value = '';
    } });
    return el('details', { class: 'ho-relier', open: !dejaRelie },
      el('summary', { text: dejaRelie ? 'Changer d’agenda' : 'Relier mon Google Agenda' }),
      el('ol', { class: 'ho-etapes' },
        el('li', {}, 'Sur un ordinateur, ouvre ', el('a', { href: 'https://calendar.google.com/calendar/r/settings', target: '_blank', rel: 'noopener', text: 'les paramètres de Google Agenda' }), '.'),
        el('li', { text: 'À gauche, choisis ton agenda, puis « Intégrer l’agenda ».' }),
        el('li', { text: 'Copie l’« Adresse secrète au format iCal » et colle-la ici (plusieurs agendas : une adresse par ligne).' })),
      champ, bouton,
      el('p', { class: 'ho-petit', text: 'Cette adresse donne accès à tout ton agenda : elle reste sur cet appareil, jamais dans le coffre.' }));
  }

  // ======================================== Réglages ========================================
  function reglages() {
    page({ titre: 'Réglages', contenu: () => {
      const g = H.google || {};
      return [
        Appli.olympe ? el('a', { class: 'socle-btn ho-large', href: './' }, icone('olympe'), 'Retour à Olympe') : null,
        el('h2', { class: 'ho-h2', text: 'Le matin' }),
        el('div', { class: 'ho-bloc' }, el('label', { class: 'ho-interrupteur' }, el('span', { text: 'Dire le résumé tout seul, après le réveil' }),
          el('input', { type: 'checkbox', role: 'switch', checked: !!H.auto, onchange: (e) => agir('horai_auto', { actif: e.target.checked }).then((r) => r && toast(r.reponse)) }))),
        el('p', { class: 'ho-petit', text: 'Avec Olympe complet : date, ta nuit, météo, cours, rendez-vous, rappels, routines prévues.' }),
        el('h2', { class: 'ho-h2', text: 'Google Agenda' }),
        el('p', { class: 'ho-petit', text: !g.actif ? 'Non relié. Ses rendez-vous peuvent apparaître ici, en lecture seule.'
          : g.erreur ? `Problème : ${g.erreur}` : g.maj ? `Relié, lu à ${Number(g.maj.slice(0, 2))} h ${g.maj.slice(3)}.` : 'Relié, lecture en cours…' }),
        g.actif ? el('button', { type: 'button', class: 'socle-btn ho-large', onclick: async () => {
          if (await confirmer('Délier Google Agenda ? Ses rendez-vous disparaîtront d’ici.', 'Délier')) agir('horai_google', { effacer: true }).then((r) => r && toast(r.reponse));
        } }, 'Délier Google Agenda') : null,
        relierGoogle(g.actif),
        ...Appli.appareils('ho-h2'),
        el('h2', { class: 'ho-h2', text: 'Apparence' }),
        el('div', { class: 'ho-segments' }, ...[['auto', 'Automatique'], ['clair', 'Clair'], ['sombre', 'Sombre']].map(([k, t]) => el('button', {
          type: 'button', role: 'radio', 'aria-checked': String(Appli.theme.lire() === k), class: Appli.theme.lire() === k ? 'on' : '', text: t,
          onclick: () => { Appli.theme.changer(k); Appli.redessiner(); } }))),
        el('p', { class: 'ho-petit centre', text: 'Hôrai · les Heures · une subordonnée d’Olympe' }),
      ];
    } });
  }

  // ======================================== Barre du bas et racine ========================================
  function barre() {
    const onglet = (k, ic, label) => el('button', { type: 'button', class: `ho-onglet${vue.onglet === k ? ' on' : ''}`, 'aria-label': label, title: label,
      'aria-current': vue.onglet === k ? 'page' : null, onclick: () => { vue.onglet = k; Appli.redessiner(); } }, icone(ic));
    return el('nav', { class: 'ho-barre-bas', 'aria-label': 'Hôrai' },
      el('button', { type: 'button', class: 'ho-rond plein', 'aria-label': 'Nouveau rendez-vous', title: 'Nouveau rendez-vous',
        onclick: () => editeur(vue.onglet === 'mois' && vue.choisi && vue.choisi >= H.aujourdhui ? vue.choisi : null) }, icone('plus')),
      el('div', { class: 'ho-capsule' }, onglet('jour', 'soleil', 'Aujourd’hui'), onglet('mois', 'grille', 'Mois'), onglet('avenir', 'liste', 'À venir')));
  }

  function dessiner(etat) {
    H = etat.horai;
    if (!H) { Appli.racine.replaceChildren(el('p', { class: 'socle-attente', text: 'Hôrai n’est pas chargée.' })); return; }
    const memeEcran = Appli.racine.dataset.onglet === vue.onglet;
    const garde = Appli.racine.querySelector('.ho-defile');
    const defilement = garde ? garde.scrollTop : 0;
    const ecran = { jour: ecranJour, mois: ecranMois, avenir: ecranAVenir }[vue.onglet]();
    Appli.racine.replaceChildren(ecran, barre());
    Appli.racine.dataset.onglet = vue.onglet;
    const nouveau = Appli.racine.querySelector('.ho-defile');
    if (nouveau && memeEcran) nouveau.scrollTop = defilement;
  }

  setInterval(() => { if (H && vue.onglet === 'jour' && !document.querySelector('.socle-page')) Appli.redessiner(); }, 60000);
  Appli.demarrer({ donnees: (etat) => etat.horai, dessiner });
})();
