// LES TIROIRS ONT DISPARU
//
//   « Supprime les tiroirs. »
//
// C'est le dernier geste de la série, et c'est celui où tout peut se
// perdre d'un coup. Six commits ont relogé les trente-neuf boutons du
// tiroir du bas — vingt derrière « Séance », six dans la colonne, neuf au
// catalogue, deux dans le menu de la page. Ce chapitre vérifie que les
// meubles partent SANS emporter ce qu'ils contenaient.
//
// TROIS MEUBLES, ET ON NE LES TRAITE PAS PAREIL, PARCE QU'ILS NE SONT PAS
// LA MÊME CHOSE :
//
// Le TIROIR DU BAS et le TIROIR DES PLUGINS sont des panneaux posés sur le
// tableau. Tout ce qu'ils portaient a une autre porte : ils disparaissent.
//
// Le TIROIR DE DROITE, lui, tient la liste des tableaux et celle des
// interfaces — des choses qu'aucune autre porte ne montre. Ce qui est un
// MEUBLE chez lui, c'est sa poignée collée au bord de l'écran, là en
// permanence, qui mange la place et offre un second chemin vers ce que
// « Séance » ouvre déjà. La poignée part ; le panneau devient ce qu'on
// appelle, et non ce qui attend.
//
// MAIS SA POIGNÉE REVIENT QUAND IL EST OUVERT, et ce n'est pas un détail :
// c'est par elle qu'on le referme. La cacher tout le temps aurait remplacé
// un meuble permanent par un panneau sans sortie.
//
// ET ILS SONT CACHÉS, PAS RETIRÉS DU DOCUMENT. Les panneaux CLIQUENT les
// boutons d'origine ; les effacer vraiment demanderait de réécrire vingt
// fonctions, c'est-à-dire de créer le second chemin qu'on passe six commits
// à éviter. Un bouton caché que l'on commande reste une seule vérité ; un
// bouton réécrit en fait deux.
const { creerRapport, ouvrirApp, APP_URL } = require('./harness.cjs');

// Quelques-unes des vingt, prises dans chaque colonne du panneau : si le
// tiroir caché cassait la commande, ce sont elles qui le diraient.
const TEMOINS = [
    { nom: 'Mes tableaux', source: 'btn-tableaux' },
    // CE TÉMOIN A CHANGÉ DE NOM AVEC « IMPORTER ».
    //
    // Il nommait « PDF, image, son, vidéo… », entrée réunie depuis sous
    // « Ouvrir un fichier… » avec trois autres. On ne le remplace pas par
    // l'aiguilleur : ce que ce chapitre éprouve, c'est qu'un bouton du
    // TIROIR CACHÉ répond encore quand le panneau le commande — et le
    // sélecteur de l'aiguilleur, lui, n'est pas dans le tiroir. On prend donc
    // un autre bouton du tiroir, servi en direct : le nuage.
    { nom: 'Depuis l’ordinateur ou le nuage', source: 'btn-drive' },
    { nom: 'En image ou en PDF, tout ou partie…', source: 'btn-export-page' },
    { nom: 'Tout effacer', source: 'btn-trash-now' }
];

