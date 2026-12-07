// Chapitre 165 — LES GESTES TIENNENT PAROLE
//
// L'audit d'usage a relevé des gestes qui ne faisaient pas ce qu'ils disent :
//
//   - « Annuler » ne défaisait pas une figure d'un coup : un rectangle laissait
//     une croix orpheline, un triangle demandait quatre Annuler ;
//   - supprimer une page ne s'annulait pas, et le Ctrl+Z suivant défaisait le
//     dernier geste de la page d'arrivée ;
//   - pincer pour zoomer, le crayon en main, laissait un point d'encre et
//     vidait « Refaire » ; le pourcentage restait à 100 % ;
//   - le post-it disait « cliquez », et un clic ne posait rien ;
//   - Verr. Maj allumé, Ctrl+Z ne faisait rien ;
//   - Échap ne fermait pas « Tous les outils » au premier appui ;
//   - « Renommer la page » proposait un bouton « Créer le tampon » ;
//   - l'export proposait la date en guise de nom, et des « / » dans le nom
//     du fichier ;
//   - un PDF posé avec le cercle en main : le premier clic sur le document
//     commençait un cercle.
const { creerRapport, ouvrirApp, pdfA4 } = require('./harness.cjs');

module.exports = async function (browser) {
    const r = creerRapport('Les gestes tiennent parole');
    const { page, erreurs, context } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 }, tactile: true });
    await page.waitForTimeout(1200);

    const repartir = () => page.evaluate(() => {
        clearBoardAndPages(); zoom = 1; panX = 0; panY = 0;
        if (typeof majPastilleZoom === 'function') majPastilleZoom();
        saveState(); draw();
    });
    const vers = (x, y) => page.evaluate(([x, y]) => {
        const b = canvas.getBoundingClientRect();
        return [b.left + x, b.top + y];
    }, [x, y]);
    const cliquer = async (x, y) => {
        const [cx, cy] = await vers(x, y);
        await page.mouse.click(cx, cy);
        await page.waitForTimeout(120);
    };
    const compte = () => page.evaluate(() => ({
        pts: points.length, seg: segments.length, rect: rectangles.length, pol: polygons.length,
        cir: circles.length, fh: freehands.length
    }));
    const annuler = () => page.evaluate(() => undo());
    const touche = (key, opts = {}) => page.evaluate(([key, opts]) => {
        window.dispatchEvent(new KeyboardEvent('keydown', Object.assign({ key, bubbles: true, cancelable: true }, opts)));
    }, [key, opts]);

    // =====================================================================
    // 1. UNE FIGURE, UN « ANNULER »
    // =====================================================================
    await repartir();
    await page.evaluate(() => setMode('rectangle'));
    await cliquer(300, 300); await cliquer(500, 450);
    r.egal('le rectangle est tracé, avec ses deux sommets', await compte(), { pts: 2, seg: 0, rect: 1, pol: 0, cir: 0, fh: 0 });
    await annuler();
    r.egal('UN « Annuler » défait le rectangle ET ses sommets : aucune croix orpheline', await compte(), { pts: 0, seg: 0, rect: 0, pol: 0, cir: 0, fh: 0 });

    await page.evaluate(() => setMode('polygon'));
    await cliquer(300, 300); await cliquer(500, 300); await cliquer(400, 450); await cliquer(300, 300);
    r.egal('le triangle est fermé', (await compte()).pol, 1);
    await annuler();
    r.egal('UN « Annuler » défait le triangle entier', await compte(), { pts: 0, seg: 0, rect: 0, pol: 0, cir: 0, fh: 0 });

    // Abandonner une figure ne laisse rien
    await page.evaluate(() => setMode('segment'));
    await cliquer(300, 300);
    r.egal('le premier sommet d\'un segment s\'affiche pendant qu\'on trace', (await compte()).pts, 1);
    await touche('Escape');
    r.egal('Échap abandonne le segment : son sommet ne reste pas', (await compte()).pts, 0);
    await page.evaluate(() => setMode('polygon'));
    await cliquer(300, 300); await cliquer(500, 300);
    await page.evaluate(() => setMode('pointer'));
    r.egal('changer d\'outil abandonne la figure commencée, sommets compris', (await compte()).pts, 0);

    // Un point qui existait n'est pas à nous
    await page.evaluate(() => { setMode('point'); });
    await cliquer(300, 300);
    await page.evaluate(() => setMode('segment'));
    await cliquer(300, 300);
    await touche('Escape');
    r.egal('un point déjà posé, pris pour sommet puis abandonné, reste', (await compte()).pts, 1);
    await page.evaluate(() => setMode('pointer'));

    // =====================================================================
    // 2. UNE PAGE SUPPRIMÉE SE REND PAR « ANNULER »
    // =====================================================================
    await repartir();
    const pagesPretes = await page.evaluate(() => {
        // Trois pages, chacune son mot, construites comme le bouton « + » le ferait.
        syncPage();
        const vide = () => ({ points: [], segments: [], circles: [], rectangles: [], freehands: [], curves: [], polygons: [], arcs: [], images: [], htmlPostits: [] });
        pages = [
            Object.assign(vide(), { texts: [{ id: 9001, x: 50, y: 50, content: 'PAGE-UN', color: '#000', fontSize: 30, z: 1 }] }),
            Object.assign(vide(), { texts: [{ id: 9002, x: 50, y: 50, content: 'PAGE-DEUX', color: '#000', fontSize: 30, z: 1 }] }),
            Object.assign(vide(), { texts: [{ id: 9003, x: 50, y: 50, content: 'PAGE-TROIS', color: '#000', fontSize: 30, z: 1 }] })
        ];
        currentPageIndex = -1; loadPage(2);
        return pages.length;
    });
    r.egal('trois pages, on regarde la troisième', pagesPretes, 3);
    await page.evaluate(() => { supprimerLaPage(2); });
    await page.waitForTimeout(200);
    await page.evaluate(() => document.getElementById('confirm-yes-btn').click());
    await page.waitForTimeout(300);
    const apresSuppr = await page.evaluate(() => ({ n: pages.length, ici: currentPageIndex, ecran: texts.map(t => t.content).join('/') }));
    r.egal('la page 3 est supprimée, on est sur la page 2', apresSuppr, { n: 2, ici: 1, ecran: 'PAGE-DEUX' });
    await touche('z', { ctrlKey: true });
    await page.waitForTimeout(300);
    const rendue = await page.evaluate(() => {
        syncPage();
        return { n: pages.length, ici: currentPageIndex, mots: pages.map(p => (p.texts || []).map(t => t.content).join('/')) };
    });
    r.egal('Ctrl+Z rend la page supprimée, à sa place, et l\'on y retourne', rendue,
        { n: 3, ici: 2, mots: ['PAGE-UN', 'PAGE-DEUX', 'PAGE-TROIS'] });
    // … et la page 2 n'a rien perdu (c'est ELLE que l'ancien Ctrl+Z défaisait).

    // Un geste après la suppression : la page ne revient plus, Annuler défait le geste
    await page.evaluate(() => { supprimerLaPage(2); });
    await page.waitForTimeout(200);
    await page.evaluate(() => document.getElementById('confirm-yes-btn').click());
    await page.waitForTimeout(300);
    await page.evaluate(() => { texts.push({ id: nextId++, x: 50, y: 150, content: 'GESTE-APRES', color: '#000', fontSize: 30, z: globalZ++ }); saveState(); });
    await annuler();
    const apresGeste = await page.evaluate(() => ({ n: pages.length, ecran: texts.map(t => t.content).join('/') }));
    r.egal('un geste fait après : « Annuler » défait ce geste, pas la suppression', apresGeste, { n: 2, ecran: 'PAGE-DEUX' });

    // =====================================================================
    // 3. PINCER, LE CRAYON EN MAIN
    // =====================================================================
    await repartir();
    await page.evaluate(() => setMode('freehand'));
    // Un trait, annulé : « Refaire » a de quoi refaire.
    const [ax, ay] = await vers(300, 300), [bx, by] = await vers(500, 300);
    await page.mouse.move(ax, ay); await page.mouse.down();
    for (let s = 1; s <= 10; s++) await page.mouse.move(ax + (bx - ax) * s / 10, ay);
    await page.mouse.up(); await page.waitForTimeout(200);
    await annuler();
    const avantPince = await page.evaluate(() => ({ fh: freehands.length, refaire: historyIndex < history.length - 1 }));
    const cdp = await context.newCDPSession(page);
    const [cx, cy] = await vers(600, 400);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx, y: cy, id: 1 }] });
    await page.waitForTimeout(30);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx, y: cy, id: 1 }, { x: cx + 100, y: cy, id: 2 }] });
    for (let s = 1; s <= 10; s++) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx - s * 10, y: cy + s * 3, id: 1 }, { x: cx + 100 + s * 10, y: cy, id: 2 }] });
        await page.waitForTimeout(20);
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(400);
    const apresPince = await page.evaluate(() => ({
        fh: freehands.length, refaire: historyIndex < history.length - 1, zoom: Math.round(zoom * 100),
        pastilles: [...document.querySelectorAll('.bb-zoom-pct, #zoom-pct, .zoom-pct, [data-role="zoom-pct"]')]
            .map(e => e.textContent.trim()).filter(Boolean)
    }));
    r.verifie('le pincement a bien zoomé (' + apresPince.zoom + ' %)', apresPince.zoom > 150);
    r.egal('pincer le crayon en main ne laisse aucun point d\'encre', apresPince.fh, avantPince.fh);
    r.verifie('… et « Refaire » garde de quoi refaire', avantPince.refaire && apresPince.refaire);
    const lu = await page.evaluate(() => {
        const t = [...document.querySelectorAll('body *')].filter(e => e.children.length === 0 && e.getClientRects().length
            && /^\d{2,3}\s?%$/.test((e.textContent || '').trim()));
        return t.map(e => (e.textContent || '').trim());
    });
    r.verifie('le pourcentage affiché suit le pincement (« ' + lu.join(', ') + ' » pour ' + apresPince.zoom + ' %)',
        lu.length > 0 && lu.every(t => parseInt(t, 10) === apresPince.zoom));

    // =====================================================================
    // 4. UN TOUCHER POSE UN POST-IT
    // =====================================================================
    await repartir();
    await page.evaluate(() => setMode('postit'));
    await page.waitForTimeout(200);
    await cliquer(400, 300);
    await page.waitForTimeout(300);
    const postit = await page.evaluate(() => ({
        n: htmlPostits.length,
        focus: !!(document.activeElement && document.activeElement.classList.contains('html-postit-body'))
    }));
    r.egal('un simple clic pose un post-it', postit.n, 1);
    r.verifie('… et l\'on y écrit aussitôt (les lettres ne partent pas en raccourcis)', postit.focus);
    await page.keyboard.type('Tt');
    r.egal('taper « Tt » écrit dans le post-it, sans prendre l\'outil Texte', await page.evaluate(() => mode), 'pointer');
    await page.evaluate(() => { if (document.activeElement) document.activeElement.blur(); });

    // =====================================================================
    // 5. VERR. MAJ N'EMPÊCHE PAS D'ANNULER
    // =====================================================================
    await repartir();
    await page.evaluate(() => { texts.push({ id: nextId++, x: 50, y: 50, content: 'A', color: '#000', fontSize: 30, z: globalZ++ }); saveState(); });
    await touche('Z', { ctrlKey: true });   // Verr. Maj : « Z » sans Maj
    r.egal('Ctrl+Z avec Verr. Maj annule', await page.evaluate(() => texts.length), 0);
    await touche('Z', { ctrlKey: true, shiftKey: true });
    r.egal('Ctrl+Maj+Z refait', await page.evaluate(() => texts.length), 1);
    await touche('Y', { ctrlKey: true });
    r.egal('Ctrl+Y avec Verr. Maj ne fait rien de travers (rien à refaire)', await page.evaluate(() => texts.length), 1);

    // =====================================================================
    // 6. ÉCHAP FERME « TOUS LES OUTILS » AU PREMIER APPUI
    // =====================================================================
    await page.evaluate(() => ouvrirLeCatalogue());
    await page.waitForTimeout(300);
    const ouvert = await page.evaluate(() => {
        const b = document.getElementById('catalogue');
        return !!b && b.style.display !== 'none' && document.activeElement && document.activeElement.classList.contains('cat-champ');
    });
    r.verifie('« Tous les outils » s\'ouvre, le curseur dans la recherche', ouvert);
    await page.keyboard.type('cer');
    await page.keyboard.press('Escape');
    const apresUn = await page.evaluate(() => ({ ouvert: document.getElementById('catalogue').style.display !== 'none',
        champ: document.querySelector('#catalogue .cat-champ').value }));
    r.egal('un premier Échap vide la recherche, la fenêtre reste', apresUn, { ouvert: true, champ: '' });
    await page.keyboard.press('Escape');
    r.egal('le champ vide, Échap ferme la fenêtre', await page.evaluate(() => document.getElementById('catalogue').style.display), 'none');

    // =====================================================================
    // 7. CHAQUE BOÎTE DIT CE QUE FAIT SON BOUTON
    // =====================================================================
    await page.evaluate(() => { window.__ligne = demanderUneLigne('Renommer la page', 'Nom de la page', 'Exercices'); });
    await page.waitForTimeout(300);
    r.egal('« Renommer la page » propose « Valider », pas « Créer le tampon »',
        await page.evaluate(() => document.getElementById('custom-prompt-ok').textContent.trim()), 'Valider');
    await page.evaluate(() => document.getElementById('custom-prompt-cancel').click());
    await page.evaluate(() => openCustomPrompt('Un outil', [{ label: 'Taille', type: 'number', value: 3 }], null, () => { }));
    await page.waitForTimeout(200);
    r.egal('un outil garde « Créer le tampon »',
        await page.evaluate(() => document.getElementById('custom-prompt-ok').textContent.trim()), 'Créer le tampon');
    await page.evaluate(() => document.getElementById('custom-prompt-cancel').click());
    await page.evaluate(() => { window.__ligne = demanderUneLigne('Renommer la page', 'Nom', ''); });
    await page.waitForTimeout(200);
    r.egal('… et le mot de l\'outil ne déborde pas sur la boîte suivante',
        await page.evaluate(() => document.getElementById('custom-prompt-ok').textContent.trim()), 'Valider');
    await page.evaluate(() => document.getElementById('custom-prompt-cancel').click());

    // =====================================================================
    // 8. L'EXPORT PROPOSE LE NOM DE LA SÉANCE, SANS « / »
    // =====================================================================
    const exportNom = await page.evaluate(() => {
        selectedBoardId = null;
        const champ = document.getElementById('project-name-input');
        champ.value = '07/12/26';                      // la date, posée par l'application
        const sansNom = tableauDeLEcranPourExport().name;
        champ.value = 'Fractions 5e B';
        const avecNom = tableauDeLEcranPourExport().name;
        const props = generateNameProposals('Cours 3/4');
        return { sansNom, avecNom, premier: props[0], barres: props.filter(p => /[\/\\:*?"<>|]/.test(p)).length, doublons: props.length - new Set(props).size };
    });
    r.egal('sans nom, l\'export dit « Tableau sans nom », comme la bande — pas la date', exportNom.sansNom, 'Tableau sans nom');
    r.egal('avec un nom, c\'est ce nom', exportNom.avecNom, 'Fractions 5e B');
    r.egal('la première proposition est le nom lui-même, rendu valable pour un fichier', exportNom.premier, 'Cours 3-4');
    r.egal('aucune proposition ne contient de signe refusé par les systèmes, ni de doublon', [exportNom.barres, exportNom.doublons], [0, 0]);

    // =====================================================================
    // 9. UN PDF POSÉ AVEC LE CERCLE EN MAIN
    // =====================================================================
    await repartir();
    await page.evaluate(() => setMode('circle'));
    await page.evaluate(async ({ octets }) => {
        await poserPdfFeuilletable(new File([new Uint8Array(octets)], 'poly.pdf', { type: 'application/pdf' }));
        await new Promise(k => setTimeout(k, 1200));
    }, { octets: Array.from(pdfA4(2)) });
    r.egal('poser un PDF, le cercle en main, rend le pointeur', await page.evaluate(() => mode), 'pointer');
    r.egal('… et le document reste sélectionné', await page.evaluate(() => selectedItems.length === 1 && selectedItems[0].type), 'image');

    r.egal('aucune erreur de page', erreurs.length, 0, erreurs.slice(0, 3).join(' | '));
    await context.close();
    return r.bilan();
};
