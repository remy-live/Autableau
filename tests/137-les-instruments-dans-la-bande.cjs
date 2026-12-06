// LES SIX INSTRUMENTS DESCENDENT DANS LA BANDE DU BAS
//
//   « La barre d'outil est tronquée, c'est dommage, intègre les 6 réglages
//     de la barre d'outil dans la barre du bas. »
//
// AIMANT, RÉGLAGES DE L'AIMANT, ZOOM, ZOOM SÉLECTION, TOUT VOIR, LOUPE.
// Ce sont les seuls boutons du tiroir du bas qui ne sont ni des fichiers ni
// des outils qu'on convoque : ils changent la façon dont on TRACE et dont on
// REGARDE. Ils étaient montés dans la colonne, en dessous du stylo — et la
// colonne, sur un écran de portable, ne les portait plus : on les perdait
// par le bas. La maquette validée leur donne une zone à eux dans la bande,
// « Vue », entre la place du document et les portes.
//
// LA FRONTIÈRE CHANGE DE CÔTÉ, ELLE NE DISPARAÎT PAS : les instruments
// forment une zone séparée, qui ne se mêle ni aux épingles (ce qu'on
// convoque) ni aux portes (ce qu'on ouvre). Et la colonne redevient la
// panoplie du professeur, sans rien d'ajouté.
//
// ON COPIE, ON NE DÉPLACE PAS : le tiroir garde ses originaux, et chaque
// copie appelle le sien. D'où les contrôles « le clic arrive à l'original »,
// « l'état suit », « une copie sans original ne paraît pas ».
const { creerRapport, ouvrirApp, APP_URL } = require('./harness.cjs');

const SIX = [
    { cle: 'btn-magnet', nom: 'Aimant' },
    { cle: 'btn-aimant-reglages', nom: 'Réglages de l’aimant' },
    { cle: 'btn-zoom-toggle', nom: 'Zoom' },
    { cle: 'zoom-selection', nom: 'Zoom sélection' },
    { cle: 'btn-voir-tout', nom: 'Tout voir' },
    { cle: 'btn-loupe', nom: 'Loupe' }
];
const DANS_LA_VUE = '#bande-bas .bb-vue';

