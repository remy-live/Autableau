// Chapitre 184 — LE PDF OUVERT ATTEND LA QUESTION, ET L'APPLICATION PREND
// TOUT L'ÉCRAN
//
//   « Si j'ouvre un PDF et qu'il y a un ancien tableau (on me demande si je
//     veux restaurer le tableau) et que je dis non, dans ce cas il ne charge
//     pas mon PDF. Pour l'appli, on ne pourrait pas avoir directement le plein
//     écran ? »
//
// Ce chapitre garde :
//   1. qu'un PDF ouvert depuis Windows — il arrive par « launchQueue »
//      pendant le démarrage, avant que la question ne soit posée — attend la
//      réponse, et se pose après « Nouveau tableau » comme après
//      « Restaurer », sans effacer la séance reprise ;
//   2. qu'il le dit pendant qu'il attend ;
//   3. que sans ancien tableau, il se pose dès que le démarrage a décidé ;
//   4. que l'application installée prend tout l'écran au premier geste, une
//      seule fois — et qu'un onglet ordinaire, lui, ne le fait jamais.
const { creerRapport, ouvrirApp, petitPdf } = require('./harness.cjs');

// La file de lancement telle que le navigateur la remplit : le fichier est
// déjà là quand l'application pose son consommateur, au tout début.
function fileDeLancement(octets) {
    window.__consommateurPose = false;
    Object.defineProperty(window, 'launchQueue', {
        configurable: true, writable: true,
        value: {
            setConsumer(f) {
                window.__consommateurPose = true;
                const fichier = new File([new Uint8Array(octets)], 'exercice.pdf', { type: 'application/pdf' });
                f({ files: [{ getFile: async () => fichier }] });
            }
        }
    });
}

// Un ancien tableau : un mot écrit, enregistré comme l'application le fait.
async function laisserUnAncienTableau(page) {
    await page.evaluate(async () => {
        texts.push({ id: 7001, x: 200, y: 200, content: 'Séance d\'hier', color: '#e74c3c', fontSize: 30,
            fontFamily: 'sans-serif', align: 'left', lineHeight: 36, z: 1 });
        await writeAppLocal();
    });
    await page.waitForTimeout(300);
}

const lePdfEstPose = () => images.some(o => o && o.pluginData && o.pluginData.id === 'pdfDoc');

async function rouvrirAvecLePdf(page, octets) {
    await page.addInitScript(fileDeLancement, octets);
    await page.reload();
    await page.waitForFunction(() => window.PluginManager && Object.keys(PluginManager.plugins).length > 50,
        { timeout: 20000 });
    await page.waitForFunction(() => {
        const m = document.getElementById('restore-modal');
        return m && m.getClientRects().length > 0;
    }, { timeout: 10000 });
    await page.waitForTimeout(500);
}

