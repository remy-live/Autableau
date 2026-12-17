// Chapitre 190 — LE DÉFI DU PROF, REVU DE BOUT EN BOUT
//
//   « Et surtout c'est buggé : le plein écran interagit avec les autres plein
//     écran, quand on change de catégorie ça reste sur l'ancienne. Revois tout
//     le programme. »
//
// Ce chapitre garde, dans les deux dispositions :
//   1. une nouvelle partie part d'une arène vide : la question, l'élève, les
//      boutons de la partie d'avant ne restent pas à l'écran ;
//   2. un seul plein écran : celui de la barre de titre (« pleine vue »),
//      plus de ⛶ propre au Défi ; Échap rend la pleine vue sans fermer, puis
//      ferme ; le plein écran de l'application n'est jamais touché ;
//   3. en pleine vue, la figure grandit ;
//   4. fenêtre fermée = partie en pause, et elle reprend ;
//   5. une roulette interrompue ne perd pas son élu ;
//   6. deux homonymes restent deux élèves ;
//   7. le mode changé en pleine question vaut pour le tour suivant ;
//   8. les Questions Flash et le quiz du tirage ne sortent que de LEUR plein
//      écran.
const { creerRapport, ouvrirApp, APP_URL } = require('./harness.cjs');

async function ouvrir(browser, disposition, eleves) {
    const { context, page, erreurs } = await ouvrirApp(browser, { viewport: { width: 1280, height: 760 } });
    await page.goto(APP_URL + (disposition === 'nouvelle' ? '?disposition=nouvelle' : ''));
    await page.waitForFunction(() => window.PluginManager && Object.keys(PluginManager.plugins).length > 50,
        { timeout: 20000 });
    await page.waitForTimeout(800);
    await page.evaluate(() => document.querySelectorAll('#premier-ecran, #demo-invite, .modal-backdrop')
        .forEach(e => e.remove()));
    await page.evaluate(async (noms) => {
        await ClassesStore.saveAll([{ id: 'cls_t', name: '5e B', students: noms.map((n, i) => ({ id: 'stu_' + i, name: n })), updatedAt: Date.now() }]);
    }, eleves || ['Alice', 'Bruno', 'Chloé', 'David']);
    await page.evaluate(() => {
        const b = [...document.querySelectorAll('#plugins-grid .btn')].find(x => x.title === 'Le Défi du Prof');
        if (b) b.click(); else PluginManager.plugins.quizBattleTool.openWidget();
    });
    await page.waitForFunction(() => document.querySelectorAll('#qz-class option').length > 1, { timeout: 5000 });
    await page.evaluate(() => { const s = document.getElementById('qz-class'); s.value = '0'; s.dispatchEvent(new Event('change')); });
    await page.evaluate('window.P = () => PluginManager.plugins.quizBattleTool');
    await page.waitForTimeout(250);
    return { context, page, erreurs };
}

// La toile est-elle vide ?
const TOILE_VIDE = () => {
    const c = document.getElementById('qz-canvas');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    for (let i = 3; i < d.length; i += 4) if (d[i]) return false;
    return true;
};

// Le nom de l'élève et VRAI / FAUX sont-ils entiers dans la carte, sans
// qu'elle ait à défiler ?
const TIENT = () => {
    const card = document.querySelector('#qz-wrap .qz-card'), c = card.getBoundingClientRect();
    const dans = (sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return r.height > 0 && r.top >= c.top - 1 && r.bottom <= c.bottom + 1; };
    return { nom: dans('#qz-student'), vrai: dans('#qz-true'), faux: dans('#qz-false'), defile: card.scrollHeight > card.clientHeight + 1 };
};

