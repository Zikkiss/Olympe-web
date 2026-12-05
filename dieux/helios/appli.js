// Hélios, l'appli : les lumières de la maison.
//
//   Un écran : combien sont allumées, « Tout allumer / Tout éteindre », puis une tuile par pièce (toucher = allumer ou
//   éteindre ; la barre = l'intensité ; la pastille = la couleur). Toucher le nom d'une pièce ouvre son détail :
//   grande intensité, roue et pastilles de couleur, ampoules qui ne répondent pas.
//   Lumières simulées tant que Home Assistant n'est pas relié : ⚙ Réglages le trouve sur le réseau, s'y connecte
//   (page de connexion de Home Assistant : pas de jeton à copier) et range les ampoules d'après ses zones.
//
// Tourne seule (--appli helios, zip) ou ouverte depuis Olympe (static/socle.js).

'use strict';

(() => {
  const { el, svg, agir, page, confirmer, toast, majuscule } = Appli;

  // ---- Icônes au trait ------------------------------------------------------------------------------
  const ICONES = {
    reglages: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
    droite: 'M9 5l7 7-7 7', alerte: 'M12 3l10 18H2zM12 10v5M12 18h.01', olympe: 'M15.4 6.2L3 27h8.3zM16.6 6.2l3.3 11.4 9 9.4z',
  };
  const icone = (nom) => svg('svg', { viewBox: nom === 'olympe' ? '0 0 32 32' : '0 0 24 24', class: 'ic', 'aria-hidden': 'true' }, svg('path', { d: ICONES[nom] }));

  /** Le soleil d'Hélios : un disque et huit rayons ; le CSS allonge les rayons selon l'intensité. */
  function soleil() {
    return svg('svg', { class: 'hl-soleil', viewBox: '-12 -12 24 24', 'aria-hidden': 'true' },
      svg('circle', { class: 'disque', r: 4.2 }),
      ...Array.from({ length: 8 }, (_, i) => svg('line', { class: 'rayon', y1: -6.8, y2: -10.2, transform: `rotate(${i * 45})` })));
  }
  const niveauDe = (l) => (l.on ? (l.brightness_pct ?? 100) : 0);
  const dispo = (l) => l.disponible !== false;
  function regler(n, l, niveau) {
    const v = l.on || niveau > 0 ? niveau / 100 : 0;
    n.style.setProperty('--niveau', v.toFixed(2));
    n.style.setProperty('--lueur', (niveau > 0 ? 0.3 + 0.7 * v : 0).toFixed(2));
    if (l.on && l.couleur) n.style.setProperty('--teinte', l.couleur);
  }
  function envoyerNiveau(l, niveau) {
    return agir('set_light', niveau > 0 ? { rooms: [l.room], on: true, brightness_pct: niveau } : { rooms: [l.room], on: false });
  }

  let L = null;            // { lights, palette, erreur }

  // ======================================== Les pièces ========================================
  function ecran() {
    const lights = L.lights;
    const allumees = lights.filter((l) => l.on).length;
    const rooms = lights.map((l) => l.room);
    return el('div', { class: 'hl-ecran' },
      el('header', { class: 'hl-tete' },
        Appli.olympe ? el('a', { class: 'hl-ib', href: './', 'aria-label': 'Retour à Olympe', title: 'Retour à Olympe' }, icone('olympe')) : null,
        el('h1', { text: 'La maison' }), el('button', { type: 'button', class: 'hl-ib', 'aria-label': 'Réglages', title: 'Réglages', onclick: reglages }, icone('reglages'))),
      el('div', { class: 'hl-defile' },
        L.erreur ? el('p', { class: 'hl-erreur' }, icone('alerte'), `Lumières injoignables : ${L.erreur}`) : null,
        lights.length ? el('section', { class: 'hl-resume' },
          el('div', {}, el('strong', { class: 'hl-gros', text: String(allumees) }), el('span', { class: 'hl-petit', text: ` allumée${allumees > 1 ? 's' : ''} sur ${lights.length}` })),
          el('div', { class: 'hl-segments', role: 'group', 'aria-label': 'Toutes les lumières' },
            el('button', { type: 'button', class: allumees === lights.length ? 'on' : '', 'aria-pressed': String(allumees === lights.length), text: 'Tout allumer',
              onclick: () => agir('set_light', { rooms, on: true }) }),
            el('button', { type: 'button', class: allumees === 0 ? 'on' : '', 'aria-pressed': String(allumees === 0), text: 'Tout éteindre',
              onclick: () => agir('set_light', { rooms, on: false }) })))
          : el('p', { class: 'hl-vide', text: 'Aucune lumière configurée.' }),
        el('div', { class: 'hl-pieces' }, ...lights.map(tuile)),
        (L.helios || {}).reel ? null : el('button', { type: 'button', class: 'hl-simule', onclick: reglages },
          'Lumières simulées · ', el('strong', { text: 'Relier Home Assistant' })),
        el('p', { class: 'hl-note', text: 'À la voix : « allume le salon à 30 % », « mets la chambre en bleu », « éteins tout ».' })));
  }

  function tuile(l) {
    const niveau = niveauDe(l);
    const ok = dispo(l);
    const n = el('div', { class: `hl-piece${l.on ? ' allumee' : ''}${l.on && l.couleur ? ' coloree' : ''}${ok ? '' : ' muette'}` });
    regler(n, l, niveau);
    const etat = el('span', { class: 'hl-etat', text: ok ? (niveau ? `${niveau} %` : 'Éteinte') : 'Ne répond pas' });
    const barre = el('input', { type: 'range', min: 0, max: 100, value: niveau, 'aria-label': `Intensité ${l.room}`, disabled: !ok,
      oninput: (e) => { const v = Number(e.target.value); etat.textContent = v ? `${v} %` : 'Éteinte'; regler(n, { ...l, on: v > 0 }, v); },
      onchange: (e) => { e.target.blur(); envoyerNiveau(l, Number(e.target.value)); } });
    n.append(
      el('button', { type: 'button', class: 'hl-interrupteur', role: 'switch', 'aria-checked': String(l.on),
        'aria-label': ok ? `Lumière ${l.room}` : `Lumière ${l.room} : ne répond pas, réessayer`,
        onclick: () => agir('set_light', { rooms: [l.room], on: ok ? !l.on : true }) }, soleil()),
      el('button', { type: 'button', class: 'hl-nom', onclick: () => detail(l.room) }, el('span', { text: majuscule(l.room) }), icone('droite')),
      etat, barre);
    return n;
  }

  // ======================================== Une pièce ========================================
  function teinteEnHexa(h, sat) {
    const f = (k0) => { const k = (k0 + h / 60) % 6; return Math.round(255 * (1 - sat * Math.max(0, Math.min(k, 4 - k, 1)))); };
    return `#${[f(5), f(3), f(1)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  }

  function roue(l) {
    const repere = el('span', { class: 'hl-repere' });
    const disque = el('div', { class: 'hl-roue', role: 'slider', tabindex: 0, 'aria-label': 'Roue des couleurs : touche une couleur' }, repere);
    const lire = (e) => {
      const r = disque.getBoundingClientRect();
      const x = e.clientX - (r.left + r.width / 2); const y = e.clientY - (r.top + r.height / 2);
      const sat = Math.min(1, Math.hypot(x, y) / (r.width / 2));
      const h = (Math.atan2(x, -y) * 180 / Math.PI + 360) % 360;
      Object.assign(repere.style, { left: `${50 + 50 * sat * Math.sin(h * Math.PI / 180)}%`, top: `${50 - 50 * sat * Math.cos(h * Math.PI / 180)}%`, display: 'block' });
      const hexa = teinteEnHexa(h, sat);
      repere.style.background = hexa;
      return hexa;
    };
    let glisse = false;
    disque.addEventListener('pointerdown', (e) => { glisse = true; disque.setPointerCapture(e.pointerId); lire(e); });
    disque.addEventListener('pointermove', (e) => { if (glisse) lire(e); });
    disque.addEventListener('pointerup', (e) => { if (!glisse) return; glisse = false; agir('set_light', { rooms: [l.room], on: true, couleur: lire(e) }); });
    if (l.couleur) repere.style.background = l.couleur;
    return disque;
  }

  function detail(nom) {
    page({ titre: majuscule(nom), contenu: () => {
      const l = (L.lights || []).find((x) => x.room === nom);
      if (!l) return el('p', { class: 'hl-vide', text: 'Cette pièce n’existe plus.' });
      const niveau = niveauDe(l);
      const ok = dispo(l);
      const lampe = el('div', { class: `hl-lampe${l.on ? ' allumee' : ''}${l.on && l.couleur ? ' coloree' : ''}` }, soleil());
      regler(lampe, l, niveau);
      const etat = el('strong', { class: 'hl-gros', text: ok ? (niveau ? `${niveau} %` : 'Éteinte') : 'Ne répond pas' });
      const pastille = (c) => el('button', { type: 'button', class: `hl-pastille${l.couleur && l.couleur.toLowerCase() === c.hexa.toLowerCase() ? ' choisie' : ''}`,
        title: majuscule(c.nom), 'aria-label': majuscule(c.nom), style: { background: c.hexa },
        onclick: () => agir('set_light', { rooms: [l.room], on: true, couleur: c.nom }) });
      return [
        el('div', { class: 'hl-detail' }, lampe, etat,
          el('button', { type: 'button', class: `socle-btn${l.on ? '' : ' plein'}`, text: l.on ? 'Éteindre' : 'Allumer', disabled: false,
            onclick: () => agir('set_light', { rooms: [l.room], on: !l.on }) })),
        el('label', { class: 'hl-champ' }, el('span', { text: 'Intensité' }),
          el('input', { type: 'range', min: 0, max: 100, value: niveau, disabled: !ok, 'aria-label': `Intensité ${l.room}`,
            oninput: (e) => { const v = Number(e.target.value); etat.textContent = v ? `${v} %` : 'Éteinte'; regler(lampe, { ...l, on: v > 0 }, v); },
            onchange: (e) => envoyerNiveau(l, Number(e.target.value)) })),
        (l.muettes || []).length ? el('p', { class: 'hl-erreur' }, icone('alerte'), `Ne répond pas : ${l.muettes.join(', ')}`) : null,
        ok && l.couleur_possible && (L.palette || []).length ? [
          el('h2', { class: 'hl-h2', text: 'Couleur' }),
          roue(l),
          el('div', { class: 'hl-pastilles' }, ...L.palette.filter((c) => !c.blanc).map(pastille)),
          el('h2', { class: 'hl-h2', text: 'Blancs' }),
          el('div', { class: 'hl-blancs' }, ...L.palette.filter((c) => c.blanc).map((c) => el('div', { class: 'hl-blanc' }, pastille(c),
            el('span', { class: 'hl-petit', text: majuscule(c.nom.replace('blanc ', '')) })))),
        ] : (ok ? el('p', { class: 'hl-note', text: 'Ces ampoules ne changent pas de couleur.' }) : null),
      ].flat();
    } });
  }

  // ---- Relier Home Assistant ---------------------------------------------------------------------------
  const CLE_HA = 'olympe-helios-ha';
  /** La page de connexion de Home Assistant ; il nous renvoie ici avec un code (lu au démarrage de l'appli). */
  function seConnecter(url) {
    const adresse = url.trim().replace(/\/+$/, '');
    if (!/^https?:\/\//.test(adresse)) { toast('Adresse : http://… (par exemple http://homeassistant.local:8123).'); return; }
    const state = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
    const retour = new URL(location.href); retour.hash = ''; ['code', 'state'].forEach((k) => retour.searchParams.delete(k));
    try { sessionStorage.setItem(CLE_HA, JSON.stringify({ state, url: adresse })); } catch { toast('Ce navigateur bloque la connexion : colle un jeton.'); return; }
    const q = new URLSearchParams({ client_id: `${location.origin}/`, redirect_uri: retour.toString(), state, response_type: 'code' });
    location.href = `${adresse}/auth/authorize?${q}`;
  }

  async function retourDeConnexion() {
    const q = new URLSearchParams(location.search);
    if (!q.get('code')) return;
    let attendu = null;
    try { attendu = JSON.parse(sessionStorage.getItem(CLE_HA) || 'null'); sessionStorage.removeItem(CLE_HA); } catch { /* rien */ }
    const propre = new URL(location.href); ['code', 'state'].forEach((k) => propre.searchParams.delete(k));
    history.replaceState(null, '', propre);
    if (!attendu || attendu.state !== q.get('state')) { toast('Connexion à Home Assistant interrompue : recommence.'); return; }
    toast('Connexion à Home Assistant…');
    const r = await agir('helios_ha_relier', { url: attendu.url, code: q.get('code'), client_id: `${location.origin}/` });
    if (r) toast(r.reponse);
  }

  function blocHomeAssistant() {
    const h = L.helios || {};
    if (h.reel) {
      return [
        el('p', { class: 'hl-petit', text: `Vraies ampoules, par Home Assistant (${h.ha_url}). Les pièces viennent de lumieres.yaml.` }),
        el('button', { type: 'button', class: 'socle-btn hl-large', onclick: () => seConnecter(h.ha_url) }, 'Se reconnecter'),
        el('button', { type: 'button', class: 'socle-btn hl-large', onclick: async () => {
          if (await confirmer('Revenir aux lumières simulées ? Olympe redémarre.', 'Simulées')) agir('helios_simule').then((r) => r && toast(r.reponse));
        } }, 'Revenir aux lumières simulées'),
      ];
    }
    const adresse = el('input', { type: 'url', value: h.ha_url || (h.trouves && h.trouves[0]) || '', placeholder: 'http://homeassistant.local:8123',
      'aria-label': 'Adresse de Home Assistant', autocomplete: 'off' });
    const chercher = el('button', { type: 'button', class: 'socle-btn hl-large', onclick: async () => {
      chercher.disabled = true; chercher.textContent = 'Recherche sur le réseau…';
      const r = await agir('helios_ha_chercher');
      chercher.disabled = false; chercher.textContent = 'Chercher Home Assistant';
      if (r) toast(r.reponse);
    } }, 'Chercher Home Assistant');
    const jeton = el('input', { type: 'password', placeholder: 'Jeton d’accès longue durée', 'aria-label': 'Jeton d’accès longue durée', autocomplete: 'off' });
    return [
      el('p', { class: 'hl-petit', text: h.relie ? 'Home Assistant est réglé mais pas joignable : les lumières sont simulées.'
        : 'Les lumières sont simulées. Relie Home Assistant pour piloter tes vraies ampoules.' }),
      chercher,
      (h.trouves || []).length > 1 ? el('div', { class: 'hl-trouves' }, ...h.trouves.map((u) => el('button', { type: 'button', class: 'hl-puce', text: u,
        onclick: () => { adresse.value = u; } }))) : null,
      el('label', { class: 'hl-champ' }, el('span', { text: 'Adresse de Home Assistant' }), adresse),
      el('button', { type: 'button', class: 'socle-btn plein hl-large', onclick: () => seConnecter(adresse.value) }, 'Se connecter à Home Assistant'),
      el('p', { class: 'hl-petit', text: 'Tu te connectes sur la page de Home Assistant, puis tu reviens ici : Hélios range tes ampoules d’après ses zones (pièces) et Olympe redémarre.' }),
      el('details', { class: 'hl-jeton' }, el('summary', { text: 'Ou coller un jeton longue durée' }),
        el('p', { class: 'hl-petit' }, 'Dans Home Assistant : ton profil, onglet « Sécurité », « Jetons d’accès longue durée », « Créer un jeton ». ',
          el('a', { href: '#', onclick: (e) => { e.preventDefault(); if (adresse.value) window.open(`${adresse.value.replace(/\/+$/, '')}/profile/security`, '_blank', 'noopener'); } }, 'Ouvrir')),
        jeton,
        el('button', { type: 'button', class: 'socle-btn hl-large', onclick: () => agir('helios_ha_relier', { url: adresse.value, jeton: jeton.value }).then((r) => r && toast(r.reponse)) }, 'Relier avec ce jeton')),
    ];
  }

  function reglages() {
    page({ titre: 'Réglages', contenu: () => [
      Appli.olympe ? el('a', { class: 'socle-btn hl-large', href: './' }, icone('olympe'), 'Retour à Olympe') : null,
      el('h2', { class: 'hl-h2', text: 'Vraies ampoules' }),
      blocHomeAssistant(),
      el('h2', { class: 'hl-h2', text: 'Apparence' }),
      el('div', { class: 'hl-segments' }, ...[['auto', 'Automatique'], ['clair', 'Clair'], ['sombre', 'Sombre']].map(([k, t]) => el('button', {
        type: 'button', role: 'radio', 'aria-checked': String(Appli.theme.lire() === k), class: Appli.theme.lire() === k ? 'on' : '', text: t,
        onclick: () => { Appli.theme.changer(k); Appli.redessiner(); } }))),
      el('p', { class: 'hl-petit centre', text: 'Hélios · les lumières · une subordonnée d’Olympe' }),
    ].flat() });
  }

  function dessiner(etat) {
    L = { lights: etat.lights || [], palette: etat.palette || [], erreur: etat.lights_erreur || null, helios: etat.helios || {} };
    const garde = Appli.racine.querySelector('.hl-defile');
    const defilement = garde ? garde.scrollTop : 0;
    Appli.racine.replaceChildren(ecran());
    const nouveau = Appli.racine.querySelector('.hl-defile');
    if (nouveau) nouveau.scrollTop = defilement;
  }

  Appli.demarrer({ donnees: (etat) => [etat.lights, etat.palette, etat.lights_erreur, etat.helios], dessiner });
  retourDeConnexion();
})();
