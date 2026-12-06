// LE PLEIN ÉCRAN RESTE EN HAUT À DROITE, ET LE TIROIR DES MORCEAUX Y A SON
// ICÔNE
//
//   « Le plein écran, c'est pas mieux en haut à droite ? Et on pourrait y
//     mettre l'icône pour les tiroirs des bouts de PDF, non ? »
//
// ─────────────────────────────────────────────────────────────────────────
// OUI AUX DEUX, ET POUR DES RAISONS QUI SE MESURENT
//
// LE PLEIN ÉCRAN CHANGEAIT DE PLACE. Je l'avais descendu dans la bande du
// bas, « où la main est ». Mais le coin le reprenait dès que les bandes se
// rentraient — il le fallait bien, c'est le seul meuble qui reste. Le même
// bouton était donc en bas tant qu'on voyait les bandes, en haut dès qu'on
// ne les voyait plus : il sautait d'un bord à l'autre de l'écran au moment
// précis où l'on venait de s'en servir. Ce chapitre garde UN rectangle, et
// le remesure dans quatre états.
//
// LE TIROIR DES MORCEAUX N'AVAIT AUCUN BOUTON. Dans l'ancienne disposition,
// son onglet vit sur le rail de la projection. Le rail n'existe plus ici :
// la colonne reste. Le tiroir s'ouvrait donc de lui-même au bas de l'écran,
// et rien ne permettait ni de le fermer, ni de le rappeler — en projection
// surtout, où il ne s'ouvre justement pas tout seul (« ça se met dans une
// barre qui cache un bout du PDF »). Des morceaux découpés pendant qu'on
// projette étaient rangés dans un meuble sans poignée.
//
// ─────────────────────────────────────────────────────────────────────────
// CE QUE L'ICÔNE NE FAIT PAS
//
// Elle ne paraît pas à vide : un « ✂ 0 » permanent apprend à ne plus
// regarder le coin. Elle porte le NOMBRE, parce que c'est ce qu'on vient y
// lire quand le tiroir est fermé. Et ce qu'on a décidé — ouvert, fermé —
// tient jusqu'à ce que le tiroir soit vide : entrer en projection ne rouvre
// ni ne referme derrière le dos de personne.
//
// ─────────────────────────────────────────────────────────────────────────
// ET RIEN NE CHANGE DRAPEAU BAISSÉ : l'icône est dans la page, cachée, et
// le tiroir s'y commande comme avant.
// ─────────────────────────────────────────────────────────────────────────
const { creerRapport, ouvrirApp, APP_URL, tableauVierge, polyDense } = require('./harness.cjs');

const VU = () => {
    // UN CONTRÔLE DOIT TOMBER, PAS PLANTER : tout ce qui peut manquer rend
    // une valeur qui se lit dans le rapport.
    const boite = (e) => {
        if (!e) return null;
        const r = e.getBoundingClientRect();
        if (r.width < 3 || getComputedStyle(e).display === 'none') return null;
        return { g: Math.round(r.left), d: Math.round(r.right), h: Math.round(r.top), b: Math.round(r.bottom) };
    };
    const sousLeDoigt = (e) => {
        const r = boite(e);
        if (!r) return false;
        const dessous = document.elementFromPoint((r.g + r.d) / 2, (r.h + r.b) / 2);
        return !!(dessous && dessous.closest('#' + e.id));
    };
    const plein = document.getElementById('btn-ecran-plein');
    const morceaux = document.getElementById('btn-ecran-morceaux');
    const tiroir = document.getElementById('bande-morceaux');
    const haut = document.getElementById('bande-haut');
    const bas = document.getElementById('bande-bas');
    const coin = document.getElementById('barre-ecran');
    return {
        coin: coin ? [...coin.querySelectorAll('button')]
            .filter(b => boite(b)).map(b => b.id) : [],
        basDuCoin: coin ? Math.round(coin.getBoundingClientRect().bottom) : -1,
        plein: boite(plein),
        pleinSousLeDoigt: sousLeDoigt(plein),
        morceaux: boite(morceaux),
        morceauxSousLeDoigt: sousLeDoigt(morceaux),
        rond: (document.getElementById('ecran-morceaux-rond') || {}).textContent || '',
        presse: morceaux ? morceaux.getAttribute('aria-pressed') : '(absent)',
        bulle: morceaux ? (morceaux.getAttribute('data-tooltip') || '') : '',
        tiroir: tiroir && !tiroir.hidden ? boite(tiroir) : null,
        barreDoc: boite(document.getElementById('bar-document')),
        tiroirAuBord: !!(tiroir && tiroir.classList.contains('contre-le-rail')),
        finDeLaBande: haut && haut.querySelector('.bh-droite')
            ? Math.round(haut.querySelector('.bh-droite').getBoundingClientRect().right) : -1,
        hautDeLaBande: haut ? Math.round(haut.getBoundingClientRect().bottom) : -1,
        hautDuBas: bas && getComputedStyle(bas).display !== 'none'
            ? Math.round(bas.getBoundingClientRect().top) : -1,
        copiesDuBas: [...document.querySelectorAll('#bande-bas .bb-copie')]
            .map(b => b.dataset.source),
        attendent: (typeof morceauxEnAttente !== 'undefined') ? morceauxEnAttente.length : -1,
        projection: (typeof etatDuPleinEcran === 'function') ? etatDuPleinEcran() : -1,
        rentrees: document.body.classList.contains('bandes-rentrees'),
        demandes: window.__plein || 0,
        largeur: window.innerWidth, hauteur: window.innerHeight
    };
};

