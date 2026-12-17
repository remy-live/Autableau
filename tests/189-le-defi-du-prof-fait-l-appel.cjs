// Chapitre 189 — LE DÉFI DU PROF FAIT L'APPEL, ET IL A DU RYTHME
//
//   « Dans le Défi du prof, quand on appelle nos classes, on ne peut pas
//     supprimer des élèves en amont. Améliore-le et rends-le plus vif. »
//
// Ce chapitre garde :
//   1. l'appel avant la partie : un bouton par élève, touché = absent ; c'est
//      l'appel commun (« Appel »), enregistré dans « Mes classes » ;
//   2. qu'un absent n'entre pas dans la partie et n'est jamais tiré ;
//   3. « Tous présents » remet tout le monde ;
//   4. la roulette : les noms défilent, le bouton attend, puis la question ;
//      et sans animation (mouvement réduit), le tirage est immédiat ;
//   5. l'anneau du temps qui file, rouge sur les trois dernières secondes ;
//   6. le clavier (V vrai, F faux, Espace tire), l'éclat du juste, la série 🔥 ;
//   7. la chute de l'éliminé, le bouton des sons qui se retient.
const { creerRapport, ouvrirApp, APP_URL } = require('./harness.cjs');

const NOMS = ['Alice Martin', 'Bruno Petit', 'Chloé Durand', 'David Moreau', 'Emma Laurent', 'Farid Benali'];

async function ouvrir(browser, options) {
    const { context, page, erreurs } = await ouvrirApp(browser, Object.assign({ viewport: { width: 1280, height: 760 } }, options || {}));
    await page.goto(APP_URL + '?disposition=nouvelle');
    await page.waitForFunction(() => window.PluginManager && Object.keys(PluginManager.plugins).length > 50,
        { timeout: 20000 });
    await page.waitForTimeout(800);
    await page.evaluate(() => document.querySelectorAll('#premier-ecran, #demo-invite, .modal-backdrop')
        .forEach(e => e.remove()));
    await page.evaluate(async (noms) => {
        await ClassesStore.saveAll([{ id: 'cls_t', name: '5e B', students: noms.map((n, i) => ({ id: 'stu_' + i, name: n })), updatedAt: Date.now() }]);
    }, NOMS);
    // Par son bouton, comme l'enseignant.
    await page.evaluate(() => {
        const b = [...document.querySelectorAll('#plugins-grid .btn')].find(x => x.title === 'Le Défi du Prof');
        if (b) b.click(); else PluginManager.plugins.quizBattleTool.openWidget();
    });
    await page.waitForSelector('#qz-class', { state: 'visible', timeout: 5000 });
    await page.waitForFunction(() => document.querySelectorAll('#qz-class option').length > 1, { timeout: 5000 });
    await page.selectOption('#qz-class', '0');
    await page.waitForTimeout(200);
    return { context, page, erreurs };
}

const P = () => PluginManager.plugins.quizBattleTool;

