// LE VOLET DU DOCUMENT LAISSE LA COLONNE, ET MONTRE SES PAGES
//
//   « Pour le 1 oui » — la maquette du volet : le volet se posait par-dessus
//   la colonne, et ses réglages, écrits l'un sous l'autre, ne laissaient voir
//   qu'une vignette et demie sur un écran de 768.
//
// Ce chapitre garde :
//   1. que le volet ouvert ne cache plus la colonne : elle s'en écarte, sans
//      que sa place enregistrée change, et la retrouve à la fermeture ;
//   2. qu'en plein écran, où la page prend tout l'écran « comme Acrobat »,
//      ni le volet ni la colonne rappelée ne la recadrent : ils flottent
//      par-dessus, et la colonne rappelée s'écarte encore du volet ;
//   3. qu'une colonne rangée à droite ne bouge pas ;
//   4. qu'on peut prendre la colonne pendant que le volet est ouvert sans
//      qu'elle saute sous le doigt, ni qu'elle enregistre l'écart ;
//   5. que les réglages tiennent sur une ligne d'icônes, leur nom dans
//      l'infobulle et pour le lecteur d'écran — sauf sur un scan, sans pages,
//      où ils gardent leurs noms écrits ;
//   6. que les vignettes vont par deux, et les trouvailles d'une recherche
//      une par ligne.
const { creerRapport, ouvrirApp, APP_URL, petitPdf } = require('./harness.cjs');

