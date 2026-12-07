// LE BANDEAU DU BAS — LE GESTE
//
//   « Mais tu peux pas me faire la bande du bas et du haut ? »
//   « J'aimerais bien que la barre du bas fasse toute la largeur. »
//   « Il ne faut pas multiplier les chemins. »
//   « Tu n'as pas peur d'un mélange d'outil et de rubrique ? »
//
// LA RÈGLE EST PHYSIQUE, PAS ESTHÉTIQUE : EN HAUT ON LIT, EN BAS ON TOUCHE.
// Un tableau fait deux mètres. Ce que la main cherche plusieurs fois par heure
// descend ; ce qu'on consulte sans y toucher monte ; ce qu'on va CHERCHER va
// au catalogue. Cette troisième issue est celle qui empêche le mélange : une
// rubrique n'est pas un outil, c'est un moyen d'en trouver un. Le contrôle
// « aucune rubrique n'est descendue dans la bande » est ici pour cela.
//
// DEUX FOIS LE CODE M'A CORRIGÉ PENDANT L'ÉCRITURE, ET LES DEUX SONT MESURÉES.
//
// La première : j'allais DÉMÉNAGER les flèches de page du coin de l'écran vers
// la bande. Le commentaire de « majLesPagesDeLEcran » porte la demande
// d'origine — « il faudrait aussi pouvoir supprimer facilement une page EN
// MODE PLEIN ÉCRAN » — et un contrôle du chapitre 15 la tient. Or les bandeaux
// se rentreront en plein écran : déménager les flèches aurait retiré en
// projection le geste même qu'on avait demandé pour la projection. La bande
// fait donc des COPIES, et le contrôle « le coin n'a rien perdu » garde la
// porte fermée.
//
// La seconde : une bande posée PAR-DESSUS le tableau aurait rendu mot pour mot
// le reproche qui avait fait naître le rail — « on ne peut pas écrire en bas
// de l'écran ». Le bord bas du tableau est donc devenu le bord haut de la
// bande, et l'on vérifie ici qu'on écrit jusqu'à ce bord.
const { creerRapport, ouvrirApp, APP_URL } = require('./harness.cjs');

