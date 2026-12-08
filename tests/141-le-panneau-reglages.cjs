// LE PANNEAU « RÉGLAGES » — ET LES ONZE QUE J'AVAIS PERDUS
//
//   « N'oublie aucune fonction. »
//
// J'EN AVAIS OUBLIÉ ONZE, ET LA SUITE ÉTAIT VERTE.
//
// Le tiroir des plugins que j'ai caché au commit précédent ne portait pas
// que la grille des quatre-vingt-onze outils : il tenait aussi le panneau
// des réglages — le nom sous chaque outil, le tableau sombre, l'apparence
// des fenêtres, la date, l'encre accrochée, le PDF projeté d'emblée, la
// barre courte, l'astuce du démarrage, et « Composer une barre ». En
// cachant le meuble, je les ai rendus inatteignables. Les sept mille trois
// cent dix vérifications sont passées sans broncher : aucune ne les
// gardait.
//
// C'est en ÉNUMÉRANT la page pour écrire l'audit que je l'ai vu — pas en
// relisant mon code, pas en regardant l'écran. La leçon tient en une
// phrase : une fonction que rien ne mesure est une fonction qu'on peut
// perdre sans s'en apercevoir, et la suite verte ne prouve alors rien.
//
// POURQUOI ICI. Ces réglages ne sont ni une séance, ni un outil qu'on pose,
// ni quelque chose qu'on cherche : ils règlent l'APPLICATION. C'est la
// définition de cette porte, celle qui avait imposé une troisième quand je
// n'en voulais que deux.
const { creerRapport, ouvrirApp, APP_URL } = require('./harness.cjs');

// LES ONZE, NOMMÉES UNE À UNE. Cette liste est le contrat : si l'une
// disparaît du panneau, son contrôle tombe EN LA NOMMANT.
const ONZE = [
    { nom: 'Enregistrer cette interface', source: 'btn-explorer-save' },
    { nom: 'Composer une barre', source: 'btn-composer-barre' },
    { nom: 'Tableau sombre, craie claire', source: 'rp-nuit' },
    { nom: 'Apparence des fenêtres…', source: 'rp-apparence' },
    // Il reste dans le tiroir de l'ancienne disposition, mais pas dans ce
    // panneau : voir plus bas, « un réglage qui ne fait rien n'est pas offert ».
    { nom: 'Le nom sous chaque outil', source: 'rp-libelles', ancienneSeulement: true },
    { nom: 'Afficher la date', source: 'rp-date' },
    { nom: 'Colonne d’outils courte', source: 'rp-barre-courte' },
    { nom: 'L’encre suit ce qu’elle recouvre', source: 'rp-encre-accrochee' },
    { nom: 'Projeter le PDF dès qu’il arrive', source: 'rp-pdf-en-grand' },
    { nom: 'Une astuce à l’ouverture', source: 'rp-astuces' }
];

