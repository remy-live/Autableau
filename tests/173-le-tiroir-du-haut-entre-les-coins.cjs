// Chapitre 173 — LE TIROIR DU HAUT ENTRE LES DEUX COINS (ancienne disposition)
//
//   « Corrige les deux interfaces. »
//
// L'audit l'avait relevé, captures à l'appui : sur un vidéoprojecteur de
// 1024 × 768, la rubrique « Détente » du tiroir du haut tombait sous la barre
// des pages, et un appui tournait la page au lieu d'ouvrir la rubrique. En
// portrait, 768 × 1024, quatre rubriques y passaient. Ce chapitre garde que
// chaque rubrique se touche, que le tiroir ne couvre pas la colonne d'outils,
// qu'il reste centré quand il a la place, et que la nouvelle disposition, qui
// n'a pas ce tiroir à l'écran, n'en reçoit rien.
const { creerRapport, ouvrirApp, APP_URL } = require('./harness.cjs');

const MESURE = () => {
    const tiroir = document.getElementById('bar-plugins');
    const onglets = [...document.querySelectorAll('#plugin-tabs .btn')].filter(b => b.getBoundingClientRect().width > 0);
    const sous = onglets.map(b => {
        const r = b.getBoundingClientRect();
        const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return (e && (e === b || b.contains(e))) ? null : (b.getAttribute('aria-label') || b.title || '?') + ' sous ' + (e ? (e.id || e.className) : 'rien');
    }).filter(Boolean);
    const rt = tiroir.getBoundingClientRect();
    // Les boutons de la colonne : chacun doit rester touchable.
    const colonne = [...document.querySelectorAll('#system-toolbar-main button')].filter(b => {
        const r = b.getBoundingClientRect(); return r.width > 0 && r.top < 200;
    }).map(b => {
        const r = b.getBoundingClientRect();
        const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return !!e && (e === b || b.contains(e) || !tiroir.contains(e));
    });
    const coin = document.getElementById('barre-ecran');
    const premier = [...coin.children].map(e => e.getBoundingClientRect()).filter(r => r.width > 0).reduce((m, r) => Math.min(m, r.left), Infinity);
    return {
        onglets: onglets.length, sous,
        colonneLibre: colonne.every(Boolean),
        droiteDuTiroir: Math.round(rt.right), coin: Math.round(premier),
        centre: Math.round(rt.left + rt.width / 2), ecran: window.innerWidth,
        // Le centre de CHAQUE rangée des rubriques, par rapport à celui du
        // tiroir : la gauche de la première et la droite de la dernière ne
        // disent rien dès que deux rangées n'ont pas la même largeur.
        ecartDesRubriques: onglets.length ? Math.max(...Object.values(onglets.reduce((rangs, b) => {
            const q = b.getBoundingClientRect(); const k = Math.round(q.top);
            (rangs[k] = rangs[k] || []).push(q); return rangs;
        }, {})).map(rs => Math.round(Math.abs((Math.min(...rs.map(q => q.left)) + Math.max(...rs.map(q => q.right))) / 2
            - (rt.left + rt.width / 2))))) : -1,
        rangees: new Set(onglets.map(b => Math.round(b.getBoundingClientRect().top))).size
    };
};

