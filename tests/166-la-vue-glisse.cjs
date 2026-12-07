// Chapitre 166 — LA VUE GLISSE SANS TOUT REPEINDRE
//
// Déplacer la vue repeignait tout le tableau à chaque image. Mesuré sur mille
// deux cents traits : près de trois cents millisecondes par image, trois
// images par seconde — le tableau suivait la main par saccades.
//
// Pendant que la vue glisse, rien ne change sur le tableau : seul le cadrage
// bouge. On recopie donc la dernière image complète, décalée, et l'on ne
// repeint pour de vrai que quand la main s'arrête ou se lève.
//
// Ce qu'on contrôle :
//   1. pendant le glissement, une image coûte une fraction du dessin complet ;
//   2. ce qu'on voit pendant le glissement est EXACTEMENT ce qu'un dessin
//      complet montrerait (au pixel près, réglure des bords comprise) ;
//   3. le doigt levé, l'image est celle d'un dessin complet, tout de suite ;
//   4. ce que le glissement fait entrer dans l'écran arrive dès que la main
//      s'arrête, sans la lever — et à la molette, qui n'a pas de « relâcher » ;
//   5. un grand saut repeint sans attendre ;
//   6. un pincement à deux doigts finit lui aussi sur un dessin complet.
const { creerRapport, ouvrirApp } = require('./harness.cjs');

