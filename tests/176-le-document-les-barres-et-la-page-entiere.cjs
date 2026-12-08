// Chapitre 176 — LE DOCUMENT AU MENU, LES BARRES À CÔTÉ DE LA COLONNE,
// TOUS LES OUTILS DEPUIS LA LOUPE, ET LA PAGE QUI PREND TOUT L'ÉCRAN
//
//   « Mets le document de la barre d'outils du bas dans le menu Séance,
//     Importer. Les barres, tu les mets à droite de rouvrir la barre
//     d'outils. Quand tu mets rechercher un outil, tu peux aussi cliquer
//     pour avoir tous les outils (même si ça fait doublon, je sais).
//     Quand un PDF s'ouvre et qu'on le met en plein écran, il prend TOUT
//     l'écran comme le fait Acrobat, la barre d'outils se range (mais on
//     pourra la rappeler de toute façon en cliquant), et je veux quand même
//     qu'à côté du cache blanc de la barre PDF tu mettes l'outil Texte et
//     le crayon. »
//
// Ce chapitre garde :
//   1. que la bande du bas ne porte plus de bouton « Document », et que
//      Séance › Importer l'ouvre sous son nom, en tête ;
//   2. que « Barres » est toujours là, juste à droite du bouton de la
//      colonne, grisé sans barre rangée, et qu'« annuler » ne bouge pas
//      quand il s'allume ;
//   3. que la loupe porte « Tous les outils », qui ouvre le catalogue avec
//      ce qu'on avait tapé ;
//   4. qu'à 1024 × 768 une projection donne à la page toute la largeur et
//      tout ce que la bande du bas laisse en hauteur — la bande reste, la
//      barre du document y est amarrée : « le 2 », choisi sur captures contre
//      une barre qui flottait seule —, que le crayon et le texte sont à côté
//      du cache blanc, et qu'un appui sur « Outils » rend la colonne
//      par-dessus la page sans la faire bouger ;
//   5. qu'en projection la barre du document ne se met jamais debout au bord
//      droit, même réglée « debout » et bandes rentrées — « en gros, la barre
//      de droite disparaît » —, et que le réglage vaut toujours hors
//      projection.
// Les détails de la projection (à droite, détachée, sortie) sont au 148.
const { creerRapport, ouvrirApp, APP_URL, pdfA4 } = require('./harness.cjs');

