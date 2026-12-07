// LE HAUT INTÉGRÉ, LE CURSEUR DU ZOOM, LA COLONNE RÉDUITE
//
//   « Intègre mieux les boutons de la barre du haut : là, on dirait des
//     choses rajoutées. Et pour le zoom, quand on clique dessus, j'aimerais
//     avoir un slider. Et quand on minimise la barre d'outils, elle se cache
//     dans un bloc en bas à gauche, caché par la barre d'outils du bas. »
//
// Ce chapitre garde :
//   1. que les boutons du haut ont l'habit de la bande — ni cadre, ni ombre,
//      ni fond au repos — tant que la bande est là, et que le coin reprend son
//      cadre quand il flotte de nouveau sur le tableau ;
//   2. qu'un appui sur « 100 % » ouvre le curseur, AU-DESSUS du bouton, et
//      qu'il fait vraiment zoomer ; qu'il se referme ailleurs, au second
//      appui, et quand la bande se rentre ;
//   3. que le curseur dit le vrai grossissement après un zoom sur sélection ;
//   4. que la colonne réduite se rouvre depuis la bande — pas depuis un bloc
//      au coin —, y compris après un rechargement.
const { creerRapport, ouvrirApp, APP_URL } = require('./harness.cjs');

const HABIT = (sel) => {
    const e = document.querySelector(sel);
    if (!e || !e.getClientRects().length) return null;
    const cs = getComputedStyle(e);
    return {
        ombre: cs.boxShadow,
        cadre: cs.borderTopWidth,
        fond: cs.backgroundColor
    };
};

