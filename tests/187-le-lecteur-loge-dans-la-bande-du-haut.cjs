// Chapitre 187 — LE LECTEUR LOGÉ DANS LA BANDE DU HAUT
//
//   « Le lecteur est un peu caché par la barre, penses-tu qu'on peut
//     l'intégrer dans la barre du haut ou du bas ? »
//
// Dans la nouvelle disposition, le lecteur (rejouer le tableau) se posait à
// vingt-quatre pixels du bord, sous la bande du bas. Ce chapitre garde :
//   1. qu'il se loge au centre de la bande du haut, sans toucher au nom du
//      tableau ni à l'heure, et sans couvrir le tableau ;
//   2. qu'à 1024 et 800 pixels il se serre au lieu de déborder, en gardant
//      toujours lire, reculer, avancer et fermer ;
//   3. que réduit puis rouvert, il reprend une place qui tient ;
//   4. qu'en écran entier (bande du haut partie) il flotte AU-DESSUS de la
//      bande du bas, et que bandes rentrées il reste dans l'écran ;
//   5. que l'ancienne disposition ne change pas : il flotte au-dessus du tiroir.
const { creerRapport, ouvrirApp, APP_URL } = require('./harness.cjs');

const MESURE = () => {
    const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { t: r.top, b: r.bottom, l: r.left, r: r.right, w: r.width }; };
    const lec = document.getElementById('bande-lecture');
    const haut = document.getElementById('bande-haut');
    return {
        lec: rect(lec),
        enHaut: lec.classList.contains('dans-la-bande-haut'),
        ouverte: lec.classList.contains('ouverte'),
        gauche: rect(haut && haut.querySelector('.bh-gauche')),
        droite: rect(haut && haut.querySelector('.bh-droite')),
        boite: (() => { const b = document.getElementById('classe-boite'); return b && getComputedStyle(b).display !== 'none' ? rect(b) : null; })(),
        bas: rect(document.getElementById('bande-bas')),
        tiroir: (() => { const t = document.getElementById('bottom-drawer'); return t && getComputedStyle(t).display !== 'none' ? rect(t) : null; })(),
        visibles: [...lec.children].filter(c => c.offsetParent && c.getBoundingClientRect().width > 0).map(c => c.id || c.className),
        largeur: window.innerWidth, hauteur: window.innerHeight
    };
};

async function ouvrir(browser, disposition, largeur) {
    const { context, page, erreurs } = await ouvrirApp(browser, { viewport: { width: largeur, height: 720 } });
    await page.goto(APP_URL + (disposition === 'nouvelle' ? '?disposition=nouvelle' : ''));
    await page.waitForFunction(() => window.PluginManager && Object.keys(PluginManager.plugins).length > 50,
        { timeout: 20000 });
    await page.waitForTimeout(1000);
    await page.evaluate(() => document.querySelectorAll('#premier-ecran, #demo-invite, .modal-backdrop')
        .forEach(e => e.remove()));
    await page.evaluate('window.MESURE = ' + MESURE.toString());
    // Quelques étapes à rejouer, comme si l'on avait écrit au tableau.
    await page.evaluate(() => {
        for (let i = 0; i < 5; i++) {
            texts.push({ id: nextId++, x: 200 + i * 60, y: 300, content: 'mot' + i, color: '#2d3436', fontSize: 30,
                fontFamily: 'sans-serif', align: 'left', lineHeight: 36, z: globalZ++ });
            saveState();
        }
        draw();
        ouvrirLeLecteur(true);
    });
    await page.waitForTimeout(500);
    return { context, page, erreurs };
}

const chevauche = (a, b) => !!a && !!b && a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5;
const ESSENTIELS = ['lecture-prec', 'lecture-jouer', 'lecture-suiv', 'lecture-fermer'];

