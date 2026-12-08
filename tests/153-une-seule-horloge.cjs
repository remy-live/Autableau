// UNE SEULE HORLOGE, ET C'EST CELLE DE LA BANDE
//
//   « Pas la peine d'avoir deux horloges en haut à droite, c'est celle de la
//     barre qui prime, et on a les mêmes réglages que l'ancienne. Le bouton
//     plein écran est moche, intègre-le comme les boutons classes et EDT en
//     haut à gauche. Il faut pouvoir changer le nom du tableau en haut à
//     gauche en cliquant dessus. »
//
// ─────────────────────────────────────────────────────────────────────────
// CE QUE J'AVAIS COMPRIS DE TRAVERS
//
// La phrase d'avant disait « revoir l'horloge en haut à droite et remplacer
// celle que l'on a créée ». J'avais lu : la bande se tait, le cadran flottant
// reste. C'était l'inverse. Ce chapitre affirmait donc, contrôles à l'appui,
// le contraire de ce qu'on me demandait — il est réécrit en entier.
//
// ─────────────────────────────────────────────────────────────────────────
// CE QUE CE CHAPITRE TIENT, DANS LA NOUVELLE DISPOSITION
//
// 1. L'heure est dite UNE fois, et c'est la bande qui la dit. Le cadran
//    flottant n'existe plus à l'écran.
// 2. Les réglages sont ceux de toujours et la bande les écoute tous : le
//    format de la date, « afficher la date », « afficher l'heure », « en
//    chiffres / à aiguilles » — les aiguilles donnent un petit cadran DANS
//    la bande.
// 3. Tout éteint, il reste une porte pour rallumer.
// 4. Un réglage de date n'efface JAMAIS un nom écrit à la main. (Mesuré avant
//    la correction : « Fractions décimales » redevenu « Tableau sans nom »
//    pour avoir demandé des aiguilles.)
// 5. Le nom se change d'un clic, à la souris et au clavier pour de bon.
// 6. Le plein écran, et tout le coin pendant une projection, portent l'habit
//    des boutons « classe » et « emploi du temps ».
// 7. Drapeau baissé, rien de tout cela n'existe et rien ne bouge.
// ─────────────────────────────────────────────────────────────────────────
const { creerRapport, ouvrirApp, APP_URL, rechargerApp, polyDense } = require('./harness.cjs');

// UN CONTRÔLE DOIT TOMBER, PAS PLANTER : tout ce qui peut manquer rend une
// valeur qui se lit dans le rapport.
const VU = () => {
    const boite = (e) => {
        if (!e || !e.getClientRects().length) return null;
        const r = e.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) return null;
        return { g: Math.round(r.left), d: Math.round(r.right), h: Math.round(r.top), b: Math.round(r.bottom) };
    };
    const un = (sel) => document.querySelector(sel);
    const texte = (sel) => ((un(sel) || {}).textContent || '').trim();
    const milieu = (b) => b ? (b.h + b.b) / 2 : -99;
    const flottant = boite(un('#titre-horloge-boite'));
    const heure = un('#bande-haut .bh-heure');
    const bHeure = boite(heure);
    const bDate = boite(un('#bande-haut .bh-date'));
    const heureBande = bHeure ? texte('#bande-haut .bh-heure') : '';
    const petitCadran = !!(bHeure && heure.querySelector('svg.hg-cadran'));
    const porte = !!(bHeure && heure.classList.contains('bh-porte-horloge'));
    // Le champ de l'ancienne disposition : il porte la date, et l'heure
    // quand elle est en chiffres.
    const champ = un('#project-name-input');
    const champVu = boite(champ) ? (champ.value || '') : '';
    // COMBIEN DE FOIS L'HEURE EST-ELLE DITE ? C'est LA question du chapitre.
    const fois = (flottant ? 1 : 0) + (/\d{2}:\d{2}/.test(heureBande) ? 1 : 0)
        + (petitCadran ? 1 : 0) + (/\d{2}:\d{2}/.test(champVu) ? 1 : 0);
    const menu = un('#reglages-date');
    const menuVu = menu && menu.classList.contains('visible') ? boite(menu) : null;
    const seVoit = (sel) => !!boite(un(sel));
    return {
        bande: !!boite(un('#bande-haut')),
        heureBande, dateBande: bDate ? texte('#bande-haut .bh-date') : '',
        petitCadran, porte, flottant: !!flottant, champVu, fois,
        nom: texte('#bande-haut .bh-seance'),
        dit: heure ? (heure.getAttribute('aria-label') || '') : '',
        ecartDeLigne: (bDate && bHeure) ? Math.abs(milieu(bDate) - milieu(bHeure)) : -1,
        largeurHeure: bHeure ? bHeure.d - bHeure.g : 0,
        menu: menuVu,
        menuDansLEcran: !!menuVu && menuVu.g >= 0 && menuVu.d <= window.innerWidth
            && menuVu.b <= window.innerHeight,
        menuOffre: {
            dessus: seVoit('#rd-date-dessus'), replacer: seVoit('#rd-replacer'),
            remettre: seVoit('#rd-remettre'), aiguilles: seVoit('[data-horloge="aiguilles"]')
        },
        choisie: (un('[data-horloge].actif') || { dataset: {} }).dataset.horloge || '',
        tailleHeure: heure ? Math.round(parseFloat(getComputedStyle(heure).fontSize)) : -1,
        nomDuTableau: typeof currentBoardName !== 'undefined' ? currentBoardName : '(inconnu)',
        champDuNom: !!boite(un('#bande-haut .bh-seance-champ')),
        outil: typeof mode !== 'undefined' ? mode : '(inconnu)',
        aEnregistrer: typeof hasUnsavedChanges !== 'undefined' ? !!hasUnsavedChanges : null
    };
};

