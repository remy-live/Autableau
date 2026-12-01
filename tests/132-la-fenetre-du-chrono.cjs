// LA FENÊTRE DU CHRONO ET DU MINUTEUR
//
//   « Y a un truc qui va pas, ça fait doublon, que plein écran ou non. Il y a
//     toujours l'ascenseur vertical quand on réduit et un gros lag lorsque
//     l'on déplace la fenêtre. Revois entièrement l'horloge, je pense que ça
//     ne va pas. »
//
// Trois reproches, et trois causes différentes — c'est le cas rare où il
// fallait vraiment chercher trois fois.
//
// LE DOUBLON. Cette fenêtre s'était écrit son propre bandeau de titre à une
// époque où le système de fenêtres n'existait pas : un nom, une croix, un
// bouton « Réduire », un bouton « Agrandir l'horloge ». Le système adopte
// déjà le nom et la croix d'un bandeau maison — c'est la règle « l'en-tête
// maison est adopté, pas doublé » — mais il ne sait rien faire des deux
// autres. Mesuré : TROIS bandeaux empilés, la barre du système, l'ancien
// bandeau sur quarante-neuf pixels, puis les onglets ; deux boutons
// « Agrandir » et deux façons de fermer. Le bandeau est parti ; son seul
// bouton qui ne faisait pas doublon, le sonomètre, est passé au bout des
// onglets.
//
// LE RETARD AU DÉPLACEMENT. Elle avait DEUX jeux de règles de style, deux
// mille lignes l'un de l'autre, restes de deux générations. Le second écrase
// la place et la largeur, mais pas la transition : le premier posait
// « transition: all 0.3s ease », donc sur « left » et « top » aussi. Le
// déplacement écrit ces deux nombres à chaque mouvement du pointeur, et la
// transition les animait. Mesuré : deux cent douze pixels de retard au moment
// du geste, rattrapés en quatre cents millisecondes.
//
// LA PLEINE VUE QUI NE FAISAIT RIEN. La fenêtre passait bien à la taille de
// l'écran — et l'heure restait à cinquante-deux points, six pour cent de la
// hauteur, avec six cent quatre-vingt-trois pixels de vide dessous. Son
// contenu était en points fixes ; il se mesure maintenant sur la largeur de
// sa fenêtre.
const { creerRapport, ouvrirApp } = require('./harness.cjs');

