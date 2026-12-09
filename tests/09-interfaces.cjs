// Interfaces fournies : des configurations prêtes à l'emploi, par niveau et
// par usage, pour ne pas mettre 83 outils devant un collègue qui débute.
const { creerRapport, ouvrirApp } = require('./harness.cjs');

const ATTENDUES = [
    'Maternelle — grande section',
    'CP – CE1 (cycle 2)',
    'CE2 – CM2 (cycle 3)',
    'Collège',
    'Lycée',
    'Minimale — écrire et dessiner',
    'Conduite de classe',
    'Complète — tout sous la main'
];

// Charger une interface redémarre l'application. Attendre « 2,5 s » ne suffit
// pas : si la machine est chargée, on lisait encore l'ANCIENNE page, avec sa
// barre complète. On marque donc le document, et on attend qu'il ait disparu.
// CHARGER UNE INTERFACE REDÉMARRE TOUTE L'APPLICATION — quatre-vingt-six
// outils à réenregistrer. Une attente longue ne coûte rien tant qu'elle
// aboutit : c'est le plafond qui compte, pas le temps passé.
// UNE ATTENTE QUI EXPIRE NE DOIT PAS EMPORTER LE FICHIER. Lancée seule, cette
// suite passe ; lancée derrière les quarante-sept autres, l'un des trois
// chargements dépassait parfois son plafond — et l'exception faisait tomber
// les SOIXANTE-DIX vérifications du fichier, dont aucune n'avait rien à voir
// avec le retard. On note l'expiration, on continue, et l'on en fait une
// vérification à part, tout en bas : une lenteur se lit alors pour ce qu'elle
// est, au lieu d'effacer le reste.
const CHARGEMENTS_EXPIRES = [];
// CE QUE LE STOCKAGE PORTAIT JUSTE APRÈS L'ÉCRITURE, avant le redémarrage. Le
// dernier échec a montré 22 outils là où le modèle en a 5 : reste à savoir si
// l'écriture n'a pas pris, ou si le démarrage a écrit par-dessus. Cette ligne-là
// tranche, et on la garde sous la main pour le message d'échec.
const ECRITURES = [];

async function chargerInterface(page, id) {
    const patienter = async (quoi, fn, arg) => {
        try {
            await page.waitForFunction(fn, arg, { timeout: 180000, polling: 200 });
            return true;
        } catch (e) {
            CHARGEMENTS_EXPIRES.push(id + ' : ' + quoi);
            return false;
        }
    };
    ECRITURES.push(id + ' → ' + await page.evaluate((x) => {
        window.__avantRedemarrage = true;
        loadInterface(x);
        // Le redémarrage est différé : on lit ce que l'écriture vient de poser.
        try {
            const t = JSON.parse(localStorage.getItem('board_floating_toolbars') || '[]');
            return t.map(b => b.id + ':' + ((b.items || []).length)).join(',') || 'vide';
        } catch (e) { return 'illisible'; }
    }, id));
    if (!await patienter('le redémarrage', () => !window.__avantRedemarrage)) return;
    if (!await patienter('les outils réenregistrés',
        () => window.PluginManager && Object.keys(PluginManager.plugins).length > 50)) return;
    // Le démarrage réécrit les barres (migration, remise en place). Attendre
    // qu'elles « ne bougent plus » ne suffit pas : sur une machine lente, les
    // barres de l'interface PRÉCÉDENTE tiennent en place assez longtemps pour
    // paraître stables, et l'on mesurait alors l'état d'avant — 22 outils là
    // où l'interface demandée en a 5. On attend donc l'état ATTENDU, c'est-à-
    // dire les barres du modèle que l'on vient de charger.
    await patienter('les barres du modèle', (x) => {
        const modele = savedInterfaces.find(i => i.id === x);
        const voulues = (modele && modele.data && modele.data.toolbars) || [];
        const barres = getStoredFloatingToolbars();
        if (barres.length !== voulues.length) return false;
        const memes = voulues.every((b, k) => barres[k] && barres[k].id === b.id
            && (barres[k].items || []).length === (b.items || []).length);
        if (!memes) return false;
        // ... et qu'elles soient vraiment dessinées, s'il y en a
        return !voulues.length || document.querySelectorAll('#custom-bars-container > *').length > 0;
    }, id);
}