// Le milieu d'une boîte — ou un point dans le vide si elle manque : viser à
// côté fait TOMBER le contrôle suivant, viser « null.g » ferait planter.
const milieu = (b) => b ? { x: (b.g + b.d) / 2, y: (b.h + b.b) / 2 } : { x: 400, y: 400 };

async function poserLePoly(page) {
    await page.evaluate(async ({ octets }) => {
        panX = 0; panY = 0; zoom = 1;
        images.length = 0;
        morceauxEnAttente = [];
        majLeTiroirDesMorceaux();
        await poserPdfFeuilletable(
            new File([new Uint8Array(octets)], 'poly.pdf', { type: 'application/pdf' }));
        await new Promise(k => setTimeout(k, 1200));
    }, { octets: Array.from(polyDense()) });
}

// On découpe comme la main : le document choisi, l'outil pris, un rectangle
// tracé en proportion de la page, l'outil reposé.
async function decouper(page, zones) {
    await page.evaluate(async (zones) => {
        const doc = images[0];
        if (!doc) return;
        selectedItems = [{ type: 'image', id: doc.id }];
        majBarreDocument();
        basculerLaDecoupe(true);
        zones.forEach(p => {
            const q = { x: doc.x + doc.w * p.x, y: doc.y + doc.h * p.y, l: doc.w * p.l, h: doc.h * p.h };
            decoupeGeste = { obj: doc, debut: { x: q.x, y: q.y }, rect: q };
            finirGesteDeDecoupe();
        });
        basculerLaDecoupe(false);
        await new Promise(k => setTimeout(k, 700));
    }, zones);
}

const DEUX = [{ x: 0.08, y: 0.10, l: 0.80, h: 0.22 }, { x: 0.08, y: 0.45, l: 0.80, h: 0.20 }];
const UN_DE_PLUS = [{ x: 0.08, y: 0.70, l: 0.80, h: 0.15 }];

