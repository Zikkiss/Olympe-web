// Olympe-web : le pont entre la page d'Olympe (static/app.js, inchangée) et Olympe lui-même,
// qui tourne en Python dans le navigateur (olympe-worker.js, avec Pyodide).
// La page croit parler à un serveur : ses fetch('/api/...') arrivent ici et partent vers le
// Worker, qui répond comme le serveur d'Olympe (olympe/navigateur.py). Le reste (fichiers de la
// page, cartes des dieux) est servi normalement.
'use strict';

(() => {
  const worker = new Worker('navigateur/olympe-worker.js');
  const enAttente = new Map();
  let numero = 0;
  worker.onmessage = (e) => {
    const m = e.data;
    if (m.etape) {                                        // démarrage : ce qui se charge
      const reveil = document.getElementById('reveil');   // (la page n'était pas encore là au chargement)
      if (reveil) reveil.querySelector('.reveil-etape').textContent = m.etape;
      if (m.pret && reveil) reveil.remove();
      if (m.erreur && reveil) reveil.classList.add('erreur');
      return;
    }
    const repondre = enAttente.get(m.id);
    enAttente.delete(m.id);
    if (repondre) repondre(m);
  };

  const fetchDuNavigateur = window.fetch.bind(window);
  window.fetch = (entree, options = {}) => {
    const url = new URL(typeof entree === 'string' ? entree : entree.url, window.location.href);
    if (url.origin !== window.location.origin || !url.pathname.startsWith('/api/')) {
      return fetchDuNavigateur(entree, options);
    }
    return new Promise((resolve) => {
      const id = ++numero;
      enAttente.set(id, (r) => resolve(new Response(r.corps, {
        status: r.status, headers: { 'Content-Type': 'application/json' },
      })));
      worker.postMessage({ id, methode: options.method || 'GET', chemin: url.pathname + url.search,
        corps: typeof options.body === 'string' ? options.body : null });
    });
  };
  window.OLYMPE_WEB = true;

  // Hors ligne : les fichiers du site restent en cache (sw.js)
  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
