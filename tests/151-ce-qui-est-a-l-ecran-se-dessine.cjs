// CE QUI EST À L'ÉCRAN SE DESSINE — LE TABLEAU QUI S'EFFAÇAIT EN SE DÉPLAÇANT
//
//   « Malgré avoir actualisé la page en maintenant la touche Maj enfoncée,
//     le bug s'est malheureusement reproduit. »
//
//   « Ce que tu peux essayer de faire, c'est placer une image, écrire
//     beaucoup, essayer de déplacer un peu l'écran et voir si ça disparaît. »
//
// ─────────────────────────────────────────────────────────────────────────
// CE QUE LES DEUX VIDÉOS MONTRENT
//
// Un tableau couvert d'écriture. On le déplace, et il se vide : des lettres
// entières partent, les « + » perdent leur barre horizontale et gardent la
// verticale, il ne reste que quelques traits épars — et les DERNIERS écrits.
// On déplace encore : tout revient. Rien n'est perdu, mais devant la classe
// le tableau a l'air de s'effacer seul.
//
// J'avais cherché du côté de l'encre accrochée aux pages de PDF, à tort, et
// réclamé le fichier de la séance. La cause était dans le tri qui choisit ce
// qu'on dessine — un arbre de quadrants, voir « objetsDansLaVue » : un étage
// de l'arbre qui portait plus de seize traits À CHEVAL sur sa ligne de coupe
// se redécoupait à chaque nouveau trait à cheval, et refaire ses quatre
// quarts jetait tout ce qu'ils contenaient. Restaient les traits à cheval,
// et ceux rangés APRÈS le dernier redécoupage — les derniers écrits. Une
// rangée d'écriture qui passe sur le milieu de l'écran suffit ; d'où le
// déplacement. L'arbre est parti : une boucle le remplace.
//
// CE CHAPITRE REFAIT LE GESTE : il écrit, il déplace l'écran pas à pas pour
// que chaque rangée traverse chaque ligne de coupe, et il regarde LES PIXELS
// — pas seulement la liste de ce que le tri retient. C'est ce que la
// collègue regardait.
//
// ─────────────────────────────────────────────────────────────────────────
// ET CE QUE LA RECHERCHE A TROUVÉ À CÔTÉ
//
// Le même tri ne connaissait pas les formes : il lisait les polygones, les
// courbes et les arcs comme des traits de crayon, leur trouvait une boîte
// infinie, et les envoyait dans le dernier coin de l'arbre — hors de la vue
// dès qu'il y en avait dix-sept. Une droite n'existait pour lui qu'entre ses
// deux points. Un paragraphe avait la hauteur d'une ligne. Un trait épais
// n'avait pas d'épaisseur.
//
// LA RÈGLE GARDÉE ICI : DANS LE DOUTE, ON DESSINE. Et, pour qu'elle ne
// devienne pas « on dessine tout », un contrôle vérifie que mille traits
// loin de l'écran ne sont toujours pas peints.
//
// CE CHAPITRE A ÉTÉ JOUÉ CONTRE L'ANCIEN CODE avant d'être joué contre le
// nouveau : c'est le seul sabotage qui vaille pour un défaut qu'on vient de
// retirer avec le meuble qui le portait.
// ─────────────────────────────────────────────────────────────────────────
const { creerRapport, ouvrirApp, tableauVierge } = require('./harness.cjs');

const ROUGE = '#d63031';

