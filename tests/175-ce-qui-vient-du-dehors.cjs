// Chapitre 175 — CE QUI VIENT DU DEHORS, ET CE QUI S'EN VA AU DERNIER MOMENT
//
// Le second audit des données a trouvé huit chemins où le tableau se fiait
// trop à ce qu'on lui donnait, ou perdait ce qu'il tenait :
//
//   1. Un lien partagé sans traits (ou dont une famille n'était pas une liste)
//      laissait « freehands = undefined » : le premier trait faisait planter
//      le tableau, à moitié remplacé.
//   2. La copie d'urgence emportait le film de chaque page, dont la première
//      étape est un tableau entier : au-delà de quelques centaines de traits,
//      elle n'était plus écrite du tout, et le dernier trait avant F5 se perdait.
//   3. Les classes d'un fichier .prof reçu d'un collègue entraient dans « Mes
//      classes », avec leurs élèves, sans que rien ne le dise.
//   4. Un .docx de quelques kilo-octets pouvait se déplier en des centaines de
//      mégaoctets et bloquer l'onglet.
//   5. La vignette Drive envoyait le jeton Google à l'adresse que donnait la
//      réponse, quelle qu'elle soit.
//   6. Une vignette Dropbox dont le jeton avait expiré faisait quitter la page
//      pour se reconnecter — au milieu d'une liste qui se chargeait seule.
//   7. « Enregistrer » avant d'ouvrir une autre séance (ou une interface)
//      n'enregistrait rien : la séance courante ne rejoignait jamais « Mes
//      tableaux ».
//   8. Restaurer un espace remplaçait l'enregistrement automatique — la séance
//      en cours, jamais rangée, disparaissait — et laissait sur le disque les
//      contenus que plus aucune fiche ne désignait.
const { creerRapport, ouvrirApp, faireUnZip } = require('./harness.cjs');

const attendreLApp = (page) => page.waitForFunction(
    () => document.readyState === 'complete'
        && window.PluginManager && Object.keys(PluginManager.plugins).length > 50,
    { timeout: 60000 }
);
const repondreALaQuestion = (page) => page.evaluate(() => {
    const m = document.getElementById('restore-modal');
    const b = m && m.querySelector('.btn-action:not(.secondary)');
    if (b && m.getClientRects().length) b.click();
});
const confirmOuvert = (page) => page.evaluate(() => {
    const m = document.getElementById('confirm-modal');
    return !!m && getComputedStyle(m).display !== 'none';
});

