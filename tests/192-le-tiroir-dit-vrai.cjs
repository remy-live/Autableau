// Chapitre 192 — LE TIROIR DIT VRAI, LA MAIN REPREND, LE LECTEUR MONTE
//
//   « Quand on coupe un morceau (pdf ou image), ce qui se met dans le ciseau
//     en haut à droite ne correspond pas au bout coupé quand ça s'ouvre en
//     haut à droite. Tout poser sur cette page le pose en fait sur une autre
//     page. Il faudrait juste changer l'intitulé du bouton. L'icône
//     sélection reprendre en main le document pour le pdf devrait être une
//     main. J'ai l'impression que le lecteur n'a toujours pas la possibilité
//     d'aller dans la barre du haut. »
//
// Quatre remarques, quatre gardes :
//   1. LES VIGNETTES MONTRENT LE MORCEAU, RIEN QUE LUI — dans le tiroir
//      ordinaire comme dans celui qui descend du coin pendant la projection.
//      L'image y était réglée en pixels pour une vignette de 56 de haut ;
//      au coin, la vignette fait toute la largeur et 86 de haut, et l'on
//      voyait autour du morceau la page d'où il venait. On le mesure au
//      pixel : un morceau rouge découpé dans une feuille bleue ne doit
//      montrer aucun bleu.
//   2. LE BOUTON DIT « SUR LA PAGE D'EXERCICES », et son infobulle ne
//      prétend plus que les morceaux restent « sur la page où vous êtes »
//      quand ils partent ailleurs.
//   3. LA SÉLECTION DU DOCUMENT EST UNE MAIN, plus la flèche.
//   4. DANS L'ANCIENNE DISPOSITION, LE LECTEUR PREND LA PLACE DE LA BARRE DU
//      HAUT pendant qu'on rejoue, et la rend quand on le ferme.
const { creerRapport, ouvrirApp, APP_URL, tableauVierge, polyDense } = require('./harness.cjs');

// Une feuille bleue de 400 × 300 où deux morceaux sont peints en rouge : un
// haut et étroit, un large et bas. On les range au tiroir comme le ferait le
// ciseau — même source, même cadrage — et l'image est mise au cache, comme
// après un vrai découpage.
const RANGER_DEUX_MORCEAUX = async () => {
    const t = document.createElement('canvas');
    t.width = 400; t.height = 300;
    const c = t.getContext('2d');
    c.fillStyle = '#0000ff'; c.fillRect(0, 0, 400, 300);
    c.fillStyle = '#ff0000';
    c.fillRect(100, 40, 80, 200);    // le haut et étroit
    c.fillRect(20, 250, 360, 40);    // le large et bas
    const src = t.toDataURL('image/png');
    const img = new Image();
    await new Promise(k => { img.onload = k; img.src = src; });
    imageCache[src] = img;
    morceauxEnAttente = [
        { id: 9001, nom: 'feuille', page: 1, w: 80, h: 200, cx: 100, cy: 40, cw: 80, ch: 200, src },
        { id: 9002, nom: 'feuille', page: 1, w: 360, h: 40, cx: 20, cy: 250, cw: 360, ch: 40, src }
    ];
    majLeTiroirDesMorceaux();
};

