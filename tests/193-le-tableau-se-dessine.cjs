// Chapitre 193 — LE TABLEAU SE DESSINE SUR LA PAGE
//
//   « Je trouve que le plugin tableau pour dessiner un tableau est une
//     tannée ; ce serait mieux de pouvoir dessiner directement le tableau,
//     changer les tailles. »
//
// Le bouton « Tableau » ouvrait un atelier plein écran ; il prend maintenant
// un outil. Ce chapitre garde :
//   1. que le bouton n'ouvre plus l'atelier, et qu'on tire un rectangle ;
//   2. que pendant qu'on tire, la grille à venir se compte (« 3 colonnes ×
//      2 lignes ») et qu'au relâchement le tableau tombe sur le rectangle, au
//      nombre de cases que sa taille annonçait ;
//   3. qu'on écrit tout de suite dans la première case, et que Tab passe à
//      la suivante ;
//   4. qu'un appui sans tirer pose un trois sur trois ;
//   5. qu'un trait à travers un tableau y ajoute une ligne (horizontal) ou
//      une colonne (vertical), du côté coupé, de la taille de sa voisine —
//      et qu'un trait qui ne traverse rien ne change rien ;
//   6. que l'atelier reste, pour ses modèles : « Modèles… » dans la barre du
//      tableau, et que tirer une séparation change toujours une taille.
const { creerRapport, ouvrirApp, tableauVierge } = require('./harness.cjs');

const TABLEAUX = () => images.filter(o => o.pluginData && o.pluginData.id === 'tableStudioTool')
    .map(o => ({ id: o.id, x: Math.round(o.x), y: Math.round(o.y), w: Math.round(o.w), h: Math.round(o.h),
                 rows: o.pluginData.state.rows, cols: o.pluginData.state.cols,
                 rowH: o.pluginData.state.rowH.slice(), colW: o.pluginData.state.colW.slice(),
                 cells: Object.fromEntries(Object.entries(o.pluginData.state.cells || {})
                     .filter(([, v]) => v && v.t).map(([k, v]) => [k, v.t])) }));

// Du repère du tableau à l'écran.
const ECRAN = (p) => ({ x: p.x * zoom + panX, y: p.y * zoom + panY });

