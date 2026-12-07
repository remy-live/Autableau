// ==============================================================================
// LE SERVICE WORKER — ET LA SEULE QUESTION QUI COMPTE
//
// « Oui go, et ça se met à jour avec la dernière version ??? »
//
// C'est LE piège de cette technique, et il est mortel pour un projet qui
// publie plusieurs fois par jour. Un service worker ordinaire répond d'abord
// par son cache : l'application s'ouvre instantanément, et sert éternellement
// la version du jour de l'installation. L'enseignant installe en novembre et
// travaille en juin sur l'application de novembre, sans que rien ne le lui
// dise. On aurait gagné une icône et perdu les mises à jour.
//
// CE SERVICE WORKER DEMANDE TOUJOURS LE RÉSEAU D'ABORD.
//
//   réseau joignable  → on sert ce que le serveur donne, c'est-à-dire la
//                       dernière version, et on en met une copie de côté ;
//   réseau absent     → on sert la copie, qui est la dernière version VUE.
//
// On paie cela d'un aller-retour réseau au démarrage. C'est le bon marché :
// une application de classe doit être à jour, et doit survivre à un wifi
// d'école qui tombe — dans cet ordre.
//
// IL NE FAUT DONC PAS LIRE CE CACHE COMME UNE OPTIMISATION DE VITESSE. C'est
// un filet : il ne sert que lorsque le réseau a dit non.
// ==============================================================================

// Le nom change à chaque version de l'application : l'ancien cache est jeté au
// lieu de traîner. Ce numéro suit ceux de « index.html ».
const CACHE = 'au-tableau-v523';

// CE QU'ON MET DE CÔTÉ DÈS L'INSTALLATION — AUX ADRESSES EXACTES.
//
// L'audit l'a montré : la liste d'origine gardait « ./script.js », alors que
// la page demande « script.js?v=513 ». Pour le cache, ce sont deux adresses
// différentes : hors ligne, la page s'affichait, mais sans un seul de ses
// scripts — un tableau mort. On lit donc la page elle-même à l'installation,
// et l'on met de côté ce qu'ELLE demande, numéro de version compris. Plus
// rien à tenir à jour à la main ici.
const LE_NÉCESSAIRE = [
    './',
    './index.html',
    './manifest.webmanifest',
    './icones/icone-192.png',
    './icones/icone-512.png'
];

// Ce que l'application charge PLUS TARD, à la demande (formules, Python, carte
// du monde, lecture des PDF). La page ne les nomme pas : il faut les écrire
// ici, avec le même numéro que le code qui les charge.
const À_LA_DEMANDE = [
    './lib/mathjax/tex-svg.js?v=2',
    './lib/mathlive/mathlive.min.js',
    './lib/mathlive/polices.css',
    './lib/skulpt/skulpt.min.js?v=1',
    './lib/skulpt/skulpt-stdlib.js?v=1',
    './lib/pdfjs/pdf.worker.min.js'
];

// Les adresses locales que « index.html » charge : scripts, feuilles de
// style, icônes, manifeste. Les adresses vers ailleurs (polices en ligne…)
// restent au réseau.
function adressesDeLaPage(html) {
    const vues = new Set();
    const motif = /<(?:script|link)\b[^>]*?\b(?:src|href)\s*=\s*["']([^"']+)["']/gi;
    let m;
    while ((m = motif.exec(html))) {
        const a = m[1].trim();
        if (!a || /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(a)) continue;
        vues.add(a.startsWith('./') ? a : './' + a);
    }
    return [...vues];
}

self.addEventListener('install', (e) => {
    // ON N'ATTEND PAS QUE TOUS LES ONGLETS SE FERMENT. Sans « skipWaiting », un
    // service worker neuf reste en attente tant qu'une ancienne page vit — et
    // une application de tableau reste ouverte toute la journée. La mise à jour
    // n'arriverait qu'au prochain démarrage de l'ordinateur.
    e.waitUntil(
        caches.open(CACHE)
            .then(c => fetch('./index.html', { cache: 'no-cache' })
                .then(rep => rep.ok ? rep.text() : '')
                .catch(() => '')
                .then(html => {
                    const toutes = [...new Set([...LE_NÉCESSAIRE, ...adressesDeLaPage(html), ...À_LA_DEMANDE])];
                    // UN FICHIER PAR UN FICHIER. « addAll » échoue en bloc : un
                    // seul chemin qui a bougé, et le filet restait vide. Ici, ce
                    // qui manque manque seul.
                    return Promise.all(toutes.map(u => c.add(new Request(u, { cache: 'no-cache' })).catch(() => { })));
                }))
            .catch(() => { })
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (e) => {
    e.waitUntil(
        caches.open(CACHE)
            .then(c => c.match('./index.html'))
            // L'ANCIEN FILET N'EST JETÉ QUE SI LE NEUF TIENT. Une installation
            // faite sur un wifi qui flanche peut laisser le cache neuf vide :
            // jeter l'ancien laissait alors l'application sans rien hors ligne.
            .then(tient => tient ? caches.keys()
                .then(noms => Promise.all(noms.filter(n => n !== CACHE).map(n => caches.delete(n))))
                : null)
            .catch(() => { })
            // Et l'on prend la main sur les pages déjà ouvertes, sans attendre
            // qu'elles soient rechargées.
            .then(() => self.clients.claim())
    );
});

// Hors ligne : la copie exacte ; à défaut, la même adresse dans un autre
// numéro de version (« script.js?v=512 » vaut mieux que rien) — dans le cache
// neuf comme dans un ancien qu'on a gardé. La page d'accueil ne sert de
// réponse qu'à une NAVIGATION : servie à la place d'un script, elle le
// faisait échouer avec une erreur de syntaxe incompréhensible.
function horsLigne(req) {
    return caches.match(req)
        .then(vu => vu || caches.match(req, { ignoreSearch: true }))
        .then(vu => vu || (req.mode === 'navigate'
            ? caches.match('./index.html', { ignoreSearch: true })
            : null))
        .then(vu => vu || Response.error());
}

self.addEventListener('fetch', (e) => {
    const req = e.request;
    // On ne se mêle que de ce qu'on sait rejouer : les lectures, sur notre
    // propre origine. Un envoi, une requête vers ailleurs — Dropbox, Google —
    // passent sans qu'on y touche.
    if (req.method !== 'GET') return;
    const url = new URL(req.url);
    if (url.origin !== self.location.origin) return;

    e.respondWith(
        fetch(req)
            .then(rep => {
                // On ne garde que ce qui est bon : une erreur 404 mise en cache
                // serait servie hors ligne comme si c'était la page.
                if (rep && rep.ok && rep.type === 'basic') {
                    const copie = rep.clone();
                    caches.open(CACHE).then(c => c.put(req, copie)).catch(() => { });
                }
                return rep;
            })
            .catch(() => horsLigne(req))
    );
});
