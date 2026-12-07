// Chapitre 169 — UN GROS TABLEAU SANS ACCROC
//
// Deux coûts qui ne se voyaient qu'à grande échelle, ou qu'au mauvais moment :
//
//   1. « TOUT SÉLECTIONNER » coûtait le carré du nombre d'objets : chaque
//      objet peint parcourait toute la sélection pour savoir s'il en était.
//      Cinq mille traits choisis, 205 ms par image. La sélection s'indexe.
//
//   2. QUAND LE DISQUE REFUSE, chaque geste répétait « Enregistrement
//      impossible » — cinq gestes, cinq bandeaux. On le dit une fois ; la
//      pastille rappelle le reste, et le message revient au bout de cinq
//      minutes, ou après une écriture réussie suivie d'un nouveau refus.
const { creerRapport, ouvrirApp } = require('./harness.cjs');

module.exports = async function (browser) {
    const r = creerRapport('Un gros tableau sans accroc');
    const { page, erreurs, context } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
    await page.waitForTimeout(1200);

    // =====================================================================
    // 1. TOUT SÉLECTIONNER
    // =====================================================================
    const selection = await page.evaluate(() => {
        clearBoardAndPages();
        for (let i = 0; i < 5000; i++) {
            freehands.push({ id: nextId++, color: '#000', width: 2, z: globalZ++,
                points: [{ x: (i % 70) * 15, y: Math.floor(i / 70) * 10 }, { x: (i % 70) * 15 + 8, y: Math.floor(i / 70) * 10 + 3 }] });
        }
        selectedItems = freehands.map(f => ({ type: 'freehand', id: f.id }));
        const t0 = performance.now();
        let oui = 0;
        for (const f of freehands) if (isSelected('freehand', f.id)) oui++;
        const duree = performance.now() - t0;
        // La sélection change : retirer, ajouter, remplacer la liste.
        const retire = freehands[10].id;
        selectedItems.splice(10, 1);
        const apresRetrait = isSelected('freehand', retire);
        selectedItems.push({ type: 'freehand', id: retire });
        const apresAjout = isSelected('freehand', retire);
        selectedItems = selectedItems.slice(0, 100);
        const horsDeLaNouvelle = isSelected('freehand', freehands[4000].id);
        const dansLaNouvelle = isSelected('freehand', freehands[50].id);
        const autreFamille = isSelected('text', freehands[50].id);
        selectedItems = [];
        return { oui, duree: Math.round(duree), apresRetrait, apresAjout, horsDeLaNouvelle, dansLaNouvelle, autreFamille };
    });
    r.egal('les cinq mille traits se savent choisis', selection.oui, 5000);
    r.verifie('… et le demander pour chacun ne coûte presque rien', selection.duree < 15, selection.duree + ' ms');
    r.egal('la sélection suit ce qu\'on retire, ajoute, remplace',
        [selection.apresRetrait, selection.apresAjout, selection.horsDeLaNouvelle, selection.dansLaNouvelle, selection.autreFamille],
        [false, true, false, true, false]);

    // =====================================================================
    // 2. L'ÉCHEC DE L'ENREGISTREMENT SE DIT UNE FOIS
    // =====================================================================
    const echec = await page.evaluate(async () => {
        await new Promise(r => setTimeout(r, 300));
        const dits = [];
        const vraiToast = window.showToast;
        window.showToast = (m) => { dits.push(String(m)); };
        const vraiSet = localforage.setItem;
        const refuser = () => { localforage.setItem = () => Promise.reject(new Error('QuotaExceededError')); };
        const accepter = () => { localforage.setItem = vraiSet; };
        const compter = () => dits.filter(m => /Enregistrement impossible/.test(m)).length;
        const res = {};
        try {
            freehands = freehands.slice(0, 20);
            refuser();
            for (let i = 0; i < 4; i++) await writeAppLocal();
            res.quatreRefus = compter();
            res.pastille = !!derniereErreurDEnregistrement;
            // Cinq minutes plus tard, toujours en échec : on le redit.
            dernierAvisDEchec -= 6 * 60 * 1000;
            await writeAppLocal();
            res.cinqMinutesPlusTard = compter();
            // Le disque accepte, puis refuse de nouveau : c'est un nouvel échec.
            accepter();
            await writeAppLocal();
            res.reussiteEfface = derniereErreurDEnregistrement === null;
            refuser();
            await writeAppLocal();
            res.nouvelEchec = compter();
        } finally {
            accepter();
            window.showToast = vraiToast;
        }
        return res;
    });
    r.egal('quatre refus de suite : un seul message', echec.quatreRefus, 1);
    r.verifie('… et la pastille, elle, dit toujours l\'échec', echec.pastille);
    r.egal('cinq minutes plus tard, toujours en échec : le message revient', echec.cinqMinutesPlusTard, 2);
    r.verifie('une écriture réussie efface l\'échec', echec.reussiteEfface);
    r.egal('un refus après une réussite est un nouvel échec, et se dit', echec.nouvelEchec, 3);

    r.egal('aucune erreur de page', erreurs.length, 0, erreurs.slice(0, 3).join(' | '));
    await context.close();
    return r.bilan();
};