module.exports = async function (browser) {
    const r = creerRapport('Le tableau se dessine');
    const { context, page, erreurs } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
    await page.waitForFunction(() => window.PluginManager && PluginManager.plugins.tableStudioTool
        && document.querySelector('.btn[data-mode="tableStudio"]'), { timeout: 20000 });
    await tableauVierge(page);
    await page.evaluate(() => { panX = 0; panY = 0; zoom = 1; draw(); });
    await page.evaluate('window.TABLEAUX = ' + TABLEAUX.toString() + '; window.ECRAN = ' + ECRAN.toString());
    const sansVoile = () => page.evaluate(() => {
        document.querySelectorAll('#premier-ecran, #demo-invite, .modal-backdrop:not(#tab-modal-backdrop)')
            .forEach(e => { if (e.id !== 'tab-modal-backdrop') e.style.display = 'none'; });
    });
    await sansVoile();

    // =====================================================================
    // 1. LE BOUTON PREND L'OUTIL
    // =====================================================================
    const prendre = async () => {
        await page.evaluate(() => {
            const b = document.querySelector('.btn[data-mode="tableStudio"]');
            b.click();
        });
        await page.waitForTimeout(150);
    };
    await prendre();
    const pris = await page.evaluate(() => {
        const t = PluginManager.plugins.tableStudioTool;
        return { mode, atelier: !!(t.backdrop && t.backdrop.style.display === 'block') };
    });
    r.egal('le bouton prend l\'outil et n\'ouvre plus l\'atelier', pris, { mode: 'tableStudio', atelier: false });

    // =====================================================================
    // 2. ON TIRE UN RECTANGLE
    // =====================================================================
    // 330 × 92 dans le repère de la page, marge comprise : trois colonnes de
    // cent dix, deux lignes de quarante-six.
    const A = { x: 300, y: 200 }, B = { x: 630, y: 292 };
    const a = await page.evaluate((p) => ECRAN(p), A);
    const b = await page.evaluate((p) => ECRAN(p), B);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 5 });
    await page.mouse.move(b.x, b.y, { steps: 5 });
    const enCours = await page.evaluate(() => {
        const t = PluginManager.plugins.tableStudioTool;
        const r = t.trace ? t.rectangleDuTrace(t.trace) : null;
        return { trace: !!t.trace, grille: r ? t.grilleDuRectangle(r.w, r.h) : null, tableaux: TABLEAUX().length };
    });
    r.egal('pendant qu\'on tire, la grille à venir se compte, et rien n\'est encore posé',
        enCours, { trace: true, grille: { cols: 3, rows: 2 }, tableaux: 0 });
    // L'ÉTIQUETTE SE VOIT : un peu de violet au-dessus du coin haut-gauche.
    const pastille = await page.screenshot({ clip: { x: a.x, y: a.y - 30, width: 150, height: 24 } });
    const violet = await page.evaluate(async (b64) => {
        const img = new Image();
        await new Promise(k => { img.onload = k; img.src = 'data:image/png;base64,' + b64; });
        const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
        const x = c.getContext('2d'); x.drawImage(img, 0, 0);
        const d = x.getImageData(0, 0, c.width, c.height).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i + 2] > 180 && d[i] > 80 && d[i] < 140 && d[i + 1] < 120) n++;
        return n;
    }, pastille.toString('base64'));
    r.verifie('et l\'étiquette « 3 colonnes × 2 lignes » se voit au-dessus du coin', violet > 200, String(violet));
    await page.mouse.up();
    await page.waitForTimeout(500);
    const pose = await page.evaluate(() => ({
        tableaux: TABLEAUX(),
        mode,
        pris: selectedItems.length === 1 ? selectedItems[0].id : null,
        champ: (() => { const c = document.querySelector('.gr-champ-case'); return c ? { ouvert: true, focus: document.activeElement === c } : null; })()
    }));
    const T = pose.tableaux[0] || {};
    r.egal('au relâchement, un tableau de 3 colonnes sur 2 lignes', [pose.tableaux.length, T.cols, T.rows], [1, 3, 2]);
    r.verifie('il tombe sur le rectangle tiré, au pixel près',
        Math.abs(T.x - A.x) <= 1 && Math.abs(T.y - A.y) <= 1
            && Math.abs(T.w - (B.x - A.x)) <= 3 && Math.abs(T.h - (B.y - A.y)) <= 3,
        JSON.stringify(T));
    r.egal('il est pris en main, la sélection revenue', [pose.pris === T.id, pose.mode], [true, 'pointer']);

    // =====================================================================
    // 3. ON ÉCRIT TOUT DE SUITE
    // =====================================================================
    r.egal('la première case s\'ouvre pour qu\'on y écrive', pose.champ, { ouvert: true, focus: true });
    await page.keyboard.type('Nom');
    await page.keyboard.press('Tab');
    await page.waitForTimeout(600);
    await page.keyboard.type('Âge');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(500);
    const ecrit = await page.evaluate(() => TABLEAUX()[0].cells);
    r.egal('Tab passe à la case d\'à côté', ecrit, { '0,0': 'Nom', '0,1': 'Âge' });
    const centre = await page.evaluate(() => {
        const c = images.find(o => o.pluginData && o.pluginData.id === 'tableStudioTool').pluginData.state.cells['0,0'];
        return [c.aX, c.aY];
    });
    r.egal('et le mot se centre dans sa case, comme dans l\'atelier', centre, ['middle', 'middle']);

    // =====================================================================
    // 4. UN APPUI SANS TIRER : TROIS SUR TROIS
    // =====================================================================
    await prendre();
    const c = await page.evaluate(() => ECRAN({ x: 300, y: 480 }));
    await page.mouse.click(c.x, c.y);
    await page.waitForTimeout(500);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    const appui = await page.evaluate(() => TABLEAUX());
    r.egal('un appui sans tirer pose un trois sur trois',
        appui.length === 2 ? [appui[1].cols, appui[1].rows] : appui.length, [3, 3]);

    // =====================================================================
    // 5. UN TRAIT À TRAVERS LE TABLEAU
    // =====================================================================
    // Horizontal, un peu au-dessus du bas de la première ligne (y 242 pour
    // une ligne qui va de 210 à 246) : la nouvelle ligne naît SOUS elle.
    const trait = async (de, a) => {
        await prendre();
        const p = await page.evaluate((x) => ECRAN(x), de);
        const q = await page.evaluate((x) => ECRAN(x), a);
        await page.mouse.move(p.x, p.y);
        await page.mouse.down();
        await page.mouse.move((p.x + q.x) / 2, (p.y + q.y) / 2, { steps: 4 });
        await page.mouse.move(q.x, q.y, { steps: 4 });
        const vu = await page.evaluate(() => {
            const t = PluginManager.plugins.tableStudioTool;
            const k = t.trace && t.coupeDuTrait(t.trace);
            return k ? { axe: k.axe, idx: k.idx } : null;
        });
        await page.mouse.up();
        await page.waitForTimeout(500);
        return vu;
    };
    const avant = (await page.evaluate(() => TABLEAUX()))[0];
    const vuH = await trait({ x: 260, y: 242 }, { x: 680, y: 244 });
    const apresH = (await page.evaluate(() => TABLEAUX()))[0];
    r.egal('pendant le trait, la ligne à naître est annoncée sous la première', vuH, { axe: 'y', idx: 1 });
    r.egal('un trait horizontal de part en part ajoute une ligne', [apresH.rows, apresH.cols], [avant.rows + 1, avant.cols]);
    r.egal('elle a la hauteur de sa voisine, et le texte reste en tête',
        [apresH.rowH[1], apresH.cells], [avant.rowH[0], avant.cells]);
    r.verifie('le tableau grandit d\'autant, sans bouger son coin',
        apresH.x === avant.x && apresH.y === avant.y && Math.abs(apresH.h - (avant.h + avant.rowH[0])) <= 3,
        JSON.stringify({ avant: [avant.x, avant.y, avant.h], apres: [apresH.x, apresH.y, apresH.h] }));

    // Vertical, près du bord gauche de la deuxième colonne : elle naît AVANT
    // elle, et « Âge » glisse d'un cran.
    const vuV = await trait({ x: 425, y: 180 }, { x: 427, y: 380 });
    const apresV = (await page.evaluate(() => TABLEAUX()))[0];
    r.egal('un trait vertical de part en part ajoute une colonne, du côté coupé',
        { vu: vuV, cols: apresV.cols, cells: apresV.cells },
        { vu: { axe: 'x', idx: 1 }, cols: avant.cols + 1, cells: { '0,0': 'Nom', '0,2': 'Âge' } });

    // Un trait qui ne traverse pas le tableau de part en part : rien.
    const vuRien = await trait({ x: 350, y: 242 }, { x: 700, y: 244 });
    const apresRien = (await page.evaluate(() => TABLEAUX()))[0];
    r.egal('un trait qui ne traverse pas tout ne change rien', [vuRien, apresRien.rows, apresRien.cols],
        [null, apresV.rows, apresV.cols]);
    r.egal('et ne pose pas de tableau', (await page.evaluate(() => TABLEAUX())).length, 2);

    // Coupée dans le HAUT de sa première ligne, la grille du bas reçoit sa
    // nouvelle ligne AU-DESSUS d'elle : le côté suit l'endroit du trait.
    const avantHaut = (await page.evaluate(() => TABLEAUX()))[1];
    const vuHaut = await trait({ x: 260, y: 496 }, { x: 700, y: 497 });
    const apresHaut = (await page.evaluate(() => TABLEAUX()))[1];
    r.egal('un trait dans le haut d\'une ligne ajoute la nouvelle au-dessus',
        [vuHaut, apresHaut.rows], [{ axe: 'y', idx: 0 }, avantHaut.rows + 1]);

    // LE COMPTE S'ARRONDIT AU PLUS PROCHE : 300 × 70, c'est presque trois
    // cases de large et une et demie de haut.
    const compte = await page.evaluate(() => PluginManager.plugins.tableStudioTool.grilleDuRectangle(300, 70));
    r.egal('le compte des cases s\'arrondit au plus proche', compte, { cols: 3, rows: 2 });

    // =====================================================================
    // 6. L'ATELIER RESTE, ET LES SÉPARATIONS SE TIRENT
    // =====================================================================
    const atelier = await page.evaluate(() => {
        const t = PluginManager.plugins.tableStudioTool;
        const o = images.find(x => x.pluginData && x.pluginData.id === 'tableStudioTool');
        setMode('pointer');
        selectedItems = [{ type: 'image', id: o.id }];
        const a = t.actionsRapides(o).find(x => /Modèles/.test(x.texte || ''));
        if (!a) return { action: false };
        a.faire();
        const ouvert = t.backdrop.style.display === 'block' && t.editingImage === o;
        t.close();
        return { action: true, ouvert };
    });
    r.egal('« Modèles… » rouvre l\'atelier sur ce tableau', atelier, { action: true, ouvert: true });

    const sep = await page.evaluate(() => {
        const t = PluginManager.plugins.tableStudioTool;
        const o = images.find(x => x.pluginData && x.pluginData.id === 'tableStudioTool');
        selectedItems = [{ type: 'image', id: o.id }];
        const b = t.bordsDuTableau(o, 'x').bords[0];
        const m = t.mesureDuTableau(o);
        return { p: ECRAN({ x: b.p, y: (m.y0 + m.y1) / 2 }), largeur: o.pluginData.state.colW[0] };
    });
    await page.mouse.move(sep.p.x, sep.p.y);
    await page.mouse.down();
    await page.mouse.move(sep.p.x + 60, sep.p.y, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(500);
    const elargie = await page.evaluate(() => TABLEAUX()[0].colW[0]);
    r.verifie('tirer une séparation élargit la colonne', Math.abs(elargie - (sep.largeur + 60)) <= 2,
        sep.largeur + ' → ' + elargie);

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