module.exports = async function (browser) {
    const r = creerRapport('Le Défi du prof fait l\'appel');

    {
        const { context, page, erreurs } = await ouvrir(browser);
        await page.evaluate('window.P = ' + P.toString());

        // ---------------- 1. L'APPEL ----------------
        let n = await page.evaluate(() => document.querySelectorAll('#qz-appel .qz-eleve').length);
        r.egal('l\'appel montre un bouton par élève de la classe', n, NOMS.length);
        await page.click('#qz-appel .qz-eleve[data-id="stu_1"]');
        await page.click('#qz-appel .qz-eleve[data-id="stu_4"]');
        await page.waitForTimeout(200);
        let a = await page.evaluate(() => ({
            absents: [...document.querySelectorAll('#qz-appel .qz-eleve.absent')].map(b => b.textContent.trim()),
            resume: document.querySelector('#qz-appel .qz-appel-tete small').textContent,
            commun: Appel.absents(P().classes[0]).map(e => e.name)
        }));
        r.egal('toucher deux élèves les marque absents', a.absents, ['Bruno Petit', 'Emma Laurent']);
        r.verifie('le résumé le dit : « 4 présents, 2 absents »', /4 présents, 2 absents/.test(a.resume), a.resume);
        r.egal('c\'est l\'appel commun de l\'application', a.commun, ['Bruno Petit', 'Emma Laurent']);
        // L'écriture sur le disque prend un instant : on relit le disque
        // lui-même, sans passer par la mémoire de l'application.
        let enregistre = [];
        for (let i = 0; i < 20 && enregistre.length < 2; i++) {
            await page.waitForTimeout(100);
            enregistre = await page.evaluate(async () => {
                const cls = await localforage.getItem(CLASSES_STORAGE_KEY);
                return ((cls && cls[0] && cls[0].students) || []).filter(s => s.absent).map(s => s.name);
            });
        }
        r.egal('l\'appel est enregistré dans « Mes classes »', enregistre, ['Bruno Petit', 'Emma Laurent']);

        // ---------------- 2. LES ABSENTS RESTENT ASSIS ----------------
        await page.click('#qz-go');
        await page.waitForTimeout(200);
        let j = await page.evaluate(() => ({ vivants: P().aliveList.slice(), liste: [...document.querySelectorAll('#qz-alive .qz-stu')].map(li => li.dataset.nom) }));
        r.egal('la partie part avec les seuls présents', j.vivants.slice().sort(), ['Alice Martin', 'Chloé Durand', 'David Moreau', 'Farid Benali']);
        r.verifie('les absents ne sont pas dans la colonne « Debout »', !j.liste.includes('Bruno Petit') && !j.liste.includes('Emma Laurent'), j.liste.join(', '));

        // ---------------- 4. LA ROULETTE ----------------
        await page.click('#qz-pick');
        await page.waitForTimeout(250);
        let rl = await page.evaluate(() => ({
            tourne: !!P().rouletteId,
            bouton: document.getElementById('qz-pick').disabled,
            allume: [...document.querySelectorAll('#qz-alive .qz-stu.qz-vise')].map(li => li.dataset.nom),
            question: !document.getElementById('qz-main-ctrl').classList.contains('qz-hide'),
            nom: document.getElementById('qz-student').textContent,
            pastille: (document.querySelector('#qz-visage svg text') || {}).textContent
        }));
        r.verifie('la roulette tourne, le bouton attend', rl.tourne && rl.bouton, JSON.stringify(rl));
        r.verifie('un nom s\'allume dans la liste pendant qu\'elle tourne', rl.allume.length === 1, JSON.stringify(rl.allume));
        r.verifie('pas encore de question pendant la roulette', !rl.question);
        // « Nom prénom qui s'affiche quand il est interrogé » : pendant que la
        // roulette tourne, personne ne l'est encore — les pastilles défilent.
        r.verifie('pendant la roulette, des pastilles défilent, aucun nom entier', rl.nom === '…' && /^[A-Z]{2}$/.test(rl.pastille || ''), JSON.stringify({ nom: rl.nom, pastille: rl.pastille }));
        await page.waitForFunction(() => !P().rouletteId, { timeout: 5000 });
        await page.waitForTimeout(100);
        rl = await page.evaluate(() => ({
            elu: P().current, affiche: document.getElementById('qz-student').textContent,
            visage: !!document.querySelector('#qz-visage svg'),
            question: !document.getElementById('qz-main-ctrl').classList.contains('qz-hide'),
            bouton: document.getElementById('qz-pick').disabled
        }));
        r.verifie('elle s\'arrête sur un présent, et c\'est lui qu\'on affiche',
            ['Alice Martin', 'Chloé Durand', 'David Moreau', 'Farid Benali'].includes(rl.elu) && rl.affiche === rl.elu, JSON.stringify(rl));
        r.verifie('avec sa pastille (ses initiales, sa couleur de « Mes classes »)', rl.visage);
        r.verifie('puis la question arrive, et le bouton se rend', rl.question && !rl.bouton);

        // ---------------- 5. L'ANNEAU DU TEMPS ----------------
        // Ce qui reste de l'anneau : 100 moins son décalage de trait.
        const reste = () => 100 - parseFloat(getComputedStyle(document.querySelector('#qz-jauge .temps')).strokeDashoffset);
        const l0 = await page.evaluate('(' + reste + ')()');
        await page.waitForTimeout(2200);
        const l1 = await page.evaluate('(' + reste + ')()');
        r.verifie('l\'anneau du temps se vide', l1 < l0 - 5, `${l0} → ${l1}`);
        await page.evaluate(() => { P().timeLeft = 3; });
        await page.waitForTimeout(1100);
        const urgent = await page.evaluate(() => document.getElementById('qz-jauge').classList.contains('urgent')
            && document.getElementById('qz-timer').classList.contains('urgent'));
        r.verifie('sur les trois dernières secondes, l\'anneau rougit et le chrono bat', urgent);

        // ---------------- 6. LE CLAVIER, L'ÉCLAT ----------------
        const elu = rl.elu;
        await page.evaluate(() => { P().timeLeft = 30; });
        await page.keyboard.press('v');
        await page.waitForTimeout(80);
        let k = await page.evaluate((elu) => ({
            score: P().scores[elu],
            juste: document.querySelector('#qz-wrap .qz-card').classList.contains('qz-juste'),
            plus: !!document.querySelector('#qz-wrap .qz-plus'),
            confettis: document.querySelectorAll('#qz-wrap .qz-confetti').length
        }), elu);
        r.egal('V : la réponse est juste, un point de plus', k.score, 1);
        r.verifie('et la carte s\'allume en vert, avec son « +1 » et ses confettis', k.juste && k.plus && k.confettis > 0, JSON.stringify(k));

        // Espace tire le suivant ; F dit faux.
        await page.keyboard.press('Space');
        await page.waitForFunction(() => !P().rouletteId && !document.getElementById('qz-main-ctrl').classList.contains('qz-hide'), { timeout: 5000 });
        const second = await page.evaluate(() => P().current);
        r.verifie('Espace : un nouveau tirage', !!second);
        await page.keyboard.press('f');
        await page.waitForTimeout(80);
        k = await page.evaluate(() => ({
            rate: document.querySelector('#qz-wrap .qz-card').classList.contains('qz-rate'),
            decision: document.getElementById('qz-dec').style.display
        }));
        r.verifie('F : la carte tremble en rouge, et l\'on décide (éliminer ou pardonner)', k.rate && k.decision === 'flex', JSON.stringify(k));

        // ---------------- 7. LA CHUTE ----------------
        await page.click('#qz-elim');
        await page.waitForTimeout(100);
        const chute = await page.evaluate((nom) => {
            const li = [...document.querySelectorAll('#qz-dead .qz-stu')].find(x => x.dataset.nom === nom);
            return { dedans: !!li, tombe: !!li && li.classList.contains('qz-tombe') };
        }, second);
        r.verifie('l\'éliminé tombe dans la colonne des assis, avec sa chute', chute.dedans && chute.tombe, JSON.stringify(chute));

        // ---------------- 6 bis. LA SÉRIE ----------------
        // La série suit l'élève d'un tour à l'autre : on part de la sienne.
        const avant = await page.evaluate(() => {
            const p = P(); p.mode = 'sprint'; p.cfg.sCible = 5;
            p.startTurn(p.aliveList[0]);
            return (p.series && p.series[p.current]) || 0;
        });
        await page.waitForTimeout(100);
        await page.keyboard.press('v'); await page.waitForTimeout(60);
        await page.keyboard.press('v'); await page.waitForTimeout(60);
        const serie = await page.evaluate(() => document.getElementById('qz-serie').textContent);
        r.egal('deux justes de plus d\'affilée : la série s\'affiche et monte', serie, '🔥 ' + (avant + 2));

        // ---------------- LES SONS ----------------
        await page.click('#qz-son');
        const son = await page.evaluate(() => ({ cle: localStorage.getItem('qz-son'), icone: document.getElementById('qz-son').textContent }));
        r.egal('🔊 coupe les sons, et le réglage se retient', son, { cle: '0', icone: '🔇' });

        // ---------------- 3. TOUS PRÉSENTS ----------------
        await page.click('#qz-home');
        await page.waitForTimeout(150);
        await page.click('#qz-appel .qz-tous');
        await page.waitForTimeout(150);
        const tous = await page.evaluate(() => document.querySelectorAll('#qz-appel .qz-eleve.absent').length);
        r.egal('« Tous présents » remet tout le monde', tous, 0);

        r.egal('aucune erreur', erreurs.slice(0, 3), []);
        await context.close();
    }

    // ---------------- 4 bis. MOUVEMENT RÉDUIT ----------------
    {
        const { context, page, erreurs } = await ouvrir(browser);
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.evaluate('window.P = ' + P.toString());
        await page.click('#qz-go');
        await page.click('#qz-pick');
        await page.waitForTimeout(50);
        const direct = await page.evaluate(() => !P().rouletteId && !document.getElementById('qz-main-ctrl').classList.contains('qz-hide'));
        r.verifie('mouvement réduit : pas de roulette, la question arrive aussitôt', direct);
        r.egal('aucune erreur (mouvement réduit)', erreurs.slice(0, 3), []);
        await context.close();
    }

    return r.bilan();
};
