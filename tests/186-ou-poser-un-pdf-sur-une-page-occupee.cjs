// Chapitre 186 — OÙ POSER UN PDF QUI ARRIVE SUR UNE PAGE OCCUPÉE
//
//   « Quand on glisse un PDF sur une page existante, il faut demander si on
//     met à côté, ou sur une nouvelle page, ou tout effacer pour mettre le
//     nouveau PDF. » — et, pour « tout effacer » : « les deux », c'est-à-dire
//     « Remplacer cette page » ET « Nouveau tableau ».
//
// Ce chapitre garde :
//   1. que sur une page vierge, rien n'est demandé ;
//   2. que sur une page occupée, la question vient AVANT que rien ne bouge,
//      avec ses quatre choix nommés, le plus sûr en tête ;
//   3. que chaque choix fait ce qu'il dit — et que « Remplacer » se défait
//      d'un seul Ctrl+Z, que « Nouveau tableau » range d'abord l'ancien ;
//   4. que renoncer (Échap, la croix, « Ne pas le poser ») ne pose rien, et
//      qu'un second PDF lâché pendant la question la remplace sans laisser la
//      première suspendue ;
//   5. que « Toujours faire ainsi » se retient, et se reprend dans les
//      réglages des médias, à côté du mode d'arrivée du PDF ;
//   6. qu'« Importer » pose la même question ;
//   7. qu'un PDF ouvert depuis l'ordinateur va sur une page à lui, sans
//      seconde question.
const { creerRapport, ouvrirApp, APP_URL, petitPdf } = require('./harness.cjs');

function fileDeLancement(octets) {
    Object.defineProperty(window, 'launchQueue', {
        configurable: true, writable: true,
        value: {
            setConsumer(f) {
                const fichier = new File([new Uint8Array(octets)], 'exercice.pdf', { type: 'application/pdf' });
                f({ files: [{ getFile: async () => fichier }] });
            }
        }
    });
}

const ETAT = () => {
    const docs = (liste) => (liste || []).filter(o => o && o.pluginData && o.pluginData.id === 'pdfDoc').length;
    return {
        pages: pages.length,
        ici: currentPageIndex,
        mots: texts.map(t => t.content),
        pdf: docs(images),
        question: !!document.getElementById('pdf-ou-modal')
    };
};

