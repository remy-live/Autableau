// LE CACHE BLANC RESTE AVEC SA PAGE, ET LA PILE SOUS UNE IMAGE
//
//   « Lorsque j'ouvre une image par exemple, et que j'utilise le carré blanc,
//     lorsque je quitte cette image, le mode carré blanc y est à nouveau. »
//   « J'ai l'impression qu'il n'y a plus les boutons d'avant et arrière-plan. »
//
// Ce chapitre garde :
//   1. qu'en quittant le plein écran d'une image, le cache blanc s'en va : on
//      retrouve le pointeur, pas un rectangle blanc armé sur le tableau ;
//   2. que reprendre le rectangle de la colonne après le cache donne un VRAI
//      rectangle — le drapeau ne baissait qu'à un autre outil ;
//   3. que « premier plan » et « arrière-plan » sont sous une image tenue,
//      dans le menu de l'objet, puisque la barre de style s'efface alors ;
//      qu'ils agissent ; et qu'ils ne paraissent pas en double sous une forme,
//      dont la barre de style les porte déjà.
const { creerRapport, ouvrirApp, APP_URL } = require('./harness.cjs');

// Une image de quatre pixels, posée comme un fichier qu'on importe.
const PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFklEQVR4nGP8z8Dwn4GBgYGJAQoAAB0EAf9rEJ8VAAAAAElFTkSuQmCC';