module.exports = async function (browser) {
    const r = creerRapport('Le PDF ouvert attend la question, et l\'application prend tout l\'écran');
    const octets = Array.from(await petitPdf());

    // ------------------------------------------------------------------
    // 1 et 2. « NOUVEAU TABLEAU » : LE PDF EST LÀ
    // ------------------------------------------------------------------
    {
        const { context, page, erreurs } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
        await laisserUnAncienTableau(page);
        await rouvrirAvecLePdf(page, octets);
        const pendant = await page.evaluate(() => ({
            consommateur: window.__consommateurPose,
            pasEncore: !images.some(o => o && o.pluginData && o.pluginData.id === 'pdfDoc'),
            annonce: [...document.querySelectorAll('#toast-container > *')]
                .some(e => /exercice\.pdf.*attend/.test(e.textContent || ''))
        }));
        r.egal('arrivé pendant le démarrage, le PDF attend la question, et le dit', pendant,
            { consommateur: true, pasEncore: true, annonce: true });

        await page.click('#restore-modal .btn-action.secondary');
        await page.waitForFunction(lePdfEstPose, { timeout: 10000 }).catch(() => {});
        const apres = await page.evaluate(() => ({
            pdf: images.some(o => o && o.pluginData && o.pluginData.id === 'pdfDoc'),
            question: (() => { const m = document.getElementById('restore-modal'); return !!(m && m.getClientRects().length); })()
        }));
        r.egal('« Nouveau tableau » : le PDF ouvert depuis Windows est sur le tableau', apres,
            { pdf: true, question: false });
        r.verifie('aucune erreur JS (nouveau tableau)', erreurs.length === 0, erreurs.join(' | '));
        await context.close();
    }

    // ------------------------------------------------------------------
    // 1. « RESTAURER » : LA SÉANCE ET LE PDF
    // ------------------------------------------------------------------
    {
        const { context, page, erreurs } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
        await laisserUnAncienTableau(page);
        await rouvrirAvecLePdf(page, octets);
        await page.click('#restore-modal .btn-action.primary');
        await page.waitForFunction(lePdfEstPose, { timeout: 10000 }).catch(() => {});
        await page.waitForTimeout(300);
        const reprise = await page.evaluate(() => {
            // La séance d'hier peut avoir été reprise sur sa page : on la
            // cherche dans toutes les pages, pas seulement sous les yeux.
            const toutes = (typeof pages !== 'undefined' && Array.isArray(pages)) ? pages : [];
            const dansLesPages = toutes.some(p => JSON.stringify(p || {}).includes("Séance d'hier"));
            return {
                seance: texts.some(t => /Séance d'hier/.test(t.content)) || dansLesPages,
                pdf: images.some(o => o && o.pluginData && o.pluginData.id === 'pdfDoc')
            };
        });
        r.egal('« Restaurer » : la séance d\'hier revient, et le PDF s\'y ajoute', reprise, { seance: true, pdf: true });
        r.verifie('aucune erreur JS (restaurer)', erreurs.length === 0, erreurs.join(' | '));
        await context.close();
    }

    // ------------------------------------------------------------------
    // 1. LA REPRISE SANS QUESTION : celle qui suit un changement d'interface.
    // Aucune fenêtre n'est à l'écran pendant qu'elle réécrit le tableau ; le
    // PDF doit pourtant l'attendre, sinon elle l'efface.
    // ------------------------------------------------------------------
    {
        const { context, page, erreurs } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
        await laisserUnAncienTableau(page);
        await page.addInitScript(fileDeLancement, octets);
        await page.addInitScript(() => { try { sessionStorage.setItem('au_tableau_reprise_directe', '1'); } catch (e) { } });
        // UNE SAUVEGARDE LOURDE, QUI SE RELIT LENTEMENT. Sur un petit tableau,
        // la reprise finit avant que le PDF ne soit ouvert, et l'ordre tombe
        // juste par chance ; sur un vrai tableau de séance, la relecture prend
        // le temps qu'il faut au PDF pour se poser — et la reprise l'efface.
        // On ralentit donc la SECONDE lecture, celle de la reprise.
        // (La bibliothèque recopie ses méthodes en choisissant son stockage :
        // on ne la ralentit qu'une fois ce choix fait, au chargement — avant
        // que le démarrage, inscrit après nous, ne la lise.)
        await page.addInitScript(() => {
            window.addEventListener('load', () => {
                const lf = window.localforage;
                const vraie = lf.getItem.bind(lf);
                let lectures = 0;
                window.__lecturesLentes = 0;
                lf.getItem = (cle, ...reste) => {
                    if (cle === 'AuTableau_AutoSave' && ++lectures === 2) {
                        window.__lecturesLentes++;
                        return new Promise(ok => setTimeout(ok, 2500)).then(() => vraie(cle, ...reste));
                    }
                    return vraie(cle, ...reste);
                };
            });
        });
        await page.reload();
        await page.waitForFunction(() => window.PluginManager && Object.keys(PluginManager.plugins).length > 50,
            { timeout: 20000 });
        await page.waitForFunction(lePdfEstPose, { timeout: 10000 }).catch(() => {});
        await page.waitForTimeout(3500);
        const direct = await page.evaluate(() => {
            const toutes = (typeof pages !== 'undefined' && Array.isArray(pages)) ? pages : [];
            return {
                seance: texts.some(t => /Séance d'hier/.test(t.content))
                    || toutes.some(p => JSON.stringify(p || {}).includes("Séance d'hier")),
                pdf: images.some(o => o && o.pluginData && o.pluginData.id === 'pdfDoc')
            };
        });
        direct.relectureLente = await page.evaluate(() => window.__lecturesLentes);
        r.egal('repris sans question (après un changement d\'interface), la séance revient et le PDF s\'y ajoute',
            direct, { seance: true, pdf: true, relectureLente: 1 });
        r.verifie('aucune erreur JS (reprise directe)', erreurs.length === 0, erreurs.join(' | '));
        await context.close();
    }

    // ------------------------------------------------------------------
    // 3. SANS ANCIEN TABLEAU, IL SE POSE TOUT SEUL
    // ------------------------------------------------------------------
    {
        const { context, page, erreurs } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
        await page.addInitScript(fileDeLancement, octets);
        await page.reload();
        await page.waitForFunction(() => window.PluginManager && Object.keys(PluginManager.plugins).length > 50,
            { timeout: 20000 });
        const pose = await page.waitForFunction(lePdfEstPose, { timeout: 10000 }).then(() => true, () => false);
        r.verifie('sans ancien tableau, le PDF ouvert se pose dès que le démarrage a décidé', pose);
        // Et il a attendu SANS OUBLIER COMMENT IL VENAIT : un PDF ouvert
        // depuis Windows s'ouvre en grand, toute la largeur (chapitre 95).
        await page.waitForTimeout(800);
        r.egal('après avoir attendu, il s\'ouvre toujours en grand, toute la largeur',
            await page.evaluate(() => [etatDuPleinEcran(), cadrageDePresentation]), [1, 'largeur']);
        r.verifie('aucune erreur JS (sans ancien tableau)', erreurs.length === 0, erreurs.join(' | '));
        await context.close();
    }

    // ------------------------------------------------------------------
    // 4. L'APPLICATION INSTALLÉE PREND TOUT L'ÉCRAN AU PREMIER GESTE
    // ------------------------------------------------------------------
    const compterLesDemandes = () => {
        window.__demandesDePlein = 0;
        const vraie = Element.prototype.requestFullscreen;
        Element.prototype.requestFullscreen = function () {
            window.__demandesDePlein++;
            return vraie.apply(this, arguments);
        };
    };
    const commeInstallee = () => {
        const vraie = window.matchMedia.bind(window);
        window.matchMedia = (q) => /display-mode:\s*standalone/.test(q)
            ? { matches: true, media: q, addListener() { }, removeListener() { }, addEventListener() { }, removeEventListener() { } }
            : vraie(q);
    };
    {
        const { context, page, erreurs } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
        await page.addInitScript(commeInstallee);
        await page.addInitScript(compterLesDemandes);
        await page.reload();
        await page.waitForFunction(() => window.PluginManager && Object.keys(PluginManager.plugins).length > 50,
            { timeout: 20000 });
        await page.waitForTimeout(600);
        const auDepart = await page.evaluate(() => window.__demandesDePlein);
        await page.mouse.click(640, 400);
        await page.waitForTimeout(500);
        const apresUnGeste = await page.evaluate(() => ({ demandes: window.__demandesDePlein, plein: !!document.fullscreenElement }));
        // On en sort soi-même : le clic suivant ne nous y renvoie pas.
        await page.evaluate(() => document.exitFullscreen && document.fullscreenElement ? document.exitFullscreen() : null);
        await page.waitForTimeout(400);
        await page.mouse.click(700, 420);
        await page.waitForTimeout(400);
        const ensuite = await page.evaluate(() => window.__demandesDePlein);
        r.egal('l\'application installée ne demande rien à l\'ouverture, puis prend tout l\'écran au premier geste — une fois',
            { auDepart, apresUnGeste, ensuite }, { auDepart: 0, apresUnGeste: { demandes: 1, plein: true }, ensuite: 1 });
        r.verifie('aucune erreur JS (application installée)', erreurs.length === 0, erreurs.join(' | '));
        await context.close();
    }
    {
        const { context, page } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
        await page.addInitScript(compterLesDemandes);
        await page.reload();
        await page.waitForFunction(() => window.PluginManager && Object.keys(PluginManager.plugins).length > 50,
            { timeout: 20000 });
        await page.waitForTimeout(400);
        await page.mouse.click(640, 400);
        await page.waitForTimeout(400);
        r.egal('dans un onglet ordinaire, un clic ne met jamais la page en plein écran',
            await page.evaluate(() => window.__demandesDePlein), 0);
        await context.close();
    }

    return r.bilan();
};
