// LES SIX INSTRUMENTS REMONTENT DANS LA COLONNE
//
//   « Supprime les tiroirs. »
//
// AIMANT, RÉGLAGES DE L'AIMANT, ZOOM, ZOOM SÉLECTION, TOUT VOIR, LOUPE.
// Ce sont les seuls boutons du tiroir du bas qui ne sont ni des fichiers ni
// des outils qu'on convoque : ils changent la façon dont on TRACE et dont on
// REGARDE. Un aimant n'ouvre rien et ne pose rien ; il modifie le geste en
// cours. Sa place est auprès du stylo et de la gomme, pas derrière une porte.
//
// C'est la troisième issue du partage, et c'est elle qui empêche une porte de
// devenir un fourre-tout : derrière une porte les DONNÉES et les
// DESTINATIONS ; dans la colonne les INSTRUMENTS ; au catalogue ce qu'on va
// CHERCHER. Le contrôle « aucun instrument n'est descendu dans la bande du
// bas » tient cette frontière du côté qui n'avait pas encore été gardé.
//
// ON COPIE, ET ICI LA RAISON EST PARTICULIÈRE.
// La colonne est une barre personnalisée : « renderFloatingToolbars » la
// reconstruit ENTIÈREMENT à chaque rafraîchissement — à l'arrimage des
// favoris une seconde et demie après l'ouverture, au chargement d'une
// interface, à chaque réglage de barre. Y déplacer les boutons d'origine les
// ferait disparaître au premier redessin. Et les ajouter à la liste
// enregistrée modifierait la panoplie du professeur, qui lui appartient et
// qui vaut aussi drapeau baissé.
//
// D'où le contrôle « ils survivent à une reconstruction de la colonne » :
// sans lui, les six s'en iraient au bout d'une seconde et demie, et personne
// ne saurait pourquoi.
const { creerRapport, ouvrirApp, APP_URL } = require('./harness.cjs');

const SIX = [
    { cle: 'btn-magnet', nom: 'Aimant' },
    { cle: 'btn-aimant-reglages', nom: 'Réglages de l’aimant' },
    { cle: 'btn-zoom-toggle', nom: 'Zoom' },
    { cle: 'zoom-selection', nom: 'Zoom sélection' },
    { cle: 'btn-voir-tout', nom: 'Tout voir' },
    { cle: 'btn-loupe', nom: 'Loupe' }
];