// LES MESURES VIVENT DANS LA PAGE. Tout rend une valeur, même quand le
// dessin plante : un contrôle doit TOMBER en nommant ce qui manque.
const OUTILS = () => {
    const vue = () => ({
        x: -panX / zoom, y: -panY / zoom,
        w: canvas.width / zoom, h: canvas.height / zoom
    });
    const peindre = () => { try { draw(); return ''; } catch (e) { return String(e && e.message || e); } };
    // La couleur d'un point du TABLEAU, lue sur le canevas tel qu'il est peint.
    const pixel = (lx, ly) => {
        const k = canvas.width / canvas.getBoundingClientRect().width;
        const px = Math.round((lx * zoom + panX) * k), py = Math.round((ly * zoom + panY) * k);
        if (px < 0 || py < 0 || px >= canvas.width || py >= canvas.height) return null;
        const d = ctx.getImageData(px, py, 1, 1).data;
        return [d[0], d[1], d[2]];
    };
    const estRouge = (c) => !!c && c[0] > 150 && c[1] < 130 && c[2] < 130;
    // Ce que le dernier dessin a retenu. Aucun pixel ne peut dire qu'un
    // trait hors de l'écran n'a PAS été peint : c'est la seule mesure qui
    // regarde dans le code, et elle ne sert qu'à cela et à compter.
    const retenus = () => (typeof objetsRetenus !== 'undefined' && objetsRetenus) ? objetsRetenus : [];
    const parType = () => {
        const n = {};
        retenus().forEach(o => { n[o.type] = (n[o.type] || 0) + 1; });
        return n;
    };
    // UN TRAIT DROIT DE TROIS POINTS : son milieu est sur le trait, quel que
    // soit le lissage. C'est là qu'on ira lire l'encre.
    const trait = (x1, y1, x2, y2, largeur, couleur) => {
        const t = { id: nextId++, color: couleur || '#d63031', width: largeur || 4, dash: [], z: globalZ++,
                    points: [{ x: x1, y: y1 }, { x: (x1 + x2) / 2, y: (y1 + y2) / 2 }, { x: x2, y: y2 }] };
        freehands.push(t);
        return t;
    };
    // TOUS LES TRAITS QUI TOUCHENT LA VUE, comptés à la main — sans arbre,
    // sans quart : une boucle. C'est l'étalon contre lequel on juge le tri.
    const bilan = () => {
        const erreur = peindre();
        const v = vue();
        const vus = new Set(retenus().filter(o => o.type === 'freehand').map(o => o.id));
        let dansLaVue = 0, oublies = 0, lisibles = 0, sansEncre = 0;
        freehands.forEach(f => {
            const xs = f.points.map(p => p.x), ys = f.points.map(p => p.y);
            const g = Math.min(...xs), d = Math.max(...xs), h = Math.min(...ys), b = Math.max(...ys);
            if (d < v.x || g > v.x + v.w || b < v.y || h > v.y + v.h) return;
            dansLaVue++;
            if (!vus.has(f.id)) oublies++;
            // Et l'encre : le milieu du trait, s'il est franchement à l'écran.
            const m = f.points[1];
            if (m.x > v.x + 4 && m.x < v.x + v.w - 4 && m.y > v.y + 4 && m.y < v.y + v.h - 4) {
                lisibles++;
                if (!estRouge(pixel(m.x, m.y))) sansEncre++;
            }
        });
        return { erreur, dansLaVue, oublies, lisibles, sansEncre };
    };
    window.__q = { vue, peindre, pixel, estRouge, retenus, parType, trait, bilan };
};