module.exports = async function (browser) {
    const r = creerRapport('Le Défi du prof, revu');

    for (const disposition of ['nouvelle', 'ancienne']) {
        const d = ` (${disposition})`;
        const { context, page, erreurs } = await ouvrir(browser, disposition);
        // Sans roulette, le tirage est immédiat : le chapitre 189 garde la roulette.
        await page.emulateMedia({ reducedMotion: 'reduce' });

        // ---------------- 2. UN SEUL PLEIN ÉCRAN ----------------
        let f = await page.evaluate(() => {
            const w = document.getElementById('qz-wrap');
            return { titree: w.classList.contains('fen-titree'), pleine: !!w.querySelector('.fen-tete .fen-plein'), sien: !!document.getElementById('qz-fs') };
        });
        r.verifie('la fenêtre a la barre de titre commune, avec sa pleine vue' + d, f.titree && f.pleine, JSON.stringify(f));
        r.verifie('et plus de second bouton ⛶ propre au Défi' + d, !f.sien);

        // ---------------- 1. LA CATÉGORIE CHANGÉE ----------------
        await page.click('.qz-mod[data-k="angles"]');
        await page.click('#qz-go');
        await page.click('#qz-pick');
        await page.waitForTimeout(100);
        const avant = await page.evaluate((f) => ({ q: document.getElementById('qz-qtext').textContent, vide: eval('(' + f + ')')() }), TOILE_VIDE.toString());
        r.verifie('une question d\'angles est posée, avec sa figure' + d, /angle|Nature|Nom|Position|mot|Calcule|appelle/i.test(avant.q) && !avant.vide, JSON.stringify(avant));
        await page.click('#qz-home');
        await page.click('.qz-mod[data-k="mental"]');
        await page.click('#qz-go');
        await page.waitForTimeout(100);
        let apres = await page.evaluate((f) => ({
            q: document.getElementById('qz-qtext').textContent,
            boutons: !document.getElementById('qz-main-ctrl').classList.contains('qz-hide'),
            decision: document.getElementById('qz-dec').style.display,
            reveler: !document.getElementById('qz-reveal').classList.contains('qz-hide'),
            nom: document.getElementById('qz-student').textContent,
            vide: eval('(' + f + ')')(),
            module: P().questionsDB === P().MODULES.mental
        }), TOILE_VIDE.toString());
        r.verifie('nouvelle catégorie : l\'arène est vide, plus de question d\'angles' + d,
            apres.module && apres.vide && !apres.boutons && apres.decision !== 'flex' && !apres.reveler && /Tirer au sort/.test(apres.q), JSON.stringify(apres));
        await page.click('#qz-pick');
        await page.waitForTimeout(100);
        apres = await page.evaluate(() => document.getElementById('qz-qtext').textContent);
        r.verifie('et le tirage suivant pose une question de calcul mental' + d,
            /Multiplication|Addition|Soustraction|Division|Priorité/.test(apres), apres);

        // ---------------- 3. LA PLEINE VUE ----------------
        let tient = await page.evaluate((f) => eval('(' + f + ')')(), TIENT.toString());
        r.verifie('en fenêtre, le nom et VRAI / FAUX tiennent dans la carte' + d, tient.nom && tient.vrai && tient.faux && !tient.defile, JSON.stringify(tient));
        const petite = await page.evaluate(() => document.getElementById('qz-canvas').getBoundingClientRect().width);
        await page.evaluate(() => document.querySelector('#qz-wrap .fen-tete .fen-plein').click());
        await page.waitForTimeout(250);
        let pv = await page.evaluate(() => {
            const w = document.getElementById('qz-wrap'), b = w.getBoundingClientRect();
            return { pleine: w.classList.contains('fen-pleine'), bord: [b.left, b.top, b.width, b.height].map(Math.round),
                toile: Math.round(document.getElementById('qz-canvas').getBoundingClientRect().width), fs: !!document.fullscreenElement };
        });
        r.verifie('la pleine vue couvre l\'écran' + d, pv.pleine && pv.bord[0] === 0 && pv.bord[1] === 0 && pv.bord[2] === 1280 && pv.bord[3] === 760, JSON.stringify(pv));
        tient = await page.evaluate((f) => eval('(' + f + ')')(), TIENT.toString());
        r.verifie('en pleine vue aussi, rien n\'est rogné' + d, tient.nom && tient.vrai && tient.faux && !tient.defile, JSON.stringify(tient));
        // Sur l'écran d'un vidéoprojecteur, la figure a la place de grandir.
        await page.setViewportSize({ width: 1920, height: 1080 });
        await page.waitForTimeout(300);
        const grande = await page.evaluate(() => Math.round(document.getElementById('qz-canvas').getBoundingClientRect().width));
        tient = await page.evaluate((f) => eval('(' + f + ')')(), TIENT.toString());
        r.verifie('projetée en 1920 × 1080, la figure grandit pour être lue de loin' + d, grande > petite * 1.5 && tient.vrai && !tient.defile, `${petite} → ${grande} ${JSON.stringify(tient)}`);
        await page.setViewportSize({ width: 1280, height: 760 });
        await page.waitForTimeout(300);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(200);
        pv = await page.evaluate(() => {
            const w = document.getElementById('qz-wrap');
            return { pleine: w.classList.contains('fen-pleine'), ouverte: getComputedStyle(w).display !== 'none' };
        });
        r.verifie('Échap rend la pleine vue, sans fermer le Défi' + d, !pv.pleine && pv.ouverte, JSON.stringify(pv));
        // Un écran trop bas : la carte défile, mais garde le nom en haut.
        await page.setViewportSize({ width: 1280, height: 480 });
        await page.waitForTimeout(300);
        tient = await page.evaluate((f) => eval('(' + f + ')')(), TIENT.toString());
        r.verifie('sur un écran trop bas, la carte défile sans rogner le nom' + d, tient.nom && tient.defile, JSON.stringify(tient));
        await page.setViewportSize({ width: 1280, height: 760 });
        await page.waitForTimeout(300);

        // Le plein écran de l'application ne bouge pas, quoi qu'on fasse au Défi.
        await page.evaluate(() => basculerPleinEcran());
        await page.waitForFunction(() => document.fullscreenElement === document.documentElement, { timeout: 3000 });
        await page.evaluate(() => document.querySelector('#qz-wrap .fen-tete .fen-plein').click());
        await page.waitForTimeout(250);
        const dedans = await page.evaluate(() => document.fullscreenElement === document.documentElement);
        // En pleine vue, la barre se retire d'elle-même : on presse son bouton
        // comme le doigt qui l'a rappelée.
        await page.evaluate(() => document.querySelector('#qz-wrap .fen-tete .fen-plein').click());
        await page.waitForTimeout(250);
        const encore = await page.evaluate(() => document.fullscreenElement === document.documentElement);
        r.verifie('pleine vue et retour, l\'application reste en plein écran' + d, dedans && encore, JSON.stringify({ dedans, encore }));

        // ---------------- 8. LES AUTRES PLEINS ÉCRANS ----------------
        const flash = await page.evaluate(() => {
            const p = PluginManager.plugins.flashMathTool;
            if (!p || typeof p.fsClose !== 'function') return 'absent';
            p.fsElement = document.createElement('div');
            document.body.appendChild(p.fsElement);
            p.fsClose();
            return 'fermé';
        });
        await page.waitForTimeout(300);
        r.verifie('fermer les Questions Flash ne sort pas du plein écran de l\'application' + d,
            flash === 'fermé' && await page.evaluate(() => document.fullscreenElement === document.documentElement), flash);
        const tirage = await page.evaluate(async () => {
            const p = PluginManager.plugins.randomDrawTool;
            p.openWidget();
            p.overlayEl.style.display = 'flex';
            p.entrerDansLeJeu();
            await new Promise(res => setTimeout(res, 300));
            const pendant = document.fullscreenElement === document.documentElement;
            p.closeOverlay();
            await new Promise(res => setTimeout(res, 300));
            const ensuite = document.fullscreenElement === document.documentElement;
            p.closeWidget();
            return { pendant, ensuite };
        });
        r.verifie('le quiz du tirage ne s\'emboîte pas dans le plein écran de l\'application' + d, tirage.pendant && tirage.ensuite, JSON.stringify(tirage));
        await page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
        await page.waitForTimeout(300);

        // ---------------- 4. LA PAUSE ----------------
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await page.evaluate(() => { P().mode = 'classique'; P().cfg.cTemps = 20; P().startTurn(P().aliveList[0]); });
        await page.waitForTimeout(1200);
        await page.evaluate(() => document.getElementById('qz-x').click());
        const t0 = await page.evaluate(() => P().timeLeft);
        await page.waitForTimeout(2200);
        const pause = await page.evaluate(() => ({ t: P().timeLeft, chrono: !!P().timerId, cache: getComputedStyle(document.getElementById('qz-wrap')).display === 'none' }));
        r.verifie('fenêtre fermée : le chrono s\'arrête' + d, pause.cache && !pause.chrono && pause.t === t0, JSON.stringify({ t0, pause }));
        await page.evaluate(() => PluginManager.plugins.quizBattleTool.openWidget());
        await page.waitForTimeout(1300);
        const reprise = await page.evaluate(() => ({ t: P().timeLeft, chrono: !!P().timerId, boutons: !document.getElementById('qz-main-ctrl').classList.contains('qz-hide') }));
        r.verifie('rouverte : la question reprend, le temps file de nouveau' + d, reprise.chrono && reprise.boutons && reprise.t < t0, JSON.stringify({ t0, reprise }));
        // Échap ferme aussi par « close » : la pause vaut pour lui.
        await page.keyboard.press('Escape');
        await page.waitForTimeout(150);
        const echap = await page.evaluate(() => ({ chrono: !!P().timerId, cache: getComputedStyle(document.getElementById('qz-wrap')).display === 'none' }));
        r.verifie('Échap ferme le Défi et met la partie en pause' + d, echap.cache && !echap.chrono, JSON.stringify(echap));
        await page.evaluate(() => PluginManager.plugins.quizBattleTool.openWidget());
        await page.waitForTimeout(150);

        // ---------------- 7. LE MODE DU TOUR ----------------
        // Un sprint en cours (3 justes à faire), puis « classique » choisi :
        // la bonne réponse compte pour le sprint, qui continue — les règles
        // du classique l'auraient arrêté net.
        const choisir = (m) => page.evaluate((m) => {
            const radio = document.querySelector(`input[name="qz-mode"][value="${m}"]`);
            radio.checked = true; radio.dispatchEvent(new Event('change'));
        }, m);
        await choisir('sprint');
        await page.evaluate(() => { P().cfg.sCible = 3; P().cfg.sTemps = 60; P().startTurn(P().aliveList[0]); });
        await choisir('classique');
        await page.click('#qz-true');
        await page.waitForTimeout(80);
        const tour = await page.evaluate(() => ({ enCours: !document.getElementById('qz-main-ctrl').classList.contains('qz-hide'),
            ind: document.getElementById('qz-ind').textContent }));
        r.verifie('le mode changé en pleine question attend le tour suivant' + d, tour.enCours && /1 \/ 3/.test(tour.ind), JSON.stringify(tour));
        await page.evaluate(() => P().resetArena());

        // ---------------- 5. LA ROULETTE INTERROMPUE ----------------
        await page.evaluate(() => { P().bagStudents = []; });
        await page.click('#qz-pick');
        await page.waitForTimeout(150);
        const rl = await page.evaluate(() => {
            const elu = P().eluEnRoute, tourne = !!P().rouletteId;
            const autre = P().aliveList.find(n => n !== elu);
            document.querySelector(`#qz-alive .qz-stu[data-nom="${autre}"]`).click();
            return { elu, tourne, autre, current: P().current, arretee: !P().rouletteId, rendu: P().bagStudents.includes(elu) };
        });
        await page.waitForTimeout(1600);
        const apresRl = await page.evaluate(() => P().current);
        r.verifie('élève désigné pendant la roulette : c\'est lui qui joue' + d,
            rl.tourne && rl.arretee && rl.current === rl.autre && apresRl === rl.autre, JSON.stringify({ rl, apresRl }));
        r.verifie('et l\'élu de la roulette reste dans le sac, il passera' + d, rl.rendu, JSON.stringify(rl));

        r.egal('aucune erreur' + d, erreurs.slice(0, 3), []);
        await context.close();
    }

    // ---------------- 6. LES HOMONYMES ----------------
    {
        const { context, page, erreurs } = await ouvrir(browser, 'nouvelle', ['Léa', 'Tom', 'Léa']);
        await page.click('#qz-go');
        await page.waitForTimeout(100);
        const h = await page.evaluate(() => {
            const avant = P().aliveList.slice().sort();
            P().manual('Léa (2)', false);
            return { avant, apres: P().aliveList.slice().sort(), liste: [...document.querySelectorAll('#qz-alive .qz-stu')].map(li => li.dataset.nom).sort(),
                deux: P().eleves['Léa'] !== P().eleves['Léa (2)'] };
        });
        r.egal('deux « Léa » font deux joueuses', h.avant, ['Léa', 'Léa (2)', 'Tom']);
        r.verifie('asseoir l\'une laisse l\'autre debout', JSON.stringify(h.apres) === JSON.stringify(['Léa', 'Tom']) && JSON.stringify(h.liste) === JSON.stringify(['Léa', 'Tom']) && h.deux, JSON.stringify(h));
        r.egal('aucune erreur (homonymes)', erreurs.slice(0, 3), []);
        await context.close();
    }

    return r.bilan();
};
