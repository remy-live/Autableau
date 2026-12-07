// Chapitre 164 — LA GOMME FROTTE
//
// « Pour la gomme il faut les deux je pense : mais la gomme finalement ne va
// que cacher si on frotte, non, car on est sur du vectoriel ? »
//
// Les deux, donc :
//   - UN CLIC efface l'objet touché, entier, comme avant ;
//   - FROTTER coupe les traits à main levée là où la gomme passe. Le trait est
//     une suite de points : on retire ceux qui sont sous la gomme, et ce qui
//     reste de part et d'autre devient deux traits. Rien n'est caché sous du
//     blanc : ce qui est gommé n'existe plus, ni à l'écran, ni dans le
//     fichier, ni dans l'export.
//
// Frotter ne touche qu'aux traits à main levée (crayon, surligneur). Une
// figure, un texte, une image ne se coupent pas en morceaux : on les efface
// d'un clic.
const { creerRapport, ouvrirApp } = require('./harness.cjs');

module.exports = async function (browser) {
    const r = creerRapport('La gomme frotte');
    const { page, erreurs, context } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
    await page.waitForTimeout(1200);

    // Le tableau à l'échelle 1, sans décalage : une coordonnée d'écran est
    // une coordonnée du tableau.
    const repartir = () => page.evaluate(() => {
        clearBoardAndPages(); zoom = 1; panX = 0; panY = 0;
        saveState(); draw();
    });
    const vers = (x, y) => page.evaluate(([x, y]) => {
        const b = canvas.getBoundingClientRect();
        return [b.left + x, b.top + y];
    }, [x, y]);
    const glisser = async (de, a, pas = 12) => {
        const [x0, y0] = await vers(de[0], de[1]);
        const [x1, y1] = await vers(a[0], a[1]);
        await page.mouse.move(x0, y0); await page.mouse.down();
        for (let s = 1; s <= pas; s++) await page.mouse.move(x0 + (x1 - x0) * s / pas, y0 + (y1 - y0) * s / pas);
        await page.mouse.up();
        await page.waitForTimeout(150);
    };
    const cliquer = async (x, y) => {
        const [cx, cy] = await vers(x, y);
        await page.mouse.click(cx, cy);
        await page.waitForTimeout(150);
    };
    const traits = () => page.evaluate(() => freehands.map(f => {
        const xs = f.points.map(p => p.x);
        return { id: f.id, x0: Math.round(Math.min(...xs)), x1: Math.round(Math.max(...xs)), n: f.points.length,
                 debut: !!f.arrowStart, fin: !!f.arrowEnd, couleur: f.color };
    }).sort((a, b) => a.x0 - b.x0));
    const gomme = () => page.evaluate(() => setMode('eraser'));
    // Un trait horizontal de 200 à 600, en y = 300, posé comme le crayon le pose
    const tracer = async (y = 300, reglage = {}) => {
        await page.evaluate((reglage) => { setMode(reglage.surligneur ? 'highlighter' : 'freehand'); }, reglage);
        await glisser([200, y], [600, y], 20);
        if (reglage.fleches) await page.evaluate(() => {
            const f = freehands[freehands.length - 1]; f.arrowStart = true; f.arrowEnd = true; saveState();
        });
    };

    // =====================================================================
    // 1. FROTTER EN TRAVERS COUPE LE TRAIT EN DEUX, POUR DE VRAI
    // =====================================================================
    await repartir();
    await tracer(300, { fleches: true });
    const avant = await traits();
    r.egal('le trait de départ est là, d\'un seul tenant', avant.length, 1);
    await gomme();
    // En x = 410 : entre deux points du trait (un tous les vingt pixels), pour
    // voir que la coupure tombe au bord de la gomme, et non au point le plus
    // proche — sinon chaque coup de gomme mordrait jusqu'à vingt pixels de
    // trop.
    await glisser([410, 250], [410, 350]);
    const coupe = await traits();
    const portee = 12 + (await page.evaluate(() => freehands[0] ? freehands[0].width || 2 : 2)) / 2;
    r.egal('frotter en travers coupe le trait en deux morceaux', coupe.length, 2, JSON.stringify(coupe));
    if (coupe.length === 2) {
        r.verifie('la coupure tombe au bord de la gomme, à quelques pixels près, des deux côtés',
            coupe[0].x0 <= 202 && coupe[0].x1 <= 410 - portee && coupe[0].x1 >= 410 - portee - 7
            && coupe[1].x0 >= 410 + portee && coupe[1].x0 <= 410 + portee + 7 && coupe[1].x1 >= 598,
            JSON.stringify({ coupe, portee }));
        r.verifie('ce qui est gommé n\'existe plus : aucun point sous la gomme',
            await page.evaluate((portee) => freehands.every(f => f.points.every(p => Math.abs(p.x - 410) > portee - 0.01)), portee));
        r.egal('chaque morceau garde sa couleur', coupe[0].couleur === avant[0].couleur && coupe[1].couleur === avant[0].couleur, true);
        r.egal('la flèche de départ reste au début, celle d\'arrivée à la fin',
            [coupe[0].debut, coupe[0].fin, coupe[1].debut, coupe[1].fin], [true, false, false, true]);
        r.verifie('les deux morceaux ont chacun leur identifiant',
            coupe[0].id !== coupe[1].id);
    }

    // Une seule étape d'annulation pour tout le geste
    await page.evaluate(() => undo());
    await page.waitForTimeout(150);
    r.egal('« Annuler » rend le trait entier, d\'un seul coup', (await traits()).length, 1);
    await page.evaluate(() => redo());
    await page.waitForTimeout(150);
    r.egal('« Refaire » le recoupe', (await traits()).length, 2);

    // =====================================================================
    // 2. FROTTER TOUT LE LONG L'EFFACE ENTIER ; LE BOUT, SEULEMENT LE BOUT
    // =====================================================================
    await repartir();
    await tracer(300);
    await gomme();
    await glisser([520, 300], [620, 300]);
    const bout = await traits();
    r.verifie('frotter le bout raccourcit le trait, sans le couper en deux',
        bout.length === 1 && bout[0].x0 <= 202 && bout[0].x1 < 515 && bout[0].x1 > 470, JSON.stringify(bout));
    await glisser([180, 300], [530, 300], 30);
    r.egal('frotter tout le long l\'efface entier', (await traits()).length, 0);

    // =====================================================================
    // 3. UN CLIC EFFACE L'OBJET ENTIER, COMME AVANT
    // =====================================================================
    await repartir();
    await tracer(300);
    await gomme();
    await cliquer(400, 300);
    r.egal('un clic sur un trait l\'efface entier', (await traits()).length, 0);
    await page.evaluate(() => undo());
    r.egal('… et « Annuler » le rend', (await traits()).length, 1);

    // =====================================================================
    // 4. FROTTER NE COUPE QUE LES TRAITS À MAIN LEVÉE
    // =====================================================================
    await repartir();
    const figures = await page.evaluate(() => {
        const a = { id: nextId++, x: 200, y: 450 }, b = { id: nextId++, x: 600, y: 450 };
        points.push(a, b);
        segments.push({ id: nextId++, p1_id: a.id, p2_id: b.id, color: '#000', width: 2 });
        texts.push({ id: nextId++, x: 380, y: 520, content: 'TEXTE', color: '#000', fontSize: 30, z: globalZ++ });
        saveState(); draw();
        return { seg: segments.length, txt: texts.length };
    });
    await tracer(300, { surligneur: true });
    await gomme();
    await glisser([400, 250], [400, 560], 24);
    const apres = await page.evaluate(() => ({ seg: segments.length, txt: texts.length, pts: points.length }));
    r.egal('une figure et un texte traversés en frottant restent entiers', apres, { seg: figures.seg, txt: figures.txt, pts: 2 });
    r.egal('le surligneur, lui, se coupe comme le crayon', (await traits()).length, 2);

    // Un trait verrouillé ne se coupe pas
    await repartir();
    await tracer(300);
    await page.evaluate(() => { freehands[0].locked = true; saveState(); });
    await gomme();
    await glisser([400, 250], [400, 350]);
    r.egal('un trait verrouillé ne se coupe pas', (await traits()).length, 1);

    // =====================================================================
    // 5. ÇA SE RELIT : LE FICHIER NE GARDE QUE CE QUI RESTE
    // =====================================================================
    await repartir();
    await tracer(300);
    await gomme();
    await glisser([400, 250], [400, 350]);
    const relu = await page.evaluate(() => {
        syncPage();
        const s = JSON.parse(JSON.stringify(stateForStorage()));
        const p = s.pages[s.currentPageIndex || 0] || s.pages[0];
        return p.freehands.length + ' traits, ' + p.freehands.reduce((n, f) => n + f.points.filter(q => Math.abs(q.x - 400) <= 10).length, 0) + ' point sous la gomme';
    });
    r.egal('l\'enregistrement contient les deux morceaux, et rien de ce qui est gommé', relu, '2 traits, 0 point sous la gomme');

    r.egal('aucune erreur de page', erreurs.length, 0, erreurs.slice(0, 3).join(' | '));
    await context.close();
    return r.bilan();
};
