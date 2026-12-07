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
    // LA COURSE DU NAVIGATEUR, DISTINGUÉE D'UN DÉFAUT DU TABLEAU.
    //
    // Sur une origine « file:// », une clé écrite juste avant de changer de
    // page se perd de loin en loin EN TRAVERSANT la navigation — le harnais
    // le mesure et le raconte (« rechargerApp »). Ce chapitre est tombé là en
    // suite complète : « obtenu null, attendu "nouvelle" », alors que la
    // mesure d'avant, trois lignes plus haut, lisait bien « nouvelle ».
    //
    // Même filet que le harnais, et même garde-fou : on ne rend que ce que
    // l'application avait ELLE-MÊME écrit — « parLaPorte.retenu » le prouve —
    // et on le DIT. Si elle n'avait rien écrit, rien n'est rendu et les
    // contrôles tombent, comme ils le doivent.
    //
    // ET COMME DANS LE HARNAIS, UN SEUL TOUR NE SUFFIT PAS : le premier filet
    // rendait la clé, attendait un quart de seconde et rouvrait — et la suite
    // complète l'a vu reperdre au second passage, quatre contrôles tombant
    // d'un coup. Trois tours, chacun laissant plus de temps au stockage de se
    // poser avant de partir ; et l'échec final se dit.
    const perdueEnRoute = () => page.evaluate(() => localStorage.getItem('au_tableau_disposition') === null);
    if (parLaPorte.retenu === 'nouvelle') {
        for (let tour = 1; tour <= 3 && await perdueEnRoute(); tour++) {
            console.log('   (le navigateur a perdu « au_tableau_disposition » en changeant de page : rendue, et rouvert — tour ' + tour + ')');
            await page.evaluate(() => localStorage.setItem('au_tableau_disposition', 'nouvelle'));
            await page.waitForTimeout(500 * tour * 2);
            await page.goto(APP_URL);
            await page.waitForFunction(
                () => document.querySelectorAll('#plugins-grid .btn').length > 20,
                { timeout: 20000 });
            await page.waitForTimeout(600);
        }
        if (await perdueEnRoute()) console.log('   (!!! le navigateur reperd « au_tableau_disposition » après trois tours)');
    }
    // DEUX MESURES, PAS UNE. Le premier jet les joignait par un « et » : quand
    // le contrôle tombait en suite complète — et seulement là, jamais seul ni
    // avec ses voisins — on ne savait pas laquelle des deux avait cédé. Un
    // contrôle qui tombe doit dire POURQUOI, sinon on devine, et deviner
    // revient à réécrire au hasard.
    const apresLaPorte = await page.evaluate(() => ({
        classe: document.body.classList.contains('disposition-nouvelle'),
        memoire: localStorage.getItem('au_tableau_disposition')
    }));
    // ET UNE LECTURE NULLE FORTUITE NE DOIT PLUS FAIRE BASCULER LA SÉANCE.
    //
    // Ce chapitre tombait une fois sur quatre en suite complète : juste après
    // une ouverture, « getItem » rend NULL sans rien lever, alors que la clé
    // est bien écrite. L'application retombait alors sur l'ancienne
    // disposition — pour toute la séance, et sans rien dire. L'enseignant qui
    // a choisi une fois retrouvait son ancien tableau un matin sur quatre.
    //
    // ON NE L'ATTEND PAS, ON LA PROVOQUE. Quatre passages verts ne prouvent
    // rien quand le défaut sort une fois sur quatre : la chance les donne une
    // fois sur trois. On remplace donc « getItem » le temps d'une lecture, et
    // l'on regarde si la disposition tient.
    const nullFortuit = await page.evaluate(() => {
        const vrai = Storage.prototype.getItem;
        let avale = 1;
        Storage.prototype.getItem = function (cle) {
            if (cle === 'au_tableau_disposition' && avale > 0) { avale--; return null; }
            return vrai.call(this, cle);
        };
        const pendant = window.dispositionNouvelle();
        Storage.prototype.getItem = vrai;
        return { pendant, apres: window.dispositionNouvelle() };
    });
    r.egal('une lecture nulle fortuite ne fait pas basculer la disposition',
        nullFortuit.pendant, true);
    r.egal('et la suivante la retrouve', nullFortuit.apres, true);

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
        // LE CATALOGUE A DEUX SOURCES DEPUIS QUE LE TIROIR SE VIDE.
        //
        // Ce chapitre comparait les comptes à la seule grille des plugins —
        // c'était vrai quand le catalogue n'avait qu'elle. Les neuf derniers
        // outils du tiroir du bas (rideau, projecteur, chrono, calculatrice,
        // clavier, raccourcis, rejouer, coller, ranger) y sont maintenant
        // lus là où ils sont, marqués par « data-outil-du-tiroir », sans
        // avoir été versés dans la grille — le chapitre 07 clique chacun de
        // ses boutons, et ces neuf-là n'ont rien à faire dans une épreuve
        // écrite pour des plugins.
        //
        // La suite complète a dit l'écart avant moi : « Tout » annonçait
        // cent et ce contrôle en attendait quatre-vingt-onze. Ce n'était pas
        // le catalogue qui se trompait, c'était ce contrôle qui disait
        // l'ancienne vérité. On compte donc les deux sources, comme lui.
        const outils = [
            ...document.querySelectorAll('#plugins-grid .btn'),
            ...document.querySelectorAll('[data-outil-du-tiroir]')
        ];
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
    // LA LEÇON DES CENT NEUF A CHANGÉ DE FORME, PAS DE SENS.
    //
    // Ce contrôle gardait un fait : « la barre des plugins n'a pas bougé
    // d'un pixel ». Nommer et compter les rubriques là où elles étaient
    // l'avait fait passer de 650 × 103 à 1226 × 405, et cent neuf contrôles
    // étaient tombés d'un coup — on cliquait le tableau et l'on touchait la
    // barre.
    //
    // Cette barre n'existe plus derrière le drapeau : le catalogue l'a
    // remplacée tout entière. Le fait gardé devient donc le suivant, et il
    // dit la même chose en mieux : ELLE NE REVIENT PAS. Ni à l'ouverture du
    // catalogue, ni après. Si quelqu'un la rallume un jour pour « garder un
    // accès rapide », les cent neuf reviennent avec elle.
    // LES DEUX MESURES NE DISENT PAS LA MÊME CHOSE, et c'est tout l'intérêt.
    // « barreAvant » est prise DRAPEAU BAISSÉ : la barre y est intacte,
    // 650 × 103, comme pour tous ceux qui ne demandent rien. « ouvert.barre »
    // est prise drapeau levé, catalogue ouvert : elle n'y est plus.
    r.egal('drapeau baissé, la barre des plugins est intacte',
        barreAvant, [650, 103]);
    r.egal('drapeau levé, elle ne revient pas : le catalogue l\'a remplacée',
        ouvert.barre, [0, 0]);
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
            // LES DEUX SOURCES ICI AUSSI : « Tout » rend le catalogue
            // entier, pas la seule grille. Second endroit où l'ancienne
            // vérité était écrite — la suite complète les a trouvés tous
            // les deux.
            total: document.querySelectorAll('#plugins-grid .btn').length
                 + document.querySelectorAll('[data-outil-du-tiroir]').length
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

    // --- ON ÉPINGLE DEPUIS LE CATALOGUE ---
    //
    //   « Il faudrait pouvoir créer des favoris et autres. »
    //
    // ET C'EST L'ÉTOILE DE L'APPLICATION, PAS UNE SECONDE. « board_favorites »
    // existe depuis longtemps, avec sa barre, son filtre et ses étoiles dans
    // la grille. Le catalogue appelle « togglePluginFavorite » plutôt que de
    // tenir sa propre liste : deux listes auraient fini par ne plus dire la
    // même chose, et c'est exactement l'erreur qu'on a faite deux fois cette
    // semaine — réécrire ce que ce fichier sait déjà faire.
    const epingle = await page.evaluate(async () => {
        // LA FORME DE RETOUR EST TOUJOURS COMPLÈTE, MÊME QUAND RIEN N'EST LÀ.
        // Un bloc qui plante ne mesure plus rien : les six contrôles suivants
        // disparaissent d'un coup au lieu de tomber un par un en disant ce qui
        // manque. On a déjà payé cette leçon deux fois dans ce chapitre.
        const rien = {
            absent: true, nom: '', avant: '', apres: '', posee: -1,
            memoire: [-1], dansFavoris: -1, dansLaGrille: -1
        };
        const c = document.getElementById('catalogue');
        if (!c) return rien;
        const famille = (cat) => [...c.querySelectorAll('.cat-famille')]
            .find(x => x.dataset.cat === cat);
        const compteFav = () => ((famille('fav') || document.createElement('i'))
            .querySelector('.cat-n') || {}).textContent;
        const avant = compteFav();
        const etoile = c.querySelector('.cat-etoile');
        if (!etoile) return rien;
        const nom = etoile.closest('.cat-case').querySelector('.cat-carte').dataset.pourOutil;
        etoile.click();
        await new Promise(k => setTimeout(k, 350));
        const apres = compteFav();
        const posee = [...c.querySelectorAll('.cat-etoile')]
            .filter(x => x.classList.contains('posee')).length;
        // ET LA RUBRIQUE « FAVORIS » LE MONTRE : le compte qui monte sans que
        // la rubrique suive ne serait qu'un chiffre.
        if (famille('fav')) famille('fav').click();
        await new Promise(k => setTimeout(k, 250));
        const dansFavoris = c.querySelectorAll('.cat-carte').length;
        return {
            nom, avant, apres, posee, dansFavoris,
            memoire: JSON.parse(localStorage.getItem('board_favorites') || '[]'),
            // L'étoile de la grille d'origine doit suivre : c'est la même
            // vérité, et elle a deux endroits où se montrer.
            dansLaGrille: [...document.querySelectorAll('#plugins-grid .btn')]
                .filter(x => x.classList.contains('is-fav')).length
        };
    });
    r.verifie('le catalogue porte une étoile sur chaque outil', !epingle.absent);
    r.egal('épingler fait monter le compte des favoris',
        [epingle.avant, epingle.apres], ['0', '1']);
    r.egal('une seule étoile est posée', epingle.posee, 1);
    r.verifie('et c\'est la liste de l\'application qui l\'enregistre',
        epingle.memoire.length === 1, JSON.stringify(epingle.memoire));
    r.egal('la grille d\'origine porte la même étoile', epingle.dansLaGrille, 1);
    r.egal('et la rubrique « Favoris » montre l\'outil épinglé',
        epingle.dansFavoris, 1);

    // ET ON LE DÉSÉPINGLE DU MÊME GESTE : une bascule qui ne bascule que dans
    // un sens oblige à aller défaire ailleurs ce qu'on a fait ici.
    const desepingle = await page.evaluate(async () => {
        const c = document.getElementById('catalogue');
        const etoile = c && c.querySelector('.cat-etoile');
        if (!etoile) return { reste: -1, memoire: [-1] };
        etoile.click();
        await new Promise(k => setTimeout(k, 350));
        const fav = [...c.querySelectorAll('.cat-famille')]
            .find(x => x.dataset.cat === 'fav');
        return {
            reste: ((fav || document.createElement('i'))
                .querySelector('.cat-n') || {}).textContent,
            memoire: JSON.parse(localStorage.getItem('board_favorites') || '[]')
        };
    });
    r.egal('le même geste retire des favoris', desepingle.memoire, []);
    // Et il affiche « 0 », il ne s'efface pas : une rubrique vide qui le DIT
    // vaut mieux qu'une rubrique vide qui se tait — on sait qu'on n'a encore
    // rien épinglé, au lieu de se demander si le compte est cassé.
    r.egal('et le compte redescend à zéro, en le disant', desepingle.reste, '0');

    // --- ET ON RANGE DANS UNE BARRE ---
    //
    // Vos barres acceptent déjà les plugins autant que les outils de tracé.
    // Ce qui manquait, c'était de pouvoir y déposer un outil sans l'avoir
    // d'abord retrouvé dans la grille des quatre-vingt-onze.
    const rangement = await page.evaluate(async () => {
        const c = document.getElementById('catalogue');
        if (!c) return { absent: true, entrees: [], avant: -1, apres: -2, referme: false };
        const tout = [...c.querySelectorAll('.cat-famille')].find(x => x.dataset.cat === 'tout');
        if (tout) tout.click();
        await new Promise(k => setTimeout(k, 250));
        const barresAvant = getStoredFloatingToolbars();
        const combien = (tb) => (tb.items || []).length;
        const avant = barresAvant.length ? combien(barresAvant[0]) : -1;
        const plus = c.querySelector('.cat-plus');
        if (!plus) return { absent: true, entrees: [], avant, apres: avant - 1, referme: false };
        plus.click();
        await new Promise(k => setTimeout(k, 250));
        const menu = c.querySelector('.cat-barres');
        const entrees = menu ? [...menu.querySelectorAll('button')].map(x => x.textContent) : [];
        // La première entrée est une barre existante : on y range.
        if (menu && barresAvant.length) menu.querySelector('.cat-barre').click();
        await new Promise(k => setTimeout(k, 300));
        const barresApres = getStoredFloatingToolbars();
        return {
            entrees, avant,
            apres: barresApres.length ? combien(barresApres[0]) : -2,
            // Le menu se referme derrière le choix : un menu qui reste ouvert
            // sur une grille qu'on parcourt devient un obstacle.
            referme: !c.querySelector('.cat-barres')
        };
    });
    r.verifie('le « + » propose les barres existantes',
        rangement.entrees.length >= 2, JSON.stringify(rangement.entrees));
    r.verifie('et la dernière entrée propose d\'en créer une',
        /nouvelle|créer/i.test(rangement.entrees[rangement.entrees.length - 1] || ''),
        JSON.stringify(rangement.entrees));
    r.egal('ranger ajoute bien l\'outil à la barre',
        rangement.apres, rangement.avant + 1);
    r.verifie('et le menu se referme derrière le choix', rangement.referme);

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