module.exports = async function (browser) {
    const r = creerRapport('Ce qui vient du dehors');

    // =====================================================================
    // 1. UN LIEN SANS TRAITS, OU MAL FORMÉ, NE CASSE PAS LE TABLEAU
    // =====================================================================
    {
        const { page, erreurs, context } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
        await page.waitForTimeout(1500);
        const lien = (charge) => page.evaluate(async (charge) => {
            charge.v = LIEN_VERSION;
            const { marque, octets } = await comprimer(JSON.stringify(charge));
            return location.href.split('#')[0] + '#t' + marque + '=' + enBase64Url(octets);
        }, charge);

        const sansTraits = await lien({
            texts: [{ id: 1, x: 100, y: 100, content: 'LIEN-SANS-TRAITS', color: '#000', fontSize: 30, z: 1 }]
        });
        const ouvert = await page.evaluate(async (href) => {
            const ok = await ouvrirDepuisLeLien(href);
            return { ok, traits: Array.isArray(freehands), n: freehands.length, mot: texts.map(t => t.content).join('/') };
        }, sansTraits);
        r.verifie('un lien sans traits s\'ouvre, avec une liste de traits vide',
            ouvert.ok && ouvert.traits && ouvert.n === 0 && ouvert.mot === 'LIEN-SANS-TRAITS', JSON.stringify(ouvert));

        // Et l'on peut écrire par-dessus.
        await page.evaluate(() => setMode('freehand'));
        await page.mouse.move(400, 400); await page.mouse.down();
        for (let s = 1; s <= 8; s++) await page.mouse.move(400 + 25 * s, 400 + 5 * s);
        await page.mouse.up();
        await page.waitForTimeout(300);
        r.egal('… et le premier trait s\'y pose', await page.evaluate(() => freehands.length), 1);

        // Un lien abîmé : familles qui ne sont pas des listes, vue faite de
        // n'importe quoi, film dont une étape est vide.
        const vueAvant = await page.evaluate(() => [panX, panY, zoom]);
        const abime = await lien({
            freehands: 'abc', points: 5, texts: [null, { id: 2, x: 0, y: 0, content: 'LIEN-ABIME', color: '#000', fontSize: 20, z: 2 }],
            vue: ['loin', 12, -3], film: [null, { texts: [] }]
        });
        const lu = await page.evaluate(async (href) => {
            const ok = await ouvrirDepuisLeLien(href);
            return { ok, traits: Array.isArray(freehands) ? freehands.length : 'pas une liste',
                pts: Array.isArray(points) ? points.length : 'pas une liste',
                mot: texts.map(t => t.content).join('/'), vue: [panX, panY, zoom], film: filmPas.length };
        }, abime);
        r.verifie('un lien abîmé s\'ouvre avec des listes, sans les valeurs absurdes',
            lu.ok && lu.traits === 0 && lu.pts === 0 && lu.mot === 'LIEN-ABIME', JSON.stringify(lu));
        r.egal('… la vue « loin, 12, -3 » est ignorée', JSON.stringify(lu.vue), JSON.stringify(vueAvant));
        r.verifie('… et un film dont une étape est vide n\'est pas rejoué', lu.film <= 1, JSON.stringify(lu));
        r.egal('aucune erreur de page (liens) ' + erreurs.slice(0, 2).join(' | '), erreurs.length, 0);
        await context.close();
    }

    // =====================================================================
    // 2. LA COPIE D'URGENCE PART SANS LE FILM, ET REVIENT
    // =====================================================================
    {
        const { page, erreurs, context } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
        await page.waitForTimeout(1500);
        const copie = await page.evaluate(() => {
            clearBoardAndPages();
            texts.push({ id: nextId++, x: 40, y: 40, content: 'DERNIER-MOT', color: '#000', fontSize: 30, z: globalZ++ });
            saveState();
            // Assez de traits pour que le tableau ET son film dépassent le
            // million de caractères, mais pas le tableau seul.
            let n = 0;
            const mesure = () => JSON.stringify(stateForStorage()).length;
            while (mesure() <= 1100000 && n < 20000) {
                for (let i = 0; i < 100; i++, n++) freehands.push({ id: nextId++, color: '#222222', width: 3, z: globalZ++,
                    points: Array.from({ length: 12 }, (_, k) => ({ x: (n % 300) * 3 + k, y: Math.floor(n / 300) * 10 + k * 2 })) });
                saveState();
            }
            const complet = mesure();
            localStorage.removeItem('AuTableau_Urgence');
            copieDUrgenceEcriteA = 0;
            const posee = ecrireLaCopieDUrgence();
            const lu = localStorage.getItem('AuTableau_Urgence') || '';
            // Plus d'écriture en attente : le départ de la page ne touchera
            // plus à la copie, ni à l'enregistrement automatique.
            clearTimeout(autoSaveTimer); autoSaveTimer = null;
            return { n, complet, posee, taille: lu.length, sansFilm: /"sansFilm":true/.test(lu),
                film: /"film":/.test(lu), mot: /DERNIER-MOT/.test(lu) };
        });
        r.verifie('précondition : avec le film, le tableau dépasse le million de caractères',
            copie.complet > 1000000, JSON.stringify(copie));
        r.verifie('la copie d\'urgence est écrite, sans le film, sous le million',
            copie.posee && copie.sansFilm && !copie.film && copie.taille > 0 && copie.taille <= 1000000, JSON.stringify(copie));
        r.verifie('… et le dernier mot y est', copie.mot);

        // Le départ : l'enregistrement automatique est plus ancien que la copie.
        let reprise = null;
        const essais = [];
        for (let essai = 0; essai < 3 && reprise === null; essai++) {
            const copieTexte = await page.evaluate(async () => {
                await localforage.removeItem('AuTableau_AutoSave');
                localStorage.setItem('temoin-175', '1');
                return localStorage.getItem('AuTableau_Urgence');
            });
            await page.reload();
            await attendreLApp(page);
            await page.waitForTimeout(2500);
            const garde = await page.evaluate(() => localStorage.getItem('temoin-175') === '1');
            await repondreALaQuestion(page);
            await page.waitForTimeout(1500);
            const etat = await page.evaluate(() => ({
                traits: freehands.length, mot: texts.some(t => t.content === 'DERNIER-MOT'),
                urgence: localStorage.getItem('AuTableau_Urgence')
            }));
            essais.push((garde ? 'témoin gardé' : 'témoin perdu') + ', ' + etat.traits + ' traits');
            if (garde) reprise = etat;
            else await page.evaluate((t) => {
                // Le navigateur a perdu le stockage local en rechargeant
                // (file://) : on rend la copie et l'on recommence.
                if (t) localStorage.setItem('AuTableau_Urgence', t);
            }, copieTexte);
        }
        r.verifie('au rechargement, la copie sans film rend tous les traits et le dernier mot',
            !!reprise && reprise.traits === copie.n && reprise.mot, essais.join(' ; ') + ' / ' + JSON.stringify(reprise));
        r.egal('… et la copie reprise ne traîne pas', reprise && reprise.urgence, null);
        // L'historique repart de cet état : un trait, puis Ctrl+Z, le retire.
        const annuler = await page.evaluate(() => {
            const avant = freehands.length;
            freehands.push({ id: nextId++, color: '#000', width: 3, z: globalZ++, points: [{ x: 5, y: 5 }, { x: 60, y: 60 }] });
            saveState();
            undo();
            return { avant, apres: freehands.length, mot: texts.some(t => t.content === 'DERNIER-MOT') };
        });
        r.verifie('… l\'annulation repart de l\'état repris', annuler.apres === annuler.avant && annuler.mot, JSON.stringify(annuler));
        r.egal('aucune erreur de page (copie d\'urgence) ' + erreurs.slice(0, 2).join(' | '), erreurs.length, 0);
        await context.close();
    }

    // =====================================================================
    // 3. LES CLASSES D'UN FICHIER REÇU : ON DEMANDE
    // =====================================================================
    {
        const { page, erreurs, context } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
        await page.waitForTimeout(1500);
        const lancer = () => page.evaluate(() => {
            window.__fini = false;
            ClassesStore.reconcileImport([
                { name: '5e Recue', students: [{ name: 'Zoé' }, { name: 'Yanis' }, 'pas un élève'] }
            ], { demander: true }).then(() => { window.__fini = true; });
        });
        const aLaClasse = () => page.evaluate(async () =>
            (await ClassesStore.loadAll()).some(c => c.name === '5e Recue'));

        await lancer();
        await page.waitForTimeout(600);
        const question = await page.evaluate(() => document.getElementById('confirm-text').innerText);
        r.verifie('un fichier qui porte une classe inconnue pose la question', await confirmOuvert(page), question);
        r.verifie('… en nommant la classe et ses élèves', /5e Recue/.test(question) && /2 élèves/.test(question), question);
        await page.click('#confirm-cancel-btn');
        await page.waitForFunction(() => window.__fini, null, { timeout: 5000 }).catch(() => {});
        r.egal('« Annuler » : la classe n\'est pas ajoutée', await aLaClasse(), false);

        await lancer();
        await page.waitForTimeout(600);
        await page.click('#confirm-yes-btn');
        await page.waitForFunction(() => window.__fini, null, { timeout: 5000 }).catch(() => {});
        r.egal('« Oui » : elle l\'est', await aLaClasse(), true);

        const ordures = await page.evaluate(async () => {
            const avant = (await ClassesStore.loadAll()).length;
            let plante = '';
            // Une question posée à tort attendrait une réponse pour
            // toujours : on la relève au bout de deux secondes, et on la ferme.
            let modale = false;
            try {
                await Promise.race([
                    ClassesStore.reconcileImport([null, 5, { name: '' }, { students: [] }, { name: 12 }], { demander: true }),
                    new Promise(r => setTimeout(r, 2000))
                ]);
            } catch (e) { plante = String(e); }
            modale = getComputedStyle(document.getElementById('confirm-modal')).display !== 'none';
            if (modale) triggerConfirmCancel();
            await new Promise(r => setTimeout(r, 200));
            return { plante, modale, avant, apres: (await ClassesStore.loadAll()).length };
        });
        r.verifie('des classes sans nom ne sont ni ajoutées ni demandées',
            !ordures.plante && !ordures.modale && ordures.avant === ordures.apres, JSON.stringify(ordures));
        r.egal('aucune erreur de page (classes) ' + erreurs.slice(0, 2).join(' | '), erreurs.length, 0);
        await context.close();
    }

    // =====================================================================
    // 4. UNE BOMBE D'ARCHIVE EST REFUSÉE, SANS BLOQUER L'ONGLET
    // =====================================================================
    {
        const { page, erreurs, context } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
        await page.waitForTimeout(1500);
        // Soixante millions de zéros dans « word/document.xml » : quelques
        // dizaines de kilo-octets une fois comprimés.
        const bombe = faireUnZip([
            { nom: '[Content_Types].xml', texte: '<?xml version="1.0"?><Types/>' },
            { nom: 'word/document.xml', texte: '\0'.repeat(60 * 1024 * 1024) }
        ]);
        const res = await page.evaluate(async (octets) => {
            const f = new File([new Uint8Array(octets)], 'bombe.docx');
            const t0 = performance.now();
            try {
                await window.LecteurDocuments.lire(f);
                return { refuse: false, ms: performance.now() - t0 };
            } catch (e) {
                return { refuse: true, message: String(e && e.message || e), ms: performance.now() - t0 };
            }
        }, Array.from(bombe));
        r.verifie('un .docx de ' + Math.round(bombe.length / 1024) + ' Ko qui se déplie en 60 Mo est refusé',
            res.refuse && /volumineux/.test(res.message), JSON.stringify(res));
        r.egal('aucune erreur de page (archive) ' + erreurs.slice(0, 2).join(' | '), erreurs.length, 0);
        await context.close();
    }

    // =====================================================================
    // 5 & 6. LES VIGNETTES : LE JETON NE SORT PAS, LA PAGE NE PART PAS
    // =====================================================================
    {
        const { page, erreurs, context } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
        // On garde sous la main les sources que l'explorateur enregistre.
        await context.addInitScript(() => {
            let E;
            Object.defineProperty(window, 'Explorateur', {
                configurable: true,
                get() { return E; },
                set(v) {
                    E = v;
                    if (v && typeof v.enregistrer === 'function') {
                        const vrai = v.enregistrer;
                        v.enregistrer = function (f) { (window.__sources = window.__sources || {})[f && f.cle] = f; return vrai.call(this, f); };
                    }
                }
            });
        });
        await page.reload();
        await attendreLApp(page);
        await page.waitForTimeout(1500);
        const urlAvant = page.url();

        const drive = await page.evaluate(async () => {
            const d = window.__sources && window.__sources.drive;
            if (!d) return { absent: true };
            const sorties = [];
            const vraiFetch = window.fetch;
            let reponse = 403;
            window.fetch = async (url, o) => {
                const jeton = !!(o && o.headers && (o.headers.Authorization || o.headers.authorization));
                sorties.push((jeton ? 'AVEC ' : 'sans ') + String(url));
                return new Response(new Blob(['x']), { status: reponse });
            };
            d.appeler = async (url) => { sorties.push('JETON ' + url); return new Response(new Blob(['x']), { status: 200 }); };
            const res = {};
            try {
                sorties.length = 0;
                res.ailleurs = await d.apercu({ vignette: 'https://ailleurs.example/v.png' });
                res.ailleursSorties = sorties.slice();
                sorties.length = 0;
                res.clair = await d.apercu({ vignette: 'http://lh3.googleusercontent.com/v=s220' });
                res.clairSorties = sorties.slice();
                sorties.length = 0;
                res.google = !!(await d.apercu({ vignette: 'https://lh3.googleusercontent.com/v=s220' }));
                res.googleSorties = sorties.slice();
                sorties.length = 0;
                reponse = 200;
                res.libre = !!(await d.apercu({ vignette: 'https://lh3.googleusercontent.com/v=s220' }));
                res.libreSorties = sorties.slice();
            } finally { window.fetch = vraiFetch; }
            return res;
        });
        r.verifie('Drive : une vignette hors de chez Google ne reçoit jamais le jeton',
            !drive.absent && drive.ailleurs === null && !drive.ailleursSorties.some(s => /^(JETON|AVEC)/.test(s)), JSON.stringify(drive));
        r.verifie('Drive : une vignette en http n\'est même pas demandée',
            drive.clair === null && drive.clairSorties.length === 0, JSON.stringify(drive.clairSorties));
        r.verifie('Drive : chez Google, le jeton ne part qu\'après un refus sans lui',
            drive.google && drive.googleSorties.length === 2 && /^sans /.test(drive.googleSorties[0]) && /^JETON /.test(drive.googleSorties[1]),
            JSON.stringify(drive.googleSorties));
        r.verifie('Drive : une vignette publique se charge sans le jeton',
            drive.libre && drive.libreSorties.length === 1 && /^sans /.test(drive.libreSorties[0]), JSON.stringify(drive.libreSorties));

        const dropbox = await page.evaluate(async () => {
            const d = window.__sources && window.__sources.dropbox;
            if (!d) return { absent: true };
            const sorties = [];
            const vraiFetch = window.fetch;
            window.fetch = async (url, o) => {
                const h = (o && o.headers) || {};
                sorties.push(String(url) + ' ' + (h.Authorization || ''));
                return new Response(new Blob(['x']), { status: 200 });
            };
            const res = {};
            try {
                try { sessionStorage.clear(); } catch (e) { /* refusé */ }
                // Un jeton en mémoire, périmé depuis une heure.
                d.jeton = 'PERIME'; d.expire = Date.now() - 3600000;
                res.perime = await d.apercu({ vignette: '/photo.png' });
                res.perimeSorties = sorties.slice();
                sorties.length = 0;
                // Un jeton en mémoire encore valable, rien dans la session.
                d.jeton = 'VALABLE'; d.expire = Date.now() + 3600000;
                res.valable = !!(await d.apercu({ vignette: '/photo.png' }));
                res.valableSorties = sorties.slice();
            } finally { window.fetch = vraiFetch; d.jeton = null; d.expire = 0; }
            return res;
        });
        await page.waitForTimeout(1500);
        r.verifie('Dropbox : un jeton périmé ne part pas, la vignette manque, sans erreur',
            !dropbox.absent && dropbox.perime === null && dropbox.perimeSorties.length === 0, JSON.stringify(dropbox));
        r.egal('Dropbox : … et la page n\'est pas quittée pour se reconnecter', page.url(), urlAvant);
        r.verifie('Dropbox : le jeton valable gardé par la page sert, faute de session',
            dropbox.valable && dropbox.valableSorties.length === 1 && /Bearer VALABLE/.test(dropbox.valableSorties[0]),
            JSON.stringify(dropbox.valableSorties));
        r.egal('aucune erreur de page (vignettes) ' + erreurs.slice(0, 2).join(' | '), erreurs.length, 0);
        await context.close();
    }

    // =====================================================================
    // 7. « ENREGISTRER » AVANT D'OUVRIR AUTRE CHOSE ENREGISTRE
    // =====================================================================
    {
        const { page, erreurs, context } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
        await page.waitForTimeout(1500);
        const preparer = (mot, nom) => page.evaluate(async ({ mot, nom }) => {
            clearBoardAndPages();
            selectedBoardId = null;
            texts.push({ id: nextId++, x: 40, y: 40, content: mot, color: '#000', fontSize: 30, z: globalZ++ });
            saveState(); draw();
            document.getElementById('project-name-input').value = nom;
            currentBoardName = nom;
        }, { mot, nom });
        const contenuDe = (nom) => page.evaluate(async (nom) => {
            const l = await localforage.getItem('auTableau_tableaux_list') || [];
            const f = l.find(t => t.name === nom);
            if (!f) return null;
            return JSON.stringify(await localforage.getItem('data_' + f.id));
        }, nom);

        // Une autre séance, rangée.
        await preparer('AUTRE-SEANCE', 'Séance rangée');
        const autre = await page.evaluate(async () => { await saveCurrentBoard(true); return selectedBoardId; });
        // Le cours d'aujourd'hui, jamais rangé.
        await preparer('COURS-DU-JOUR', 'Cours du jour');
        await page.evaluate(() => { hasUnsavedChanges = true; });
        await page.evaluate((id) => promptLoadBoard(id), autre);
        await page.waitForTimeout(300);
        r.verifie('ouvrir une autre séance demande d\'abord d\'enregistrer', await confirmOuvert(page));
        await page.click('#confirm-yes-btn');
        await page.waitForTimeout(1500);
        r.verifie('« Enregistrer » : le cours du jour est rangé dans « Mes tableaux »',
            /COURS-DU-JOUR/.test(await contenuDe('Cours du jour') || ''), await contenuDe('Cours du jour'));
        r.verifie('… puis l\'autre séance s\'ouvre',
            await page.evaluate(() => texts.some(t => t.content === 'AUTRE-SEANCE') && !texts.some(t => t.content === 'COURS-DU-JOUR')));

        // De même pour une interface.
        await preparer('AVANT-INTERFACE', 'Avant l\'interface');
        await page.evaluate(() => {
            hasUnsavedChanges = true;
            window.__interface = null;
            loadInterface = (id) => { window.__interface = id; };
            promptLoadInterface('int_essai');
        });
        await page.waitForTimeout(300);
        await page.click('#confirm-yes-btn');
        await page.waitForTimeout(1500);
        r.verifie('« Enregistrer » avant une interface range aussi la séance',
            /AVANT-INTERFACE/.test(await contenuDe('Avant l\'interface') || ''), await contenuDe('Avant l\'interface'));
        r.egal('… puis l\'interface s\'ouvre', await page.evaluate(() => window.__interface), 'int_essai');
        r.egal('aucune erreur de page (enregistrer) ' + erreurs.slice(0, 2).join(' | '), erreurs.length, 0);
        await context.close();
    }

    // =====================================================================
    // 8. RESTAURER UN ESPACE GARDE LA SÉANCE EN COURS, ET FAIT LE MÉNAGE
    // =====================================================================
    {
        const { page, erreurs, context } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
        await page.waitForTimeout(1500);
        const espace = await page.evaluate(async () => {
            clearBoardAndPages();
            texts.push({ id: nextId++, x: 40, y: 40, content: 'SEANCE-IMPORTEE', color: '#000', fontSize: 30, z: globalZ++ });
            saveState();
            const importee = stateForStorage();
            clearBoardAndPages();
            texts.push({ id: nextId++, x: 40, y: 40, content: 'AUTO-IMPORTE', color: '#000', fontSize: 30, z: globalZ++ });
            saveState();
            const auto = stateForStorage();
            // Ce qui est sur le disque avant la restauration : la séance en
            // cours, et un contenu qu'aucune fiche ne désigne plus.
            clearBoardAndPages();
            texts.push({ id: nextId++, x: 40, y: 40, content: 'SEANCE-EN-COURS', color: '#000', fontSize: 30, z: globalZ++ });
            saveState();
            clearTimeout(autoSaveTimer); autoSaveTimer = null;
            await localforage.setItem('AuTableau_AutoSave', stateForStorage());
            await localforage.setItem('data_tb_orphelin', importee);
            processWorkspaceData({
                version: '1.0',
                tableaux: [{ id: 'tb_importe', name: 'Séance importée', timestamp: 1 }],
                boardsData: { tb_importe: importee },
                autoSave: auto
            });
            return true;
        });
        await page.waitForTimeout(400);
        r.verifie('restaurer un espace demande confirmation', espace && await confirmOuvert(page));
        await page.click('#confirm-yes-btn');
        await page.waitForEvent('load', { timeout: 15000 }).catch(() => {});
        await attendreLApp(page);
        await page.waitForTimeout(2000);
        const apres = await page.evaluate(async () => {
            const l = await localforage.getItem('auTableau_tableaux_list') || [];
            const session = l.find(t => /^Session du /.test(t.name));
            return {
                noms: l.map(t => t.name),
                session: session ? JSON.stringify(await localforage.getItem('data_' + session.id)) : '',
                importee: JSON.stringify(await localforage.getItem('data_tb_importe')),
                orphelin: await localforage.getItem('data_tb_orphelin'),
                auto: JSON.stringify(await localforage.getItem('AuTableau_AutoSave'))
            };
        });
        r.verifie('la séance en cours est rangée dans « Mes tableaux » avant d\'être remplacée',
            /SEANCE-EN-COURS/.test(apres.session), JSON.stringify(apres.noms));
        r.verifie('… la séance importée est là, et l\'enregistrement automatique est celui du fichier',
            /SEANCE-IMPORTEE/.test(apres.importee) && /AUTO-IMPORTE/.test(apres.auto) && apres.noms.includes('Séance importée'),
            JSON.stringify(apres.noms));
        r.egal('… et le contenu orphelin a quitté le disque', apres.orphelin, null);
        r.egal('aucune erreur de page (espace) ' + erreurs.slice(0, 2).join(' | '), erreurs.length, 0);
        await context.close();
    }

    return r.bilan();
};
