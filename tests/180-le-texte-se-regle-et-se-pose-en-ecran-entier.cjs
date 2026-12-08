// Chapitre 180 — LE TEXTE SE RÈGLE ET SE POSE, MÊME EN ÉCRAN ENTIER
//
//   « Le slide de la taille ne fonctionne pas, et quand je clique sur
//     l'icône texte (quand la barre n'est pas développée) et que j'appuie sur
//     la taille, ça ouvre en dessous. »
//   « Et la barre du haut ne réapparaît pas quand on est dans le PDF plein
//     écran et qu'on est tout en haut. Et quand j'ai voulu écrire, j'ai
//     cliqué au niveau de la croix et ça a mis mon curseur au niveau du trait
//     rouge. »
//
// Quatre défauts de la nouvelle disposition, tous autour du texte. Ce
// chapitre garde :
//   1. que la réglette « Taille » de la barre du texte se tire pendant
//      qu'on écrit — la valeur suit, le texte prend la taille, et le curseur
//      reste dans le texte ; de même pour l'interligne ;
//   2. que le volet de la taille, ouvert d'une barre posée près du bas, s'ouvre
//      au-dessus et non sous la bande du bas ;
//   3. qu'en plein écran, le bord du haut rappelle la bande du haut — à la
//      souris, même un outil d'écriture en main ; jamais au stylet qui
//      survole ; et qu'elle repart quand on redescend ;
//   4. qu'un clic AU-DESSUS de la barre de style pose le texte là où l'on a
//      cliqué, et non sous la barre.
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

