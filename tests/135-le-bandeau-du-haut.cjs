// LE BANDEAU DU HAUT — ON LIT
//
//   « Mais tu peux pas me faire la bande du bas et du haut ? »
//   « Je le trouve haut. »
//   « Fais des bandeaux hauts et bas discrets. »
//   « Fais vraiment un bandeau discret. »
//
// TROIS DEMANDES POUR LA MÊME CHOSE, ET LES DEUX PREMIÈRES RÉPONSES ÉTAIENT
// À CÔTÉ. J'ai d'abord baissé la hauteur — soixante-douze pixels, puis
// cinquante-six. Puis j'ai allégé le fond. Il a fallu la troisième demande
// pour comprendre que ce qui faisait la dalle n'était ni la hauteur ni le
// fond : c'était LE TRAIT. Une ligne pleine en travers de deux mètres se lit
// comme un meuble posé sur le tableau, qu'elle soit épaisse ou fine.
//
// D'où le contrôle « aucune des deux bandes ne porte de trait » : il garde
// la leçon, et il tombera si quelqu'un remet une bordure pour « mieux
// séparer ». On sépare par du vide.
//
// ET L'ASYMÉTRIE ENTRE LE HAUT ET LE BAS EST VOULUE, PAS SUBIE.
// Le bandeau du bas RÉDUIT le tableau : son bord bas devient le bord haut de
// la bande, et l'on écrit jusque-là. Celui du haut se pose PAR-DESSUS. Rendre
// la place en haut voudrait dire abaisser l'ORIGINE du canvas, et une
// vingtaine de conversions écran→tableau lisent « e.clientY » brut,
// « getRawLogicalPos » en tête. Le reproche d'origine — « on ne peut pas
// écrire en bas de l'écran » — portait sur le bas ; le haut porte un coin
// flottant depuis toujours sans que personne s'en plaigne.
//
// En échange, le bandeau du haut ne prend RIEN : il laisse passer le doigt
// jusqu'au tableau. C'est le contrôle « il laisse passer le doigt », et c'est
// la règle « en haut on lit » écrite en une ligne de style plutôt que promise
// en commentaire.
const { creerRapport, ouvrirApp, APP_URL } = require('./harness.cjs');

