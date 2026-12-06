// LES DERNIERS DU TIROIR : NEUF AU CATALOGUE, DEUX AVEC LA PAGE
//
//   « Supprime les tiroirs. »
//
// Trente-neuf boutons au départ. Vingt sont allés derrière « Séance », six
// sont remontés dans la colonne ; ce chapitre range les onze qui restent, et
// avec eux le tiroir du bas n'a plus rien que lui seul porte.
//
// NEUF SONT DES OUTILS QU'ON CONVOQUE — rideau, projecteur, horloge &
// chrono, calculatrice, clavier à l'écran, raccourcis, rejouer, coller,
// ranger l'espace. On va les chercher quand on en a besoin : ils ne règlent
// pas le geste en cours comme l'aimant, et ils ne sont pas la vie du fichier
// comme l'import. Leur place est au catalogue, avec les quatre-vingt-onze
// autres.
//
// DEUX SONT DES PROPRIÉTÉS DE LA PAGE — le papier et les axes. On ne
// CONVOQUE pas un quadrillage et on ne TRACE pas avec : on dit de quoi cette
// page est faite. Leur place est là où vit la page, dans le menu que son
// rang ouvre déjà.
//
// ON NE LES VERSE PAS DANS LA GRILLE DES PLUGINS, ET C'EST MESURÉ.
// Le chapitre 07 clique TOUS les boutons de « #plugins-grid » pour vérifier
// qu'aucun ne lève d'erreur. Y ajouter ces neuf-là ferait entrer « Coller »
// et « Rejouer la séance » dans une épreuve écrite pour des plugins. On leur
// donne donc une IDENTITÉ là où ils sont — « data-plugin-key »,
// « data-category », « data-libelle » — et tout le reste les lit déjà :
// « getPluginSourceButton » cherchait ces attributs dans toute la page
// depuis toujours. Rien de neuf n'a été écrit : on a raccordé.
const { creerRapport, ouvrirApp, APP_URL } = require('./harness.cjs');

const NEUF = [
    { id: 'btn-rideau', court: 'Rideau', cle: 'Rideau' },
    { id: 'btn-spot', court: 'Projecteur', cle: 'Projecteur' },
    { id: 'btn-toggle-time', court: 'Chrono', cle: 'Horloge & Chrono' },
    { id: 'btn-toggle-calc', court: 'Calcul', cle: 'Calculatrice' },
    { id: 'btn-clavier-ecran', court: 'Clavier', cle: 'Clavier à l’écran' },
    { id: 'btn-help', court: 'Raccourcis', cle: 'Raccourcis clavier' },
    { id: 'btn-lecture', court: 'Rejouer', cle: 'Rejouer la séance' },
    { id: 'btn-coller-tableau', court: 'Coller', cle: 'Coller' },
    { id: 'btn-ranger', court: 'Ranger', cle: 'Ranger l’espace' }
];

