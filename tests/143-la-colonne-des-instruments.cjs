// LA COLONNE DES INSTRUMENTS : DÉPLIÉE, EN DEUX, ET À DROITE
//
//   « Et surtout la barre d'outil à gauche, tu peux me montrer ce que tu
//     voulais en faire. »
//
// Les trois états n'ont pas le même poids, et c'est le troisième qui
// justifie les deux autres.
//
// DÉPLIÉE — chaque instrument porte son nom. C'est l'état des premières
// semaines, et celui d'un collègue à qui l'on prête le tableau. On le
// replie quand les dessins suffisent. Le nom est DÉRIVÉ de l'étiquette,
// jamais recopié : aucun des boutons de la colonne ne porte de
// « data-libelle », et écrire ici vingt-neuf noms à la main, c'est se
// condamner à en oublier un le jour où l'on ajoute un outil. On coupe donc
// au premier séparateur — « Sélectionner / Déplacer (Pointeur) » devient
// « Sélectionner » — et l'on tronque à vingt caractères, parce qu'une
// colonne qui s'élargit sans fin mange le tableau qu'elle sert.
//
// EN DEUX COLONNES — c'est le réglage de la barre elle-même, « --toolbar-cols ».
// On ne l'a pas réécrit : le panneau des Réglages ouvre celui de la barre.
// Un second chemin vers le même réglage, c'est deux vérités.
//
// À DROITE — et c'est le seul qui compte vraiment. Un enseignant gaucher
// écrit au tableau en masquant de son corps tout ce qui est à sa gauche :
// il perd la colonne au moment précis où il s'en sert. C'est la seule
// disposition de l'application qui dépende de LA PERSONNE et non de la
// salle, et elle ne coûte qu'un réglage.
//
// CE QUE CE CHAPITRE GARDE AVANT TOUT : LE RETOUR.
//
// Mesuré avant d'écrire une ligne de contrôle : on passait à droite, on
// revenait, la classe tombait, les icônes revenaient — et la colonne
// RESTAIT collée au bord droit, parce que « left » est écrit en pixels par
// « renderFloatingToolbar » et que personne ne le reposait. Un réglage
// qu'on essaie et qu'on défait doit rendre le tableau tel qu'on l'avait
// trouvé ; sinon on n'ose plus l'essayer, et un réglage qu'on n'ose pas
// essayer n'existe pas. C'est le seul vrai défaut que la mesure a trouvé
// ici, et il n'aurait tenu dans aucun contrôle écrit d'avance.
const { creerRapport, ouvrirApp, rechargerApp, APP_URL } = require('./harness.cjs');

// Ce qu'on lit à chaque état. On mesure la GÉOMÉTRIE — la place et la
// largeur rendues — et non les classes seules : une classe posée sur un
// corps dont le CSS ne suit pas ne déplace rien, et c'est exactement
// l'erreur qu'on a commise trois fois cette nuit.
const VU = () => {
    const t = document.getElementById('system-toolbar-main');
    if (!t) return { barre: null };
    const r = t.getBoundingClientRect();
    const w = t.querySelector('.cwrap');
    const btns = w ? [...w.querySelectorAll('button')] : [];
    const groupe = document.querySelector('#bande-bas .bb-groupe');
    return {
        depliee: document.body.classList.contains('colonne-depliee'),
        aDroite: document.body.classList.contains('colonne-a-droite'),
        gauche: Math.round(r.left),
        droite: Math.round(r.right),
        largeur: Math.round(r.width),
        ecran: window.innerWidth,
        colonnes: w ? getComputedStyle(w).gridTemplateColumns.split(' ').length : 0,
        boutons: btns.length,
        sansNom: btns.filter(b => !b.dataset.nomColonne).length,
        trop: btns.filter(b => (b.dataset.nomColonne || '').length > 20)
            .map(b => b.dataset.nomColonne),
        premiers: btns.slice(0, 3).map(b => b.dataset.nomColonne || ''),
        // La bande du bas commence là où la colonne s'arrête : si la colonne
        // change de bord, la bande doit reprendre le sien.
        bandeDepart: groupe ? Math.round(groupe.getBoundingClientRect().left) : null,
        bas: Math.round(r.bottom),
        bandeHaut: document.getElementById('bande-bas')
            ? Math.round(document.getElementById('bande-bas').getBoundingClientRect().top) : null
    };
};

