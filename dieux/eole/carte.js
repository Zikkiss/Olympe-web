// Carte d’Éole, chargée par Iris (olympe/web/static/app.js) si Éole est chargé.
// Voir « Le contrat d'une carte » dans app.js. Tout est dans une fonction : les noms
// ci-dessous ne gênent pas ceux des autres dieux.

'use strict';

(() => {
  const {
    el, icone: godIcon, trait: stroke, agir: act, majuscule: capitalize, pourcent: percent,
    guillemets: quote, deuxChiffres: pad2, NBSP, NARROW_NBSP, SVG_NS,
  } = Iris;

  // ---- Éole : la météo ------------------------------------------------------------------

  /** Dessin du temps d'après le code météo (WMO) : soleil, nuages, pluie, neige, orage, brouillard. */
  function weatherArt(code, cls = '') {
    const sun = '<circle class="sunc" cx="32" cy="32" r="10" stroke-width="4"/><path class="sunc" stroke-width="4" d="M32 8v6M32 50v6M8 32h6M50 32h6M15 15l4 4M45 45l4 4M15 49l4-4M45 19l4-4"/>';
    const cloud = (y = 0) => `<path class="cloud" stroke-width="3.5" d="M18 ${40 + y}h28a10 10 0 0 0 0-20 14 14 0 0 0-26.6-3A11 11 0 0 0 18 ${40 + y}z"/>`;
    let inner;
    if (code <= 1) inner = sun;
    else if (code === 2) inner = '<circle class="sunc" cx="24" cy="22" r="8" stroke-width="3.5"/><path class="sunc" stroke-width="3.5" d="M24 6v4M8 22h4M12.7 10.7l2.8 2.8M35.3 10.7l-2.8 2.8"/>' + cloud(6);
    else if (code === 3) inner = cloud(2);
    else if (code === 45 || code === 48) inner = '<path class="cloud" stroke-width="3.5" d="M12 24h40M8 32h48M14 40h36M20 48h24"/>';
    else if ([71, 73, 75, 77, 85, 86].includes(code)) inner = cloud(-4) + '<path class="flake" stroke-width="5" d="M22 48h.01M32 53h.01M42 47h.01M27 58h.01M38 59h.01"/>';
    else if (code >= 95) inner = cloud(-4) + '<path class="bolt" stroke-width="3.5" d="M33 40l-6 10h8l-5 10"/>';
    else inner = cloud(-4) + '<path class="drop" stroke-width="3.5" d="M23 45l-3 8M33 45l-3 8M43 45l-3 8"/>';
    const svg = stroke(inner, '0 0 64 64');
    svg.setAttribute('class', `wx ${cls}`);
    return svg;
  }

  function adviceBox(day) {
    const what = day.snow ? 'neige' : 'pluie';
    if (day.umbrella === 'oui') return el('div', { class: 'advice' }, el('b', { text: 'Prends un parapluie' }), `${percent(day.rain_p)} de risque de ${what}${day.rain_mm >= 1 ? `, ${Math.round(day.rain_mm)}${NBSP}mm` : ''}`);
    if (day.umbrella === 'peut-être') return el('div', { class: 'advice' }, el('b', { text: 'Un parapluie, au cas où' }), `${percent(day.rain_p)} de risque de ${what}`);
    const coat = day.max <= 12 ? 'Prends un manteau' : day.max <= 18 ? 'Une veste suffira' : 'Pas besoin de parapluie';
    return el('div', { class: 'advice calm' }, el('b', { text: coat }), `${percent(day.rain_p)} de risque de pluie`);
  }

  function drawWeather(state) {
    const w = state.weather;
    if (!w) return [el('p', { class: 'empty-note', text: `Demande par exemple ${quote('quel temps demain ?')}.` })];
    const days = w.days || [];
    const main = days[w.focus[0]] || days[0];
    const today = w.focus.length === 1 && w.focus[0] === 0;
    const several = w.focus.length > 1;
    const head = el('div', { class: 'wx-main' },
      weatherArt(today ? w.current.code : main.code, 'wx-art'),
      el('div', { class: 'wx-temp' },
        today
          ? el('span', { class: 'deg', text: `${w.current.temperature}°` })
          : el('span', { class: 'deg' }, `${main.min}° `, el('span', { class: 'sep', text: '/' }), ` ${main.max}°`),
        el('span', { class: 'what', text: capitalize(today ? w.current.description : main.description) }),
        today ? el('span', { class: 'god', text: `Ressenti ${w.current.feels}°, aujourd’hui de ${main.min}° à ${main.max}°` }) : null),
      el('div', { class: 'wx-side' },
        adviceBox(main),
        el('div', { class: 'kv' }, el('span', { text: 'Vent' }), el('span', { text: `jusqu’à ${main.wind}${NBSP}km/h` })),
        el('div', { class: 'kv' }, el('span', { text: 'Soleil' }), el('span', { text: `${main.sunrise} à ${main.sunset}` }))));
    const strip = el('div', { class: 'wx-days' }, ...days.map((d, i) => el('div', {
      class: !several && w.focus.includes(i) ? 'wx-day is-focus' : 'wx-day', title: capitalize(d.description),
    },
    el('span', { class: 'd', text: d.short }), weatherArt(d.code),
    el('b', { text: `${d.max}°` }), el('span', { class: 'lo', text: `${d.min}°` }),
    el('span', { class: 'bar', title: `${percent(d.rain_p)} de risque de pluie` }, el('span', { style: { width: `${d.rain_p}%` } })))));
    return several ? [strip] : [head, strip];
  }

  Iris.carte('eole', {
    titre: (s) => (s.weather ? `${s.weather.title} à ${s.weather.place}` : 'Météo'),
    donnees: (s) => [s.weather],
    dessiner: drawWeather,
    ordre: 40,
    tuile: (s, f) => {
      if (!s.weather_now || f.god === 'eole') return null;
      const w = s.weather_now;
      return Iris.tuile('eole', w.place,
        el('span', { class: 'tile-line' }, el('span', { text: capitalize(w.description) }), el('span', { class: 'big-num', text: `${w.temperature}°` })));
    },
  });
})();
