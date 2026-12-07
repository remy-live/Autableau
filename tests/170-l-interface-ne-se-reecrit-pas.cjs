// Chapitre 170 — L'INTERFACE NE SE RÉÉCRIT PAS À CHAQUE IMAGE
//
// La barre du document, le rail et le menu de l'objet se resynchronisent à
// chaque dessin : c'est voulu, tous les chemins passent par là. Mais chaque
// écriture, même à l'identique, réveillait les observateurs du corps de la
// page, qui remesuraient les fenêtres. Mesuré : cinquante-quatre mutations
// par image avec un PDF en main, vingt-six sans rien — et la barre du
// document refaite deux fois par image.
//
// Ce qu'on contrôle :
//   1. dix dessins de suite, rien tenu : aucune mutation de la page ;
//   2. dix dessins de suite, un PDF en main : aucune mutation non plus ;
//   3. et la barre suit toujours ce qui change vraiment : le mode du
//      document, le document lâché puis repris, le menu appelé seul ;
//   4. la barre du document n'est faite qu'une fois par image.
const { creerRapport, ouvrirApp, pdfA4 } = require('./harness.cjs');

module.exports = async function (browser) {
    const r = creerRapport('L\'interface ne se réécrit pas à chaque image');
    const { page, erreurs, context } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
    await page.waitForTimeout(1200);

    const mutationsPendantDixDessins = () => page.evaluate(async () => {
        draw(); await new Promise(r => setTimeout(r, 200));
        const vues = [];
        const mo = new MutationObserver(l => l.forEach(m => vues.push(m.type + ' ' + (m.target.id || m.target.nodeName) + ' ' + (m.attributeName || ''))));
        mo.observe(document.body, { attributes: true, childList: true, subtree: true, characterData: true });
        for (let i = 0; i < 10; i++) draw();
        await new Promise(r => setTimeout(r, 30));
        mo.disconnect();
        return vues;
    });

    // =====================================================================
    // 1. RIEN EN MAIN
    // =====================================================================
    await page.evaluate(() => {
        clearBoardAndPages(); setMode('pointer');
        freehands.push({ id: nextId++, color: '#000', width: 3, z: globalZ++, points: [{ x: 100, y: 100 }, { x: 300, y: 200 }] });
        selectedItems = [];
    });
    const rien = await mutationsPendantDixDessins();
    r.egal('dix dessins, rien en main : la page n\'est pas touchée', rien.length, 0, rien.slice(0, 6).join(' | '));

    // =====================================================================
    // 2. UN PDF EN MAIN
    // =====================================================================
    await page.evaluate(async ({ octets }) => {
        await poserPdfFeuilletable(new File([new Uint8Array(octets)], 'poly.pdf', { type: 'application/pdf' }));
        await new Promise(k => setTimeout(k, 1500));
    }, { octets: Array.from(pdfA4(2)) });
    r.egal('le PDF est en main', await page.evaluate(() => selectedItems.length === 1 && selectedItems[0].type), 'image');
    const pdf = await mutationsPendantDixDessins();
    r.egal('dix dessins, un PDF en main : la page n\'est pas touchée', pdf.length, 0, pdf.slice(0, 6).join(' | '));

    // =====================================================================
    // 3. CE QUI CHANGE VRAIMENT SE VOIT TOUJOURS
    // =====================================================================
    const suit = await page.evaluate(() => {
        const res = {};
        const icone = () => document.getElementById('icone-mode-doc').innerHTML;
        const avant = icone();
        modeDocument = (modeDocument === 'page') ? 'cadre' : 'page';
        draw();
        res.iconeChange = icone() !== avant;
        modeDocument = (modeDocument === 'page') ? 'cadre' : 'page';
        draw();
        res.iconeRevient = icone() === avant;
        const barre = document.getElementById('bar-document');
        const garde = selectedItems;
        selectedItems = []; draw();
        res.lacheEfface = !barre.classList.contains('visible');
        selectedItems = garde; draw();
        res.reprisMontre = barre.classList.contains('visible');
        // Le menu appelé seul, hors du dessin, refait la barre lui-même.
        selectedItems = []; updateQuickMenu();
        res.menuSeul = !barre.classList.contains('visible');
        selectedItems = garde; draw();
        return res;
    });
    r.egal('l\'icône du mode change, puis revient', [suit.iconeChange, suit.iconeRevient], [true, true]);
    r.egal('le document lâché, la barre s\'efface ; repris, elle revient', [suit.lacheEfface, suit.reprisMontre], [true, true]);
    r.verifie('le menu appelé seul, hors du dessin, refait la barre', suit.menuSeul);

    // =====================================================================
    // 4. UNE FOIS PAR IMAGE
    // =====================================================================
    const fois = await page.evaluate(() => {
        let n = 0;
        const vraie = window.majBarreDocument;
        window.majBarreDocument = function () { n++; return vraie.apply(this, arguments); };
        try { for (let i = 0; i < 5; i++) draw(); }
        finally { window.majBarreDocument = vraie; }
        return n;
    });
    r.egal('cinq dessins : la barre du document est faite cinq fois, pas dix', fois, 5);

    r.egal('aucune erreur de page', erreurs.length, 0, erreurs.slice(0, 3).join(' | '));
    await context.close();
    return r.bilan();
};
