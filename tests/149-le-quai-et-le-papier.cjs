// LE QUAI : LES FAVORIS SE LANCENT, SE POSENT, SE DÉPLACENT ET SE RETIRENT
// DANS LA BANDE — ET LE PAPIER SE TROUVE
//
//   « Je voulais aussi parler des favoris qui sont dans la barre du bas : il
//     faut pouvoir les mettre, les enlever, les déplacer LÀ. Pour l'instant
//     j'ai l'impression qu'ils sont inactifs. »
//
//   « Et les favoris dans la barre du bas ne se lancent pas et on ne peut
//     toujours rien en faire. »
//
//   « Aussi, je ne trouve pas l'endroit pour changer le fond (cahier et
//     autre). »
//
// ─────────────────────────────────────────────────────────────────────────
// « ILS NE SE LANCENT PAS » — ET J'AVAIS RÉPONDU QUE SI
//
// La première fois, j'ai mesuré en appelant « click() » sur l'épingle : les
// trois témoins ouvraient leur outil, et j'ai écrit dans le code que
// « l'impression était juste quand même, et sa cause ailleurs ». C'était
// faux, et c'est ma mesure qui l'était : un « click() » appelé par programme
// n'est pas un doigt. Un doigt APPUIE puis RELÂCHE, et c'est entre les deux
// que tout se jouait.
//
// Au relâcher, la bande était rebâtie — quatre-vingt-sept fois. Chaque
// bouton de la grille des outils écoutait la fenêtre et faisait, à chaque
// lever de doigt, « classList.remove » sur lui-même ; retirer une classe
// absente réécrit quand même l'attribut ; la bande, qui regarde la grille
// pour suivre les étoiles, se reconstruisait à chaque fois. Le navigateur ne
// retrouvait plus sous le doigt le bouton qu'on avait pressé, et donnait le
// clic à la zone vide autour. L'épingle était un décor.
//
// Et chaque reconstruction branchait de nouveaux écouteurs sur la fenêtre,
// jamais retirés : un trait de stylo en ajoutait plusieurs centaines.
//
// CE CHAPITRE CLIQUE DONC AVEC UNE VRAIE SOURIS, et il garde trois choses
// distinctes : l'outil reçoit le clic ; l'épingle est encore LE MÊME bouton
// après ; la fenêtre ne s'alourdit pas.
//
// ─────────────────────────────────────────────────────────────────────────
// ON N'INVENTE PAS UN GESTE, ON REPREND CELUI DES BARRES
//
// Glisser un outil dans une barre composée l'y pose, le long le déplace,
// dehors le retire. Le quai est une zone de dépôt de cette même mécanique.
// Aucun appui maintenu : c'est une DISTANCE — huit pixels — qui sépare le
// clic du glissement.
//
// ─────────────────────────────────────────────────────────────────────────
// LE PAPIER N'ÉTAIT QUE DERRIÈRE « 1/1 »
//
// Je l'avais rangé dans le menu du rang de la page, parce que c'est une
// propriété de la page. Le raisonnement était juste et la porte introuvable.
// Il a maintenant trois autres entrées — « Réglages », le catalogue (où on
// le cherche par « fond » ou « cahier » autant que par « papier »), et une
// épingle si l'on en change souvent. Et son panneau s'ouvre près du doigt :
// il s'ouvrait dans le coin haut gauche, à un écran de là.
// ─────────────────────────────────────────────────────────────────────────
const { creerRapport, ouvrirApp, APP_URL, tableauVierge } = require('./harness.cjs');

const VU = () => {
    const fantome = document.getElementById('drag-ghost');
    const cat = document.getElementById('catalogue');
    const messages = document.getElementById('toast-container');
    return {
        favoris: (typeof getFavoriteToolIds === 'function') ? getFavoriteToolIds() : null,
        epingles: [...document.querySelectorAll('#bande-bas .bb-outil')]
            .filter(b => b.offsetWidth > 0).map(b => b.dataset.pluginKey || b.getAttribute('data-tooltip')),
        vide: !!document.querySelector('#bande-bas .bb-vide:not(.bb-reste)'),
        reste: (document.querySelector('#bande-bas .bb-reste') || {}).textContent || null,
        fantome: !!fantome && getComputedStyle(fantome).display !== 'none',
        marque: !!document.querySelector('#bande-bas .placeholder'),
        catalogue: !!cat && getComputedStyle(cat).display !== 'none',
        messages: messages ? messages.textContent : '',
        ecoutes: window.__ecoutes ? Object.assign({}, window.__ecoutes) : null
    };
};

