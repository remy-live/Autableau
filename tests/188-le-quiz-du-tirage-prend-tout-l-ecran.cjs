// Chapitre 188 — LE QUIZ DU TIRAGE PREND TOUT L'ÉCRAN
//
//   « Le quiz ne se met pas en plein écran […] et puis tout se superpose.
//     La fenêtre quiz doit se fermer. »
//
// Le Tirage au sort lance son quiz sur un écran qui couvre tout : fond sombre,
// colonne des élèves en lice, le nom tiré, « Correct » et « Faux ».
// L'équipement commun des fenêtres le prenait pour un voile : fond retiré,
// colonne coiffée d'une barre de titre, le tout rangé sous la fenêtre du
// tirage — le tableau, les bandes et la fenêtre se voyaient au travers.
// Ce chapitre garde :
//   1. que l'écran du quiz garde son fond et ne reçoit aucune barre de titre ;
//   2. qu'il passe devant tout — fenêtres, bandes — et prend le plein écran ;
//   3. que la fenêtre du tirage s'efface le temps du jeu et revient après ;
//   4. que « Faux » élimine bien l'élève, et que la roue fait de même ;
//   5. que l'ancienne disposition se comporte pareil ;
//   6. que l'écran plein du sonomètre n'est pas dissous non plus.
const { creerRapport, ouvrirApp, APP_URL } = require('./harness.cjs');

const ETAT = () => {
    const o = document.getElementById('dw-overlay');
    const w = document.getElementById('draw-widget');
    const cs = o ? getComputedStyle(o) : null;
    // L'étage le plus haut des fenêtres posées, hors l'écran du quiz.
    const fenetres = [...document.querySelectorAll('[data-equipee="1"]')]
        .map(f => (window.porteurDeLEtage ? porteurDeLEtage(f) : f))
        .filter(f => f.isConnected && getComputedStyle(f).display !== 'none' && !o.contains(f))
        .map(f => parseInt(getComputedStyle(f).zIndex) || 0);
    // Le milieu de chaque autre fenêtre ouverte doit, lui aussi, être au quiz.
    const autres = [...document.querySelectorAll('[data-equipee="1"]')]
        .filter(f => f.id !== 'draw-widget' && !o.contains(f) && getComputedStyle(f).display !== 'none')
        .map(f => { const r = f.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })
        .filter(([x, y]) => x > 0 && y > 0 && x < window.innerWidth && y < window.innerHeight);
    const coins = [...autres, [5, 5], [window.innerWidth - 5, 5], [5, window.innerHeight - 5],
        [window.innerWidth - 5, window.innerHeight - 5], [window.innerWidth / 2, window.innerHeight - 20]];
    return {
        affiche: !!cs && cs.display !== 'none',
        fond: cs && cs.backgroundColor,
        etage: cs ? parseInt(cs.zIndex) : 0,
        plusHauteFenetre: Math.max(0, ...fenetres),
        tetes: o ? o.querySelectorAll('.fen-tete, [data-equipee]').length : -1,
        dissous: o ? o.dataset.voileDissous === '1' : null,
        autresFenetres: autres.length,
        coinsAuQuiz: coins.every(([x, y]) => { const e = document.elementFromPoint(x, y); return !!e && o.contains(e); }),
        fenetre: w ? getComputedStyle(w).display : 'absente',
        pleinEcran: document.fullscreenElement === o,
        enLice: [...document.querySelectorAll('#dw-overlay-sidebar .dw-fs-student')].map(e => (e.classList.contains('dead') ? '✗' : '✓') + e.firstElementChild.textContent.trim()),
        boutons: [...document.querySelectorAll('#dw-actions button')].map(b => b.textContent.trim())
    };
};

