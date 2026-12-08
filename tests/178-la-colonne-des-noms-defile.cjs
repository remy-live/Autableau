// Chapitre 178 — LA COLONNE DES NOMS DÉFILE QUAND ELLE NE TIENT PAS
//
//   « Quand on met les noms dans la colonne, on n'a pas accès aux éléments
//     du bas. »
//
// Mesuré avant la correction : vingt-cinq instruments en une seule colonne
// de noms, 885 pixels de haut posés à 80 pixels du bord. Sur un écran de 800
// ou de 768, la règle, l'équerre, le rapporteur et le compas tombaient sous
// la bande du bas et sous le bord de l'écran — visibles nulle part,
// atteignables par rien. Ce chapitre garde :
//   1. que la colonne dépliée s'arrête au-dessus de la bande du bas ;
//   2. que CHAQUE instrument s'atteint — au doigt, à la souris : il est sous
//      le pointeur une fois amené dans la liste ;
//   3. que la roulette fait défiler la liste ;
//   4. que la liste dit qu'elle défile : le bord qui cache encore des
//      instruments s'estompe, celui qui n'en cache plus reste net ;
//   5. que la place suit les bandes et l'écran : bandes rentrées, la liste
//      gagne leur hauteur ; écran réduit, elle se remesure ;
//   6. qu'en icônes, et sur un grand écran où tout tient, rien ne change.
const { creerRapport, ouvrirApp, APP_URL } = require('./harness.cjs');

const MESURE = () => {
    const barre = document.getElementById('system-toolbar-main');
    const w = barre && barre.querySelector('.cwrap');
    const bande = document.getElementById('bande-bas');
    if (!w) return null;
    const rb = barre.getBoundingClientRect();
    const rbande = bande ? bande.getBoundingClientRect() : null;
    return {
        bas: Math.round(rb.bottom),
        bandeHaut: rbande ? Math.round(rbande.top) : null,
        ecran: window.innerHeight,
        place: w.clientHeight,
        contenu: w.scrollHeight,
        haut: w.scrollTop,
        defile: w.classList.contains('cwrap-defile'),
        plusHaut: w.classList.contains('plus-haut'),
        plusBas: w.classList.contains('plus-bas'),
        masque: getComputedStyle(w).maskImage || getComputedStyle(w).webkitMaskImage || 'none',
        borne: w.style.maxHeight
    };
};

// Chaque instrument visible est amené dans la liste, puis l'on regarde ce
// qui est VRAIMENT sous le pointeur en son milieu : c'est ce que le doigt
// toucherait. Un bouton dessiné sous la bande serait « dans la page » et
// pourtant intouchable.
const ATTEINTS = () => {
    const w = document.querySelector('#system-toolbar-main .cwrap');
    const boutons = [...w.querySelectorAll(':scope > button')]
        .filter(b => getComputedStyle(b).display !== 'none' && b.getBoundingClientRect().height > 2);
    const manques = [];
    boutons.forEach(b => {
        b.scrollIntoView({ block: 'nearest' });
        const r = b.getBoundingClientRect();
        const sous = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (!(sous && (sous === b || b.contains(sous)))) {
            manques.push((b.dataset.nomColonne || b.title || '?') + ' → '
                + (sous ? (sous.id || sous.className) : 'rien'));
        }
    });
    w.scrollTop = 0;
    return { combien: boutons.length, manques };
};

async function ouvrir(browser, largeur, hauteur) {
    const { context, page, erreurs } = await ouvrirApp(browser, { viewport: { width: largeur, height: hauteur } });
    await page.goto(APP_URL + '?disposition=nouvelle');
    await page.waitForFunction(() => window.PluginManager && Object.keys(PluginManager.plugins).length > 50,
        { timeout: 20000 });
    await page.waitForTimeout(1200);
    // Ce que l'accueil pose par-dessus la page n'est pas le sujet ici : on
    // l'écarte, pour que « ce qui est sous le pointeur » parle de la colonne.
    await page.evaluate(() => document.querySelectorAll('#premier-ecran, #demo-invite, .modal-backdrop')
        .forEach(e => e.remove()));
    return { context, page, erreurs };
}

