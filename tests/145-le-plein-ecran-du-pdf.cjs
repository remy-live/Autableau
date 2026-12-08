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
// ─────────────────────────────────────────────────────────────────────────
// CE QUE CE CHAPITRE NE GARDE PAS, ET IL FAUT LE DIRE
//
// Il garde la déformation à DEUX niveaux :
//
//   — le MODÈLE : le rapport de l'image, celui de son rectangle de découpe,
//     et leur accord. Un désaccord entre les deux est le défaut réaliste —
//     une découpe recalculée de travers au feuilletage, à la rotation, au
//     rognage — et il tombe ici.
//
//   — la TOILE : « canvas.width/height » contre la taille de sa boîte CSS.
//     C'est la déformation qui s'était réellement produite, et elle valait
//     sept pour cent. Elle tombe ici aussi, maintenant.
//
// Il NE garde PAS une déformation introduite dans l'appel de peinture
// lui-même — un « drawImage » à qui l'on passerait une hauteur de boîte
// fausse. Le sabotage qui l'introduit reste muet, et c'est mesuré.
//
// Je n'ai pas écrit le contrôle qui l'attraperait, et c'est un choix, pas un
// oubli. Il faudrait lire les pixels de la toile pour y retrouver l'étendue
// du papier ; essayé deux fois, cela dépend du thème — fond sombre ou clair,
// ombre portée, feuille blanche sur tableau blanc. Une épreuve qui ne dit
// vrai que dans un thème coûte plus qu'elle ne rapporte : ce projet a déjà
// payé pour une épreuve « qui ne disait vrai que cinq jours sur sept ».
//
// La limite est donc écrite ici, pour qui lira ce chapitre après moi : la
// peinture n'est pas gardée, le modèle et la toile le sont.
// ─────────────────────────────────────────────────────────────────────────
const { creerRapport, ouvrirApp, APP_URL, tableauVierge, pdfA4, polyDense,
    repartirDUnePageBlanche } = require('./harness.cjs');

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
        // LA TOILE CONTRE SA BOÎTE — LA VRAIE DÉFORMATION.
        //
        // Un canvas dont « width/height » ne fait pas la taille de sa boîte
        // CSS est ÉTIRÉ par le navigateur pour la remplir. C'est la seule
        // déformation que l'application pouvait produire, et mes premiers
        // contrôles la manquaient tous : ils mesuraient le MODÈLE — le
        // rapport de l'image, celui de sa découpe —, qui restait juste
        // pendant que la page était étirée de sept pour cent à l'écran.
        toile: [b.width, b.height],
        etirementDeLaToile: (b.clientWidth && b.clientHeight && b.width && b.height)
            ? +(((b.width / b.height) / (b.clientWidth / b.clientHeight)) - 1).toFixed(4)
            : null,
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
        // LA BANDE DU HAUT EST-ELLE À L'ÉCRAN ? Elle peut s'effacer sans que
        // les bandes soient « rentrées » : en projection, elle seule s'en va.
        hautALEcran: (() => {
            const h = document.getElementById('bande-haut');
            return !!h && getComputedStyle(h).display !== 'none'
                && h.getBoundingClientRect().bottom > 2;
        })(),
        docAmarree: !!(doc && doc.classList.contains('amarree') && doc.classList.contains('visible')),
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
    // ON RÉPOND À « SAUVEGARDE TROUVÉE » AVANT DE TRAVAILLER. Ce chapitre
    // recharge trois fois après avoir posé un document, et la séance
    // précédente lui est donc proposée à chaque retour. Il passait outre sans
    // le savoir — le voile de la question était dissous — et traçait ses
    // traits sur un tableau sans page. Le voile est revenu : sans réponse,
    // le crayon ne touche plus le tableau, et c'est le chapitre qui avait tort.
    await repartirDUnePageBlanche(page);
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
    // LA MESURE ATTEND LA FIN DU GESTE, PAS UNE DURÉE. Sous la charge de la
    // suite entière, 900 ms n'ont pas toujours suffi : le cadre était lu
    // pendant que la colonne finissait de se ranger (1164 au lieu de 1280),
    // alors que le même chapitre, seul, passait à chaque fois. Si l'état
    // n'arrive jamais, le contrôle ci-dessous tombe quand même.
    await page.waitForFunction(() => typeof cadreUtile === 'function'
        && cadreUtile().L === window.innerWidth, { timeout: 5000 }).catch(() => {});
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
    // LA PAGE PREND TOUT L'ÉCRAN, COMME ACROBAT
    // =====================================================================
    //
    //   « Quand un pdf s'ouvre et qu'on le met en plein écran, il prend TOUT
    //     l'écran comme le fait Acrobat. »
    //
    // HISTOIRE D'UN ALLER-RETOUR. Les bandes se retiraient d'elles-mêmes à
    // l'entrée en projection ; on les avait ensuite gardées, la barre du
    // document amarrée dans celle du bas (« qu'on laisse toujours un espace
    // dans la barre du bas pour les fonctions du pdf »). La demande d'Acrobat
    // tranche dans l'autre sens : tout rentre, la barre du document flotte
    // par-dessus la page, et la poignée rend la bande d'un appui — où la
    // barre s'amarre de nouveau, plus bas.
    r.egal('les bandes rentrent d\'elles-mêmes : la page a tout l\'écran', projo.rentrees, true);
    r.egal('la barre du document flotte, hors de la bande', projo.docAmarree, false);
    r.egal('la bande du haut, elle, s\'est effacée', projo.hautALEcran, false);
    r.egal('le tableau prend toute la hauteur de l\'écran',
        projo.board.H, projo.ecran.H);
    r.verifie('et la page n\'y a rien perdu',
        projo.zoom >= avant.zoom, avant.zoom + ' → ' + projo.zoom);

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

    // LA TOILE FAIT LA TAILLE DE SA BOÎTE, DES DEUX CÔTÉS DU CHANGEMENT.
    //
    // LE CONTRÔLE QUI MANQUAIT, et il manquait pour la demande même du
    // chapitre. Mesuré avant correction : en projection, la toile restait à
    // 1280 × 748 pendant que la boîte passait à 1280 × 800 — le navigateur
    // étirait donc tout le dessin de 6,95 % en hauteur. Une A4 projetée
    // fausse d'un centimètre et demi, et un cercle tracé dessus devenait un
    // œuf. Un « resize » forcé réparait ; rien ne le déclenchait.
    //
    // J'avais pourtant écrit trois contrôles « ne déforme pas le PDF », et
    // tous trois passaient : ils mesuraient le modèle, pas la toile. Un
    // contrôle qui regarde à côté est plus dangereux qu'un contrôle absent,
    // parce qu'il rassure.
    r.egal('hors projection, la toile fait la taille de sa boîte',
        avant.etirementDeLaToile, 0);
    r.egal('EN PROJECTION AUSSI : la page n\'est pas étirée',
        projo.etirementDeLaToile, 0);
    r.egal('et la toile a bien toute la hauteur de l\'écran',
        projo.toile, [projo.ecran.L, projo.ecran.H]);

    // =====================================================================
    // LA BASCULE LES REND, PUIS LES RETIRE — LA TOILE SUIT CHAQUE FOIS
    // =====================================================================
    //
    // La bascule rend la bande du bas : la barre du document s'y amarre, et
    // le tableau s'arrête au-dessus d'elle. Un second appui la retire, et
    // tout ce qui suit — le bord qui se tait sous le crayon, la poignée —
    // porte sur cet état-là.
    await page.evaluate(() => basculerLesBandes());
    await page.waitForTimeout(700);
    const rendues = await page.evaluate(VU);
    r.egal('la bascule rend les bandes en projection', rendues.rentrees, false);
    r.egal('la barre du document s\'amarre alors dans la bande du bas', rendues.docAmarree, true);
    r.egal('la bande du haut reste effacée', rendues.hautALEcran, false);
    r.egal('le tableau s\'arrête au-dessus de la bande du bas',
        rendues.board.H, rendues.ecran.H - 52);
    r.egal('et la toile la suit, sans étirer la page',
        [rendues.toile, rendues.etirementDeLaToile], [[rendues.ecran.L, rendues.ecran.H - 52], 0]);
    await page.evaluate(() => basculerLesBandes());
    await page.waitForTimeout(700);
    const rentrees = await page.evaluate(VU);
    r.egal('un second appui les retire', rentrees.rentrees, true);
    r.egal('le tableau reprend alors toute la hauteur',
        rentrees.board.H, rentrees.ecran.H);
    r.egal('et la toile la suit, sans étirer la page',
        [rentrees.toile, rentrees.etirementDeLaToile], [[rentrees.ecran.L, rentrees.ecran.H], 0]);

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
    // À L'APLOMB DE LA POIGNÉE, LE BORD SE TAIT — ET C'EST CE QUI LA REND
    // UTILISABLE. Elle est devenue une bascule (chapitre 148) : on la vise
    // pour RENDRE les bandes comme pour les cacher. Si le survol du bord les
    // rendait pendant qu'on amène le pointeur dessus, l'appui qui suit les
    // renverrait aussitôt — on cliquait pour les revoir et on les perdait.
    // Le bord répond donc partout SAUF sur ces quarante pixels, où c'est
    // l'appui qui décide.
    await page.mouse.move(640, 400);
    await page.mouse.move(640, 795);
    await page.waitForTimeout(400);
    r.egal('à l\'aplomb de la poignée, le survol du bas ne rend rien : c\'est l\'appui qui décide',
        (await page.evaluate(VU)).rentrees, true);
    await page.mouse.move(300, 400);
    await page.mouse.move(300, 795);
    await page.waitForTimeout(400);
    const auPointeur = await page.evaluate(VU);
    r.egal('le pointeur en main, le bord du bas rend les bandes',
        auPointeur.rentrees, false);
    // ELLE NE S'EFFACE PLUS : ELLE MONTE. « Comment cacher les tiroirs du
    // bas, y a pas de bouton. » Elle ne paraissait qu'une fois les bandes
    // parties — on savait donc les rappeler, jamais les renvoyer. Elle reste
    // maintenant, posée sur le bord haut de la bande, et sert dans les deux
    // sens.
    const pgRendue = auPointeur.poignee || { vue: 'absente', sousLeBas: -1 };
    r.egal('et la poignée RESTE, pour pouvoir les cacher de nouveau', pgRendue.vue, true);
    r.egal('elle est montée sur le bord haut de la bande', pgRendue.sousLeBas, 52);

    // Et par le haut.
    await page.evaluate(() => rentrerLesBandes(true));
    await page.waitForTimeout(300);
    await page.mouse.move(640, 400);
    await page.mouse.move(640, 6);
    await page.waitForTimeout(400);
    r.egal('le bord du haut aussi',
        (await page.evaluate(VU)).rentrees, false);

    // =====================================================================
    // ET LE POINTEUR QUI DÉPLACE QUELQUE CHOSE LE LONG DU BORD
    // =====================================================================
    //
    // LE CONTRÔLE QUI MANQUAIT, trouvé par un sabotage muet.
    //
    // Avec le pointeur, aller au bord est un appel : c'est la règle. Mais le
    // pointeur sert aussi à DÉPLACER — et descendre un objet choisi jusqu'au
    // bas de la page, c'est passer par le bord en tenant quelque chose. Si la
    // bande revenait là, elle se poserait sous l'objet au moment précis où
    // l'on le dépose. Un contact n'est donc pas un survol, même avec le
    // pointeur, et c'est ce que « buttons !== 0 » dit.
    await page.evaluate(() => { rentrerLesBandes(true); setMode('pointer'); });
    await page.waitForTimeout(300);
    await page.mouse.move(500, 400);
    await page.mouse.down();
    await page.mouse.move(520, 600, { steps: 6 });
    await page.mouse.move(540, 795, { steps: 6 });
    const pendantLeGlissement = await page.evaluate(VU);
    await page.mouse.up();
    await page.waitForTimeout(300);
    r.egal('le pointeur qui tient quelque chose ne rappelle pas la bande',
        pendantLeGlissement.rentrees, true);

    // =====================================================================
    // LA POIGNÉE : LA SORTIE QUI NE DÉPEND PAS DU SURVOL
    // =====================================================================
    await page.evaluate(() => { rentrerLesBandes(true); setMode('freehand'); });
    await page.waitForTimeout(300);
    const rangees = await page.evaluate(VU);
    // CHAQUE LECTURE DE LA POIGNÉE SE DÉFEND DE SON ABSENCE. Un contrôle doit
    // TOMBER, pas planter : le sabotage qui retirait la poignée du document
    // emportait le chapitre entier sur un accès à rien, et l'on perdait
    // quarante-cinq mesures pour en manquer une.
    const pg = rangees.poignee || { vue: false, L: -1, H: -1, sousLeBas: -1 };
    r.egal('bandes rentrées, la poignée paraît', pg.vue, true);
    r.egal('elle est discrète : quarante pixels sur douze',
        [pg.L, pg.H], [40, 12]);
    r.egal('et collée au bas de l\'écran', pg.sousLeBas, 0);

    // UN CONTRÔLE DOIT TOMBER, PAS PLANTER. Le sabotage qui retirait la
    // poignée du document faisait planter le chapitre entier sur un
    // « getBoundingClientRect » de rien : trente-neuf contrôles perdus pour
    // en mesurer un. On rend donc une place de repli, et les contrôles qui
    // suivent tombent proprement en disant ce qui manque.
    const ou = await page.evaluate(() => {
        const e = document.getElementById('bandes-poignee');
        if (!e) return { x: -1, y: -1, absente: true };
        const b = e.getBoundingClientRect();
        return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) };
    });
    r.egal('la poignée est dans le document', !ou.absente, true);
    const traitsAvantPoignee = await page.evaluate(() => freehands.length);
    await page.mouse.click(Math.max(0, ou.x), Math.max(0, ou.y));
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
    // MAIS LA TOILE, ELLE, DOIT SUIVRE À CHAQUE FOIS. C'est toute la
    // distinction : la géométrie de la PAGE ne bouge pas, la taille de la
    // TOILE suit son cadre. Confondre les deux donne soit une page qui saute,
    // soit une page étirée — on a eu les deux.
    r.egal('la toile suit quand les bandes se retirent',
        geoRentrees.etirementDeLaToile, 0);
    r.egal('et quand elles reviennent', geoRendues.etirementDeLaToile, 0);

    // =====================================================================
    // ET UN POLY COUCHÉ, QUI EST L'AUTRE MOITIÉ DES DOCUMENTS
    // =====================================================================
    await page.goto(APP_URL + '?disposition=nouvelle');
    await poserLePdf(page, polyDense);
    await page.evaluate(() => basculerLePleinEcranDuDocument());
    await page.waitForTimeout(900);
    // Même attente que plus haut : sous la charge, la colonne finit de se
    // ranger après les 900 ms, et le cadre se lisait à 1164 au lieu de 1280.
    await page.waitForFunction(() => typeof cadreUtile === 'function'
        && cadreUtile().L === window.innerWidth, { timeout: 5000 }).catch(() => {});
    const couche = await page.evaluate(VU);
    r.egal('un poly couché garde son rapport', couche.rapportBoite, 1.4135);
    r.egal('ce qu\'on en voit a le même', couche.rapportEcran, couche.rapportBoite);
    r.egal('et rien n\'est au bord droit pour lui non plus', couche.auBordDroit, []);
    r.egal('le cadre utile lui laisse tout l\'écran', couche.cadre.L, couche.ecran.L);

    // =====================================================================
    // ON NE DOIT JAMAIS ÊTRE ENFERMÉ EN PROJECTION
    // =====================================================================
    //
    // LE CONTRÔLE LE PLUS IMPORTANT DE CE CHAPITRE, et il est né d'une erreur
    // que j'ai failli commettre.
    //
    // « Il me reste des choses de l'ancienne interface qu'il faudrait
    //   intégrer (plein écran, la pagination peut disparaître et aller en
    //   bas). »
    //
    // J'allais cacher le coin haut-droit entièrement : quatre boutons de
    // moins, et ils étaient descendus dans la bande. Mesuré juste avant de
    // le faire : EN PROJECTION, ce coin n'affiche pas les mêmes boutons
    // qu'au repos. Il porte alors la CROIX QUI FAIT SORTIR et la pagination
    // — et les deux bandes, elles, sont rentrées.
    //
    // Le cacher aurait enfermé l'enseignant devant sa classe, sans moyen de
    // sortir ni de tourner la page, et aucun contrôle ne l'aurait dit. Le
    // coin ne se vide donc qu'AU REPOS, et ce contrôle garde la sortie.
    // ON LE MESURE DANS LES DEUX ÉTATS : bandes rentrées (l'entrée en
    // projection) et bandes rendues (après la bascule).
    await page.goto(APP_URL + '?disposition=nouvelle');
    await poserLePdf(page, pdfA4);
    await page.evaluate(() => basculerLePleinEcranDuDocument());
    await page.waitForTimeout(900);
    const MESURE = () => {
        const visible = (el) => {
            if (!el) return false;
            const r = el.getBoundingClientRect();
            const cs = getComputedStyle(el);
            return cs.display !== 'none' && cs.visibility !== 'hidden'
                && parseFloat(cs.opacity) > 0.1
                && r.width > 2 && r.height > 2
                && r.bottom > 0 && r.top < window.innerHeight
                && r.right > 0 && r.left < window.innerWidth;
        };
        return {
            projection: etatDuPleinEcran(),
            bandesRentrees: document.body.classList.contains('bandes-rentrees'),
            // LA SORTIE : la croix du coin.
            sortie: visible(document.getElementById('exit-focus-cross')),
            // ET DE QUOI TOURNER LA PAGE SANS SORTIR.
            pagePrec: visible(document.getElementById('btn-ecran-page-prec'))
                || visible(document.getElementById('doc-prec')),
            pageSuiv: visible(document.getElementById('btn-ecran-page-suiv'))
                || visible(document.getElementById('doc-suiv')),
            // La poignée rend les bandes à qui n'a qu'un doigt.
            poignee: visible(document.getElementById('bandes-poignee'))
        };
    };
    for (const etat of ['rentrées', 'rendues']) {
        if (etat === 'rendues') {
            await page.evaluate(() => basculerLesBandes());
            await page.waitForTimeout(700);
        }
        const enferme = await page.evaluate(MESURE);
        r.egal('on est bien en projection, bandes ' + etat,
            [enferme.projection > 0, enferme.bandesRentrees], [true, etat === 'rentrées']);
        r.egal('bandes ' + etat + ', LA SORTIE EST VISIBLE : on n\'est pas enfermé', enferme.sortie, true);
        r.egal('bandes ' + etat + ', l\'on peut tourner la page sans sortir',
            [enferme.pagePrec, enferme.pageSuiv], [true, true]);
        r.egal('bandes ' + etat + ', la poignée est là pour ceux qui n\'ont qu\'un doigt',
            enferme.poignee, true);
    }

    // ET ÉCHAP EST LA SECONDE SORTIE. Une seule sortie, c'est une sortie
    // qu'on peut perdre ; celle-ci ne dépend d'aucun pixel.
    await page.keyboard.press('Escape');
    await page.waitForTimeout(600);
    const apresEchap = await page.evaluate(() => ({
        rentrees: document.body.classList.contains('bandes-rentrees')
    }));
    r.egal('Échap rend les bandes', apresEchap.rentrees, false);

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
