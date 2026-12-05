// Carte d’Hélios, chargée par Iris (olympe/web/static/app.js) si Hélios est chargé.
// Voir « Le contrat d'une carte » dans app.js. Tout est dans une fonction : les noms
// ci-dessous ne gênent pas ceux des autres dieux.

'use strict';

(() => {
  const {
    el, icone: godIcon, trait: stroke, agir: act, majuscule: capitalize, pourcent: percent,
    guillemets: quote, deuxChiffres: pad2, NBSP, NARROW_NBSP, SVG_NS,
  } = Iris;

  /** Le soleil d'Hélios : un disque et huit rayons ; le CSS allonge les rayons selon l'intensité. */
  function sunIcon() {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'sun');
    svg.setAttribute('viewBox', '-12 -12 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const disc = document.createElementNS(SVG_NS, 'circle');
    disc.setAttribute('class', 'disc');
    disc.setAttribute('r', '4.2');
    svg.append(disc);
    for (let i = 0; i < 8; i += 1) {
      const ray = document.createElementNS(SVG_NS, 'line');
      ray.setAttribute('class', 'ray');
      ray.setAttribute('y1', '-6.8');
      ray.setAttribute('y2', '-10.2');
      ray.setAttribute('transform', `rotate(${i * 45})`);
      svg.append(ray);
    }
    return svg;
  }

  function setLevel(room, on, level) {
    const l = on ? level / 100 : 0;
    room.style.setProperty('--level', l.toFixed(2));
    room.style.setProperty('--glow', (on ? 0.3 + 0.7 * l : 0).toFixed(2));
  }

  const etat = (niveau) => (niveau > 0 ? `Allumée, ${percent(niveau)}` : 'Éteinte');
  // disponible : au moins une ampoule répond ; muettes : celles de la pièce qui ne répondent pas
  const disponible = (light) => light.disponible !== false;
  const enPlus = (light) => (light.muettes && light.muettes.length
    ? ` · ${light.muettes.length} ne répond${light.muettes.length > 1 ? 'ent' : ''} pas` : '');

  // ---- Couleurs : roue + pastilles, dans une fenêtre ---------------------------------------
  /** Teinte (0-360°), saturation (0-1) -> « #rrggbb » (luminosité pleine : c'est l'intensité qui la règle). */
  function teinteEnHexa(h, sat) {
    const f = (n) => {
      const k = (n + h / 60) % 6;
      return Math.round(255 * (1 - sat * Math.max(0, Math.min(k, 4 - k, 1))));
    };
    return `#${[f(5), f(3), f(1)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  }

  /** La roue : un clic (ou un glissé) choisit la teinte (l'angle) et la saturation (la distance au centre). */
  function roue(couleurActuelle, choisir) {
    const repere = el('span', { class: 'roue-repere' });
    const disque = el('div', { class: 'roue', role: 'slider', tabindex: 0,
      'aria-label': 'Roue des couleurs : touche une couleur' }, repere);
    const lire = (event) => {
      const r = disque.getBoundingClientRect();
      const x = event.clientX - (r.left + r.width / 2);
      const y = event.clientY - (r.top + r.height / 2);
      const sat = Math.min(1, Math.hypot(x, y) / (r.width / 2));
      const h = (Math.atan2(x, -y) * 180 / Math.PI + 360) % 360;     // 0° en haut, sens des aiguilles
      Object.assign(repere.style, { left: `${50 + 50 * sat * Math.sin(h * Math.PI / 180)}%`,
        top: `${50 - 50 * sat * Math.cos(h * Math.PI / 180)}%`, display: 'block' });
      const hexa = teinteEnHexa(h, sat);
      repere.style.background = hexa;
      return hexa;
    };
    let glisse = false;
    disque.addEventListener('pointerdown', (e) => { glisse = true; disque.setPointerCapture(e.pointerId); lire(e); });
    disque.addEventListener('pointermove', (e) => { if (glisse) lire(e); });
    disque.addEventListener('pointerup', (e) => { if (!glisse) return; glisse = false; choisir(lire(e)); });
    if (couleurActuelle) repere.style.background = couleurActuelle;
    return disque;
  }

  function ouvrirCouleurs(light, palette) {
    const choisir = (couleur) => act('set_light', { rooms: [light.room], on: true, couleur });
    const pastille = (c) => el('button', { type: 'button', class: `pastille${c.blanc ? ' est-blanc' : ''}`,
      title: capitalize(c.nom), 'aria-label': capitalize(c.nom), style: { background: c.hexa },
      onclick: () => choisir(c.nom) });
    Iris.fenetre({
      titre: `Couleur · ${capitalize(light.room)}`,
      intro: 'Touche la roue ou une pastille : la lumière change tout de suite.',
      annuler: false,
      texteValider: 'Fermer',
      contenu: [
        roue(light.couleur, choisir),
        el('p', { class: 'fenetre-section', text: 'Couleurs' }),
        el('div', { class: 'pastilles' }, ...palette.filter((c) => !c.blanc).map(pastille)),
        el('p', { class: 'fenetre-section', text: 'Blancs' }),
        el('div', { class: 'pastilles' }, ...palette.filter((c) => c.blanc).map((c) => el('div', { class: 'blanc-choix' },
          pastille(c), el('span', { text: capitalize(c.nom.replace('blanc ', '')) })))),
      ],
    });
  }

  function roomTile(light, palette) {
    // Allumée sans intensité connue : 100 %. Éteinte : le curseur est à 0
    // (le faire glisser allume la pièce à ce niveau ; le ramener à 0 l'éteint).
    const level = light.on ? (light.brightness_pct ?? 100) : 0;
    const teinte = light.on && light.couleur;
    const dispo = disponible(light);
    const room = el('div', { class: `room${light.on ? ' is-on' : ''}${teinte ? ' a-couleur' : ''}${dispo ? '' : ' indisponible'}` });
    setLevel(room, light.on, level);
    if (teinte) room.style.setProperty('--teinte', light.couleur);
    const state = el('span', { class: 'state', text: dispo ? etat(level) + enPlus(light) : 'Indisponible',
      title: (light.muettes || []).length ? `Ne répond pas : ${light.muettes.join(', ')}` : null });
    // Indisponible : un clic réessaie d'allumer (l'ampoule a peut-être été rebranchée)
    const toggle = el('button', {
      class: 'room-toggle', type: 'button', role: 'switch', 'aria-checked': String(light.on),
      'aria-label': dispo ? `Lumière ${light.room}` : `Lumière ${light.room} : indisponible, réessayer`,
      onclick: () => act('set_light', { rooms: [light.room], on: dispo ? !light.on : true }),
    }, sunIcon(), el('span', { class: 'name', text: capitalize(light.room) }), state);
    const slider = el('input', { type: 'range', min: 0, max: 100, value: level, 'aria-label': `Intensité ${light.room}`,
      disabled: !dispo });
    slider.addEventListener('input', () => {
      const niveau = Number(slider.value);
      state.textContent = etat(niveau) + enPlus(light);
      setLevel(room, niveau > 0, niveau);          // aperçu pendant qu'on fait glisser
    });
    slider.addEventListener('change', () => {
      slider.blur();
      const niveau = Number(slider.value);
      act('set_light', niveau > 0
        ? { rooms: [light.room], on: true, brightness_pct: niveau }
        : { rooms: [light.room], on: false });
    });
    room.append(toggle, el('div', { class: 'level' }, slider));
    if (dispo && light.couleur_possible && palette.length) {
      room.append(el('button', { type: 'button', class: 'room-couleur', title: 'Couleur',
        'aria-label': `Couleur ${light.room}`, style: teinte ? { background: light.couleur } : {},
        onclick: () => ouvrirCouleurs(light, palette) }));
    }
    return room;
  }

  function drawRooms(state) {
    const lights = state.lights || [];
    if (!lights.length) return el('p', { class: 'empty-note', text: 'Aucune lumière configurée.' });
    const pieces = el('div', { class: 'rooms' }, ...lights.map((l) => roomTile(l, state.palette || [])));
    return el('div', { class: 'rooms-bloc' },
      state.lights_erreur ? el('p', { class: 'rooms-erreur', text: `Lumières injoignables : ${state.lights_erreur}` }) : null,
      toutBarre(lights), pieces,
      el('div', { class: 'generic-actions' },
        el('button', { class: 'btn ghost small', type: 'button', text: 'Ouvrir Hélios', onclick: () => Iris.ouvrirAppli('helios') })));
  }

  /** « Tout allumer » / « Tout éteindre » côte à côte, et combien sont allumées. */
  function toutBarre(lights) {
    const rooms = lights.map((l) => l.room);
    const allumees = lights.filter((l) => l.on).length;
    const segment = (texte, on, actif) => el('button', {
      type: 'button', class: `tout-segment${actif ? ' on' : ''}`, text: texte, 'aria-pressed': String(actif),
      onclick: () => act('set_light', { rooms, on }) });
    return el('div', { class: 'tout-barre' },
      el('div', { class: 'tout-segments', role: 'group', 'aria-label': 'Toutes les lumières' },
        segment('Tout allumer', true, allumees === lights.length),
        segment('Tout éteindre', false, allumees === 0)),
      el('span', { class: 'tout-compte', text: `${allumees} allumée${allumees > 1 ? 's' : ''} sur ${lights.length}` }));
  }

  Iris.carte('helios', {
    titre: 'La maison',
    donnees: (s) => [s.lights, s.palette, s.lights_erreur],
    dessiner: (s) => [drawRooms(s)],
    montrer: () => 'accueil',
    accueil: (s) => [drawRooms(s)],
    ordreAccueil: 10,
    ordre: 30,
    raccourcis: false,                  // « Tout allumer / Tout éteindre » sont déjà dans la carte
    tuile: (s, f) => {
      const lights = s.lights || [];
      if (!lights.length || f.god === 'accueil' || f.god === 'helios') return null;
      const on = lights.filter((l) => l.on).length;
      return Iris.tuile('helios', null,
        el('span', { class: 'tile-line' }, el('span', { text: `${on} lumière${on > 1 ? 's' : ''} sur ${lights.length}` }),
          el('span', { class: 'dots' }, ...lights.map((l) => el('span', {
            class: l.on ? 'on' : (disponible(l) ? '' : 'indisponible'),
            title: disponible(l) ? l.room : `${l.room} (indisponible)` })))));
    },
  });
})();