module.exports = async function (browser) {
    const r = creerRapport('La colonne des noms défile quand elle ne tient pas');

    for (const [L, H] of [[1280, 800], [1024, 768]]) {
        const { context, page, erreurs } = await ouvrir(browser, L, H);
        const icones = await page.evaluate(MESURE);
        await page.evaluate(() => { if (!window.laColonneEstDepliee()) window.basculerLaColonneDepliee(); });
        await page.waitForTimeout(500);
        const d = await page.evaluate(MESURE);

        // 1. ELLE S'ARRÊTE AU-DESSUS DE LA BANDE.
        r.verifie(`${L}×${H} : dépliée, la colonne s'arrête au-dessus de la bande du bas`,
            d.bas <= d.bandeHaut, `bas=${d.bas} bande=${d.bandeHaut}`);
        r.verifie(`${L}×${H} : et elle a plus d'instruments que de place, donc elle défile`,
            d.defile && d.contenu > d.place, JSON.stringify(d));

        // 2. CHAQUE INSTRUMENT S'ATTEINT.
        const a = await page.evaluate(ATTEINTS);
        r.verifie(`${L}×${H} : une vingtaine d'instruments à atteindre`, a.combien >= 20, String(a.combien));
        r.egal(`${L}×${H} : chacun est sous le pointeur une fois amené dans la liste`, a.manques, []);

        // 4. LE BORD QUI CACHE S'ESTOMPE.
        const debut = await page.evaluate(MESURE);
        r.egal(`${L}×${H} : en haut de la liste, seul le bord du bas s'estompe`,
            [debut.plusHaut, debut.plusBas, debut.masque !== 'none'], [false, true, true]);

        // 3. LA ROULETTE LA FAIT DÉFILER.
        const rc = await page.evaluate(() => {
            const x = document.querySelector('#system-toolbar-main .cwrap').getBoundingClientRect();
            return { x: x.left + x.width / 2, y: x.top + x.height / 2 };
        });
        await page.mouse.move(rc.x, rc.y);
        await page.mouse.wheel(0, 3000);
        await page.waitForTimeout(400);
        const fin = await page.evaluate(MESURE);
        r.verifie(`${L}×${H} : la roulette fait défiler la liste jusqu'au bout`,
            fin.haut > 0 && fin.haut + fin.place >= fin.contenu - 1, JSON.stringify(fin));
        r.egal(`${L}×${H} : au bout, c'est le bord du haut qui s'estompe, plus celui du bas`,
            [fin.plusHaut, fin.plusBas], [true, false]);

        // 5. LES BANDES RENTRÉES DONNENT LEUR PLACE.
        await page.evaluate(() => window.rentrerLesBandes(true));
        await page.waitForTimeout(900);
        const rentrees = await page.evaluate(MESURE);
        r.verifie(`${L}×${H} : bandes rentrées, la liste gagne de la place`,
            rentrees.place > d.place + 30, `${d.place} → ${rentrees.place}`);
        r.verifie(`${L}×${H} : et ne sort toujours pas de l'écran`,
            rentrees.bas <= rentrees.ecran, `bas=${rentrees.bas} écran=${rentrees.ecran}`);
        await page.evaluate(() => window.rentrerLesBandes(false));
        await page.waitForTimeout(900);

        // 5 bis. ET L'ÉCRAN QUI RAPETISSE AUSSI. Une fenêtre qu'on réduit,
        // un projecteur qui change de définition : la borne se remesure.
        await page.setViewportSize({ width: L, height: H - 100 });
        await page.waitForTimeout(600);
        const petit = await page.evaluate(MESURE);
        r.verifie(`${L}×${H - 100} : l'écran rapetisse, la colonne s'arrête toujours au-dessus de la bande`,
            petit.bas <= petit.bandeHaut && petit.place < d.place,
            `bas=${petit.bas} bande=${petit.bandeHaut} place ${d.place} → ${petit.place}`);
        await page.setViewportSize({ width: L, height: H });
        await page.waitForTimeout(600);

        // 6. EN ICÔNES, RIEN NE CHANGE.
        await page.evaluate(() => window.basculerLaColonneDepliee());
        await page.waitForTimeout(500);
        const retour = await page.evaluate(MESURE);
        r.egal(`${L}×${H} : repliée, plus de borne ni de défilement`,
            [retour.borne, retour.defile, retour.plusHaut, retour.plusBas], ['', false, false, false]);
        r.egal(`${L}×${H} : et la colonne d'icônes retrouve sa hauteur d'avant`, retour.bas, icones.bas);

        r.verifie(`${L}×${H} : aucune erreur JS`, erreurs.length === 0, erreurs.join(' | '));
        await context.close();
    }

    // SUR UN GRAND ÉCRAN, TOUT TIENT : pas de défilement, pas de fondu — une
    // liste qui s'estompe alors qu'elle est entière ferait chercher ce qui
    // n'existe pas.
    {
        const { context, page, erreurs } = await ouvrir(browser, 1920, 1080);
        await page.evaluate(() => { if (!window.laColonneEstDepliee()) window.basculerLaColonneDepliee(); });
        await page.waitForTimeout(500);
        const g = await page.evaluate(MESURE);
        r.egal('1920×1080 : tout tient, rien ne défile ni ne s\'estompe',
            [g.defile, g.plusHaut, g.plusBas, g.masque], [false, false, false, 'none']);
        r.verifie('1920×1080 : et la colonne reste au-dessus de la bande', g.bas <= g.bandeHaut,
            `bas=${g.bas} bande=${g.bandeHaut}`);
        await page.evaluate(() => window.basculerLaColonneDepliee());
        r.verifie('1920×1080 : aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
        await context.close();
    }

    return r.bilan();
};
