// Chapitre 171 — LES PAGES RENDUES SE RANGENT
//
// Chaque page de PDF rendue, chaque affinage au zoom, restait en mémoire pour
// toujours : soixante pages feuilletées, quarante et un mégaoctets d'images
// gardées, et autant après avoir effacé le PDF. Une heure de cours sur un
// manuel, et la machine ralentissait.
//
// Le ménage libère les images que le PDF a fabriquées QUAND PLUS RIEN NE LES
// NOMME — ni un objet, ni l'historique, ni le film, ni le presse-papiers, ni
// la page qu'« Annuler » rendrait. Une image manquante après un Ctrl+Z serait
// pire que toute la mémoire du monde.
const { creerRapport, ouvrirApp } = require('./harness.cjs');

// Des pages BLANCHES donneraient toutes la même image, donc une seule en
// mémoire : chaque page porte ici un pavé noir à une place différente.
function pdfAPavés(n) {
    const kids = [], objs = ['<< /Type /Catalog /Pages 2 0 R >>', null];
    for (let i = 0; i < n; i++) {
        const page = objs.length + 1, flux = page + 1;
        kids.push(page + ' 0 R');
        const dessin = `0 0 0 rg ${40 + i * 30} ${80 + i * 40} 60 60 re f`;
        objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.276 841.89] /Resources << >> /Contents ${flux} 0 R >>`);
        objs.push(`<< /Length ${dessin.length} >>\nstream\n${dessin}\nendstream`);
    }
    objs[1] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${n} >>`;
    let out = '%PDF-1.4\n';
    const pos = [];
    objs.forEach((o, i) => { pos.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const xref = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
    pos.forEach(q => { out += String(q).padStart(10, '0') + ' 00000 n \n'; });
    out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    return Buffer.from(out, 'latin1');
}

module.exports = async function (browser) {
    const r = creerRapport('Les pages rendues se rangent');
    const { page, erreurs, context } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
    await page.waitForTimeout(1200);

    const poser = (n) => page.evaluate(async ({ octets }) => {
        clearBoardAndPages();
        await poserPdfFeuilletable(new File([new Uint8Array(octets)], 'manuel.pdf', { type: 'application/pdf' }));
        await new Promise(k => setTimeout(k, 1500));
        return images.length;
    }, { octets: Array.from(pdfAPavés(n)) });
    const feuilleter = (fois) => page.evaluate(async (fois) => {
        const o = images[images.length - 1];
        for (let i = 0; i < fois; i++) { await feuilleterPdf(o, 1); await new Promise(k => setTimeout(k, 60)); }
        return o.pluginData.page;
    }, fois);
    const rendusGardes = () => page.evaluate(() => [...rendusDePdf].filter(s => imageCache[s]).length);
    const toutesLesImagesVisiblesSontLa = () => page.evaluate(() => images.every(i => !!imageCache[i.src]));

    // =====================================================================
    // 1. TOUT CE QUI EST NOMMÉ RESTE
    // =====================================================================
    r.egal('le manuel est posé', await poser(16), 1);
    r.egal('on le feuillette jusqu\'à la dernière page', await feuilleter(15), 16);
    const avant = await rendusGardes();
    r.verifie('des pages ont été rendues en chemin', avant >= 10, avant + ' rendus');
    const liberesTantQueNommes = await page.evaluate(() => libererLesRendusInutiles());
    // Chaque page que l'historique nomme garde son entrée au registre ET son
    // image en mémoire — sans compter sur le filet du dessin.
    const nommeesParLHistorique = await page.evaluate(() => {
        const ids = new Set();
        history.forEach(h => { (h.match(/"srcRef":"([^"]+)"/g) || []).forEach(m => ids.add(m.slice(10, -1))); });
        const manquent = [...ids].filter(id => { const s = assetSrcById.get(id); return !s || (s.startsWith('data:') && !imageCache[s]); });
        return { nommees: ids.size, manquent: manquent.length };
    });
    r.verifie('l\'historique nomme bien des pages', nommeesParLHistorique.nommees >= 10, JSON.stringify(nommeesParLHistorique));
    r.egal('tant que l\'historique les nomme, le ménage n\'en jette aucune', nommeesParLHistorique.manquent, 0,
        'libérées : ' + liberesTantQueNommes);

    // Annuler pas à pas : chaque page revenue a son image, aucune ne manque.
    // Le filet du dessin est retiré le temps de compter : c'est le ménage
    // qu'on juge ici, pas le rattrapage.
    const annuler = await page.evaluate(async () => {
        const vraiFilet = imageDeLObjet;
        imageDeLObjet = (o) => imageCache[o.src];
        const manques = [];
        try {
            for (let i = 0; i < 12; i++) {
                undo(); await new Promise(k => setTimeout(k, 30));
                images.forEach(im => { if (!imageCache[im.src]) manques.push(i); });
            }
            for (let i = 0; i < 12; i++) redo();
        } finally { imageDeLObjet = vraiFilet; }
        return manques;
    });
    r.egal('annuler douze fois après le ménage : chaque page revenue a son image', annuler, []);

    // =====================================================================
    // 1 bis. CHAQUE TÉMOIN SUFFIT SEUL
    // =====================================================================
    // Le film, l'historique, les objets et les pages gardées sous la main se
    // recoupent ; chacun doit suffire à garder une page, sinon un chemin qui
    // n'en a qu'un — une séance rechargée sans film — perdrait ses images.
    const seuls = await page.evaluate(() => {
        const manquantes = (ids) => [...ids].filter(id => { const s = assetSrcById.get(id); return !s || (s.startsWith('data:') && !imageCache[s]); }).length;
        const idsDe = (textes) => { const ids = new Set(); textes.forEach(h => (h.match(/"srcRef":"([^"]+)"/g) || []).forEach(m => ids.add(m.slice(10, -1)))); return ids; };
        const idsDuFilm = (film) => { const ids = new Set(); film.forEach(pas => { const f = pas && pas.images; (Array.isArray(f) ? f : (f && f['+']) || []).forEach(o => o && o.srcRef && ids.add(o.srcRef)); }); return ids; };
        const res = {};
        // La copie que la page tient d'elle-même est vidée une fois pour toutes.
        pages.forEach(p => { if (p) { p.film = []; p.history = []; p.images = []; } });
        const film = filmPas, temps = filmTemps, historique = history;
        const enMain = new Map();
        documentsPdf.forEach(d => { if (d.rendus) { enMain.set(d, new Map(d.rendus)); d.rendus.clear(); } });
        // L'historique seul.
        filmPas = []; filmTemps = [];
        libererLesRendusInutiles();
        const parLHistorique = idsDe(historique);
        res.historiqueSeul = { nommees: parLHistorique.size, manquent: manquantes(parLHistorique) };
        // Le film seul.
        filmPas = film; filmTemps = temps; history = [];
        libererLesRendusInutiles();
        const parLeFilm = idsDuFilm(film);
        res.filmSeul = { nommees: parLeFilm.size, manquent: manquantes(parLeFilm) };
        // Les pages sous la main seules.
        filmPas = []; filmTemps = [];
        documentsPdf.forEach(d => { if (enMain.has(d)) enMain.get(d).forEach((v, k) => d.rendus.set(k, v)); });
        libererLesRendusInutiles();
        const sousLaMain = []; documentsPdf.forEach(d => d.rendus && d.rendus.forEach(r => sousLaMain.push(r.src)));
        res.sousLaMain = { n: sousLaMain.length, manquent: sousLaMain.filter(src => !imageCache[src]).length };
        // L'objet posé seul.
        documentsPdf.forEach(d => { if (d.rendus) d.rendus.clear(); });
        libererLesRendusInutiles();
        res.objetSeul = images.length > 0 && images.every(i => !!imageCache[i.src]);
        historyIndex = -1;
        return res;
    });
    r.verifie('l\'historique seul garde les pages qu\'il nomme', seuls.historiqueSeul.nommees >= 10 && seuls.historiqueSeul.manquent === 0, JSON.stringify(seuls.historiqueSeul));
    r.verifie('le film seul garde les pages qu\'il montre', seuls.filmSeul.nommees >= 10 && seuls.filmSeul.manquent === 0, JSON.stringify(seuls.filmSeul));
    r.verifie('les pages gardées sous la main le restent, avec leur image', seuls.sousLaMain.n >= 4 && seuls.sousLaMain.manquent === 0, JSON.stringify(seuls.sousLaMain));
    r.verifie('l\'objet posé seul garde la page qu\'il montre', seuls.objetSeul);

    // =====================================================================
    // 2. LE PRESSE-PAPIERS GARDE CE QU'IL TIENT
    // =====================================================================
    const pressePapiers = await page.evaluate(() => {
        const o = images[images.length - 1];
        const src = o.src;
        boardClipboard = { items: [{ type: 'image', obj: JSON.parse(JSON.stringify(o)) }], points: [] };
        // Le document s'en va, l'historique avec lui.
        images = []; history = []; historyIndex = -1; filmPas = []; filmTemps = [];
        pages.forEach(p => { if (p) { p.images = []; p.history = []; p.film = []; } });
        documentsPdf.forEach(d => { if (d.rendus) d.rendus.clear(); });
        libererLesRendusInutiles();
        const garde = !!imageCache[src];
        boardClipboard = { items: [], points: [] };
        return garde;
    });
    r.verifie('une page copiée dans le presse-papiers garde son image', pressePapiers);

    // =====================================================================
    // 3. CE QUE PLUS RIEN NE NOMME S'EN VA
    // =====================================================================
    const apres = await page.evaluate(() => { libererLesRendusInutiles(); return [...rendusDePdf].filter(s => imageCache[s]).length; });
    r.egal('le document effacé, l\'historique vidé : plus une page rendue en mémoire', apres, 0);
    r.verifie('… et le registre des fichiers ne retient plus ces pages',
        await page.evaluate(() => [...assetSrcById.values()].every(s => !s.startsWith('data:image/jpeg'))));

    // =====================================================================
    // 4. LE FILET : UNE IMAGE LIBÉRÉE QU'UN OBJET MONTRE ENCORE REVIENT
    // =====================================================================
    await poser(3);
    const filet = await page.evaluate(async () => {
        const o = images[images.length - 1];
        delete imageCache[o.src];          // comme si le ménage s'était trompé
        draw();
        await new Promise(k => setTimeout(k, 300));
        return !!imageCache[o.src] && imageCache[o.src].complete;
    });
    r.verifie('une image disparue de la mémoire alors qu\'un objet la montre se recharge au dessin', filet);
    r.verifie('toutes les images montrées sont là', await toutesLesImagesVisiblesSontLa());

    r.egal('aucune erreur de page', erreurs.length, 0, erreurs.slice(0, 3).join(' | '));
    await context.close();
    return r.bilan();
};
