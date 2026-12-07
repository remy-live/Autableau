// LA LOUPE DES ÉPINGLES, « TOUT VOIR » ET SES CERCLES, LA BULLE DU ZOOM
//
//   « La première fois qu'on active la loupe, le bloc slide arrive de je ne
//     sais où. Quand on met l'icône Tout voir, il ne prend pas en compte le
//     rayon des cercles et ne montre pas tous les cercles. Ce serait bien, je
//     pense, de mettre une loupe au niveau des futurs favoris pour chercher
//     directement, et que ça s'affiche en liste au-dessus. »
//
// Ce chapitre garde :
//   1. que la bulle du zoom S'OUVRE SUR PLACE dès la première fois : à aucune
//      image de son apparition elle n'est ailleurs qu'au-dessus du « 100 % » ;
//   2. que « Tout voir » montre les cercles ENTIERS, et ni sous la colonne
//      d'outils ni sous les bandes — mais reprend la place de la colonne
//      quand elle est réduite ;
//   3. que la loupe des épingles trouve un outil par son nom (colonne
//      comprise, accents oubliés), en liste au-dessus de la bande, au
//      clavier comme au doigt ; qu'on y épingle ; qu'elle se referme comme
//      les autres bulles ; et qu'elle ne quitte jamais la bande, même quand
//      la place manque.
const { creerRapport, ouvrirApp, APP_URL } = require('./harness.cjs');

async function nouvelle(page) {
    await page.goto(APP_URL + '?disposition=nouvelle');
    await page.waitForFunction(() => !!document.getElementById('bande-bas'), { timeout: 20000 });
    await page.waitForTimeout(1300);
}

const milieu = (page, sel) => page.evaluate((s) => {
    const r = document.querySelector(s).getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}, sel);

// Des cercles posés comme le professeur les pose : un centre, un point du bord.
const CERCLES = (liste) => {
    liste.forEach(([x, y, r]) => {
        const c = nextId++, e = nextId++;
        points.push({ id: c, x, y, z: globalZ++ });
        points.push({ id: e, x: x + r, y, z: globalZ++ });
        circles.push({ id: nextId++, center_id: c, edge_id: e, color: '#000', width: 3, z: globalZ++ });
    });
    draw();
};

// Où sont les cercles à l'écran, et où sont les meubles.
const OU = () => {
    const boite = (s) => {
        const e = document.querySelector(s);
        if (!e || !e.getClientRects().length) return null;
        const r = e.getBoundingClientRect();
        return { g: r.left, d: r.right, h: r.top, b: r.bottom };
    };
    const col = document.getElementById('system-toolbar-main');
    return {
        ronds: circles.map(c => {
            const g = geometrieDuCercle(c);
            return { g: (g.cx - g.rx) * zoom + panX, d: (g.cx + g.rx) * zoom + panX,
                h: (g.cy - g.ry) * zoom + panY, b: (g.cy + g.ry) * zoom + panY };
        }),
        haut: boite('#bande-haut'), bas: boite('#bande-bas'),
        colonne: col.classList.contains('minimized') ? null : boite('#system-toolbar-main'),
        L: window.innerWidth
    };
};

const RECHERCHE = () => {
    const r = document.getElementById('bb-recherche');
    const bande = document.getElementById('bande-bas').getBoundingClientRect();
    if (!r) return { ouverte: false };
    const b = r.getBoundingClientRect();
    return {
        ouverte: !r.hidden && r.getClientRects().length > 0,
        bas: Math.round(b.bottom), hautDeLaBande: Math.round(bande.top),
        champ: document.activeElement === r.querySelector('.bb-r-champ'),
        noms: [...r.querySelectorAll('.bb-r-trouve .bb-r-nom')].map(e => e.textContent),
        choisi: (r.querySelector('.bb-r-trouve.choisi .bb-r-nom') || {}).textContent || null,
        mot: (r.querySelector('.bb-r-mot') || {}).textContent || null
    };
};

