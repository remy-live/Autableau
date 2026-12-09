// Chapitre 182 — LE TEXTE SE RETOURNE, ET SON CADRE SUIT SA TAILLE
//
//   « Le reflet vertical et horizontal du texte ne fait rien. »
//   « Quand j'écris gros puis que je diminue la taille de la police, le cadre
//     de sélection ne diminue pas. Et aussi quand j'écris gros et tire sur la
//     poignée droite, un espace incompressible se crée entre la fin du mot et
//     la poignée. »
//
// Ce chapitre garde :
//   1. que les deux miroirs de la barre de sélection retournent les LETTRES
//      d'un bloc — à l'écran comme à l'export —, sans le déplacer ni retourner
//      son cadre, et qu'un second miroir le remet à l'endroit ; qu'un lien
//      d'un mot retourné se clique là où on le voit ;
//   2. que réduire la police d'un texte entièrement sélectionné réduit le
//      BLOC, et donc sa hauteur — une partie sélectionnée, elle, reste une
//      portion ;
//   3. que la poignée de côté s'arrête au bout du plus long mot, sans vide ;
//   4. qu'une colonne tirée suit la police quand on la change.
const { creerRapport, ouvrirApp, APP_URL } = require('./harness.cjs');

async function preparer(browser, viewport) {
    const { context, page, erreurs } = await ouvrirApp(browser, { viewport });
    await page.goto(APP_URL + '?disposition=nouvelle');
    await page.waitForFunction(() => window.PluginManager && Object.keys(PluginManager.plugins).length > 50,
        { timeout: 20000 });
    await page.waitForTimeout(1200);
    await page.evaluate(() => document.querySelectorAll('#premier-ecran, #demo-invite, .modal-backdrop')
        .forEach(e => e.remove()));
    return { context, page, erreurs };
}

// Le profil de l'encre rouge d'une capture : combien de pixels rouges par
// colonne et par ligne. Un mot retourné de gauche à droite a le profil des
// colonnes à l'envers, et celui des lignes inchangé.
async function profilDeLEncre(page, png) {
    return page.evaluate(async (b64) => {
        const img = new Image();
        await new Promise(ok => { img.onload = ok; img.src = 'data:image/png;base64,' + b64; });
        const c = document.createElement('canvas');
        c.width = img.width; c.height = img.height;
        const x = c.getContext('2d');
        x.drawImage(img, 0, 0);
        const d = x.getImageData(0, 0, c.width, c.height).data;
        const cols = new Array(c.width).fill(0), lignes = new Array(c.height).fill(0);
        for (let y = 0; y < c.height; y++) {
            for (let i = 0; i < c.width; i++) {
                const k = (y * c.width + i) * 4;
                if (d[k] > 150 && d[k + 1] < 140 && d[k + 2] < 140) { cols[i]++; lignes[y]++; }
            }
        }
        return { cols, lignes };
    }, png.toString('base64'));
}

// Écart entre deux profils, rapporté à l'encre totale (0 = identiques). Le
// centre du miroir tombe entre deux pixels de la capture : on retient le
// meilleur recalage à deux pixels près, pas davantage.
function ecart(a, b) {
    let meilleur = 1;
    for (let dec = -2; dec <= 2; dec++) {
        let diff = 0, total = 0;
        for (let i = 0; i < a.length; i++) {
            const v = b[i + dec] || 0;
            diff += Math.abs(a[i] - v); total += a[i] + v;
        }
        if (total) meilleur = Math.min(meilleur, diff / total);
    }
    return meilleur;
}
const envers = (a) => a.slice().reverse();