module.exports = async function (browser) {
    const r = creerRapport('Ce qui est à l\'écran se dessine');
    const { context, page, erreurs } = await ouvrirApp(browser,
        { viewport: { width: 1280, height: 800 } });
    await page.waitForTimeout(800);
    await tableauVierge(page);
    await page.evaluate(OUTILS);
    const cadrer = (x, y, z) => page.evaluate(([x, y, z]) => { panX = x; panY = y; zoom = z; }, [x, y, z]);

    // =====================================================================
    // 1. LA RANGÉE DE « + » — UNE IMAGE, DE L'ÉCRITURE, LE MILIEU DE L'ÉCRAN
    // =====================================================================
    //
    // Le plus petit tableau qui montre le défaut. Vingt « + » écrits à
    // mi-hauteur : la barre verticale coupe la ligne du milieu, la barre
    // horizontale est juste au-dessus. Avant correction : au dix-septième,
    // les dix-sept barres horizontales partaient, et l'image avec elles.
    await cadrer(0, 0, 1);
    const rangee = await page.evaluate(() => {
        const q = window.__q;
        const c = document.createElement('canvas'); c.width = 300; c.height = 200;
        const g = c.getContext('2d'); g.fillStyle = '#0984e3'; g.fillRect(0, 0, 300, 200);
        const src = c.toDataURL();
        const im = new Image(); im.src = src; imageCache[src] = im;
        images.push({ id: nextId++, src, x: 80, y: 60, w: 300, h: 200, cx: 0, cy: 0, cw: 300, ch: 200, z: globalZ++ });
        const mi = q.vue().h / 2;
        const barres = [];
        for (let i = 0; i < 20; i++) {
            const x = 80 + i * 40;
            q.trait(x - 10, mi - 6, x + 10, mi - 6);     // la barre horizontale, au-dessus du milieu
            q.trait(x, mi - 18, x, mi + 6);              // la verticale, qui le coupe
            barres.push({ h: [x - 6, mi - 6], v: [x, mi - 14] });
        }
        return { mi, barres };
    });
    await page.waitForTimeout(300);     // l'image finit de se charger
    const lire = () => page.evaluate((barres) => {
        const q = window.__q;
        const erreur = q.peindre();
        const bleu = q.pixel(120, 100);
        return {
            erreur,
            horizontales: barres.filter(b => q.estRouge(q.pixel(b.h[0], b.h[1]))).length,
            verticales: barres.filter(b => q.estRouge(q.pixel(b.v[0], b.v[1]))).length,
            image: !!bleu && bleu[2] > 180 && bleu[0] < 60,
            retenus: q.parType()
        };
    }, rangee.barres);

    const posee = await lire();
    r.egal('le dessin ne plante pas', posee.erreur, '');
    r.egal('vingt « + » sur la ligne du milieu : les vingt barres verticales sont là', posee.verticales, 20);
    r.egal('et les vingt barres horizontales aussi', posee.horizontales, 20);
    r.egal('l\'image posée à côté est toujours peinte', posee.image, true);
    r.egal('le tri a tout retenu : quarante traits, une image',
        [posee.retenus.freehand || 0, posee.retenus.image || 0], [40, 1]);

    // « ESSAYER DE DÉPLACER UN PEU L'ÉCRAN ET VOIR SI ÇA DISPARAÎT. » On le
    // déplace d'un pixel à la fois autour de la ligne : c'est à un pixel près
    // que la barre horizontale passe d'un côté ou de l'autre de la coupe.
    let pireH = 20, pireV = 20, imagePerdue = 0;
    for (let dy = -12; dy <= 12; dy++) {
        await cadrer(0, dy, 1);
        const vu = await lire();
        pireH = Math.min(pireH, vu.horizontales);
        pireV = Math.min(pireV, vu.verticales);
        if (!vu.image) imagePerdue++;
    }
    r.egal('déplacé pixel par pixel de part et d\'autre : jamais une barre horizontale ne manque', pireH, 20);
    r.egal('ni une verticale', pireV, 20);
    r.egal('ni l\'image', imagePerdue, 0);

    // =====================================================================
    // 2. LA VIDÉO : QUATRE RANGÉES D'ÉCRITURE, ET L'ÉCRAN QU'ON PROMÈNE
    // =====================================================================
    //
    // L'alphabet, puis les nombres : deux cent huit traits, comme sur la
    // vidéo. Puis on promène la vue — de côté, de haut en bas, à trois
    // grossissements — de sorte que chaque rangée traverse le milieu de
    // l'écran, son quart, son huitième. À chaque pas, on compare ce que le
    // tri retient à ce qu'une simple boucle trouve dans la vue, et on lit
    // l'encre au milieu de chaque trait.
    await tableauVierge(page);
    await page.evaluate(OUTILS);
    await page.evaluate(() => {
        const q = window.__q;
        for (let ligne = 0; ligne < 4; ligne++) {
            for (let i = 0; i < 26; i++) {
                const x = 60 + i * 44 + (ligne % 2) * 9, y = 120 + ligne * 95;
                q.trait(x, y - 16, x, y + 16);              // un jambage
                q.trait(x - 11, y + 3, x + 11, y + 3);      // une barre
            }
        }
    });
    let pas = 0, dansLaVue = 0, oublies = 0, lisibles = 0, sansEncre = 0, plantes = 0;
    let pire = { oublies: 0, cadre: '' };
    for (const z of [1, 1.6, 0.75]) {
        for (let k = 0; k < 34; k++) {
            const x = -130 + k * 11, y = -210 + k * 13;
            await cadrer(x, y, z);
            const b = await page.evaluate(() => window.__q.bilan());
            pas++;
            if (b.erreur) plantes++;
            dansLaVue += b.dansLaVue; oublies += b.oublies;
            lisibles += b.lisibles; sansEncre += b.sansEncre;
            if (b.oublies > pire.oublies) pire = { oublies: b.oublies, cadre: 'pan ' + x + ',' + y + ' ×' + z };
        }
    }
    r.egal('le dessin n\'a planté à aucun cadrage', plantes, 0);
    // On s'assure que l'épreuve en est une : si la promenade ne montrait
    // presque rien, « aucun oubli » ne voudrait rien dire.
    r.verifie('cent deux cadrages, et des traits plein la vue',
        pas === 102 && dansLaVue > 8000 && lisibles > 6000,
        pas + ' cadrages, ' + dansLaVue + ' traits vus, ' + lisibles + ' lus');
    r.egal('aucun trait qui touche la vue n\'est oublié par le tri', oublies, 0);
    r.verifie('(le pire cadrage, s\'il y en a un)', pire.oublies === 0,
        pire.oublies + ' oubliés à ' + pire.cadre);
    r.egal('et l\'encre est là, au milieu de chacun', sansEncre, 0);

    // =====================================================================
    // 3. … MAIS ON NE DESSINE PAS TOUT
    // =====================================================================
    //
    // « Dans le doute, on dessine » ne doit pas devenir « on dessine tout » :
    // le tri existe parce que mille traits repeints à chaque image font un
    // tableau qui ne suit plus la main. Mille traits loin à droite : aucun
    // ne doit être retenu.
    //
    // C'EST CE CONTRÔLE QUI A FAIT RETIRER L'ARBRE. Une fois ses boîtes
    // devenues honnêtes, il retenait neuf cent quarante-six de ces mille
    // traits : il ne savait écarter que ce qui tenait dans une de ses cases.
    await cadrer(0, 0, 1);
    const loin = await page.evaluate(() => {
        const q = window.__q;
        const v = q.vue();
        const avant = freehands.length;
        // De toutes les longueurs et dans les deux sens : un tri par cases
        // gardait ceux qui chevauchaient une de ses lignes.
        for (let i = 0; i < 1000; i++) {
            const y = (i * 53) % Math.round(v.h), x = 6000 + (i * 37) % 900;
            if (i % 2) q.trait(x, y, x + 6 + (i % 50), y);
            else q.trait(x, y, x, y + 6 + (i % 50));
        }
        const erreur = q.peindre();
        const idsLoin = new Set(freehands.slice(avant).map(f => f.id));
        const retenus = q.retenus();
        return { erreur, loinRetenus: retenus.filter(o => idsLoin.has(o.id)).length,
                 presRetenus: retenus.filter(o => o.type === 'freehand' && !idsLoin.has(o.id)).length };
    });
    r.egal('mille traits loin de l\'écran : pas un n\'est retenu', loin.loinRetenus, 0);
    r.verifie('et ceux de l\'écran le sont toujours', loin.presRetenus > 150, String(loin.presRetenus));

    // =====================================================================
    // 4. LES FORMES : LE TRI NE LES CONNAISSAIT PAS
    // =====================================================================
    //
    // Vingt polygones, et plus un seul à l'écran — seulement leurs sommets.
    // Leur boîte était calculée sur des NUMÉROS de points pris pour des
    // coordonnées. Même défaut pour les courbes et les arcs de compas.
    await tableauVierge(page);
    await page.evaluate(OUTILS);
    await cadrer(0, 0, 1);
    const formes = await page.evaluate(() => {
        const q = window.__q;
        const pt = (x, y) => { const id = nextId++; points.push({ id, x, y, color: '#000' }); return id; };
        const centres = [], milieux = [];
        for (let i = 0; i < 20; i++) {
            const x = 60 + (i % 10) * 115, y = 110 + Math.floor(i / 10) * 150;
            polygons.push({ id: nextId++, points: [pt(x, y), pt(x + 70, y), pt(x + 35, y + 60)],
                color: '#0984e3', width: 3, dash: [], isFilled: true, fillColor: '#d63031', fillOpacity: 1,
                isClosed: true, z: globalZ++ });
            centres.push([x + 35, y + 22]);
            curves.push({ id: nextId++, points: [pt(x, y + 80), pt(x + 35, y + 100), pt(x + 70, y + 80)],
                color: '#00b894', width: 3, dash: [], closed: false, z: globalZ++ });
            arcs.push({ id: nextId++, cx: x + 35, cy: y + 420, radius: 28, startAngle: 0, endAngle: Math.PI,
                counterClockwise: false, color: '#6c5ce7', width: 3, dash: [], z: globalZ++ });
            segments.push({ id: nextId++, p1_id: pt(x, y + 480), p2_id: pt(x + 70, y + 480),
                color: '#d63031', width: 4, dash: [], z: globalZ++ });
            milieux.push([x + 35, y + 480]);
        }
        const erreur = q.peindre();
        return { erreur, retenus: q.parType(),
                 polygonesPeints: centres.filter(c => q.estRouge(q.pixel(c[0], c[1]))).length,
                 segmentsPeints: milieux.filter(c => q.estRouge(q.pixel(c[0], c[1]))).length };
    });
    r.egal('vingt polygones, vingt courbes, vingt arcs, vingt segments : le dessin ne plante pas', formes.erreur, '');
    r.egal('le tri retient les vingt polygones', formes.retenus.polygon || 0, 20);
    r.egal('et leur fond est peint, tous les vingt', formes.polygonesPeints, 20);
    r.egal('les vingt courbes', formes.retenus.curve || 0, 20);
    r.egal('les vingt arcs de compas', formes.retenus.arc || 0, 20);
    r.egal('les vingt segments', formes.retenus.segment || 0, 20);
    r.egal('qui sont peints, tous les vingt', formes.segmentsPeints, 20);

    // UNE DROITE TRAVERSE L'ÉCRAN, OÙ QUE SOIENT SES DEUX POINTS. Le tri ne
    // lui connaissait que le segment entre eux : deux points hors de la vue,
    // au milieu d'un coin chargé, et la droite disparaissait de l'écran
    // qu'elle traversait de part en part.
    await tableauVierge(page);
    await page.evaluate(OUTILS);
    await cadrer(0, 0, 1);
    const droite = await page.evaluate(() => {
        const q = window.__q;
        const pt = (x, y) => { const id = nextId++; points.push({ id, x, y, color: '#000' }); return id; };
        // Quarante petits traits dans la même case, hors de l'écran à
        // gauche : c'est ce qui fait descendre l'arbre jusqu'au dernier étage.
        for (let i = 0; i < 40; i++) q.trait(-80 + (i % 10) * 5, 285 + Math.floor(i / 10) * 9, -78 + (i % 10) * 5, 285 + Math.floor(i / 10) * 9, 2);
        segments.push({ id: nextId++, p1_id: pt(-70, 310), p2_id: pt(-40, 310), lineType: 'droite',
            color: '#d63031', width: 4, dash: [], z: globalZ++ });
        const erreur = q.peindre();
        return { erreur, retenue: (q.parType().segment || 0),
                 peinte: [200, 640, 1100].filter(x => q.estRouge(q.pixel(x, 310))).length };
    });
    r.egal('une droite dont les deux points sont hors de l\'écran est retenue', droite.retenue, 1);
    r.egal('et on la voit traverser l\'écran, à gauche, au milieu, à droite', droite.peinte, 3);

    // =====================================================================
    // 5. UN TRAIT ÉPAIS A UNE ÉPAISSEUR
    // =====================================================================
    //
    // Un trait de vingt d'épaisseur tracé neuf pixels à gauche du bord
    // déborde d'un pixel sur l'écran. Sa boîte, elle, s'arrête à ses
    // coordonnées : on laisse donc une marge autour de la vue avant
    // d'écarter. Un pixel ne compte pas ; un surligneur, si — et c'est la
    // même marge.
    await tableauVierge(page);
    await page.evaluate(OUTILS);
    await cadrer(0, 0, 1);
    const epais = await page.evaluate(() => {
        const q = window.__q;
        for (let i = 0; i < 40; i++) q.trait(-9, 290 + i, -9, 296 + i, 20);
        const erreur = q.peindre();
        return { erreur, retenus: q.parType().freehand || 0,
                 bord: [300, 310, 320].filter(y => q.estRouge(q.pixel(0, y))).length };
    });
    r.egal('quarante traits épais juste hors du bord gauche : ils sont retenus', epais.retenus, 40);
    r.egal('et leur épaisseur déborde sur l\'écran, là où on l\'attend', epais.bord, 3);

    // UN LONG TRAIT ENTRE PAR UN BORD, ET SON MILIEU EST DEHORS.
    //
    // Les quatre sabotages qui faisaient regarder au tri le mauvais bout du
    // trait sont restés muets : mes traits d'écriture font trente pixels, la
    // marge en fait cent, et un bout ou l'autre tombait toujours dedans. Un
    // trait de règle tiré à travers le tableau, lui, a ses deux bouts à des
    // centaines de pixels de la vue — et c'est ce qu'il y a entre qui se voit.
    await tableauVierge(page);
    await page.evaluate(OUTILS);
    await cadrer(0, 0, 1);
    const longs = await page.evaluate(() => {
        const q = window.__q;
        const v = q.vue();
        q.trait(-600, 200, 300, 200);                       // entre par la gauche
        q.trait(v.w - 300, 260, v.w + 600, 260);            // sort par la droite
        q.trait(500, -600, 500, 300);                       // entre par le haut
        q.trait(560, v.h - 300, 560, v.h + 600);            // sort par le bas
        q.trait(-500, -300, v.w + 500, v.h + 300);          // traverse, les deux bouts dehors
        const erreur = q.peindre();
        const vu = (x, y) => q.estRouge(q.pixel(x, y));
        return { erreur, gauche: vu(150, 200), droite: vu(v.w - 150, 260), haut: vu(500, 150),
                 bas: vu(560, v.h - 150), travers: vu(v.w / 2, v.h / 2) };
    });
    r.egal('un long trait qui entre par la gauche se voit', longs.gauche, true);
    r.egal('par la droite', longs.droite, true);
    r.egal('par le haut', longs.haut, true);
    r.egal('par le bas', longs.bas, true);
    r.egal('et celui qui traverse tout l\'écran, les deux bouts dehors', longs.travers, true);

    // =====================================================================
    // 6. UN PARAGRAPHE N'A PAS LA HAUTEUR D'UNE LIGNE
    // =====================================================================
    //
    // La boîte d'un texte était « cent de large, une taille de police de
    // haut ». Un paragraphe dont le haut sort de l'écran, dans un coin
    // chargé : il disparaissait d'un bloc, ses lignes encore sous les yeux.
    // Au grossissement 2, où les cases de l'arbre étaient assez petites pour
    // qu'une ligne de texte tienne dans une seule. Un texte ne s'écarte plus
    // jamais : on ne connaît sa hauteur qu'après l'avoir peint.
    await tableauVierge(page);
    await page.evaluate(OUTILS);
    await cadrer(0, 0, 2);
    const texte = await page.evaluate(() => {
        const q = window.__q;
        const PARA = 'Le complément du nom est un groupe de mots qui apporte une précision sur le nom '
            + 'qu il complète. Il est introduit par une préposition : de, à, en, pour, sans, avec. '
            + 'On le trouve après le nom, et il ne peut pas être supprimé sans changer le sens.';
        texts.push({ id: nextId++, x: 8, y: -92, content: PARA, fontSize: 24, lineHeight: 29,
            color: '#d63031', fontFamily: 'sans-serif', align: 'left', colWidth: 96, z: globalZ++ });
        // Une première peinture le mesure.
        const erreur1 = q.peindre();
        const t = texts[0];
        const bas = t.y + (t._cachedH || 0);
        // Puis le coin se charge : quarante petits traits autour de son
        // ancre, hors de l'écran, au-dessus.
        for (let i = 0; i < 40; i++) q.trait(10 + (i % 10) * 9, -90 + Math.floor(i / 10) * 5, 14 + (i % 10) * 9, -90 + Math.floor(i / 10) * 5, 1);
        const erreur2 = q.peindre();
        // L'encre du texte, cherchée dans la bande de l'écran qu'il occupe.
        let encre = 0;
        for (let y = 4; y < Math.min(bas, 190); y += 3) {
            for (let x = 10; x < 100; x += 1) if (q.estRouge(q.pixel(x, y))) encre++;
        }
        return { erreur: erreur1 || erreur2, hauteur: Math.round(t._cachedH || 0), bas: Math.round(bas),
                 retenu: q.parType().text || 0, encre };
    });
    r.egal('le paragraphe se peint sans erreur', texte.erreur, '');
    r.verifie('il commence au-dessus de l\'écran et descend dedans',
        texte.hauteur > 200 && texte.bas > 60, 'hauteur ' + texte.hauteur + ', bas à ' + texte.bas);
    r.egal('le tri le retient, bien que son ancre soit hors de la vue', texte.retenu, 1);
    r.verifie('et ses lignes sont peintes à l\'écran', texte.encre > 40, texte.encre + ' points d\'encre');

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