module.exports = async function (browser) {
    const r = creerRapport('Le lecteur logé dans la bande du haut');

    // =====================================================================
    // 1. NOUVELLE DISPOSITION, 1280 : AU CENTRE DE LA BANDE DU HAUT
    // =====================================================================
    {
        const { context, page, erreurs } = await ouvrir(browser, 'nouvelle', 1280);
        let m = await page.evaluate(() => MESURE());
        r.verifie('1280 : le lecteur est ouvert et logé dans la bande du haut', m.ouverte && m.enHaut, JSON.stringify(m.lec));
        r.verifie('1280 : il tient dans la hauteur de la bande (≤ 38 px)', m.lec && m.lec.t >= -0.5 && m.lec.b <= 38.5, JSON.stringify(m.lec));
        r.verifie('1280 : il ne touche pas le nom du tableau', !chevauche(m.lec, m.gauche) && !chevauche(m.lec, m.boite),
            JSON.stringify({ lec: m.lec, gauche: m.gauche, boite: m.boite }));
        r.verifie('1280 : il ne touche pas l\'état, la date ni l\'heure', !chevauche(m.lec, m.droite),
            JSON.stringify({ lec: m.lec, droite: m.droite }));
        r.verifie('1280 : il ne passe plus sous la bande du bas', !chevauche(m.lec, m.bas), JSON.stringify(m.lec));
        r.verifie('1280 : toutes les commandes sont là (vitesse, passage compris)',
            ['lecture-curseur', 'lec-vit-boite', 'lecture-transition'].concat(ESSENTIELS).every(id => m.visibles.includes(id)),
            m.visibles.join(','));
        r.verifie('1280 : la poignée de déplacement s\'efface', !m.visibles.includes('lecture-poignee'), m.visibles.join(','));
        // Le bouton de lecture se touche vraiment : c'est lui qu'on trouve sous le pointeur.
        const sous = await page.evaluate(() => {
            const b = document.getElementById('lecture-jouer').getBoundingClientRect();
            const el = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
            return el && (el.closest('#lecture-jouer') ? 'lecture-jouer' : (el.id || el.className));
        });
        r.egal('1280 : le bouton de lecture se touche (rien par-dessus)', sous, 'lecture-jouer');
        // La bande du haut laisse passer le pointeur : « elementFromPoint » ne
        // la voit pas. Ce qui dit si elle peindrait PAR-DESSUS le lecteur,
        // c'est l'ordre d'empilement.
        const piles = await page.evaluate(() => ({
            lec: parseInt(getComputedStyle(document.getElementById('bande-lecture')).zIndex, 10) || 0,
            haut: parseInt(getComputedStyle(document.getElementById('bande-haut')).zIndex, 10) || 0
        }));
        r.verifie('1280 : le lecteur se peint par-dessus la bande du haut', piles.lec > piles.haut, JSON.stringify(piles));

        // 3. Réduit puis rouvert : une place qui tient.
        await page.evaluate(() => { reduireLaBande(true); });
        await page.waitForTimeout(150);
        m = await page.evaluate(() => MESURE());
        r.verifie('réduit : il reste dans la bande du haut', m.enHaut && m.lec.b <= 38.5, JSON.stringify(m.lec));
        await page.evaluate(() => { reduireLaBande(false); });
        await page.waitForTimeout(150);
        m = await page.evaluate(() => MESURE());
        r.verifie('rouvert : il ne touche ni le nom ni l\'heure', !chevauche(m.lec, m.gauche) && !chevauche(m.lec, m.droite),
            JSON.stringify(m.lec));

        // 4. Écran entier : la bande du haut s'en va, il flotte au-dessus de celle du bas.
        await page.evaluate(() => document.body.classList.add('ecran-entier'));
        await page.waitForTimeout(400);
        m = await page.evaluate(() => MESURE());
        r.verifie('écran entier : il quitte la bande du haut', !m.enHaut, JSON.stringify(m.lec));
        r.verifie('écran entier : il flotte au-dessus de la bande du bas, sans la toucher',
            m.lec && m.bas && m.lec.b <= m.bas.t + 0.5 && m.lec.t > 38, JSON.stringify({ lec: m.lec, bas: m.bas }));
        await page.evaluate(() => document.body.classList.remove('ecran-entier'));
        await page.waitForTimeout(400);
        m = await page.evaluate(() => MESURE());
        r.verifie('retour de l\'écran entier : il revient dans la bande du haut', m.enHaut && m.lec.b <= 38.5, JSON.stringify(m.lec));

        await page.evaluate(() => document.body.classList.add('bandes-rentrees'));
        await page.waitForTimeout(400);
        m = await page.evaluate(() => MESURE());
        r.verifie('bandes rentrées : il flotte, entier, dans l\'écran',
            !m.enHaut && m.lec.b <= m.hauteur && m.lec.t >= 0, JSON.stringify(m.lec));
        await page.evaluate(() => document.body.classList.remove('bandes-rentrees'));

        // Fermer le lecteur le fait disparaître, et le tableau revient.
        await page.evaluate(() => ouvrirLeLecteur(false));
        await page.waitForTimeout(300);
        m = await page.evaluate(() => MESURE());
        r.verifie('fermé : il ne se voit plus', !m.ouverte && (!m.lec || m.lec.w === 0), JSON.stringify(m.lec));
        r.egal('aucune erreur (1280)', erreurs.slice(0, 3), []);
        await context.close();
    }

    // =====================================================================
    // 2. ÉCRANS PLUS ÉTROITS : IL SE SERRE, IL NE DÉBORDE PAS
    // =====================================================================
    for (const largeur of [1024, 800]) {
        const { context, page, erreurs } = await ouvrir(browser, 'nouvelle', largeur);
        const m = await page.evaluate(() => MESURE());
        r.verifie(largeur + ' : logé dans la bande du haut', m.enHaut && m.lec.b <= 38.5, JSON.stringify(m.lec));
        r.verifie(largeur + ' : il ne touche ni le nom ni l\'heure',
            !chevauche(m.lec, m.gauche) && !chevauche(m.lec, m.droite) && !chevauche(m.lec, m.boite),
            JSON.stringify({ lec: m.lec, gauche: m.gauche, droite: m.droite, boite: m.boite }));
        r.verifie(largeur + ' : lire, reculer, avancer et fermer restent',
            ESSENTIELS.every(id => m.visibles.includes(id)), m.visibles.join(','));
        r.egal('aucune erreur (' + largeur + ')', erreurs.slice(0, 3), []);
        await context.close();
    }

    // =====================================================================
    // 5. L'ANCIENNE DISPOSITION : IL PREND LA PLACE DE LA BARRE DU HAUT
    // =====================================================================
    //
    // Ce chapitre gardait qu'elle ne changeait pas — il flottait au-dessus du
    // tiroir. « J'ai l'impression que le lecteur n'a toujours pas la
    // possibilité d'aller dans la barre du haut » : c'est dans cette
    // disposition-là qu'on l'attendait. Le chapitre 192 garde le détail.
    {
        const { context, page, erreurs } = await ouvrir(browser, 'ancienne', 1280);
        const m = await page.evaluate(() => MESURE());
        r.verifie('ancienne : il se loge en haut, collé au bord', m.ouverte && m.enHaut && Math.abs(m.lec.t) < 1,
            JSON.stringify(m.lec));
        r.verifie('ancienne : loin du tiroir du bas',
            !m.tiroir || m.lec.b <= m.tiroir.t + 0.5, JSON.stringify({ lec: m.lec, tiroir: m.tiroir }));
        // La poignée reste : c'est par elle qu'on le sort de la barre, ou
        // qu'on l'y ramène (chapitres 02 et 192).
        r.verifie('ancienne : logé, il garde sa poignée', m.visibles.includes('lecture-poignee'), m.visibles.join(','));
        r.egal('aucune erreur (ancienne)', erreurs.slice(0, 3), []);
        await context.close();
    }

    return r.bilan();
};
