// « ANNULER » NE BOUGE PLUS : LA COLONNE A SA PLACE, LES BARRES UN BOUTON
//
//   « Tu penses que c'est le mieux, ces barres qui se mettent et qui
//     décalent la bande du bas ? » — « Oui, c'était mon idée aussi. »
//   « Ok, je suis ton avis » — la liste s'ouvre toujours, même pour une
//   seule barre.
//
// Chaque barre réduite laissait son bouton tout à gauche, devant « annuler »,
// et le poussait de trente-huit pixels. Ce chapitre garde :
//   1. que le bouton de la colonne est toujours là, en tête : il la réduit et
//      la rouvre, se teinte quand elle est ouverte, et ne bouge pas ;
//   2. qu'« annuler », la pagination, la loupe et le document restent à la
//      même place, quoi qu'on réduise ;
//   3. que les barres réduites tiennent dans UN bouton « Barres », avec leur
//      nombre, juste à droite de celui de la colonne — « les barres, tu les
//      mets à droite de rouvrir la barre d'outils » —, toujours là, grisé
//      quand il n'y en a pas, pour ne jamais pousser « annuler » ;
//   4. qu'il ne fait rien déborder, et ne coûte rien aux épingles ;
//   5. qu'un appui ouvre la liste au-dessus de la bande — même pour une seule
//      barre —, qu'une ligne rouvre sa barre et referme la liste ;
//   6. qu'Échap et un clic ailleurs la referment, et qu'elle n'est pas
//      habillée en fenêtre ;
//   7. que tout cela survit au rechargement.
const { creerRapport, ouvrirApp, APP_URL, pdfA4 } = require('./harness.cjs');