const entrees = () => [...document.querySelectorAll('#panneau-reglages .ps-entree')]
    .map(e => ({ nom: e.textContent.trim(), pour: e.dataset.pour, allume: e.classList.contains('ps-allume') }));

module.exports = async function (browser) {
    const r = creerRapport('La colonne des instruments');
    const { context, page, erreurs } = await ouvrirApp(browser);
    await page.waitForFunction(
        () => document.querySelectorAll('#plugins-grid .btn').length > 20,
        { timeout: 20000 });
    await page.waitForTimeout(1000);

    // =====================================================================
    // DRAPEAU ÉTEINT : LA COLONNE EST CELLE D'AUJOURD'HUI
    // =====================================================================
    //
    // Cent quarante-deux chapitres tournent drapeau baissé. Les trois états
    // sont derrière le drapeau, et l'application de ceux qui ne demandent
    // rien ne bouge pas d'un pixel.
    const eteint = await page.evaluate(() => {
        const avant = (() => {
            const t = document.getElementById('system-toolbar-main');
            return t ? Math.round(t.getBoundingClientRect().left) : null;
        })();
        if (window.basculerLaColonneDepliee) window.basculerLaColonneDepliee();
        if (window.basculerLaColonneADroite) window.basculerLaColonneADroite();
        const t = document.getElementById('system-toolbar-main');
        return {
            avant,
            apres: t ? Math.round(t.getBoundingClientRect().left) : null,
            classes: [...document.body.classList].filter(c => c.indexOf('colonne-') === 0),
            nomsPoses: t ? [...t.querySelectorAll('.cwrap > button')]
                .filter(b => b.dataset.nomColonne).length : -1,
            rangeDepliee: localStorage.getItem('au_tableau_colonne_depliee'),
            rangeDroite: localStorage.getItem('au_tableau_colonne_a_droite')
        };
    });
    r.egal('drapeau baissé, aucune classe de colonne sur le corps',
        eteint.classes, []);
    r.egal('la colonne n\'a pas bougé', eteint.apres, eteint.avant);
    r.egal('et aucun nom n\'a été posé sur ses boutons', eteint.nomsPoses, 0);
    // ET RIEN N'EST PARTI EN MÉMOIRE. C'est le contrôle qui a trouvé le
    // défaut : la préférence s'écrivait quand même, et ressuscitait au
    // premier passage dans la nouvelle disposition — réglée par personne.
    r.egal('et rien n\'a été écrit en mémoire',
        [eteint.rangeDepliee, eteint.rangeDroite], [null, null]);

    // =====================================================================
    // DRAPEAU LEVÉ : L'ÉTAT DE DÉPART
    // =====================================================================
    await page.goto(APP_URL + '?disposition=nouvelle');
    await page.waitForFunction(
        () => document.querySelectorAll('#plugins-grid .btn').length > 20,
        { timeout: 20000 });
    await page.waitForTimeout(1400);

    const depart = await page.evaluate(VU);
    r.verifie('la colonne existe', depart.barre !== null);
    r.egal('au départ elle n\'est ni dépliée ni à droite',
        [depart.depliee, depart.aDroite], [false, false]);
    r.verifie('elle est du côté gauche', depart.gauche < depart.ecran / 3,
        'gauche=' + depart.gauche);
    r.egal('elle porte deux colonnes d\'icônes', depart.colonnes, 2);
    r.verifie('elle tient au moins quinze instruments', depart.boutons >= 15,
        'boutons=' + depart.boutons);

    // =====================================================================
    // LES NOMS SONT DÉRIVÉS, ET ILS LE SONT DÈS LE DÉPART
    // =====================================================================
    //
    // On les pose même replié : la colonne se reconstruit entièrement à
    // chaque « renderFloatingToolbars », et des noms posés seulement au
    // moment du dépliage partiraient avec elle au premier rangement.
    r.egal('aucun bouton de la colonne n\'est sans nom', depart.sansNom, 0);
    r.egal('et aucun nom ne dépasse vingt caractères', depart.trop, []);
    r.egal('le nom est coupé au premier séparateur',
        depart.premiers, ['Annuler', 'Refaire', 'Sélectionner']);

    // =====================================================================
    // DÉPLIÉE : UNE SEULE COLONNE, ET ELLE S'ÉLARGIT VRAIMENT
    // =====================================================================
    await page.evaluate(() => window.basculerLaColonneDepliee());
    await page.waitForTimeout(400);
    const depliee = await page.evaluate(VU);
    r.egal('dépliée, le corps le dit', depliee.depliee, true);
    r.egal('une seule colonne quand les noms sont là', depliee.colonnes, 1);
    r.verifie('et la barre s\'est vraiment élargie',
        depliee.largeur > depart.largeur + 50,
        depart.largeur + ' → ' + depliee.largeur);
    r.verifie('la barre reste plus étroite que le quart de l\'écran',
        depliee.largeur < depliee.ecran / 4,
        'largeur=' + depliee.largeur);
    r.egal('elle n\'a perdu aucun instrument en se dépliant',
        depliee.boutons, depart.boutons);
    // LA BANDE NE S'ÉCARTE PLUS : LA COLONNE S'ARRÊTE AU-DESSUS D'ELLE.
    //
    // Ce contrôle disait « la bande s'écarte de la colonne élargie ». C'était
    // vrai parce que la colonne des noms descendait JUSQU'À la bande — et
    // au-delà : « quand on met les noms dans la colonne, on n'a pas accès aux
    // éléments du bas ». Elle se borne maintenant au-dessus de la bande et
    // défile (chapitre 178). La bande, elle, ne s'écarte que d'une barre qui
    // descend jusqu'à elle : la règle n'a pas changé, c'est la colonne qui ne
    // la déclenche plus. On garde donc les deux moitiés de la vérité : la
    // colonne ne passe pas sous la bande, et la bande garde sa largeur.
    r.verifie('dépliée, la colonne s\'arrête au-dessus de la bande du bas',
        depliee.bas <= depliee.bandeHaut, depliee.bas + ' / ' + depliee.bandeHaut);
    r.egal('et la bande garde donc toute sa largeur',
        depliee.bandeDepart, depart.bandeDepart);

    // Le nom RENDU, et non l'attribut : « content: attr(...) » peut être
    // écrit sans que rien ne s'affiche si la règle ne s'applique pas.
    //
    // ET LE PREMIER BOUTON VISIBLE, NON LE PREMIER TOUT COURT.
    //
    // Ce contrôle prenait « .cwrap > button » en tête de liste, et mesurait
    // sa largeur. Depuis qu'« annuler » et « refaire » sont descendus dans la
    // bande, les deux premiers de la colonne sont MASQUÉS — ils y vivent
    // encore, ce sont les originaux que la bande appelle, mais ils ne
    // s'affichent plus. Le contrôle mesurait donc une largeur de zéro et
    // accusait le dépliage de ne pas faire la place du nom.
    //
    // Un contrôle qui prend « le premier » prend ce que la mise en page lui
    // donne ; celui-ci doit prendre le premier qu'on VOIT, puisque c'est de
    // ce qu'on voit qu'il parle.
    const nomRendu = await page.evaluate(() => {
        const b = [...document.querySelectorAll('#system-toolbar-main .cwrap > button')]
            .find(x => getComputedStyle(x).display !== 'none'
                && x.getBoundingClientRect().width > 2);
        if (!b) return { contenu: '(aucun bouton visible)', largeurBouton: -1, nom: '' };
        const ap = getComputedStyle(b, '::after');
        return { contenu: ap.content, nom: b.dataset.nomColonne || '',
                 largeurBouton: Math.round(b.getBoundingClientRect().width) };
    });
    r.verifie('le nom est bel et bien dessiné à côté de l\'icône',
        nomRendu.nom !== '' && nomRendu.contenu.indexOf(nomRendu.nom) >= 0,
        nomRendu.nom + ' / ' + nomRendu.contenu);
    r.verifie('et le bouton fait la place du nom',
        nomRendu.largeurBouton > 120, 'bouton=' + nomRendu.largeurBouton);

    // AUCUN NOM N'EST COUPÉ DEUX FOIS.
    //
    // Trouvé par un sabotage muet : la place donnée au nom était un nombre
    // choisi à la main — 118 pixels — tandis que le code coupe à vingt
    // CARACTÈRES. « Flèche courbe et ca… », déjà tronqué par le code, faisait
    // 122 pixels : le CSS le recoupait, et l'on lisait « Flèche courbe et c… ».
    // Deux règles de troncature qui ne se parlent pas en font toujours une de
    // trop. On mesure donc le texte RENDU contre la place qu'on lui donne.
    const rognes = await page.evaluate(() => {
        const btns = [...document.querySelectorAll('#system-toolbar-main .cwrap > button')];
        const ap = getComputedStyle(btns[0], '::after');
        const place = parseFloat(ap.maxWidth);
        const ctx = document.createElement('canvas').getContext('2d');
        ctx.font = ap.fontWeight + ' ' + ap.fontSize + ' ' + ap.fontFamily;
        return {
            place,
            trop: btns.map(b => b.dataset.nomColonne || '').filter(Boolean)
                .filter(n => ctx.measureText(n).width > place)
        };
    });
    r.verifie('la place du nom est bien définie', rognes.place > 0, String(rognes.place));
    r.egal('et aucun nom n\'est rogné par elle', rognes.trop, []);

    // =====================================================================
    // À DROITE : POUR UN GAUCHER
    // =====================================================================
    await page.evaluate(() => window.basculerLaColonneADroite());
    await page.waitForTimeout(400);
    const aDroite = await page.evaluate(VU);
    r.egal('à droite, le corps le dit', aDroite.aDroite, true);
    r.verifie('la colonne est passée de l\'autre côté',
        aDroite.gauche > aDroite.ecran / 2,
        'gauche=' + aDroite.gauche);
    r.verifie('elle reste entièrement dans l\'écran',
        aDroite.droite <= aDroite.ecran && aDroite.gauche >= 0,
        aDroite.gauche + '→' + aDroite.droite + ' / ' + aDroite.ecran);
    r.egal('elle garde ses noms et sa largeur',
        [aDroite.depliee, aDroite.largeur], [true, depliee.largeur]);
    r.verifie('et la bande du bas reprend le bord gauche',
        aDroite.bandeDepart < 60, 'départ=' + aDroite.bandeDepart);

    // =====================================================================
    // LES DEUX ÉTATS SURVIVENT À LA FERMETURE DU NAVIGATEUR
    // =====================================================================
    //
    // Un gaucher ne doit pas remettre sa colonne à droite chaque matin.
    // Par le harnais : une clé écrite juste avant de recharger se perd de
    // loin en loin sur « file:// » — la suite complète l'a vu ici, les deux
    // états revenant d'usine. Il rend ce que l'application avait écrit.
    await rechargerApp(page);
    await page.waitForTimeout(1000);
    const apresRecharge = await page.evaluate(VU);
    r.egal('après rechargement, les deux états sont toujours là',
        [apresRecharge.depliee, apresRecharge.aDroite], [true, true]);
    r.verifie('et la colonne est toujours à droite',
        apresRecharge.gauche > apresRecharge.ecran / 2,
        'gauche=' + apresRecharge.gauche);
    r.egal('avec la même largeur qu\'avant',
        apresRecharge.largeur, aDroite.largeur);

    // =====================================================================
    // LE RETOUR — LE CONTRÔLE QUI A TROUVÉ LE DÉFAUT
    // =====================================================================
    //
    // On défait les deux réglages, et le tableau doit être EXACTEMENT celui
    // du départ : la place, la largeur, le nombre de colonnes, et le départ
    // de la bande du bas. C'est ici que la colonne restait collée à droite.
    await page.evaluate(() => {
        window.basculerLaColonneDepliee();
        window.basculerLaColonneADroite();
    });
    await page.waitForTimeout(400);
    const retour = await page.evaluate(VU);
    r.egal('on défait tout : plus aucune classe',
        [retour.depliee, retour.aDroite], [false, false]);
    r.egal('la colonne retrouve sa place de gauche AU PIXEL',
        retour.gauche, depart.gauche);
    r.egal('et sa largeur d\'icônes', retour.largeur, depart.largeur);
    r.egal('et ses deux colonnes', retour.colonnes, depart.colonnes);
    r.egal('et la bande du bas repart d\'où elle partait',
        retour.bandeDepart, depart.bandeDepart);

    // =====================================================================
    // ET LE RETOUR TIENT AUSSI QUAND ON A DÉPLACÉ LA COLONNE
    // =====================================================================
    //
    // On ne peut pas relire la place dans « board_floating_toolbars » : la
    // barre y range sa position COURANTE, et déplacée pendant qu'elle est à
    // droite, c'est le bord droit qu'on y trouverait. On garde donc la place
    // d'AVANT le passage.
    const deplacee = await page.evaluate(() => {
        const t = document.getElementById('system-toolbar-main');
        t.style.left = '300px';
        window.basculerLaColonneADroite();
        const d = Math.round(t.getBoundingClientRect().left);
        window.basculerLaColonneADroite();
        return { aDroite: d, revenue: Math.round(t.getBoundingClientRect().left) };
    });
    await page.waitForTimeout(200);
    r.verifie('déplacée puis envoyée à droite, elle y va',
        deplacee.aDroite > 600, 'gauche=' + deplacee.aDroite);
    r.egal('et elle revient là où on l\'avait mise, pas aux vingt pixels d\'usine',
        deplacee.revenue, 300);

    // =====================================================================
    // LES TROIS ÉTATS SONT ATTEIGNABLES DEPUIS « RÉGLAGES »
    // =====================================================================
    //
    // Un réglage qui n'existe que dans la console n'existe pas. Et le
    // panneau se relit à chaque ouverture, pour que le point allumé dise la
    // vérité du moment : savoir que la colonne est déjà dépliée évite de la
    // replier en croyant la déplier, devant la classe.
    const dansReglages = await page.evaluate(() => {
        window.ouvrirLesReglages();
        const groupes = [...document.querySelectorAll('#panneau-reglages .ps-bloc')]
            .map(b => b.querySelector('h3').textContent);
        const liste = [...document.querySelectorAll('#panneau-reglages .ps-entree')]
            .map(e => ({ nom: e.textContent.trim(), pour: e.dataset.pour,
                allume: e.classList.contains('ps-allume') }));
        return { groupes, liste };
    });
    r.verifie('« Réglages » porte un groupe « La colonne »',
        dansReglages.groupes.indexOf('La colonne') >= 0,
        dansReglages.groupes.join(' | '));
    r.egal('avec les trois états, chacun sous sa propre marque',
        dansReglages.liste.filter(e => e.pour.indexOf('colonne-') === 0).map(e => e.pour),
        ['colonne-noms', 'colonne-droite', 'colonne-nombre']);
    r.egal('aucun n\'est allumé quand la colonne est au repos',
        dansReglages.liste.filter(e => e.pour.indexOf('colonne-') === 0 && e.allume), []);

    // Et l'entrée fait vraiment ce qu'elle dit.
    const parLeReglage = await page.evaluate(() => {
        window.ouvrirLesReglages();
        const e = [...document.querySelectorAll('#panneau-reglages .ps-entree')]
            .find(x => x.dataset.pour === 'colonne-noms');
        e.click();
        return {
            depliee: document.body.classList.contains('colonne-depliee'),
            ferme: !document.getElementById('panneau-reglages')
                || getComputedStyle(document.getElementById('panneau-reglages')).display === 'none'
                || document.getElementById('panneau-reglages').getBoundingClientRect().width === 0
        };
    });
    r.egal('l\'entrée déplie vraiment la colonne', parLeReglage.depliee, true);
    r.egal('et le panneau se referme derrière elle', parLeReglage.ferme, true);

    const allumeApres = await page.evaluate(() => {
        window.ouvrirLesReglages();
        return [...document.querySelectorAll('#panneau-reglages .ps-entree')]
            .filter(e => e.classList.contains('ps-allume'))
            .map(e => e.dataset.pour);
    });
    r.verifie('et à la réouverture, le point dit que les noms sont là',
        allumeApres.indexOf('colonne-noms') >= 0, allumeApres.join(' | '));

    // =====================================================================
    // LE NOMBRE DE COLONNES NE S'OFFRE PAS QUAND IL NE FERAIT RIEN
    // =====================================================================
    //
    // Dépliée, la colonne n'en a qu'une — le CSS le force, parce que deux
    // colonnes de noms feraient une barre plus large que le tableau n'est
    // haut. Offrir là un réglage sans effet, c'est apprendre à l'enseignant
    // que les réglages mentent.
    const nombreDepliee = await page.evaluate(() => {
        window.ouvrirLesReglages();
        return [...document.querySelectorAll('#panneau-reglages .ps-entree')]
            .map(e => e.dataset.pour);
    });
    r.verifie('dépliée, « Une ou deux colonnes… » ne paraît pas',
        nombreDepliee.indexOf('colonne-nombre') < 0, nombreDepliee.join(' | '));
    r.verifie('mais les deux autres états restent offerts',
        nombreDepliee.indexOf('colonne-noms') >= 0
        && nombreDepliee.indexOf('colonne-droite') >= 0,
        nombreDepliee.join(' | '));

    // Repliée, elle revient — et elle ouvre le réglage de la barre, celui
    // qui existait déjà, et non un second du même nom.
    const nombreRepliee = await page.evaluate(() => {
        window.basculerLaColonneDepliee();
        window.ouvrirLesReglages();
        const e = [...document.querySelectorAll('#panneau-reglages .ps-entree')]
            .find(x => x.dataset.pour === 'colonne-nombre');
        if (!e) return { la: false };
        e.click();
        const t = document.getElementById('system-toolbar-main');
        return {
            la: true,
            // Le réglage de la barre s'ouvre : un panneau apparaît à côté
            // d'elle, ou la barre se marque comme en réglage.
            ouvert: !!document.querySelector('.toolbar-settings, .c-settings-pop, .toolbar-config')
                || (t && t.classList.contains('configuring')),
            colsAvant: t ? (t.dataset.cols || getComputedStyle(t).getPropertyValue('--toolbar-cols').trim()) : null
        };
    });
    r.egal('repliée, l\'entrée du nombre de colonnes revient', nombreRepliee.la, true);
    r.egal('la barre porte bien deux colonnes par défaut',
        String(nombreRepliee.colsAvant), '2');

    // =====================================================================
    // ET LA COLONNE N'EST QU'UNE BARRE PARMI LES AUTRES
    // =====================================================================
    //
    // « Qu'en est-il de la barre d'outil à gauche et des barres d'outil
    //   personnalisées ? »
    //
    // C'est une seule chose : la colonne de gauche EST une barre
    // personnalisée — « system-toolbar-main », rangée dans
    // « board_floating_toolbars » comme les autres, avec son propre
    // engrenage. « Composer une barre » en crée d'autres.
    //
    // J'AVAIS POURTANT VISÉ LA COLONNE PAR SON NOM, et c'était une faute de
    // portée. Mesuré sur une seconde barre composée : elle n'héritait de
    // RIEN — ni des noms, ni du reste.
    //
    // ET LES DEUX ÉTATS NE SE GÉNÉRALISENT PAS DE LA MÊME FAÇON :
    //
    //   — LES NOMS, OUI. C'est une aide à la LECTURE, et elle vaut pour
    //     n'importe quel outil. Elle vaut même davantage pour un outil
    //     choisi à la main : il est plus rare, donc moins devinable.
    //
    //   — LE PASSAGE À DROITE, NON. Une barre qu'on a posée à six cents
    //     pixels, on l'a posée là exprès ; la déplacer serait écraser un
    //     choix. La colonne principale, elle, n'a pas été posée : elle est au
    //     bord depuis le début, et c'est ce bord que le réglage change.
    await page.goto(APP_URL + '?disposition=nouvelle');
    await page.waitForFunction(
        () => document.querySelectorAll('#plugins-grid .btn').length > 20,
        { timeout: 20000 });
    await page.waitForTimeout(1400);

    const plusieurs = await page.evaluate(async () => {
        if (typeof createFloatingToolbar !== 'function') return { absent: true };
        const ids = [...document.querySelectorAll('#plugins-grid .btn')].slice(0, 4)
            .map(b => b.dataset.pluginKey || b.id).filter(Boolean);
        createFloatingToolbar(600, 200, ids);
        // ET UNE AU BORD DROIT, exprès : c'est le cas qui débordait.
        createFloatingToolbar(1230, 420, ids);
        if (typeof renderFloatingToolbars === 'function') renderFloatingToolbars();
        await new Promise(k => setTimeout(k, 550));
        const lire = () => [...document.querySelectorAll('#custom-bars-container .custom-toolbar')]
            .map(t => {
                const btn = t.querySelector('.cwrap > button');
                const ap = btn ? getComputedStyle(btn, '::after') : null;
                const r = t.getBoundingClientRect();
                return {
                    principale: t.id === 'system-toolbar-main',
                    nomDessine: ap ? (ap.content.indexOf('attr(') < 0
                        && ap.content !== 'none' && ap.content !== '""') : false,
                    g: Math.round(r.left), d: Math.round(r.right),
                    dehors: r.right > window.innerWidth + 1 || r.left < -1,
                    // LE NOMBRE DE COLONNES RENDU, pour chaque barre.
                    colonnes: (() => {
                        const w = t.querySelector('.cwrap');
                        return w ? getComputedStyle(w).gridTemplateColumns.split(' ').length : 0;
                    })()
                };
            });
        const avant = lire();
        window.basculerLaColonneDepliee();
        await new Promise(k => setTimeout(k, 450));
        const depliee = lire();
        window.basculerLaColonneADroite();
        await new Promise(k => setTimeout(k, 450));
        const aDroite = lire();
        return { absent: false, avant, depliee, aDroite, ecran: window.innerWidth };
    });
    r.egal('on sait composer des barres', !plusieurs.absent, true);
    r.verifie('il y a bien trois barres : la colonne et deux composées',
        plusieurs.avant.length === 3, String(plusieurs.avant.length));

    // LES NOMS VALENT POUR TOUTES.
    r.egal('replié, aucune barre ne montre de nom',
        plusieurs.avant.filter(b => b.nomDessine).length, 0);
    r.egal('déplié, TOUTES les barres montrent leurs noms',
        plusieurs.depliee.filter(b => !b.nomDessine).length, 0);

    // LE PASSAGE À DROITE NE BOUGE QUE LA COLONNE.
    const composeesAvant = plusieurs.depliee.filter(b => !b.principale).map(b => b.g);
    const composeesApres = plusieurs.aDroite.filter(b => !b.principale).map(b => b.g);
    // ON MESURE « NE SUIT PAS », ET NON UNE ÉGALITÉ AU PIXEL.
    //
    // Mesuré : la barre posée au bord droit bouge de QUATRE pixels quand la
    // colonne part à droite. Elle ne suit pas pour autant — la colonne, elle,
    // traverse mille pixels. Ces quatre-là viennent de la borne de l'écran,
    // qui se repose après que les noms ont élargi la barre, et la place se
    // fixe ensuite (vérifié sur dix passages, sans dérive).
    //
    // Exiger l'égalité au pixel ferait tomber le contrôle sur un détail de
    // cadrage au lieu de garder la promesse. « Ne suit pas » veut dire : reste
    // à sa place à moins d'un bouton près.
    r.verifie('les barres composées ne suivent pas le passage à droite',
        composeesApres.every((x, i) => Math.abs(x - composeesAvant[i]) <= 10),
        composeesAvant.join(',') + ' \u2192 ' + composeesApres.join(','));
    const princAvant = plusieurs.depliee.find(b => b.principale).g;
    const princApres = plusieurs.aDroite.find(b => b.principale).g;
    r.verifie('mais la colonne principale, elle, y va',
        princApres > princAvant + 200, princAvant + ' → ' + princApres);

    // ET AUCUNE NE SORT DE L'ÉCRAN, À AUCUN MOMENT.
    //
    // Défaut PRÉEXISTANT, trouvé en éprouvant les noms : une barre composée à
    // 1230 pixels débordait déjà avant tout changement — son bord droit
    // tombait à 1298 pour un écran de 1280. « createFloatingToolbar » borne le
    // minimum et jamais le maximum. Les noms, qui élargissent de cent pixels,
    // portaient le débordement à 1402.
    // UNE SEULE COLONNE QUAND LES NOMS SONT LÀ — POUR TOUTES LES BARRES.
    //
    // CONTRÔLE MANQUANT, trouvé par un sabotage muet : la règle qui force une
    // colonne unique ne visait que la colonne principale, et rien ne le
    // disait. Une barre composée dépliée gardait donc ses deux colonnes de
    // NOMS — c'est-à-dire la largeur exacte que cette règle existe pour
    // éviter : deux colonnes de noms font une barre plus large que le tableau
    // n'est haut.
    r.egal('replié, les barres gardent leurs deux colonnes d\'icônes',
        plusieurs.avant.filter(b => b.colonnes !== 2).length, 0);
    r.egal('déplié, TOUTES n\'en ont plus qu\'une',
        plusieurs.depliee.filter(b => b.colonnes !== 1).length, 0);

    r.egal('replié, aucune barre ne sort de l\'écran',
        plusieurs.avant.filter(b => b.dehors).length, 0);
    r.egal('déplié non plus, malgré les cent pixels de plus',
        plusieurs.depliee.filter(b => b.dehors).length, 0);
    r.egal('et la colonne partie à droite non plus',
        plusieurs.aDroite.filter(b => b.dehors).length, 0);

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
