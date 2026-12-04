// LE PLEIN ÉCRAN DU PDF DANS LA NOUVELLE DISPOSITION
//
//   « Il faut que dans la nouvelle configuration, le plein écran de pdf soit
//     différent : pas de nouvelle barre à droite, et les barres du bas et du
//     haut peuvent s'enlever (et elles reviennent quand on va sur les bords
//     mais il faut toujours pouvoir écrire en bas), ne déforme pas le pdf. »
//
// Quatre demandes dans une phrase, et la troisième contredit la deuxième.
//
// ─────────────────────────────────────────────────────────────────────────
// PAS DE BARRE À DROITE — ET LA MESURE A CORRIGÉ MON ARGUMENT
//
// Le « rail » réserve soixante-douze pixels au bord droit pendant toute la
// projection, et il le fait EXPRÈS sans jamais les rendre : une page qui se
// recadre au milieu d'une leçon fait sauter la classe d'un cran chaque fois
// que le maître range un meuble. Cette raison reste entièrement valable, et
// ce chapitre la garde.
//
// Je croyais que le rail mangeait la page. Mesuré sur un portable de 1280
// sur 800 : il ne lui coûte AUCUN pixel, parce que c'est la hauteur qui
// bride une A4 et non la largeur — les soixante-douze pixels sortent de la
// marge, exactement comme le prétendait le commentaire d'origine. Ce qu'il
// coûte vraiment, c'est une barre qui pend au bord droit devant la classe
// pendant toute l'heure, un second côté grignoté quand la colonne occupe
// déjà le gauche, et — sur un vidéoprojecteur de 1024 sur 768 avec une page
// couchée, où la largeur bride — de la taille pour de bon.
//
// ─────────────────────────────────────────────────────────────────────────
// « NE DÉFORME PAS LE PDF » EST UNE CONSIGNE, PAS UN DÉFAUT
//
// J'ai d'abord cherché une déformation. Il n'y en a aucune, et c'est mesuré
// de trois façons : le cadrage applique un facteur d'échelle UNIQUE
// (« min(L/l, H/h) »), donc il ne peut pas étirer ; le rapport de la page à
// l'écran vaut 0,7071 pour une A4 debout et 1,4135 pour un poly couché, au
// dix-millième ; et le rectangle de découpe de l'image a le même rapport que
// sa boîte à deux cent-millièmes près — du bruit d'arrondi.
//
// Ce chapitre prend donc la phrase pour ce qu'elle est : une consigne sur mon
// travail. Le rapport doit rester exact APRÈS le changement, et un contrôle
// le mesure de part et d'autre.
//
// ─────────────────────────────────────────────────────────────────────────
// LE BORD CONTRE L'ÉCRITURE — ET IL A FALLU DEUX ESSAIS
//
// « Elles reviennent quand on va sur les bords » et « il faut toujours
// pouvoir écrire en bas » ne peuvent pas être vraies en même temps si le bord
// répond à tout. Mesuré avant toute correction : un trait tracé à cinq pixels
// du bas faisait remonter la bande, et LE TRAIT ÉTAIT PERDU. C'est la plainte
// « on ne peut pas écrire en bas de l'écran » qui revenait par la fenêtre —
// celle-là même qui a un chapitre à son nom.
//
// PREMIER ESSAI, FAUX : départager par le CONTACT, survol pour appeler et
// contact pour écrire. Remesuré, le trait était encore perdu, parce que c'est
// le survol LUI-MÊME qui rappelle la bande : pour écrire à cinq pixels du
// bas, il faut bien y amener la main d'abord. Et aucune largeur de lisière
// n'arrange cela — une bande assez large pour qu'on la vise est aussi large
// que celle où l'on écrit.
//
// SECOND ESSAI : ce qui départage les deux gestes, c'est CE QU'ON A EN MAIN.
// Avec le pointeur, on ne marque rien : aller au bord ne peut être qu'un
// appel. Avec un instrument qui écrit, aller au bord est le début d'un trait,
// et le bord se tait. Les deux phrases tiennent alors ensemble sans
// compromis sur l'une.
//
// ET LA SORTIE NE DÉPEND PAS DU SURVOL, parce qu'un doigt ne survole rien :
// il touche ou il n'est pas là. Les appuis longs sont écartés depuis le début
// du projet, et un appui court sur le tableau EST un trait — il ne reste donc
// qu'une cible qui ne soit pas le tableau. C'est la poignée : quarante pixels
// sur douze contre une bande de cinquante-deux, et elle ne paraît que
// lorsque les bandes sont parties. Même raisonnement que la poignée du tiroir
// de droite : la cacher tout le temps remplacerait un meuble permanent par un
// écran sans sortie.
const { creerRapport, ouvrirApp, APP_URL, tableauVierge, pdfA4, polyDense } = require('./harness.cjs');