const milieux = (page, selecteur) => page.evaluate((s) =>
    [...document.querySelectorAll(s)].filter(e => e.offsetWidth > 0).map(e => {
        const r = e.getBoundingClientRect();
        return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2),
                 id: e.dataset.outilId || e.dataset.pluginKey || e.getAttribute('data-tooltip') || '' };
    }), selecteur);

// Un point de repli : viser dans le vide fait TOMBER le contrôle suivant.
const ou = (liste, i) => liste[i] || { x: 3, y: 300, id: '(absent)' };

async function glisser(page, de, vers, avantDeLacher) {
    await page.mouse.move(de.x, de.y);
    await page.mouse.down();
    await page.mouse.move(de.x + 14, de.y - 14, { steps: 3 });
    await page.mouse.move(vers.x, vers.y, { steps: 10 });
    const enVol = avantDeLacher ? await page.evaluate(VU) : null;
    await page.mouse.up();
    await page.waitForTimeout(350);
    return enVol;
}

const panneau = (page) => page.evaluate(() => {
    const p = document.getElementById('panneau-appui');
    if (!p) return { ouvert: false, g: -1, d: -1, haut: -1, bas: -1, titre: '' };
    const r = p.getBoundingClientRect();
    return { ouvert: true, g: Math.round(r.left), d: Math.round(r.right),
             haut: Math.round(r.top), bas: Math.round(r.bottom),
             titre: (p.querySelector('.rp-titre') || {}).innerText || '',
             fond: backgrounds[currentBgIndex] };
});