// Le milieu d'une chose — ou un point dans le vide si elle manque : viser à
// côté fait TOMBER le contrôle suivant, viser « null » ferait planter.
async function milieuDe(page, selecteur) {
    return page.evaluate((sel) => {
        const e = document.querySelector(sel);
        if (!e || !e.getClientRects().length) return { x: 640, y: 700 };
        const r = e.getBoundingClientRect();
        if (r.width < 2) return { x: 640, y: 700 };
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }, selecteur);
}

async function cliquer(page, selecteur) {
    const m = await milieuDe(page, selecteur);
    await page.mouse.click(m.x, m.y);
    await page.waitForTimeout(240);
}

// L'habit d'un bouton, tel que le navigateur le calcule.
const HABIT = (sel) => {
    const e = document.querySelector(sel);
    if (!e || !e.getClientRects().length) return null;
    const cs = getComputedStyle(e);
    const r = e.getBoundingClientRect();
    return {
        bord: cs.borderTopColor, trait: cs.borderTopWidth, fond: cs.backgroundColor,
        rond: parseFloat(cs.borderTopLeftRadius) >= Math.min(r.width, r.height) / 2 - 1,
        arrondi: cs.borderTopLeftRadius,
        ombre: cs.boxShadow
    };
};

// Ce que les formats doivent donner aujourd'hui, calculé sans l'application.
const BREF = () => new Date().toLocaleDateString('fr-FR',
    { day: '2-digit', month: '2-digit', year: '2-digit' });
