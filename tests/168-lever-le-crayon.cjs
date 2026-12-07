// Chapitre 168 — LEVER LE CRAYON NE FIGE PLUS L'ÉCRAN
//
// Chaque geste écrivait tout le tableau en une chaîne, avec un filtre de clés
// appelé pour chaque x et chaque y ; la relisait aussitôt ; puis comparait
// chaque objet au précédent en le réécrivant deux fois. Sur cinq mille traits,
// 175 ms à chaque lever de crayon — un accroc après chaque mot.
//
// Chaque objet s'écrit maintenant une seule fois, sans filtre ; les morceaux
// donnent la même chaîne qu'avant, se comparent sans rien réécrire, et l'on
// ne relit que ce qui a changé.
//
// Ce qu'on contrôle :
//   1. l'historique reçoit EXACTEMENT la chaîne d'avant, caches retirés ;
//   2. le film reste l'historique : dérouler l'un redonne l'autre, case par
//      case, même quand l'historique plein jette ses premières cases ;
//   3. annuler et rétablir marchent toujours après ces coupes ;
//   4. enregistrer un geste coûte moins que la seule écriture filtrée d'autrefois.
const { creerRapport, ouvrirApp } = require('./harness.cjs');

module.exports = async function (browser) {
    const r = creerRapport('Lever le crayon ne fige plus l\'écran');
    const { page, erreurs, context } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
    await page.waitForTimeout(1200);

    // =====================================================================
    // 1. LA MÊME CHAÎNE QU'AVANT
    // =====================================================================
    const memeChaine = await page.evaluate(() => {
        clearBoardAndPages();
        const a = { id: nextId++, x: 100, y: 100 }, b = { id: nextId++, x: 300, y: 120 };
        points.push(a, b);
        segments.push({ id: nextId++, p1_id: a.id, p2_id: b.id, color: '#123456', width: 2, z: globalZ++ });
        // Un texte qui porte des caches, comme une formule mesurée.
        const t = { id: nextId++, x: 50, y: 400, content: 'É = mc²', color: '#000', fontSize: 30, z: globalZ++ };
        t._mathImg = document.createElement('img'); t._mathW = 40; t._cachedW = 12;
        texts.push(t);
        freehands.push({ id: nextId++, color: '#f00', width: 3, z: globalZ++, points: [{ x: 1.25, y: 2.5, p: 0.5 }, { x: 3, y: 4 }] });
        saveState();
        const attendu = JSON.stringify({ points, segments, circles, rectangles, texts, freehands, curves, polygons, images: packImages(images), arcs, htmlPostits }, sansLesCaches);
        return { egal: history[historyIndex] === attendu, sansCache: !/_math|_cached/.test(history[historyIndex]) };
    });
    r.verifie('l\'historique reçoit exactement la chaîne qu\'il recevait', memeChaine.egal);
    r.verifie('… sans aucun cache (« _ »)', memeChaine.sansCache);

    // =====================================================================
    // 2. LE FILM RESTE L'HISTORIQUE, MÊME QUAND IL SE COUPE
    // =====================================================================
    const film = await page.evaluate(() => {
        clearBoardAndPages(); history = []; historyIndex = -1; filmPas = []; filmTemps = [];
        // Cinq mille traits : l'historique plafonne à quelques cases, et
        // chaque geste en jette une — c'est le cas qui coupait le film.
        for (let i = 0; i < 5000; i++) {
            const pts = []; for (let k = 0; k < 40; k++) pts.push({ x: (i % 70) * 15 + k, y: Math.floor(i / 70) * 10 + (k % 3), p: 0.5 });
            freehands.push({ id: nextId++, points: pts, color: '#2d3436', width: 3, z: globalZ++ });
        }
        saveState();
        const coupes = [];
        for (let j = 0; j < 12; j++) {
            const avant = history.length;
            if (j % 4 === 0) freehands.push({ id: nextId++, points: [{ x: j, y: j }, { x: j + 50, y: j + 20 }], color: '#f00', width: 3, z: globalZ++ });
            else if (j % 4 === 1) freehands[3].points[0].x += 7;                 // un trait déplacé
            else if (j % 4 === 2) freehands.splice(10, 1);                       // un trait effacé
            else texts.push({ id: nextId++, x: j * 10, y: 30, content: 'mot ' + j, color: '#000', fontSize: 20, z: globalZ++ });
            saveState();
            coupes.push(history.length <= avant);
        }
        const deroule = deroulerLeFilm(filmPas);
        let premiereDifference = -1;
        for (let i = 0; i < history.length; i++) if (deroule[i] !== history[i]) { premiereDifference = i; break; }
        return { cases: history.length, film: filmPas.length, deroule: deroule.length,
                 coupees: coupes.filter(Boolean).length, premiereDifference };
    });
    r.verifie('l\'historique plein a bien jeté des cases en route', film.coupees >= 5, JSON.stringify(film));
    r.egal('le film a autant de cases que l\'historique', film.film, film.cases);
    r.egal('dérouler le film redonne l\'historique, case par case', film.premiereDifference, -1, JSON.stringify(film));

    // =====================================================================
    // 3. ANNULER, RÉTABLIR
    // =====================================================================
    const annuler = await page.evaluate(() => {
        const n = texts.length;
        undo();
        const apresUndo = texts.length;
        redo();
        return { n, apresUndo, apresRedo: texts.length };
    });
    r.egal('annuler retire le dernier mot, rétablir le rend', annuler, { n: annuler.n, apresUndo: annuler.n - 1, apresRedo: annuler.n });

    // =====================================================================
    // 4. LE COÛT
    // =====================================================================
    const couts = await page.evaluate(() => {
        const med = a => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
        const geste = [], autrefois = [];
        for (let j = 0; j < 7; j++) {
            freehands.push({ id: nextId++, points: [{ x: j, y: 600 }, { x: j + 80, y: 620 }], color: '#00f', width: 3, z: globalZ++ });
            let t0 = performance.now(); saveState(); geste.push(performance.now() - t0);
            t0 = performance.now();
            JSON.stringify({ points, segments, circles, rectangles, texts, freehands, curves, polygons, images: packImages(images), arcs, htmlPostits }, sansLesCaches);
            autrefois.push(performance.now() - t0);
        }
        return { geste: Math.round(med(geste)), ecritureFiltreeSeule: Math.round(med(autrefois)) };
    });
    r.verifie('enregistrer un geste coûte moins que la seule écriture filtrée d\'autrefois',
        couts.geste < couts.ecritureFiltreeSeule, JSON.stringify(couts));

    r.egal('aucune erreur de page', erreurs.length, 0, erreurs.slice(0, 3).join(' | '));
    await context.close();
    return r.bilan();
};