module.exports = async function (browser) {
    const r = creerRapport('Interfaces');
    const { context, page, erreurs } = await ouvrirApp(browser);
    await page.waitForFunction(() => typeof savedInterfaces !== 'undefined' && savedInterfaces.length > 0, { timeout: 20000 });

    const liste = await page.evaluate(() => savedInterfaces.filter(i => !i.deleted).map(i => i.name));
    ATTENDUES.forEach(nom => r.verifie(`interface « ${nom} » présente`, liste.includes(nom), liste.join(', ')));

    // Chaque outil cité doit correspondre à un bouton réel : un libellé mal
    // orthographié donnerait une barre avec un trou.
    const introuvables = await page.evaluate(() => {
        const manquants = [];
        savedInterfaces.forEach(i => {
            (i.data.toolbars || []).forEach(t => (t.items || []).forEach(item => {
                if (!getPluginSourceButton(item)) manquants.push(`${i.name} → ${item}`);
            }));
            (i.data.favorites || []).forEach(f => {
                if (!getPluginSourceButton(f)) manquants.push(`${i.name} (favori) → ${f}`);
            });
        });
        return manquants;
    });
    r.verifie('tous les outils cités existent', introuvables.length === 0, introuvables.slice(0, 5).join(' | '));

    // La barre principale garde l'identifiant système, sinon l'application la
    // reconstruit complète au démarrage suivant et le tri n'aurait servi à rien.
    const barrePrincipale = await page.evaluate(() =>
        savedInterfaces.every(i => (i.data.toolbars || []).some(t => t.id === 'system-toolbar-main')));
    r.verifie('chaque interface porte la barre principale du système', barrePrincipale);

    // Les barres ne doivent pas se recouvrir
    const chevauchements = await page.evaluate(() => {
        const mauvais = [];
        savedInterfaces.forEach(i => {
            const bs = i.data.toolbars || [];
            for (let a = 0; a < bs.length; a++) {
                for (let c = a + 1; c < bs.length; c++) {
                    if (Math.abs(bs[a].x - bs[c].x) < 100 && Math.abs(bs[a].y - bs[c].y) < 100) {
                        mauvais.push(`${i.name} : ${bs[a].id} et ${bs[c].id}`);
                    }
                }
            }
        });
        return mauvais;
    });
    r.verifie('les barres ne se posent pas l\'une sur l\'autre', chevauchements.length === 0, chevauchements.join(' | '));

    // Chargement d'une interface : le tableau redémarre avec la bonne panoplie
    await chargerInterface(page, 'iface_fournie_minimale');

    const minimale = await page.evaluate(() => {
        const barres = getStoredFloatingToolbars();
        const rendues = Array.from(document.querySelectorAll('#custom-bars-container > *'));
        return {
            nbBarres: barres.length,
            outils: barres[0] ? barres[0].items.length : 0,
            idPrincipale: barres[0] ? barres[0].id : null,
            rendues: rendues.length,
            favoris: JSON.parse(localStorage.getItem('board_favorites') || '[]').length,
            // Si le compte est faux, il faut savoir tout de suite si c'est
            // l'interface qui est mauvaise ou son chargement qui a été écrasé.
            modele: (() => {
                const i = savedInterfaces.find(x => x.id === 'iface_fournie_minimale');
                const b = i && i.data.toolbars && i.data.toolbars[0];
                return b ? b.id + ':' + b.items.length : 'introuvable';
            })(),
            // CE QUE LE PROCHAIN ÉCHEC DEVRA DIRE.
            //
            // Ce contrôle est tombé deux fois en neuf suites complètes,
            // toujours sous la charge des autres fichiers, jamais seul — ni
            // même sous un processeur bridé vingt fois. Le symptôme est celui
            // que « poserLesBarresParDefaut » dit déjà craindre en toutes
            // lettres : « le collègue à qui l'on prépare une panoplie de cinq
            // outils retrouvait les vingt-deux par défaut ». Son garde-fou est
            // pourtant en place. Il reste donc deux explications, qui se
            // ressemblent à l'écran et n'ont rien à voir :
            //
            //   — le stockage porte les bonnes barres et c'est l'AFFICHAGE qui
            //     est en retard : « brut » dira cinq ;
            //   — le stockage lui-même a été réécrit par-dessus, avant ou
            //     après le redémarrage : « brut » dira vingt-deux, et
            //     « migre » dira si la réparation d'après démarrage est
            //     passée par là.
            //
            // Sans cela on relit le même mystère à chaque fois.
            brut: (() => {
                try {
                    const t = JSON.parse(localStorage.getItem('board_floating_toolbars') || '[]');
                    return t.map(x => x.id + ':' + ((x.items || []).length)).join(',');
                } catch (e) { return 'illisible'; }
            })(),
            migre: (() => {
                try { return localStorage.getItem('board_toolbars_migrated_v2'); } catch (e) { return 'refusé'; }
            })(),
        };
    });
    r.egal('« Minimale » ne pose qu\'une barre', minimale.nbBarres, 1);
    r.verifie('« Minimale » : cinq outils seulement', minimale.outils === 5,
        JSON.stringify(minimale) + ' | écrit avant le redémarrage : ' + ECRITURES.join(' ; ')
        + ' | attentes expirées : ' + (CHARGEMENTS_EXPIRES.join(' ; ') || 'aucune'));
    r.egal('la barre principale n\'est pas reconstruite', minimale.idPrincipale, 'system-toolbar-main');
    r.egal('« Minimale » : aucun favori imposé', minimale.favoris, 0);
    r.verifie('la barre est bien affichée', minimale.rendues >= 1, `${minimale.rendues} barre(s) rendue(s)`);

    // =====================================================================
    // ET ELLE ARRIVE MÊME SI LE STOCKAGE PERD CE QU'ON VIENT D'Y ÉCRIRE
    //
    // C'est la panne que ce chapitre voyait depuis quatre suites : cinq outils
    // demandés, vingt-deux à l'arrivée. Tracée de bout en bout, la voici :
    // « loadInterface » écrit bien les cinq — on les relit juste avant de
    // redémarrer —, mais la page qui s'ouvre ne trouve RIEN, pas même ce que la
    // page d'avant avait écrit une seconde plus tôt. Le lot entier se perd,
    // parfois, au moment où la navigation part ; le démarrage ne voit plus de
    // barre principale et repose la panoplie complète.
    //
    // ON SABOTE DONC EXACTEMENT CELA — le lot effacé entre l'écriture et le
    // redémarrage — et l'interface doit arriver quand même : elle voyage
    // maintenant dans l'ADRESSE, qui traverse le rechargement par construction.
    // Sans ce chemin-là, le contrôle tombe à tous les coups au lieu d'une fois
    // sur quatre.
    // =====================================================================
    const malgreLaPerte = await (async () => {
        await page.evaluate(() => {
            window.__avantRedemarrage = true;
            loadInterface('iface_fournie_minimale');
            // Le lot se perd : c'est la panne, jouée à la main.
            localStorage.removeItem('board_floating_toolbars');
            localStorage.removeItem('board_favorites');
        });
        try {
            await page.waitForFunction(() => !window.__avantRedemarrage, { timeout: 30000 });
        } catch (e) { return { redemarre: false }; }
        await page.waitForFunction(() => typeof savedInterfaces !== 'undefined' && savedInterfaces.length > 0,
            { timeout: 20000 });
        await page.waitForTimeout(1200);
        return await page.evaluate(() => {
            const barres = getStoredFloatingToolbars();
            return {
                redemarre: true,
                barres: barres.length,
                outils: barres[0] ? (barres[0].items || []).length : 0,
                // LE REPÈRE NE RESTE PAS DANS L'ADRESSE : sinon un simple
                // rechargement reposerait l'interface par-dessus la séance.
                adresseNette: !/interface=/.test(location.hash || '')
            };
        });
    })();
    r.egal('l\'interface arrive même si le stockage perd le lot qu\'on vient d\'y écrire',
        { redemarre: malgreLaPerte.redemarre, barres: malgreLaPerte.barres, outils: malgreLaPerte.outils },
        { redemarre: true, barres: 1, outils: 5 });
    r.verifie('et le repère ne traîne pas dans l\'adresse',
        malgreLaPerte.adresseNette === true, JSON.stringify(malgreLaPerte));

    // Une interface de niveau pose ses deux barres, garnies
    await chargerInterface(page, 'iface_fournie_college');
    await page.waitForTimeout(600);

    const college = await page.evaluate(() => {
        const rendues = Array.from(document.querySelectorAll('#custom-bars-container > *')).map(bar => {
            const b = bar.getBoundingClientRect();
            return { boutons: bar.querySelectorAll('.btn').length, x: b.x, y: b.y, w: b.width, h: b.height };
        });
        let seChevauchent = false;
        for (let i = 0; i < rendues.length; i++) {
            for (let j = i + 1; j < rendues.length; j++) {
                const a = rendues[i], c = rendues[j];
                if (!(a.x + a.w <= c.x || c.x + c.w <= a.x || a.y + a.h <= c.y || c.y + c.h <= a.y)) seChevauchent = true;
            }
        }
        return { barres: rendues.length, boutons: rendues.map(b => b.boutons), seChevauchent,
                 favoris: JSON.parse(localStorage.getItem('board_favorites') || '[]').length };
    });
    r.egal('« Collège » pose deux barres', college.barres, 2);
    r.verifie('les deux barres sont garnies', college.boutons.every(n => n > 4), JSON.stringify(college.boutons));
    r.verifie('à l\'écran non plus, les barres ne se recouvrent pas', !college.seChevauchent);
    r.egal('« Collège » met ses outils en favoris', college.favoris, 9);

    // Supprimées puis remises
    const cycle = await page.evaluate(() => {
        switchDrawerTab('interfaces');       // le tiroir ne redessine que l'onglet actif
        savedInterfaces.forEach(i => { if (String(i.id).startsWith('iface_fournie_')) i.deleted = true; });
        localStorage.setItem('auTableau_interfaces_list', JSON.stringify(savedInterfaces));
        renderExplorerLists();
        const messageVide = document.getElementById('interfaces-container').innerText.trim();
        restaurerInterfacesFournies();
        return { messageVide, apres: savedInterfaces.filter(i => !i.deleted).length };
    });
    r.verifie('une fois supprimées, le tiroir propose de les remettre',
        /Remettre les interfaces fournies/.test(cycle.messageVide), cycle.messageVide);
    r.egal('elles reviennent toutes', cycle.apres, ATTENDUES.length);

    // =====================================================================
    // LA BARRE DU DOCUMENT : DES ICÔNES, ET RIEN QUE DES ICÔNES
    // Sept boutons portaient leur mot et la barre traversait l'écran — au
    // point qu'on a cru qu'il fallait la mettre debout. Le mot vit maintenant
    // dans l'infobulle : elle dit la même chose, et plus longuement, sans
    // rien coûter tant qu'on ne la demande pas.
    // =====================================================================
    const barreDoc = await page.evaluate(() => {
        const barre = document.getElementById('bar-document');
        const boutons = Array.from(barre.querySelectorAll('.doc-btn'));
        // UNE ICÔNE MUETTE EST UN RÉBUS. Puisqu'il n'y a plus de mot écrit,
        // chaque bouton DOIT porter de quoi se nommer.
        const muets = boutons.filter(b => !b.getAttribute('data-tooltip') && !b.getAttribute('title'))
            .map(b => b.id || b.className);
        // Et aucun ne doit être vide : une icône, ou au moins un caractère.
        const vides = boutons.filter(b => !b.querySelector('svg') && !b.textContent.trim())
            .map(b => b.id || b.className);
        // Plus un seul mot écrit dans la barre.
        const mots = boutons.filter(b => {
            const m = b.querySelector('span');
            return m && getComputedStyle(m).display !== 'none';
        }).map(b => b.id || (b.textContent || '').trim().slice(0, 20));
        return { combien: boutons.length, muets, vides, mots };
    });
    r.verifie('la barre du document a bien ses boutons', barreDoc.combien > 10, String(barreDoc.combien));

    // LES RÉGLAGES DE PAGE SONT DANS LE VOLET — SAUF LE ROGNAGE, ET C'EST ÉCRIT.
    //
    // Quadrillage, proportions et page entière ont quitté la barre pour le
    // volet du document, où ils portent enfin leur nom. Leurs boutons RESTENT
    // dans la page : le volet les clique plutôt que de réécrire leur
    // comportement. Ils doivent donc exister sans jamais se montrer.
    //
    // LE ROGNAGE, LUI, EST REVENU DANS LA BARRE, exprès : c'est un MODE qu'on
    // allume et qu'on éteint pendant qu'on tire les poignées, et non un réglage
    // qu'on pose une fois. J'ai bien failli le retirer avec les autres, sur la
    // foi d'un commentaire qui ne l'avait pas suivi — c'est le chapitre 15 qui
    // l'a rattrapé. Cette garde-ci fige donc les DEUX moitiés de la règle :
    // trois qui se cachent, un qui se montre. Une liste qui ne dirait que la
    // première moitié se laisserait relire comme un oubli.
    const reglagesDePage = await page.evaluate(() => {
        const barre = document.getElementById('bar-document');
        barre.classList.add('visible', 'ctx-document', 'doc-allege');
        barre.classList.remove('annote');
        const vu = (id) => {
            const e = document.getElementById(id);
            if (!e) return 'disparu';
            return getComputedStyle(e).display !== 'none' ? 'montré' : 'caché';
        };
        return { grille: vu('doc-grille'), proportions: vu('doc-proportions'),
                 entiere: vu('doc-entiere'), rogner: vu('doc-rogner') };
    });
    r.egal('les réglages de page se cachent derrière leur nom, dans le volet',
        { grille: reglagesDePage.grille, proportions: reglagesDePage.proportions,
          entiere: reglagesDePage.entiere },
        { grille: 'caché', proportions: 'caché', entiere: 'caché' });
    r.egal('mais le rognage reste dans la barre : c\'est un mode, pas un réglage',
        reglagesDePage.rogner, 'montré');
    r.egal('aucun mot écrit : il ne reste que les icônes', barreDoc.mots, []);
    r.egal('et pas une seule icône muette : chacune porte son infobulle',
        barreDoc.muets, []);
    r.egal('ni un seul bouton vide', barreDoc.vides, []);

    // =====================================================================
    // L'ENCOMBREMENT, EN DEUX OPTIONS
    // Ouvrir un polycopié empilait six surfaces autour de lui. On ne tranche
    // pas à la place du professeur : on lui donne les leviers, et rien ne
    // bouge tant qu'il ne les a pas demandés.
    // =====================================================================

    // D'ABORD L'ORDRE. La barre de gauche n'est pas « bar-tools » — celle-là
    // est masquée depuis longtemps par la feuille de style — mais une BARRE
    // FLOTTANTE, dont le contenu est retenu chez l'utilisateur. La gomme et le
    // pointeur laser sont des gestes du quotidien : ils passent sous le texte
    // et le post-it, dans le gabarit ET dans la barre déjà rangée.
    const ordre = await page.evaluate(() => {
        const gabarit = Array.from(
            document.querySelectorAll('#bar-tools .btn[data-mode]')).map(b => b.dataset.mode);
        // UNE INSTALLATION NEUVE : sans barre principale rangée, l'application
        // la refabrique d'après le gabarit. C'est ce chemin-là qu'on éprouve.
        saveStoredFloatingToolbars(getStoredFloatingToolbars().filter(t => t.id !== 'system-toolbar-main'));
        renderFloatingToolbars();
        const pool = document.querySelector('#system-toolbar-main .cwrap');
        const posee = Array.from(pool.children).map(b => b.dataset.dragSourceToolId);
        return { gabarit, posee };
    });
    r.egal('dans le gabarit, la gomme et le laser suivent le post-it',
        ordre.gabarit.slice(ordre.gabarit.indexOf('text'), ordre.gabarit.indexOf('text') + 4),
        ['text', 'postit', 'eraser', 'laser']);
    r.egal('et dans la barre posée sur le tableau, de même',
        ordre.posee.slice(ordre.posee.indexOf('text'), ordre.posee.indexOf('text') + 4),
        ['text', 'postit', 'eraser', 'laser']);

    // UNE BARRE DÉJÀ RANGÉE AUTREMENT est remontée une fois, et une seule :
    // ranger sa barre reste l'affaire du professeur.
    const remontee = await page.evaluate(() => {
        const ancien = ['btn-undo', 'pointer', 'freehand', 'text', 'postit',
                        'point', 'segment', 'circle', 'laser', 'eraser', 'ruler'];
        const barres = getStoredFloatingToolbars().map(tb =>
            tb.id === 'system-toolbar-main' ? { ...tb, items: ancien.slice() } : tb);
        saveStoredFloatingToolbars(barres);
        localStorage.removeItem('auTableau_ordre_quotidien_v1');
        const bougee = remonterLesGestesDuQuotidien();
        const apres = getStoredFloatingToolbars().find(t => t.id === 'system-toolbar-main').items;

        // Une seconde fois ne bouge plus rien, même si l'on rerange à la main.
        const rerange = getStoredFloatingToolbars().map(tb =>
            tb.id === 'system-toolbar-main' ? { ...tb, items: ancien.slice() } : tb);
        saveStoredFloatingToolbars(rerange);
        const encore = remonterLesGestesDuQuotidien();
        const final = getStoredFloatingToolbars().find(t => t.id === 'system-toolbar-main').items;
        return { bougee, apres, encore, final, ancien };
    });
    r.egal('une barre rangée à l\'ancienne voit ses deux gestes remonter',
        remontee.apres,
        ['btn-undo', 'pointer', 'freehand', 'text', 'postit', 'eraser', 'laser',
         'point', 'segment', 'circle', 'ruler']);
    r.egal('et rien n\'est perdu : les mêmes outils, dans le même ordre pour le reste',
        remontee.apres.slice().sort(), remontee.ancien.slice().sort());
    r.egal('on ne repasse pas derrière le professeur une seconde fois',
        { encore: remontee.encore, intact: remontee.final.join() === remontee.ancien.join() },
        { encore: false, intact: true });

    // L'OPTION « BARRE RÉDUITE », sur la vraie barre.
    const courte = await page.evaluate(() => {
        // Une barre connue : le bloc précédent l'a rangée autrement pour
        // éprouver la remontée, et l'on mesure ici une coupure, pas un héritage.
        const items = ['btn-undo', 'btn-redo', 'pointer', 'move', 'freehand', 'highlighter',
                       'text', 'postit', 'eraser', 'laser',
                       'point', 'segment', 'circle', 'ruler', 'compass'];
        saveStoredFloatingToolbars(getStoredFloatingToolbars().map(tb =>
            tb.id === 'system-toolbar-main' ? { ...tb, items: items.slice() } : tb));
        renderFloatingToolbars();
        const barre = document.getElementById('system-toolbar-main');
        const pool = barre.querySelector('.cwrap');
        const vus = () => Array.from(pool.children)
            .filter(b => b.getClientRects().length > 0)
            .map(b => b.dataset.dragSourceToolId);
        basculerLaBarreCourte(false);
        const avant = { n: vus().length, h: Math.round(barre.getBoundingClientRect().height) };

        basculerLaBarreCourte(true);
        const reduite = { n: vus().length, restants: vus(),
                          h: Math.round(barre.getBoundingClientRect().height),
                          retenu: localStorage.getItem('auTableau_barre_courte'),
                          allume: document.getElementById('rp-barre-courte').classList.contains('actif') };

        // LA POIGNÉE DU COIN : on tire, tout revient, et l'option s'éteint.
        const coin = barre.querySelector('.custom-resizer');
        const rc = coin.getBoundingClientRect();
        coin.dispatchEvent(new PointerEvent('pointerdown', {
            pointerId: 11, pointerType: 'mouse', isPrimary: true,
            clientX: rc.left + 4, clientY: rc.top + 4, bubbles: true, cancelable: true }));
        const rendue = { n: vus().length, h: Math.round(barre.getBoundingClientRect().height),
                         eteinte: localStorage.getItem('auTableau_barre_courte') === 'false',
                         allume: document.getElementById('rp-barre-courte').classList.contains('actif') };
        return { avant, reduite, rendue };
    });
    r.verifie('sans l\'option, toute la barre est là',
        courte.avant.n === 15, JSON.stringify(courte.avant));
    r.egal('réduite, il ne reste que les gestes du quotidien, gomme et laser compris',
        courte.reduite.restants,
        ['btn-undo', 'btn-redo', 'pointer', 'move', 'freehand', 'highlighter',
         'text', 'postit', 'eraser', 'laser']);
    r.verifie('et la barre raccourcit pour de bon',
        courte.reduite.h < courte.avant.h * 0.75, JSON.stringify(courte));
    r.egal('le réglage est allumé et retenu',
        { retenu: courte.reduite.retenu, allume: courte.reduite.allume },
        { retenu: 'true', allume: true });
    r.egal('tirer le coin ramène tout ET ÉTEINT l\'option',
        { n: courte.rendue.n, hauteur: courte.rendue.h === courte.avant.h,
          eteinte: courte.rendue.eteinte, allume: courte.rendue.allume },
        { n: courte.avant.n, hauteur: true, eteinte: true, allume: false });

    // L'OPTION « TIROIRS REFERMÉS TOUT SEULS ».
    const tiroirs = await page.evaluate(() => {
        const ouvrir = () => {
            const haut = document.getElementById('bar-plugins');
            const bas = document.getElementById('bottom-drawer');
            if (haut.classList.contains('closed')) togglePluginDrawer();
            if (bas.classList.contains('closed')) toggleBottomDrawer();
            return { haut: !haut.classList.contains('closed'), bas: !bas.classList.contains('closed') };
        };
        const etat = () => ({
            haut: !document.getElementById('bar-plugins').classList.contains('closed'),
            bas: !document.getElementById('bottom-drawer').classList.contains('closed')
        });
        const c = document.getElementById('board');
        const toucherLeTableau = () => c.dispatchEvent(new PointerEvent('pointerdown', {
            pointerId: 9, pointerType: 'mouse', isPrimary: true,
            clientX: 400, clientY: 300, bubbles: true, cancelable: true }));

        // SANS L'OPTION, RIEN NE BOUGE : c'est la moitié qui compte.
        basculerLesTiroirsAuto(false);
        ouvrir();
        toucherLeTableau();
        const sansOption = etat();

        const actif = basculerLesTiroirsAuto(true);
        const ouverts = ouvrir();
        toucherLeTableau();
        const apres = etat();
        // Le chevron doit dire la même chose que le tiroir.
        const chevron = {
            haut: document.getElementById('plugin-chev').innerHTML.includes('6 9 12 15 18 9'),
            bas: document.getElementById('bot-chev').innerHTML.includes('18 15 12 9 6 15')
        };
        return { sansOption, actif, ouverts, apres, chevron,
                 retenu: localStorage.getItem('auTableau_tiroirs_auto'),
                 allume: document.getElementById('rp-tiroirs-auto').classList.contains('actif') };
    });
    r.egal('sans l\'option, revenir au tableau ne referme rien',
        tiroirs.sansOption, { haut: true, bas: true });
    r.egal('avec l\'option, les deux tiroirs se referment dès qu\'on revient au tableau',
        { ouverts: tiroirs.ouverts, apres: tiroirs.apres },
        { ouverts: { haut: true, bas: true }, apres: { haut: false, bas: false } });
    r.verifie('et leurs chevrons disent la même chose qu\'eux',
        tiroirs.chevron.haut && tiroirs.chevron.bas, JSON.stringify(tiroirs.chevron));
    r.egal('le réglage est allumé et retenu',
        { retenu: tiroirs.retenu, allume: tiroirs.allume }, { retenu: 'true', allume: true });

    await page.evaluate(() => { basculerLesTiroirsAuto(false); basculerLaBarreCourte(false); });

    // =====================================================================
    // UNE CASE À COCHER EST UNE LIGNE, PAS UN CHAMP
    // Elle portait son libellé en petites majuscules AU-DESSUS d'un carré nu :
    // on devait deviner à quoi ce carré se rapportait, et seuls ses vingt
    // pixels se cliquaient. Le libellé entre dans la ligne, et toute la ligne
    // devient la cible — ce qui compte sur un écran qu'on touche du doigt.
    // =====================================================================
    const cases = await page.evaluate(async () => {
        let rendu = null;
        openCustomPrompt('Essai', [
            { type: 'checkbox', label: 'Première', value: false },
            { type: 'checkbox', label: 'Seconde', value: true }
        ], (res) => { rendu = res.slice(); return ''; }, () => {});

        const lignes = [...document.querySelectorAll('#custom-prompt-inputs .prompt-case')];
        const coche = (l) => l.querySelector('input[type="checkbox"]');
        const dedans = lignes.map(l => l.textContent.trim());
        // AUCUNE ÉTIQUETTE AU-DESSUS : le libellé est dans la ligne, une fois.
        const auDessus = [...document.querySelectorAll('#custom-prompt-inputs label')]
            .filter(l => !l.classList.contains('prompt-case')).map(l => l.textContent.trim());

        if (lignes.length < 2 || !coche(lignes[0])) return { n: lignes.length, dedans, auDessus };
        const avant = coche(lignes[0]).checked;
        // On clique le TEXTE, pas le carré.
        (lignes[0].querySelector('span') || lignes[0]).click();
        const apres = coche(lignes[0]).checked;
        const teintee = lignes[0].classList.contains('cochee');
        // Et l'aperçu a été prévenu du nouvel état.
        const vuParLApercu = rendu && rendu[0] === true;

        // La case déjà cochée s'ouvre teintée.
        const secondeTeintee = lignes[1].classList.contains('cochee');
        // Le carré est dessiné par nous : pas de cerclage noir du navigateur.
        const dessine = getComputedStyle(coche(lignes[0])).appearance === 'none';

        document.getElementById('custom-prompt-modal').style.display = 'none';
        return { n: lignes.length, dedans, auDessus, avant, apres, teintee,
                 vuParLApercu, secondeTeintee, dessine };
    });
    r.egal('le libellé est dans la ligne, et nulle part au-dessus',
        { n: cases.n, dedans: cases.dedans, auDessus: cases.auDessus },
        { n: 2, dedans: ['Première', 'Seconde'], auDessus: [] });
    r.egal('cliquer le texte coche la case, et la ligne se teinte',
        { avant: cases.avant, apres: cases.apres, teintee: cases.teintee },
        { avant: false, apres: true, teintee: true });
    r.verifie('l\'aperçu est prévenu du nouvel état', cases.vuParLApercu, String(cases.vuParLApercu));
    r.verifie('une case déjà cochée s\'ouvre teintée', cases.secondeTeintee, String(cases.secondeTeintee));
    r.verifie('et le carré est le nôtre, pas celui du navigateur', cases.dessine, String(cases.dessine));

    // =====================================================================
    // LES SURFACES FLOTTANTES SE DÉTACHENT DE CE QU'ELLES RECOUVRENT
    // Un filet gris très pâle suffisait tant qu'elles se posaient sur le fond
    // du tableau. Sur un polycopié blanc ouvert en grand, la barre disparais-
    // sait purement et simplement : on cherchait un bouton qu'on ne voyait
    // plus. Le contour est maintenant celui de l'encre — et sur fond sombre,
    // un trait clair, car le même noir s'y fondrait tout autant.
    // =====================================================================
    // LES BARRES, LES FENÊTRES, LES MODALES ET LES TIROIRS : tout ce qui se
    // pose PAR-DESSUS le tableau. Un polycopié blanc ouvert en grand les
    // faisait disparaître l'une après l'autre.
    const SURFACES = [
        '#bar-style', '#bar-document', '#system-toolbar-main', '#bande-morceaux',
        '#reglages-barre', '#help-modal .modal-box', '#bottom-drawer',
        '#color-popover', '#export-popover', '#quick-edit-menu',
        // Le tiroir du haut pend du bord de l'écran : il n'a pas de bord
        // supérieur, et le volet du document n'a de trait qu'à droite,
        // là où il touche le tableau.
        { sel: '#bar-plugins', cote: 'Bottom' },
        { sel: '#doc-volet', cote: 'Right' }
    ];
    // La couleur du trait passe d'un thème à l'autre EN TROIS DIXIÈMES DE
    // SECONDE : lue à l'instant du changement, elle rend encore celle du
    // thème qu'on vient de quitter. C'est un piège de mesure, pas un défaut.
    const releverLesContours = () => page.evaluate((surfaces) => {
        // Le contraste d'un trait, en clarté : un gris à 0,88 se perd sur une
        // page blanche, une encre à 0,2 s'y voit.
        const clarte = (rgb) => {
            const n = (rgb.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
            return (0.2126 * n[0] + 0.7152 * n[1] + 0.0722 * n[2]) / 255;
        };
        const vu = {};
        surfaces.forEach(item => {
            // Le volet du document n'a de trait que sur son bord droit :
            // c'est par là qu'il touche le tableau.
            const sel = typeof item === 'string' ? item : item.sel;
            const cote = typeof item === 'string' ? 'Top' : item.cote;
            const e = document.querySelector(sel);
            if (!e) return;
            const st = getComputedStyle(e);
            vu[sel] = { couleur: st['border' + cote + 'Color'], epaisseur: st['border' + cote + 'Width'],
                        // LE SECOND PIXEL EST UNE OMBRE SANS FLOU, hors du
                        // calcul de place : une vraie bordure de deux pixels
                        // agrandirait la barre d'autant, et celle du document
                        // recouvrait alors la première case d'une fiche.
                        liseré: /0px 0px 0px 1px/.test(st.boxShadow),
                        clarte: clarte(st.borderTopColor) };
        });
        return vu;
    }, SURFACES);

    const clair = await releverLesContours();
    await page.evaluate(() => document.body.classList.add('dark-mode'));
    await page.waitForTimeout(450);
    const sombre = await releverLesContours();
    await page.evaluate(() => document.body.classList.remove('dark-mode'));
    await page.waitForTimeout(450);
    const contours = { clair, sombre, attendues: SURFACES.length };
    const trouvees = Object.keys(contours.clair);
    r.egal('les quatre surfaces flottantes ont bien un contour',
        trouvees.length, contours.attendues);
    r.verifie('sur fond clair, leur trait est une ENCRE, pas un gris qui s\'efface',
        trouvees.every(s => contours.clair[s].clarte < 0.45),
        JSON.stringify(contours.clair));
    r.verifie('et sur fond sombre il s\'éclaircit, sinon il s\'y fondrait pareil',
        trouvees.every(s => contours.sombre[s].clarte > 0.45),
        JSON.stringify(contours.sombre));
    // DEUX PIXELS VISIBLES, ZÉRO PIXEL PRIS : le second est une ombre sans
    // flou. Une vraie bordure de deux pixels agrandissait la barre d'autant,
    // et celle du document, posée sur le haut d'une fiche, recouvrait alors
    // la première case à remplir.
    r.verifie('il se double d\'un liseré qui ne prend aucune place',
        trouvees.every(s => contours.clair[s].liseré),
        JSON.stringify(trouvees.map(s => [s, contours.clair[s].liseré])));
    r.verifie('et la bordure elle-même n\'a pas grossi',
        trouvees.every(s => parseFloat(contours.clair[s].epaisseur) <= 1),
        JSON.stringify(trouvees.map(s => contours.clair[s].epaisseur)));

    // =====================================================================
    // LE MENU DES RÉGLAGES NE S'ALLONGE PAS
    // Il comptait un titre par réglage ou presque — « Titre du tableau »,
    // « Annotations », « Documents », « Astuces » — et l'on parcourait plus
    // de titres que de choix. Ce qui se règle une fois pour toutes tient en
    // trois familles, plus ce qui sert à découvrir.
    // =====================================================================
    const reglages = await page.evaluate(() => {
        const popup = document.getElementById('reglages-barre');
        const titres = [...popup.querySelectorAll('.rp-titre')].map(t => t.textContent.trim());
        const choix = popup.querySelectorAll('.rp-choix').length;
        // Aucun choix ne traîne avant le premier titre : chacun appartient
        // à une rubrique, sinon la rubrique ne veut rien dire.
        const enfants = [...popup.children];
        const premierTitre = enfants.findIndex(e => e.classList.contains('rp-titre'));
        const orphelins = enfants.slice(0, premierTitre).filter(e => e.classList.contains('rp-choix')).length;
        return { titres, choix, orphelins };
    });
    r.verifie('quatre rubriques au plus, et plus de choix que de titres',
        reglages.titres.length <= 4 && reglages.choix > reglages.titres.length * 2,
        JSON.stringify(reglages));
    r.egal('et aucun réglage ne traîne hors d\'une rubrique', reglages.orphelins, 0);

    // L'OPTION DES CONTOURS. Le trait d'encre est le défaut — c'est celui qui
    // se voit de loin —, mais il se rend discret pour qui travaille le nez
    // sur l'écran.
    const option = await page.evaluate(() => {
        const lu = () => getComputedStyle(document.getElementById('bar-style')).borderTopColor;
        const clarte = (rgb) => {
            const n = (rgb.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
            return (0.2126 * n[0] + 0.7152 * n[1] + 0.0722 * n[2]) / 255;
        };
        const bouton = document.getElementById('rp-contours');
        const auDepart = { franc: clarte(lu()) < 0.45, allume: bouton.classList.contains('actif') };
        bouton.click();
        return { auDepart, bouton: !!bouton,
                 retenu: localStorage.getItem('auTableau_contours_doux'),
                 eteint: !bouton.classList.contains('actif'),
                 corps: document.body.classList.contains('contours-doux') };
    });
    await page.waitForTimeout(450);
    const doux = await page.evaluate(() => {
        const clarte = (rgb) => {
            const n = (rgb.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
            return (0.2126 * n[0] + 0.7152 * n[1] + 0.0722 * n[2]) / 255;
        };
        const c = clarte(getComputedStyle(document.getElementById('bar-style')).borderTopColor);
        basculerLesContours(true);
        return c;
    });
    r.egal('le contour franc est le défaut, et il est allumé dans les réglages',
        option.auDepart, { franc: true, allume: true });
    r.egal('on peut l\'adoucir, et le choix se retient',
        { retenu: option.retenu, eteint: option.eteint, corps: option.corps },
        { retenu: 'true', eteint: true, corps: true });
    r.verifie('adouci, le trait redevient un gris discret',
        doux > 0.45, String(doux));

    // =====================================================================
    // LA COULEUR DU CONTOUR EST UN RÉGLAGE
    // « Fais un bord noir, mais parce que la couleur globale du bord est
    //   noire — on peut la changer. » Le trait n'est plus écrit en dur : il
    //   est noir parce que c'est la couleur choisie.
    // =====================================================================
    // LA BORDURE S'ANIME EN 0,3 s : lue tout de suite, on tombe sur une valeur
    // du milieu de l'animation — ni l'ancienne, ni la nouvelle. On laisse donc
    // le temps à chaque changement de se poser avant de le mesurer.
    const lireLeTrait = () => page.evaluate(() =>
        getComputedStyle(document.getElementById('bar-style')).borderTopColor);
    await page.waitForTimeout(450);
    const couleur = { parDefaut: await lireLeTrait() };
    Object.assign(couleur, await page.evaluate(() => ({
        valeurDepart: document.getElementById('rp-contour-couleur').value,
        rendreCache: getComputedStyle(document.getElementById('rp-contour-rendre')).display === 'none'
    })));

    // ELLE SE CHOISIT LÀ OÙ LE TRAIT S'ALLUME. La couleur occupait une ligne à
    // elle, sous « Contours francs », et répétait le mot que la ligne du dessus
    // venait de dire. On MESURE qu'elle est montrée, et sur la même ligne : un
    // champ qu'on peut lire et écrire depuis le code mais que personne ne voit
    // passerait pour un réglage en état de marche.
    // ELLE A DÉMÉNAGÉ AVEC SA LIGNE, ET L'INTENTION N'A PAS BOUGÉ.
    //
    // Le trait des fenêtres a maintenant quatre réglages — franc ou discret,
    // sa couleur, son épaisseur, le thème — et le menu n'a SIX PIXELS de
    // marge avant de se remettre à défiler sur un écran court. Ils tiennent
    // donc dans une fenêtre à eux, qu'une ligne du menu ouvre : « Apparence
    // des fenêtres… ». Ce qu'on mesure ici reste mot pour mot ce qu'on
    // mesurait — la couleur se choisit LÀ OÙ LE TRAIT S'ALLUME, sur la même
    // ligne, à sa droite —, seulement l'endroit a changé.
    const ouEstLaCase = await page.evaluate(async () => {
        const ouvrir = document.getElementById('btn-reglages-barre');
        const menu = document.getElementById('reglages-barre');
        if (!menu.classList.contains('visible')) ouvrir.click();
        await new Promise(ok => setTimeout(ok, 250));
        const ligne = document.getElementById('rp-apparence');
        const laLigneOuvre = !!ligne;
        if (ligne) ligne.click();
        await new Promise(ok => setTimeout(ok, 450));
        const champ = document.getElementById('rp-contour-couleur');
        const bouton = document.getElementById('rp-contours');
        const c = champ.getBoundingClientRect(), b = bouton.getBoundingClientRect();
        const vu = {
            laLigneOuvre,
            dansLaFenetre: !!champ.closest('#reglages-apparence'),
            type: champ.type,
            montree: !!champ.getClientRects().length,
            surLaMemeLigne: Math.abs((c.top + c.height / 2) - (b.top + b.height / 2)) <= 2,
            aDroite: c.left >= b.right - 1,
            ancienneLigne: document.querySelectorAll('#reglages-barre .rp-couleur').length
        };
        menu.classList.remove('visible');      // on laisse le menu comme on l'a trouvé
        return vu;
    });
    r.verifie('une ligne du menu ouvre l\'apparence des fenêtres, et la couleur y est',
        ouEstLaCase.laLigneOuvre && ouEstLaCase.dansLaFenetre, JSON.stringify(ouEstLaCase));
    r.egal('la couleur du contour est une vraie case de couleur, et on la voit',
        { type: ouEstLaCase.type, montree: ouEstLaCase.montree }, { type: 'color', montree: true });
    r.verifie('elle est posée sur la ligne de « Contours francs », à sa droite',
        ouEstLaCase.surLaMemeLigne && ouEstLaCase.aDroite, JSON.stringify(ouEstLaCase));
    r.egal('et la ligne « Couleur des contours » a disparu', ouEstLaCase.ancienneLigne, 0);

    await page.evaluate(() => {
        const champ = document.getElementById('rp-contour-couleur');
        champ.value = '#0984e3';
        champ.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.waitForTimeout(450);
    couleur.change = await page.evaluate(() => ({
        retenu: localStorage.getItem('auTableau_couleur_contour'),
        rendreVu: getComputedStyle(document.getElementById('rp-contour-rendre')).display !== 'none'
    }));
    couleur.change.barre = await lireLeTrait();

    // TOUTES LES BARRES, PAS SEULEMENT CELLE DE STYLE. « Pour toutes les
    // toolbars, même celle de style, mets le bord noir (ou configurable). »
    // La barre de mise en forme du texte gardait son propre contour — un noir
    // à huit pour cent, c'est-à-dire un gris très pâle : posée sur la page
    // blanche d'un document projeté, elle s'y effaçait, et le réglage la
    // laissait de côté alors que ses PROPRES TIROIRS le suivaient déjà.
    //
    // On mesure avec la couleur de réglage en cours (un bleu franc) : le noir
    // par défaut se confondrait avec un trait simplement resté noir.
    const surfaces = await page.evaluate(() => {
        // LA BARRE DU TEXTE N'EST PLUS UN MEUBLE À PART, même rendue au
        // texte. « Seule une partie de la barre le suit » : c'est désormais la
        // barre de style entière qui vient au texte, la barre du texte rangée
        // dedans (chapitre 181). Elle reste donc un groupe, sans contour
        // propre — un cadre au milieu de la barre qui l'accueille ferait deux
        // meubles là où il n'y en a qu'un —, et c'est « #bar-style » qui porte
        // le trait pour elle. Ses tiroirs, eux, sortent du meuble et le portent.
        if (typeof basculerLAncrageDuTexte === 'function') basculerLAncrageDuTexte(false);
        const sels = ['#bar-style', '#bar-document', '#text-toolbar .tt-panel',
            '#color-popover', '#export-popover', '#quick-edit-menu', '#bottom-drawer',
            '#bar-plugins', '#right-drawer', '.toolbar-menu', '#bande-morceaux', '.custom-toolbar'];
        const teinte = getComputedStyle(document.body).getPropertyValue('--contour').trim();
        const enRgb = (hex) => {
            const n = hex.replace('#', '');
            return `rgb(${parseInt(n.slice(0, 2), 16)}, ${parseInt(n.slice(2, 4), 16)}, ${parseInt(n.slice(4, 6), 16)})`;
        };
        const vise = enRgb(teinte);
        const manquantes = [];
        sels.forEach(s => {
            const e = document.querySelector(s);
            if (!e) return;                     // pas encore né : rien à mesurer
            const c = getComputedStyle(e);
            // Le trait se porte de deux façons : une vraie bordure, ou l'anneau
            // sans flou de l'ombre — celle des tiroirs, qui ne doit rien
            // ajouter à leur largeur.
            const parLaBordure = parseFloat(c.borderTopWidth) > 0 && c.borderTopColor === vise;
            const parLOmbre = (c.boxShadow || '').includes(vise);
            if (!parLaBordure && !parLOmbre) manquantes.push(s + ' → ' + c.borderTopColor);
        });
        return { vise, manquantes };
    });
    r.egal('toutes les barres portent le trait du réglage, la barre du texte comprise',
        surfaces.manquantes, []);

    // ET RANGÉE, ELLE N'EN PORTE PLUS : un cadre autour d'un groupe, au milieu
    // de la barre qui l'accueille, ferait deux meubles là où il n'y en a qu'un.
    const rangee = await page.evaluate(() => {
        basculerLAncrageDuTexte(true);
        const c = getComputedStyle(document.getElementById('text-toolbar'));
        return { bord: parseFloat(c.borderTopWidth), ombre: c.boxShadow };
    });
    r.verifie('mais rangée dans celle du haut, elle n\'a plus de trait à elle',
        rangee.bord === 0 && (rangee.ombre === 'none' || !rangee.ombre),
        JSON.stringify(rangee));

    // ET LE MÊME ARRONDI. « Penses-tu que toutes les toolbars, style compris,
    // doivent avoir le même style ? Là, l'arrondi des bordures n'est pas le
    // même. » Sept valeurs cohabitaient : deux pixels sur les menus — des
    // angles vifs au milieu d'une interface entièrement arrondie —, huit sur
    // la barre de l'objet, douze sur les barres personnalisées, quatorze sur
    // celle du texte, seize sur les fenêtres, vingt sur les barres, quarante
    // sur celles du haut, qui en devenaient des capsules.
    //
    // ON LE MESURE EN CHANGEANT LE RÉGLAGE, et non en comptant des douze : un
    // arrondi écrit en dur au même chiffre passerait pour réglé alors qu'il
    // resterait à part — c'est exactement ce qui était arrivé au contour.
    const arrondis = await page.evaluate(async () => {
        const sels = ['#bar-style', '#bar-document', '#bar-tools', '#text-toolbar',
            '#text-toolbar .tt-panel', '#color-popover', '#export-popover', '#quick-edit-menu',
            '#bottom-drawer', '#bar-plugins', '#right-drawer', '.toolbar-menu',
            '#bande-morceaux', '.custom-toolbar', '#favorites-toolbar', '.modal-box',
            '#dock', '#time-widget', '#explorateur'];
        const COINS = ['borderTopLeftRadius', 'borderTopRightRadius',
            'borderBottomRightRadius', 'borderBottomLeftRadius'];
        const releve = (attendu) => {
            const mauvais = [];
            let mesurees = 0;
            sels.forEach(s => {
                const e = document.querySelector(s);
                if (!e) return;
                mesurees++;
                const c = getComputedStyle(e);
                // Un tiroir collé au bord de l'écran n'a pas de coin de ce
                // côté-là : le zéro est voulu, tout le reste doit suivre.
                COINS.forEach(coin => {
                    const v = c[coin];
                    if (v !== '0px' && v !== attendu) mauvais.push(`${s} ${coin}=${v}`);
                });
            });
            return { mauvais, mesurees };
        };
        const auRepos = releve(getComputedStyle(document.body).getPropertyValue('--arrondi').trim());
        // On tord le réglage : tout doit suivre. Une surface au moins s'anime
        // (« transition: all ») : lue tout de suite, on tomberait sur une
        // valeur du milieu de l'animation.
        document.documentElement.style.setProperty('--arrondi', '7px');
        await new Promise(ok => setTimeout(ok, 450));
        const tordu = releve('7px');
        document.documentElement.style.removeProperty('--arrondi');
        return { auRepos, tordu };
    });
    r.verifie('une bonne quinzaine de surfaces sont mesurées',
        arrondis.auRepos.mesurees >= 15, String(arrondis.auRepos.mesurees));
    r.egal('toutes portent le même arrondi', arrondis.auRepos.mauvais, []);
    r.egal('et il tient à un seul réglage : on le change, tout suit',
        arrondis.tordu.mauvais, []);

    await page.evaluate(() => document.getElementById('rp-contour-rendre').click());
    await page.waitForTimeout(450);
    couleur.rendu = await page.evaluate(() => ({
        efface: localStorage.getItem('auTableau_couleur_contour'),
        champ: document.getElementById('rp-contour-couleur').value
    }));
    couleur.rendu.barre = await lireLeTrait();

    // Une couleur qu'on ne sait pas lire ne remplace pas celle qui marche.
    couleur.bricolee = await page.evaluate(() => reglerLaCouleurDuContour('bleu ciel'));
    await page.waitForTimeout(450);
    couleur.apresBricolage = await lireLeTrait();
    r.egal('le trait est noir, et c\'est la couleur du réglage',
        { barre: couleur.parDefaut, champ: couleur.valeurDepart, rendreCache: couleur.rendreCache },
        { barre: 'rgb(0, 0, 0)', champ: '#000000', rendreCache: true });
    r.egal('on la change, et TOUT la suit — la barre comme le reste',
        { barre: couleur.change.barre, retenu: couleur.change.retenu, rendre: couleur.change.rendreVu },
        { barre: 'rgb(9, 132, 227)', retenu: '#0984e3', rendre: true });
    r.egal('et « Noir » la rend',
        { barre: couleur.rendu.barre, efface: couleur.rendu.efface, champ: couleur.rendu.champ },
        { barre: 'rgb(0, 0, 0)', efface: null, champ: '#000000' });
    r.egal('une couleur illisible ne remplace pas celle qui marche',
        { rendu: couleur.bricolee, barre: couleur.apresBricolage },
        { rendu: '#000000', barre: 'rgb(0, 0, 0)' });

    // =====================================================================
    // ET LES FENÊTRES DES OUTILS PORTENT LE MÊME TRAIT
    // Soixante-deux outils sur quatre-vingt-cinq passent par la fenêtre de
    // réglages commune, qui l'a déjà. Les cinquante autres ouvrent la leur,
    // écrite à la main, chacune avec son gris pâle : le trait se pose à
    // l'ouverture, sur ce qui EST une fenêtre.
    // =====================================================================
    const fenetres = await page.evaluate(async () => {
        const vues = [];
        const btns = [...document.querySelectorAll('#plugins-grid .btn')];
        for (const b of btns) {
            const avant = new Set([...document.querySelectorAll('body *')]);
            try { b.click(); } catch (e) { continue; }
            await new Promise(r => setTimeout(r, 110));
            const neufs = [...document.querySelectorAll('body *')].filter(e => !avant.has(e));
            const boite = neufs.find(e => {
                const s = getComputedStyle(e), r = e.getBoundingClientRect();
                return (s.position === 'fixed' || s.position === 'absolute')
                    && r.width > 150 && r.height > 70 && s.display !== 'none'
                    && !(r.width >= window.innerWidth - 2 && r.height >= window.innerHeight - 2)
                    && parseFloat(s.borderRadius) >= 4;
            });
            if (boite) {
                const s = getComputedStyle(boite);
                vues.push({ quoi: (boite.id || boite.className || '?').slice(0, 24),
                            couleur: s.borderTopColor,
                            // Elle ne doit pas grandir en s'ouvrant : celle qui
                            // avait déjà un trait garde son épaisseur.
                            epaisseur: s.borderTopWidth });
            }
            neufs.forEach(e => { if (e.parentElement === document.body) e.remove(); });
            const c = document.getElementById('custom-prompt-modal');
            if (c && getComputedStyle(c).display !== 'none') {
                c.style.display = 'none';
                if (typeof refermerLaBoite === 'function') refermerLaBoite();
            }
            document.querySelectorAll('.live-modal-backdrop').forEach(x => x.remove());
        }
        return { n: vues.length, palots: vues.filter(v => v.couleur !== 'rgb(0, 0, 0)'),
                 gros: vues.filter(v => parseFloat(v.epaisseur) > 6) };
    });
    r.verifie('les fenêtres des outils s\'ouvrent bien (une bonne vingtaine)',
        fenetres.n >= 20, String(fenetres.n));
    r.egal('et toutes portent le trait noir, comme les barres', fenetres.palots, []);
    r.egal('sans avoir grossi en s\'ouvrant', fenetres.gros, []);

    // ET CELLES QUI NE SONT PAS AJOUTÉES, MAIS MONTRÉES. « Peux-tu aussi pour
    // les modales des plugins faire un bord noir ? » — la moitié d'entre elles
    // DORT DÉJÀ dans la page, écrite dans le fichier, et l'outil ne fait que la
    // rendre visible. Aucun nœud n'est alors ajouté, et le trait se posait à
    // l'ajout : ces fenêtres-là restaient sans bord. Le contrôle ci-dessus ne
    // les voyait pas non plus — il ne regarde QUE les éléments neufs.
    // SUR UNE PAGE NEUVE : le contrôle ci-dessus RETIRE les fenêtres qu'il a
    // ouvertes, et un outil dont on a arraché la sienne ne sait plus la rouvrir.
    const { page: page2, context: contexte2 } = await ouvrirApp(browser, { viewport: { width: 1400, height: 900 } });
    await page2.waitForFunction(() => document.querySelectorAll('#plugins-grid .btn').length > 20,
        { timeout: 25000 });
    const montrees = await page2.evaluate(async () => {
        const sans = [], avec = [];
        const btns = [...document.querySelectorAll('#plugins-grid .btn')];
        for (const b of btns) {
            try { b.click(); } catch (e) { continue; }
            await new Promise(r => setTimeout(r, 200));
            // TOUTES les boîtes visibles, neuves ou non.
            [...document.querySelectorAll('body *')].filter(e => {
                const s = getComputedStyle(e), r = e.getBoundingClientRect();
                if (s.display === 'none' || s.visibility === 'hidden') return false;
                if (e.closest('#board, .toolbar, .drawer, #custom-bars-container')) return false;
                return (s.position === 'fixed' || s.position === 'absolute')
                    && r.width > 200 && r.height > 100
                    && !(r.width >= window.innerWidth - 2 && r.height >= window.innerHeight - 2)
                    && parseFloat(s.borderRadius) >= 4;
            }).forEach(x => {
                const nom = (x.id || String(x.className) || '?').slice(0, 32);
                const traite = x.classList.contains('contour-fenetre')
                    || getComputedStyle(x).borderTopColor === 'rgb(0, 0, 0)';
                if (traite) { if (!avec.includes(nom)) avec.push(nom); }
                else if (!sans.includes(nom)) sans.push(nom);
            });
            document.querySelectorAll('.live-modal-backdrop').forEach(x => x.remove());
            document.querySelectorAll('.modal-backdrop').forEach(m => { m.style.display = 'none'; });
            const c = document.getElementById('custom-prompt-modal');
            if (c) { c.style.display = 'none'; if (typeof refermerLaBoite === 'function') refermerLaBoite(); }
        }
        return { avec: avec.length, sans };
    });
    r.verifie('une vingtaine de fenêtres se montrent, neuves ou déjà écrites dans la page',
        montrees.avec >= 20, JSON.stringify({ avec: montrees.avec }));
    r.egal('et AUCUNE n\'échappe au trait, pas même celles qu\'on ne fait que démasquer',
        montrees.sans, []);
    await contexte2.close();

    // La lenteur se lit pour ce qu'elle est : une vérification à part, et non
    // un fichier entier qui tombe.
    r.verifie('aucun chargement d\'interface n\'a expiré',
        CHARGEMENTS_EXPIRES.length === 0, CHARGEMENTS_EXPIRES.join(' | '));

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