module.exports = async function (browser) {
    const r = creerRapport('Le bandeau du bas');
    const { context, page, erreurs } = await ouvrirApp(browser);
    await page.waitForFunction(
        () => document.querySelectorAll('#plugins-grid .btn').length > 20,
        { timeout: 20000 });
    await page.waitForTimeout(700);

    // =====================================================================
    // DRAPEAU ÉTEINT : RIEN N'A BOUGÉ D'UN PIXEL
    // =====================================================================
    //
    // C'est la garantie qui porte tout le reste : les cent trente-trois autres
    // chapitres tournent drapeau baissé. Si la bande se construisait quand
    // même, ou si le tableau rétrécissait, ils le diraient en masse — mais ils
    // le diraient AILLEURS, et on chercherait longtemps. On le dit ici.
    const eteint = await page.evaluate(() => {
        const tiroir = document.getElementById('bottom-drawer');
        return {
            classe: document.body.classList.contains('disposition-nouvelle'),
            bande: !!document.getElementById('bande-bas'),
            hauteurDuTableau: Math.round(document.getElementById('board').getBoundingClientRect().height),
            hauteurDeLEcran: window.innerHeight,
            basDuTiroir: tiroir ? Math.round(tiroir.getBoundingClientRect().bottom) : -1
        };
    });
    r.verifie('drapeau baissé, le corps ne porte pas la nouvelle disposition', !eteint.classe);
    r.verifie('et la bande n\'est pas même construite', !eteint.bande);
    r.egal('le tableau occupe toute la hauteur, comme avant',
        eteint.hauteurDuTableau, eteint.hauteurDeLEcran);
    r.egal('et le tiroir du bas est resté collé au bas',
        eteint.basDuTiroir, eteint.hauteurDeLEcran);

    // =====================================================================
    // DRAPEAU LEVÉ : LA BANDE
    // =====================================================================
    await page.goto(APP_URL + '?disposition=nouvelle');
    await page.waitForFunction(
        () => document.querySelectorAll('#plugins-grid .btn').length > 20,
        { timeout: 20000 });
    await page.waitForTimeout(900);

    const bande = await page.evaluate(() => {
        const b = document.getElementById('bande-bas');
        if (!b) return { absente: true, largeur: -1, ecran: -2, bas: -1, hauteur: -1, groupeGauche: -1 };
        const r = b.getBoundingClientRect();
        const g = b.querySelector('.bb-groupe');
        return {
            absente: false,
            largeur: Math.round(r.width),
            ecran: window.innerWidth,
            bas: Math.round(r.bottom),
            hauteurDeLEcran: window.innerHeight,
            hauteur: Math.round(r.height),
            groupeGauche: g ? Math.round(g.getBoundingClientRect().left) : -1,
            groupeDroite: g ? Math.round(g.getBoundingClientRect().right) : -1
        };
    });
    r.verifie('drapeau levé, la bande est là', !bande.absente);
    // PLEINE LARGEUR — c'est ce qui la fait lire comme une surface et non
    // comme une quatrième barre qui flotte au-dessus du tableau.
    r.egal('elle traverse tout l\'écran', bande.largeur, bande.ecran);
    r.egal('et elle est posée tout en bas', bande.bas, bande.hauteurDeLEcran);
    // LE CONTENU COMMENCE À GAUCHE. Il ne s'arrêtait autrefois qu'à cent
    // pixels du bord droit, pour laisser un appui-main. La barre refaite
    // (maquette validée : « super la maquette ») range au bord droit la
    // place du document et le cœur, et c'est l'espace des épingles qui
    // s'étire entre les deux : le groupe court donc jusqu'à la marge de la
    // bande — mais pas plus loin, aucun bouton ne touche le bord de l'écran.
    r.verifie('son contenu commence à gauche',
        bande.groupeGauche >= 0 && bande.groupeGauche < bande.ecran / 4,
        'gauche=' + bande.groupeGauche);
    r.verifie('et il s\'arrête à la marge de la bande, sans toucher le bord',
        bande.groupeDroite > 0 && bande.groupeDroite <= bande.ecran - 8,
        'droite=' + bande.groupeDroite + ' sur ' + bande.ecran);

    // ON ÉCRIT JUSQU'EN BAS DU TABLEAU, ET C'EST LE CŒUR DE L'AFFAIRE.
    //
    // « On ne peut pas écrire en bas de l'écran. » Une bande posée PAR-DESSUS
    // le tableau rendrait ce reproche mot pour mot : les derniers pixels
    // seraient du tableau qu'on voit et sur lequel on ne peut rien tracer.
    // Le bord bas du tableau est donc le bord haut de la bande.
    //
    // ET ON NE DÉPLACE PAS L'ORIGINE, ON RÉDUIT LA HAUTEUR :
    // « getRawLogicalPos » lit « e.clientX/clientY » bruts. Abaisser le coin
    // haut du canvas décalerait chaque trait de toute l'application.
    const tableau = await page.evaluate(() => {
        const bd = document.getElementById('board');
        const b = document.getElementById('bande-bas');
        if (!bd || !b) return { haut: -1, hauteur: -1, attendue: -2, canvas: -1, justeAuDessus: '', surLaBande: '' };
        const rb = b.getBoundingClientRect();
        const rd = bd.getBoundingClientRect();
        // deux pixels au-dessus de la bande : ce doit être le tableau
        const dessus = document.elementFromPoint(Math.round(window.innerWidth * 0.72), Math.round(rb.top) - 3);
        const dedans = document.elementFromPoint(Math.round(window.innerWidth * 0.72), Math.round(rb.top) + 10);
        return {
            haut: Math.round(rd.top),
            hauteur: Math.round(rd.height),
            attendue: Math.round(window.innerHeight - rb.height),
            canvas: bd.height,
            justeAuDessus: dessus ? (dessus.id || dessus.tagName) : '',
            surLaBande: dedans ? (dedans.id || dedans.className || dedans.tagName) : ''
        };
    });
    r.egal('le coin haut du tableau n\'a pas bougé', tableau.haut, 0);
    r.egal('le tableau s\'arrête au-dessus de la bande', tableau.hauteur, tableau.attendue);
    // Le canvas suit la feuille de style tout seul : « resizeBoardCanvas »
    // lit « clientHeight ». Si cette ligne tombe, on dessinerait étiré.
    r.egal('et le canvas lui-même a suivi, il n\'est pas étiré',
        tableau.canvas, tableau.hauteur);
    r.egal('on écrit jusqu\'au dernier pixel du tableau',
        tableau.justeAuDessus, 'board');
    r.verifie('et la bande, elle, n\'est pas le tableau',
        tableau.surLaBande !== 'board', tableau.surLaBande);

    // QUARANTE-HUIT PIXELS. « --btn-size » vaut 36 px : c'est une cible de
    // souris. Ici on vise au doigt, debout, parfois un stylo dans l'autre
    // main — et un élève de sixième vise moins bien qu'un adulte assis.
    //
    // J'étais parti de cinquante-six. « Je le trouve haut » : quarante-huit
    // reste au-dessus du minimum admis pour le doigt et rend huit pixels de
    // tableau par bouton. En dessous on ne gagnerait plus de la place, on
    // perdrait des appuis — et c'est ce plancher-là que ce contrôle garde.
    //
    // LA BARRE REFAITE DESSINE DES BOUTONS DE 36 — la maquette a échangé
    // douze pixels par bouton contre les six réglages de la colonne, qui
    // n'y tenaient pas. Mais l'appui, lui, garde sa hauteur : chaque bouton
    // se prolonge au-dessus et au-dessous de son dessin, et c'est CE QUI
    // RÉPOND AU DOIGT qu'on mesure — le bouton est-il bien celui qu'on
    // trouve à six pixels au-dessus et au-dessous de son dessin ?
    const cibles = await page.evaluate(() => {
        const b = document.getElementById('bande-bas');
        if (!b) return { petites: [-1], combien: 0 };
        const tous = [...b.querySelectorAll('.bb-btn')].filter(x => x.getBoundingClientRect().width > 0);
        const repond = (x, y, el) => { const d = document.elementFromPoint(x, y); return !!d && (d === el || el.contains(d)); };
        return {
            combien: tous.length,
            petites: tous.filter(el => {
                const r = el.getBoundingClientRect();
                const cx = r.left + r.width / 2;
                return !(repond(cx, r.top - 6, el) && repond(cx, r.bottom + 6, el)
                    && r.height + 12 >= 48);
            }).map(el => el.id || el.dataset.source || el.className)
        };
    });
    r.verifie('la bande porte des boutons', cibles.combien >= 6, String(cibles.combien));
    r.egal('et aucun ne répond sur moins qu\'une cible de doigt', cibles.petites, []);

    // =====================================================================
    // LA PAGE : DES COPIES, PAS UN DÉMÉNAGEMENT
    // =====================================================================
    const pages = await page.evaluate(async () => {
        const b = document.getElementById('bande-bas');
        const rien = { copies: -1, rangAvant: '', rangApres: '', precAvant: null,
                       precApres: null, coinIntact: -1, suivGrise: null };
        if (!b) return rien;
        const copies = [...b.querySelectorAll('.bb-page')];
        if (copies.length < 3) return Object.assign(rien, { copies: copies.length });
        const rang = () => (document.getElementById('ecran-page-rang') || {}).textContent;
        const prec = () => copies.find(x => x.dataset.source === 'btn-ecran-page-prec');
        const rangAvant = rang();
        const precAvant = prec().disabled;
        // le « ＋ » de la bande ajoute une page : c'est le bouton du coin qui
        // travaille, la bande ne sait que l'appeler
        copies.find(x => x.dataset.source === 'btn-ecran-page-plus').click();
        await new Promise(k => setTimeout(k, 450));
        const rangApres = rang();
        const precApres = prec().disabled;
        // on revient à la première page : la flèche doit se regriser
        copies.find(x => x.dataset.source === 'btn-ecran-page-prec').click();
        await new Promise(k => setTimeout(k, 450));
        return {
            copies: copies.length,
            rangAvant, rangApres, precAvant, precApres,
            precRevenu: prec().disabled,
            suivGrise: copies.find(x => x.dataset.source === 'btn-ecran-page-suiv').disabled,
            // LE COIN N'A RIEN PERDU — la leçon du chapitre 15.
            coinIntact: document.querySelectorAll(
                '#ecran-pages #btn-ecran-page-prec, #ecran-pages #btn-ecran-page-suiv,'
                + ' #ecran-pages #btn-ecran-page-plus').length
        };
    });
    // QUATRE, ET NON PLUS TROIS : LE RANG A REJOINT SES FLÈCHES.
    //
    // « La pagination peut disparaître et aller en bas. »
    //
    // La bande copiait les trois flèches ; le coin haut-droit gardait le
    // MENU — celui qui permet d'aller à une page, d'en ajouter, de les
    // trier, d'en jeter une — et affichait le rang « 1/1 » loin des flèches
    // qui le font changer. Deux endroits pour une seule question.
    r.egal('la bande porte les quatre gestes de page', pages.copies, 4);
    r.egal('le « ＋ » ajoute une page, et le rang du coin le dit',
        [pages.rangAvant, pages.rangApres], ['1/1', '2/2']);
    r.egal('sur la première page, « précédente » est grisée', pages.precAvant, true);
    r.egal('sur la seconde, elle s\'allume', pages.precApres, false);
    r.egal('et revenue en première, elle se regrise', pages.precRevenu, true);
    r.egal('tandis que « suivante » s\'allume à son tour', pages.suivGrise, false);
    // LA PORTE QUE L'ON GARDE FERMÉE. Si quelqu'un déménage un jour ces trois
    // boutons vers la bande, ce contrôle tombe — et il tombe en nommant la
    // demande qu'il protège : tourner et jeter une page SANS sortir de la
    // projection, les bandeaux étant rentrés.
    r.egal('et le coin de l\'écran n\'a rien perdu : on copie, on ne vole pas',
        pages.coinIntact, 3);

    // =====================================================================
    // ANNULER ET REFAIRE SONT DESCENDUS — ET JAMAIS NULLE PART
    // =====================================================================
    //
    // QUATRE CONTRÔLES MANQUANTS, trouvés par quatre sabotages muets. J'ai
    // fait descendre les deux commandes les plus utilisées du tableau sans
    // écrire une seule ligne pour garder qu'elles soient là, qu'elles
    // répondent, et surtout qu'il y en ait TOUJOURS UNE quelque part. C'est
    // la deuxième fois en deux jours que je déplace des boutons sans leur
    // garde ; le sabotage me l'a dit les deux fois.
    //
    // POURQUOI ELLES DESCENDENT : ce sont les deux commandes les plus
    // utilisées d'un tableau — on efface un trait raté bien plus souvent
    // qu'on ne change d'outil — et elles vivaient tout en HAUT de la
    // colonne, c'est-à-dire au point le plus éloigné de l'endroit où la main
    // écrit. Devant un tableau de deux mètres, c'est un pas de côté à chaque
    // trait raté, devant la classe.
    const defaire = await page.evaluate(async () => {
        const zone = document.querySelector('#bande-bas .bb-defaire');
        // UN CONTRÔLE DOIT TOMBER, PAS PLANTER.
        if (!zone) return { zone: false, copies: [], arrive: {}, colonne: {} };
        // IL FAUT QUELQUE CHOSE À ANNULER, SINON LE BOUTON EST GRISÉ.
        //
        // Mon premier essai testait sur un tableau vierge : les deux clics
        // n'arrivaient pas, et le code avait raison — « annuler » se grise
        // quand il n'y a rien à défaire, et la copie suit son grisé. C'est
        // la même leçon que « projeter » la veille : un contrôle qui exige
        // une réponse d'un bouton légitimement éteint accuse le code à sa
        // place. On pose donc un trait d'abord.
        freehands.push({ id: nextId++, points: [{ x: 200, y: 200 },
            { x: 260, y: 200 }, { x: 260, y: 240 }], color: '#000', size: 3 });
        if (typeof saveState === 'function') saveState();
        if (typeof draw === 'function') draw();
        await new Promise(k => setTimeout(k, 250));
        if (typeof window.rafraichirLeBandeauDuBas === 'function') {
            window.rafraichirLeBandeauDuBas();
            await new Promise(k => setTimeout(k, 250));
        }
        const copies = [...zone.querySelectorAll('.bb-copie')].map(b => b.dataset.source);
        // ON MESURE L'EFFET, PAS L'ÉVÉNEMENT — et ce n'est pas un détour.
        //
        // Mon mouchard sur « btn-undo » ne se déclenchait jamais, et j'ai cru
        // le bouton muet. La page contient DEUX éléments portant cet
        // identifiant : la colonne clone les boutons EN GARDANT LEUR ID.
        // « getElementById » en renvoie un, mon mouchard était posé sur
        // l'autre, et le clic arrivait très bien — au mauvais endroit pour
        // moi. Un contrôle qui surveille un identifiant en double surveille
        // le hasard.
        //
        // Mesurer l'effet évite toute cette question : on compte les traits
        // avant et après. C'est d'ailleurs ce que l'enseignant mesure, lui.
        const arrive = {};
        const nb = () => freehands.length;
        const avantUndo = nb();
        zone.querySelector('.bb-copie[data-source="btn-undo"]').click();
        await new Promise(k => setTimeout(k, 350));
        arrive['btn-undo'] = nb() < avantUndo;
        const avantRedo = nb();
        zone.querySelector('.bb-copie[data-source="btn-redo"]').click();
        await new Promise(k => setTimeout(k, 350));
        arrive['btn-redo'] = nb() > avantRedo;
        const vu = (id) => {
            // La copie de la colonne : elle ne porte plus l'id de l'original.
            const e = document.querySelector('#system-toolbar-main [data-copie-de="' + id + '"]');
            if (!e) return false;
            const r = e.getBoundingClientRect();
            return getComputedStyle(e).display !== 'none' && r.width > 2 && r.height > 2;
        };
        return { zone: true, copies, arrive,
                 grise: {
                     original: !!document.getElementById('btn-undo').disabled,
                     copie: !!zone.querySelector('.bb-copie[data-source="btn-undo"]').disabled
                 },
                 colonne: { undo: vu('btn-undo'), redo: vu('btn-redo') } };
    });
    r.egal('la bande porte la zone « défaire »', defaire.zone, true);
    r.egal('avec annuler et refaire', defaire.copies, ['btn-undo', 'btn-redo']);
    r.egal('un trait posé, « annuler » n\'est plus grisé',
        [defaire.grise.original, defaire.grise.copie], [false, false]);
    r.egal('« annuler » de la bande ÔTE vraiment le trait',
        defaire.arrive['btn-undo'], true);
    r.egal('et « refaire » le REMET', defaire.arrive['btn-redo'], true);
    // ET LA COLONNE NE LES GARDE PLUS EN DOUBLE. Dans la colonne vivent les
    // ORIGINAUX : on les y masque, et la copie de la bande les appelle — un
    // bouton caché qu'on commande reste une seule vérité.
    r.egal('et la colonne ne les montre plus en double',
        [defaire.colonne.undo, defaire.colonne.redo], [false, false]);

    // JAMAIS SANS « ANNULER » NULLE PART.
    //
    // C'EST LE CONTRÔLE QUI COMPTE, et il manquait. Hier, la même faute sur
    // les flèches de page avait failli livrer un tableau où l'on ne peut
    // plus tourner la page devant trente élèves : j'avais masqué le coin sur
    // le mauvais état. Ici la condition est la bonne — « bandes rentrées »
    // et non « plein écran » —, mais rien ne le gardait.
    //
    // Bandes LÀ : la bande porte annuler, la colonne le cache.
    // Bandes RENTRÉES : la bande est partie, la colonne le reprend.
    // Jamais zéro.
    const jamaisZero = await page.evaluate(async () => {
        const vu = (sel) => {
            const e = typeof sel === 'string' ? document.querySelector(sel) : sel;
            if (!e) return false;
            const r = e.getBoundingClientRect();
            return getComputedStyle(e).display !== 'none' && r.width > 2
                && r.bottom > 0 && r.top < window.innerHeight;
        };
        const etat = () => ({
            bande: vu('#bande-bas .bb-copie[data-source="btn-undo"]')
                && !document.body.classList.contains('bandes-rentrees'),
            colonne: vu('#system-toolbar-main [data-copie-de="btn-undo"]')
        });
        const rendues = etat();
        window.rentrerLesBandes(true);
        await new Promise(k => setTimeout(k, 400));
        const rentrees = etat();
        window.rentrerLesBandes(false);
        await new Promise(k => setTimeout(k, 400));
        return { rendues, rentrees, revenues: etat() };
    });
    r.egal('bandes là : annuler est dans la bande, pas dans la colonne',
        [jamaisZero.rendues.bande, jamaisZero.rendues.colonne], [true, false]);
    r.egal('bandes rentrées : la colonne le reprend',
        [jamaisZero.rentrees.bande, jamaisZero.rentrees.colonne], [false, true]);
    r.verifie('À AUCUN MOMENT ON NE SE RETROUVE SANS « ANNULER »',
        (jamaisZero.rendues.bande || jamaisZero.rendues.colonne)
        && (jamaisZero.rentrees.bande || jamaisZero.rentrees.colonne)
        && (jamaisZero.revenues.bande || jamaisZero.revenues.colonne),
        JSON.stringify(jamaisZero));

    // ET LES ZONES RESTENT SÉPARÉES PAR DU VIDE.
    //
    // « À deux mètres, la main doit tomber dans la bonne zone sans lire : un
    // intervalle large fait ce travail, un filet gris ne le fait pas. »
    // L'intervalle est passé de quarante à vingt-huit pour rendre de la place
    // aux épingles — mais il ne doit pas disparaître, et rien ne le gardait.
    // La barre refaite le resserre encore (seize pixels et un trait fin au
    // milieu, comme la maquette) : on mesure l'écart entre le DERNIER BOUTON
    // d'une zone et le PREMIER de la suivante — le trait vit dans la zone,
    // le rectangle des zones ne dit plus rien.
    //
    // Puis encore : treize pixels (cinq de chaque côté du trait, et l'écart
    // d'un bouton). Le bouton de la colonne, toujours en tête, a pris trente-
    // huit pixels à la rangée, et c'étaient les noms des portes qui partaient
    // à 1280. Treize, c'est l'écart qu'on avait déjà sous 1100 pixels : le
    // trait sépare encore, et c'est ce qu'on garde — au moins douze.
    const intervalles = await page.evaluate(() => {
        const z = [...document.querySelectorAll('#bande-bas .bb-zone')]
            .map(x => [...x.children].map(c => c.getBoundingClientRect()).filter(r => r.width > 0))
            .filter(l => l.length)
            .map(l => ({ g: Math.min(...l.map(r => r.left)), d: Math.max(...l.map(r => r.right)) }))
            .sort((a, b) => a.g - b.g);
        const ecarts = [];
        for (let i = 1; i < z.length; i++) ecarts.push(Math.round(z[i].g - z[i - 1].d));
        return ecarts;
    });
    r.verifie('les zones restent séparées par un vrai intervalle',
        intervalles.length > 0 && intervalles.every(e => e >= 12),
        intervalles.join(' · '));

    // =====================================================================
    // LE RANG EST VIVANT : SA COPIE DOIT SUIVRE
    // =====================================================================
    //
    // CONTRÔLE MANQUANT, trouvé par un sabotage muet.
    //
    // Le rang « 1/1 » est descendu entre ses flèches. C'est le SEUL bouton
    // de la bande dont le texte change : il devient « 2/3 » quand on tourne
    // la page. Une copie qui garderait le premier rang mentirait à chaque
    // changement de page — et c'est une des rares choses de cette bande que
    // la classe entière lit.
    const leRang = await page.evaluate(async () => {
        const lu = () => {
            const b = document.querySelector('#bande-bas .bb-page[data-source="ecran-page-rang"]');
            return b ? b.textContent.trim() : '(absent)';
        };
        const plus = document.querySelector('#bande-bas .bb-page[data-source="btn-ecran-page-plus"]');
        const suiv = document.querySelector('#bande-bas .bb-page[data-source="btn-ecran-page-suiv"]');
        const prec = document.querySelector('#bande-bas .bb-page[data-source="btn-ecran-page-prec"]');
        if (!plus || !suiv || !prec) return { absent: true };
        const depart = lu();
        plus.click(); await new Promise(k => setTimeout(k, 450));
        const apresAjout = lu();
        prec.click(); await new Promise(k => setTimeout(k, 450));
        const apresRetour = lu();
        suiv.click(); await new Promise(k => setTimeout(k, 450));
        return { absent: false, depart, apresAjout, apresRetour, apresSuiv: lu() };
    });
    // ON MESURE LE MOUVEMENT, PAS DES NOMBRES ÉCRITS D'AVANCE.
    //
    // Mon premier essai attendait « 1/1 » au départ : il est tombé sur
    // « 1/2 », parce qu'un contrôle plus haut dans ce chapitre a déjà ajouté
    // une page. Le rang suivait parfaitement ; c'est mon attente qui était
    // fausse. Un contrôle qui écrit les nombres en dur se casse au premier
    // voisin qui bouge, et il accuse le code à sa place.
    const nb = (t) => (t || '').split('/').map(x => parseInt(x, 10));
    r.egal('le rang est bien dans la bande', !leRang.absent, true);
    r.verifie('il dit un rang sur un total', nb(leRang.depart).length === 2
        && !isNaN(nb(leRang.depart)[0]), leRang.depart);
    r.egal('ajouter une page avance le rang ET le total',
        [nb(leRang.apresAjout)[0] - nb(leRang.depart)[0],
         nb(leRang.apresAjout)[1] - nb(leRang.depart)[1]], [1, 1]);
    r.egal('revenir en arrière recule le rang et laisse le total',
        [nb(leRang.apresRetour)[0] - nb(leRang.apresAjout)[0],
         nb(leRang.apresRetour)[1] - nb(leRang.apresAjout)[1]], [-1, 0]);
    r.egal('et le pas suivant le ramène',
        leRang.apresSuiv, leRang.apresAjout);

    // =====================================================================
    // PROJETER ET LE PLEIN ÉCRAN SONT DESCENDUS, ET ILS RÉPONDENT
    // =====================================================================
    //
    // DEUX CONTRÔLES MANQUANTS, trouvés par deux sabotages muets : j'avais
    // déplacé ces deux boutons sans rien pour garder qu'ils soient là, ni
    // que leur clic arrive. Un bouton déplacé qui ne fait plus rien est pire
    // qu'un bouton resté en place.
    const ecran = await page.evaluate(async () => {
        const zone = document.querySelector('#bande-bas .bb-document');
        // UN CONTRÔLE DOIT TOMBER, PAS PLANTER. Le sabotage qui retirait
        // cette zone de la bande faisait s'écraser le chapitre entier sur un
        // accès à rien : cinquante-quatre mesures perdues pour en manquer
        // une. On rend des valeurs complètes, et les contrôles qui suivent
        // tombent proprement en nommant ce qui manque.
        if (!zone) {
            return { zone: false, copies: [], arrive: {},
                     griseCopie: null, griseOriginal: null, pages: -1,
                     pleinDansLeCoin: 'zone absente' };
        }
        const copies = [...zone.querySelectorAll('.bb-copie')].map(b => b.dataset.source);
        // LE MOUCHARD : on veut savoir que le clic ARRIVE à l'original, pas
        // déclencher un vrai plein écran au milieu d'une suite de tests.
        const arrive = {};
        for (const src of copies) {
            const o = document.getElementById(src);
            if (!o) { arrive[src] = 'original absent'; continue; }
            let touche = false;
            const espion = (e) => { touche = true; e.stopPropagation(); e.preventDefault(); };
            o.addEventListener('click', espion, true);
            zone.querySelector('.bb-copie[data-source="' + src + '"]').click();
            await new Promise(k => setTimeout(k, 120));
            o.removeEventListener('click', espion, true);
            arrive[src] = touche;
        }
        const cp = zone.querySelector('.bb-copie[data-source="btn-ecran-presenter"]');
        const og = document.getElementById('btn-ecran-presenter');
        return {
            zone: true, copies, arrive,
            griseCopie: !!(cp && cp.disabled),
            griseOriginal: !!(og && og.disabled),
            // ET CE NE SONT PAS DES PAGES : un contrôle plus haut compte les
            // gestes de page, et il en trouverait six si ces deux-là
            // portaient la même marque.
            pages: zone.querySelectorAll('.bb-page').length,
            // LE PLEIN ÉCRAN N'EST PLUS ICI : il est dans le coin, et c'est
            // un VRAI bouton — celui qu'on trouve sous le pointeur à son
            // centre, pas une copie qui transmet.
            pleinDansLeCoin: (() => {
                const b = document.getElementById('btn-ecran-plein');
                if (!b) return 'absent';
                const c = b.getBoundingClientRect();
                if (c.width < 10) return 'caché';
                const dessous = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2);
                return dessous && dessous.closest('#btn-ecran-plein') ? 'sous le doigt' : 'couvert';
            })()
        };
    });
    // « Projeter » vit désormais dans la place du document : on projette un
    // document, et c'est là qu'on le cherche.
    r.egal('la bande porte la place du document', ecran.zone, true);
    // ELLE NE PORTE PLUS QUE « PROJETER ».
    //
    // « Le plein écran c'est pas mieux en haut à droite ? » Il y était déjà
    // — mais seulement quand les bandes étaient rentrées. Bandes sorties, il
    // descendait ici ; rentrées, il remontait dans le coin. Un bouton qui
    // change de place selon l'état de l'écran se cherche à chaque fois. Il
    // reste en haut à droite, et la bande n'en garde pas de copie : deux
    // boutons pour le même geste, c'est un de trop.
    r.egal('avec « projeter », et lui seul', ecran.copies,
        ['btn-ecran-presenter']);
    // ET LA COPIE SUIT LE GRISÉ DE SON ORIGINAL.
    //
    // Mon premier contrôle exigeait que « projeter » réponde. Il est tombé,
    // et le code avait raison : sans document ouvert, l'original est GRISÉ
    // — « Rien à projeter : ouvrez d'abord un document ou une image ». La
    // copie l'est donc aussi, et son clic ne part pas.
    //
    // C'est la garantie qu'il fallait écrire, et elle vaut mieux que la
    // mienne : une copie vive là où l'original est grisé ferait appuyer sur
    // un bouton actif pour que rien ne se passe.
    r.egal('sans document, « projeter » est grisé comme son original',
        [ecran.griseCopie, ecran.griseOriginal], [true, true]);
    r.egal('et son clic ne part pas', ecran.arrive['btn-ecran-presenter'], false);
    r.egal('« plein écran », lui, est en haut à droite, sous le doigt',
        ecran.pleinDansLeCoin, 'sous le doigt');
    r.egal('et la zone ne compte aucune page', ecran.pages, 0);

    // =====================================================================
    // LES OUTILS ÉPINGLÉS
    // =====================================================================
    const vide = await page.evaluate(() => {
        const z = document.querySelector('#bande-bas .bb-epingles');
        return {
            texte: z ? (z.textContent || '').trim() : '',
            outils: z ? z.querySelectorAll('.bb-outil').length : -1
        };
    });
    r.egal('sans épingle, la zone est vide d\'outils', vide.outils, 0);
    // ET LE VIDE SE DIT. Une zone muette laisse croire que la bande est
    // cassée ; cette phrase est le seul endroit où l'application enseigne le
    // catalogue à qui ne l'a pas encore ouvert.
    r.verifie('mais elle ne se tait pas : elle dit où l\'on épingle',
        /pingl/i.test(vide.texte) && /« Outils »/.test(vide.texte), vide.texte);

    const epingle = await page.evaluate(async () => {
        const rien = { avant: -1, apres: -1, nom: '', memoire: [] };
        if (typeof window.ouvrirLeCatalogue !== 'function') return rien;
        const z = () => document.querySelectorAll('#bande-bas .bb-outil').length;
        const avant = z();
        window.ouvrirLeCatalogue();
        await new Promise(k => setTimeout(k, 400));
        const etoile = document.querySelector('#catalogue .cat-etoile');
        if (!etoile) return Object.assign(rien, { avant });
        const nom = etoile.closest('.cat-case').querySelector('.cat-carte').dataset.pourOutil;
        etoile.click();
        await new Promise(k => setTimeout(k, 500));
        if (typeof window.fermerLeCatalogue === 'function') window.fermerLeCatalogue();
        const pose = document.querySelector('#bande-bas .bb-outil');
        return {
            avant, apres: z(), nom,
            titre: pose ? (pose.getAttribute('data-tooltip') || '') : '',
            memoire: JSON.parse(localStorage.getItem('board_favorites') || '[]')
        };
    });
    r.egal('épingler dans le catalogue pose l\'outil dans la bande',
        [epingle.avant, epingle.apres], [0, 1]);
    // ON COMPARE À LA MÉMOIRE, PAS AU LIBELLÉ DE LA CARTE. Premier jet :
    // « Formules Mathématiques ≠ Formules ». Les deux avaient raison — la
    // carte du catalogue porte le nom COURT, la copie posée dans la bande
    // garde l'infobulle complète de son original. Ce qui doit coïncider,
    // c'est la copie et la liste de l'application.
    r.egal('et c\'est bien l\'outil que la liste a retenu',
        epingle.titre, epingle.memoire[0]);
    r.verifie('dont la carte portait le nom court',
        epingle.titre.indexOf(epingle.nom) === 0, epingle.titre + ' / ' + epingle.nom);
    // ET C'EST LA LISTE DE L'APPLICATION, PAS UNE SECONDE. La bande regarde
    // la grille bouger ; elle ne tient aucun registre à elle.
    r.verifie('qui vient de la liste de l\'application',
        epingle.memoire.length === 1, JSON.stringify(epingle.memoire));

    // ET L'ÉPINGLAGE FAIT DEPUIS LA GRILLE ELLE-MÊME ARRIVE AUSSI.
    //
    // Un sabotage est resté muet : on pouvait retirer l'observateur qui
    // regarde « #plugins-grid » sans qu'un contrôle bouge, parce que le
    // catalogue, lui, prévient la bande explicitement. Mais l'étoile de la
    // grille s'allume aussi par un appui droit, sans catalogue — et là,
    // l'observateur est le seul chemin. Un déclencheur qui ne couvre
    // qu'une partie de ses sources est pire qu'un déclencheur absent.
    const parLaGrille = await page.evaluate(async () => {
        const bande = document.getElementById('bande-bas');
        const avant = bande ? bande.querySelectorAll('.bb-outil').length : -1;
        const b = [...document.querySelectorAll('#plugins-grid .btn')]
            .find(x => !x.classList.contains('is-fav'));
        if (!b) return { avant, apres: -2 };
        b.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
        await new Promise(k => setTimeout(k, 500));
        return { avant, apres: bande ? bande.querySelectorAll('.bb-outil').length : -2 };
    });
    r.egal('une étoile allumée depuis la grille arrive aussi dans la bande',
        parLaGrille.apres, parLaGrille.avant + 1);

    // SIX, PAS QUATRE-VINGT-ONZE. Au-delà de six dessins côte à côte on ne
    // reconnaît plus, on relit ; on ne tend plus la main, on CHERCHE. Or
    // chercher est le métier du catalogue, une porte plus loin.
    const plafond = await page.evaluate(async () => {
        const ids = [...document.querySelectorAll('#plugins-grid .btn')].slice(0, 9)
            .map(b => b.dataset.pluginKey || b.dataset.pluginId
                || b.getAttribute('data-tooltip') || b.title || '');
        localStorage.setItem('board_favorites', JSON.stringify(ids));
        if (typeof syncDrawerFavoriteStars === 'function') syncDrawerFavoriteStars();
        if (typeof window.rafraichirLeBandeauDuBas === 'function') window.rafraichirLeBandeauDuBas();
        await new Promise(k => setTimeout(k, 400));
        const z = document.querySelector('#bande-bas .bb-epingles');
        return {
            demandes: ids.length,
            montres: z ? z.querySelectorAll('.bb-outil').length : -1,
            reste: z ? (z.textContent || '') : '',
            // CE QUI NE DOIT PAS ÊTRE MANGÉ : la place du document et le cœur,
            // tout au bout. On mesure qu'ils sont encore dans l'écran.
            libre: (() => {
                const c = document.querySelector('#bande-bas .bb-soutenir');
                const d = document.querySelector('#bande-bas .bb-document');
                if (!c || !d) return -1;
                const rc = c.getBoundingClientRect(), rd = d.getBoundingClientRect();
                return (rd.width > 0 && rc.width > 0) ? Math.round(window.innerWidth - rc.right) : -1;
            })()
        };
    });
    // AU PLUS SIX, ET MOINS SI LA BANDE NE PEUT PAS LES PORTER.
    //
    // Le plafond de six reste un NOMBRE, et sa raison tient : au-delà, on ne
    // reconnaît plus, on cherche. Mais six n'est un plafond que si la bande
    // a la place — et le jour où « annuler » et « refaire » sont descendus,
    // elle ne l'avait plus. Mesuré : la bande finissait à 1284 pixels, soit
    // quatre de trop sur un portable et DEUX CENT SOIXANTE sur un
    // vidéoprojecteur de 1024, où « projeter » tombait hors de l'écran.
    //
    // La règle est donc : au plus six, et moins si les garder mangerait
    // l'appui-main du bord droit. Une épingle est une COMMODITÉ ; une porte
    // est le seul chemin vers ce qu'elle ouvre, et une page le seul moyen
    // d'avancer. On ne sacrifie pas un chemin pour un raccourci.
    r.egal('neuf épingles demandées', plafond.demandes, 9);
    r.verifie('au plus six sont posées dans la bande',
        plafond.montres <= 6, String(plafond.montres));
    r.verifie('et ni la place du document ni le cœur ne sont poussés hors de l\'écran',
        plafond.libre >= 0, plafond.libre + ' px libres à droite');
    // ET CE QUI RESTE EST ANNONCÉ, IL NE DISPARAÎT PAS EN SILENCE.
    //
    // Le nombre n'est plus écrit d'avance, et c'est volontaire : combien
    // d'épingles tiennent dépend de la largeur de l'écran, et le contrôle
    // tombait en accusant le code chaque fois qu'un bouton descendait dans
    // la bande. Ce qu'il faut garder, c'est la PROMESSE : le compte annoncé
    // est exactement celui des épingles qu'on ne voit pas.
    //
    // C'est aussi devenu une pastille — « +5 » et non « +5 dans Favoris » —
    // parce que la phrase coûtait cent dix pixels, soit deux épingles
    // réellement montrées, pour dire ce qu'un nombre dit aussi bien dans une
    // bande où l'on vient de compter des épingles. Le mot entier attend dans
    // l'infobulle.
    r.verifie('et celles qui ne tiennent pas sont annoncées, pas escamotées',
        plafond.reste.indexOf('+' + (plafond.demandes - plafond.montres)) >= 0,
        'montrées ' + plafond.montres + ' sur ' + plafond.demandes
            + ', la bande dit « ' + plafond.reste.trim() + ' »');

    // =====================================================================
    // LES TROIS PORTES
    // =====================================================================
    //
    // J'en avais annoncé deux. L'inventaire des meubles d'aujourd'hui en a
    // imposé une troisième : « Interfaces » n'est ni une séance, ni un outil
    // qu'on pose, ni quelque chose qu'on cherche — c'est l'application
    // elle-même. La forcer dans « Séance » aurait été le mélange même qu'on
    // refuse aux rubriques.
    const portes = await page.evaluate(() => {
        const b = document.getElementById('bande-bas');
        if (!b) return { noms: [], coupees: -1 };
        const p = [...b.querySelectorAll('.bb-porte:not(.bb-doc-ouvrir)')];
        // UN NOM DE PORTE NE SE COUPE JAMAIS SUR DEUX LIGNES : « Tous les /
        // outils », ce n'est plus un nom, c'est un accident de mise en page.
        //
        // ON COMPTE LES LIGNES DU TEXTE, PAS LA HAUTEUR DU BOUTON. Premier
        // jet : « hauteur > 70 px » — et le sabotage est resté muet, parce
        // que « .bb-btn » fixe la hauteur à 56 px : le nom se coupait en deux
        // À L'INTÉRIEUR d'un bouton qui ne grandissait pas. On mesure donc le
        // texte lui-même, avec une plage qui dit combien de lignes il occupe.
        // Le nom vit maintenant dans sa propre étiquette, après l'icône : un
        // bouton sans étiquette compte pour « coupé » — un contrôle qui ne
        // trouve rien à mesurer ne doit pas passer.
        const lignes = (el) => {
            const nom = el.querySelector('.bb-porte-nom');
            const n = nom && nom.firstChild;
            if (!n || n.nodeType !== 3) return 99;
            const plage = document.createRange();
            plage.selectNodeContents(n);
            return plage.getClientRects().length;
        };
        // ET ELLES RESSORTENT. « Il faut qu'elle ressorte aussi. » Trois mots
        // gris alignés au bas d'un tableau ne se distinguent pas d'une
        // légende : on ne sait pas qu'on peut appuyer dessus. Elles avaient
        // un cadre. La maquette validée le leur retire — « les trois portes
        // gardent leur nom et perdent leur cadre » — et leur donne ce qui
        // manquait aux trois mots gris : une ICÔNE devant le nom, et un nom
        // en gras, de la couleur de l'encre. C'est ce qu'on garde.
        const ressort = (el) => {
            const nom = el.querySelector('.bb-porte-nom');
            const icone = el.querySelector('svg');
            if (!nom || !icone || icone.getBoundingClientRect().width < 12) return false;
            return (parseInt(getComputedStyle(nom).fontWeight, 10) || 400) >= 600;
        };
        return {
            noms: p.map(x => x.textContent.trim()),
            etiquettes: p.map(x => x.getAttribute('aria-label')),
            coupees: p.filter(x => lignes(x) > 1).length,
            effacees: p.filter(x => !ressort(x)).length
        };
    });
    r.egal('la bande porte trois destinations, nommées en toutes lettres',
        portes.noms, ['Outils', 'Séance', 'Réglages']);
    r.egal('et leur nom entier est dit à qui ne voit pas',
        portes.etiquettes, ['Tous les outils', 'Séance', 'Réglages']);
    r.egal('et aucun de ces noms ne se coupe sur deux lignes', portes.coupees, 0);
    r.egal('et toutes les trois se voient comme des portes', portes.effacees, 0);

    const ouvertures = await page.evaluate(async () => {
        const visible = (id) => {
            const el = document.getElementById(id);
            return !!el && getComputedStyle(el).display !== 'none';
        };
        // UNE PORTE QUI N'EST PLUS LÀ FAIT TOMBER, ELLE NE FAIT PAS PLANTER.
        // Le sabotage qui retirait la troisième portait « null.click() » et
        // emportait les quarante contrôles avec lui : on ne savait plus rien.
        const pousser = (id) => {
            const el = document.getElementById(id);
            if (el) el.click();
            return !!el;
        };
        if (typeof window.fermerLeCatalogue === 'function') window.fermerLeCatalogue();
        const laOutils = pousser('bb-porte-outils');
        await new Promise(k => setTimeout(k, 450));
        const catalogue = laOutils && visible('catalogue');
        if (typeof window.fermerLeCatalogue === 'function') window.fermerLeCatalogue();
        await new Promise(k => setTimeout(k, 200));
        const laReglages = pousser('bb-porte-reglages');
        await new Promise(k => setTimeout(k, 450));
        // LA PORTE A CHANGÉ DE DESTINATION, ET C'EST UN PROGRÈS.
        // Elle ouvrait la seule fenêtre d'apparence — faute de mieux, le
        // jour où la troisième porte est née. Elle ouvre maintenant le
        // panneau qui a sauvé les onze réglages emportés avec le tiroir des
        // plugins. Ce contrôle disait l'ancienne destination ; la suite
        // complète l'a fait tomber au moment exact où elle a changé.
        return { catalogue, reglages: laReglages && visible('panneau-reglages') };
    });
    r.verifie('« Tous les outils » ouvre le catalogue', ouvertures.catalogue);
    r.verifie('« Réglages » ouvre le panneau de l\'application elle-même',
        ouvertures.reglages);

    // =====================================================================
    // LA GARANTIE CONTRE LE MÉLANGE
    // =====================================================================
    //
    //   « Tu n'as pas peur d'un mélange d'outil et de rubrique ? »
    //
    // Non, et voici pourquoi c'est tenu plutôt que promis. La bande ne sert
    // pas à TROUVER, elle sert à ATTEINDRE ce qu'on a déjà choisi. Chercher
    // est le métier du catalogue, derrière une porte. Si un jour une puce de
    // rubrique, un compteur ou une loupe descend ici, ce contrôle tombe.
    const melange = await page.evaluate(() => {
        const b = document.getElementById('bande-bas');
        if (!b) return { mots: ['bande absente'], champs: -1, loupes: -1 };
        const texte = b.textContent || '';
        const familles = ['Numérique', 'Géométrie', 'Algèbre', 'Exercices',
            'Outils Profs', 'Histoire-Géo', 'Informatique', 'Détente', 'Musique'];
        return {
            mots: familles.filter(f => texte.indexOf(f) !== -1),
            champs: b.querySelectorAll('input, select').length,
            loupes: b.querySelectorAll('#plugin-search-btn, .cat-champ').length
        };
    });
    r.egal('aucun nom de rubrique n\'est descendu dans la bande', melange.mots, []);
    r.egal('aucun champ de recherche non plus', melange.champs, 0);
    r.egal('ni aucune loupe', melange.loupes, 0);

    // =====================================================================
    // ET LE VIEUX TIROIR N'EST PLUS LÀ DU TOUT
    // =====================================================================
    //
    // Ce contrôle a dit trois états successifs, et c'est son histoire qui
    // vaut d'être lue. Il a d'abord vérifié que le tiroir du bas MONTAIT
    // d'une bande, le temps que ses trente-neuf boutons trouvent une porte.
    // Puis, le déménagement fini, qu'il ne se montrait plus. Il dit
    // maintenant la dernière chose qui reste vraie : il n'occupe plus le
    // tableau, mais ses boutons sont toujours dans la page — parce que les
    // panneaux les CLIQUENT, et qu'un bouton réécrit ferait deux vérités.
    const tiroir = await page.evaluate(() => {
        const t = document.getElementById('bottom-drawer');
        return {
            dansLaPage: !!t,
            visible: !!t && t.getBoundingClientRect().width > 0
                && getComputedStyle(t).display !== 'none',
            boutons: document.querySelectorAll('#bottom-drawer button').length
        };
    });
    r.verifie('le vieux tiroir du bas n\'occupe plus le tableau', !tiroir.visible);
    r.verifie('mais ses boutons répondent toujours, dans la page',
        tiroir.dansLaPage && tiroir.boutons >= 39, String(tiroir.boutons));

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
