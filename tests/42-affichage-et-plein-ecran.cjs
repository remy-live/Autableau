// CE QU'ON VOIT DE L'ÉCRAN : TROIS TEMPS, ET DEUX GESTES DISTINCTS.
//
// « Je pense qu'il faudrait un bouton pour juste remettre les toolbar, puis
// toolbar + tiroir + rien, et un bouton pour le plein écran / sortie plein
// écran. »
// « Rajoute pour la barre du pdf la sortie ou non du plein écran (enlève le
// cycle) et une icône pour l'affichage ou non des toolbar. »
//
// DEUX DÉFAUTS DE MÊME NATURE : un réglage qui n'avait que deux positions là
// où il en fallait trois, et un bouton qui en disait trois là où il fallait
// deux boutons.
//
//   — L'affichage n'allait que de « tout » à « rien ». Or l'écran du cours,
//     c'est LES BARRES SANS LES TIROIRS : on écrit, on trace, et rien ne
//     mange le tableau ; les tiroirs ne servent qu'à préparer. Il fallait
//     choisir entre un écran encombré et un écran nu où l'on n'a plus un
//     outil sous la main.
//   — Le plein écran d'un document était un cycle à trois temps qui mêlait
//     deux questions sans rapport : la page est-elle en grand, et voit-on
//     ses outils ? Pour retrouver ses outils sur la page projetée il fallait
//     appuyer DEUX fois, et un appui de trop refermait tout.
//
// ET L'AFFICHAGE RÉDUIT ÉTAIT UN CUL-DE-SAC : la commande qui le règle vit
// dans le tiroir du bas, lequel est justement caché. On n'en sortait qu'à la
// touche Échap, pour qui la connaissait.
const { creerRapport, ouvrirApp, petitPdf, rechargerApp } = require('./harness.cjs');