module.exports = async function (browser) {
    const r = creerRapport('Les instruments dans la colonne');
    const { context, page, erreurs } = await ouvrirApp(browser);
    await page.waitForFunction(
        () => document.querySelectorAll('#plugins-grid .btn').length > 20,
        { timeout: 20000 });
    // LA SECONDE ET DEMIE EST VOULUE : c'est le moment où l'arrimage des
    // favoris reconstruit la colonne. Mesurer avant elle ne prouverait rien.
    await page.waitForTimeout(2500);

    // =====================================================================
    // DRAPEAU ÉTEINT : LA COLONNE EST CELLE DU PROFESSEUR, INTACTE
    // =====================================================================
    //
    // La panoplie lui appartient. Si le drapeau baissé y ajoutait six
    // boutons, on aurait modifié sa barre sans qu'il l'ait demandé — et la
    // sienne est aussi celle qu'il partage en « interface ».
    const eteint = await page.evaluate(() => {
        const col = document.getElementById('system-toolbar-main');
        return {
            colonne: !!col,
            copies: col ? col.querySelectorAll('.ci-instrument').length : -1,
            tiroir: document.querySelectorAll('#bottom-drawer button').length
        };
    });
    r.verifie('la colonne du professeur existe', eteint.colonne);
    r.egal('drapeau baissé, rien n\'y a été ajouté', eteint.copies, 0);
    r.verifie('et le tiroir du bas a toujours ses boutons',
        eteint.tiroir >= 39, String(eteint.tiroir));

    // =====================================================================
    // DRAPEAU LEVÉ : LES SIX SONT LÀ
    // =====================================================================
    await page.goto(APP_URL + '?disposition=nouvelle');
    await page.waitForFunction(
        () => document.querySelectorAll('#plugins-grid .btn').length > 20,
        { timeout: 20000 });
    await page.waitForTimeout(2500);

    const poses = await page.evaluate(() => {
        const col = document.getElementById('system-toolbar-main');
        if (!col) return { noms: [], trait: false, avantEux: -1 };
        const boutons = [...col.querySelectorAll('button.ci-instrument')];
        const trait = col.querySelector('.ci-trait');
        const enfants = [...col.querySelectorAll('.cwrap > *')];
        return {
            noms: boutons.map(x => x.getAttribute('aria-label')),
            cles: boutons.map(x => x.dataset.instrument),
            trait: !!trait,
            // LE TRAIT EST AVANT EUX, pas au milieu : les instruments venus
            // du tiroir ne se mêlent pas aux outils de tracé comme s'ils
            // étaient du même ordre. Les uns font une marque, les autres
            // règlent comment elle se fait.
            traitAvantEux: !!trait && boutons.length > 0
                && enfants.indexOf(trait) < enfants.indexOf(boutons[0]),
            // Et ils sont les DERNIERS : on ne pousse pas le stylo plus bas
            // pour faire de la place à un réglage.
            enDernier: boutons.length > 0
                && enfants.indexOf(boutons[boutons.length - 1]) === enfants.length - 1
        };
    });
    r.egal('les six instruments sont dans la colonne',
        poses.noms, SIX.map(x => x.nom));
    r.verifie('un trait les sépare des outils de tracé', poses.trait);
    r.verifie('et il est bien avant eux', poses.traitAvantEux);
    r.verifie('ils sont rangés en fin de colonne, sans pousser le stylo',
        poses.enDernier);

    // =====================================================================
    // UN CONTRÔLE PAR INSTRUMENT : LE CLIC ARRIVE-T-IL À L'ORIGINAL ?
    // =====================================================================
    //
    // Comme pour le panneau « Séance » : un compte de six boutons se
    // satisferait de six boutons qui ne font rien. On pose un mouchard sur
    // l'original, on appuie sur la copie, et l'on regarde si le clic arrive.
    for (const inst of SIX) {
        const resultat = await page.evaluate(async (cle) => {
            const copie = document.querySelector(
                '#system-toolbar-main [data-instrument="' + cle + '"]');
            if (!copie) return { copie: false, arrive: false };
            // L'original : par identifiant, ou par son infobulle pour celui
            // des six qui n'en porte pas.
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
        }, inst.cle);
        r.verifie('« ' + inst.nom + ' » appelle bien l\'original',
            resultat.copie && resultat.arrive,
            resultat.copie ? (resultat.pourquoi || 'clic non reçu') : 'copie absente');
    }

    // L'ÉTAT DE DÉPART EST DÉJÀ LE BON, AVANT TOUTE BASCULE.
    //
    // Un sabotage est resté muet : la copie naissait sans l'état de son
    // original, et le premier clic la remettait d'accord. On ne mesurait
    // donc que la SUITE, jamais le DÉPART — or c'est au départ qu'on
    // regarde la colonne pour savoir si l'aimant est allumé.
    const depart = await page.evaluate(() => {
        const nu = (el) => el.className.replace(/\s*ci-instrument\s*/, ' ').replace(/\s+/g, ' ').trim();
        return ['btn-magnet', 'btn-zoom-toggle', 'btn-loupe'].map(cle => {
            const copie = document.querySelector('#system-toolbar-main [data-instrument="' + cle + '"]');
            const src = document.getElementById(cle);
            if (!copie || !src) return cle + ' : absent';
            return nu(copie) === nu(src) ? null : (cle + ' : ' + nu(copie) + ' ≠ ' + nu(src));
        }).filter(Boolean);
    });
    r.egal('dès l\'ouverture, chaque copie porte déjà l\'état de son original',
        depart, []);

    // UNE COPIE SANS ORIGINAL NE PARAÎT PAS.
    //
    // Un bouton qui ne fait rien est pire qu'un bouton absent : on appuie,
    // rien n'arrive, et l'on croit l'application cassée. Second sabotage
    // resté muet — rien ne vérifiait que la copie s'en aille avec son
    // original.
    const orpheline = await page.evaluate(async () => {
        const compte = () => document.querySelectorAll(
            '#system-toolbar-main button.ci-instrument').length;
        const src = document.getElementById('btn-loupe');
        if (!src || typeof renderFloatingToolbars !== 'function') return { avant: -1, apres: -2 };
        const avant = compte();
        const parent = src.parentNode, place = src.nextSibling;
        src.remove();
        renderFloatingToolbars();
        await new Promise(k => setTimeout(k, 500));
        const apres = compte();
        const encore = !!document.querySelector('#system-toolbar-main [data-instrument="btn-loupe"]');
        parent.insertBefore(src, place);
        renderFloatingToolbars();
        await new Promise(k => setTimeout(k, 500));
        return { avant, apres, encore, remis: compte() };
    });
    r.egal('six copies quand les six originaux sont là', orpheline.avant, 6);
    r.egal('un original disparu emporte sa copie avec lui', orpheline.apres, 5);
    r.egal('et il n\'en reste pas de trace en vitrine', orpheline.encore, false);
    r.egal('elle revient quand il revient', orpheline.remis, 6);

    // =====================================================================
    // L'ÉTAT SUIT L'ORIGINAL
    // =====================================================================
    //
    // Un aimant allumé dont la copie reste éteinte MENT sur ce que fera le
    // prochain trait : on croit dessiner libre et le trait s'accroche. C'est
    // le genre de mensonge qui se paie en plein cours, devant la classe.
    const etat = await page.evaluate(async () => {
        const copie = document.querySelector('#system-toolbar-main [data-instrument="btn-magnet"]');
        const src = document.getElementById('btn-magnet');
        if (!copie || !src) return { suitAllume: null, suitEteint: null };
        const nu = (el) => el.className.replace(/\s*ci-instrument\s*/, ' ').replace(/\s+/g, ' ').trim();
        const depart = src.classList.contains('active');
        copie.click();
        await new Promise(k => setTimeout(k, 300));
        const apres1 = { bascule: src.classList.contains('active') !== depart, pareil: nu(copie) === nu(src) };
        copie.click();
        await new Promise(k => setTimeout(k, 300));
        const apres2 = { revenu: src.classList.contains('active') === depart, pareil: nu(copie) === nu(src) };
        return { bascule: apres1.bascule, suitAllume: apres1.pareil,
                 revenu: apres2.revenu, suitEteint: apres2.pareil };
    });
    r.egal('la copie de l\'aimant bascule bien l\'original', etat.bascule, true);
    r.egal('et elle s\'allume avec lui', etat.suitAllume, true);
    r.egal('un second appui l\'éteint', etat.revenu, true);
    r.egal('et la copie s\'éteint aussi', etat.suitEteint, true);

    // LE ZOOM PORTE UN CHIFFRE, ET LA COPIE LE REPREND. Une copie figée à
    // « 100 % » pendant qu'on travaille à 180 % est un cadran arrêté.
    const chiffre = await page.evaluate(async () => {
        const copie = document.querySelector('#system-toolbar-main [data-instrument="btn-zoom-toggle"]');
        const src = document.getElementById('btn-zoom-toggle');
        if (!copie || !src) return { avant: '', apres: '', source: '' };
        const avant = copie.textContent.trim();
        src.textContent = '175 %';
        await new Promise(k => setTimeout(k, 250));
        const apres = copie.textContent.trim();
        return { avant, apres, source: src.textContent.trim() };
    });
    r.egal('la copie du zoom reprend le chiffre de l\'original',
        chiffre.apres, chiffre.source);
    r.verifie('et il a bien changé sous nos yeux', chiffre.avant !== chiffre.apres,
        chiffre.avant + ' → ' + chiffre.apres);

    // =====================================================================
    // ILS SURVIVENT À UNE RECONSTRUCTION DE LA COLONNE
    // =====================================================================
    //
    // C'est le contrôle qui justifie toute la mécanique. « renderFloatingToolbars »
    // refait la colonne de zéro : sans la repose automatique, les six
    // instruments s'en iraient une seconde et demie après l'ouverture, et
    // personne ne saurait pourquoi.
    const survie = await page.evaluate(async () => {
        const compte = () => document.querySelectorAll(
            '#system-toolbar-main button.ci-instrument').length;
        const avant = compte();
        if (typeof renderFloatingToolbars !== 'function') return { avant, apres: -1 };
        renderFloatingToolbars();
        await new Promise(k => setTimeout(k, 500));
        return { avant, apres: compte() };
    });
    r.egal('six instruments avant la reconstruction', survie.avant, 6);
    r.egal('et six après : ils se reposent tout seuls', survie.apres, 6);

    // =====================================================================
    // LA FRONTIÈRE, TENUE DE L'AUTRE CÔTÉ
    // =====================================================================
    //
    // On a déjà interdit aux rubriques de descendre dans la bande. Voici la
    // réciproque : un INSTRUMENT ne descend pas non plus dans la bande du
    // bas, qui porte les gestes sur le contenu et les portes. Sans quoi la
    // bande redeviendrait ce qu'on a passé trois commits à défaire : une
    // barre d'outils de plus.
    const frontiere = await page.evaluate(() => {
        const bande = document.getElementById('bande-bas');
        if (!bande) return { dansLaBande: -1, volés: -1 };
        return {
            dansLaBande: bande.querySelectorAll('.ci-instrument').length,
            // ET LE TIROIR N'A RIEN PERDU : on copie, on ne vole pas. Tant
            // que les originaux sont là, les deux chemins commandent les
            // mêmes boutons.
            volés: ['btn-magnet', 'btn-aimant-reglages', 'btn-zoom-toggle',
                    'btn-voir-tout', 'btn-loupe']
                .filter(id => !document.querySelector('#bottom-drawer #' + id)).length
        };
    });
    r.egal('aucun instrument n\'est descendu dans la bande du bas',
        frontiere.dansLaBande, 0);
    r.egal('et le tiroir n\'a perdu aucun original : on copie, on ne vole pas',
        frontiere.volés, 0);

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