const LONG = () => new Date().toLocaleDateString('fr-FR',
    { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const memeTexte = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();

module.exports = async function (browser) {
    const r = creerRapport('Une seule horloge');

    // =====================================================================
    // DRAPEAU BAISSÉ : RIEN NE CHANGE
    // =====================================================================
    const ancienne = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
    await ancienne.page.waitForTimeout(1500);
    const avant = await ancienne.page.evaluate(VU);
    r.egal('drapeau baissé : pas de bande, la date dans son champ, le cadran flottant dessous',
        { bande: avant.bande, date: avant.champVu, flottant: avant.flottant },
        { bande: false, date: BREF(), flottant: true });
    r.egal('l\'heure y est dite une fois', avant.fois, 1);
    // LÀ, UN FORMAT CHOISI RÉÉCRIT TOUJOURS LE TITRE. Il n'y a qu'un champ
    // pour le nom et pour la date : demander un format, c'est demander la
    // date à la place de ce qu'on avait écrit. La nouvelle disposition a
    // cessé de le faire — pas celle-ci.
    const ancienForce = await ancienne.page.evaluate(() => {
        const champ = document.getElementById('project-name-input');
        const format = document.querySelector('#reglages-date [data-format="long"]');
        const bref = document.querySelector('#reglages-date [data-format="bref"]');
        if (!champ || !format || !bref) return '(introuvable)';
        champ.value = 'Un nom à la main';
        champ.dispatchEvent(new Event('change', { bubbles: true }));
        format.click();
        const lu = champ.value;
        bref.click();
        return lu;
    });
    r.verifie('drapeau baissé : choisir un format remet la date dans le titre, comme toujours',
        memeTexte(ancienForce, LONG()), JSON.stringify(ancienForce));
    await ancienne.page.evaluate(() => { if (typeof basculerReglagesDate === 'function') basculerReglagesDate(); });
    await ancienne.page.waitForTimeout(200);
    const ancienMenu = await ancienne.page.evaluate(VU);
    r.verifie('et son menu garde « Remettre la date du jour »', ancienMenu.menuOffre.remettre === true,
        JSON.stringify(ancienMenu.menuOffre));
    r.egal('on n\'y renomme pas dans une bande qui n\'existe pas', ancienMenu.champDuNom, false);
    r.verifie('aucune erreur JS (ancienne disposition)', ancienne.erreurs.length === 0,
        ancienne.erreurs.join(' | '));
    await ancienne.context.close();

    // =====================================================================
    // DRAPEAU LEVÉ
    // =====================================================================
    const { page, erreurs, context } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
    await page.goto(APP_URL + '?disposition=nouvelle');
    await page.waitForFunction(() => !!document.getElementById('bande-haut'), { timeout: 20000 });
    await page.waitForTimeout(1800);

    // ---------------------------------------------------------------------
    // 1. AU PREMIER DÉMARRAGE : LES CHIFFRES DE LA BANDE, ET EUX SEULS
    // ---------------------------------------------------------------------
    const repos = await page.evaluate(VU);
    r.egal('l\'heure est dite une fois', repos.fois, 1);
    r.verifie('et c\'est la bande qui la dit, en chiffres', /^\d{2}:\d{2}$/.test(repos.heureBande),
        JSON.stringify(repos.heureBande));
    r.egal('le cadran flottant n\'est plus à l\'écran', repos.flottant, false);
    r.verifie('assez grosse pour être lue du fond de la salle', repos.tailleHeure >= 16,
        repos.tailleHeure + ' px');
    r.egal('la date est dans la bande, au format de l\'enseignant', repos.dateBande, BREF());
    r.egal('et elle n\'est pas prise pour un nom', repos.nom, 'Tableau sans nom');

    // ---------------------------------------------------------------------
    // 2. LES MÊMES RÉGLAGES QU'AVANT, ET LA BANDE LES ÉCOUTE
    // ---------------------------------------------------------------------
    await cliquer(page, '#bande-haut .bh-heure');
    const ouvert = await page.evaluate(VU);
    r.verifie('un clic sur l\'heure de la bande ouvre ses réglages', !!ouvert.menu,
        JSON.stringify(ouvert.menu));
    r.verifie('et le menu tient dans l\'écran', ouvert.menuDansLEcran, JSON.stringify(ouvert.menu));
    r.egal('il dit ce qu\'on voit : « en chiffres »', ouvert.choisie, 'chiffres');
    // Trois lignes du menu ne parlaient que du bloc flottant : la date
    // au-dessus du cadran, « replacer », et « remettre la date » — dans le
    // TITRE, qui ici n'est plus une date.
    r.egal('le menu n\'offre plus ce qui ne concernait que le bloc flottant',
        { dessus: ouvert.menuOffre.dessus, replacer: ouvert.menuOffre.replacer, remettre: ouvert.menuOffre.remettre },
        { dessus: false, replacer: false, remettre: false });
    r.egal('mais il offre toujours les aiguilles', ouvert.menuOffre.aiguilles, true);

    await cliquer(page, '#reglages-date [data-horloge="aiguilles"]');
    const aiguilles = await page.evaluate(VU);
    r.verifie('« à aiguilles » : un petit cadran DANS la bande', aiguilles.petitCadran === true,
        JSON.stringify({ cadran: aiguilles.petitCadran, texte: aiguilles.heureBande }));
    r.egal('toujours pas de cadran flottant', aiguilles.flottant, false);
    r.egal('et l\'heure reste dite une fois', aiguilles.fois, 1);
    r.verifie('le cadran se lit aussi sans les yeux', /^Il est \d{2}:\d{2}$/.test(aiguilles.dit),
        JSON.stringify(aiguilles.dit));
    // Un dessin n'a pas de ligne d'écriture : aligné comme un texte, il
    // tirait la date sept pixels au-dessus du milieu de la bande.
    r.verifie('la date reste sur la même ligne que le cadran',
        aiguilles.ecartDeLigne >= 0 && aiguilles.ecartDeLigne <= 2, 'écart ' + aiguilles.ecartDeLigne + ' px');
    r.verifie('le menu resté ouvert tient encore dans l\'écran', aiguilles.menuDansLEcran,
        JSON.stringify(aiguilles.menu));
    await page.mouse.click(520, 420);
    await page.waitForTimeout(220);

    // RELUE SANS QUE L'HEURE AIT CHANGÉ, LA BANDE NE REDESSINE RIEN. Elle se
    // relit toutes les vingt secondes et à chaque frappe dans le nom :
    // refaire le même cadran ferait clignoter son infobulle et perdre le
    // survol à qui s'apprêtait à cliquer. La première relecture met à
    // l'heure, la seconde doit laisser le dessin en place.
    const memeDessin = await page.evaluate(() => {
        const el = document.querySelector('#bande-haut .bh-heure');
        if (!el || typeof window.rafraichirLeBandeauDuHaut !== 'function') return '(introuvable)';
        window.rafraichirLeBandeauDuHaut();
        const dessin = el.firstElementChild;
        window.rafraichirLeBandeauDuHaut();
        return !!dessin && dessin === el.firstElementChild;
    });
    r.egal('relue sans que l\'heure ait changé, la bande garde le même dessin', memeDessin, true);

    // Le choix se RETIENT. On recharge par « rechargerApp » : en file://,
    // Chromium perd parfois une clé écrite juste avant de naviguer.
    //
    // ET ON LAISSE AU PASSAGE UNE PLACE DONNÉE JADIS AU BLOC FLOTTANT : dans
    // l'ancienne disposition on le pose où l'on veut, et cette place se
    // retient. Le bloc n'est plus ici que le point où pend le menu — une
    // vieille place l'emmènerait pendre au milieu du tableau.
    await page.evaluate(() => localStorage.setItem('auTableau_titre_pose', JSON.stringify({ x: 300, y: 320 })));
    await rechargerApp(page);
    await page.waitForFunction(() => !!document.getElementById('bande-haut'), { timeout: 20000 });
    await page.waitForTimeout(1500);
    const revenu = await page.evaluate(VU);
    r.verifie('rechargée, la bande a gardé les aiguilles qu\'on lui a choisies',
        revenu.petitCadran === true && revenu.flottant === false,
        JSON.stringify({ cadran: revenu.petitCadran, flottant: revenu.flottant, texte: revenu.heureBande }));

    // Un clic sur le petit cadran rouvre le menu : c'est la porte.
    await cliquer(page, '#bande-haut .bh-heure');
    const parLeCadran = await page.evaluate(VU);
    r.verifie('un clic sur le petit cadran rouvre les réglages', !!parLeCadran.menu,
        JSON.stringify(parLeCadran.menu));
    r.verifie('et le menu pend sous la bande, à droite — pas où le bloc flottant avait été posé',
        !!parLeCadran.menu && parLeCadran.menu.h <= 60 && parLeCadran.menu.d >= 1180,
        JSON.stringify(parLeCadran.menu));
    await page.evaluate(() => localStorage.removeItem('auTableau_titre_pose'));
    await cliquer(page, '#reglages-date [data-horloge="chiffres"]');
    const chiffres = await page.evaluate(VU);
    r.verifie('« en chiffres » rend les chiffres, sans attendre',
        /^\d{2}:\d{2}$/.test(chiffres.heureBande) && !chiffres.petitCadran,
        JSON.stringify({ texte: chiffres.heureBande, cadran: chiffres.petitCadran }));

    // Le format de la date.
    await cliquer(page, '#reglages-date [data-format="long"]');
    const long = await page.evaluate(VU);
    r.verifie('un autre format de date change la date de la bande', memeTexte(long.dateBande, LONG()),
        JSON.stringify(long.dateBande));
    r.egal('et une date en toutes lettres n\'est toujours pas un nom', long.nom, 'Tableau sans nom');
    await cliquer(page, '#reglages-date [data-format="bref"]');

    // « Afficher l'heure », puis « afficher la date ».
    await cliquer(page, '#rd-heure');
    const sansHeure = await page.evaluate(VU);
    r.egal('« afficher l\'heure » éteinte : la bande ne donne plus d\'heure',
        { fois: sansHeure.fois, texte: sansHeure.heureBande, cadran: sansHeure.petitCadran, porte: sansHeure.porte },
        { fois: 0, texte: '', cadran: false, porte: false });
    r.egal('la date reste, elle', sansHeure.dateBande, BREF());
    await page.mouse.click(520, 420);
    await page.waitForTimeout(220);
    await page.evaluate(() => {
        const d = document.querySelector('#bande-haut .bh-date');
        if (d) d.focus();
    });
    await page.keyboard.press('Enter');
    await page.waitForTimeout(240);
    const auClavier = await page.evaluate(VU);
    r.verifie('sans heure, la date ouvre les réglages — et Entrée suffit', !!auClavier.menu,
        JSON.stringify(auClavier.menu));

    // ---------------------------------------------------------------------
    // 3. TOUT ÉTEINT, IL RESTE UNE PORTE
    // ---------------------------------------------------------------------
    await cliquer(page, '#rd-date');
    await page.mouse.click(520, 420);
    await page.waitForTimeout(220);
    const eteint = await page.evaluate(VU);
    r.egal('date et heure éteintes : ni l\'une ni l\'autre dans la bande',
        { date: eteint.dateBande, fois: eteint.fois }, { date: '', fois: 0 });
    r.verifie('mais il reste une porte, assez large pour le doigt',
        eteint.porte === true && eteint.largeurHeure >= 18,
        JSON.stringify({ porte: eteint.porte, largeur: eteint.largeurHeure }));
    r.egal('fermé d\'un clic à côté, le menu n\'est plus là', !!eteint.menu, false);
    await cliquer(page, '#bande-haut .bh-heure');
    const parLaPorte = await page.evaluate(VU);
    r.verifie('un clic sur la porte rouvre les réglages : on peut tout rallumer', !!parLaPorte.menu,
        JSON.stringify(parLaPorte.menu));
    await cliquer(page, '#rd-date');
    await cliquer(page, '#rd-heure');
    await page.mouse.click(520, 420);
    await page.waitForTimeout(220);
    const rallume = await page.evaluate(VU);
    r.egal('rallumées, la date et l\'heure sont revenues, et la porte est partie',
        { date: rallume.dateBande, heure: /^\d{2}:\d{2}$/.test(rallume.heureBande), porte: rallume.porte },
        { date: BREF(), heure: true, porte: false });

    // ---------------------------------------------------------------------
    // 4. ET 5. LE NOM : ON LE CHANGE D'UN CLIC, ET RIEN NE L'EFFACE
    // ---------------------------------------------------------------------
    const outilAvant = rallume.outil;
    await cliquer(page, '#bande-haut .bh-seance');
    const champOuvert = await page.evaluate(() => {
        const c = document.querySelector('#bande-haut .bh-seance-champ');
        const ancien = document.querySelector('#bande-haut .bh-seance');
        return {
            la: !!(c && c.getClientRects().length), valeur: c ? c.value : '(absent)',
            aLaMain: !!c && document.activeElement === c,
            ancienCache: !!ancien && !ancien.getClientRects().length
        };
    });
    r.egal('un clic sur le nom pose un champ à sa place, vide, le curseur dedans',
        champOuvert, { la: true, valeur: '', aLaMain: true, ancienCache: true });
    // « p », « t », « e » sont des raccourcis d'outils : tapés dans le nom,
    // ils ne doivent rien prendre.
    await page.keyboard.type('Petite leçon de géométrie');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(260);
    const nomme = await page.evaluate(VU);
    r.egal('Entrée valide : le nom est dans la bande', nomme.nom, 'Petite leçon de géométrie');
    r.egal('et c\'est bien le nom du tableau', nomme.nomDuTableau, 'Petite leçon de géométrie');
    r.egal('le champ est reparti', nomme.champDuNom, false);
    r.egal('taper le nom n\'a pris aucun outil', nomme.outil, outilAvant);
    r.egal('et le tableau sait qu\'il a changé', nomme.aEnregistrer, true);

    // UN RÉGLAGE DE DATE N'EFFACE PAS CE NOM.
    await cliquer(page, '#bande-haut .bh-date');
    await cliquer(page, '#reglages-date [data-horloge="aiguilles"]');
    await cliquer(page, '#reglages-date [data-format="long"]');
    await cliquer(page, '#reglages-date [data-format="bref"]');
    await cliquer(page, '#reglages-date [data-horloge="chiffres"]');
    await page.mouse.click(520, 420);
    await page.waitForTimeout(220);
    const garde = await page.evaluate(VU);
    r.egal('après quatre réglages de date, le nom écrit à la main est toujours là',
        { bande: garde.nom, tableau: garde.nomDuTableau },
        { bande: 'Petite leçon de géométrie', tableau: 'Petite leçon de géométrie' });

    // Échap rend l'ancien nom.
    await cliquer(page, '#bande-haut .bh-seance');
    const repris = await page.evaluate(() => (document.querySelector('#bande-haut .bh-seance-champ') || {}).value);
    r.egal('rouvert, le champ part du nom qu\'on lit', repris, 'Petite leçon de géométrie');
    await page.keyboard.type('Autre chose');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(240);
    const annule = await page.evaluate(VU);
    r.egal('Échap rend l\'ancien nom', { nom: annule.nom, champ: annule.champDuNom },
        { nom: 'Petite leçon de géométrie', champ: false });

    // Un clic ailleurs valide.
    await cliquer(page, '#bande-haut .bh-seance');
    await page.keyboard.type('Pythagore');
    await page.mouse.click(640, 420);
    await page.waitForTimeout(260);
    const ailleurs = await page.evaluate(VU);
    r.egal('un clic ailleurs valide ce qu\'on a tapé', { nom: ailleurs.nom, champ: ailleurs.champDuNom },
        { nom: 'Pythagore', champ: false });

    // Vider le champ retire le nom.
    await cliquer(page, '#bande-haut .bh-seance');
    await page.keyboard.press('Backspace');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(260);
    const retire = await page.evaluate(VU);
    r.egal('vider le champ retire le nom : le tableau redevient « sans nom »', retire.nom, 'Tableau sans nom');
    r.egal('et la date n\'a pas bougé pour autant', retire.dateBande, BREF());

    // Ouvrir par curiosité un tableau sans nom, et refermer : rien n'a changé.
    await cliquer(page, '#bande-haut .bh-seance');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(240);
    const curieux = await page.evaluate(VU);
    r.egal('ouvrir puis valider un champ vide ne nomme rien', curieux.nom, 'Tableau sans nom');

    // ---------------------------------------------------------------------
    // 6. LE COIN PORTE L'HABIT DE « CLASSE » ET « EMPLOI DU TEMPS »
    // ---------------------------------------------------------------------
    // Cet habit a changé : « intègre mieux les boutons de la barre du haut,
    // là on dirait des choses rajoutées ». Dans la bande, tous sont à plat,
    // comme ceux du bas (chapitre 156) ; bandes rentrées, le coin flotte sur
    // le tableau et porte une pastille cernée. Ce chapitre garde qu'ils
    // s'habillent TOUS PAREIL, dans un cas comme dans l'autre.
    const modele = await page.evaluate(HABIT, '#classe-edt');
    const plein = await page.evaluate(HABIT, '#btn-ecran-plein');
    r.verifie('le modèle est là : le bouton « emploi du temps »', !!modele, JSON.stringify(modele));
    r.egal('le plein écran a le même bord, le même fond et la même ombre que lui',
        plein && { bord: plein.bord, trait: plein.trait, fond: plein.fond, ombre: plein.ombre },
        modele && { bord: modele.bord, trait: modele.trait, fond: modele.fond, ombre: modele.ombre });
    r.egal('et le même arrondi', plein && plein.arrondi, modele && modele.arrondi);
    r.verifie('et il a perdu son contour noir', !!plein && plein.bord !== 'rgb(0, 0, 0)',
        JSON.stringify(plein && plein.bord));

    // Pendant une projection : « on retrouve les anciens boutons en haut à
    // droite ». Ce sont les mêmes boutons — ils changent d'habit eux aussi.
    await page.evaluate(async ({ octets }) => {
        if (typeof poserPdfFeuilletable !== 'function') return;
        await poserPdfFeuilletable(new File([new Uint8Array(octets)], 'poly.pdf', { type: 'application/pdf' }));
        await new Promise(k => setTimeout(k, 1200));
        if (typeof basculerLePleinEcranDuDocument === 'function') basculerLePleinEcranDuDocument();
    }, { octets: Array.from(polyDense()) });
    await page.waitForTimeout(1500);
    // LA PROJECTION PART BANDES RENTRÉES (« tout l'écran, comme Acrobat ») :
    // c'est là que le feuilleteur paraît au coin, avec le plein écran, dans
    // leur pastille flottante. On les regarde d'abord.
    const feuilleteur = await page.evaluate(HABIT, '#ecran-pages');
    const pleinFlottant = await page.evaluate(HABIT, '#btn-ecran-plein');
    const fleche = await page.evaluate(HABIT, '#ecran-pages button');
    // Puis la poignée rend les bandes : la croix et le plein écran reprennent
    // l'habit des boutons de la bande du haut.
    await page.evaluate(() => { if (typeof window.basculerLesBandes === 'function') window.basculerLesBandes(); });
    await page.waitForTimeout(700);
    const croix = await page.evaluate(HABIT, '#exit-focus-cross');
    const pleinProjete = await page.evaluate(HABIT, '#btn-ecran-plein');
    r.verifie('en projection, la croix du coin est là', !!croix, JSON.stringify(croix));
    r.egal('et elle porte le même habit', croix && { bord: croix.bord, trait: croix.trait, fond: croix.fond, arrondi: croix.arrondi },
        modele && { bord: modele.bord, trait: modele.trait, fond: modele.fond, arrondi: modele.arrondi });
    // Bandes rentrées, le feuilleteur et le plein écran flottent ensemble :
    // une même pastille cernée, sans quoi on les perdrait sur un PDF.
    r.verifie('bandes rentrées, le plein écran flotte dans une pastille cernée',
        !!pleinFlottant && pleinFlottant.trait !== '0px' && pleinFlottant.ombre !== 'none' && pleinFlottant.rond,
        JSON.stringify(pleinFlottant));
    // (Le cerne du plein écran prend l'accent : en projection, il est
    // ENFONCÉ. Le feuilleteur garde le cerne neutre ; le reste est commun.)
    r.egal('et le feuilleteur du coin porte la même',
        feuilleteur && { trait: feuilleteur.trait, fond: feuilleteur.fond, ombre: feuilleteur.ombre },
        pleinFlottant && { trait: pleinFlottant.trait, fond: pleinFlottant.fond, ombre: pleinFlottant.ombre });
    r.egal('le feuilleteur est UNE pastille : ses flèches n\'ont pas de cerne à elles',
        fleche && { trait: fleche.trait, ombre: fleche.ombre, fond: fleche.fond },
        { trait: '0px', ombre: 'none', fond: 'rgba(0, 0, 0, 0)' });
    const traits = await page.evaluate(() => ['ecran-sep', 'ecran-sep-2'].filter(id => {
        const e = document.getElementById(id);
        return !!e && e.getClientRects().length > 0;
    }));
    r.egal('les traits noirs qui séparaient les boutons du coin sont partis', traits, []);
    r.verifie('et aucun des trois n\'a gardé le contour noir',
        [croix, pleinProjete, feuilleteur].every(h => !!h && h.bord !== 'rgb(0, 0, 0)'),
        JSON.stringify([croix, pleinProjete, feuilleteur].map(h => h && h.bord)));

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
