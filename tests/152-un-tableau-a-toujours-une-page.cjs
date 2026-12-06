// UN TABLEAU SUR LEQUEL ON ÉCRIT A TOUJOURS UNE PAGE
//
//   « Voilà le bug reproduit » — et, joint au message, un fichier « .prof »
//     exporté d'un tableau couvert d'écriture.
//
// Le fichier contenait « pages: [] ». Rien. Ni l'image, ni une lettre.
//
// ─────────────────────────────────────────────────────────────────────────
// PAR OÙ L'ON Y ARRIVAIT
//
// « Sauvegarde trouvée » est la porte par laquelle le tableau REÇOIT SES
// PAGES : « Restaurer » les reprend, « Nouveau tableau » en ouvre une. Mais
// c'est une « .modal-backdrop » comme les autres, et l'équipement commun des
// fenêtres l'avait coiffée d'une barre de titre — avec une CROIX, qui ne
// faisait que cacher la boîte. On la fermait sans avoir rien choisi, et l'on
// se retrouvait devant un tableau sans aucune page.
//
// Rien ne le montrait. Le dessin lit les tableaux vivants et n'a pas besoin
// de « pages » pour peindre : on écrit, ça s'affiche. L'export et
// l'enregistrement, eux, ne lisent QUE « pages » :
//   — le fichier exporté part vide ;
//   — l'enregistrement automatique écrit « pages: [] » sous la seule clé que
//     lit « Sauvegarde trouvée » — PAR-DESSUS la séance de la veille.
// Les deux séances perdues d'un coup, et aucun message.
//
// ─────────────────────────────────────────────────────────────────────────
// CE QUE CE CHAPITRE TIENT
//
// 1. LA PORTE. Les deux écrans de départ sont des questions : pas de croix,
//    pas de pleine vue, un voile qui prend les clics. Échap ne les ferme
//    pas, un clic à côté non plus, et l'on n'écrit pas dessous. Les seules
//    sorties sont leurs boutons, et chacun donne ses pages au tableau.
// 2. LES FILETS, pour tout autre chemin qui mènerait au même endroit :
//    le premier trait donne sa page à un tableau qui n'en a pas ; l'export
//    aussi ; l'enregistrement automatique n'écrit rien tant qu'une question
//    de départ est posée ; un fichier sans page s'ouvre sur une page blanche.
// 3. ET CE QU'ON NE RÉPARE PAS : pendant un chargement, « currentPageIndex »
//    vaut -1 exprès. Le filet n'y touche pas.
//
// Tout ce qui est un geste d'enseignant est joué À LA SOURIS : la croix
// était un bouton, et c'est un vrai clic qui la trouvait.
// ─────────────────────────────────────────────────────────────────────────
const { creerRapport, ouvrirApp, APP_URL } = require('./harness.cjs');

