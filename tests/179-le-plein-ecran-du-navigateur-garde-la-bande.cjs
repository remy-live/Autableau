// Chapitre 179 — LE PLEIN ÉCRAN DU NAVIGATEUR GARDE LA BANDE DU BAS
//
//   « La barre à droite y est toujours !!! Et idem pour les boutons en haut
//     à droite. »
//
// La projection avait été réglée — la bande du bas reste et porte la barre
// du document, la bande du haut s'efface, rien ne se dresse au bord droit
// (chapitre 176). La capture montrait l'AUTRE plein écran : celui du
// navigateur, le ⛶ du coin. Lui rentrait encore les DEUX bandes ; la barre
// du document, privée de bande, se dressait au bord droit, et le coin
// reprenait pages, projection et plein écran.
//
// Pour l'enseignant, ce sont deux boutons pour une seule chose — l'écran
// entier —, et une seule règle les gouverne. Ce chapitre garde, avec un VRAI
// plein écran demandé par le bouton :
//   1. que la bande du bas reste, avec la barre du document amarrée dedans,
//      même réglée « debout » ;
//   2. que la bande du haut s'efface, et avec elle la pastille de classe ;
//   3. que le coin ne garde que le plein écran — ni pages, ni projection ;
//   4. que des bandes rentrées à la main n'y dressent pas non plus la barre ;
//   5. que la rétraction automatique attend qu'on sorte de l'écran entier ;
//   6. qu'à la sortie, tout revient comme avant.
const { creerRapport, ouvrirApp, APP_URL, pdfA4 } = require('./harness.cjs');

const VU = () => {
    const bd = document.getElementById('bar-document');
    const r = bd.getBoundingClientRect();
    const haut = document.getElementById('bande-haut').getBoundingClientRect();
    const bas = document.getElementById('bande-bas').getBoundingClientRect();
    const coin = document.getElementById('barre-ecran');
    const classe = document.getElementById('classe-boite');
    return {
        plein: !!document.fullscreenElement,
        rentrees: document.body.classList.contains('bandes-rentrees'),
        hautVue: haut.bottom > 1,
        basVue: bas.top < innerHeight - 1,
        barre: {
            vue: bd.classList.contains('visible') && r.width > 2,
            debout: bd.classList.contains('vertical'),
            amarree: bd.classList.contains('amarree'),
            auBordDroit: r.width > 2 && innerWidth - r.right < 40 && r.height > r.width,
            dansLaBande: r.top >= bas.top - 1 && r.bottom <= bas.bottom + 1
        },
        coin: coin ? [...coin.children]
            .filter(e => getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 2)
            .map(e => e.id || e.className) : null,
        classeVue: !!(classe && getComputedStyle(classe).display !== 'none'
            && classe.getBoundingClientRect().width > 2)
    };
};