module.exports = async function (browser) {
    const r = creerRapport('Les instruments dans la bande');
    const { context, page, erreurs } = await ouvrirApp(browser);
    await page.waitForFunction(
        () => document.querySelectorAll('#plugins-grid .btn').length > 20,
        { timeout: 20000 });
    await page.waitForTimeout(2500);

    // =====================================================================
    // DRAPEAU ÉTEINT : RIEN N'EST COPIÉ NULLE PART
    // =====================================================================
    const eteint = await page.evaluate(() => ({
        copies: document.querySelectorAll('.ci-instrument').length,
        tiroir: document.querySelectorAll('#bottom-drawer button').length
    }));
    r.egal('drapeau baissé, aucune copie d\'instrument', eteint.copies, 0);
    r.verifie('et le tiroir du bas a toujours ses boutons',
        eteint.tiroir >= 39, String(eteint.tiroir));

    // =====================================================================
    // DRAPEAU LEVÉ : LES SIX SONT DANS LA ZONE « VUE »
    // =====================================================================
    await page.goto(APP_URL + '?disposition=nouvelle');
    await page.waitForFunction(
        () => document.querySelectorAll('#plugins-grid .btn').length > 20,
        { timeout: 20000 });
    // LA SECONDE ET DEMIE EST VOULUE : c'est le moment où l'arrimage des
    // favoris reconstruit la colonne et rafraîchit la bande. Mesurer avant
    // elle ne prouverait rien.
    await page.waitForTimeout(2500);

    const poses = await page.evaluate((sel) => {
        const vue = document.querySelector(sel);
        if (!vue) return { noms: [], seuls: false, colonne: -1, visibles: [] };
        const boutons = [...vue.querySelectorAll('button.ci-instrument')];
        return {
            noms: boutons.map(x => x.getAttribute('aria-label')),
            // LA ZONE NE PORTE QU'EUX : une épingle glissée là, ou une porte,
            // ferait de « Vue » un fourre-tout.
            seuls: vue.children.length === boutons.length,
            colonne: document.querySelectorAll('#system-toolbar-main .ci-instrument').length,
            // ET ILS SE VOIENT : posés hors de l'écran ou réduits à rien, ils
            // seraient là pour le contrôle et absents pour la main.
            caches: boutons.filter(b => {
                const r = b.getBoundingClientRect();
                return r.width < 16 || r.right > window.innerWidth || r.bottom > window.innerHeight;
            }).map(b => b.dataset.instrument)
        };
    }, DANS_LA_VUE);
    r.egal('les six instruments sont dans la zone « Vue » de la bande, dans l\'ordre',
        poses.noms, SIX.map(x => x.nom));
    r.egal('la zone ne porte qu\'eux', poses.seuls, true);
    r.egal('et la colonne n\'en porte plus aucun : elle redevient celle du professeur',
        poses.colonne, 0);
    r.egal('tous se voient, dans l\'écran', poses.caches, []);

    // =====================================================================
    // UN CONTRÔLE PAR INSTRUMENT : LE CLIC ARRIVE-T-IL À L'ORIGINAL ?
    // =====================================================================
    for (const inst of SIX) {
        const resultat = await page.evaluate(async ([sel, cle]) => {
            const copie = document.querySelector(sel + ' [data-instrument="' + cle + '"]');
            if (!copie) return { copie: false, arrive: false };
            const src = document.getElementById(cle)
                || [...document.querySelectorAll('#bottom-drawer .btn')]
                    .find(x => /Zoom sélection/i.test(x.getAttribute('data-tooltip') || x.title || ''));
            if (!src) return { copie: true, arrive: false, pourquoi: 'original introuvable' };
            let touche = false;
            const espion = (e) => { touche = true; e.stopPropagation(); e.preventDefault(); };
            src.addEventListener('click', espion, true);
            copie.click();
            await new Promise(k => setTimeout(k, 120));
            src.removeEventListener('click', espion, true);
            return { copie: true, arrive: touche };
        }, [DANS_LA_VUE, inst.cle]);
        r.verifie('« ' + inst.nom + ' » appelle bien l\'original',
            resultat.copie && resultat.arrive,
            resultat.copie ? (resultat.pourquoi || 'clic non reçu') : 'copie absente');
    }

    // =====================================================================
    // UNE COPIE NAÎT AVEC L'ÉTAT DE SON ORIGINAL
    // =====================================================================
    //
    // On allume l'aimant d'origine pendant que sa copie n'est pas là, puis on
    // la fait reposer : elle doit naître allumée. Mesurer seulement la SUITE
    // — l'état après un clic — laisserait passer une copie qui naît éteinte
    // et se remet d'accord au premier appui ; or c'est au départ qu'on
    // regarde la bande pour savoir si l'aimant est allumé.
    const naissance = await page.evaluate(async (sel) => {
        const src = document.getElementById('btn-magnet');
        const copie = document.querySelector(sel + ' [data-instrument="btn-magnet"]');
        if (!src || !copie || typeof window.poserLesInstruments !== 'function') return { pret: false };
        const allume = (el) => el.classList.contains('active') || el.classList.contains('actif');
        const parent = src.parentNode, place = src.nextSibling;
        src.remove();
        window.poserLesInstruments();
        const depart = allume(src);
        src.classList.toggle('active', !depart);
        parent.insertBefore(src, place);
        window.poserLesInstruments();
        await new Promise(k => setTimeout(k, 100));
        const neuve = document.querySelector(sel + ' [data-instrument="btn-magnet"]');
        const res = { pret: true, original: allume(src), copie: !!neuve && allume(neuve), neuve: neuve !== copie };
        src.classList.toggle('active', depart);
        await new Promise(k => setTimeout(k, 100));
        return res;
    }, DANS_LA_VUE);
    r.verifie('l\'aimant a pu être retiré puis remis', naissance.pret && naissance.neuve);
    r.egal('la copie reposée naît dans l\'état de son original',
        naissance.copie, naissance.original);

    // UNE COPIE SANS ORIGINAL NE PARAÎT PAS.
    //
    // Un bouton qui ne fait rien est pire qu'un bouton absent : on appuie,
    // rien n'arrive, et l'on croit l'application cassée.
    const orpheline = await page.evaluate(async (sel) => {
        const compte = () => document.querySelectorAll(sel + ' button.ci-instrument').length;
        const src = document.getElementById('btn-zoom-toggle');
        if (!src || typeof window.rafraichirLeBandeauDuBas !== 'function') return { avant: -1, apres: -2 };
        const avant = compte();
        const parent = src.parentNode, place = src.nextSibling;
        src.remove();
        window.rafraichirLeBandeauDuBas();
        await new Promise(k => setTimeout(k, 200));
        const apres = compte();
        const encore = !!document.querySelector(sel + ' [data-instrument="btn-zoom-toggle"]');
        parent.insertBefore(src, place);
        window.rafraichirLeBandeauDuBas();
        await new Promise(k => setTimeout(k, 200));
        return {
            avant, apres, encore, remis: compte(),
            ordre: [...document.querySelectorAll(sel + ' button.ci-instrument')]
                .map(b => b.getAttribute('aria-label'))
        };
    }, DANS_LA_VUE);
    r.egal('six copies quand les six originaux sont là', orpheline.avant, 6);
    r.egal('un original disparu emporte sa copie au rafraîchissement de la bande', orpheline.apres, 5);
    r.egal('et il n\'en reste pas de trace', orpheline.encore, false);
    r.egal('elle revient quand il revient', orpheline.remis, 6);
    r.egal('et à sa place, pas au bout', orpheline.ordre, SIX.map(x => x.nom));

    // =====================================================================
    // L'ÉTAT SUIT L'ORIGINAL
    // =====================================================================
    //
    // Un aimant allumé dont la copie reste éteinte MENT sur ce que fera le
    // prochain trait : on croit dessiner libre et le trait s'accroche.
    const etat = await page.evaluate(async (sel) => {
        const copie = document.querySelector(sel + ' [data-instrument="btn-magnet"]');
        const src = document.getElementById('btn-magnet');
        if (!copie || !src) return {};
        const allume = (el) => el.classList.contains('active') || el.classList.contains('actif');
        const depart = allume(src);
        copie.click();
        await new Promise(k => setTimeout(k, 300));
        const un = { bascule: allume(src) !== depart, pareil: allume(copie) === allume(src) };
        copie.click();
        await new Promise(k => setTimeout(k, 300));
        return { bascule: un.bascule, suitAllume: un.pareil,
                 revenu: allume(src) === depart, suitEteint: allume(copie) === allume(src) };
    }, DANS_LA_VUE);
    r.egal('la copie de l\'aimant bascule bien l\'original', etat.bascule, true);
    r.egal('et elle s\'allume avec lui', etat.suitAllume, true);
    r.egal('un second appui l\'éteint', etat.revenu, true);
    r.egal('et la copie s\'éteint aussi', etat.suitEteint, true);

    // LE ZOOM PORTE UN CHIFFRE, ET LA COPIE LE REPREND. Une copie figée à
    // « 100 % » pendant qu'on travaille à 180 % est un cadran arrêté.
    const chiffre = await page.evaluate(async (sel) => {
        const copie = document.querySelector(sel + ' [data-instrument="btn-zoom-toggle"]');
        const src = document.getElementById('btn-zoom-toggle');
        if (!copie || !src) return { avant: '', apres: '', source: '' };
        const avant = copie.textContent.trim();
        src.textContent = '175 %';
        await new Promise(k => setTimeout(k, 250));
        return { avant, apres: copie.textContent.trim(), source: src.textContent.trim() };
    }, DANS_LA_VUE);
    r.egal('la copie du zoom reprend le chiffre de l\'original', chiffre.apres, chiffre.source);
    r.verifie('et il a bien changé sous nos yeux', chiffre.avant !== chiffre.apres,
        chiffre.avant + ' → ' + chiffre.apres);

    // =====================================================================
    // ILS RESTENT : NI LA COLONNE REBÂTIE, NI LA BANDE RAFRAÎCHIE NE LES
    // EMPORTENT, ET AUCUN RAFRAÎCHISSEMENT NE LES DOUBLE
    // =====================================================================
    const survie = await page.evaluate(async (sel) => {
        const compte = () => document.querySelectorAll(sel + ' button.ci-instrument').length;
        const avant = compte();
        if (typeof renderFloatingToolbars === 'function') renderFloatingToolbars();
        for (let i = 0; i < 3; i++) window.rafraichirLeBandeauDuBas && window.rafraichirLeBandeauDuBas();
        await new Promise(k => setTimeout(k, 500));
        return { avant, apres: compte(),
                 colonne: document.querySelectorAll('#system-toolbar-main .ci-instrument').length };
    }, DANS_LA_VUE);
    r.egal('six instruments avant', survie.avant, 6);
    r.egal('et six après la colonne rebâtie et trois rafraîchissements', survie.apres, 6);
    r.egal('la colonne rebâtie ne les a pas repris', survie.colonne, 0);

    // ET LE TIROIR N'A RIEN PERDU : on copie, on ne vole pas.
    const voles = await page.evaluate(() => ['btn-magnet', 'btn-aimant-reglages', 'btn-zoom-toggle',
        'btn-voir-tout', 'btn-loupe'].filter(id => !document.querySelector('#bottom-drawer #' + id)).length);
    r.egal('le tiroir n\'a perdu aucun original : on copie, on ne vole pas', voles, 0);

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
