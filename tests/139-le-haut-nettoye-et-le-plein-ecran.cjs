// LE HAUT NETTOYÉ, ET LES BANDES QUI SE RENTRENT
//
//   « En haut il y avait plein de boutons qui ne devront plus être là,
//     et pour le PDF anticipe. »
//
// Les deux demandes n'en font qu'une, et c'est ce chapitre qui le montre.
//
// L'HEURE ÉTAIT AFFICHÉE DEUX FOIS, et c'était mon erreur. Le bandeau
// montre à gauche la valeur de « #project-name-input » — j'avais pris ce
// champ pour un titre sans regarder ce qu'il contient quand il est vide :
// l'application y met la DATE tant que le tableau n'a pas de nom. On lisait
// donc une date en guise de séance, à côté d'une heure. Un tableau sans nom
// le DIT maintenant, et la date remonte à droite, près de l'heure.
//
// TROIS MEUBLES N'AVAIENT PLUS LIEU D'ÊTRE EN HAUT :
// le tiroir des plugins — le troisième tiroir, que je n'avais pas compté —
// que le catalogue remplace entièrement ; les trois flèches de page du
// coin, déjà dans la bande du bas ; et la barre de style, qui chevauchait
// la ligne qu'on lit du fond de la salle.
//
// MAIS LES FLÈCHES DU COIN NE SONT PAS SUPPRIMÉES, ET C'EST
// L'ANTICIPATION DEMANDÉE. En plein écran sur un PDF, les bandes se
// rentrent ; si les flèches avaient disparu du coin, on ne pourrait plus
// tourner ni jeter une page sans sortir de la projection — c'est
// exactement la demande que garde le chapitre 15, et c'est pour elle que
// j'avais refusé de les déménager il y a cinq commits.
//
// D'OÙ LA RÈGLE QUE CE CHAPITRE TIENT, DANS LES DEUX SENS :
// UN SEUL CHEMIN VISIBLE À LA FOIS, ET JAMAIS ZÉRO.
const { creerRapport, ouvrirApp, APP_URL } = require('./harness.cjs');

