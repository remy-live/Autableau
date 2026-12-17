// Chapitre 191 — L'ARÈNE PROJETÉE DU DÉFI DU PROF
//
//   « Oui, fais l'arène projetée avec les initiales (initiales, nom prénom qui
//     s'affiche quand il est interrogé). »
//   « Ils n'ont pas forcément d'avatar. »
//
// Ce chapitre garde :
//   1. la bande des élèves debout : une PASTILLE À INITIALES par élève, à sa
//      couleur de « Mes classes », même quand les monstres sont allumés ; le
//      nom entier n'est écrit dans aucune tuile (il est dans l'infobulle) ;
//   2. le nom entier s'affiche, en grand, pour l'élève interrogé, et pour lui
//      seul ; sa tuile s'allume ;
//   3. le chrono fait le tour de la pastille, et l'anneau repart plein ;
//   4. le tirage prend la place de VRAI / FAUX : visible entre deux tours,
//      absent pendant le tour ;
//   5. les jokers : un de chaque par élève et par partie, barrés une fois
//      joués, rendus à la partie suivante ; passer, un ami (+10 s), l'indice
//      (qui ne donne pas la réponse) ;
//   6. les assis à gauche : touchés, ils se relèvent ; le ✕ d'une tuile assied ;
//   7. les noms sont du texte, pas du code ; le nom est blanc sur le fond nuit
//      (le rattrapage des contrastes ne le ternit pas) ;
//   8. tout tient, en fenêtre et en pleine vue, et la figure a de la place ;
//   9. sans liste : ni bande, ni assis, ni jokers, le chrono au centre ;
//  10. le gagnant est appelé par son nom entier.
const { creerRapport, ouvrirApp, APP_URL } = require('./harness.cjs');

const NOMS = ['Alice Martin', 'Bruno Petit', 'Chloé Durand', 'David Moreau', 'Emma Laurent', 'Farid Benali',
    'Gaëlle Roux', 'Hugo Bernard', 'Inès Lefèvre', 'Jules Garnier', 'Kenza Haddad', 'Lucas Fontaine',
    'Manon Girard', 'Nathan Mercier', 'Océane Blanc', 'Paul Chevalier', 'Quentin Robin', 'Rose Gauthier',
    'Sami Ouali', 'Théo Perrin', 'Ulysse Marchand', 'Victoire Lemaire', 'Yanis Brun', 'Zoé Faure'];

async function ouvrir(browser, disposition, eleves, taille) {
    const { context, page, erreurs } = await ouvrirApp(browser, { viewport: taille || { width: 1280, height: 760 } });
    await page.goto(APP_URL + (disposition === 'nouvelle' ? '?disposition=nouvelle' : ''));
    await page.waitForFunction(() => window.PluginManager && Object.keys(PluginManager.plugins).length > 50,
        { timeout: 20000 });
    await page.waitForTimeout(800);
    await page.evaluate(() => document.querySelectorAll('#premier-ecran, #demo-invite, .modal-backdrop')
        .forEach(e => e.remove()));
    await page.evaluate(async (noms) => {
        await ClassesStore.saveAll([{ id: 'cls_t', name: '5e B', students: noms.map((n, i) => ({ id: 'stu_' + i, name: n })), updatedAt: Date.now() }]);
    }, eleves || NOMS);
    await page.evaluate(() => {
        const b = [...document.querySelectorAll('#plugins-grid .btn')].find(x => x.title === 'Le Défi du Prof');
        if (b) b.click(); else PluginManager.plugins.quizBattleTool.openWidget();
    });
    await page.waitForFunction(() => document.querySelectorAll('#qz-class option').length > 1, { timeout: 5000 });
    await page.evaluate(() => { const s = document.getElementById('qz-class'); s.value = '0'; s.dispatchEvent(new Event('change')); });
    await page.evaluate('window.P = () => PluginManager.plugins.quizBattleTool');
    // Le tirage est immédiat : la roulette a son chapitre (189).
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForTimeout(250);
    return { context, page, erreurs };
}

// Le nom, VRAI / FAUX et la figure tiennent-ils dans la scène, sans défiler ?
const TIENT = () => {
    const card = document.querySelector('#qz-wrap .qz-card'), c = card.getBoundingClientRect();
    const dans = (sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return r.height > 0 && r.top >= c.top - 1 && r.bottom <= c.bottom + 1; };
    return { nom: dans('#qz-student'), vrai: dans('#qz-true'), faux: dans('#qz-false'), defile: card.scrollHeight > card.clientHeight + 1,
        figure: Math.round(document.getElementById('qz-canvas').getBoundingClientRect().height) };
};