module.exports = async function (browser) {
    const r = creerRapport('Le document, les barres et la page entière');
    const { context, page, erreurs } = await ouvrirApp(browser, { viewport: { width: 1024, height: 768 } });
    await page.goto(APP_URL + '?disposition=nouvelle');
    await page.waitForFunction(() => !!document.getElementById('bande-bas')
        && document.querySelectorAll('#plugins-grid .btn').length > 20, { timeout: 20000 });
    await page.waitForTimeout(1500);
    await page.evaluate(() => { const m = document.getElementById('donate-modal'); if (m) m.style.display = 'none'; });

    // =====================================================================
    // 1. LE DOCUMENT : HORS DE LA BANDE, DANS SÉANCE › IMPORTER
    // =====================================================================
    const doc = await page.evaluate(async () => {
        const bande = document.getElementById('bande-bas');
        const dansLaBande = [...bande.querySelectorAll('button')]
            .filter(b => b.getClientRects().length)
            .map(b => (b.textContent || '').trim()).filter(t => /^Document$/.test(t));
        window.ouvrirLaSeance();
        await new Promise(k => setTimeout(k, 250));
        const entrees = [...document.querySelectorAll('#panneau-seance button')]
            .filter(b => b.getClientRects().length);
        const i = entrees.findIndex(b => /^Un document/.test(b.textContent.trim()));
        const j = entrees.findIndex(b => /^Ouvrir un fichier/.test(b.textContent.trim()));
        let vu = 0;
        const src = document.getElementById('btn-import-pdf');
        const compter = (e) => { vu++; e.stopImmediatePropagation(); e.preventDefault(); };
        src.addEventListener('click', compter, true);
        if (i >= 0) entrees[i].click();
        src.removeEventListener('click', compter, true);
        if (typeof window.fermerLaSeance === 'function') window.fermerLaSeance();
        return { dansLaBande: dansLaBande.length, trouve: i >= 0, avantOuvrir: i >= 0 && j >= 0 && i === j - 1, vu,
            ouvrirBande: !!document.getElementById('bb-doc-ouvrir') };
    });
    r.egal('la bande du bas ne porte plus de bouton « Document »',
        { boutons: doc.dansLaBande, id: doc.ouvrirBande }, { boutons: 0, id: false });
    r.egal('Séance › Importer l\'ouvre sous son nom, juste avant « Ouvrir un fichier… »',
        { trouve: doc.trouve, avant: doc.avantOuvrir }, { trouve: true, avant: true });
    r.egal('et cette entrée appelle l\'import de toujours', doc.vu, 1);

    // =====================================================================
    // 2. « BARRES », À DROITE DU BOUTON DE LA COLONNE
    // =====================================================================
    await page.evaluate(() => {
        const t = getStoredFloatingToolbars().filter(b => !/^tb-/.test(b.id));
        t.push({ id: 'tb-maths', name: 'Maths', x: 400, y: 120, items: ['segment', 'circle'], iconIndex: 3, borderPalette: 1 });
        saveStoredFloatingToolbars(t); renderFloatingToolbars();
    });
    await page.waitForTimeout(600);
    const BARRES = () => page.evaluate(() => {
        const g = (el) => el && el.getClientRects().length ? Math.round(el.getBoundingClientRect().left) : null;
        const b = document.getElementById('bb-barres');
        const n = b && b.querySelector('.bb-barres-nombre');
        return {
            colonne: g(document.getElementById('bb-colonne')),
            barres: g(b),
            annuler: g(document.querySelector('#bande-bas .bb-defaire-btn')),
            grise: b ? b.disabled : null,
            nombre: n && n.getClientRects().length ? n.textContent : '',
            mot: b ? b.textContent.replace(n ? n.textContent : '', '').trim() : null,
            dit: b ? b.getAttribute('aria-label') : null
        };
    });
    const zero = await BARRES();
    r.verifie('« Barres » est là sans barre rangée, juste à droite de la colonne, avant « annuler »',
        zero.barres !== null && zero.colonne < zero.barres && zero.barres < zero.annuler, JSON.stringify(zero));
    r.egal('grisé, sans nombre, et il le dit', { grise: zero.grise, nombre: zero.nombre, dit: zero.dit },
        { grise: true, nombre: '', dit: 'Aucune barre rangée' });
    r.egal('en carré : l\'icône, sans le mot', zero.mot, '');
    await page.evaluate(() => minimizeFloatingToolbar(document.getElementById('tb-maths')));
    await page.waitForTimeout(400);
    const une = await BARRES();
    r.egal('une barre rangée l\'allume et le compte', { grise: une.grise, nombre: une.nombre }, { grise: false, nombre: '1' });
    r.egal('et RIEN NE BOUGE : ni lui, ni « annuler »',
        { barres: une.barres, annuler: une.annuler }, { barres: zero.barres, annuler: zero.annuler });
    await page.click('#bb-barres');
    await page.waitForTimeout(300);
    r.egal('un appui ouvre la liste des barres rangées', await page.evaluate(() =>
        [...document.querySelectorAll('#bb-liste-barres:not([hidden]) .bb-lb-nom')].map(e => e.textContent)), ['Maths']);
    await page.keyboard.press('Escape');
    await page.evaluate(() => restoreFloatingToolbar('tb-maths'));
    await page.waitForTimeout(300);
    r.egal('la barre rouverte, il se grise de nouveau', (await BARRES()).grise, true);

    // =====================================================================
    // 3. LA LOUPE MÈNE À « TOUS LES OUTILS », AVEC CE QU'ON A TAPÉ
    // =====================================================================
    await page.click('#bb-chercher');
    await page.waitForTimeout(250);
    await page.keyboard.type('règle');
    await page.waitForTimeout(200);
    const tous = await page.evaluate(() => {
        const b = document.querySelector('#bb-recherche .bb-r-tous');
        return b ? { vu: b.getClientRects().length > 0, mot: b.textContent.trim() } : null;
    });
    r.egal('la bulle de recherche porte « Tous les outils »', tous, { vu: true, mot: 'Tous les outils' });
    await page.click('#bb-recherche .bb-r-tous');
    await page.waitForTimeout(400);
    const cat = await page.evaluate(() => {
        const c = document.getElementById('catalogue');
        const champ = c && c.querySelector('.cat-champ');
        return {
            ouvert: !!c && getComputedStyle(c).display !== 'none',
            champ: champ ? champ.value : null,
            titre: c ? c.querySelector('.cat-titre').textContent : null,
            cartes: c ? c.querySelectorAll('.cat-carte').length : 0,
            bulle: !document.getElementById('bb-recherche').hidden
        };
    });
    r.egal('un appui ouvre le catalogue, avec ce qu\'on avait tapé, et referme la bulle',
        { ouvert: cat.ouvert, champ: cat.champ, titre: cat.titre, bulle: cat.bulle },
        { ouvert: true, champ: 'règle', titre: 'Résultats', bulle: false });
    r.verifie('et la recherche y trouve des outils', cat.cartes > 0, String(cat.cartes));
    await page.evaluate(() => fermerLeCatalogue());
    // Sans rien taper : le catalogue entier.
    await page.click('#bb-chercher');
    await page.waitForTimeout(250);
    await page.click('#bb-recherche .bb-r-tous');
    await page.waitForTimeout(400);
    r.egal('sans rien taper, c\'est le catalogue entier', await page.evaluate(() => ({
        champ: document.querySelector('#catalogue .cat-champ').value,
        titre: document.querySelector('#catalogue .cat-titre').textContent })), { champ: '', titre: 'Tous les outils' });
    await page.evaluate(() => fermerLeCatalogue());

    // =====================================================================
    // 4. LA PAGE PREND TOUT L'ÉCRAN, À 1024 × 768
    // =====================================================================
    await page.evaluate(async ({ octets }) => {
        await poserPdfFeuilletable(new File([new Uint8Array(octets)], 'poly.pdf', { type: 'application/pdf' }));
        await new Promise(k => setTimeout(k, 1400));
    }, { octets: Array.from(pdfA4(3)) });
    await page.waitForTimeout(400);
    await page.evaluate(() => presenterCeQuOnRegarde());
    await page.waitForTimeout(1200);
    const VU = () => page.evaluate(() => {
        const c = document.getElementById('system-toolbar-main');
        const visibles = [...document.querySelectorAll('#bar-document .doc-btn')]
            .filter(b => b.getBoundingClientRect().width > 2).map(b => b.id);
        const i = visibles.indexOf('doc-outil-cache');
        const d = images[images.length - 1];
        return {
            projection: etatDuPleinEcran() > 0,
            cadre: cadreUtile(),
            ecran: [innerWidth, innerHeight],
            rangee: c.classList.contains('minimized'),
            colonneVue: c.getBoundingClientRect().width > 2 && getComputedStyle(c).display !== 'none',
            voisins: i >= 2 ? visibles.slice(i - 2, i + 1) : visibles,
            outils: document.getElementById('doc-barres').classList.contains('actif'),
            page: d ? Math.round(d.w * zoom) : -1
        };
    });
    const projo = await VU();
    r.egal('en projection, la page a toute la largeur, et la hauteur que laisse la bande du bas',
        { projection: projo.projection, cadre: [projo.cadre.x, projo.cadre.L, projo.cadre.H] },
        { projection: true, cadre: [0, projo.ecran[0], projo.ecran[1] - 52] });
    r.egal('la colonne s\'est rangée', [projo.rangee, projo.colonneVue], [true, false]);
    r.egal('À CÔTÉ DU CACHE BLANC : LE CRAYON ET LE TEXTE', projo.voisins,
        ['doc-outil-crayon', 'doc-outil-texte', 'doc-outil-cache']);
    await page.click('#doc-barres');
    await page.waitForTimeout(600);
    const rappel = await VU();
    r.egal('un appui sur « Outils » rend la colonne, et s\'allume',
        { rangee: rappel.rangee, vue: rappel.colonneVue, outils: rappel.outils }, { rangee: false, vue: true, outils: true });
    r.egal('PAR-DESSUS LA PAGE : elle garde tout l\'écran et sa taille',
        { cadre: [rappel.cadre.x, rappel.cadre.L], page: rappel.page }, { cadre: [0, projo.ecran[0]], page: projo.page });
    r.egal('et le crayon et le texte restent à côté du cache blanc', rappel.voisins,
        ['doc-outil-crayon', 'doc-outil-texte', 'doc-outil-cache']);
    await page.evaluate(() => presenterCeQuOnRegarde());
    await page.waitForTimeout(600);

    // =====================================================================
    // 5. PAS DE BARRE DEBOUT AU BORD DROIT PENDANT LA PROJECTION
    // =====================================================================
    const DEBOUT = () => page.evaluate(() => {
        const b = document.getElementById('bar-document');
        const r = b.getBoundingClientRect();
        return { vue: b.classList.contains('visible') && r.width > 2,
            debout: b.classList.contains('vertical'), amarree: b.classList.contains('amarree'),
            auBordDroit: r.width > 2 && innerWidth - r.right < 40 && r.height > r.width };
    });
    await page.evaluate(() => {
        basculerLOrientationDeLaBarre(true);
        if (typeof setMode === 'function') setMode('pointer');
        selectedItems = [{ type: 'image', id: images[images.length - 1].id }];
        rentrerLesBandes(true);
        if (typeof majBarreDocument === 'function') majBarreDocument();
    });
    await page.waitForTimeout(500);
    const horsProjo = await DEBOUT();
    r.egal('hors projection, le réglage « debout » vaut toujours : au bord droit',
        { debout: horsProjo.debout, auBordDroit: horsProjo.auBordDroit }, { debout: true, auBordDroit: true });
    await page.evaluate(() => presenterCeQuOnRegarde());
    await page.waitForTimeout(1200);
    const enProjo = await DEBOUT();
    r.egal('EN PROJECTION, BANDES RENTRÉES : elle se couche, rien au bord droit',
        { vue: enProjo.vue, debout: enProjo.debout, auBordDroit: enProjo.auBordDroit },
        { vue: true, debout: false, auBordDroit: false });
    await page.evaluate(() => presenterCeQuOnRegarde());
    await page.waitForTimeout(800);
    const apres = await page.evaluate(() => document.body.classList.contains('bandes-rentrees'));
    r.egal('sortie : les bandes cachées avant le restent', apres, true);
    r.egal('et la barre reprend le réglage « debout »', (await DEBOUT()).debout, true);
    await page.evaluate(() => { basculerLOrientationDeLaBarre(false); rentrerLesBandes(false); });

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