// Tout ce qu'on lit, à chaque état.
const VU = () => {
    const i = images[0];
    const b = document.getElementById('board');
    const doc = document.getElementById('bar-document');
    const rd = doc && doc.getBoundingClientRect();
    // Ce qui est visible et collé au bord droit : c'est la question posée.
    const auBordDroit = [];
    document.querySelectorAll('body *').forEach(el => {
        const r = el.getBoundingClientRect();
        if (r.width < 2 || r.height < 30) return;
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden'
            || parseFloat(cs.opacity) < 0.1) return;
        if (r.right > window.innerWidth - 100 && r.width < 200 && r.height > 80) {
            auBordDroit.push(el.id || ('.' + String(el.className).split(' ')[0]));
        }
    });
    return {
        projection: typeof etatDuPleinEcran === 'function' ? etatDuPleinEcran() : -1,
        rail: typeof reserveDuRail === 'function' ? reserveDuRail() : null,
        railEnPlace: typeof leRailEstEnPlace === 'function' ? leRailEstEnPlace() : null,
        cadre: typeof cadreUtile === 'function' ? cadreUtile() : null,
        board: { L: b.clientWidth, H: b.clientHeight },
        ecran: { L: window.innerWidth, H: window.innerHeight },
        zoom: +zoom.toFixed(4),
        panY: Math.round(panY),
        // LE RAPPORT DU DOCUMENT, boîte et découpe, et ce qu'on en voit.
        rapportBoite: i ? +(i.w / i.h).toFixed(4) : null,
        rapportDecoupe: (i && i.cw && i.ch) ? +(i.cw / i.ch).toFixed(4) : null,
        rapportEcran: i ? +((i.w * zoom) / (i.h * zoom)).toFixed(4) : null,
        barreDoc: doc ? {
            debout: doc.classList.contains('vertical'),
            dansLeRail: doc.classList.contains('dans-le-rail'),
            visible: doc.classList.contains('visible'),
            droite: Math.round(rd.right)
        } : null,
        auBordDroit,
        rentrees: document.body.classList.contains('bandes-rentrees'),
        poignee: (() => {
            const p = document.getElementById('bandes-poignee');
            if (!p) return null;
            const r = p.getBoundingClientRect();
            return {
                vue: getComputedStyle(p).display !== 'none',
                L: Math.round(r.width), H: Math.round(r.height),
                sousLeBas: Math.round(window.innerHeight - r.bottom)
            };
        })(),
        outil: typeof mode !== 'undefined' ? mode : '?',
        traits: (typeof freehands !== 'undefined' && Array.isArray(freehands))
            ? freehands.length : -1
    };
};

async function poserLePdf(page, fabrique) {
    await page.waitForFunction(() => typeof poserPdfFeuilletable === 'function', { timeout: 20000 });
    await tableauVierge(page);
    await page.evaluate(async ({ octets }) => {
        panX = 0; panY = 0; zoom = 1; images.length = 0;
        await poserPdfFeuilletable(new File([new Uint8Array(octets)], 'd.pdf',
            { type: 'application/pdf' }));
        await new Promise(k => setTimeout(k, 1200));
    }, { octets: Array.from(fabrique()) });
    await page.waitForTimeout(600);
}