module.exports = async function (browser) {
    const r = creerRapport('Le cache blanc reste avec sa page, la pile sous une image');
    const { context, page, erreurs } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
    await page.goto(APP_URL + '?disposition=nouvelle');
    await page.waitForFunction(() => !!document.getElementById('bande-bas'), { timeout: 20000 });
    await page.waitForTimeout(1500);

    const poser = (src) => page.evaluate(async (src) => {
        images.length = 0; rectangles.length = 0; selectedItems = [];
        panX = 0; panY = 0; zoom = 1;
        const img = new Image(); img.src = src;
        await new Promise(ok => { img.onload = ok; img.onerror = ok; });
        const a = { id: nextId++, x: 200, y: 150, w: 400, h: 300, cx: 0, cy: 0, cw: 2, ch: 2,
                    src, img, z: globalZ++, nomFichier: 'photo.png' };
        const b = { id: nextId++, x: 350, y: 250, w: 400, h: 300, cx: 0, cy: 0, cw: 2, ch: 2,
                    src, img, z: globalZ++, nomFichier: 'capture.png' };
        images.push(a, b);
        draw();
        return [a.id, b.id];
    }, src);

    // =====================================================================
    // 1. LE CACHE S'EN VA AVEC LA PAGE
    // =====================================================================
    const [A, B] = await poser(PIXEL);
    const ouvert = await page.evaluate((a) => {
        selectedItems = [{ type: 'image', id: a }];
        updateStyleBarContext(); majBarreDocument();
        return basculerLePleinEcranDuDocument();
    }, A);
    await page.waitForTimeout(400);
    r.verifie('l’image s’ouvre en grand', ouvert);
    const arme = await page.evaluate(async () => {
        document.getElementById('doc-outil-cache').click();
        await new Promise(ok => setTimeout(ok, 200));
        return { cache: estUnCacheBlanc(), mode };
    });
    r.egal('le cache blanc s’arme sur la page ouverte', arme, { cache: true, mode: 'rectangle' });

    const quitte = await page.evaluate(async () => {
        basculerLePleinEcranDuDocument();
        await new Promise(ok => setTimeout(ok, 300));
        return { cache: estUnCacheBlanc(), mode, enGrand: etatDuPleinEcran() };
    });
    r.egal('quitter l’image range le cache : on retrouve le pointeur',
        quitte, { cache: false, mode: 'pointer', enGrand: 0 });

    // =====================================================================
    // 2. LE RECTANGLE DE LA COLONNE EST UN VRAI RECTANGLE
    // =====================================================================
    const vrai = await page.evaluate(async (a) => {
        selectedItems = [{ type: 'image', id: a }];
        updateStyleBarContext(); majBarreDocument();
        basculerLePleinEcranDuDocument();
        await new Promise(ok => setTimeout(ok, 300));
        document.getElementById('doc-outil-cache').click();
        await new Promise(ok => setTimeout(ok, 150));
        const avant = estUnCacheBlanc();
        setMode('rectangle');                       // le rectangle de la colonne
        const apres = { cache: estUnCacheBlanc(), style: styleDuRectangle().cache || false };
        basculerLePleinEcranDuDocument();
        await new Promise(ok => setTimeout(ok, 300));
        return { avant, ...apres };
    }, A);
    r.egal('après le cache, reprendre le rectangle donne un rectangle ordinaire',
        vrai, { avant: true, cache: false, style: false });

    // Le cache garde son usage tant que la page est ouverte : le bouton le
    // relève après son propre changement d'outil.
    const toujours = await page.evaluate(async (a) => {
        selectedItems = [{ type: 'image', id: a }];
        updateStyleBarContext(); majBarreDocument();
        basculerLePleinEcranDuDocument();
        await new Promise(ok => setTimeout(ok, 300));
        document.getElementById('doc-outil-cache').click();
        await new Promise(ok => setTimeout(ok, 150));
        const s = styleDuRectangle();
        const res = { cache: estUnCacheBlanc(), blanc: s.fillColor, opaque: s.fillOpacity };
        basculerLePleinEcranDuDocument();
        await new Promise(ok => setTimeout(ok, 300));
        return res;
    }, A);
    r.egal('tant que la page est ouverte, le cache pose bien du blanc opaque',
        toujours, { cache: true, blanc: '#ffffff', opaque: 1 });

    // =====================================================================
    // 3. LA PILE SOUS UNE IMAGE TENUE
    // =====================================================================
    await page.evaluate((a) => {
        setMode('pointer');
        selectedItems = [{ type: 'image', id: a }];
        updateStyleBarContext(); majBarreDocument(); updateQuickMenu(); draw();
    }, A);
    await page.waitForTimeout(300);
    const PILE = () => {
        const v = (id) => {
            const e = document.getElementById(id);
            return !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
        };
        const z = document.querySelector('#bar-style .group-zindex');
        return { menu: v('quick-edit-menu'), devant: v('btn-quick-devant'), derriere: v('btn-quick-derriere'),
            barreDeStyle: !!z && z.getClientRects().length > 0
                && document.getElementById('bar-style').classList.contains('visible') };
    };
    const vue = await page.evaluate(PILE);
    r.egal('sous une image tenue, le menu de l’objet porte « premier plan » et « arrière-plan »',
        { menu: vue.menu, devant: vue.devant, derriere: vue.derriere }, { menu: true, devant: true, derriere: true });
    r.verifie('et la barre de style, qui les porte d’ordinaire, n’est pas là pour les montrer',
        !vue.barreDeStyle, JSON.stringify(vue));

    // L'image A est dessous ; « premier plan » la fait passer devant B.
    const zDe = (id) => page.evaluate((id) => getObjectById('image', id).z, id);
    const appuyer = async (sel) => {
        const b = await page.evaluate((s) => {
            const r = document.querySelector(s).getBoundingClientRect();
            return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        }, sel);
        await page.mouse.click(b.x, b.y);
        await page.waitForTimeout(200);
    };
    r.verifie('au départ, la photo est sous la capture', (await zDe(A)) < (await zDe(B)));
    await appuyer('#btn-quick-devant');
    r.verifie('« premier plan » la fait passer devant', (await zDe(A)) > (await zDe(B)));
    await appuyer('#btn-quick-derriere');
    r.verifie('« arrière-plan » la renvoie dessous', (await zDe(A)) < (await zDe(B)));
    r.egal('la photo reste tenue après ces deux appuis',
        await page.evaluate(() => selectedItems.map(s => s.type)), ['image']);

    // Sous une forme, la barre de style les porte : pas de doublon.
    const forme = await page.evaluate(() => {
        images.length = 0; selectedItems = [];
        const p1 = { id: nextId++, x: 300, y: 300, z: globalZ++ };
        const p2 = { id: nextId++, x: 500, y: 400, z: globalZ++ };
        points.push(p1, p2);
        const s = { id: nextId++, p1_id: p1.id, p2_id: p2.id, color: '#000', width: 3, z: globalZ++ };
        segments.push(s);
        selectedItems = [{ type: 'segment', id: s.id }];
        updateStyleBarContext(); updateQuickMenu(); draw();
        const e = document.getElementById('btn-quick-devant');
        return { menu: document.getElementById('quick-edit-menu').classList.contains('visible'),
            devant: !!e && e.getClientRects().length > 0 };
    });
    r.egal('sous un segment, le menu ne les répète pas : la barre de style les montre',
        forme, { menu: true, devant: false });

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
