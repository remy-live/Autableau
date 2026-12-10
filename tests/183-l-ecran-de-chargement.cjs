// Chapitre 183 — L'ÉCRAN DE CHARGEMENT
//
//   « J'aimerais bien un chargement de la page. En effet, là, même si c'est la
//     nouvelle disposition, ça affiche l'ancienne puis la nouvelle et
//     l'interface s'affiche au fur et à mesure. On pourrait avoir un très bel
//     écran de chargement avec Au Tableau, par Devoddère Rémy. »
//
// Ce chapitre garde :
//   1. que l'écran est là dès que la page existe, qu'il couvre tout, qu'il
//      porte le nom et l'auteur, et qu'il se dit aux lecteurs d'écran ;
//   2. que plus aucune bibliothèque ne se charge dans l'en-tête — elles
//      empêchaient la page de se peindre, écran compris ;
//   3. que la disposition choisie est posée AVANT « script.js » — par
//      l'adresse comme par la mémoire —, si bien que l'ancienne ne passe plus
//      à l'écran ;
//   4. qu'il s'efface une fois la page chargée, sans bloquer les clics
//      pendant son fondu ;
//   5. que les contrôles automatiques ne l'ont pas, sauf à le demander.
const { creerRapport, ouvrirApp, APP_URL } = require('./harness.cjs');

// Avant tout script de la page : on montre l'écran (les contrôles
// automatiques ne l'ont pas), et l'on relève l'état de la page À L'INSTANT
// où la balise de « script.js » y entre — avant qu'il ne s'exécute.
function guetter() {
    window.__auTableauMontrerLeChargement = true;
    window.__avantScript = null;
    // L'instant du chargement, et celui où l'écran s'en va.
    window.addEventListener('load', () => { window.__charge = performance.now(); });
    new MutationObserver((muts, obs) => {
        if (document.body && window.__vuLEcran && !document.getElementById('ecran-de-chargement')) {
            window.__parti = performance.now(); obs.disconnect();
        }
        if (document.getElementById('ecran-de-chargement')) window.__vuLEcran = true;
    }).observe(document, { childList: true, subtree: true });
    new MutationObserver((muts, obs) => {
        for (const m of muts) {
            for (const n of m.addedNodes) {
                if (n.tagName === 'SCRIPT' && /(^|\/)script\.js/.test(n.getAttribute('src') || '')) {
                    const e = document.getElementById('ecran-de-chargement');
                    window.__avantScript = {
                        nouvelle: !!document.body && document.body.classList.contains('disposition-nouvelle'),
                        ecran: !!e
                    };
                    obs.disconnect();
                    return;
                }
            }
        }
    }).observe(document, { childList: true, subtree: true });
}

async function ouvrir(browser, adresse, avant) {
    const { context, page, erreurs } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
    if (avant) await page.addInitScript(avant);
    await page.addInitScript(guetter);
    await page.goto(adresse, { waitUntil: 'domcontentloaded' });
    return { context, page, erreurs };
}

