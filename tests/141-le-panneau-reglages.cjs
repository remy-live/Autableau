// LE PANNEAU « RÉGLAGES » — ET LES ONZE QUE J'AVAIS PERDUS
//
//   « N'oublie aucune fonction. »
//
// J'EN AVAIS OUBLIÉ ONZE, ET LA SUITE ÉTAIT VERTE.
//
// Le tiroir des plugins que j'ai caché au commit précédent ne portait pas
// que la grille des quatre-vingt-onze outils : il tenait aussi le panneau
// des réglages — le nom sous chaque outil, le tableau sombre, l'apparence
// des fenêtres, la date, l'encre accrochée, le PDF projeté d'emblée, la
// barre courte, l'astuce du démarrage, et « Composer une barre ». En
// cachant le meuble, je les ai rendus inatteignables. Les sept mille trois
// cent dix vérifications sont passées sans broncher : aucune ne les
// gardait.
//
// C'est en ÉNUMÉRANT la page pour écrire l'audit que je l'ai vu — pas en
// relisant mon code, pas en regardant l'écran. La leçon tient en une
// phrase : une fonction que rien ne mesure est une fonction qu'on peut
// perdre sans s'en apercevoir, et la suite verte ne prouve alors rien.
//
// POURQUOI ICI. Ces réglages ne sont ni une séance, ni un outil qu'on pose,
// ni quelque chose qu'on cherche : ils règlent l'APPLICATION. C'est la
// définition de cette porte, celle qui avait imposé une troisième quand je
// n'en voulais que deux.
const { creerRapport, ouvrirApp, APP_URL } = require('./harness.cjs');

// LES ONZE, NOMMÉES UNE À UNE. Cette liste est le contrat : si l'une
// disparaît du panneau, son contrôle tombe EN LA NOMMANT.
const ONZE = [
    { nom: 'Enregistrer cette interface', source: 'btn-explorer-save' },
    { nom: 'Composer une barre', source: 'btn-composer-barre' },
    { nom: 'Tableau sombre, craie claire', source: 'rp-nuit' },
    { nom: 'Apparence des fenêtres…', source: 'rp-apparence' },
    { nom: 'Le nom sous chaque outil', source: 'rp-libelles' },
    { nom: 'Afficher la date', source: 'rp-date' },
    { nom: 'Barre d’outils courte', source: 'rp-barre-courte' },
    { nom: 'L’encre suit ce qu’elle recouvre', source: 'rp-encre-accrochee' },
    { nom: 'Projeter le PDF dès qu’il arrive', source: 'rp-pdf-en-grand' },
    { nom: 'Une astuce à l’ouverture', source: 'rp-astuces' }
];

