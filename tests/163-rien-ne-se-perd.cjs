// Chapitre 163 — RIEN NE SE PERD
//
// L'audit des pertes de données a trouvé sept chemins où le travail d'un
// enseignant disparaissait sans un mot :
//
//   1. Un simple clic sur une ligne de « Mes tableaux » (pour la regarder)
//      faisait de cette ligne la séance ouverte : la disquette écrasait alors
//      la séance d'hier avec le cours d'aujourd'hui.
//   2. « Tout effacer » vidait le tableau mais gardait la séance ouverte : le
//      cours du lendemain, enregistré, remplaçait celui de la veille.
//   3. Ouvrir un lien partagé remplaçait l'enregistrement automatique : la
//      séance en cours, jamais rangée, était perdue.
//   4. Un rechargement juste après un trait (ou pendant la frappe d'un texte)
//      perdait ce qui n'avait pas encore été écrit sur le disque.
//   5. Un .prof abîmé laissait le tableau sans pages : plus rien ne
//      s'enregistrait, ni la séance, ni l'enregistrement automatique.
//   6. L'ancien format d'export (.autableau en tableau) écrivait « true » à la
//      place de l'enregistrement automatique.
//   7. Deux onglets : chacun réécrivait « Mes tableaux » avec SA liste, et la
//      séance enregistrée dans l'autre disparaissait de la liste.
//
// Chaque contrôle vérifie que le travail est là APRÈS le geste, pas seulement
// que le geste ne plante pas.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { creerRapport, ouvrirApp, APP_URL } = require('./harness.cjs');

const attendreLApp = (page) => page.waitForFunction(
    () => document.readyState === 'complete'
        && window.PluginManager && Object.keys(PluginManager.plugins).length > 50,
    { timeout: 60000 }
);

// Un texte posé « à la main », comme un tracé : visible, historisé.
const poser = (page, mot) => page.evaluate((mot) => {
    texts.push({ id: nextId++, x: 40, y: 40 + texts.length * 40, content: mot, color: '#000', fontSize: 30, z: globalZ++ });
    saveState(); draw();
}, mot);
const nommer = (page, n) => page.evaluate((n) => { document.getElementById('project-name-input').value = n; }, n);
// La disquette de « Mes tableaux » (le bouton qui enregistre la séance ouverte)
const disquette = async (page) => {
    await page.evaluate(() => document.getElementById('btn-explorer-save').click());
    await page.waitForTimeout(900);
};
// Les mots repères (MAJUSCULES-ET-TIRETS) contenus dans la séance de ce nom
async function contenuDe(page, nom) {
    return page.evaluate(async (nom) => {
        const l = await localforage.getItem('auTableau_tableaux_list') || [];
        const f = l.find(t => t.name === nom);
        if (!f) return null;
        const d = await localforage.getItem('data_' + f.id);
        return [...new Set(JSON.stringify(d).match(/[A-Z]{3,}-[A-Z-]*[A-Z]/g) || [])].sort().join(' ');
    }, nom);
}
const nomsDeLaListe = (page) => page.evaluate(async () =>
    (await localforage.getItem('auTableau_tableaux_list') || []).map(t => t.name).sort());
// Les messages passent vite : on les note au passage plutôt que de les
// chercher à l'écran au bon moment.
const espionner = (page) => page.evaluate(() => {
    window.__dits = [];
    const vrai = showToast;
    showToast = function (m) { window.__dits.push(String(m)); return vrai.apply(this, arguments); };
});
const ditsDe = (page) => page.evaluate(() => (window.__dits || []).join(' | '));
const repondreALaQuestion = (page) => page.evaluate(() => {
    const m = document.getElementById('restore-modal');
    const b = m && m.querySelector('.btn-action:not(.secondary)');
    if (b && m.getClientRects().length) b.click();
});