module.exports = async function (browser) {
    const r = creerRapport('Affichage et plein écran');
    const { page, context, erreurs } = await ouvrirApp(browser, { viewport: { width: 1400, height: 900 } });

    const vu = (sel) => page.evaluate((s) => {
        const e = document.querySelector(s);
        if (!e) return null;
        const c = getComputedStyle(e);
        return c.display !== 'none' && c.visibility !== 'hidden' && c.opacity !== '0';
    }, sel);

    // « sortie » : LA CROIX, celle qui ramène tout. C'était le bouton du cycle
    // qu'on mesurait ici — mais lui n'est pas une sortie : les tiroirs rangés,
    // il va PLUS LOIN. Et au tableau nu, où il ne pouvait plus que revenir, il
    // s'efface désormais pour ne pas faire double emploi avec la croix. La
    // croix, elle, est la sortie aux deux états réduits, et à eux seuls.
    // « coin » : le plein écran du navigateur, qui lui est là en permanence —
    // « j'aimerais un tout petit bouton vraiment collé en haut à droite pour
    // le plein écran ». La barre du coin ne se juge donc plus en bloc : elle
    // existe toujours, et ce sont ses boutons qui vont et viennent.
    const ecran = async () => ({
        etat: await page.evaluate(() => etatDeLAffichage()),
        // LE MOT SE LIT SUR LE BOUTON DU COIN. La pastille « Focus » du tiroir
        // du bas le portait ; elle est partie avec la troisième ligne du
        // tiroir, et pour cause : elle commandait un état qui refermait le
        // tiroir où elle vivait — on ne pouvait jamais s'en servir pour
        // revenir. Le coin, lui, reste à tous les états.
        mot: await page.evaluate(() => document.getElementById('btn-ecran-suite').getAttribute('data-tooltip')),
        outils: await vu('.custom-toolbar'),
        tiroirBas: await vu('#bottom-drawer'),
        tiroirHaut: await vu('#bar-plugins'),
        sortie: await vu('#exit-focus-cross'),
        coin: await vu('#btn-ecran-plein')
    });

    // =================================================================
    // 1. TROIS TEMPS, ET LE TEMPS DU MILIEU EXISTE
    // =================================================================
    r.egal('au départ, tout est là et le coin ne porte que le plein écran',
        await ecran(),
        { etat: 0, mot: 'Tout est là — un appui range les tiroirs', outils: true, tiroirBas: true, tiroirHaut: true, sortie: false, coin: true });

    await page.evaluate(() => cyclerLAffichage());
    await page.waitForTimeout(450);
    r.egal('un appui range les tiroirs et GARDE les outils',
        await ecran(),
        { etat: 1, mot: 'Les tiroirs sont rangés — un appui efface tout', outils: true, tiroirBas: false, tiroirHaut: false, sortie: true, coin: true });

    await page.evaluate(() => cyclerLAffichage());
    await page.waitForTimeout(450);
    r.egal('le suivant ne laisse que le tableau',
        await ecran(),
        { etat: 2, mot: 'Le tableau nu — un appui remet tout', outils: false, tiroirBas: false, tiroirHaut: false, sortie: true, coin: true });

    await page.evaluate(() => cyclerLAffichage());
    await page.waitForTimeout(450);
    r.egal('et le troisième remet tout',
        await ecran(),
        { etat: 0, mot: 'Tout est là — un appui range les tiroirs', outils: true, tiroirBas: true, tiroirHaut: true, sortie: false, coin: true });

    // LE BOUTON DU COIN MÈNE LE CYCLE, ET IL EST LÀ AUX TROIS ÉTATS.
    //
    // Il se cachait à l'état « tout est là », parce que la pastille « Focus »
    // du tiroir du bas portait le cycle sur l'écran ordinaire. Cette pastille
    // est partie : elle commandait l'état qui refermait le tiroir où elle
    // vivait, et l'on ne pouvait donc jamais s'en servir pour revenir. Si le
    // coin s'était caché à son tour, il ne resterait plus aucun chemin vers le
    // cycle sans le clavier.
    const leCoin = await page.evaluate(async () => {
        const b = document.getElementById('btn-ecran-suite');
        const lu = () => ({ mot: b.getAttribute('data-tooltip'),
                            vu: getComputedStyle(b).display !== 'none' });
        const suite = [lu()];
        for (let i = 0; i < 3; i++) {
            b.click();
            await new Promise(ok => setTimeout(ok, 420));
            suite.push(lu());
        }
        return suite;
    });
    r.egal('le bouton du coin dit où l\'on est, et le dit aux trois états',
        leCoin.map(x => x.mot), [
            'Tout est là — un appui range les tiroirs',
            'Les tiroirs sont rangés — un appui efface tout',
            'Le tableau nu — un appui remet tout',
            'Tout est là — un appui range les tiroirs'
        ]);
    r.egal('et il se voit à « tout est là », d\'où la pastille est partie',
        leCoin[0].vu, true);

    // =================================================================
    // 2. L'AFFICHAGE RÉDUIT N'EST PLUS UN CUL-DE-SAC
    // =================================================================
    await page.evaluate(() => poserLAffichage(1));
    await page.waitForTimeout(450);
    const boutonsDeSortie = await page.evaluate(() => {
        const b = document.getElementById('barre-ecran');
        // DEUX BOUTONS NE COMPTENT PAS ICI, parce qu'ils ne parlent pas de
        // l'affichage mais de ce qu'il y a sur le tableau : « Présenter »
        // n'existe que s'il y a une page à projeter, et la vignette du retour
        // que s'il y a un document où revenir. Ce tableau-ci est nu : ni l'un
        // ni l'autre n'a de raison d'être là, et c'est très bien ainsi.
        // Les pages du coin sont du même bois : elles ne paraissent qu'au
        // tableau nu ET s'il y a plus d'une page. Ici il n'y en a qu'une.
        // Leur RANG en est aussi : c'est un bouton depuis qu'on peut jeter la
        // page en appuyant dessus, mais il vit et meurt avec ses deux flèches.
        // Et le « ＋ » depuis qu'ajouter une page ne se cache plus dans le
        // menu du rang — « j'aimerais bien un petit + au niveau des pages » :
        // il est du même groupe, il suit le même sort.
        // Et l'icône des morceaux découpés : elle ne paraît que dans la
        // nouvelle disposition, et seulement s'il y a des morceaux à poser.
        // Ici, ni l'un ni l'autre.
        const CONDITIONNELS = ['btn-ecran-presenter', 'btn-ecran-retour',
                               'btn-ecran-page-prec', 'btn-ecran-page-suiv',
                               'ecran-page-rang', 'btn-ecran-page-plus',
                               'btn-ecran-morceaux'];
        return [...b.querySelectorAll('button')]
            .filter(x => !CONDITIONNELS.includes(x.id))
            .map(x => ({ id: x.id, atteignable: x.getBoundingClientRect().width > 10 }));
    });
    // L'ORDRE EST CELUI DES FAMILLES, et non celui d'hier : « je ne comprends
    // pas le fonctionnement des 4 ». D'abord ce qu'on voit de l'application —
    // le cycle d'affichage et la croix qui ramène tout —, puis ce qui passe en
    // grand. Les seconds sont contre le coin et ne bougent donc pas quand les
    // premiers arrivent.
    r.egal('trois boutons flottent alors dans le coin, rangés par famille',
        boutonsDeSortie, [
            { id: 'btn-ecran-suite', atteignable: true },
            { id: 'exit-focus-cross', atteignable: true },
            { id: 'btn-ecran-plein', atteignable: true }
        ]);

    // AU TABLEAU NU, LE CYCLE S'EFFACE — ET C'EST TOUT LE PROPOS.
    //
    // « Je ne comprends pas la différence entre Tout remettre et Tout est là. »
    // Il n'y en avait pas, au dernier état. Les tiroirs rangés, les deux
    // boutons s'opposent : l'un va plus loin, l'autre revient. Le tableau nu,
    // le cycle n'a plus qu'une destination — celle de la croix. Deux boutons
    // voisins, deux icônes, un seul effet.
    //
    // ON ÉPROUVE LES DEUX ÉTATS, et pas seulement celui qu'on corrige : dire
    // « le cycle est caché » sans montrer qu'il est LÀ juste avant ne
    // distinguerait pas la correction d'un bouton disparu pour de bon.
    const auTableauNu = await page.evaluate(async () => {
        const vu = (id) => {
            const e = document.getElementById(id);
            const r = e.getBoundingClientRect();
            return getComputedStyle(e).display !== 'none' && r.width > 4;
        };
        poserLAffichage(1); await new Promise(ok => setTimeout(ok, 450));
        const ranges = { cycle: vu('btn-ecran-suite'), croix: vu('exit-focus-cross') };
        poserLAffichage(2); await new Promise(ok => setTimeout(ok, 450));
        const nu = { cycle: vu('btn-ecran-suite'), croix: vu('exit-focus-cross') };
        // Et la croix, seule, ramène bien tout.
        document.getElementById('exit-focus-cross').click();
        await new Promise(ok => setTimeout(ok, 450));
        return { ranges, nu, apres: etatDeLAffichage() };
    });
    r.egal('tiroirs rangés, les deux boutons sont là : ils font deux choses opposées',
        auTableauNu.ranges, { cycle: true, croix: true });
    r.egal('mais au tableau nu, le cycle s\'efface : il ferait double emploi',
        auTableauNu.nu, { cycle: false, croix: true });
    r.egal('et la croix, seule, remet tout', auTableauNu.apres, 0);

    // ILS NE DOIVENT PAS COUVRIR L'HORLOGE : le cartouche de la date et
    // l'horloge de classe vivent sur le même bord.
    const chevauchement = await page.evaluate(() => {
        const boite = (s) => {
            const e = document.querySelector(s);
            if (!e) return null;
            const b = e.getBoundingClientRect();
            return { t: b.top, b: b.bottom, l: b.left, r: b.right };
        };
        const a = boite('#barre-ecran'), h = boite('.project-name-wrapper');
        if (!a || !h) return null;
        return !(a.b <= h.t || h.b <= a.t || a.r <= h.l || h.r <= a.l);
    });
    r.egal('et ils ne passent pas par-dessus l\'horloge', chevauchement, false);

    await page.evaluate(() => poserLAffichage(2));
    await page.waitForTimeout(450);
    await page.evaluate(() => document.getElementById('btn-ecran-suite').click());
    await page.waitForTimeout(450);
    r.egal('le bouton du coin fait avancer le cycle',
        await page.evaluate(() => etatDeLAffichage()), 0);

    // UN SEUL BOUTON POUR LE CYCLE, ET C'EST MIEUX. Ils étaient deux : la
    // pastille « Focus » du tiroir du bas et le bouton du coin, complémentaires
    // parce que chacun se cachait là où l'autre paraissait. Mais la pastille
    // commandait l'état qui refermait le tiroir où elle vivait : elle ne
    // pouvait servir qu'à PARTIR, jamais à revenir. Le coin fait les deux, à
    // tous les états, et dit toujours où l'on est plutôt que de réciter le
    // cycle.
    const uneSeuleVoix = await page.evaluate(async () => {
        const c = document.getElementById('btn-ecran-suite');
        const lire = () => ({ mot: c.getAttribute('data-tooltip'),
                              vu: getComputedStyle(c).display !== 'none' });
        poserLAffichage(0); await new Promise(ok => setTimeout(ok, 300));
        const tout = lire();
        poserLAffichage(1); await new Promise(ok => setTimeout(ok, 300));
        const ranges = lire();
        poserLAffichage(0); await new Promise(ok => setTimeout(ok, 300));
        return { tout, ranges, pastilleRestee: !!document.getElementById('btn-focus') };
    });
    r.egal('la pastille « Focus » a quitté le tiroir', uneSeuleVoix.pastilleRestee, false);
    r.verifie('le bouton du coin se voit aux deux états',
        uneSeuleVoix.tout.vu && uneSeuleVoix.ranges.vu, JSON.stringify(uneSeuleVoix));
    r.verifie('et son mot suit l\'état : il dit où l\'on EST, non le cycle par cœur',
        !!uneSeuleVoix.tout.mot && !!uneSeuleVoix.ranges.mot
        && uneSeuleVoix.tout.mot !== uneSeuleVoix.ranges.mot, JSON.stringify(uneSeuleVoix));

    await page.evaluate(() => poserLAffichage(2));
    await page.waitForTimeout(450);
    await page.evaluate(() => document.getElementById('exit-focus-cross').click());
    await page.waitForTimeout(450);
    r.egal('et la croix remet tout d\'un coup',
        await page.evaluate(() => etatDeLAffichage()), 0);

    // Poser deux fois le même état ne fait rien de travers.
    const deuxFois = await page.evaluate(() => {
        poserLAffichage(1); poserLAffichage(1);
        const a = etatDeLAffichage();
        poserLAffichage(0);
        return { a, b: etatDeLAffichage() };
    });
    r.egal('poser deux fois le même état ne dérange rien', deuxFois, { a: 1, b: 0 });

    // =================================================================
    // 3. LE DOCUMENT : DEUX BOUTONS, DEUX QUESTIONS
    // =================================================================
    const octets = Array.from(petitPdf());
    await page.evaluate(async ({ octets }) => {
        poserLAffichage(0);
        panX = 0; panY = 0; zoom = 1; images.length = 0;
        await poserPdfFeuilletable(new File([new Uint8Array(octets)], 'cours.pdf', { type: 'application/pdf' }));
        await new Promise(res => setTimeout(res, 1500));
        setMode('pointer'); selectObject({ type: 'image', id: images[0].id });
        majBarreDocument(); draw();
    }, { octets });
    await page.waitForTimeout(400);

    // LE BOUTON DES OUTILS A DÉMÉNAGÉ, IL N'A PAS DISPARU.
    //
    // « Rajoute pour la barre du pdf la sortie ou non du plein écran et une
    // icône pour l'affichage ou non des toolbar » : cet office-là reste, et
    // c'est lui qu'on mesure ici. Mais depuis que la barre du document se
    // dresse dans le rail, il y était DEUX FOIS — « ⊞ » dans la barre, et
    // l'onglet « Outils » de la bande du rail, à cinquante pixels l'un de
    // l'autre. « La barre à droite en PDF et les boutons me chagrinent encore
    // un peu » : le doublon s'en va, et c'est celui qui porte son mot qui
    // reste, puisque l'autre icône « n'est pas claire ».
    //
    // On regarde donc LES DEUX portes et l'on demande qu'il y en ait
    // exactement une : un office qui disparaît et un office qui se dédouble
    // sont deux défauts, et ce contrôle attrape les deux.
    const doc = async () => ({
        plein: await page.evaluate(() => etatDuPleinEcran()),
        barres: await page.evaluate(() => !!presentationAvecBarres),
        // ON COMPTE CE QU'ON VOIT, et non ce que le style annonce : l'onglet
        // du rail vit dans une bande qu'on cache par son attribut « hidden »,
        // et un enfant de parent caché garde son « display: flex » à lui. Seul
        // le rectangle dit la vérité.
        boutonDesBarres: await page.evaluate(() => ['doc-barres', 'rail-outils']
            .filter(id => {
                const e = document.getElementById(id);
                if (!e || e.hidden) return false;
                const r = e.getBoundingClientRect();
                return r.width > 3 && r.height > 3;
            }).length)
    });

    r.egal('hors présentation, le bouton des outils n\'a rien à dire : il ne paraît pas',
        await doc(), { plein: 0, barres: false, boutonDesBarres: 0 });

    await page.evaluate(() => document.getElementById('doc-plein-ecran').click());
    await page.waitForTimeout(450);
    r.egal('un appui met la page en grand, sans les outils',
        await doc(), { plein: 1, barres: false, boutonDesBarres: 1 });

    await page.evaluate(() => document.getElementById('doc-barres').click());
    await page.waitForTimeout(450);
    r.egal('l\'AUTRE bouton rappelle les outils, et la page reste en grand',
        await doc(), { plein: 2, barres: true, boutonDesBarres: 1 });

    await page.evaluate(() => document.getElementById('doc-barres').click());
    await page.waitForTimeout(450);
    r.egal('le même les range, toujours sans quitter le plein écran',
        await doc(), { plein: 1, barres: false, boutonDesBarres: 1 });

    // LE POINT DU RETOUR : d'OÙ QU'ON PARTE, le bouton du plein écran sort.
    // C'était le piège du cycle — depuis la page seule, un appui menait au
    // temps suivant, et il en fallait un troisième pour en sortir.
    r.egal('depuis la page seule, le bouton du plein écran sort tout de suite',
        await page.evaluate(async () => {
            document.getElementById('doc-plein-ecran').click();
            await new Promise(ok => setTimeout(ok, 400));
            return etatDuPleinEcran();
        }), 0);

    await page.evaluate(async () => {
        document.getElementById('doc-plein-ecran').click();
        await new Promise(ok => setTimeout(ok, 400));
        document.getElementById('doc-barres').click();
    });
    await page.waitForTimeout(450);
    await page.evaluate(() => document.getElementById('doc-plein-ecran').click());
    await page.waitForTimeout(450);
    r.egal('et depuis la page AVEC les outils, il sort aussi',
        await doc(), { plein: 0, barres: false, boutonDesBarres: 0 });

    // Le second bouton ne fait rien quand il n'y a pas de présentation.
    r.egal('hors présentation, montrer les outils n\'a pas de sens',
        await page.evaluate(() => basculerLesBarresDeLaPresentation()), false);

    // ==================================================================
    // « PRÉSENTER » A UNE PLACE FIXE, AU COIN DE L'ÉCRAN
    // « Ce qui me sert le plus, c'est quand même le bouton plein écran. » Il
    // ne vivait que dans la barre du DOCUMENT — celle qui paraît et disparaît
    // avec la sélection : on prenait le crayon, la sélection se vidait, la
    // barre s'en allait, et il fallait recliquer la page pour retrouver le
    // bouton le plus utilisé de l'application.
    // ==================================================================
    const fixe = await page.evaluate(async () => {
        // On repart d'un tableau nu, sans document : rien à présenter.
        if (presentationEnCours) quitterLaPresentation();
        poserLAffichage(0);
        images.length = 0; selectedItems = []; panX = 0; panY = 0; zoom = 1;
        if (typeof docEnAnnotation !== 'undefined') docEnAnnotation = null;
        majBarreDocument();
        await new Promise(ok => setTimeout(ok, 120));
        const b = document.getElementById('btn-ecran-presenter');
        const lire = () => ({ vu: getComputedStyle(b).display, grise: b.disabled,
                              barre: getComputedStyle(document.getElementById('barre-ecran')).opacity,
                              titre: b.getAttribute('data-tooltip'),
                              actif: b.classList.contains('actif') });
        const sansDocument = lire();

        // Une page arrive, mais personne ne la tient : c'est l'état où l'on a
        // le crayon en main.
        images.push({ id: nextId++, x: 40, y: 40, w: 500, h: 620, z: globalZ++,
                      nomFichier: 'doc.pdf', src: 'x' });
        setMode('freehand');
        selectedItems = [];
        majBarreDocument();
        // La barre glisse en 0,3 s : on la mesure une fois posée.
        await new Promise(ok => setTimeout(ok, 450));
        const tenuParPersonne = { ...lire(),
            barreDuDocument: getComputedStyle(document.getElementById('bar-document')).opacity };
        return { sansDocument, tenuParPersonne };
    });
    // IL RESTE LÀ, MAIS GRISÉ. « J'aimerais bien organiser pour que les boutons
    // soient persistants. » Il s'effaçait faute de page à projeter, et le coin
    // changeait de forme selon ce qu'on tenait : les voisins se déplaçaient
    // sous le doigt qui les visait. Un bouton éteint dit ce qui manque ; un
    // bouton absent ne dit rien.
    r.egal('sans document, le bouton fixe est là mais éteint : rien à présenter',
        { vu: fixe.sansDocument.vu, grise: fixe.sansDocument.grise },
        { vu: 'flex', grise: true });
    r.verifie('et dès qu\'une page est à l\'écran, il s\'allume — même sans la tenir',
        fixe.tenuParPersonne.vu === 'flex' && fixe.tenuParPersonne.grise === false
        && Number(fixe.tenuParPersonne.barre) > 0.9,
        JSON.stringify(fixe.tenuParPersonne));

    // Et il présente, puis il en sort — sans qu'on ait rien sélectionné.
    const presente = await page.evaluate(async () => {
        const b = document.getElementById('btn-ecran-presenter');
        b.click();
        await new Promise(ok => setTimeout(ok, 500));
        const dedans = { etat: etatDuPleinEcran(), titre: b.getAttribute('data-tooltip'),
                         actif: b.classList.contains('actif'),
                         focus: document.body.classList.contains('focus-mode') };
        b.click();
        await new Promise(ok => setTimeout(ok, 500));
        const dehors = { etat: etatDuPleinEcran(), titre: b.getAttribute('data-tooltip'),
                         actif: b.classList.contains('actif') };
        return { dedans, dehors };
    });
    r.egal('un appui présente la page qu\'on regarde, sans l\'avoir choisie',
        { etat: presente.dedans.etat, focus: presente.dedans.focus,
          actif: presente.dedans.actif },
        { etat: 1, focus: true, actif: true });
    r.verifie('et le bouton dit alors qu\'il rend la page au tableau',
        /[Rr]endre la page au tableau/.test(presente.dedans.titre), presente.dedans.titre);
    r.egal('le même appui en sort, et le bouton reprend sa promesse',
        { etat: presente.dehors.etat, actif: presente.dehors.actif },
        { etat: 0, actif: false });
    // ET IL NE DIT PLUS « PLEIN ÉCRAN » : son voisin de coin porte ce mot-là
    // pour le plein écran du NAVIGATEUR. « Je crois qu'il y a plusieurs plein
    // écran » venait d'abord de ces deux boutons mitoyens qui le disaient tous
    // les deux, sous la même icône.
    r.verifie('« Projeter la page » de nouveau, et jamais « plein écran »',
        /[Pp]rojeter la page/.test(presente.dehors.titre)
        && !/plein écran/i.test(presente.dehors.titre),
        presente.dehors.titre);

    // DEUX PAGES À L'ÉCRAN : on ne devine pas laquelle projeter.
    const deuxPages = await page.evaluate(async () => {
        // ON REMET LA VUE À PLAT AVANT DE COMPTER. La projection d'avant laisse
        // son cadrage — en pleine largeur, une seule page tient à l'écran, et
        // la règle « à deux pages, on ne devine pas » n'était plus éprouvée du
        // tout : on mesurait un tableau où il n'y en avait qu'une.
        panX = 0; panY = 0; zoom = 1;
        images.push({ id: nextId++, x: 600, y: 40, w: 400, h: 500, z: globalZ++,
                      nomFichier: 'autre.pdf', src: 'y' });
        selectedItems = []; docEnAnnotation = null;
        majBarreDocument();
        await new Promise(ok => setTimeout(ok, 120));
        const b = document.getElementById('btn-ecran-presenter');
        const vu = getComputedStyle(b).display;
        document.querySelectorAll('#toast-container > *').forEach(t => t.remove());
        const fait = presenterCeQuOnRegarde();
        await new Promise(ok => setTimeout(ok, 200));
        const message = [...document.querySelectorAll('#toast-container *')]
            .map(t => t.textContent).join(' ');
        // Combien en voit-on VRAIMENT : c'est la prémisse de la règle, et
        // sans elle l'épreuve peut passer pour de bonnes raisons.
        const aLEcran = images.filter(o => {
            const x = o.x * zoom + panX, y = o.y * zoom + panY;
            return x < window.innerWidth && y < window.innerHeight
                && x + o.w * zoom > 0 && y + o.h * zoom > 0;
        }).length;
        // On laisse le tableau comme on l'a trouvé.
        images.length = 0; selectedItems = []; majBarreDocument();
        return { vu, fait, etat: etatDuPleinEcran(), message, aLEcran };
    });
    r.egal('les deux pages sont bien à l\'écran', deuxPages.aLEcran, 2);
    r.egal('à deux pages visibles, on ne devine pas : rien n\'est projeté',
        { fait: deuxPages.fait, etat: deuxPages.etat }, { fait: false, etat: 0 });
    r.verifie('et l\'on demande laquelle',
        /[Cc]hoisissez/.test(deuxPages.message), deuxPages.message);

    // ------------------------------------------------------------------
    // LA BARRE DU DOCUMENT A DEUX PLACES, ET ELLE N'EN CHANGE PAS SOUS LES DOIGTS
    //
    // « Pourquoi la barre du PDF va une fois en haut, une fois en bas, selon
    // qu'on mette les toolbars ou non ? » Elle descendait au bas de l'écran
    // dès que le mode Focus rangeait les barres : six cents pixels de saut à
    // chaque appui. C'est CE saut-là qu'on interdit, et non le bas.
    //
    // SA PLACE EN PLEIN ÉCRAN A CHANGÉ DE MAIN : CE N'EST PLUS LE BAS, C'EST
    // LE RAIL.
    //
    // Le bas avait été demandé — « que la toolbar du PDF en plein écran soit
    // par défaut en bas » —, et c'était mieux que le haut : une page projetée
    // se lit du haut vers le bas. Mais le bas restait LA PAGE. Mesuré, avec
    // deux morceaux découpés : les bulles, le tiroir des morceaux et cette
    // barre s'y empilaient sur deux cent quarante-quatre pixels, plus du quart
    // de la hauteur, posés sur les derniers exercices — « je suis toujours
    // chagriné par la place que ça prend », « c'est surtout quand le PDF est en
    // plein écran ».
    //
    // Elle se dresse donc au bord, dans une bande de soixante-douze pixels qui
    // n'est à personne d'autre et que la page ne reçoit plus (« cadreUtile ») :
    // ce qu'elle prend, elle le prend sur la marge de la page et non sur un
    // exercice. Le rail tient d'un bout à l'autre de la projection.
    //
    // CE QUI NE CHANGE PAS, C'EST L'INTERDICTION DU SAUT. Elle ne bouge ni en
    // montrant les outils, ni quand un tiroir paraît, ni en changeant d'état :
    // c'est le reproche d'origine, et il vaut pour le rail comme il valait pour
    // le bas. La première version du rail l'avait d'ailleurs rompue — la barre
    // sautait du rail au bas dès qu'on demandait ses outils, 836 au lieu de
    // 229 —, et ce sont ces contrôles-ci qui l'ont dit.
    // ------------------------------------------------------------------
    const place = await page.evaluate(async (px) => {
        const attendre = (ms) => new Promise(ok => setTimeout(ok, ms));
        const tiroir = document.getElementById('bar-plugins');
        const ou = () => Math.round(document.getElementById('bar-document').getBoundingClientRect().top);
        // En bas, c'est la distance au bord bas qui se lit : le haut dépend de
        // la hauteur de la barre.
        const sousLeBord = () => Math.round(window.innerHeight
            - document.getElementById('bar-document').getBoundingClientRect().bottom);
        // AU BORD, C'EST LA DISTANCE AU BORD LATÉRAL ET LA LARGEUR qui disent
        // qu'elle est dans le rail : collée, et de la largeur de la réserve.
        const auBord = () => {
            const r = document.getElementById('bar-document').getBoundingClientRect();
            return { droite: Math.round(window.innerWidth - r.right), large: Math.round(r.width) };
        };

        images.length = 0; selectedItems = [];
        images.push({ id: 'doc-place', type: 'image', src: px, x: 100, y: 50, w: 600, h: 850 });
        selectedItems = [{ type: 'image', id: 'doc-place' }];
        majBarreDocument();
        await attendre(450);

        // a) Le tiroir du haut fermé : la barre ne bouge pas d'un pixel.
        if (!tiroir.classList.contains('closed')) togglePluginDrawer();
        await attendre(450);
        majBarreDocument();
        const ferme = { avant: ou() };
        basculerLePleinEcranDuDocument();
        await attendre(450);
        ferme.projete = ou();
        ferme.projeteSousLeBord = sousLeBord();
        ferme.projeteAuBord = auBord();
        basculerLesBarresDeLaPresentation();
        await attendre(450);
        ferme.avecBarres = ou();
        ferme.avecBarresAuBord = auBord();
        // ET LES TIROIRS NE REVIENNENT PAS AVEC LES OUTILS. « Le bouton qui
        // ouvre les tiroirs et les toolbars ne devrait faire apparaître que la
        // toolbar, le tiroir étant de toute façon accessible avec la poignée. »
        const languette = document.querySelector('#bottom-drawer .drawer-toggle');
        const rl = languette ? languette.getBoundingClientRect() : null;
        ferme.outils = {
            barreVue: parseFloat(getComputedStyle(document.getElementById('system-toolbar-main')).opacity),
            basFerme: document.getElementById('bottom-drawer').classList.contains('closed'),
            hautFerme: document.getElementById('bar-plugins').classList.contains('closed'),
            droiteFermee: !document.getElementById('right-drawer').classList.contains('open'),
            // La languette reste À PORTÉE : un tiroir rangé qu'on ne peut plus
            // rouvrir n'est pas rangé, il est perdu.
            languetteVue: !!rl && rl.top < window.innerHeight && rl.bottom > 0
                          && getComputedStyle(languette).pointerEvents !== 'none'
        };
        quitterLaPresentation(); majBarreDocument();
        await attendre(450);

        // b) Le tiroir du haut ouvert : elle se gare dessous, et remonte
        //    quand il s'en va — une place libérée, pas un saut inexpliqué.
        if (tiroir.classList.contains('closed')) togglePluginDrawer();
        await attendre(450);
        majBarreDocument();
        const ouvert = { avant: ou(), hauteurDuTiroir: Math.round(tiroir.getBoundingClientRect().bottom) };
        basculerLePleinEcranDuDocument();
        await attendre(450);
        ouvert.projete = ou();
        ouvert.projeteSousLeBord = sousLeBord();
        ouvert.projeteAuBord = auBord();
        quitterLaPresentation(); majBarreDocument();
        await attendre(450);
        ouvert.apres = ou();
        if (!tiroir.classList.contains('closed')) togglePluginDrawer();
        images.length = 0; selectedItems = []; majBarreDocument();
        return { ferme, ouvert };
    }, 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==');

    r.verifie('sur le tableau, tiroir du haut fermé, la barre du document est en haut',
        place.ferme.avant === 20, JSON.stringify(place.ferme));
    r.egal('en plein écran, elle se dresse DANS LE RAIL : collée au bord, large comme la réserve — le bas qu\'elle occupait, c\'était la page, et les derniers exercices avec',
        place.ferme.projeteAuBord, { droite: 0, large: 72 },
        JSON.stringify(place.ferme));
    r.egal('et montrer les outils ne la déplace pas d\'un pixel : c\'était tout le reproche',
        place.ferme.avecBarres, place.ferme.projete);
    r.egal('au bord non plus : l\'état deux ajoute les AUTRES barres, il ne déménage pas celle-ci',
        place.ferme.avecBarresAuBord, place.ferme.projeteAuBord,
        JSON.stringify([place.ferme.projeteAuBord, place.ferme.avecBarresAuBord]));
    r.verifie('les outils reviennent seuls : les trois tiroirs restent rangés',
        place.ferme.outils.barreVue > 0.9 && place.ferme.outils.basFerme
        && place.ferme.outils.hautFerme && place.ferme.outils.droiteFermee,
        JSON.stringify(place.ferme.outils));
    r.verifie('et leur languette reste à portée, pour les rouvrir d\'un doigt',
        place.ferme.outils.languetteVue, JSON.stringify(place.ferme.outils));
    // ET LE TIROIR À MORCEAUX NE LA FAIT PAS SAUTER. « Quand le tiroir
    // apparaît, la toolbar remonte, c'est curieux » — deux cents pixels de saut
    // pour avoir découpé un bout. C'est au nouveau venu de se ranger au-dessus
    // d'elle : « il faut qu'elle reste en bas si elle l'était », et « le tiroir
    // des pages le plus bas possible ».
    const avecLeTiroir = await page.evaluate(async ({ px }) => {
        const attendre = (ms) => new Promise(ok => setTimeout(ok, ms));
        if (presentationEnCours) quitterLaPresentation();
        poserLAffichage(0);
        images.length = 0; selectedItems = []; morceauxEnAttente = [];
        panX = 0; panY = 0; zoom = 1;
        const img = new Image();
        await new Promise(ok => { img.onload = ok; img.src = px; });
        imageCache[px] = img;
        const doc = { id: nextId++, x: 0, y: 0, w: 300, h: 400, cx: 0, cy: 0, cw: 1, ch: 1,
                      src: px, fileName: 'poly.png', z: globalZ++,
                      pluginData: { id: 'pdfDoc', cle: 'tir', page: 1, pages: 1 } };
        images.push(doc);
        selectedItems = [{ type: 'image', id: doc.id }];
        majBarreDocument();
        presenterLeDocument();
        await attendre(700);   // le tableau nu s'installe, tiroirs compris
        const sousLeBord = (id) => {
            const e = document.getElementById(id);
            const r = e.getBoundingClientRect();
            return Math.round(window.innerHeight - r.bottom);
        };
        const seul = { barre: sousLeBord('bar-document') };
        // On pose un morceau au tiroir : c'est lui qui paraît.
        morceauxEnAttente.push({ id: nextId++, w: 80, h: 60, cx: 0, cy: 0, cw: 1, ch: 1,
                                 src: px, nom: 'poly.png', page: 1, cle: 'tir', source: doc.id });
        majLeTiroirDesMorceaux();
        // ET L'ON REPLACE LA BARRE, comme le fait le découpage lui-même : c'est
        // par là que le saut arrivait, et un contrôle qui ne rappelle pas cette
        // fonction ne verrait rien du tout.
        majBarreDocument();
        await attendre(500);
        const bande = document.getElementById('bande-morceaux');
        const rb = bande.getBoundingClientRect();
        const rbarre = document.getElementById('bar-document').getBoundingClientRect();
        const onglet = document.getElementById('rail-morceaux');
        const rond = document.getElementById('rail-rond');
        const etat = {
            seul,
            barre: sousLeBord('bar-document'),
            tiroirVu: !bande.hidden && rb.height > 4,
            // CE QUI PARAÎT MAINTENANT : un onglet au rail, et son rond.
            ongletVu: !!onglet && !onglet.hidden,
            rond: rond ? rond.textContent : null,
            auDessus: Math.round(rb.bottom) <= Math.round(rbarre.top) + 1,
            ecart: Math.round(rbarre.top - rb.bottom)
        };
        morceauxEnAttente = []; majLeTiroirDesMorceaux();
        quitterLaPresentation();
        images.length = 0; selectedItems = []; majBarreDocument();
        return etat;
    }, { px: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==' });
    // LE MORCEAU DÉCOUPÉ NE DÉPLACE TOUJOURS RIEN — et il n'ouvre plus de
    // tiroir du tout. « Quand le tiroir apparaît, la toolbar remonte, c'est
    // curieux » : on avait réglé le saut en faisant monter le NOUVEAU VENU
    // au-dessus d'elle. Mais ce nouveau venu faisait six cent dix-neuf pixels
    // posés au bas de la page projetée, pour annoncer un rangement dont on
    // n'avait pas besoin sur le moment — « quand je découpe un pdf, ça se met
    // dans une barre qui cache un bout du pdf ». En projection, c'est un rond
    // sur l'onglet du rail qui le dit, et c'est l'onglet qui l'ouvre.
    r.egal('le morceau découpé ne déplace pas la barre d\'un pixel : c\'est le saut d\'origine, et il reste interdit',
        avecLeTiroir.barre, avecLeTiroir.seul.barre, JSON.stringify(avecLeTiroir));
    r.verifie('et ce n\'est plus un tiroir de 619 px qui paraît sur la page, c\'est un rond qui compte',
        !avecLeTiroir.tiroirVu && avecLeTiroir.ongletVu && avecLeTiroir.rond === '1',
        JSON.stringify(avecLeTiroir));

    r.verifie('tiroir du haut ouvert, elle se gare juste dessous',
        place.ouvert.avant > 20 && place.ouvert.avant >= place.ouvert.hauteurDuTiroir,
        JSON.stringify(place.ouvert));
    r.egal('en plein écran, c\'est le rail quel que soit ce tiroir-là : le rail est au bord, et un tiroir du haut n\'a rien à y dire',
        place.ouvert.projeteAuBord, { droite: 0, large: 72 },
        JSON.stringify(place.ouvert));
    r.egal('et elle retrouve sa place sous le tiroir au retour',
        place.ouvert.apres, place.ouvert.avant);

    // ==================================================================
    // LE POLYCOPIÉ QUI ARRIVE PART EN GRAND, SI ON L'A DEMANDÉ
    // « On pourrait avoir dans les paramètres une option où, lorsque l'on fait
    // glisser un PDF, cela se met en pleine largeur et en plein écran. » Deux
    // gestes qui n'en font qu'un pour qui les enchaîne toujours — mais éteint
    // par défaut : poser un document ne doit pas emporter l'écran.
    // ==================================================================
    const poserUnPdf = (octets, nom) => page.evaluate(async ({ octets, nom }) => {
        if (presentationEnCours) quitterLaPresentation();
        poserLAffichage(0);
        images.length = 0; selectedItems = []; panX = 0; panY = 0; zoom = 1;
        await poserPdfFeuilletable(new File([new Uint8Array(octets)], nom, { type: 'application/pdf' }));
        await new Promise(ok => setTimeout(ok, 1500));
        return { etat: etatDuPleinEcran(), cadrage: cadrageDePresentation,
                 focus: document.body.classList.contains('focus-mode') };
    }, { octets, nom });

    const reglageEteint = await page.evaluate(() => {
        const auDepart = pdfDeposeEnGrand;
        // Et l'on repart de l'état éteint, quoi qu'on ait trouvé.
        if (pdfDeposeEnGrand) basculerLePdfEnGrand();
        majReglagesBarre();
        const b = document.getElementById('rp-pdf-en-grand');
        return { auDepart, actif: !!(b && b.classList.contains('actif')), regle: pdfDeposeEnGrand };
    });
    r.egal('le réglage existe, et il est éteint par défaut',
        reglageEteint, { auDepart: false, actif: false, regle: false });

    const sansLOption = await poserUnPdf(octets, 'pose.pdf');
    r.egal('éteint, un PDF posé reste sur le tableau', sansLOption.etat, 0);

    const allume = await page.evaluate(() => {
        const b = document.getElementById('rp-pdf-en-grand');
        b.click();                       // le bouton des réglages, pas la fonction
        return { actif: b.classList.contains('actif'), regle: pdfDeposeEnGrand };
    });
    r.egal('le bouton des réglages l\'allume, et se marque',
        allume, { actif: true, regle: true });

    const avecLOption = await poserUnPdf(octets, 'grand.pdf');
    r.egal('allumé, le PDF part en grand tout seul, sur toute la largeur',
        { etat: avecLOption.etat, cadrage: avecLOption.cadrage, focus: avecLOption.focus },
        { etat: 1, cadrage: 'largeur', focus: true });

    const retenu = await page.evaluate(() => {
        if (presentationEnCours) quitterLaPresentation();
        images.length = 0; selectedItems = []; majBarreDocument();
        return localStorage.getItem('board_pdf_en_grand');
    });
    r.egal('et le choix est retenu d\'une séance à l\'autre', retenu, 'oui');
    await page.evaluate(() => { if (pdfDeposeEnGrand) basculerLePdfEnGrand(); });

    // ==================================================================
    // LES OUTILS SE RANGENT AU QUAI, ILS NE DISPARAISSENT PAS
    //
    // « On peut au passage minifier la toolbar de gauche en bas à gauche, et
    // elle revient une fois la sortie du PDF. » Projeter effaçait la barre :
    // effacée, elle n'est nulle part, et rien ne dit qu'elle existe encore —
    // d'où « je ne comprends pas comment on revient à la toolbar ». Repliée au
    // quai, elle se voit et se rappelle d'un doigt.
    //
    // ON MESURE CE QUI EST MONTRÉ, et non des classes : un quai rendu visible
    // dont le contenu reste effacé par le mode Focus n'est qu'un cadre vide,
    // et la classe « minimized » ne dirait rien de ce piège-là.
    const auQuai = await page.evaluate(async () => {
        const montre = (el) => {
            if (!el || !el.getClientRects().length) return false;
            const c = getComputedStyle(el);
            return c.display !== 'none' && c.visibility !== 'hidden' && Number(c.opacity) > 0.5;
        };
        // LA VRAIE BARRE DE GAUCHE EST CELLE QU'ON COMPOSE. « bar-tools » ne
        // s'affiche plus — vingt-deux boutons en « display: none » — et
        // l'éprouver aurait validé un correctif qui ne fait rien.
        const barre = document.getElementById('system-toolbar-main');
        const quai = () => document.getElementById('dock');
        if (presentationEnCours) quitterLaPresentation();
        poserLAffichage(0);
        await new Promise(ok => setTimeout(ok, 400));
        images.length = 0;
        images.push({ id: nextId++, x: 40, y: 40, w: 500, h: 620, z: globalZ++,
                      nomFichier: 'poly.pdf', src: 'x' });
        selectedItems = [{ type: 'image', id: images[0].id }];
        majBarreDocument();
        const avant = { barre: montre(barre), repliee: barre.classList.contains('minimized') };

        presenterLeDocument();
        await new Promise(ok => setTimeout(ok, 500));
        const pendant = {
            projette: etatDuPleinEcran() > 0,
            barreMontree: montre(barre),
            repliee: barre.classList.contains('minimized'),
            pastilleAuQuai: montre(quai().querySelector(`.dock-item[data-target-id='${barre.id}']`)),
            quaiMontre: montre(quai()),
            ongletDesOutils: montre(document.getElementById('rail-outils'))
        };

        // Le rail effacé, c'est le quai qui redevient la porte.
        basculerLeRailEfface(true);
        await new Promise(ok => setTimeout(ok, 350));
        const railEfface = {
            pastilleAuQuai: montre(quai().querySelector(`.dock-item[data-target-id='${barre.id}']`)),
            quaiMontre: montre(quai()),
            ongletDesOutils: montre(document.getElementById('rail-outils')),
            croix: montre(document.getElementById('exit-focus-cross')),
            poignee: montre(document.getElementById('rail-poignee'))
        };
        basculerLeRailEfface(false);
        await new Promise(ok => setTimeout(ok, 250));

        quitterLaPresentation();
        await new Promise(ok => setTimeout(ok, 600));
        const apres = { barre: montre(barre), repliee: barre.classList.contains('minimized'),
                        quaiMontre: montre(quai()) };
        images.length = 0; selectedItems = []; majBarreDocument();
        return { avant, pendant, railEfface, apres };
    });
    r.verifie('avant de projeter, la barre des outils est là, dépliée',
        auQuai.avant.barre && !auQuai.avant.repliee, JSON.stringify(auQuai.avant));
    r.verifie('en projetant, elle se replie et quitte l\'écran',
        auQuai.pendant.projette && auQuai.pendant.repliee && !auQuai.pendant.barreMontree,
        JSON.stringify(auQuai.pendant));
    // ET IL RESTE UNE PORTE VISIBLE POUR LA RAPPELER — c'est maintenant
    // l'onglet du rail, et non la pastille du quai.
    //
    // La promesse est la même, et elle ne se négocie pas : « une barre rangée
    // dans un tiroir invisible n'est pas rangée, elle est perdue — et l'on se
    // retrouve devant sa classe sans un crayon ». Ce qui change, c'est OÙ est
    // la porte. La pastille vivait au coin bas gauche, c'est-à-dire sur la page
    // projetée et à l'opposé du regard ; l'onglet ⊞ est dans le rail, là où
    // l'on a déjà le doigt. Le quai s'efface donc — mais seulement tant que
    // l'onglet est là pour le remplacer : rail effacé, il reprend son office,
    // et c'est le contrôle d'après.
    r.verifie('et IL RESTE UNE PORTE VISIBLE POUR LA RAPPELER : l\'onglet du rail, là où l\'on a le doigt, plutôt qu\'une pastille au coin opposé de l\'écran',
        auQuai.pendant.ongletDesOutils, JSON.stringify(auQuai.pendant));
    r.verifie('et le quai s\'efface, puisqu\'il n\'était là que pour cette porte : 96 × 64 posés sur la page',
        !auQuai.pendant.quaiMontre && !auQuai.pendant.pastilleAuQuai,
        JSON.stringify(auQuai.pendant));
    // ET CACHER LE RAIL NE FAIT RIEN SURGIR.
    //
    // Ce contrôle demandait d'abord l'inverse : le quai devait reprendre son
    // office dès que le rail s'effaçait, pour qu'il reste toujours une porte
    // visible. Le raisonnement se tenait ; le geste non. « Cacher le rail fait
    // apparaître les outils » — on efface le rail POUR AVOIR UN ÉCRAN PROPRE,
    // et l'on voyait surgir le quai au coin bas gauche. Un geste qui fait le
    // contraire de ce qu'il annonce est pire que pas de geste du tout.
    //
    // La porte, alors, c'est la poignée : dix pixels au bord, qui portent le
    // rond des morceaux et rendent le rail d'un doigt. Et Échap sort toujours.
    r.verifie('LE RAIL CACHÉ, RIEN NE SURGIT : on l\'efface pour avoir un écran propre, pas pour voir reparaître un meuble au coin de la page',
        !auQuai.railEfface.quaiMontre && !auQuai.railEfface.pastilleAuQuai
        && !auQuai.railEfface.ongletDesOutils, JSON.stringify(auQuai.railEfface));
    r.verifie('et la poignée reste, seule porte visible : dix pixels au bord, qui rendent le rail d\'un doigt',
        auQuai.railEfface.poignee, JSON.stringify(auQuai.railEfface));    r.verifie('en sortant, elle reprend sa place, dépliée',
        auQuai.apres.barre && !auQuai.apres.repliee, JSON.stringify(auQuai.apres));
    r.verifie('et le quai, vidé, se referme',
        !auQuai.apres.quaiMontre, JSON.stringify(auQuai.apres));

    // « MONTRER LES OUTILS » LES SORT DU QUAI, ET LES Y REMET.
    //
    // Il y a deux chemins pour retrouver ses outils sur une page projetée : le
    // bouton qui les rappelle par-dessus la page, et la pastille du quai. Le
    // premier ne les ramenait plus depuis qu'ils s'y rangent — il rendait un
    // écran sans un crayon. Et les renvoyer doit les y RENVOYER : à moitié
    // rangés, on ne sait plus où les chercher d'une fois sur l'autre.
    const rappel = await page.evaluate(async () => {
        const montre = (el) => {
            if (!el || !el.getClientRects().length) return false;
            const c = getComputedStyle(el);
            return c.display !== 'none' && c.visibility !== 'hidden' && Number(c.opacity) > 0.5;
        };
        const barre = document.getElementById('system-toolbar-main');
        const pastille = () => document.querySelector(`#dock .dock-item[data-target-id='${barre.id}']`);
        images.length = 0;
        images.push({ id: nextId++, x: 40, y: 40, w: 500, h: 620, z: globalZ++,
                      nomFichier: 'poly.pdf', src: 'x' });
        selectedItems = [{ type: 'image', id: images[0].id }];
        majBarreDocument();
        presenterLeDocument();
        await new Promise(ok => setTimeout(ok, 500));
        const rangee = { barre: montre(barre), pastille: !!pastille() };

        basculerLesBarresDeLaPresentation();          // on les rappelle
        await new Promise(ok => setTimeout(ok, 500));
        const rappelee = { barre: montre(barre), pastille: !!pastille(),
                           projette: etatDuPleinEcran() > 0 };

        basculerLesBarresDeLaPresentation();          // et on les renvoie
        await new Promise(ok => setTimeout(ok, 500));
        const renvoyee = { barre: montre(barre), pastille: !!pastille() };

        quitterLaPresentation();
        await new Promise(ok => setTimeout(ok, 600));
        images.length = 0; selectedItems = []; majBarreDocument();
        return { rangee, rappelee, renvoyee };
    });
    r.verifie('en projetant, la barre est au quai', 
        !rappel.rangee.barre && rappel.rangee.pastille, JSON.stringify(rappel.rangee));
    r.verifie('« montrer les outils » la sort du quai, et la page reste en grand',
        rappel.rappelee.barre && !rappel.rappelee.pastille && rappel.rappelee.projette,
        JSON.stringify(rappel.rappelee));
    r.verifie('et les renvoyer l\'y remet — pas à moitié',
        !rappel.renvoyee.barre && rappel.renvoyee.pastille, JSON.stringify(rappel.renvoyee));

    // ==================================================================
    // ET ON PEUT ALLER LA CHERCHER AU QUAI SOI-MÊME
    //
    // « Quand on clique sur la toolbar en bas à gauche, elle n'apparaît pas. »
    // C'était exact, et la cause tenait en une ligne de feuille de style :
    // l'écran nu efface TOUTES les barres — « opacity: 0 !important » — et le
    // quai est le seul meuble qui y survive, exprès. On dépliait donc dans le
    // vide : la pastille quittait le quai, la barre reprenait son « display »,
    // et rien ne paraissait. Le geste détruisait le seul chemin de retour.
    //
    // L'ÉPROUVETTE REGARDE CE QUE L'ŒIL VOIT, et non ce que le document
    // contient : une barre à « display: flex » et à « opacity: 0 » est
    // présente et invisible, ce qui est tout le défaut.
    // ==================================================================
    const sortiDuQuai = await page.evaluate(async () => {
        const montre = (el) => {
            if (!el || !el.getClientRects().length) return false;
            const c = getComputedStyle(el);
            return c.display !== 'none' && c.visibility !== 'hidden' && Number(c.opacity) > 0.5;
        };
        const barre = document.getElementById('system-toolbar-main');
        const pastille = () => document.querySelector(`#dock .dock-item[data-target-id='${barre.id}']`);
        images.length = 0;
        images.push({ id: nextId++, x: 40, y: 40, w: 500, h: 620, z: globalZ++,
                      nomFichier: 'poly.pdf', src: 'x' });
        selectedItems = [{ type: 'image', id: images[0].id }];
        majBarreDocument();
        presenterLeDocument();
        await new Promise(ok => setTimeout(ok, 500));
        const avant = { barre: montre(barre), pastille: !!pastille(),
                        ecranNu: document.body.classList.contains('focus-mode') };
        // On rouvre le tiroir du bas : il doit se refermer tout seul.
        // QUE LES OUTILS, PAS LES TIROIRS — c'est la règle du bouton « montrer
        // les outils », et aller chercher la barre au quai demande la même
        // chose. Les tiroirs servent à préparer, et ils mangeraient le haut et
        // le bas de la page qu'on vient de mettre en grand.
        const bas = document.getElementById('bottom-drawer');
        if (bas && bas.classList.contains('closed') && typeof toggleBottomDrawer === 'function') {
            toggleBottomDrawer();
        }
        await new Promise(ok => setTimeout(ok, 200));
        const tiroirOuvert = bas && !bas.classList.contains('closed');
        // On clique la pastille, comme on le ferait du doigt.
        const p = pastille();
        if (p) p.click();
        await new Promise(ok => setTimeout(ok, 500));
        const b = barre.getBoundingClientRect();
        const sous = document.elementFromPoint(
            Math.round(b.left + b.width / 2), Math.round(b.top + 12));
        const apres = {
            barre: montre(barre), pastille: !!pastille(),
            opacite: Number(getComputedStyle(barre).opacity),
            // ET ELLE RÉPOND AU DOIGT : « pointer-events: none » la laisserait
            // visible et inerte, ce qui n'est pas mieux.
            repond: !!(sous && (sous === barre || barre.contains(sous))),
            projette: etatDuPleinEcran() > 0,
            ecranNu: document.body.classList.contains('focus-mode'),
            tiroirRange: !!(bas && bas.classList.contains('closed'))
        };
        quitterLaPresentation();
        await new Promise(ok => setTimeout(ok, 600));
        images.length = 0; selectedItems = []; majBarreDocument();
        return { avant, apres, tiroirOuvert };
    });
    r.verifie('en projetant, la barre est au quai et l\'écran est nu',
        !sortiDuQuai.avant.barre && sortiDuQuai.avant.pastille && sortiDuQuai.avant.ecranNu,
        JSON.stringify(sortiDuQuai.avant));
    r.verifie('appuyer sur la pastille la fait VRAIMENT paraître',
        sortiDuQuai.apres.barre && sortiDuQuai.apres.opacite > 0.5, JSON.stringify(sortiDuQuai.apres));
    r.verifie('et elle répond au doigt', sortiDuQuai.apres.repond, JSON.stringify(sortiDuQuai.apres));
    r.egal('la pastille a quitté le quai', sortiDuQuai.apres.pastille, false);
    r.verifie('on projette toujours, et l\'écran nu s\'est levé pour les outils',
        sortiDuQuai.apres.projette && !sortiDuQuai.apres.ecranNu, JSON.stringify(sortiDuQuai.apres));
    r.verifie('le tiroir du bas était bien ouvert avant', sortiDuQuai.tiroirOuvert,
        String(sortiDuQuai.tiroirOuvert));
    // QUE LES OUTILS, PAS LES TIROIRS : ils mangeraient le haut et le bas de la
    // page qu'on vient de mettre en grand.
    r.verifie('et il s\'est rangé : on demandait les outils, pas le meuble',
        sortiDuQuai.apres.tiroirRange, JSON.stringify(sortiDuQuai.apres));

    // QUI LES AVAIT RANGÉS LUI-MÊME LES RETROUVE RANGÉS. La projection ne rend
    // que ce qu'elle a pris : sans cela, elle déplierait une barre que le
    // professeur avait mise de côté pour gagner de la place.
    const dejaRangee = await page.evaluate(async () => {
        const barre = document.getElementById('system-toolbar-main');
        if (!barre.classList.contains('minimized')) minimizeFloatingToolbar(barre);
        await new Promise(ok => setTimeout(ok, 400));
        images.length = 0;
        images.push({ id: nextId++, x: 40, y: 40, w: 500, h: 620, z: globalZ++,
                      nomFichier: 'poly.pdf', src: 'x' });
        selectedItems = [{ type: 'image', id: images[0].id }];
        majBarreDocument();
        presenterLeDocument();
        await new Promise(ok => setTimeout(ok, 500));
        quitterLaPresentation();
        await new Promise(ok => setTimeout(ok, 600));
        const restee = barre.classList.contains('minimized');
        if (restee) restoreFloatingToolbar(barre.id);
        await new Promise(ok => setTimeout(ok, 400));
        images.length = 0; selectedItems = []; majBarreDocument();
        return restee;
    });
    r.verifie('une barre déjà rangée le reste après la projection', dejaRangee, '');


    // ------------------------------------------------------------------
    // AU COIN, ON VISE AVEC UN DOIGT
    //
    // Mesuré : six commandes de dix-huit à vingt-six pixels — les plus petites
    // de toute l'application, et ce sont celles qu'on vise DEBOUT, devant une
    // classe, de biais, sur un tableau interactif. Les flèches de page
    // faisaient dix-huit sur vingt-deux.
    // Trente-deux pixels est le seuil couramment retenu pour une cible au
    // doigt. Le dessin n'a pas grossi : c'est la surface qui répond qui
    // manquait, pas l'icône.
    // ------------------------------------------------------------------
    const auDoigt = await page.evaluate(() => {
        const vu = (n) => {
            if (!n.getClientRects().length) return false;
            for (let x = n; x && x.nodeType === 1; x = x.parentElement) {
                const c = getComputedStyle(x);
                if (c.display === 'none' || c.visibility === 'hidden' || parseFloat(c.opacity) < 0.05) return false;
            }
            return true;
        };
        const coin = document.getElementById('barre-ecran');
        if (!coin) return { absent: true };
        const petites = [...coin.querySelectorAll('button')].filter(vu).map(b => {
            const r = b.getBoundingClientRect();
            return { quoi: b.id || (b.getAttribute('data-tooltip') || '').slice(0, 20),
                     l: Math.round(r.width), h: Math.round(r.height) };
        }).filter(c => c.l < 32 || c.h < 32);
        const combien = [...coin.querySelectorAll('button')].filter(vu).length;
        return { petites, combien };
    });
    r.verifie('assez de commandes au coin pour que la mesure ait un sens',
        !auDoigt.absent && auDoigt.combien >= 4, JSON.stringify(auDoigt));
    r.egal('aucune commande du coin n\'est trop petite pour un doigt',
        auDoigt.petites, []);

    // ==================================================================
    // ON QUITTE LE PLEIN ÉCRAN, ET LA VUE NE SAUTE PLUS APRÈS COUP
    //
    // Le plein écran redimensionne la fenêtre, et l'on ne sait pas quand : on
    // cadre donc DEUX fois, la seconde un quart de seconde plus tard, pour
    // rattraper les dimensions nouvelles. Mais ce rendez-vous n'était annulé
    // par rien. Qui sortait dans ce quart de seconde — par Échap, par le mode
    // Focus, par le bouton — voyait sa vue sauter toute seule un instant plus
    // tard, recadrée sur un document qu'il venait de quitter.
    //
    // REPÉRÉ PAR UNE ÉPREUVE QUI SE METTAIT À TOMBER UNE FOIS SUR SIX, et non
    // par l'œil : « Tout voir » remettait tout à l'écran, puis le rendez-vous
    // d'avant reprenait la main. Sous une machine chargée, il arrivait après.
    const saut = await page.evaluate(async () => {
        const attendre = (ms) => new Promise(ok => setTimeout(ok, ms));
        panX = 0; panY = 0; zoom = 1;
        images.length = 0; texts.length = 0;
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="560">'
            + '<rect width="400" height="560" fill="#fff" stroke="#333"/></svg>';
        const st = await new Promise(ok => createStampFromSVG(svg, ok));
        images.push({ id: nextId++, x: 0, y: 0, w: 400, h: 560, cx: 0, cy: 0,
            cw: st.w, ch: st.h, src: st.src, z: globalZ++, fileName: 'doc.pdf',
            pluginData: { id: 'pdfDoc', page: 1, pages: 1, cle: 'k' } });
        selectedItems = [{ type: 'image', id: images[0].id }];
        presenterLeDocument();
        // On sort tout de suite, bien avant le second cadrage.
        if (typeof quitterLaPresentation === 'function') quitterLaPresentation();
        // Et l'on se pose une vue à soi, comme on le ferait en reprenant le
        // travail : c'est elle qui ne doit pas bouger.
        panX = -111; panY = -222; zoom = 0.5;
        const pose = { panX, panY, zoom };
        await attendre(500);          // le rendez-vous était à 250 ms
        return { pose, apres: { panX, panY, zoom },
                 presentation: presentationEnCours };
    });
    r.egal('on est bien sorti de la présentation', saut.presentation, null);
    r.egal('ET LA VUE QU\'ON S\'EST POSÉE NE BOUGE PLUS TOUTE SEULE',
        saut.apres, saut.pose);

    // ==================================================================
    // LA PALETTE NE TOMBE PAS SUR LA BARRE QUI PORTE SON BOUTON
    //
    // « Petit bug : j'ai mis un pdf en plein écran, j'ai voulu écrire, la
    // barre de style est apparue, j'ai voulu changer l'opacité, LA BARRE A
    // DIMINUÉ. »
    //
    // Elle n'a pas diminué. Mesuré, barre en bas : 705 × 54 à (368,774), et
    // la palette 299 × 186 à (347,580) — deux cent soixante-dix-neuf pixels
    // sur vingt et un passaient DESSOUS la palette. Le tiers gauche de la
    // barre disparaissait, on ne voyait plus que le reste, et l'on concluait
    // très raisonnablement qu'elle avait raccourci.
    //
    // DEUX CAUSES, L'UNE DERRIÈRE L'AUTRE.
    //
    //   — La marge de huit pixels était comptée depuis le BOUTON, centré dans
    //     une barre de cinquante-quatre pixels, et donc vingt-neuf pixels plus
    //     bas que le bord haut de celle-ci. C'est le meuble qu'il faut éviter,
    //     pas la poignée. Restaient quatorze pixels.
    //   — La palette ne prend pas sa taille en s'ouvrant : l'équipement de
    //     fenêtre lui arrive vers 450 ms et lui ajoute vingt-deux pixels. Un
    //     guetteur de taille devait la reposer — il ne s'est jamais réveillé,
    //     parce qu'il regardait la boîte de CONTENU, laquelle ne bouge pas :
    //     ce que l'équipement ajoute, c'est « padding-top: 34px ». Le contenu
    //     reste à 138 pixels pendant que la boîte visible passe de 164 à 186.
    //
    // CE QUE CE CONTRÔLE MESURE : L'ÉCART, et non le recouvrement.
    //
    // Compter les pixels qui se chevauchent ne suffisait pas. Remis à la
    // poignée, avec la bonne hauteur, le calcul laisse UN pixel entre la
    // palette et la barre : zéro recouvrement, et deux boîtes collées — la
    // correction du bord de référence ne se mesurait plus. On demande donc
    // les huit pixels de marge que la palette s'est toujours promis, et un
    // écart négatif dit le recouvrement. Ainsi les deux causes tombent, et
    // ce contrôle n'a pas à savoir laquelle reviendrait.
    const palette = await page.evaluate(async () => {
        const MARGE = 8;
        const attendre = (ms) => new Promise(ok => setTimeout(ok, ms));
        panX = 0; panY = 0; zoom = 1;
        images.length = 0; texts.length = 0;
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="560">'
            + '<rect width="400" height="560" fill="#fff" stroke="#333"/></svg>';
        const st = await new Promise(ok => createStampFromSVG(svg, ok));
        images.push({ id: nextId++, x: 0, y: 0, w: 400, h: 560, cx: 0, cy: 0,
            cw: st.w, ch: st.h, src: st.src, z: globalZ++, fileName: 'doc.pdf',
            pluginData: { id: 'pdfDoc', page: 1, pages: 1, cle: 'k' } });
        selectedItems = [{ type: 'image', id: images[0].id }];
        majBarreDocument(); draw();
        await attendre(200);
        // EN PLEIN ÉCRAN : c'est là que les barres descendent en bas, et donc
        // là que la palette doit remonter par-dessus elles.
        document.getElementById('doc-plein-ecran').click();
        await attendre(600);
        // « J'ai voulu écrire » : le crayon de la barre du document.
        document.getElementById('doc-outil-crayon').click();
        await attendre(400);
        document.getElementById('btn-color-popover').click();
        // ON MESURE APRÈS L'ÉQUIPEMENT, pas avant : c'est tout l'objet.
        await attendre(1000);

        const pop = document.getElementById('color-popover').getBoundingClientRect();
        const vue = (e) => {
            const q = e.getBoundingClientRect(), s = getComputedStyle(e);
            return q.width > 4 && q.height > 4 && s.display !== 'none'
                && s.visibility !== 'hidden' && +s.opacity > 0.05;
        };
        const serrees = [];
        document.querySelectorAll('.toolbar').forEach(t => {
            if (!vue(t)) return;
            const q = t.getBoundingClientRect();
            // Deux boîtes qui ne se croisent pas en largeur ne se gênent pas.
            if (Math.min(pop.right, q.right) - Math.max(pop.left, q.left) <= 0) return;
            const ecart = q.top >= pop.bottom ? q.top - pop.bottom
                : (pop.top >= q.bottom ? pop.top - q.bottom
                    : -(Math.min(pop.bottom, q.bottom) - Math.max(pop.top, q.top)));
            if (ecart < MARGE) serrees.push((t.id || '?') + ' écart ' + Math.round(ecart));
        });
        const barre = document.getElementById('bar-style').getBoundingClientRect();
        return {
            serrees,
            // La barre doit bien être EN BAS, sans quoi rien n'est mesuré :
            // une palette qui s'ouvre vers le bas ne rencontre personne.
            barreEnBas: barre.top > innerHeight / 2,
            ouverte: document.getElementById('color-popover').classList.contains('visible'),
            dansLEcran: pop.top >= 0 && pop.left >= 0
                && pop.bottom <= innerHeight && pop.right <= innerWidth,
            // Et elle s'est bien équipée : sans quoi on mesurerait l'avant.
            equipee: document.getElementById('color-popover').classList.contains('fen-titree')
        };
    });
    r.verifie('la palette est ouverte', palette.ouverte, JSON.stringify(palette));
    r.verifie('la barre de style est bien descendue en bas', palette.barreEnBas, JSON.stringify(palette));
    r.verifie('et elle s\'est équipée en fenêtre', palette.equipee, JSON.stringify(palette));
    r.egal('LA PALETTE NE TOUCHE AUCUNE BARRE, ET GARDE SA MARGE', palette.serrees, []);
    r.verifie('et elle tient tout entière dans l\'écran', palette.dansLEcran, JSON.stringify(palette));

    // ==================================================================
    // DOUBLE-CLIC SUR UN DOCUMENT : IL SE PROJETTE, ET SE DÉPROJETTE
    //
    // « Est-ce qu'en mode main ou souris un double-clic sur un pdf le mettrait
    // en plein écran serait pertinent ? » — « Je prends l'option 1, comme cela
    // tout est gérable à la souris. »
    //
    // Le créneau était vide : mesuré avant d'y toucher, un double-clic sur un
    // PDF ne faisait RIEN. « pdfDoc » n'est pas un plugin enregistré, et les
    // trois branches du gestionnaire demandent toutes un plugin connu — même
    // celle qui dit « ce tampon ne se réédite pas ».
    //
    // CE QUE CE CONTRÔLE TIENT, ET POURQUOI IL COMPTE TROIS APPUIS : un
    // interrupteur qui n'allume qu'une fois n'est pas un interrupteur.
    // « presenterLeDocument » ne bascule pas dedans/dehors — au second appel
    // il change le CADRAGE, page entière ↔ pleine largeur. Câblé dessus
    // naïvement, le geste n'aurait jamais rendu la main.
    const dbl = await page.evaluate(async () => {
        const attendre = (ms) => new Promise(ok => setTimeout(ok, ms));
        if (presentationEnCours) quitterLaPresentation();
        if (document.fullscreenElement) await document.exitFullscreen().catch(() => { });
        panX = 0; panY = 0; zoom = 1;
        images.length = 0; texts.length = 0;
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="560">'
            + '<rect width="400" height="560" fill="#fff" stroke="#333"/></svg>';
        const st = await new Promise(ok => createStampFromSVG(svg, ok));
        // Un document, et à côté un tampon de plugin — qui, lui, a son propre
        // double-clic et ne doit pas se projeter.
        images.push({ id: nextId++, x: 0, y: 0, w: 400, h: 560, cx: 0, cy: 0,
            cw: st.w, ch: st.h, src: st.src, z: globalZ++, fileName: 'doc.pdf',
            pluginData: { id: 'pdfDoc', page: 1, pages: 1, cle: 'k' } });
        images.push({ id: nextId++, x: 600, y: 0, w: 200, h: 200, cx: 0, cy: 0,
            cw: st.w, ch: st.h, src: st.src, z: globalZ++,
            pluginData: { id: 'unOutilQuelconque' } });
        const doc = images[0], tampon = images[1];
        selectedItems = []; setMode('pointer'); draw();
        await attendre(200);

        const auCentre = (o) => ({ x: o.x + o.w / 2, y: o.y + o.h / 2 });
        const doubleClic = async (o) => {
            const p = auCentre(o);
            const ev = (t, detail) => canvas.dispatchEvent(new MouseEvent(t, {
                clientX: p.x * zoom + panX, clientY: p.y * zoom + panY,
                detail, bubbles: true, cancelable: true }));
            ev('mousedown', 1); ev('mouseup', 1); ev('click', 1);
            ev('mousedown', 2); ev('mouseup', 2); ev('click', 2); ev('dblclick', 2);
            await attendre(350);
        };

        const suite = [];
        const etat = () => ({ presente: presentationEnCours, cadrage: cadrageDePresentation });
        suite.push(etat());
        await doubleClic(doc); suite.push(etat());   // 1. il se projette
        await doubleClic(doc); suite.push(etat());   // 2. il se déprojette
        await doubleClic(doc); suite.push(etat());   // 3. et se reprojette

        // Avec un crayon en main, deux tapes sont deux points : on ne projette pas.
        if (presentationEnCours) quitterLaPresentation();
        await attendre(200);
        setMode('freehand');
        await doubleClic(doc);
        const auCrayon = etat();

        // Et un tampon de plugin garde son double-clic à lui. ON REPART DE
        // RIEN : sans cela ce contrôle lirait ce que l'étape d'avant a laissé,
        // et non ce que le tampon a fait — mesuré, il l'a montré sous sabotage.
        if (presentationEnCours) quitterLaPresentation();
        setMode('pointer');
        await attendre(200);
        await doubleClic(tampon);
        const surLeTampon = etat();

        if (presentationEnCours) quitterLaPresentation();
        return { suite, auCrayon, surLeTampon, idDoc: doc.id, idTampon: tampon.id };
    });
    r.egal('au départ, on ne projette rien', dbl.suite[0].presente, null, JSON.stringify(dbl));
    r.egal('UN DOUBLE-CLIC PROJETTE LE DOCUMENT', dbl.suite[1].presente, dbl.idDoc, JSON.stringify(dbl));
    r.egal('et sur toute la largeur, comme le bouton', dbl.suite[1].cadrage, 'largeur');
    r.egal('LE SUIVANT LE DÉPROJETTE', dbl.suite[2].presente, null, JSON.stringify(dbl));
    // LE TROISIÈME APPUI EST LE CŒUR : c'est lui qui distingue un interrupteur
    // d'un geste qui aurait seulement changé de cadrage.
    r.egal('et le troisième le reprojette : c\'est bien un interrupteur',
        dbl.suite[3].presente, dbl.idDoc, JSON.stringify(dbl));
    r.egal('un crayon en main, deux tapes ne projettent rien', dbl.auCrayon.presente, null,
        JSON.stringify(dbl));
    r.egal('et un tampon de plugin garde son double-clic', dbl.surLeTampon.presente, null,
        JSON.stringify(dbl));

    // =================================================================
    // L'ÉCRAN QU'ON A LAISSÉ EST CELUI QU'ON RETROUVE
    //
    // « J'ai l'impression qu'il y a trop d'outils, trop de choses. » Compté,
    // un poly ouvert : cent deux boutons sous les yeux à la fois, et les
    // meubles sur seize et demi pour cent du tableau. Le bouton du coin les
    // range d'un appui — soixante et un boutons, six pour cent —, mais
    // l'application rouvrait toujours sur « Tout » : il fallait le redemander
    // à chaque séance, et un réglage qu'on redemande tous les jours n'en est
    // pas un.
    // =================================================================
    await page.evaluate(() => poserLAffichage(1));
    await page.waitForTimeout(450);
    const ecrit = await page.evaluate(() => localStorage.getItem('board_affichage'));
    await rechargerApp(page);
    // ON ATTEND QUE LE RÉTABLISSEMENT AIT EU LIEU, au lieu de parier sur un
    // délai. En suite complète, la machine est chargée et le pari se perd :
    // l'écran retenu revenait après coup et remettait son état par-dessus
    // celui qu'on venait d'écrire. Attendre le drapeau ne rend pas le
    // contrôle creux — le drapeau dit « c'est fait », il ne dit pas « c'est
    // juste », et c'est la mesure d'après qui le dit.
    await page.waitForFunction(() => window.affichageRetabli === true,
        { timeout: 10000 });
    const retrouve = await page.evaluate(() => ({
        etat: etatDeLAffichage(),
        tiroirHaut: !!document.getElementById('bar-plugins')
            && getComputedStyle(document.getElementById('bar-plugins')).display !== 'none',
        range: document.body.classList.contains('sans-tiroirs')
    }));
    r.egal('LES TIROIRS RANGÉS SE RETIENNENT, et on les retrouve rangés',
        [ecrit, retrouve.etat, retrouve.range], ['1', 1, true], JSON.stringify({ ecrit, retrouve }));

    // ET « TOUT EST LÀ » SE RETIENT AUSSI : le réglage va dans les deux sens,
    // sinon on ne pourrait plus en sortir qu'à chaque ouverture.
    await page.evaluate(() => poserLAffichage(0));
    await page.waitForTimeout(450);
    await rechargerApp(page);
    await page.waitForFunction(() => window.affichageRetabli === true,
        { timeout: 10000 });
    r.egal('et « tout est là » se retient de même',
        await page.evaluate(() => [etatDeLAffichage(),
            localStorage.getItem('board_affichage')]), [0, '0']);

    // UNE VALEUR ABÎMÉE REND L'ÉCRAN ENTIER. C'est l'état où tout est là, et
    // personne ne s'y demande ce qui manque.
    //
    // ET ON L'ÉPROUVE AVEC UN NOMBRE, pas avec un mot : « au hasard » ne passe
    // déjà pas « parseInt », si bien qu'un garde-fou ôté ne changeait rien et
    // que le contrôle passait quand même — mesuré au banc. Un « 7 » venu d'une
    // version d'après, lui, serait ramené à deux par le calage, c'est-à-dire
    // au tableau nu : on ouvrirait sur un écran vide sans l'avoir demandé.
    const abimee = [];
    for (const valeur of ['au hasard', '7', '-3']) {
        await page.evaluate((v) => localStorage.setItem('board_affichage', v), valeur);
        await rechargerApp(page);
        await page.waitForFunction(() => window.affichageRetabli === true,
            { timeout: 10000 });
        abimee.push([valeur, await page.evaluate(() => etatDeLAffichage())]);
    }
    r.egal('une valeur abîmée rend l\'écran entier, mot ou nombre hors bornes',
        abimee, [['au hasard', 0], ['7', 0], ['-3', 0]], JSON.stringify(abimee));

    r.verifie('aucune erreur de page', erreurs.length === 0, erreurs.join(' | '));
    await context.close();

    // ------------------------------------------------------------------
    // ET AU DOIGT, car c'est un tableau tactile qui est devant la classe.
    //
    // Deux tapes rapprochées produisent bien un « dblclick » — mesuré même à
    // six pixels l'une de l'autre, ce qu'un doigt fait vraiment. Sans cela le
    // geste n'existerait qu'à la souris, c'est-à-dire nulle part en cours.
    // ------------------------------------------------------------------
    const tactile = await ouvrirApp(browser, { viewport: { width: 1400, height: 900 }, tactile: true });
    await tactile.page.waitForFunction(() => typeof estUnDocumentPose === 'function', { timeout: 20000 });
    await tactile.page.waitForTimeout(600);
    const centre = await tactile.page.evaluate(async () => {
        if (presentationEnCours) quitterLaPresentation();
        panX = 0; panY = 0; zoom = 1;
        images.length = 0;
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="560">'
            + '<rect width="400" height="560" fill="#fff" stroke="#333"/></svg>';
        const st = await new Promise(ok => createStampFromSVG(svg, ok));
        images.push({ id: nextId++, x: 0, y: 0, w: 400, h: 560, cx: 0, cy: 0,
            cw: st.w, ch: st.h, src: st.src, z: globalZ++, fileName: 'doc.pdf',
            pluginData: { id: 'pdfDoc', page: 1, pages: 1, cle: 'k' } });
        selectedItems = []; setMode('pointer'); draw();
        const d = images[0];
        return { x: Math.round(d.x * zoom + panX + d.w * zoom / 2),
                 y: Math.round(d.y * zoom + panY + d.h * zoom / 2), id: d.id };
    });
    // À SIX PIXELS PRÈS, et non au pixel : un doigt ne retombe pas au même
    // endroit, et un contrôle qui tape deux fois exactement au même point
    // mesurerait une précision que personne n'a.
    await tactile.page.touchscreen.tap(centre.x, centre.y);
    await tactile.page.waitForTimeout(100);
    await tactile.page.touchscreen.tap(centre.x + 6, centre.y + 5);
    await tactile.page.waitForTimeout(700);
    const projeteAuDoigt = await tactile.page.evaluate(() => presentationEnCours);
    r.egal('DEUX TAPES DU DOIGT PROJETTENT AUSSI', projeteAuDoigt, centre.id, String(projeteAuDoigt));
    await tactile.page.touchscreen.tap(centre.x + 3, centre.y - 4);
    await tactile.page.waitForTimeout(100);
    await tactile.page.touchscreen.tap(centre.x - 2, centre.y + 6);
    await tactile.page.waitForTimeout(700);
    r.egal('et deux autres le déprojettent',
        await tactile.page.evaluate(() => presentationEnCours), null);
    r.verifie('aucune erreur de page au doigt', tactile.erreurs.length === 0, tactile.erreurs.join(' | '));
    await tactile.context.close();

    return r.bilan();
};
