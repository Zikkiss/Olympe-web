// Carte d’Orphée, chargée par Iris (olympe/web/static/app.js) si Orphée est chargé.
// Voir « Le contrat d'une carte » dans app.js. Tout est dans une fonction : les noms
// ci-dessous ne gênent pas ceux des autres dieux.

'use strict';

(() => {
  const {
    el, icone: godIcon, trait: stroke, agir: act, majuscule: capitalize, pourcent: percent,
    guillemets: quote, deuxChiffres: pad2, NBSP, NARROW_NBSP, SVG_NS,
  } = Iris;

  // ---- Orphée : la musique ----------------------------------------------------------------

  const msClock = (ms) => `${Math.floor(ms / 60000)}:${pad2(Math.floor((ms % 60000) / 1000))}`;
  let musicReceived = { at: 0, progress: 0 };

  function drawMusic(state) {
    const m = state.music;
    const ouvrir = el('div', { class: 'generic-actions' },
      el('button', { class: 'btn', type: 'button', text: 'Ouvrir Orphée', onclick: () => Iris.ouvrirAppli('orphee') }));
    if (!m) return [el('p', { class: 'empty-note', text: `Rien ne joue. Dis par exemple ${quote('mets de la musique')}.` }), ouvrir];
    musicReceived = { at: Date.now(), progress: m.progress_ms };
    const cover = m.image && m.image.startsWith('https://i.scdn.co/')
      ? el('img', { class: 'cover', src: m.image, alt: `Pochette de ${m.album || m.title}` })
      : el('div', { class: 'cover' }, godIcon('orphee'));
    const play = el('button', {
      class: 'round big', type: 'button', 'aria-label': m.playing ? 'Pause' : 'Lecture',
      onclick: () => act(m.playing ? 'pause_music' : 'play_music', {}),
    }, stroke(m.playing ? '<path d="M8 5v14M16 5v14" stroke-width="3"/>' : '<path d="M7 4l13 8-13 8z" fill="currentColor"/>'));
    const volume = el('input', { type: 'range', min: 0, max: 100, value: m.volume ?? 50, 'aria-label': 'Volume' });
    volume.addEventListener('change', () => { volume.blur(); act('music_volume', { level: Number(volume.value) }); });
    return [el('div', { class: 'music' }, cover,
      el('div', { class: 'music-info' },
        el('span', { class: 't', text: m.title }),
        el('span', { class: 'a', text: m.artists }),
        el('span', { class: 'al', text: [m.album, m.device && `sur ${m.device}`].filter(Boolean).join(' · ') }),
        el('div', { class: 'bar' }, el('span', { id: 'music-bar', style: { width: `${(100 * m.progress_ms) / (m.duration_ms || 1)}%` } })),
        el('div', { class: 'times' }, el('span', { id: 'music-time', text: msClock(m.progress_ms) }), el('span', { text: msClock(m.duration_ms) })),
        el('div', { class: 'controls' },
          el('button', { class: 'round', type: 'button', 'aria-label': 'Morceau précédent', onclick: () => act('previous_track') },
            stroke('<path d="M18 5L8 12l10 7zM6 5v14"/>')),
          play,
          el('button', { class: 'round', type: 'button', 'aria-label': 'Morceau suivant', onclick: () => act('next_track') },
            stroke('<path d="M6 5l10 7-10 7zM18 5v14"/>')),
          el('label', { class: 'volume' }, 'Volume', volume)))), ouvrir];
  }

  /** La barre avance toute seule entre deux nouvelles du serveur (toutes les 5 s). */
  function updateMusicProgress(state) {
    const m = state.music;
    if (!m || !m.playing) return;
    const progress = Math.min(m.duration_ms, musicReceived.progress + (Date.now() - musicReceived.at));
    const bar = document.getElementById('music-bar');
    const time = document.getElementById('music-time');
    if (bar) bar.style.width = `${(100 * progress) / (m.duration_ms || 1)}%`;
    if (time) time.textContent = msClock(progress);
  }

  Iris.carte('orphee', {
    titre: 'Musique',
    donnees: (s) => [s.music && { ...s.music, progress_ms: 0 }],
    dessiner: drawMusic,
    animer: updateMusicProgress,
    ordre: 10,
    tuile: (s) => {
      if (!s.music) return null;
      const m = s.music;
      return Iris.tuile('orphee', m.playing ? m.device : 'en pause',
        el('span', { class: 'track-title', text: m.title }),
        el('span', { class: 'sub', text: m.artists }),
        el('span', { class: 'bar' }, el('span', { style: { width: `${(100 * m.progress_ms) / (m.duration_ms || 1)}%` } })));
    },
  });
})();
