// LA BASCULE DES BANDES, ET LA COLONNE PENDANT LA PROJECTION
//
//   « Quand on est en plein écran avec le pdf et qu'il y a le tiroir du bas,
//     on ne voit pas la barre de style. Et quand on va en plein écran, on a
//     les informations en haut à droite, est-ce utile encore ? […] Et enfin
//     comment cacher les tiroirs du bas, y a pas de bouton. »
//
//   « Quand je projette un pdf, j'ai besoin d'écrire et tracer. Serait-ce
//     choquant si on avait une barre fixe d'outils à gauche (ou droite, et
//     qui passe de l'un à l'autre facilement) et qu'on peut détacher ? »
//
// Quatre plaintes, et elles ont la même racine : la projection avait été
// pensée comme un écran NU, où tout se retire. Or on n'y regarde pas un
// document — on y TRAVAILLE.
//
// ─────────────────────────────────────────────────────────────────────────
// « Y A PAS DE BOUTON » — ET C'ÉTAIT VRAI À MOITIÉ, CE QUI EST PIRE
//
// Il y en avait un : la poignée. Mais elle ne paraissait qu'une fois les
// bandes PARTIES. On savait donc les rappeler, jamais les renvoyer ; et pour
// les renvoyer il fallait entrer en projection, qui les rentrait d'office.
// Un bouton qui n'existe que dans un sens n'apprend pas l'autre.
//
// Elle reste maintenant, posée sur le bord haut de la bande, et sert dans
// les deux sens. Son dessin dit lequel : un chevron vers le bas quand les
// bandes sont là, vers le haut quand elles sont parties.
//
// ET LA BASCULE A CASSÉ LE SURVOL, CE QU'IL A FALLU MESURER. Premier essai :
// on cachait, on revenait cliquer — et les bandes repartaient aussitôt.
// C'est que le pointeur, en allant vers la poignée, passait par le bord du
// bas ; le bord rendait les bandes ; l'appui qui suivait les renvoyait.
// Le bord se tait donc à l'aplomb de la poignée, et là seulement.
//
// ─────────────────────────────────────────────────────────────────────────
// « ON NE VOIT PAS LA BARRE DE STYLE »
//
// La barre de style, celle du document, la pastille du quai et les messages
// se posent tous « à tant de pixels du bas ». Tant que les bandes se
// rentraient d'office en projection, le bas était libre. Dès qu'on les
// rappelle — et l'on vient de donner un bouton pour cela —, la bande du bas
// se pose DESSUS. Ils connaissent donc désormais la hauteur de la bande, et
// se rangent au-dessus.
//
// ─────────────────────────────────────────────────────────────────────────
// LA PAGE PREND TOUT L'ÉCRAN, ET LA COLONNE REVIENT D'UN APPUI
//
// La colonne était d'abord restée pendant la projection, et la page se
// cadrait à côté d'elle. Puis : « quand on met le PDF en plein écran, il
// prend TOUT l'écran comme Acrobat ; la barre d'outils se range, mais on
// pourra la rappeler en cliquant ». La colonne se range donc, et le bouton
// « Outils » de la barre du document la rend PAR-DESSUS la page : la page ne
// bouge plus jamais pour elle. Le crayon et le texte restent à côté du cache
// blanc, colonne ou pas. LA BANDE DU BAS, ELLE, RESTE : essayé sans, la
// barre du document flottait au même endroit, et le maître a gardé la bande.
// On rentre donc les bandes à la main pour regarder l'écran nu.
//
// CE QUE CE CHAPITRE NE GARDE PAS : l'aspect du chevron, ni la vitesse de
// la glissière. Il garde ce qu'on peut faire, et où les choses se trouvent.
// ─────────────────────────────────────────────────────────────────────────
const { creerRapport, ouvrirApp, APP_URL, tableauVierge, pdfA4, polyDense } = require('./harness.cjs');