module.exports = async function (browser) {
    const r = creerRapport('Les tiroirs ont disparu');
    const { context, page, erreurs } = await ouvrirApp(browser);
    await page.waitForFunction(
        () => document.querySelectorAll('#plugins-grid .btn').length > 20,
        { timeout: 20000 });
    await page.waitForTimeout(1200);

    const vuDansLaPage = () => ({
        bas: (() => {
            const e = document.getElementById('bottom-drawer');
            return !!e && e.getBoundingClientRect().width > 0
                && getComputedStyle(e).display !== 'none';
        })(),
        plugins: (() => {
            const e = document.getElementById('bar-plugins');
            return !!e && e.getBoundingClientRect().width > 0
                && getComputedStyle(e).display !== 'none';
        })(),
        poigneeDroite: (() => {
            const e = document.querySelector('#right-drawer .drawer-toggle-v');
            return !!e && e.getBoundingClientRect().width > 0
                && getComputedStyle(e).display !== 'none';
        })()
    });

    // =====================================================================
    // DRAPEAU ÉTEINT : LES TROIS MEUBLES SONT LÀ
    // =====================================================================
    //
    // C'est la garantie qui porte tout : cent trente-neuf chapitres
    // tournent drapeau baissé, et l'application d'aujourd'hui doit rester
    // exactement elle-même pour ceux qui ne demandent rien.
    const eteint = await page.evaluate(vuDansLaPage);
    r.verifie('drapeau baissé, le tiroir du bas est là', eteint.bas);
    r.verifie('le tiroir des plugins aussi', eteint.plugins);
    r.verifie('et la poignée du tiroir de droite au bord de l\'écran',
        eteint.poigneeDroite);

    // =====================================================================
    // DRAPEAU LEVÉ : PLUS AUCUN MEUBLE AU REPOS
    // =====================================================================
    await page.goto(APP_URL + '?disposition=nouvelle');
    await page.waitForFunction(
        () => document.querySelectorAll('#plugins-grid .btn').length > 20,
        { timeout: 20000 });
    await page.waitForTimeout(1600);

    const leve = await page.evaluate(vuDansLaPage);
    r.verifie('le tiroir du bas a disparu', !leve.bas);
    r.verifie('le tiroir des plugins aussi', !leve.plugins);
    r.verifie('et la poignée du tiroir de droite ne guette plus au bord',
        !leve.poigneeDroite);

    // ET LE TABLEAU EST NU : c'est le but de tout l'exercice. Entre les deux
    // bandes, rien d'autre que la colonne des instruments.
    const nu = await page.evaluate(() => {
        const bas = document.getElementById('bande-bas').getBoundingClientRect();
        const haut = document.getElementById('bande-haut').getBoundingClientRect();
        const genants = [];
        // CE QUI A LE DROIT D'ÊTRE LÀ, ET POURQUOI.
        // L'horloge à aiguilles : elle APPREND à lire l'heure à une classe de
        // sixième, ce n'est pas une redite du chiffre de la bande.
        // La barre de style et la colonne : ce sont des instruments, ils
        // vivent près de la main qui trace.
        // Le coin de l'écran : il reprend les flèches quand les bandes se
        // rentrent, et il porte le rang.
        // UN MESSAGE QUI S'EFFACE N'EST PAS UN MEUBLE.
        // La suite complète a fait tomber ce contrôle sur « toast-container » :
        // un toast passait à l'écran au moment du balayage. Ce contrôle
        // cherche ce qui S'INSTALLE sur le tableau, pas ce qui le traverse —
        // il avait tort de le compter, et il l'aurait fait un jour sur deux.
        const permis = ['bande-bas', 'bande-haut', 'board', 'barre-ecran',
            'custom-bars-container', 'classe-boite', 'hover-tooltip', 'dt-tooltip',
            'project-name-wrapper', 'bar-style', 'html-postits-container',
            'toast-container'];
        document.querySelectorAll('body > *').forEach(el => {
            if (permis.includes(el.id)) return;
            const q = el.getBoundingClientRect();
            if (q.width <= 0 || q.height <= 0) return;
            if (getComputedStyle(el).display === 'none') return;
            // HORS DE L'ÉCRAN, HORS DE LA QUESTION. Le tiroir de droite fermé
            // attend à droite du bord : il n'est pas « sur le tableau », il
            // n'est nulle part. Premier jet du contrôle, il le comptait.
            if (q.right <= 0 || q.left >= window.innerWidth) return;
            if (q.bottom <= 0 || q.top >= window.innerHeight) return;
            // au milieu du tableau, hors des bandes
            if (q.top < haut.bottom || q.bottom > bas.top) return;
            if (q.width * q.height < 4000) return;      // les babioles ne comptent pas
            genants.push((el.id || el.className || el.tagName).toString().slice(0, 30));
        });
        return genants;
    });
    r.egal('entre les deux bandes, aucun meuble ne reste sur le tableau', nu, []);

    // =====================================================================
    // ET RIEN N'EST PERDU
    // =====================================================================
    //
    // C'est la seule question qui compte. Un meuble qui part en emportant
    // vingt fonctions n'est pas un rangement, c'est une perte — et personne
    // ne s'en apercevrait avant de les chercher en plein cours.
    const intact = await page.evaluate(() => ({
        boutons: document.querySelectorAll('#bottom-drawer button').length,
        grille: document.querySelectorAll('#plugins-grid .btn').length,
        marques: document.querySelectorAll('[data-outil-du-tiroir]').length
    }));
    r.verifie('les trente-neuf boutons du tiroir sont toujours dans la page',
        intact.boutons >= 39, String(intact.boutons));
    r.verifie('la grille des plugins aussi', intact.grille > 80, String(intact.grille));
    // Neuf outils, et le papier depuis qu'on le cherche au catalogue.
    r.egal('et les dix outils raccordés au catalogue', intact.marques, 10);

    // ET ILS RÉPONDENT ENCORE, TIROIR CACHÉ. Un bouton dans un parent en
    // « display:none » se clique très bien par programme — c'est ce qui
    // permet de cacher le meuble sans réécrire ses vingt fonctions.
    for (const t of TEMOINS) {
        const arrive = await page.evaluate(async ({ nom, source }) => {
            if (typeof window.ouvrirLaSeance !== 'function') return null;
            window.ouvrirLaSeance();
            await new Promise(k => setTimeout(k, 350));
            const entree = [...document.querySelectorAll('#panneau-seance .ps-entree')]
                .find(x => x.textContent.trim() === nom);
            const src = document.getElementById(source);
            if (!entree || !src) return false;
            let touche = false;
            const espion = (e) => { touche = true; e.stopPropagation(); e.preventDefault(); };
            src.addEventListener('click', espion, true);
            entree.click();
            await new Promise(k => setTimeout(k, 120));
            src.removeEventListener('click', espion, true);
            if (typeof window.fermerLaSeance === 'function') window.fermerLaSeance();
            return touche;
        }, t);
        r.egal('« ' + t.nom + ' » répond encore, le tiroir caché', arrive, true);
    }

    // =====================================================================
    // LE TIROIR DE DROITE S'APPELLE, ET SE REFERME
    // =====================================================================
    const appel = await page.evaluate(async () => {
        const d = document.getElementById('right-drawer');
        const poignee = () => {
            const e = document.querySelector('#right-drawer .drawer-toggle-v');
            return !!e && e.getBoundingClientRect().width > 0
                && getComputedStyle(e).display !== 'none';
        };
        // UNE FORME DE RETOUR COMPLÈTE, MÊME QUAND L'ENTRÉE N'EST PLUS LÀ.
        // Le sabotage qui retirait « Mes tableaux » faisait planter ce bloc
        // sur « appel.ouvert.classe », et les quatre contrôles suivants
        // disparaissaient ensemble au lieu de tomber en nommant ce qui
        // manque. Troisième fois que cette leçon se paie dans cette série.
        const rien = {
            absent: true,
            ouvert: { classe: false, dansLecran: false, poignee: false, onglets: [] },
            ferme: { classe: true, poignee: true }
        };
        if (!d) return rien;
        if (typeof window.ouvrirLaSeance !== 'function') return rien;
        window.ouvrirLaSeance();
        await new Promise(k => setTimeout(k, 350));
        const entree = [...document.querySelectorAll('#panneau-seance .ps-entree')]
            .find(x => /Mes tableaux/.test(x.textContent));
        if (!entree) return rien;
        entree.click();
        await new Promise(k => setTimeout(k, 700));
        const ouvert = {
            classe: d.classList.contains('open'),
            dansLecran: Math.round(d.getBoundingClientRect().left) < window.innerWidth - 50,
            poignee: poignee(),
            onglets: [...d.querySelectorAll('.drawer-tab')].map(x => x.textContent.trim())
        };
        // et l'on referme par sa poignée, puisque c'est elle qui sert
        const p = document.querySelector('#right-drawer .drawer-toggle-v');
        if (p) p.click();
        await new Promise(k => setTimeout(k, 600));
        return { absent: false, ouvert,
                 ferme: { classe: d.classList.contains('open'), poignee: poignee() } };
    });
    r.verifie('le tiroir de droite s\'appelle depuis « Séance »',
        !appel.absent && appel.ouvert.classe && appel.ouvert.dansLecran,
        JSON.stringify(appel));
    // SA POIGNÉE REVIENT QUAND IL EST OUVERT : sans elle, on aurait remplacé
    // un meuble permanent par un panneau qu'on ne peut plus fermer.
    r.egal('sa poignée revient pour qu\'on puisse le refermer',
        appel.ouvert.poignee, true);
    r.egal('il porte toujours ses deux onglets',
        appel.ouvert.onglets, ['Tableaux', 'Interfaces']);
    r.egal('et une fois refermé il redevient invisible',
        [appel.ferme.classe, appel.ferme.poignee], [false, false]);

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
