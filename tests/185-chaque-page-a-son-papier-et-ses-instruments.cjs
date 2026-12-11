// Chapitre 185 — CHAQUE PAGE A SON PAPIER ET SES INSTRUMENTS
//
//   « Attention quand on fait une page vierge, il ne faut pas qu'il y ait les
//     outils dessus et le papier utilisé doit être propre à la page du
//     tableau, et également quand on prend le compas, la barre de style est
//     cachée par la barre du bas. »
//
// Le papier (motif, teinte, axes, épaisseur) et les instruments posés valaient
// pour tout le tableau : une feuille ajoutée arrivait avec le seyès et le
// compas de la précédente. Ce chapitre garde :
//   1. qu'une page vierge arrive sans instrument, sur un papier blanc, et que
//      la page qu'on quitte retrouve les siens, à la même place ;
//   2. que le papier choisi sur une page ne déteint pas sur une autre — ni
//      motif, ni teinte, ni axes —, et que les boutons le disent ;
//   3. que tout cela traverse l'enregistrement, et qu'un tableau d'avant
//      (un seul papier) se rouvre comme avant ;
//   4. qu'exporter toutes les pages sans le fond n'éteint pas les axes des
//      pages pour de bon ;
//   5. que la barre de style du compas, posée à la main trop bas, ne passe
//      plus sous la bande du bas.
const { creerRapport, ouvrirApp, APP_URL } = require('./harness.cjs');

const ETAT = () => ({
    page: currentPageIndex,
    fond: backgrounds[currentBgIndex],
    teinte: bgColors.default,
    axes: showAxes,
    instruments: Object.keys(activeWidgets).filter(k => activeWidgets[k]
        && ['ruler', 'setsquare', 'protractor', 'compass'].includes(k)).sort(),
    boutons: [...document.querySelectorAll('.btn[data-widget].widget-active')]
        .map(b => b.dataset.widget).filter((v, i, t) => t.indexOf(v) === i).sort(),
    boutonAxes: document.getElementById('btn-axes').classList.contains('active')
});

