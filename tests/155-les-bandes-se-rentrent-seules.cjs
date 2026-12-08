// LES BANDES SE RENTRENT TOUTES SEULES
//
//   « Et les tiroirs ne pouvaient-ils pas être auto-rétractables ? »
//
// Le réglage existait pour l'ancienne disposition — « Tiroirs refermés tout
// seuls » — et l'audit l'avait déclaré sans objet dans la nouvelle : « les
// tiroirs n'existent plus ». C'était lire le mot et non la demande. Ce qui
// mange l'écran ici, ce sont les deux bandes : le réglage les rentre quand
// on revient écrire.
//
// Ce chapitre garde :
//   1. que rien ne se rentre chez qui ne l'a pas demandé ;
//   2. que le réglage est dans Réglages › L'écran, et qu'il y paraît allumé ;
//   3. que les bandes se rentrent AU LEVER du geste — jamais sous la pointe,
//      au milieu du trait — et que la toile n'en est pas étirée ;
//   4. qu'on les retrouve : la poignée les rend, et le bord se tait toujours
//      sous le crayon (« il faut toujours pouvoir écrire en bas ») ;
//   5. qu'elles restent pendant une projection et pendant le tracé d'une
//      zone à exporter ;
//   6. et, trouvé en l'écrivant : que le panneau Réglages dit enfin quels
//      réglages sont allumés.
const { creerRapport, ouvrirApp, APP_URL, pdfA4 } = require('./harness.cjs');

const ETAT = () => {
    const b = document.getElementById('board');
    return {
        rentrees: document.body.classList.contains('bandes-rentrees'),
        traits: typeof freehands !== 'undefined' ? freehands.length : -1,
        etirement: (b && b.clientWidth && b.clientHeight && b.width && b.height)
            ? +(((b.width / b.height) / (b.clientWidth / b.clientHeight)) - 1).toFixed(3)
            : null
    };
};

async function trait(page, x, y, pendant) {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 80, y + 10, { steps: 5 });
    let milieu = null;
    if (pendant) milieu = await page.evaluate(ETAT);
    await page.mouse.move(x + 160, y + 20, { steps: 5 });
    await page.mouse.up();
    await page.waitForTimeout(400);
    return milieu;
}

