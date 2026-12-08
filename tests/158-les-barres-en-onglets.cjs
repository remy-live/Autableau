// LES BARRES EN ONGLETS, RANGÉES DANS LA BANDE, ET LA COLONNE EN FAMILLES
//
//   « Si on a deux barres, on peut glisser une barre sur l'autre et ça crée
//     des onglets, et on peut retirer un onglet. »
//
// Ce chapitre garde, dans la nouvelle disposition :
//   1. la colonne en familles — Désigner, Écrire, Tracer, Instruments —, le
//      tracé qui se replie sur ses deux derniers outils pris et s'en souvient
//      au rechargement, et le glisser qui range toujours au bon endroit
//      malgré les filets ;
//   2. RÉUNIR : une barre lâchée sur le titre d'une autre en devient un
//      onglet, la cible le dit pendant qu'on vise ; lâchée ailleurs, elle se
//      déplace, simplement ;
//   3. un appui sur un onglet l'ouvre ; SÉPARER : tiré hors de la rangée
//      au-delà de 24 pixels — une distance, jamais une durée —, l'onglet
//      redevient une barre sous le doigt ; en deçà, c'est un appui ;
//   4. une barre réduite devient un bouton de la bande, juste après celui de
//      la colonne, avec les noms de ses onglets ; le quai reste vide ; le
//      bouton survit au rechargement et rouvre la barre ;
//   5. « Mes barres », dans le catalogue : joindre, séparer, ranger et
//      afficher sans rien glisser ;
//   6. la colonne accueille des onglets, trois au plus, « Outils » toujours
//      premier et jamais sorti ; une barre refusée revient d'où elle vient ;
//   7. une liste abîmée — une invitée dont l'hôte a disparu — est réparée.
const { creerRapport, ouvrirApp, APP_URL } = require('./harness.cjs');

const COL = 'system-toolbar-main';

async function nouvelle(page) {
    await page.goto(APP_URL + '?disposition=nouvelle');
    await page.waitForFunction(() => !!document.getElementById('bande-bas'), { timeout: 20000 });
    // Les barres sont rebâties une fois, peu après le chargement : on attend
    // celles qui restent, pas celles qu'on remplacera sous la souris.
    await page.waitForTimeout(2500);
}

// RECHARGER, ET S'ASSURER QU'ON A BIEN RELU LE MÊME STOCKAGE.
//
// Mesuré sur douze rechargements de suite : une fois sur dix environ, le
// Chromium piloté ouvre une page « file:// » sur un stockage local VIDE — les
// seize clés que l'application écrit au premier démarrage, rien d'autre —, et
// le rechargement suivant retrouve tout. L'application n'y est pour rien :
// elle n'efface jamais ce stockage au démarrage. Un témoin que seule l'épreuve
// écrit dit si l'on a relu le bon stockage ; sinon on recharge encore. Ce
// qu'on éprouve — le pli, le bouton de la bande — reste lu par l'application
// elle-même, au démarrage, comme chez le professeur.
async function recharger(page) {
    await page.evaluate(() => localStorage.setItem('__temoin_de_l_epreuve', '1'));
    for (let essai = 0; essai < 4; essai++) {
        await nouvelle(page);
        if (await page.evaluate(() => localStorage.getItem('__temoin_de_l_epreuve') === '1')) return true;
    }
    return false;
}

const boite = (page, sel) => page.evaluate((s) => {
    const e = document.querySelector(s);
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
}, sel);

const stock = (page) => page.evaluate(() => getStoredFloatingToolbars().map(t => ({
    id: t.id, dans: t.dans || null, onglets: t.onglets || [], actif: t.ongletActif || null,
    minimized: !!t.minimized, x: t.x, y: t.y
})));
const une = async (page, id) => (await stock(page)).find(t => t.id === id);

// Prendre une barre par sa prise et la mener jusqu'à un point ; « avant »
// lit l'état pendant qu'on vise, juste avant de lâcher.
async function glisserLaBarre(page, id, vers, avant) {
    const h = await boite(page, `#${id} .cbar-head`);
    await page.mouse.move(h.cx, h.cy);
    await page.mouse.down();
    await page.mouse.move(h.cx + 30, h.cy + 40, { steps: 4 });
    await page.mouse.move(vers.x, vers.y, { steps: 10 });
    const vu = avant ? await page.evaluate(avant) : null;
    await page.mouse.up();
    await page.waitForTimeout(300);
    return vu;
}