module.exports = async function (browser) {
    const r = creerRapport('La vue glisse sans tout repeindre');
    const { page, erreurs, context } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 }, tactile: true });
    await page.waitForTimeout(1200);

    // Un tableau chargé au milieu, du papier quadrillé, rien sur les bords.
    await page.evaluate(() => {
        clearBoardAndPages(); zoom = 1; panX = 0; panY = 0;
        currentBgIndex = backgrounds.indexOf('carreau');
        for (let i = 0; i < 1200; i++) {
            const pts = []; const x0 = 300 + (i % 30) * 12, y0 = 200 + Math.floor(i / 30) * 9;
            for (let k = 0; k < 200; k++) pts.push({ x: x0 + k * 1.2, y: y0 + Math.sin(k / 5) * 14 });
            freehands.push({ id: nextId++, points: pts, color: '#2d3436', width: 3, z: globalZ++ });
        }
        // Une tache rouge : un trait épais de quatre-vingts pixels de long.
        window.tacheRouge = (x, y) => ({ id: nextId++, color: '#ff0000', width: 40, z: globalZ++,
            points: Array.from({ length: 9 }, (_, k) => ({ x: x + k * 10, y })) });
        saveState(); setMode('move'); draw();
    });

    // Ce qu'un dessin complet montrerait, sans toucher à l'état de la vue.
    const ecartAuDessinComplet = () => page.evaluate(() => {
        const avant = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        const garde = vueFigeeUtilisable;
        vueFigeeUtilisable = () => false;
        try { draw(); } finally { vueFigeeUtilisable = garde; }
        const apres = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        let n = 0;
        for (let i = 0; i < avant.length; i += 4) {
            if (Math.abs(avant[i] - apres[i]) > 3 || Math.abs(avant[i + 1] - apres[i + 1]) > 3
                || Math.abs(avant[i + 2] - apres[i + 2]) > 3) n++;
        }
        return n;
    });
    const image2 = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
    const centre = await page.evaluate(() => { const b = canvas.getBoundingClientRect(); return [b.left + 640, b.top + 400]; });
    // Le rouge vif d'un pixel du tableau, donné en coordonnées du tableau.
    const estRouge = (x, y) => page.evaluate(([x, y]) => {
        const px = Math.round(x * zoom + panX), py = Math.round(y * zoom + panY);
        const d = ctx.getImageData(px, py, 1, 1).data;
        return d[0] > 200 && d[1] < 80 && d[2] < 80;
    }, [x, y]);

    // =====================================================================
    // 1. PENDANT LE GLISSEMENT, UNE IMAGE NE COÛTE PRESQUE RIEN
    // =====================================================================
    await page.mouse.move(centre[0], centre[1]);
    await page.mouse.down();
    for (let i = 1; i <= 6; i++) { await page.mouse.move(centre[0] + i * 5, centre[1] + i * 3); await image2(); }
    const couts = await page.evaluate(() => new Promise(res => {
        const glisse = [], plein = [];
        let n = 0;
        function pas() {
            panX += 1; let t0 = performance.now(); draw(); glisse.push(performance.now() - t0);
            if (++n < 12) requestAnimationFrame(pas);
            else {
                const garde = vueFigeeUtilisable; vueFigeeUtilisable = () => false;
                for (let k = 0; k < 3; k++) { t0 = performance.now(); draw(); plein.push(performance.now() - t0); }
                vueFigeeUtilisable = garde;
                const med = a => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
                res({ glisse: med(glisse), plein: med(plein) });
            }
        }
        requestAnimationFrame(pas);
    }));
    r.verifie('pendant le glissement, une image coûte moins du cinquième d\'un dessin complet',
        couts.glisse * 5 < couts.plein, JSON.stringify(couts));

    // =====================================================================
    // 2. CE QU'ON VOIT EN GLISSANT EST CE QU'UN DESSIN COMPLET MONTRERAIT
    // =====================================================================
    for (let i = 7; i <= 14; i++) { await page.mouse.move(centre[0] + i * 9, centre[1] + i * 5); await image2(); }
    r.verifie('le glissement passe bien par la photo (la vue figée sert)',
        await page.evaluate(() => !!vueFigee && vueFigee.recopies > 0));
    const ecartEnGlissant = await ecartAuDessinComplet();
    r.egal('en glissant, l\'image est au pixel près celle d\'un dessin complet — réglure des bords comprise',
        ecartEnGlissant, 0);
    // On repousse la vue après la vérification, qui l'a redessinée en entier.
    for (let i = 15; i <= 18; i++) { await page.mouse.move(centre[0] + i * 9, centre[1] + i * 5); await image2(); }

    // =====================================================================
    // 3. LE DOIGT LEVÉ, C'EST UN DESSIN COMPLET, SANS ATTENDRE
    // =====================================================================
    // Un objet hors de l'écran au moment de la photo : la recopie ne peut pas
    // le montrer, seul un vrai dessin le peut.
    await page.evaluate(() => {
        freehands.push(tacheRouge(-panX + 20, -panY + 50));
    });
    await page.mouse.move(centre[0] + 18 * 9 + 2, centre[1] + 18 * 5); await image2();
    await page.mouse.up();
    await page.waitForTimeout(20);
    r.egal('le doigt levé, l\'image est celle d\'un dessin complet', await ecartAuDessinComplet(), 0);
    r.verifie('… et la photo est jetée', await page.evaluate(() => vueFigee === null));

    // =====================================================================
    // 4. CE QUI ENTRE DANS L'ÉCRAN ARRIVE QUAND LA MAIN S'ARRÊTE
    // =====================================================================
    await page.evaluate(() => {
        freehands = freehands.filter(f => f.color !== '#ff0000'); zoom = 1; panX = 0; panY = 0;
        // Juste à gauche de l'écran : un glissement de 150 px vers la droite
        // le fait entrer, sans découvrir la moitié de l'écran.
        freehands.push(tacheRouge(-120, 420));
        draw();
    });
    await page.mouse.move(centre[0], centre[1]);
    await page.mouse.down();
    for (let i = 1; i <= 15; i++) { await page.mouse.move(centre[0] + i * 10, centre[1]); await image2(); }
    const aussitot = await estRouge(-80, 420);
    await page.waitForTimeout(350);
    const apresLaPause = await estRouge(-80, 420);
    r.verifie('la main arrêtée (sans la lever), ce qui est entré dans l\'écran se dessine',
        apresLaPause, 'aussitôt : ' + aussitot);
    r.verifie('et c\'est bien la photo qui servait pendant le geste (l\'objet n\'y était pas encore)', !aussitot);
    await page.mouse.up();

    // À la molette, qui n'a pas de relâcher
    await page.evaluate(() => { zoom = 1; panX = 0; panY = 0; draw(); });
    await page.mouse.move(centre[0], centre[1]);
    for (let i = 0; i < 6; i++) { await page.mouse.wheel(-25, 0); await image2(); }
    const molettePhoto = await page.evaluate(() => !!vueFigee && vueFigee.recopies > 0);
    await page.waitForTimeout(400);
    r.verifie('à la molette aussi, la vue glisse par la photo', molettePhoto);
    r.verifie('la molette arrêtée, l\'objet entré dans l\'écran se dessine', await estRouge(-80, 420));
    r.egal('la molette arrêtée, l\'image est celle d\'un dessin complet', await ecartAuDessinComplet(), 0);

    // =====================================================================
    // 5. UN GRAND SAUT REPEINT SANS ATTENDRE
    // =====================================================================
    await page.evaluate(() => { zoom = 1; panX = -500; panY = 0; draw(); });
    await page.mouse.move(centre[0] - 300, centre[1]);
    await page.mouse.down();
    await page.mouse.move(centre[0] - 290, centre[1]); await image2();
    await page.mouse.move(centre[0] - 280, centre[1]); await image2();
    await page.mouse.move(centre[0] + 420, centre[1]); await image2();
    r.verifie('plus de la moitié de l\'écran découverte : on repeint tout de suite',
        await estRouge(-80, 420), await page.evaluate(() => JSON.stringify({ panX, vue: vueFigee && vueFigee.panX })));
    await page.mouse.up();

    // =====================================================================
    // 6. LE PINCEMENT FINIT SUR UN DESSIN COMPLET
    // =====================================================================
    await page.evaluate(() => { zoom = 1; panX = 0; panY = 0; setMode('pointer'); draw(); });
    const cdp = await context.newCDPSession(page);
    const doigts = (a, b) => [{ x: a[0], y: a[1], id: 1 }, { x: b[0], y: b[1], id: 2 }];
    let a = [centre[0] - 60, centre[1]], b = [centre[0] + 60, centre[1]];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: doigts(a, b) });
    await image2();
    for (let i = 1; i <= 8; i++) {
        a = [centre[0] - 60 - i * 4, centre[1]]; b = [centre[0] + 60 + i * 4, centre[1]];
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: doigts(a, b) });
        await image2();
    }
    const zoomPince = await page.evaluate(() => zoom);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(30);
    r.verifie('le pincement a bien zoomé', zoomPince > 1.1, 'zoom ' + zoomPince);
    r.egal('les doigts levés, l\'image est celle d\'un dessin complet', await ecartAuDessinComplet(), 0);

    r.egal('aucune erreur de page', erreurs.length, 0, erreurs.slice(0, 3).join(' | '));
    await context.close();
    return r.bilan();
};