module.exports = async function (browser) {
    const r = creerRapport('Le bandeau du haut');
    const { context, page, erreurs } = await ouvrirApp(browser);
    await page.waitForFunction(
        () => document.querySelectorAll('#plugins-grid .btn').length > 20,
        { timeout: 20000 });
    await page.waitForTimeout(700);

    // =====================================================================
    // DRAPEAU ÉTEINT
    // =====================================================================
    const eteint = await page.evaluate(() => {
        const vu = (id) => {
            const el = document.getElementById(id);
            return !!el && getComputedStyle(el).display !== 'none';
        };
        return {
            bande: !!document.getElementById('bande-haut'),
            titre: vu('project-name-input'),
            etat: vu('etat-enregistrement'),
            hauteurDuTableau: Math.round(document.getElementById('board').getBoundingClientRect().height),
            ecran: window.innerHeight
        };
    });
    r.verifie('drapeau baissé, la bande du haut n\'existe pas', !eteint.bande);
    // ET LES MEUBLES D'ORIGINE TRAVAILLENT ENCORE : c'est la garantie qui
    // permet aux cent trente-quatre autres chapitres de tourner.
    r.verifie('le titre du tableau est à sa place d\'avant', eteint.titre);
    r.verifie('et l\'état d\'enregistrement aussi', eteint.etat);
    r.egal('le tableau occupe tout l\'écran', eteint.hauteurDuTableau, eteint.ecran);

    // =====================================================================
    // DRAPEAU LEVÉ
    // =====================================================================
    await page.goto(APP_URL + '?disposition=nouvelle');
    await page.waitForFunction(
        () => document.querySelectorAll('#plugins-grid .btn').length > 20,
        { timeout: 20000 });
    await page.waitForTimeout(1000);

    const bande = await page.evaluate(() => {
        const h = document.getElementById('bande-haut');
        if (!h) return { absente: true, largeur: -1, ecran: -2, haut: -1, hauteur: -1, mince: false };
        const rh = h.getBoundingClientRect();
        const bas = document.getElementById('bande-bas');
        const rb = bas ? bas.getBoundingClientRect() : null;
        return {
            absente: false,
            largeur: Math.round(rh.width),
            ecran: window.innerWidth,
            haut: Math.round(rh.top),
            hauteur: Math.round(rh.height),
            hauteurDuBas: rb ? Math.round(rb.height) : -1
        };
    });
    r.verifie('drapeau levé, la bande du haut est là', !bande.absente);
    r.egal('elle traverse tout l\'écran', bande.largeur, bande.ecran);
    r.egal('et elle est collée en haut', bande.haut, 0);
    // L'ÉPAISSEUR EST LE SIGNAL : ce qui se touche est épais, ce qui se lit
    // est mince. On n'apprend pas la règle, on la voit.
    r.verifie('elle est plus mince que celle du bas, qui se touche',
        bande.hauteur < bande.hauteurDuBas,
        'haut=' + bande.hauteur + ' bas=' + bande.hauteurDuBas);

    // LE TABLEAU NE PERD RIEN EN HAUT.
    // C'est l'autre face de l'asymétrie : la bande se pose par-dessus, donc
    // l'origine du canvas ne bouge pas — et les vingt conversions
    // écran→tableau qui lisent « e.clientY » brut restent justes.
    const tableau = await page.evaluate(() => {
        const bd = document.getElementById('board');
        const bas = document.getElementById('bande-bas');
        const rd = bd.getBoundingClientRect();
        const rb = bas ? bas.getBoundingClientRect() : { height: 0 };
        return {
            haut: Math.round(rd.top),
            hauteur: Math.round(rd.height),
            attendue: Math.round(window.innerHeight - rb.height)
        };
    });
    r.egal('le coin haut du tableau est toujours à zéro', tableau.haut, 0);
    r.egal('et la bande du haut ne lui prend pas un pixel',
        tableau.hauteur, tableau.attendue);

    // ELLE LAISSE PASSER LE DOIGT. « En haut on lit » n'est pas une promesse
    // de commentaire : le style le rend vrai. On vise un point de la bande
    // loin du coin de l'écran et du vieux tiroir des plugins.
    const traverse = await page.evaluate(() => {
        const h = document.getElementById('bande-haut');
        if (!h) return { dessous: 'pas de bande', cliquable: null, classe: null, edt: null };
        const y = Math.round(h.getBoundingClientRect().height / 2);
        // ON VISE UN POINT VIDE DE LA BANDE, et on le CHERCHE au lieu de le
        // deviner. Premier jet : « x = 60 », et le contrôle a rendu
        // « classe-edt » — la boîte de la classe occupait déjà ce coin. Elle
        // y est maintenant rangée exprès, donc le point vide n'est plus au
        // même endroit, et il bougera encore avec la longueur du nom de la
        // séance. On balaye vers la droite jusqu'au premier trou.
        const boite = document.getElementById('classe-boite');
        const depart = boite ? Math.round(boite.getBoundingClientRect().right) + 20 : 60;
        let el = null;
        for (let x = depart; x < window.innerWidth - 400; x += 20) {
            el = document.elementFromPoint(x, y);
            if (el && el.id === 'board') break;
        }
        return {
            dessous: el ? (el.id || el.tagName) : '',
            // ET LA CLASSE, ELLE, SE TOUCHE : c'est l'exception assumée, au
            // même titre que le coin de l'écran. On change de classe une ou
            // deux fois par heure, pas trente.
            classe: (() => {
                const b = document.getElementById('classe-pastille');
                if (!b) return null;
                const r = b.getBoundingClientRect();
                const sur = document.elementFromPoint(
                    Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2));
                return !!(sur && b.contains(sur));
            })(),
            edt: (() => {
                const b = document.getElementById('classe-edt');
                if (!b) return null;
                const r = b.getBoundingClientRect();
                const sur = document.elementFromPoint(
                    Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2));
                return !!(sur && b.contains(sur));
            })(),
            // Et la boîte est bien DANS la bande, pas sous elle.
            dansLaBande: (() => {
                const b = document.getElementById('classe-boite');
                if (!b) return null;
                const r = b.getBoundingClientRect();
                return r.top >= 0 && r.bottom <= h.getBoundingClientRect().bottom + 1;
            })(),
            // ET ELLE SE POSE APRÈS LE NOM, PAS DESSUS.
            // Ce contrôle garde une correction précise : le retrait de la
            // boîte était calculé dans une variable CSS posée sur la bande —
            // or « #classe-boite » n'est pas dans la bande, c'est une sœur,
            // et une variable n'hérite que vers le bas. Elle retombait donc
            // sur ses douze pixels de secours et se posait SUR le nom de la
            // séance. Rien ne l'aurait retenue sans cette ligne.
            apresLeNom: (() => {
                const b = document.getElementById('classe-boite');
                const n = h.querySelector('.bh-seance');
                if (!b || !n) return null;
                return Math.round(b.getBoundingClientRect().left)
                    >= Math.round(n.getBoundingClientRect().right);
            })(),
            // AU REPOS, LE COIN NE PORTE QUE LE PLEIN ÉCRAN.
            //
            // Ce contrôle a dit trois choses. D'abord « le coin reste
            // saisissable par-dessus la bande ». Puis « le coin est vide au
            // repos », quand ses boutons sont descendus dans la bande du bas.
            // Puis la question est venue : « le plein écran c'est pas mieux
            // en haut à droite ? » — si, et surtout il changeait de place
            // selon que les bandes étaient là ou non.
            //
            // Il reste donc, seul. Le rang des pages et « projeter » sont en
            // bas ; « un appui range les tiroirs » n'a plus d'objet ; la
            // croix n'a rien à quitter au repos.
            coinVu: (() => {
                const b = document.getElementById('barre-ecran');
                if (!b) return null;
                return [...b.querySelectorAll('button')]
                    .filter(x => x.getBoundingClientRect().width > 2)
                    .map(x => x.id);
            })(),
            // ET CE QUI S'Y LISAIT RESTE : l'état d'enregistrement, la date
            // et l'heure. « C'est celle de la barre qui prime » : j'avais un
            // temps fait taire la bande devant le cadran flottant, c'était
            // l'inverse de ce qu'on me demandait. Le chapitre 153 tient le
            // détail.
            seLit: [...document.querySelectorAll('#bande-haut .bh-etat, '
                + '#bande-haut .bh-date, #bande-haut .bh-heure')]
                .filter(e => e.getBoundingClientRect().width > 2)
                .map(e => e.className)
        };
    });
    r.egal('la bande laisse passer le doigt jusqu\'au tableau',
        traverse.dessous, 'board');
    r.egal('et le coin de l\'écran ne porte que le plein écran au repos',
        traverse.coinVu, ['btn-ecran-plein']);
    r.egal('il garde ce qui se lit : l\'état, la date et l\'heure',
        traverse.seLit, ['bh-etat', 'bh-date', 'bh-heure']);

    // LA CLASSE ET L'EMPLOI DU TEMPS SONT RANGÉS DANS LA BANDE.
    //
    //   « Je pense qu'il faut penser aussi aux classes, à l'emploi du temps. »
    //
    // L'application avait déjà tranché : « dans le coin, avant tout le reste :
    // c'est la première chose à savoir en arrivant devant une classe », et
    // l'emploi du temps « à côté de la classe, sinon on se perd encore ».
    // C'est ma bande qui arrivait par-dessus. Ils y entrent donc, à la suite
    // du nom de la séance, et la ligne du haut dit la chose entière :
    // QUOI · QUI · QUAND.
    r.egal('la classe est rangée dans la bande, pas couverte par elle',
        traverse.dansLaBande, true);
    r.egal('et elle se touche, comme le coin', traverse.classe, true);
    r.egal('l\'emploi du temps aussi, juste à côté d\'elle', traverse.edt, true);
    r.egal('et elle se pose APRÈS le nom de la séance, jamais dessus',
        traverse.apresLeNom, true);

    // =====================================================================
    // CE QU'ELLE DIT, ET D'OÙ ELLE LE TIENT
    // =====================================================================
    //
    // Elle ne fabrique rien : elle lit « #project-name-input » et
    // « #etat-mot ». Si elle tenait son propre titre, les deux finiraient par
    // ne plus dire la même chose — c'est l'erreur qu'on a déjà failli faire
    // deux fois avec les favoris.
    const suit = await page.evaluate(async () => {
        const h = document.getElementById('bande-haut');
        if (!h) return { avant: '', apres: '', double: -1, etat: '' };
        const champ = document.getElementById('project-name-input');
        const lu = () => (h.querySelector('.bh-seance') || {}).textContent || '';
        const avant = lu();
        if (champ) {
            champ.value = 'Les fractions décimales';
            champ.dispatchEvent(new Event('input'));
        }
        await new Promise(k => setTimeout(k, 300));
        const vu = (id) => {
            const el = document.getElementById(id);
            return !!el && getComputedStyle(el).display !== 'none';
        };
        return {
            avant, apres: lu(),
            etat: (h.querySelector('.bh-etat') || {}).textContent || '',
            // ET LES ORIGINAUX SE TAISENT : un titre dit deux fois est un
            // titre qui finira par se contredire.
            titreEncoreLa: vu('project-name-input'),
            etatEncoreLa: vu('etat-enregistrement'),
            // L'HORLOGE FLOTTANTE S'EST TUE AVEC LE RESTE : l'heure est dans
            // la bande, et nulle part ailleurs.
            //
            // ON MESURE SA BOÎTE, PAS SON « display ». Le sabotage qui la
            // faisait disparaître cachait son PARENT, « #project-name-wrapper »,
            // et ce contrôle est resté muet : le « display » du cadran
            // lui-même valait toujours « block ». Un élément qu'un parent
            // cache est invisible tout court, et seule sa boîte le dit.
            cadran: (() => {
                const el = document.getElementById('titre-horloge-boite');
                if (!el) return false;
                const rc = el.getBoundingClientRect();
                return rc.width > 0 && rc.height > 0;
            })()
        };
    });
    r.egal('la bande porte le nom du tableau, repris de son champ',
        suit.apres, 'Les fractions décimales');
    r.verifie('et il a bien changé sous nos yeux', suit.avant !== suit.apres,
        suit.avant + ' → ' + suit.apres);
    r.verifie('elle dit aussi où en est l\'enregistrement',
        suit.etat.trim().length > 0, JSON.stringify(suit.etat));
    r.verifie('le champ d\'origine, lui, s\'est tu', !suit.titreEncoreLa);
    r.verifie('et la pastille d\'enregistrement aussi', !suit.etatEncoreLa);
    r.egal('et l\'horloge flottante avec eux : l\'heure est dans la bande', suit.cadran, false);

    // L'HEURE EST LISIBLE DU FOND DE LA SALLE. Trente personnes à huit
    // mètres la lisent : elle ne peut pas être à douze pixels comme une
    // mention de panneau de réglages.
    //
    // ELLE EST EN CHIFFRES TANT QU'ON N'A RIEN CHOISI, et le réglage « à
    // aiguilles » la change en petit cadran sans la sortir de la bande. On
    // passe par le réglage lui-même, on lit, et l'on rend les chiffres.
    const heure = await page.evaluate(async () => {
        const el = document.querySelector('#bande-haut .bh-heure');
        if (!el) return { avant: '(absente)', texte: '', taille: -1 };
        const avant = (el.textContent || '').trim();
        const choisir = (forme) => {
            const b = document.querySelector('[data-horloge="' + forme + '"]');
            if (b) b.click();
        };
        choisir('chiffres');
        await new Promise(k => setTimeout(k, 150));
        const lu = {
            avant,
            texte: (el.textContent || '').trim(),
            taille: Math.round(parseFloat(getComputedStyle(el).fontSize))
        };
        choisir('aiguilles');
        await new Promise(k => setTimeout(k, 150));
        lu.petitCadran = !!el.querySelector('svg');
        choisir('chiffres');
        await new Promise(k => setTimeout(k, 150));
        return lu;
    });
    r.verifie('au premier démarrage, la bande donne déjà l\'heure',
        /^\d{2}:\d{2}$/.test(heure.avant), JSON.stringify(heure.avant));
    r.egal('à aiguilles, elle porte un petit cadran', heure.petitCadran, true);
    r.verifie('en chiffres, la bande donne l\'heure', /^\d{2}:\d{2}$/.test(heure.texte), heure.texte);
    r.verifie('assez grosse pour être lue du fond de la salle',
        heure.taille >= 16, heure.taille + 'px');

    // LE CHRONO NE PARAÎT QUE QUAND IL TOURNE. Un « 00:00:00 » permanent
    // serait du bruit dans une bande dont tout l'office est de se faire
    // oublier jusqu'à ce qu'on la regarde.
    const chrono = await page.evaluate(async () => {
        const lu = () => ((document.querySelector('#bande-haut .bh-chrono') || {}).textContent || '').trim();
        const repos = lu();
        const t = document.getElementById('tw-time');
        if (!t) return { repos, enMarche: '(pas de chrono)' };
        t.textContent = '00:04:12';
        await new Promise(k => setTimeout(k, 300));
        const enMarche = lu();
        t.textContent = '00:00:00';
        await new Promise(k => setTimeout(k, 300));
        return { repos, enMarche, revenuAuRepos: lu() };
    });
    r.egal('au repos, la bande ne parle pas de chrono', chrono.repos, '');
    r.egal('quand il tourne, elle le dit', chrono.enMarche, '00:04:12');
    r.egal('et quand il s\'arrête, elle se tait de nouveau', chrono.revenuAuRepos, '');

    // SON CONTENU TIENT DANS L'ÉCRAN — ET LE COIN NE LE SERRE PLUS.
    //
    // Ce contrôle disait autrefois « il s'arrête où le coin commence » : le
    // coin portait le rang des pages et deux bascules, et se chevaucher
    // aurait rendu illisible la seule ligne que la salle entière lit.
    //
    // Le coin s'était vidé, et ce contrôle s'était relâché en « tient dans
    // l'écran ». Le plein écran y est revenu — « c'est pas mieux en haut à
    // droite ? » — et la première raison revient avec lui : l'heure ne doit
    // pas passer SOUS le bouton. La bande mesure le coin et s'arrête avant.
    const place = await page.evaluate(() => {
        const h = document.getElementById('bande-haut');
        if (!h) return { fin: -1, ecran: 0, plein: null, dedans: null };
        const b = document.getElementById('btn-ecran-plein');
        const c = b ? b.getBoundingClientRect() : null;
        const bande = h.getBoundingClientRect();
        return {
            fin: Math.round(h.querySelector('.bh-droite').getBoundingClientRect().right),
            ecran: window.innerWidth,
            plein: c && c.width > 2 ? Math.round(c.left) : null,
            // ET LE BOUTON TIENT DANS LA HAUTEUR DE LA BANDE : un bouton qui
            // dépasse d'un pixel sous une barre se voit comme une bavure.
            dedans: c ? (c.top >= bande.top && c.bottom <= bande.bottom) : null
        };
    });
    r.verifie('au repos, la bande s\'arrête avant le plein écran',
        place.plein !== null && place.fin > 0 && place.fin <= place.plein,
        'fin=' + place.fin + ' plein=' + place.plein);
    r.egal('qui tient dans la hauteur de la bande', place.dedans, true);
    r.verifie('et son contenu lisible tient dans l\'écran',
        place.fin > 0 && place.fin <= place.ecran - 4,
        'fin=' + place.fin + ' sur ' + place.ecran);

    // =====================================================================
    // UNE BARRE, MAIS BASSE
    // =====================================================================
    //
    //   « Je le trouve haut. »
    //   « Fais vraiment un bandeau discret. »
    //   « Non, j'aime bien aussi le fait de VOIR une barre, c'était la
    //     HAUTEUR qui me gênait, il faut qu'elle ressorte aussi. »
    //
    // TROIS DEMANDES, ET MES DEUX PREMIÈRES RÉPONSES ONT MANQUÉ LA CIBLE —
    // la seconde plus que la première. J'ai baissé la hauteur, puis j'ai
    // tout effacé : plus de trait, plus de fond, plus d'ombre. J'avais
    // confondu deux choses que rien n'oblige à aller ensemble, être BASSE
    // et être EFFACÉE.
    //
    // Et la version effacée était la pire des deux : une barre qu'on ne
    // voit plus ne dit plus où finit le tableau ni où commencent les
    // commandes, et la main doit la chercher. Ce qui gênait n'avait jamais
    // été sa présence.
    //
    // J'avais même écrit des contrôles pour garder cette erreur — « aucune
    // des deux bandes ne porte de trait ». Ils gardaient la mauvaise leçon,
    // et ce sont eux que ces lignes remplacent. L'invariant n'est pas
    // l'absence, c'est la MINCEUR : discret veut dire mince, pas invisible.
    const barres = await page.evaluate(() => {
        const mesure = (id) => {
            const el = document.getElementById(id);
            if (!el) return { hauteur: -1, trait: -1, fond: '' };
            const s = getComputedStyle(el);
            return {
                hauteur: Math.round(el.getBoundingClientRect().height),
                trait: Math.round(parseFloat(s.borderTopWidth) || parseFloat(s.borderBottomWidth) || 0),
                fond: s.backgroundColor
            };
        };
        return { bas: mesure('bande-bas'), haut: mesure('bande-haut') };
    });
    // LA HAUTEUR, C'EST ELLE QU'ON GARDE. Soixante-douze pixels gênaient ;
    // cinquante-deux portent la même cible de doigt de quarante-huit. Ce
    // contrôle tombera si quelqu'un regagne de la place en épaississant.
    r.verifie('la bande du bas reste basse',
        barres.bas.hauteur > 0 && barres.bas.hauteur <= 56, barres.bas.hauteur + 'px');
    r.verifie('celle du haut est plus mince encore, parce qu\'on ne la touche pas',
        barres.haut.hauteur > 0 && barres.haut.hauteur < barres.bas.hauteur,
        'haut=' + barres.haut.hauteur + ' bas=' + barres.bas.hauteur);
    // ET ELLES SE VOIENT. « Il faut qu'elle ressorte aussi. » Un fond franc
    // et un filet : sans eux on ne sait plus où finit le tableau.
    r.verifie('la bande du bas se voit : elle porte un filet',
        barres.bas.trait >= 1, String(barres.bas.trait));
    r.verifie('et un fond, pas de la transparence',
        !/rgba\(0, 0, 0, 0\)|transparent/.test(barres.bas.fond), barres.bas.fond);
    r.verifie('celle du haut se voit aussi', barres.haut.trait >= 1, String(barres.haut.trait));
    r.verifie('et elle porte un fond, qui garde le nom lisible quand on écrit dessous',
        !/rgba\(0, 0, 0, 0\)|transparent/.test(barres.haut.fond), barres.haut.fond);

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
