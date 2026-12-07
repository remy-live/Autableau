// Chapitre 172 — CHAQUE CHOSE DIT SON NOM, ET CE QU'ELLE PEUT
//
//   « Pour l'ergonomie, pour tableau et PDF, garde la disposition mais change
//     les noms et gère l'ergonomie du coup. »
//
// L'audit d'ergonomie avait relevé, captures à l'appui, ce qui trompait sans
// rien casser : deux paginations côte à côte qui portaient les mêmes noms, un
// réglage allumé qui ne faisait rien, trois mots pour le même meuble, des
// boutons qui ne disaient jamais s'ils pouvaient agir, des portes qui ne se
// comportaient pas pareil. Rien n'a bougé de place : ce chapitre garde que
// chaque chose dit ce qu'elle est, et ce qu'elle peut.
const { creerRapport, ouvrirApp, APP_URL, pdfA4 } = require('./harness.cjs');

module.exports = async function (browser) {
    const r = creerRapport('Chaque chose dit son nom, et ce qu\'elle peut');
    const { page, erreurs, context } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
    await page.goto(APP_URL + '?disposition=nouvelle');
    await page.waitForFunction(() => document.querySelectorAll('#plugins-grid .btn').length > 20
        && document.querySelector('#bande-bas .bb-page'), { timeout: 20000 });
    await page.waitForTimeout(1500);
    const tableauVide = () => page.evaluate(() => {
        clearBoardAndPages(); history = []; historyIndex = -1; saveState(); draw();
    });

    // =====================================================================
    // 1. DEUX PAGINATIONS, DEUX NOMS
    // =====================================================================
    await page.evaluate(async ({ octets }) => {
        clearBoardAndPages();
        await poserPdfFeuilletable(new File([new Uint8Array(octets)], 'poly.pdf', { type: 'application/pdf' }));
        await new Promise(k => setTimeout(k, 1500));
    }, { octets: Array.from(pdfA4(4)) });
    const noms = await page.evaluate(() => {
        const nom = (e) => e ? (e.getAttribute('aria-label') || '') : null;
        const copie = (src) => document.querySelector('#bande-bas .bb-copie[data-source="' + src + '"]');
        const rang = copie('ecran-page-rang');
        const avant = rang ? getComputedStyle(rang, '::before') : null;
        // La feuille est celle du RANG : sur les flèches, elle les doublerait.
        const fleches = ['btn-ecran-page-prec', 'btn-ecran-page-suiv', 'btn-ecran-page-plus'].map(copie);
        return {
            document: [nom(document.getElementById('doc-prec')), nom(document.getElementById('doc-suiv'))],
            tableau: [nom(copie('btn-ecran-page-prec')), nom(copie('btn-ecran-page-suiv'))],
            feuille: !!avant && avant.content !== 'none' && parseFloat(avant.width) > 0,
            fleches: fleches.map(f => !!f && getComputedStyle(f, '::before').content === 'none'),
            texteDuRang: rang ? rang.textContent.trim() : null
        };
    });
    r.egal('les flèches du PDF disent qu\'elles tournent le document', noms.document,
        ['Page précédente du document', 'Page suivante du document']);
    r.egal('celles du tableau disent qu\'elles tournent le tableau', noms.tableau,
        ['Page précédente du tableau', 'Page suivante du tableau']);
    r.verifie('le rang du tableau porte sa feuille, dessinée', noms.feuille);
    r.egal('… et elle seule : les flèches et le « + » n\'en portent pas', noms.fleches, [true, true, true]);
    r.verifie('… et son texte reste le rang qu\'on lit', /^\d+\/\d+$/.test(noms.texteDuRang || ''), noms.texteDuRang);

    // UNE SEULE PAIRE DE FLÈCHES À LA FOIS (« ok pour C »). Le PDF qui se
    // feuillette est tenu : ses flèches restent, celles du tableau s'effacent,
    // et le rang du tableau se replie en un bouton qui ouvre son menu.
    const vus = () => page.evaluate(() => {
        const vu = (e) => !!e && !!e.offsetParent && e.getBoundingClientRect().width > 0;
        const copie = (src) => document.querySelector('#bande-bas .bb-copie[data-source="' + src + '"]');
        const rang = copie('ecran-page-rang');
        return {
            fleches: ['btn-ecran-page-prec', 'btn-ecran-page-suiv', 'btn-ecran-page-plus'].map(s => vu(copie(s))),
            rang: vu(rang),
            chevron: vu(rang && rang.querySelector('.bb-rang-chevron')),
            texte: rang ? rang.textContent.trim() : null,
            document: vu(document.getElementById('doc-prec')) && vu(document.getElementById('doc-suiv'))
        };
    });
    const tenuC = await vus();
    r.egal('un PDF tenu : les flèches du tableau s\'effacent', tenuC.fleches, [false, false, false], JSON.stringify(tenuC));
    r.verifie('… celles du document restent, et le rang du tableau aussi, replié avec son chevron',
        tenuC.document && tenuC.rang && tenuC.chevron && /^\d+\/\d+$/.test(tenuC.texte || ''), JSON.stringify(tenuC));
    const parLeRang = await page.evaluate(async () => {
        document.querySelector('#bande-bas .bb-copie[data-source="ecran-page-rang"]').click();
        await new Promise(k => setTimeout(k, 300));
        const p = document.getElementById('panneau-appui');
        const ouvert = !!p && p.getBoundingClientRect().width > 0; // fixe : pas d'offsetParent
        const texte = p ? p.textContent : '';
        if (typeof fermerPanneauAppui === 'function') fermerPanneauAppui();
        else if (p) p.remove();
        return { ouvert, nouvelle: /nouvelle page/i.test(texte) };
    });
    r.verifie('… et ce rang ouvre le menu des pages du tableau, où l\'on en ajoute', parLeRang.ouvert && parLeRang.nouvelle,
        JSON.stringify(parLeRang));
    // On lâche le document : ni choisi, ni en annotation.
    await page.evaluate(async () => {
        window.__tenu = { choix: selectedItems.slice(), annote: docEnAnnotation };
        selectedItems = []; docEnAnnotation = null; majBarreDocument(); draw();
        await new Promise(k => setTimeout(k, 300));
    });
    const libreC = await vus();
    r.egal('le document lâché, les flèches du tableau reviennent, sans chevron', [libreC.fleches, libreC.chevron],
        [[true, true, true], false], JSON.stringify(libreC));
    // Une image tenue n'a pas de pages : la bande garde les flèches du tableau.
    const imageC = await page.evaluate(async () => {
        const pdf = getObjectById('image', window.__tenu.annote) || (window.__tenu.choix[0] && getObjectById('image', window.__tenu.choix[0].id));
        if (!pdf) return { pasDePdf: true };
        // Une simple image : la copie de l'objet du PDF, sans ce qui le feuillette.
        const o = Object.assign({}, pdf, { pluginData: null, id: 'simple-image-172', x: pdf.x + 50 });
        images.push(o);
        selectedItems = [{ type: 'image', id: o.id }]; majBarreDocument(); draw();
        await new Promise(k => setTimeout(k, 300));
        const copie = document.querySelector('#bande-bas .bb-copie[data-source="btn-ecran-page-suiv"]');
        const res = { barre: document.getElementById('bar-document').classList.contains('visible'),
                      fleche: !!copie && !!copie.offsetParent };
        selectedItems = []; images.splice(images.indexOf(o), 1);
        return res;
    });
    r.verifie('une image tenue n\'a pas de pages : les flèches du tableau restent', imageC.barre && imageC.fleche,
        JSON.stringify(imageC));
    // On reprend le PDF pour la suite.
    await page.evaluate(async () => {
        selectedItems = window.__tenu.choix; docEnAnnotation = window.__tenu.annote;
        majBarreDocument(); draw(); await new Promise(k => setTimeout(k, 300));
    });

    // LE DOIGT : la zone d'appui des boutons du pagineur prend toute la
    // hauteur de la barre amarrée, sans rien élargir.
    const appui = await page.evaluate(() => {
        const b = document.getElementById('doc-suiv');
        const barre = document.getElementById('bar-document');
        if (!b || !barre) return null;
        const rb = b.getBoundingClientRect(), rbar = barre.getBoundingClientRect();
        const x = rb.left + rb.width / 2;
        const enHaut = document.elementFromPoint(x, rbar.top + 3);
        const enBas = document.elementFromPoint(x, rbar.bottom - 3);
        return { haut: !!enHaut && b.contains(enHaut), bas: !!enBas && b.contains(enBas),
                 bouton: Math.round(rb.height), barre: Math.round(rbar.height),
                 amarree: barre.classList.contains('amarree') };
    });
    r.verifie('la flèche du PDF se touche sur toute la hauteur de la barre',
        appui && appui.amarree && appui.haut && appui.bas, JSON.stringify(appui));

    // Le message du PDF posé passe devant le menu de l'objet.
    const devant = await page.evaluate(() => {
        const z = (id) => parseInt(getComputedStyle(document.getElementById(id)).zIndex, 10) || 0;
        if (typeof showToast === 'function') showToast('essai');
        return { message: z('toast-container'), menu: z('quick-edit-menu') };
    });
    r.verifie('le message passe devant le menu de l\'objet', devant.message > devant.menu, JSON.stringify(devant));

    // =====================================================================
    // 2. LE VOLET DU DOCUMENT : SOUS LA BANDE, ET ÉCHAP LE FERME
    // =====================================================================
    const volet = await page.evaluate(async () => {
        ouvrirLeVolet(true);
        await new Promise(k => setTimeout(k, 200));
        const v = document.getElementById('doc-volet');
        const ouvert = v.classList.contains('visible');
        const haut = Math.round(v.getBoundingClientRect().top);
        const bande = Math.round(document.getElementById('bande-haut').getBoundingClientRect().bottom);
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await new Promise(k => setTimeout(k, 100));
        return { ouvert, haut, bande, ferme: !v.classList.contains('visible'),
                 indication: document.getElementById('dv-chercher').placeholder,
                 nom: document.getElementById('dv-chercher').getAttribute('aria-label') };
    });
    r.verifie('le volet s\'ouvre sous la bande du haut, sans cacher le nom de la séance',
        volet.ouvert && volet.haut >= volet.bande, JSON.stringify(volet));
    r.verifie('Échap le referme', volet.ferme, JSON.stringify(volet));
    r.egal('sa recherche s\'annonce en entier, sans être tronquée', [volet.indication, volet.nom],
        ['Chercher…', 'Chercher dans le document']);

    // =====================================================================
    // 3. ANNULER ET REFAIRE DISENT S'ILS PEUVENT AGIR
    // =====================================================================
    await tableauVide();
    const pile = await page.evaluate(() => {
        const etat = () => ['btn-undo', 'btn-redo'].map(id => {
            const src = document.getElementById(id);
            const copie = document.querySelector('#bande-bas .bb-copie[data-source="' + id + '"]');
            return [src.getAttribute('aria-disabled'), copie ? copie.getAttribute('aria-disabled') : 'sans copie'];
        });
        const res = {};
        res.vide = etat();
        freehands.push({ id: nextId++, color: '#000', width: 3, z: globalZ++, points: [{ x: 100, y: 100 }, { x: 300, y: 200 }] });
        saveState(); draw();
        return new Promise(k => setTimeout(() => {
            res.apresUnTrait = etat();
            undo(); draw();
            setTimeout(() => {
                res.apresAnnuler = etat();
                const copie = document.querySelector('#bande-bas .bb-copie[data-source="btn-undo"]');
                res.opacite = copie ? parseFloat(getComputedStyle(copie).opacity) : null;
                k(res);
            }, 50);
        }, 50));
    });
    r.egal('tableau neuf : rien à annuler, rien à refaire — et la bande le montre', pile.vide,
        [['true', 'true'], ['true', 'true']]);
    r.egal('un trait : annuler s\'allume, refaire reste gris', pile.apresUnTrait,
        [['false', 'false'], ['true', 'true']]);
    r.egal('annulé : c\'est refaire qui s\'allume', pile.apresAnnuler,
        [['true', 'true'], ['false', 'false']]);
    r.verifie('et le gris se voit, comme celui des flèches de page', pile.opacite !== null && pile.opacite < 0.5,
        String(pile.opacite));

    // =====================================================================
    // 4. LES PORTES SE COMPORTENT PAREIL
    // =====================================================================
    const portes = await page.evaluate(async () => {
        const attendre = (ms) => new Promise(k => setTimeout(k, ms));
        const ouvert = (id) => { const e = document.getElementById(id); return !!e && e.style.display !== 'none'; };
        const dit = () => ['bb-porte-outils', 'bb-porte-seance', 'bb-porte-reglages']
            .map(id => document.getElementById(id).getAttribute('aria-expanded'));
        const res = { repos: dit() };
        document.getElementById('bb-porte-outils').click(); await attendre(150);
        res.outils = [ouvert('catalogue'), dit()];
        document.getElementById('bb-porte-seance').click(); await attendre(150);
        res.seance = [ouvert('catalogue'), ouvert('panneau-seance'), dit()];
        document.getElementById('bb-porte-outils').click(); await attendre(150);
        res.retour = [ouvert('catalogue'), ouvert('panneau-seance'), dit()];
        document.getElementById('bb-porte-outils').click(); await attendre(150);
        res.secondAppui = [ouvert('catalogue'), dit()];
        return res;
    });
    r.egal('au repos, les trois portes se disent fermées', portes.repos, ['false', 'false', 'false']);
    r.egal('« Outils » ouvre le catalogue, et le dit', portes.outils, [true, ['true', 'false', 'false']]);
    r.egal('« Séance » referme le catalogue en s\'ouvrant', portes.seance, [false, true, ['false', 'true', 'false']]);
    r.egal('et « Outils » referme la séance', portes.retour, [true, false, ['true', 'false', 'false']]);
    r.egal('un second appui sur « Outils » referme ce qu\'il a ouvert', portes.secondAppui, [false, ['false', 'false', 'false']]);

    // =====================================================================
    // 5. UN MOT PAR CHOSE
    // =====================================================================
    const mots = await page.evaluate(async () => {
        const res = {};
        document.getElementById('bb-porte-outils').click();
        await new Promise(k => setTimeout(k, 250));
        const fam = [...document.querySelectorAll('#catalogue .cat-familles [data-cat="fav"]')][0];
        res.rubrique = fam ? fam.textContent.replace(/\d+/g, '').trim() : null;
        const etoile = document.querySelector('#catalogue .cat-etoile');
        res.etoile = etoile ? etoile.getAttribute('aria-label').split(' : ')[0] : null;
        if (typeof window.fermerLeCatalogue === 'function') window.fermerLeCatalogue();
        res.porte = document.getElementById('bb-porte-outils').getAttribute('data-tooltip');
        res.colonne = document.getElementById('bb-colonne') ? document.getElementById('bb-colonne').getAttribute('aria-label') : null;
        // Les noms de la colonne, en casse de phrase.
        res.casse = [...document.querySelectorAll('#bar-tools .btn[data-mode]')]
            .map(b => b.getAttribute('title') || '')
            .filter(t => /^\S+ [A-ZÉ][a-zé]/.test(t.split(/\s[—(]/)[0]));
        res.bascule = document.getElementById('doc-mode-bascule').getAttribute('data-tooltip');
        return res;
    });
    r.egal('le catalogue dit « Épinglés », comme la bande dit « épinglez »', mots.rubrique, 'Épinglés');
    r.verifie('son étoile épingle dans la bande', /^(Épingler dans la bande|Retirer de la bande)$/.test(mots.etoile || ''), mots.etoile);
    r.verifie('la porte ne promet plus un nombre d\'outils écrit en dur', !/\d/.test(mots.porte || ''), mots.porte);
    r.verifie('le bouton de la colonne dit « la colonne », comme Réglages', /colonne/.test(mots.colonne || ''), mots.colonne);
    r.egal('aucun nom d\'outil de la colonne en Casse De Titre', mots.casse, []);
    r.verifie('les accents sont revenus dans l\'aide de la barre du document', /déplace|déplacer/.test(mots.bascule) && /à la place/.test(mots.bascule), mots.bascule);

    // Une barre sans nom se nomme par ce qu'elle porte.
    const barre = await page.evaluate(() => {
        const outils = [...document.querySelectorAll('#plugins-grid .btn[data-plugin-key]')].slice(0, 3)
            .map(b => b.dataset.pluginKey);
        return { nom: window.nomDeLaBarre({ id: 'x', name: '', items: outils }), outils: outils.length };
    });
    r.verifie('une barre sans nom prend le nom de ses outils', barre.outils === 3 && /, .+…$/.test(barre.nom) && barre.nom !== 'Barre sans nom',
        JSON.stringify(barre));

    // Le réglage de l'aimant est un chevron accolé, pas un « + ».
    const aimant = await page.evaluate(() => {
        const b = document.querySelector('#bande-bas [data-instrument="btn-aimant-reglages"]');
        return b ? b.innerHTML.includes('M6 9l6 6 6-6') : null;
    });
    r.verifie('le réglage de l\'aimant est un chevron dans la bande', aimant === true, String(aimant));

    // =====================================================================
    // 6. « TOUT EFFACER » MET EN AVANT LA BONNE SORTIE
    // =====================================================================
    const effacer = await page.evaluate(async () => {
        document.getElementById('btn-trash-now').click();
        await new Promise(k => setTimeout(k, 200));
        const boutons = [...document.querySelectorAll('#confirm-modal .btn-action')];
        const res = boutons.map(b => [b.textContent.trim(), b.classList.contains('primary') ? 'principal'
            : b.classList.contains('danger') ? 'danger' : 'secondaire']);
        boutons[0].click();
        return res;
    });
    r.egal('« Ne rien effacer », « Effacer », et réinitialiser n\'est plus le bouton principal', effacer,
        [['Ne rien effacer', 'secondaire'], ['Effacer', 'danger'], ['Réinitialiser l\'interface', 'secondaire']]);

    // Ni le panneau Séance ni Réglages ne parlent d'un tiroir absent.
    const pieds = await page.evaluate(async () => {
        const res = [];
        for (const [o, f] of [['ouvrirLaSeance', 'fermerLaSeance'], ['ouvrirLesReglages', 'fermerLesReglages']]) {
            window[o](); await new Promise(k => setTimeout(k, 200));
            const p = document.querySelector('#panneau-seance .ps-pied, #panneau-reglages .ps-pied');
            res.push(p ? p.textContent : '');
            window[f]();
        }
        return res;
    });
    r.egal('aucun panneau ne parle d\'un tiroir que l\'écran n\'a pas', pieds, ['', '']);

    // =====================================================================
    // LE TIROIR FERMÉ NE LAISSE PAS DE TRACE AU BORD DE L'ÉCRAN
    // =====================================================================
    // L'ombre sans flou qui double le trait se dessine un pixel à côté de la
    // boîte : rangé au ras du bord, le tiroir laissait cette ligne, et le flou
    // de son ombre, sur toute la hauteur de l'écran.
    const trace = await page.evaluate(() => {
        const d = document.getElementById('right-drawer');
        if (!d || d.classList.contains('open')) return null;
        const s = getComputedStyle(d);
        const anneau = /0px 0px 0px (\d+)px/.exec(s.boxShadow);
        return {
            bordGauche: d.getBoundingClientRect().left - (anneau ? parseFloat(anneau[1]) : 0),
            ecran: innerWidth,
            flou: /\d+px \d+px [1-9]\d*px/.test(s.boxShadow.replace(/0px 0px 0px \d+px/g, ''))
        };
    });
    r.verifie('le tiroir de droite fermé : rien de lui, pas même son trait, n\'entre dans l\'écran',
        !!trace && trace.bordGauche >= trace.ecran, JSON.stringify(trace));
    r.verifie('… ni le flou de son ombre', !!trace && !trace.flou, JSON.stringify(trace));

    r.egal('aucune erreur de page', erreurs.length, 0, erreurs.slice(0, 3).join(' | '));
    await context.close();
    return r.bilan();
};
