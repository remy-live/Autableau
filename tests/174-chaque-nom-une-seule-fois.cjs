// Chapitre 174 — CHAQUE NOM N'EST PORTÉ QU'UNE FOIS
//
// Les copies de boutons — la colonne d'outils, les barres personnelles, la
// bande — gardaient l'« id » de leur original : sept boutons existaient en
// double (annuler, rétablir, le surligneur, la règle, l'équerre, le
// rapporteur, le compas), et l'icône de « Projeter » aussi. « getElementById »
// rendait la première venue — la copie de la colonne —, et chaque lecteur
// devait s'en méfier. Une copie dit maintenant de qui elle est la copie
// (« data-copie-de »), et suit son original comme avant.
const { creerRapport, ouvrirApp, APP_URL } = require('./harness.cjs');

const DOUBLONS = () => {
    const n = {};
    document.querySelectorAll('[id]').forEach(e => { n[e.id] = (n[e.id] || 0) + 1; });
    return Object.keys(n).filter(k => n[k] > 1);
};

module.exports = async function (browser) {
    const r = creerRapport('Chaque nom n\'est porté qu\'une fois');
    const { page, erreurs, context } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });

    for (const disposition of ['ancienne', 'nouvelle']) {
        await page.goto(APP_URL + '?disposition=' + disposition);
        await page.waitForFunction(() => document.querySelectorAll('#system-toolbar-main .cwrap > *').length > 5,
            { timeout: 20000 });
        await page.waitForTimeout(1200);
        r.egal(disposition + ' disposition : aucun nom porté deux fois', await page.evaluate(DOUBLONS), []);
    }

    // On reste dans l'ancienne : la colonne y montre ses copies d'annuler.
    await page.goto(APP_URL + '?disposition=ancienne');
    await page.waitForFunction(() => !!document.querySelector('#system-toolbar-main [data-copie-de="btn-undo"]'),
        { timeout: 20000 });
    await page.waitForTimeout(800);
    const copie = await page.evaluate(async () => {
        const c = document.querySelector('#system-toolbar-main [data-copie-de="btn-undo"]');
        const original = document.getElementById('btn-undo');
        clearBoardAndPages(); history = []; historyIndex = -1; saveState(); draw();
        majAnnulerRefaire();
        const griseAVide = [original.getAttribute('aria-disabled'), c.getAttribute('aria-disabled')];
        // Un point, puis annuler PAR LA COPIE.
        points.push({ id: nextId++, x: 100, y: 120, name: 'A', color: '#2d3436', z: globalZ++ });
        saveState(); draw(); majAnnulerRefaire();
        const allume = [original.getAttribute('aria-disabled'), c.getAttribute('aria-disabled')];
        const avant = points.length;
        c.click();
        await new Promise(k => setTimeout(k, 300));
        return {
            dansLaColonne: !!c.closest('#system-toolbar-main'),
            originalAilleurs: !original.closest('#system-toolbar-main'),
            griseAVide, allume,
            annule: points.length < avant,
            touche: c.getAttribute('data-raccourci')
        };
    });
    r.verifie('la copie de la colonne dit de qui elle est la copie, l\'original reste à sa place',
        copie.dansLaColonne && copie.originalAilleurs, JSON.stringify(copie));
    r.egal('… elle se grise avec lui quand il n\'y a rien à défaire', copie.griseAVide, ['true', 'true']);
    r.egal('… et s\'allume avec lui après un point', copie.allume, ['false', 'false']);
    r.verifie('… et son clic annule, comme l\'original', copie.annule, JSON.stringify(copie));
    r.egal('… et elle annonce la même touche', copie.touche, 'Ctrl+Z');

    r.egal('aucune erreur de page', erreurs.length, 0, erreurs.slice(0, 3).join(' | '));
    await context.close();
    return r.bilan();
};
