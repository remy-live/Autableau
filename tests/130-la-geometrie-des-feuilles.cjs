// LA GÉOMÉTRIE DES FEUILLES DE CLASSE : TOUT TIENT, ET TOUT OCCUPE.
//
//   « Il faut que tout tienne sur une feuille. »
//   « Idéalement pour les listes de classe il faudrait que ça occupe toute la
//     hauteur de la feuille. »
//   « L'idéal est évidemment d'occuper l'espace. »
//
// Deux exigences qui se contredisent dès qu'une classe est un peu grosse, et
// tout ce chapitre ne mesure que leur arbitrage.
//
// ON RAISONNE EN MILLIMÈTRES DE PAPIER, pas en points d'écran. La maquette
// s'était fait prendre à calculer un millimètre de paysage comme un
// millimètre de portrait : le plancher de six millimètres en valait huit et
// demi, et la feuille du conseil débordait de son pied de page.
//
// ET LA MESURE DES MOTS NE PASSE PAS PAR L'ÉCRAN : elle passe par les
// largeurs de l'Helvetica, embarquées. Mesurer sur une toile donnerait la
// largeur de la police que le navigateur a trouvée ce jour-là, qui n'est pas
// celle que l'imprimante posera — et la colonne calculée juste à l'écran
// déborderait dans le PDF. Le premier groupe de contrôles croise notre table
// avec celle de jsPDF, qui est la table de l'imprimeur : si les deux disent la
// même largeur au centième de millimètre, la table est juste.
const { creerRapport, ouvrirApp, tableauVierge } = require('./harness.cjs');

const MOTS = ['ALMEIDA', 'Alicia', 'VANDENBERGHE-LECOMTE', 'Mei-Lin',
    'Lily-Rose', 'Maëlys', 'Rémi', 'Françoise', 'Noël', 'Müller', 'Benoît',
    'Loïc', '12,5/20', 'D\'Angelo', 'ESPAGNOL LV2', '(abs.)', 'n° 14',
    'iiiiiiiiii', 'WWWWWWWWWW', ''];

// Les signes qu'on croise dans une liste de classe : tout l'ASCII, et les
// lettres accentuées du français et de ses voisins.
const SIGNES = (() => {
    const l = [];
    for (let c = 32; c <= 126; c++) l.push(String.fromCharCode(c));
    'àâäáãçéèêëîïíìôöóòõùûüúñÿÀÂÄÁÃÇÉÈÊËÎÏÍÌÔÖÓÒÕÙÛÜÚÑÆæßØø…–—«»'
        .split('').forEach(x => l.push(x));
    return l;
})();

const CLASSE = [
    { nom: 'ALMEIDA', prenom: 'Alicia' },
    { nom: 'ANGARD', prenom: 'Lily-Rose' },
    { nom: 'BENALI', prenom: 'Yanis' },
    { nom: 'CHEN', prenom: 'Mei-Lin' },
    { nom: 'VANDENBERGHE-LECOMTE', prenom: 'Arthur' }
];

