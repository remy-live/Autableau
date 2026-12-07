// LA BASCULE DES BANDES, ET LA COLONNE QUI RESTE PENDANT LA PROJECTION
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
// LA COLONNE RESTE, ET ELLE NE PREND QU'UN BORD
//
// Elle partait au quai au début de chaque projection ; il restait, pour
// écrire, trois boutons recopiés dans la barre du document. Trois, quand la
// colonne en porte vingt — et sans la règle, ni le compas, ni la gomme.
//
// Elle reste donc, et la page se cadre À CÔTÉ d'elle : une réserve sur un
// seul bord, celui où elle est. Rangée, elle rend tout ; à droite, la
// réserve passe à droite ; détachée, elle flotte et ne réserve rien — c'est
// alors à qui la pose de choisir ce qu'elle couvre.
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
    const r = creerRapport('La bascule des bandes et la colonne qui reste');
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
    // LA COLONNE RESTE PENDANT LA PROJECTION
    // =====================================================================
    //
    // Un poly couché : c'est la LARGEUR qui le bride, donc c'est lui qui
    // montre au pixel ce que la colonne prend et ce qu'elle rend.
    await poserLePdf(page, polyDense);
    const avant = await page.evaluate(VU);
    r.egal('hors projection, la colonne ne réserve rien',
        avant.reserve, { gauche: 0, droite: 0 });
    await page.evaluate(() => basculerLePleinEcranDuDocument());
    await page.waitForTimeout(900);
    const projo = await page.evaluate(VU);
    // LES BANDES RESTENT À L'ENTRÉE EN PROJECTION : la bande du bas porte
    // désormais les fonctions du document (« qu'on laisse toujours un
    // espace dans la barre du bas pour mettre les fonctions du pdf »).
    r.egal('la projection est en cours, bandes rendues',
        [projo.projection > 0, projo.rentrees], [true, false]);
    r.egal('LA COLONNE EST RESTÉE', [projo.colonneRangee, projo.colonne.vue], [false, true]);
    r.egal('et elle répond au doigt', projo.colonne.touche, true);
    r.egal('la page lui laisse sa largeur, plus huit pixels d\'air, à gauche seulement',
        projo.reserve, { gauche: projo.colonne.d + 8, droite: 0 });
    r.verifie('LA PAGE NE PASSE PAS DESSOUS', projo.page.g >= projo.colonne.d,
        'page à ' + projo.page.g + ', colonne jusqu\'à ' + projo.colonne.d);
    r.egal('et elle va jusqu\'au bord droit : un seul bord est pris',
        projo.page.d, projo.ecran.L);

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

    // ET L'ON PEUT ANNULER CE TRAIT. C'était un trou que j'avais écrit plutôt
    // que de le taire : en projection, la colonne partie et les bandes
    // rentrées, il n'y avait d'« annuler » nulle part à l'écran. Bandes
    // rendues, il est dans la bande — et un seul.
    r.egal('en projection, bandes rendues, « annuler » est dans la bande',
        ecrit.annuler, ['bande']);

    // LA BARRE DU DOCUMENT NE RÉPÈTE PAS LA COLONNE. Main, crayon, texte y
    // avaient été recopiés parce que la colonne partait ; elle est là, et
    // deux crayons à l'écran font hésiter sur lequel est le bon. Le cache
    // blanc reste : lui n'est dans aucune colonne.
    r.egal('la barre du document ne garde que le cache blanc', ecrit.doublons, ['doc-outil-cache']);

    // =====================================================================
    // LE COIN, EN PROJECTION : CE QUI SERT, ET RIEN D'AUTRE
    // =====================================================================
    //
    // « On a les informations en haut à droite, est-ce utile encore ? »
    // Sortir, tourner la page, le plein écran du navigateur : oui. « Suite »
    // et « Projeter » : non — on Y EST.
    //
    // « Quand on met un pdf en plein écran, on retrouve les anciens boutons
    //   en haut à droite. » Bandes rendues, les pages se tournent par la
    // barre du document, amarrée en bas : le coin ne garde que la sortie et
    // le plein écran.
    r.egal('bandes rendues, le coin ne porte que la sortie et le plein écran',
        ecrit.coin, ['exit-focus-cross', 'btn-ecran-plein']);

    // LA BASCULE LES RENTRE, ET LE COIN REPREND LES PAGES : il ne doit
    // jamais rester d'état où la page ne se tourne plus.
    await page.evaluate(() => basculerLesBandes());
    await page.waitForTimeout(700);
    const rentre = await page.evaluate(VU);
    r.egal('la bascule rentre les bandes en pleine projection', rentre.rentrees, true);
    r.egal('bandes rentrées, « annuler » passe dans la colonne', rentre.annuler, ['colonne']);
    r.egal('et le coin reprend les pages',
        rentre.coin, ['exit-focus-cross', 'ecran-pages', 'btn-ecran-page-prec',
            'ecran-page-rang', 'btn-ecran-page-suiv', 'btn-ecran-page-plus', 'btn-ecran-plein']);

    // =====================================================================
    // LES MEUBLES DU BAS NE PASSENT PAS SOUS LA BANDE
    // =====================================================================
    //
    // « Quand on est en plein écran avec le pdf et qu'il y a le tiroir du
    // bas, on ne voit pas la barre de style. »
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

    // LES MESSAGES AUSSI : c'est là que l'application dit ce qu'elle vient
    // de faire, et un message sous la bande est un message qu'on ne lit pas.
    await page.evaluate(() => { if (typeof showToast === 'function') showToast('Essai'); });
    await page.waitForTimeout(250);
    const message = await page.evaluate(VU);
    r.verifie('un message se pose au-dessus de la bande',
        message.messages.vue && message.messages.bas <= message.hautDeLaBande,
        'message jusqu\'à ' + message.messages.bas + ', bande à ' + message.hautDeLaBande);
    // ET IL MONTE D'AUTANT QUE LA BANDE. « Au-dessus de la bande » ne
    // suffisait pas à le garder : les messages se posent déjà à quatre-
    // vingts pixels du bas, pour dégager la barre du document. La bande
    // revenue, cette barre monte de cinquante-deux pixels — et le message
    // qui ne suivrait pas tomberait en plein dessus.
    r.egal('il monte exactement de la hauteur de la bande, comme la barre qu\'il dégage',
        sansBande.messages.bas - message.messages.bas,
        message.ecran.H - message.hautDeLaBande);

    // =====================================================================
    // RANGÉE, ELLE REND TOUT
    // =====================================================================
    await page.evaluate(() => {
        const c = document.getElementById('system-toolbar-main');
        if (c && typeof minimizeFloatingToolbar === 'function') minimizeFloatingToolbar(c);
    });
    await page.waitForTimeout(600);
    const rangee = await page.evaluate(VU);
    r.egal('rangée, la colonne ne réserve plus rien', rangee.reserve, { gauche: 0, droite: 0 });
    r.egal('la page reprend toute la largeur', [rangee.page.g, rangee.page.d], [0, rangee.ecran.L]);
    r.verifie('et elle y gagne', rangee.zoom > projo.zoom, projo.zoom + ' → ' + rangee.zoom);
    // ET CE QU'ELLE PORTAIT REVIENT DANS LA BARRE DU DOCUMENT. Sans cela,
    // ranger la colonne ôterait le crayon : on ne retire pas un chemin sans
    // rendre l'autre.
    r.egal('main, crayon et texte reviennent dans la barre du document',
        rangee.doublons, ['doc-outil-main', 'doc-outil-crayon', 'doc-outil-texte', 'doc-outil-cache']);
    // ELLE NE PART PLUS AU QUAI : ELLE LAISSE UN BOUTON DANS LA BANDE.
    //
    // « Quand on minimise la barre d'outils, elle se cache dans un bloc en
    //   bas à gauche, caché par la barre d'outils du bas. »
    //
    // Le quai est un bloc posé sur le tableau, au coin même où la bande s'est
    // installée. On le remontait au-dessus d'elle ; chez l'enseignant, il
    // finissait quand même derrière. La colonne se rouvre maintenant depuis
    // la bande, en tête, avant « annuler ».
    r.verifie('un bouton la rouvre, DANS la bande du bas',
        rangee.rouvrir.vue && rangee.rouvrirDansLaBande
            && rangee.rouvrir.haut >= rangee.hautDeLaBande,
        JSON.stringify(rangee.rouvrir) + ', bande à ' + rangee.hautDeLaBande);
    r.egal('et rien d\'elle ne traîne au quai', rangee.pastille.vue, false);

    const pastille = await milieu(page, '#bb-colonne');
    await page.mouse.click(pastille.x, pastille.y);
    await page.waitForTimeout(700);
    const rappelee = await page.evaluate(VU);
    r.egal('un appui sur ce bouton la rappelle', [rappelee.colonneRangee, rappelee.colonne.vue],
        [false, true]);
    // LE BOUTON RESTE, ET DIT QU'ELLE EST OUVERTE. Il s'effaçait avec elle :
    // présent seulement tant qu'elle était réduite, il paraissait devant
    // « annuler » et le poussait. Il est maintenant toujours là.
    r.egal('et le bouton reste à sa place, teinté : elle est ouverte',
        { vue: rappelee.rouvrir.vue, presse: rappelee.rouvrir.presse, g: rappelee.rouvrir.g },
        { vue: true, presse: 'true', g: rangee.rouvrir.g });
    r.egal('et la page se recadre à côté d\'elle, exactement comme avant',
        [rappelee.reserve, rappelee.zoom], [projo.reserve, projo.zoom]);

    // On rentre les bandes pour la suite : c'est l'état ordinaire d'une
    // projection, et la mesure des bords n'a pas à dépendre d'elles.
    await page.evaluate(() => rentrerLesBandes(true));
    await page.waitForTimeout(400);

    // =====================================================================
    // À DROITE, POUR QUI ÉCRIT DE LA MAIN GAUCHE
    // =====================================================================
    await page.evaluate(() => window.basculerLaColonneADroite && window.basculerLaColonneADroite());
    await page.waitForTimeout(700);
    const droite = await page.evaluate(VU);
    r.egal('elle passe à droite sans quitter la projection',
        [droite.aDroite, droite.projection > 0], [true, true]);
    r.egal('la réserve passe à droite avec elle, de la même largeur',
        droite.reserve, { gauche: 0, droite: projo.reserve.gauche });
    r.verifie('et la page s\'arrête avant elle', droite.page.d <= droite.colonne.g,
        'page jusqu\'à ' + droite.page.d + ', colonne à ' + droite.colonne.g);
    r.egal('en partant du bord gauche, qu\'elle a rendu', droite.page.g, 0);
    r.egal('la page a la même taille des deux côtés', droite.zoom, projo.zoom);
    await page.evaluate(() => window.basculerLaColonneADroite && window.basculerLaColonneADroite());
    await page.waitForTimeout(600);
    r.egal('et elle revient à gauche de la même façon',
        (await page.evaluate(VU)).reserve, projo.reserve);

    // =====================================================================
    // DÉTACHÉE : ELLE FLOTTE, ET NE RÉSERVE RIEN
    // =====================================================================
    //
    // On la tient par sa tête et on la lâche au milieu. C'est une DISTANCE
    // qui la détache, jamais une durée.
    await tirerLaColonne(page, 600, 200);
    const detachee = await page.evaluate(VU);
    r.egal('lâchée au milieu, elle est détachée', detachee.detachee, true);
    r.verifie('elle est bien là où on l\'a posée',
        detachee.colonne.g > 400 && detachee.colonne.d < 800, JSON.stringify(detachee.colonne));
    r.egal('une colonne qui flotte ne réserve rien', detachee.reserve, { gauche: 0, droite: 0 });
    r.egal('et la page reprend tout l\'écran', [detachee.page.g, detachee.page.d],
        [0, detachee.ecran.L]);
    // ELLE NE REPART PAS AU BORD AU PREMIER FRÉMISSEMENT. Le rangement de la
    // colonne se recalcule à chaque redimensionnement — un vidéoprojecteur
    // qu'on branche en est un — et il la recollait à gauche.
    await page.evaluate(() => window.dispatchEvent(new Event('resize')));
    await page.waitForTimeout(400);
    const apresResize = await page.evaluate(VU);
    r.egal('un redimensionnement ne la recolle pas au bord',
        [apresResize.detachee, apresResize.colonne.g], [true, detachee.colonne.g]);

    // ET LE BORD LA REPREND. Soixante pixels d'aimant : on la pousse vers un
    // côté, elle s'y range et la page lui refait sa place.
    await tirerLaColonne(page, 1255, 200);
    const reprise = await page.evaluate(VU);
    r.egal('poussée au bord droit, elle s\'y range', [reprise.detachee, reprise.aDroite],
        [false, true]);
    r.egal('et la page lui refait sa place à droite', reprise.reserve, droite.reserve);
    await tirerLaColonne(page, 30, 200);
    const retour = await page.evaluate(VU);
    r.egal('poussée au bord gauche, elle y revient', [retour.detachee, retour.aDroite],
        [false, false]);
    r.egal('et la page lui refait sa place à gauche', retour.reserve, projo.reserve);

    // =====================================================================
    // ET ON SORT PROPREMENT
    // =====================================================================
    await page.evaluate(() => basculerLePleinEcranDuDocument());
    await page.waitForTimeout(700);
    const sortie = await page.evaluate(VU);
    r.egal('la projection est quittée', sortie.projection, 0);
    r.egal('la colonne ne réserve plus rien', sortie.reserve, { gauche: 0, droite: 0 });
    r.egal('et il ne reste aucune trace de la projection sur la page', sortie.enProjection, false);
    r.egal('la colonne est toujours là, à sa place', [sortie.colonne.vue, sortie.colonneRangee],
        [true, false]);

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