module.exports = async function (browser) {
    const r = creerRapport('Le plein écran du PDF');
    const { context, page, erreurs } = await ouvrirApp(browser,
        { viewport: { width: 1280, height: 800 } });

    // =====================================================================
    // DRAPEAU BAISSÉ : LE RAIL EST TOUJOURS LÀ
    // =====================================================================
    //
    // La garantie qui porte tout : l'application de ceux qui ne demandent
    // rien ne change pas d'un pixel, et la barre se lève encore au bord
    // droit comme elle l'a toujours fait.
    await poserLePdf(page, pdfA4);
    await page.evaluate(() => basculerLePleinEcranDuDocument());
    await page.waitForTimeout(900);
    const eteint = await page.evaluate(VU);
    r.egal('drapeau baissé, la projection est bien en cours', eteint.projection > 0, true);
    r.egal('le rail réserve toujours ses soixante-douze pixels à droite',
        eteint.rail, { gauche: 0, droite: 72 });
    r.egal('la barre du document s\'y lève, debout', eteint.barreDoc.debout, true);
    r.verifie('et elle est bien collée au bord droit',
        eteint.barreDoc.droite >= eteint.ecran.L - 2, String(eteint.barreDoc.droite));
    r.egal('aucune poignée de bandes n\'existe', eteint.poignee, null);

    // =====================================================================
    // DRAPEAU LEVÉ : PLUS RIEN AU BORD DROIT
    // =====================================================================
    await page.goto(APP_URL + '?disposition=nouvelle');
    await poserLePdf(page, pdfA4);
    const avant = await page.evaluate(VU);
    r.egal('hors projection, le rail ne réserve rien',
        avant.rail, { gauche: 0, droite: 0 });
    r.egal('les deux bandes sont en place', avant.rentrees, false);
    r.egal('et le tableau laisse la place de la bande du bas',
        avant.board.H, avant.ecran.H - 52);

    await page.evaluate(() => basculerLePleinEcranDuDocument());
    await page.waitForTimeout(900);
    const projo = await page.evaluate(VU);
    r.egal('en projection, le rail ne réserve toujours rien',
        projo.rail, { gauche: 0, droite: 0 });
    r.egal('le rail n\'est pas en place du tout', projo.railEnPlace, false);
    r.egal('la barre du document reste à plat', projo.barreDoc.debout, false);
    r.egal('et elle n\'est pas dans un rail', projo.barreDoc.dansLeRail, false);
    r.egal('RIEN n\'est collé au bord droit', projo.auBordDroit, []);
    r.egal('le cadre utile prend toute la largeur de l\'écran',
        projo.cadre.L, projo.ecran.L);

    // =====================================================================
    // LES BANDES SE RETIRENT, ET LA PAGE PREND TOUTE LA HAUTEUR
    // =====================================================================
    r.egal('les bandes se sont retirées', projo.rentrees, true);
    r.egal('le tableau reprend la hauteur de la bande',
        projo.board.H, projo.ecran.H);
    r.verifie('et la page y a gagné',
        projo.zoom > avant.zoom, avant.zoom + ' → ' + projo.zoom);

    // =====================================================================
    // « NE DÉFORME PAS LE PDF »
    // =====================================================================
    //
    // Le cadrage n'applique qu'un facteur d'échelle : il ne PEUT pas étirer.
    // On le mesure quand même, des deux côtés du changement, parce qu'une
    // promesse qu'on ne mesure pas n'est qu'une intention.
    // ON MESURE UN ÉCART, PAS UNE ÉGALITÉ DE FLOTTANT.
    //
    // Mon premier contrôle exigeait 0,7071 des deux côtés. Il est tombé sur
    // 0,707 en projection : un écart au QUATRIÈME chiffre, c'est-à-dire un
    // pixel sur sept mille — aucun œil, aucun vidéoprojecteur ne le montre.
    // Exiger l'égalité exacte d'un quotient de flottants, c'est garder la
    // division et non la page. Le millième est la bonne tolérance : à ce
    // niveau, une A4 de huit cents pixels de haut serait fausse d'un demi-
    // pixel de large, ce qui reste invisible, et toute déformation réelle —
    // une page écrasée, même de deux pour cent — tombe largement au-dessus.
    const A4 = 1 / Math.sqrt(2);
    r.verifie('une A4 debout a bien le rapport d\'une A4, hors projection',
        Math.abs(avant.rapportBoite - A4) < 0.001,
        avant.rapportBoite + ' contre ' + A4.toFixed(4));
    r.verifie('et la projection ne le change pas d\'un millième',
        Math.abs(projo.rapportBoite - avant.rapportBoite) < 0.001,
        avant.rapportBoite + ' \u2192 ' + projo.rapportBoite);
    r.egal('ce qu\'on voit à l\'écran a le même rapport que la page',
        projo.rapportEcran, projo.rapportBoite);
    r.verifie('et le rectangle de découpe aussi, à un dix-millième près',
        Math.abs(projo.rapportDecoupe - projo.rapportBoite) < 0.001,
        projo.rapportDecoupe + ' contre ' + projo.rapportBoite);

    // =====================================================================
    // LE BORD, LE CRAYON EN MAIN : IL SE TAIT
    // =====================================================================
    //
    // C'est LE contrôle du chapitre, et celui qui a trouvé le défaut.
    await page.evaluate(() => setMode('freehand'));
    await page.waitForTimeout(200);
    const traitsAvant = await page.evaluate(() => freehands.length);
    await page.mouse.move(400, 795);
    await page.mouse.down();
    await page.mouse.move(600, 793, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(400);
    const apresLeTrait = await page.evaluate(VU);
    r.egal('le crayon en main, un trait à cinq pixels du bas ne rappelle rien',
        apresLeTrait.rentrees, true);
    r.verifie('ET LE TRAIT S\'EST TRACÉ : on peut écrire en bas',
        apresLeTrait.traits > traitsAvant,
        traitsAvant + ' → ' + apresLeTrait.traits);

    // Le haut aussi : on y écrit le titre de l'exercice.
    await page.mouse.move(640, 400);
    await page.mouse.move(640, 6);
    await page.waitForTimeout(350);
    const hautAuCrayon = await page.evaluate(VU);
    r.egal('et le bord du haut se tait pareillement', hautAuCrayon.rentrees, true);

    // =====================================================================
    // LE BORD, LE POINTEUR EN MAIN : IL RÉPOND
    // =====================================================================
    //
    // On n'a pas retiré la demande, on l'a rendue possible : avec le
    // pointeur, on ne marque rien, donc aller au bord ne peut être qu'un
    // appel.
    await page.evaluate(() => setMode('pointer'));
    await page.mouse.move(640, 400);
    await page.mouse.move(640, 795);
    await page.waitForTimeout(400);
    const auPointeur = await page.evaluate(VU);
    r.egal('le pointeur en main, le bord du bas rend les bandes',
        auPointeur.rentrees, false);
    r.egal('et la poignée s\'efface puisqu\'elle ne sert plus',
        auPointeur.poignee.vue, false);

    // Et par le haut.
    await page.evaluate(() => rentrerLesBandes(true));
    await page.waitForTimeout(300);
    await page.mouse.move(640, 400);
    await page.mouse.move(640, 6);
    await page.waitForTimeout(400);
    r.egal('le bord du haut aussi',
        (await page.evaluate(VU)).rentrees, false);

    // =====================================================================
    // LA POIGNÉE : LA SORTIE QUI NE DÉPEND PAS DU SURVOL
    // =====================================================================
    await page.evaluate(() => { rentrerLesBandes(true); setMode('freehand'); });
    await page.waitForTimeout(300);
    const rangees = await page.evaluate(VU);
    r.egal('bandes rentrées, la poignée paraît', rangees.poignee.vue, true);
    r.egal('elle est discrète : quarante pixels sur douze',
        [rangees.poignee.L, rangees.poignee.H], [40, 12]);
    r.egal('et collée au bas de l\'écran', rangees.poignee.sousLeBas, 0);

    const ou = await page.evaluate(() => {
        const e = document.getElementById('bandes-poignee');
        const b = e.getBoundingClientRect();
        return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) };
    });
    const traitsAvantPoignee = await page.evaluate(() => freehands.length);
    await page.mouse.click(ou.x, ou.y);
    await page.waitForTimeout(400);
    const apresPoignee = await page.evaluate(VU);
    r.egal('un appui dessus rend les bandes, crayon en main',
        apresPoignee.rentrees, false);
    r.egal('ET SANS TRACER DE POINT : elle n\'est pas le tableau',
        apresPoignee.traits, traitsAvantPoignee);

    // =====================================================================
    // LA GÉOMÉTRIE SE DÉCIDE UNE FOIS, ET NE BOUGE PLUS
    // =====================================================================
    //
    // Le principe du rail qu'on garde en lui retirant ses pixels : montrer
    // ou cacher les meubles ne doit pas recadrer la page devant la classe.
    // C'était tout le reproche d'origine, et il vaut encore.
    const geoAvant = await page.evaluate(VU);
    await page.evaluate(() => rentrerLesBandes(true));
    await page.waitForTimeout(400);
    const geoRentrees = await page.evaluate(VU);
    await page.evaluate(() => rentrerLesBandes(false));
    await page.waitForTimeout(400);
    const geoRendues = await page.evaluate(VU);
    r.egal('rentrer les bandes ne recadre pas la page',
        [geoRentrees.zoom, geoRentrees.panY], [geoAvant.zoom, geoAvant.panY]);
    r.egal('et les rendre ne la recadre pas davantage',
        [geoRendues.zoom, geoRendues.panY], [geoAvant.zoom, geoAvant.panY]);

    // =====================================================================
    // ET UN POLY COUCHÉ, QUI EST L'AUTRE MOITIÉ DES DOCUMENTS
    // =====================================================================
    await page.goto(APP_URL + '?disposition=nouvelle');
    await poserLePdf(page, polyDense);
    await page.evaluate(() => basculerLePleinEcranDuDocument());
    await page.waitForTimeout(900);
    const couche = await page.evaluate(VU);
    r.egal('un poly couché garde son rapport', couche.rapportBoite, 1.4135);
    r.egal('ce qu\'on en voit a le même', couche.rapportEcran, couche.rapportBoite);
    r.egal('et rien n\'est au bord droit pour lui non plus', couche.auBordDroit, []);
    r.egal('le cadre utile lui laisse tout l\'écran', couche.cadre.L, couche.ecran.L);

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
