// Chapitre 167 — LE SURVOL NE REPEINT QUE CE QUI CHANGE
//
// Chaque frisson de la souris au-dessus du tableau le repeignait en entier :
// sur une séance chargée, trois cents millisecondes par pixel parcouru, pour
// une image identique à la précédente. Le pointeur ne change l'image qu'en
// deux choses quand rien n'est appuyé : le halo de l'objet survolé, et le
// point fantôme de l'aimant. Tant qu'aucun des deux ne bouge, on ne repeint
// pas.
//
// Ce qu'on contrôle :
//   1. au-dessus du vide, la souris ne repeint rien ;
//   2. arriver sur un trait, puis le quitter, repeint (le halo paraît, puis
//      s'en va) ; glisser LE LONG du même trait, non ;
//   3. avec l'aimant, le fantôme suit le pointeur de carreau en carreau ;
//   4. pour les outils qui montrent un aperçu (un segment qu'on tire),
//      l'aperçu suit le pointeur, comme avant ;
//   5. dans tous les cas, l'écran est celui qu'un dessin complet montrerait ;
//   6. et chercher l'objet survolé écarte d'abord les traits par leur boîte.
const { creerRapport, ouvrirApp } = require('./harness.cjs');

module.exports = async function (browser) {
    const r = creerRapport('Le survol ne repeint que ce qui change');
    const { page, erreurs, context } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
    await page.waitForTimeout(1200);

    await page.evaluate(() => {
        clearBoardAndPages(); zoom = 1; panX = 0; panY = 0;
        magnetMode = false;
        // Un trait horizontal bien épais, en y = 300, de 400 à 800.
        freehands.push({ id: nextId++, color: '#2d3436', width: 8, z: globalZ++,
            points: Array.from({ length: 41 }, (_, k) => ({ x: 400 + k * 10, y: 300 })) });
        saveState(); setMode('pointer'); draw();
        // On compte les dessins demandés.
        window.__dessins = 0;
        const vrai = window.draw;
        window.draw = function () { window.__dessins++; return vrai.apply(this, arguments); };
        window.__vraiDraw = vrai;
    });
    const vers = (x, y) => page.evaluate(([x, y]) => {
        const b = canvas.getBoundingClientRect();
        return [b.left + x, b.top + y];
    }, [x, y]);
    const image = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
    const parcourir = async (points) => {
        const avant = await page.evaluate(() => window.__dessins);
        for (const [x, y] of points) { const [cx, cy] = await vers(x, y); await page.mouse.move(cx, cy); await image(); }
        return (await page.evaluate(() => window.__dessins)) - avant;
    };
    const ecartAuDessinComplet = () => page.evaluate(() => {
        const avant = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        window.__vraiDraw();
        const apres = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        let n = 0;
        for (let i = 0; i < avant.length; i += 4) {
            if (Math.abs(avant[i] - apres[i]) > 3 || Math.abs(avant[i + 1] - apres[i + 1]) > 3
                || Math.abs(avant[i + 2] - apres[i + 2]) > 3) n++;
        }
        return n;
    });
    const ligne = (x0, x1, y, n = 12) => Array.from({ length: n }, (_, k) => [x0 + (x1 - x0) * k / (n - 1), y]);

    // =====================================================================
    // 1. AU-DESSUS DU VIDE, RIEN
    // =====================================================================
    await parcourir([[200, 600]]);
    const vide = await parcourir(ligne(200, 600, 600, 20));
    r.verifie('au-dessus du vide, vingt pas de souris ne repeignent rien', vide === 0, vide + ' dessin(s)');
    r.egal('… et l\'écran est juste', await ecartAuDessinComplet(), 0);

    // =====================================================================
    // 2. LE HALO PARAÎT, RESTE, S'EN VA
    // =====================================================================
    const arrivee = await parcourir([[500, 300]]);
    r.verifie('arriver sur le trait repeint (le halo paraît)', arrivee >= 1
        && await page.evaluate(() => hoveredObj && hoveredObj.type === 'freehand'), arrivee + ' dessin(s)');
    const leLong = await parcourir(ligne(510, 700, 300, 10));
    r.verifie('glisser le long du même trait ne repeint pas', leLong === 0, leLong + ' dessin(s)');
    r.egal('… et l\'écran montre le halo comme un dessin complet', await ecartAuDessinComplet(), 0);
    // Un dessin venu d'ailleurs — ici, du code qui oublie le survol — fait
    // oublier ce que l'écran montrait : la souris suivante repeint.
    await page.evaluate(() => { hoveredObj = null; window.__vraiDraw(); });
    await parcourir([[705, 300]]);
    r.egal('après un dessin venu d\'ailleurs, la souris suivante remet le halo', await ecartAuDessinComplet(), 0);
    const depart = await parcourir([[500, 500]]);
    r.verifie('quitter le trait repeint (le halo s\'en va)', depart >= 1, depart + ' dessin(s)');
    r.egal('… et le halo est bien parti', await ecartAuDessinComplet(), 0);

    // À la gomme, le halo est rouge : même règle.
    await page.evaluate(() => setMode('eraser'));
    await parcourir([[300, 500]]);
    const gomme = await parcourir([[500, 300], [520, 300], [540, 300]]);
    r.verifie('à la gomme : un seul dessin pour arriver sur le trait et le longer', gomme === 1, gomme + ' dessin(s)');
    r.egal('… et l\'écran montre le halo rouge comme un dessin complet', await ecartAuDessinComplet(), 0);

    // =====================================================================
    // 3. LE FANTÔME DE L'AIMANT SUIT LE POINTEUR
    // =====================================================================
    await page.evaluate(() => {
        setMode('pointer'); magnetMode = true;
        currentBgIndex = backgrounds.indexOf('carreau'); window.__vraiDraw();
    });
    await parcourir([[150, 650]]);
    const pas = await parcourir(ligne(150, 450, 650, 16));
    r.verifie('aimant actif sur du quadrillage : le fantôme suit, on repeint en chemin', pas >= 3, pas + ' dessin(s)');
    r.egal('… et le fantôme est là où un dessin complet le mettrait', await ecartAuDessinComplet(), 0);

    // =====================================================================
    // 4. UN APERÇU SOUS LE POINTEUR SE REPEINT À CHAQUE PAS
    // =====================================================================
    await page.evaluate(() => { magnetMode = false; currentBgIndex = 0; setMode('segment'); window.__vraiDraw(); });
    const [sx, sy] = await vers(200, 150);
    await page.mouse.click(sx, sy);
    await image();
    await parcourir(ligne(300, 600, 160, 8));
    r.egal('un segment qu\'on tire : l\'aperçu suit le pointeur jusqu\'au bout', await ecartAuDessinComplet(), 0);
    await page.keyboard.press('Escape');

    // =====================================================================
    // 5. CHERCHER CE QU'ON SURVOLE NE COÛTE PRESQUE RIEN
    // =====================================================================
    // Chaque trait est d'abord jugé sur sa boîte ; seuls ceux dont la boîte
    // touche le pointeur sont mesurés segment par segment.
    const prise = await page.evaluate(() => {
        clearBoardAndPages(); zoom = 1; panX = 0; panY = 0;
        // Un long trait de deux points seulement : aucune extrémité près du
        // pointeur, et pourtant il passe dessous.
        const long = { id: nextId++, color: '#000', width: 4, z: globalZ++, points: [{ x: 100, y: 100 }, { x: 900, y: 500 }] };
        freehands.push(long);
        const dessus = findObjectAt(500, 300);
        const aCote = findObjectAt(500, 340);
        // Un trait tout plat : sa boîte n'a pas d'épaisseur, la marge de prise
        // si. Viser juste au-dessus doit le prendre.
        const plat = { id: nextId++, color: '#000', width: 4, z: globalZ++, points: [{ x: 100, y: 700 }, { x: 900, y: 700 }] };
        freehands.push(plat);
        const auBord = findObjectAt(500, 704);
        const plat_ok = !!auBord && auBord.id === plat.id;
        for (let i = 0; i < 5000; i++) {
            const pts = []; for (let k = 0; k < 40; k++) pts.push({ x: (i % 70) * 15 + k, y: 2000 + Math.floor(i / 70) * 10 + (k % 3) });
            freehands.push({ id: nextId++, points: pts, color: '#000', width: 3, z: globalZ++ });
        }
        const med = a => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
        const cherche = [], mesure = [];
        for (let j = 0; j < 7; j++) {
            let t0 = performance.now(); findObjectAt(500, 1500 + j); cherche.push(performance.now() - t0);
            // Ce que coûterait la mesure de chaque segment de chaque trait.
            t0 = performance.now(); let n = 0;
            for (const f of freehands) for (let k = 1; k < f.points.length; k++)
                if (distToSegment(500, 1500 + j, f.points[k - 1].x, f.points[k - 1].y, f.points[k].x, f.points[k].y) < 5) n++;
            mesure.push(performance.now() - t0);
        }
        const trouve = findObjectAt(500, 300);
        return { plat: plat_ok, dessus: dessus && dessus.id === long.id, aCote: aCote === null || aCote.id !== long.id,
                 encore: trouve && trouve.id === long.id, cherche: med(cherche), mesure: med(mesure) };
    });
    r.verifie('un long trait se prend au milieu, loin de ses deux points', prise.dessus && prise.encore, JSON.stringify(prise));
    r.verifie('… et pas à côté', prise.aCote);
    r.verifie('un trait tout plat se prend juste au-dessus, dans sa marge de prise', prise.plat);
    r.verifie('parmi cinq mille traits, chercher ce qu\'on survole coûte moins du tiers de tout mesurer',
        prise.cherche * 3 < prise.mesure, JSON.stringify(prise));

    r.egal('aucune erreur de page', erreurs.length, 0, erreurs.slice(0, 3).join(' | '));
    await context.close();
    return r.bilan();
};
