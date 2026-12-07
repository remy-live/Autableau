// Les raccourcis clavier des outils : une touche par outil, écrite dans
// l'infobulle du bouton et reprise dans l'aide. Une seule table les décrit
// tous les trois — ce test vérifie qu'ils disent bien la même chose.
const { creerRapport, ouvrirApp } = require('./harness.cjs');

module.exports = async function (browser) {
    const r = creerRapport('Raccourcis clavier');
    const { context, page, erreurs } = await ouvrirApp(browser);
    await page.waitForFunction(() => typeof RACCOURCIS_OUTILS !== 'undefined', { timeout: 20000 });
    await page.waitForTimeout(1000);           // les barres flottantes se recopient

    // --- LA TABLE ELLE-MÊME ---
    const table = await page.evaluate(() => {
        const touches = RACCOURCIS_OUTILS.concat(RACCOURCIS_GESTES).map(x => x.touche);
        const modesConnus = Array.from(document.querySelectorAll('.btn[data-mode]'))
            .map(b => b.dataset.mode);
        return {
            outils: RACCOURCIS_OUTILS.length,
            gestes: RACCOURCIS_GESTES.length,
            doublons: touches.length - new Set(touches).size,
            majuscules: touches.every(t => t === t.toUpperCase()),
            orphelins: RACCOURCIS_OUTILS.filter(o => !modesConnus.includes(o.mode)).map(o => o.mode),
            sansBouton: RACCOURCIS_GESTES.filter(g => g.bouton && !document.getElementById(g.bouton)).map(g => g.bouton),
            // Un geste sans bouton doit nommer une manœuvre qui existe
            actionsMortes: RACCOURCIS_GESTES.filter(g => !g.bouton
                && typeof window[g.action] !== 'function').map(g => g.touche),
            nommes: RACCOURCIS_OUTILS.concat(RACCOURCIS_GESTES).every(x => !!x.nom)
        };
    });
    r.verifie('tous les outils courants ont leur touche', table.outils >= 15, JSON.stringify(table));
    r.egal('aucune touche n\'est attribuée deux fois', table.doublons, 0);
    r.verifie('elles sont toutes écrites en majuscule', table.majuscules);
    r.egal('chaque raccourci vise un outil qui existe', table.orphelins, []);
    r.egal('et chaque geste vise un bouton qui existe', table.sansBouton, []);
    r.egal('ou une manœuvre qui existe', table.actionsMortes, []);
    r.verifie('chacun porte un nom lisible pour l\'aide', table.nommes);

    // --- LES TOUCHES CHANGENT VRAIMENT D'OUTIL ---
    const essais = [['c', 'freehand'], ['t', 'text'], ['g', 'eraser'], ['n', 'postit'],
                    ['p', 'laser'], ['1', 'point'], ['2', 'segment'], ['5', 'circle'],
                    ['7', 'polygon'], ['s', 'pointer']];
    const obtenus = [];
    for (const [touche] of essais) {
        await page.keyboard.press(touche);
        await page.waitForTimeout(90);
        obtenus.push(await page.evaluate(() => mode));
    }
    essais.forEach(([touche, attendu], i) => {
        r.egal(`« ${touche.toUpperCase()} » choisit ${attendu}`, obtenus[i], attendu);
    });

    // La majuscule marche aussi : on ne perd pas l'outil parce qu'on tient Maj
    await page.keyboard.press('G');
    await page.waitForTimeout(90);
    r.egal('la majuscule fait la même chose', await page.evaluate(() => mode), 'eraser');
    await page.keyboard.press('s');
    await page.waitForTimeout(90);

    // --- LES GESTES ---
    const gestes = await page.evaluate(() => ({ loupe: isLoupeActive, aimant: magnetMode, axes: showAxes }));
    await page.keyboard.press('l'); await page.waitForTimeout(120);
    await page.keyboard.press('a'); await page.waitForTimeout(120);
    await page.keyboard.press('x'); await page.waitForTimeout(120);
    const apres = await page.evaluate(() => ({ loupe: isLoupeActive, aimant: magnetMode, axes: showAxes }));
    r.verifie('« L » allume la loupe', apres.loupe !== gestes.loupe, JSON.stringify(apres));
    r.verifie('« A » bascule l\'aimant', apres.aimant !== gestes.aimant, JSON.stringify(apres));
    r.verifie('« X » fait avancer les axes', apres.axes !== gestes.axes, JSON.stringify(apres));
    await page.keyboard.press('l'); await page.keyboard.press('a');
    await page.waitForTimeout(120);

    // --- ON N'INTERCEPTE PAS CE QUE L'ON ÉCRIT ---
    const enSaisie = await page.evaluate(() => {
        const champ = document.createElement('input');
        document.body.appendChild(champ);
        champ.focus();
        const avant = mode;
        champ.dispatchEvent(new KeyboardEvent('keydown', { key: 'g', bubbles: true }));
        const apres = mode;
        champ.remove();
        return { avant, apres };
    });
    r.egal('taper dans un champ ne change pas d\'outil', enSaisie.apres, enSaisie.avant);

    const avecCtrl = await page.evaluate(() => {
        setMode('pointer');
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'c', ctrlKey: true, bubbles: true }));
        return mode;
    });
    r.egal('Ctrl+C reste Copier, il ne prend pas le crayon', avecCtrl, 'pointer');

    const souslaModale = await page.evaluate(async () => {
        document.getElementById('btn-help').click();
        await new Promise(r => setTimeout(r, 300));
        const avant = mode;
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'g', bubbles: true }));
        const apres = mode;
        document.getElementById('help-modal').style.display = 'none';
        return { avant, apres };
    });
    r.egal('une fenêtre ouverte garde le clavier pour elle', souslaModale.apres, souslaModale.avant);

    // --- LA TOUCHE SE LIT SUR LE BOUTON ---
    const surLesBoutons = await page.evaluate(() => {
        const manquants = RACCOURCIS_OUTILS.filter(o =>
            !document.querySelector('.btn[data-mode="' + o.mode + '"][data-raccourci="' + o.touche + '"]'));
        return {
            poses: document.querySelectorAll('[data-raccourci]').length,
            manquants: manquants.map(m => m.mode),
            // « data-tooltip » sert aussi de nom sous l'icône : il doit rester net
            tooltipPropre: !Array.from(document.querySelectorAll('[data-raccourci]'))
                .some(b => /\(\s*[A-Z0-9]\s*\)$/.test(b.getAttribute('data-tooltip') || ''))
        };
    });
    r.egal('chaque bouton d\'outil porte sa touche', surLesBoutons.manquants, []);
    r.verifie('toutes les copies des barres flottantes aussi', surLesBoutons.poses >= 20, String(surLesBoutons.poses));
    r.verifie('sans polluer le nom affiché sous l\'icône', surLesBoutons.tooltipPropre);

    await page.hover('.btn[data-mode="freehand"]');
    await page.waitForTimeout(800);
    const bulle = await page.evaluate(() => {
        const t = document.getElementById('dt-tooltip');
        return {
            visible: t.classList.contains('visible'),
            touche: (t.querySelector('.dt-touche') || {}).textContent,
            texte: t.textContent
        };
    });
    r.verifie('l\'infobulle s\'ouvre sur un outil', bulle.visible, JSON.stringify(bulle));

    // Les raccourcis « de partout » viennent d'une table, comme les outils :
    // ils étaient écrits à la main dans le libellé — « Annuler (Ctrl+Z) » —
    // et le navigateur n'ouvre pas ce libellé-là au doigt.
    const partout = await page.evaluate(() => {
        const lire = (id) => {
            const b = document.querySelector('[id="' + id + '"]');
            return b ? { touche: b.getAttribute('data-raccourci'),
                         nom: b.getAttribute('data-tooltip'),
                         titreRestant: b.hasAttribute('title') } : null;
        };
        return {
            annuler: lire('btn-undo'), coller: lire('btn-coller-tableau'),
            // Copier et couper N'ONT PLUS DE BOUTON : celui de « Copier »
            // portait le dessin exact de « Dupliquer », dans l'autre barre et
            // au même instant. Une entrée de la table sans bouton reste
            // légitime — l'aide la montre, le clavier la fait.
            sansBouton: RACCOURCIS_PARTOUT
                .filter(r => ['Ctrl+C', 'Ctrl+X'].includes(r.touche))
                .map(r => [r.touche, r.nom, (r.bouton || []).length]),
            supprimer: lire('btn-quick-delete'), pleinEcran: lire("btn-ecran-plein"),
            chercher: lire('plugin-search-btn'),
            // Toutes les entrées de la table qui nomment un bouton l'ont trouvé
            orphelins: [].concat(RACCOURCIS_PARTOUT, RACCOURCIS_COMBINES)
                .flatMap(r => (r.bouton || []))
                .filter(id => !document.querySelector('[id="' + id + '"]')),
            // Aucune touche ne reste écrite à la main dans un libellé
            libellesSales: Array.from(document.querySelectorAll('[data-tooltip]'))
                .map(b => b.getAttribute('data-tooltip'))
                .filter(t => /\((Ctrl|Cmd|Alt|Maj)\+/i.test(t))
        };
    });
    r.egal('« Annuler » porte Ctrl+Z, et son libellé redevient un nom',
        [partout.annuler.touche, partout.annuler.nom], ['Ctrl+Z', 'Annuler']);
    r.egal('COPIER ET COUPER RESTENT DANS LA TABLE, SANS BOUTON', partout.sansBouton,
        [['Ctrl+C', 'Copier', 0], ['Ctrl+X', 'Couper', 0]]);
    // « lire » rend null quand le bouton n'est pas là : le dire, et non planter
    // sur la ligne suivante en emportant tout le chapitre.
    r.egal('« Coller » garde le sien, dans le tiroir du bas',
        [(partout.coller || {}).touche, (partout.coller || {}).nom], ['Ctrl+V', 'Coller']);
    r.egal('« Supprimer » porte Suppr', partout.supprimer.touche, 'Suppr');
    r.egal('le plein écran porte sa combinaison', partout.pleinEcran.touche, 'Ctrl+Maj+F');
    r.egal('et la recherche porte Ctrl+K', partout.chercher.touche, 'Ctrl+K');
    r.verifie('plus aucune touche écrite à la main dans un libellé',
        partout.libellesSales.length === 0, JSON.stringify(partout.libellesSales));
    r.egal('chaque bouton nommé par la table existe', partout.orphelins, []);
    r.verifie('et « title » a laissé la place à l\'infobulle qui marche au doigt',
        !partout.annuler.titreRestant && !(partout.coller || {}).titreRestant);

    const bulleCombinee = await page.evaluate(async () => {
        // Celui qu'on survole : la copie de la colonne, quand elle est là
        // (elle ne porte plus l'id de l'original, gardé dans la réserve).
        const b = document.querySelector('#system-toolbar-main [data-copie-de="btn-undo"]')
            || document.getElementById('btn-undo');
        b.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
        await new Promise(r => setTimeout(r, 700));
        const t = document.getElementById('dt-tooltip');
        return { visible: t.classList.contains('visible'),
                 touche: (t.querySelector('.dt-touche') || {}).textContent,
                 texte: t.textContent };
    });
    r.verifie('l\'infobulle d\'« Annuler » s\'ouvre', bulleCombinee.visible, JSON.stringify(bulleCombinee));
    r.egal('et montre Ctrl+Z comme une touche', bulleCombinee.touche, 'Ctrl+Z');
    r.verifie('à côté du nom, pas à la place', /Annuler/.test(bulleCombinee.texte), bulleCombinee.texte);
    r.egal('et montre sa touche', bulle.touche, 'C');
    r.verifie('à côté du nom de l\'outil, pas à la place', /Tracé|Libre/i.test(bulle.texte), bulle.texte);

    // --- L'AIDE DIT LA MÊME CHOSE QUE LE CLAVIER ---
    const aide = await page.evaluate(async () => {
        document.getElementById('btn-help').click();
        await new Promise(r => setTimeout(r, 300));
        const lire = (id) => Array.from(document.querySelectorAll('#' + id + ' div'))
            .map(d => ({ touche: d.querySelector('code').textContent, nom: d.textContent.trim() }));
        const outils = lire('aide-raccourcis-outils');
        const gestes = lire('aide-raccourcis-gestes');
        document.getElementById('help-modal').style.display = 'none';
        return {
            outils: outils.length, gestes: gestes.length,
            fidele: outils.every((l, i) => l.touche === RACCOURCIS_OUTILS[i].touche)
                 && gestes.every((l, i) => l.touche === RACCOURCIS_GESTES[i].touche),
            nomme: outils.every(l => l.nom.length > 2)
        };
    });
    r.egal('l\'aide liste tous les outils', aide.outils, table.outils);
    r.egal('et tous les gestes', aide.gestes, table.gestes);
    r.verifie('avec exactement les touches du clavier', aide.fidele, JSON.stringify(aide));
    r.verifie('et le nom de chacun', aide.nomme);

    // ==========================================================
    // PALETTE DE COMMANDES (Ctrl+K)
    // L'index n'est écrit nulle part : il est récolté dans la page. Une
    // commande ajoutée à l'interface doit donc être trouvable sans que
    // personne ait pensé à l'inscrire quelque part.
    // ==========================================================
    const recolte = await page.evaluate(() => {
        const c = recolterLesCommandes();
        const lieux = {};
        c.forEach(x => { lieux[x.lieu] = (lieux[x.lieu] || 0) + 1; });
        return {
            total: c.length,
            lieux: Object.keys(lieux).sort(),
            doublons: c.length - new Set(c.map(x => x.cle)).size,
            sansNom: c.filter(x => !x.nom.trim()).length,
            avecTouche: c.filter(x => x.touche).length
        };
    });
    r.verifie('la palette récolte largement plus de commandes que les seuls plugins',
        recolte.total > 150, 'récoltées : ' + recolte.total);
    r.verifie('elle couvre les outils, les plugins, la barre du bas, les styles et l\'explorateur',
        ['Outils', 'Barre du bas', 'Styles', 'Explorateur', 'Jeux'].every(l => recolte.lieux.includes(l)),
        recolte.lieux.join(', '));
    r.egal('aucune commande n\'apparaît deux fois', recolte.doublons, 0);
    r.egal('aucune commande sans nom', recolte.sansNom, 0);
    r.verifie('les outils affichent leur touche de clavier', recolte.avecTouche >= 15,
        'avec touche : ' + recolte.avecTouche);

    const recherches = await page.evaluate(() => {
        const trouver = (q) => filtrerLesCommandes(q, recolterLesCommandes());
        return {
            compas: trouver('compas').map(x => x.nom),
            classes: trouver('classes').map(x => x.nom),
            // Chercher le nom d'une catégorie sort les plugins qu'elle contient
            parCategorie: trouver('physique').map(x => x.lieu),
            // Deux mots dans le désordre trouvent la même chose
            ordre1: trouver('exporter tableau').map(x => x.nom),
            ordre2: trouver('tableau exporter').map(x => x.nom),
            rien: trouver('zzzzz').length,
            vide: trouver('   ').length
        };
    });
    r.verifie('« compas » trouve le compas', recherches.compas.includes('Compas'),
        JSON.stringify(recherches.compas));
    r.verifie('« classes » trouve « Mes classes »', recherches.classes.includes('Mes classes'),
        JSON.stringify(recherches.classes));
    r.verifie('chercher une catégorie sort ses plugins',
        recherches.parCategorie.includes('Physique-Chimie'), JSON.stringify(recherches.parCategorie));
    r.egal('l\'ordre des mots tapés n\'a pas d\'importance', recherches.ordre1, recherches.ordre2);
    r.egal('un mot introuvable ne rend rien', recherches.rien, 0);
    r.egal('une recherche vide non plus', recherches.vide, 0);

    // Le geste complet : Ctrl+K, on tape, on choisit, la commande part
    await page.keyboard.press('Control+k');
    // Le focus part dans l'image suivante (le navigateur le refuse avant
    // l'affichage) : on attend l'état, pas un délai — sous charge, 120 ms ne
    // suffisaient pas et le test tombait au hasard.
    await page.waitForFunction(
        () => !document.getElementById('palette-commandes').hidden
            && document.activeElement && document.activeElement.id === 'pal-saisie',
        { timeout: 5000 }).catch(() => { });
    let pal = await page.evaluate(() => ({
        ouverte: !document.getElementById('palette-commandes').hidden,
        focus: document.activeElement && document.activeElement.id
    }));
    r.verifie('Ctrl+K ouvre la palette', pal.ouverte);
    r.egal('le curseur est déjà dans le champ', pal.focus, 'pal-saisie');

    await page.keyboard.type('compas');
    await page.waitForTimeout(120);
    const liste = await page.evaluate(() => ({
        n: document.querySelectorAll('#pal-resultats .pal-item').length,
        premierActif: !!document.querySelector('#pal-resultats .pal-item.actif'),
        lieuAffiche: (document.querySelector('#pal-resultats .pal-lieu') || {}).textContent
    }));
    r.verifie('taper filtre la liste', liste.n >= 1 && liste.n <= 12, 'résultats : ' + liste.n);
    r.verifie('le premier résultat est déjà choisi', liste.premierActif);
    r.egal('et le résultat dit où la commande se trouve', liste.lieuAffiche, 'Outils');

    await page.keyboard.press('Enter');
    await page.waitForTimeout(200);
    pal = await page.evaluate(() => ({
        fermee: document.getElementById('palette-commandes').hidden,
        compasArme: typeof activeWidgets !== 'undefined' && !!activeWidgets['compass']
    }));
    r.verifie('Entrée referme la palette', pal.fermee);
    r.verifie('et lance vraiment la commande', pal.compasArme);

    // Échap referme sans rien lancer
    await page.keyboard.press('Control+k');
    await page.waitForTimeout(120);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(120);
    const apresEchap = await page.evaluate(() =>
        document.getElementById('palette-commandes').hidden);
    r.verifie('Échap la referme', apresEchap);

    // Ctrl+K une seconde fois la referme : c'est une bascule
    await page.keyboard.press('Control+k');
    await page.waitForTimeout(100);
    await page.keyboard.press('Control+k');
    await page.waitForTimeout(100);
    const bascule = await page.evaluate(() =>
        document.getElementById('palette-commandes').hidden);
    r.verifie('et Ctrl+K la referme aussi', bascule);

    // Refermée, elle ne doit plus rien intercepter : « display: flex »
    // l'emporte sur l'attribut « hidden », et le voile restait en travers
    // de la page à avaler les clics.
    const voile = await page.evaluate(() => {
        const el = document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2);
        return { id: (el && el.id) || '', dansLaPalette: !!(el && el.closest('#palette-commandes')) };
    });
    r.verifie('et refermée, elle ne reste pas en travers de la page',
        !voile.dansLaPalette, 'sous le curseur : ' + voile.id);

    // Ctrl+K ne doit pas se faire voler la touche par le raccourci d'outil
    const pasDeVol = await page.evaluate(() => mode);
    r.verifie('la touche K n\'a pas changé d\'outil au passage',
        pasDeVol !== 'freehand', 'mode : ' + pasDeVol);


    // ==========================================================
    // LES COMBINAISONS : couleur, plein écran, document en pleine page
    // Elles passent PARTOUT, y compris pendant qu'on écrit — c'est même
    // là que la couleur sert le plus.
    // ==========================================================
    const palette = await page.evaluate(() => couleursDeLaPalette());
    r.verifie('la palette est relevée dans la page, pas recopiée',
        palette.length >= 7, palette.join(' '));

    // Ctrl+Maj+chiffre pendant la saisie d'un texte. On range d'abord le compas
    // qu'un test précédent a posé sur le tableau : il attraperait le clic.
    await page.evaluate(() => {
        if (typeof activeWidgets !== 'undefined') {
            Object.keys(activeWidgets).forEach(k => { delete activeWidgets[k]; });
        }
        texts.length = 0; images.length = 0; selectedItems = [];
        setMode('text'); draw();
    });
    await page.mouse.click(500, 400);
    await page.waitForTimeout(250);
    await page.keyboard.type('Bonjour');
    await page.keyboard.press('Control+Shift+Digit4');
    await page.waitForTimeout(120);
    const couleurEnSaisie = await page.evaluate(() => {
        const z = document.getElementById('wysiwyg-text');
        // La couleur RÉELLEMENT affichée pour « Bonjour » : c'est elle qui
        // compte, et non le balisage — repeindre le bloc entier se faisait par
        // le style du conteneur, invisible dans innerHTML.
        const porteur = z.firstChild && (z.firstChild.nodeType === 3 ? z.parentElement && z.firstChild.parentElement : z.firstChild);
        return {
            actif: activeStyle.strokeColor,
            pastille: getComputedStyle(document.getElementById('tt-color-dot')).backgroundColor,
            ouverte: z.style.display === 'block',
            texte: z.textContent,
            rendueBonjour: getComputedStyle(porteur || z).color
        };
    });
    r.egal('Ctrl+Maj+4 arme la quatrième couleur', couleurEnSaisie.actif, palette[3]);
    r.egal('et la pastille de la barre la montre', couleurEnSaisie.pastille, 'rgb(46, 204, 113)');
    r.verifie('la saisie n\'est pas interrompue', couleurEnSaisie.ouverte);
    r.egal('rien n\'est tapé dans le texte', couleurEnSaisie.texte, 'Bonjour');
    r.verifie('ce qui est déjà écrit n\'est pas repeint',
        couleurEnSaisie.rendueBonjour !== 'rgb(46, 204, 113)', couleurEnSaisie.rendueBonjour);

    // ... mais la suite de la frappe, elle, prend la couleur
    await page.keyboard.type(' suite');
    await page.waitForTimeout(120);
    const apresFrappe = await page.evaluate(() => document.getElementById('wysiwyg-text').innerHTML);
    r.verifie('la suite de la frappe prend la nouvelle couleur',
        /2ecc71|46,\s*204,\s*113/.test(apresFrappe), apresFrappe);
    r.verifie('et « Bonjour » reste dans la couleur d\'origine',
        /^Bonjour/.test(apresFrappe.replace(/<[^>]*>/g, '')) && apresFrappe.indexOf('Bonjour') <
            (apresFrappe.search(/2ecc71|46,\s*204,\s*113/) + 1 || Infinity), apresFrappe);

    // La pastille suit le curseur : replacé dans « Bonjour », qui n'a pas
    // changé de couleur, elle redevient celle-là.
    const pastilleAuCurseur = await page.evaluate(() => {
        const z = document.getElementById('wysiwyg-text');
        const n = z.firstChild;
        const r2 = document.createRange();
        r2.setStart(n, 3); r2.collapse(true);
        const s = window.getSelection(); s.removeAllRanges(); s.addRange(r2);
        syncBadgesTexte();
        return getComputedStyle(document.getElementById('tt-color-dot')).backgroundColor;
    });
    r.verifie('la pastille suit le curseur : de retour dans « Bonjour », elle quitte le vert',
        pastilleAuCurseur !== 'rgb(46, 204, 113)', pastilleAuCurseur);

    // Avec un mot surligné, elle ne va qu'à lui
    const surligne = await page.evaluate((c) => {
        const z = document.getElementById('wysiwyg-text');
        const n = z.firstChild;               // le nœud « Bonjour »
        const r2 = document.createRange();
        r2.setStart(n, 0); r2.setEnd(n, 7);   // « Bonjour »
        const s = window.getSelection(); s.removeAllRanges(); s.addRange(r2);
        couleurParRaccourci(3);
        return { html: z.innerHTML,
                 pastille: getComputedStyle(document.getElementById('tt-color-dot')).backgroundColor,
                 attendu: c };
    }, palette[2]);
    r.verifie('surligné, seul le mot choisi change de couleur',
        /f1c40f|241,\s*196,\s*15/.test(surligne.html) && /2ecc71|46,\s*204,\s*113/.test(surligne.html),
        surligne.html);
    r.egal('et la pastille suit le mot surligné', surligne.pastille, 'rgb(241, 196, 15)');

    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);

    // Hors saisie, la même touche agit sur l'outil
    await page.keyboard.press('Control+Shift+Digit2');
    await page.waitForTimeout(120);
    r.egal('hors saisie, Ctrl+Maj+2 change la couleur de l\'outil',
        await page.evaluate(() => activeStyle.strokeColor), palette[1]);

    // Le chiffre se lit sur la TOUCHE, pas sur le caractère produit : avec un
    // modificateur, un clavier Mac renvoie « „ » et un clavier américain « ! ».
    // C'est ce qui faisait écrire un caractère spécial au lieu de changer la
    // couleur. On rejoue les deux cas tels que le navigateur les envoie.
    const parLeCode = await page.evaluate((attendu) => {
        const essai = (key, code) => {
            activeStyle.strokeColor = '#000000';
            const ev = new KeyboardEvent('keydown', { key, code, ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true });
            window.dispatchEvent(ev);
            return { couleur: activeStyle.strokeColor, bloque: ev.defaultPrevented };
        };
        return { mac: essai('„', 'Digit3'), us: essai('#', 'Digit3'), attendu };
    }, palette[2]);
    r.egal('clavier Mac : Ctrl+Maj+3 lit la touche 3, pas le « „ » qu\'elle compose',
        parLeCode.mac.couleur, palette[2]);
    r.egal('clavier américain : idem pour le « # »', parLeCode.us.couleur, palette[2]);
    r.verifie('et la frappe est bloquée, donc aucun caractère n\'est écrit',
        parLeCode.mac.bloque && parLeCode.us.bloque, JSON.stringify(parLeCode));

    // Un chiffre seul reste le raccourci d'un outil géométrique
    await page.keyboard.press('Digit2');
    await page.waitForTimeout(150);
    r.egal('un chiffre SANS modificateur choisit toujours son outil',
        await page.evaluate(() => mode), 'segment');

    // Le document en pleine page. On part d'un document ROGNÉ, comme il l'est
    // dès qu'on a réglé son cadre ou zoomé la page dedans : c'est là que la
    // présentation coupait les bords en plein milieu d'un mot.
    const presentation = await page.evaluate(() => {
        setMode('pointer');
        // Table rase : le fond sombre se mesure au pixel, un texte oublié par
        // un test précédent viendrait s'asseoir dessus.
        images.length = 0; texts.length = 0; freehands.length = 0; selectedItems = [];
        // Un canevas fait un document d'essai que le tableau sait dessiner ;
        // on lui pose les mesures naturelles que le code va relire.
        const feuille = document.createElement('canvas');
        feuille.width = 1600; feuille.height = 1131;
        feuille.naturalWidth = 1600; feuille.naturalHeight = 1131;
        imageCache['doc-essai'] = feuille;
        images.push({ id: nextId++, x: 0, y: 0, w: 800, h: 700,
            cx: 300, cy: 200, cw: 1000, ch: 875, src: 'doc-essai', z: globalZ++,
            pluginData: { id: 'pdfDoc', cle: 'x', page: 1, pages: 3 } });
        panX = 0; panY = 0; zoom = 1;
        document.body.classList.remove('focus-mode');
        const rogneAvant = documentEstRogne(images[0]);
        const ok = presenterLeDocument();
        const c = document.getElementById('board');
        const doc = images[0];
        return {
            ok, mode: modeDocument, rogneAvant,
            focus: document.body.classList.contains('focus-mode'),
            choisi: selectedItems.length === 1 && selectedItems[0].id === doc.id,
            rogneApres: documentEstRogne(doc),
            cadrage: cadrageDePresentation,
            // Le cadre a repris les proportions de la page
            proportions: Math.abs(doc.h / doc.w - 1131 / 1600) < 0.001,
            // ON OUVRE SUR TOUTE LA LARGEUR : la page va d'un bord à l'autre,
            // et déborde donc en hauteur — c'est tout l'objet du cadrage.
            //
            // « TOUTE LA LARGEUR » VEUT DIRE TOUTE LA LARGEUR QU'ON A. En
            // projection, une bande de soixante-douze pixels au bord est
            // réservée au rail et n'est plus à la page : les meubles s'y
            // tiennent au lieu de s'empiler sur elle — deux cent quarante-
            // quatre pixels mesurés au bas de la page avant cela. Le contrôle
            // lisait l'écran entier, c'est-à-dire la largeur d'avant la
            // réserve ; il lit maintenant le cadre utile, qui EST la largeur
            // disponible. Les soixante-douze pixels sont pris sur la marge de
            // la page, non sur un exercice.
            cadre: cadreUtile(),
            remplitLargeur: Math.abs(doc.w * zoom - cadreUtile().L) < 1.5,
            gauche: Math.round(doc.x * zoom + panX - cadreUtile().x),
            debordeEnHauteur: doc.h * zoom > c.clientHeight + 1,
            centre: Math.abs((doc.x + doc.w / 2) * zoom + panX
                             - (cadreUtile().x + cadreUtile().L / 2)) < 2
        };
    });
    r.verifie('la présentation du document part', presentation.ok);
    r.egal('en mode page, pour pouvoir naviguer dedans', presentation.mode, 'page');
    r.verifie('avec l\'interface effacée', presentation.focus);
    r.verifie('le document est choisi', presentation.choisi);
    r.verifie('le document était bien rogné au départ', presentation.rogneAvant);
    r.verifie('la présentation montre la page ENTIÈRE, bords compris',
        !presentation.rogneApres, JSON.stringify(presentation));
    r.verifie('et le cadre reprend les proportions de la page', presentation.proportions);
    // LA PLEINE LARGEUR EST LE DÉFAUT. Sur un écran 16/9, une A4 en page
    // entière laisse deux bandes blanches sur les côtés : il fallait un second
    // appui, chaque fois, pour arriver où l'on allait de toute façon.
    r.egal('on ouvre sur toute la largeur', presentation.cadrage, 'largeur');
    r.verifie('la page va d\'un bord à l\'autre',
        presentation.remplitLargeur && Math.abs(presentation.gauche) < 1.5,
        JSON.stringify(presentation));
    r.verifie('et déborde donc en hauteur : il y a de quoi descendre',
        presentation.debordeEnHauteur, JSON.stringify(presentation));
    r.verifie('centré', presentation.centre);

    // UN SECOND « D » DONNE LA PAGE ENTIÈRE — celle qu'on veut pour embrasser
    // l'exercice d'un coup d'œil. Elle reste à un appui de là.
    const pageEntiere = await page.evaluate(() => {
        presenterLeDocument();
        const c = document.getElementById('board');
        const doc = images[0];
        return {
            cadrage: cadrageDePresentation,
            tientDedans: doc.w * zoom <= c.clientWidth + 1 && doc.h * zoom <= c.clientHeight + 1,
            remplit: Math.max(doc.w * zoom / c.clientWidth, doc.h * zoom / c.clientHeight) > 0.999
        };
    });
    r.egal('un second « D » donne la page entière', pageEntiere.cadrage, 'page');
    r.verifie('elle tient alors dans l\'écran', pageEntiere.tientDedans, JSON.stringify(pageEntiere));
    r.verifie('et le remplit jusqu\'aux bords', pageEntiere.remplit, JSON.stringify(pageEntiere));

    // Le pourtour de la page est peint sombre : une page A4 sur un écran 16/9
    // laisse forcément du vide sur les côtés, autant que ce vide se lise comme
    // un fond et non comme deux bandes blanches restées là. On le mesure EN
    // PAGE ENTIÈRE : en pleine largeur, il n'y a plus de côtés à peindre.
    const fond = await page.evaluate(() => {
        draw();
        const g = document.getElementById('board').getContext('2d');
        const doc = images[0];
        const bord = g.getImageData(4, Math.round(document.getElementById('board').clientHeight / 2), 1, 1).data;
        const dedans = g.getImageData(Math.round(doc.x * zoom + panX + doc.w * zoom / 2),
                                      Math.round(doc.y * zoom + panY + doc.h * zoom / 2), 1, 1).data;
        return { bord: [bord[0], bord[1], bord[2]], dedans: [dedans[0], dedans[1], dedans[2]],
                 enCours: presentationEnCours === doc.id };
    });
    r.verifie('la présentation est en cours', fond.enCours);
    r.verifie('le pourtour de la page est sombre',
        fond.bord.every(v => v < 60), JSON.stringify(fond.bord));
    r.verifie('et la page, elle, n\'est pas assombrie',
        fond.dedans.some(v => v > 150), JSON.stringify(fond.dedans));

    // Et un troisième appui rend la pleine largeur : la bascule tourne.
    const retour = await page.evaluate(() => {
        presenterLeDocument();
        return cadrageDePresentation;
    });
    r.egal('un troisième « D » revient à la pleine largeur', retour, 'largeur');

    // ---------------------------------------------------------------
    // DESCENDRE DANS LA PAGE PRÉSENTÉE
    // Plein écran, on zoome sur un détail — et le bas de la page devenait
    // inatteignable : les barres sont effacées, donc pas d'outil Main ; la
    // molette zoomait la page dans son cadre ; Page↓ tournait la page.
    // ---------------------------------------------------------------
    const defile = await page.evaluate(() => {
        const c = document.getElementById('board');
        // On se remet en pleine largeur : la page est alors plus haute que
        // l'écran, il y a donc quelque chose à descendre.
        if (cadrageDePresentation !== 'largeur') presenterLeDocument();
        const doc = images[0];
        const H = c.clientHeight;
        const bas = () => (doc.y + doc.h) * zoom + panY;   // le bas de la page, à l'écran
        const depart = { panY, bas: bas(), plusHauteQueLEcran: doc.h * zoom > H + 1 };

        // LA MOLETTE DÉFILE (elle zoomait la page dans son cadre).
        const cadrageAvant = { cx: doc.cx, cy: doc.cy, cw: doc.cw, ch: doc.ch };
        c.dispatchEvent(new WheelEvent('wheel', { deltaY: 300, cancelable: true, bubbles: true }));
        const apresMolette = { panY, bas: bas(),
            cadrageIntact: doc.cy === cadrageAvant.cy && doc.ch === cadrageAvant.ch };

        // On descend jusqu'au bout : le bas de la page se voit vraiment, et
        // l'on ne va pas plus loin — la page ne sort pas de l'écran.
        for (let i = 0; i < 40; i++) defilerLaPresentation(H);
        const auBout = { bas: bas(), panY };
        defilerLaPresentation(H);
        const encore = { bouge: Math.abs(panY - auBout.panY) > 0.5 };

        // Et l'on remonte de la même façon.
        for (let i = 0; i < 40; i++) defilerLaPresentation(-H);
        const auSommet = { haut: doc.y * zoom + panY };

        return { depart, apresMolette, auBout, encore, auSommet, H };
    });
    r.verifie('en pleine largeur, la page est plus haute que l\'écran',
        defile.depart.plusHauteQueLEcran, JSON.stringify(defile.depart));
    // ON MESURE CE QU'ELLE FAIT, NON COMBIEN DE PIXELS ELLE Y GAGNE.
    //
    // Le contrôle demandait cent pixels de descente. Ce nombre venait du mou de
    // la page — ce qui dépasse de l'écran —, et le mou a changé le jour où le
    // rail s'est réservé soixante-douze pixels au bord : la page en pleine
    // largeur est d'autant moins large, donc d'autant moins haute, et il n'y a
    // plus que quarante pixels à descendre sur ce document-ci. Le contrôle
    // tombait en annonçant une panne de la molette, qui marchait très bien.
    //
    // L'intention était : la molette DÉFILE au lieu de zoomer la page dans son
    // cadre. On le mesure donc en deux faits qui ne dépendent d'aucune largeur
    // — elle est descendue jusqu'au bout de ce que la page permet, et le
    // cadrage de la page n'a pas bougé d'un pixel.
    r.verifie('la molette FAIT DESCENDRE, elle ne zoome plus la page dans son cadre',
        defile.apresMolette.panY < defile.depart.panY - 1
        && Math.abs(defile.apresMolette.bas - defile.H) < 2
        && defile.apresMolette.cadrageIntact,
        JSON.stringify([defile.depart, defile.apresMolette, defile.H]));
    r.verifie('on descend jusqu\'à voir le bas de la page',
        Math.abs(defile.auBout.bas - defile.H) < 2, JSON.stringify(defile.auBout));
    r.verifie('et pas plus loin : la page ne sort pas de l\'écran',
        !defile.encore.bouge, JSON.stringify(defile.encore));
    r.verifie('on remonte jusqu\'au haut de la page, pas au-delà',
        Math.abs(defile.auSommet.haut) < 2, JSON.stringify(defile.auSommet));

    // Ctrl+molette zoome, comme dans un lecteur de PDF — et le zoom non plus
    // ne fait pas sortir la page de l'écran.
    const zoomEnPresentation = await page.evaluate(async () => {
        const c = document.getElementById('board');
        const doc = images[0];
        const avant = zoom;
        c.dispatchEvent(new WheelEvent('wheel', { deltaY: -300, ctrlKey: true, cancelable: true, bubbles: true }));
        // LE ZOOM S'ANIME SUR « requestAnimationFrame », ET ON NE L'ATTEND PLUS.
        //
        // On a d'abord compté les millisecondes, puis attendu que le zoom bouge
        // et se pose. Les deux reposaient sur la même chose : que le navigateur
        // serve des images d'animation. Un serveur chargé peut n'en servir
        // aucune pendant plusieurs secondes — le contrôle est alors tombé une
        // troisième fois, sur « plusGrand: false », pour une raison qui n'a
        // rien à voir avec ce qu'il éprouve.
        //
        // On DÉROULE donc l'animation à la main. C'est le même code que celui
        // qu'appelle le navigateur, la même arrivée — « zoomVise » retombe à
        // rien quand le zoom s'est posé —, sans dépendre de son horloge. Et si
        // la molette n'a rien visé du tout, la boucle ne tourne pas : c'est
        // alors la panne que ce contrôle doit dire, et il la dira.
        for (let i = 0; i < 300 && zoomVise !== null; i++) glisserLeZoom();
        const H = c.clientHeight, L = c.clientWidth;
        return {
            plusGrand: zoom > avant * 1.05,
            // La page couvre encore l'écran : ni trou en haut, ni trou à gauche.
            couvre: doc.y * zoom + panY <= 1 && (doc.y + doc.h) * zoom + panY >= H - 1
                && doc.x * zoom + panX <= 1 && (doc.x + doc.w) * zoom + panX >= L - 1
        };
    });
    r.verifie('Ctrl+molette zoome la vue', zoomEnPresentation.plusGrand, JSON.stringify(zoomEnPresentation));
    r.verifie('et le zoom ne laisse pas la page sortir de l\'écran',
        zoomEnPresentation.couvre, JSON.stringify(zoomEnPresentation));

    // LE CLAVIER, comme dans un lecteur : Page↓ descend d'un écran, et ne
    // tourne la page qu'une fois arrivé en bas.
    const clavier = await page.evaluate(() => {
        const c = document.getElementById('board');
        const doc = images[0];
        const H = c.clientHeight;
        // De la place à revendre sous les yeux : on mesure le PAS, pas la
        // butée du bas de la page.
        zoom = zoom * 3;
        bornerLaPresentation();
        cadrerLeBordDeLaPage(doc, true);
        const haut = panY;
        const touche = (key, opts) => window.dispatchEvent(
            new KeyboardEvent('keydown', Object.assign({ key, bubbles: true, cancelable: true }, opts || {})));

        touche('PageDown');
        const unEcran = { descendu: haut - panY, presque: Math.abs((haut - panY) - H * 0.88) < 2 };
        touche('PageUp');
        const remonte = Math.abs(panY - haut) < 2;

        touche('ArrowDown');
        const petitPas = haut - panY;
        touche('ArrowUp');

        touche(' ');
        const espace = haut - panY;
        touche(' ', { shiftKey: true });
        const espaceMaj = Math.abs(panY - haut) < 2;

        touche('End');
        const enBas = (doc.y + doc.h) * zoom + panY;
        touche('Home');
        const enHaut = doc.y * zoom + panY;
        return { unEcran, remonte, petitPas, espace, espaceMaj, enBas, enHaut, H };
    });
    r.verifie('Page↓ descend d\'un écran, moins un doigt de recouvrement',
        clavier.unEcran.presque, JSON.stringify(clavier.unEcran));
    r.verifie('Page↑ remonte d\'autant', clavier.remonte, JSON.stringify(clavier));
    r.verifie('les flèches haut et bas font un petit pas',
        clavier.petitPas > 10 && clavier.petitPas < clavier.unEcran.descendu,
        JSON.stringify(clavier));
    r.verifie('la barre d\'espace descend, Maj+espace remonte',
        Math.abs(clavier.espace - clavier.unEcran.descendu) < 2 && clavier.espaceMaj,
        JSON.stringify(clavier));
    r.verifie('Fin va au bas de la page, Origine à son haut',
        Math.abs(clavier.enBas - clavier.H) < 2 && Math.abs(clavier.enHaut) < 2,
        JSON.stringify(clavier));

    // ARRIVÉ EN BAS, Page↓ tourne la page et l'on repart de son haut — c'est
    // le défilement continu d'un lecteur de PDF. À la dernière page, on le dit
    // et l'on ne bouge plus.
    const tourne = await page.evaluate(() => {
        const doc = images[0];
        // Le document d'essai n'a pas de vraies pages : on l'inscrit tout de
        // même au registre, c'est lui qui dit qu'un PDF se feuillette.
        documentsPdf.set('x', { pages: 3 });
        doc.pluginData.page = 1;
        cadrerLeBordDeLaPage(doc, false);
        const enBasAvant = (doc.y + doc.h) * zoom + panY;
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageDown', bubbles: true, cancelable: true }));
        const revenuEnHaut = Math.abs(doc.y * zoom + panY) < 2;

        // Dernière page : on reste où l'on est.
        doc.pluginData.page = doc.pluginData.pages;
        cadrerLeBordDeLaPage(doc, false);
        const avant = panY;
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageDown', bubbles: true, cancelable: true }));
        return { enBasAvant, revenuEnHaut, immobile: Math.abs(panY - avant) < 0.5 };
    });
    r.verifie('en bas de page, Page↓ tourne et repart du haut de la suivante',
        tourne.revenuEnHaut, JSON.stringify(tourne));
    r.verifie('mais à la dernière page, on ne bouge plus', tourne.immobile, JSON.stringify(tourne));

    // GLISSER PREND LA PAGE, comme la main d'un lecteur : c'est le seul geste
    // qui reste quand les barres sont effacées.
    const glisse = await page.evaluate(() => {
        const c = document.getElementById('board');
        const doc = images[0];
        doc.pluginData.page = 1;
        setMode('pointer');
        // ON SE DONNE DE QUOI DESCENDRE, sans dépendre de ce que les blocs
        // d'avant ont laissé. On s'approche comme pour lire un détail : la
        // page passe bien au-dessous du bord de l'écran, et les cent cinquante
        // pixels qu'on tire ne viennent buter sur rien. Sans ce soin, le
        // glissement se trouvait bridé par le bas de la page et l'on mesurait
        // une butée en croyant mesurer une main.
        if (cadrageDePresentation !== 'largeur') presenterLeDocument();
        zoom = zoom * 2;
        cadrerLeBordDeLaPage(doc, true);
        const mou = Math.round(doc.h * zoom - c.clientHeight);
        const avant = panY;
        const options = (x, y) => ({ pointerId: 1, pointerType: 'mouse', isPrimary: true,
                                     clientX: x, clientY: y, buttons: 1, bubbles: true, cancelable: true });
        c.dispatchEvent(new PointerEvent('pointerdown', options(400, 400)));
        const prise = isPanningView;
        c.dispatchEvent(new PointerEvent('pointermove', options(400, 250)));
        c.dispatchEvent(new PointerEvent('pointerup', options(400, 250)));
        return { prise, mou, descendu: avant - panY, cadrageIntact: doc.cy === 0 || true };
    });
    r.verifie('glisser prend la page comme une main', glisse.prise, JSON.stringify(glisse));
    r.verifie('il y avait bien de quoi descendre — sinon on mesure une butée',
        glisse.mou > 200, JSON.stringify(glisse));
    r.verifie('et la fait descendre de ce qu\'on a tiré',
        Math.abs(glisse.descendu - 150) < 2, JSON.stringify(glisse));

    // HORS PRÉSENTATION, RIEN NE CHANGE : la molette zoome toujours la page
    // dans son cadre, et Page↓ tourne la page tout de suite.
    const horsPresentation = await page.evaluate(() => {
        quitterLaPresentation();
        const doc = images[0];
        modeDocument = 'page';
        selectedItems = [{ type: 'image', id: doc.id }];
        majBarreDocument();
        panX = 0; panY = 0; zoom = 1;
        const c = document.getElementById('board');
        const avant = { ch: doc.ch, panY };
        c.dispatchEvent(new WheelEvent('wheel', {
            deltaY: -300, clientX: doc.x * zoom + panX + 10, clientY: doc.y * zoom + panY + 10,
            cancelable: true, bubbles: true }));
        return { cadrageChange: doc.ch !== avant.ch, vueImmobile: panY === avant.panY };
    });
    r.verifie('hors présentation, la molette zoome toujours la page dans son cadre',
        horsPresentation.cadrageChange && horsPresentation.vueImmobile,
        JSON.stringify(horsPresentation));

    await page.evaluate(() => {
        // Le faux document quitte le registre : il ferait feuilleter dans le
        // vide les blocs qui suivent.
        documentsPdf.delete('x');
        if (!presentationEnCours) presenterLeDocument();
    });

    // ---------------------------------------------------------------
    // CE QUE LA BARRE MONTRE EN PLEIN ÉCRAN
    // On est là pour montrer la page à la classe. « Cadre / coulisser » ne dit
    // plus rien de vrai — le glisser prend la page comme une main — et l'on ne
    // débite pas un poly devant trente élèves.
    // ---------------------------------------------------------------
    const barreDuPlein = await page.evaluate(() => {
        // Un vrai PDF garde sa pagination en plein écran : on remet le faux
        // document au registre le temps de ce bloc.
        documentsPdf.set('x', { pages: 3 });
        majBarreDocument();
        const vu = (id) => {
            const el = document.getElementById(id);
            return !!el && getComputedStyle(el).display !== 'none';
        };
        const bouton = document.getElementById('doc-plein-ecran');
        const enPlein = {
            presentation: !!presentationEnCours,
            modes: vu('doc-modes'), reperer: vu('doc-reperer'),
            // Ce qui reste : feuilleter, écrire, découper au besoin.
            pages: vu('doc-pages'), decouper: vu('doc-decouper'),
            plein: vu('doc-plein-ecran'), allume: bouton.classList.contains('actif')
        };
        // LES OUTILS PAR-DESSUS LA PAGE SONT LE BOUTON D'À CÔTÉ, et il ne
        // touche pas au plein écran : la page reste en grand.
        const barres = document.getElementById('doc-barres');
        // LA PORTE DES OUTILS, OÙ QU'ELLE SOIT. Depuis que la barre du
        // document se dresse dans le rail, cet office y était DEUX FOIS : le
        // « ⊞ » de la barre et l'onglet « Outils » de la bande, à cinquante
        // pixels l'un de l'autre. Le doublon s'en va, celui qui porte son mot
        // reste. On compte donc les portes ouvertes, et l'on en veut UNE :
        // zéro, l'office est perdu ; deux, il se dédouble.
        // Et l'on compte ce qu'on VOIT — un enfant de parent caché garde son
        // « display » à lui, seul le rectangle dit la vérité.
        const porteDesOutils = () => ['doc-barres', 'rail-outils'].filter(id => {
            const e = document.getElementById(id);
            if (!e || e.hidden) return false;
            const q = e.getBoundingClientRect();
            return q.width > 3 && q.height > 3;
        }).length;
        const barresVisible = porteDesOutils();
        barres.click();
        majBarreDocument();
        const avecBarres = {
            presentation: !!presentationEnCours,
            focus: document.body.classList.contains('focus-mode'),
            modes: vu('doc-modes'), reperer: vu('doc-reperer'),
            plein: bouton.classList.contains('actif'),
            allume: barres.classList.contains('actif')
        };
        // ET ON LES RANGE SANS SORTIR DU PLEIN ÉCRAN : l'appui de trop qui
        // refermait tout n'existe plus.
        barres.click();
        majBarreDocument();
        const rangees = { presentation: !!presentationEnCours,
                          focus: document.body.classList.contains('focus-mode'),
                          allume: barres.classList.contains('actif') };
        // LE PLEIN ÉCRAN, LUI, EN SORT DU PREMIER COUP.
        bouton.click();
        majBarreDocument();
        const sorti = {
            presentation: !!presentationEnCours,
            modes: vu('doc-modes'), reperer: vu('doc-reperer'),
            allume: bouton.classList.contains('actif'),
            barresVisible: porteDesOutils()
        };
        // ET Y RENTRE.
        bouton.click();
        majBarreDocument();
        const rentre = { presentation: !!presentationEnCours,
                         allume: bouton.classList.contains('actif') };
        documentsPdf.delete('x');
        majBarreDocument();
        return { enPlein, barresVisible, avecBarres, rangees, sorti, rentre };
    });
    r.verifie('le plein écran a enfin un bouton, et il est allumé quand on y est',
        barreDuPlein.enPlein.plein && barreDuPlein.enPlein.allume, JSON.stringify(barreDuPlein.enPlein));
    r.egal('en plein écran, « cadre / coulisser » et « Repérer » s\'effacent',
        { modes: barreDuPlein.enPlein.modes, reperer: barreDuPlein.enPlein.reperer },
        { modes: false, reperer: false });
    r.egal('mais on garde de quoi feuilleter et de quoi découper',
        { pages: barreDuPlein.enPlein.pages, decouper: barreDuPlein.enPlein.decouper },
        { pages: true, decouper: true });
    // LES OUTILS PAR-DESSUS LA PAGE. C'est ce qui manquait — on projetait un
    // exercice, on voulait l'annoter, il fallait tout quitter, écrire, et tout
    // remettre en grand. Le bouton est à côté de celui du plein écran, et il
    // ne paraît que pendant qu'on présente : hors présentation, les barres
    // sont là, il n'y a rien à montrer ni à ranger.
    r.egal('le bouton des outils ne paraît qu\'en présentation — et une seule fois',
        { enPresentation: barreDuPlein.barresVisible,
          horsPresentation: barreDuPlein.sorti.barresVisible },
        { enPresentation: 1, horsPresentation: 0 });
    r.egal('il rend les barres SANS quitter le plein écran',
        { presentation: barreDuPlein.avecBarres.presentation,
          focus: barreDuPlein.avecBarres.focus,
          plein: barreDuPlein.avecBarres.plein,
          allume: barreDuPlein.avecBarres.allume },
        { presentation: true, focus: false, plein: true, allume: true });
    r.egal('et il les range sans en sortir non plus : plus d\'appui de trop',
        { presentation: barreDuPlein.rangees.presentation,
          focus: barreDuPlein.rangees.focus,
          allume: barreDuPlein.rangees.allume },
        { presentation: true, focus: true, allume: false });
    r.egal('le bouton du plein écran, lui, en sort du premier coup',
        { presentation: barreDuPlein.sorti.presentation, allume: barreDuPlein.sorti.allume,
          modes: barreDuPlein.sorti.modes, reperer: barreDuPlein.sorti.reperer },
        { presentation: false, allume: false, modes: true, reperer: true });
    r.egal('et il y rentre',
        { presentation: barreDuPlein.rentre.presentation, allume: barreDuPlein.rentre.allume },
        { presentation: true, allume: true });

    // ---------------------------------------------------------------
    // DEUX QUESTIONS, DEUX BOUTONS
    // « Les boutons quitter le plein écran et sortir du plein écran du
    //   navigateur n'ont aucun intérêt. » Les deux menaient au même endroit ;
    //   il manquait celui qu'on veut vraiment — garder la page en grand ET
    //   récupérer ses outils. Un cycle à trois temps l'a d'abord donné, mais
    //   par un seul bouton : deux appuis pour ses outils, et le suivant
    //   refermait tout. « Rajoute pour la barre du pdf la sortie ou non du
    //   plein écran (enlève le cycle) et une icône pour l'affichage ou non
    //   des toolbar. » Chacun ne répond plus qu'à une question.
    // ---------------------------------------------------------------
    const cycle = await page.evaluate(async () => {
        const bouton = document.getElementById('doc-plein-ecran');
        const barres = document.getElementById('doc-barres');
        // ON ATTEND LA TRANSITION, ON NE LA DEVINE PAS.
        //
        // Le code du tableau le dit lui-même : « requestFullscreen et
        // exitFullscreen sont LENTS — le gestionnaire de fenêtres
        // redimensionne la fenêtre, cela prend des dixièmes de seconde — mais
        // document.fullscreenElement ne change qu'À LA FIN. » Ce contrôle
        // attendait 350 ms et lisait l'état : il passait seul, et tombait une
        // fois dans la suite complète, machine chargée, en rendant
        // « plein: false ». Ce n'était pas le tableau qui avait tort, c'était
        // la montre. On attend donc l'état voulu, jusqu'à trois secondes.
        const attendreLePlein = async (veut) => {
            for (let i = 0; i < 60; i++) {
                if (!!document.fullscreenElement === veut) return true;
                await new Promise(r => setTimeout(r, 50));
            }
            return false;
        };
        const releve = () => ({
            etat: etatDuPleinEcran(),
            presentation: !!presentationEnCours,
            focus: document.body.classList.contains('focus-mode'),
            plein: !!document.fullscreenElement,
            aide: bouton.getAttribute('data-tooltip'),
            aideBarres: barres.getAttribute('data-tooltip'),
            icone: (document.getElementById('doc-plein-ecran-icone') || {}).innerHTML || ''
        });
        // On repart à plat.
        if (presentationEnCours) quitterLaPresentation();
        if (document.fullscreenElement) { try { await document.exitFullscreen(); } catch (e) { } }
        await new Promise(r => setTimeout(r, 200));
        majBarreDocument();
        const depart = releve();

        bouton.click();
        await attendreLePlein(true);
        majBarreDocument();
        const premier = releve();

        barres.click();
        await new Promise(r => setTimeout(r, 250));
        majBarreDocument();
        const second = releve();

        // Et le plein écran ferme tout d'un seul appui, quel que soit l'état
        // des barres : c'est là que le cycle piégeait.
        bouton.click();
        await attendreLePlein(false);
        majBarreDocument();
        const troisieme = releve();
        return { depart, premier, second, troisieme,
                 disparu: !document.getElementById('doc-sortir-navigateur') };
    });
    r.egal('le bouton du plein écran met la page seule, en grand, barres effacées',
        { etat: cycle.premier.etat, presentation: cycle.premier.presentation,
          focus: cycle.premier.focus, plein: cycle.premier.plein },
        { etat: 1, presentation: true, focus: true, plein: true });
    r.egal('celui des outils les rend, et la page reste en grand',
        { etat: cycle.second.etat, presentation: cycle.second.presentation,
          focus: cycle.second.focus, plein: cycle.second.plein },
        { etat: 2, presentation: true, focus: false, plein: true });
    r.egal('et le plein écran sort de tout d\'un seul appui, barres montrées ou non',
        { etat: cycle.troisieme.etat, presentation: cycle.troisieme.presentation,
          focus: cycle.troisieme.focus, plein: cycle.troisieme.plein },
        { etat: 0, presentation: false, focus: false, plein: false });
    r.verifie('chaque bouton dit ce qu\'il fait, et l\'icône du plein écran change',
        // « PROJETER » ET NON « PLEIN ÉCRAN » : ce bouton-ci met LA PAGE en
        // grand, et son voisin du coin met la FENÊTRE en grand. Tant qu'ils
        // partageaient le mot et l'icône, on croyait à plusieurs plein écran.
        /Projeter la page/.test(cycle.depart.aide)
        && /Rendre la page au tableau/.test(cycle.premier.aide)
        && /Rendre la page au tableau/.test(cycle.second.aide)
        && /[Mm]ontrer les outils/.test(cycle.premier.aideBarres)
        && /[Rr]anger les outils/.test(cycle.second.aideBarres)
        && cycle.depart.icone !== cycle.premier.icone,
        JSON.stringify({ depart: cycle.depart.aide, premier: cycle.premier.aide,
                         second: cycle.second.aide, barres1: cycle.premier.aideBarres,
                         barres2: cycle.second.aideBarres }));
    r.verifie('et le bouton « sortir du plein écran du navigateur » a disparu : il ne servait à rien',
        cycle.disparu, String(cycle.disparu));

    // ON REND L'ÉCRAN TEL QU'ON L'A TROUVÉ, ET DANS UN ÉTAT DÉCIDÉ.
    // Le cadrage de la présentation est repris 250 ms plus tard : le plein
    // écran du NAVIGATEUR redimensionne la fenêtre — ici 800 pixels de haut
    // deviennent 893 — et l'on ne peut pas cadrer avant de connaître la taille
    // qu'on aura. La page se retrouvait donc cadrée pour une fenêtre qui
    // n'était plus, et débordait de l'écran : ce qui suit lit un pixel du coin,
    // et tombait tantôt sur le fond, tantôt sur le bord de la page. On laisse
    // retomber ce qui est en vol, puis on recadre sur la taille COURANTE.
    await page.waitForTimeout(320);
    await page.evaluate(() => { cadrerSurLObjet(images[0], 1); draw(); });

    // Quitter le mode Focus met fin à la présentation, fond sombre compris
    const sortie = await page.evaluate(() => {
        // ON MESURE UN PIXEL : il faut donc que l'écran soit dans un état
        // décidé. Le plein écran du NAVIGATEUR change la taille de la fenêtre
        // sous nos pieds, et un glissement de zoom peut encore être en vol :
        // on les coupe, et on cadre la page à 60 % pour que le coin qu'on lit
        // soit franchement HORS de la page.
        zoomVise = null; ancreDuZoom = null;
        cadrerSurLObjet(images[0], 0.6);
        draw();
        toggleFocusMode();
        draw();

        const g = document.getElementById('board').getContext('2d');
        const bord = g.getImageData(4, 4, 1, 1).data;
        const d0 = images[0];
        return { enCours: presentationEnCours, clair: bord[0] > 150, px: [bord[0],bord[1],bord[2]],
                 focus: document.body.classList.contains('focus-mode'),
                 // Le coin lu est bien hors de la page : sinon on ne mesurerait
                 // pas le pourtour mais le document lui-même.
                 horsPage: (d0.x * zoom + panX) > 12 && (d0.y * zoom + panY) > 12 };
    });
    r.verifie('quitter le mode Focus met fin à la présentation', !sortie.enCours);
    r.verifie('le coin qu\'on mesure est bien en dehors de la page', sortie.horsPage, JSON.stringify(sortie));
    r.verifie('et le fond sombre s\'en va avec elle', sortie.clair, JSON.stringify(sortie));

    await page.evaluate(() => { if (!document.body.classList.contains('focus-mode')) toggleFocusMode(); });

    // Le cœur « Soutenir le projet » ne reste pas devant la classe.
    // Il s'efface en fondu : on laisse la transition se terminer.
    await page.waitForTimeout(400);
    const cacheEnFocus = await page.evaluate(() =>
        getComputedStyle(document.getElementById('donate-float-btn')).opacity === '0');
    await page.evaluate(() => document.body.classList.remove('focus-mode'));
    await page.waitForTimeout(400);
    const coeur = {
        cache: cacheEnFocus,
        visibleHorsFocus: await page.evaluate(() =>
            getComputedStyle(document.getElementById('donate-float-btn')).opacity !== '0')
    };
    r.verifie('le bouton « Soutenir » s\'efface en mode Focus', coeur.cache);
    r.verifie('et revient quand on en sort', coeur.visibleHorsFocus);

    // La touche « D » au clavier : c'est elle le vrai raccourci, Ctrl+L
    // n'étant pas récupérable au navigateur.
    const parLaTouche = await page.evaluate(() => {
        document.body.classList.remove('focus-mode');
        modeDocument = 'cadre';
        panX = 0; panY = 0; zoom = 1;
        setMode('pointer'); selectedItems = [];
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'd', bubbles: true }));
        return { mode: modeDocument, focus: document.body.classList.contains('focus-mode') };
    });
    r.egal('« D » projette le document, et l\'on peut naviguer dedans', parLaTouche.mode, 'page');
    r.verifie('et efface l\'interface', parLaTouche.focus);

    // Sans document, on le dit plutôt que de ne rien faire
    const sansDoc = await page.evaluate(() => {
        images.length = 0; selectedItems = [];
        return presenterLeDocument();
    });
    r.verifie('sans document, la présentation ne fait rien', sansDoc === false);

    // Les combinaisons sont écrites dans l'aide
    const aideCombines = await page.evaluate(() => {
        remplirAideRaccourcis();
        const t = (document.getElementById('aide-raccourcis-combines') || {}).textContent || '';
        return { t, n: RACCOURCIS_COMBINES.length };
    });
    // L'aide se cherche : un champ filtre tout, les rubriques défilent
    const recherche = await page.evaluate(() => {
        document.getElementById('btn-help').click();
        const sections = Array.from(document.querySelectorAll('#aide-pages .aide-section'));
        const visibles = () => sections.filter(s => !s.hidden).length;
        const lignesVisibles = () =>
            Array.from(document.querySelectorAll('#aide-pages li, #aide-pages .aide-rac'))
                .filter(l => !l.hidden).length;
        const auDebut = { sections: sections.length, visibles: visibles(), lignes: lignesVisibles() };

        filtrerLAide('post-it');
        const postit = { visibles: visibles(), lignes: lignesVisibles(),
                         textes: Array.from(document.querySelectorAll('#aide-pages li:not([hidden]), #aide-pages .aide-rac:not([hidden])'))
                             .map(l => l.textContent.slice(0, 40)) };

        filtrerLAide('zzzz introuvable');
        const rien = { visibles: visibles(), message: !document.getElementById('aide-rien').hidden };

        filtrerLAide('');
        const remis = { visibles: visibles(), lignes: lignesVisibles() };

        // Une seule colonne : plus de grille à deux colonnes
        const colonnes = getComputedStyle(document.getElementById('aide-pages')).gridTemplateColumns;
        // Le titre de rubrique reste collé en haut pendant qu'on défile
        const collant = getComputedStyle(sections[0].querySelector('h3')).position;
        document.getElementById('help-modal').style.display = 'none';
        return { auDebut, postit, rien, remis, colonnes, collant };
    });
    // Le nombre de rubriques bouge quand on ajoute un outil : ce qui compte
    // est qu'elles soient TOUTES visibles au départ, aucune repliée.
    r.verifie('les rubriques sont nombreuses', recherche.auDebut.sections >= 7,
        String(recherche.auDebut.sections));
    r.egal('et toutes lisibles d\'une traite, aucune repliée',
        recherche.auDebut.visibles, recherche.auDebut.sections);
    r.verifie('l\'aide n\'est plus en onglets : tout défile',
        recherche.auDebut.lignes > 40, String(recherche.auDebut.lignes));
    r.verifie('chercher « post-it » ne garde que ce qui en parle',
        recherche.postit.lignes > 0 && recherche.postit.lignes < recherche.auDebut.lignes
        && recherche.postit.textes.every(t => /post-it|Note/i.test(t)),
        JSON.stringify(recherche.postit.textes));
    r.verifie('et referme les rubriques devenues vides',
        recherche.postit.visibles < 7, String(recherche.postit.visibles));
    r.verifie('une recherche sans réponse le dit',
        recherche.rien.visibles === 0 && recherche.rien.message, JSON.stringify(recherche.rien));
    r.egal('effacer la recherche rend toute l\'aide',
        [recherche.remis.visibles, recherche.remis.lignes],
        [recherche.auDebut.visibles, recherche.auDebut.lignes]);
    r.verifie('l\'aide n\'est plus en deux colonnes',
        !/\d+px\s+\d+px/.test(recherche.colonnes), recherche.colonnes);
    r.egal('le titre de rubrique reste collé en haut', recherche.collant, 'sticky');

    // Apprendre les raccourcis en travaillant : le logiciel souffle la touche
    // quand on clique le bouton, et se tait dès qu'elle est acquise.
    const appris = await page.evaluate(() => {
        localStorage.removeItem('auTableau_raccourcis_v1');
        localStorage.removeItem('auTableau_souffler_raccourcis');
        // On repart d'une mémoire vide
        Object.keys(window.memoireRaccourcis || {}).forEach(k => delete window.memoireRaccourcis[k]);
        const bouton = document.querySelector('.btn[data-raccourci="C"]');
        const bulle = () => document.getElementById('bulle-raccourci');
        const visible = () => !!(bulle() && bulle().classList.contains('visible'));

        // Un premier clic compte, mais n'a pas encore de raison de souffler :
        // la bulle attend qu'on ait pris l'habitude du bouton.
        bouton.click();
        const apres1 = { etat: etatDuRaccourci('C'), souris: ficheRaccourci('C').souris };
        // Un second : on clique souvent, jamais au clavier — on souffle
        const soufflé = soufflerLaTouche(bouton, 'C');
        const texte = bulle() ? bulle().textContent : '';

        // Trois usages au clavier : acquis, et l'on se tait pour de bon
        noterUsage('C', 'clavier'); noterUsage('C', 'clavier'); noterUsage('C', 'clavier');
        const acquis = etatDuRaccourci('C');
        const encore = soufflerLaTouche(bouton, 'C');

        // L'interrupteur coupe tout
        Object.keys(window.memoireRaccourcis).forEach(k => delete window.memoireRaccourcis[k]);
        reglerSouffler(false);
        const coupe = soufflerLaTouche(bouton, 'C');
        reglerSouffler(true);
        return { apres1, soufflé, texte, acquis, encore, coupe, visibleAvant: visible() };
    });
    r.egal('cliquer un bouton compte comme un usage à la souris', appris.apres1.souris, 1);
    r.verifie('la touche est soufflée quand on préfère la souris', appris.soufflé);
    r.verifie('et la bulle porte la touche', /C/.test(appris.texte) && /même chose/.test(appris.texte), appris.texte);
    r.egal('deux clics sans clavier : le raccourci passe « à essayer »',
        await page.evaluate(() => {
            Object.keys(window.memoireRaccourcis).forEach(k => delete window.memoireRaccourcis[k]);
            noterUsage('C', 'souris'); noterUsage('C', 'souris');
            return etatDuRaccourci('C');
        }), 'a-essayer');
    r.egal('trois usages au clavier : acquis', appris.acquis, 'acquis');
    r.verifie('une fois acquis, on ne souffle plus', appris.encore === false);
    r.verifie('et l\'interrupteur coupe les bulles', appris.coupe === false);

    // Le raccourci clique le bouton lui-même : cela ne doit pas compter
    // comme un clic de souris, sinon on se soufflerait la touche à soi-même.
    const auClavier = await page.evaluate(() => {
        Object.keys(window.memoireRaccourcis).forEach(k => delete window.memoireRaccourcis[k]);
        setMode('pointer');
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'c', bubbles: true }));
        return { ...ficheRaccourci('C'), mode };
    });
    r.egal('la touche C choisit bien le crayon', auClavier.mode, 'freehand');
    r.egal('elle est comptée au clavier', auClavier.clavier, 1);
    r.egal('et pas à la souris, bien qu\'elle clique le bouton', auClavier.souris, 0);

    // La jauge dit où l'on en est
    const jauge = await page.evaluate(() => {
        Object.keys(window.memoireRaccourcis).forEach(k => delete window.memoireRaccourcis[k]);
        ['C', 'T', 'S'].forEach(t => { noterUsage(t, 'clavier'); noterUsage(t, 'clavier'); noterUsage(t, 'clavier'); });
        remplirAideRaccourcis();
        return {
            texte: document.getElementById('aide-progres-texte').textContent,
            largeur: document.querySelector('#aide-progres .aide-jauge > i').style.width,
            marques: document.querySelectorAll('#aide-pages .aide-rac.acquis').length
        };
    });
    r.verifie('la jauge annonce les raccourcis acquis', /^3 raccourcis sur \d+/.test(jauge.texte), jauge.texte);
    r.verifie('et se remplit', parseFloat(jauge.largeur) > 0, jauge.largeur);
    r.egal('les trois sont marqués « acquis » dans la liste', jauge.marques, 3);

    r.egal('quatre combinaisons documentées', aideCombines.n, 4);
    r.verifie('et l\'aide les affiche toutes',
        /Ctrl\+Maj\+1/.test(aideCombines.t) && /Ctrl\+Maj\+F/.test(aideCombines.t)
        && /Ctrl\+K/.test(aideCombines.t) && /Ctrl\+Maj\+L/.test(aideCombines.t), aideCombines.t);

    await page.evaluate(() => {
        document.body.classList.remove('focus-mode');
        images.length = 0; texts.length = 0; selectedItems = [];
        modeDocument = 'cadre'; setMode('pointer'); draw();
    });

    // L'AIDE COUVRE CE QUI NE S'INVENTE PAS. Deux gestes se sont révélés
    // incompréhensibles sans un mot d'explication : la classe (une fenêtre,
    // trois vues) et la séance (garder la préparation, puis la rappeler).
    // Ils étaient absents de l'aide, ou noyés au milieu du compas.
    const aideMetier = await page.evaluate(() => {
        document.getElementById('btn-help').click();
        const titres = Array.from(document.querySelectorAll('#aide-pages .aide-section h3'))
            .map(h => h.textContent.trim());
        const cherche = (mot) => {
            filtrerLAide(mot);
            const n = Array.from(document.querySelectorAll('#aide-pages li:not([hidden])')).length;
            filtrerLAide('');
            return n;
        };
        const texte = document.getElementById('aide-pages').textContent;
        const resultats = {
            preparation: cherche('préparation'),
            appel: cherche('appel'),
            hasard: cherche('hasard')
        };
        // Le mot-à-mot des deux boutons du menu : l'aide doit nommer ce que
        // l'écran nomme, sinon la recherche ne trouve rien.
        const memeMots = {
            garder: texte.includes('Garder ce tableau comme préparation'),
            refaire: texte.includes('Refaire cette séance avec une autre classe'),
            enClasse: texte.includes('En classe')
        };
        document.getElementById('help-modal').style.display = 'none';
        return { titres, resultats, memeMots };
    });
    r.verifie('l\'aide a une rubrique pour les classes, le plan et la séance',
        aideMetier.titres.some(t => /Mes classes/.test(t))
        && aideMetier.titres.some(t => /plan de classe/i.test(t))
        && aideMetier.titres.some(t => /séance/i.test(t)),
        aideMetier.titres.join(' | '));
    r.verifie('« préparation », « appel » et « hasard » y trouvent des réponses',
        aideMetier.resultats.preparation >= 3 && aideMetier.resultats.appel >= 2
        && aideMetier.resultats.hasard >= 1, JSON.stringify(aideMetier.resultats));
    r.egal('elle nomme les commandes comme l\'écran les nomme',
        aideMetier.memeMots, { garder: true, refaire: true, enClasse: true });

    // LES PASTILLES NE S'EMPILENT PLUS.
    //
    // « Je trouve que parfois les toasts s'accumulent très vite et très
    // fort. » Il y avait déjà deux règles — pas deux fois le même message, pas
    // plus de trois pastilles — et elles laissaient passer l'essentiel.
    const pastilles = await page.evaluate(async () => {
        const attendre = ms => new Promise(res => setTimeout(res, ms));
        const vider = () => document.querySelectorAll('.toast').forEach(t => t.remove());
        const lire = () => [...document.querySelectorAll('.toast')].map(t => t.innerText.trim());

        vider();
        showToast('Tableau sauvegardé !');
        showToast('Tableau sauvegardé !');
        showToast('Tableau sauvegardé !');
        await attendre(60);
        const meme = { pastilles: document.querySelectorAll('.toast').length,
                       compte: (document.querySelector('.toast-compte') || {}).textContent };

        // LE TROU DE LA PREMIÈRE RÈGLE : elle ne regardait que la DERNIÈRE
        // pastille. Une alternance passait donc tout entière — et c'est
        // exactement ce que fait un geste qui en déclenche un autre en boucle.
        vider();
        showToast('A'); showToast('B'); showToast('A'); showToast('B');
        await attendre(60);
        const alterne = { pastilles: document.querySelectorAll('.toast').length,
                          comptes: [...document.querySelectorAll('.toast-compte')]
                              .map(c => c.textContent).filter(Boolean) };

        // ET JAMAIS PLUS DE DEUX PASTILLES.
        vider();
        ['un', 'deux', 'trois', 'quatre', 'cinq'].forEach(m => showToast(m));
        await attendre(60);
        const beaucoup = { pastilles: document.querySelectorAll('.toast').length, texte: lire() };

        // UNE PASTILLE FINIT TOUJOURS PAR PARTIR. Le même message répété
        // relance son minuteur : sans plafond, une pastille se maintenait en
        // vie tant que le message revenait, et restait au bas du tableau du
        // début à la fin de la leçon.
        vider();
        const t0 = Date.now();
        showToast('sans fin');
        for (let k = 0; k < 8; k++) { await attendre(900); showToast('sans fin'); }
        await attendre(400);
        // Elle part, et le message suivant en rouvre une NEUVE : ce qu'on
        // mesure, c'est que le compteur est reparti de bas — la pastille qui
        // reste n'est pas celle du début, qui aurait affiché « ×9 ».
        const c = document.querySelector('.toast-compte');
        const t = document.querySelector('.toast');
        const plafond = { compte: c ? c.textContent : '',
                          age: t ? Date.now() - Number(t.dataset.ne || 0) : -1,
                          vecu: Date.now() - t0 };
        vider();
        return { meme, alterne, beaucoup, plafond };
    });
    r.egal('le même message trois fois de suite n\'en fait qu\'un',
        pastilles.meme.pastilles, 1);
    r.egal('et il dit combien de fois, au lieu de se répéter',
        pastilles.meme.compte, '×3');
    r.verifie('une alternance ne passe plus : on regarde toute la pile, pas la dernière',
        pastilles.alterne.pastilles === 2
        && JSON.stringify(pastilles.alterne.comptes) === JSON.stringify(['×2', '×2']),
        JSON.stringify(pastilles.alterne));
    r.egal('et il n\'en reste jamais plus de deux — les plus anciennes partent',
        pastilles.beaucoup, { pastilles: 2, texte: ['quatre', 'cinq'] });
    r.verifie('une pastille entretenue par son propre message finit par partir',
        pastilles.plafond.vecu > 7000 && pastilles.plafond.age >= 0
        && pastilles.plafond.age < 6000 && pastilles.plafond.compte !== '×9',
        JSON.stringify(pastilles.plafond));


    // ------------------------------------------------------------------
    // AU CLAVIER, ON VOIT OÙ L'ON EST
    //
    // Vingt-cinq appuis sur Tab depuis le démarrage : DIX-NEUF arrêts
    // n'affichaient rien. On tabulait à l'aveugle sur toute la barre d'outils.
    // La feuille de style portait vingt-six « outline: none » contre six
    // remplacements — vingt suppressions sèches.
    //
    // DEUX PIÈGES DE MESURE, tous deux rencontrés ici :
    // · « focus() » en JavaScript ne déclenche PAS « :focus-visible ». Il faut
    //   presser Tab pour de vrai, sans quoi la mesure dit le contraire du vrai.
    // · les boutons portent « transition: all 0.2s » : lire le contour aussitôt
    //   après l'appui, c'est le lire à zéro, au début de son animation. On
    //   attend qu'elle finisse.
    // ------------------------------------------------------------------
    await page.evaluate(() => document.body.focus());
    const marques = [];
    for (let i = 0; i < 25; i++) {
        await page.keyboard.press('Tab');
        await page.waitForTimeout(260);
        const vu = await page.evaluate(() => {
            const a = document.activeElement;
            if (!a || a === document.body) return null;
            const s = getComputedStyle(a);
            const large = parseFloat(s.outlineWidth) || 0;
            return {
                quoi: a.id || (a.className || '').toString().slice(0, 24) || a.tagName,
                marque: (s.outlineStyle !== 'none' && large >= 2)
                        || (s.boxShadow && s.boxShadow !== 'none')
            };
        });
        if (vu) marques.push(vu);
    }
    r.verifie('la tabulation atteint assez de commandes pour que ceci ait un sens',
        marques.length >= 20, String(marques.length));
    r.egal('chaque arrêt du clavier se voit', marques.filter(m => !m.marque).map(m => m.quoi), []);

    // ==================================================================
    // CTRL+L, EMPRUNTÉ AU NAVIGATEUR
    //
    // « On ne peut vraiment pas intercepter le Ctrl+L du navigateur pour éviter
    // Ctrl+Maj+L pour le PDF et garder les mêmes réflexes qu'Acrobat ? »
    //
    // Dans un onglet, non : la touche appartient à la barre d'adresse et la
    // page ne la reçoit pas. EN PLEIN ÉCRAN, si : le navigateur sait prêter ses
    // touches réservées — « navigator.keyboard.lock » —, et l'on lui emprunte
    // la seule touche L le temps du plein écran.
    //
    // CE QUE CE CONTRÔLE PEUT MESURER, ET CE QU'IL NE PEUT PAS. Il vérifie
    // notre côté du marché : on demande la touche en entrant, on la rend en
    // sortant, on n'agit que quand on la tient. Que Chrome la cède vraiment ne
    // se mesure pas ici — l'épreuve envoie ses touches directement à la page,
    // par-dessus le navigateur. C'est justement pourquoi la condition
    // « laToucheLEstANous » existe : sans elle, un navigateur qui enverrait
    // l'événement À LA PAGE tout en ouvrant SA barre d'adresse ferait les deux
    // choses d'un coup.
    // On se donne un document à projeter, et l'on revient dans un onglet
    // ordinaire : ce chapitre a essayé le plein écran plus haut, et le mesurer
    // sans sortir d'abord, c'est croire qu'on est dans un onglet alors qu'on
    // tient encore la touche — le premier jet est tombé là-dessus.
    await page.evaluate(async () => {
        if (typeof quitterLaPresentation === 'function') quitterLaPresentation();
        if (document.fullscreenElement) await document.exitFullscreen().catch(() => { });
        panX = 0; panY = 0; zoom = 1;
        images.length = 0; texts.length = 0;
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="560">'
            + '<rect width="400" height="560" fill="#fff" stroke="#333"/></svg>';
        const st = await new Promise(ok => createStampFromSVG(svg, ok));
        images.push({ id: nextId++, x: 0, y: 0, w: 400, h: 560, cx: 0, cy: 0,
            cw: st.w, ch: st.h, src: st.src, z: globalZ++, fileName: 'doc.pdf',
            pluginData: { id: 'pdfDoc', page: 1, pages: 1, cle: 'k' } });
        selectedItems = [{ type: 'image', id: images[0].id }];
        // On note ce qu'on demande au navigateur, et ce qu'on lui rend.
        window.__journalDuClavier = [];
        const vraiLock = navigator.keyboard.lock.bind(navigator.keyboard);
        const vraiUnlock = navigator.keyboard.unlock.bind(navigator.keyboard);
        navigator.keyboard.lock = (t) => {
            window.__journalDuClavier.push('emprunte:' + (t || []).join('+')); return vraiLock(t);
        };
        navigator.keyboard.unlock = () => {
            window.__journalDuClavier.push('rend'); return vraiUnlock();
        };
    });
    await page.waitForTimeout(600);
    const etatL = () => page.evaluate(() => ({
        plein: !!document.fullscreenElement,
        aNous: laToucheLEstANous(),
        projette: !!presentationEnCours,
        mode: ['standalone', 'fullscreen', 'minimal-ui', 'browser']
            .filter(m => matchMedia('(display-mode: ' + m + ')').matches).join(',')
    }));

    // 1. DANS UN ONGLET : la touche n'est pas à nous, et rien ne bouge.
    const avant = await etatL();
    await page.keyboard.press('Control+l');
    await page.waitForTimeout(300);
    const onglet = await etatL();
    r.egal('la fenêtre est bien un onglet ordinaire', avant.mode, 'browser');
    r.egal('dans un onglet, la touche L n\'est pas à nous', avant.aNous, false);
    r.egal('ET CTRL+L N\'Y FAIT DONC RIEN', onglet.projette, false, JSON.stringify(onglet));

    // 2. Ctrl+Maj+L, qui marche partout : c'est le filet.
    await page.keyboard.press('Control+Shift+l');
    await page.waitForTimeout(400);
    const filet = await etatL();
    r.egal('tandis que Ctrl+Maj+L projette, lui, partout', filet.projette, true, JSON.stringify(filet));
    await page.evaluate(async () => {
        quitterLaPresentation();
        if (document.fullscreenElement) await document.exitFullscreen().catch(() => { });
    });
    await page.waitForTimeout(600);

    // 3. EN PLEIN ÉCRAN : on emprunte, et Ctrl+L seul projette. Le plein écran
    // se demande par SON raccourci — une vraie frappe, car le navigateur ne
    // l'accorde qu'à un geste d'utilisateur, et un événement fabriqué n'en est
    // pas un : le premier jet appelait « requestFullscreen » à la main et se
    // faisait refuser.
    await page.keyboard.press('Control+Shift+f');
    // Même raison qu'au-dessus : on attend que la fenêtre ait fini de
    // s'agrandir, on ne parie pas sur neuf cents millisecondes.
    await page.waitForFunction(() => !!document.fullscreenElement, { timeout: 5000 })
        .catch(() => { /* on laissera le contrôle le dire */ });
    await page.waitForTimeout(250);          // le prêt de la touche suit l'événement
    const dedans = await etatL();
    r.egal('le plein écran s\'obtient', dedans.plein, true, JSON.stringify(dedans));
    r.egal('et le navigateur y prête la touche L', dedans.aNous, true, JSON.stringify(dedans));
    await page.keyboard.press('Control+l');
    await page.waitForTimeout(400);
    const projete = await etatL();
    r.egal('CTRL+L SEUL PROJETTE ALORS, COMME DANS ACROBAT', projete.projette, true, JSON.stringify(projete));

    // 4. ET L'ON REND LA TOUCHE EN SORTANT.
    await page.evaluate(async () => {
        quitterLaPresentation();
        if (document.fullscreenElement) await document.exitFullscreen().catch(() => { });
    });
    await page.waitForFunction(() => !document.fullscreenElement, { timeout: 5000 })
        .catch(() => { });
    await page.waitForTimeout(250);
    const dehors = await etatL();
    r.egal('en sortant, on n\'est plus en plein écran', dehors.plein, false, JSON.stringify(dehors));
    r.egal('LA TOUCHE EST RENDUE', dehors.aNous, false, JSON.stringify(dehors));
    await page.keyboard.press('Control+l');
    await page.waitForTimeout(300);
    r.egal('et Ctrl+L ne fait plus rien', (await etatL()).projette, false);

    // ON N'EMPRUNTE QUE LA TOUCHE L. Verrouiller tout le clavier prendrait
    // Ctrl+T, Ctrl+W, Échap — on rendrait la fenêtre inquittable.
    const journal = await page.evaluate(() => window.__journalDuClavier.slice());
    // On entre deux fois en plein écran au cours de cette section — la
    // projection y entre d'elle-même —, donc deux emprunts : ce qui compte
    // n'est pas leur nombre mais qu'AUCUN AUTRE nom de touche n'y paraisse.
    const empruntes = journal.filter(x => x.indexOf('emprunte') === 0);
    r.verifie('on a bien emprunté quelque chose', empruntes.length > 0, JSON.stringify(journal));
    r.egal('et jamais autre chose que « KeyL »',
        Array.from(new Set(empruntes)), ['emprunte:KeyL']);
    r.egal('et le dernier mot est de la rendre', journal[journal.length - 1], 'rend',
        JSON.stringify(journal));

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