module.exports = async function (browser) {
    const r = creerRapport('Le coin ne bouge plus');

    // =====================================================================
    // DRAPEAU BAISSÉ : RIEN N'A BOUGÉ
    // =====================================================================
    //
    // Un contexte par disposition : recharger une page qui portait un
    // tableau fait paraître « Sauvegarde trouvée » au milieu de l'écran,
    // sous le pointeur des contrôles qui suivent.
    {
        const { context, page, erreurs } = await ouvrirApp(browser,
            { viewport: { width: 1280, height: 800 } });
        await page.waitForFunction(() => typeof poserPdfFeuilletable === 'function', { timeout: 20000 });
        await tableauVierge(page);
        await poserLePoly(page);
        await decouper(page, DEUX);
        const avant = await page.evaluate(VU);
        r.egal('drapeau baissé : deux morceaux attendent', avant.attendent, 2);
        r.egal('l\'icône du coin ne paraît pas', avant.morceaux, null);
        r.verifie('et le tiroir s\'ouvre de lui-même, comme avant',
            !!avant.tiroir, JSON.stringify(avant.tiroir));
        const refus = await page.evaluate(() =>
            (typeof basculerLeTiroirDesMorceaux === 'function') ? basculerLeTiroirDesMorceaux() : '(absente)');
        const apres = await page.evaluate(VU);
        r.egal('la commande du coin y est sans effet', refus, false);
        r.verifie('et ne ferme rien', !!apres.tiroir, JSON.stringify(apres.tiroir));
        r.verifie('aucune erreur JS, drapeau baissé', erreurs.length === 0, erreurs.join(' | '));
        await context.close();
    }

    // =====================================================================
    // DRAPEAU LEVÉ
    // =====================================================================
    const { context, page, erreurs } = await ouvrirApp(browser,
        { viewport: { width: 1280, height: 800 } });
    await page.goto(APP_URL + '?disposition=nouvelle');
    await page.waitForFunction(() => typeof poserPdfFeuilletable === 'function', { timeout: 20000 });
    await page.waitForFunction(
        () => document.querySelectorAll('#plugins-grid .btn').length > 20, { timeout: 20000 });
    await page.waitForTimeout(1500);
    await tableauVierge(page);

    // LE MOUCHARD : on veut savoir que l'appui DEMANDE le plein écran, pas
    // faire passer le navigateur en grand au milieu d'une suite de tests.
    await page.evaluate(() => {
        window.__plein = 0;
        document.documentElement.requestFullscreen = function () {
            window.__plein++;
            return Promise.resolve();
        };
    });

    // ---------------------------------------------------------------------
    // 1. AU REPOS : IL EST LÀ, SEUL, DANS LA BANDE DU HAUT
    // ---------------------------------------------------------------------
    const repos = await page.evaluate(VU);
    const LA_PLACE = repos.plein;
    r.egal('au repos, le coin ne porte que le plein écran', repos.coin, ['btn-ecran-plein']);
    r.verifie('il est contre le bord droit',
        !!LA_PLACE && LA_PLACE.d <= repos.largeur && LA_PLACE.d >= repos.largeur - 12,
        JSON.stringify(LA_PLACE) + ' sur ' + repos.largeur);
    r.verifie('et tient dans la hauteur de la bande du haut',
        !!LA_PLACE && LA_PLACE.h >= 0 && LA_PLACE.b <= repos.hautDeLaBande,
        JSON.stringify(LA_PLACE) + ' bande jusqu\'à ' + repos.hautDeLaBande);
    r.egal('rien ne le couvre', repos.pleinSousLeDoigt, true);
    r.verifie('l\'heure s\'arrête avant lui',
        !!LA_PLACE && repos.finDeLaBande > 0 && repos.finDeLaBande <= LA_PLACE.g,
        'fin=' + repos.finDeLaBande + ' bouton=' + JSON.stringify(LA_PLACE));
    // DEUX BOUTONS POUR LE MÊME GESTE, C'EST UN DE TROP — et c'est surtout
    // ce qui laissait croire qu'il fallait le chercher en bas.
    r.egal('la bande du bas n\'en garde pas de copie',
        repos.copiesDuBas.includes('btn-ecran-plein'), false);
    r.egal('sans morceau, l\'icône des morceaux ne paraît pas', repos.morceaux, null);

    await page.mouse.click(milieu(LA_PLACE).x, milieu(LA_PLACE).y);
    await page.waitForTimeout(1700);   // le verrou du plein écran se lève à 1,5 s
    r.egal('un appui demande le plein écran', (await page.evaluate(VU)).demandes, 1);

    // ---------------------------------------------------------------------
    // 2. BANDES RENTRÉES : AU MÊME PIXEL
    // ---------------------------------------------------------------------
    //
    // C'est l'état où il « remontait ». Il n'a plus à remonter : il y est.
    await page.evaluate(() => rentrerLesBandes(true));
    await page.waitForTimeout(500);
    const rentrees = await page.evaluate(VU);
    r.egal('les bandes sont rentrées', rentrees.rentrees, true);
    r.egal('et le plein écran n\'a pas bougé d\'un pixel', rentrees.plein, LA_PLACE);
    await page.mouse.click(milieu(LA_PLACE).x, milieu(LA_PLACE).y);
    await page.waitForTimeout(1700);
    r.egal('le même appui, au même endroit, le demande encore',
        (await page.evaluate(VU)).demandes, 2);
    await page.evaluate(() => rentrerLesBandes(false));
    await page.waitForTimeout(500);

    // ---------------------------------------------------------------------
    // 3. DEUX MORCEAUX : L'ICÔNE PARAÎT, À GAUCHE, SANS RIEN POUSSER
    // ---------------------------------------------------------------------
    await poserLePoly(page);
    await decouper(page, DEUX);
    const deux = await page.evaluate(VU);
    r.egal('deux morceaux attendent', deux.attendent, 2);
    r.verifie('l\'icône paraît dans le coin', !!deux.morceaux, JSON.stringify(deux.coin));
    r.egal('elle dit combien', deux.rond, '2');
    r.egal('rien ne la couvre', deux.morceauxSousLeDoigt, true);
    r.verifie('elle se range à gauche du plein écran',
        !!deux.morceaux && !!deux.plein && deux.morceaux.d <= deux.plein.g,
        JSON.stringify(deux.morceaux) + ' / ' + JSON.stringify(deux.plein));
    // C'EST TOUT LE PROPOS : une icône qui arrive ne déplace pas sa voisine.
    r.egal('qui, lui, n\'a pas bougé', deux.plein, LA_PLACE);
    r.verifie('elle tient dans la hauteur de la bande',
        !!deux.morceaux && deux.morceaux.h >= 0 && deux.morceaux.b <= deux.hautDeLaBande,
        JSON.stringify(deux.morceaux));
    // LA BANDE MESURE LE COIN : il vient de s'élargir, l'heure doit reculer.
    // Sans cela elle passait SOUS l'icône — la seule ligne que toute la
    // salle lit.
    r.verifie('et l\'heure a reculé pour lui faire place',
        !!deux.morceaux && deux.finDeLaBande <= deux.morceaux.g
            && deux.finDeLaBande < repos.finDeLaBande,
        'fin=' + deux.finDeLaBande + ' (au repos ' + repos.finDeLaBande + ') icône='
            + JSON.stringify(deux.morceaux));

    // AU TABLEAU, LE TIROIR S'OUVRE ENCORE DE LUI-MÊME : on vient de
    // découper, c'est pour poser. L'icône le dit enfoncée.
    r.verifie('au tableau, le tiroir s\'ouvre de lui-même', !!deux.tiroir,
        JSON.stringify(deux.tiroir));
    r.egal('et l\'icône se montre enfoncée', deux.presse, 'true');
    r.verifie('il se pose au-dessus de la bande du bas, pas dessus',
        !!deux.tiroir && deux.hautDuBas > 0 && deux.tiroir.b <= deux.hautDuBas,
        'tiroir jusqu\'à ' + (deux.tiroir && deux.tiroir.b) + ', bande à ' + deux.hautDuBas);
    r.verifie('sa bulle propose de le fermer', /fermer/.test(deux.bulle), deux.bulle);

    // ET IL SUIT LA BANDE QUAND ELLE S'EN VA. Posé « au-dessus de la bande »,
    // il resterait suspendu à cinquante pixels du bas une fois les bandes
    // rentrées — sur la page, pour rien. Il descend avec elle et remonte
    // avec elle.
    await page.evaluate(() => rentrerLesBandes(true));
    await page.waitForTimeout(600);
    const descendu = await page.evaluate(VU);
    await page.evaluate(() => rentrerLesBandes(false));
    await page.waitForTimeout(600);
    const remonte = await page.evaluate(VU);
    r.verifie('bandes rentrées, le tiroir descend prendre leur place',
        !!descendu.tiroir && !!deux.tiroir && descendu.tiroir.b > deux.tiroir.b + 20,
        'de ' + (deux.tiroir && deux.tiroir.b) + ' à ' + (descendu.tiroir && descendu.tiroir.b));
    // La barre du document, amarrée dans la bande, en ressort et remonte à
    // sa place d'hors-projection, en haut : le tiroir ne doit pas la suivre
    // des yeux à son ancienne place.
    r.verifie('et la barre du document, sortie de la bande, est remontée en haut',
        !!descendu.barreDoc && descendu.barreDoc.h < 100, JSON.stringify(descendu.barreDoc));
    r.egal('bandes revenues, il remonte où il était', remonte.tiroir, deux.tiroir);

    // ---------------------------------------------------------------------
    // 4. L'ICÔNE FERME ET ROUVRE — C'ÉTAIT LE BOUTON QUI MANQUAIT
    // ---------------------------------------------------------------------
    await page.mouse.click(milieu(deux.morceaux).x, milieu(deux.morceaux).y);
    await page.waitForTimeout(400);
    const ferme = await page.evaluate(VU);
    r.egal('un appui sur l\'icône ferme le tiroir', ferme.tiroir, null);
    r.egal('l\'icône se relâche', ferme.presse, 'false');
    r.egal('mais reste là, avec son nombre', [!!ferme.morceaux, ferme.rond], [true, '2']);
    r.verifie('et sa bulle propose de l\'ouvrir', /ouvrir/.test(ferme.bulle), ferme.bulle);

    // CE QU'ON A DÉCIDÉ TIENT. Un troisième morceau ne rouvre pas le tiroir
    // qu'on vient de fermer : c'est le nombre qui l'annonce.
    await decouper(page, UN_DE_PLUS);
    const trois = await page.evaluate(VU);
    r.egal('un morceau de plus : le nombre suit', [trois.attendent, trois.rond], [3, '3']);
    r.egal('et le tiroir qu\'on a fermé reste fermé', trois.tiroir, null);

    await page.mouse.click(milieu(trois.morceaux).x, milieu(trois.morceaux).y);
    await page.waitForTimeout(400);
    const rouvert = await page.evaluate(VU);
    r.verifie('un second appui le rouvre', !!rouvert.tiroir, JSON.stringify(rouvert.tiroir));

    // LE TIROIR VIDE REND LA MAIN. La décision valait pour ces morceaux-là.
    await page.mouse.click(milieu(rouvert.morceaux).x, milieu(rouvert.morceaux).y);
    await page.waitForTimeout(300);
    await page.evaluate(() => { morceauxEnAttente = []; majLeTiroirDesMorceaux(); });
    await page.waitForTimeout(300);
    const vide = await page.evaluate(VU);
    r.egal('le tiroir vidé, l\'icône s\'en va', vide.morceaux, null);
    r.egal('et le plein écran n\'a toujours pas bougé', vide.plein, LA_PLACE);
    r.verifie('l\'heure reprend sa place', vide.finDeLaBande === repos.finDeLaBande,
        vide.finDeLaBande + ' pour ' + repos.finDeLaBande);
    await decouper(page, DEUX);
    const revenus = await page.evaluate(VU);
    r.verifie('et les morceaux suivants rouvrent le tiroir d\'eux-mêmes',
        !!revenus.tiroir && revenus.presse === 'true',
        JSON.stringify(revenus.tiroir) + ' enfoncée=' + revenus.presse);

    // ---------------------------------------------------------------------
    // 5. EN PROJECTION : FERMÉ DE LUI-MÊME, ET IL DESCEND DU COIN
    // ---------------------------------------------------------------------
    //
    // « Quand je découpe un PDF, ça se met dans une barre qui cache un bout
    //   du PDF. »
    //
    // Il ne s'ouvre donc pas tout seul sur la page projetée. Mais il fallait
    // alors POUVOIR l'ouvrir : c'est l'état où le bouton manquait le plus.
    await page.evaluate(() => {
        selectedItems = [{ type: 'image', id: images[0].id }];
        majBarreDocument();
        basculerLePleinEcranDuDocument();
    });
    await page.waitForTimeout(900);
    const proj = await page.evaluate(VU);
    r.verifie('on projette', proj.projection > 0, String(proj.projection));
    r.egal('le plein écran est au même pixel qu\'au repos', proj.plein, LA_PLACE);
    r.egal('le tiroir ne s\'ouvre pas de lui-même sur la page', proj.tiroir, null);
    r.egal('l\'icône est là, relâchée, avec son nombre',
        [!!proj.morceaux, proj.presse, proj.rond], [true, 'false', '2']);

    await page.mouse.click(milieu(proj.morceaux).x, milieu(proj.morceaux).y);
    await page.waitForTimeout(500);
    const projOuvert = await page.evaluate(VU);
    r.verifie('un appui l\'ouvre', !!projOuvert.tiroir, JSON.stringify(projOuvert.tiroir));
    // PAR LE BORD, JAMAIS PAR LE BAS : le bas de la page, ce sont les
    // exercices qu'on n'a pas encore faits.
    r.verifie('il descend du coin, sous lui',
        !!projOuvert.tiroir && projOuvert.tiroir.h >= projOuvert.basDuCoin,
        'tiroir à ' + (projOuvert.tiroir && projOuvert.tiroir.h) + ', coin jusqu\'à ' + projOuvert.basDuCoin);
    r.verifie('contre le bord droit, dans l\'écran',
        !!projOuvert.tiroir && projOuvert.tiroir.d <= projOuvert.largeur
            && projOuvert.tiroir.d >= projOuvert.largeur - 20
            && projOuvert.tiroir.g > projOuvert.largeur / 2,
        JSON.stringify(projOuvert.tiroir) + ' sur ' + projOuvert.largeur);
    r.verifie('et sans tomber au bas de la page',
        !!projOuvert.tiroir && projOuvert.tiroir.b < projOuvert.hauteur * 0.6,
        JSON.stringify(projOuvert.tiroir) + ' sur ' + projOuvert.hauteur);
    r.egal('il ne couvre ni son icône ni le plein écran',
        [projOuvert.morceauxSousLeDoigt, projOuvert.pleinSousLeDoigt], [true, true]);

    // ON COMPTE UNE DEMANDE DE PLUS, ET NON « TROIS ».
    //
    // Mon premier contrôle attendait trois demandes en tout, et il passait
    // quatre fois sur cinq — pour une mauvaise raison. Entrer en projection
    // demande DÉJÀ le plein écran, et pose un verrou d'une seconde et demie
    // contre le double appui. Mon appui tombait d'ordinaire sous ce verrou :
    // il ne comptait pas, et le total faisait trois par hasard. Une machine
    // un peu plus lente, l'appui passait, et l'on en lisait quatre.
    //
    // On laisse donc le verrou se lever, on relève le compte, et l'on
    // vérifie que CET appui-là en ajoute une.
    await page.waitForTimeout(1700);
    const avantLAppui = (await page.evaluate(VU)).demandes;
    await page.mouse.click(milieu(LA_PLACE).x, milieu(LA_PLACE).y);
    await page.waitForTimeout(1700);
    r.egal('en projection aussi, le même appui demande le plein écran',
        (await page.evaluate(VU)).demandes - avantLAppui, 1);

    // ---------------------------------------------------------------------
    // 6. À LA SORTIE : IL RESTE OUVERT, ET REVIENT AU-DESSUS DE LA BANDE
    // ---------------------------------------------------------------------
    //
    // On l'a ouvert, il reste ouvert. Mais il quitte le coin : au tableau,
    // sa place est en bas, AU-DESSUS de la bande. Mesuré avant correction :
    // on le posait d'après la bande telle qu'on la voyait — or elle
    // remontait encore —, et il atterrissait dessus.
    await page.evaluate(() => basculerLePleinEcranDuDocument());
    await page.waitForTimeout(900);
    const sortie = await page.evaluate(VU);
    r.egal('on ne projette plus', sortie.projection, 0);
    r.verifie('le tiroir qu\'on avait ouvert l\'est resté', !!sortie.tiroir,
        JSON.stringify(sortie.tiroir));
    r.egal('il a quitté le bord', sortie.tiroirAuBord, false);
    r.verifie('et repose au-dessus de la bande du bas',
        !!sortie.tiroir && sortie.hautDuBas > 0 && sortie.tiroir.b <= sortie.hautDuBas
            && sortie.tiroir.h > sortie.hauteur / 2,
        JSON.stringify(sortie.tiroir) + ', bande à ' + sortie.hautDuBas);
    r.egal('le plein écran, lui, n\'a bougé à aucun moment', sortie.plein, LA_PLACE);

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