module.exports = async function (browser) {
    const r = creerRapport('La loupe des épingles, Tout voir, la bulle du zoom');
    const { context, page, erreurs } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
    await nouvelle(page);

    // =====================================================================
    // 1. LA BULLE DU ZOOM S'OUVRE SUR PLACE, DÈS LA PREMIÈRE FOIS
    // =====================================================================
    const zoomBtn = await milieu(page, '#bande-bas [data-instrument="btn-zoom-toggle"]');
    await page.evaluate(() => {
        window.__images = [];
        const bulle = document.getElementById('popup-zoom');
        const t0 = performance.now();
        const pas = () => {
            const o = parseFloat(getComputedStyle(bulle).opacity);
            if (o > 0.02) {
                const b = bulle.getBoundingClientRect();
                window.__images.push({ centre: b.left + b.width / 2, bas: b.bottom });
            }
            if (performance.now() - t0 < 600) requestAnimationFrame(pas);
        };
        requestAnimationFrame(pas);
    });
    await page.mouse.click(zoomBtn.x, zoomBtn.y);
    await page.waitForTimeout(750);
    const images = await page.evaluate(() => window.__images);
    const hautBande = await page.evaluate(() => document.getElementById('bande-bas').getBoundingClientRect().top);
    r.verifie('la bulle du zoom paraît bien', images.length > 3, String(images.length));
    const ecartMax = Math.max(...images.map(i => Math.abs(i.centre - zoomBtn.x)));
    r.verifie('à aucune image de son apparition elle n’est ailleurs qu’à l’aplomb du « 100 % »',
        ecartMax <= 2, 'écart ' + ecartMax.toFixed(1));
    const plusBas = Math.max(...images.map(i => i.bas)), plusHaut = Math.min(...images.map(i => i.bas));
    r.verifie('elle monte de quelques pixels, pas d’un bout de l’écran à l’autre',
        plusBas - plusHaut <= 14 && plusBas <= hautBande + 12,
        JSON.stringify({ plusHaut, plusBas, hautBande }));
    await page.mouse.click(700, 300);
    await page.waitForTimeout(300);

    // =====================================================================
    // 2. « TOUT VOIR » MONTRE LES CERCLES ENTIERS
    // =====================================================================
    const toutVoir = await milieu(page, '#bande-bas [data-instrument="btn-voir-tout"]');
    const dedans = (v) => v.ronds.every(c =>
        c.g >= (v.colonne ? v.colonne.d : 0) - 1 && c.d <= v.L + 1
        && c.h >= v.haut.b - 1 && c.b <= v.bas.h + 1);
    await page.evaluate(CERCLES, [[0, 0, 300], [1500, 200, 400], [600, 900, 250]]);
    await page.mouse.click(toutVoir.x, toutVoir.y);
    await page.waitForTimeout(500);
    const trois = await page.evaluate(OU);
    r.verifie('trois cercles éparpillés : tous entiers, entre les bandes et hors de la colonne',
        dedans(trois), JSON.stringify(trois));
    // Le rayon compte, pas seulement le centre et le point du bord : le
    // cercle de gauche déborde de son centre de trois cents à gauche ET en
    // haut, là où l'ancienne mesure ne voyait rien.
    const haut = trois.ronds[0].h;
    r.verifie('le haut du premier cercle est à l’écran, pas seulement son centre',
        haut >= trois.haut.b - 1, String(haut));

    // Un tableau très large : sans la colonne réservée, le premier cercle
    // finissait dessous.
    await page.evaluate(() => { circles = []; points = []; });
    await page.evaluate(CERCLES, [[0, 0, 300], [4000, 0, 300]]);
    await page.mouse.click(toutVoir.x, toutVoir.y);
    await page.waitForTimeout(500);
    const large = await page.evaluate(OU);
    r.verifie('un tableau très large : rien ne passe sous la colonne d’outils',
        dedans(large) && !!large.colonne, JSON.stringify(large));

    // Colonne réduite, sa place revient au dessin.
    await page.evaluate(() => document.querySelector('#system-toolbar-main .c-action.min').click());
    await page.waitForTimeout(400);
    await page.mouse.click(toutVoir.x, toutVoir.y);
    await page.waitForTimeout(500);
    const sansColonne = await page.evaluate(OU);
    r.verifie('colonne réduite, le dessin reprend sa place à gauche',
        sansColonne.colonne === null && sansColonne.ronds[0].g < large.ronds[0].g - 40 && dedans(sansColonne),
        JSON.stringify({ avant: large.ronds[0].g, apres: sansColonne.ronds[0].g }));
    await page.click('#bb-colonne');
    await page.waitForTimeout(400);

    await page.evaluate(() => { circles = []; points = []; draw(); });

    // =====================================================================
    // 3. LA LOUPE DES ÉPINGLES
    // =====================================================================
    const place = await page.evaluate(() => {
        const l = document.getElementById('bb-chercher');
        const z = document.querySelector('#bande-bas .bb-epingles');
        return {
            la: !!l && l.getClientRects().length > 0,
            enTete: !!l && !!z && z.firstElementChild === l,
            nom: l && l.getAttribute('aria-label')
        };
    });
    r.egal('une loupe en tête de la zone des épingles', place,
        { la: true, enTete: true, nom: 'Chercher un outil' });

    const loupe = await milieu(page, '#bb-chercher');
    await page.mouse.click(loupe.x, loupe.y);
    await page.waitForTimeout(250);
    const ouverte = await page.evaluate(RECHERCHE);
    r.egal('un appui l’ouvre, au-dessus de la bande, le champ prêt à écrire',
        { ouverte: ouverte.ouverte, dessus: ouverte.bas <= ouverte.hautDeLaBande, champ: ouverte.champ },
        { ouverte: true, dessus: true, champ: true });
    // Le champ est seul dans sa bulle : pas de second cadre violet dedans.
    r.egal('le champ n’a pas d’anneau dans la bulle',
        await page.evaluate(() => getComputedStyle(document.querySelector('#bb-recherche .bb-r-champ')).outlineStyle),
        'none');
    r.verifie('vide et sans épingle, elle dit quoi taper', /nom d.un outil/.test(ouverte.mot || ''), String(ouverte.mot));

    // Le cercle est un outil de la colonne : le catalogue ne le montre pas,
    // la loupe doit le trouver.
    await page.keyboard.type('cer');
    await page.waitForTimeout(200);
    const cer = await page.evaluate(RECHERCHE);
    r.verifie('« cer » trouve le cercle, outil de la colonne', cer.noms.includes('Cercle'), JSON.stringify(cer.noms));
    r.egal('il est contre le champ, en bas de la liste, et c’est lui qu’Entrée prendra',
        { dernier: cer.noms[cer.noms.length - 1], choisi: cer.choisi }, { dernier: 'Cercle', choisi: 'Cercle' });
    r.egal('le cercle n’a pas d’étoile : la colonne est déjà sa place',
        await page.evaluate(() => !!document.querySelector('#bb-recherche .bb-r-trouve:last-child .bb-r-etoile')), false);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    r.egal('Entrée prend l’outil, et la loupe se referme',
        await page.evaluate(() => ({ mode, ouverte: !document.getElementById('bb-recherche').hidden })),
        { mode: 'circle', ouverte: false });

    // Les accents ne comptent pas : on tape vite, au tableau.
    await page.mouse.click(loupe.x, loupe.y);
    await page.waitForTimeout(200);
    await page.keyboard.type('regle');
    await page.waitForTimeout(200);
    const regle = await page.evaluate(RECHERCHE);
    r.verifie('« regle » sans accent trouve la règle', regle.noms.some(n => /^Règle/.test(n)), JSON.stringify(regle.noms));
    // Les flèches choisissent : celle du haut s'éloigne du champ.
    if (regle.noms.length > 1) {
        await page.keyboard.press('ArrowUp');
        const monte = await page.evaluate(RECHERCHE);
        r.egal('la flèche du haut choisit la réponse au-dessus',
            monte.choisi, regle.noms[regle.noms.length - 2]);
    }
    await page.keyboard.press('Control+A');
    await page.keyboard.type('zzqx');
    await page.waitForTimeout(150);
    r.egal('rien trouvé, elle le dit', (await page.evaluate(RECHERCHE)).mot, 'Aucun outil ne porte ce nom.');

    // Échap la ferme — elle seule : les bandes restent.
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
    r.egal('Échap la referme, et les bandes restent là',
        await page.evaluate(() => ({
            ouverte: !document.getElementById('bb-recherche').hidden,
            rentrees: window.lesBandesSontRentrees()
        })), { ouverte: false, rentrees: false });

    // ON ÉPINGLE CE QU'ON TROUVE. Un outil du catalogue, avec son étoile.
    await page.mouse.click(loupe.x, loupe.y);
    await page.waitForTimeout(200);
    await page.keyboard.type('chrono');
    await page.waitForTimeout(200);
    const avantEpingle = await page.evaluate(() => ({
        favoris: getFavoriteToolIds().length,
        etoile: !!document.querySelector('#bb-recherche .bb-r-trouve:last-child .bb-r-etoile')
    }));
    r.egal('un outil du catalogue a son étoile', avantEpingle.etoile, true);
    await page.click('#bb-recherche .bb-r-trouve:last-child .bb-r-etoile');
    await page.waitForTimeout(400);
    const epingle = await page.evaluate(() => ({
        favoris: getFavoriteToolIds().length,
        dansLaBande: document.querySelectorAll('#bande-bas .bb-epingles .bb-outil').length,
        posee: !!document.querySelector('#bb-recherche .bb-r-trouve:last-child .bb-r-etoile.posee'),
        ouverte: !document.getElementById('bb-recherche').hidden,
        loupe: !!document.getElementById('bb-chercher')
    }));
    r.egal('l’étoile l’épingle dans la bande, et la loupe reste ouverte',
        epingle, { favoris: avantEpingle.favoris + 1, dansLaBande: 1, posee: true, ouverte: true, loupe: true });

    // ET LE CATALOGUE LE SAIT AUSSI. Le chronomètre vient de l'ancien
    // tiroir : il ne porte pas la classe « is-fav », et le catalogue gardait
    // son étoile éteinte — on l'avait épinglé, et rien ne le disait.
    const auCatalogue = await page.evaluate(async () => {
        window.ouvrirLeCatalogue();
        await new Promise(k => setTimeout(k, 300));
        const carte = [...document.querySelectorAll('#catalogue .cat-carte')]
            .find(c => /chrono/i.test(c.dataset.pourOutil || ''));
        const etoile = carte && carte.closest('.cat-case').querySelector('.cat-etoile');
        const res = { carte: !!carte, posee: !!etoile && etoile.classList.contains('posee') };
        window.fermerLeCatalogue();
        await new Promise(k => setTimeout(k, 200));
        return res;
    });
    r.egal('au catalogue aussi, son étoile est allumée', auCatalogue, { carte: true, posee: true });
    if (await page.evaluate(() => document.getElementById('bb-recherche').hidden)) {
        const loupeR = await milieu(page, '#bb-chercher');
        await page.mouse.click(loupeR.x, loupeR.y);
        await page.waitForTimeout(200);
    }
    r.egal('(elle est ouverte avant le clic sur le tableau)',
        await page.evaluate(() => !document.getElementById('bb-recherche').hidden), true);

    // Un clic sur le tableau la referme, comme les autres bulles.
    await page.mouse.click(700, 300);
    await page.waitForTimeout(250);
    r.egal('un clic sur le tableau la referme',
        await page.evaluate(() => !document.getElementById('bb-recherche').hidden), false);
    // Et la bande qui se rentre l'emporte.
    const loupe2 = await milieu(page, '#bb-chercher');
    await page.mouse.click(loupe2.x, loupe2.y);
    await page.waitForTimeout(200);
    await page.evaluate(() => window.rentrerLesBandes(true));
    await page.waitForTimeout(300);
    r.egal('la bande rentrée l’emporte',
        await page.evaluate(() => !document.getElementById('bb-recherche').hidden), false);
    await page.evaluate(() => window.rentrerLesBandes(false));
    await page.waitForTimeout(300);

    // Un appui sur la liste prend l'outil, comme Entrée.
    const loupe3 = await milieu(page, '#bb-chercher');
    await page.mouse.click(loupe3.x, loupe3.y);
    await page.waitForTimeout(200);
    await page.keyboard.type('gomme');
    await page.waitForTimeout(200);
    await page.click('#bb-recherche .bb-r-trouve:last-child .bb-r-outil');
    await page.waitForTimeout(300);
    r.egal('un appui sur la liste prend l’outil', await page.evaluate(() => mode), 'eraser');
    await page.evaluate(() => setMode('pointer'));

    // LA PLACE MANQUE : la loupe reste, ce sont les épingles qui partent.
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.evaluate(async () => {
        const ids = [...document.querySelectorAll('#plugins-grid .btn')].slice(0, 9)
            .map(b => b.dataset.pluginKey || b.dataset.pluginId).filter(Boolean);
        saveFavoriteToolIds(ids);
        if (typeof syncDrawerFavoriteStars === 'function') syncDrawerFavoriteStars();
        window.rafraichirLeBandeauDuBas();
        window.ajusterLesEpingles(true);
        await new Promise(k => setTimeout(k, 300));
    });
    const serre = await page.evaluate(() => {
        const l = document.getElementById('bb-chercher');
        const z = document.querySelector('#bande-bas .bb-epingles');
        const lr = l && l.getBoundingClientRect(), zr = z.getBoundingClientRect();
        return {
            loupe: !!l && l.getClientRects().length > 0 && lr.left >= zr.left - 1 && lr.right <= zr.right + 1,
            deborde: z.scrollWidth > z.clientWidth + 1
        };
    });
    r.egal('1024 px, neuf épingles : la loupe tient, la zone ne déborde pas', serre, { loupe: true, deborde: false });

    // CE QUI N'A PAS TENU EST COMPTÉ SUR LA LOUPE, ET LA LOUPE LE MONTRE.
    const compte = await page.evaluate(() => {
        const montres = document.querySelectorAll('#bande-bas .bb-epingles .bb-outil').length;
        const p = document.querySelector('#bb-chercher .bb-reste');
        return {
            montres,
            pastille: p ? p.textContent.trim() : null,
            dansLaLoupe: !!p && !!p.closest('#bb-chercher'),
            aPart: document.querySelectorAll('#bande-bas .bb-epingles > .bb-reste').length
        };
    });
    r.verifie('1024 px avec neuf épingles : au moins une tient à côté de la loupe', compte.montres >= 1, String(compte.montres));
    r.egal('les autres sont comptées SUR la loupe, pas dans une pastille à part',
        { pastille: compte.pastille, dansLaLoupe: compte.dansLaLoupe, aPart: compte.aPart },
        { pastille: '+' + (9 - compte.montres), dansLaLoupe: true, aPart: 0 });
    const loupe4 = await milieu(page, '#bb-chercher');
    await page.mouse.click(loupe4.x, loupe4.y);
    await page.waitForTimeout(250);
    const toutes = await page.evaluate(RECHERCHE);
    r.egal('ouverte sans rien taper, elle liste les neuf épingles', toutes.noms.length, 9);
    // UNE BULLE, PAS UNE FENÊTRE. L'application coiffe d'une barre de titre
    // tout ce qui a la TAILLE d'une fenêtre, dès que quelque chose entre dans
    // la page ou en sort. Vide, la loupe est trop petite pour qu'on la
    // confonde ; avec ses épingles listées, elle ne l'est plus, et elle avait
    // reçu plein écran, croix et poignée d'angle au départ du message « Tout
    // est à l'écran ».
    await page.evaluate(() => { const d = document.createElement('div'); document.body.appendChild(d); d.remove(); });
    await page.waitForTimeout(600);
    r.egal('grande et ouverte, elle ne reçoit ni barre de titre ni poignée',
        await page.evaluate(() => {
            const b = document.getElementById('bb-recherche');
            return { tete: !!b.querySelector('.fen-tete'), equipee: !!b.dataset.equipee,
                poignee: getComputedStyle(b).resize };
        }), { tete: false, equipee: false, poignee: 'none' });
    await page.keyboard.press('Escape');

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
