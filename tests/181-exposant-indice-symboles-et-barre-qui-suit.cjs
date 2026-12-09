// Chapitre 181 — EXPOSANT, INDICE, SYMBOLES, ET LA BARRE QUI SUIT TOUT ENTIÈRE
//
//   « Pour le texte, dans les caractères spéciaux, il n'y a pas le symbole
//     perpendiculaire. Est-ce que j'en oublie d'autres ? Et j'aimerais pouvoir
//     écrire en indice ou exposant facilement. »
//   « Quand on met "rendre la barre au texte" (et donc qu'elle suit le
//     texte), seule une partie de la barre le suit. »
//
// Ce chapitre garde :
//   1. que le tiroir des symboles a la géométrie (⊥, ∥, le prime) et le grec,
//      et qu'un clic les écrit ;
//   2. qu'on passe en exposant et en indice d'un bouton ou de Ctrl + . et
//      Ctrl + , — et qu'on en ressort de la même façon ; que le bouton dit
//      s'il est enfoncé ;
//   3. que le tableau dessine l'exposant et l'indice LÀ OÙ la boîte de saisie
//      les montrait, sans ouvrir la ligne ; et que l'export SVG les décale ;
//   4. qu'un bloc tenu se met en exposant d'un clic, sans rouvrir la saisie ;
//   5. que la barre rendue au texte le suit TOUT ENTIÈRE — couleur, opacité,
//      taille avec le gras et les puces —, en saisie comme sur un bloc tenu,
//      sans repousser le texte, en laissant libre la poignée de rotation, et
//      qu'elle revient en haut quand on lâche le texte.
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

// Les lignes du haut et du bas où il y a de l'encre rouge, dans une capture.
async function bornesDeLEncre(page, png) {
    return page.evaluate(async (b64) => {
        const img = new Image();
        await new Promise(ok => { img.onload = ok; img.src = 'data:image/png;base64,' + b64; });
        const c = document.createElement('canvas');
        c.width = img.width; c.height = img.height;
        const x = c.getContext('2d');
        x.drawImage(img, 0, 0);
        const d = x.getImageData(0, 0, c.width, c.height).data;
        let haut = -1, bas = -1, gauche = c.width, droite = -1;
        for (let y = 0; y < c.height; y++) {
            for (let i = 0; i < c.width; i++) {
                const k = (y * c.width + i) * 4;
                if (d[k] > 150 && d[k + 1] < 140 && d[k + 2] < 140) {
                    if (haut < 0) haut = y;
                    bas = y;
                    gauche = Math.min(gauche, i); droite = Math.max(droite, i);
                }
            }
        }
        return { haut, bas, gauche, droite };
    }, png.toString('base64'));
}

