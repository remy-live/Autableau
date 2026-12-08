// LA BARRE DU BAS, REFAITE
//
//   « Le cœur en bas à droite, intègre-le à la barre. La barre d'outils est
//     tronquée, c'est dommage : intègre les six réglages de la barre d'outils
//     dans la barre du bas (elle n'est pas très cohérente ni très belle),
//     refais une maquette. Et puis aussi, quand on met un PDF en plein écran,
//     on retrouve les anciens boutons en haut à droite. Et la barre de PDF,
//     j'aimerais bien qu'on laisse toujours un espace dans la barre du bas
//     pour mettre les fonctions du PDF. »
//
// La maquette a été validée (« super la maquette »). Ce chapitre tient ce
// qu'elle promettait :
//
// 1. UNE RANGÉE, SEPT ZONES, DANS CET ORDRE — défaire, pages, épingles,
//    document, vue, portes, soutenir — et rien hors de l'écran, de 1024 à
//    1920 pixels.
// 2. LES SIX RÉGLAGES sont dans la bande et plus dans la colonne, qui tient
//    maintenant en entier au-dessus de la bande. Leurs copies APPELLENT les
//    originaux et suivent leur état.
// 3. LE CŒUR est un bouton de la bande ; la pastille rouge du coin n'est plus.
// 4. LE DOCUMENT A SA PLACE. Sans document : un bouton pour en ouvrir un. Avec :
//    la vraie barre du document, amarrée dans la bande — son bord droit ne
//    bouge pas, ce sont les épingles qui cèdent, et elles reviennent.
// 5. EN PROJECTION, la bande du bas reste avec les fonctions du document ; la
//    bande du haut s'efface, le coin garde la sortie. La poignée rend toujours
//    l'écran entier, et la barre du document reprend alors sa vie flottante.
// 6. Drapeau baissé, rien de tout cela.
const { creerRapport, ouvrirApp, APP_URL, pdfA4 } = require('./harness.cjs');

// UN CONTRÔLE DOIT TOMBER, PAS PLANTER.
const VU = () => {
    const boite = (e) => {
        if (!e || !e.getClientRects().length) return null;
        const r = e.getBoundingClientRect();
        if (r.width < 1 || r.height < 1) return null;
        return { g: Math.round(r.left), d: Math.round(r.right), h: Math.round(r.top), b: Math.round(r.bottom) };
    };
    const un = (s) => document.querySelector(s);
    const bande = boite(un('#bande-bas'));
    const zones = [...document.querySelectorAll('#bande-bas .bb-zone')]
        .filter(z => boite(z)).map(z => z.className.replace(/bb-zone|\s+tenu/g, '').trim());
    const barre = un('#bar-document');
    // Tout ce qu'on peut viser dans la bande, et qui dépasserait de l'écran.
    const dehors = [...document.querySelectorAll('#bande-bas button, #bande-bas .bb-vide')]
        .map(e => ({ e, b: boite(e) })).filter(x => x.b && (x.b.g < 0 || x.b.d > window.innerWidth))
        .map(x => x.e.getAttribute('aria-label') || x.e.textContent.trim());
    const colonne = boite(un('#system-toolbar-main'));
    return {
        nouvelle: document.body.classList.contains('disposition-nouvelle'),
        bande, zones, dehors,
        hautDeLaBande: bande ? bande.h : null,
        colonne,
        vue: [...document.querySelectorAll('#bande-bas .bb-vue .ci-instrument')].filter(b => boite(b))
            .map(b => b.dataset.instrument),
        dansLaColonne: document.querySelectorAll('#system-toolbar-main .ci-instrument').length,
        coeur: !!boite(un('#bande-bas #bb-coeur')),
        zoneCoeur: boite(un('#bande-bas .bb-soutenir')),
        pastille: !!boite(un('#donate-float-btn')),
        ouvrir: !!boite(un('#bande-bas #bb-doc-ouvrir')),
        zoneDoc: boite(un('#bande-bas .bb-document')),
        zoneVue: boite(un('#bande-bas .bb-vue')),
        zoneEpingles: boite(un('#bande-bas .bb-epingles')),
        epingles: [...document.querySelectorAll('#bande-bas .bb-epingles .bb-outil')].filter(b => boite(b)).length,
        reste: ((un('#bande-bas .bb-reste') || {}).textContent || '').trim(),
        barre: barre ? {
            vue: barre.classList.contains('visible'), amarree: barre.classList.contains('amarree'),
            boite: boite(barre)
        } : null,
        hautCache: (() => { const b = un('#bande-haut'); return !b || b.getBoundingClientRect().bottom <= 1; })(),
        rentrees: document.body.classList.contains('bandes-rentrees'),
        croix: !!boite(un('#exit-focus-cross')),
        serres: !!document.querySelector('#bande-bas.boutons-serres'),
        portesNommees: [...document.querySelectorAll('#bande-bas .bb-portes .bb-porte-nom')].filter(e => boite(e)).length,
        zonePortes: boite(un('#bande-bas .bb-portes')),
        portesDites: [...document.querySelectorAll('#bande-bas .bb-portes .bb-porte')].map(b => b.getAttribute('aria-label')),
        largeur: window.innerWidth
    };
};

