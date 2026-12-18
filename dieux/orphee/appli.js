// Orphée, l'appli : la musique (Spotify Premium), en grand.
//
//   Un seul écran : la pochette, le morceau, la progression, précédent / lecture / suivant, le volume, l'appareil ;
//   en bas, « Que veux-tu écouter ? » : une playlist, un artiste, un album ou un morceau, et les dernières demandes.
//   Pas relié : relier Spotify ici, en deux temps (identifiant de l'application Spotify, puis accord sur la page
//   de Spotify ; sur un téléphone, coller l'adresse de la page de retour). Plus de .env ni de terminal.
//
// Tourne seule (--appli orphee, zip) ou ouverte depuis Olympe (static/socle.js).

'use strict';

(() => {
  const { el, svg, agir, page, confirmer, toast } = Appli;

  // ---- Icônes au trait ------------------------------------------------------------------------------
  const ICONES = {
    reglages: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
    precedent: 'M18 5L8 12l10 7zM6 5v14', suivant: 'M6 5l10 7-10 7zM18 5v14', pause: 'M8 5v14M16 5v14', lecture: 'M7 4l13 8-13 8z',
    volBas: 'M4 9h4l5-4v14l-5-4H4z', volHaut: 'M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11',
    loupe: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4', enceinte: 'M7 3h10v18H7zM12 17a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM12 8h.01',
    lyre: 'M7 4c-2 3-2 8 1 11M17 4c2 3 2 8-1 11M8 15h8M9 4v11M12 4v11M15 4v11M8 15l-1 5h10l-1-5', horloge: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
    ok: 'M5 12.5l4.5 4.5L19 7.5', olympe: 'M15.4 6.2L3 27h8.3zM16.6 6.2l3.3 11.4 9 9.4z', croix: 'M6 6l12 12M18 6L6 18',
  };
  const icone = (nom, plein = false) => svg('svg', { viewBox: nom === 'olympe' ? '0 0 32 32' : '0 0 24 24', class: `ic${plein ? ' plein' : ''}`, 'aria-hidden': 'true' }, svg('path', { d: ICONES[nom] }));
  const boutonIcone = (nom, label, onclick, classe = '') => el('button', { type: 'button', class: `or-ib ${classe}`, 'aria-label': label, title: label, onclick }, icone(nom));

  const horloge = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}`;

  // ---- Dernières demandes (sur cet appareil seulement) ------------------------------------------------
  const CLE = 'olympe-orphee-demandes';
  let demandesEnMemoire = null;
  function demandes() {
    if (demandesEnMemoire) return demandesEnMemoire;
    try { const d = JSON.parse(localStorage.getItem(CLE) || '[]'); return Array.isArray(d) ? d.filter((x) => typeof x === 'string').slice(0, 8) : []; } catch { return []; }
  }
  function retenir(q) {
    demandesEnMemoire = [q, ...demandes().filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 8);
    try { localStorage.setItem(CLE, JSON.stringify(demandesEnMemoire)); } catch { /* navigation privée */ }
  }

  // ---- État de l'appli ---------------------------------------------------------------------------------
  let O = null;            // etat.orphee
  let musique = null;      // etat.music
  let recu = { a: 0, progres: 0 };

  async function jouer(q) {
    const texte = q.trim();
    if (!texte) return;
    retenir(texte);
    const r = await agir('play_music', { query: texte });
    if (r) toast(r.reponse);
    Appli.redessiner();                                    // la demande rejoint les dernières
  }

  function tete() {
    return el('header', { class: 'or-tete' },
      Appli.olympe ? el('a', { class: 'or-ib', href: './', 'aria-label': 'Retour à Olympe', title: 'Retour à Olympe' }, icone('olympe')) : null,
      el('h1', { text: 'Orphée' }), boutonIcone('reglages', 'Réglages', reglages));
  }

  /** Relier Spotify, sans .env ni terminal : 1. l'identifiant de ton application Spotify ; 2. l'accord. */
  function relier() {
    const etape = !O.configure ? 1 : 2;
    const copier = (texte) => el('button', { type: 'button', class: 'or-copier', 'aria-label': `Copier ${texte}`, onclick: async () => {
      try { await navigator.clipboard.writeText(texte); toast('Copié.'); } catch { toast(texte); }
    } }, el('code', { text: texte }));
    if (etape === 1) {
      const champ = el('input', { type: 'text', placeholder: 'Client ID (32 caractères)', 'aria-label': 'Client ID', autocomplete: 'off', spellcheck: false,
        maxlength: 64, onkeydown: (e) => { if (e.key === 'Enter') valider(); } });
      const valider = async () => {
        const r = await agir('orphee_client', { client_id: champ.value.trim() });
        if (r) toast(r.reponse);
      };
      return el('section', { class: 'or-relier' },
        el('p', { class: 'or-etape', text: 'Étape 1 sur 2' }),
        el('h2', { class: 'or-h2', text: 'Ton application Spotify' }),
        el('p', { class: 'or-petit', text: 'Spotify demande une « application » à toi, gratuite et une fois pour toutes. Il faut un compte Premium.' }),
        el('ol', { class: 'or-etapes' },
          el('li', {}, 'Ouvre ', el('a', { href: 'https://developer.spotify.com/dashboard', target: '_blank', rel: 'noopener', text: 'le tableau de bord développeur de Spotify' }), ' et touche « Create app ».'),
          el('li', {}, 'Nom : Olympe. Dans « Redirect URIs », ajoute : ', copier(O.retour || 'http://127.0.0.1:8888/callback')),
          el('li', { text: 'Coche « Web API », enregistre, puis copie le « Client ID » ici :' })),
        el('div', { class: 'or-champ' }, champ, el('button', { type: 'button', class: 'or-ib plein', 'aria-label': 'Enregistrer', title: 'Enregistrer', onclick: valider }, icone('ok'))));
    }
    const cx = O.connexion;
    const adresse = el('input', { type: 'url', placeholder: 'http://127.0.0.1:8888/callback?code=…', 'aria-label': 'Adresse de la page de retour', autocomplete: 'off' });
    return el('section', { class: 'or-relier' },
      el('p', { class: 'or-etape', text: 'Étape 2 sur 2' }),
      el('h2', { class: 'or-h2', text: 'Relier ton compte' }),
      cx && cx.erreur ? el('p', { class: 'or-erreur', text: cx.erreur }) : null,
      cx && cx.url ? el('a', { class: 'socle-btn plein or-large', href: cx.url, target: '_blank', rel: 'noopener' }, icone('lyre'), 'Ouvrir la page de Spotify')
        : el('button', { type: 'button', class: 'socle-btn plein or-large', onclick: () => agir('orphee_relier').then((r) => r && toast(r.reponse)) }, icone('lyre'), 'Relier Spotify'),
      el('p', { class: 'or-petit', text: 'Accepte dans la page de Spotify : sur l’ordinateur d’Olympe, c’est fini, cette appli se met à jour toute seule.' }),
      cx && cx.url ? el('details', { class: 'or-coller' },
        el('summary', { text: 'Sur un téléphone ou une tablette ?' }),
        el('p', { class: 'or-petit', text: 'Après « Accepter », la page « 127.0.0.1 » ne s’affiche pas : c’est normal. Copie l’adresse de cette page et colle-la ici :' }),
        el('div', { class: 'or-champ' }, adresse, el('button', { type: 'button', class: 'or-ib plein', 'aria-label': 'Valider', title: 'Valider',
          onclick: () => agir('orphee_coller', { adresse: adresse.value }).then((r) => r && toast(r.reponse)) }, icone('ok')))) : null,
      el('button', { type: 'button', class: 'or-lien', text: 'Changer d’identifiant', onclick: () => agir('orphee_client', { effacer: true }) }));
  }

  function pasRelie() {
    return el('div', { class: 'or-accueil' },
      el('span', { class: 'or-astre', 'aria-hidden': 'true' }, icone('lyre')),
      el('h2', { class: 'or-h2', text: 'Relie Spotify' }),
      el('p', { class: 'or-petit', text: 'Deux minutes, une seule fois : Orphée pilote ensuite ta musique, ici et à la voix.' }));
  }

  function lecteur(m) {
    recu = { a: Date.now(), progres: m.progress_ms };
    const pochette = m.image && m.image.startsWith('https://i.scdn.co/')
      ? el('img', { class: 'or-pochette', src: m.image, alt: `Pochette de ${m.album || m.title}` })
      : el('div', { class: 'or-pochette vide' }, icone('lyre'));
    const volume = el('input', { type: 'range', min: 0, max: 100, value: m.volume ?? 50, 'aria-label': 'Volume',
      onchange: (e) => { e.target.blur(); agir('music_volume', { level: Number(e.target.value) }); } });
    return el('section', { class: `or-lecteur${m.playing ? ' joue' : ''}` },
      el('div', { class: 'or-disque' }, pochette),
      el('div', { class: 'or-titres' },
        el('strong', { class: 'or-titre', text: m.title }),
        el('span', { class: 'or-artiste', text: m.artists }),
        m.album ? el('span', { class: 'or-petit', text: m.album }) : null),
      el('div', { class: 'or-progres', role: 'progressbar', 'aria-label': 'Progression', 'aria-valuemin': '0', 'aria-valuemax': String(m.duration_ms), 'aria-valuenow': String(m.progress_ms) },
        el('span', { class: 'or-progres-fait', style: { width: `${(100 * m.progress_ms) / (m.duration_ms || 1)}%` } })),
      el('div', { class: 'or-temps' }, el('span', { class: 'or-temps-fait', text: horloge(m.progress_ms) }), el('span', { text: horloge(m.duration_ms) })),
      el('div', { class: 'or-commandes' },
        boutonIcone('precedent', 'Morceau précédent', () => agir('previous_track'), 'grand'),
        el('button', { type: 'button', class: 'or-lecture', 'aria-label': m.playing ? 'Pause' : 'Lecture',
          onclick: () => agir(m.playing ? 'pause_music' : 'play_music', {}) }, icone(m.playing ? 'pause' : 'lecture', !m.playing)),
        boutonIcone('suivant', 'Morceau suivant', () => agir('next_track'), 'grand')),
      el('div', { class: 'or-volume' }, icone('volBas'), volume, icone('volHaut')),
      m.device ? el('p', { class: 'or-appareil' }, icone('enceinte'), `Sur ${m.device}`) : null);
  }

  function silence() {
    return el('section', { class: 'or-lecteur vide' },
      el('div', { class: 'or-disque' }, el('div', { class: 'or-pochette vide' }, icone('lyre'))),
      el('div', { class: 'or-titres' }, el('strong', { class: 'or-titre', text: 'Rien ne joue' }),
        el('span', { class: 'or-petit', text: 'Demande ci-dessous, ou reprends là où tu en étais.' })),
      el('button', { type: 'button', class: 'socle-btn plein', onclick: () => agir('play_music', {}).then((r) => r && toast(r.reponse)) }, icone('lecture', true), 'Reprendre'));
  }

  function recherche() {
    const champ = el('input', { type: 'search', name: 'q', placeholder: 'Que veux-tu écouter ?', 'aria-label': 'Que veux-tu écouter ?', enterkeyhint: 'go',
      onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); jouer(champ.value); champ.value = ''; champ.blur(); } } });
    const d = demandes();
    return el('section', { class: 'or-chercher' },
      el('div', { class: 'or-champ' }, icone('loupe'), champ,
        el('button', { type: 'button', class: 'or-ib plein', 'aria-label': 'Jouer', title: 'Jouer', onclick: () => { jouer(champ.value); champ.value = ''; } }, icone('lecture', true))),
      el('p', { class: 'or-petit', text: 'Une playlist, un artiste, un album ou un morceau : « Daft Punk », « ma playlist du soir »…' }),
      d.length ? el('div', { class: 'or-puces' }, ...d.map((q) => el('button', { type: 'button', class: 'or-puce', onclick: () => jouer(q) }, icone('horloge'), q))) : null);
  }

  function reglages() {
    page({ titre: 'Réglages', contenu: () => [
      Appli.olympe ? el('a', { class: 'socle-btn or-large', href: './' }, icone('olympe'), 'Retour à Olympe') : null,
      el('h2', { class: 'or-h2', text: 'Spotify' }),
      el('p', { class: 'or-petit', text: O && O.connecte ? 'Relié. Pour changer d’appareil, dis par exemple « mets la musique sur mon téléphone ».'
        : 'Pas encore relié : suis les deux étapes sur l’écran principal.' }),
      O && O.connecte ? el('button', { type: 'button', class: 'socle-btn or-large', onclick: async () => {
        if (await confirmer('Délier Spotify de cet appareil ?', 'Délier')) agir('orphee_delier').then((r) => r && toast(r.reponse));
      } }, icone('croix'), 'Délier Spotify') : null,
      demandes().length ? el('button', { type: 'button', class: 'socle-btn or-large', onclick: () => {
        demandesEnMemoire = [];
        try { localStorage.removeItem(CLE); } catch { /* rien */ }
        toast('Dernières demandes effacées.'); Appli.redessiner();
      } }, icone('croix'), 'Effacer les dernières demandes') : null,
      ...Appli.appareils('or-h2'),
      el('h2', { class: 'or-h2', text: 'Apparence' }),
      el('div', { class: 'or-segments' }, ...[['auto', 'Automatique'], ['clair', 'Clair'], ['sombre', 'Sombre']].map(([k, t]) => el('button', {
        type: 'button', role: 'radio', 'aria-checked': String(Appli.theme.lire() === k), class: Appli.theme.lire() === k ? 'on' : '', text: t,
        onclick: () => { Appli.theme.changer(k); Appli.redessiner(); } }))),
      el('p', { class: 'or-petit centre', text: 'Orphée · la musique · une subordonnée d’Olympe' }),
    ] });
  }

  function dessiner(etat) {
    O = etat.orphee || null;
    musique = etat.music || null;
    const champ = Appli.racine.querySelector('.or-champ input');
    const garde = champ && document.activeElement === champ ? champ.value : null;      // ne pas couper une saisie
    Appli.racine.replaceChildren(el('div', { class: 'or-ecran' }, tete(),
      el('div', { class: 'or-defile' }, ...(!O ? [] : !O.connecte ? [pasRelie(), relier()] : [musique ? lecteur(musique) : silence(), recherche()]))));
    if (garde !== null) { const n = Appli.racine.querySelector('.or-champ input'); n.value = garde; n.focus(); }
  }

  // La barre avance toute seule entre deux nouvelles du serveur (Spotify est relu toutes les 5 s)
  setInterval(() => {
    if (!musique || !musique.playing) return;
    const p = Math.min(musique.duration_ms, recu.progres + (Date.now() - recu.a));
    const fait = Appli.racine.querySelector('.or-progres-fait'); const t = Appli.racine.querySelector('.or-temps-fait');
    if (fait) fait.style.width = `${(100 * p) / (musique.duration_ms || 1)}%`;
    if (t) t.textContent = horloge(p);
  }, 500);

  Appli.demarrer({ donnees: (etat) => [etat.orphee, etat.music && { ...etat.music, progress_ms: 0 }], dessiner });
})();