module.exports = async function (browser) {
    const r = creerRapport('Exposant, indice, symboles, et la barre qui suit tout entière');

    // ------------------------------------------------------------------
    // 1 à 4. LES SYMBOLES, L'EXPOSANT ET L'INDICE
    // ------------------------------------------------------------------
    {
        const { context, page, erreurs } = await preparer(browser, { width: 1425, height: 890 });
        await page.evaluate(() => { basculerLAncrageDuTexte(true); activeStyle.fontSize = 48; setMode('text'); });
        await page.mouse.click(400, 400);
        await page.waitForTimeout(400);

        // 1. Les symboles.
        const presents = await page.evaluate(() => ['⊥', '∥', '′', '∠', 'α', 'Δ', '⇔', '↗']
            .filter(c => document.querySelector(`#text-toolbar .tt-symb[data-symbole="${c}"]`)));
        r.egal('le tiroir a la perpendiculaire, le parallèle, le prime, l\'angle, le grec, ⇔ et les flèches de variation',
            presents, ['⊥', '∥', '′', '∠', 'α', 'Δ', '⇔', '↗']);
        await page.keyboard.type('(d) ');
        await page.click('#text-toolbar .tt-tab[data-panel="symb"]');
        await page.waitForTimeout(300);
        const tiroir = await page.evaluate(() => {
            const p = document.querySelector('#text-toolbar .tt-panel[data-panel="symb"]').getBoundingClientRect();
            return { haut: p.top, bas: p.bottom };
        });
        r.verifie('le tiroir des symboles tient dans l\'écran', tiroir.haut >= 0 && tiroir.bas <= 890,
            JSON.stringify(tiroir));
        await page.click('#text-toolbar .tt-symb[data-symbole="⊥"]');
        await page.waitForTimeout(200);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(300);
        r.verifie('un clic sur ⊥ l\'écrit dans le texte',
            await page.evaluate(() => texts.some(t => /\(d\) ⊥/.test(t.content))),
            await page.evaluate(() => JSON.stringify(texts.map(t => t.content))));
        await page.evaluate(() => { texts.length = 0; selectedItems = []; setMode('text'); draw(); });

        // 2. L'exposant et l'indice, au clavier et au bouton.
        await page.mouse.click(400, 400);
        await page.waitForTimeout(400);
        await page.keyboard.type('Aire 12 m');
        await page.keyboard.press('Control+.');
        await page.keyboard.type('2');
        const enfonce = await page.evaluate(() =>
            document.querySelector('#text-toolbar [data-command="superscript"]').classList.contains('active'));
        r.egal('Ctrl + . passe en exposant, et le bouton x² le dit', enfonce, true);
        await page.keyboard.press('Control+.');
        await page.keyboard.type(' H');
        r.egal('Ctrl + . en ressort : le bouton se relève',
            await page.evaluate(() =>
                document.querySelector('#text-toolbar [data-command="superscript"]').classList.contains('active')),
            false);
        await page.click('#text-toolbar [data-command="subscript"]');
        await page.keyboard.type('2');
        await page.click('#text-toolbar [data-command="subscript"]');
        await page.keyboard.type('O');
        await page.waitForTimeout(200);
        const html = await page.evaluate(() => document.getElementById('wysiwyg-text').innerHTML);
        r.verifie('le texte porte m<sup>2</sup> et H<sub>2</sub>O, et rien d\'autre en petit',
            /m<sup>2<\/sup> H<sub>2<\/sub>O$/.test(html), html);

        // 3. Le tableau le dessine où la saisie le montrait, sans ouvrir la ligne.
        // La même ligne sans ses petits caractères, dans la boîte : la hauteur
        // ne doit pas changer pour eux.
        const hauteurs = await page.evaluate(() => {
            const w = document.getElementById('wysiwyg-text');
            const avec = w.getBoundingClientRect().height;
            // Dans la VRAIE boîte : un clone perd sa feuille de style avec son id.
            const html = w.innerHTML;
            w.innerHTML = html.replace(/<\/?su[pb]>/g, '');
            const sans = w.getBoundingClientRect().height;
            w.innerHTML = html;
            return { avec, sans };
        });
        const zone = { x: 360, y: 340, width: 700, height: 140 };
        const avant = await bornesDeLEncre(page, await page.screenshot({ clip: zone }));
        await page.keyboard.press('Escape');
        await page.waitForTimeout(400);
        await page.mouse.click(1000, 750);
        await page.waitForTimeout(400);
        const apres = await bornesDeLEncre(page, await page.screenshot({ clip: zone }));
        r.verifie('posé, l\'exposant monte au même endroit qu\'en saisie (haut de l\'encre à 2 px près)',
            Math.abs(avant.haut - apres.haut) <= 2, JSON.stringify({ avant, apres }));
        r.verifie('posé, l\'indice descend au même endroit qu\'en saisie (bas de l\'encre à 2 px près)',
            Math.abs(avant.bas - apres.bas) <= 2, JSON.stringify({ avant, apres }));
        const mise = await page.evaluate(() => {
            const t = texts[texts.length - 1];
            const L = layoutTextObject(t, document.createElement('canvas').getContext('2d'));
            const segs = L.lines[0].segs.filter(s => s.text === '2');
            const nu = layoutTextObject({ ...t, content: t.content.replace(/<\/?su[pb]>/g, '') },
                document.createElement('canvas').getContext('2d'));
            return { lignes: L.lines.length, hauteur: L.height, hauteurSans: nu.height,
                decales: segs.map(s => Math.round(s.style.decale)),
                tailles: segs.map(s => Math.round(s.style.fontSize)) };
        });
        r.egal('les deux « 2 » sont petits (0,65) : l\'un monte d\'un tiers, l\'autre descend d\'un cinquième',
            { decales: mise.decales, tailles: mise.tailles }, { decales: [-16, 10], tailles: [31, 31] });
        r.verifie('et la ligne ne s\'ouvre pas pour eux, ni dans la boîte ni sur le tableau',
            mise.lignes === 1 && Math.abs(mise.hauteur - mise.hauteurSans) <= 0.5
                && Math.abs(hauteurs.avec - hauteurs.sans) <= 0.5,
            JSON.stringify({ mise, hauteurs }));
        const svg = await page.evaluate(() => generateSVGString({ x: 0, y: 0, w: 3000, h: 3000 }, false));
        r.verifie('l\'export SVG monte l\'exposant puis redescend (dy)',
            /font-size="[\d.]+px" dy="-16">2<\/tspan><tspan[^>]* dy="16">/.test(svg),
            (svg.match(/<tspan[^>]*dy=[^>]*>[^<]*/g) || []).join(' | '));

        // 4. Un bloc tenu se met en exposant d'un clic.
        await page.evaluate(() => {
            texts.length = 0;
            texts.push({ id: 900, x: 300, y: 500, content: 'n', color: '#e74c3c', fontSize: 30,
                fontFamily: 'sans-serif', align: 'left', lineHeight: 36, z: 1 });
            setMode('pointer');                       // vide la sélection : on tient APRÈS
            selectedItems = [{ type: 'text', id: 900 }];
            updateStyleBarContext(); draw();
            if (typeof updateTextToolbarPosition === 'function') updateTextToolbarPosition();
        });
        await page.waitForTimeout(300);
        await page.evaluate(() => document.querySelector('#text-toolbar [data-command="superscript"]').click());
        await page.waitForTimeout(200);
        r.egal('sur un bloc tenu, x² met tout le bloc en exposant',
            await page.evaluate(() => texts[0].content), '<sup>n</sup>');
        await page.evaluate(() => document.querySelector('#text-toolbar [data-command="subscript"]').click());
        await page.waitForTimeout(200);
        r.egal('et x₂ le fait passer en indice, sans garder l\'exposant',
            await page.evaluate(() => texts[0].content), '<sub>n</sub>');

        r.verifie('aucune erreur JS (exposant)', erreurs.length === 0, erreurs.join(' | '));
        await context.close();
    }

    // ------------------------------------------------------------------
    // 5. LA BARRE RENDUE AU TEXTE LE SUIT TOUT ENTIÈRE
    // ------------------------------------------------------------------
    {
        const { context, page, erreurs } = await preparer(browser, { width: 1280, height: 760 });
        const ETAT = () => {
            const s = document.getElementById('bar-style');
            const r = s.getBoundingClientRect();
            const vu = (id) => { const e = document.getElementById(id); return !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 2 && s.contains(e); };
            const w = document.getElementById('wysiwyg-text');
            return {
                visible: s.classList.contains('visible') && parseFloat(getComputedStyle(s).opacity) > 0.5,
                haut: r.top, bas: r.bottom, gauche: r.left, droite: r.right,
                texteDedans: document.getElementById('text-toolbar').parentNode === s,
                opacite: vu('stamp-opacity-box'), gras: !!s.querySelector('[data-command="bold"]'),
                saisie: w.style.display === 'block' ? w.getBoundingClientRect().top : null
            };
        };
        await page.evaluate(() => { basculerLAncrageDuTexte(false); setMode('text'); });
        await page.waitForTimeout(300);
        await page.mouse.click(700, 450);
        await page.waitForTimeout(400);
        const ouverte = await page.evaluate(ETAT);
        await page.keyboard.type('Bonjour la classe');
        await page.waitForTimeout(300);
        const ecrit = await page.evaluate(ETAT);
        r.egal('en saisie, toute la barre est là : la barre du texte loge dans la barre de style, avec l\'opacité',
            { visible: ecrit.visible, texteDedans: ecrit.texteDedans, opacite: ecrit.opacite, gras: ecrit.gras },
            { visible: true, texteDedans: true, opacite: true, gras: true });
        r.verifie('et elle est posée juste au-dessus de ce qu\'on écrit',
            ecrit.bas <= ecrit.saisie && ecrit.saisie - ecrit.bas < 30, JSON.stringify(ecrit));
        r.verifie('le texte n\'a pas bougé pour lui faire place', Math.abs(ecrit.saisie - ouverte.saisie) <= 1,
            JSON.stringify({ ouverte: ouverte.saisie, ecrit: ecrit.saisie }));
        await page.keyboard.press('Escape');
        await page.waitForTimeout(300);
        await page.evaluate(() => setMode('pointer'));
        await page.mouse.click(740, 455);
        await page.waitForTimeout(500);
        const tenu = await page.evaluate(() => {
            const etat = (() => {
                const s = document.getElementById('bar-style');
                const r = s.getBoundingClientRect();
                return { haut: r.top, bas: r.bottom, visible: s.classList.contains('visible'),
                    couleur: getComputedStyle(document.getElementById('btn-color-popover')).display !== 'none',
                    texteDedans: document.getElementById('text-toolbar').parentNode === s };
            })();
            const t = texts[texts.length - 1];
            const b = boiteDuTexte(t);
            return { ...etat, sel: selectedItems.length, blocHaut: b.y * zoom + panY };
        });
        r.egal('un bloc tenu : la barre entière vient avec lui, pastille de couleur comprise',
            { sel: tenu.sel, visible: tenu.visible, couleur: tenu.couleur, texteDedans: tenu.texteDedans },
            { sel: 1, visible: true, couleur: true, texteDedans: true });
        r.verifie('au-dessus du bloc, en laissant libre sa poignée de rotation (≥ 30 px)',
            tenu.bas <= tenu.blocHaut - 30 && tenu.blocHaut - tenu.bas < 70, JSON.stringify(tenu));
        // On déplace le bloc : la barre le suit.
        await page.mouse.move(760, 458);
        await page.mouse.down();
        await page.mouse.move(560, 600, { steps: 10 });
        await page.mouse.up();
        await page.waitForTimeout(400);
        const deplace = await page.evaluate(() => {
            const s = document.getElementById('bar-style').getBoundingClientRect();
            const b = boiteDuTexte(texts[texts.length - 1]);
            return { bas: s.bottom, blocHaut: b.y * zoom + panY };
        });
        r.verifie('on déplace le bloc : la barre le suit',
            deplace.bas <= deplace.blocHaut - 30 && deplace.blocHaut - deplace.bas < 70, JSON.stringify(deplace));
        // On lâche, on prend le crayon : la barre revient en haut.
        await page.mouse.click(300, 650);
        await page.waitForTimeout(300);
        await page.evaluate(() => setMode('freehand'));
        await page.waitForTimeout(300);
        const crayon = await page.evaluate(() => {
            const s = document.getElementById('bar-style');
            return { haut: Math.round(s.getBoundingClientRect().top), suit: s.dataset.suitLeTexte || '' };
        });
        r.verifie('le texte lâché, la barre du crayon est revenue en haut', crayon.haut < 200 && crayon.suit === '',
            JSON.stringify(crayon));
        // TOUT EN HAUT DE L'ÉCRAN, la barre posée au-dessus du texte est dans
        // le tiers du haut, là où l'on cherche les barres qui cachent la
        // saisie. Elle ne doit pas compter : elle la repousserait, puis la
        // suivrait, et ainsi de suite.
        await page.evaluate(() => setMode('text'));
        await page.mouse.click(700, 225);
        await page.waitForTimeout(400);
        await page.keyboard.type('Titre');
        await page.waitForTimeout(200);
        const enHautDeLEcran = await page.evaluate(() => {
            const w = document.getElementById('wysiwyg-text');
            const avant = w.getBoundingClientRect().top;
            const bouge = degagerLaSaisie();
            const s = document.getElementById('bar-style').getBoundingClientRect();
            return { avant, bouge, apres: w.getBoundingClientRect().top, barreBas: s.bottom, barreHaut: s.top };
        });
        r.verifie('près du haut, la barre au-dessus du texte ne le repousse pas',
            enHautDeLEcran.bouge === false && enHautDeLEcran.barreHaut < 760 / 3
                && enHautDeLEcran.barreBas <= enHautDeLEcran.avant,
            JSON.stringify(enHautDeLEcran));
        await page.keyboard.press('Escape');
        await page.waitForTimeout(300);
        // Rangée en haut, rien ne change : la barre ne suit pas le texte.
        await page.evaluate(() => { basculerLAncrageDuTexte(true); setMode('text'); });
        await page.mouse.click(700, 450);
        await page.waitForTimeout(400);
        await page.keyboard.type('Ici');
        const enHaut = await page.evaluate(() => {
            const s = document.getElementById('bar-style');
            return { haut: Math.round(s.getBoundingClientRect().top), suit: s.dataset.suitLeTexte || '' };
        });
        r.verifie('rangée en haut, la barre reste en haut pendant qu\'on écrit', enHaut.haut < 200 && enHaut.suit === '',
            JSON.stringify(enHaut));
        r.verifie('aucune erreur JS (barre qui suit)', erreurs.length === 0, erreurs.join(' | '));
        await context.close();
    }

    return r.bilan();
};