async function ouvrir(browser, disposition) {
    const { context, page, erreurs } = await ouvrirApp(browser, { viewport: { width: 1440, height: 730 } });
    await page.goto(APP_URL + (disposition === 'nouvelle' ? '?disposition=nouvelle' : ''));
    await page.waitForFunction(() => window.PluginManager && Object.keys(PluginManager.plugins).length > 50,
        { timeout: 20000 });
    await page.waitForTimeout(1000);
    await page.evaluate(() => document.querySelectorAll('#premier-ecran, #demo-invite, .modal-backdrop')
        .forEach(e => e.remove()));
    await page.evaluate('window.ETAT = ' + ETAT.toString());
    // On ouvre l'outil comme l'enseignant : par son bouton.
    await page.evaluate(() => {
        const b = document.querySelector('.btn[data-mode="randomdraw"]')
            || [...document.querySelectorAll('#plugins-grid .btn')].find(x => /tirage/i.test(x.title || ''));
        if (b) b.click(); else PluginManager.plugins.randomDrawTool.openWidget();
    });
    await page.waitForSelector('#draw-widget', { state: 'visible', timeout: 5000 });
    await page.waitForTimeout(900);   // l'équipement des fenêtres passe
    // UNE AUTRE FENÊTRE RESTE OUVERTE À CÔTÉ — Tableau Studio —, et le quiz
    // doit lui passer devant : c'est elle qui « se superposait ».
    // Le bouton « Tableau » prend maintenant un outil de dessin (chapitre
    // 193) : l'atelier s'ouvre par ses modèles.
    await page.evaluate(() => PluginManager.plugins.tableStudioTool.ouvrirLesModeles());
    await page.waitForTimeout(900);
    await page.evaluate(() => {
        DrawPlugin.sessionList = ['Alice', 'Bruno', 'Chloé', 'David', 'Emma', 'Farid']
            .map(n => ({ name: n, score: 0, active: true }));
        document.querySelector('input[name="dw-draw-mode"][value="quiz"]').checked = true;
        DrawPlugin.renderSessionPills();
    });
    return { context, page, erreurs };
}

// Le premier tirage part du bouton de la fenêtre ; les suivants, de
// « Suivant » sur l'écran du jeu (la fenêtre est alors rangée).
async function tirer(page, animation, bouton) {
    await page.evaluate((a) => { document.getElementById('dw-anim-type').value = a; }, animation);
    // Tableau Studio, ouvert à côté, peut couvrir le bouton de la fenêtre :
    // le premier tirage part donc du bouton lui-même.
    if (bouton.startsWith('#btn-')) await page.evaluate((b) => document.querySelector(b).click(), bouton);
    else await page.click(bouton);
    await page.waitForFunction(() => document.getElementById('dw-actions').classList.contains('show'),
        { timeout: 8000 });
    await page.waitForTimeout(700);   // l'équipement des fenêtres a eu le temps de passer
}