module.exports = async function (browser) {
    const r = creerRapport('Le volet du document laisse la colonne');
    const { context, page, erreurs } = await ouvrirApp(browser, { viewport: { width: 1366, height: 768 } });
    await page.goto(APP_URL + '?disposition=nouvelle');
    await page.waitForFunction(() => !!document.getElementById('bande-bas')
        && typeof poserPdfFeuilletable === 'function', { timeout: 20000 });
    await page.waitForTimeout(2500);

    const PAGES = ['Un', 'Deux', 'Trois', 'Quatre', 'Cinq', 'Six', 'Sept', 'Huit'];
    const octets = Array.from(petitPdf(PAGES.map(p => 'Page ' + p)));
    await page.evaluate(async (octets) => {
        panX = 0; panY = 0; zoom = 1; images.length = 0;
        await poserPdfFeuilletable(new File([new Uint8Array(octets)], 'poly.pdf', { type: 'application/pdf' }));
        setMode('pointer'); selectObject({ type: 'image', id: images[0].id });
        majBarreDocument(); draw();
    }, octets);
    await page.waitForTimeout(800);

    const etat = () => page.evaluate(() => {
        const c = document.getElementById('system-toolbar-main');
        const v = document.getElementById('doc-volet');
        const rc = c.getBoundingClientRect();
        const rv = v.getBoundingClientRect();
        const voletVu = v.classList.contains('visible');
        // Ce qu'on touche au milieu de la colonne : la colonne, ou le volet ?
        const dessus = document.elementFromPoint(rc.left + rc.width / 2, rc.top + rc.height / 2);
        const barre = (getStoredFloatingToolbars() || []).find(t => t.id === 'system-toolbar-main');
        return {
            gauche: Math.round(rc.left), droite: Math.round(rc.right),
            bordDuVolet: voletVu ? Math.round(rv.right) : 0,
            touchee: !!dessus && c.contains(dessus),
            place: c.style.left,
            enregistree: barre ? barre.x : null
        };
    });
    const ouvrir = async (oui) => {
        await page.evaluate((oui) => ouvrirLeVolet(oui), oui);
        await page.waitForTimeout(500);
    };

    // =====================================================================
    // 1. LE VOLET NE CACHE PLUS LA COLONNE
    // =====================================================================
    const avant = await etat();
    r.verifie('au départ, la colonne est au bord gauche', avant.gauche < 60, JSON.stringify(avant));
    await ouvrir(true);
    const ouvert = await etat();
    r.verifie('volet ouvert, la colonne est à droite du volet',
        ouvert.bordDuVolet > 150 && ouvert.gauche >= ouvert.bordDuVolet, JSON.stringify(ouvert));
    r.verifie('et c’est bien elle qu’on touche, pas le volet', ouvert.touchee, JSON.stringify(ouvert));
    r.egal('sa place à elle ne change pas : rien de l’écart ne s’enregistre',
        { place: ouvert.place, enregistree: ouvert.enregistree },
        { place: avant.place, enregistree: avant.enregistree });
    await ouvrir(false);
    const ferme = await etat();
    r.egal('volet refermé, elle revient exactement où elle était', ferme.gauche, avant.gauche);

    // =====================================================================
    // 2. EN PLEIN ÉCRAN, LA PAGE NE BOUGE PAS — VOLET ET COLONNE FLOTTENT
    // =====================================================================
    //
    // AVANT, la colonne restait en projection et la page s'écartait d'elle,
    // puis du volet qui la poussait. « Il prend TOUT l'écran comme le fait
    // Acrobat » : la colonne se range, la page a l'écran entier, et ce qu'on
    // rappelle se pose par-dessus. Le principe du rail vaut toujours :
    // montrer un meuble ne recadre pas la page devant la classe.
    await page.evaluate(() => basculerLePleinEcranDuDocument());
    await page.waitForTimeout(900);
    const PAGE = () => {
        const d = images[0];
        return { cadre: cadreUtile().x, page: Math.round(d.x * zoom + panX), largeur: Math.round(d.w * zoom) };
    };
    const pageAvant = await page.evaluate(PAGE);
    r.egal('en plein écran, le cadre part du bord gauche', pageAvant.cadre, 0);
    await ouvrir(true);
    const pageVolet = await page.evaluate(PAGE);
    r.egal('le volet ouvert ne recadre pas la page', pageVolet, pageAvant);
    await page.evaluate(() => rendreLesOutilsMaintenant());
    await page.waitForTimeout(500);
    const rappelee = await etat();
    r.verifie('la colonne rappelée s’écarte encore du volet',
        rappelee.bordDuVolet > 150 && rappelee.gauche >= rappelee.bordDuVolet, JSON.stringify(rappelee));
    r.egal('et la page ne bouge toujours pas', await page.evaluate(PAGE), pageAvant);
    await ouvrir(false);
    r.egal('volet refermé, la page est toujours où elle était',
        await page.evaluate(PAGE), pageAvant);
    await page.evaluate(() => basculerLePleinEcranDuDocument());
    await page.waitForTimeout(700);

    // =====================================================================
    // 3. RANGÉE À DROITE, ELLE NE BOUGE PAS
    // =====================================================================
    await page.evaluate(() => window.basculerLaColonneADroite());
    await page.waitForTimeout(500);
    const aDroite = await etat();
    await ouvrir(true);
    const aDroiteOuvert = await etat();
    r.egal('rangée à droite, le volet ne la déplace pas', aDroiteOuvert.gauche, aDroite.gauche);
    await ouvrir(false);
    await page.evaluate(() => window.basculerLaColonneADroite());
    await page.waitForTimeout(500);

    // =====================================================================
    // 4. ON LA PREND EN MAIN, VOLET OUVERT
    // =====================================================================
    await ouvrir(true);
    const prise = await page.evaluate(() => {
        const c = document.getElementById('system-toolbar-main');
        const t = c.firstElementChild.getBoundingClientRect();
        return { x: t.left + t.width / 2, y: t.top + t.height / 2, gauche: Math.round(c.getBoundingClientRect().left) };
    });
    await page.mouse.move(prise.x, prise.y);
    await page.mouse.down();
    await page.mouse.move(prise.x + 30, prise.y + 40, { steps: 4 });
    const pendant = await page.evaluate(() => Math.round(document.getElementById('system-toolbar-main').getBoundingClientRect().left));
    r.verifie('prise en main, elle suit le doigt sans sauter', Math.abs(pendant - (prise.gauche + 30)) <= 3,
        JSON.stringify({ depart: prise.gauche, pendant }));
    await page.mouse.move(prise.x + 120, prise.y + 40, { steps: 4 });
    await page.mouse.up();
    await page.waitForTimeout(400);
    const lachee = await etat();
    r.verifie('lâchée plus loin que le volet, elle reste où on la voit',
        Math.abs(lachee.gauche - (prise.gauche + 120)) <= 3, JSON.stringify(lachee));
    r.egal('et c’est cette place, sans écart caché, qui s’enregistre',
        lachee.enregistree, parseInt(lachee.place, 10));
    await ouvrir(false);
    const apresLacher = await etat();
    r.egal('volet refermé, elle ne bouge plus : on l’avait posée là',
        apresLacher.gauche, lachee.gauche);
    // On la remet à son bord pour la suite.
    await page.evaluate(() => {
        const c = document.getElementById('system-toolbar-main');
        window.laColonneVientDEtreLachee && (c.style.left = '20px', window.laColonneVientDEtreLachee(c));
    });
    await page.waitForTimeout(300);

    // =====================================================================
    // 5. LES RÉGLAGES TIENNENT SUR UNE LIGNE
    // =====================================================================
    await ouvrir(true);
    const reglages = await page.evaluate(() => {
        const bloc = document.getElementById('dv-reglages');
        const boutons = [...bloc.querySelectorAll('button.dv-reglage')].filter(b => b.getClientRects().length);
        const hauts = new Set(boutons.slice(0, 5).map(b => Math.round(b.getBoundingClientRect().top)));
        return {
            hauteur: Math.round(bloc.getBoundingClientRect().height),
            uneLigne: hauts.size === 1,
            nomsCaches: boutons.every(b => b.querySelector('span').getBoundingClientRect().width <= 1),
            infobulles: boutons.every(b => b.dataset.tooltip && b.dataset.tooltip === b.querySelector('span').textContent.trim()
                && b.getAttribute('aria-label') === b.dataset.tooltip),
            noms: boutons.map(b => b.dataset.tooltip)
        };
    });
    r.verifie('les réglages de la page tiennent sur une ligne d’icônes', reglages.uneLigne, JSON.stringify(reglages));
    r.verifie('et le bloc n’avale plus le volet', reglages.hauteur < 110, String(reglages.hauteur));
    r.verifie('leurs noms ne s’écrivent plus à l’écran', reglages.nomsCaches);
    r.verifie('ils passent dans l’infobulle et restent lus', reglages.infobulles, JSON.stringify(reglages.noms));

    // Un réglage qui change de nom change d'infobulle.
    const renomme = await page.evaluate(() => {
        const o = images[0];
        o.cadrageDAvant = { cx: 0, cy: 0, cw: o.cw, ch: o.ch };
        majBarreDocument();
        const e = document.getElementById('dv-entiere');
        const nom = e.dataset.tooltip;
        delete o.cadrageDAvant;
        majBarreDocument();
        return nom;
    });
    r.egal('un réglage qui change de nom le dit aussi dans son infobulle', renomme, 'Revenir au cadrage d\'avant');

    // =====================================================================
    // 6. LES VIGNETTES VONT PAR DEUX
    // =====================================================================
    await page.waitForFunction(() => document.querySelectorAll('#dv-liste img[src]').length >= 6, null, { timeout: 15000 })
        .catch(() => {});
    const vignettes = await page.evaluate(() => {
        const items = [...document.querySelectorAll('#dv-liste .dv-item')];
        const b = items.map(i => i.getBoundingClientRect());
        const liste = document.getElementById('dv-liste').getBoundingClientRect();
        return {
            n: items.length,
            parDeux: b.length > 1 && Math.round(b[0].top) === Math.round(b[1].top) && b[1].left > b[0].right,
            entieres: b.filter(x => x.bottom <= liste.bottom + 1).length
        };
    });
    r.egal('les huit pages sont là', vignettes.n, 8);
    r.verifie('deux vignettes par rangée', vignettes.parDeux, JSON.stringify(vignettes));
    r.verifie('au moins six pages se voient entières sur un écran de 768', vignettes.entieres >= 6,
        JSON.stringify(vignettes));

    const recherche = await page.evaluate(async () => {
        await chercherDansLeDocument('Page');
        await new Promise(ok => setTimeout(ok, 600));
        const b = [...document.querySelectorAll('#dv-liste .dv-item')].map(i => Math.round(i.getBoundingClientRect().left));
        const extrait = !!document.querySelector('#dv-liste .dv-extrait');
        await chercherDansLeDocument('');
        return { colonnes: new Set(b).size, n: b.length, extrait };
    });
    r.egal('les trouvailles d’une recherche vont une par ligne, avec leur extrait',
        recherche, { colonnes: 1, n: 8, extrait: true });
    r.verifie('la recherche effacée, les vignettes reviennent par deux',
        await page.evaluate(() => !document.getElementById('dv-liste').classList.contains('avec-extraits')));
    await ouvrir(false);

    // =====================================================================
    // 7. UN SCAN, SANS PAGES, GARDE LES NOMS ÉCRITS
    // =====================================================================
    await page.evaluate(async () => {
        images.length = 0;
        const src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
            '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400"><rect width="300" height="400" fill="#eee"/></svg>');
        const im = new Image(); im.src = src; imageCache[src] = im;
        await new Promise(res => { im.onload = res; im.onerror = res; });
        images.push({ id: nextId++, x: 400, y: 100, w: 300, h: 400, cx: 0, cy: 0, cw: 300, ch: 400, src, z: globalZ++ });
        setMode('pointer'); selectObject({ type: 'image', id: images[0].id }); majBarreDocument(); draw();
    });
    await ouvrir(true);
    const scan = await page.evaluate(() => {
        const s = document.querySelector('#dv-rogner span');
        return { sansPages: document.getElementById('doc-volet').classList.contains('sans-pages'),
                 nomLisible: s.getBoundingClientRect().width > 30,
                 // le nom tient DANS son bouton, qui garde toute la largeur
                 dansSonBouton: s.getBoundingClientRect().right <= s.parentElement.getBoundingClientRect().right + 1
                     && s.parentElement.getBoundingClientRect().width > 120 };
    });
    r.egal('sur un scan, le volet n’a que ses réglages : leurs noms restent écrits, chacun dans son bouton',
        scan, { sansPages: true, nomLisible: true, dansSonBouton: true });
    r.verifie('et la colonne s’en écarte tout autant', (await etat()).touchee);
    await ouvrir(false);

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
