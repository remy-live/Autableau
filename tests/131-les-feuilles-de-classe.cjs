// LES FEUILLES DE CLASSE : UN PLAN, PUIS TROIS SORTIES.
//
//   « J'aimerais bien intégrer un outil où on glisse ses classes (ou on
//     importe une liste Pronote) et il prépare un tableau de notes […] il faut
//     que tout tienne sur une feuille […] et pouvoir aussi avoir un fichier
//     pour préparer le conseil de classe […] Et aussi pour rendre des papiers
//     où on coche. […] Quelque chose qui génère des planches de billets de
//     circulation. […] Export en pdf et tableur. »
//
// UNE SEULE GÉOMÉTRIE, TROIS SORTIES. La feuille n'est pas dessinée trois
// fois : on en fabrique un PLAN — des cadres, des traits, des mots et des
// cases, tous situés en millimètres de papier —, et c'est ce plan qu'on peint
// en SVG à l'écran, qu'on écrit dans le PDF et qu'on pose sur le tableau. Si
// l'aperçu et le papier sortaient de deux codes différents, ils finiraient par
// ne plus se ressembler — et c'est l'aperçu que le professeur regarde avant
// d'imprimer vingt-huit exemplaires.
//
// CE CHAPITRE MESURE LE PLAN, PAS DES PIXELS. Un plan est une liste de nombres :
// on lui demande « le dernier élève tient-il au-dessus du pied de page » et il
// répond oui ou non. C'est la leçon des chapitres 15, 19 et 63, qui
// comparaient des pixels d'image rendue et tombaient dès qu'on affinait mieux.
const { creerRapport, ouvrirApp, tableauVierge } = require('./harness.cjs');

const NOMS = ['ALMEIDA Alicia', 'ANGARD Lily-Rose', 'BENALI Yanis', 'CHEN Mei-Lin',
    'DA SILVA Enzo', 'DE LA TOUR Marie', 'DUPONT Jean-Pierre', 'FERREIRA Léa',
    'GARCIA Hugo', 'HADDAD Nour', 'IBRAHIM Sofia', 'JOLY Camille',
    'KASPRZYKOWSKI Maximilien', 'LAMBERT Noé', 'MARTIN Louise', 'MERCIER Gabriel',
    'NGUYEN Tien', 'OUEDRAOGO Fatou', 'PETIT Arthur', 'QUENTIN Jade',
    'ROUSSEAU Tom', 'SANCHEZ Inès', 'TRAORE Moussa', 'ULRICH Lena',
    'VANDENBERGHE-LECOMTE Arthur', 'WEBER Loïc', 'XAVIER Benoît', 'ZHANG Wei'];

const LES_SIX = ['notes', 'cocher', 'conseil', 'matieres', 'synthese', 'billets'];

// La place qu'on avait demandée pour la légende « juste » : celle qu'occupe
// la même phrase écrite à un millimètre quatre-vingt-quinze.
const largeurAttendue = (q) => q.largeur + 0.01;