module.exports = async function (browser) {
    const r = creerRapport('La géométrie des feuilles');
    const { context, page, erreurs } = await ouvrirApp(browser);
    await tableauVierge(page);
    await page.waitForFunction(() => typeof geometrieDesLignes === 'function',
        { timeout: 20000 });

    // =========================================================================
    // NOTRE TABLE ET CELLE DE L'IMPRIMEUR
    // =========================================================================
    // SA TABLE EST ARRONDIE, LA NÔTRE EST CELLE DE LA FONTE. Mesuré : jsPDF
    // donne six cent soixante millièmes au « E » là où l'Helvetica en donne
    // six cent soixante-sept. Nos deux tables ne peuvent donc pas être égales
    // — mais elles ne doivent pas s'écarter de plus que cet arrondi, et c'est
    // ce qui rend la nôtre vérifiable : une faute de frappe sur un chiffre se
    // verrait aussitôt.
    //
    // ET CE QUI COMPTE AU BOUT, C'EST LA FONTE, PAS jsPDF : un Helvetica non
    // embarqué n'emporte pas ses largeurs dans le PDF, et c'est le lecteur du
    // professeur qui avance les lettres avec les vraies.
    const croise = await page.evaluate(({ signes, mots }) => {
        const moteur = window.jspdf && window.jspdf.jsPDF;
        if (!moteur) return { sansMoteur: true };
        const pdf = new moteur({ unit: 'mm', format: 'a4' });
        const mille = (t, gras) => {
            pdf.setFont('helvetica', gras ? 'bold' : 'normal');
            pdf.setFontSize(3 / (25.4 / 72));
            return Math.round(pdf.getTextWidth(t) / 3 * 1000);
        };
        const out = { replis: {}, pires: {}, mots: {} };
        [false, true].forEach(gras => {
            const nom = gras ? 'gras' : 'normal';
            const repli = mille('漢', gras);
            out.replis[nom] = repli;
            let pire = { ecart: 0 }, replies = [];
            signes.forEach(s => {
                const eux = mille(s, gras);
                const nous = largeurEnMilliemes(s, gras);
                if (eux === repli) { replies.push(s); return; }
                if (Math.abs(nous - eux) > pire.ecart) {
                    pire = { s, nous, eux, ecart: Math.abs(nous - eux) };
                }
            });
            out.pires[nom] = pire;
            out.replis[nom + 'Replies'] = replies;
            // ON COMPARE À LA SOMME DE SES LETTRES, PAS À SA MESURE DU MOT :
            // sa mesure du mot compte le crénage, et le PDF qu'il écrit ne le
            // dessine pas. C'est mesuré trois contrôles plus bas.
            let pireMot = { marge: -Infinity };
            mots.forEach(m => {
                const nous = largeurEnMilliemes(m, gras);
                const eux = [...m].reduce((a, c) => a + mille(c, gras), 0);
                const permis = 7 * [...m].length;
                const marge = Math.abs(nous - eux) - permis;
                if (marge > pireMot.marge) {
                    pireMot = { mot: m, nous, eux, permis,
                                ecart: Math.abs(nous - eux), marge };
                }
            });
            out.mots[nom] = pireMot;
        });
        out.oe = { nous: largeurEnMilliemes('Œ', false), eux: mille('Œ', false) };
        out.euro = mille('€', false);
        out.insecable = { nous: largeurEnMilliemes('\u00A0', false),
                          eux: mille('\u00A0', false),
                          espace: largeurEnMilliemes(' ', false) };
        out.iAccentue = [largeurEnMilliemes('ï', false), largeurEnMilliemes('i', false)];
        out.iGras = [largeurEnMilliemes('ï', true), largeurEnMilliemes('i', true)];
        out.graisse = [largeurEnMilliemes('ALMEIDA', false),
                       largeurEnMilliemes('ALMEIDA', true)];
        // LE CRÉNAGE : « P » suivi de « A » se resserre dans l'Helvetica, et
        // la mesure que jsPDF fait d'un mot entier en tient compte.
        out.crenage = { mot: mille('ESPA', false),
                        parLettres: ['E', 'S', 'P', 'A'].reduce((a, c) => a + mille(c, false), 0) };
        // MAIS CE QU'IL ÉCRIT DANS LE PDF N'EST PAS CRÉNÉ : un « Tj » tout
        // simple, sans tableau de déplacements. Et la fonte y est posée SANS
        // « /Widths » : c'est donc le lecteur du professeur qui avance les
        // lettres, avec les largeurs de la fonte — les nôtres.
        const feuille = new moteur({ unit: 'mm', format: 'a4' });
        feuille.setFont('helvetica', 'normal');
        feuille.setFontSize(10);
        feuille.text('ESPAGNOL LV2', 10, 10);
        const brut = feuille.output();
        const ou = brut.indexOf('ESPAGNOL LV2');
        const autour = brut.slice(Math.max(0, ou - 60), ou + 60);
        out.ecrit = {
            posePlate: autour.includes('(ESPAGNOL LV2) Tj'),
            avecDeplacements: /\]\s*TJ/.test(autour),
            sansLargeurs: !/\/Widths/.test(brut),
            helvetica: brut.includes('/BaseFont /Helvetica')
        };
        return out;
    }, { signes: SIGNES, mots: MOTS });

    r.verifie('le moteur de PDF est là pour servir de juge', !croise.sansMoteur);
    r.verifie(`les ${SIGNES.length} signes ordinaires ne s'écartent de la table de `
        + 'l\'imprimeur que de son arrondi',
        !croise.sansMoteur && croise.pires.normal.ecart <= 7,
        croise.sansMoteur ? '' : JSON.stringify(croise.pires.normal));
    r.verifie('et en gras non plus',
        !croise.sansMoteur && croise.pires.gras.ecart <= 7,
        croise.sansMoteur ? '' : JSON.stringify(croise.pires.gras));
    // Un chiffre mal recopié dans la table ferait au moins dix millièmes
    // d'écart : c'est ce que ces deux contrôles-là attrapent.
    r.verifie('aucun signe ne s\'en écarte de dix millièmes',
        !croise.sansMoteur && croise.pires.normal.ecart < 10
        && croise.pires.gras.ecart < 10,
        croise.sansMoteur ? '' : JSON.stringify(croise.pires));
    r.egal('et aucun des signes ordinaires ne lui est inconnu',
        croise.sansMoteur ? null : croise.replis.normalReplies, []);
    r.verifie('un mot entier s\'accorde lettre à lettre, à l\'arrondi près',
        !croise.sansMoteur && croise.mots.normal.marge <= 0,
        croise.sansMoteur ? '' : JSON.stringify(croise.mots.normal));
    r.verifie('et en gras aussi',
        !croise.sansMoteur && croise.mots.gras.marge <= 0,
        croise.sansMoteur ? '' : JSON.stringify(croise.mots.gras));

    // POURQUOI ON NE COMPARE PAS À SA MESURE DU MOT ENTIER : elle compte le
    // crénage. Or le PDF qu'il écrit ne le dessine pas, et la géométrie doit
    // prédire ce qui sera DESSINÉ, pas ce que jsPDF croit.
    r.verifie('la mesure que jsPDF fait d\'un mot compte le crénage',
        !croise.sansMoteur
        && croise.crenage.parLettres - croise.crenage.mot === 120,
        croise.sansMoteur ? '' : JSON.stringify(croise.crenage));
    r.verifie('mais le PDF qu\'il écrit pose le mot à plat, sans déplacements',
        !croise.sansMoteur && croise.ecrit.posePlate
        && !croise.ecrit.avecDeplacements,
        croise.sansMoteur ? '' : JSON.stringify(croise.ecrit));
    r.verifie('et il y pose l\'Helvetica SANS ses largeurs : c\'est donc le '
        + 'lecteur du professeur qui avance les lettres, avec celles de la fonte',
        !croise.sansMoteur && croise.ecrit.sansLargeurs && croise.ecrit.helvetica,
        croise.sansMoteur ? '' : JSON.stringify(croise.ecrit));

    // CE QUE jsPDF NE SAIT PAS, IL LE DIT TOUJOURS DE LA MÊME FAÇON : la même
    // largeur pour « Œ », pour « € » et pour un idéogramme. C'est un repli, pas
    // une mesure — on ne peut donc pas s'en servir de juge pour ces signes-là,
    // et l'on garde la largeur de la fonte, qui est celle que le lecteur de
    // PDF appliquera.
    r.verifie('jsPDF répond la même largeur pour « Œ », « € » et un idéogramme',
        !croise.sansMoteur && croise.oe.eux === croise.replis.normal
        && croise.euro === croise.replis.normal,
        croise.sansMoteur ? '' : JSON.stringify([croise.oe, croise.euro, croise.replis.normal]));
    r.verifie('nous donnons au « Œ » sa vraie largeur, plus large que ce repli',
        !croise.sansMoteur && croise.oe.nous === 1000
        && croise.oe.nous > croise.oe.eux,
        croise.sansMoteur ? '' : JSON.stringify(croise.oe));
    r.verifie('l\'espace insécable est aussi un repli pour lui',
        !croise.sansMoteur && croise.insecable.eux === croise.replis.normal,
        croise.sansMoteur ? '' : JSON.stringify(croise.insecable));
    r.egal('alors que c\'est une espace, et nous lui donnons sa largeur',
        croise.sansMoteur ? null : croise.insecable.nous,
        croise.sansMoteur ? null : croise.insecable.espace);

    // LE i ACCENTUÉ EST PLUS LARGE QUE LE i NU : le fût est si étroit que
    // l'accent dépasse, et la fonte lui fait de la place. C'est la seule
    // famille où la règle « l'accent n'élargit pas » tombe, et nous avions
    // écrit la règle sans l'exception — c'est la table de jsPDF qui a dit non.
    // « Loïc », « Benoît », « Maïté » sont des prénoms de classe.
    r.verifie('le i accentué est plus large que le i nu',
        croise.iAccentue[0] > croise.iAccentue[1],
        JSON.stringify(croise.iAccentue));
    r.egal('et il vaut la largeur du i du gras', croise.iAccentue[0], croise.iGras[1]);
    r.verifie('le gras est plus large que le maigre',
        croise.graisse[1] > croise.graisse[0], JSON.stringify(croise.graisse));

    const mesures = await page.evaluate(() => ({
        accentNue: [largeurMm('é', false, 3), largeurMm('e', false, 3)],
        accentMaj: [largeurMm('É', false, 3), largeurMm('E', false, 3)],
        vide: largeurMm('', false, 3),
        nul: largeurMm(null, false, 3),
        // Un signe qu'on ne connaît pas ne doit pas rendre une largeur nulle,
        // qui ferait croire que ça rentre.
        inconnu: largeurMm('漢', false, 3),
        proportionnelle: [largeurMm('ALMEIDA', true, 3), largeurMm('ALMEIDA', true, 6)],
        points: [policeEnPoints(3).toFixed(2), policeEnPoints(2.5).toFixed(2)]
    }));
    r.egal('une lettre accentuée vaut sa lettre nue',
        mesures.accentNue[0], mesures.accentNue[1]);
    r.egal('la majuscule accentuée aussi', mesures.accentMaj[0], mesures.accentMaj[1]);
    r.egal('un texte vide ne fait aucune largeur', mesures.vide, 0);
    r.egal('et rien du tout non plus', mesures.nul, 0);
    r.verifie('un signe inconnu garde une largeur', mesures.inconnu > 0,
        String(mesures.inconnu));
    r.verifie('doubler la police double la largeur',
        Math.abs(mesures.proportionnelle[1] - 2 * mesures.proportionnelle[0]) < 1e-9,
        JSON.stringify(mesures.proportionnelle));
    r.egal('trois millimètres de cadratin font huit points et demi',
        mesures.points[0], '8.50');

    // =========================================================================
    // LE NOM ET LE PRÉNOM, QUAND L'IMPORT N'EN DONNE QU'UN
    // =========================================================================
    // LA MAJUSCULE DIT LE NOM DE FAMILLE : c'est ainsi que l'écrivent la vie
    // scolaire, Pronote et le professeur qui tape sa liste.
    const separe = await page.evaluate(() => {
        const s = (t, o) => { const x = separerNomEtPrenom(t, o); return [x.nom, x.prenom]; };
        return {
            pronote: s('ALMEIDA Alicia'),
            composeMaj: s('VANDENBERGHE-LECOMTE Arthur'),
            prenomCompose: s('DUPONT Jean-Pierre'),
            // « DE LA TOUR Marie » a trois mots de nom.
            particule: s('DE LA TOUR Marie'),
            // Sans majuscule pour trancher, l'ordre français ordinaire.
            ordinaire: s('Léa Martin'),
            // Tout en majuscules : il n'y a plus d'indice, on suit l'ordre
            // des listes de vie scolaire, le nom d'abord.
            toutMaj: s('ALMEIDA ALICIA'),
            // Et une particule ne tient pas debout seule : « DE LA TOUR
            // MARIE » donnerait un élève nommé « DE ».
            particuleMaj: s('DE LA TOUR MARIE'),
            particuleCourte: s('LE GALL PIERRE'),
            // Le nom au milieu : « Marie DUPONT épouse X » n'arrive pas, mais
            // « Alicia ALMEIDA » arrive.
            apres: s('Alicia ALMEIDA'),
            seul: s('Ana'),
            seulInverse: s('Ana', { inverse: true }),
            rien: s(''),
            espaces: s('   ALMEIDA    Alicia  '),
            inverse: s('Martin Léa', { inverse: true })
        };
    });
    r.egal('« ALMEIDA Alicia » se sépare en nom et prénom',
        separe.pronote, ['ALMEIDA', 'Alicia']);
    r.egal('un nom composé en majuscules reste entier',
        separe.composeMaj, ['VANDENBERGHE-LECOMTE', 'Arthur']);
    r.egal('un prénom composé reste entier aussi',
        separe.prenomCompose, ['DUPONT', 'Jean-Pierre']);
    r.egal('une particule en majuscules part avec le nom',
        separe.particule, ['DE LA TOUR', 'Marie']);
    r.egal('sans majuscule, l\'ordre français : prénom d\'abord',
        separe.ordinaire, ['Martin', 'Léa']);
    r.egal('tout en majuscules, le nom d\'abord',
        separe.toutMaj, ['ALMEIDA', 'ALICIA']);
    r.egal('et la particule reste avec le nom',
        separe.particuleMaj, ['DE LA TOUR', 'MARIE']);
    r.egal('même une seule particule', separe.particuleCourte, ['LE GALL', 'PIERRE']);
    r.egal('le nom de famille peut être écrit en second',
        separe.apres, ['ALMEIDA', 'Alicia']);
    r.egal('un seul mot est un prénom', separe.seul, ['', 'Ana']);
    r.egal('à moins qu\'on demande l\'inverse', separe.seulInverse, ['Ana', '']);
    r.egal('rien ne donne rien', separe.rien, ['', '']);
    r.egal('les espaces en trop ne comptent pas',
        separe.espaces, ['ALMEIDA', 'Alicia']);
    r.egal('et l\'on peut toujours échanger les deux',
        separe.inverse, ['Martin', 'Léa']);

    // =========================================================================
    // RANGER LES ÉLÈVES
    // =========================================================================
    // « Pour l'ordre des élèves on peut ranger comme on souhaite. » Et le
    // troisième ordre est celui du fichier : une liste de vie scolaire arrive
    // déjà rangée, et y toucher ferait perdre le repère de celui qui la relit.
    const ranges = await page.evaluate((classe) => {
        const melange = [classe[3], classe[0], classe[4], classe[2], classe[1]];
        const noms = (l) => l.map(e => e.nom);
        return {
            parNom: noms(ordonnerLesEleves(melange, 'nom')),
            parPrenom: ordonnerLesEleves(melange, 'prenom').map(e => e.prenom),
            duFichier: noms(ordonnerLesEleves(melange, 'fichier')),
            // Les accents se rangent comme leur lettre nue : « ÉMILE » entre
            // « DURAND » et « FABIEN », pas après « ZOLA ».
            accents: noms(ordonnerLesEleves([{ nom: 'ZOLA' }, { nom: 'ÉMILE' },
                { nom: 'DURAND' }, { nom: 'FABIEN' }], 'nom')),
            // Ranger ne doit pas abîmer la liste d'origine.
            intacte: noms(melange)
        };
    }, CLASSE);
    r.egal('on range par nom de famille', ranges.parNom,
        ['ALMEIDA', 'ANGARD', 'BENALI', 'CHEN', 'VANDENBERGHE-LECOMTE']);
    r.egal('ou par prénom', ranges.parPrenom,
        ['Alicia', 'Arthur', 'Lily-Rose', 'Mei-Lin', 'Yanis']);
    r.egal('ou pas du tout, dans l\'ordre du fichier', ranges.duFichier,
        ['CHEN', 'ALMEIDA', 'VANDENBERGHE-LECOMTE', 'BENALI', 'ANGARD']);
    r.egal('les accents se rangent comme leur lettre nue', ranges.accents,
        ['DURAND', 'ÉMILE', 'FABIEN', 'ZOLA']);
    r.egal('et la liste d\'origine n\'est pas touchée', ranges.intacte,
        ['CHEN', 'ALMEIDA', 'VANDENBERGHE-LECOMTE', 'BENALI', 'ANGARD']);

    // =========================================================================
    // COUPER UN NOM TROP LONG
    // =========================================================================
    // « Ne pas hésiter à couper les noms composés. » Et c'est LA TÊTE qui
    // cède, pas l'initiale : « VANDENBERGH-L. » dit qui c'est,
    // « VANDENBERGHE… » laisse le doute entre deux frères.
    const coupes = await page.evaluate(() => {
        const c = (nom, prenom, maxi) => {
            const x = nomCoupe({ nom, prenom }, maxi, 3);
            return { nom: x.nom, prenom: x.prenom, coupe: x.coupe,
                     large: Number((largeurMm(x.nom, true, 3)
                        + largeurMm(' ' + x.prenom, false, 3)).toFixed(3)) };
        };
        return {
            court: c('CHEN', 'Mei-Lin', 36),
            // Le composé perd d'abord sa seconde moitié.
            compose: c('VANDENBERGHE-LECOMTE', 'Arthur', 36),
            // Puis, s'il le faut, la tête cède et la queue reste.
            serre: c('VANDENBERGHE-LECOMTE', 'Arthur', 24),
            tresSerre: c('VANDENBERGHE-LECOMTE', 'Arthur', 16),
            // Un nom simple trop long est simplement coupé.
            simple: c('KASPRZYKOWSKI', 'Maximilien', 30),
            // Trois lettres au minimum : un nom réduit à rien ne dit plus rien.
            absurde: c('KASPRZYKOWSKI', 'Maximilien', 2),
            sansPrenom: c('ALMEIDA', '', 36)
        };
    });
    r.egal('un nom qui tient n\'est pas touché', coupes.court.nom, 'CHEN');
    r.verifie('et il est marqué comme non coupé', coupes.court.coupe === false);
    r.egal('la seconde moitié du composé tombe à son initiale',
        coupes.compose.nom.endsWith('-L.'), true);
    r.verifie('et le nom tient alors dans la colonne', coupes.compose.large <= 36,
        JSON.stringify(coupes.compose));
    // À trente-six millimètres, l'initiale seule ne suffit pas encore : la
    // tête cède à son tour, et c'est la queue qui reste.
    r.egal('la tête cède et l\'initiale reste', coupes.compose.nom, 'VANDENBER…-L.');
    r.egal('plus serré, la tête cède davantage', coupes.serre.nom, 'VAN…-L.');
    r.verifie('et le résultat tient', coupes.serre.large <= 24,
        JSON.stringify(coupes.serre));
    // TROIS LETTRES EST UN PLANCHER, PAS UNE CIBLE : sous seize millimètres on
    // ne coupe plus, on déborde. Un nom réduit à rien ne dirait plus rien, et
    // c'est la colonne qui est mal réglée, pas le nom qui est trop long.
    r.egal('plus serré encore, on ne coupe pas davantage',
        coupes.tresSerre.nom, coupes.serre.nom);
    r.verifie('un nom simple trop long est coupé avec des points de suite',
        coupes.simple.nom.endsWith('…') && coupes.simple.large <= 30,
        JSON.stringify(coupes.simple));
    r.verifie('on ne descend jamais sous trois lettres',
        coupes.absurde.nom.replace('…', '').length >= 3,
        JSON.stringify(coupes.absurde));
    r.egal('un élève sans prénom garde son nom', coupes.sansPrenom.nom, 'ALMEIDA');

    // --- La largeur de la colonne : celle du plus long, une fois coupés -----
    // « Je trouve que la colonne pour les prénoms est trop grande, il faut
    // s'arrêter au plus long nom et prénom. »
    const colonne = await page.evaluate((classe) => {
        const sansLeLong = classe.slice(0, 4);
        return {
            avecLeLong: colonneDesNoms(classe, 3),
            sansLeLong: colonneDesNoms(sansLeLong, 3),
            vide: colonneDesNoms([], 3),
            // Un seul élève au nom court : la colonne se réduit à lui.
            unSeul: colonneDesNoms([{ nom: 'LI', prenom: 'Bo' }], 3)
        };
    }, CLASSE);
    r.verifie('la colonne ne dépasse jamais son plafond',
        colonne.avecLeLong.largeurMm <= 36 + 2.5,
        String(colonne.avecLeLong.largeurMm));
    r.egal('et un seul nom est coupé dans cette classe',
        colonne.avecLeLong.combienCoupes, 1);
    r.verifie('sans le nom à rallonge, la colonne se resserre',
        colonne.sansLeLong.largeurMm < colonne.avecLeLong.largeurMm,
        colonne.sansLeLong.largeurMm + ' < ' + colonne.avecLeLong.largeurMm);
    r.egal('et plus personne n\'est coupé', colonne.sansLeLong.combienCoupes, 0);
    r.verifie('un seul nom court donne une colonne courte',
        colonne.unSeul.largeurMm < 12, String(colonne.unSeul.largeurMm));
    r.verifie('une classe vide ne demande que le bourrage',
        colonne.vide.largeurMm < 3, String(colonne.vide.largeurMm));

    // =========================================================================
    // COMBIEN DE FEUILLES, ET QUELLE HAUTEUR DE LIGNE
    // =========================================================================
    // ET ON PARTAGE À PARTS ÉGALES. Vingt-huit élèves sur deux feuilles, ce
    // n'est pas vingt et huit : c'est quatorze et quatorze. Autrement la
    // première est tassée au plancher pendant que la seconde est aux trois
    // quarts blanche.
    const partage = await page.evaluate(() => ({
        tiennent: partageEnPages(28, 40),
        deuxPages: partageEnPages(28, 14),
        justeAuBord: partageEnPages(28, 27),
        impair: partageEnPages(29, 20),
        imposeUne: partageEnPages(28, 14, 1),
        imposeDeux: partageEnPages(10, 40, 2),
        aucun: partageEnPages(0, 40),
        unSeul: partageEnPages(1, 40)
    }));
    r.egal('vingt-huit élèves qui tiennent font une feuille',
        [partage.tiennent.pages, partage.tiennent.parPage], [1, 28]);
    r.egal('juste au bord, ils passent à deux feuilles de quatorze',
        [partage.justeAuBord.pages, partage.justeAuBord.parPage], [2, 14]);
    r.egal('et ce n\'est pas vingt-sept et un',
        partage.justeAuBord.parPage * partage.justeAuBord.pages >= 28, true);
    r.egal('vingt-neuf sur deux feuilles font quinze et quatorze',
        [partage.impair.pages, partage.impair.parPage], [2, 15]);
    r.egal('une feuille imposée reste une feuille',
        [partage.imposeUne.pages, partage.imposeUne.parPage], [1, 28]);
    r.egal('deux feuilles imposées pour dix élèves font cinq et cinq',
        [partage.imposeDeux.pages, partage.imposeDeux.parPage], [2, 5]);
    r.egal('une classe vide tient sur une feuille',
        [partage.aucun.pages, partage.aucun.parPage], [1, 1]);
    r.egal('un seul élève aussi',
        [partage.unSeul.pages, partage.unSeul.parPage], [1, 1]);

    // La feuille A4 en portrait, marges et en-tête retirés : à peu près
    // deux cent quarante millimètres de hauteur utile.
    const lignes = await page.evaluate(() => {
        const g = (dispo, combien, imposees) => {
            const x = geometrieDesLignes({ hauteurDispoMm: dispo, combien,
                pagesImposees: imposees });
            return { pages: x.pages, parPage: x.parPage,
                     ligne: Number(x.ligneMm.toFixed(2)),
                     police: Number(x.policeMm.toFixed(2)),
                     coche: Number(x.cocheMm.toFixed(2)),
                     reste: Number(x.resteMm.toFixed(2)),
                     sous: x.sousLePlancher };
        };
        return {
            // Vingt-huit élèves sur deux cent quarante millimètres : huit et
            // demi par ligne, et la feuille est pleine.
            classeEntiere: g(240, 28),
            // Une petite classe n'étire pas ses lignes à l'infini : le
            // plafond l'arrête, et le bas reste blanc.
            petiteClasse: g(240, 12),
            // Une grosse classe passe à deux feuilles, à parts égales.
            grosseClasse: g(240, 44),
            // Sur une seule feuille imposée, on descend sous le plancher
            // plutôt que de déborder — et on le DIT.
            imposeeUne: g(240, 44, 1),
            // Un conseil de classe en paysage : l'A4 couché n'a plus que
            // deux cent dix millimètres de haut, cent soixante-dix une fois
            // les marges et l'en-tête retirés.
            paysage: g(170, 28),
            paysageTrop: g(170, 32),
            // Soixante-dix noms sur une feuille : là, la police descend.
            tresTassee: g(240, 70, 1),
            riche: g(240, 1),
            rien: g(0, 28)
        };
    });
    r.egal('vingt-huit élèves occupent toute la hauteur',
        lignes.classeEntiere.ligne, 8.57);
    r.egal('et il ne reste rien en bas', lignes.classeEntiere.reste, 0);
    r.egal('sur une seule feuille', lignes.classeEntiere.pages, 1);
    r.verifie('une petite classe ne dépasse pas le plafond de onze millimètres',
        lignes.petiteClasse.ligne === 11, JSON.stringify(lignes.petiteClasse));
    r.verifie('et le bas de la feuille reste blanc, sans mentir',
        lignes.petiteClasse.reste > 100, JSON.stringify(lignes.petiteClasse));
    r.egal('quarante-quatre élèves passent à deux feuilles de vingt-deux',
        [lignes.grosseClasse.pages, lignes.grosseClasse.parPage], [2, 22]);
    r.verifie('et leurs lignes restent au-dessus du plancher',
        lignes.grosseClasse.ligne >= 6, JSON.stringify(lignes.grosseClasse));
    r.verifie('une feuille imposée pour quarante-quatre descend sous le plancher',
        lignes.imposeeUne.sous && lignes.imposeeUne.ligne < 6,
        JSON.stringify(lignes.imposeeUne));
    r.egal('et elle reste une feuille', lignes.imposeeUne.pages, 1);
    r.verifie('le conseil en paysage tient sur une feuille, tout juste',
        lignes.paysage.pages === 1 && lignes.paysage.ligne >= 6,
        JSON.stringify(lignes.paysage));
    r.verifie('quatre élèves de plus et il passe à deux feuilles',
        lignes.paysageTrop.pages === 2,
        JSON.stringify(lignes.paysageTrop));
    r.verifie('la police suit la ligne sans dépasser trois millimètres',
        lignes.classeEntiere.police === 3 && lignes.petiteClasse.police === 3,
        JSON.stringify([lignes.classeEntiere.police, lignes.petiteClasse.police]));
    r.verifie('et elle descend avec elle quand la ligne se tasse vraiment',
        lignes.tresTassee.police < 3 && lignes.tresTassee.police >= 1.8,
        String(lignes.tresTassee.police));
    r.verifie('la case à cocher suit la ligne aussi, sans dépasser',
        lignes.petiteClasse.coche === 3.9
        && lignes.imposeeUne.coche < 3.9,
        JSON.stringify([lignes.petiteClasse.coche, lignes.imposeeUne.coche]));
    r.verifie('aucune hauteur disponible ne fait pas planter le calcul',
        lignes.rien.ligne === 0 && lignes.rien.pages >= 1,
        JSON.stringify(lignes.rien));

    // =========================================================================
    // LE RESTE DE LA LARGEUR, À PARTS ÉGALES
    // =========================================================================
    // Une colonne de devoir plus large qu'une autre n'aurait aucun sens : on y
    // écrit tous la même chose, une note sur vingt.
    const larges = await page.evaluate(() => ({
        six: colonnesEgales(190, 38, 6),
        beaucoup: colonnesEgales(190, 38, 30),
        aucune: colonnesEgales(190, 38, 0),
        uneSeule: colonnesEgales(190, 38, 1)
    }));
    r.verifie('six devoirs se partagent le reste à parts égales',
        Math.abs(larges.six.largeurMm - (190 - 38) / 6) < 1e-9,
        JSON.stringify(larges.six));
    r.egal('et tous les six tiennent', larges.six.debordent, 0);
    r.verifie('trente devoirs ne tiennent pas, et on dit combien débordent',
        larges.beaucoup.debordent > 0 && larges.beaucoup.largeurMm === 8,
        JSON.stringify(larges.beaucoup));
    r.egal('aucun devoir ne demande aucune largeur', larges.aucune.largeurMm, 0);
    r.verifie('un seul devoir prend tout le reste',
        Math.abs(larges.uneSeule.largeurMm - 152) < 1e-9,
        JSON.stringify(larges.uneSeule));

    r.verifie('aucune erreur de console', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