module.exports = async function (browser) {
    const r = creerRapport('Le quiz du tirage prend tout l\'écran');

    for (const disposition of ['nouvelle', 'ancienne']) {
        const { context, page, erreurs } = await ouvrir(browser, disposition);
        const d = disposition;

        await tirer(page, 'flash', '#btn-dw-draw');
        let e = await page.evaluate(() => ETAT());
        r.verifie(`${d} : l'écran du quiz s'affiche`, e.affiche, JSON.stringify(e));
        r.verifie(`${d} : il garde son fond sombre (pas dissous en voile transparent)`,
            !e.dissous && e.fond && !/rgba\(0, 0, 0, 0\)/.test(e.fond) && e.fond !== 'transparent', e.fond);
        r.egal(`${d} : ni la colonne des élèves ni rien d'autre n'y reçoit de barre de titre`, e.tetes, 0);
        r.verifie(`${d} : il passe devant toutes les fenêtres`, e.etage > e.plusHauteFenetre,
            JSON.stringify({ quiz: e.etage, fenetres: e.plusHauteFenetre }));
        r.verifie(`${d} : une autre fenêtre est ouverte à côté (Tableau Studio)`, e.autresFenetres >= 1, String(e.autresFenetres));
        r.verifie(`${d} : rien ne se superpose — les coins, le bas et l'autre fenêtre sont au quiz`, e.coinsAuQuiz);
        r.egal(`${d} : la fenêtre du tirage s'efface le temps du jeu`, e.fenetre, 'none');
        r.verifie(`${d} : il prend le plein écran`, e.pleinEcran);
        r.verifie(`${d} : « Correct » et « Faux » sont proposés`,
            e.boutons.some(t => /Correct/.test(t)) && e.boutons.some(t => /Faux/.test(t)), e.boutons.join(' | '));

        // « Faux » élimine l'élève tiré.
        const tire = await page.evaluate(() => (document.querySelector('.dw-anim-flash') || {}).textContent || '');
        await page.click('#dw-actions button:has-text("Faux")');
        await page.waitForTimeout(300);
        e = await page.evaluate(() => ETAT());
        r.verifie(`${d} : « Faux » élimine l'élève tiré`, e.enLice.includes('✗' + tire.trim()),
            tire + ' → ' + e.enLice.join(', '));

        // Suivant, à la roue : toujours devant tout, toujours sans barre.
        await tirer(page, 'wheel', '#dw-actions button:has-text("Suivant")');
        e = await page.evaluate(() => ETAT());
        r.verifie(`${d} : à la roue, l'écran garde son fond et ses coins`,
            e.coinsAuQuiz && e.tetes === 0 && !e.dissous, JSON.stringify({ tetes: e.tetes, dissous: e.dissous }));
        r.verifie(`${d} : à la roue, l'élève éliminé n'est plus sur la roue`,
            await page.evaluate((nom) => ![...document.querySelectorAll('#dw-wheel-spin text')].some(t => t.textContent.trim() === nom), tire.trim()));

        // On quitte : la fenêtre revient, le plein écran se rend.
        await page.click('#dw-actions button:has-text("Ignorer")');
        await page.waitForTimeout(400);
        e = await page.evaluate(() => ETAT());
        r.verifie(`${d} : « Ignorer » referme l'écran du quiz`, !e.affiche);
        r.verifie(`${d} : la fenêtre du tirage revient`, e.fenetre !== 'none', e.fenetre);
        r.verifie(`${d} : le plein écran est rendu`, !e.pleinEcran && !(await page.evaluate(() => !!document.fullscreenElement)));
        r.egal(`${d} : aucune erreur`, erreurs.slice(0, 3), []);
        await context.close();
    }

    // =====================================================================
    // 6. LE SONOMÈTRE, AUTRE ÉCRAN DE SPECTACLE
    // =====================================================================
    {
        const { context, page, erreurs } = await ouvrirApp(browser, { viewport: { width: 1280, height: 720 } });
        await page.goto(APP_URL + '?disposition=nouvelle');
        await page.waitForFunction(() => window.PluginManager && Object.keys(PluginManager.plugins).length > 50,
            { timeout: 20000 });
        await page.waitForTimeout(800);
        await page.evaluate(() => document.querySelectorAll('#premier-ecran, #demo-invite, .modal-backdrop')
            .forEach(e => e.remove()));
        await page.evaluate(() => PluginManager.plugins.soundMeterTool.openFullscreen());
        await page.waitForTimeout(900);
        const s = await page.evaluate(() => {
            const f = PluginManager.plugins.soundMeterTool.fsEl; const cs = getComputedStyle(f);
            return { fond: cs.backgroundColor, dissous: f.dataset.voileDissous === '1', tetes: f.querySelectorAll('.fen-tete, [data-equipee]').length };
        });
        r.verifie('sonomètre : son écran plein garde son fond, sans barre de titre',
            !s.dissous && s.tetes === 0 && !/rgba\(0, 0, 0, 0\)/.test(s.fond), JSON.stringify(s));
        r.egal('sonomètre : aucune erreur', erreurs.slice(0, 3), []);
        await context.close();
    }

    return r.bilan();
};