// Ce que montre chaque vignette, lu sur l'écran : la boîte de la vignette,
// celle de sa fenêtre, et le compte des pixels bleus et rouges dans la
// vignette entière.
async function lireLesVignettes(page) {
    const boites = await page.evaluate(() => [...document.querySelectorAll('#bm-rail .bm-vignette')].map(v => {
        const r = v.getBoundingClientRect();
        const f = v.querySelector('.bm-cadre');
        const q = f ? f.getBoundingClientRect() : null;
        return {
            v: { x: r.left, y: r.top, w: r.width, h: r.height },
            f: q ? { x: q.left, y: q.top, w: q.width, h: q.height } : null,
            cw: +v.dataset.cw, ch: +v.dataset.ch
        };
    }));
    // Le bouton « jeter » paraît au survol, par-dessus le coin : la souris
    // s'en va d'abord.
    await page.mouse.move(2, 400);
    await page.waitForTimeout(250);
    const lus = [];
    for (const b of boites) {
        // Deux pixels de marge : le bord arrondi et le filet de la vignette.
        const clip = { x: b.v.x + 2, y: b.v.y + 2, width: Math.max(1, b.v.w - 4), height: Math.max(1, b.v.h - 4) };
        const png = await page.screenshot({ clip });
        const compte = await page.evaluate(async (b64) => {
            const img = new Image();
            await new Promise(k => { img.onload = k; img.src = 'data:image/png;base64,' + b64; });
            const t = document.createElement('canvas');
            t.width = img.width; t.height = img.height;
            const c = t.getContext('2d');
            c.drawImage(img, 0, 0);
            const d = c.getImageData(0, 0, t.width, t.height).data;
            let bleu = 0, rouge = 0;
            for (let i = 0; i < d.length; i += 4) {
                const [R, G, B] = [d[i], d[i + 1], d[i + 2]];
                if (B > 150 && R < 90 && G < 90) bleu++;
                if (R > 150 && B < 90 && G < 90) rouge++;
            }
            return { bleu, rouge, total: d.length / 4 };
        }, png.toString('base64'));
        lus.push({ ...b, ...compte });
    }
    return lus;
}

function garderLesVignettes(r, lus, ou) {
    r.egal(ou + ' : deux vignettes', lus.length, 2);
    lus.forEach((l, i) => {
        const nom = i === 0 ? 'le morceau étroit' : 'le morceau large';
        r.egal(ou + ' : ' + nom + ' ne montre rien de la feuille autour', l.bleu, 0);
        r.verifie(ou + ' : et il se voit', l.rouge > 40, JSON.stringify({ rouge: l.rouge, total: l.total }));
        // La fenêtre a la forme du morceau et tient dans la vignette.
        const f = l.f;
        r.verifie(ou + ' : ' + nom + ' garde sa forme',
            !!f && Math.abs(f.w / f.h - l.cw / l.ch) < 0.06 * (l.cw / l.ch),
            JSON.stringify(f) + ' attendu ' + l.cw + '×' + l.ch);
        r.verifie(ou + ' : ' + nom + ' tient entier dans la vignette',
            !!f && f.x >= l.v.x - 0.5 && f.y >= l.v.y - 0.5
                && f.x + f.w <= l.v.x + l.v.w + 0.5 && f.y + f.h <= l.v.y + l.v.h + 0.5,
            JSON.stringify({ f, v: l.v }));
        // ET IL REMPLIT LA VIGNETTE SUR UN CÔTÉ : une vignette qui grandit
        // doit montrer le morceau plus grand, pas un timbre au milieu du blanc.
        r.verifie(ou + ' : ' + nom + ' touche deux bords de la vignette',
            !!f && (Math.abs(f.w - l.v.w) < 4 || Math.abs(f.h - l.v.h) < 4),
            JSON.stringify({ f, v: l.v }));
    });
}

