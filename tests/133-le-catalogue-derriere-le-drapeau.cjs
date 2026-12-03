// LE CATALOGUE, DERRIÈRE LE DRAPEAU
//
//   « Il faut la possibilité de naviguer entre les plugins et voir tous ceux
//     qui sont disponibles. »
//   « On ne va pas détruire Autableau dans sa version actuelle. »
//   « J'aimerais tester pour moi et laisser l'ancienne aux autres. »
//
// CE QU'ON N'A PAS REFAIT : la recherche. La loupe et Ctrl+K cherchent un
// outil par son nom depuis longtemps. On cherche ce dont on connaît le nom ;
// ce qui manquait, c'était de PARCOURIR.
//
// ET LE PREMIER ESSAI A ÉCHOUÉ, CE QUI VAUT D'ÊTRE ÉCRIT. Nommer et compter
// les rubriques là où elles sont — dans la rangée du panneau des plugins — a
// fait passer la barre de 650 × 103 à 1226 × 405. Elle est horizontale et
// posée sur le tableau : à quatre cent cinq pixels sur un écran de huit
// cents, elle couvre la moitié haute. CENT NEUF contrôles de la suite sont
// tombés d'un coup, tous pour la même raison — on cliquait sur le tableau et
// l'on touchait la barre.
//
// Ce n'était pas un défaut à corriger : montrer quatre-vingt-onze outils dans
// une barre horizontale VEUT DIRE une barre de quatre cents pixels. Nommer,
// compter et tout montrer demandent une colonne, donc un panneau. C'est
// pourquoi le contrôle « la barre des plugins n'a pas bougé d'un pixel » est
// ici, au milieu de ce chapitre : c'est la leçon des cent neuf.
const { creerRapport, ouvrirApp, rechargerApp, APP_URL } = require('./harness.cjs');