// Tout ce qu'on lit, à chaque état. Chaque lecture se défend d'une absence :
// un contrôle doit TOMBER, pas planter.
const VU = () => {
    const boite = (el) => {
        if (!el) return { vue: false, haut: -1, bas: -1, g: -1, d: -1, absent: true };
        const cs = getComputedStyle(el), r = el.getBoundingClientRect();
        return {
            vue: cs.display !== 'none' && cs.visibility !== 'hidden'
                && parseFloat(cs.opacity) > 0.1 && r.width > 2 && r.height > 2,
            haut: Math.round(r.top), bas: Math.round(r.bottom),
            g: Math.round(r.left), d: Math.round(r.right),
            touche: cs.pointerEvents !== 'none'
        };
    };
    const bande = document.getElementById('bande-bas');
    const rb = bande ? bande.getBoundingClientRect() : { top: innerHeight };
    const poignee = document.getElementById('bandes-poignee');
    const i = (typeof images !== 'undefined') ? images[0] : null;
    const coin = [...document.querySelectorAll('#barre-ecran > *, #barre-ecran #ecran-pages > *')]
        .filter(e => {
            const b = e.getBoundingClientRect();
            return b.width > 2 && getComputedStyle(e).display !== 'none';
        }).map(e => e.id || e.tagName);
    const doublons = ['doc-outil-main', 'doc-outil-crayon', 'doc-outil-texte', 'doc-outil-cache']
        .filter(id => {
            const e = document.getElementById(id);
            return e && e.getBoundingClientRect().width > 2;
        });
    const fn = (nom) => (typeof window[nom] === 'function') ? window[nom]() : null;
    return {
        rentrees: document.body.classList.contains('bandes-rentrees'),
        projection: fn('etatDuPleinEcran') || 0,
        enProjection: document.body.classList.contains('colonne-en-projection'),
        detachee: document.body.classList.contains('colonne-detachee'),
        aDroite: document.body.classList.contains('colonne-a-droite'),
        hautDeLaBande: Math.round(rb.top),
        ecran: { L: innerWidth, H: innerHeight },
        poignee: Object.assign(boite(poignee), {
            mot: poignee ? poignee.getAttribute('aria-label') : null,
            ouverte: poignee ? poignee.getAttribute('aria-expanded') : null
        }),
        style: boite(document.getElementById('bar-style')),
        doc: boite(document.getElementById('bar-document')),
        pastille: boite(document.querySelector('#dock .dock-item')),
        rouvrir: Object.assign(boite(document.getElementById('bb-colonne')),
            { presse: (document.getElementById('bb-colonne') || { getAttribute: () => null }).getAttribute('aria-pressed') }),
        rouvrirDansLaBande: !!(document.getElementById('bb-colonne') || { closest: () => null }).closest('#bande-bas'),
        messages: boite(document.getElementById('toast-container')),
        classe: boite(document.getElementById('classe-boite')),
        colonne: boite(document.getElementById('system-toolbar-main')),
        colonneRangee: !!(document.getElementById('system-toolbar-main') || { classList: { contains: () => false } })
            .classList.contains('minimized'),
        reserve: fn('reserveDeLaProjection') || { gauche: -1, droite: -1 },
        cadre: fn('cadreUtile') || { x: -1, L: -1, H: -1 },
        page: i ? { g: Math.round(i.x * zoom + panX), d: Math.round((i.x + i.w) * zoom + panX) } : { g: -1, d: -1 },
        zoom: (typeof zoom !== 'undefined') ? +zoom.toFixed(4) : -1,
        coin, doublons,
        // « ANNULER », OÙ QU'IL SOIT : dans la colonne, ou recopié dans la bande.
        annuler: [...document.querySelectorAll('#system-toolbar-main [data-copie-de="btn-undo"], #bande-bas [data-source="btn-undo"]')]
            .filter(e => {
                const b = e.getBoundingClientRect(), cs = getComputedStyle(e);
                return b.width > 2 && cs.display !== 'none' && b.bottom <= innerHeight && b.top >= 0;
            }).map(e => e.closest('#bande-bas') ? 'bande' : 'colonne'),
        outil: (typeof mode !== 'undefined') ? mode : '?',
        traits: (typeof freehands !== 'undefined' && Array.isArray(freehands)) ? freehands.length : -1,
        reglages: (() => {
            const p = document.getElementById('panneau-reglages');
            return !!p && getComputedStyle(p).display !== 'none';
        })()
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

// Le milieu d'un élément, ou un point de repli hors de tout : un clic dans le
// vide fait tomber le contrôle qui suit au lieu de planter le chapitre.
const milieu = (page, selecteur) => page.evaluate((s) => {
    const e = document.querySelector(s);
    if (!e) return { x: 2, y: 300, absent: true };
    const r = e.getBoundingClientRect();
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
}, selecteur);

// On tient la colonne par sa tête et on la lâche ailleurs.
async function tirerLaColonne(page, x, y) {
    const t = await milieu(page, '#system-toolbar-main .cbar-head');
    await page.mouse.move(t.x, t.y);
    await page.mouse.down();
    await page.mouse.move(t.x + 20, t.y + 12, { steps: 3 });
    await page.mouse.move(x, y, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(500);
}

module.exports = async function (browser) {
    const r = creerRapport('La bascule des bandes et la colonne en projection');
    // DEUX CONTEXTES, ET C'EST MESURÉ. J'avais d'abord enchaîné les deux
    // dispositions dans la même page : le tableau laissé par la première
    // faisait paraître « Sauvegarde trouvée » au rechargement, en plein
    // milieu de l'écran, et le trait du crayon tombait sur cette fenêtre.
    // Le contrôle échouait pour une raison qui n'était pas la sienne.
    const ancien = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
    let page = ancien.page;

    // =====================================================================
    // DRAPEAU BAISSÉ : RIEN NE CHANGE
    // =====================================================================
    //
    // L'application de ceux qui ne demandent rien range toujours ses outils
    // pour projeter, et ne connaît aucune bascule.
    await poserLePdf(page, pdfA4);
    await page.evaluate(() => basculerLePleinEcranDuDocument());
    await page.waitForTimeout(900);
    const eteint = await page.evaluate(VU);
    r.egal('drapeau baissé, la projection est bien en cours', eteint.projection > 0, true);
    r.egal('la colonne part au quai, comme elle l\'a toujours fait', eteint.colonneRangee, true);
    r.egal('aucune classe de la nouvelle disposition n\'est posée',
        [eteint.enProjection, eteint.detachee], [false, false]);
    r.egal('et il n\'y a pas de bascule', eteint.poignee.absent, true);
    await page.evaluate(() => basculerLePleinEcranDuDocument());
    await page.waitForTimeout(600);
    r.egal('sortie de projection, la colonne revient',
        (await page.evaluate(VU)).colonneRangee, false);
    r.verifie('aucune erreur JS, drapeau baissé', ancien.erreurs.length === 0,
        ancien.erreurs.join(' | '));
    await ancien.context.close();

    // =====================================================================
    // LA BASCULE, AU REPOS : UN BOUTON POUR CACHER
    // =====================================================================
    const { context, page: neuve, erreurs } = await ouvrirApp(browser,
        { viewport: { width: 1280, height: 800 } });
    page = neuve;
    await page.goto(APP_URL + '?disposition=nouvelle');
    await page.waitForFunction(() => typeof poserPdfFeuilletable === 'function', { timeout: 20000 });
    await page.waitForTimeout(1200);
    await tableauVierge(page);
    const repos = await page.evaluate(VU);
    r.egal('les bandes sont là', repos.rentrees, false);
    r.egal('ET LA POIGNÉE AUSSI : il y a un bouton pour les cacher', repos.poignee.vue, true);
    r.egal('elle dit ce qu\'elle fera', repos.poignee.mot, 'Cacher les bandes');
    r.egal('et elle est posée sur le bord haut de la bande, pas dedans',
        repos.poignee.bas, repos.hautDeLaBande);
    r.egal('elle annonce des bandes ouvertes', repos.poignee.ouverte, 'true');

    // Un vrai clic : la main vient du milieu du tableau.
    let p = await milieu(page, '#bandes-poignee');
    await page.mouse.move(640, 400);
    await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(500);
    const cache = await page.evaluate(VU);
    r.egal('un appui les cache', cache.rentrees, true);
    r.egal('la poignée est restée, au bas de l\'écran', [cache.poignee.vue, cache.poignee.bas],
        [true, cache.ecran.H]);
    r.egal('et elle a changé de mot', cache.poignee.mot, 'Revoir les bandes');
    r.egal('elle annonce des bandes fermées', cache.poignee.ouverte, 'false');
    // LA CLASSE ET L'EMPLOI DU TEMPS PARTENT AVEC LEUR BANDE : rangés dans
    // la bande du haut sans en être les enfants, ils restaient seuls au coin.
    r.egal('la classe et l\'emploi du temps partent avec la bande du haut', cache.classe.vue, false);
    // LE COIN REPREND LA MAIN, SANS « RANGER LES TIROIRS ». Bandes parties,
    // il est le seul meuble qui porte les pages : il paraît. Mais son
    // premier bouton rangeait des tiroirs que cette disposition a supprimés
    // — la poignée fait ce geste, et elle le fait en bas.
    r.verifie('bandes parties, le coin porte les pages', cache.coin.includes('ecran-page-rang'),
        JSON.stringify(cache.coin));
    r.egal('mais plus « Ranger les tiroirs », qui n\'a plus d\'objet',
        cache.coin.includes('btn-ecran-suite'), false);

    // LE CONTRÔLE QUI A TROUVÉ LE DÉFAUT. Revenir cliquer, c'est passer par
    // le bord du bas : le survol rendait les bandes, l'appui les renvoyait.
    await page.mouse.move(640, 400);
    p = await milieu(page, '#bandes-poignee');
    await page.mouse.move(p.x, p.y, { steps: 6 });
    await page.waitForTimeout(350);
    r.egal('amener le pointeur sur la poignée ne rend pas les bandes à sa place',
        (await page.evaluate(VU)).rentrees, true);
    await page.mouse.down(); await page.mouse.up();
    await page.waitForTimeout(500);
    const rendu = await page.evaluate(VU);
    r.egal('LE MÊME BOUTON LES REND, du premier appui', rendu.rentrees, false);
    r.egal('et il est remonté sur la bande', rendu.poignee.bas, rendu.hautDeLaBande);
    r.egal('la classe et l\'emploi du temps reviennent avec', rendu.classe.vue, true);

    // AU CLAVIER AUSSI. Une bascule qu'on ne peut atteindre qu'à la souris
    // n'existe pas pour qui navigue à la touche Tab.
    await page.evaluate(() => { const b = document.getElementById('bandes-poignee'); if (b) b.focus(); });
    await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
    r.egal('Entrée sur la poignée les cache', (await page.evaluate(VU)).rentrees, true);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
    r.egal('et Entrée les rend', (await page.evaluate(VU)).rentrees, false);

    // CACHER LES BANDES FERME CE QU'ELLES ONT OUVERT. « Réglages » se pose
    // au-dessus de la bande du bas ; la bande partie, il flotterait seul,
    // accroché à une porte qui n'est plus là.
    await page.evaluate(() => {
        const b = [...document.querySelectorAll('#bande-bas button')]
            .find(x => x.textContent.trim() === 'Réglages');
        if (b) b.click();
    });
    await page.waitForTimeout(400);
    r.egal('« Réglages » est ouvert', (await page.evaluate(VU)).reglages, true);
    // AU CLAVIER, ET C'EST EXPRÈS. Mon premier contrôle cliquait la poignée :
    // il passait même sans la règle, parce qu'un appui hors d'une fenêtre la
    // ferme déjà. Ce qu'il fallait garder, c'est le chemin où RIEN d'autre
    // ne la ferme — la touche Entrée, ou la projection qui rentre les
    // bandes d'elle-même.
    await page.evaluate(() => { const b = document.getElementById('bandes-poignee'); if (b) b.focus(); });
    await page.keyboard.press('Enter');
    await page.waitForTimeout(500);
    const apresFermeture = await page.evaluate(VU);
    r.egal('cacher les bandes le referme', [apresFermeture.rentrees, apresFermeture.reglages],
        [true, false]);
    await page.evaluate(() => rentrerLesBandes(false));
    await page.waitForTimeout(300);

    // =====================================================================
    // LA PAGE PREND TOUT L'ÉCRAN, LA COLONNE REVIENT D'UN APPUI
    // =====================================================================
    //
    // « Quand un PDF s'ouvre et qu'on le met en plein écran, il prend TOUT
    //   l'écran comme le fait Acrobat ; la barre d'outils se range (mais on
    //   pourra la rappeler en cliquant), et je veux quand même qu'à côté du
    //   cache blanc tu mettes l'outil Texte et le crayon. »
    //
    // Un poly couché : c'est la LARGEUR qui le bride, donc c'est lui qui
    // montre au pixel si un bord est pris.
    await poserLePdf(page, polyDense);
    const avant = await page.evaluate(VU);
    r.egal('hors projection, rien n\'est réservé', avant.reserve, { gauche: 0, droite: 0 });
    await page.evaluate(() => basculerLePleinEcranDuDocument());
    await page.waitForTimeout(900);
    const entree = await page.evaluate(VU);
    r.egal('la projection est en cours, et la bande du bas est restée',
        [entree.projection > 0, entree.rentrees], [true, false]);
    r.egal('la page s\'arrête au-dessus d\'elle', entree.cadre.H, entree.ecran.H - 52);
    r.egal('la colonne s\'est rangée là aussi', entree.colonneRangee, true);
    // L'écran nu, d'un appui sur la poignée.
    let p0 = await milieu(page, '#bandes-poignee');
    await page.mouse.click(p0.x, p0.y);
    await page.waitForTimeout(700);
    const projo = await page.evaluate(VU);
    r.egal('la poignée rentre les bandes : la projection continue',
        [projo.projection > 0, projo.rentrees], [true, true]);
    r.egal('LA COLONNE S\'EST RANGÉE', [projo.colonneRangee, projo.colonne.vue], [true, false]);
    r.egal('rien n\'est réservé sur aucun bord', projo.reserve, { gauche: 0, droite: 0 });
    r.egal('LA PAGE VA D\'UN BORD À L\'AUTRE', [projo.page.g, projo.page.d], [0, projo.ecran.L]);
    r.egal('et toute la hauteur de l\'écran est à elle', projo.cadre.H, projo.ecran.H);
    r.egal('à côté du cache blanc : la main, le crayon et le texte',
        projo.doublons, ['doc-outil-main', 'doc-outil-crayon', 'doc-outil-texte', 'doc-outil-cache']);
    r.egal('la barre du document se voit, par-dessus la page', projo.doc.vue, true);
    const outils = () => page.evaluate(() => {
        const b = document.getElementById('doc-barres');
        return b ? { vu: b.getBoundingClientRect().width > 2, actif: b.classList.contains('actif'),
            dit: b.getAttribute('data-tooltip') } : null;
    });
    r.egal('elle porte un bouton pour rappeler les outils, éteint',
        await outils(), { vu: true, actif: false, dit: 'Montrer les outils par-dessus la page' });
    r.egal('bandes rentrées, le coin porte la sortie et les pages',
        projo.coin, ['exit-focus-cross', 'ecran-pages', 'btn-ecran-page-prec',
            'ecran-page-rang', 'btn-ecran-page-suiv', 'btn-ecran-page-plus', 'btn-ecran-plein']);

    // UN APPUI LA RAPPELLE — PAR-DESSUS LA PAGE.
    let b = await milieu(page, '#doc-barres');
    await page.mouse.click(b.x, b.y);
    await page.waitForTimeout(700);
    const rappel = await page.evaluate(VU);
    r.egal('un appui sur « Outils » rend la colonne', [rappel.colonneRangee, rappel.colonne.vue], [false, true]);
    r.egal('et elle répond au doigt', rappel.colonne.touche, true);
    r.egal('on est toujours en projection, bandes rentrées', [rappel.projection > 0, rappel.rentrees], [true, true]);
    r.egal('LA PAGE NE BOUGE PAS : elle flotte dessous, rien n\'est réservé',
        [rappel.reserve, rappel.zoom, rappel.page.g], [{ gauche: 0, droite: 0 }, projo.zoom, projo.page.g]);
    r.egal('le crayon et le texte restent à côté du cache blanc',
        rappel.doublons, ['doc-outil-main', 'doc-outil-crayon', 'doc-outil-texte', 'doc-outil-cache']);
    r.egal('et le bouton s\'allume, et dit qu\'il les range',
        await outils(), { vu: true, actif: true, dit: 'Ranger les outils : la page seule' });

    // ON ÉCRIT AVEC LA COLONNE, SANS SORTIR.
    const crayon = await milieu(page, '#system-toolbar-main [data-mode="freehand"]');
    await page.mouse.click(crayon.x, crayon.y);
    await page.waitForTimeout(300);
    const traitsAvant = (await page.evaluate(VU)).traits;
    await page.mouse.move(600, 300);
    await page.mouse.down();
    await page.mouse.move(700, 350, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(300);
    const ecrit = await page.evaluate(VU);
    r.egal('le crayon de la colonne se prend en pleine projection', ecrit.outil, 'freehand');
    r.verifie('ET IL TRACE', ecrit.traits > traitsAvant, traitsAvant + ' → ' + ecrit.traits);
    r.egal('on n\'est pas sorti de la projection pour autant', ecrit.projection > 0, true);
    // ET L'ON PEUT ANNULER CE TRAIT : bandes rentrées, « annuler » est dans
    // la colonne — un seul.
    r.egal('bandes rentrées, « annuler » est dans la colonne', ecrit.annuler, ['colonne']);

    // LE MÊME BOUTON LA RANGE, et la page ne bouge toujours pas.
    b = await milieu(page, '#doc-barres');
    await page.mouse.click(b.x, b.y);
    await page.waitForTimeout(600);
    const rerangee = await page.evaluate(VU);
    r.egal('un second appui la range', rerangee.colonneRangee, true);
    r.egal('et la page n\'a pas bougé', [rerangee.zoom, rerangee.page.g], [projo.zoom, projo.page.g]);
    r.egal('le bouton s\'éteint', (await outils()).actif, false);
    b = await milieu(page, '#doc-barres');
    await page.mouse.click(b.x, b.y);
    await page.waitForTimeout(600);

    // =====================================================================
    // LES MEUBLES DU BAS NE PASSENT PAS SOUS LA BANDE
    // =====================================================================
    //
    // « Quand on est en plein écran avec le pdf et qu'il y a le tiroir du
    // bas, on ne voit pas la barre de style. » Les bandes rentrées plus haut,
    // la poignée les rend.
    await page.evaluate(() => { if (typeof showToast === 'function') showToast('Essai'); });
    await page.waitForTimeout(250);
    const sansBande = await page.evaluate(VU);
    r.egal('crayon en main, la barre de style et celle du document sont là',
        [sansBande.style.vue, sansBande.doc.vue], [true, true]);
    p = await milieu(page, '#bandes-poignee');
    await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(700);
    const avecBande = await page.evaluate(VU);
    r.egal('la poignée rend les bandes en pleine projection', avecBande.rentrees, false);
    r.egal('LA BARRE DE STYLE SE VOIT TOUJOURS', avecBande.style.vue, true);
    r.verifie('elle est AU-DESSUS de la bande, pas dessous',
        avecBande.style.bas <= avecBande.hautDeLaBande,
        'barre jusqu\'à ' + avecBande.style.bas + ', bande à ' + avecBande.hautDeLaBande);
    // La barre du document, elle, peut aussi être AMARRÉE DANS la bande —
    // c'est sa place quand la bande est là. Ce qu'on refuse, c'est qu'elle
    // soit à cheval : à moitié dessus, à moitié dessous.
    r.verifie('la barre du document aussi : au-dessus, ou tout entière dans la bande',
        avecBande.doc.vue && (avecBande.doc.bas <= avecBande.hautDeLaBande
            || (avecBande.doc.haut >= avecBande.hautDeLaBande && avecBande.doc.bas <= avecBande.ecran.H)),
        'barre de ' + avecBande.doc.haut + ' à ' + avecBande.doc.bas + ', bande à ' + avecBande.hautDeLaBande);
    r.verifie('et les deux ne se marchent pas dessus',
        avecBande.style.bas <= avecBande.doc.haut || avecBande.doc.bas <= avecBande.style.haut
        || avecBande.style.d <= avecBande.doc.g || avecBande.doc.d <= avecBande.style.g,
        JSON.stringify([avecBande.style, avecBande.doc]));
    r.egal('rendre les bandes n\'a pas recadré la page', avecBande.zoom, sansBande.zoom);
    r.egal('bandes rendues, « annuler » est dans la bande — un seul, jamais deux',
        avecBande.annuler, ['bande']);
    r.egal('bandes rendues, le coin ne porte que la sortie et le plein écran',
        avecBande.coin, ['exit-focus-cross', 'btn-ecran-plein']);

    // LES MESSAGES AUSSI : c'est là que l'application dit ce qu'elle vient
    // de faire, et un message sous la bande est un message qu'on ne lit pas.
    await page.evaluate(() => { if (typeof showToast === 'function') showToast('Essai'); });
    await page.waitForTimeout(250);
    const message = await page.evaluate(VU);
    r.verifie('un message se pose au-dessus de la bande',
        message.messages.vue && message.messages.bas <= message.hautDeLaBande,
        'message jusqu\'à ' + message.messages.bas + ', bande à ' + message.hautDeLaBande);
    // ET IL MONTE D'AUTANT QUE LA BANDE. Les messages se posent déjà à
    // quatre-vingts pixels du bas, pour dégager la barre du document. La
    // bande revenue, cette barre monte de cinquante-deux pixels — et le
    // message qui ne suivrait pas tomberait en plein dessus.
    r.egal('il monte exactement de la hauteur de la bande, comme la barre qu\'il dégage',
        sansBande.messages.bas - message.messages.bas,
        message.ecran.H - message.hautDeLaBande);

    // =====================================================================
    // LE BOUTON DE LA BANDE LA RANGE AUSSI — ET « OUTILS » LE VOIT
    // =====================================================================
    const pastille = await milieu(page, '#bb-colonne');
    await page.mouse.click(pastille.x, pastille.y);
    await page.waitForTimeout(600);
    const rangee = await page.evaluate(VU);
    r.egal('le bouton de la bande range la colonne', rangee.colonneRangee, true);
    r.egal('« Outils » s\'éteint avec elle : il dit ce qu\'il voit', (await outils()).actif, false);
    r.egal('la page ne bouge pas', [rangee.reserve, rangee.zoom], [{ gauche: 0, droite: 0 }, projo.zoom]);
    r.verifie('le bouton qui la rouvre est DANS la bande du bas',
        rangee.rouvrir.vue && rangee.rouvrirDansLaBande
            && rangee.rouvrir.haut >= rangee.hautDeLaBande,
        JSON.stringify(rangee.rouvrir) + ', bande à ' + rangee.hautDeLaBande);
    r.egal('et rien d\'elle ne traîne au quai', rangee.pastille.vue, false);
    await page.mouse.click(pastille.x, pastille.y);
    await page.waitForTimeout(600);
    const rappelee = await page.evaluate(VU);
    r.egal('un appui la rappelle, et « Outils » se rallume',
        [rappelee.colonneRangee, rappelee.colonne.vue, (await outils()).actif], [false, true, true]);
    r.egal('le bouton de la bande reste à sa place, teinté',
        { vue: rappelee.rouvrir.vue, presse: rappelee.rouvrir.presse, g: rappelee.rouvrir.g },
        { vue: true, presse: 'true', g: rangee.rouvrir.g });

    await page.evaluate(() => rentrerLesBandes(true));
    await page.waitForTimeout(400);

    // =====================================================================
    // À DROITE OU DÉTACHÉE : ELLE FLOTTE, LA PAGE NE BOUGE PAS
    // =====================================================================
    await page.evaluate(() => window.basculerLaColonneADroite && window.basculerLaColonneADroite());
    await page.waitForTimeout(700);
    const droite = await page.evaluate(VU);
    r.egal('elle passe à droite sans quitter la projection',
        [droite.aDroite, droite.projection > 0], [true, true]);
    r.egal('et la page ne bouge pas d\'un pixel',
        [droite.reserve, droite.zoom, droite.page.g], [{ gauche: 0, droite: 0 }, projo.zoom, projo.page.g]);
    await page.evaluate(() => window.basculerLaColonneADroite && window.basculerLaColonneADroite());
    await page.waitForTimeout(600);

    // On la tient par sa tête et on la lâche au milieu. C'est une DISTANCE
    // qui la détache, jamais une durée.
    await tirerLaColonne(page, 600, 200);
    const detachee = await page.evaluate(VU);
    r.egal('lâchée au milieu, elle est détachée', detachee.detachee, true);
    r.verifie('elle est bien là où on l\'a posée',
        detachee.colonne.g > 400 && detachee.colonne.d < 800, JSON.stringify(detachee.colonne));
    r.egal('et la page n\'a toujours pas bougé', [detachee.reserve, detachee.zoom],
        [{ gauche: 0, droite: 0 }, projo.zoom]);
    // ELLE NE REPART PAS AU BORD AU PREMIER FRÉMISSEMENT. Le rangement de la
    // colonne se recalcule à chaque redimensionnement — un vidéoprojecteur
    // qu'on branche en est un — et il la recollait à gauche.
    await page.evaluate(() => window.dispatchEvent(new Event('resize')));
    await page.waitForTimeout(400);
    const apresResize = await page.evaluate(VU);
    r.egal('un redimensionnement ne la recolle pas au bord',
        [apresResize.detachee, apresResize.colonne.g], [true, detachee.colonne.g]);
    await tirerLaColonne(page, 30, 200);
    const retour = await page.evaluate(VU);
    r.egal('poussée au bord gauche, elle s\'y range', [retour.detachee, retour.aDroite], [false, false]);

    // =====================================================================
    // ET ON SORT PROPREMENT
    // =====================================================================
    await page.evaluate(() => basculerLePleinEcranDuDocument());
    await page.waitForTimeout(700);
    const sortie = await page.evaluate(VU);
    r.egal('la projection est quittée', sortie.projection, 0);
    r.egal('il ne reste aucune trace de la projection sur la page', sortie.enProjection, false);
    r.egal('la colonne est toujours là, à sa place', [sortie.colonne.vue, sortie.colonneRangee],
        [true, false]);
    r.egal('et les bandes, rentrées pendant la projection, sont revenues comme à l\'entrée', sortie.rentrees, false);
    // Le document repris en main : sa barre ne répète plus la colonne.
    await page.evaluate(() => {
        if (typeof setMode === 'function') setMode('pointer');
        selectedItems = [{ type: 'image', id: images[0].id }];
        if (typeof majBarreDocument === 'function') majBarreDocument();
    });
    await page.waitForTimeout(200);
    r.egal('hors projection, la barre du document ne répète plus la colonne',
        (await page.evaluate(VU)).doublons, ['doc-outil-cache']);

    // UNE PROJECTION QU'ON QUITTE SANS AVOIR RIEN TOUCHÉ rend la colonne
    // qu'elle avait rangée, et laisse les bandes où elles étaient.
    await page.evaluate(() => basculerLePleinEcranDuDocument());
    await page.waitForTimeout(800);
    const encore = await page.evaluate(VU);
    r.egal('on y retourne : colonne rangée, bande du bas là', [encore.colonneRangee, encore.rentrees], [true, false]);
    await page.evaluate(() => basculerLePleinEcranDuDocument());
    await page.waitForTimeout(700);
    const rendue = await page.evaluate(VU);
    r.egal('et la sortie rend la colonne et les bandes', [rendue.colonneRangee, rendue.rentrees], [false, false]);

    // QUI AVAIT CACHÉ SES BANDES AVANT LES RETROUVE CACHÉES : on ne défait
    // pas un ménage qu'on n'a pas fait.
    await page.evaluate(() => rentrerLesBandes(true));
    await page.waitForTimeout(300);
    await page.evaluate(() => basculerLePleinEcranDuDocument());
    await page.waitForTimeout(800);
    await page.evaluate(() => basculerLePleinEcranDuDocument());
    await page.waitForTimeout(700);
    r.egal('bandes cachées avant la projection : cachées après', (await page.evaluate(VU)).rentrees, true);
    await page.evaluate(() => rentrerLesBandes(false));
    await page.waitForTimeout(300);

    // =====================================================================
    // LA BARRE DE STYLE, SEULE AU BAS DE L'ÉCRAN
    // =====================================================================
    //
    // LE CONTRÔLE QU'UN SABOTAGE A RÉCLAMÉ. Plus haut, la barre de style est
    // au-dessus de la bande — mais elle y est PORTÉE par la barre du
    // document, sur laquelle elle s'empile. Retirer à la barre de style sa
    // propre connaissance de la bande ne faisait rien tomber. Ici, sur le
    // tableau nu, rien ne la porte : elle est seule à savoir où est la bande.
    await page.evaluate(() => { setMode('freehand'); toggleFocusMode(); });
    await page.waitForTimeout(500);
    await page.evaluate(() => rentrerLesBandes(false));
    await page.waitForTimeout(600);
    const seule = await page.evaluate(VU);
    r.egal('tableau nu, crayon en main, bandes rendues', [seule.rentrees, seule.style.vue],
        [false, true]);
    r.verifie('SEULE, LA BARRE DE STYLE SE POSE AU-DESSUS DE LA BANDE',
        seule.style.bas <= seule.hautDeLaBande && seule.style.bas > seule.hautDeLaBande - 60,
        'barre jusqu\'à ' + seule.style.bas + ', bande à ' + seule.hautDeLaBande);

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
