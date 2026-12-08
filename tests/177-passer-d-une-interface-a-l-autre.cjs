// Chapitre 177 — PASSER D'UNE INTERFACE À L'AUTRE, DEPUIS LES RÉGLAGES
//
//   « À présent mets dans les réglages, d'un mode comme dans l'autre, la
//     possibilité de switcher entre l'ancienne et la nouvelle interface. »
//
// On n'y arrivait que par une adresse — « index2.html », « index1.html » —
// qu'il fallait connaître. Ce chapitre garde :
//   1. que les réglages de l'ANCIENNE interface portent « Passer à la
//      nouvelle interface », et qu'un appui y mène ;
//   2. que les Réglages de la NOUVELLE portent « Revenir à l'ancienne
//      interface », et qu'un appui y ramène ;
//   3. que le tableau passe d'un côté à l'autre : ce qu'on y a écrit est là
//      en arrivant, sans que « Sauvegarde trouvée » redemande quoi que ce
//      soit — c'est la séance de l'enseignant qui continue ;
//   4. que le choix voyage par l'adresse (le rechargement sans adresse est
//      gardé au chapitre 133).
const { creerRapport, ouvrirApp, APP_URL } = require('./harness.cjs');

module.exports = async function (browser) {
    const r = creerRapport('Passer d\'une interface à l\'autre');
    const { context, page, erreurs } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });

    const ETAT = () => page.evaluate(() => ({
        nouvelle: document.body.classList.contains('disposition-nouvelle'),
        traits: typeof freehands !== 'undefined' ? freehands.length : -1,
        adresse: new URLSearchParams(location.search).get('disposition')
    }));
    const ATTENDRE = async () => {
        await page.waitForLoadState('load');
        await page.waitForFunction(() => window.PluginManager && Object.keys(PluginManager.plugins).length > 50,
            { timeout: 20000 });
        await page.waitForTimeout(1500);
    };

    // On part de l'ancienne interface, et l'on y écrit un trait.
    await page.goto(APP_URL + '?disposition=ancienne');
    await ATTENDRE();
    await page.evaluate(() => setMode('freehand'));
    await page.mouse.move(500, 400);
    await page.mouse.down();
    await page.mouse.move(650, 450, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(400);
    const depart = await ETAT();
    r.egal('on part de l\'ancienne interface, un trait au tableau', [depart.nouvelle, depart.traits], [false, 1]);

    // =====================================================================
    // 1. DANS LES RÉGLAGES DE L'ANCIENNE
    // =====================================================================
    await page.evaluate(() => setMode('pointer'));
    await page.click('#btn-reglages-barre');
    await page.waitForTimeout(300);
    const bouton = await page.evaluate(() => {
        const b = document.getElementById('rp-disposition');
        if (!b) return null;
        const rc = b.getBoundingClientRect();
        return { mot: b.textContent.trim(), vu: rc.width > 2 && rc.height > 2 };
    });
    r.egal('ses réglages portent « Passer à la nouvelle interface », à la vue', bouton,
        { mot: 'Passer à la nouvelle interface', vu: true });
    if (bouton && bouton.vu) {
        await Promise.all([page.waitForNavigation({ timeout: 15000 }).catch(() => {}), page.click('#rp-disposition')]);
    }
    await ATTENDRE();
    const arrivee = await ETAT();
    r.egal('un appui mène à la nouvelle interface', arrivee.nouvelle, true);
    r.egal('ET LE TRAIT A SUIVI', arrivee.traits, 1);
    r.egal('sans que « Sauvegarde trouvée » redemande rien',
        await page.evaluate(() => getComputedStyle(document.getElementById('restore-modal')).display), 'none');

    // =====================================================================
    // 2. DANS LES RÉGLAGES DE LA NOUVELLE
    // =====================================================================
    const entree = await page.evaluate(() => {
        if (typeof window.ouvrirLesReglages !== 'function') return null;
        window.ouvrirLesReglages();
        const e = [...document.querySelectorAll('#panneau-reglages .ps-entree')]
            .find(b => /interface/i.test(b.textContent) && /ancienne/i.test(b.textContent));
        return e ? e.textContent.trim() : null;
    });
    r.egal('ses Réglages portent « Revenir à l\'ancienne interface »', entree, 'Revenir à l’ancienne interface');
    if (entree) {
        await Promise.all([
            page.waitForNavigation({ timeout: 15000 }).catch(() => {}),
            page.evaluate(() => [...document.querySelectorAll('#panneau-reglages .ps-entree')]
                .find(b => /ancienne/i.test(b.textContent)).click())
        ]);
    }
    await ATTENDRE();
    const retour = await ETAT();
    r.egal('un appui ramène à l\'ancienne interface', retour.nouvelle, false);
    r.egal('le trait est toujours là', retour.traits, 1);
    r.egal('et le bouton dit de nouveau où il mène',
        await page.evaluate(() => (document.getElementById('rp-disposition') || {}).textContent),
        'Passer à la nouvelle interface');

    // =====================================================================
    // 4. LE CHOIX VOYAGE PAR L'ADRESSE
    // =====================================================================
    //
    // L'adresse prime sur la mémoire : c'est elle qui porte le choix d'une
    // page à l'autre, et c'est elle qu'on regarde. Le rechargement SANS
    // adresse, qui relit la mémoire, est le métier du drapeau lui-même — le
    // chapitre 133 le garde, avec le filet du harnais. Mesuré ici sur quinze
    // tours : sur une origine « file:// », le navigateur de test perd de loin
    // en loin la clé en changeant de page, et un contrôle qui la relisait
    // tombait une fois sur trois sans que l'application y soit pour rien.
    r.egal('l\'adresse d\'arrivée porte le choix, dans les deux sens',
        [arrivee.adresse, retour.adresse], ['nouvelle', 'ancienne']);

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