module.exports = async function (browser) {
    const r = creerRapport('Le texte se retourne, et son cadre suit sa taille');

    // ------------------------------------------------------------------
    // 1. LE MIROIR DU TEXTE
    // ------------------------------------------------------------------
    {
        const { context, page, erreurs } = await preparer(browser, { width: 1425, height: 890 });
        // Un mot sans symétrie : « Rabc » se lit à l'envers dans un miroir.
        const boite = await page.evaluate(() => {
            texts.length = 0;
            texts.push({ id: 900, x: -150, y: -200, content: 'Rabc', color: '#e74c3c', fontSize: 60,
                fontFamily: 'sans-serif', align: 'left', lineHeight: 72, z: 1 });
            setMode('pointer');
            selectedItems = [];
            draw();
            const t = texts[0];
            return { x: Math.round(t._cachedStartX * zoom + panX), y: Math.round(t.y * zoom + panY),
                w: Math.round(t._cachedW * zoom), h: Math.round(t._cachedH * zoom) };
        });
        // Le cadre de capture est centré sur le bloc : le miroir se fait
        // autour de ce centre, le profil retourné doit donc s'y superposer.
        const clip = { x: boite.x - 20, y: boite.y - 20, width: boite.w + 40, height: boite.h + 40 };
        const capturer = async () => {
            await page.evaluate(() => { selectedItems = []; draw(); });
            await page.waitForTimeout(150);
            return profilDeLEncre(page, await page.screenshot({ clip }));
        };
        const droit = await capturer();

        const avant = await page.evaluate(() => { const b = getItemLogicalBounds('text', texts[0]); return [b.bx, b.by, b.bw, b.bh].map(Math.round); });
        await page.evaluate(() => { selectedItems = [{ type: 'text', id: 900 }]; retournerLaSelection('h'); });
        const h = await capturer();
        const apresH = await page.evaluate(() => { const b = getItemLogicalBounds('text', texts[0]); return [b.bx, b.by, b.bw, b.bh].map(Math.round); });
        const eH = { colonnes: ecart(envers(droit.cols), h.cols), lignes: ecart(droit.lignes, h.lignes),
            pasRetourne: ecart(droit.cols, h.cols) };
        r.verifie('le miroir gauche-droite retourne les lettres du bloc',
            eH.colonnes < 0.08 && eH.lignes < 0.08 && eH.pasRetourne > 0.2, JSON.stringify(eH));
        r.egal('le miroir ne déplace pas le bloc', apresH, avant);

        await page.evaluate(() => { selectedItems = [{ type: 'text', id: 900 }]; retournerLaSelection('v'); });
        const hv = await capturer();
        const eV = { colonnes: ecart(envers(droit.cols), hv.cols), lignes: ecart(envers(droit.lignes), hv.lignes) };
        r.verifie('le miroir haut-bas retourne les lettres à leur tour',
            eV.colonnes < 0.08 && eV.lignes < 0.08, JSON.stringify(eV));

        // L'export garde le retournement, mais le cadre de la bulle et
        // l'étiquette n'en sont pas : seul le groupe des lettres est retourné.
        const svg = await page.evaluate(() => {
            const s = generateSVGString({ x: -2000, y: -2000, w: 4000, h: 4000 }, false);
            const i = s.indexOf('>Rabc<');
            const avantLeMot = s.slice(0, i);
            return { echelle: /<g transform="translate\([^)]*\) scale\(-1, -1\) translate\([^)]*\)">[^]*$/.test(avantLeMot) };
        });
        r.verifie('l\'export SVG retourne les lettres comme l\'écran', svg.echelle, JSON.stringify(svg));

        // Deux fois le même miroir : le mot revient à l'endroit.
        await page.evaluate(() => { selectedItems = [{ type: 'text', id: 900 }]; retournerLaSelection('h'); retournerLaSelection('v'); });
        const retour = await capturer();
        r.verifie('un second miroir remet le mot à l\'endroit',
            ecart(droit.cols, retour.cols) < 0.02 && ecart(droit.lignes, retour.lignes) < 0.02,
            JSON.stringify({ c: ecart(droit.cols, retour.cols), l: ecart(droit.lignes, retour.lignes) }));

        // Un lien retourné se clique là où on le voit : à droite du bloc.
        const lien = await page.evaluate(() => {
            texts.length = 0;
            texts.push({ id: 901, x: -300, y: 0, content: 'https://exemple.fr et la suite du texte', color: '#e74c3c',
                fontSize: 30, fontFamily: 'sans-serif', align: 'left', lineHeight: 36, z: 1 });
            selectedItems = []; draw();
            const t = texts[0];
            const gauche = { x: t._cachedStartX + 20, y: t.y + t._cachedH / 2 };
            const droite = { x: t._cachedStartX + t._cachedW - 20, y: gauche.y };
            const avantG = !!lienSousLePoint(gauche);
            selectedItems = [{ type: 'text', id: 901 }]; retournerLaSelection('h');
            selectedItems = []; draw();
            return { avantG, apresG: !!lienSousLePoint(gauche), apresD: !!lienSousLePoint(droite) };
        });
        r.egal('le lien d\'un texte retourné se clique là où il est dessiné', lien,
            { avantG: true, apresG: false, apresD: true });
        r.verifie('aucune erreur JS (miroir)', erreurs.length === 0, erreurs.join(' | '));
        await context.close();
    }

    // ------------------------------------------------------------------
    // 2. TOUT SÉLECTIONNÉ, LE BLOC RAPETISSE
    // ------------------------------------------------------------------
    {
        const { context, page, erreurs } = await preparer(browser, { width: 1425, height: 890 });
        const ecrireGros = async () => {
            await page.evaluate(() => { texts.length = 0; reglerTailleTexte(90); setMode('text'); });
            await page.mouse.click(500, 400);
            await page.waitForTimeout(300);
            await page.keyboard.type('dfds');
        };
        const mesure = () => page.evaluate(() => {
            const t = texts[texts.length - 1];
            const b = getItemLogicalBounds('text', t);
            return { taille: t.fontSize, portion: /font-size/.test(t.content), haut: Math.round(b.bh), large: Math.round(b.bw) };
        });
        await ecrireGros();
        await page.keyboard.press('Control+a');
        await page.evaluate(() => poserLaTailleDuTexte(20));
        await page.keyboard.press('Escape');
        await page.waitForTimeout(300);
        const tout = await mesure();
        r.verifie('écrit gros, tout sélectionné puis réduit : le bloc rapetisse, cadre compris',
            tout.taille === 20 && !tout.portion && tout.haut < 30, JSON.stringify(tout));

        await ecrireGros();
        await page.keyboard.press('Shift+ArrowLeft');
        await page.keyboard.press('Shift+ArrowLeft');
        await page.evaluate(() => poserLaTailleDuTexte(20));
        await page.keyboard.press('Escape');
        await page.waitForTimeout(300);
        const partie = await mesure();
        r.verifie('une partie sélectionnée seulement reste une portion, le bloc garde sa taille',
            partie.taille === 90 && partie.portion, JSON.stringify(partie));
        r.verifie('aucune erreur JS (taille)', erreurs.length === 0, erreurs.join(' | '));
        await context.close();
    }

    // ------------------------------------------------------------------
    // 3 et 4. LA POIGNÉE ET LA COLONNE
    // ------------------------------------------------------------------
    {
        const { context, page, erreurs } = await preparer(browser, { width: 1425, height: 890 });
        const poignee = await page.evaluate(() => {
            texts.length = 0;
            texts.push({ id: 902, x: -200, y: -150, content: 'dfds', color: '#e74c3c', fontSize: 90,
                fontFamily: 'sans-serif', align: 'left', lineHeight: 109, z: 1 });
            setMode('pointer'); selectedItems = [{ type: 'text', id: 902 }]; draw();
            const t = texts[0];
            return { x: (t._cachedStartX + t._cachedW) * zoom + panX, y: (t.y + t._cachedH / 2) * zoom + panY,
                mot: t._cachedW };
        });
        await page.mouse.move(poignee.x, poignee.y);
        await page.mouse.down();
        for (let i = 1; i <= 12; i++) await page.mouse.move(poignee.x - i * 20, poignee.y);
        await page.mouse.up();
        await page.waitForTimeout(200);
        const tiree = await page.evaluate(() => {
            const t = texts[0];
            return { col: Math.round(t.colWidth), lignes: layoutTextObject(t, ctx).lines.length };
        });
        r.verifie('tirée vers la gauche, la poignée droite s\'arrête au bout du mot, sans vide ni coupure',
            tiree.lignes === 1 && tiree.col <= poignee.mot + 2, JSON.stringify({ tiree, mot: Math.round(poignee.mot) }));

        const suit = await page.evaluate(() => {
            const t = texts[0];
            t.colWidth = 270;
            activeStyle.fontSize = 90; activeStyle.lineHeight = 109;
            selectedItems = [{ type: 'text', id: 902 }];
            reglerTailleTexte(30);
            draw();
            const b = getItemLogicalBounds('text', t);
            return { col: Math.round(t.colWidth), large: Math.round(b.bw), haut: Math.round(b.bh) };
        });
        r.egal('une colonne tirée suit la police qu\'on réduit', suit, { col: 90, large: 90, haut: 36 });

        // Dans une liste, le mot commence au cran : la butée le compte, sinon
        // la colonne la plus étroite coupait le mot de la puce en morceaux.
        const liste = await page.evaluate(() => {
            const t = { id: 903, x: 0, y: 0, content: '<ul><li>dfds</li></ul>', fontSize: 60,
                fontFamily: 'sans-serif', align: 'left', lineHeight: 72 };
            const mini = largeurMiniDeColonne(t, ctx);
            return layoutTextObject(Object.assign({}, t, { colWidth: mini }), ctx).lines.length;
        });
        r.egal('dans une liste, la colonne la plus étroite garde le mot entier, retrait compris', liste, 1);

        // Et en saisie, la réglette du tiroir fait suivre la colonne aussi.
        // Une colonne dessinée de 270 px, en corps 90.
        const enSaisie = await page.evaluate(() => {
            texts.length = 0; selectedItems = [];
            reglerTailleTexte(90); setMode('text');
            ouvrirLaSaisie(null, { x: -200, y: -150 }, { largeur: 270 });
            return wysiwygText.style.display === 'block';
        });
        await page.waitForTimeout(300);
        await page.keyboard.type('dfds');
        const colAvant = await page.evaluate(() => Math.round(tempTextLogicalPos.colWidth));
        await page.evaluate(() => poserLaTailleDuTexte(30));
        await page.keyboard.press('Escape');
        await page.waitForTimeout(300);
        const colSaisie = await page.evaluate(() => Math.round(texts[0].colWidth));
        r.verifie('en saisie aussi, la colonne suit la police du tiroir', enSaisie && colAvant === 270 && colSaisie === 90,
            JSON.stringify({ enSaisie, colAvant, colSaisie }));

        // Un bloc déjà posé, rouvert : c'est sa propre colonne qui suit.
        await page.evaluate(() => {
            texts.length = 0; selectedItems = []; setMode('pointer');
            texts.push({ id: 905, x: -200, y: -150, content: 'dfds', color: '#e74c3c', fontSize: 90,
                fontFamily: 'sans-serif', align: 'left', lineHeight: 109, colWidth: 270, z: 1 });
            rouvrirLeTexte(texts[0]);
        });
        await page.waitForTimeout(300);
        await page.evaluate(() => { window.getSelection().removeAllRanges(); oublierSelectionSaisie(); poserLaTailleDuTexte(30); });
        await page.keyboard.press('Escape');
        await page.waitForTimeout(300);
        const rouvert = await page.evaluate(() => ({ taille: texts[0].fontSize, col: Math.round(texts[0].colWidth) }));
        r.egal('un bloc rouvert : sa colonne suit la police du tiroir', rouvert, { taille: 30, col: 90 });
        r.verifie('aucune erreur JS (poignée)', erreurs.length === 0, erreurs.join(' | '));
        await context.close();
    }

    return r.bilan();
};