module.exports = async function (browser) {
    const r = creerRapport('Le catalogue derrière le drapeau');
    const { context, page, erreurs } = await ouvrirApp(browser);
    await page.waitForFunction(
        () => document.querySelectorAll('#plugins-grid .btn').length > 20,
        { timeout: 20000 });
    await page.waitForTimeout(700);

    // =====================================================================
    // DRAPEAU ÉTEINT : L'APPLICATION D'AUJOURD'HUI, À L'IDENTIQUE
    // =====================================================================
    //
    // Le service worker répond réseau d'abord : dès qu'une version est
    // publiée, le prochain lancement de n'importe qui la prend. Il n'y a pas
    // de déploiement progressif — ce qui arrive chez les collègues doit donc
    // être, à l'identique, l'écran qu'ils connaissent.
    const barreAvant = await page.evaluate(() => {
        const q = document.getElementById('bar-plugins').getBoundingClientRect();
        return [Math.round(q.width), Math.round(q.height)];
    });
    const eteint = await page.evaluate(async () => {
        document.getElementById('plugin-search-btn').click();
        await new Promise(k => setTimeout(k, 350));
        return {
            classe: document.body.classList.contains('disposition-nouvelle'),
            drapeau: typeof dispositionNouvelle === 'function' ? dispositionNouvelle() : null,
            catalogue: !!document.getElementById('catalogue'),
            // La loupe garde tout son office : c'est l'ancienne recherche qui
            // s'ouvre, celle qui existait.
            ancienneRecherche: document.getElementById('plugin-search-wrap')
                .classList.contains('open')
        };
    });
    r.verifie('au départ, le drapeau est baissé', !eteint.classe && eteint.drapeau === false,
        JSON.stringify(eteint));
    r.verifie('le catalogue n\'existe même pas', !eteint.catalogue);
    r.verifie('et la loupe ouvre la recherche d\'avant', eteint.ancienneRecherche);

    // =====================================================================
    // LA PORTE : « index2.html » LÈVE LE DRAPEAU ET S'EFFACE
    // =====================================================================
    //
    // Dix lignes qui ne contiennent rien. Une copie de l'interface aurait
    // coûté quatre mille cinq cents lignes à tenir en double, dont les trois
    // quarts sont des dialogues d'outils.
    await page.goto(APP_URL.replace(/index\.html$/, '') + 'index2.html');
    await page.waitForFunction(
        () => document.querySelectorAll('#plugins-grid .btn').length > 20,
        { timeout: 20000 });
    await page.waitForTimeout(700);
    const parLaPorte = await page.evaluate(() => ({
        arrivee: location.pathname.split('/').pop(),
        classe: document.body.classList.contains('disposition-nouvelle'),
        retenu: localStorage.getItem('au_tableau_disposition')
    }));
    r.egal('la porte renvoie sur l\'application', parLaPorte.arrivee, 'index.html');
    r.verifie('le drapeau est levé', parLaPorte.classe, JSON.stringify(parLaPorte));
    r.egal('et il est retenu pour la prochaine fois', parLaPorte.retenu, 'nouvelle');

    // ET IL SURVIT À UNE OUVERTURE SANS ADRESSE : c'est ce qui fait qu'on ne
    // clique le favori qu'UNE fois par poste. Recharger la même page ne le
    // prouverait pas — l'adresse porte encore la demande, et c'est elle qui
    // relèverait le drapeau. On va donc à l'application nue.
    await page.goto(APP_URL);
    await page.waitForFunction(
        () => document.querySelectorAll('#plugins-grid .btn').length > 20,
        { timeout: 20000 });
    await page.waitForTimeout(600);
    // DEUX MESURES, PAS UNE. Le premier jet les joignait par un « et » : quand
    // le contrôle tombait en suite complète — et seulement là, jamais seul ni
    // avec ses voisins — on ne savait pas laquelle des deux avait cédé. Un
    // contrôle qui tombe doit dire POURQUOI, sinon on devine, et deviner
    // revient à réécrire au hasard.
    const apresLaPorte = await page.evaluate(() => ({
        classe: document.body.classList.contains('disposition-nouvelle'),
        memoire: localStorage.getItem('au_tableau_disposition')
    }));
    r.egal('le drapeau est resté écrit dans la mémoire du navigateur',
        apresLaPorte.memoire, 'nouvelle');
    r.verifie('et l\'application le relit à l\'ouverture suivante',
        apresLaPorte.classe, JSON.stringify(apresLaPorte));

    // ET SUR UN POSTE QUI REFUSE D'ÉCRIRE. Les ordinateurs d'établissement
    // effacent souvent le profil entre deux sessions, quand ils n'interdisent
    // pas purement le stockage. L'adresse porte donc la demande EN PLUS de la
    // mémoire : le favori marche même là où rien ne se retient.
    //
    // DANS SON PROPRE CONTEXTE, et c'est la deuxième fois que ce chapitre me
    // l'apprend : un script d'amorçage qui casse « localStorage » s'exécute à
    // CHAQUE navigation suivante, et rien ne le retire. Posé sur la page du
    // chapitre, il emportait tout ce qui venait après.
    const prive = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await prive.addInitScript(() => {
        try {
            Object.defineProperty(window, 'localStorage', {
                configurable: true,
                get() { throw new Error('stockage refusé'); }
            });
        } catch (e) { /* le navigateur refuse qu'on le prive : tant mieux */ }
    });
    const pagePrivee = await prive.newPage();
    await pagePrivee.goto(APP_URL + '?disposition=nouvelle');
    await pagePrivee.waitForTimeout(1200);
    r.verifie('sans stockage, l\'adresse seule lève le drapeau',
        await pagePrivee.evaluate(() => document.body.classList.contains('disposition-nouvelle')));
    await pagePrivee.goto(APP_URL + '?disposition=ancienne');
    await pagePrivee.waitForTimeout(1200);
    r.verifie('et elle seule le baisse', !(await pagePrivee.evaluate(
        () => document.body.classList.contains('disposition-nouvelle'))));
    await prive.close();

    // On revient par la porte, pour la suite du chapitre.
    await page.goto(APP_URL.replace(/index\.html$/, '') + 'index2.html');
    await page.waitForFunction(
        () => document.querySelectorAll('#plugins-grid .btn').length > 20,
        { timeout: 20000 });
    await page.waitForTimeout(700);

    // =====================================================================
    // LE CATALOGUE
    // =====================================================================
    const ouvert = await page.evaluate(async () => {
        document.getElementById('plugin-search-btn').click();
        await new Promise(k => setTimeout(k, 400));
        const c = document.getElementById('catalogue');
        // UN CONTRÔLE DOIT TOMBER, PAS PLANTER. Rendre « { absent: true } »
        // laissait les lectures suivantes buter sur « undefined.length » : le
        // chapitre s'arrêtait net au premier sabotage qui empêche l'ouverture,
        // et l'on ne voyait plus lequel des vingt contrôles avait cédé.
        if (!c) return { absent: true, familles: [], tete: [], sansNom: [],
            sansCompte: [], comptesFaux: [], cartes: 0, total: -1, deborde: 0,
            barre: [0, 0], visible: false, barreDeTitre: 0, croix: false };
        const outils = [...document.querySelectorAll('#plugins-grid .btn')];
        const comptesReels = {};
        outils.forEach(b => {
            const k = b.dataset.category || '';
            comptesReels[k] = (comptesReels[k] || 0) + 1;
        });
        const familles = [...c.querySelectorAll('.cat-famille')].map(x => ({
            cat: x.dataset.cat,
            nom: (x.querySelector('.cat-nom') || {}).textContent || '',
            n: (x.querySelector('.cat-n') || {}).textContent || ''
        }));
        return {
            visible: c.getClientRects().length > 0,
            // C'EST UNE FENÊTRE comme les quatre-vingt-douze autres : elle
            // hérite de la barre de titre, de la croix, d'Échap et de la
            // pleine vue. Rien de particulier à écrire ni à maintenir.
            barreDeTitre: c.querySelectorAll(':scope > .fen-tete').length,
            croix: !!c.querySelector('.fen-fermer'),
            familles,
            // Les deux premières ne sont pas des familles, ce sont des façons
            // de regarder : elles ouvrent la colonne.
            tete: familles.slice(0, 2).map(f => f.cat),
            sansNom: familles.filter(f => !f.nom.trim()).map(f => f.cat),
            sansCompte: familles.filter(f => !f.n.trim()).map(f => f.cat),
            comptesFaux: familles
                .filter(f => f.cat !== 'fav' && f.cat !== 'tout')
                .filter(f => f.n !== String(comptesReels[f.cat] || 0))
                .map(f => f.cat + ' dit ' + f.n + ' pour ' + (comptesReels[f.cat] || 0)),
            cartes: c.querySelectorAll('.cat-carte').length,
            total: outils.length,
            deborde: c.scrollHeight - c.clientHeight,
            // LA MESURE QUI PORTE LA LEÇON DES CENT NEUF.
            barre: (() => {
                const q = document.getElementById('bar-plugins').getBoundingClientRect();
                return [Math.round(q.width), Math.round(q.height)];
            })()
        };
    });
    r.verifie('la loupe ouvre le catalogue', !ouvert.absent && ouvert.visible,
        JSON.stringify(ouvert).slice(0, 200));
    r.egal('c\'est une fenêtre, avec une seule barre de titre', ouvert.barreDeTitre, 1);
    r.verifie('et une croix pour la refermer', ouvert.croix);
    r.verifie('les douze familles y sont, plus les favoris et « Tout »',
        ouvert.familles.length >= 14, String(ouvert.familles.length));
    r.egal('les favoris d\'abord, « Tout » juste après', ouvert.tete, ['fav', 'tout']);
    r.egal('pas une famille n\'est muette', ouvert.sansNom, []);
    r.egal('chacune dit combien elle contient', ouvert.sansCompte, []);
    r.egal('et elle le dit juste', ouvert.comptesFaux, []);
    r.egal('à l\'ouverture, on voit TOUS les outils', ouvert.cartes, ouvert.total);
    r.egal('la barre des plugins n\'a pas bougé d\'un pixel', ouvert.barre, barreAvant);
    r.egal('et le catalogue ne déborde pas de lui-même', ouvert.deborde, 0);

    // --- UNE FAMILLE NE MONTRE QU'ELLE ---
    const famille = await page.evaluate(async () => {
        const c = document.getElementById('catalogue');
        if (!c) return { absente: true, cartes: 0, dit: '', titre: '',
            marquee: false, marquees: 0, rubriques: [] };
        const b = [...c.querySelectorAll('.cat-famille')]
            .find(x => x.dataset.cat === 'Maths - Numérique');
        if (!b) return { absente: true, cartes: 0, dit: '', titre: '',
            marquee: false, marquees: 0, rubriques: [] };
        b.click();
        await new Promise(k => setTimeout(k, 250));
        return {
            cartes: c.querySelectorAll('.cat-carte').length,
            dit: (b.querySelector('.cat-n') || {}).textContent,
            titre: (c.querySelector('.cat-titre') || {}).textContent,
            marquee: b.classList.contains('choisie'),
            marquees: c.querySelectorAll('.cat-famille.choisie').length,
            // Les rubriques des cartes montrées : une seule, la sienne.
            rubriques: [...new Set([...c.querySelectorAll('.cat-carte-cat')]
                .map(x => x.textContent))]
        };
    });
    r.verifie('une famille s\'ouvre', !famille.absente);
    r.egal('et ne montre qu\'elle', famille.rubriques, ['Numérique']);
    r.egal('autant d\'outils qu\'elle l\'annonce', String(famille.cartes), famille.dit);
    r.egal('son nom passe en titre', famille.titre, 'Numérique');
    r.verifie('elle est marquée, et seule', famille.marquee && famille.marquees === 1);

    // --- LA RECHERCHE EST DANS LE CATALOGUE, PAS À CÔTÉ ---
    //
    // « Il ne faut pas multiplier les chemins. » Taper filtre la grille qu'on
    // est en train de parcourir ; effacer REVIENT OÙ L'ON ÉTAIT — à la
    // rubrique ouverte, pas à tout. Le premier jet de ce contrôle attendait
    // quatre-vingt-onze outils après effacement alors qu'on venait d'ouvrir
    // « Numérique » : c'est le contrôle qui avait tort, et il aurait fait
    // « corriger » un comportement juste.
    const cherche = await page.evaluate(async () => {
        const c = document.getElementById('catalogue');
        if (!c) return { trouves: 0, rubriques: [], dansLaFamille: 0,
            apresEffacement: 0, surTout: 0, familleEncoreMarquee: false, total: -1 };
        const champ = c.querySelector('.cat-champ');
        const famille = [...c.querySelectorAll('.cat-famille')]
            .find(x => x.dataset.cat === 'Maths - Numérique');
        const dansLaFamille = c.querySelectorAll('.cat-carte').length;
        // SANS ACCENT : on tape vite, devant une classe qui attend.
        champ.value = 'geometrie';
        champ.dispatchEvent(new Event('input', { bubbles: true }));
        await new Promise(k => setTimeout(k, 250));
        const trouves = c.querySelectorAll('.cat-carte').length;
        const rubriques = [...new Set([...c.querySelectorAll('.cat-carte-cat')].map(x => x.textContent))];
        champ.value = '';
        champ.dispatchEvent(new Event('input', { bubbles: true }));
        await new Promise(k => setTimeout(k, 250));
        const apresEffacement = c.querySelectorAll('.cat-carte').length;
        // ON LIT LA MARQUE ICI, avant de changer de rubrique : la lire après
        // avoir cliqué « Tout » revenait à vérifier que « Numérique » n'est
        // plus marquée — ce qui est vrai, et ne dit rien.
        const familleEncoreMarquee = famille.classList.contains('choisie');
        // ET « Tout » REND BIEN LA GRILLE ENTIÈRE.
        [...c.querySelectorAll('.cat-famille')].find(x => x.dataset.cat === 'tout').click();
        await new Promise(k => setTimeout(k, 250));
        return {
            trouves, rubriques, dansLaFamille, apresEffacement,
            surTout: c.querySelectorAll('.cat-carte').length,
            familleEncoreMarquee,
            total: document.querySelectorAll('#plugins-grid .btn').length
        };
    });
    r.verifie('« geometrie » sans accent trouve la géométrie',
        cherche.trouves > 0 && cherche.rubriques.includes('Géométrie'),
        JSON.stringify(cherche));
    r.egal('effacer revient à la rubrique qu\'on parcourait',
        cherche.apresEffacement, cherche.dansLaFamille);
    r.egal('et « Tout » rend la grille entière', cherche.surTout, cherche.total);
    // La colonne n'est plus refaite à chaque frappe : le bouton qu'on avait
    // sous le doigt est encore là, et c'est lui qui porte la marque.
    r.verifie('la rubrique ouverte reste marquée après une recherche effacée',
        cherche.familleEncoreMarquee, JSON.stringify(cherche));

    // --- UNE CARTE APPELLE LE VRAI BOUTON ---
    //
    // On ne clone pas l'outil : une copie perdrait ses gestionnaires, et la
    // carte serait jolie sans rien faire. Le catalogue montre et désigne ;
    // c'est la grille qui agit.
    const posee = await page.evaluate(async () => {
        const c = document.getElementById('catalogue');
        if (!c) return { absente: true, appele: -1, referme: false };
        const carte = [...c.querySelectorAll('.cat-carte')]
            .find(x => x.dataset.pourOutil === 'Fractions');
        if (!carte) return { absente: true, appele: -1, referme: false };
        const vrai = [...document.querySelectorAll('#plugins-grid .btn')]
            .find(b => (b.dataset.libelle || b.title) === 'Fractions');
        let appele = 0;
        vrai.addEventListener('click', () => { appele++; }, { once: true });
        carte.click();
        await new Promise(k => setTimeout(k, 300));
        return {
            appele,
            referme: document.getElementById('catalogue').getClientRects().length === 0
        };
    });
    r.verifie('une carte trouve son outil', !posee.absente, JSON.stringify(posee));
    r.egal('et appelle le vrai bouton de la grille', posee.appele, 1);
    r.verifie('le catalogue se referme derrière elle', posee.referme);

    // =====================================================================
    // ET LE CHEMIN DU RETOUR : « index1.html »
    // =====================================================================
    //
    // Un essai dont on ne peut pas sortir n'est pas un essai.
    await page.goto(APP_URL.replace(/index\.html$/, '') + 'index1.html');
    await page.waitForFunction(
        () => document.querySelectorAll('#plugins-grid .btn').length > 20,
        { timeout: 20000 });
    await page.waitForTimeout(600);
    const retour = await page.evaluate(async () => {
        document.getElementById('plugin-search-btn').click();
        await new Promise(k => setTimeout(k, 350));
        return {
            classe: document.body.classList.contains('disposition-nouvelle'),
            retenu: localStorage.getItem('au_tableau_disposition'),
            catalogueVisible: !!(document.getElementById('catalogue')
                && document.getElementById('catalogue').getClientRects().length),
            ancienneRecherche: document.getElementById('plugin-search-wrap')
                .classList.contains('open')
        };
    });
    r.verifie('la porte du retour baisse le drapeau', !retour.classe,
        JSON.stringify(retour));
    r.egal('et l\'oublie pour de bon', retour.retenu, 'ancienne');
    r.verifie('le catalogue ne s\'ouvre plus', !retour.catalogueVisible);
    r.verifie('et la loupe a retrouvé son office', retour.ancienneRecherche);

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