module.exports = async function (browser) {
    const r = creerRapport('La fenêtre du chrono');
    const { context, page, erreurs } = await ouvrirApp(browser);
    await page.waitForFunction(() => !!document.getElementById('time-widget'),
        { timeout: 20000 });
    await page.evaluate(() => document.getElementById('btn-toggle-time').click());
    await page.waitForTimeout(500);

    // --- UN SEUL BANDEAU ---
    const bandeaux = await page.evaluate(() => {
        const w = document.getElementById('time-widget');
        const barre = w.querySelector(':scope > .fen-tete');
        return {
            ouverte: w.getClientRects().length > 0,
            barresDuSysteme: w.querySelectorAll('.fen-tete').length,
            bandeauMaison: !!w.querySelector('.tw-header'),
            // Les enfants de premier rang qui ressemblent à un bandeau : s'il
            // y en a deux, on les voit l'un sous l'autre.
            rangees: [...w.children].filter(n => n.getClientRects().length
                && n.getBoundingClientRect().height < 60
                && n.getBoundingClientRect().width > w.clientWidth * 0.8)
                .map(n => n.className),
            // Deux fois « agrandir », deux fois « fermer » : c'est cela, le
            // doublon. On compte les COMMANDES, pas les bandeaux.
            agrandir: w.querySelectorAll('.fen-plein, #btn-tw-fs').length,
            fermer: w.querySelectorAll('.fen-fermer, #btn-tw-close').length,
            reduire: w.querySelectorAll('#btn-tw-min').length,
            // Et le sonomètre, lui, est resté : il n'a jamais fait doublon.
            sonometre: !!w.querySelector('#btn-tw-vol'),
            sonometreDansLesOnglets: !!w.querySelector('.tw-tabs #btn-tw-vol'),
            nomDeLaBarre: barre ? (barre.textContent || '').trim() : ''
        };
    });
    r.verifie('la fenêtre du chrono s\'ouvre', bandeaux.ouverte);
    r.egal('elle n\'a qu\'une barre de titre', bandeaux.barresDuSysteme, 1);
    r.verifie('et plus d\'ancien bandeau', !bandeaux.bandeauMaison,
        JSON.stringify(bandeaux));
    r.egal('un seul bouton pour l\'agrandir', bandeaux.agrandir, 1);
    r.egal('une seule façon de la fermer', bandeaux.fermer, 1);
    r.egal('et plus de bouton « Réduire » en double', bandeaux.reduire, 0);
    r.verifie('le sonomètre, lui, est resté', bandeaux.sonometre);
    r.verifie('et il a rejoint la rangée des onglets',
        bandeaux.sonometreDansLesOnglets);
    r.verifie('la barre de titre porte le nom de l\'outil',
        /Chrono/i.test(bandeaux.nomDeLaBarre), bandeaux.nomDeLaBarre);

    // --- ELLE SUIT LA MAIN ---
    //
    // On ne mesure pas « y a-t-il une transition » mais ce que le professeur
    // voit : à l'instant où il a bougé la souris, où est la fenêtre ? Une
    // transition la laisse derrière, et c'est le seul fait qui compte.
    const prise = await page.evaluate(() => {
        const w = document.getElementById('time-widget');
        const t = w.querySelector(':scope > .fen-tete').getBoundingClientRect();
        const f = w.getBoundingClientRect();
        return { x: t.x + 60, y: t.y + t.height / 2,
                 dx: t.x + 60 - f.x, dy: t.y + t.height / 2 - f.y };
    });
    await page.mouse.move(prise.x, prise.y);
    await page.mouse.down();
    await page.mouse.move(prise.x + 200, prise.y + 100, { steps: 2 });
    const suit = await page.evaluate((p) => {
        const f = document.getElementById('time-widget').getBoundingClientRect();
        return Math.round(Math.hypot(f.x - (p.x + 200 - p.dx),
                                     f.y - (p.y + 100 - p.dy)));
    }, prise);
    await page.waitForTimeout(450);
    const rattrape = await page.evaluate((p) => {
        const f = document.getElementById('time-widget').getBoundingClientRect();
        return Math.round(Math.hypot(f.x - (p.x + 200 - p.dx),
                                     f.y - (p.y + 100 - p.dy)));
    }, prise);
    await page.mouse.up();
    r.verifie('la fenêtre suit la main sans retard', suit <= 2,
        suit + ' points de retard au moment du geste');
    r.verifie('et elle n\'a donc rien à rattraper', rattrape <= 2,
        'encore ' + rattrape + ' points après 450 ms');
    r.verifie('aucune transition ne porte sur sa place',
        await page.evaluate(() => {
            const t = getComputedStyle(document.getElementById('time-widget'));
            const porte = t.transitionProperty.split(',').map(s => s.trim());
            const duree = t.transitionDuration.split(',').map(s => parseFloat(s) || 0);
            return !porte.some((p, i) => (p === 'all' || p === 'left' || p === 'top')
                && duree[Math.min(i, duree.length - 1)] > 0);
        }), await page.evaluate(() =>
            getComputedStyle(document.getElementById('time-widget')).transition));

    // --- LA PLEINE VUE AGRANDIT VRAIMENT L'HEURE ---
    const avant = await page.evaluate(() => Math.round(parseFloat(
        getComputedStyle(document.getElementById('tw-time')).fontSize)));
    await page.evaluate(() => document.querySelector('#time-widget .fen-plein').click());
    await page.waitForTimeout(600);
    const plein = await page.evaluate(() => {
        const w = document.getElementById('time-widget');
        const f = w.getBoundingClientRect();
        const t = document.getElementById('tw-time');
        const rt = t.getBoundingClientRect();
        return {
            fenetre: [Math.round(f.width), Math.round(f.height)],
            ecran: [window.innerWidth, window.innerHeight],
            police: Math.round(parseFloat(getComputedStyle(t).fontSize)),
            partDeLaHauteur: parseFloat(getComputedStyle(t).fontSize) / window.innerHeight,
            tientEnLargeur: rt.width <= w.clientWidth,
            debX: w.scrollWidth - w.clientWidth,
            debY: w.scrollHeight - w.clientHeight
        };
    });
    r.egal('en pleine vue, la fenêtre occupe l\'écran', plein.fenetre, plein.ecran);
    r.verifie('et l\'heure grandit avec elle', plein.police > avant * 3,
        avant + ' → ' + plein.police);
    r.verifie('elle se lit du fond de la classe',
        plein.partDeLaHauteur >= 0.2,
        Math.round(plein.partDeLaHauteur * 100) + ' % de la hauteur');
    r.verifie('sans déborder en largeur', plein.tientEnLargeur, JSON.stringify(plein));
    r.verifie('et sans ascenseur', plein.debX === 0 && plein.debY === 0,
        JSON.stringify(plein));

    // --- LE MINUTEUR AUSSI : CE SONT SES CHIFFRES QUE LA CLASSE REGARDE ---
    const minuteur = await page.evaluate(async () => {
        document.querySelector('.tw-tab[data-tab="timer"]').click();
        await new Promise(k => setTimeout(k, 350));
        const w = document.getElementById('time-widget');
        const champ = document.querySelector('.tw-input').getBoundingClientRect();
        const deux = document.querySelector('.tw-deuxpoints');
        return {
            champ: [Math.round(champ.width), Math.round(champ.height)],
            deuxPoints: Math.round(parseFloat(getComputedStyle(deux).fontSize)),
            debY: w.scrollHeight - w.clientHeight,
            debX: w.scrollWidth - w.clientWidth
        };
    });
    r.verifie('en pleine vue, les champs du minuteur sont à l\'échelle',
        minuteur.champ[1] >= 150, JSON.stringify(minuteur));
    // Le deux-points était écrit en dur à trente-deux points dans la page : il
    // restait en note de bas de page entre deux chiffres hauts comme la main.
    r.verifie('et le deux-points suit les chiffres qu\'il sépare',
        minuteur.deuxPoints >= 100, String(minuteur.deuxPoints));
    r.verifie('le minuteur non plus ne déborde pas',
        minuteur.debX === 0 && minuteur.debY === 0, JSON.stringify(minuteur));

    // --- RÉDUITE, PAS D'ASCENSEUR ---
    await page.evaluate(async () => {
        document.querySelector('.tw-tab[data-tab="clock"]').click();
        await new Promise(k => setTimeout(k, 200));
        document.querySelector('#time-widget .fen-plein').click();
    });
    await page.waitForTimeout(500);
    const reduite = await page.evaluate(async () => {
        const w = document.getElementById('time-widget');
        const s = getComputedStyle(w);
        w.scrollTop = 200; w.scrollLeft = 200;
        await new Promise(k => setTimeout(k, 200));
        return {
            taille: [Math.round(w.getBoundingClientRect().width),
                     Math.round(w.getBoundingClientRect().height)],
            ovX: s.overflowX, ovY: s.overflowY,
            debX: w.scrollWidth - w.clientWidth,
            debY: w.scrollHeight - w.clientHeight,
            aDefile: w.scrollTop + w.scrollLeft,
            police: Math.round(parseFloat(
                getComputedStyle(document.getElementById('tw-time')).fontSize))
        };
    });
    r.verifie('réduite, elle n\'a pas d\'ascenseur vertical',
        reduite.debY === 0 && reduite.ovY !== 'auto' && reduite.ovY !== 'scroll',
        JSON.stringify(reduite));
    r.verifie('ni d\'ascenseur horizontal',
        reduite.debX === 0 && reduite.ovX !== 'auto' && reduite.ovX !== 'scroll',
        JSON.stringify(reduite));
    r.verifie('on a beau tirer dessus, elle ne défile pas',
        reduite.aDefile === 0, JSON.stringify(reduite));
    r.verifie('et l\'heure a retrouvé sa taille de fenêtre',
        reduite.police < plein.police, plein.police + ' → ' + reduite.police);

    // --- ET L'ÉCHELLE VAUT À TOUTES LES TAILLES, PAS SEULEMENT EN GRAND ---
    //
    // La pleine vue a ses propres règles, qui bornent en plus par la hauteur
    // de l'écran. Tout mesurer là-bas laissait les règles ORDINAIRES sans
    // témoin : on pouvait rendre l'heure, le deux-points et les champs à leurs
    // points fixes d'avant sans qu'un seul contrôle bronche. On élargit donc
    // la fenêtre à la main, comme le ferait un professeur qui la veut plus
    // grande sans pour autant prendre tout l'écran.
    const avantLargeur = await page.evaluate(async () => {
        document.querySelector('.tw-tab[data-tab="timer"]').click();
        await new Promise(k => setTimeout(k, 300));
        const w = document.getElementById('time-widget');
        const q = w.querySelector('.fen-poignee').getBoundingClientRect();
        const champ = document.querySelector('.tw-input').getBoundingClientRect();
        return {
            x: q.x + q.width / 2, y: q.y + q.height / 2,
            largeur: Math.round(w.getBoundingClientRect().width),
            heure: Math.round(parseFloat(
                getComputedStyle(document.getElementById('tw-time')).fontSize)),
            champ: Math.round(champ.height),
            deux: Math.round(parseFloat(
                getComputedStyle(document.querySelector('.tw-deuxpoints')).fontSize))
        };
    });
    await page.mouse.move(avantLargeur.x, avantLargeur.y);
    await page.mouse.down();
    await page.mouse.move(avantLargeur.x + 300, avantLargeur.y + 120, { steps: 12 });
    await page.mouse.up();
    await page.waitForTimeout(350);
    const apresLargeur = await page.evaluate(() => {
        const w = document.getElementById('time-widget');
        const champ = document.querySelector('.tw-input').getBoundingClientRect();
        return {
            largeur: Math.round(w.getBoundingClientRect().width),
            heure: Math.round(parseFloat(
                getComputedStyle(document.getElementById('tw-time')).fontSize)),
            champ: Math.round(champ.height),
            deux: Math.round(parseFloat(
                getComputedStyle(document.querySelector('.tw-deuxpoints')).fontSize)),
            debX: w.scrollWidth - w.clientWidth
        };
    });
    const dit = (c) => avantLargeur[c] + ' → ' + apresLargeur[c]
        + ' pour ' + avantLargeur.largeur + ' → ' + apresLargeur.largeur + ' de large';
    r.verifie('la fenêtre s\'élargit bien à la poignée',
        apresLargeur.largeur > avantLargeur.largeur + 200, dit('largeur'));
    r.verifie('l\'heure grandit avec la largeur, pas seulement en pleine vue',
        apresLargeur.heure > avantLargeur.heure * 1.5, dit('heure'));
    r.verifie('les champs du minuteur aussi',
        apresLargeur.champ > avantLargeur.champ * 1.5, dit('champ'));
    r.verifie('et le deux-points avec eux',
        apresLargeur.deux > avantLargeur.deux * 1.5, dit('deux'));
    r.verifie('et rien ne déborde en chemin', apresLargeur.debX === 0,
        JSON.stringify(apresLargeur));
    await page.evaluate(async () => {
        document.querySelector('.tw-tab[data-tab="clock"]').click();
        await new Promise(k => setTimeout(k, 200));
    });

    // --- ET LE SONOMÈTRE S'OUVRE SANS FAIRE DÉBORDER LA FENÊTRE ---
    const sono = await page.evaluate(async () => {
        document.getElementById('btn-tw-vol').click();
        await new Promise(k => setTimeout(k, 300));
        const w = document.getElementById('time-widget');
        const p = document.getElementById('tw-sound');
        return { ouvert: p.getClientRects().length > 0,
                 debY: w.scrollHeight - w.clientHeight,
                 dedans: p.getBoundingClientRect().bottom
                     <= w.getBoundingClientRect().bottom + 1 };
    });
    r.verifie('le sonomètre s\'ouvre', sono.ouvert);
    r.verifie('et la fenêtre grandit pour lui au lieu de le couper',
        sono.dedans && sono.debY === 0, JSON.stringify(sono));

    // --- LA SONNERIE S'ARRÊTE AVEC LA FENÊTRE ---
    //
    // L'ancien bandeau avait sa croix, et elle seule faisait taire la
    // sonnerie. La croix du système en est une autre, Échap une troisième :
    // par celles-là, le minuteur sonnait sur une fenêtre fermée, et il n'y
    // avait plus rien à l'écran pour l'arrêter.
    const sonnerie = await page.evaluate(async () => {
        const w = document.getElementById('time-widget');
        // On fait sonner pour de bon : « twAlarmNodes » porte les notes en
        // cours, et c'est lui qu'on regarde — pas un drapeau qu'on aurait
        // inventé pour l'occasion.
        playTwAlarm('carillon');
        await new Promise(k => setTimeout(k, 200));
        const sonnait = twAlarmNodes.length > 0;
        const croix = w.querySelector('.fen-fermer');
        if (croix) croix.click();
        await new Promise(k => setTimeout(k, 500));
        return { sonnait, fermee: w.getClientRects().length === 0,
                 restantes: twAlarmNodes.length };
    });
    r.verifie('la sonnerie part bien quand on la demande', sonnerie.sonnait,
        JSON.stringify(sonnerie));
    r.verifie('la croix du système ferme la fenêtre', sonnerie.fermee,
        JSON.stringify(sonnerie));
    r.verifie('et la sonnerie ne lui survit pas', sonnerie.restantes === 0,
        JSON.stringify(sonnerie));

    // --- ET LE MINUTEUR LANCÉ DEPUIS UN EXERCICE LA ROUVRE ---
    //
    // Elle se ferme en écrivant « display: none » EN LIGNE ; « launchTimer »
    // l'ouvrait en posant une classe, que le style en ligne bat. Lancer un
    // minuteur sur une fenêtre déjà fermée une fois ne montrait donc rien, et
    // le minuteur tournait, invisible, jusqu'à sonner on ne savait d'où.
    const relance = await page.evaluate(async () => {
        const p = PluginManager.plugins['globalExerciseGenerator'];
        if (!p || typeof p.launchTimer !== 'function') return { absent: true };
        p.launchTimer(5);
        await new Promise(k => setTimeout(k, 600));
        const w = document.getElementById('time-widget');
        return { visible: w.getClientRects().length > 0,
                 onglet: (document.querySelector('.tw-tab.active') || {}).dataset };
    });
    r.verifie('un minuteur lancé depuis un exercice rouvre la fenêtre',
        !relance.absent && relance.visible, JSON.stringify(relance));

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();

    // =========================================================================
    // SUR UN ÉCRAN LARGE ET BAS
    // =========================================================================
    //
    // C'est le vidéoprojecteur d'une salle de classe, et c'est le cas où la
    // largeur seule ne suffit plus : en 1600 × 600, vingt-deux pour cent de la
    // largeur font trois cent cinquante-deux points de haut pour des champs
    // dans une fenêtre qui n'en fait que six cents. La pleine vue borne donc
    // AUSSI par la hauteur — et comme elle est alors la seule à le faire, c'est
    // le seul endroit où cela se mesure.
    const bas = await ouvrirApp(browser, { viewport: { width: 1600, height: 600 } });
    await bas.page.waitForFunction(() => !!document.getElementById('time-widget'),
        { timeout: 20000 });
    const surEcranBas = await bas.page.evaluate(async () => {
        document.getElementById('btn-toggle-time').click();
        await new Promise(k => setTimeout(k, 400));
        document.querySelector('.tw-tab[data-tab="timer"]').click();
        await new Promise(k => setTimeout(k, 250));
        document.querySelector('#time-widget .fen-plein').click();
        await new Promise(k => setTimeout(k, 600));
        const w = document.getElementById('time-widget');
        const champ = document.querySelector('.tw-input').getBoundingClientRect();
        const heure = document.getElementById('tw-time');
        return {
            fenetre: [Math.round(w.getBoundingClientRect().width),
                      Math.round(w.getBoundingClientRect().height)],
            champ: [Math.round(champ.width), Math.round(champ.height)],
            heure: Math.round(parseFloat(getComputedStyle(heure).fontSize)),
            debX: w.scrollWidth - w.clientWidth,
            debY: w.scrollHeight - w.clientHeight
        };
    });
    r.verifie('en pleine vue sur un écran bas, les champs tiennent en hauteur',
        surEcranBas.champ[1] <= surEcranBas.fenetre[1] * 0.45,
        JSON.stringify(surEcranBas));
    r.verifie('et la fenêtre n\'a toujours pas d\'ascenseur',
        surEcranBas.debX === 0 && surEcranBas.debY === 0,
        JSON.stringify(surEcranBas));
    r.verifie('aucune erreur JS sur un écran bas',
        bas.erreurs.length === 0, bas.erreurs.join(' | '));
    await bas.context.close();

    return r.bilan();
};