module.exports = async function (browser) {
    const r = creerRapport('Les bandes se rentrent toutes seules');
    const { context, page, erreurs } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
    await page.goto(APP_URL + '?disposition=nouvelle');
    await page.waitForFunction(() => !!document.getElementById('bande-bas'), { timeout: 20000 });
    await page.waitForTimeout(1300);
    await page.evaluate(() => { setMode('freehand'); });

    // 1. PAR DÉFAUT, RIEN NE SE RENTRE.
    await trait(page, 300, 300);
    const parDefaut = await page.evaluate(ETAT);
    r.egal('sans le réglage, un trait laisse les bandes en place', parDefaut.rentrees, false);

    // 2. LE RÉGLAGE EST DANS RÉGLAGES › L'ÉCRAN.
    const reglage = await page.evaluate(async () => {
        window.ouvrirLesReglages();
        await new Promise(k => setTimeout(k, 250));
        const pa = document.getElementById('panneau-reglages');
        const bloc = [...pa.querySelectorAll('.ps-bloc')]
            .find(b => /L.écran/.test(b.querySelector('h3').textContent));
        const e = bloc && [...bloc.querySelectorAll('.ps-entree')]
            .find(x => x.dataset.pour === 'rp-tiroirs-auto');
        if (!e) return { la: false };
        const eteint = !e.classList.contains('ps-allume');
        const nom = e.textContent.trim();
        e.click();
        await new Promise(k => setTimeout(k, 250));
        let stocke = null;
        try { stocke = localStorage.getItem('auTableau_tiroirs_auto'); } catch (err) { /* refusé */ }
        window.ouvrirLesReglages();
        await new Promise(k => setTimeout(k, 250));
        const e2 = document.querySelector('#panneau-reglages .ps-entree[data-pour="rp-tiroirs-auto"]');
        const allume = !!e2 && e2.classList.contains('ps-allume');
        window.fermerLesReglages();
        return { la: true, nom, eteint, stocke, allume };
    });
    r.egal('le réglage est sous « L’écran »', reglage.la, true);
    r.verifie('et il parle des bandes, pas des tiroirs d’avant',
        /bandes/i.test(reglage.nom || '') && !/tiroir/i.test(reglage.nom || ''), reglage.nom);
    r.egal('éteint au départ', reglage.eteint, true);
    r.egal('un appui l’allume, et c’est retenu', reglage.stocke, 'true');
    r.egal('et le panneau le dit allumé', reglage.allume, true);

    // 3. AU LEVER DU GESTE, JAMAIS SOUS LA POINTE.
    await page.evaluate(() => setMode('freehand'));
    const avant = await page.evaluate(ETAT);
    const pendant = await trait(page, 300, 300, true);
    const apres = await page.evaluate(ETAT);
    r.egal('pendant le trait, les bandes ne bougent pas', pendant.rentrees, false);
    r.egal('le trait fini, elles se rentrent', apres.rentrees, true);
    r.egal('et le trait est bien là, entier', apres.traits, avant.traits + 1);
    r.egal('et la toile suit le cadre, sans étirer la page', apres.etirement, 0);

    // 3b. DEUX DOIGTS : on attend le DERNIER. Lever un doigt d'un zoom à deux
    // doigts n'est pas la fin du geste ; rentrer les bandes à ce moment
    // changerait le cadre sous le doigt qui reste.
    await page.evaluate(() => document.getElementById('bandes-poignee').click());
    await page.waitForTimeout(400);
    const deuxDoigts = await page.evaluate(async () => {
        const t = document.getElementById('board');
        const ev = (type, id, x) => t.dispatchEvent(new PointerEvent(type, {
            pointerId: id, pointerType: 'touch', isPrimary: id === 11, clientX: x, clientY: 300,
            bubbles: true, cancelable: true, buttons: type === 'pointerup' ? 0 : 1 }));
        ev('pointerdown', 11, 500); ev('pointerdown', 12, 700);
        ev('pointermove', 11, 480); ev('pointermove', 12, 720);
        ev('pointerup', 11, 480);
        await new Promise(k => setTimeout(k, 150));
        const unLeve = document.body.classList.contains('bandes-rentrees');
        ev('pointerup', 12, 720);
        await new Promise(k => setTimeout(k, 150));
        return { unLeve, deuxLeves: document.body.classList.contains('bandes-rentrees') };
    });
    r.egal('deux doigts : rien ne bouge au premier levé, tout se rentre au dernier', deuxDoigts,
        { unLeve: false, deuxLeves: true });

    // 4. ON LES RETROUVE. Le crayon en main, le bord se tait : on écrit en bas.
    await page.mouse.move(640, 400);
    await page.mouse.move(400, 796, { steps: 4 });
    await page.waitForTimeout(300);
    r.egal('le crayon en main, le bord du bas ne les rappelle pas',
        (await page.evaluate(ETAT)).rentrees, true);
    await page.evaluate(() => document.getElementById('bandes-poignee').click());
    await page.waitForTimeout(400);
    r.egal('la poignée les rend', (await page.evaluate(ETAT)).rentrees, false);
    // Et le pointeur, qui ne marque rien : un clic au tableau les rentre, le
    // bord les rend.
    await page.evaluate(() => setMode('pointer'));
    await page.mouse.click(700, 350);
    await page.waitForTimeout(400);
    r.egal('avec le pointeur aussi, revenir au tableau les rentre',
        (await page.evaluate(ETAT)).rentrees, true);
    await page.mouse.move(200, 400);
    await page.mouse.move(200, 797, { steps: 4 });
    await page.waitForTimeout(400);
    r.egal('et le bord les rend à la main qui n’écrit pas', (await page.evaluate(ETAT)).rentrees, false);

    // 5a. PAS PENDANT LE TRACÉ D'UNE ZONE À EXPORTER : la fenêtre d'export
    // revient sur la zone tracée, ce n'est pas un retour au tableau.
    await page.mouse.move(640, 400);
    await page.waitForTimeout(200);
    await page.evaluate(() => document.getElementById('btn-capture').click());
    await page.waitForTimeout(200);
    await trait(page, 400, 250);
    const zone = await page.evaluate(() => ({
        rentrees: document.body.classList.contains('bandes-rentrees'),
        fenetre: document.getElementById('export-popover').classList.contains('visible')
    }));
    r.egal('tracer une zone à exporter laisse les bandes', zone, { rentrees: false, fenetre: true });
    await page.evaluate(() => document.getElementById('btn-cancel-export').click());

    // 5b. PAS PENDANT UNE PROJECTION. La projection part bandes rentrées
    // (« tout l'écran, comme Acrobat ») ; si l'enseignant rend la bande du
    // bas d'un appui, c'est qu'il la veut — elle y porte la barre du
    // document —, et un trait ne la renvoie pas.
    await page.evaluate(async ({ octets }) => {
        await poserPdfFeuilletable(new File([new Uint8Array(octets)], 'poly.pdf', { type: 'application/pdf' }));
        await new Promise(k => setTimeout(k, 1400));
        const doc = images.find(o => o.pluginData && o.pluginData.id === 'pdfDoc');
        if (doc) selectObject(doc);
        basculerLePleinEcranDuDocument();
    }, { octets: Array.from(pdfA4(2)) });
    await page.waitForTimeout(1500);
    await page.evaluate(() => { if (document.body.classList.contains('bandes-rentrees')) basculerLesBandes(); });
    await page.waitForTimeout(600);
    await page.evaluate(() => setMode('freehand'));
    await trait(page, 500, 200);
    const projection = await page.evaluate(() => ({
        enProjection: etatDuPleinEcran() > 0,
        rentrees: document.body.classList.contains('bandes-rentrees')
    }));
    r.egal('en projection, la bande rendue à la main, un trait la laisse', projection, { enProjection: true, rentrees: false });
    await page.evaluate(() => basculerLePleinEcranDuDocument());
    await page.waitForTimeout(800);

    // 6. LES ANCIENS TIROIRS NE BOUGENT PAS EN COULISSE. Ils n'existent pas à
    // l'écran ici ; les basculer changerait l'état qu'on retrouverait en
    // revenant à l'ancienne disposition.
    const coulisse = await page.evaluate(() => {
        const h = document.getElementById('bar-plugins');
        const b = document.getElementById('bottom-drawer');
        // Comme chez qui les avait laissés ouverts dans l'ancienne
        // disposition : c'est ce cas-là qu'on ne doit pas déranger.
        const fermes = [h && h.classList.contains('closed'), b && b.classList.contains('closed')];
        if (h) h.classList.remove('closed');
        if (b) b.classList.remove('closed');
        const lire = () => [h && h.classList.contains('closed'), b && b.classList.contains('closed')];
        const avant = lire();
        const rendu = refermerLesTiroirs();
        const inchange = JSON.stringify(lire()) === JSON.stringify(avant);
        if (h) h.classList.toggle('closed', !!fermes[0]);
        if (b) b.classList.toggle('closed', !!fermes[1]);
        return { rendu, inchange, existent: !!h && !!b };
    });
    r.egal('les tiroirs d’avant ne sont pas basculés en coulisse', coulisse,
        { rendu: false, inchange: true, existent: true });

    // 7. ÉTEINT, PLUS RIEN NE SE RENTRE.
    await page.evaluate(() => {
        if (window.lesBandesSontRentrees()) window.basculerLesBandes();
        basculerLesTiroirsAuto(false);
        setMode('freehand');
    });
    await trait(page, 300, 420);
    r.egal('le réglage éteint, les bandes restent', (await page.evaluate(ETAT)).rentrees, false);

    // 8. LE PANNEAU DIT ENFIN CE QUI EST ALLUMÉ.
    //
    // Trouvé en écrivant ce chapitre : les interrupteurs d'origine portent la
    // classe « actif », que le panneau ne lisait pas. « Le nom sous chaque
    // outil » était mis, et le panneau le disait éteint — on l'aurait éteint
    // en croyant l'allumer, devant la classe.
    //
    // Et l'état se relit à la source à chaque ouverture : le tableau sombre
    // se met aussi par d'autres chemins que ce panneau, qui ne tiennent pas
    // l'interrupteur à jour.
    const accord = await page.evaluate(async () => {
        toggleDarkMode();
        window.ouvrirLesReglages();
        await new Promise(k => setTimeout(k, 250));
        const faux = [...document.querySelectorAll('#panneau-reglages .ps-entree[data-pour^="rp-"]')]
            .filter(e => {
                const src = document.getElementById(e.dataset.pour);
                return src && src.classList.contains('rp-choix')
                    && src.classList.contains('actif') !== e.classList.contains('ps-allume');
            }).map(e => e.dataset.pour);
        const allumes = [...document.querySelectorAll('#panneau-reglages .ps-entree.ps-allume')]
            .map(e => e.dataset.pour).filter(p => /^rp-/.test(p));
        window.fermerLesReglages();
        toggleDarkMode();
        return { faux, allumes };
    });
    r.egal('chaque réglage du panneau dit le même état que son interrupteur', accord.faux, []);
    r.verifie('et il y en a d’allumés à dire, dont le tableau sombre mis par un autre chemin',
        accord.allumes.includes('rp-nuit'), JSON.stringify(accord.allumes));

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
