// UNE SEULE HORLOGE, ET C'EST CELLE DE L'ENSEIGNANT
//
//   « Du coup il faut sûrement revoir l'horloge en haut à droite et
//     remplacer celle que l'on a créée. »
//
// ─────────────────────────────────────────────────────────────────────────
// CE QU'ON VOYAIT, MESURÉ DANS LA NOUVELLE DISPOSITION
//
// DEUX HORLOGES. La bande du haut écrivait « 13:45 », et le cadran à
// aiguilles donnait la même heure cinquante pixels plus bas. J'avais défendu
// les deux — « le chiffre pour le coup d'œil, le cadran pour apprendre ».
// À l'écran, c'était une redite.
//
// ET CELLE QUE J'AVAIS FABRIQUÉE N'ÉCOUTAIT RIEN. Les réglages de la date
// et de l'heure existent depuis longtemps : cinq formats, « afficher la
// date », « afficher l'heure », « en chiffres / à aiguilles ». Dans cette
// disposition, aucun ne changeait plus ce que la bande écrivait — et le
// champ dont le double-clic ouvrait ces réglages y est caché : avec
// l'horloge en chiffres, on ne pouvait plus les rouvrir du tout.
//
// LE CADRAN PASSAIT DERRIÈRE LA COLONNE. Sa place par défaut est le coin
// droit ; la colonne d'outils peut s'y poser aussi. Mesuré : colonne de 1172
// à 1260, cadran de 1194 à 1266, la colonne par-dessus.
//
// ─────────────────────────────────────────────────────────────────────────
// CE QUE CE CHAPITRE TIENT
//
// 1. L'heure est donnée UNE fois, sous la forme que disent les réglages :
//    le cadran à aiguilles, ou les chiffres dans la bande, ou rien.
// 2. La date suit « afficher la date » et son format.
// 3. Un clic — un vrai — sur la date ou l'heure de la bande ouvre leurs
//    réglages, qui restent dans l'écran quand le bloc change de taille.
// 4. Le cadran ne se range pas derrière la colonne, où qu'elle aille ; et
//    une place que l'enseignant lui a donnée n'est pas reprise.
// 5. Drapeau baissé, rien de tout cela n'existe et rien ne bouge.
// ─────────────────────────────────────────────────────────────────────────
const { creerRapport, ouvrirApp, APP_URL, rechargerApp } = require('./harness.cjs');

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
    const cadran = boite(un('#titre-horloge-boite'));
    const colonne = boite(un('#system-toolbar-main'));
    const heureBande = boite(un('#bande-haut .bh-heure')) ? texte('#bande-haut .bh-heure') : '';
    const dateBande = boite(un('#bande-haut .bh-date')) ? texte('#bande-haut .bh-date') : '';
    // Le champ de l'ancienne disposition : il porte la date, et l'heure
    // quand elle est en chiffres.
    const champ = un('#project-name-input');
    const champVu = boite(champ) ? (champ.value || '') : '';
    // COMBIEN DE FOIS L'HEURE EST-ELLE DITE ? C'est LA question du chapitre.
    const fois = (cadran ? 1 : 0) + (/\d{2}:\d{2}/.test(heureBande) ? 1 : 0)
        + (/\d{2}:\d{2}/.test(champVu) ? 1 : 0);
    const menu = un('#reglages-date');
    const menuVu = menu && menu.classList.contains('visible') ? boite(menu) : null;
    let sousLeDoigt = null;
    if (cadran) {
        const e = document.elementFromPoint((cadran.g + cadran.d) / 2, (cadran.h + cadran.b) / 2);
        sousLeDoigt = !!(e && e.closest('#titre-horloge-boite'));
    }
    return {
        bande: !!boite(un('#bande-haut')),
        heureBande, dateBande, champVu, cadran, colonne, fois,
        cadranSousLeDoigt: sousLeDoigt,
        menu: menuVu,
        menuDansLEcran: !!menuVu && menuVu.g >= 0 && menuVu.d <= window.innerWidth,
        tailleHeure: un('#bande-haut .bh-heure')
            ? Math.round(parseFloat(getComputedStyle(un('#bande-haut .bh-heure')).fontSize)) : -1,
        droiteEnLigne: (un('#project-name-wrapper') || { style: {} }).style.right || '',
        largeur: window.innerWidth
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
    await page.waitForTimeout(220);
}