module.exports = async function (browser) {
    const r = creerRapport('Le tiroir dit vrai');

    // =====================================================================
    // 1a. LE TIROIR ORDINAIRE, ANCIENNE DISPOSITION
    // =====================================================================
    {
        const { context, page, erreurs } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
        await page.waitForFunction(() => typeof majLeTiroirDesMorceaux === 'function', { timeout: 20000 });
        await tableauVierge(page);
        await page.evaluate(RANGER_DEUX_MORCEAUX.toString().replace(/^async \(\) => /, '(async () => ') + ')()');
        await page.waitForTimeout(300);
        const ouvert = await page.evaluate(() => !document.getElementById('bande-morceaux').hidden);
        r.egal('le tiroir ordinaire est ouvert', ouvert, true);
        garderLesVignettes(r, await lireLesVignettes(page), 'tiroir ordinaire');

        // 2. LE BOUTON ET SON INFOBULLE
        const bouton = await page.evaluate(() => {
            const b = document.getElementById('bm-ranger');
            return { texte: b.textContent.trim(), bulle: b.getAttribute('data-tooltip') || '' };
        });
        r.egal('le bouton dit où vont les morceaux', bouton.texte, '⇥ Tout poser sur la page d’exercices');
        r.verifie('il ne dit plus « cette page »', !/cette page/i.test(bouton.texte), bouton.texte);
        // Sur une page vierge, les morceaux restent là : l'infobulle le dit.
        r.verifie('sur une page vierge, l\'infobulle dit qu\'ils restent là où l\'on est',
            /où vous êtes/.test(bouton.bulle) && /vide/.test(bouton.bulle), bouton.bulle);

        // 3. LA MAIN
        const icone = await page.evaluate(() => {
            const b = document.getElementById('doc-outil-main');
            const svg = b && b.querySelector('svg');
            return {
                main: !!(svg && svg.classList.contains('icone-main')),
                traits: svg ? svg.querySelectorAll('path').length : 0,
                fleche: !!(svg && [...svg.querySelectorAll('path')].some(p => /^M5 3l6\.5 17/.test(p.getAttribute('d')))),
                bulle: b ? b.getAttribute('data-tooltip') : ''
            };
        });
        r.egal('« reprendre le document en main » est une main, plus la flèche',
            { main: icone.main, fleche: icone.fleche, traits: icone.traits >= 4 },
            { main: true, fleche: false, traits: true });
        r.verifie('et son infobulle n\'a pas changé', /reprendre le document en main/.test(icone.bulle), icone.bulle);
        r.verifie('aucune erreur JS (tiroir ordinaire)', erreurs.length === 0, erreurs.join(' | '));
        await context.close();
    }

    // =====================================================================
    // 1b. LE TIROIR QUI DESCEND DU COIN, EN PROJECTION
    // =====================================================================
    //
    // C'est l'état de la remarque : nouvelle disposition, un document
    // projeté, le tiroir appelé par l'icône des ciseaux en haut à droite.
    {
        const { context, page, erreurs } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
        await page.goto(APP_URL + '?disposition=nouvelle');
        await page.waitForFunction(() => typeof poserPdfFeuilletable === 'function', { timeout: 20000 });
        await page.waitForFunction(() => document.querySelectorAll('#plugins-grid .btn').length > 20, { timeout: 20000 });
        await page.waitForTimeout(1200);
        await tableauVierge(page);
        await page.evaluate(() => { document.documentElement.requestFullscreen = () => Promise.resolve(); });
        await page.evaluate(async ({ octets }) => {
            panX = 0; panY = 0; zoom = 1;
            images.length = 0;
            morceauxEnAttente = []; majLeTiroirDesMorceaux();
            await poserPdfFeuilletable(new File([new Uint8Array(octets)], 'poly.pdf', { type: 'application/pdf' }));
            await new Promise(k => setTimeout(k, 1200));
        }, { octets: Array.from(polyDense()) });
        await page.evaluate(RANGER_DEUX_MORCEAUX.toString().replace(/^async \(\) => /, '(async () => ') + ')()');
        await page.evaluate(() => {
            selectedItems = [{ type: 'image', id: images[0].id }];
            majBarreDocument();
            basculerLePleinEcranDuDocument();
        });
        await page.waitForTimeout(900);
        const coin = await page.evaluate(() => {
            const b = document.getElementById('btn-ecran-morceaux');
            const r = b && b.getBoundingClientRect();
            return { projection: etatDuPleinEcran(), x: r ? r.left + r.width / 2 : -1, y: r ? r.top + r.height / 2 : -1 };
        });
        r.verifie('on projette', coin.projection > 0, String(coin.projection));
        await page.mouse.click(coin.x, coin.y);
        await page.waitForTimeout(600);
        const etat = await page.evaluate(() => {
            const t = document.getElementById('bande-morceaux');
            const b = document.getElementById('bm-ranger');
            return { ouvert: !t.hidden, auBord: t.classList.contains('contre-le-rail'),
                     bulle: b.getAttribute('data-tooltip') || '' };
        });
        r.egal('le tiroir descend du coin, contre le bord', [etat.ouvert, etat.auBord], [true, true]);
        const lus = await lireLesVignettes(page);
        // Le cas même de la remarque : au bord, la vignette est plus grande
        // que le morceau mis à l'échelle ordinaire.
        r.verifie('au bord, les vignettes sont bien plus larges qu\'au tiroir ordinaire',
            lus.length === 2 && lus.every(l => l.v.w > 150), JSON.stringify(lus.map(l => l.v)));
        garderLesVignettes(r, lus, 'tiroir du coin');
        // L'INFOBULLE NE MENT PLUS : on est sur la page du document, et les
        // morceaux n'y retombent jamais.
        // Aucune page d'exercices n'existe encore : ils partiront sur une
        // NEUVE, et c'est ce qu'elle doit dire.
        r.verifie('depuis la page du document, l\'infobulle annonce une page d\'exercices neuve',
            !/où vous êtes/.test(etat.bulle) && /exercices neuve/.test(etat.bulle), etat.bulle);
        // Une page d'exercices existe déjà, ailleurs : c'est elle qu'elle
        // nomme, et l'on y sera emmené.
        const ailleurs = await page.evaluate(() => {
            const combien = pages.length;
            const p = createNewPage();
            p.pageDesMorceaux = 'sans-source';
            pages.push(p);
            majLeTiroirDesMorceaux();
            const bulle = document.getElementById('bm-ranger').getAttribute('data-tooltip') || '';
            pages.length = combien;
            majLeTiroirDesMorceaux();
            return bulle;
        });
        r.verifie('et quand la page d\'exercices existe ailleurs, elle dit qu\'on y sera emmené',
            /exercices de ce document/.test(ailleurs) && /emmène/.test(ailleurs), ailleurs);

        // ET QUAND LE TIROIR QUITTE LE BORD, les fenêtres reprennent la taille
        // ordinaire sans qu'on reconstruise les vignettes.
        await page.evaluate(() => quitterLaPresentation());
        await page.waitForTimeout(800);
        const apres = await page.evaluate(() => ({
            auBord: document.getElementById('bande-morceaux').classList.contains('contre-le-rail'),
            fenetres: [...document.querySelectorAll('#bm-rail .bm-vignette')].map(v => {
                const f = v.querySelector('.bm-cadre');
                return { vw: v.clientWidth, vh: v.clientHeight, fw: parseFloat(f.style.width), fh: parseFloat(f.style.height) };
            })
        }));
        r.verifie('hors projection, chaque fenêtre tient de nouveau dans sa vignette',
            !apres.auBord && apres.fenetres.length === 2
                && apres.fenetres.every(f => f.vw === 0 || (f.fw <= f.vw + 0.5 && f.fh <= f.vh + 0.5)),
            JSON.stringify(apres));
        r.verifie('aucune erreur JS (tiroir du coin)', erreurs.length === 0, erreurs.join(' | '));
        await context.close();
    }

    // =====================================================================
    // 4. LE LECTEUR PREND LA BARRE DU HAUT, ANCIENNE DISPOSITION
    // =====================================================================
    for (const largeur of [1280, 1024]) {
        const { context, page, erreurs } = await ouvrirApp(browser, { viewport: { width: largeur, height: 720 } });
        await page.waitForFunction(() => window.PluginManager && Object.keys(PluginManager.plugins).length > 50,
            { timeout: 20000 });
        await page.waitForTimeout(800);
        await page.evaluate(() => document.querySelectorAll('#premier-ecran, #demo-invite, .modal-backdrop')
            .forEach(e => e.remove()));
        const MESURE = () => {
            const rect = (e) => {
                if (!e || getComputedStyle(e).display === 'none') return null;
                const r = e.getBoundingClientRect();
                return r.width > 0 ? { g: r.left, d: r.right, h: r.top, b: r.bottom } : null;
            };
            const lec = document.getElementById('bande-lecture');
            const barre = document.getElementById('bar-plugins');
            const jouer = document.getElementById('lecture-jouer');
            const j = jouer.getBoundingClientRect();
            const dessous = document.elementFromPoint(j.left + j.width / 2, j.top + j.height / 2);
            return {
                lec: rect(lec), enHaut: lec.classList.contains('dans-la-bande-haut'),
                barreVisible: getComputedStyle(barre).visibility !== 'hidden',
                corps: document.body.classList.contains('lecteur-loge-en-haut'),
                boite: rect(document.getElementById('classe-boite')),
                coin: rect(document.getElementById('barre-ecran')),
                jouerSousLeDoigt: !!(dessous && dessous.closest('#lecture-jouer')),
                visibles: ['lecture-prec', 'lecture-jouer', 'lecture-suiv', 'lecture-fermer']
                    .filter(id => { const b = document.getElementById(id); return b && b.offsetParent && b.getBoundingClientRect().width > 0; }),
                largeur: window.innerWidth
            };
        };
        await page.evaluate(() => {
            for (let i = 0; i < 4; i++) {
                texts.push({ id: nextId++, x: 200 + i * 60, y: 300, content: 'mot' + i, color: '#2d3436', fontSize: 30,
                    fontFamily: 'sans-serif', align: 'left', lineHeight: 36, z: globalZ++ });
                saveState();
            }
            draw();
        });
        const avant = await page.evaluate(MESURE);
        r.egal(largeur + ' px : avant lecture, la barre du haut est là', avant.barreVisible, true);
        await page.evaluate(() => ouvrirLeLecteur(true));
        await page.waitForTimeout(500);
        const ouvert = await page.evaluate(MESURE);
        const chevauche = (a, b) => !!a && !!b && a.g < b.d - 0.5 && b.g < a.d - 0.5 && a.h < b.b - 0.5 && b.h < a.b - 0.5;
        r.egal(largeur + ' px : le lecteur se loge en haut, la barre lui cède la place',
            { enHaut: ouvert.enHaut, corps: ouvert.corps, barre: ouvert.barreVisible },
            { enHaut: true, corps: true, barre: false });
        r.verifie(largeur + ' px : collé au bord haut, dans l\'écran',
            !!ouvert.lec && Math.abs(ouvert.lec.h) < 1 && ouvert.lec.g >= 0 && ouvert.lec.d <= ouvert.largeur,
            JSON.stringify(ouvert.lec));
        r.verifie(largeur + ' px : sans couvrir la boîte des classes ni le coin de l\'écran',
            !chevauche(ouvert.lec, ouvert.boite) && !chevauche(ouvert.lec, ouvert.coin),
            JSON.stringify({ lec: ouvert.lec, boite: ouvert.boite, coin: ouvert.coin }));
        r.egal(largeur + ' px : lire, reculer, avancer, fermer restent là',
            ouvert.visibles, ['lecture-prec', 'lecture-jouer', 'lecture-suiv', 'lecture-fermer']);
        r.egal(largeur + ' px : et « lire » se touche', ouvert.jouerSousLeDoigt, true);
        await page.evaluate(() => ouvrirLeLecteur(false));
        await page.waitForTimeout(400);
        const ferme = await page.evaluate(MESURE);
        r.egal(largeur + ' px : fermé, la barre du haut revient',
            { barre: ferme.barreVisible, corps: ferme.corps }, { barre: true, corps: false });
        r.verifie('aucune erreur JS (lecteur, ' + largeur + ' px)', erreurs.length === 0, erreurs.join(' | '));
        await context.close();
    }

    return r.bilan();
};