// Ce que dit une tuile : son texte visible, ses initiales, son infobulle.
const TUILES = (sel) => [...document.querySelectorAll(sel + ' .qz-stu')].map(li => ({
    nom: li.dataset.nom, texte: li.textContent.replace(/[✕\d\s]/g, ''), title: li.title,
    initiales: (li.querySelector('svg text') || {}).textContent || '', fond: (li.querySelector('svg rect') || { getAttribute: () => '' }).getAttribute('fill')
}));

module.exports = async function (browser) {
    const r = creerRapport('L\'arène projetée du Défi du prof');

    {
        const { context, page, erreurs } = await ouvrir(browser, 'nouvelle');
        const monstres = await page.evaluate(() => AvatarsEleves.lireReglage());
        await page.click('#qz-go');
        await page.waitForTimeout(150);

        // ---------------- 1. LA BANDE DES INITIALES ----------------
        let t = await page.evaluate('(' + TUILES + ')("#qz-alive")');
        r.egal('une tuile par élève debout', t.length, NOMS.length);
        const alice = t.find(x => x.nom === 'Alice Martin');
        r.egal('chaque tuile porte les initiales de l\'élève', [alice.initiales, t.find(x => x.nom === 'Zoé Faure').initiales], ['AM', 'ZF']);
        r.verifie('et pas son nom écrit en entier — il est dans l\'infobulle',
            t.every(x => x.texte === x.initiales && x.title.startsWith(x.nom)), JSON.stringify(t.filter(x => x.texte !== x.initiales || !x.title.startsWith(x.nom)).slice(0, 2)));
        const teinte = await page.evaluate(() => AvatarsEleves.traits(P().eleves['Alice Martin']).teinte);
        r.egal('à la couleur de l\'élève dans « Mes classes »', alice.fond, teinte);
        r.verifie('des initiales même quand les monstres sont allumés (pas d\'avatar dans l\'arène)', monstres && t.every(x => x.initiales.length === 2), String(monstres));
        let a = await page.evaluate(() => ({
            nom: document.getElementById('qz-student').textContent,
            libre: document.getElementById('qz-wrap').classList.contains('qz-libre'),
            sombre: getComputedStyle(document.querySelector('#qz-wrap .qz-body')).backgroundColor
        }));
        r.verifie('avant le tirage, aucun nom entier au milieu', !NOMS.includes(a.nom), a.nom);
        r.verifie('l\'arène a un fond sombre, fait pour le projecteur', /rgb\((\d+), (\d+), (\d+)\)/.test(a.sombre)
            && a.sombre.match(/\d+/g).slice(0, 3).every(v => +v < 100), a.sombre);

        // ---------------- 4. LE TIRAGE ENTRE DEUX TOURS ----------------
        let b = await page.evaluate(() => ({ dansCtrl: !!document.querySelector('#qz-wrap .qz-ctrl #qz-pick'), vu: document.getElementById('qz-pick').getBoundingClientRect().height > 0 }));
        r.verifie('entre deux tours, le tirage est là, à la place de VRAI / FAUX', b.dansCtrl && b.vu, JSON.stringify(b));
        let j = await page.evaluate(() => [...document.querySelectorAll('#qz-wrap .qz-joker')].map(x => x.disabled));
        r.verifie('et les jokers attendent un élève', j.length === 3 && j.every(Boolean), JSON.stringify(j));

        // ---------------- 2. LE NOM ENTIER DE L'INTERROGÉ ----------------
        await page.click('#qz-alive .qz-stu[data-nom="Chloé Durand"]');
        await page.waitForTimeout(150);
        a = await page.evaluate(() => {
            const v = document.querySelector('#qz-visage svg');
            return {
                nom: document.getElementById('qz-student').textContent,
                initiales: v ? v.querySelector('text').textContent : '',
                droite: v ? getComputedStyle(v).transform : '',
                allumee: [...document.querySelectorAll('#qz-alive .qz-stu.qz-joue')].map(li => li.dataset.nom),
                tirage: document.getElementById('qz-pick').getBoundingClientRect().height,
                couleur: getComputedStyle(document.getElementById('qz-student')).color
            };
        });
        r.egal('touchée, la tuile interroge l\'élève : son nom entier au milieu', a.nom, 'Chloé Durand');
        r.egal('avec sa grande pastille', a.initiales, 'CD');
        r.verifie('posée droite (l\'anneau tourne, pas elle)', a.droite === 'none', a.droite);
        r.egal('sa tuile s\'allume dans la bande', a.allumee, ['Chloé Durand']);
        r.egal('pendant le tour, le tirage s\'efface', a.tirage, 0);
        // Le rattrapage des contrastes passe d'ordinaire après l'ouverture :
        // on le lance nous-mêmes, puis on relit.
        await page.evaluate(() => { if (window.rattraperLesTextesDesFenetres) rattraperLesTextesDesFenetres(); });
        a = await page.evaluate(() => ({ couleur: getComputedStyle(document.getElementById('qz-student')).color, enLigne: document.getElementById('qz-student').style.color }));
        r.verifie('le nom est blanc sur la nuit, le rattrapage ne le ternit pas', a.couleur === 'rgb(255, 255, 255)' && !a.enLigne, JSON.stringify(a));

        // ---------------- 3. L'ANNEAU ----------------
        const reste = () => 100 - parseFloat(document.querySelector('#qz-jauge .temps').style.strokeDashoffset || '0');
        const r0 = await page.evaluate('(' + reste + ')()');
        await page.waitForTimeout(2100);
        const r1 = await page.evaluate('(' + reste + ')()');
        r.verifie('le chrono fait le tour de la pastille, et l\'anneau se vide', r0 > 85 && r1 < r0 - 10, `${r0} → ${r1}`);

        // ---------------- 5. LES JOKERS ----------------
        j = await page.evaluate(() => [...document.querySelectorAll('#qz-wrap .qz-joker')].map(x => !x.disabled));
        r.verifie('pendant la question, les trois jokers se jouent', j.every(Boolean), JSON.stringify(j));
        // L'indice, sur une réponse connue.
        const ind = await page.evaluate(() => {
            const p = P(), rep = document.getElementById('qz-ans');
            rep.textContent = '42';
            document.querySelector('#qz-wrap .qz-joker[data-joker="indice"]').click();
            const i = document.getElementById('qz-indice');
            const b = document.querySelector('#qz-wrap .qz-joker[data-joker="indice"]');
            return { texte: i.textContent, vu: !i.classList.contains('qz-hide'), barre: b.classList.contains('pris'), off: b.disabled,
                mots: p.indiceDe('Adjacents'), frac: p.indiceDe('3/4'), degre: p.indiceDe('35°') };
        });
        const borne = (ind.texte.match(/-?\d+/g) || []).map(Number);
        r.verifie('l\'indice encadre la réponse sans la donner', ind.vu && borne.length === 2 && borne[0] < 42 && 42 < borne[1] && borne[1] - borne[0] === 10, ind.texte);
        r.verifie('un mot : sa première lettre ; une fraction : son dénominateur ; un angle, en degrés',
            /« A »/.test(ind.mots) && /dénominateur est 4/.test(ind.frac) && /°.*°/.test(ind.degre), JSON.stringify(ind));
        r.verifie('joué, le joker est barré et ne se rejoue pas', ind.barre && ind.off, JSON.stringify(ind));
        // Un ami : dix secondes de plus, et l'anneau s'élargit d'autant.
        const ami = await page.evaluate(() => {
            const p = P(); const avant = { t: p.timeLeft, total: p.chronoTotal };
            document.querySelector('#qz-wrap .qz-joker[data-joker="ami"]').click();
            return { avant, apres: { t: p.timeLeft, total: p.chronoTotal }, tourne: !!p.timerId };
        });
        r.verifie('« Un ami » donne dix secondes de plus, et le chrono continue',
            ami.apres.total === ami.avant.total + 10 && ami.apres.t >= ami.avant.t + 8 && ami.tourne, JSON.stringify(ami));
        // Passer : une autre question, le temps repart en entier.
        const passe = await page.evaluate(async () => {
            const p = P(); p.timeLeft = 2;
            document.querySelector('#qz-wrap .qz-joker[data-joker="passer"]').click();
            return { t: p.timeLeft, total: p.chronoTotal, cfg: p.cfg.cTemps, indice: document.getElementById('qz-indice').classList.contains('qz-hide'),
                enTour: !document.getElementById('qz-main-ctrl').classList.contains('qz-hide'),
                tous: [...document.querySelectorAll('#qz-wrap .qz-joker')].map(x => x.classList.contains('pris') && x.disabled) };
        });
        r.verifie('« Passer » : une autre question, et le temps repart en entier',
            passe.enTour && passe.total === passe.cfg && passe.t >= passe.cfg - 1 && passe.indice, JSON.stringify(passe));
        r.verifie('les trois jokers de Chloé sont joués', passe.tous.every(Boolean), JSON.stringify(passe.tous));
        // Le tour suivant de Chloé : toujours barrés. Un autre élève : les siens.
        const suite = await page.evaluate(() => {
            const p = P(), etat = () => [...document.querySelectorAll('#qz-wrap .qz-joker')].map(x => x.classList.contains('pris') ? 'pris' : (x.disabled ? 'off' : 'libre'));
            p.answer(true);
            const entre = etat();
            p.startTurn('Chloé Durand'); const chloe = etat();
            p.startTurn('Hugo Bernard'); const hugo = etat();
            p.mode = 'sprint'; p.startTurn('Hugo Bernard'); const sprint = etat();
            p.mode = 'classique'; p.resetArena();
            return { entre, chloe, hugo, sprint };
        });
        r.egal('entre deux tours, les jokers attendent (ni libres, ni barrés)', suite.entre, ['off', 'off', 'off']);
        r.egal('au tour suivant de Chloé, ils restent barrés', suite.chloe, ['pris', 'pris', 'pris']);
        r.egal('Hugo a les siens', suite.hugo, ['libre', 'libre', 'libre']);
        r.egal('en sprint, « Passer » ne sert pas (une erreur donne déjà une autre question)', suite.sprint, ['off', 'libre', 'libre']);

        // ---------------- 6. ASSEOIR, RELEVER ----------------
        await page.evaluate(() => document.querySelector('#qz-alive .qz-stu[data-nom="Emma Laurent"] .qz-act').click());
        await page.waitForTimeout(100);
        let s = await page.evaluate(() => ({ assis: P().deadList.slice(), tour: P().current, enTour: !document.getElementById('qz-main-ctrl').classList.contains('qz-hide'),
            tuile: [...document.querySelectorAll('#qz-dead .qz-stu')].map(li => li.dataset.nom), n: document.getElementById('qz-n-dead').textContent }));
        r.verifie('le ✕ d\'une tuile assied l\'élève, sans l\'interroger',
            s.assis.includes('Emma Laurent') && s.tuile.includes('Emma Laurent') && s.n === '1' && !s.enTour, JSON.stringify(s));
        const assise = await page.evaluate('(' + TUILES + ')("#qz-dead")');
        r.verifie('assis, il garde ses initiales', assise.length === 1 && assise[0].initiales === 'EL' && assise[0].texte === 'EL', JSON.stringify(assise));
        await page.click('#qz-dead .qz-stu[data-nom="Emma Laurent"]');
        await page.waitForTimeout(100);
        s = await page.evaluate(() => ({ assis: P().deadList.slice(), debout: P().aliveList.includes('Emma Laurent'), sac: P().bagStudents.includes('Emma Laurent') }));
        r.verifie('touché, un élève assis se relève (et sera tiré)', !s.assis.length && s.debout && s.sac, JSON.stringify(s));

        // ---------------- 8. TOUT TIENT ----------------
        await page.evaluate(() => P().startTurn('Victoire Lemaire'));
        await page.waitForTimeout(150);
        let tient = await page.evaluate('(' + TIENT + ')()');
        r.verifie('en fenêtre, avec 24 élèves, le nom, VRAI / FAUX et la figure tiennent', tient.nom && tient.vrai && tient.faux && !tient.defile, JSON.stringify(tient));
        r.verifie('et la figure a de la place (plus de 120 px de haut)', tient.figure > 120, JSON.stringify(tient));
        await page.evaluate(() => document.querySelector('#qz-wrap .fen-tete .fen-plein').click());
        await page.waitForTimeout(300);
        const pleine = await page.evaluate('(' + TIENT + ')()');
        r.verifie('en pleine vue aussi', pleine.nom && pleine.vrai && pleine.faux && !pleine.defile, JSON.stringify(pleine));
        await page.evaluate(() => P().resetArena());
        const cachee = await page.evaluate(() => getComputedStyle(document.getElementById('qz-canvas')).visibility);
        r.egal('entre deux tours, pas de grand rectangle blanc au milieu du noir', cachee, 'hidden');

        // ---------------- 5 bis. UNE NOUVELLE PARTIE REND LES JOKERS ----------------
        await page.click('#qz-home');
        await page.click('#qz-go');
        await page.waitForTimeout(100);
        const neufs = await page.evaluate(() => { P().startTurn('Chloé Durand'); return [...document.querySelectorAll('#qz-wrap .qz-joker')].map(x => !x.disabled && !x.classList.contains('pris')); });
        r.verifie('une nouvelle partie rend ses jokers à chacun', neufs.every(Boolean), JSON.stringify(neufs));

        // ---------------- 10. LE GAGNANT ----------------
        const g = await page.evaluate(() => {
            const p = P(); p.resetArena();
            p.aliveList.filter(n => n !== 'Hugo Bernard').forEach(n => p.manual(n, false));
            return { nom: document.getElementById('qz-student').textContent, serie: document.getElementById('qz-serie').textContent,
                pastille: (document.querySelector('#qz-visage svg text') || {}).textContent };
        });
        r.egal('le gagnant est appelé par son nom entier', g, { nom: 'Hugo Bernard', serie: '🏆 Gagnant !', pastille: 'HB' });

        // ---------------- 9. SANS LISTE ----------------
        const libre = await page.evaluate(() => {
            const p = P(); p.backToSetup();
            const sel = document.getElementById('qz-class'); sel.value = 'free';
            p.startGame(); p.startTurn('');
            const vu = s => { const e = document.querySelector(s); return !!e && e.getBoundingClientRect().height > 0; };
            const an = document.getElementById('qz-jauge').getBoundingClientRect(), ti = document.getElementById('qz-timer').getBoundingClientRect();
            return { classe: document.getElementById('qz-wrap').classList.contains('qz-libre'), bande: vu('#qz-right'), assis: vu('#qz-assis'), jokers: vu('#qz-jokers'),
                centre: Math.abs((an.left + an.width / 2) - (ti.left + ti.width / 2)) < 3 && Math.abs((an.top + an.height / 2) - (ti.top + ti.height / 2)) < 3 };
        });
        r.egal('sans liste : ni bande, ni assis, ni jokers ; le chrono au centre de l\'anneau', libre, { classe: true, bande: false, assis: false, jokers: false, centre: true });

        // ---------------- AIDE ----------------
        const aide = await page.evaluate(() => document.getElementById('qz-help').textContent);
        r.verifie('le guide dit les tuiles et les jokers', /initiales/.test(aide) && /jokers/i.test(aide) && /10 secondes/.test(aide));

        r.egal('aucune erreur', erreurs.slice(0, 3), []);
        await context.close();
    }

    // ---------------- 7. LES NOMS SONT DU TEXTE ----------------
    {
        const { context, page, erreurs } = await ouvrir(browser, 'ancienne', ['<img src=x onerror="window.__piege=1">', '&amp; Co', 'Léa', 'Léa']);
        await page.click('#qz-go');
        await page.waitForTimeout(150);
        await page.evaluate(() => P().startTurn(P().aliveList[0]));
        await page.waitForTimeout(150);
        const x = await page.evaluate(() => ({
            piege: !!window.__piege, img: document.querySelectorAll('#qz-wrap img').length,
            tuiles: [...document.querySelectorAll('#qz-alive .qz-stu')].map(li => (li.querySelector('svg text') || {}).textContent),
            nom: document.getElementById('qz-student').textContent
        }));
        r.verifie('un nom piégé reste du texte : aucune image, aucun script', !x.piege && x.img === 0, JSON.stringify(x));
        r.egal('ses initiales s\'écrivent telles quelles', x.tuiles.slice(0, 2), ['<S', '&C']);
        r.egal('et son nom entier aussi', x.nom, '<img src=x onerror="window.__piege=1">');
        r.egal('deux homonymes : deux tuiles', x.tuiles.length, 4);
        await page.evaluate(() => document.querySelector('#qz-wrap .fen-tete .fen-plein').click());
        await page.waitForTimeout(300);
        const tient = await page.evaluate('(' + TIENT + ')()');
        r.verifie('en pleine vue, dans l\'ancienne disposition, tout tient', tient.nom && tient.vrai && tient.faux && !tient.defile, JSON.stringify(tient));
        r.egal('aucune erreur (noms piégés)', erreurs.slice(0, 3), []);
        await context.close();
    }

    return r.bilan();
};