module.exports = async function (browser) {
    const r = creerRapport('Les feuilles de classe');
    const { context, page, erreurs } = await ouvrirApp(browser,
        { viewport: { width: 1500, height: 950 } });
    await tableauVierge(page);
    await page.waitForFunction(() => typeof planDeLaFeuille === 'function',
        { timeout: 20000 });

    // Un petit outil de mesure, posé une fois : il rend d'un plan les
    // grandeurs qu'on veut éprouver, sans jamais regarder un pixel.
    await page.evaluate(() => {
        window.mesurerLePlan = (quoi, options) => {
            const plan = planDeLaFeuille(quoi, options);
            if (!plan) return null;
            const page0 = plan.pages[0];
            const tout = [];
            plan.pages.forEach(p => p.traces.forEach(t => tout.push(t)));
            // UN MOT OCCUPE DE LA PLACE, il n'est pas un point. En ne
            // relevant que son origine, on ne voyait pas une légende sortir
            // par la droite — et c'est précisément ce qui arrivait à la liste
            // des onze matières au pied du conseil. On la mesure donc, avec la
            // table des largeurs, et selon son ancrage.
            const dedans = (t) => {
                const xs = [], ys = [];
                if (t.t === 'texte') {
                    const l = largeurMm(t.texte, t.gras, t.police);
                    if (t.debout) {
                        // Tourné d'un quart de tour, un mot monte au lieu de
                        // s'étendre : sa largeur devient sa hauteur.
                        xs.push(t.x - t.police, t.x + t.police);
                        ys.push(t.y - l, t.y);
                    } else {
                        const g = t.ancre === 'centre' ? t.x - l / 2
                            : (t.ancre === 'droite' ? t.x - l : t.x);
                        xs.push(g, g + l);
                        ys.push(t.y - t.police, t.y);
                    }
                }
                else if (t.t === 'ligne') { xs.push(t.x1, t.x2); ys.push(t.y1, t.y2); }
                else if (t.t === 'cadre') { xs.push(t.x, t.x + t.w); ys.push(t.y, t.y + t.h); }
                else if (t.t === 'coche') { xs.push(t.x, t.x + t.cote); ys.push(t.y, t.y + t.cote); }
                return { xs, ys };
            };
            let gauche = Infinity, droite = -Infinity, haut = Infinity, bas = -Infinity;
            tout.forEach(t => {
                const b = dedans(t);
                b.xs.forEach(x => { gauche = Math.min(gauche, x); droite = Math.max(droite, x); });
                b.ys.forEach(y => { haut = Math.min(haut, y); bas = Math.max(bas, y); });
            });
            const mots = tout.filter(t => t.t === 'texte').map(t => t.texte);
            return {
                largeur: plan.largeur, hauteur: plan.hauteur, paysage: plan.paysage,
                pages: plan.pages.length,
                geo: plan.geo || null,
                colonnes: page0.colonnes ? page0.colonnes.map(c => ({
                    titre: c.titre, x: c.x, largeur: c.largeur })) : null,
                traces: tout.length,
                coches: tout.filter(t => t.t === 'coche').length,
                debouts: tout.filter(t => t.t === 'texte' && t.debout).map(t => t.texte),
                mots,
                parPage: plan.pages.map(p => p.traces.filter(t => t.t === 'texte').length),
                boite: { gauche, droite, haut, bas },
                polices: tout.filter(t => t.t === 'texte').map(t => t.police)
            };
        };
        window.OPTIONS = (sup) => Object.assign({
            eleves: window.NOMS_ESSAI, classe: '4e B', periode: 'Trimestre 2'
        }, sup || {});
    });
    await page.evaluate((noms) => { window.NOMS_ESSAI = noms; }, NOMS);

    // =========================================================================
    // LES SIX FEUILLES EXISTENT, ET AUCUNE NE DÉBORDE
    // =========================================================================
    // « Il faut que tout tienne sur une feuille. » Ce n'est pas une façon de
    // parler : une feuille A4 fait deux cent dix millimètres sur deux cent
    // quatre-vingt-dix-sept, et ce qui dépasse n'est pas imprimé. On mesure
    // donc, pour chacune des six, que PAS UN TRAIT ne sort du papier.
    const six = await page.evaluate((cles) => {
        const out = {};
        cles.forEach(c => { out[c] = window.mesurerLePlan(c, window.OPTIONS()); });
        return out;
    }, LES_SIX);

    LES_SIX.forEach(c => {
        r.verifie(`« ${c} » fabrique au moins une feuille`,
            !!six[c] && six[c].pages >= 1, JSON.stringify(six[c] && six[c].pages));
    });
    LES_SIX.forEach(c => {
        const m = six[c];
        r.verifie(`« ${c} » ne sort pas du papier`,
            !!m && m.boite.gauche >= 0 && m.boite.droite <= m.largeur + 1e-6
            && m.boite.haut >= 0 && m.boite.bas <= m.hauteur + 1e-6,
            m ? JSON.stringify(m.boite) + ' dans ' + m.largeur + '×' + m.hauteur : '');
    });
    // Et rien ne vient se poser dans la marge que les imprimantes familiales
    // ne savent pas atteindre.
    LES_SIX.forEach(c => {
        const m = six[c];
        r.verifie(`« ${c} » respecte ses marges`,
            !!m && m.boite.gauche >= 10 - 1e-6 && m.boite.droite <= m.largeur - 10 + 1e-6,
            m ? JSON.stringify(m.boite) : '');
    });
    r.verifie('le conseil est le seul en paysage',
        LES_SIX.filter(c => six[c].paysage).join(',') === 'conseil',
        LES_SIX.filter(c => six[c].paysage).join(','));

    // =========================================================================
    // LA LISTE DESCEND JUSQU'AU PIED DE PAGE
    // =========================================================================
    // « Idéalement pour les listes de classe il faudrait que ça occupe toute la
    // hauteur de la feuille. » Vingt-huit élèves sur une feuille de notes : la
    // dernière ligne doit finir tout en bas, pas au tiers.
    const occupe = await page.evaluate(() => {
        const prendre = (combien) => {
            const noms = window.NOMS_ESSAI.slice(0, combien);
            const m = window.mesurerLePlan('notes', window.OPTIONS({ eleves: noms }));
            return { pages: m.pages, ligne: m.geo.ligneMm, reste: m.geo.resteMm,
                     parPage: m.geo.parPage, bas: m.boite.bas, hauteur: m.hauteur };
        };
        return { vingtHuit: prendre(28), douze: prendre(12), six: prendre(6) };
    });
    r.verifie('vingt-huit élèves tiennent sur une feuille',
        occupe.vingtHuit.pages === 1, JSON.stringify(occupe.vingtHuit));
    r.verifie('et ils l\'occupent jusqu\'en bas',
        occupe.vingtHuit.reste < 0.01, JSON.stringify(occupe.vingtHuit));
    r.verifie('douze élèves ne tirent pas leurs lignes à l\'infini',
        occupe.douze.ligne <= 11 + 1e-6, JSON.stringify(occupe.douze));
    r.verifie('et le bas de la feuille reste franchement blanc',
        occupe.douze.reste > 80, JSON.stringify(occupe.douze));
    r.verifie('six élèves non plus', occupe.six.ligne <= 11 + 1e-6,
        JSON.stringify(occupe.six));

    // UNE CLASSE QUI NE TIENT PAS PASSE À DEUX FEUILLES, À PARTS ÉGALES.
    const deuxFeuilles = await page.evaluate(() => {
        const gros = [];
        for (let i = 0; i < 44; i++) gros.push('NOM' + i + ' Prénom' + i);
        const m = window.mesurerLePlan('notes', window.OPTIONS({ eleves: gros }));
        const force = window.mesurerLePlan('conseil',
            window.OPTIONS({ eleves: gros, pages: '1' }));
        const deux = window.mesurerLePlan('conseil',
            window.OPTIONS({ eleves: gros, pages: '2' }));
        return {
            pages: m.pages, parPage: m.geo.parPage, ligne: m.geo.ligneMm,
            force: { pages: force.pages, ligne: force.geo.ligneMm,
                     sous: force.geo.sousLePlancher, bas: force.boite.bas,
                     hauteur: force.hauteur },
            deux: { pages: deux.pages, parPage: deux.geo.parPage },
            motsDeLaPremiere: m.mots.filter(t => /Page 1 sur/.test(t))
        };
    });
    r.verifie('quarante-quatre élèves passent à deux feuilles',
        deuxFeuilles.pages === 2, JSON.stringify(deuxFeuilles));
    r.egal('et se partagent à parts égales', deuxFeuilles.parPage, 22);
    r.verifie('leurs lignes restent au-dessus du plancher',
        deuxFeuilles.ligne >= 6, String(deuxFeuilles.ligne));
    r.verifie('la feuille annonce qu\'il y en a une seconde',
        deuxFeuilles.motsDeLaPremiere.length === 1,
        JSON.stringify(deuxFeuilles.motsDeLaPremiere));
    // ET SA LIGNE LUI EST RÉSERVÉE D'AVANCE. Dans la maquette la mention
    // s'écrivait dans l'en-tête : elle le faisait grandir, la place mesurée
    // n'était plus celle qu'on avait, et il fallait tout remesurer une
    // seconde fois. Au pied, dont la hauteur est retenue qu'il y ait quelque
    // chose à dire ou non, elle ne coûte rien — à condition que personne ne
    // vienne s'asseoir dessus.
    const placeDeLaMention = await page.evaluate(() => {
        const gros = [];
        for (let i = 0; i < 44; i++) gros.push('NOM' + i + ' Prénom' + i);
        const plan = planDeLaFeuille('notes', window.OPTIONS({ eleves: gros }));
        const p0 = plan.pages[0];
        const mention = p0.traces.find(t => t.t === 'texte' && /Page 1 sur/.test(t.texte));
        const pieds = p0.traces.filter(t => t.t === 'texte' && t !== mention
            && t.y > plan.hauteur - 20);
        return {
            mention: mention ? mention.y : null,
            hautDeLaMention: mention ? mention.y - mention.police : null,
            basDeLaGrille: p0.bas,
            piedLePlusHaut: pieds.length ? Math.min.apply(null,
                pieds.map(t => t.y - t.police)) : null
        };
    });
    r.verifie('la grille s\'arrête au-dessus de la mention',
        placeDeLaMention.basDeLaGrille <= placeDeLaMention.hautDeLaMention,
        JSON.stringify(placeDeLaMention));
    r.verifie('et la mention ne s\'assoit pas sur les légendes du pied',
        placeDeLaMention.mention <= placeDeLaMention.piedLePlusHaut,
        JSON.stringify(placeDeLaMention));
    // ET CE QUI NE TIENT PAS NE SE TASSE PAS EN SILENCE : sur une feuille
    // imposée, on descend sous le plancher, on le DIT, et l'on ne déborde
    // toujours pas.
    r.egal('« sur une feuille » n\'en fait qu\'une', deuxFeuilles.force.pages, 1);
    r.verifie('en descendant sous le plancher', deuxFeuilles.force.sous
        && deuxFeuilles.force.ligne < 6, JSON.stringify(deuxFeuilles.force));
    r.verifie('sans déborder pour autant',
        deuxFeuilles.force.bas <= deuxFeuilles.force.hauteur,
        JSON.stringify(deuxFeuilles.force));
    r.egal('« sur deux feuilles » en fait deux', deuxFeuilles.deux.pages, 2);

    // =========================================================================
    // CE QUI EST OPTIONNEL L'EST VRAIMENT
    // =========================================================================
    //
    // « Il faut que les décisions du conseil, félicitations, compliments,
    //   encouragements et cetera, soient optionnelles car parfois dans
    //   certains établissements il n'y a pas cela. »
    const options = await page.evaluate(() => {
        const col = (m) => (m.colonnes || []).map(c => c.titre);
        const avec = window.mesurerLePlan('conseil', window.OPTIONS());
        const sans = window.mesurerLePlan('conseil', window.OPTIONS({ decisions: false }));
        const autres = window.mesurerLePlan('conseil', window.OPTIONS({
            intitulesDecisions: 'Tableau d\'honneur\nTableau d\'excellence' }));
        const sansMoyennes = window.mesurerLePlan('conseil',
            window.OPTIONS({ moyennes: false }));
        const avecEtab = window.mesurerLePlan('notes',
            window.OPTIONS({ etablissement: 'Collège Jean-Moulin' }));
        const sansEtab = window.mesurerLePlan('notes', window.OPTIONS());
        const sansBande = window.mesurerLePlan('notes', window.OPTIONS({ bande: false }));
        const avecBande = window.mesurerLePlan('notes', window.OPTIONS());
        // La bande se reconnaît à SA MARQUE, pas à sa couleur : la couleur
        // se choisit désormais, et compter les rectangles gris ne compterait
        // plus rien le jour où le professeur les met en bleu.
        const compterBandes = (q, o) => {
            const plan = planDeLaFeuille(q, o);
            return plan.pages[0].traces.filter(t => t.t === 'cadre' && t.bande).length;
        };
        return {
            avec: col(avec), sans: col(sans), autres: col(autres),
            sansMoyennes: col(sansMoyennes),
            cochesAvec: avec.coches, cochesSans: sans.coches,
            etabEcrit: avecEtab.mots.includes('Collège Jean-Moulin'),
            etabAbsent: !sansEtab.mots.includes('Collège Jean-Moulin'),
            // L'absence d'établissement ne laisse pas un blanc : la feuille
            // remonte et gagne de la place pour les élèves.
            hautAvec: avecEtab.geo.ligneMm, hautSans: sansEtab.geo.ligneMm,
            bandesAvec: compterBandes('notes', window.OPTIONS()),
            bandesSans: compterBandes('notes', window.OPTIONS({ bande: false })),
            syntheseAvec: window.mesurerLePlan('synthese',
                window.OPTIONS()).mots.includes('Répartition des moyennes'),
            syntheseSans: window.mesurerLePlan('synthese',
                window.OPTIONS({ repartition: false }))
                .mots.includes('Répartition des moyennes'),
            syntheseDecisions: window.mesurerLePlan('synthese',
                window.OPTIONS()).mots.includes('Félicitations'),
            syntheseSansDecisions: window.mesurerLePlan('synthese',
                window.OPTIONS({ decisions: false })).mots.includes('Félicitations')
        };
    });
    r.verifie('les décisions sont là par défaut',
        options.avec.slice(-5).join(',') === 'F,C,E,M,A', options.avec.join(','));
    r.verifie('et elles s\'enlèvent entièrement',
        options.sans.filter(t => ['F', 'C', 'E', 'M', 'A'].includes(t)).length === 0,
        options.sans.join(','));
    r.verifie('leurs cases à cocher partent avec elles',
        options.cochesAvec > 0 && options.cochesSans === 0,
        options.cochesAvec + ' → ' + options.cochesSans);
    // ET LEURS INTITULÉS SE RETAPENT : un collège dit « avertissement de
    // travail », un autre « tableau d'honneur ».
    r.verifie('on peut les remplacer par les siens',
        options.autres.slice(-2).join(',') === 'T,T2', options.autres.join(','));
    r.verifie('et deux décisions qui commencent pareil se distinguent',
        options.autres.slice(-2)[0] !== options.autres.slice(-2)[1],
        options.autres.join(','));
    r.verifie('les moyennes par matière s\'enlèvent aussi',
        options.sansMoyennes.indexOf('Fra') === -1
        && options.avec.indexOf('Fra') > 0, options.sansMoyennes.join(','));
    r.verifie('l\'établissement s\'écrit quand on le demande', options.etabEcrit);
    r.verifie('et n\'apparaît pas quand on ne le demande pas', options.etabAbsent);
    r.verifie('et son absence rend la place aux élèves',
        options.hautSans > options.hautAvec,
        options.hautAvec + ' → ' + options.hautSans);
    r.verifie('une ligne sur deux est grisée',
        options.bandesAvec >= 13 && options.bandesAvec <= 14,
        String(options.bandesAvec));
    r.egal('et le grisé s\'enlève', options.bandesSans, 0);
    // « Idem pour la répartition des moyennes. »
    r.verifie('la répartition des moyennes est là par défaut', options.syntheseAvec);
    r.verifie('et elle s\'enlève', options.syntheseSans === false);
    r.verifie('les décisions figurent aussi sur la synthèse',
        options.syntheseDecisions);
    r.verifie('et s\'en retirent de même', options.syntheseSansDecisions === false);

    // =========================================================================
    // LA COULEUR DE L'ALTERNANCE SE CHOISIT
    // =========================================================================
    //
    //   « J'aimerais pouvoir choisir les couleurs d'alternance. »
    //
    // Le gris convient à l'imprimante noir et blanc de la salle des
    // professeurs ; un bleu très pâle se lit mieux sur une feuille qu'on
    // garde, et un jaune distingue d'un coup d'œil la feuille d'une classe de
    // celle d'une autre quand on en tient six dans la main.
    const couleurs = await page.evaluate(() => {
        const bandes = (o) => {
            const plan = planDeLaFeuille('notes', window.OPTIONS(o));
            return plan.pages[0].traces.filter(t => t.t === 'cadre' && t.bande)
                .map(t => t.fond);
        };
        const uniques = (l) => [...new Set(l)];
        return {
            parDefaut: uniques(bandes({})),
            choisie: uniques(bandes({ couleurBande: '#e8f1fb' })),
            // Une valeur qui n'est pas une couleur ne doit pas peindre du
            // « undefined » : on retombe sur le gris.
            absurde: uniques(bandes({ couleurBande: 'bleu ciel' })),
            vide: uniques(bandes({ couleurBande: '' })),
            // La synthèse a ses propres bandes, sous les décisions : elles
            // suivent la même couleur, sinon la feuille serait bicolore.
            synthese: uniques(planDeLaFeuille('synthese',
                window.OPTIONS({ couleurBande: '#fdf3dc' })).pages[0].traces
                .filter(t => t.t === 'cadre' && t.bande).map(t => t.fond)),
            // Et la couleur traverse jusqu'au SVG peint.
            dansLeSVG: (() => {
                const d = document.createElement('div');
                d.innerHTML = feuilleEnSVG(planDeLaFeuille('notes',
                    window.OPTIONS({ couleurBande: '#e9f5ea' })), 0);
                return [...d.querySelectorAll('rect')]
                    .some(r2 => (r2.getAttribute('fill') || '').toLowerCase() === '#e9f5ea');
            })()
        };
    });
    r.egal('sans rien demander, l\'alternance est grise',
        couleurs.parDefaut, ['#f0f0f0']);
    r.egal('la couleur demandée est celle qui est peinte',
        couleurs.choisie, ['#e8f1fb']);
    r.egal('et toutes les bandes ont la même', couleurs.choisie.length, 1);
    r.egal('une valeur qui n\'est pas une couleur retombe sur le gris',
        couleurs.absurde, ['#f0f0f0']);
    r.egal('une couleur vide aussi', couleurs.vide, ['#f0f0f0']);
    r.egal('la synthèse suit la même couleur', couleurs.synthese, ['#fdf3dc']);
    r.verifie('et la couleur arrive jusqu\'au SVG peint', couleurs.dansLeSVG);

    // =========================================================================
    // LE TITRE PORTE LA CLASSE
    // =========================================================================
    //
    //   « Écris Relevé de note des 4B. »
    //   « Pour les documents à rendre tu rajoutes la classe. »
    //
    // Une feuille qu'on retrouve trois semaines plus tard dans une pile doit
    // dire de quelle classe elle est D'UN COUP D'ŒIL : le petit coin en haut à
    // droite ne se lit pas quand la feuille dépasse d'un classeur.
    const titres = await page.evaluate(() => {
        const titre = (q, o) => {
            const plan = planDeLaFeuille(q, window.OPTIONS(o));
            const gros = plan.pages[0].traces.filter(t => t.t === 'texte'
                && t.police >= 4).map(t => t.texte);
            return gros[0];
        };
        const tousLesMots = (q, o) => planDeLaFeuille(q, window.OPTIONS(o))
            .pages[0].traces.filter(t => t.t === 'texte').map(t => t.texte);
        return {
            notes: titre('notes'),
            cocher: titre('cocher'),
            conseil: titre('conseil'),
            // Le mot de liaison change avec le titre : « la synthèse de la
            // classe 4e B », et non « de la classe DES 4e B ».
            synthese: titre('synthese'),
            matieres: titre('matieres'),
            billets: titre('billets'),
            sansClasse: titre('notes', { classe: '' }),
            // Et la classe n'est pas écrite deux fois sur la même feuille.
            combienDeFois: tousLesMots('notes').filter(t => /4e B/.test(t)).length,
            // La matière, elle, reste dans le petit coin : elle n'est pas
            // l'identité de la feuille, elle est un détail de celle-ci.
            matiereAuCoin: tousLesMots('notes', { matiere: 'Mathématiques' })
                .includes('Mathématiques')
        };
    });
    r.egal('le relevé de notes porte la classe', titres.notes,
        'Relevé de notes des 4e B');
    r.egal('les documents à rendre aussi', titres.cocher,
        'Documents à rendre des 4e B');
    r.egal('le conseil de classe aussi', titres.conseil,
        'Conseil de classe des 4e B');
    r.egal('la synthèse la pose en apposition', titres.synthese,
        'Synthèse de la classe 4e B');
    r.egal('les appréciations par matière la posent après un tiret',
        titres.matieres, 'Appréciations par matière — 4e B');
    r.egal('les billets la portent aussi', titres.billets,
        'Billets de circulation des 4e B');
    r.egal('sans classe, le titre reste le titre', titres.sansClasse,
        'Relevé de notes');
    r.egal('et la classe n\'est écrite qu\'une fois', titres.combienDeFois, 1);
    r.verifie('la matière, elle, reste dans le petit coin', titres.matiereAuCoin);

    // =========================================================================
    // RIEN SOUS LA FEUILLE QUI NE SERVE À CELUI QUI LA REMPLIT
    // =========================================================================
    //
    //   « Ne mets pas le petit texte en dessous. »
    //
    // Il y avait là une phrase qui expliquait l'outil — « on y écrit le devoir
    // debout, le jour où on le donne » — et le professeur, lui, l'avait
    // compris en voyant la bande vide. Une feuille distribuée en classe n'est
    // pas une notice. Ce qui reste en bas dit quelque chose d'UTILE : à qui
    // remettre la feuille, où découper, ce que veulent dire les abréviations.
    const dessous = await page.evaluate(() => {
        // On retire la période : c'est une information, elle a le droit de
        // rester en bas. Ce qu'on mesure ici, c'est l'absence de ce qui ne
        // sert à rien.
        const bas = (q, o) => {
            const plan = planDeLaFeuille(q, window.OPTIONS(
                Object.assign({ periode: '' }, o || {})));
            const p0 = plan.pages[0];
            return {
                mots: p0.traces.filter(t => t.t === 'texte'
                    && t.y > plan.hauteur - 22).map(t => t.texte),
                traits: p0.traces.filter(t => t.t === 'ligne'
                    && t.y1 > plan.hauteur - 22).length
            };
        };
        const gros = [];
        for (let i = 0; i < 44; i++) gros.push('NOM' + i + ' Prénom' + i);
        return {
            notes: bas('notes'),
            notesAvecPeriode: bas('notes', { periode: 'Trimestre 2' }),
            cocher: bas('cocher'),
            synthese: bas('synthese'),
            conseil: bas('conseil'),
            matieres: bas('matieres'),
            billets: bas('billets'),
            surDeuxFeuilles: bas('notes', { eleves: gros })
        };
    });
    r.egal('le relevé de notes ne porte plus rien en bas',
        dessous.notes.mots, []);
    r.egal('et pas davantage un trait qui ne souligne rien',
        dessous.notes.traits, 0);
    r.egal('les documents à rendre non plus', dessous.cocher.mots, []);
    r.egal('ni la synthèse', dessous.synthese.mots, []);
    // MAIS LA PLACE RESTE RÉSERVÉE : c'est elle qui tient la géométrie, et une
    // feuille qui gagne une mention de page ne doit pas être remesurée.
    r.verifie('la mention des pages revient quand il le faut',
        dessous.surDeuxFeuilles.mots.some(t => /Page 1 sur 2/.test(t)),
        JSON.stringify(dessous.surDeuxFeuilles));
    r.verifie('et elle est alors soulignée',
        dessous.surDeuxFeuilles.traits === 1,
        JSON.stringify(dessous.surDeuxFeuilles));
    // Ce qui dit quelque chose d'utile reste.
    r.verifie('le conseil garde la légende de ses abréviations',
        dessous.conseil.mots.some(t => /Fra français/.test(t)),
        JSON.stringify(dessous.conseil.mots));
    r.verifie('la feuille par matière dit à qui la remettre',
        dessous.matieres.mots.includes('À remettre au professeur principal'),
        JSON.stringify(dessous.matieres.mots));
    r.verifie('et les billets disent où découper',
        dessous.billets.mots.includes('Découper suivant les pointillés'),
        JSON.stringify(dessous.billets.mots));
    // Et plus de réclame : la feuille est au professeur, pas à l'outil.
    r.verifie('aucune feuille ne porte plus le nom de l\'application',
        !['notes', 'cocher', 'synthese', 'conseil', 'matieres', 'billets']
            .some(q => dessous[q].mots.some(t => /Au Tableau/.test(t))),
        JSON.stringify(Object.keys(dessous).map(k => dessous[k].mots)));
    // La période, elle, est une information : elle reste à droite.
    r.verifie('la période demandée reste écrite en bas à droite',
        dessous.notesAvecPeriode.mots.includes('Trimestre 2'),
        JSON.stringify(dessous.notesAvecPeriode.mots));
    r.egal('et elle fait revenir le trait', dessous.notesAvecPeriode.traits, 1);

    // =========================================================================
    // LE NOMBRE DE COLONNES À COCHER
    // =========================================================================
    //
    //   « Et on peut choisir le nombre de colonnes. »
    const aCocher = await page.evaluate(() => {
        const col = (o) => {
            const plan = planDeLaFeuille('cocher', window.OPTIONS(o));
            const c = plan.pages[0].colonnes
                .filter(x => x.titre !== 'N°' && x.titre !== 'Nom et prénom');
            return { combien: c.length, titres: c.map(x => x.titre) };
        };
        const coches = (o) => planDeLaFeuille('cocher', window.OPTIONS(o))
            .pages[0].traces.filter(t => t.t === 'coche').length;
        return {
            parDefaut: col({}),
            trois: col({ colonnesACocher: 3 }),
            dix: col({ colonnesACocher: 10 }),
            // Les intitulés remplissent les PREMIÈRES ; les autres restent
            // vides, à écrire debout le jour où l'on ramasse.
            avecIntitules: col({ colonnesACocher: 4, aCocher: 'Carnet\nMot signé' }),
            // Plus d'intitulés que de colonnes : on n'invente pas de colonne.
            tropDIntitules: col({ colonnesACocher: 2,
                aCocher: 'Un\nDeux\nTrois\nQuatre' }),
            zero: col({ colonnesACocher: 0 }),
            cochesTrois: coches({ colonnesACocher: 3 }),
            devoirsZero: planDeLaFeuille('notes', window.OPTIONS({ devoirs: 0 }))
                .pages[0].colonnes.filter(c => c.titre !== 'N°'
                    && c.titre !== 'Nom et prénom' && c.titre !== 'Moy.').length
        };
    });
    r.egal('cinq colonnes par défaut', aCocher.parDefaut.combien, 5);
    r.egal('on peut n\'en demander que trois', aCocher.trois.combien, 3);
    r.egal('ou dix', aCocher.dix.combien, 10);
    r.egal('les intitulés remplissent les premières',
        aCocher.avecIntitules.titres, ['Carnet', 'Mot signé', '', '']);
    r.egal('et un intitulé de trop n\'ajoute pas de colonne',
        aCocher.tropDIntitules.combien, 2);
    r.egal('en demander zéro en rend une, pas cinq', aCocher.zero.combien, 1);
    r.egal('et la même règle vaut pour les devoirs',
        aCocher.devoirsZero, 1);
    r.egal('chaque élève a une case par colonne',
        aCocher.cochesTrois, 28 * 3);

    // =========================================================================
    // UNE LÉGENDE QUI NE TIENT PAS SE RÉTRÉCIT, PUIS SE COUPE
    // =========================================================================
    // Celle du conseil nomme les onze matières. Écrite telle quelle, elle
    // sortait de la feuille par la droite et passait par-dessus la mention des
    // pages. On la rétrécit AVANT de la couper : un mot plus petit se lit
    // encore, un mot coupé est perdu. Mais jamais sous un millimètre huit —
    // en dessous ce n'est plus de la lecture, c'est de la décoration.
    const legende = await page.evaluate(() => {
        const mesure = (t, large) => {
            const q = texteQuiTient(t, large, 2.2);
            return { texte: q.texte, police: Number(q.police.toFixed(2)),
                     largeur: Number(largeurMm(q.texte, false, q.police).toFixed(2)),
                     coupe: q.texte.endsWith('…') };
        };
        const onze = 'Fra français · Mat mathématiques · HG histoire-géographie'
            + ' · Ang anglais · Esp espagnol · SVT sciences de la vie et de la terre'
            + ' · PC physique-chimie · TEC technologie';
        return {
            court: mesure('Au Tableau !', 80),
            juste: mesure(onze, largeurMm(onze, false, 1.95)),
            trop: mesure(onze, 40),
            vide: texteQuiTient('', 40, 2.2)
        };
    });
    r.egal('une légende qui tient garde sa taille', legende.court.police, 2.2);
    r.egal('et son texte entier', legende.court.texte, 'Au Tableau !');
    r.verifie('une légende un peu trop longue est rétrécie, pas coupée',
        legende.juste.coupe === false && legende.juste.police < 2.2,
        JSON.stringify(legende.juste));
    r.verifie('et elle tient alors dans la place',
        legende.juste.largeur <= largeurAttendue(legende.juste),
        JSON.stringify(legende.juste));
    r.verifie('une légende beaucoup trop longue est coupée',
        legende.trop.coupe && legende.trop.largeur <= 40,
        JSON.stringify(legende.trop));
    r.verifie('mais jamais écrite sous un millimètre huit',
        legende.trop.police >= 1.8, String(legende.trop.police));
    r.egal('une légende vide ne fait rien', legende.vide.texte, '');

    // =========================================================================
    // LA COLONNE DES NOMS S'ARRÊTE AU PLUS LONG
    // =========================================================================
    // « Je trouve que la colonne pour les prénoms est trop grande, il faut
    // s'arrêter au plus long nom et prénom et ne pas hésiter à couper les noms
    // composés. » Ces millimètres-là vont aux colonnes où l'on écrit.
    const colonne = await page.evaluate(() => {
        const large = (noms) => {
            const m = window.mesurerLePlan('notes', window.OPTIONS({ eleves: noms }));
            return m.colonnes[1].largeur;
        };
        const courts = ['LI Bo', 'WU An', 'KIM Sun'];
        const avecRallonge = courts.concat(['VANDENBERGHE-LECOMTE Arthur']);
        const plan = planDeLaFeuille('notes', window.OPTIONS({ eleves: avecRallonge }));
        const ecrits = plan.pages[0].traces.filter(t => t.t === 'texte' && t.gras
            && /VANDEN/.test(t.texte)).map(t => t.texte);
        return {
            courts: large(courts), avecRallonge: large(avecRallonge),
            toute: large(window.NOMS_ESSAI),
            coupe: ecrits
        };
    });
    r.verifie('trois noms courts donnent une colonne courte',
        colonne.courts < 16, String(colonne.courts));
    r.verifie('bien plus courte que le plafond',
        colonne.courts < 36 * 0.5, String(colonne.courts));
    r.verifie('un nom à rallonge l\'élargit',
        colonne.avecRallonge > colonne.courts,
        colonne.courts + ' → ' + colonne.avecRallonge);
    r.verifie('mais jamais au-delà de son plafond',
        colonne.avecRallonge <= 36 + 2.5 && colonne.toute <= 36 + 2.5,
        colonne.avecRallonge + ' / ' + colonne.toute);
    r.verifie('et le nom à rallonge est coupé, pas laissé à déborder',
        colonne.coupe.length === 1 && colonne.coupe[0].includes('…'),
        JSON.stringify(colonne.coupe));

    // =========================================================================
    // L'EN-TÊTE DES DEVOIRS EST HAUT ET VIDE
    // =========================================================================
    // « Je préfère laisser de la place pour écrire verticalement les intitulés
    // des devoirs. » Le professeur écrit « contrôle n° 2 » debout, le jour où
    // il le donne — pas six semaines avant, dans un outil.
    const devoirs = await page.evaluate(() => {
        const vide = window.mesurerLePlan('notes', window.OPTIONS());
        const ecrit = window.mesurerLePlan('notes', window.OPTIONS({
            intitulesDevoirs: 'Contrôle n° 1\nDevoir maison\nInterro' }));
        const quatre = window.mesurerLePlan('notes', window.OPTIONS({ devoirs: 4 }));
        const douze = window.mesurerLePlan('notes', window.OPTIONS({ devoirs: 12 }));
        const colDevoir = (m) => m.colonnes.filter(c =>
            c.titre !== 'N°' && c.titre !== 'Nom et prénom' && c.titre !== 'Moy.').length;
        return {
            debautsVides: vide.debouts.filter(Boolean).length,
            debautsEcrits: ecrit.debouts.filter(Boolean),
            quatre: colDevoir(quatre), douze: colDevoir(douze),
            largeurQuatre: quatre.colonnes[2].largeur,
            largeurDouze: douze.colonnes[2].largeur,
            egales: (() => {
                const l = douze.colonnes.slice(2, 14).map(c => Number(c.largeur.toFixed(6)));
                return new Set(l).size;
            })()
        };
    });
    r.egal('sans intitulés, l\'en-tête ne porte aucun mot debout',
        devoirs.debautsVides, 0);
    r.egal('avec intitulés, ils y sont, debout',
        devoirs.debautsEcrits, ['Contrôle n° 1', 'Devoir maison', 'Interro']);
    r.egal('quatre devoirs font quatre colonnes', devoirs.quatre, 4);
    r.egal('douze en font douze', devoirs.douze, 12);
    r.verifie('et douze colonnes sont plus étroites que quatre',
        devoirs.largeurDouze < devoirs.largeurQuatre,
        devoirs.largeurQuatre + ' → ' + devoirs.largeurDouze);
    // Une colonne de devoir plus large qu'une autre n'aurait aucun sens : on y
    // écrit tous la même chose, une note sur vingt.
    r.egal('toutes les colonnes de devoir ont la même largeur', devoirs.egales, 1);

    // ET L'INTITULÉ ORDINAIRE SE POSE EN BAS DE LA BANDE. Centré, il flottait
    // au milieu d'un rectangle vide et donnait à croire que le blanc du dessus
    // lui appartenait — alors qu'il est réservé au professeur.
    const enBas = await page.evaluate(() => {
        const plan = planDeLaFeuille('notes', window.OPTIONS());
        const t = plan.pages[0].traces;
        const titre = t.find(x => x.t === 'texte' && x.texte === 'Nom et prénom');
        const bande = t.find(x => x.t === 'cadre' && x.fond === '#fafafa');
        // La bande grisée d'une ligne sur deux traverse TOUTE la ligne, colonne
        // des noms comprise : s'arrêter avant le nom lui ôterait son office,
        // qui est de ne pas se tromper de ligne en lisant vers la droite.
        const grise = t.find(x => x.t === 'cadre' && x.fond === '#f0f0f0');
        const cadre = t.find(x => x.t === 'cadre' && !x.fond && x.trait === '#1a1a1a');
        return {
            titre: titre ? titre.y : null,
            bandeHaut: bande ? bande.y : null, bandeBas: bande ? bande.y + bande.h : null,
            griseGauche: grise ? grise.x : null, griseLarge: grise ? grise.w : null,
            cadreGauche: cadre ? cadre.x : null, cadreLarge: cadre ? cadre.w : null
        };
    });
    r.verifie('l\'intitulé se pose dans le bas de la bande, pas au milieu',
        enBas.titre > enBas.bandeHaut + (enBas.bandeBas - enBas.bandeHaut) * 0.75,
        JSON.stringify(enBas));
    r.verifie('la ligne grisée part du bord gauche de la grille',
        Math.abs(enBas.griseGauche - enBas.cadreGauche) < 1e-9, JSON.stringify(enBas));
    r.verifie('et va jusqu\'au bord droit',
        Math.abs(enBas.griseLarge - enBas.cadreLarge) < 1e-9, JSON.stringify(enBas));

    // =========================================================================
    // LA SYNTHÈSE N'INVENTE AUCUN CHIFFRE
    // =========================================================================
    // L'application ne tient pas les notes des élèves. Une moyenne générale
    // calculée sur rien, imprimée en gros au haut de la feuille du conseil et
    // lue à voix haute, serait pire que pas de synthèse du tout.
    const synthese = await page.evaluate(() => {
        const m = window.mesurerLePlan('synthese', window.OPTIONS());
        const chiffres = m.mots.filter(t => /^[\d,]+$/.test(String(t)));
        return { chiffres, effectif: m.mots.includes('28'),
                 tranches: TRANCHES_DE_MOYENNE.every(t => m.mots.includes(t)),
                 libelles: ['élèves', 'moyenne générale', 'la plus basse',
                            'la plus haute'].every(t => m.mots.includes(t)) };
    });
    r.egal('le seul chiffre imprimé est l\'effectif, qu\'on connaît',
        synthese.chiffres, ['28']);
    r.verifie('les quatre cases sont nommées', synthese.libelles);
    r.verifie('et les six tranches de moyenne aussi', synthese.tranches);

    // =========================================================================
    // LES BILLETS
    // =========================================================================
    //
    //   « Il manque le retour, le nom du professeur et la salle. »
    //   « Pour le numéro du billet on repart à 1. »
    const billets = await page.evaluate(() => {
        const nom = window.mesurerLePlan('billets', window.OPTIONS());
        const blanc = window.mesurerLePlan('billets',
            window.OPTIONS({ billetsNominatifs: false, planches: 3 }));
        const petite = window.mesurerLePlan('billets',
            window.OPTIONS({ eleves: window.NOMS_ESSAI.slice(0, 4) }));
        return {
            planches: nom.pages, planchesBlanches: blanc.pages,
            petite: petite.pages,
            numeros: nom.mots.filter(t => /^n° /.test(String(t))),
            champs: ['Professeur', 'Salle', 'Date', 'Sortie à', 'Retour à',
                     'Destination', 'Motif'].every(c => nom.mots.includes(c)),
            signature: nom.mots.filter(t => t === 'Signature du professeur').length,
            premierNom: nom.mots.includes('ALMEIDA'),
            blancSansNom: !blanc.mots.includes('ALMEIDA')
                && blanc.mots.includes('Élève')
        };
    });
    r.egal('vingt-huit élèves font cinq planches', billets.planches, 5);
    r.egal('quatre élèves n\'en font qu\'une', billets.petite, 1);
    r.egal('et l\'on peut demander trois planches à blanc',
        billets.planchesBlanches, 3);
    r.verifie('le professeur, la salle et le RETOUR y sont', billets.champs);
    r.egal('chaque billet a sa ligne de signature', billets.signature, 30);
    r.egal('la numérotation repart à 1', billets.numeros[0], 'n° 1');
    r.egal('et court sur toutes les planches', billets.numeros.length, 30);
    r.egal('jusqu\'à trente', billets.numeros[29], 'n° 30');
    r.verifie('une planche nominative porte les noms', billets.premierNom);
    r.verifie('une planche à blanc porte une ligne à remplir', billets.blancSansNom);

    // =========================================================================
    // LE MÊME PLAN, PEINT EN SVG
    // =========================================================================
    const svg = await page.evaluate(() => {
        const plan = planDeLaFeuille('notes', window.OPTIONS());
        const s = feuilleEnSVG(plan, 0);
        const pix = feuilleEnSVG(plan, 0, { parMillimetre: 4 });
        const d = document.createElement('div');
        d.innerHTML = s;
        const el = d.querySelector('svg');
        return {
            commence: s.slice(0, 5),
            enMm: /width="210mm" height="297mm"/.test(s),
            enPixels: /width="840" height="1188"/.test(pix),
            // Le « viewBox » reste en millimètres dans les deux cas : c'est ce
            // qui fait qu'un trait de deux dixièmes s'écrit « 0.2 ».
            boite: el.getAttribute('viewBox'),
            fonte: (el.getAttribute('font-family') || '').includes('Helvetica'),
            textes: d.querySelectorAll('text').length,
            cadres: d.querySelectorAll('rect').length,
            traits: d.querySelectorAll('line').length,
            // Un nom qui contient une esperluette ne doit pas casser le SVG.
            // Une esperluette et des chevrons dans un nom ne doivent ni
            // casser le SVG ni ressortir en « &amp;amp; ». Le nom est en gras,
            // le prénom à côté : on recolle les deux pour vérifier.
            echappe: (() => {
                const p2 = planDeLaFeuille('notes', window.OPTIONS({
                    eleves: [{ nom: 'DUPONT & Fils', prenom: '<Marie>' }] }));
                const d2 = document.createElement('div');
                d2.innerHTML = feuilleEnSVG(p2, 0);
                return [...d2.querySelectorAll('text')].map(t => t.textContent)
                    .filter(t => /DUPONT|Marie/.test(t)).join(' ');
            })(),
            debout: (() => {
                const p3 = planDeLaFeuille('notes', window.OPTIONS({
                    intitulesDevoirs: 'Contrôle' }));
                const d3 = document.createElement('div');
                d3.innerHTML = feuilleEnSVG(p3, 0);
                return [...d3.querySelectorAll('text')]
                    .filter(t => (t.getAttribute('transform') || '').includes('rotate(-90'))
                    .map(t => t.textContent);
            })()
        };
    });
    r.egal('le SVG est un SVG', svg.commence, '<svg ');
    r.verifie('il mesure une feuille A4 en millimètres', svg.enMm);
    r.egal('et son repère reste en millimètres', svg.boite, '0 0 210 297');
    r.verifie('on peut aussi le demander en points, pour le tableau',
        svg.enPixels);
    r.verifie('il demande la fonte dont on a mesuré les largeurs', svg.fonte);
    r.verifie('il porte des mots', svg.textes > 30, String(svg.textes));
    r.verifie('des cadres', svg.cadres > 10, String(svg.cadres));
    r.verifie('et des traits', svg.traits > 10, String(svg.traits));
    r.egal('un nom à esperluette et à chevrons passe entier',
        svg.echappe, 'DUPONT & Fils <Marie>');
    r.egal('un intitulé de devoir est écrit debout', svg.debout, ['Contrôle']);

    // =========================================================================
    // LE MÊME PLAN, ÉCRIT DANS UN PDF
    // =========================================================================
    // « Export en pdf. » Et vectoriel, pas une photographie de l'écran :
    // quelques dizaines de kilo-octets, net à tous les grossissements, et le
    // texte s'y cherche.
    const pdf = await page.evaluate(() => {
        const plan = planDeLaFeuille('conseil', window.OPTIONS());
        const doc = feuilleEnPDF(plan, 'essai');
        if (!doc) return { sansMoteur: true };
        const brut = doc.output();
        const uneSeule = feuilleEnPDF(planDeLaFeuille('synthese', window.OPTIONS()));
        return {
            feuilles: doc.internal.getNumberOfPages(),
            uneSeule: uneSeule.internal.getNumberOfPages(),
            // Vectoriel : pas une seule image dans le fichier.
            sansImage: !/\/Subtype\s*\/Image/.test(brut),
            helvetica: /\/BaseFont \/Helvetica/.test(brut),
            // Le texte est là, en clair : il se cherche et se copie.
            texteEnClair: brut.includes('(ALMEIDA)') && brut.includes('(Alicia)'),
            // Le format est celui du plan : le conseil est en paysage.
            paysage: (() => {
                const m = brut.match(/\/MediaBox \[([^\]]+)\]/);
                if (!m) return null;
                const n = m[1].trim().split(/\s+/).map(Number);
                return n[2] > n[3];
            })(),
            poids: brut.length
        };
    });
    r.verifie('le moteur de PDF répond', !pdf.sansMoteur);
    r.egal('le conseil sort ses deux feuilles', pdf.feuilles, 2);
    r.egal('et la synthèse une seule', pdf.uneSeule, 1);
    r.verifie('le PDF est vectoriel : aucune image dedans', pdf.sansImage);
    r.verifie('il pose l\'Helvetica, celle dont on a mesuré les largeurs',
        pdf.helvetica);
    r.verifie('le texte y est en clair, donc cherchable',
        pdf.texteEnClair);
    r.verifie('le conseil y est en paysage, comme dans le plan', pdf.paysage === true);
    r.verifie('et le fichier pèse quelques dizaines de kilo-octets',
        pdf.poids > 3000 && pdf.poids < 400000, String(pdf.poids));

    // =========================================================================
    // LE MÊME PLAN, VERSÉ DANS UN TABLEUR
    // =========================================================================
    // « Export en pdf ET TABLEUR. » Le PDF est pour le papier, le tableur est
    // pour calculer : on sort la grille VIDE, on tape les notes dedans, et
    // c'est le tableur qui fait les moyennes.
    const tableur = await page.evaluate(() => {
        const T = (q, o) => feuilleEnTableur(q, window.OPTIONS(o));
        const notes = T('notes', { devoirs: 3 });
        const lignes = notes.replace(/^﻿/, '').trim().split('\r\n');
        return {
            bom: notes.charCodeAt(0) === 0xFEFF,
            pointVirgule: lignes[0].split(';').length,
            entete: lignes[0],
            premier: lignes[1],
            combien: lignes.length,
            // Un nom qui contient le séparateur se protège.
            protege: T('notes', { devoirs: 1,
                eleves: [{ nom: 'DU PONT; dit Le Grand', prenom: 'Marie' }] })
                .replace(/^﻿/, '').trim().split('\r\n')[1],
            conseil: T('conseil').replace(/^﻿/, '').split('\r\n')[0],
            cocher: T('cocher').replace(/^﻿/, '').split('\r\n')[0],
            matieres: T('matieres').replace(/^﻿/, '').trim().split('\r\n').length,
            billets: T('billets').replace(/^﻿/, '').split('\r\n')[0]
        };
    });
    // Sans la marque d'ordre, l'Excel français affiche « MaÃ«lys ».
    r.verifie('le fichier porte la marque d\'ordre qu\'attend Excel', tableur.bom);
    // Et le séparateur est le point-virgule : l'Excel français lit la virgule
    // comme une décimale, et tout arriverait dans la première colonne.
    r.egal('les colonnes sont séparées par des points-virgules',
        tableur.pointVirgule, 7);
    r.egal('l\'en-tête nomme les colonnes', tableur.entete,
        'N°;Nom;Prénom;Devoir 1;Devoir 2;Devoir 3;Moyenne');
    r.egal('et la grille sort VIDE, à remplir', tableur.premier,
        '1;ALMEIDA;Alicia;;;;');
    r.egal('une ligne par élève, plus l\'en-tête', tableur.combien, 29);
    r.egal('un nom qui contient le séparateur est protégé', tableur.protege,
        '1;"DU PONT; dit Le Grand";Marie;;');
    r.verifie('le conseil sort ses matières en colonnes',
        tableur.conseil.includes('Français') && tableur.conseil.includes('Félicitations'),
        tableur.conseil);
    r.verifie('la feuille à cocher sort ses colonnes à cocher',
        tableur.cocher.includes('Carnet signé'), tableur.cocher);
    r.egal('la feuille par matière sort une ligne par matière',
        tableur.matieres, 12);
    r.verifie('les billets sortent de quoi tenir un registre',
        tableur.billets.includes('Sortie à') && tableur.billets.includes('Retour à'),
        tableur.billets);

    // =========================================================================
    // LA FENÊTRE
    // =========================================================================
    const fenetre = await page.evaluate(async (noms) => {
        await ClassesStore.saveAll([
            { id: 'cA', name: '4e B', students: noms.map((n, i) => ({ id: 'a' + i, name: n })) },
            { id: 'cB', name: '3e A', students: noms.slice(0, 9).map((n, i) => ({ id: 'b' + i, name: n })) }
        ]);
        const P = PluginManager.plugins.feuillesDeClasse;
        await P.ouvrir();
        await new Promise(k => setTimeout(k, 500));
        const box = document.getElementById('fdc-modal');
        const onglets = [...box.querySelectorAll('.fdc-onglet')].map(b => b.textContent);
        const actif = box.querySelector('.fdc-onglet.actif').dataset.feuille;
        const classes = [...box.querySelectorAll('#fdc-classe option')].map(o => o.textContent);
        return {
            ouverte: box.style.display !== 'none',
            onglets, actif, classes,
            // Les six onglets tiennent dans la fenêtre sans que le dernier
            // sorte par la droite.
            tiennent: box.querySelector('#fdc-onglets').scrollWidth
                <= box.querySelector('#fdc-onglets').clientWidth + 1,
            boutons: ['fdc-poser', 'fdc-tableur', 'fdc-pdf']
                .every(i => !!document.getElementById(i)),
            apercu: !!box.querySelector('#fdc-apercu svg'),
            // L'aperçu garde ses proportions : il ne s'étire pas.
            proportion: (() => {
                const s = box.querySelector('#fdc-apercu svg').getBoundingClientRect();
                return Math.abs(s.width / s.height - 210 / 297) < 0.02;
            })()
        };
    }, NOMS);
    r.verifie('la fenêtre s\'ouvre', fenetre.ouverte);
    r.egal('elle porte les six onglets', fenetre.onglets.length, 6);
    r.verifie('qui tiennent tous dans la fenêtre', fenetre.tiennent);
    r.egal('et s\'ouvre sur le tableau de notes', fenetre.actif, 'notes');
    r.egal('les deux classes sont proposées, avec leur effectif',
        fenetre.classes, ['4e B — 28', '3e A — 9']);
    r.verifie('les trois sorties sont là', fenetre.boutons);
    r.verifie('et la feuille est montrée', fenetre.apercu);
    r.verifie('sans être déformée', fenetre.proportion);

    // Changer d'onglet change de feuille ; changer de classe change la liste.
    const navigation = await page.evaluate(async () => {
        const box = document.getElementById('fdc-modal');
        const P = PluginManager.plugins.feuillesDeClasse;
        box.querySelector('.fdc-onglet[data-feuille="billets"]').click();
        await new Promise(k => setTimeout(k, 250));
        const surBillets = P.planAffiche.pages.length;
        const titreBillets = box.querySelector('#fdc-apercu svg').textContent
            .includes('Billets de circulation');
        const choix = box.querySelector('#fdc-classe');
        choix.value = 'cB';
        choix.dispatchEvent(new Event('change'));
        await new Promise(k => setTimeout(k, 250));
        const surPetiteClasse = P.planAffiche.pages.length;
        box.querySelector('.fdc-onglet[data-feuille="conseil"]').click();
        await new Promise(k => setTimeout(k, 250));
        const pages = box.querySelectorAll('#fdc-pages .btn-action').length;
        P.fermer();
        return { surBillets, titreBillets, surPetiteClasse, pages,
                 fermee: box.style.display === 'none' };
    });
    r.egal('vingt-huit élèves font cinq planches de billets',
        navigation.surBillets, 5);
    r.verifie('et c\'est bien la feuille des billets qu\'on voit',
        navigation.titreBillets);
    r.egal('neuf élèves n\'en font que deux', navigation.surPetiteClasse, 2);
    r.egal('une feuille unique n\'offre pas de flèches de page',
        navigation.pages, 0);
    r.verifie('la fenêtre se ferme', navigation.fermee);

    // LES RÉGLAGES NEUFS ARRIVENT JUSQU'À LA FEUILLE. Un réglage qui se coche
    // dans la fenêtre mais ne change rien au papier ne sert à rien : on clique
    // pour de vrai, et l'on regarde l'aperçu.
    const parLaFenetre = await page.evaluate(async () => {
        const P = PluginManager.plugins.feuillesDeClasse;
        await P.ouvrir();
        await new Promise(k => setTimeout(k, 400));
        const box = document.getElementById('fdc-modal');
        // On se pose sur une feuille à bandes, et sur la grosse classe : les
        // essais précédents ont laissé la fenêtre où ils l'ont laissée, et une
        // planche de billets n'a pas de ligne sur deux à colorer.
        box.querySelector('#fdc-classe').value = 'cA';
        box.querySelector('#fdc-classe').dispatchEvent(new Event('change'));
        await new Promise(k => setTimeout(k, 250));
        box.querySelector('.fdc-onglet[data-feuille="notes"]').click();
        await new Promise(k => setTimeout(k, 350));
        const fonds = () => [...box.querySelectorAll('#fdc-apercu svg rect')]
            .map(r2 => (r2.getAttribute('fill') || '').toLowerCase());
        const pastilles = [...box.querySelectorAll('.fdc-teinte')];
        const avant = fonds();
        // La deuxième pastille : le bleu très pâle. Si elle n'est pas là, on
        // ne clique pas — un contrôle doit TOMBER, pas planter : une mesure
        // qui explose ne dit pas ce qui manque.
        if (pastilles[1]) pastilles[1].click();
        await new Promise(k => setTimeout(k, 400));
        const apres = fonds();
        const retenue = JSON.parse(localStorage.getItem(P.CLE) || '{}').couleurBande;
        const marquee = box.querySelectorAll('.fdc-teinte.choisie').length;
        // Décocher l'alternance éteint le choix de couleur : choisir la teinte
        // de ce qu'on n'imprime pas n'a pas de sens.
        const coche = [...box.querySelectorAll('#fdc-reglages input[type=checkbox]')]
            .find(i => /une ligne sur deux/i.test(i.parentNode.textContent));
        if (coche) coche.click();
        await new Promise(k => setTimeout(k, 400));
        const rangee = box.querySelector('.fdc-teintes');
        const eteintes = !!rangee && rangee.classList.contains('eteint');
        const sansBande = fonds().filter(f => f === '#e8f1fb').length;
        if (coche) coche.click();
        await new Promise(k => setTimeout(k, 300));

        // Et le nombre de colonnes à cocher.
        box.querySelector('.fdc-onglet[data-feuille="cocher"]').click();
        await new Promise(k => setTimeout(k, 400));
        const champ = [...box.querySelectorAll('#fdc-reglages input[type=number]')][0];
        const avantColonnes = P.planAffiche.pages[0].colonnes.length;
        if (champ) {
            champ.value = '9';
            champ.dispatchEvent(new Event('input'));
        }
        await new Promise(k => setTimeout(k, 500));
        const apresColonnes = P.planAffiche.pages[0].colonnes.length;
        const retenuesColonnes = JSON.parse(localStorage.getItem(P.CLE) || '{}')
            .colonnesACocher;
        P.fermer();
        return {
            pastilles: pastilles.length,
            champDeColonnes: !!champ,
            libre: !!box.querySelector('.fdc-teinte-libre'),
            avantBleu: avant.filter(f => f === '#e8f1fb').length,
            apresBleu: apres.filter(f => f === '#e8f1fb').length,
            retenue, marquee, eteintes, sansBande,
            avantColonnes, apresColonnes, retenuesColonnes
        };
    });
    r.egal('six teintes sont proposées', parLaFenetre.pastilles, 6);
    r.verifie('et le choisisseur libre est là pour une autre', parLaFenetre.libre);
    r.egal('aucune bande bleue avant d\'avoir choisi le bleu',
        parLaFenetre.avantBleu, 0);
    r.verifie('cliquer la teinte peint la feuille en bleu',
        parLaFenetre.apresBleu >= 13, String(parLaFenetre.apresBleu));
    r.egal('et la teinte est retenue', parLaFenetre.retenue, '#e8f1fb');
    r.egal('une seule pastille est marquée comme choisie', parLaFenetre.marquee, 1);
    r.verifie('décocher l\'alternance éteint le choix de couleur',
        parLaFenetre.eteintes);
    r.egal('et la feuille n\'a plus de bande du tout', parLaFenetre.sansBande, 0);
    r.egal('la feuille à cocher part à sept colonnes',
        parLaFenetre.avantColonnes, 7);
    r.egal('et en demander neuf en met neuf de plus le numéro et le nom',
        parLaFenetre.apresColonnes, 11);
    r.egal('le nombre demandé est retenu', parLaFenetre.retenuesColonnes, 9);
    r.verifie('et le réglage du nombre est bien dans la fenêtre',
        parLaFenetre.champDeColonnes);

    // LES RÉGLAGES SE RETIENNENT D'UNE FOIS SUR L'AUTRE. « Pour l'en-tête on
    // peut rajouter ou non une idée d'établissement et cela se retient une
    // fois sur l'autre. » Le nom d'un collège ne change pas d'un trimestre au
    // suivant, ni les matières d'une classe.
    const memoire = await page.evaluate(async () => {
        const P = PluginManager.plugins.feuillesDeClasse;
        await P.ouvrir();
        await new Promise(k => setTimeout(k, 400));
        const box = document.getElementById('fdc-modal');
        const coche = [...box.querySelectorAll('#fdc-reglages input[type=checkbox]')]
            .find(i => i.parentNode.textContent.includes('établissement'));
        coche.click();
        await new Promise(k => setTimeout(k, 250));
        const champ = [...box.querySelectorAll('#fdc-reglages input[type=text]')][0];
        champ.value = 'Collège Jean-Moulin';
        champ.dispatchEvent(new Event('input'));
        await new Promise(k => setTimeout(k, 400));
        const garde = JSON.parse(localStorage.getItem(P.CLE) || '{}');
        // Et il doit se retrouver SUR LA FEUILLE, pas seulement dans la
        // mémoire : retenir un réglage qui ne change rien au papier ne sert
        // à rien.
        const surLaFeuille = box.querySelector('#fdc-apercu svg')
            .textContent.includes('Collège Jean-Moulin');
        // On referme, on oublie tout, on rouvre.
        P.fermer();
        P.reglages = null;
        const relus = P.lireLesReglages();
        return { garde, relus, surLaFeuille };
    });
    r.verifie('cocher l\'établissement est retenu',
        memoire.garde.avecEtablissement === true, JSON.stringify(memoire.garde));
    r.egal('son nom aussi', memoire.garde.etablissement, 'Collège Jean-Moulin');
    r.verifie('et il s\'écrit sur la feuille', memoire.surLaFeuille);
    r.verifie('et il revient à la réouverture',
        memoire.relus.avecEtablissement === true
        && memoire.relus.etablissement === 'Collège Jean-Moulin',
        JSON.stringify(memoire.relus));

    // =========================================================================
    // CE QU'ON POSE SUR LE TABLEAU SE REPREND
    // =========================================================================
    // « Il faut pouvoir modifier les figures. » On projette la feuille de
    // notes, on s'aperçoit qu'il y manque une colonne, et l'on ne veut pas
    // effacer pour recommencer : on rouvre, on règle, et la feuille se
    // remplace à sa place.
    const pose = await page.evaluate(async () => {
        const P = PluginManager.plugins.feuillesDeClasse;
        images.length = 0;
        await P.ouvrir();
        await new Promise(k => setTimeout(k, 400));
        const box = document.getElementById('fdc-modal');
        // On pose depuis une classe BIEN DÉSIGNÉE : l'essai précédent avait
        // laissé la fenêtre sur l'autre, et poser depuis celle-là n'aurait
        // rien mesuré au retour.
        const choix1 = box.querySelector('#fdc-classe');
        choix1.value = 'cA';
        choix1.dispatchEvent(new Event('change'));
        await new Promise(k => setTimeout(k, 300));
        box.querySelector('.fdc-onglet[data-feuille="cocher"]').click();
        await new Promise(k => setTimeout(k, 300));
        P.poserAuTableau();
        await new Promise(k => setTimeout(k, 700));
        // On pose à l'endroit où le professeur aurait cliqué.
        if (typeof setMode === 'function') setMode('feuillesDeClasse');
        P.onCanvasClick(120, 80);
        const objet = images[images.length - 1];
        const avant = { src: objet.src, x: objet.x, y: objet.y, w: objet.w,
                        etat: Object.assign({}, objet.pluginData.etat || {}) };
        // ON VA VOIR AILLEURS AVANT DE REVENIR. Sans cela, la fenêtre serait
        // déjà sur la bonne feuille et l'on ne mesurerait rien : c'est au
        // RETOUR qu'on exige qu'elle retrouve celle de l'objet.
        await P.ouvrir();
        await new Promise(k => setTimeout(k, 300));
        document.querySelector('.fdc-onglet[data-feuille="billets"]').click();
        await new Promise(k => setTimeout(k, 300));
        // Et l'on change AUSSI de classe : une feuille posée appartient à une
        // classe autant qu'à un modèle, et la reprendre dans la classe d'à
        // côté donnerait une feuille à vingt-huit noms qu'on n'a pas.
        const choix2 = document.querySelector('#fdc-classe');
        choix2.value = 'cB';
        choix2.dispatchEvent(new Event('change'));
        await new Promise(k => setTimeout(k, 300));
        P.fermer();
        // Et on la reprend : la fenêtre doit revenir SUR LA MÊME FEUILLE.
        await P.edit(objet);
        await new Promise(k => setTimeout(k, 400));
        const surQuoi = document.querySelector('#fdc-modal .fdc-onglet.actif')
            .dataset.feuille;
        const surQuelleClasse = document.querySelector('#fdc-classe').value;
        // On change un réglage, on repose : l'objet doit être le MÊME, à la
        // même place, avec une nouvelle image.
        document.querySelector('.fdc-onglet[data-feuille="notes"]').click();
        await new Promise(k => setTimeout(k, 300));
        P.poserAuTableau();
        await new Promise(k => setTimeout(k, 700));
        const apres = images[images.length - 1];
        return {
            combienApresLaPose: 1,
            combien: images.length,
            memeObjet: apres === objet,
            memeCoin: apres.x === avant.x && apres.y === avant.y,
            memeLargeur: apres.w === avant.w,
            imageChangee: apres.src !== avant.src,
            feuilleAvant: avant.etat.feuille === undefined ? null : avant.etat.feuille,
            rouverteSur: surQuoi, rouverteDans: surQuelleClasse,
            classeAvant: avant.etat.classeId === undefined ? null : avant.etat.classeId,
            feuilleApres: (apres.pluginData.etat || {}).feuille === undefined
                ? null : apres.pluginData.etat.feuille,
            ferme: document.getElementById('fdc-modal').style.display === 'none'
        };
    });
    r.egal('poser met un objet sur le tableau, et un seul', pose.combien, 1);
    r.egal('il retient de quelle feuille il vient', pose.feuilleAvant, 'cocher');
    r.egal('et rouvrir revient sur cette feuille-là', pose.rouverteSur, 'cocher');
    r.egal('il retient aussi sa classe', pose.classeAvant, 'cA');
    r.egal('et rouvrir revient dans cette classe-là', pose.rouverteDans, 'cA');
    r.verifie('reposer ne crée pas un second objet', pose.memeObjet && pose.combien === 1,
        JSON.stringify(pose));
    r.verifie('la feuille garde son coin et sa largeur',
        pose.memeCoin && pose.memeLargeur, JSON.stringify(pose));
    r.verifie('mais son image est refaite', pose.imageChangee);
    r.egal('et elle retient sa nouvelle feuille', pose.feuilleApres, 'notes');
    r.verifie('la fenêtre se referme après avoir reposé', pose.ferme);

    // ET LA FEUILLE EXACTE, PAS SEULEMENT LE MODÈLE. Une planche de billets
    // posée est la TROISIÈME planche : la rouvrir sur la première donnerait
    // les six premiers élèves à la place des six qu'on avait affichés.
    const posePage = await page.evaluate(async () => {
        const P = PluginManager.plugins.feuillesDeClasse;
        images.length = 0;
        await P.ouvrir();
        await new Promise(k => setTimeout(k, 300));
        const box = document.getElementById('fdc-modal');
        box.querySelector('#fdc-classe').value = 'cA';
        box.querySelector('#fdc-classe').dispatchEvent(new Event('change'));
        await new Promise(k => setTimeout(k, 250));
        box.querySelector('.fdc-onglet[data-feuille="billets"]').click();
        await new Promise(k => setTimeout(k, 300));
        const suivante = [...box.querySelectorAll('#fdc-pages .btn-action')]
            .find(b => b.textContent === '›');
        suivante.click(); await new Promise(k => setTimeout(k, 200));
        suivante.click(); await new Promise(k => setTimeout(k, 200));
        const posee = P.page;
        P.poserAuTableau();
        await new Promise(k => setTimeout(k, 700));
        if (typeof setMode === 'function') setMode('feuillesDeClasse');
        P.onCanvasClick(40, 40);
        const objet = images[images.length - 1];
        P.page = 0;
        await P.edit(objet);
        await new Promise(k => setTimeout(k, 400));
        const revenue = P.page;
        P.fermer();
        return { posee, revenue,
                 retenue: (objet.pluginData.etat || {}).page };
    });
    r.egal('on peut poser la troisième planche', posePage.posee, 2);
    r.egal('l\'objet retient laquelle c\'était', posePage.retenue, 2);
    r.egal('et rouvrir revient sur celle-là', posePage.revenue, 2);

    r.verifie('aucune erreur de console', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
