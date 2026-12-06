// UNE SEULE PORTE OUVERTE À LA FOIS
//
//   « Quand je clique sur réglage, séance ne se ferme pas, il s'ouvre comme
//     des modales, est-ce bien ? »
//
// Non, et ce n'est pas une question de goût.
//
// « Séance » et « Réglages » sont deux PORTES sur la même étagère : on n'en
// veut qu'une ouverte. Deux panneaux empilés, c'est le tiroir qu'on vient de
// supprimer, en pire — on ne sait plus lequel répond au clic.
//
// MAIS CE NE SONT PAS DES MODALES, ET ELLES NE DOIVENT PAS LE DEVENIR.
//
// Une modale BLOQUE le tableau : tant qu'elle est là, on ne peut rien faire
// d'autre, et c'est précisément pour cela qu'elle n'a qu'une sortie. Ces
// panneaux-là se posent DEVANT le tableau sans l'empêcher de vivre. C'est ce
// qui leur impose TROIS sorties, là où une modale n'en a qu'une :
//
//   — l'autre porte, parce qu'on change d'avis en chemin ;
//   — la touche d'échappement, parce qu'elle est le réflexe ;
//   — le tableau lui-même, parce que le geste suivant est un trait.
//
// ET LA TROISIÈME EST LA PLUS DÉLICATE. Fermer sur un geste au tableau ne
// doit PAS avaler ce geste : le trait que l'enseignant commence doit se
// tracer. Un panneau qui obligerait à un premier clic pour se ranger puis à
// un second pour écrire serait exactement la modale qu'on refuse d'être —
// avec, en plus, la lenteur. C'est la plainte « on ne peut pas écrire » qui
// reviendrait par la fenêtre.
const { creerRapport, ouvrirApp, APP_URL } = require('./harness.cjs');

const ETAT = () => {
    const vu = (id) => {
        const e = document.getElementById(id);
        return !!e && getComputedStyle(e).display !== 'none'
            && e.getBoundingClientRect().width > 0;
    };
    return { seance: vu('panneau-seance'), reglages: vu('panneau-reglages') };
};