module.exports = async function (browser) {
    const r = creerRapport('Le quai et le papier');
    const { context, page, erreurs } = await ouvrirApp(browser,
        { viewport: { width: 1600, height: 900 } });

    // ON COMPTE LES ÉCOUTEURS DE LA FENÊTRE, dès avant le chargement. C'est
    // la seule façon de voir une fuite : le navigateur n'en donne pas la
    // liste, il faut avoir tenu le compte depuis le début.
    await context.addInitScript(() => {
        window.__ecoutes = { pointermove: 0, pointerup: 0 };
        const vrai = window.addEventListener;
        window.addEventListener = function (type) {
            if (type in window.__ecoutes) window.__ecoutes[type]++;
            return vrai.apply(this, arguments);
        };
    });
    await page.goto(APP_URL + '?disposition=nouvelle');
    await page.waitForFunction(() => typeof poserPdfFeuilletable === 'function', { timeout: 20000 });
    await page.waitForFunction(
        () => document.querySelectorAll('#plugins-grid .btn').length > 20, { timeout: 20000 });
    await page.waitForTimeout(1500);
    await tableauVierge(page);

    // =====================================================================
    // « LES FAVORIS DANS LA BARRE DU BAS NE SE LANCENT PAS »
    // =====================================================================
    await page.evaluate(() => {
        saveFavoriteToolIds(['Matériel Base 10', 'Fraction Visuelle']);
        rafraichirLeBandeauDuBas();
    });
    await page.waitForTimeout(300);
    r.egal('deux favoris, deux épingles dans la bande',
        (await page.evaluate(VU)).epingles, ['Matériel Base 10', 'Fraction Visuelle']);

    // On marque les deux épingles, et l'on écoute l'original.
    await page.evaluate(() => {
        document.querySelectorAll('#bande-bas .bb-outil').forEach((b, i) => { b.__temoin = 'e' + i; });
        window.__clics = 0;
        const src = getPluginSourceButton('Matériel Base 10');
        if (src) src.addEventListener('click', () => { window.__clics++; });
    });
    let pins = await milieux(page, '#bande-bas .bb-outil');
    // UNE VRAIE SOURIS : appui, relâcher. C'est tout l'objet du contrôle.
    await page.mouse.move(800, 400);
    await page.mouse.move(ou(pins, 0).x, ou(pins, 0).y, { steps: 4 });
    await page.mouse.down();
    await page.waitForTimeout(60);
    await page.mouse.up();
    await page.waitForTimeout(400);
    const apresClic = await page.evaluate(() => ({
        clics: window.__clics,
        temoins: [...document.querySelectorAll('#bande-bas .bb-outil')].map(b => b.__temoin || null)
    }));
    r.egal('UN CLIC SUR L\'ÉPINGLE LANCE SON OUTIL, une fois', apresClic.clics, 1);
    r.egal('et la bande n\'a pas été rebâtie sous le doigt : ce sont les mêmes boutons',
        apresClic.temoins, ['e0', 'e1']);
    await page.keyboard.press('Escape');
    await page.evaluate(() => { if (typeof fermerLesPanneaux === 'function') fermerLesPanneaux(); });

    // UN TRAIT DE STYLO NE REFAIT PAS LA BANDE. C'était la moitié invisible
    // du défaut : chaque lever de doigt, n'importe où, la rebâtissait.
    const ecoutesAvant = (await page.evaluate(VU)).ecoutes || { pointermove: -1, pointerup: -1 };
    await page.evaluate(() => setMode('freehand'));
    for (let i = 0; i < 3; i++) {
        await page.mouse.move(700 + 40 * i, 300);
        await page.mouse.down();
        await page.mouse.move(760 + 40 * i, 360, { steps: 4 });
        await page.mouse.up();
        await page.waitForTimeout(120);
    }
    await page.evaluate(() => setMode('pointer'));
    const apresTraits = await page.evaluate(() => ({
        traits: freehands.length,
        temoins: [...document.querySelectorAll('#bande-bas .bb-outil')].map(b => b.__temoin || null)
    }));
    r.egal('trois traits sont tracés', apresTraits.traits, 3);
    r.egal('et la bande n\'a pas bougé : toujours les mêmes boutons', apresTraits.temoins, ['e0', 'e1']);
    r.egal('TROIS TRAITS N\'AJOUTENT AUCUN ÉCOUTEUR À LA FENÊTRE',
        (await page.evaluate(VU)).ecoutes, ecoutesAvant);

    // ET LA GRILLE PEUT FRÉMIR SANS QUE LA BANDE SE REFASSE. Elle la
    // regarde pour suivre les étoiles ; mais une classe y change pour bien
    // d'autres raisons — un outil qui s'allume, un survol. Seule la liste
    // des favoris doit la faire rebâtir.
    await page.evaluate(() => {
        const b = document.querySelector('#plugins-grid .btn');
        if (b) { b.classList.add('temoin-de-passage'); b.classList.remove('temoin-de-passage'); }
    });
    await page.waitForTimeout(200);
    r.egal('une classe qui change dans la grille ne rebâtit pas la bande',
        await page.evaluate(() => [...document.querySelectorAll('#bande-bas .bb-outil')]
            .map(b => b.__temoin || null)), ['e0', 'e1']);

    // ET REBÂTIR LA BANDE N'EN AJOUTE PAS NON PLUS. On change vraiment la
    // liste dix fois : dix reconstructions réelles.
    await page.evaluate(() => {
        for (let i = 0; i < 10; i++) {
            saveFavoriteToolIds(i % 2 ? ['Matériel Base 10', 'Fraction Visuelle']
                                      : ['Fraction Visuelle', 'Matériel Base 10', 'Tableau de Conversion']);
            rafraichirLeBandeauDuBas();
        }
    });
    await page.waitForTimeout(200);
    r.egal('dix reconstructions de la bande n\'ajoutent aucun écouteur',
        (await page.evaluate(VU)).ecoutes, ecoutesAvant);

    // MAIS ELLE SUIT TOUJOURS LES ÉTOILES. Ne plus rebâtir à tort ne doit
    // pas vouloir dire ne plus rebâtir : on épingle par l'étoile de
    // l'application, sans rien demander à la bande.
    await page.evaluate(() => togglePluginFavorite(null, 'Tableau de Conversion'));
    await page.waitForTimeout(300);
    r.egal('une étoile posée ailleurs paraît dans la bande sans qu\'on le lui demande',
        (await page.evaluate(VU)).epingles,
        ['Matériel Base 10', 'Fraction Visuelle', 'Tableau de Conversion']);

    // =====================================================================
    // LE QUAI : ON ÉPINGLE EN GLISSANT
    // =====================================================================
    await page.evaluate(() => { saveFavoriteToolIds([]); rafraichirLeBandeauDuBas(); });
    await page.waitForTimeout(300);
    const vide = await page.evaluate(VU);
    r.egal('sans favori, la bande dit où l\'on épingle', [vide.epingles, vide.vide], [[], true]);

    await page.evaluate(() => {
        const b = [...document.querySelectorAll('#bande-bas button')]
            .find(x => x.getAttribute('aria-label') === 'Tous les outils');
        if (b) b.click();
    });
    await page.waitForTimeout(500);
    const cartes = await milieux(page, '#catalogue .cat-carte');
    r.verifie('le catalogue montre ses cartes', cartes.length > 20, String(cartes.length));
    const quai = (await page.evaluate(() => {
        const z = document.querySelector('#bande-bas .bb-epingles');
        if (!z) return null;
        const b = z.getBoundingClientRect();
        return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) };
    })) || { x: 3, y: 300 };

    const enVol = await glisser(page, ou(cartes, 0), quai, true);
    r.egal('en vol, la carte a son fantôme', enVol.fantome, true);
    r.egal('et le quai montre où elle tombera', enVol.marque, true);
    const une = await page.evaluate(VU);
    r.egal('LÂCHÉE SUR LA BANDE, ELLE Y EST ÉPINGLÉE', une.favoris, [ou(cartes, 0).id]);
    r.egal('et elle s\'y voit', une.epingles.length, 1);
    r.egal('le fantôme et la marque sont partis', [une.fantome, une.marque], [false, false]);
    // GLISSER N'EST PAS CLIQUER. La carte qu'on vient de tenir ne doit pas
    // ouvrir son outil en plus : le catalogue se fermerait sous la main
    // alors qu'on est en train de composer sa bande.
    r.egal('glisser une carte ne l\'a pas ouverte : le catalogue est resté', une.catalogue, true);
    r.verifie('et la bande dit ce qui vient de se passer', /pingl/i.test(une.messages), une.messages);

    await glisser(page, ou(cartes, 1), quai);
    await glisser(page, ou(cartes, 2), quai);
    const trois = await page.evaluate(VU);
    r.egal('trois cartes glissées, trois épingles', trois.epingles.length, 3);
    r.egal('la même carte deux fois ne fait pas deux épingles', await page.evaluate((id) => {
        window.poserAuQuai(id, 0);
        return getFavoriteToolIds().filter(x => x === id).length;
    }, ou(cartes, 1).id), 1);
    // ON LA TIENT, PUIS ON RENONCE : on la repose sur elle-même.
    //
    // LE CONTRÔLE QU'UN SABOTAGE A RÉCLAMÉ. Lâchée sur la bande, une carte
    // ne reçoit aucun clic — l'appui et le relâcher ne sont pas sur le même
    // bouton —, si bien que retirer la garde ne faisait rien tomber. C'est
    // ICI qu'elle sert : relâchée où on l'a prise, la carte reçoit un clic,
    // et sans la garde ce clic fermerait le catalogue et ouvrirait l'outil
    // qu'on venait justement de renoncer à déplacer.
    const renonce = ou(cartes, 3);
    const avantDeRenoncer = (await page.evaluate(VU)).favoris;
    await page.mouse.move(renonce.x, renonce.y);
    await page.mouse.down();
    await page.mouse.move(renonce.x + 70, renonce.y + 50, { steps: 5 });
    const tenue = await page.evaluate(VU);
    await page.mouse.move(renonce.x, renonce.y, { steps: 5 });
    await page.mouse.up();
    await page.waitForTimeout(350);
    const renoncement = await page.evaluate(VU);
    r.egal('on tenait bien la carte', tenue.fantome, true);
    r.egal('REPOSÉE SUR ELLE-MÊME, ELLE N\'OUVRE RIEN : le catalogue est toujours là',
        renoncement.catalogue, true);
    r.egal('et rien n\'a été épinglé', renoncement.favoris, avantDeRenoncer);

    await page.evaluate(() => window.fermerLeCatalogue && window.fermerLeCatalogue());
    await page.waitForTimeout(300);

    // =====================================================================
    // ON DÉPLACE LE LONG DE LA BANDE
    // =====================================================================
    const ordre = (await page.evaluate(VU)).favoris || [];
    pins = await milieux(page, '#bande-bas .bb-outil');
    await glisser(page, ou(pins, 2), { x: ou(pins, 0).x - 20, y: ou(pins, 0).y });
    const deplace = await page.evaluate(VU);
    r.egal('LA TROISIÈME, GLISSÉE EN TÊTE, PASSE EN TÊTE',
        deplace.favoris, [ordre[2], ordre[0], ordre[1]]);
    r.egal('et la bande montre le même ordre que la mémoire', deplace.epingles.length, 3);

    // HUIT PIXELS : EN DEÇÀ, C'EST UN CLIC. Un doigt posé ne tient jamais
    // immobile ; un tremblement ne doit ni déplacer l'épingle ni manquer
    // l'outil.
    pins = await milieux(page, '#bande-bas .bb-outil');
    await page.evaluate(() => {
        window.__clics2 = 0;
        const src = getPluginSourceButton(getFavoriteToolIds()[1]);
        if (src) src.addEventListener('click', () => { window.__clics2++; });
    });
    await page.mouse.move(ou(pins, 1).x, ou(pins, 1).y);
    await page.mouse.down();
    await page.mouse.move(ou(pins, 1).x + 4, ou(pins, 1).y + 3, { steps: 2 });
    await page.mouse.up();
    await page.waitForTimeout(350);
    const tremble = await page.evaluate(() => ({ favoris: getFavoriteToolIds(), clics: window.__clics2 }));
    r.egal('quatre pixels de tremblement ne déplacent rien', tremble.favoris, deplace.favoris);
    r.egal('et l\'outil s\'ouvre quand même', tremble.clics, 1);
    await page.keyboard.press('Escape');
    await page.evaluate(() => { if (typeof fermerLesPanneaux === 'function') fermerLesPanneaux(); });
    await page.waitForTimeout(200);

    // =====================================================================
    // ON RETIRE EN SORTANT L'ÉPINGLE
    // =====================================================================
    pins = await milieux(page, '#bande-bas .bb-outil');
    const sortie = (await page.evaluate(VU)).favoris || [];
    await glisser(page, ou(pins, 1), { x: 800, y: 400 });
    const retire = await page.evaluate(VU);
    r.egal('SORTIE DE LA BANDE, L\'ÉPINGLE EST RETIRÉE', retire.favoris, [sortie[0], sortie[2]]);
    r.egal('il en reste deux à l\'écran', retire.epingles.length, 2);
    r.verifie('et l\'on dit où l\'outil est resté', /il reste dans « Outils »/.test(retire.messages),
        retire.messages);
    r.egal('L\'OUTIL, LUI, N\'A PAS DISPARU : il est toujours au catalogue',
        await page.evaluate((id) => !!getPluginSourceButton(id), sortie[1]), true);

    // =====================================================================
    // DE LA COLONNE AUSSI — ET LA COLONNE GARDE LE SIEN
    // =====================================================================
    const segment = (await milieux(page, '#system-toolbar-main [data-mode="segment"]'))[0]
        || { x: 3, y: 300 };
    pins = await milieux(page, '#bande-bas .bb-outil');
    await glisser(page, segment, { x: ou(pins, 0).x + 30, y: ou(pins, 0).y });
    const deLaColonne = await page.evaluate(VU);
    r.egal('un instrument de la colonne s\'épingle entre les deux autres',
        deLaColonne.favoris, [sortie[0], 'segment', sortie[2]]);
    // LE DÉFAUT QUE CE GESTE A TROUVÉ : l'outil disparaissait de la colonne.
    // Il y était caché le temps du vol, et rien ne le rendait quand on le
    // lâchait ailleurs que dans une barre.
    r.egal('ET LA COLONNE A TOUJOURS SON SEGMENT', await page.evaluate(() => {
        const b = document.querySelector('#system-toolbar-main [data-mode="segment"]');
        return !!b && getComputedStyle(b).display !== 'none' && b.offsetWidth > 0;
    }), true);

    // =====================================================================
    // CE QUI N'EXISTE PAS NE S'ÉPINGLE PAS, ET UN GESTE INTERROMPU NE CASSE RIEN
    // =====================================================================
    const avantRefus = (await page.evaluate(VU)).favoris;
    r.egal('un outil inconnu est refusé', await page.evaluate(() =>
        window.poserAuQuai('Un outil qui n\'existe pas', 0)), false);
    r.egal('et la liste n\'a pas bougé', (await page.evaluate(VU)).favoris, avantRefus);

    // Le système reprend la main au milieu du geste — un appel, une
    // notification, la paume sur un écran tactile.
    pins = await milieux(page, '#bande-bas .bb-outil');
    await page.mouse.move(ou(pins, 0).x, ou(pins, 0).y);
    await page.mouse.down();
    await page.mouse.move(ou(pins, 0).x + 60, ou(pins, 0).y - 120, { steps: 6 });
    const tenu = await page.evaluate(VU);
    await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true })));
    await page.waitForTimeout(250);
    const annule = await page.evaluate(VU);
    await page.mouse.up();
    await page.waitForTimeout(250);
    r.egal('on tenait bien l\'épingle', tenu.fantome, true);
    r.egal('interrompu, le geste ne retire ni ne déplace rien', annule.favoris, avantRefus);
    r.egal('l\'épingle a repris sa place', annule.epingles.length, 3);
    r.egal('et il ne traîne ni fantôme ni marque', [annule.fantome, annule.marque], [false, false]);
    r.egal('relâcher après coup ne change rien non plus',
        (await page.evaluate(VU)).favoris, avantRefus);

    // =====================================================================
    // « JE NE TROUVE PAS L'ENDROIT POUR CHANGER LE FOND (CAHIER ET AUTRE) »
    // =====================================================================
    //
    // PREMIÈRE PORTE : « Réglages ». Qui cherche un réglage y va.
    await page.evaluate(() => { currentBgIndex = 0; draw(); });
    await page.evaluate(() => {
        const b = [...document.querySelectorAll('#bande-bas button')]
            .find(x => x.textContent.trim() === 'Réglages');
        if (b) b.click();
    });
    await page.waitForTimeout(400);
    const entree = await page.evaluate(() => {
        const b = document.querySelector('#panneau-reglages .ps-entree[data-pour="btn-cycle"]');
        if (!b) return { x: 3, y: 300, nom: '(absente)' };
        const c = b.getBoundingClientRect();
        return { x: Math.round(c.left + 40), y: Math.round(c.top + c.height / 2), nom: b.textContent };
    });
    r.verifie('« Réglages » propose le papier, et dit « cahier »',
        /papier/i.test(entree.nom) && /cahier/i.test(entree.nom), entree.nom);
    await page.mouse.click(entree.x, entree.y);
    await page.waitForTimeout(350);
    const parReglages = await panneau(page);
    r.egal('l\'entrée ouvre le panneau du papier',
        [parReglages.ouvert, parReglages.titre], [true, 'Le papier du tableau']);
    // IL S'OUVRE PRÈS DU DOIGT. Le bouton d'origine dort dans un tiroir
    // qu'on n'affiche plus : mesuré, le panneau s'ouvrait en (10, 10), à un
    // écran de l'endroit où l'on venait d'appuyer.
    r.verifie('IL S\'OUVRE À L\'APLOMB DU DOIGT, pas dans le coin de l\'écran',
        parReglages.g <= entree.x && entree.x <= parReglages.d,
        'panneau de ' + parReglages.g + ' à ' + parReglages.d + ', appui en ' + entree.x);
    r.verifie('et sans le recouvrir',
        parReglages.bas <= entree.y || parReglages.haut >= entree.y,
        'panneau de ' + parReglages.haut + ' à ' + parReglages.bas + ', appui en ' + entree.y);

    // ON CHOISIT LE CAHIER.
    const cahier = await page.evaluate(() => {
        const b = [...document.querySelectorAll('#panneau-appui button')]
            .find(x => /Cahier/.test(x.textContent));
        if (!b) return { x: 3, y: 300 };
        const c = b.getBoundingClientRect();
        return { x: Math.round(c.left + 20), y: Math.round(c.top + c.height / 2) };
    });
    await page.mouse.click(cahier.x, cahier.y);
    await page.waitForTimeout(350);
    const apresCahier = await panneau(page);
    r.egal('LE FOND CHANGE : c\'est le cahier', apresCahier.fond, 'seyes-marge');
    // IL RESTE OUVERT, ET À SA PLACE. On essaie plusieurs papiers avant de
    // garder le bon : un panneau qui sauterait sous le doigt à chaque essai
    // ferait choisir le voisin.
    r.egal('le panneau reste ouvert pour en essayer un autre', apresCahier.ouvert, true);
    r.egal('ET IL N\'A PAS BOUGÉ D\'UN PIXEL',
        [apresCahier.g, apresCahier.haut], [parReglages.g, parReglages.haut]);
    // « AILLEURS » SE MESURE, IL NE SE SUPPOSE PAS. L'appui tombait en
    // (1100, 200) : c'était le tableau tant que « Le tableau » ouvrait la
    // seconde rangée des Réglages, à gauche. Les Réglages tiennent
    // maintenant sur une rangée, « Le tableau » est la quatrième colonne, et
    // le panneau du papier s'ouvre à droite — de 934 à 1272 : l'appui
    // « ailleurs » tombait DEDANS, sur un papier. On appuie donc sur le
    // tableau, à mi-chemin entre la colonne et le panneau.
    await page.mouse.click(Math.round(apresCahier.g / 2) + 150, 200);
    await page.waitForTimeout(250);
    r.egal('un appui ailleurs le referme', (await panneau(page)).ouvert, false);

    // DEUXIÈME PORTE : LE CATALOGUE, ET PAR LES MOTS QU'ON EMPLOIE. Personne
    // ne tape « papier » quand il pense « fond » ou « cahier ».
    for (const mot of ['fond', 'cahier', 'quadrillage', 'papier', 'séyès']) {
        await page.evaluate(() => window.ouvrirLeCatalogue && window.ouvrirLeCatalogue());
        await page.waitForTimeout(250);
        const champ = await page.$('#catalogue .cat-champ');
        if (champ) await champ.fill(mot);
        await page.waitForTimeout(250);
        const trouves = await page.evaluate(() =>
            [...document.querySelectorAll('#catalogue .cat-carte-nom')].map(n => n.textContent));
        r.verifie('chercher « ' + mot + ' » au catalogue trouve le papier',
            trouves.includes('Papier'), JSON.stringify(trouves));
        await page.evaluate(() => window.fermerLeCatalogue && window.fermerLeCatalogue());
    }
    await page.waitForTimeout(200);

    // TROISIÈME PORTE : UNE ÉPINGLE, pour qui change de papier à chaque heure.
    await page.evaluate(() => { saveFavoriteToolIds(['Papier de la page']); rafraichirLeBandeauDuBas(); });
    await page.waitForTimeout(300);
    const pin = (await milieux(page, '#bande-bas .bb-outil'))[0] || { x: 3, y: 300, id: '(absente)' };
    r.egal('le papier s\'épingle dans la bande', pin.id, 'Papier de la page');
    await page.mouse.click(pin.x, pin.y);
    await page.waitForTimeout(350);
    const parEpingle = await panneau(page);
    const hautDeLaBande = await page.evaluate(() =>
        Math.round(document.getElementById('bande-bas').getBoundingClientRect().top));
    r.egal('un clic sur l\'épingle ouvre le panneau du papier',
        [parEpingle.ouvert, parEpingle.titre], [true, 'Le papier du tableau']);
    r.verifie('à l\'aplomb de l\'épingle', parEpingle.g <= pin.x && pin.x <= parEpingle.d,
        'panneau de ' + parEpingle.g + ' à ' + parEpingle.d + ', épingle en ' + pin.x);
    r.verifie('et au-dessus de la bande, pas dessus', parEpingle.bas <= hautDeLaBande,
        'panneau jusqu\'à ' + parEpingle.bas + ', bande à ' + hautDeLaBande);
    await page.keyboard.press('Escape');
    await page.mouse.click(1100, 200);
    await page.waitForTimeout(200);

    // ET LA QUATRIÈME, QUI ÉTAIT LA SEULE : le menu du rang la garde.
    await page.evaluate(() => {
        const b = document.querySelector('#bande-bas [data-source="ecran-page-rang"]');
        if (b) b.click();
    });
    await page.waitForTimeout(300);
    r.egal('le menu de la page propose toujours le papier', await page.evaluate(() =>
        [...document.querySelectorAll('#panneau-appui button')]
            .some(b => /papier/i.test(b.textContent))), true);
    await page.mouse.click(1100, 200);

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