module.exports = async function (browser) {
    const r = creerRapport('Chaque page a son papier et ses instruments');
    const { context, page, erreurs } = await ouvrirApp(browser, { viewport: { width: 1280, height: 720 } });
    await page.goto(APP_URL + '?disposition=nouvelle');
    await page.waitForFunction(() => window.PluginManager && Object.keys(PluginManager.plugins).length > 50,
        { timeout: 20000 });
    await page.waitForTimeout(1000);
    await page.evaluate(() => document.querySelectorAll('#premier-ecran, #demo-invite, .modal-backdrop')
        .forEach(e => e.remove()));
    // La même lecture sert aussi dans les relectures faites côté page.
    await page.evaluate('window.ETAT = ' + ETAT.toString());

    // Le papier se choisit dans SON panneau, comme le ferait l'enseignant.
    const choisirDansLePapier = (nom) => page.evaluate((nom) => {
        ouvrirLePapier(document.getElementById('btn-cycle'));
        const b = [...document.querySelectorAll('.panneau-appui button')]
            .find(x => (x.title || x.textContent).trim() === nom);
        if (!b) return false;
        b.click();
        document.querySelectorAll('.panneau-appui').forEach(p => p.remove());
        return true;
    }, nom);

    // =====================================================================
    // 1. UNE PAGE VIERGE N'A PAS LES INSTRUMENTS DE LA PRÉCÉDENTE
    // =====================================================================
    await page.evaluate(() => {
        document.querySelector('.btn[data-widget="compass"]').click();
        document.querySelector('.btn[data-widget="ruler"]').click();
    });
    await page.waitForTimeout(300);
    const posees = await page.evaluate(() => ({
        compas: { x: Math.round(widgets.compass.x), y: Math.round(widgets.compass.y) },
        regle: { x: Math.round(widgets.ruler.x), y: Math.round(widgets.ruler.y) }
    }));
    r.verifie('le compas et la règle sont posés sur la page 1',
        (await page.evaluate(ETAT)).instruments.join() === 'compass,ruler');
    // On les déplace, pour vérifier qu'ils reviennent à LEUR place.
    await page.evaluate(() => { widgets.compass.x += 37; widgets.ruler.y -= 23; });
    const deplaces = { compas: { x: posees.compas.x + 37, y: posees.compas.y },
                       regle: { x: posees.regle.x, y: posees.regle.y - 23 } };

    await page.click('#btn-ecran-page-plus').catch(() => page.evaluate(() => ajouterUnePageVierge()));
    await page.waitForTimeout(400);
    const vierge = await page.evaluate(() => ({
        ...(ETAT()),
        barreStyle: document.getElementById('bar-style').classList.contains('visible')
    }));
    r.egal('la page vierge arrive sans instrument, et leurs boutons sont éteints',
        [vierge.page, vierge.instruments, vierge.boutons], [1, [], []]);
    r.egal('sans compas posé, la barre de style du compas n\'y reste pas', vierge.barreStyle, false);

    await page.evaluate(() => loadPage(0));
    await page.waitForTimeout(200);
    const retour = await page.evaluate(() => ({
        instruments: Object.keys(activeWidgets).filter(k => activeWidgets[k]
            && ['ruler', 'setsquare', 'protractor', 'compass'].includes(k)).sort(),
        compas: { x: Math.round(widgets.compass.x), y: Math.round(widgets.compass.y) },
        regle: { x: Math.round(widgets.ruler.x), y: Math.round(widgets.ruler.y) }
    }));
    r.egal('revenu sur la page 1, le compas et la règle y sont, là où on les avait laissés',
        retour, { instruments: ['compass', 'ruler'], ...deplaces });

    // Un instrument pris sur la page 2 n'apparaît pas sur la page 1.
    await page.evaluate(() => {
        document.querySelector('.btn[data-widget="compass"]').click();      // rangé sur la 1
        loadPage(1);
        document.querySelector('.btn[data-widget="protractor"]').click();   // posé sur la 2
        loadPage(0);
    });
    r.egal('chaque page garde les siens : la 1 n\'a plus que la règle',
        (await page.evaluate(ETAT)).instruments, ['ruler']);
    await page.evaluate(() => loadPage(1));
    r.egal('… et la 2 le rapporteur', (await page.evaluate(ETAT)).instruments, ['protractor']);

    // =====================================================================
    // 2. LE PAPIER EST PROPRE À LA PAGE
    // =====================================================================
    await page.evaluate(() => loadPage(0));
    const seyes = await choisirDansLePapier('Seyès');
    const creme = await page.evaluate(() => {
        ouvrirLePapier(document.getElementById('btn-cycle'));
        const b = [...document.querySelectorAll('.panneau-appui .rp-teinte')].map(s => s.closest('button'))
            .find(x => x && !/blanc/i.test(x.title));
        const nom = b ? b.title : null;
        if (b) b.click();
        document.querySelectorAll('.panneau-appui').forEach(p => p.remove());
        return nom;
    });
    await page.evaluate(() => document.getElementById('btn-axes').click());
    const p1 = await page.evaluate(ETAT);
    r.verifie('la page 1 prend le seyès, une teinte et les axes par son panneau',
        seyes && !!creme && p1.fond === 'seyes' && p1.teinte !== '#ffffff' && p1.axes > 0 && p1.boutonAxes);

    await page.evaluate(() => loadPage(1));
    const p2 = await page.evaluate(ETAT);
    r.egal('la page 2 reste blanche, sans teinte ni axes, et le bouton des axes est éteint',
        [p2.fond, p2.teinte, p2.axes, p2.boutonAxes], ['blanc', '#ffffff', 0, false]);

    await choisirDansLePapier('Papier millimétré');
    await page.evaluate(() => loadPage(0));
    const p1bis = await page.evaluate(ETAT);
    r.egal('le millimétré de la page 2 ne déteint pas sur la page 1',
        [p1bis.fond, p1bis.teinte, p1bis.axes, p1bis.boutonAxes], ['seyes', p1.teinte, p1.axes, true]);

    // Une troisième page, ajoutée depuis la page 1 au seyès, est vierge.
    await page.evaluate(() => ajouterUnePageVierge());
    const p3 = await page.evaluate(ETAT);
    r.egal('une page ajoutée depuis le seyès part du papier blanc, sans instrument',
        [p3.page, p3.fond, p3.teinte, p3.axes, p3.instruments], [1, 'blanc', '#ffffff', 0, []]);

    // =====================================================================
    // 3. L'ENREGISTREMENT LES GARDE ; UN TABLEAU D'AVANT SE ROUVRE COMME AVANT
    // =====================================================================
    const relu = await page.evaluate(() => {
        const etat = JSON.parse(JSON.stringify(stateForStorage()));
        poserLePapier({ fond: backgrounds.indexOf('point'), axes: 0 });
        restoreState(etat);
        const vu = [];
        for (let i = 0; i < pages.length; i++) {
            loadPage(i);
            const e = ETAT();
            vu.push([e.fond, e.axes > 0, e.instruments.join()]);
        }
        return vu;
    }).catch(e => String(e));
    r.egal('relues, les trois pages ont chacune leur papier et leurs instruments', relu, [
        ['seyes', true, 'ruler'], ['blanc', false, ''], ['millimetre', false, 'protractor']]);

    const ancien = await page.evaluate(() => {
        const etat = JSON.parse(JSON.stringify(stateForStorage()));
        // Un fichier d'avant : un seul papier, et des pages qui n'en portent pas.
        etat.pages.forEach(p => { delete p.papier; delete p.instruments; });
        etat.currentBgIndex = backgrounds.indexOf('carreau');
        etat.showAxes = 1;
        etat.instruments = { compass: { x: 10, y: 20, radius: 150, legLength: 250, angle: 0 } };
        // (Le chargement range dans les pages qu'on lui donne : on garde un
        // double intact pour la seconde ouverture.)
        const double = JSON.stringify(etat);
        restoreState(etat);
        const vu = [];
        for (let i = pages.length - 1; i >= 0; i--) {
            loadPage(i);
            const e = ETAT();
            vu.unshift([e.fond, e.axes, e.instruments.join()]);
        }
        // Et désormais, chacune pour soi : rouvert, on change aussitôt celui
        // de la première — sans être passé par les autres —, et la deuxième
        // garde le sien.
        restoreState(JSON.parse(double));
        poserLePapier({ fond: backgrounds.indexOf('point') });
        loadPage(1);
        vu.push(backgrounds[currentBgIndex]);
        return vu;
    }).catch(e => String(e));
    r.egal('un tableau d\'avant garde son papier sur toutes ses pages, ses instruments sur la première',
        ancien, [['carreau', 1, 'compass'], ['carreau', 1, ''], ['carreau', 1, ''], 'carreau']);

    // =====================================================================
    // 4. EXPORTER SANS LE FOND N'ÉTEINT PAS LES AXES POUR DE BON
    // =====================================================================
    const export_ = await page.evaluate(async () => {
        loadPage(0);
        const boite = document.getElementById('export-bg');
        if (boite) boite.checked = false;
        const VraiJsPDF = window.jspdf.jsPDF;
        function Espion(...a) { const o = new VraiJsPDF(...a); o.save = function () { }; return o; }
        Espion.prototype = VraiJsPDF.prototype;
        window.jspdf.jsPDF = Espion;
        try { await exportAllPagesPdf(); } finally { window.jspdf.jsPDF = VraiJsPDF; }
        const vu = [];
        for (let i = 0; i < pages.length; i++) { loadPage(i); vu.push(showAxes); }
        return vu;
    }).catch(e => String(e));
    r.egal('après l\'export de toutes les pages sans fond, chaque page a toujours ses axes',
        export_, [1, 1, 1]);

    // =====================================================================
    // 5. LA BARRE DU COMPAS, POSÉE TROP BAS À LA MAIN, RESTE AU-DESSUS DE LA BANDE
    // =====================================================================
    await page.evaluate(() => {
        loadPage(0);
        if (activeWidgets.compass) document.querySelector('.btn[data-widget="compass"]').click();
        setMode('pointer');
        // La place retenue d'une séance passée, en bas d'un écran plus haut.
        placeDeLaBarreStyle = { x: 300, y: innerHeight - 50 };
        retenirLaPlaceDeLaBarreStyle();
        document.querySelector('.btn[data-widget="compass"]').click();
    });
    await page.waitForTimeout(400);
    const SOUS_LA_BANDE = () => page.evaluate(() => {
        const bs = document.getElementById('bar-style');
        const r = bs.getBoundingClientRect();
        const bande = document.getElementById('bande-bas').getBoundingClientRect();
        let couverts = 0, vus = 0;
        for (let i = 1; i < 10; i++) for (const f of [0.25, 0.5, 0.75]) {
            const el = document.elementFromPoint(r.left + r.width * i / 10, r.top + r.height * f);
            if (el && bs.contains(el)) vus++; else couverts++;
        }
        return { visible: bs.classList.contains('visible'), auDessus: r.bottom <= bande.top, couverts, vus };
    });
    const bas = await SOUS_LA_BANDE();
    r.egal('le compas pris, sa barre de style est visible tout entière, au-dessus de la bande du bas',
        [bas.visible, bas.auDessus, bas.couverts], [true, true, 0]);
    r.verifie('… et la place retenue n\'est pas réécrite : elle resservira où elle tient',
        await page.evaluate(() => placeDeLaBarreStyle.y === innerHeight - 50));

    // Lâchée sur la bande à la main, elle remonte aussitôt.
    await page.evaluate(() => {
        const bs = document.getElementById('bar-style');
        bs.dataset.dragged = 'true';
        bs.style.transform = 'none';
        bs.style.top = (innerHeight - 30) + 'px';
        bs.dispatchEvent(new CustomEvent('barre-deplacee'));
    });
    await page.waitForTimeout(100);
    const lachee = await SOUS_LA_BANDE();
    r.egal('lâchée sur la bande, la barre remonte aussitôt dans la place libre',
        [lachee.auDessus, lachee.couverts], [true, 0]);

    r.verifie('aucune erreur de page', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