// Ce que le format bref doit donner aujourd'hui, calculé sans l'application.
const BREF = () => new Date().toLocaleDateString('fr-FR',
    { day: '2-digit', month: '2-digit', year: '2-digit' });
const croisent = (a, b) => !!a && !!b && a.g < b.d && a.d > b.g && a.h < b.b && a.b > b.h;

module.exports = async function (browser) {
    const r = creerRapport('Une seule horloge');

    // =====================================================================
    // DRAPEAU BAISSÉ : RIEN NE CHANGE
    // =====================================================================
    const ancienne = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
    await ancienne.page.waitForTimeout(1500);
    const avant = await ancienne.page.evaluate(VU);
    r.egal('drapeau baissé : pas de bande, la date dans son champ, le cadran dessous',
        { bande: avant.bande, date: avant.champVu, cadran: !!avant.cadran },
        { bande: false, date: BREF(), cadran: true });
    r.egal('l\'heure y est dite une fois', avant.fois, 1);
    r.egal('et le bloc garde la place que lui donne la feuille de style', avant.droiteEnLigne, '');
    // ICI, UNE BARRE POSÉE SUR L'HORLOGE L'A ÉTÉ EXPRÈS : les barres flottent
    // et se rangent à la main. On en pose une sur le cadran, on redemande sa
    // place au bloc : il ne s'écarte pas. S'écarter est le fait de la
    // nouvelle disposition, où la colonne se range d'elle-même à droite.
    const barreDessus = await ancienne.page.evaluate(() => {
        const b = document.getElementById('system-toolbar-main');
        const c = document.getElementById('project-name-wrapper');
        if (!b || !c) return '(introuvable)';
        b.style.left = (window.innerWidth - 130) + 'px';
        b.style.top = '40px';
        if (typeof majPoseDuTitre === 'function') majPoseDuTitre();
        return c.style.right || '';
    });
    r.egal('une barre posée dessus à la main ne le déplace pas', barreDessus, '');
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
    // 1. AU PREMIER DÉMARRAGE : LE CADRAN, ET LUI SEUL
    // ---------------------------------------------------------------------
    const repos = await page.evaluate(VU);
    r.verifie('le cadran à aiguilles est là', !!repos.cadran, JSON.stringify(repos.cadran));
    r.egal('la bande ne répète pas son heure', repos.heureBande, '');
    r.egal('l\'heure est dite une fois', repos.fois, 1);
    r.egal('la date est au format des réglages — bref, par défaut', repos.dateBande, BREF());
    r.verifie('le cadran est sous le doigt, rien ne le couvre', repos.cadranSousLeDoigt === true,
        JSON.stringify(repos.cadran));

    // ---------------------------------------------------------------------
    // 2. UN CLIC SUR LA DATE OUVRE LES RÉGLAGES
    // ---------------------------------------------------------------------
    await cliquer(page, '#bande-haut .bh-date');
    const ouvert = await page.evaluate(VU);
    r.verifie('un clic sur la date de la bande ouvre ses réglages', !!ouvert.menu,
        JSON.stringify(ouvert.menu));
    r.verifie('et le menu tient dans l\'écran', ouvert.menuDansLEcran, JSON.stringify(ouvert.menu));

    // Et au clavier : la date est une cible comme une autre.
    await page.mouse.click(500, 500);
    await page.waitForTimeout(220);
    await page.evaluate(() => {
        const e = document.querySelector('#bande-haut .bh-date');
        if (e) e.focus();
    });
    await page.keyboard.press('Enter');
    await page.waitForTimeout(220);
    const auClavier = await page.evaluate(VU);
    r.verifie('Entrée sur la date les ouvre aussi', !!auClavier.menu, JSON.stringify(auClavier.menu));

    // ---------------------------------------------------------------------
    // 3. « EN CHIFFRES » : LE CADRAN S'EN VA, LA BANDE PREND L'HEURE
    // ---------------------------------------------------------------------
    await cliquer(page, '#reglages-date [data-horloge="chiffres"]');
    const chiffres = await page.evaluate(VU);
    r.egal('en chiffres, il n\'y a plus de cadran', chiffres.cadran, null);
    r.verifie('et c\'est la bande qui donne l\'heure — tout de suite, sans attendre sa relecture',
        /^\d{2}:\d{2}$/.test(chiffres.heureBande), JSON.stringify(chiffres.heureBande));
    r.verifie('assez grosse pour être lue du fond de la salle', chiffres.tailleHeure >= 16,
        chiffres.tailleHeure + 'px');
    r.egal('l\'heure est toujours dite une fois', chiffres.fois, 1);
    r.verifie('le menu resté ouvert tient encore dans l\'écran, bien que le bloc ait rétréci',
        !!chiffres.menu && chiffres.menuDansLEcran, JSON.stringify(chiffres.menu));

    // On referme, et l'on rouvre par L'HEURE cette fois.
    await page.mouse.click(500, 500);
    await page.waitForTimeout(220);
    const ferme = await page.evaluate(VU);
    r.egal('un clic ailleurs referme le menu', ferme.menu, null);
    await cliquer(page, '#bande-haut .bh-heure');
    const parLHeure = await page.evaluate(VU);
    r.verifie('un clic sur l\'heure de la bande les rouvre — sans cadran, c\'est la seule porte',
        !!parLHeure.menu && parLHeure.menuDansLEcran, JSON.stringify(parLHeure.menu));

    // ---------------------------------------------------------------------
    // 4. « AFFICHER L'HEURE » ÉTEINT TOUT, ET RALLUME CE QUI ÉTAIT CHOISI
    // ---------------------------------------------------------------------
    await cliquer(page, '#rd-heure');
    const eteinte = await page.evaluate(VU);
    r.egal('heure éteinte : ni chiffres ni cadran',
        { bande: eteinte.heureBande, cadran: eteinte.cadran, fois: eteinte.fois },
        { bande: '', cadran: null, fois: 0 });
    await cliquer(page, '#rd-heure');

    // ---------------------------------------------------------------------
    // 5. LA DATE SUIT SON FORMAT, ET S'ÉTEINT
    // ---------------------------------------------------------------------
    await cliquer(page, '#reglages-date [data-format="court"]');
    const lettres = await page.evaluate(VU);
    const attendu = await page.evaluate(() => {
        const t = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
        return t.charAt(0).toUpperCase() + t.slice(1);
    });
    r.egal('le format choisi est celui que la bande écrit', lettres.dateBande, attendu);
    await cliquer(page, '#rd-date');
    const sansDate = await page.evaluate(VU);
    r.egal('« afficher la date » éteint, la bande ne l\'écrit plus', sansDate.dateBande, '');
    r.verifie('l\'heure en chiffres reste, elle', /^\d{2}:\d{2}$/.test(sansDate.heureBande),
        JSON.stringify(sansDate.heureBande));
    await cliquer(page, '#rd-date');
    await cliquer(page, '#reglages-date [data-format="bref"]');

    // ---------------------------------------------------------------------
    // 6. « À AIGUILLES » REND LE CADRAN, ET LA BANDE SE TAIT
    // ---------------------------------------------------------------------
    await cliquer(page, '#reglages-date [data-horloge="aiguilles"]');
    await page.mouse.click(500, 500);
    await page.waitForTimeout(220);
    const retour = await page.evaluate(VU);
    r.egal('à aiguilles : le cadran revient, la bande se tait, l\'heure est dite une fois',
        { cadran: !!retour.cadran, bande: retour.heureBande, fois: retour.fois, date: retour.dateBande },
        { cadran: true, bande: '', fois: 1, date: BREF() });
    // Une cible vide au milieu de la bande serait un piège : rien à cliquer.
    const vide = await page.evaluate(() => {
        const e = document.querySelector('#bande-haut .bh-heure');
        return e ? e.getClientRects().length : -1;
    });
    r.egal('l\'heure vide de la bande ne prend aucune place, donc aucun clic', vide, 0);

    // ---------------------------------------------------------------------
    // 7. LE CADRAN NE PASSE PAS DERRIÈRE LA COLONNE
    // ---------------------------------------------------------------------
    await page.evaluate(() => {
        if (typeof window.basculerLaColonneADroite === 'function') window.basculerLaColonneADroite();
    });
    await page.waitForTimeout(700);
    const aDroite = await page.evaluate(VU);
    r.verifie('la colonne est bien passée à droite',
        !!aDroite.colonne && aDroite.colonne.g > aDroite.largeur / 2, JSON.stringify(aDroite.colonne));
    r.verifie('le cadran ne la croise pas', !!aDroite.cadran && !croisent(aDroite.cadran, aDroite.colonne),
        JSON.stringify({ cadran: aDroite.cadran, colonne: aDroite.colonne }));
    r.verifie('il est posé juste à sa gauche',
        !!aDroite.cadran && !!aDroite.colonne && aDroite.cadran.d <= aDroite.colonne.g
            && aDroite.colonne.g - aDroite.cadran.d <= 24,
        JSON.stringify({ cadran: aDroite.cadran, colonne: aDroite.colonne }));
    r.verifie('et il reste sous le doigt', aDroite.cadranSousLeDoigt === true);

    // ET AU CHARGEMENT, QUAND ELLE Y EST DÉJÀ. C'est le cas de tous les
    // jours pour qui l'a rangée à droite une fois : personne ne la bascule,
    // elle arrive là, et le cadran doit s'être écarté sans qu'on y touche.
    //
    // « rechargerApp », et non un « goto » : sur une origine « file:// » le
    // navigateur perd de loin en loin une clé écrite juste avant de
    // recharger — mesuré ici même, deux fois sur quatorze, la colonne
    // revenue à gauche sans que le tableau y soit pour rien. Le harnais sait
    // distinguer cette perte-là d'un réglage que le tableau n'aurait pas écrit.
    await rechargerApp(page);
    await page.waitForFunction(() => !!document.getElementById('bande-haut'), { timeout: 20000 });
    await page.waitForTimeout(1800);
    const auChargement = await page.evaluate(VU);
    r.verifie('rechargée avec la colonne à droite, le cadran s\'est écarté de lui-même',
        !!auChargement.colonne && auChargement.colonne.g > auChargement.largeur / 2
            && !!auChargement.cadran && !croisent(auChargement.cadran, auChargement.colonne)
            && auChargement.cadranSousLeDoigt === true,
        JSON.stringify({ cadran: auChargement.cadran, colonne: auChargement.colonne }));

    // La colonne dépliée est plus large : le cadran recule d'autant.
    await page.evaluate(() => {
        if (typeof window.basculerLaColonneDepliee === 'function') window.basculerLaColonneDepliee();
    });
    await page.waitForTimeout(700);
    const depliee = await page.evaluate(VU);
    r.verifie('dépliée, la colonne s\'élargit et le cadran s\'écarte encore',
        !!depliee.cadran && !croisent(depliee.cadran, depliee.colonne) && depliee.cadranSousLeDoigt === true,
        JSON.stringify({ cadran: depliee.cadran, colonne: depliee.colonne }));
    await page.evaluate(() => {
        if (typeof window.basculerLaColonneDepliee === 'function') window.basculerLaColonneDepliee();
    });
    await page.waitForTimeout(500);

    // Elle repart à gauche : le cadran reprend son coin.
    await page.evaluate(() => {
        if (typeof window.basculerLaColonneADroite === 'function') window.basculerLaColonneADroite();
    });
    await page.waitForTimeout(700);
    const revenu = await page.evaluate(VU);
    r.egal('la colonne repartie à gauche, le cadran reprend son coin', revenu.cadran, repos.cadran);

    // ---------------------------------------------------------------------
    // 8. UNE PLACE CHOISIE PAR L'ENSEIGNANT N'EST PAS REPRISE
    // ---------------------------------------------------------------------
    //
    // On tire le cadran au milieu du tableau, à la souris. Puis la colonne
    // passe à droite et revient : il ne doit pas avoir bougé d'un pixel.
    const prise = await milieuDe(page, '#titre-horloge-boite');
    await page.mouse.move(prise.x, prise.y);
    await page.mouse.down();
    await page.mouse.move(prise.x - 300, prise.y + 200, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(300);
    const pose = await page.evaluate(VU);
    r.verifie('le cadran se déplace à la main',
        !!pose.cadran && !!repos.cadran && pose.cadran.g < repos.cadran.g - 200,
        JSON.stringify(pose.cadran));
    await page.evaluate(() => {
        if (typeof window.basculerLaColonneADroite === 'function') window.basculerLaColonneADroite();
    });
    await page.waitForTimeout(600);
    const tenu = await page.evaluate(VU);
    r.egal('la colonne passe à droite : la place choisie n\'est pas reprise', tenu.cadran, pose.cadran);
    await page.evaluate(() => {
        if (typeof window.basculerLaColonneADroite === 'function') window.basculerLaColonneADroite();
        if (typeof replacerLeTitre === 'function') replacerLeTitre();
    });
    await page.waitForTimeout(500);
    const range = await page.evaluate(VU);
    r.egal('« remettre en haut à droite » le rend à son coin', range.cadran, repos.cadran);

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