module.exports = async function (browser) {
    const r = creerRapport('Le haut nettoyé et le plein écran');
    const { context, page, erreurs } = await ouvrirApp(browser);
    await page.waitForFunction(
        () => document.querySelectorAll('#plugins-grid .btn').length > 20,
        { timeout: 20000 });
    await page.waitForTimeout(1200);

    // =====================================================================
    // DRAPEAU ÉTEINT : LES TROIS MEUBLES SONT À LEUR PLACE D'AVANT
    // =====================================================================
    const eteint = await page.evaluate(() => {
        const vu = (id) => {
            const e = document.getElementById(id);
            if (!e) return false;
            const q = e.getBoundingClientRect();
            return q.width > 0 && getComputedStyle(e).display !== 'none';
        };
        return {
            tiroirPlugins: vu('bar-plugins'),
            fleches: ['btn-ecran-page-prec', 'btn-ecran-page-suiv', 'btn-ecran-page-plus']
                .filter(vu).length,
            bandes: !!document.getElementById('bande-bas')
        };
    });
    r.verifie('drapeau baissé, le tiroir des plugins est là', eteint.tiroirPlugins);
    r.egal('et le coin garde ses trois flèches', eteint.fleches, 3);
    r.verifie('aucune bande n\'existe', !eteint.bandes);

    // =====================================================================
    // DRAPEAU LEVÉ
    // =====================================================================
    await page.goto(APP_URL + '?disposition=nouvelle');
    await page.waitForFunction(
        () => document.querySelectorAll('#plugins-grid .btn').length > 20,
        { timeout: 20000 });
    await page.waitForTimeout(1600);

    // --- L'HEURE N'EST PLUS DITE DEUX FOIS ---
    const ligne = await page.evaluate(() => {
        const h = document.getElementById('bande-haut');
        if (!h) return { absente: true };
        const lu = (c) => ((h.querySelector(c) || {}).textContent || '').trim();
        return {
            absente: false,
            seance: lu('.bh-seance'),
            date: lu('.bh-date'),
            heure: lu('.bh-heure'),
            cadran: (() => {
                const c = document.getElementById('titre-horloge-boite');
                return !!c && c.getBoundingClientRect().width > 0;
            })(),
            // Le champ d'origine porte bien la date : c'est la cause de
            // l'erreur, et la mesurer évite de corriger un symptôme.
            champ: (document.getElementById('project-name-input') || {}).value || ''
        };
    });
    r.verifie('le bandeau du haut est là', !ligne.absente);
    // UN TABLEAU SANS NOM LE DIT, IL NE SE DÉGUISE PAS EN DATE.
    r.egal('sans nom, la séance s\'annonce comme telle',
        ligne.seance, 'Tableau sans nom');
    r.verifie('et le champ d\'origine contenait bien une date, pas un titre',
        /^\s*\d{1,2}[\/.-]\d{1,2}/.test(ligne.champ), JSON.stringify(ligne.champ));
    // LA DATE EST À DROITE, PRÈS DE L'HEURE QU'ELLE COMPLÈTE.
    //
    // AU FORMAT DES RÉGLAGES, et non plus à celui que j'avais imposé : « mar.
    // 2 déc. » ignorait les cinq formats que l'enseignant peut choisir. Le
    // format bref est celui du premier démarrage — « Date (12/05/26) ».
    r.verifie('la date est écrite au format des réglages — bref, par défaut',
        /^\d{2}\/\d{2}\/\d{2}$/.test(ligne.date), ligne.date);
    // ET L'HEURE UNE SEULE FOIS, CADRAN COMPRIS. Ce contrôle ne regardait que
    // la bande : il passait pendant qu'elle disait « 13:45 » à cinquante
    // pixels du cadran flottant. « C'est celle de la barre qui prime » — la
    // bande la donne, et le cadran flottant n'est plus là.
    r.egal('et l\'heure est donnée une seule fois : par la bande, sans cadran flottant',
        { bande: /^\d{2}:\d{2}$/.test(ligne.heure), cadran: ligne.cadran }, { bande: true, cadran: false });

    // --- LE TIROIR DES PLUGINS S'EN VA ---
    //
    // C'est le troisième tiroir, et je ne l'avais pas compté. Il montrait
    // les quatre-vingt-onze outils dans une barre horizontale posée sur le
    // tableau — celle dont la croissance avait fait tomber cent neuf
    // contrôles. Le catalogue fait son travail en mieux : il les nomme, les
    // compte, les range en douze familles, les cherche et les épingle.
    const tiroir = await page.evaluate(() => {
        const t = document.getElementById('bar-plugins');
        const vu = !!t && t.getBoundingClientRect().width > 0
            && getComputedStyle(t).display !== 'none';
        return {
            vu,
            // ET LA PORTE RESTE OUVERTE : le catalogue s'ouvre par la bande,
            // pas seulement par la loupe qui s'en va avec le tiroir.
            porte: !!document.getElementById('bb-porte-outils'),
            grilleIntacte: document.querySelectorAll('#plugins-grid .btn').length
        };
    });
    r.verifie('drapeau levé, le tiroir des plugins a disparu', !tiroir.vu);
    r.verifie('mais la porte « Tous les outils » le remplace', tiroir.porte);
    // LA GRILLE RESTE DANS LE DOCUMENT : c'est elle que le catalogue lit.
    // La cacher n'est pas la vider.
    r.verifie('et la grille qu\'il contenait est toujours lisible',
        tiroir.grilleIntacte > 80, String(tiroir.grilleIntacte));

    const ouvre = await page.evaluate(async () => {
        document.getElementById('bb-porte-outils').click();
        await new Promise(k => setTimeout(k, 450));
        const c = document.getElementById('catalogue');
        const ouvert = !!c && getComputedStyle(c).display !== 'none';
        if (typeof window.fermerLeCatalogue === 'function') window.fermerLeCatalogue();
        return ouvert;
    });
    r.egal('la porte ouvre bien le catalogue, tiroir caché ou non', ouvre, true);

    // --- LA BARRE DE STYLE DESCEND SOUS LE BANDEAU ---
    const style = await page.evaluate(() => {
        const s = document.getElementById('bar-style');
        const h = document.getElementById('bande-haut');
        if (!s || !h) return { sous: null };
        const rs = s.getBoundingClientRect();
        if (rs.width === 0) return { sous: 'absente' };
        return { sous: Math.round(rs.top) >= Math.round(h.getBoundingClientRect().bottom),
                 haut: Math.round(rs.top) };
    });
    r.verifie('la barre de style ne chevauche plus la ligne qu\'on lit',
        style.sous === true || style.sous === 'absente', JSON.stringify(style));

    // =====================================================================
    // UN SEUL CHEMIN VISIBLE À LA FOIS, ET JAMAIS ZÉRO
    // =====================================================================
    //
    // C'est l'anticipation demandée pour le PDF, et elle se mesure des deux
    // côtés : bandes rendues, les flèches sont en bas et le coin se tait ;
    // bandes rentrées, le coin les reprend au pixel où il les a toujours
    // eues. Le rang, lui, ne bouge jamais : il se lit, et c'est par lui
    // qu'on jette une page d'exercices devant la classe.
    const passation = await page.evaluate(async () => {
        const vu = (id) => {
            const e = document.getElementById(id);
            if (!e) return false;
            const q = e.getBoundingClientRect();
            return q.width > 0 && getComputedStyle(e).display !== 'none';
        };
        const etat = () => ({
            coin: ['btn-ecran-page-prec', 'btn-ecran-page-suiv', 'btn-ecran-page-plus']
                .filter(vu).length,
            bande: document.querySelectorAll('#bande-bas .bb-page').length,
            // LE RANG A DEUX MAISONS DEPUIS QU'IL EST DESCENDU.
            //
            // « La pagination peut disparaître et aller en bas. » Il vit
            // maintenant dans la bande, entre ses flèches ; et quand les
            // bandes se rentrent, c'est le coin qui le reprend avec elles.
            // La garantie n'est donc plus « il est dans le coin » mais
            // « il est QUELQUE PART » — c'est par lui qu'on jette une page.
            rang: vu('ecran-page-rang')
                || !!document.querySelector('#bande-bas .bb-page[data-source="ecran-page-rang"]'),
            rangDuCoin: vu('ecran-page-rang'),
            tableau: Math.round(document.getElementById('board').getBoundingClientRect().height),
            ecran: window.innerHeight
        });
        if (typeof window.rentrerLesBandes !== 'function') return { absent: true };
        const rendues = etat();

        // TOURNER UNE PAGE NE RALLUME PAS LE COIN.
        // « majLesPagesDeLEcran » rallume « #ecran-pages » EN ENTIER à
        // chaque changement de page : sans la passation refaite derrière
        // elle, les trois flèches reparaissaient dans le coin au premier
        // geste, à côté de celles de la bande. Un sabotage est resté muet
        // faute de ce contrôle — le chapitre ne tournait aucune page.
        const plus = document.querySelector('#bande-bas .bb-page[data-source="btn-ecran-page-plus"]');
        if (plus) plus.click();
        await new Promise(k => setTimeout(k, 450));
        const apresUnePage = etat();

        window.rentrerLesBandes(true);
        await new Promise(k => setTimeout(k, 420));
        const rentrees = etat();
        // ET LES BANDES SONT VRAIMENT SORTIES DE L'ÉCRAN, pas seulement
        // déclarées rentrées. Second sabotage muet : on mesurait la hauteur
        // du tableau, qui vient d'une autre règle, et l'on aurait pu laisser
        // les bandes en place sans qu'un contrôle bouge.
        const sorties = {
            bas: Math.round(document.getElementById('bande-bas').getBoundingClientRect().top)
                >= window.innerHeight,
            haut: Math.round(document.getElementById('bande-haut').getBoundingClientRect().bottom) <= 0
        };

        // ET LE MILIEU DE L'ÉCRAN NE LES RAPPELLE PAS.
        // Troisième sabotage muet : on pouvait faire revenir les bandes au
        // moindre mouvement n'importe où, et le contrôle du bord passait
        // quand même. Or des bandes qui reviennent dès qu'on dessine, c'est
        // le plein écran qui ne tient pas trois secondes.
        document.dispatchEvent(new PointerEvent('pointermove', {
            clientY: Math.round(window.innerHeight / 2), bubbles: true }));
        await new Promise(k => setTimeout(k, 300));
        const apresLeMilieu = document.body.classList.contains('bandes-rentrees');
        // LE BORD LES RAPPELLE : un écran dont on ne peut pas faire revenir
        // les commandes n'est pas un plein écran, c'est un piège.
        document.dispatchEvent(new PointerEvent('pointermove', { clientY: 4, bubbles: true }));
        await new Promise(k => setTimeout(k, 420));
        const apresLeBord = etat();
        // ET ÉCHAP AUSSI : une touche qui rend tout sauf une chose est une
        // touche qu'on n'ose plus presser.
        window.rentrerLesBandes(true);
        await new Promise(k => setTimeout(k, 250));
        const avantEchap = document.body.classList.contains('bandes-rentrees');
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await new Promise(k => setTimeout(k, 350));
        return { absent: false, rendues, rentrees, apresLeBord, avantEchap,
                 apresUnePage, sorties, apresLeMilieu,
                 apresEchap: etat(),
                 rentreesEncore: document.body.classList.contains('bandes-rentrees') };
    });
    r.verifie('la rentrée des bandes existe', !passation.absent);
    r.egal('bandes rendues, le coin ne montre aucune flèche',
        passation.rendues.coin, 0);
    // QUATRE : le rang a rejoint ses flèches, il ne vit plus dans le coin.
    r.egal('et la bande du bas les porte toutes les quatre',
        passation.rendues.bande, 4);
    r.egal('bandes rentrées, le coin les reprend',
        passation.rentrees.coin, 3);
    // JAMAIS ZÉRO : c'est la moitié de la règle qui coûterait le plus cher,
    // puisqu'elle se paierait en plein cours, devant la classe.
    r.verifie('à aucun moment on ne se retrouve sans flèche nulle part',
        passation.rendues.coin + passation.rendues.bande > 0
            && passation.rentrees.coin > 0,
        JSON.stringify([passation.rendues, passation.rentrees]));
    r.egal('le rang reste joignable dans les deux cas : c\'est par lui qu\'on jette une page',
        [passation.rendues.rang, passation.rentrees.rang], [true, true]);
    // ET IL N'EST JAMAIS EN DOUBLE. Deux rangs à l'écran, c'est deux
    // réponses à « quelle page suis-je », et le jour où l'un se trompe on ne
    // sait plus lequel croire.
    r.egal('et jamais aux deux endroits à la fois',
        [passation.rendues.rangDuCoin, passation.rentrees.rangDuCoin], [false, true]);
    // ET LE TABLEAU REPREND LA PLACE RENDUE. Sans quoi la bande partirait en
    // laissant son trou : cinquante-deux pixels de blanc sous un PDF
    // projeté, c'est-à-dire la bande sans ses commandes.
    r.egal('bandes rentrées, le tableau occupe tout l\'écran',
        passation.rentrees.tableau, passation.rentrees.ecran);
    r.verifie('et il avait bien rendu la place aux bandes avant',
        passation.rendues.tableau < passation.rendues.ecran,
        passation.rendues.tableau + ' / ' + passation.rendues.ecran);

    r.egal('tourner une page ne rallume pas le coin',
        passation.apresUnePage.coin, 0);
    r.egal('rentrées, les deux bandes sont vraiment sorties de l\'écran',
        passation.sorties, { bas: true, haut: true });
    // DES BANDES QUI REVIENNENT DÈS QU'ON DESSINE, c'est le plein écran qui
    // ne tient pas trois secondes.
    r.egal('un geste au milieu de l\'écran ne les rappelle pas',
        passation.apresLeMilieu, true);

    r.egal('le bord de l\'écran rappelle les bandes', passation.apresLeBord.coin, 0);
    r.egal('et la bande reprend sa place', passation.apresLeBord.bande, 4);
    r.egal('Échap les rend aussi', [passation.avantEchap, passation.rentreesEncore],
        [true, false]);

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