module.exports = async function (browser) {
    const r = creerRapport('Le haut intégré, le zoom, la colonne');
    const { context, page, erreurs } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
    await page.goto(APP_URL + '?disposition=nouvelle');
    await page.waitForFunction(() => !!document.getElementById('bande-bas'), { timeout: 20000 });
    await page.waitForTimeout(1300);

    // =====================================================================
    // 1. LES BOUTONS DU HAUT ONT L'HABIT DE LA BANDE
    // =====================================================================
    const nu = { ombre: 'none', cadre: '0px', fond: 'rgba(0, 0, 0, 0)' };
    for (const [nom, sel] of [['la classe', '#classe-pastille'], ['l’emploi du temps', '#classe-edt'],
        ['le plein écran', '#btn-ecran-plein']]) {
        r.egal(nom + ' : ni cadre, ni ombre, ni fond au repos', await page.evaluate(HABIT, sel), nu);
    }
    // Un filet les sépare de ce qu'on lit, comme les zones du bas.
    const filets = await page.evaluate(() => ['#classe-boite', '#barre-ecran'].map(s => {
        const cs = getComputedStyle(document.querySelector(s), '::before');
        return cs.content !== 'none' && cs.width === '1px';
    }));
    r.egal('un filet avant les boutons de la classe et avant le plein écran', filets, [true, true]);
    // Et la zone qu'on touche ne rétrécit pas : un doigt n'est pas une souris.
    const tailles = await page.evaluate(() => ['#classe-pastille', '#classe-edt', '#btn-ecran-plein']
        .map(s => Math.round(document.querySelector(s).getBoundingClientRect().width)));
    r.verifie('chacun garde au moins trente-deux pixels sous le doigt',
        tailles.every(t => t >= 32), JSON.stringify(tailles));
    // Bandes rentrées, le coin flotte sur le tableau : il reprend son cadre,
    // sans lequel on ne le verrait plus au-dessus d'un PDF.
    await page.evaluate(() => window.rentrerLesBandes(true));
    await page.waitForTimeout(300);
    const flotte = await page.evaluate(HABIT, '#btn-ecran-plein');
    r.verifie('bandes rentrées, le plein écran reprend son cadre',
        !!flotte && flotte.cadre !== '0px' && flotte.ombre !== 'none', JSON.stringify(flotte));
    await page.evaluate(() => window.rentrerLesBandes(false));
    await page.waitForTimeout(300);

    // =====================================================================
    // 2. LE CURSEUR DU ZOOM, AU-DESSUS DU « 100 % »
    // =====================================================================
    const bouton = await page.evaluate(() => {
        const b = document.querySelector('#bande-bas [data-instrument="btn-zoom-toggle"]');
        const r = b.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, haut: r.top };
    });
    await page.mouse.click(bouton.x, bouton.y);
    await page.waitForTimeout(400);
    const ouvert = await page.evaluate(() => {
        const b = document.getElementById('popup-zoom');
        const r = b.getBoundingClientRect();
        const c = document.getElementById('zoom-slider').getBoundingClientRect();
        return {
            vu: b.classList.contains('show') && b.getClientRects().length > 0
                && parseFloat(getComputedStyle(b).opacity) > 0.9,
            g: r.left, d: r.right, bas: r.bottom,
            curseurLarge: Math.round(c.width),
            haut: document.getElementById('bande-bas').getBoundingClientRect().top
        };
    });
    r.egal('un appui sur « 100 % » ouvre le curseur', ouvert.vu, true);
    r.verifie('posé au-dessus de la bande', ouvert.bas <= ouvert.haut, JSON.stringify(ouvert));
    r.verifie('à l’aplomb du bouton', ouvert.g <= bouton.x && bouton.x <= ouvert.d, JSON.stringify(ouvert));
    r.verifie('et le curseur a de la course', ouvert.curseurLarge >= 200, String(ouvert.curseurLarge));

    // Il fait zoomer pour de vrai : on le tire à la souris.
    const avant = await page.evaluate(() => zoom);
    const piste = await page.evaluate(() => {
        const c = document.getElementById('zoom-slider').getBoundingClientRect();
        return { y: c.top + c.height / 2, g: c.left, d: c.right };
    });
    await page.mouse.click(piste.g + (piste.d - piste.g) * 0.75, piste.y);
    await page.waitForTimeout(900);
    const apres = await page.evaluate(() => ({
        zoom,
        pastille: document.querySelector('#bande-bas [data-instrument="btn-zoom-toggle"]').textContent.trim(),
        ouvert: document.getElementById('popup-zoom').classList.contains('show')
    }));
    r.verifie('tirer le curseur grossit le tableau', apres.zoom > avant * 1.5, avant + ' → ' + apres.zoom);
    r.egal('la bande dit le nouveau grossissement', apres.pastille, Math.round(apres.zoom * 100) + '%');
    r.egal('et le curseur reste ouvert pendant qu’on le règle', apres.ouvert, true);

    // Un second appui le referme ; un clic ailleurs aussi ; et la bande qui
    // se rentre l'emporte, puisqu'il pointe sur elle.
    await page.mouse.click(bouton.x, bouton.y);
    await page.waitForTimeout(300);
    r.egal('un second appui le referme',
        await page.evaluate(() => document.getElementById('popup-zoom').classList.contains('show')), false);
    await page.mouse.click(bouton.x, bouton.y);
    await page.waitForTimeout(300);
    await page.mouse.click(700, 300);
    await page.waitForTimeout(300);
    r.egal('un clic sur le tableau le referme',
        await page.evaluate(() => document.getElementById('popup-zoom').classList.contains('show')), false);
    await page.mouse.click(bouton.x, bouton.y);
    await page.waitForTimeout(300);
    await page.evaluate(() => window.rentrerLesBandes(true));
    await page.waitForTimeout(300);
    r.egal('la bande rentrée l’emporte',
        await page.evaluate(() => document.getElementById('popup-zoom').classList.contains('show')), false);
    await page.evaluate(() => window.rentrerLesBandes(false));
    await page.waitForTimeout(300);

    // =====================================================================
    // 3. APRÈS UN ZOOM SUR SÉLECTION, LE CURSEUR DIT LE VRAI GROSSISSEMENT
    // =====================================================================
    await page.evaluate(() => { setMode('zoom-box'); });
    await page.mouse.move(500, 300);
    await page.mouse.down();
    await page.mouse.move(600, 360, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(800);
    const selection = await page.evaluate(() => ({
        zoom,
        curseur: Number(document.getElementById('zoom-slider').value),
        attendu: positionDuCurseur(zoom)
    }));
    r.verifie('le zoom sur sélection a grossi', selection.zoom > 2, String(selection.zoom));
    r.verifie('et le curseur est à la place de ce grossissement, pas au bout gauche',
        Math.abs(selection.curseur - selection.attendu) <= 2, JSON.stringify(selection));
    await page.evaluate(() => setMode('pointer'));

    // =====================================================================
    // 4. LA COLONNE RÉDUITE SE ROUVRE DEPUIS LA BANDE
    // =====================================================================
    await page.evaluate(() => document.querySelector('#system-toolbar-main .c-action.min').click());
    await page.waitForTimeout(500);
    const rangee = await page.evaluate(() => {
        const b = document.getElementById('bb-colonne');
        const r = b ? b.getBoundingClientRect() : null;
        const bande = document.getElementById('bande-bas').getBoundingClientRect();
        const quai = document.getElementById('dock');
        return {
            colonne: document.getElementById('system-toolbar-main').classList.contains('minimized'),
            bouton: !!b && b.getClientRects().length > 0,
            dansLaBande: !!b && !!b.closest('#bande-bas') && r.top >= bande.top && r.bottom <= bande.bottom,
            enTete: !!b && b.parentElement.firstElementChild === b,
            auQuai: !!quai && quai.getClientRects().length > 0
                && !!quai.querySelector('.dock-item[data-target-id="system-toolbar-main"]')
        };
    });
    r.egal('réduite, la colonne laisse un bouton dans la bande, en tête', rangee,
        { colonne: true, bouton: true, dansLaBande: true, enTete: true, auQuai: false });

    // Rechargé : elle revient réduite, et le bouton avec elle.
    //
    // LE STOCKAGE D'UNE PAGE « file:// » N'EST PAS TOUJOURS LE MÊME. Mesuré
    // sous la charge de la suite entière : une fois sur cinq environ, la page
    // rechargée voit un stockage vide — un second onglet de la même origine le
    // voit vide aussi, dix secondes durant —, et l'application, qui n'y trouve
    // aucune barre, rebâtit la colonne par défaut. C'est le navigateur de la
    // suite, pas la colonne. On le constate sur le stockage brut, on y remet
    // ce qui était écrit et l'on recharge ; le contrôle, lui, ne porte que
    // sur une page qui a bien lu une colonne réduite.
    const ecrit = await page.evaluate(() => localStorage.getItem('board_floating_toolbars'));
    const colonneReduiteEcrite = () => {
        try {
            const m = JSON.parse(localStorage.getItem('board_floating_toolbars') || '[]')
                .find(x => x.id === 'system-toolbar-main');
            return !!m && m.minimized === true;
        } catch (e) { return false; }
    };
    for (let essai = 0; essai < 3; essai++) {
        await page.reload();
        await page.waitForFunction(() => !!document.getElementById('bande-bas'), { timeout: 20000 });
        await page.waitForTimeout(1300);
        if (await page.evaluate(colonneReduiteEcrite)) break;
        await page.evaluate((v) => localStorage.setItem('board_floating_toolbars', v), ecrit);
    }
    const relue = await page.evaluate(() => ({
        colonne: document.getElementById('system-toolbar-main').classList.contains('minimized'),
        bouton: !!document.getElementById('bb-colonne')
            && document.getElementById('bb-colonne').getClientRects().length > 0,
        auQuai: !!document.querySelector('#dock .dock-item[data-target-id="system-toolbar-main"]')
    }));
    r.egal('rechargée, elle reste réduite et se rouvre toujours de la bande', relue,
        { colonne: true, bouton: true, auQuai: false });

    const ici = await page.evaluate(() => {
        const r = document.getElementById('bb-colonne').getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    await page.mouse.click(ici.x, ici.y);
    await page.waitForTimeout(500);
    const rouverte = await page.evaluate(() => ({
        colonne: document.getElementById('system-toolbar-main').classList.contains('minimized'),
        vue: document.getElementById('system-toolbar-main').getClientRects().length > 0,
        bouton: document.getElementById('bb-colonne').getClientRects().length > 0,
        presse: document.getElementById('bb-colonne').getAttribute('aria-pressed')
    }));
    // Le bouton ne s'efface plus : il est toujours là, et « annuler » ne
    // bouge jamais (chapitre 161).
    r.egal('un appui la rouvre ; le bouton reste, teinté', rouverte,
        { colonne: false, vue: true, bouton: true, presse: 'true' });

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