module.exports = async function (browser) {
    const r = creerRapport('Le tiroir du haut entre les deux coins');
    const { page, erreurs, context } = await ouvrirApp(browser, { viewport: { width: 1024, height: 768 } });
    await page.goto(APP_URL + '?disposition=ancienne');
    await page.waitForFunction(() => document.querySelectorAll('#plugin-tabs .btn').length > 8, { timeout: 20000 });
    await page.waitForTimeout(1200);

    // 1024 × 768, LE VIDÉOPROJECTEUR.
    const v = await page.evaluate(MESURE);
    r.egal('à 1024 × 768, chaque rubrique se touche — « Détente » comprise', v.sous, [], JSON.stringify(v));
    r.verifie('… le tiroir s\'arrête avant la barre des pages', v.droiteDuTiroir <= v.coin, JSON.stringify(v));
    r.egal('… sur une seule rangée, comme avant', v.rangees, 1, JSON.stringify(v));
    r.verifie('… sans couvrir la colonne d\'outils', v.colonneLibre, JSON.stringify(v));
    r.verifie('… et ses rubriques restent au centre du tiroir, à douze pixels près', v.ecartDesRubriques <= 12, JSON.stringify(v));

    // 768 × 1024, LE PORTRAIT.
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.waitForTimeout(500);
    const p = await page.evaluate(MESURE);
    r.egal('en portrait, aucune rubrique sous la barre des pages', p.sous, [], JSON.stringify(p));
    r.verifie('… le tiroir s\'étrécit et ses rubriques passent à la ligne', p.rangees >= 2 && p.droiteDuTiroir <= p.coin, JSON.stringify(p));
    r.verifie('… et annuler, rétablir, la poignée restent à portée', p.colonneLibre, JSON.stringify(p));
    r.verifie('… les rubriques, sur leurs rangées, restent au centre du tiroir', p.ecartDesRubriques <= 12, JSON.stringify(p));

    // LA COLONNE DÉPLACÉE À DROITE : c'est alors à gauche que le tiroir a la place.
    const aDroite = await page.evaluate(async () => {
        const c = document.getElementById('system-toolbar-main');
        const avant = { left: c.style.left, top: c.style.top, right: c.style.right };
        c.style.left = (window.innerWidth - c.offsetWidth - 20) + 'px'; c.style.top = '200px';
        // Le tiroir glisse (transition) : on lit sa place une fois arrivé.
        await new Promise(k => setTimeout(k, 900));
        const t = document.getElementById('bar-plugins').getBoundingClientRect();
        Object.assign(c.style, avant);
        await new Promise(k => setTimeout(k, 900));
        return { gauche: Math.round(t.left) };
    });
    r.verifie('la colonne descendue ailleurs, le tiroir reprend sa place à gauche', aDroite.gauche < 100, JSON.stringify(aDroite));

    // 1280 × 800 : LA PLACE NE MANQUE PAS, RIEN NE CHANGE.
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.waitForTimeout(500);
    const l = await page.evaluate(MESURE);
    r.verifie('à 1280, le tiroir reste centré sur l\'écran', Math.abs(l.centre - l.ecran / 2) <= 1, JSON.stringify(l));
    r.egal('… et toutes ses rubriques se touchent', l.sous, [], JSON.stringify(l));

    // FERMÉ, IL SORT TOUJOURS PAR LE HAUT.
    const ferme = await page.evaluate(async () => {
        const t = document.getElementById('bar-plugins');
        if (!t.classList.contains('closed')) togglePluginDrawer();
        await new Promise(k => setTimeout(k, 600));
        const bas = t.getBoundingClientRect().bottom;
        togglePluginDrawer();
        await new Promise(k => setTimeout(k, 600));
        return { bas: Math.round(bas), rouvert: !t.classList.contains('closed') };
    });
    r.verifie('refermé, le tiroir sort entièrement par le haut, et se rouvre', ferme.bas <= 1 && ferme.rouvert, JSON.stringify(ferme));

    // LA NOUVELLE DISPOSITION N'EN REÇOIT RIEN.
    await page.goto(APP_URL + '?disposition=nouvelle');
    await page.waitForFunction(() => document.body.classList.contains('disposition-nouvelle'), { timeout: 20000 });
    await page.waitForTimeout(800);
    const n = await page.evaluate(() => {
        const t = document.getElementById('bar-plugins');
        const v = (k) => t.style.getPropertyValue(k);
        return { centre: v('--tiroir-haut-centre'), max: v('--tiroir-haut-max'), gouttieres: v('--gouttiere-gauche') + v('--gouttiere-droite') };
    });
    r.egal('la nouvelle disposition ne reçoit aucune de ces valeurs', n, { centre: '', max: '', gouttieres: '' });

    r.egal('aucune erreur de page', erreurs.length, 0, erreurs.slice(0, 3).join(' | '));
    await context.close();
    return r.bilan();
};