const tirer = async (page, rect, de, a) => {
    const [x, y, w, h] = rect;
    await page.mouse.move(x + w * de, y + h / 2);
    await page.mouse.down();
    await page.mouse.move(x + w * a, y + h / 2, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(300);
};

module.exports = async function (browser) {
    const r = creerRapport('Le texte se règle et se pose, même en écran entier');

    // ------------------------------------------------------------------
    // 1. LA RÉGLETTE DE LA TAILLE SE TIRE PENDANT QU'ON ÉCRIT
    // ------------------------------------------------------------------
    {
        const { context, page, erreurs } = await preparer(browser, { width: 1425, height: 890 });
        await page.evaluate(() => setMode('text'));
        await page.mouse.click(600, 400);
        await page.waitForTimeout(400);
        await page.keyboard.type('Bonjour');
        await page.waitForTimeout(300);
        const onglet = await page.evaluate(() => {
            const t = document.querySelector('#text-toolbar .tt-tab[data-panel="size"]').getBoundingClientRect();
            return { x: t.left + t.width / 2, y: t.top + t.height / 2 };
        });
        await page.mouse.click(onglet.x, onglet.y);
        await page.waitForTimeout(400);
        const ETAT = () => {
            const t = document.getElementById('tt-taille');
            const l = document.getElementById('tt-interligne');
            const q = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; };
            return {
                taille: t.value, nombre: document.getElementById('text-size-display-2').value,
                active: activeStyle.fontSize, interligne: l.value,
                focus: document.activeElement && document.activeElement.id,
                saisie: document.getElementById('wysiwyg-text').style.display,
                rT: q(t), rL: q(l)
            };
        };
        const avant = await page.evaluate(ETAT);
        r.egal('avant : la réglette est à 24, le curseur dans le texte',
            { taille: avant.taille, focus: avant.focus, saisie: avant.saisie },
            { taille: '24', focus: 'wysiwyg-text', saisie: 'block' });
        await page.evaluate(() => {
            window.__changes = 0;
            document.getElementById('tt-taille').addEventListener('change', () => window.__changes++);
        });
        await tirer(page, avant.rT, 0.15, 0.7);
        const apres = await page.evaluate(ETAT);
        r.verifie('on tire la réglette : la taille monte', parseInt(apres.taille, 10) > 60,
            JSON.stringify({ taille: apres.taille }));
        r.egal('le champ chiffré et le style du texte suivent la réglette',
            { nombre: apres.nombre, active: String(apres.active) },
            { nombre: apres.taille, active: apres.taille });
        r.egal('et le curseur est resté dans le texte, qui est toujours ouvert',
            { focus: apres.focus, saisie: apres.saisie }, { focus: 'wysiwyg-text', saisie: 'block' });
        r.egal('un seul « change » au lâcher', await page.evaluate(() => window.__changes), 1);
        await tirer(page, apres.rL, 0.2, 0.75);
        const lh = await page.evaluate(ETAT);
        r.verifie('l\'interligne se tire lui aussi', lh.interligne !== avant.interligne,
            JSON.stringify({ avant: avant.interligne, apres: lh.interligne }));
        // Un simple clic sur la réglette pose la valeur sous le doigt.
        await page.mouse.click(lh.rT[0] + lh.rT[2] - 2, lh.rT[1] + lh.rT[3] / 2);
        await page.waitForTimeout(300);
        const clic = await page.evaluate(ETAT);
        r.egal('un clic au bout de la réglette la pose au maximum, sans fermer le texte',
            { taille: clic.taille, focus: clic.focus }, { taille: '120', focus: 'wysiwyg-text' });
        r.verifie('aucune erreur JS (réglette)', erreurs.length === 0, erreurs.join(' | '));
        await context.close();
    }

    // ------------------------------------------------------------------
    // 2. LE VOLET DE LA TAILLE NE S'OUVRE PAS SOUS LA BANDE DU BAS
    // ------------------------------------------------------------------
    {
        const { context, page, erreurs } = await preparer(browser, { width: 1425, height: 890 });
        await page.evaluate(() => setMode('text'));
        await page.waitForTimeout(400);
        const OUVRIR = async () => {
            await page.click('#btn-taille');
            await page.waitForTimeout(400);
            return page.evaluate(() => {
                const v = document.getElementById('btn-taille').parentNode.querySelector('.reglette-volet');
                const q = v.getBoundingClientRect();
                const bb = document.getElementById('bande-bas').getBoundingClientRect();
                const s = document.getElementById('bar-style').getBoundingClientRect();
                return { ouvert: v.classList.contains('ouvert'), haut: v.classList.contains('vers-le-haut'),
                    top: q.top, bottom: q.bottom, bande: bb.top, barre: s.top };
            });
        };
        // La barre posée juste au-dessus de la bande du bas, comme sur la capture.
        await page.evaluate(() => {
            const s = document.getElementById('bar-style');
            const bb = document.getElementById('bande-bas').getBoundingClientRect();
            s.style.top = (bb.top - s.offsetHeight - 40) + 'px';
            s.style.left = '600px';
        });
        await page.waitForTimeout(200);
        const bas = await OUVRIR();
        r.egal('près du bas, le volet de la taille s\'ouvre au-dessus de la barre',
            { ouvert: bas.ouvert, haut: bas.haut }, { ouvert: true, haut: true });
        r.verifie('et il ne passe pas sous la bande du bas', bas.bottom <= bas.bande,
            JSON.stringify(bas));
        await page.click('#btn-taille');
        await page.waitForTimeout(300);
        // Plus haut, il pend sous la barre comme avant.
        await page.evaluate(() => {
            const s = document.getElementById('bar-style');
            s.style.top = '200px';
        });
        await page.waitForTimeout(200);
        const milieu = await OUVRIR();
        r.egal('au milieu de l\'écran, il pend sous la barre comme avant',
            { ouvert: milieu.ouvert, haut: milieu.haut }, { ouvert: true, haut: false });
        r.verifie('aucune erreur JS (volet)', erreurs.length === 0, erreurs.join(' | '));
        await context.close();
    }

    // ------------------------------------------------------------------
    // 3. EN PLEIN ÉCRAN, LE BORD DU HAUT RAPPELLE LA BANDE DU HAUT
    // ------------------------------------------------------------------
    {
        const { context, page, erreurs } = await preparer(browser, { width: 1425, height: 890 });
        const VU = () => {
            const h = document.getElementById('bande-haut').getBoundingClientRect();
            return { plein: !!document.fullscreenElement, vue: h.bottom > 1 && h.top > -1 };
        };
        await page.evaluate(() => setMode('pointer'));
        await page.click('#btn-ecran-plein');
        await page.waitForTimeout(800);
        r.egal('en plein écran, la bande du haut s\'efface', await page.evaluate(VU), { plein: true, vue: false });
        await page.mouse.move(700, 300);
        await page.mouse.move(700, 4, { steps: 5 });
        await page.waitForTimeout(500);
        r.egal('la souris au bord du haut la rappelle', await page.evaluate(VU), { plein: true, vue: true });
        await page.mouse.move(700, 60, { steps: 3 });
        await page.waitForTimeout(400);
        r.egal('elle reste quand on descend juste sous elle pour s\'en servir',
            (await page.evaluate(VU)).vue, true);
        await page.mouse.move(700, 300, { steps: 5 });
        await page.waitForTimeout(500);
        r.egal('elle repart quand on redescend franchement', (await page.evaluate(VU)).vue, false);
        // Le crayon en main, à la souris : l'extrême bord seulement.
        await page.evaluate(() => setMode('pen'));
        await page.mouse.move(700, 10, { steps: 5 });
        await page.waitForTimeout(400);
        r.egal('le crayon en main, à 10 px du bord : rien ne descend', (await page.evaluate(VU)).vue, false);
        await page.mouse.move(700, 1, { steps: 3 });
        await page.waitForTimeout(400);
        r.egal('le crayon en main, la souris tout au bord : la bande revient', (await page.evaluate(VU)).vue, true);
        await page.mouse.move(700, 300, { steps: 5 });
        await page.waitForTimeout(400);
        // Un stylet qui survole le haut pour y écrire ne la fait pas descendre.
        await page.evaluate(() => {
            document.getElementById('board').dispatchEvent(new PointerEvent('pointermove',
                { bubbles: true, clientX: 700, clientY: 0, pointerType: 'pen', buttons: 0 }));
        });
        await page.waitForTimeout(400);
        r.egal('un stylet qui survole le bord, outil d\'écriture en main : rien', (await page.evaluate(VU)).vue, false);
        await page.evaluate(() => setMode('pointer'));
        await page.mouse.move(700, 2, { steps: 3 });
        await page.waitForTimeout(300);
        await page.evaluate(() => document.exitFullscreen());
        await page.waitForTimeout(800);
        r.egal('à la sortie du plein écran, plus de rappel en suspens',
            await page.evaluate(() => document.body.classList.contains('bande-haut-rappelee')), false);
        r.verifie('aucune erreur JS (bord du haut)', erreurs.length === 0, erreurs.join(' | '));
        await context.close();
    }

    // ------------------------------------------------------------------
    // 4. LE TEXTE SE POSE AU-DESSUS DE LA BARRE QUAND ON Y CLIQUE
    // ------------------------------------------------------------------
    {
        const { context, page, erreurs } = await preparer(browser, { width: 1000, height: 650 });
        await page.evaluate(() => setMode('text'));
        await page.waitForTimeout(400);
        const barre = await page.evaluate(() => {
            const s = document.getElementById('bar-style').getBoundingClientRect();
            return { top: s.top, bottom: s.bottom, left: s.left, right: s.right };
        });
        r.verifie('la barre de style flotte sous le haut de l\'écran', barre.top > 100,
            JSON.stringify(barre));
        // On clique à côté de la barre, jamais sur elle : c'est la hauteur qui
        // compte ici, pas la barre elle-même.
        const x = barre.left > 120 ? barre.left - 60 : barre.right + 60;
        const poser = async (y) => {
            await page.mouse.click(x, y);
            await page.waitForTimeout(500);
            const t = await page.evaluate(() => {
                const w = document.getElementById('wysiwyg-text');
                return { vue: w.style.display, top: w.getBoundingClientRect().top,
                    bande: document.getElementById('bande-haut').getBoundingClientRect().bottom };
            });
            await page.keyboard.press('Escape');
            await page.waitForTimeout(300);
            return t;
        };
        const haut = await poser(60);
        r.verifie('un clic à 60 px, au-dessus de la barre : le texte s\'ouvre là, pas sous la barre',
            haut.vue === 'block' && haut.top < barre.top && Math.abs(haut.top - 60) < 30,
            JSON.stringify({ haut, barre }));
        r.verifie('et il ne passe pas sous la bande du haut', haut.top >= haut.bande, JSON.stringify(haut));
        const dessous = await poser(barre.top + 10);
        r.verifie('un clic DANS la hauteur de la barre pose toujours le texte sous elle',
            dessous.vue === 'block' && dessous.top >= barre.bottom, JSON.stringify({ dessous, barre }));
        r.verifie('aucune erreur JS (texte posé)', erreurs.length === 0, erreurs.join(' | '));
        await context.close();
    }

    return r.bilan();
};