// Les outils qu'on voit, et les filets — qu'on voie ou non le premier, qui
// n'a rien au-dessus de lui à séparer : c'est sa famille qui compte ici.
const ENFANTS_VISIBLES = () => [...document.querySelectorAll('#system-toolbar-main .cwrap > *')]
    .filter(e => e.classList.contains('famille-filet') || getComputedStyle(e).display !== 'none')
    .map(e => e.dataset.dragSourceToolId
        || (e.classList.contains('famille-filet') ? '|' + e.dataset.famille : '')
        || (e.classList.contains('famille-plus') ? '+' + e.getAttribute('aria-expanded') : '?'));

// « Ne mets pas les noms dans la barre d'outils » : ce que la colonne ÉCRIT,
// lettre par lettre, hors des infobulles.
const TEXTE_DE_LA_COLONNE = () => [...document.querySelectorAll('#system-toolbar-main .cwrap > .famille-filet, #system-toolbar-main .cwrap > .famille-plus')]
    .filter(e => getComputedStyle(e).display !== 'none')
    .map(e => e.innerText.trim()).filter(t => /[a-zà-ÿ]/i.test(t));

module.exports = async function (browser) {
    const r = creerRapport('Les barres en onglets, la bande, la colonne en familles');
    const { context, page, erreurs } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
    await nouvelle(page);

    // =====================================================================
    // 1. LA COLONNE EN FAMILLES
    // =====================================================================
    const deplie = await page.evaluate(ENFANTS_VISIBLES);
    r.egal('quatre familles, dans l’ordre, chaque outil sous la sienne',
        deplie.filter(x => x.startsWith('|')), ['|designer', '|ecrire', '|tracer', '|instruments']);
    r.egal('et pas un nom écrit dans la colonne : des filets, une flèche',
        await page.evaluate(TEXTE_DE_LA_COLONNE), []);
    r.egal('le premier groupe n’a pas de trait au-dessus de lui',
        await page.evaluate(() => getComputedStyle(document.querySelector(
            '#system-toolbar-main .famille-filet[data-famille="designer"]')).display), 'none');
    r.verifie('les noms restent dits aux lecteurs d’écran',
        await page.evaluate(() => [...document.querySelectorAll('#system-toolbar-main .famille-filet')]
            .map(f => f.getAttribute('aria-label')).join(',') === 'Désigner,Écrire,Tracer,Instruments'));
    const sous = (liste, famille) => {
        const i = liste.indexOf('|' + famille);
        const fin = liste.findIndex((x, k) => k > i && x.startsWith('|'));
        return liste.slice(i + 1, fin < 0 ? undefined : fin).filter(x => !x.startsWith('+'));
    };
    r.egal('Désigner : sélectionner et panoramique', sous(deplie, 'designer'), ['pointer', 'move']);
    r.egal('Écrire : du crayon au pointeur laser', sous(deplie, 'ecrire'),
        ['freehand', 'highlighter', 'text', 'postit', 'eraser', 'laser']);
    r.egal('Instruments : règle, équerre, rapporteur, compas', sous(deplie, 'instruments'),
        ['ruler', 'setsquare', 'protractor', 'compass']);
    r.egal('dépliée, la géométrie montre ses neuf tracés', sous(deplie, 'tracer').length, 9);
    r.verifie('et le bouton du pli est déplié', deplie.includes('+true'), deplie.join(' '));

    await page.click('#system-toolbar-main .famille-plus');
    await page.waitForTimeout(150);
    const replie = await page.evaluate(ENFANTS_VISIBLES);
    r.egal('repliée, il reste les deux tracés les plus courants', sous(replie, 'tracer'), ['segment', 'circle']);
    r.egal('et une flèche « +7 » pour rouvrir, sans un mot',
        await page.evaluate(() => {
            const b = document.querySelector('#system-toolbar-main .famille-plus');
            return { vu: b.innerText.trim(), etendu: b.getAttribute('aria-expanded'),
                dit: b.getAttribute('aria-label') };
        }), { vu: '+7', etendu: 'false', dit: '7 outils de tracé de plus' });
    r.egal('les instruments ne se replient pas', sous(replie, 'instruments'),
        ['ruler', 'setsquare', 'protractor', 'compass']);

    // Le polygone pris, il fait partie des deux qui restent.
    await page.click('#system-toolbar-main .famille-plus');
    await page.click('#system-toolbar-main .cwrap > [data-drag-source-tool-id="polygon"]');
    await page.click('#system-toolbar-main .famille-plus');
    await page.waitForTimeout(150);
    r.egal('repliée de nouveau, elle garde le polygone qu’on vient de prendre',
        sous(await page.evaluate(ENFANTS_VISIBLES), 'tracer'), ['segment', 'polygon']);

    r.verifie('le stockage relu est bien le même', await recharger(page));
    r.egal('le pli et le souvenir tiennent au rechargement',
        sous(await page.evaluate(ENFANTS_VISIBLES), 'tracer'), ['segment', 'polygon']);
    await page.click('#system-toolbar-main .famille-plus');
    await page.waitForTimeout(150);

    // Le glisser range au bon endroit, filets ou pas.
    const compas = await boite(page, '#system-toolbar-main .cwrap > [data-drag-source-tool-id="compass"]');
    const regle = await boite(page, '#system-toolbar-main .cwrap > [data-drag-source-tool-id="ruler"]');
    await page.mouse.move(compas.cx, compas.cy);
    await page.mouse.down();
    await page.mouse.move(compas.cx + 10, compas.cy - 10, { steps: 4 });
    await page.mouse.move(regle.cx - 10, regle.cy, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(300);
    r.egal('le compas glissé devant la règle s’y range, malgré les filets intercalés',
        await page.evaluate(() => getStoredFloatingToolbars().find(t => t.id === 'system-toolbar-main')
            .items.slice(-4)), ['compass', 'ruler', 'setsquare', 'protractor']);

    // =====================================================================
    // 2. RÉUNIR EN GLISSANT
    // =====================================================================
    const [A, B, C] = await page.evaluate(() => {
        const tous = catalogueDesOutils().filter(o => o.categorie !== 'Écrire et tracer').map(o => o.id);
        createFloatingToolbar(600, 140, tous.slice(0, 4));
        createFloatingToolbar(600, 420, tous.slice(4, 7));
        createFloatingToolbar(950, 420, tous.slice(7, 9));
        const b = getStoredFloatingToolbars();
        const n = b.length;
        b[n - 3].name = 'Vie de classe';
        b[n - 2].name = 'Maths';
        b[n - 2].borderPalette = 'green';
        b[n - 1].name = 'Chrono';
        localStorage.setItem('board_floating_toolbars', JSON.stringify(b));
        renderFloatingToolbars();
        return b.slice(n - 3).map(t => t.id);
    });
    await page.waitForTimeout(300);

    const tA = await boite(page, `#${A} .cbar-head`);
    const vise = await glisserLaBarre(page, B, { x: tA.cx, y: tA.cy }, () => {
        const a = document.querySelector('.custom-toolbar.cible-d-onglet');
        return { cible: a ? a.id : null, pleine: !!document.querySelector('.custom-toolbar.cible-pleine'),
            dit: a ? getComputedStyle(a, '::before').content : '' };
    });
    r.egal('pendant qu’on vise, la barre visée s’allume, et elle seule', { cible: vise.cible, pleine: vise.pleine },
        { cible: A, pleine: false });
    r.verifie('et elle dit ce qui va se passer', /devient un onglet/.test(vise.dit), vise.dit);
    const a1 = await une(page, A), b1 = await une(page, B);
    r.egal('lâchée sur le titre, la barre devient un onglet de l’autre',
        { onglets: a1.onglets, actif: a1.actif, dans: b1.dans }, { onglets: [B], actif: B, dans: A });
    r.egal('elle ne se dessine plus seule ; l’hôte porte deux onglets, et montre celui qui arrive',
        await page.evaluate(([a, b]) => ({
            seule: !!document.getElementById(b),
            onglets: [...document.querySelectorAll(`#${a} .cbar-onglet`)].map(o => o.dataset.ongletId),
            ouvert: document.querySelector(`#${a} .cbar-onglet.ouvert`)?.dataset.ongletId,
            outils: document.querySelector(`#${a} .cwrap`).dataset.toolbarId
        }), [A, B]), { seule: false, onglets: [A, B], ouvert: B, outils: B });

    // Lâchée ailleurs : un déplacement, rien de plus.
    const c0 = await une(page, C);
    await glisserLaBarre(page, C, { x: 900, y: 300 });
    const c1 = await une(page, C);
    r.verifie('lâchée loin de tout titre, une barre se déplace simplement',
        !c1.dans && !(await une(page, A)).onglets.includes(C) && (c1.x !== c0.x || c1.y !== c0.y),
        JSON.stringify({ c0, c1 }));

    // =====================================================================
    // 2 bis. LE NOM ET L'ICÔNE, DANS LES RÉGLAGES DE LA BARRE
    //
    // « Comment régler les barres ? Il faudrait que ce soit au niveau des
    // barres, et leur donner un nom et leur mettre une icône. »
    // =====================================================================
    await page.hover(`#${A} .cbar-head`);
    await page.click(`#${A} .c-action.settings`);
    await page.waitForTimeout(200);
    const reglages = await page.evaluate((a) => {
        const m = document.querySelector(`#${a} .toolbar-menu.active`);
        const id = m && m.querySelector('.barre-identite');
        return { ouvert: !!m, enTete: !!id && id.previousElementSibling?.classList.contains('menu-drag-handle'),
            champ: !!m?.querySelector('.reglage-nom-champ'),
            icones: m ? m.querySelectorAll('.barre-icone').length : 0,
            fleches: !!m?.querySelector('.btn-left, .btn-right') };
    }, A);
    r.egal('la roue de la barre s’ouvre sur son nom et ses douze icônes, en tête, sans flèches à faire défiler',
        reglages, { ouvert: true, enTete: true, champ: true, icones: 12, fleches: false });

    const modeAvant = await page.evaluate(() => mode);
    await page.click(`#${A} .reglage-nom-champ`, { clickCount: 3 });
    await page.keyboard.type('Calcul mental');
    await page.waitForTimeout(150);
    const nomme = await page.evaluate(([a, b]) => ({
        nom: getStoredFloatingToolbars().find(t => t.id === b).name,
        hote: getStoredFloatingToolbars().find(t => t.id === a).name,
        onglet: document.querySelector(`#${a} .cbar-onglet[data-onglet-id="${b}"]`).getAttribute('aria-label'),
        mode, ouvert: !!document.querySelector(`#${a} .toolbar-menu.active`),
        ecrit: [...document.querySelectorAll(`#${a} .cbar-head, #${a} .cbar-onglets, #${a} .cwrap`)]
            .some(e => e.innerText.includes('Calcul'))
    }), [A, B]);
    r.egal('le nom va à l’onglet ouvert, se dit au survol de son onglet, et le panneau reste ouvert',
        { nom: nomme.nom, hote: nomme.hote, onglet: nomme.onglet, ouvert: nomme.ouvert },
        { nom: 'Calcul mental', hote: 'Vie de classe', onglet: 'Calcul mental', ouvert: true });
    r.egal('les lettres tapées sont un nom, pas des raccourcis', nomme.mode, modeAvant);
    r.verifie('et le nom ne s’écrit pas dans la barre', !nomme.ecrit);

    await page.click(`#${A} .barre-icone[data-icone="7"]`);
    await page.waitForTimeout(150);
    r.egal('une icône choisie d’un appui devient celle de l’onglet',
        await page.evaluate(([a, b]) => {
            const t = getStoredFloatingToolbars().find(x => x.id === b);
            const svg = document.querySelector(`#${a} .cbar-onglet[data-onglet-id="${b}"] svg`);
            return { rang: t.iconIndex, dessin: svg && svg.outerHTML === ICONES_DE_BARRE[7],
                choisie: document.querySelector(`#${a} .barre-icone.choisie`)?.dataset.icone };
        }, [A, B]), { rang: 7, dessin: true, choisie: '7' });
    // On lui rend son nom, pour la suite du chapitre.
    await page.click(`#${A} .reglage-nom-champ`, { clickCount: 3 });
    await page.keyboard.type('Maths');
    await page.click(`#${A} .barre-icone[data-icone="0"]`);
    await page.waitForTimeout(150);
    r.egal('et la première case rend l’icône de son premier outil', await page.evaluate((b) =>
        getStoredFloatingToolbars().find(x => x.id === b).iconIndex, B), 0);
    await page.keyboard.press('Escape');
    await page.mouse.click(1000, 650);
    await page.waitForTimeout(150);

    await page.hover('#system-toolbar-main .cbar-head');
    const colonneReglee = await page.evaluate(() => {
        document.querySelector('#system-toolbar-main .c-action.settings')?.click();
        const m = document.querySelector('#system-toolbar-main .toolbar-menu');
        const vu = { identite: !!m?.querySelector('.barre-identite') };
        m?.classList.remove('active');
        return vu;
    });
    r.egal('la colonne s’appelle « Outils » et garde son crayon : rien à y nommer', colonneReglee, { identite: false });

    // =====================================================================
    // 2 ter. CE QU'ON TIRE DE LA COLONNE Y RESTE
    //
    // « Quand on prend de la barre d'outils qui ne doit pas se défaire, ne
    // retire pas l'icône qu'on glisse. » Y compris un outil arrivé dans la
    // colonne après sa naissance : on le simule en l'ôtant de ses outils
    // « d'origine », comme chez un professeur qui a la colonne depuis
    // longtemps.
    // =====================================================================
    await page.evaluate(() => {
        const l = getStoredFloatingToolbars();
        const m = l.find(t => t.id === 'system-toolbar-main');
        m.initialItems = m.initialItems.filter(x => x !== 'legende');
        localStorage.setItem('board_floating_toolbars', JSON.stringify(l));
        renderFloatingToolbars();
    });
    await page.waitForTimeout(250);
    const leg = await boite(page, '#system-toolbar-main .cwrap > [data-drag-source-tool-id="legende"]');
    const versA = await boite(page, `#${A} .cwrap`);
    await page.mouse.move(leg.cx, leg.cy);
    await page.mouse.down();
    await page.mouse.move(leg.cx + 20, leg.cy + 10, { steps: 4 });
    await page.mouse.move(versA.cx, versA.cy, { steps: 10 });
    const pendantLeGeste = await page.evaluate(() => {
        const b = document.querySelector('#system-toolbar-main .cwrap > [data-drag-source-tool-id="legende"]');
        return getComputedStyle(b).display !== 'none' && !b.classList.contains('is-held');
    });
    await page.mouse.up();
    await page.waitForTimeout(300);
    r.verifie('pendant qu’on le glisse, l’outil reste à sa place dans la colonne', pendantLeGeste);
    const apresLeGeste = await page.evaluate((b) => ({
        colonne: getStoredFloatingToolbars().find(t => t.id === 'system-toolbar-main').items.includes('legende'),
        vu: !!document.querySelector('#system-toolbar-main .cwrap > [data-drag-source-tool-id="legende"]'),
        cible: getStoredFloatingToolbars().find(t => t.id === b).items.includes('legende')
    }), B);
    r.egal('lâché dans une barre, il y est copié — la colonne le garde, même arrivé après sa naissance',
        apresLeGeste, { colonne: true, vu: true, cible: true });

    const gomme = await boite(page, '#system-toolbar-main .cwrap > [data-drag-source-tool-id="eraser"]');
    const avantVide = await page.evaluate(() => getStoredFloatingToolbars().length);
    await page.mouse.move(gomme.cx, gomme.cy);
    await page.mouse.down();
    await page.mouse.move(gomme.cx + 20, gomme.cy + 10, { steps: 4 });
    await page.mouse.move(1000, 600, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(300);
    r.egal('lâché sur le tableau, il fait une barre neuve, et la colonne le garde',
        await page.evaluate((n) => {
            const l = getStoredFloatingToolbars();
            return { neuve: l.length === n + 1 && l[l.length - 1].items.join() === 'eraser',
                colonne: l.find(t => t.id === 'system-toolbar-main').items.includes('eraser') };
        }, avantVide), { neuve: true, colonne: true });
    await page.evaluate(() => {
        const l = getStoredFloatingToolbars();
        localStorage.setItem('board_floating_toolbars', JSON.stringify(l.slice(0, -1)));
        renderFloatingToolbars();
    });
    await page.waitForTimeout(250);

    // =====================================================================
    // 3. OUVRIR UN ONGLET, ET L'EN SORTIR
    // =====================================================================
    const oA = await boite(page, `#${A} .cbar-onglet[data-onglet-id="${A}"]`);
    await page.mouse.click(oA.cx, oA.cy);
    await page.waitForTimeout(200);
    r.egal('un appui sur un onglet l’ouvre, et montre ses outils',
        { actif: (await une(page, A)).actif,
            outils: await page.evaluate((a) => document.querySelector(`#${a} .cwrap`).dataset.toolbarId, A) },
        { actif: A, outils: A });

    // Tiré de dix pixels : c'est un appui, pas une sortie.
    let oB = await boite(page, `#${A} .cbar-onglet[data-onglet-id="${B}"]`);
    await page.mouse.move(oB.cx, oB.cy);
    await page.mouse.down();
    await page.mouse.move(oB.cx + 6, oB.cy + 8, { steps: 3 });
    await page.mouse.up();
    await page.waitForTimeout(200);
    r.egal('tiré de dix pixels, l’onglet reste un onglet, et s’ouvre',
        { dans: (await une(page, B)).dans, actif: (await une(page, A)).actif }, { dans: A, actif: B });

    // Tiré au-delà de 24 pixels : une barre, sous le doigt, qui suit encore.
    oB = await boite(page, `#${A} .cbar-onglet[data-onglet-id="${B}"]`);
    await page.mouse.move(oB.cx, oB.cy);
    await page.mouse.down();
    await page.mouse.move(oB.cx + 10, oB.cy + 120, { steps: 8 });
    const pendant = await page.evaluate((b) => !!document.getElementById(b), B);
    await page.mouse.move(oB.cx + 200, oB.cy + 260, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(300);
    const b2 = await une(page, B);
    const rb = await boite(page, `#${B}`);
    r.verifie('tiré hors de la rangée, l’onglet redevient une barre avant même qu’on lâche', pendant);
    r.verifie('libre, et posée là où on l’a lâchée — la barre a suivi le doigt',
        !b2.dans && !(await une(page, A)).onglets.length && rb
        && Math.abs(rb.x - (oB.cx + 200)) < 140 && Math.abs(rb.y - (oB.cy + 260)) < 60,
        JSON.stringify({ b2, rb, lache: { x: oB.cx + 200, y: oB.cy + 260 } }));
    r.egal('l’hôte resté seul n’a plus de rangée d’onglets',
        await page.evaluate((a) => document.querySelectorAll(`#${a} .cbar-onglet`).length, A), 0);

    // =====================================================================
    // 4. RÉDUITE, UNE BARRE PASSE DANS « BARRES », À CÔTÉ DE LA COLONNE
    // (le bouton lui-même est éprouvé au chapitre 161)
    // =====================================================================
    await page.evaluate(([a, b]) => reunirLesBarres(b, a), [A, B]);
    await page.waitForTimeout(200);
    // Le bouton paraît au survol de la barre, comme pour la main.
    await page.hover(`#${A} .cbar-head`);
    await page.click(`#${A} .c-action.min`);
    await page.waitForTimeout(250);
    const BANDE = (a) => {
        const btn = document.getElementById('bb-barres');
        if (typeof ouvrirLaListeDesBarres === 'function') ouvrirLaListeDesBarres();
        const ligne = document.querySelector(`#bb-liste-barres .bb-lb-barre[data-barre="${a}"]`);
        const res = {
            // « Barres » est toujours là : il se MONTRE allumé, ou grisé.
            montre: !!btn && !btn.disabled && btn.getClientRects().length > 0,
            nombre: btn ? btn.querySelector('.bb-barres-nombre').textContent : null,
            dit: ligne ? ligne.getAttribute('aria-label') : null,
            onglets: ligne?.querySelector('.bb-lb-onglets')?.textContent || null,
            quai: !!document.querySelector(`#dock .dock-item[data-target-id="${a}"]`),
            visible: !!document.getElementById(a) && getComputedStyle(document.getElementById(a)).display !== 'none'
        };
        if (typeof fermerLaListeDesBarres === 'function') fermerLaListeDesBarres();
        return res;
    };
    const bande = await page.evaluate(BANDE, A);
    r.egal('la barre réduite passe dans « Barres », qui compte une barre',
        { montre: bande.montre, nombre: bande.nombre }, { montre: true, nombre: '1' });
    r.egal('sa ligne dit les noms de tous ses onglets, et leur nombre',
        { dit: bande.dit, onglets: bande.onglets }, { dit: 'Rouvrir : Vie de classe · Maths', onglets: '2 onglets' });
    r.egal('le quai n’en reçoit rien, et la barre a quitté le tableau', { quai: bande.quai, visible: bande.visible },
        { quai: false, visible: false });
    r.verifie('le stockage relu est bien le même', await recharger(page));
    const apres = await page.evaluate(BANDE, A);
    r.verifie('elle y est encore après le rechargement', apres.dit === 'Rouvrir : Vie de classe · Maths', JSON.stringify(apres));
    await page.click('#bb-barres');
    await page.waitForTimeout(200);
    await page.click(`#bb-liste-barres .bb-lb-barre[data-barre="${A}"]`);
    await page.waitForTimeout(250);
    const rouverte = await page.evaluate(BANDE, A);
    r.egal('un appui sur sa ligne rouvre la barre, et « Barres » s’éteint',
        { montre: rouverte.montre, visible: rouverte.visible }, { montre: false, visible: true });

    // =====================================================================
    // 5. « MES BARRES » : SANS RIEN GLISSER
    // =====================================================================
    await page.evaluate(() => ouvrirLeCatalogue());
    await page.waitForTimeout(300);
    await page.click('#catalogue .cat-famille[data-cat="barres"]');
    await page.waitForTimeout(200);
    const GROUPES = () => [...document.querySelectorAll('#catalogue .cat-groupe')].map(g => ({
        nom: g.querySelector('.cat-groupe-nom').textContent,
        onglets: [...g.querySelectorAll('.cat-onglet-ligne')].map(l => l.dataset.onglet)
    }));
    r.egal('« Mes barres » montre chaque groupe avec ses onglets', await page.evaluate(GROUPES), [
        { nom: 'Vie de classe · Maths', onglets: [A, B] }, { nom: 'Chrono', onglets: [C] }]);
    await page.click(`#catalogue .cat-onglet-ligne[data-onglet="${B}"] .cat-separer`);
    await page.waitForTimeout(250);
    r.egal('« Séparer » sort l’onglet', { b: (await une(page, B)).dans, a: (await une(page, A)).onglets },
        { b: null, a: [] });
    await page.click(`#catalogue .cat-groupe[data-groupe="${C}"] .cat-joindre`);
    await page.waitForTimeout(150);
    const cibles = await page.evaluate(() => [...document.querySelectorAll('#catalogue .cat-barres .cat-barre')]
        .map(b => b.dataset.cible));
    r.verifie('« Joindre à… » propose les autres barres, la colonne comprise',
        cibles.includes(A) && cibles.includes(B) && cibles.includes(COL) && !cibles.includes(C), JSON.stringify(cibles));
    await page.click(`#catalogue .cat-barres .cat-barre[data-cible="${A}"]`);
    await page.waitForTimeout(250);
    r.egal('et y joint la barre comme un onglet', { c: (await une(page, C)).dans, a: (await une(page, A)).onglets },
        { c: A, a: [C] });
    await page.click(`#catalogue .cat-groupe[data-groupe="${A}"] .cat-ranger`);
    await page.waitForTimeout(250);
    r.verifie('« Ranger » l’envoie dans la bande',
        (await une(page, A)).minimized && (await page.evaluate(BANDE, A)).montre);
    await page.click(`#catalogue .cat-groupe[data-groupe="${A}"] .cat-afficher`);
    await page.waitForTimeout(250);
    r.verifie('« Afficher » la remet sur le tableau', !(await une(page, A)).minimized);
    await page.evaluate((c) => separerLOnglet(c), C);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);

    // =====================================================================
    // 6. LA COLONNE ACCUEILLE DES ONGLETS — TROIS AU PLUS
    // =====================================================================
    // On remet les barres à l'écart de la colonne, pour viser son titre.
    await page.evaluate(([a, b, c]) => {
        const l = getStoredFloatingToolbars();
        l.forEach(t => {
            if (t.id === a) { t.x = 500; t.y = 140; }
            if (t.id === b) { t.x = 500; t.y = 420; }
            if (t.id === c) { t.x = 900; t.y = 420; }
        });
        localStorage.setItem('board_floating_toolbars', JSON.stringify(l));
        renderFloatingToolbars();
    }, [A, B, C]);
    await page.waitForTimeout(300);
    const col = await boite(page, `#${COL}`);
    await glisserLaBarre(page, A, { x: col.cx, y: col.y + 12 });
    await page.waitForTimeout(100);
    const rangee = await boite(page, `#${COL} .cbar-onglets`);
    await glisserLaBarre(page, B, { x: col.cx, y: rangee.cy });
    const m = await une(page, COL);
    r.egal('la colonne reçoit des onglets, « Outils » le premier',
        await page.evaluate(() => [...document.querySelectorAll('#system-toolbar-main .cbar-onglet')]
            .map(o => o.dataset.ongletId)), [COL, A, B]);
    r.egal('et le stock le dit', m.onglets, [A, B]);

    const cAvant = await boite(page, `#${C}`);
    const refus = await glisserLaBarre(page, C, { x: col.cx, y: rangee.cy }, () => ({
        pleine: !!document.querySelector('#system-toolbar-main.cible-pleine'),
        dit: getComputedStyle(document.getElementById('system-toolbar-main'), '::before').content
    }));
    r.verifie('une quatrième est refusée, et la colonne le dit pendant qu’on vise',
        refus.pleine && /Plus de place/.test(refus.dit), JSON.stringify(refus));
    const cApres = await boite(page, `#${C}`);
    r.verifie('refusée, la barre revient d’où on l’a prise, au lieu de rester sur la colonne',
        !(await une(page, C)).dans && Math.abs(cApres.x - cAvant.x) <= 2 && Math.abs(cApres.y - cAvant.y) <= 2,
        JSON.stringify({ cAvant, cApres }));

    const oO = await boite(page, `#${COL} .cbar-onglet[data-onglet-id="${COL}"]`);
    await page.mouse.move(oO.cx, oO.cy);
    await page.mouse.down();
    await page.mouse.move(oO.cx + 300, oO.cy + 300, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(250);
    const m2 = await une(page, COL);
    r.egal('« Outils » ne sort jamais de la colonne', { dans: m2.dans, onglets: m2.onglets }, { dans: null, onglets: [A, B] });
    const oO2 = await boite(page, `#${COL} .cbar-onglet[data-onglet-id="${COL}"]`);
    await page.mouse.click(oO2.cx, oO2.cy);
    await page.waitForTimeout(200);
    r.egal('un appui sur « Outils » rend les outils de la colonne, en familles',
        { actif: (await une(page, COL)).actif,
            filets: await page.evaluate(() => document.querySelectorAll('#system-toolbar-main .famille-filet').length) },
        { actif: COL, filets: 4 });

    // =====================================================================
    // 7. UNE LISTE ABÎMÉE EST RÉPARÉE
    // =====================================================================
    const repare = await page.evaluate(([a, b, c]) => {
        // Une quatrième barre, pour une chaîne : D invitée de C, elle-même
        // invitée de la colonne. Les onglets ne s'emboîtent pas.
        const tous = catalogueDesOutils().filter(o => o.categorie !== 'Écrire et tracer').map(o => o.id);
        createFloatingToolbar(700, 600, tous.slice(9, 11));
        const l = getStoredFloatingToolbars();
        const d = l[l.length - 1].id;
        l.forEach(t => {
            if (t.id === 'system-toolbar-main') { t.onglets = [a, c, 'barre-disparue']; t.ongletActif = 'barre-disparue'; }
            if (t.id === a) t.dans = 'system-toolbar-main';
            if (t.id === b) t.dans = 'barre-disparue';
            if (t.id === c) { t.dans = 'system-toolbar-main'; t.onglets = [d]; }
            if (t.id === d) t.dans = c;
        });
        localStorage.setItem('board_floating_toolbars', JSON.stringify(l));
        renderFloatingToolbars();
        const apres = getStoredFloatingToolbars();
        const voir = (id) => apres.find(t => t.id === id);
        return {
            orpheline: voir(b).dans || null, visible: !!document.getElementById(b),
            colonne: voir('system-toolbar-main').onglets, actif: voir('system-toolbar-main').ongletActif,
            hoteInvite: !!(voir(c).dans && voir(c).onglets && voir(c).onglets.length),
            d: { dans: voir(d).dans || null, visible: !!document.getElementById(d) }
        };
    }, [A, B, C]);
    r.egal('une invitée sans hôte redevient une barre, et se dessine', { o: repare.orpheline, v: repare.visible },
        { o: null, v: true });
    r.verifie('l’hôte oublie l’onglet disparu, et ouvre un onglet qui existe',
        !repare.colonne.includes('barre-disparue') && repare.actif !== 'barre-disparue', JSON.stringify(repare));
    r.verifie('une barre n’est jamais à la fois hôte et invitée', !repare.hoteInvite, JSON.stringify(repare));
    r.egal('l’invitée d’une invitée redevient une barre, visible', repare.d, { dans: null, visible: true });
    r.egal('la colonne garde ses onglets valables', repare.colonne, [A, C]);

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