module.exports = async function (browser) {
    const r = creerRapport('« Annuler » ne bouge plus');
    const { context, page, erreurs } = await ouvrirApp(browser, { viewport: { width: 1366, height: 768 } });
    await page.goto(APP_URL + '?disposition=nouvelle');
    await page.waitForFunction(() => !!document.getElementById('bande-bas'), { timeout: 20000 });
    await page.waitForTimeout(2500);

    await page.evaluate(() => {
        const t = getStoredFloatingToolbars().filter(b => !/^tb-/.test(b.id));
        t.push({ id: 'tb-maths', name: 'Maths', x: 400, y: 120, items: ['segment', 'circle'], iconIndex: 3, borderPalette: 1 });
        t.push({ id: 'tb-francais', name: 'Français', x: 600, y: 120, items: ['text'], iconIndex: 7, borderPalette: 2 });
        saveStoredFloatingToolbars(t); renderFloatingToolbars();
    });
    await page.waitForTimeout(1000);

    // Où sont les choses : le bord gauche de chaque repère de la bande.
    // La souris s'écarte d'abord : survolé, tout bouton de la bande se teinte,
    // et l'on ne lirait plus la teinte de l'interrupteur (le fond fond en un
    // instant : on le laisse finir).
    const OU = async () => { await page.mouse.move(700, 300); await page.waitForTimeout(350); return page.evaluate(() => {
        const g = (el) => el && el.getClientRects().length ? Math.round(el.getBoundingClientRect().left) : null;
        const z = document.querySelector('#bande-bas .bb-rangees');
        const b = document.getElementById('bb-barres');
        const col = document.getElementById('bb-colonne');
        return {
            colonne: g(col),
            presse: col ? col.getAttribute('aria-pressed') : null,
            fond: col ? getComputedStyle(col).backgroundColor : null,
            dit: col ? col.getAttribute('aria-label') : null,
            annuler: g(document.querySelector('#bande-bas .bb-defaire-btn')),
            pages: g(document.querySelector('#bande-bas .bb-page')),
            loupe: g(document.getElementById('bb-chercher')),
            document: g(document.querySelector('#bande-bas .bb-document')),
            // ce qu'on VOIT, et non l'attribut
            barres: !!b && b.getClientRects().length > 0,
            grise: b ? b.disabled : null,
            nombre: b ? b.querySelector('.bb-barres-nombre').textContent : null,
            nombreVu: b ? b.querySelector('.bb-barres-nombre').getClientRects().length > 0 : null,
            barresG: g(b),
            unParBarre: document.querySelectorAll('#bande-bas .bb-barre-rangee').length,
            // la zone des barres suit le bouton de la colonne, et précède « annuler »
            ordre: z ? [z.previousElementSibling?.id === 'bb-colonne',
                z.nextElementSibling?.classList.contains('bb-defaire-btn')] : null
        };
    }); };
    const reduire = (id) => page.evaluate((id) => minimizeFloatingToolbar(document.getElementById(id)), id);

    // =====================================================================
    // 1 et 2. LA COLONNE A SA PLACE, ET RIEN NE BOUGE
    // =====================================================================
    const zero = await OU();
    r.egal('colonne ouverte, son bouton est là, en tête, teinté, et dit qu’il la réduit',
        { vue: zero.colonne !== null && zero.colonne < zero.annuler, presse: zero.presse, dit: zero.dit },
        { vue: true, presse: 'true', dit: 'Réduire la colonne des outils' });
    r.egal('aucune barre réduite : « Barres » est là, grisé, sans nombre',
        { vue: zero.barres, grise: zero.grise, nombre: zero.nombreVu }, { vue: true, grise: true, nombre: false });

    await reduire('tb-maths');
    await page.waitForTimeout(300);
    const une = await OU();
    await reduire('tb-francais');
    await page.waitForTimeout(300);
    const deux = await OU();
    await page.click('#bb-colonne');
    await page.waitForTimeout(400);
    const toutes = await OU();
    const REPERES = (o) => ({ colonne: o.colonne, barres: o.barresG, annuler: o.annuler, pages: o.pages, loupe: o.loupe, document: o.document });
    r.egal('une barre réduite : rien ne bouge, d’« annuler » au document', REPERES(une), REPERES(zero));
    r.egal('deux barres réduites : rien ne bouge non plus', REPERES(deux), REPERES(zero));
    r.egal('et la colonne réduite par son bouton : toujours rien', REPERES(toutes), REPERES(zero));
    r.egal('réduite, la colonne garde son bouton, qui ne se teinte plus et dit qu’il la rouvre',
        { presse: toutes.presse, dit: toutes.dit, rangee: await page.evaluate(() =>
            document.getElementById('system-toolbar-main').classList.contains('minimized')) },
        { presse: 'false', dit: 'Rouvrir la colonne des outils', rangee: true });
    r.verifie('et la teinte se voit : le bouton n’a pas le même fond ouverte et réduite',
        zero.fond !== toutes.fond && !/rgba\(0, 0, 0, 0\)|transparent/.test(zero.fond),
        JSON.stringify({ ouverte: zero.fond, reduite: toutes.fond }));

    // =====================================================================
    // 3. UN SEUL BOUTON, À DROITE DE CELUI DE LA COLONNE
    // =====================================================================
    r.egal('les barres réduites tiennent dans un seul bouton, allumé, qui les compte',
        { une: [une.barres, une.grise, une.nombre], deux: [deux.barres, deux.grise, deux.nombre], unParBarre: deux.unParBarre },
        { une: [true, false, '1'], deux: [true, false, '2'], unParBarre: 0 });
    r.egal('il suit le bouton de la colonne et précède « annuler »', deux.ordre, [true, true]);
    r.verifie('juste à sa droite', zero.barresG > zero.colonne && zero.barresG < zero.annuler,
        JSON.stringify({ colonne: zero.colonne, barres: zero.barresG, annuler: zero.annuler }));

    // =====================================================================
    // 5. LA LISTE, AU-DESSUS DE LA BANDE
    // =====================================================================
    const LISTE = () => page.evaluate(() => {
        const l = document.getElementById('bb-liste-barres');
        const bande = document.getElementById('bande-bas').getBoundingClientRect();
        const b = document.getElementById('bb-barres');
        if (!l) return { ouverte: false };
        const lr = l.getBoundingClientRect();
        return {
            ouverte: !l.hidden && l.getClientRects().length > 0,
            // JUSTE au-dessus : posée contre la bande, à quelques pixels, et pas n'importe où plus haut
            auDessus: lr.bottom <= bande.top && bande.top - lr.bottom <= 24
                && lr.left <= b.getBoundingClientRect().right && lr.right >= b.getBoundingClientRect().left,
            main: l.contains(document.activeElement),
            lignes: [...l.querySelectorAll('.bb-lb-barre')].map(x => x.querySelector('.bb-lb-nom').textContent),
            deplie: b ? b.getAttribute('aria-expanded') : null,
            fenetre: !!l.querySelector('.fen-tete') || l.classList.contains('fen-titree')
        };
    });
    await page.click('#bb-barres');
    await page.waitForTimeout(700);
    const liste = await LISTE();
    r.egal('un appui ouvre la liste au-dessus de la bande, avec le nom de chaque barre',
        { ouverte: liste.ouverte, auDessus: liste.auDessus, lignes: liste.lignes, deplie: liste.deplie },
        { ouverte: true, auDessus: true, lignes: ['Maths', 'Français'], deplie: 'true' });
    r.verifie('et elle n’est pas habillée en fenêtre : pas de titre, de plein écran ni de croix', !liste.fenetre);

    await page.click('#bb-liste-barres .bb-lb-barre[data-barre="tb-maths"]');
    await page.waitForTimeout(400);
    const rouverte = await page.evaluate(() => ({
        maths: !document.getElementById('tb-maths').classList.contains('minimized')
            && getComputedStyle(document.getElementById('tb-maths')).display !== 'none',
        liste: !document.getElementById('bb-liste-barres').hidden
    }));
    const apresUne = await OU();
    r.egal('une ligne rouvre sa barre et referme la liste', rouverte, { maths: true, liste: false });
    r.egal('« Barres » ne compte plus qu’une barre', apresUne.nombre, '1');

    // Une seule barre : c'est encore la liste, et non une réouverture directe.
    await page.click('#bb-barres');
    await page.waitForTimeout(300);
    const seule = await LISTE();
    r.egal('avec une seule barre, l’appui ouvre encore la liste — il ne la rouvre pas d’emblée',
        { ouverte: seule.ouverte, lignes: seule.lignes, francais: await page.evaluate(() =>
            document.getElementById('tb-francais').classList.contains('minimized')) },
        { ouverte: true, lignes: ['Français'], francais: true });

    // Une barre réduite pendant que la liste est ouverte y paraît aussitôt.
    await reduire('tb-maths');
    await page.waitForTimeout(300);
    const ajoutee = await LISTE();
    r.egal('une barre réduite pendant que la liste est ouverte s’y ajoute', ajoutee.lignes, ['Maths', 'Français']);
    r.verifie('et la main reste dans la liste redessinée, pour qui la parcourt au clavier', ajoutee.main);
    await page.evaluate(() => restoreFloatingToolbar('tb-maths'));
    await page.waitForTimeout(300);
    r.egal('et une barre rouverte d’ailleurs en part', (await LISTE()).lignes, ['Français']);

    // =====================================================================
    // 6. ÉCHAP ET UN CLIC AILLEURS LA REFERMENT
    // =====================================================================
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    r.egal('Échap la referme et rend la main au bouton',
        await page.evaluate(() => ({ liste: !document.getElementById('bb-liste-barres').hidden,
            main: document.activeElement && document.activeElement.id,
            deplie: document.getElementById('bb-barres').getAttribute('aria-expanded') })),
        { liste: false, main: 'bb-barres', deplie: 'false' });
    await page.click('#bb-barres');
    await page.waitForTimeout(200);
    await page.mouse.click(700, 300);
    await page.waitForTimeout(200);
    r.verifie('un clic sur le tableau la referme', !(await LISTE()).ouverte);

    // Un second appui sur le bouton la referme aussi.
    await page.click('#bb-barres');
    await page.waitForTimeout(200);
    await page.click('#bb-barres');
    await page.waitForTimeout(200);
    r.verifie('un second appui sur « Barres » la referme', !(await LISTE()).ouverte);

    // =====================================================================
    // 7. AU RECHARGEMENT
    // =====================================================================
    // RECHARGER, ET S'ASSURER QU'ON A RELU LE MÊME STOCKAGE : une fois sur dix
    // environ, le Chromium piloté ouvre une page « file:// » sur un stockage
    // vide (voir le chapitre 158). Un témoin que seule l'épreuve écrit le dit ;
    // sinon on recharge encore. Ce qu'on éprouve reste lu par l'application.
    await page.evaluate(() => localStorage.setItem('__temoin_de_l_epreuve', '1'));
    let relu = false;
    for (let essai = 0; essai < 4 && !relu; essai++) {
        await page.reload();
        await page.waitForFunction(() => !!document.getElementById('bande-bas'), { timeout: 20000 });
        await page.waitForTimeout(2500);
        relu = await page.evaluate(() => localStorage.getItem('__temoin_de_l_epreuve') === '1');
    }
    r.verifie('le stockage relu est bien le même', relu);
    const relue = await OU();
    r.egal('rechargé : la colonne réduite, « Barres » qui compte une barre, et rien n’a bougé',
        { presse: relue.presse, barres: relue.barres, nombre: relue.nombre, reperes: REPERES(relue) },
        { presse: 'false', barres: true, nombre: '1', reperes: REPERES(zero) });
    await page.click('#bb-colonne');
    await page.waitForTimeout(400);
    const rendue = await OU();
    r.egal('son bouton la rouvre, et il se teinte de nouveau, toujours à sa place',
        { presse: rendue.presse, colonne: rendue.colonne, vue: await page.evaluate(() =>
            getComputedStyle(document.getElementById('system-toolbar-main')).display !== 'none') },
        { presse: 'true', colonne: zero.colonne, vue: true });

    // =====================================================================
    // 4. IL PREND SUR LES ÉPINGLES, ET RIEN NE DÉBORDE
    // =====================================================================
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.evaluate(() => restoreFloatingToolbar('tb-francais'));
    await page.evaluate(async () => {
        const ids = [...document.querySelectorAll('#plugins-grid .btn')].slice(0, 9)
            .map(b => b.dataset.pluginKey || b.dataset.pluginId).filter(Boolean);
        saveFavoriteToolIds(ids);
        window.rafraichirLeBandeauDuBas();
        window.ajusterLesEpingles(true);
        await new Promise(k => setTimeout(k, 300));
    });
    const PLACE = () => page.evaluate(() => {
        const z = document.querySelector('#bande-bas .bb-epingles');
        const portes = [...document.querySelectorAll('#bande-bas .bb-portes .bb-btn, #bb-coeur')]
            .filter(b => b.getClientRects().length);
        return {
            epingles: z.querySelectorAll('.bb-outil').length,
            deborde: z.scrollWidth > z.clientWidth + 1,
            dansLEcran: portes.every(b => b.getBoundingClientRect().right <= window.innerWidth + 1),
            annuler: Math.round(document.querySelector('#bande-bas .bb-defaire-btn').getBoundingClientRect().left)
        };
    });
    const sans = await PLACE();
    await reduire('tb-maths');
    await reduire('tb-francais');
    await page.waitForTimeout(400);
    const avec = await PLACE();
    r.egal('à 1024 pixels, ranger des barres ne coûte aucune épingle : « Barres » était déjà là',
        avec.epingles, sans.epingles);
    r.egal('et rien ne déborde : ni les épingles, ni les portes hors de l’écran, ni « annuler » déplacé',
        { deborde: avec.deborde, dansLEcran: avec.dansLEcran, annuler: avec.annuler },
        { deborde: false, dansLEcran: true, annuler: sans.annuler });
    await page.evaluate(() => { restoreFloatingToolbar('tb-maths'); restoreFloatingToolbar('tb-francais'); });
    await page.waitForTimeout(400);
    const rendues = await PLACE();
    r.egal('les barres rouvertes, les épingles reprennent leur place', rendues.epingles, sans.epingles);

    // =====================================================================
    // 6. À 1024, UN PDF EN MAIN : RIEN NE SORT DE L'ÉCRAN, MÊME SANS ÉPINGLE
    // =====================================================================
    // Le bouton de la colonne toujours en tête a pris trente-huit pixels. Sans
    // épingle, la zone des épingles n'avait plus rien à rendre et le cœur
    // finissait à moitié hors de l'écran ; avec deux barres rangées, c'était
    // « Réglages ». La rangée entière se mesure maintenant, et « Barres » se
    // fait carré, son nombre en exposant.
    const DEHORS = () => page.evaluate(() => [...document.querySelectorAll('#bande-bas button')]
        .filter(b => b.getClientRects().length && b.getBoundingClientRect().right > window.innerWidth + 0.5)
        .map(b => b.id || b.getAttribute('aria-label')));
    await page.evaluate(() => { saveFavoriteToolIds([]); window.rafraichirLeBandeauDuBas(); });
    await page.evaluate(async ({ octets }) => {
        await poserPdfFeuilletable(new File([new Uint8Array(octets)], 'poly.pdf', { type: 'application/pdf' }));
        await new Promise(k => setTimeout(k, 1400));
    }, { octets: Array.from(pdfA4(3)) });
    await page.waitForTimeout(500);
    r.egal('1024, un PDF en main, rien d’épinglé : aucun bouton hors de l’écran', await DEHORS(), []);
    await reduire('tb-maths');
    await reduire('tb-francais');
    await page.waitForTimeout(400);
    r.egal('et avec deux barres rangées non plus', await DEHORS(), []);
    const carre = await page.evaluate(() => {
        const b = document.getElementById('bb-barres');
        const n = b.querySelector('.bb-barres-nombre');
        return { large: Math.round(b.getBoundingClientRect().width) <= 36,
            nombre: n.textContent, exposant: getComputedStyle(n).position };
    });
    r.egal('« Barres » s’est fait carré, son nombre en exposant',
        carre, { large: true, nombre: '2', exposant: 'absolute' });

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