module.exports = async function (browser) {
    const r = creerRapport('Le panneau Réglages');
    const { context, page, erreurs } = await ouvrirApp(browser);
    await page.waitForFunction(
        () => document.querySelectorAll('#plugins-grid .btn').length > 20,
        { timeout: 20000 });
    await page.waitForTimeout(1200);

    // =====================================================================
    // DRAPEAU ÉTEINT : LES RÉGLAGES SONT DANS LE TIROIR, COMME AVANT
    // =====================================================================
    const eteint = await page.evaluate((ids) => ({
        panneau: !!document.getElementById('panneau-reglages'),
        presents: ids.filter(id => !!document.getElementById(id)).length,
        dansLeTiroir: ids.filter(id => {
            const b = document.getElementById(id);
            return !!b && !!b.closest('#bar-plugins');
        }).length
    }), ONZE.map(x => x.source));
    r.verifie('drapeau baissé, le panneau n\'existe pas', !eteint.panneau);
    r.egal('les dix réglages sont dans la page', eteint.presents, 10);
    // ET ILS VIVENT BIEN DANS LE TIROIR DES PLUGINS : c'est ce qui explique
    // qu'ils soient partis avec lui.
    r.verifie('et la plupart dans le tiroir des plugins',
        eteint.dansLeTiroir >= 8, String(eteint.dansLeTiroir));

    // =====================================================================
    // DRAPEAU LEVÉ : LA PORTE LES RETROUVE
    // =====================================================================
    await page.goto(APP_URL + '?disposition=nouvelle');
    await page.waitForFunction(
        () => document.querySelectorAll('#plugins-grid .btn').length > 20,
        { timeout: 20000 });
    await page.waitForTimeout(1600);

    const ouverture = await page.evaluate(async () => {
        const porte = document.getElementById('bb-porte-reglages');
        if (!porte) return { porte: false, visible: false, titre: '', groupes: [], pied: '' };
        porte.click();
        await new Promise(k => setTimeout(k, 500));
        const pa = document.getElementById('panneau-reglages');
        return {
            porte: true,
            visible: !!pa && getComputedStyle(pa).display !== 'none',
            titre: pa && pa.querySelector('.fen-tete')
                ? pa.querySelector('.fen-tete').textContent.replace(/\s+/g, ' ').trim() : '',
            groupes: pa ? [...pa.querySelectorAll('.ps-bloc h3')].map(x => x.textContent.trim()) : [],
            entrees: pa ? [...pa.querySelectorAll('.ps-entree')].map(x => x.textContent.trim()) : [],
            rangees: pa
                ? new Set([...pa.querySelectorAll('.ps-bloc')]
                    .map(x => Math.round(x.getBoundingClientRect().top))).size : -1,
            pied: pa && pa.querySelector('.ps-pied') ? pa.querySelector('.ps-pied').textContent : ''
        };
    });
    r.verifie('la porte « Réglages » existe', ouverture.porte);
    r.verifie('et elle ouvre le panneau', ouverture.visible);
    r.verifie('qui porte le même mot que la porte',
        /^Réglages$/.test(ouverture.titre), ouverture.titre);
    // CLOISONNÉ COMME CELUI DE LA SÉANCE : on ne cherche pas « un réglage »,
    // on cherche « quelque chose qui a rapport à l'écran ».
    r.egal('le panneau est cloisonné en quatre domaines nommés',
        ouverture.groupes, ['Les interfaces', 'L’écran', 'Le tableau', 'Au démarrage']);
    r.egal('et les quatre tiennent sur une rangée', ouverture.rangees, 1);
    r.verifie('il dit lui-même qu\'aucun réglage n\'a été retiré',
        /retiré/i.test(ouverture.pied) && /tiroir/i.test(ouverture.pied), ouverture.pied);
    r.egal('il porte les onze entrées', ouverture.entrees.length, 11);

    // =====================================================================
    // UN CONTRÔLE PAR RÉGLAGE RETROUVÉ
    // =====================================================================
    //
    // Comme pour les vingt du panneau « Séance » : un compte de onze entrées
    // se satisferait de onze noms qui ne font rien. On pose un mouchard sur
    // l'original, on appuie sur l'entrée, et l'on regarde si le clic arrive.
    for (const e of ONZE) {
        const arrive = await page.evaluate(async ({ nom, source }) => {
            if (typeof window.ouvrirLesReglages !== 'function') return null;
            window.ouvrirLesReglages();
            await new Promise(k => setTimeout(k, 300));
            const entree = [...document.querySelectorAll('#panneau-reglages .ps-entree')]
                .find(x => x.textContent.trim() === nom);
            const src = document.getElementById(source);
            if (!entree) return 'entrée absente';
            if (!src) return 'original absent';
            let touche = false;
            const espion = (ev) => { touche = true; ev.stopPropagation(); ev.preventDefault(); };
            src.addEventListener('click', espion, true);
            entree.click();
            await new Promise(k => setTimeout(k, 120));
            src.removeEventListener('click', espion, true);
            if (typeof window.fermerLesReglages === 'function') window.fermerLesReglages();
            return touche;
        }, e);
        r.egal('« ' + e.nom + ' » appelle bien ' + e.source, arrive, true);
    }

    // =====================================================================
    // LES INTERFACES ENTRENT POUR DE BON
    // =====================================================================
    //
    // Elles n'étaient atteignables qu'en passant par « Mes tableaux » puis en
    // changeant d'onglet : un chemin de biais, et le contraire de ce qu'on
    // avait décidé — les interfaces sont l'APPLICATION, donc elles sont
    // derrière « Réglages ».
    const interfaces = await page.evaluate(async () => {
        if (typeof window.ouvrirLesReglages !== 'function') return { absent: true };
        window.ouvrirLesReglages();
        await new Promise(k => setTimeout(k, 350));
        const entree = [...document.querySelectorAll('#panneau-reglages .ps-entree')]
            .find(x => /Mes interfaces/.test(x.textContent));
        if (!entree) return { absent: true };
        entree.click();
        await new Promise(k => setTimeout(k, 700));
        const d = document.getElementById('right-drawer');
        const onglet = document.getElementById('tab-interfaces');
        return {
            absent: false,
            ouvert: !!d && d.classList.contains('open'),
            surLesInterfaces: !!onglet && onglet.classList.contains('active'),
            liste: !!document.getElementById('interfaces-container')
        };
    });
    r.verifie('« Mes interfaces » ouvre le tiroir qui les tient',
        !interfaces.absent && interfaces.ouvert, JSON.stringify(interfaces));
    // ET SUR LE BON ONGLET : l'ouvrir sur « Tableaux » obligerait à cliquer
    // une seconde fois, ce qui est exactement le chemin de biais qu'on
    // voulait supprimer.
    r.egal('et directement sur l\'onglet des interfaces',
        interfaces.surLesInterfaces, true);
    r.egal('la liste des interfaces est bien là', interfaces.liste, true);

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