module.exports = async function (browser) {
    const r = creerRapport('L\'écran de chargement');

    // ------------------------------------------------------------------
    // 1 à 4. L'ÉCRAN, LA DISPOSITION D'AVANCE, LE DÉPART
    // ------------------------------------------------------------------
    {
        const { context, page, erreurs } = await ouvrir(browser, APP_URL + '?disposition=nouvelle');
        const ecran = await page.evaluate(() => {
            const e = document.getElementById('ecran-de-chargement');
            if (!e) return null;
            const b = e.getBoundingClientRect();
            // DEVANT TOUT, bords compris : les bandes et les barres sont déjà
            // dans la page, et elles ne doivent pas percer le rideau.
            let percent = 0;
            for (let i = 0; i <= 10; i++) {
                for (let j = 0; j <= 10; j++) {
                    const x = Math.min(innerWidth - 1, i * innerWidth / 10);
                    const y = Math.min(innerHeight - 1, j * innerHeight / 10);
                    const sous = document.elementFromPoint(x, y);
                    if (!sous || !e.contains(sous)) percent++;
                }
            }
            return {
                couvre: b.left <= 0 && b.top <= 0 && b.right >= innerWidth && b.bottom >= innerHeight,
                devant: percent === 0,
                premier: document.body.firstElementChild === e,
                nom: /Au Tableau/.test(e.textContent),
                auteur: /Devoddère Rémy/.test(e.textContent),
                role: e.getAttribute('role'),
                occupe: e.getAttribute('aria-busy')
            };
        });
        r.egal('l\'écran couvre toute la page dès qu\'elle existe, avec le nom et l\'auteur', ecran,
            { couvre: true, devant: true, premier: true, nom: true, auteur: true, role: 'status', occupe: 'true' });

        const enTete = await page.evaluate(() => document.head.querySelectorAll('script[src]').length);
        r.egal('aucune bibliothèque ne se charge plus dans l\'en-tête : la page se peint d\'abord', enTete, 0);

        r.egal('la nouvelle disposition est posée avant « script.js », l\'écran déjà là',
            await page.evaluate(() => window.__avantScript), { nouvelle: true, ecran: true });

        // Le départ : au fondu, les clics passent déjà ; puis il disparaît.
        await page.waitForFunction(() => {
            const e = document.getElementById('ecran-de-chargement');
            return !e || e.classList.contains('edc-part');
        }, { timeout: 25000 });
        const fondu = await page.evaluate(() => {
            const e = document.getElementById('ecran-de-chargement');
            return e ? getComputedStyle(e).pointerEvents : 'parti';
        });
        r.verifie('pendant son fondu, l\'écran laisse passer les clics', fondu === 'none' || fondu === 'parti', fondu);
        const parti = await page.waitForFunction(() => !document.getElementById('ecran-de-chargement'),
            { timeout: 5000 }).then(() => true, () => false);
        const pret = await page.evaluate(() => document.readyState === 'complete'
            && !!window.PluginManager && Object.keys(PluginManager.plugins).length > 50);
        const delai = await page.evaluate(() => Math.round(window.__parti - window.__charge));
        r.verifie('il s\'efface une fois la page chargée et l\'application prête, sans traîner',
            parti && pret && delai >= 0 && delai < 3000, JSON.stringify({ parti, pret, delai }));
        r.verifie('aucune erreur JS (écran de chargement)', erreurs.length === 0, erreurs.join(' | '));
        await context.close();
    }

    // La mémoire suffit, sans rien dans l'adresse — c'est le cas du poste
    // de la classe, ouvert par son favori.
    {
        const { context, page } = await ouvrir(browser, APP_URL,
            () => { try { localStorage.setItem('au_tableau_disposition', 'nouvelle'); } catch (e) { } });
        r.egal('choisie une fois, la nouvelle disposition est posée d\'avance sans rien dans l\'adresse',
            await page.evaluate(() => window.__avantScript), { nouvelle: true, ecran: true });
        await context.close();
    }
    {
        const { context, page } = await ouvrir(browser, APP_URL + '?disposition=ancienne',
            () => { try { localStorage.setItem('au_tableau_disposition', 'nouvelle'); } catch (e) { } });
        r.egal('l\'adresse prime : « ancienne » ne pose pas la nouvelle disposition',
            await page.evaluate(() => window.__avantScript), { nouvelle: false, ecran: true });
        await context.close();
    }

    // ------------------------------------------------------------------
    // 5. LES CONTRÔLES AUTOMATIQUES NE L'ONT PAS — MAIS LES VISITEURS, SI
    // ------------------------------------------------------------------
    {
        const { context, page } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
        await page.addInitScript(() => {
            Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false, configurable: true });
        });
        await page.goto(APP_URL + '?disposition=nouvelle', { waitUntil: 'domcontentloaded' });
        r.egal('un navigateur ordinaire, lui, a l\'écran de chargement',
            await page.evaluate(() => !!document.getElementById('ecran-de-chargement')), true);
        await context.close();
    }
    {
        const { context, page } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
        await page.goto(APP_URL + '?disposition=nouvelle', { waitUntil: 'domcontentloaded' });
        r.egal('sans le demander, un navigateur piloté n\'a pas d\'écran de chargement',
            await page.evaluate(() => !!document.getElementById('ecran-de-chargement')), false);
        await context.close();
    }

    return r.bilan();
};