const dedans = (a, b) => !!a && !!b && a.g >= b.g - 1 && a.d <= b.d + 1 && a.h >= b.h - 1 && a.b <= b.b + 1;
const croisent = (a, b) => !!a && !!b && a.g < b.d && a.d > b.g && a.h < b.b && a.b > b.h;

async function poserUnPdf(page, pages) {
    await page.evaluate(async ({ octets }) => {
        if (typeof poserPdfFeuilletable !== 'function') return;
        await poserPdfFeuilletable(new File([new Uint8Array(octets)], 'poly.pdf', { type: 'application/pdf' }));
        await new Promise(k => setTimeout(k, 1400));
    }, { octets: Array.from(pdfA4(pages)) });
    await page.waitForTimeout(400);
}

async function epingler(page, n) {
    await page.evaluate((n) => {
        const ids = [...document.querySelectorAll('#plugins-grid .btn[data-plugin-key]')]
            .map(b => b.dataset.pluginKey).filter(Boolean).slice(0, n);
        if (typeof saveFavoriteToolIds === 'function') saveFavoriteToolIds(ids);
        if (typeof window.rafraichirLeBandeauDuBas === 'function') window.rafraichirLeBandeauDuBas();
    }, n);
    await page.waitForTimeout(300);
}

module.exports = async function (browser) {
    const r = creerRapport('La barre du bas, refaite');

    // =====================================================================
    // DRAPEAU BAISSÉ
    // =====================================================================
    const ancienne = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
    await ancienne.page.waitForTimeout(1200);
    const avant = await ancienne.page.evaluate(VU);
    r.egal('drapeau baissé : pas de bande, la pastille rouge est au coin, les réglages sont dans la colonne',
        { bande: !!avant.bande, pastille: avant.pastille }, { bande: false, pastille: true });
    await poserUnPdf(ancienne.page, 3);
    const avantPdf = await ancienne.page.evaluate(VU);
    r.egal('et la barre du document y flotte, comme toujours',
        avantPdf.barre && { vue: avantPdf.barre.vue, amarree: avantPdf.barre.amarree }, { vue: true, amarree: false });
    r.verifie('aucune erreur JS (ancienne disposition)', ancienne.erreurs.length === 0, ancienne.erreurs.join(' | '));
    await ancienne.context.close();

    // =====================================================================
    // DRAPEAU LEVÉ, SUR UN PORTABLE
    // =====================================================================
    const { page, erreurs, context } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
    await page.goto(APP_URL + '?disposition=nouvelle');
    await page.waitForFunction(() => !!document.getElementById('bande-bas'), { timeout: 20000 });
    await page.waitForTimeout(1500);

    // 1. LA RANGÉE
    const repos = await page.evaluate(VU);
    r.egal('sept zones, dans cet ordre', repos.zones,
        ['bb-defaire', 'bb-pages', 'bb-epingles', 'bb-document', 'bb-vue', 'bb-portes', 'bb-soutenir']);
    r.egal('rien ne dépasse de l\'écran', repos.dehors, []);

    // 2. LES SIX RÉGLAGES
    r.egal('les six réglages sont dans la bande', repos.vue,
        ['btn-magnet', 'btn-aimant-reglages', 'btn-zoom-toggle', 'zoom-selection', 'btn-voir-tout', 'btn-loupe']);
    r.egal('et plus dans la colonne', repos.dansLaColonne, 0);
    r.verifie('la colonne tient en entier au-dessus de la bande — elle était coupée',
        !!repos.colonne && repos.hautDeLaBande !== null && repos.colonne.b <= repos.hautDeLaBande,
        JSON.stringify({ colonne: repos.colonne, bande: repos.hautDeLaBande }));

    // La copie de l'aimant APPELLE l'original, et suit son état.
    const aimant = await page.evaluate(async () => {
        const copie = document.querySelector('#bande-bas .ci-instrument[data-instrument="btn-magnet"]');
        const src = document.getElementById('btn-magnet');
        if (!copie || !src) return null;
        const r = copie.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, avant: src.classList.contains('active') };
    });
    if (aimant) {
        await page.mouse.click(aimant.x, aimant.y);
        await page.waitForTimeout(250);
    }
    const apresAimant = await page.evaluate(() => ({
        src: (document.getElementById('btn-magnet') || { classList: { contains: () => null } }).classList.contains('active'),
        copie: !!document.querySelector('#bande-bas .ci-instrument[data-instrument="btn-magnet"].actif')
    }));
    r.verifie('un clic sur l\'aimant de la bande bascule le vrai aimant',
        !!aimant && apresAimant.src === !aimant.avant, JSON.stringify({ avant: aimant && aimant.avant, apres: apresAimant.src }));
    r.egal('et la copie dit ce que fait l\'original', apresAimant.copie, apresAimant.src);
    if (aimant) { await page.mouse.click(aimant.x, aimant.y); await page.waitForTimeout(200); }

    const zoom = await page.evaluate(() => ({
        copie: ((document.querySelector('#bande-bas .ci-instrument[data-instrument="btn-zoom-toggle"]') || {}).textContent || '').trim(),
        src: ((document.getElementById('btn-zoom-toggle') || {}).textContent || '').trim()
    }));
    r.verifie('le zoom de la bande lit la valeur du vrai zoom', !!zoom.src && zoom.copie === zoom.src, JSON.stringify(zoom));

    // 3. LE CŒUR
    r.egal('le cœur est dans la bande, la pastille rouge du coin n\'est plus',
        { coeur: repos.coeur, pastille: repos.pastille }, { coeur: true, pastille: false });
    const c = await page.evaluate(() => {
        const b = document.getElementById('bb-coeur');
        if (!b) return { x: 640, y: 400 };
        const r = b.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    await page.mouse.click(c.x, c.y);
    await page.waitForTimeout(300);
    const don = await page.evaluate(() => {
        const m = document.getElementById('donate-modal');
        return !!m && getComputedStyle(m).display !== 'none';
    });
    r.egal('un clic sur le cœur ouvre la fenêtre de soutien', don, true);
    await page.evaluate(() => { const m = document.getElementById('donate-modal'); if (m) m.style.display = 'none'; });

    // 4. LE DOCUMENT
    // « Mets le document de la bande du bas dans le menu Séance, Importer » :
    // on ouvre un document une fois par séance, et sa place servait les
    // épingles tout le reste du temps.
    r.egal('sans document, la bande ne porte plus de bouton pour en ouvrir un', repos.ouvrir, false);
    const ouvert = await page.evaluate(async () => {
        let vu = 0;
        const src = document.getElementById('btn-import-pdf');
        if (!src || typeof window.ouvrirLaSeance !== 'function') return -1;
        window.ouvrirLaSeance();
        await new Promise(k => setTimeout(k, 200));
        const entree = [...document.querySelectorAll('#panneau-seance button')]
            .find(b => /^Un document/.test(b.textContent.trim()));
        const cloison = entree && entree.closest('section, .ps-cloison, [data-cloison], details, div');
        const compter = (e) => { vu++; e.stopImmediatePropagation(); e.preventDefault(); };
        src.addEventListener('click', compter, true);
        if (entree) entree.click();
        src.removeEventListener('click', compter, true);
        if (typeof window.fermerLaSeance === 'function') window.fermerLaSeance();
        return { vu, nom: entree ? entree.textContent.trim() : null,
            importer: !!cloison && /Importer/.test(cloison.textContent) };
    });
    r.egal('il est dans Séance › Importer, sous son nom, et appelle l\'import de toujours', ouvert,
        { vu: 1, nom: 'Un document : PDF, image, son, vidéo, texte', importer: true });

    await epingler(page, 6);
    const sixEpingles = await page.evaluate(VU);
    // Sans document, à 1280 : la loupe, les six épingles, ET les noms des
    // trois portes. C'est ce que la loupe ne devait coûter à personne.
    r.egal('sans document, à 1280 : six épingles à côté de la loupe, et les portes nommées',
        { epingles: sixEpingles.epingles, portes: sixEpingles.portesNommees }, { epingles: 6, portes: 3 });
    const bordDroit = repos.zoneDoc ? repos.zoneDoc.d : null;

    await poserUnPdf(page, 3);
    const tenu = await page.evaluate(VU);
    r.egal('un PDF en main : sa barre est amarrée dans la bande',
        tenu.barre && { vue: tenu.barre.vue, amarree: tenu.barre.amarree }, { vue: true, amarree: true });
    r.verifie('elle est DANS la bande, pas au-dessus de la page',
        !!tenu.barre && dedans(tenu.barre.boite, tenu.bande), JSON.stringify({ barre: tenu.barre && tenu.barre.boite, bande: tenu.bande }));
    r.verifie('à la place du document, son bord droit contre la vue',
        !!tenu.barre && !!tenu.zoneDoc && Math.abs(tenu.barre.boite.d - tenu.zoneDoc.d) <= 2,
        JSON.stringify({ barre: tenu.barre && tenu.barre.boite, zone: tenu.zoneDoc }));
    // ET CE BORD NE BOUGE QUE DE CE QUE LES PORTES ET LE CŒUR ONT RENDU. La
    // place du document est toujours la même ; quand les portes passent en
    // icônes et que le cœur s'efface pour garder des épingles, tout ce qui
    // est à leur gauche glisse d'autant — et de rien d'autre : un écart de
    // plus serait la barre qui pousse. Le cœur rend sa largeur ET l'écart
    // qui le séparait des portes : c'est la distance entre leurs bords droits.
    // Et la vue rend ce que ses boutons, serrés, ont rendu.
    const renduParLeCoeur = (!tenu.coeur && repos.zoneCoeur && repos.zonePortes)
        ? repos.zoneCoeur.d - repos.zonePortes.d : 0;
    const renduParLesPortes = (repos.zonePortes && tenu.zonePortes)
        ? (repos.zonePortes.d - repos.zonePortes.g) - (tenu.zonePortes.d - tenu.zonePortes.g)
            + renduParLeCoeur
            + ((repos.zoneVue && tenu.zoneVue)
                ? (repos.zoneVue.d - repos.zoneVue.g) - (tenu.zoneVue.d - tenu.zoneVue.g) : 0) : null;
    r.verifie('et ce bord droit ne bouge que de la place rendue par les portes et le cœur',
        !!tenu.zoneDoc && bordDroit !== null && renduParLesPortes !== null
            && Math.abs((tenu.zoneDoc.d - bordDroit) - renduParLesPortes) <= 2,
        JSON.stringify({ repos: bordDroit, tenu: tenu.zoneDoc && tenu.zoneDoc.d, renduParLesPortes }));
    r.verifie('elle ne mord ni sur la vue ni sur les épingles',
        !!tenu.barre && !croisent(tenu.barre.boite, tenu.zoneVue) && !croisent(tenu.barre.boite, tenu.zoneEpingles),
        JSON.stringify({ barre: tenu.barre && tenu.barre.boite, vue: tenu.zoneVue, epingles: tenu.zoneEpingles }));
    r.egal('et rien ne dépasse de l\'écran', tenu.dehors, []);
    // LES NOMS DES PORTES CÈDENT AVANT LES ÉPINGLES. « Ce serait pas mieux
    // des icônes ? » : quand la place manque, ce sont les mots qui partent,
    // pas les outils que l'enseignant a choisis.
    r.egal('un PDF en main à 1280 : les portes passent en icônes', tenu.portesNommees, 0);
    r.verifie('et il reste au moins trois épingles', tenu.epingles >= 3, String(tenu.epingles));
    r.egal('les portes se disent toujours à qui ne voit pas l\'écran', tenu.portesDites,
        ['Tous les outils', 'Séance', 'Réglages']);
    // POSÉE AU MILIEU DE LA BANDE, pas contre son bord bas : une capsule qui
    // touche le bas de l'écran se lit comme une barre qui glisse dehors.
    r.verifie('elle est centrée dans la hauteur de la bande',
        !!tenu.barre && !!tenu.barre.boite && !!tenu.bande
            && Math.abs((tenu.barre.boite.h + tenu.barre.boite.b) - (tenu.bande.h + tenu.bande.b)) <= 4,
        JSON.stringify({ barre: tenu.barre && tenu.barre.boite, bande: tenu.bande }));
    // ET ELLE DIT CE QU'ELLE TOURNE. Deux feuilleteurs vivent dans la même
    // rangée — celui du tableau et celui du document : l'étiquette « PDF »
    // est ce qui empêche de les confondre.
    const etiquette = await page.evaluate(() => {
        const n = document.querySelector('#bar-document .barre-nom');
        return n ? getComputedStyle(n, '::before').content : '(absente)';
    });
    r.egal('sa capsule porte l\'étiquette « PDF »', etiquette, '"PDF"');

    // À 1280, PLUS RIEN N'A À CÉDER QUE LES NOMS. Le cœur partait, puis les
    // boutons se serraient pour que la sixième épingle n'attende pas sur la
    // loupe. Mais une seule pagination vit désormais dans la bande (« ok pour
    // C ») : les flèches du tableau s'effacent devant celles du document, et
    // leur place suffit au cœur comme aux six épingles, boutons au large. Ce
    // qui cède encore — et dit « +N » — se mesure à 1024, plus bas.
    //
    // PUIS « BARRES » EST VENU S'ASSEOIR À CÔTÉ DE LA COLONNE, toujours là,
    // grisé ou non (« les barres, tu les mets à droite de rouvrir la barre
    // d'outils ») : trente-six pixels de plus, en permanence. À 1280, un PDF
    // en main, c'est le cœur qui les rend — la règle qu'on a choisie : devant
    // la classe, une épingle sert, le cœur non. Les six épingles tiennent.
    r.egal('un PDF en main à 1280 : les six épingles tiennent, le cœur leur cède sa place',
        { epingles: tenu.epingles, coeur: tenu.coeur }, { epingles: 6, coeur: false });
    r.egal('et les six épingles tiennent, sans serrer les boutons : rien n’attend sur la loupe',
        { pendant: tenu.epingles, reste: tenu.reste, serres: tenu.serres },
        { pendant: sixEpingles.epingles, reste: '', serres: false });

    // Ses flèches tournent les pages du PDF : c'est la vraie barre.
    const page2 = await page.evaluate(async () => {
        const b = document.getElementById('doc-suiv');
        if (!b) return null;
        b.click();
        await new Promise(k => setTimeout(k, 600));
        return (document.getElementById('doc-page-num') || {}).value;
    });
    r.egal('sa flèche tourne la page du PDF', String(page2), '2');

    // (Ce qui suit prend le crayon, et le crayon lâche le document : on le
    // mesure donc après les contrôles qui ont besoin de la barre visible.)
    // UNE ÉPINGLE NE SE REBÂTIT PAS SOUS LE DOIGT. La barre amarrée change de
    // classe pour un rien — elle se signale, elle s'allume — et chaque
    // changement passe par le témoin de sa place. S'il rebâtissait les
    // épingles à chaque fois, le bouton qu'on vient de presser serait
    // remplacé avant que son clic n'arrive.
    const stable = await page.evaluate(async () => {
        const premiere = document.querySelector('#bande-bas .bb-epingles .bb-outil');
        const barre = document.getElementById('bar-document');
        if (!premiere || !barre) return 'rien à mesurer';
        barre.classList.add('essai-du-temoin');
        await new Promise(k => setTimeout(k, 150));
        barre.classList.remove('essai-du-temoin');
        await new Promise(k => setTimeout(k, 250));
        return premiere.isConnected ? 'la même' : 'remplacée';
    });
    r.egal('une classe qui change sur la barre ne rebâtit pas les épingles', stable, 'la même');

    // LA BARRE DE STYLE GARDE SA PLACE ORDINAIRE. Elle se rangeait contre la
    // barre du document quand les deux flottaient ; amarrée, celle du
    // document est dans la bande, et s'y ranger collerait la barre de style
    // au ras de la bande.
    await page.evaluate(() => { if (typeof setMode === 'function') setMode('freehand'); });
    await page.waitForTimeout(400);
    const style = await page.evaluate(() => {
        const s = document.getElementById('bar-style');
        const b = document.getElementById('bande-bas');
        if (!s || !b || !s.classList.contains('visible')) return null;
        return Math.round(b.getBoundingClientRect().top - s.getBoundingClientRect().bottom);
    });
    r.verifie('crayon en main, la barre de style reste à une main au-dessus de la bande',
        style !== null && style >= 12, String(style));
    await page.evaluate(() => { if (typeof setMode === 'function') setMode('pointer'); });
    await page.waitForTimeout(200);

    // ET LA BARRE « DEBOUT » SE COUCHE POUR S'AMARRER. Le professeur qui l'a
    // mise debout la retrouve debout quand les bandes s'en vont ; mais dans la
    // bande elle ne peut être que couchée, et doit le redevenir au retour.
    const debout = await page.evaluate(async () => {
        if (typeof basculerLOrientationDeLaBarre !== 'function' || typeof window.basculerLesBandes !== 'function') return null;
        const b = document.getElementById('bar-document');
        const lire = () => ({ amarree: b.classList.contains('amarree'), debout: b.classList.contains('vertical') });
        basculerLOrientationDeLaBarre(true);
        await new Promise(k => setTimeout(k, 300));
        const a = lire();
        window.basculerLesBandes();
        await new Promise(k => setTimeout(k, 600));
        const rentre = lire();
        window.basculerLesBandes();
        await new Promise(k => setTimeout(k, 600));
        const revenu = lire();
        basculerLOrientationDeLaBarre(false);
        await new Promise(k => setTimeout(k, 300));
        return [a, rentre, revenu];
    });
    r.egal('debout demandée : couchée dans la bande, debout bandes rentrées, couchée au retour', debout,
        [{ amarree: true, debout: false }, { amarree: false, debout: true }, { amarree: true, debout: false }]);

    // Lâché, le document rend sa place.
    await page.mouse.click(1100, 300);
    await page.evaluate(() => { if (typeof deselectAll === 'function') deselectAll(); if (typeof draw === 'function') draw(); });
    await page.waitForTimeout(500);
    const lache = await page.evaluate(VU);
    r.egal('lâché, la barre s\'efface — et aucun bouton « Document » ne revient : il est au menu',
        { vue: !!lache.barre && lache.barre.vue, ouvrir: lache.ouvrir }, { vue: false, ouvrir: false });
    r.egal('et les épingles reviennent toutes', lache.epingles, sixEpingles.epingles);
    r.egal('et les portes reprennent leur nom', lache.portesNommees, 3);
    r.egal('et le cœur revient', lache.coeur, true);

    // 5. EN PROJECTION
    await page.evaluate(async () => {
        const doc = typeof images !== 'undefined' && images.find(o => o.pluginData && o.pluginData.id === 'pdfDoc');
        if (doc && typeof selectObject === 'function') selectObject(doc);
        if (typeof basculerLePleinEcranDuDocument === 'function') basculerLePleinEcranDuDocument();
    });
    await page.waitForTimeout(1500);
    const projete = await page.evaluate(VU);
    // ON A ESSAYÉ « TOUT L'ÉCRAN, COMME ACROBAT » : les bandes rentraient et la
    // barre du document flottait seule en bas, par-dessus la page. Vu à
    // l'écran, le maître a gardé la bande du bas — la barre y est amarrée, à
    // sa place de tous les jours.
    r.egal('en projection, la bande du bas reste', { rentrees: projete.rentrees, bande: !!projete.bande }, { rentrees: false, bande: true });
    r.egal('avec la barre du document amarrée', projete.barre && projete.barre.amarree, true);
    r.egal('la bande du haut s\'est effacée', projete.hautCache, true);
    r.egal('et le coin garde la sortie', projete.croix, true);

    // La poignée rend l'écran entier : la barre reprend sa vie flottante.
    await page.evaluate(() => { if (typeof window.basculerLesBandes === 'function') window.basculerLesBandes(); });
    await page.waitForTimeout(700);
    const nu = await page.evaluate(VU);
    r.egal('bandes rentrées : la barre du document n\'est plus amarrée, et elle se voit',
        nu.barre && { vue: nu.barre.vue, amarree: nu.barre.amarree, aLEcran: !!nu.barre.boite && nu.barre.boite.b <= 800 },
        { vue: true, amarree: false, aLEcran: true });
    await page.evaluate(() => { if (typeof window.basculerLesBandes === 'function') window.basculerLesBandes(); });
    await page.waitForTimeout(500);
    const rendu = await page.evaluate(VU);
    r.egal('bandes rendues : elle se ré-amarre', rendu.barre && rendu.barre.amarree, true);
    await page.evaluate(() => { if (typeof basculerLePleinEcranDuDocument === 'function') basculerLePleinEcranDuDocument(); });
    await page.waitForTimeout(800);

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();

    // =====================================================================
    // LES AUTRES ÉCRANS
    // =====================================================================
    for (const largeur of [1024, 1920]) {
        const e = await ouvrirApp(browser, { viewport: { width: largeur, height: largeur === 1024 ? 768 : 1080 } });
        await e.page.goto(APP_URL + '?disposition=nouvelle');
        await e.page.waitForFunction(() => !!document.getElementById('bande-bas'), { timeout: 20000 });
        await e.page.waitForTimeout(1300);
        await epingler(e.page, 6);
        // SANS DOCUMENT, LE CŒUR RESTE, même si la place manque : il ne cède
        // que devant un document ouvert, pas devant une épingle de plus. À
        // 1024 les six épingles tiennent ; c'est une fenêtre étroite — un
        // écran partagé en deux, 820 pixels — qui fait vraiment manquer la
        // place sans document.
        if (largeur === 1024) {
            await e.page.setViewportSize({ width: 820, height: 768 });
            await e.page.waitForTimeout(700);
            const sansDoc = await e.page.evaluate(() => {
                if (typeof window.ajusterLesEpingles === 'function') window.ajusterLesEpingles(true);
                const c = document.getElementById('bb-coeur');
                return {
                    coeur: !!c && c.getClientRects().length > 0,
                    attendent: !!document.querySelector('#bande-bas .bb-reste')
                };
            });
            r.egal('820 px, des épingles qui attendent et pas de document : le cœur reste', sansDoc,
                { coeur: true, attendent: true });
            await e.page.setViewportSize({ width: 1024, height: 768 });
            await e.page.waitForTimeout(700);
            await e.page.evaluate(() => {
                if (typeof window.ajusterLesEpingles === 'function') window.ajusterLesEpingles(true);
            });
        }
        await poserUnPdf(e.page, 3);
        const v = await e.page.evaluate(VU);
        r.egal(largeur + ' px, un PDF en main : rien ne dépasse de l\'écran', v.dehors, []);
        r.verifie(largeur + ' px : la barre du document est amarrée, dans la bande',
            !!v.barre && v.barre.amarree && dedans(v.barre.boite, v.bande), JSON.stringify(v.barre));
        if (largeur === 1024) {
            r.egal('1024 px : les portes perdent leur nom à l\'écran', v.portesNommees, 0);
            r.egal('mais pas pour qui ne voit pas l\'écran', v.portesDites, ['Tous les outils', 'Séance', 'Réglages']);
            const famille = await e.page.evaluate(() => ['doc-zones', 'doc-decoupe-forme', 'doc-rogner']
                .filter(id => { const b = document.getElementById(id); return !!b && b.getClientRects().length > 0; }));
            r.egal('1024 px : la famille de découpe attend sous les ciseaux', famille, []);
            // LE CŒUR CÈDE AVANT LES ÉPINGLES QUAND UN DOCUMENT TIENT LA PLACE.
            //
            // « 1024 px avec un PDF : aucun outil épinglé ne tient. — Oui :
            // cacher le cœur quand un PDF est ouvert et que la place manque. »
            const coeur = () => e.page.evaluate(() => {
                const c = document.getElementById('bb-coeur');
                return {
                    vu: !!c && c.getClientRects().length > 0,
                    epingles: document.querySelectorAll('#bande-bas .bb-epingles .bb-outil').length
                };
            });
            const tenu = await coeur();
            r.egal('1024 px, un PDF en main : le cœur s\'efface', tenu.vu, false);
            r.verifie('et au moins une épingle tient à sa place', tenu.epingles >= 1, JSON.stringify(tenu));
            // Celles qui n'ont pas tenu le disent : rien ne part en silence.
            const reste = await e.page.evaluate(() =>
                ((document.querySelector('#bande-bas .bb-reste') || {}).textContent || '').trim());
            r.egal('celles qui attendent sont comptées', reste, tenu.epingles < 6 ? '+' + (6 - tenu.epingles) : '');
            await e.page.mouse.click(990, 140);
            await e.page.evaluate(() => {
                if (typeof deselectAll === 'function') deselectAll();
                if (typeof draw === 'function') draw();
            });
            await e.page.waitForTimeout(600);
            const libre = await coeur();
            r.egal('le document lâché, le cœur revient', libre.vu, true);
            // Et les boutons reprennent leur écart : se serrer était le
            // dernier recours d'un document en main, pas une manière d'être.
            r.egal('et les boutons reprennent leur écart', await e.page.evaluate(() =>
                getComputedStyle(document.querySelector('#bande-bas .bb-pages')).columnGap), '2px');
            await e.page.evaluate(() => {
                const doc = typeof images !== 'undefined' && images.find(o => o.pluginData && o.pluginData.id === 'pdfDoc');
                if (doc && typeof selectObject === 'function') selectObject(doc);
                if (typeof draw === 'function') draw();
            });
            await e.page.waitForTimeout(600);
            // SANS ÉPINGLE, LA PHRASE QUI ENSEIGNE LE CATALOGUE S'EFFACE SI ELLE
            // NE TIENT PAS : coupée en « Épinglez depu… », elle ne dirait plus
            // rien, et elle mordrait sur la place du document.
            const phrase = await e.page.evaluate(async () => {
                if (typeof saveFavoriteToolIds === 'function') saveFavoriteToolIds([]);
                if (typeof window.rafraichirLeBandeauDuBas === 'function') window.rafraichirLeBandeauDuBas();
                if (typeof window.ajusterLesEpingles === 'function') window.ajusterLesEpingles(true);
                await new Promise(k => setTimeout(k, 300));
                const z = document.querySelector('#bande-bas .bb-epingles');
                return z ? { deborde: z.scrollWidth > z.clientWidth + 1, outils: z.querySelectorAll('.bb-outil').length } : null;
            });
            r.egal('1024 px, sans épingle, avec un PDF : la zone des épingles ne déborde pas',
                phrase, { deborde: false, outils: 0 });
        } else {
            r.egal('1920 px : les portes gardent leur nom', v.portesNommees, 3);
            r.egal('1920 px : les six épingles tiennent à côté du document', v.epingles, 6);
        }
        r.verifie('aucune erreur JS (' + largeur + ' px)', e.erreurs.length === 0, e.erreurs.join(' | '));
        await e.context.close();
    }

    return r.bilan();
};