module.exports = async function (browser) {
    const r = creerRapport('Où poser un PDF qui arrive sur une page occupée');
    const octets = Array.from(petitPdf());
    const { context, page, erreurs } = await ouvrirApp(browser, { viewport: { width: 1280, height: 720 } });
    await page.goto(APP_URL + '?disposition=nouvelle');
    await page.waitForFunction(() => window.PluginManager && Object.keys(PluginManager.plugins).length > 50,
        { timeout: 20000 });
    await page.waitForTimeout(1000);
    await page.evaluate(() => document.querySelectorAll('#premier-ecran, #demo-invite, .modal-backdrop')
        .forEach(e => e.remove()));
    await page.evaluate('window.ETAT = ' + ETAT.toString());

    // Un mot sur la page, comme l'enseignant l'aurait écrit.
    const ecrire = (mot) => page.evaluate((mot) => {
        texts.push({ id: nextId++, x: 200, y: 200, content: mot, color: '#2d3436', fontSize: 30,
            fontFamily: 'sans-serif', align: 'left', lineHeight: 36, z: globalZ++ });
        saveState(); draw();
    }, mot);
    // Le PDF glissé sur le tableau, par le vrai dépôt.
    const glisser = () => page.evaluate(({ octets }) => {
        const dt = new DataTransfer();
        dt.items.add(new File([new Uint8Array(octets)], 'exercice.pdf', { type: 'application/pdf' }));
        document.getElementById('board').dispatchEvent(new DragEvent('drop',
            { bubbles: true, cancelable: true, clientX: 640, clientY: 360, dataTransfer: dt }));
    }, { octets });
    const attendreLePdf = () => page.waitForFunction(() => ETAT().pdf > 0, { timeout: 10000 }).catch(() => null);
    const etat = () => page.evaluate(() => ETAT());
    const repartir = () => page.evaluate(() => {
        document.querySelectorAll('#pdf-ou-modal').forEach(m => m.remove());
        commencerUnDocumentVide();
    });

    // =====================================================================
    // 1. SUR UNE PAGE VIERGE, RIEN N'EST DEMANDÉ
    // =====================================================================
    await glisser();
    await attendreLePdf();
    const vierge = await etat();
    r.egal('sur une page vierge, le PDF se pose sans question, sur cette page',
        [vierge.question, vierge.pages, vierge.pdf], [false, 1, 1]);

    // =====================================================================
    // 2. SUR UNE PAGE OCCUPÉE, LA QUESTION VIENT AVANT QUE RIEN NE BOUGE
    // =====================================================================
    await repartir();
    await ecrire('Cours du jour');
    await glisser();
    await page.waitForSelector('#pdf-ou-modal', { timeout: 5000 }).catch(() => null);
    await page.waitForTimeout(800);
    const pendant = await page.evaluate(() => {
        const m = document.getElementById('pdf-ou-modal');
        if (!m) return null;
        const choix = [...m.querySelectorAll('[data-choix]')];
        return {
            ...ETAT(),
            choix: choix.map(b => b.querySelector('.pdf-ou-nom').textContent),
            premierPlein: choix[0] && choix[0].classList.contains('primary'),
            focus: document.activeElement === choix[0],
            nom: m.querySelector('.modal-text').textContent.includes('exercice.pdf'),
            renoncer: !!m.querySelector('.pdf-ou-renoncer'),
            toujours: !!m.querySelector('#pdf-ou-toujours'),
            visible: m.getBoundingClientRect().width > 0
        };
    });
    r.egal('sur une page occupée, la question est là et le PDF n\'est pas encore posé',
        pendant && [pendant.question, pendant.visible, pendant.pdf, pendant.mots], [true, true, 0, ['Cours du jour']]);
    r.egal('elle nomme ses quatre choix, la nouvelle page en tête',
        pendant && pendant.choix,
        ['Sur une nouvelle page', 'À côté, sur cette page', 'Remplacer cette page', 'Nouveau tableau']);
    r.verifie('le premier choix est plein et a la main, le nom du fichier est dit, on peut renoncer ou retenir',
        !!pendant && pendant.premierPlein && pendant.focus && pendant.nom && pendant.renoncer && pendant.toujours,
        JSON.stringify(pendant));

    // =====================================================================
    // 3. CHAQUE CHOIX FAIT CE QU'IL DIT
    // =====================================================================
    await page.click('#pdf-ou-modal [data-choix="nouvelle-page"]');
    await attendreLePdf();
    const nouvelle = await etat();
    const pageUne = await page.evaluate(() => {
        const p = pages[0];
        return { mots: (p.texts || []).map(t => t.content),
                 pdf: (p.images || []).filter(o => o.pluginData && o.pluginData.id === 'pdfDoc').length };
    });
    r.egal('« Sur une nouvelle page » : une page de plus, le PDF seul dessus, et l\'on y est',
        [nouvelle.question, nouvelle.pages, nouvelle.ici, nouvelle.pdf, nouvelle.mots], [false, 2, 1, 1, []]);
    r.egal('… et la page d\'où l\'on venait n\'a pas bougé', pageUne, { mots: ['Cours du jour'], pdf: 0 });

    await repartir();
    await ecrire('Cours du jour');
    await glisser();
    await page.waitForSelector('#pdf-ou-modal', { timeout: 5000 });
    await page.click('#pdf-ou-modal [data-choix="a-cote"]');
    await attendreLePdf();
    const aCote = await etat();
    r.egal('« À côté, sur cette page » : le PDF rejoint ce qui est écrit, sur la même page',
        [aCote.pages, aCote.ici, aCote.pdf, aCote.mots], [1, 0, 1, ['Cours du jour']]);

    await repartir();
    await ecrire('Cours du jour');
    await glisser();
    await page.waitForSelector('#pdf-ou-modal', { timeout: 5000 });
    await page.click('#pdf-ou-modal [data-choix="remplacer"]');
    await attendreLePdf();
    const remplace = await etat();
    r.egal('« Remplacer cette page » : ce qui était écrit s\'en va, le PDF prend la page',
        [remplace.pages, remplace.pdf, remplace.mots], [1, 1, []]);
    await page.evaluate(() => undo());
    await page.waitForTimeout(300);
    const defait = await etat();
    r.egal('… et un seul Ctrl+Z rend la page telle qu\'elle était', [defait.pdf, defait.mots], [0, ['Cours du jour']]);

    await repartir();
    await page.evaluate(() => { const i = document.getElementById('project-name-input'); i.value = 'Fractions 5e'; currentBoardName = 'Fractions 5e'; });
    await ecrire('Cours du jour');
    const avantNeuf = await page.evaluate(() => savedTableaux.length);
    await glisser();
    await page.waitForSelector('#pdf-ou-modal', { timeout: 5000 });
    await page.click('#pdf-ou-modal [data-choix="nouveau-tableau"]');
    await attendreLePdf();
    await page.waitForTimeout(300);
    const neuf = await page.evaluate(async () => {
        const fiche = savedTableaux.find(t => t.name === 'Fractions 5e');
        const donnees = fiche ? await localforage.getItem('data_' + fiche.id) : null;
        const mots = donnees ? JSON.stringify(donnees.pages).includes('Cours du jour') : false;
        return { ...ETAT(), range: !!fiche, motsGardes: mots, nom: document.getElementById('project-name-input').value,
                 lie: selectedBoardId === (fiche && fiche.id) };
    });
    r.egal('« Nouveau tableau » : l\'ancien est rangé dans « Mes tableaux », avec ce qui y était écrit',
        [neuf.range, neuf.motsGardes, await page.evaluate(() => savedTableaux.length) - avantNeuf], [true, true, 1]);
    r.egal('… et l\'on repart d\'un tableau neuf, à une page, le PDF seul dessus, sous un autre nom',
        [neuf.pages, neuf.pdf, neuf.mots, neuf.nom !== 'Fractions 5e', neuf.lie], [1, 1, [], true, false]);

    // Si le disque refuse de ranger, on ne repart pas de blanc.
    await repartir();
    await ecrire('Cours du jour');
    await page.evaluate(() => { window.__vraiRanger = saveCurrentBoard; saveCurrentBoard = async () => false; });
    await glisser();
    await page.waitForSelector('#pdf-ou-modal', { timeout: 5000 });
    await page.click('#pdf-ou-modal [data-choix="nouveau-tableau"]');
    await page.waitForTimeout(1500);
    const refuse = await etat();
    await page.evaluate(() => { saveCurrentBoard = window.__vraiRanger; });
    r.egal('si « Mes tableaux » refuse d\'écrire, rien n\'est effacé et le PDF n\'est pas posé',
        [refuse.pdf, refuse.mots], [0, ['Cours du jour']]);

    // =====================================================================
    // 4. RENONCER NE POSE RIEN
    // =====================================================================
    const renonces = {};
    const facons = {
        echap: () => page.keyboard.press('Escape'),
        croix: () => page.click('#pdf-ou-modal .fen-fermer'),
        bouton: () => page.click('#pdf-ou-modal .pdf-ou-renoncer')
    };
    // (Les fenêtres n'ont pas de voile : le tableau reste à portée derrière
    // elles, et un clic à côté n'y répond pas à leur place.)
    for (const [nom, faire] of Object.entries(facons)) {
        await repartir();
        await ecrire('Cours du jour');
        await glisser();
        await page.waitForSelector('#pdf-ou-modal', { timeout: 5000 });
        await page.waitForTimeout(400);
        await faire().catch(() => null);
        await page.waitForTimeout(1200);
        const e = await etat();
        renonces[nom] = [e.question, e.pdf, e.pages, e.mots.length];
    }
    r.egal('Échap, la croix et « Ne pas le poser » renoncent : rien n\'est posé ni effacé',
        renonces, { echap: [false, 0, 1, 1], croix: [false, 0, 1, 1], bouton: [false, 0, 1, 1] });

    // ÉCHAP RÉPOND À LA QUESTION, ET À ELLE SEULE : derrière, le tableau
    // garde son outil et ce qu'on tenait.
    await repartir();
    await ecrire('Cours du jour');
    await page.evaluate(() => { setMode('freehand'); });
    await glisser();
    await page.waitForSelector('#pdf-ou-modal', { timeout: 5000 });
    await page.waitForTimeout(400);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    r.egal('Échap ferme la question sans changer l\'outil du tableau',
        await page.evaluate(() => [!!document.getElementById('pdf-ou-modal'), mode]), [false, 'freehand']);
    await page.evaluate(() => setMode('pointer'));

    // Un second PDF pendant la question : la première renonce, une seule
    // question reste, et l'on y répond pour le second.
    await repartir();
    await ecrire('Cours du jour');
    await page.evaluate(() => {
        window.__premiere = 'en attente';
        demanderOuPoserLePdf('premier.pdf').then(r => { window.__premiere = r; });
    });
    await page.waitForTimeout(200);
    await glisser();
    await page.waitForTimeout(600);
    const double = await page.evaluate(() => ({
        premiere: window.__premiere,
        questions: document.querySelectorAll('#pdf-ou-modal').length,
        nom: (document.querySelector('#pdf-ou-modal .modal-text') || {}).textContent || ''
    }));
    r.egal('un second PDF pendant la question : la première renonce, une seule question reste, pour le second',
        [double.premiere, double.questions, double.nom.includes('exercice.pdf')], [null, 1, true]);
    await page.click('#pdf-ou-modal [data-choix="a-cote"]');
    await attendreLePdf();
    r.egal('… et y répondre pose bien le second', (await etat()).pdf, 1);

    // =====================================================================
    // 5. « TOUJOURS FAIRE AINSI » SE RETIENT, ET SE REPREND DANS LES RÉGLAGES
    // =====================================================================
    await repartir();
    await ecrire('Cours du jour');
    await glisser();
    await page.waitForSelector('#pdf-ou-modal', { timeout: 5000 });
    await page.check('#pdf-ou-toujours');
    await page.click('#pdf-ou-modal [data-choix="a-cote"]');
    await attendreLePdf();
    const retenu = await page.evaluate(() => ({
        memoire: localStorage.getItem('board_pdf_page_occupee'),
        reglage: (document.getElementById('pdf-page-occupee-select') || {}).value
    }));
    r.egal('la réponse est retenue, et le réglage du mode PDF la montre', [retenu.memoire, retenu.reglage],
        ['a-cote', 'a-cote']);

    await glisser();
    await page.waitForTimeout(400);
    const sansQuestion = await etat();
    await page.waitForFunction(() => ETAT().pdf >= 2, { timeout: 10000 }).catch(() => null);
    const deuxieme = await etat();
    r.egal('le PDF suivant ne demande plus rien, et va « à côté »',
        [sansQuestion.question, deuxieme.pdf, deuxieme.pages], [false, 2, 1]);

    // Le réglage, à côté du mode d'arrivée du PDF, nomme tous les choix et
    // rend la question.
    const options = await page.evaluate(() => [...document.querySelectorAll('#pdf-page-occupee-select option')]
        .map(o => o.textContent.trim()));
    r.egal('le réglage nomme les choix, « Me demander » en tête', options,
        ['Me demander', 'Sur une nouvelle page', 'À côté, sur cette page', 'Remplacer cette page', 'Nouveau tableau']);
    await page.evaluate(() => {
        const choix = document.getElementById('pdf-page-occupee-select');
        choix.value = 'demander';
        choix.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await page.waitForTimeout(200);
    await glisser();
    await page.waitForSelector('#pdf-ou-modal', { timeout: 3000 }).catch(() => null);
    const rendue = await page.evaluate(() => ({ q: !!document.getElementById('pdf-ou-modal'),
        memoire: localStorage.getItem('board_pdf_page_occupee'),
        reglage: (document.getElementById('pdf-page-occupee-select') || {}).value }));
    r.egal('« Me demander » dans le réglage : la question revient', rendue,
        { q: true, memoire: null, reglage: 'demander' });
    await page.keyboard.press('Escape');

    // =====================================================================
    // 6. « IMPORTER » POSE LA MÊME QUESTION
    // =====================================================================
    await repartir();
    await ecrire('Cours du jour');
    await page.evaluate(({ octets }) => {
        const entree = document.getElementById('pdf-loader');
        const dt = new DataTransfer();
        dt.items.add(new File([new Uint8Array(octets)], 'exercice.pdf', { type: 'application/pdf' }));
        entree.files = dt.files;
        entree.dispatchEvent(new Event('change', { bubbles: true }));
    }, { octets });
    await page.waitForSelector('#pdf-ou-modal', { timeout: 5000 }).catch(() => null);
    const importe = await etat();
    r.egal('un PDF choisi par « Importer » sur une page occupée pose la même question',
        [importe.question, importe.pdf], [true, 0]);
    await page.keyboard.press('Escape');

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();

    // =====================================================================
    // 7. OUVERT DEPUIS L'ORDINATEUR : SUR UNE PAGE À LUI, SANS QUESTION
    // =====================================================================
    {
        const { context, page, erreurs } = await ouvrirApp(browser, { viewport: { width: 1280, height: 720 } });
        await page.evaluate(async () => {
            texts.push({ id: 7001, x: 200, y: 200, content: 'Séance d\'hier', color: '#e74c3c', fontSize: 30,
                fontFamily: 'sans-serif', align: 'left', lineHeight: 36, z: 1 });
            await writeAppLocal();
        });
        await page.waitForTimeout(300);
        // La reprise sans question — la seule où le tableau est occupé sans
        // qu'aucune question n'ait été posée au démarrage.
        await page.addInitScript(() => { try { sessionStorage.setItem('au_tableau_reprise_directe', '1'); } catch (e) { } });
        await page.addInitScript(fileDeLancement, octets);
        await page.reload();
        await page.waitForFunction(() => window.PluginManager && Object.keys(PluginManager.plugins).length > 50,
            { timeout: 20000 });
        await page.waitForFunction(() => images.some(o => o && o.pluginData && o.pluginData.id === 'pdfDoc'),
            { timeout: 10000 }).catch(() => null);
        await page.waitForTimeout(500);
        const lance = await page.evaluate(() => ({
            question: !!document.getElementById('pdf-ou-modal'),
            pages: pages.length,
            ici: currentPageIndex,
            pdfIci: images.filter(o => o.pluginData && o.pluginData.id === 'pdfDoc').length,
            seance: (pages[0].texts || []).some(t => t.content === 'Séance d\'hier')
        }));
        r.egal('ouvert depuis l\'ordinateur sur une séance reprise : une page à lui, sans seconde question',
            lance, { question: false, pages: 2, ici: 1, pdfIci: 1, seance: true });
        r.verifie('aucune erreur JS (ouverture depuis l\'ordinateur)', erreurs.length === 0, erreurs.join(' | '));
        await context.close();
    }

    return r.bilan();
};