module.exports = async function (browser) {
    const r = creerRapport('Le plein écran du navigateur garde la bande du bas');
    const { context, page, erreurs } = await ouvrirApp(browser, { viewport: { width: 1425, height: 890 } });
    await page.goto(APP_URL + '?disposition=nouvelle');
    await page.waitForFunction(() => window.PluginManager && Object.keys(PluginManager.plugins).length > 50,
        { timeout: 20000 });
    await page.waitForTimeout(1200);
    await page.evaluate(() => document.querySelectorAll('#premier-ecran, #demo-invite, .modal-backdrop')
        .forEach(e => e.remove()));

    // Un PDF de sept pages, tenu en main, et le réglage « debout » allumé :
    // c'est l'état exact de la capture.
    await page.evaluate(async ({ octets }) => {
        await poserPdfFeuilletable(new File([new Uint8Array(octets)], 'poly.pdf', { type: 'application/pdf' }));
        await new Promise(k => setTimeout(k, 1400));
    }, { octets: Array.from(pdfA4(7)) });
    await page.evaluate(() => {
        setMode('pointer');
        selectedItems = [{ type: 'image', id: images[images.length - 1].id }];
        basculerLOrientationDeLaBarre(true);
        majBarreDocument();
    });
    await page.waitForTimeout(500);
    const avant = await page.evaluate(VU);
    r.egal('au départ : les deux bandes, la barre amarrée dans celle du bas',
        [avant.hautVue, avant.basVue, avant.barre.amarree], [true, true, true]);

    // =====================================================================
    // 1-3. LE PLEIN ÉCRAN, DEMANDÉ PAR SON BOUTON
    // =====================================================================
    await page.click('#btn-ecran-plein');
    await page.waitForTimeout(1200);
    const plein = await page.evaluate(VU);
    r.egal('le navigateur est bien en plein écran', plein.plein, true);
    r.egal('LA BANDE DU BAS RESTE — les bandes ne sont pas rentrées',
        [plein.rentrees, plein.basVue], [false, true]);
    r.egal('la barre du document y reste amarrée, couchée, même réglée « debout »',
        { vue: plein.barre.vue, amarree: plein.barre.amarree, debout: plein.barre.debout,
          dansLaBande: plein.barre.dansLaBande },
        { vue: true, amarree: true, debout: false, dansLaBande: true });
    r.egal('RIEN AU BORD DROIT', plein.barre.auBordDroit, false);
    r.egal('la bande du haut s\'efface', plein.hautVue, false);
    r.egal('et la pastille de classe avec elle', plein.classeVue, false);
    r.egal('LE COIN NE GARDE QUE LE PLEIN ÉCRAN — ni pages, ni projection',
        plein.coin, ['btn-ecran-plein']);

    // =====================================================================
    // 4. BANDES RENTRÉES À LA MAIN : TOUJOURS RIEN AU BORD DROIT
    // =====================================================================
    await page.evaluate(() => rentrerLesBandes(true));
    await page.waitForTimeout(600);
    const main = await page.evaluate(VU);
    r.egal('bandes rentrées à la main, la barre ne se dresse pas au bord droit',
        { debout: main.barre.debout, auBordDroit: main.barre.auBordDroit }, { debout: false, auBordDroit: false });
    await page.evaluate(() => rentrerLesBandes(false));
    await page.waitForTimeout(600);

    // =====================================================================
    // 5. LA RÉTRACTION AUTOMATIQUE ATTEND
    // =====================================================================
    //
    // « Les bandes se rentrent quand on écrit » : un trait au tableau les
    // rentrait — et la barre du document perdait sa bande au premier mot
    // écrit sur la page projetée.
    await page.evaluate(() => { tiroirsAuto = true; setMode('freehand'); });
    await page.mouse.move(700, 300);
    await page.mouse.down();
    await page.mouse.move(820, 360, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(600);
    r.egal('un trait au tableau ne rentre pas les bandes en plein écran',
        (await page.evaluate(VU)).rentrees, false);
    await page.evaluate(() => {
        setMode('pointer');
        selectedItems = [{ type: 'image', id: images[images.length - 1].id }];
        majBarreDocument();
    });

    // =====================================================================
    // 6. LA SORTIE REND TOUT
    // =====================================================================
    await page.evaluate(() => document.exitFullscreen());
    await page.waitForTimeout(1000);
    const sortie = await page.evaluate(VU);
    r.egal('à la sortie : les deux bandes, la barre amarrée, le coin au repos',
        { plein: sortie.plein, haut: sortie.hautVue, bas: sortie.basVue, amarree: sortie.barre.amarree,
          coin: sortie.coin },
        { plein: false, haut: true, bas: true, amarree: true, coin: avant.coin });
    r.egal('et la classe de l\'écran entier est tombée',
        await page.evaluate(() => document.body.classList.contains('ecran-entier')), false);
    // Hors plein écran, la rétraction automatique reprend son droit.
    await page.evaluate(() => setMode('freehand'));
    await page.mouse.move(700, 450);
    await page.mouse.down();
    await page.mouse.move(820, 500, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(600);
    r.egal('hors plein écran, le même trait rentre les bandes, comme réglé',
        (await page.evaluate(VU)).rentrees, true);
    await page.evaluate(() => { tiroirsAuto = false; rentrerLesBandes(false); basculerLOrientationDeLaBarre(false); });

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