// UN CONTRÔLE DOIT TOMBER, PAS PLANTER : tout ce qui peut manquer rend une
// valeur qui se lit dans le rapport.
const ETAT = () => {
    const visible = (e) => !!(e && e.getClientRects().length
        && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden');
    const dePorte = (id) => {
        const m = document.getElementById(id);
        if (!m) return { la: false };
        const boite = m.querySelector('.modal-box');
        const sous = document.elementFromPoint(40, Math.round(window.innerHeight / 2));
        return {
            la: visible(m),
            croix: [...m.querySelectorAll('.fen-fermer')].filter(visible).length,
            pleineVue: [...m.querySelectorAll('.fen-plein')].filter(visible).length,
            barre: [...m.querySelectorAll('.fen-tete')].filter(visible).length,
            voileDissous: m.dataset.voileDissous === '1' || m.classList.contains('voile-dissous'),
            // Le voile PREND-il le clic, loin de la boîte ?
            voileSousLeDoigt: !!(sous && sous.closest('#' + id)),
            boutons: boite ? [...boite.querySelectorAll('button')].filter(visible)
                .map(b => b.textContent.replace(/\s+/g, ' ').trim().slice(0, 30)) : []
        };
    };
    let exporte = '(erreur)';
    try {
        exporte = tableauDeLEcranPourExport().data.pages.map(p => (p.freehands || []).length);
    } catch (e) { exporte = '(erreur) ' + e.message; }
    return {
        pages: pages.length,
        courant: currentPageIndex,
        traits: freehands.length,
        rangees: pages.map(p => (p.freehands || []).length),
        exporte,
        reprise: dePorte('restore-modal'),
        premier: dePorte('premier-ecran')
    };
};

// L'export se lit SANS le filet de la question : pendant qu'elle est posée,
// « tableauDeLEcranPourExport » ne fabrique pas de page, et c'est voulu.
const SUR_LE_DISQUE = async () => {
    const s = await localforage.getItem(AUTO_SAVE_KEY);
    if (!s) return null;
    return Array.isArray(s.pages) ? s.pages.map(p => (p.freehands || []).length) : '(sans pages)';
};

// Le milieu d'un bouton — ou un point dans le vide s'il manque : viser à côté
// fait TOMBER le contrôle suivant, viser « null » ferait planter.
async function milieuDe(page, selecteur) {
    return page.evaluate((sel) => {
        const e = document.querySelector(sel);
        if (!e || !e.getClientRects().length) return { x: 5, y: 5 };
        const r = e.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }, selecteur);
}

// Des traits comme la main les fait : le crayon pris, puis la souris.
async function tracer(page, combien, y) {
    await page.evaluate(() => { if (typeof setMode === 'function') setMode('freehand'); });
    for (let i = 0; i < combien; i++) {
        await page.mouse.move(300 + i * 70, y);
        await page.mouse.down();
        await page.mouse.move(330 + i * 70, y + 40, { steps: 5 });
        await page.mouse.up();
    }
    await page.waitForTimeout(150);
}

// UNE SÉANCE D'HIER : sept traits, enregistrés tout seuls, puis l'onglet
// rechargé. C'est l'état de n'importe quel enseignant le lendemain matin.
async function laisserUneSeance(page, url) {
    await page.goto(url);
    await page.waitForFunction(() => typeof saveState === 'function' && typeof localforage !== 'undefined',
        { timeout: 20000 });
    await page.waitForTimeout(1500);
    await page.evaluate(async () => {
        for (let i = 0; i < 7; i++) {
            freehands.push({ id: nextId++, points: [{ x: -200 + i * 20, y: 0 }, { x: -190 + i * 20, y: 30 }],
                color: '#000000', width: 3, dash: [], z: globalZ++ });
        }
        saveState(); draw();
        await saveAppLocal(true);
    });
    await page.goto(url);
    await page.waitForFunction(() => typeof saveState === 'function', { timeout: 20000 });
    await page.waitForTimeout(2200);
}

module.exports = async function (browser) {
    const r = creerRapport('Un tableau a toujours une page');

    for (const disposition of ['ancienne', 'nouvelle']) {
        const dans = ' (' + disposition + ' disposition)';
        const url = disposition === 'nouvelle' ? APP_URL + '?disposition=nouvelle' : APP_URL;

        // -----------------------------------------------------------------
        // 1. « SAUVEGARDE TROUVÉE » EST UNE QUESTION, PAS UNE FENÊTRE
        // -----------------------------------------------------------------
        const { page, erreurs, context } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
        await laisserUneSeance(page, url);
        const pose = await page.evaluate(ETAT);
        r.verifie('la séance d\'hier est proposée au retour' + dans, pose.reprise.la,
            JSON.stringify(pose.reprise));
        r.egal('la question ne porte ni croix, ni pleine vue, ni barre de titre' + dans,
            { croix: pose.reprise.croix, pleineVue: pose.reprise.pleineVue, barre: pose.reprise.barre },
            { croix: 0, pleineVue: 0, barre: 0 });
        r.egal('ses deux boutons sont ses seules sorties' + dans,
            pose.reprise.boutons, ['Nouveau tableau', 'Restaurer']);
        r.egal('elle garde son voile, et le voile prend les clics' + dans,
            { dissous: pose.reprise.voileDissous, sousLeDoigt: pose.reprise.voileSousLeDoigt },
            { dissous: false, sousLeDoigt: true });
        r.egal('tant qu\'on n\'a pas répondu, le tableau n\'a pas encore de page' + dans,
            { pages: pose.pages, courant: pose.courant }, { pages: 0, courant: -1 });

        // Échap, puis un clic sur le voile : elle reste.
        await page.keyboard.press('Escape');
        await page.waitForTimeout(250);
        await page.mouse.click(40, 400);
        await page.waitForTimeout(250);
        const insiste = await page.evaluate(ETAT);
        r.verifie('ni Échap ni un clic à côté ne la ferment' + dans, insiste.reprise.la,
            JSON.stringify(insiste.reprise));

        // On essaie d'écrire dessous, à la souris.
        await tracer(page, 4, 250);
        const dessous = await page.evaluate(ETAT);
        r.egal('on n\'écrit pas sous la question' + dans, dessous.traits, 0);

        // Un outil qui enregistre de lui-même pendant la question : le filet
        // ne répond pas à la place de l'enseignant, et le disque ne bouge pas.
        const force = await page.evaluate(async () => {
            freehands.push({ id: nextId++, points: [{ x: 0, y: 0 }, { x: 10, y: 10 }],
                color: '#000000', width: 3, dash: [], z: globalZ++ });
            saveState();
            const apres = { pages: pages.length, courant: currentPageIndex,
                filet: (typeof donnerUnePageAuTableau === 'function')
                    ? donnerUnePageAuTableau() : '(pas de filet)' };
            await saveAppLocal(true);
            return apres;
        });
        r.egal('pendant la question, le filet ne fabrique pas de page' + dans,
            force, { pages: 0, courant: -1, filet: false });
        r.egal('et l\'enregistrement automatique n\'écrase pas la séance d\'hier' + dans,
            await page.evaluate(SUR_LE_DISQUE), [7]);

        // ET CELUI QUI A ÉCRIT AVANT QUE LA QUESTION PARAISSE. La séance se
        // lit sur le disque, la question arrive donc un instant après le
        // tableau : un trait posé dans cet instant a reçu sa page du filet,
        // et son enregistrement temporisé tombe PENDANT la question. Le
        // tableau a une page, cette fois — et il ne doit pas écrire non plus.
        await page.evaluate(async () => {
            pages = [createNewPage()]; currentPageIndex = 0; syncPage();
            await saveAppLocal(true);
            pages = []; currentPageIndex = -1; freehands.length = 0;
        });
        r.egal('même avec une page, rien ne s\'écrit tant que la question est posée' + dans,
            await page.evaluate(SUR_LE_DISQUE), [7]);

        // « Restaurer », d'un vrai clic.
        const restaurer = await milieuDe(page, '#restore-modal .btn-action.primary');
        await page.mouse.click(restaurer.x, restaurer.y);
        await page.waitForTimeout(900);
        const repris = await page.evaluate(ETAT);
        r.egal('« Restaurer » ferme la question et rend la séance' + dans,
            { la: repris.reprise.la, pages: repris.pages, courant: repris.courant, traits: repris.traits },
            { la: false, pages: 1, courant: 0, traits: 7 });
        r.egal('et l\'export la contient' + dans, repris.exporte, [7]);

        // -----------------------------------------------------------------
        // 2. « NOUVEAU TABLEAU » : LA SÉANCE EST RANGÉE, ET L'ON ÉCRIT POUR
        //    DE BON
        // -----------------------------------------------------------------
        await page.goto(url);
        await page.waitForFunction(() => typeof saveState === 'function', { timeout: 20000 });
        await page.waitForTimeout(2200);
        const encore = await page.evaluate(ETAT);
        r.verifie('au rechargement suivant, la question revient' + dans, encore.reprise.la,
            JSON.stringify(encore.reprise));
        const nouveau = await milieuDe(page, '#restore-modal .btn-action.secondary');
        await page.mouse.click(nouveau.x, nouveau.y);
        await page.waitForTimeout(1200);
        const blanc = await page.evaluate(ETAT);
        r.egal('« Nouveau tableau » ouvre une page blanche' + dans,
            { la: blanc.reprise.la, pages: blanc.pages, courant: blanc.courant, traits: blanc.traits },
            { la: false, pages: 1, courant: 0, traits: 0 });
        const rangee = await page.evaluate(async () => {
            const liste = await localforage.getItem('auTableau_tableaux_list');
            const fiche = Array.isArray(liste) ? liste[0] : null;
            const contenu = fiche ? await localforage.getItem('data_' + fiche.id) : null;
            return {
                fiches: Array.isArray(liste) ? liste.length : -1,
                traits: contenu && Array.isArray(contenu.pages)
                    ? contenu.pages.map(p => (p.freehands || []).length) : '(rien)'
            };
        });
        r.egal('la séance d\'hier a rejoint « Mes tableaux », entière' + dans,
            rangee, { fiches: 1, traits: [7] });

        await tracer(page, 4, 250);
        await page.waitForTimeout(2300);     // l'enregistrement temporisé passe
        const ecrit = await page.evaluate(ETAT);
        r.egal('quatre traits à la souris sont dans la page' + dans,
            { traits: ecrit.traits, rangees: ecrit.rangees }, { traits: 4, rangees: [4] });
        r.egal('dans l\'export' + dans, ecrit.exporte, [4]);
        r.egal('et sur le disque' + dans, await page.evaluate(SUR_LE_DISQUE), [4]);

        // -----------------------------------------------------------------
        // 3. LES FILETS : UN TABLEAU SANS PAGE, PAR N'IMPORTE QUEL CHEMIN
        // -----------------------------------------------------------------
        //
        // On fabrique l'état que la croix produisait : des traits à l'écran,
        // et aucune page. Un autre chemin pourrait y mener un jour ; ce qu'on
        // tient ici, c'est qu'il ne coûte plus rien.
        const sansPage = () => { pages = []; currentPageIndex = -1; };

        // a) le premier trait donne sa page au tableau
        await page.evaluate(sansPage);
        await tracer(page, 1, 600);
        const premierTrait = await page.evaluate(() => ({
            pages: pages.length, courant: currentPageIndex, traits: freehands.length,
            rangees: pages.map(p => (p.freehands || []).length)
        }));
        r.egal('sans page, le premier trait en donne une au tableau — avec tout ce qui est à l\'écran' + dans,
            premierTrait, { pages: 1, courant: 0, traits: 5, rangees: [5] });

        // b) l'export aussi, sans attendre qu'on écrive
        const exporteSansPage = await page.evaluate(() => {
            pages = []; currentPageIndex = -1;
            let lu = '(erreur)';
            try { lu = tableauDeLEcranPourExport().data.pages.map(p => (p.freehands || []).length); }
            catch (e) { lu = '(erreur) ' + e.message; }
            return { lu, pages: pages.length, courant: currentPageIndex };
        });
        r.egal('sans page, l\'export emporte ce qu\'on voit' + dans,
            exporteSansPage, { lu: [5], pages: 1, courant: 0 });

        // c) l'enregistrement automatique n'écrit jamais « pages: [] »
        const ecritSansPage = await page.evaluate(async () => {
            pages = []; currentPageIndex = -1;
            await saveAppLocal(true);
            const s = await localforage.getItem(AUTO_SAVE_KEY);
            return s && Array.isArray(s.pages) ? s.pages.map(p => (p.freehands || []).length) : '(rien)';
        });
        r.egal('sans page, l\'enregistrement automatique écrit ce qu\'on voit, jamais du vide' + dans,
            ecritSansPage, [5]);

        // d) ce qu'on ne répare pas : un chargement en cours
        const chargement = await page.evaluate(() => {
            const garde = { p: pages, c: currentPageIndex };
            pages = [createNewPage()]; currentPageIndex = -1;      // « initPages », à mi-chemin
            const filet = (typeof donnerUnePageAuTableau === 'function')
                ? donnerUnePageAuTableau() : '(pas de filet)';
            const lu = { filet, courant: currentPageIndex, rangees: pages.map(p => (p.freehands || []).length) };
            pages = garde.p; currentPageIndex = garde.c;
            return lu;
        });
        r.egal('pendant un chargement, le filet ne range pas l\'ancien tableau dans la page qui arrive' + dans,
            chargement, { filet: false, courant: -1, rangees: [0] });

        // e) et quand tout va bien, il ne fait rien
        const tranquille = await page.evaluate(() => ({
            filet: (typeof donnerUnePageAuTableau === 'function')
                ? donnerUnePageAuTableau() : '(pas de filet)',
            pages: pages.length, courant: currentPageIndex
        }));
        r.egal('un tableau qui a ses pages n\'est pas touché' + dans,
            tranquille, { filet: false, pages: 1, courant: 0 });

        // -----------------------------------------------------------------
        // 4. UN FICHIER PARTI SANS PAGE S'OUVRE SUR UNE PAGE BLANCHE
        // -----------------------------------------------------------------
        //
        // Ces fichiers existent : celui du message en est un. Le rouvrir
        // remettait l'application dans l'état même qui l'avait produit.
        await page.evaluate(() => {
            try { restoreState({ pages: [], nextId: 86 }); } catch (e) { /* se lira ci-dessous */ }
        });
        await page.waitForTimeout(300);
        const rouvert = await page.evaluate(ETAT);
        r.egal('un fichier « pages: [] » rend un tableau d\'une page, vide' + dans,
            { pages: rouvert.pages, courant: rouvert.courant, traits: rouvert.traits },
            { pages: 1, courant: 0, traits: 0 });
        await tracer(page, 2, 250);
        const reecrit = await page.evaluate(ETAT);
        r.egal('et ce qu\'on y écrit part dans l\'export' + dans, reecrit.exporte, [2]);

        r.verifie('aucune erreur JS' + dans, erreurs.length === 0, erreurs.join(' | '));
        await context.close();
    }

    // ---------------------------------------------------------------------
    // 5. LE PREMIER ÉCRAN AVAIT LA MÊME CROIX ET LE MÊME TROU
    // ---------------------------------------------------------------------
    const neuf = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 }, premierEcran: true });
    await neuf.page.waitForTimeout(1500);
    const accueil = await neuf.page.evaluate(ETAT);
    r.verifie('au tout premier démarrage, le premier écran est posé', accueil.premier.la,
        JSON.stringify(accueil.premier));
    r.egal('lui non plus ne porte ni croix, ni pleine vue, ni barre de titre',
        { croix: accueil.premier.croix, pleineVue: accueil.premier.pleineVue, barre: accueil.premier.barre },
        { croix: 0, pleineVue: 0, barre: 0 });
    r.egal('il garde son voile, et le voile prend les clics',
        { dissous: accueil.premier.voileDissous, sousLeDoigt: accueil.premier.voileSousLeDoigt },
        { dissous: false, sousLeDoigt: true });
    r.egal('il propose trois portes', accueil.premier.boutons.length, 3);
    await neuf.page.keyboard.press('Escape');
    await neuf.page.waitForTimeout(250);
    await neuf.page.mouse.click(40, 400);
    await neuf.page.waitForTimeout(250);
    await tracer(neuf.page, 3, 250);
    const tenu = await neuf.page.evaluate(ETAT);
    r.egal('ni Échap ni un clic à côté ne le ferment, et l\'on n\'écrit pas dessous',
        { la: tenu.premier.la, traits: tenu.traits }, { la: true, traits: 0 });
    const ecrire = await milieuDe(neuf.page, '#premier-ecrire');
    await neuf.page.mouse.click(ecrire.x, ecrire.y);
    await neuf.page.waitForTimeout(700);
    const parti = await neuf.page.evaluate(ETAT);
    r.egal('sa première porte ouvre un tableau d\'une page',
        { la: parti.premier.la, pages: parti.pages, courant: parti.courant },
        { la: false, pages: 1, courant: 0 });
    await tracer(neuf.page, 3, 250);
    const lance = await neuf.page.evaluate(ETAT);
    r.egal('et ce qu\'on y écrit part dans l\'export', lance.exporte, [3]);
    r.verifie('aucune erreur JS (premier écran)', neuf.erreurs.length === 0, neuf.erreurs.join(' | '));
    await neuf.context.close();

    return r.bilan();
};
