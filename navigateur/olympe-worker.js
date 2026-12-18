// Olympe-web : Olympe lui-même, en Python dans le navigateur (Pyodide), dans un Web Worker
// pour que la page reste fluide. Reçoit les demandes de la page (pont.js), répond comme le
// serveur d'Olympe (olympe/navigateur.py). Les données (data/) sont gardées par le navigateur
// (IndexedDB) et enregistrées après chaque demande, et régulièrement.
'use strict';

importScripts('../pyodide/pyodide.js');

const etape = (texte, extra = {}) => self.postMessage({ etape: texte, ...extra });
let pyodide = null;

async function enregistrer() {
  if (!pyodide) return;
  await new Promise((ok) => pyodide.FS.syncfs(false, () => ok()));
}

let enregistrement = null;
function enregistrerBientot() {
  clearTimeout(enregistrement);
  enregistrement = setTimeout(enregistrer, 400);
}

const pret = (async () => {
  etape('Chargement de Python…');
  pyodide = await loadPyodide({ indexURL: new URL('../pyodide/', self.location).href });
  etape('Chargement des bibliothèques…');
  await pyodide.loadPackage(['cryptography', 'pyodide-http', 'pyyaml', 'ssl', 'tzdata'], { messageCallback: () => {} });
  etape('Chargement d’Olympe…');
  const code = await (await fetch('../olympe.zip')).arrayBuffer();
  pyodide.FS.mkdirTree('/app');
  pyodide.unpackArchive(code, 'zip', { extractDir: '/app' });
  pyodide.FS.mkdirTree('/app/data');
  pyodide.FS.mount(pyodide.FS.filesystems.IDBFS, {}, '/app/data');
  await new Promise((ok, ko) => pyodide.FS.syncfs(true, (e) => (e ? ko(e) : ok())));
  etape('Réveil des dieux…');
  pyodide.runPython(`
import sys
sys.path.insert(0, "/app")
import pyodide_http
pyodide_http.patch_all()          # urllib passe par le navigateur (météo, GitHub, Home Assistant…)
`);
  const olympe = pyodide.pyimport('olympe.navigateur').demarrer();
  await enregistrer();
  setInterval(enregistrer, 5000);               // minuteurs, synchronisation : écrits en fond
  etape('Prêt', { pret: true });
  return olympe;
})().catch((erreur) => {
  etape(`Olympe ne démarre pas : ${erreur.message}`, { erreur: true });
  throw erreur;
});

self.onmessage = async (e) => {
  const { id, methode, chemin, corps } = e.data;
  try {
    const olympe = await pret;
    const reponse = JSON.parse(olympe.requete(methode, chemin, corps));
    self.postMessage({ id, ...reponse });
    if (methode !== 'GET') enregistrerBientot();
  } catch (erreur) {
    self.postMessage({ id, status: 503, corps: JSON.stringify({ error: `Olympe ne démarre pas : ${erreur.message}` }) });
  }
};