module.exports = async function (browser) {
    const r = creerRapport('Une seule porte ouverte');
    const { context, page, erreurs } = await ouvrirApp(browser);
    await page.goto(APP_URL + '?disposition=nouvelle');
    await page.waitForFunction(
        () => document.querySelectorAll('#plugins-grid .btn').length > 20,
        { timeout: 20000 });
    await page.waitForTimeout(1400);

    // =====================================================================
    // L'AUTRE PORTE FERME CELLE QUI ÉTAIT OUVERTE
    // =====================================================================
    const parLesPortes = await page.evaluate(async () => {
        const out = {};
        const clic = async (id) => {
            const b = document.getElementById(id);
            if (!b) return false;
            b.click();
            await new Promise(k => setTimeout(k, 350));
            return true;
        };
        const vu = (id) => {
            const e = document.getElementById(id);
            return !!e && getComputedStyle(e).display !== 'none'
                && e.getBoundingClientRect().width > 0;
        };
        out.portes = await clic('bb-porte-seance');
        out.seanceSeule = [vu('panneau-seance'), vu('panneau-reglages')];
        await clic('bb-porte-reglages');
        out.reglagesSeuls = [vu('panneau-seance'), vu('panneau-reglages')];
        await clic('bb-porte-seance');
        out.retourSeance = [vu('panneau-seance'), vu('panneau-reglages')];
        return out;
    });
    r.verifie('les deux portes de la bande existent', parLesPortes.portes);
    r.egal('« Séance » ouvre son panneau, et lui seul',
        parLesPortes.seanceSeule, [true, false]);
    r.egal('« Réglages » ouvre le sien ET FERME « Séance »',
        parLesPortes.reglagesSeuls, [false, true]);
    r.egal('et dans l\'autre sens aussi',
        parLesPortes.retourSeance, [true, false]);

    // =====================================================================
    // ÉCHAP FERME CELUI QUI EST OUVERT
    // =====================================================================
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    const apresEchap = await page.evaluate(ETAT);
    r.egal('Échap ferme le panneau ouvert',
        [apresEchap.seance, apresEchap.reglages], [false, false]);

    // =====================================================================
    // UN GESTE AU TABLEAU LE FERME — ET LE GESTE SE TRACE QUAND MÊME
    // =====================================================================
    //
    // C'est LE contrôle du chapitre. On ouvre le panneau, on trace un trait
    // sur le tableau, et l'on veut DEUX choses à la fois : le panneau rangé,
    // et le trait tracé. Si l'un des deux manque, le panneau est devenu une
    // modale sans le dire.
    // LE CRAYON D'ABORD. L'outil de départ est le pointeur, qui ne trace
    // rien : mon premier contrôle mesurait donc un trait qui n'avait aucune
    // raison d'exister, et accusait le panneau de l'avoir avalé. On prend le
    // crayon par sa touche — « C » —, c'est-à-dire par le geste de
    // l'enseignant et non par une variable interne.
    await page.keyboard.press('c');
    await page.waitForTimeout(200);
    const leCrayon = await page.evaluate(() => (typeof mode !== 'undefined') ? mode : '?');
    r.egal('le crayon est en main', leCrayon, 'freehand');

    const avecLeTrait = await page.evaluate(() => {
        window.ouvrirLaSeance();
        // « freehands » est la liste des tracés libres : c'est là que tombe un
        // trait fait à la main. Mesuré — j'avais d'abord compté une liste qui
        // n'existe pas dans ce fichier, et le contrôle disait « -1 » au lieu
        // de tomber sur le fond. Un contrôle qui se trompe de nom ne garde
        // rien, et il a l'air de garder quelque chose.
        return { ouvert: true, traitsAvant: (typeof freehands !== 'undefined'
            && Array.isArray(freehands)) ? freehands.length : -1 };
    });
    r.verifie('on sait compter les traits du tableau',
        avecLeTrait.traitsAvant >= 0, String(avecLeTrait.traitsAvant));

    // Un trait franc, loin du panneau et loin des deux bandes : en haut à
    // gauche du tableau, sous le bandeau du haut et à droite de la colonne.
    await page.mouse.move(420, 200);
    await page.mouse.down();
    await page.mouse.move(520, 260, { steps: 8 });
    await page.mouse.move(620, 220, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(350);

    const apresLeTrait = await page.evaluate(() => {
        const e = (id) => {
            const x = document.getElementById(id);
            return !!x && getComputedStyle(x).display !== 'none'
                && x.getBoundingClientRect().width > 0;
        };
        return {
            seance: e('panneau-seance'), reglages: e('panneau-reglages'),
            traits: (typeof freehands !== 'undefined' && Array.isArray(freehands))
                ? freehands.length : -1
        };
    });
    r.egal('le geste au tableau range le panneau',
        [apresLeTrait.seance, apresLeTrait.reglages], [false, false]);
    r.verifie('ET LE TRAIT S\'EST TRACÉ : le panneau n\'avale pas le geste',
        apresLeTrait.traits > avecLeTrait.traitsAvant,
        avecLeTrait.traitsAvant + ' → ' + apresLeTrait.traits);

    // =====================================================================
    // UN CLIC DANS LE PANNEAU NE LE FERME PAS
    // =====================================================================
    //
    // La sortie par le tableau ne doit pas se déclencher sur le panneau
    // lui-même : on y lit des noms, on y passe la souris, on hésite.
    const dedans = await page.evaluate(async () => {
        window.ouvrirLesReglages();
        await new Promise(k => setTimeout(k, 300));
        const p = document.getElementById('panneau-reglages');
        const titre = p.querySelector('.ps-bloc h3');
        titre.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        // ET L'ON RELÂCHE : un appui jamais relâché laisse un glisser en
        // cours, et le panneau suivait ensuite la souris jusque sur sa porte.
        titre.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
        await new Promise(k => setTimeout(k, 250));
        return getComputedStyle(p).display !== 'none'
            && p.getBoundingClientRect().width > 0;
    });
    r.egal('un appui sur un titre de cloison ne ferme pas le panneau',
        dedans, true);

    // =====================================================================
    // UN APPUI AILLEURS LE FERME — PAS SEULEMENT SUR LE TABLEAU
    // =====================================================================
    //
    //   « Quand on clique sur Séance, logiquement si on clique ailleurs ça
    //     devrait fermer Séance. »
    //
    // La bande du bas, la colonne des outils, la bande du haut : le panneau
    // restait ouvert. On appuie à chacun de ces endroits et l'on regarde.
    const ailleurs = await page.evaluate(async () => {
        const ouvert = (id) => {
            const p = document.getElementById(id);
            return !!p && getComputedStyle(p).display !== 'none' && p.getBoundingClientRect().width > 0;
        };
        const appui = async (el) => {
            if (!el) return 'absent';
            window.ouvrirLaSeance();
            await new Promise(k => setTimeout(k, 200));
            if (!ouvert('panneau-seance')) return 'pas ouvert';
            el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
            el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
            await new Promise(k => setTimeout(k, 200));
            return ouvert('panneau-seance') ? 'resté' : 'fermé';
        };
        return {
            bandeBas: await appui(document.querySelector('#bande-bas .bb-vue') || document.getElementById('bande-bas')),
            colonne: await appui(document.querySelector('#system-toolbar-main button')),
            bandeHaut: await appui(document.getElementById('bande-haut'))
        };
    });
    r.egal('un appui dans la bande du bas, dans la colonne ou en haut le range',
        ailleurs, { bandeBas: 'fermé', colonne: 'fermé', bandeHaut: 'fermé' });

    // MAIS LA PORTE DÉCIDE SEULE. Si son appui fermait le panneau, son clic
    // le rouvrirait aussitôt : la porte ne pourrait jamais le ranger. On
    // passe par la souris, pour que l'appui ET le clic arrivent, dans
    // l'ordre où la main les donne.
    const porte = async (id) => page.evaluate((id) => {
        const b = document.getElementById(id);
        if (!b) return null;
        const r = b.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }, id);
    const estOuvert = (id) => page.evaluate((id) => {
        const p = document.getElementById(id);
        return !!p && getComputedStyle(p).display !== 'none' && p.getBoundingClientRect().width > 0;
    }, id);
    for (const [bouton, panneau, nom] of [['bb-porte-seance', 'panneau-seance', 'Séance'],
                                          ['bb-porte-reglages', 'panneau-reglages', 'Réglages']]) {
        await page.evaluate(() => { window.fermerLaSeance(); window.fermerLesReglages(); });
        const ou = await porte(bouton);
        r.verifie('la porte « ' + nom + ' » est dans la bande', !!ou);
        if (!ou) continue;
        const vu = [], sous = [];
        for (let i = 0; i < 3; i++) {
            // CE QU'IL Y A SOUS LE DOIGT, pour que l'échec dise qui a reçu
            // l'appui si ce n'est pas la porte.
            sous.push(await page.evaluate(([x, y]) => {
                const e = document.elementFromPoint(x, y);
                const b = e && e.closest('button, [id]');
                return b ? (b.id || b.className) : '(rien)';
            }, [ou.x, ou.y]));
            await page.mouse.click(ou.x, ou.y);
            await page.waitForTimeout(250);
            vu.push(await estOuvert(panneau));
        }
        r.egal('« ' + nom + ' » ouvre, referme, rouvre', vu, [true, false, true],
            'sous le doigt : ' + sous.join(' · '));
    }
    await page.evaluate(() => window.fermerLesReglages());
    await page.evaluate(() => window.fermerLaSeance());

    // =====================================================================
    // DRAPEAU BAISSÉ, RIEN DE TOUT CELA N'EXISTE
    // =====================================================================
    await page.goto(APP_URL);
    await page.waitForFunction(
        () => document.querySelectorAll('#plugins-grid .btn').length > 20,
        { timeout: 20000 });
    await page.waitForTimeout(1200);
    const eteint = await page.evaluate(() => ({
        seance: !!document.getElementById('panneau-seance'),
        reglages: !!document.getElementById('panneau-reglages')
    }));
    r.egal('drapeau baissé, les deux panneaux n\'existent pas',
        [eteint.seance, eteint.reglages], [false, false]);

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