module.exports = async function (browser) {
    const r = creerRapport('Le panneau Réglages');
    const { context, page, erreurs } = await ouvrirApp(browser);
    await page.waitForFunction(
        () => document.querySelectorAll('#plugins-grid .btn').length > 20,
        { timeout: 20000 });
    await page.waitForTimeout(1200);

    // =====================================================================
    // DRAPEAU ÉTEINT : LES RÉGLAGES SONT DANS LE TIROIR, COMME AVANT
    // =====================================================================
    const eteint = await page.evaluate((ids) => ({
        panneau: !!document.getElementById('panneau-reglages'),
        presents: ids.filter(id => !!document.getElementById(id)).length,
        dansLeTiroir: ids.filter(id => {
            const b = document.getElementById(id);
            return !!b && !!b.closest('#bar-plugins');
        }).length
    }), ONZE.map(x => x.source));
    r.verifie('drapeau baissé, le panneau n\'existe pas', !eteint.panneau);
    r.egal('les dix réglages sont dans la page', eteint.presents, 10);
    // ET ILS VIVENT BIEN DANS LE TIROIR DES PLUGINS : c'est ce qui explique
    // qu'ils soient partis avec lui.
    r.verifie('et la plupart dans le tiroir des plugins',
        eteint.dansLeTiroir >= 8, String(eteint.dansLeTiroir));

    // =====================================================================
    // DRAPEAU LEVÉ : LA PORTE LES RETROUVE
    // =====================================================================
    await page.goto(APP_URL + '?disposition=nouvelle');
    await page.waitForFunction(
        () => document.querySelectorAll('#plugins-grid .btn').length > 20,
        { timeout: 20000 });
    await page.waitForTimeout(1600);

    const ouverture = await page.evaluate(async () => {
        const porte = document.getElementById('bb-porte-reglages');
        if (!porte) return { porte: false, visible: false, titre: '', groupes: [], pied: '' };
        porte.click();
        await new Promise(k => setTimeout(k, 500));
        const pa = document.getElementById('panneau-reglages');
        return {
            porte: true,
            visible: !!pa && getComputedStyle(pa).display !== 'none',
            titre: pa && pa.querySelector('.fen-tete')
                ? pa.querySelector('.fen-tete').textContent.replace(/\s+/g, ' ').trim() : '',
            groupes: pa ? [...pa.querySelectorAll('.ps-bloc h3')].map(x => x.textContent.trim()) : [],
            entrees: pa ? [...pa.querySelectorAll('.ps-entree')].map(x => x.textContent.trim()) : [],
            rangees: pa
                ? new Set([...pa.querySelectorAll('.ps-bloc')]
                    .map(x => Math.round(x.getBoundingClientRect().top))).size : -1,
            // COMBIEN DE CLOISONS PAR RANGÉE, et non seulement combien de
            // rangées : c'est la répartition qui se lit, pas le compte.
            parRangee: pa ? (() => {
                const m = new Map();
                pa.querySelectorAll('.ps-bloc').forEach(x => {
                    const h = Math.round(x.getBoundingClientRect().top);
                    m.set(h, (m.get(h) || 0) + 1);
                });
                return [...m.entries()].sort((a, b) => a[0] - b[0]).map(e => e[1]);
            })() : [],
            colonnes: pa ? getComputedStyle(pa.querySelector('.ps-corps'))
                .getPropertyValue('--ps-cols').trim() : '',
            // LE TRAIT DE CLOISON NE DOIT PENDRE À GAUCHE D'AUCUN DÉBUT DE
            // RANGÉE : il n'y cloisonnerait rien.
            traitsQuiPendent: pa ? (() => {
                const blocs = [...pa.querySelectorAll('.ps-bloc')];
                const hauts = [...new Set(blocs.map(x => Math.round(x.getBoundingClientRect().top)))];
                return blocs.filter(x => {
                    const premier = hauts.indexOf(Math.round(x.getBoundingClientRect().top)) >= 0
                        && blocs.filter(y => Math.round(y.getBoundingClientRect().top)
                            === Math.round(x.getBoundingClientRect().top))[0] === x;
                    return premier && parseFloat(getComputedStyle(x).borderLeftWidth) > 0;
                }).map(x => x.querySelector('h3').textContent.trim());
            })() : [],
            // LES ICÔNES DE CLOISON — ET SEULEMENT DE CLOISON.
            icones: pa ? [...pa.querySelectorAll('.ps-bloc h3')].map(h => {
                const i = h.querySelector('.ps-ico');
                const svg = i && i.querySelector('svg');
                const r = i && i.getBoundingClientRect();
                const rh = h.getBoundingClientRect();
                return {
                    titre: h.textContent.trim(),
                    la: !!i,
                    dessins: svg ? svg.children.length : 0,
                    carree: r ? Math.round(r.width) === Math.round(r.height) : false,
                    // LA COULEUR DE L'ICÔNE ET CELLE DU TITRE, pour mesurer la
                    // nuance plus bas.
                    ico: i ? getComputedStyle(i).color : '',
                    gris: getComputedStyle(h).color,
                    surLaLigne: r ? Math.abs((r.top + r.height / 2) - (rh.top + rh.height / 2)) < 2 : false,
                    // L'ÉCART ENTRE L'ICÔNE ET LE MOT, mesuré sur le texte
                    // lui-même et non sur la boîte du titre.
                    //
                    // J'avais d'abord gardé « l'icône est sur la ligne du
                    // mot ». Le sabotage qui remplaçait la mise en page par
                    // un simple « display: block » n'a rien fait tomber :
                    // mesuré, l'icône descend alors de MOINS DE DEUX PIXELS,
                    // c'est-à-dire d'un rien qu'aucun œil ne voit. Le
                    // contrôle gardait une propriété invisible.
                    //
                    // Ce que la mise en page apporte vraiment, c'est l'ESPACE
                    // entre le dessin et le mot : sans elle, « gap » ne
                    // s'applique plus et l'icône vient toucher la lettre.
                    ecart: (() => {
                        if (!i) return -1;
                        const t = [...h.childNodes].find(n => n.nodeType === 3
                            && n.textContent.trim());
                        if (!t) return -1;
                        const g = document.createRange();
                        g.selectNodeContents(t);
                        return Math.round(g.getBoundingClientRect().left - r.right);
                    })()
                };
            }) : [],
            iconesSurEntrees: pa ? pa.querySelectorAll('.ps-entree .ps-ico, .ps-entree svg').length : -1,
            deborde: pa ? (() => {
                const b = pa.getBoundingClientRect();
                // ET PAR LE HAUT AUSSI. Le panneau est posé par le BAS
                // (« bottom »), donc en grandissant il sort par le haut et non
                // par le bas : mon premier contrôle ne regardait pas de ce
                // côté-là, et le sabotage qui lui donnait 1400 pixels de
                // hauteur n'a rien fait tomber.
                return b.top < 0 || b.bottom > window.innerHeight
                    || b.left < 0 || b.right > window.innerWidth;
            })() : true,
            pied: pa && pa.querySelector('.ps-pied') ? pa.querySelector('.ps-pied').textContent : ''
        };
    });
    r.verifie('la porte « Réglages » existe', ouverture.porte);
    r.verifie('et elle ouvre le panneau', ouverture.visible);
    r.verifie('qui porte le même mot que la porte',
        /^Réglages$/.test(ouverture.titre), ouverture.titre);
    // CLOISONNÉ COMME CELUI DE LA SÉANCE : on ne cherche pas « un réglage »,
    // on cherche « quelque chose qui a rapport à l'écran ».
    r.egal('le panneau est cloisonné en quatre domaines nommés',
        ouverture.groupes,
        ['Les interfaces', 'L’écran', 'La colonne', 'Le tableau']);

    // ET C'EST ICI QUE LE CONTRÔLE A CHANGÉ DE FORME — DEUX FOIS.
    //
    // Il disait « les quatre tiennent sur une rangée ». Une cinquième
    // cloison, « Au démarrage », l'a fait tomber, et l'on avait alors
    // réparti en trois et deux pour qu'aucune rangée ne porte un orphelin.
    // C'était garder la propriété qu'on savait mesurer, pas celle qu'on
    // voyait :
    //
    //   « Démarrage est mal placé, et pourquoi autant d'espace vide entre
    //     "Composer une barre" et le tableau ? »
    //
    // Deux rangées d'une grille s'alignent sur la plus haute : sous les
    // trois entrées des interfaces pendait la hauteur des sept de l'écran,
    // et « Au démarrage », une entrée seule, tombait sous l'écran sans
    // rapport avec lui. L'astuce est rentrée dans « L'écran » — c'est ce qui
    // paraît à l'ouverture — et les quatre cloisons tiennent sur UNE rangée.
    // Saboté en remettant la cinquième, ces trois contrôles tombent.
    r.egal('les cloisons tiennent sur une seule rangée, sans trou dessous',
        ouverture.parRangee, [4]);
    r.egal('aucune rangée ne porte un groupe tout seul',
        ouverture.parRangee.filter(n => n === 1), []);
    r.egal('la grille porte le nombre de colonnes que le script a choisi',
        ouverture.colonnes, '4');
    // Et l'on revient à l'ancienne interface par « Les interfaces » : c'est
    // le mot que porte l'entrée, c'est là qu'on la cherche.
    r.egal('« Revenir à l\'ancienne interface » vit sous « Les interfaces »',
        await page.evaluate(() => {
            const e = [...document.querySelectorAll('#panneau-reglages .ps-entree')]
                .find(b => /ancienne interface/.test(b.textContent));
            const h = e && e.closest('.ps-bloc') && e.closest('.ps-bloc').querySelector('h3');
            return h ? h.textContent.trim() : null;
        }), 'Les interfaces');
    r.egal('et aucun trait de cloison ne pend à gauche d\'un début de rangée',
        ouverture.traitsQuiPendent, []);
    r.egal('le panneau tient entièrement dans l\'écran', ouverture.deborde, false);

    // =====================================================================
    // LES ICÔNES SONT SUR LES CLOISONS, ET NULLE PART AILLEURS
    // =====================================================================
    //
    // « Faudrait-il mettre des icônes ? »
    //
    // Pas sur les entrées : une icône aide à RECONNAÎTRE, pas à LIRE.
    // « Projeter le PDF dès qu'il arrive » n'a pas d'image, et lui en coller
    // une ferait une tache à gauche d'un texte qu'on lit de toute façon —
    // quatorze taches alignées ralentissent le balayage au lieu de
    // l'accélérer. Sur les titres, oui : l'œil ne cherche pas « une
    // commande », il cherche un DOMAINE, et c'est le titre qui répond.
    r.egal('chacune des quatre cloisons porte son icône',
        ouverture.icones.filter(i => !i.la).map(i => i.titre), []);
    r.egal('et aucune n\'est vide de dessin',
        ouverture.icones.filter(i => i.dessins < 2).map(i => i.titre), []);
    r.egal('aucune icône sur les entrées', ouverture.iconesSurEntrees, 0);
    // TEINTES NUANCÉES. « La nuance des teintes : oui. » Elle était grise
    // comme le titre ; chaque domaine prend maintenant une nuance à lui —
    // mais une NUANCE : mêlée au gris du titre, jamais plus voyante que le
    // mot qu'elle accompagne.
    // « color-mix » se lit en « color(srgb 0.3 0.47 0.63) », de zéro à un.
    const rvb = (c) => {
        const n = (c.replace(/^color\(srgb/, '').match(/[\d.]+/g) || []).slice(0, 3).map(Number);
        return /^color\(srgb/.test(c) ? n.map(x => x * 255) : n;
    };
    const ecartDe = (a, b) => { const x = rvb(a), y = rvb(b);
        return Math.round(Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2])); };
    r.egal('chaque icône prend une nuance à elle',
        ouverture.icones.filter(i => ecartDe(i.ico, i.gris) < 12).map(i => [i.titre, i.ico, i.gris]), []);
    r.egal('mais reste une nuance du gris de son titre, pas une couleur franche',
        ouverture.icones.filter(i => ecartDe(i.ico, i.gris) > 90).map(i => [i.titre, i.ico, i.gris]), []);
    r.egal('deux cloisons voisines n\'ont jamais la même',
        ouverture.icones.slice(1).filter((i, k) => i.ico === ouverture.icones[k].ico).map(i => i.titre), []);
    // ET LA NUANCE SUIT LE THÈME. Mêlée au gris du thème, elle s'éclaircit
    // d'elle-même sur un fond sombre ; une teinte fixe y serait une tache
    // sombre sur l'ardoise. Et en contraste renforcé, plus de nuance du tout.
    const themes = await page.evaluate(() => {
        const pa = document.getElementById('panneau-reglages');
        const lire = () => [...pa.querySelectorAll('.ps-bloc h3')].map(h => ({
            ico: getComputedStyle(h.querySelector('.ps-ico')).color,
            gris: getComputedStyle(h).color
        }));
        document.body.classList.add('dark-mode');
        const sombre = lire();
        document.body.classList.remove('dark-mode');
        const avant = document.body.dataset.themeFenetre;
        document.body.dataset.themeFenetre = 'contraste';
        const contraste = lire();
        if (avant === undefined) delete document.body.dataset.themeFenetre;
        else document.body.dataset.themeFenetre = avant;
        return { sombre, contraste };
    });
    const clarte = (c) => { const x = rvb(c); return (x[0] * 299 + x[1] * 587 + x[2] * 114) / 1000; };
    r.egal('sur fond sombre, la nuance reste claire comme le titre',
        themes.sombre.filter(i => Math.abs(clarte(i.ico) - clarte(i.gris)) > 60)
            .map(i => [i.ico, i.gris]), []);
    r.egal('en contraste renforcé, l\'icône redevient grise comme le titre',
        themes.contraste.filter(i => i.ico !== i.gris).map(i => [i.ico, i.gris]), []);
    r.egal('et posée sur la ligne du mot, pas en dessous',
        ouverture.icones.filter(i => !i.surLaLigne).map(i => i.titre), []);
    r.egal('avec un vrai espace entre le dessin et le mot',
        ouverture.icones.filter(i => i.ecart < 4).map(i => [i.titre, i.ecart]), []);
    r.egal('chaque icône est carrée', ouverture.icones.filter(i => !i.carree).map(i => i.titre), []);
    // PLUS DE PIED QUI PARLE DE TIROIRS : il n'y en a pas dans cette
    // disposition, et l'enseignant ne les a jamais vus.
    r.egal('aucune phrase ne parle d\'un tiroir que l\'écran n\'a pas', ouverture.pied, '');
    // Onze réglages retrouvés du tiroir, les trois états de la colonne, et le
    // réglage des médias venu d'« Importer » — où il n'avait rien à faire.
    // ET LE PAPIER, QUI FAIT SEIZE : « je ne trouve pas l'endroit pour changer
    // le fond (cahier et autre) ». Qui cherche un réglage ouvre « Réglages ».
    // ET LES BANDES QUI SE RENTRENT, QUI FONT DIX-SEPT : « les tiroirs ne
    // pouvaient-ils pas être auto-rétractables ? » Le réglage existait ; il
    // avait été déclaré sans objet, à tort (chapitre 155).
    // ET « LE NOM SOUS CHAQUE OUTIL » EN SORT, QUI FAIT SEIZE : il nommait les
    // boutons d'un tiroir absent, allumé sans rien changer. Un réglage qui ne
    // fait rien n'est pas offert.
    // ET « REVENIR À L'ANCIENNE INTERFACE », QUI FAIT DIX-SEPT (chapitre 177).
    r.egal('il porte les dix-sept entrées', ouverture.entrees.length, 17);
    r.verifie('« Le nom sous chaque outil » n\'y est plus : il ne faisait rien ici',
        !ouverture.entrees.includes('Le nom sous chaque outil'), JSON.stringify(ouverture.entrees));

    // =====================================================================
    // UN CONTRÔLE PAR RÉGLAGE RETROUVÉ
    // =====================================================================
    //
    // Comme pour les vingt du panneau « Séance » : un compte de onze entrées
    // se satisferait de onze noms qui ne font rien. On pose un mouchard sur
    // l'original, on appuie sur l'entrée, et l'on regarde si le clic arrive.
    for (const e of ONZE.filter(x => !x.ancienneSeulement)) {
        const arrive = await page.evaluate(async ({ nom, source }) => {
            if (typeof window.ouvrirLesReglages !== 'function') return null;
            window.ouvrirLesReglages();
            await new Promise(k => setTimeout(k, 300));
            const entree = [...document.querySelectorAll('#panneau-reglages .ps-entree')]
                .find(x => x.textContent.trim() === nom);
            const src = document.getElementById(source);
            if (!entree) return 'entrée absente';
            if (!src) return 'original absent';
            let touche = false;
            const espion = (ev) => { touche = true; ev.stopPropagation(); ev.preventDefault(); };
            src.addEventListener('click', espion, true);
            entree.click();
            await new Promise(k => setTimeout(k, 120));
            src.removeEventListener('click', espion, true);
            if (typeof window.fermerLesReglages === 'function') window.fermerLesReglages();
            return touche;
        }, e);
        r.egal('« ' + e.nom + ' » appelle bien ' + e.source, arrive, true);
    }

    // =====================================================================
    // LES INTERFACES ENTRENT POUR DE BON
    // =====================================================================
    //
    // Elles n'étaient atteignables qu'en passant par « Mes tableaux » puis en
    // changeant d'onglet : un chemin de biais, et le contraire de ce qu'on
    // avait décidé — les interfaces sont l'APPLICATION, donc elles sont
    // derrière « Réglages ».
    const interfaces = await page.evaluate(async () => {
        if (typeof window.ouvrirLesReglages !== 'function') return { absent: true };
        window.ouvrirLesReglages();
        await new Promise(k => setTimeout(k, 350));
        const entree = [...document.querySelectorAll('#panneau-reglages .ps-entree')]
            .find(x => /Mes interfaces/.test(x.textContent));
        if (!entree) return { absent: true };
        entree.click();
        await new Promise(k => setTimeout(k, 700));
        const d = document.getElementById('right-drawer');
        const onglet = document.getElementById('tab-interfaces');
        return {
            absent: false,
            ouvert: !!d && d.classList.contains('open'),
            surLesInterfaces: !!onglet && onglet.classList.contains('active'),
            liste: !!document.getElementById('interfaces-container')
        };
    });
    r.verifie('« Mes interfaces » ouvre le tiroir qui les tient',
        !interfaces.absent && interfaces.ouvert, JSON.stringify(interfaces));
    // ET SUR LE BON ONGLET : l'ouvrir sur « Tableaux » obligerait à cliquer
    // une seconde fois, ce qui est exactement le chemin de biais qu'on
    // voulait supprimer.
    r.egal('et directement sur l\'onglet des interfaces',
        interfaces.surLesInterfaces, true);
    r.egal('la liste des interfaces est bien là', interfaces.liste, true);

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