module.exports = async function (browser) {
    const r = creerRapport('Les derniers du tiroir');
    const { context, page, erreurs } = await ouvrirApp(browser);
    await page.waitForFunction(
        () => document.querySelectorAll('#plugins-grid .btn').length > 20,
        { timeout: 20000 });
    await page.waitForTimeout(900);

    // =====================================================================
    // DRAPEAU ÉTEINT : LES NEUF N'ONT PAS D'IDENTITÉ
    // =====================================================================
    //
    // Marqués en permanence, ils apparaîtraient dans les favoris de
    // l'ancienne disposition, qui ne les a jamais demandés — et le compte de
    // la grille changerait sous les pieds des cent trente-sept autres
    // chapitres.
    const eteint = await page.evaluate((ids) => ({
        marques: ids.filter(id => {
            const b = document.getElementById(id);
            return b && b.hasAttribute('data-outil-du-tiroir');
        }).length,
        grille: document.querySelectorAll('#plugins-grid .btn').length,
        menuPapier: null
    }), NEUF.map(x => x.id));
    r.egal('drapeau baissé, aucun des neuf n\'est marqué', eteint.marques, 0);

    const menuAncien = await page.evaluate(async () => {
        const rang = document.getElementById('ecran-page-rang');
        if (!rang) return [];
        rang.click();
        await new Promise(k => setTimeout(k, 350));
        const el = document.querySelector('[class*="appui"]');
        const noms = el ? [...el.querySelectorAll('button')].map(x => x.textContent.trim()) : [];
        document.body.click();
        return noms;
    });
    r.verifie('et le menu de la page ne parle ni de papier ni d\'axes',
        !menuAncien.some(n => /papier|axes/i.test(n)), JSON.stringify(menuAncien));

    // =====================================================================
    // DRAPEAU LEVÉ : LES NEUF SONT AU CATALOGUE
    // =====================================================================
    await page.goto(APP_URL + '?disposition=nouvelle');
    await page.waitForFunction(
        () => document.querySelectorAll('#plugins-grid .btn').length > 20,
        { timeout: 20000 });
    await page.waitForTimeout(1500);

    const grille = await page.evaluate(() => ({
        // LA GRILLE N'A PAS BOUGÉ D'UN BOUTON. C'est la garantie qui protège
        // le chapitre 07 : les neuf sont LUS par le catalogue, pas DÉPLACÉS
        // dans la grille.
        combien: document.querySelectorAll('#plugins-grid .btn').length,
        marques: document.querySelectorAll('[data-outil-du-tiroir]').length,
        dansLaGrille: document.querySelectorAll('#plugins-grid [data-outil-du-tiroir]').length
    }));
    // ET LE PAPIER FAIT DIX. « Je ne trouve pas l'endroit pour changer le
    // fond (cahier et autre). » Il reste une propriété de la page, et le
    // menu du rang le propose toujours (voir plus bas) ; mais on le CHERCHE
    // comme un outil, et l'on veut l'épingler. Il est donc aussi au
    // catalogue — le chapitre 148 dit par quels mots on l'y trouve.
    r.egal('les neuf sont marqués, et le papier avec eux', grille.marques, 10);
    r.egal('mais aucun n\'est entré dans la grille des plugins',
        grille.dansLaGrille, 0);

    const catalogue = await page.evaluate(async () => {
        if (typeof window.ouvrirLeCatalogue !== 'function') return { absent: true };
        window.ouvrirLeCatalogue();
        await new Promise(k => setTimeout(k, 450));
        const c = document.getElementById('catalogue');
        const familles = {};
        c.querySelectorAll('.cat-famille').forEach(x => {
            familles[x.dataset.cat] = (x.querySelector('.cat-n') || {}).textContent;
        });
        return {
            absent: false,
            tout: familles.tout,
            cartes: [...c.querySelectorAll('.cat-carte')].map(x => x.dataset.pourOutil)
        };
    });
    r.verifie('le catalogue s\'ouvre', !catalogue.absent);
    // QUATRE-VINGT-ONZE PLUS NEUF. Le compte le dit lui-même : si l'un des
    // neuf se perdait en route, ce nombre le dirait avant qu'on le cherche.
    r.egal('et il en compte cent un, les neuf et le papier compris', catalogue.tout, '101');
    for (const o of NEUF) {
        r.verifie('« ' + o.court + ' » a sa carte au catalogue',
            catalogue.cartes.includes(o.court),
            JSON.stringify(catalogue.cartes.slice(-12)));
    }

    // ET ILS TOMBENT DANS UNE RUBRIQUE, PAS SEULEMENT DANS « TOUT ».
    //
    // Un sabotage est resté muet : on pouvait retirer la rubrique des neuf
    // sans qu'un seul contrôle bouge. Or sans rubrique ils n'existeraient
    // que sous « Tout » — trouvables à condition de parcourir cent cartes,
    // c'est-à-dire pas trouvables. C'est précisément le reproche d'origine
    // qui a fait naître ce catalogue.
    const rubriques = await page.evaluate(async () => {
        const c = document.getElementById('catalogue');
        if (!c) return { sansRubrique: ['pas de catalogue'], dansOutilsProfs: [] };
        // Chaque carte affiche sa famille sous son nom : une case vide se
        // voit, et se mesure.
        const sansRubrique = [...c.querySelectorAll('.cat-case')]
            .filter(x => {
                const nom = x.querySelector('.cat-carte').dataset.pourOutil;
                if (!['Rideau', 'Projecteur', 'Chrono', 'Calcul', 'Clavier',
                      'Raccourcis', 'Rejouer', 'Coller', 'Ranger'].includes(nom)) return false;
                return !(x.querySelector('.cat-carte-cat') || {}).textContent;
            })
            .map(x => x.querySelector('.cat-carte').dataset.pourOutil);

        // Et la rubrique les montre pour de vrai quand on la choisit.
        const prof = [...c.querySelectorAll('.cat-famille')]
            .find(x => x.dataset.cat === 'Outils Profs');
        if (prof) prof.click();
        await new Promise(k => setTimeout(k, 350));
        const dansOutilsProfs = [...c.querySelectorAll('.cat-carte')].map(x => x.dataset.pourOutil);
        const compte = prof ? (prof.querySelector('.cat-n') || {}).textContent : '';
        // on revient sur « Tout » pour la suite du chapitre
        const tout = [...c.querySelectorAll('.cat-famille')].find(x => x.dataset.cat === 'tout');
        if (tout) tout.click();
        await new Promise(k => setTimeout(k, 300));
        return { sansRubrique, dansOutilsProfs, compte };
    });
    r.egal('chacun des neuf porte une rubrique', rubriques.sansRubrique, []);
    r.verifie('et « Outils Profs » les montre quand on la choisit',
        ['Rideau', 'Projecteur', 'Chrono', 'Clavier', 'Raccourcis', 'Rejouer',
         'Coller', 'Ranger'].every(n => rubriques.dansOutilsProfs.includes(n)),
        JSON.stringify(rubriques.dansOutilsProfs));
    r.verifie('la rubrique a grossi des huit qu\'elle a reçus',
        Number(rubriques.compte) >= 19, rubriques.compte);

    // =====================================================================
    // ILS S'ÉPINGLENT ET SE RANGENT COMME LES AUTRES
    // =====================================================================
    //
    // C'était tout l'enjeu du raccordement. Un outil qui figure au catalogue
    // mais qu'on ne peut ni épingler ni ranger dans une barre n'est pas
    // déménagé : il est en vitrine. « getPluginSourceButton » les retrouve
    // par « data-plugin-key », qu'il cherchait déjà dans toute la page.
    const epingle = await page.evaluate(async () => {
        const c = document.getElementById('catalogue');
        if (!c) return { pose: false };
        const carte = [...c.querySelectorAll('.cat-carte')]
            .find(x => x.dataset.pourOutil === 'Rideau');
        if (!carte) return { pose: false };
        carte.closest('.cat-case').querySelector('.cat-etoile').click();
        await new Promise(k => setTimeout(k, 500));
        if (typeof window.fermerLeCatalogue === 'function') window.fermerLeCatalogue();
        await new Promise(k => setTimeout(k, 250));
        const bande = document.getElementById('bande-bas');
        const source = (typeof getPluginSourceButton === 'function')
            ? getPluginSourceButton('Rideau') : null;
        return {
            pose: true,
            memoire: JSON.parse(localStorage.getItem('board_favorites') || '[]'),
            dansLaBande: bande ? bande.querySelectorAll('.bb-outil').length : -1,
            sourceRetrouvee: source ? source.id : null
        };
    });
    r.verifie('on peut épingler un outil venu du tiroir', epingle.pose);
    r.egal('la liste de l\'application le retient', epingle.memoire, ['Rideau']);
    r.egal('et l\'application retrouve son bouton d\'origine',
        epingle.sourceRetrouvee, 'btn-rideau');
    // ET LA BANDE LE MONTRE.
    //
    // Elle ne le montrait pas : elle se rafraîchissait en regardant les
    // étoiles de « #plugins-grid » changer de classe — ce qui marche pour
    // les quatre-vingt-onze de la grille, et pour eux seuls. Un déclencheur
    // qui ne couvre qu'une partie de ses sources est pire qu'un déclencheur
    // absent : il marche assez pour qu'on ne le soupçonne pas.
    r.egal('et la bande du bas le pose, comme n\'importe quel plugin',
        epingle.dansLaBande, 1);

    // =====================================================================
    // LE PAPIER ET LES AXES, AVEC LA PAGE
    // =====================================================================
    const menuNouveau = await page.evaluate(async () => {
        const rang = document.getElementById('ecran-page-rang');
        if (!rang) return { noms: [], papierArrive: null, axesArrive: null };
        rang.click();
        await new Promise(k => setTimeout(k, 400));
        const el = document.querySelector('[class*="appui"]');
        const boutons = el ? [...el.querySelectorAll('button')] : [];
        const noms = boutons.map(x => x.textContent.trim());

        // ET ILS APPELLENT LES BOUTONS D'ORIGINE : « btn-cycle » sait déjà
        // faire tourner les six papiers. Un mouchard le dit, comme pour les
        // vingt du panneau « Séance ».
        const essai = (motif, id) => {
            const entree = boutons.find(x => motif.test(x.textContent));
            const src = document.getElementById(id);
            if (!entree || !src) return null;
            let touche = false;
            const espion = (e) => { touche = true; e.stopPropagation(); e.preventDefault(); };
            src.addEventListener('click', espion, true);
            entree.click();
            src.removeEventListener('click', espion, true);
            return touche;
        };
        const papierArrive = essai(/papier/i, 'btn-cycle');
        document.body.click();
        await new Promise(k => setTimeout(k, 250));
        rang.click();
        await new Promise(k => setTimeout(k, 400));
        const el2 = document.querySelector('[class*="appui"]');
        const boutons2 = el2 ? [...el2.querySelectorAll('button')] : [];
        let axesArrive = null;
        {
            const entree = boutons2.find(x => /axes/i.test(x.textContent));
            const src = document.getElementById('btn-axes');
            if (entree && src) {
                let touche = false;
                const espion = (e) => { touche = true; e.stopPropagation(); e.preventDefault(); };
                src.addEventListener('click', espion, true);
                entree.click();
                src.removeEventListener('click', espion, true);
                axesArrive = touche;
            }
        }
        document.body.click();
        return { noms, papierArrive, axesArrive };
    });
    r.verifie('le menu de la page propose de choisir le papier',
        menuNouveau.noms.some(n => /papier/i.test(n)), JSON.stringify(menuNouveau.noms));
    r.verifie('et les axes', menuNouveau.noms.some(n => /axes/i.test(n)),
        JSON.stringify(menuNouveau.noms));
    r.egal('« Choisir le papier » appelle bien btn-cycle', menuNouveau.papierArrive, true);
    r.egal('« Axes » appelle bien btn-axes', menuNouveau.axesArrive, true);
    // ILS SONT SOUS « CETTE PAGE », PAS AILLEURS : ce sont des propriétés de
    // la page, et le menu le dit par sa place.
    r.verifie('et ils sont rangés avant ce qui jette la page',
        menuNouveau.noms.findIndex(n => /papier/i.test(n))
            < menuNouveau.noms.findIndex(n => /supprimer/i.test(n)),
        JSON.stringify(menuNouveau.noms));

    // =====================================================================
    // LE TIROIR N'A RIEN PERDU : ON COPIE, ON NE VOLE PAS
    // =====================================================================
    const tiroir = await page.evaluate((ids) => ({
        boutons: document.querySelectorAll('#bottom-drawer button').length,
        manquants: ids.concat(['btn-cycle', 'btn-axes'])
            .filter(id => !document.querySelector('#bottom-drawer #' + id)).length
    }), NEUF.map(x => x.id));
    r.verifie('le tiroir du bas a toujours ses trente-neuf boutons',
        tiroir.boutons >= 39, String(tiroir.boutons));
    r.egal('et aucun des onze n\'a été arraché de sa place', tiroir.manquants, 0);

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