module.exports = async function (browser) {
    const r = creerRapport('Rien ne se perd');
    const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'autableau-163-'));

    // =====================================================================
    // 1. UN CLIC SUR UNE LIGNE NE CHOISIT PAS OÙ ÉCRIT LA DISQUETTE
    // =====================================================================
    {
        const { page, erreurs, context } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
        await page.waitForTimeout(1200);
        await poser(page, 'HIER-B'); await nommer(page, 'Seance B');
        await page.evaluate(() => { selectedBoardId = null; return saveCurrentBoard(true); });
        await page.evaluate(() => { clearBoardAndPages(); selectedBoardId = null; });
        await poser(page, 'AUJOURD-A'); await nommer(page, 'Seance A');
        await page.evaluate(() => saveCurrentBoard(true));
        await page.waitForTimeout(500);

        await page.evaluate(() => { if (typeof switchDrawerTab === 'function') switchDrawerTab('tableaux'); renderExplorerLists(); });
        const clique = await page.evaluate(() => {
            const it = [...document.querySelectorAll('.tree-item')].find(e => /Seance B/.test(e.textContent));
            if (!it) return false; it.click(); return true;
        });
        await page.waitForTimeout(600);
        const surligne = await page.evaluate(() =>
            [...document.querySelectorAll('.tree-item')].some(e => /Seance B/.test(e.textContent)
                && /selected|active|choisi/.test(e.className)));
        r.verifie('un clic sur « Seance B » la surligne (la ligne est bien choisie)',
            clique && surligne);

        await poser(page, 'AUJOURD-SUITE');
        await disquette(page);
        r.egal('la disquette n\'écrase pas la séance d\'hier, simplement cliquée dans la liste',
            await contenuDe(page, 'Seance B'),
            'HIER-B');
        r.egal('elle écrit dans la séance ouverte, avec la suite du cours',
            await contenuDe(page, 'Seance A'),
            'AUJOURD-A AUJOURD-SUITE');

        // =================================================================
        // 2. « TOUT EFFACER » COMMENCE UN DOCUMENT NEUF
        // =================================================================
        // Le bouton « Tout effacer » des barres : Annuler / Effacer / Réinitialiser
        await page.evaluate(() => document.getElementById('btn-trash-now').click());
        await page.waitForTimeout(300);
        await page.evaluate(() => document.querySelector('#confirm-modal .btn-action.danger').click());
        await page.waitForTimeout(500);
        await poser(page, 'LENDEMAIN-UN'); await nommer(page, 'Cours du lendemain');
        await disquette(page);
        r.egal('« Tout effacer » puis la disquette : la séance d\'avant reste intacte',
            await contenuDe(page, 'Seance A'),
            'AUJOURD-A AUJOURD-SUITE');
        r.egal('… et le nouveau cours devient une séance à part',
            await contenuDe(page, 'Cours du lendemain'),
            'LENDEMAIN-UN');
        r.egal('aucune erreur de page (séances) ' + erreurs.slice(0, 2).join(' | '),
            erreurs.length,
            0);
        await context.close();
    }

    // =====================================================================
    // 3. LE LIEN PARTAGÉ RANGE D'ABORD LA SÉANCE EN COURS
    // =====================================================================
    {
        const { page, erreurs, context } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
        await page.waitForTimeout(1200);
        await poser(page, 'COURS-DU-PROF');
        await page.evaluate(() => saveAppLocal(true));
        await page.waitForTimeout(600);
        const lien = await page.evaluate(async () => {
            const charge = { v: 1, points: [], segments: [], circles: [], rectangles: [], freehands: [], curves: [], polygons: [], arcs: [], images: [], htmlPostits: [],
                texts: [{ id: 1, x: 10, y: 10, content: 'RECU-PAR-LIEN', color: '#000', fontSize: 30, z: 1 }] };
            const { marque, octets } = await comprimer(JSON.stringify(charge));
            return '#t' + marque + '=' + enBase64Url(octets);
        });
        const p2 = await context.newPage();
        const errs2 = [];
        p2.on('pageerror', e => errs2.push(e.message));
        await page.close();
        await p2.goto(APP_URL + lien);
        await attendreLApp(p2);
        await p2.waitForTimeout(3000);
        const vu = await p2.evaluate(() => ({ ecran: texts.map(t => t.content).join('/'), sel: selectedBoardId }));
        r.egal('le lien s\'ouvre au tableau',
            vu.ecran,
            'RECU-PAR-LIEN');
        r.egal('… comme un document neuf (la disquette n\'écrira dans aucune séance)',
            vu.sel,
            null);
        const range = await p2.evaluate(async () => {
            const l = await localforage.getItem('auTableau_tableaux_list') || [];
            for (const t of l) {
                const d = await localforage.getItem('data_' + t.id);
                if (JSON.stringify(d).includes('COURS-DU-PROF')) return true;
            }
            return false;
        });
        // Le lien s'ouvre aussi par-dessus une séance ouverte : c'est elle que
        // la disquette ne doit plus viser.
        const apresSeance = await p2.evaluate(async () => {
            selectedBoardId = 'seance-ouverte';
            await ouvrirDepuisLeLien(location.href);
            return selectedBoardId;
        });
        r.egal('… même ouvert par-dessus une séance : la disquette ne l\'écrasera pas', apresSeance, null);
        r.verifie('la séance en cours avant le lien est rangée dans « Mes tableaux »',
            range);
        r.egal('aucune erreur de page (lien) ' + errs2.slice(0, 2).join(' | '),
            erreurs.length + errs2.length,
            0);
        await context.close();
    }

    // =====================================================================
    // 4. RECHARGER JUSTE APRÈS UN TRAIT, OU EN PLEINE FRAPPE
    // =====================================================================
    // Pas de « rechargerApp » ici : il laisse au stockage le temps de se poser,
    // or c'est justement le rechargement IMMÉDIAT qui perdait le travail. Le
    // navigateur, sur file://, perd parfois tout le localStorage en
    // rechargeant ; une clé témoin le dit, et l'on recommence alors — ce n'est
    // pas l'application qui a perdu.
    {
        const { page, erreurs, context } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
        await page.waitForTimeout(1500);
        const recharger = async () => {
            await page.evaluate(() => localStorage.setItem('temoin-163', '1'));
            await page.reload();
            await attendreLApp(page);
            await page.waitForTimeout(2000);
            const garde = await page.evaluate(() => localStorage.getItem('temoin-163') === '1');
            await repondreALaQuestion(page);
            await page.waitForTimeout(1500);
            return garde;
        };
        const trace = async (y) => {
            await page.mouse.move(300, y); await page.mouse.down();
            for (let s = 1; s <= 8; s++) await page.mouse.move(300 + 300 * s / 8, y);
            await page.mouse.up();
            await page.waitForTimeout(150);
        };
        let traits = null, texte = null;
        const essais = [];
        for (let essai = 0; essai < 5 && traits === null; essai++) {
            await page.evaluate(() => { clearBoardAndPages(); setMode('freehand'); });
            await page.evaluate(() => saveAppLocal(true));
            await page.waitForTimeout(600);
            await trace(300);
            await page.waitForTimeout(2200);   // le premier trait a le temps d'être écrit
            await trace(400);                   // le second non : F5 aussitôt
            const garde = await recharger();
            const n = await page.evaluate(() => freehands.length);
            essais.push((garde ? 'témoin gardé, ' : 'témoin perdu, ') + n + ' trait(s)');
            if (garde) traits = n;
        }
        r.egal('un rechargement aussitôt après un trait le garde',
            traits,
            2,
            essais.join(' ; '));

        for (let essai = 0; essai < 5 && texte === null; essai++) {
            await page.evaluate(() => setMode('text'));
            await page.mouse.click(500, 550); await page.waitForTimeout(300);
            await page.keyboard.type('Pas encore valide');
            await page.waitForTimeout(800);
            if (await recharger()) texte = await page.evaluate(() => texts.map(t => t.content).join('/'));
        }
        r.verifie('un texte en cours de frappe survit au rechargement (« ' + texte + ' »)',
            /Pas encore valide/.test(texte || ''));
        r.egal('la copie d\'urgence, une fois reprise, ne traîne pas',
            await page.evaluate(() => localStorage.getItem('AuTableau_Urgence')),
            null);
        r.egal('aucune erreur de page (rechargement) ' + erreurs.slice(0, 2).join(' | '),
            erreurs.length,
            0);
        await context.close();
    }

    // =====================================================================
    // 5. UN .PROF ABÎMÉ NE TOUCHE À RIEN
    // =====================================================================
    for (const [nom, contenu, abime] of [
        ['abime.prof', { id: 'x', name: 'Fichier abime', data: { pages: [null, { texts: [] }] } }, false],
        ['sans-pages.prof', { id: 'x', name: 'Fichier abime', data: { pages: 'rien' } }, true],
        ['familles.prof', { pages: [{ images: 'abc', texts: [{ id: 1, x: 0, y: 0, content: 'IMPORTE-BIEN', color: '#000', fontSize: 30, z: 1 }] }] }, false],
    ]) {
        fs.writeFileSync(path.join(dossier, nom), JSON.stringify(contenu));
        const { page, erreurs, context } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
        await page.waitForTimeout(1200);
        await espionner(page);
        await poser(page, 'COURS-EN-COURS'); await nommer(page, 'Mon cours');
        await page.evaluate(() => { selectedBoardId = 'seance-ouverte'; });
        await page.setInputFiles('#file-loader', path.join(dossier, nom));
        await page.waitForTimeout(2000);
        const vu = await page.evaluate(() => ({
            titre: document.getElementById('project-name-input').value,
            ecran: texts.map(t => t.content).join('/'),
            pages: Array.isArray(pages) ? pages.length : -1, ici: currentPageIndex, sel: selectedBoardId,
        }));
        vu.toasts = await ditsDe(page);
        if (/IMPORTE-BIEN/.test(JSON.stringify(contenu))) {
            r.egal(nom + ' : le contenu valable du fichier arrive au tableau', vu.ecran, 'IMPORTE-BIEN');
        }
        if (abime) {
            r.egal(nom + ' : le cours affiché reste au tableau',
            vu.ecran,
            'COURS-EN-COURS');
            r.egal(nom + ' : le titre ne change pas',
            vu.titre,
            'Mon cours');
            r.egal(nom + ' : la séance ouverte reste celle où écrit la disquette', vu.sel, 'seance-ouverte');
            r.verifie(nom + ' : un message le dit (« ' + vu.toasts.slice(0, 80) + ' »)',
            /abîmé/.test(vu.toasts));
        } else {
            r.verifie(nom + ' : le tableau a des pages et une page ouverte ('
                + vu.ici + '/' + vu.pages + ')',
            vu.pages >= 1 && vu.ici >= 0 && vu.ici < vu.pages);
            r.egal(nom + ' : le fichier importé est un document neuf (la disquette n\'écrira pas dans la séance ouverte avant)',
                vu.sel, null);
        }
        // On continue d'écrire : tout s'enregistre encore
        await poser(page, 'SUITE-DU-COURS');
        const ok = await page.evaluate(async () => {
            try { await saveAppLocal(true); await saveCurrentBoard(true); return true; } catch (e) { return e.message; }
        });
        await page.waitForTimeout(600);
        const auto = await page.evaluate(async () => JSON.stringify(await localforage.getItem('AuTableau_AutoSave')).includes('SUITE-DU-COURS'));
        r.verifie(nom + ' : la suite du cours s\'enregistre (' + ok + ')',
            ok === true && auto);
        r.egal(nom + ' : aucune erreur de page ' + erreurs.slice(0, 2).join(' | '),
            erreurs.length,
            0);
        await context.close();
    }

    // Une panne AU MILIEU de la pose (fichier valable, mais l'application
    // trébuche en le dessinant) : le tableau d'avant revient en entier.
    {
        const { page, erreurs, context } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
        await page.waitForTimeout(1200);
        await espionner(page);
        await poser(page, 'COURS-EN-COURS'); await nommer(page, 'Mon cours');
        fs.writeFileSync(path.join(dossier, 'panne.prof'), JSON.stringify({ pages: [{ texts: [
            { id: 1, x: 0, y: 0, content: 'JAMAIS-POSE', color: '#000', fontSize: 30, z: 1 }] }] }));
        await page.evaluate(() => {
            const vraie = loadPage;
            loadPage = function () { loadPage = vraie; throw new Error('panne simulée'); };
        });
        await page.setInputFiles('#file-loader', path.join(dossier, 'panne.prof'));
        await page.waitForTimeout(2000);
        // On regarde l'écran ET les pages : la panne survient après que les
        // pages ont été remplacées, avant que l'écran ne les montre.
        const vu = await page.evaluate(() => ({ ecran: texts.map(t => t.content).join('/'),
            pages: [...new Set(JSON.stringify(pages).match(/COURS-EN-COURS|JAMAIS-POSE/g) || [])].sort().join(' '),
            titre: document.getElementById('project-name-input').value }));
        r.egal('une panne au milieu de l\'import rend le tableau d\'avant, en entier', vu,
            { ecran: 'COURS-EN-COURS', pages: 'COURS-EN-COURS', titre: 'Mon cours' });
        r.verifie('… et le dit', /abîmé/.test(await ditsDe(page)));
        await context.close();
    }

    // =====================================================================
    // 6. L'ANCIEN FORMAT D'ESPACE N'ÉCRIT PLUS « true » À LA PLACE DU COURS
    // =====================================================================
    {
        const { page, erreurs, context } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
        await page.waitForTimeout(1200);
        await poser(page, 'COURS-NON-RANGE');
        await page.evaluate(() => saveAppLocal(true));
        await page.waitForTimeout(600);
        await page.evaluate(() => processWorkspaceData([{ id: 'ancien1', name: 'Ancienne seance', timestamp: 1 }]));
        await page.waitForTimeout(300);
        await page.evaluate(() => document.getElementById('confirm-yes-btn').click());
        await page.waitForTimeout(700);   // l'import écrit, le rechargement suit à 1,5 s
        const auto = await page.evaluate(async () => {
            const s = await localforage.getItem('AuTableau_AutoSave');
            return { type: typeof s, cours: JSON.stringify(s).includes('COURS-NON-RANGE') };
        });
        r.verifie('l\'ancien format garde l\'enregistrement automatique (' + JSON.stringify(auto) + ')',
            auto.type === 'object' && auto.cours);
        r.egal('… et pose bien sa liste de séances',
            (await nomsDeLaListe(page)).join(','),
            'Ancienne seance');
        await page.waitForTimeout(1500);
        await context.close();
    }

    // =====================================================================
    // 7. DEUX ONGLETS : AUCUNE SÉANCE NE DISPARAÎT DE LA LISTE
    // =====================================================================
    {
        const { page: A, context } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
        await A.waitForTimeout(1500);
        await espionner(A);
        const B = await context.newPage();
        await B.setViewportSize({ width: 1280, height: 800 });
        await B.goto(APP_URL);
        await attendreLApp(B);
        await B.waitForTimeout(1500);
        const ranger = (p, mot, nom) => p.evaluate(([mot, nom]) => {
            texts.push({ id: nextId++, x: 0, y: 0, content: mot, color: '#000', fontSize: 30, z: globalZ++ });
            saveState(); document.getElementById('project-name-input').value = nom;
            selectedBoardId = null; return saveCurrentBoard(true);
        }, [mot, nom]);
        await ranger(A, 'ONGLET-A', 'Seance onglet A');
        await A.waitForTimeout(400);
        await ranger(B, 'ONGLET-B', 'Seance onglet B');
        await B.waitForTimeout(600);
        r.egal('les deux séances, enregistrées chacune dans son onglet, sont dans la liste',
            (await nomsDeLaListe(B)).join(','),
            'Seance onglet A,Seance onglet B');
        r.verifie('l\'onglet déjà ouvert prévient qu\'Au Tableau ! est ouvert dans un autre onglet',
            /autre onglet/.test(await ditsDe(A)));
        await context.close();
    }

    // =====================================================================
    // 8. LA COPIE D'URGENCE RESTE PETITE, ET NE S'ÉCRIT QU'UNE FOIS
    // =====================================================================
    // Le stockage local écrit d'un bloc au départ de la page ; un bloc trop
    // gros est refusé TOUT ENTIER, et les réglages posés juste avant partent
    // avec lui. La copie ne dépasse donc jamais un million de caractères —
    // sans ses fichiers s'il le faut, pas du tout sinon.
    {
        const { page, context } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
        await page.waitForTimeout(1500);
        const copie = await page.evaluate(() => {
            const ecritures = [];
            const vrai = Storage.prototype.setItem;
            Storage.prototype.setItem = function (k, v) { if (k === 'AuTableau_Urgence') ecritures.push(String(v).length); return vrai.call(this, k, v); };
            const res = {};
            try {
                clearBoardAndPages();
                // Une grande image : deux millions de caractères de fichier.
                const lourd = 'data:image/png;base64,' + 'A'.repeat(2000000);
                images.push({ id: nextId++, x: 0, y: 0, w: 100, h: 100, cx: 0, cy: 0, cw: 100, ch: 100, src: lourd, z: globalZ++ });
                texts.push({ id: nextId++, x: 0, y: 200, content: 'MOT-URGENT', color: '#000', fontSize: 30, z: globalZ++ });
                saveState();                                  // une écriture est en attente
                localStorage.removeItem('AuTableau_Urgence');
                res.posee = ecrireLaCopieDUrgence();
                const lu = localStorage.getItem('AuTableau_Urgence') || '';
                res.taille = lu.length;
                res.sansFichiers = /"sansFichiers":true/.test(lu);
                res.motGarde = /MOT-URGENT/.test(lu);
                // « beforeunload » puis « pagehide » : une seule écriture.
                ecrireLaCopieDUrgence();
                res.ecritures = ecritures.length;
                // Trop de traits pour tenir même sans fichiers : pas de copie.
                for (let i = 0; i < 6000; i++) freehands.push({ id: nextId++, color: '#000', width: 2, z: globalZ++,
                    points: Array.from({ length: 12 }, (_, k) => ({ x: i + k, y: k * 3 })) });
                saveState();
                localStorage.removeItem('AuTableau_Urgence');
                copieDUrgenceEcriteA = 0;                     // un autre départ, plus tard
                res.tropGrosse = ecrireLaCopieDUrgence();
                res.rienEcrit = localStorage.getItem('AuTableau_Urgence') === null;
            } finally { Storage.prototype.setItem = vrai; }
            return res;
        });
        r.verifie('avec une grande image, la copie part sans ses fichiers, sous un million de caractères',
            copie.posee && copie.sansFichiers && copie.taille > 0 && copie.taille <= 1000000, JSON.stringify(copie));
        r.verifie('… et le mot écrit y est', copie.motGarde);
        r.egal('deux appels au départ (beforeunload, pagehide) : une seule écriture', copie.ecritures, 1);
        r.verifie('trop gros même sans fichiers : aucune copie, plutôt qu\'un bloc refusé', copie.tropGrosse === false && copie.rienEcrit,
            JSON.stringify(copie));
        await context.close();
    }

    // =====================================================================
    // 9. PAS DE COPIE D'UN TABLEAU VIDE SUR UN DISQUE VIDE
    // =====================================================================
    // Toute écriture faite pendant que la page s'en va met en danger celles
    // qui l'ont précédée de peu : le drapeau de « index2.html » s'y perdait.
    // Un tableau vide sur un disque vide n'a rien à sauver. Mais après un
    // « Tout effacer » sur un tableau écrit, la copie vide doit partir — sinon
    // F5 ferait revenir ce qu'on vient d'effacer.
    {
        const { page, context } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
        await page.waitForTimeout(1500);
        const vide = await page.evaluate(async () => {
            const res = {};
            clearBoardAndPages();
            localStorage.removeItem('AuTableau_Urgence');
            saveState();                                      // une écriture est en attente
            copieDUrgenceEcriteA = 0;
            ecrireLaCopieDUrgence();
            res.videSurVide = localStorage.getItem('AuTableau_Urgence') === null;
            res.enAttente = !!autoSaveTimer;
            // Le disque reçoit un mot, puis on efface tout.
            texts.push({ id: nextId++, x: 0, y: 200, content: 'ÉCRIT', color: '#000', fontSize: 30, z: globalZ++ });
            saveState();
            await writeAppLocal();
            clearBoardAndPages();
            saveState();
            copieDUrgenceEcriteA = 0;
            ecrireLaCopieDUrgence();
            const lu = localStorage.getItem('AuTableau_Urgence');
            res.effaceeEcrite = !!lu && !/ÉCRIT/.test(lu);
            localStorage.removeItem('AuTableau_Urgence');
            return res;
        });
        r.verifie('tableau vide, disque vide : la page part sans rien écrire', vide.enAttente && vide.videSurVide, JSON.stringify(vide));
        r.verifie('tableau effacé sur un disque écrit : la copie vide part, pour que F5 ne ressuscite rien', vide.effaceeEcrite, JSON.stringify(vide));
        await context.close();
    }

    fs.rmSync(dossier, { recursive: true, force: true });
    return r.bilan();
};
