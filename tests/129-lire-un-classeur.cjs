// LIRE UN CLASSEUR : .xlsx (Excel) ET .ods (LibreOffice).
//
//   « Fais tous les imports. »
//
// Le bouton d'import ne lisait que du .csv et du .txt, et ce n'est pas ce qui
// atterrit dans le dossier d'un professeur : Pronote propose l'export Excel,
// et celui qui tient sa liste à la main la tient dans LibreOffice. On lui
// demandait donc, avant même de commencer, d'ouvrir son fichier et de le
// réenregistrer dans un autre format — une manœuvre à expliquer, donc une
// manœuvre à rater, et toujours le jour de la rentrée.
//
// EMBARQUER UNE BIBLIOTHÈQUE DE LECTURE DE CLASSEURS coûterait quelques
// centaines de kilo-octets pour un usage de deux minutes par année scolaire.
// Or un classeur n'est qu'une archive ZIP de fichiers XML, et le dépôt sait
// DÉJÀ décompresser : « DecompressionStream('deflate-raw') » sert aux liens de
// partage depuis des mois. On lit donc l'archive nous-mêmes, et le classeur
// redevient le texte que « analyserListe » sait déjà analyser — l'aperçu, le
// choix des colonnes, le recours quand la lecture s'est trompée, tout cela
// existe et sert tel quel.
//
// Les classeurs de ce chapitre sont de VRAIS fichiers, fabriqués octet par
// octet : catalogue, sommes de contrôle, et les deux méthodes de rangement.
// Du XML écrit à la main n'éprouverait que la moitié du chemin — justement pas
// celle où l'on se trompe.
const { creerRapport, ouvrirApp, tableauVierge,
        faireUnZip, classeurXlsx, classeurOds } = require('./harness.cjs');

const T = String.fromCharCode(9);
const Q = String.fromCharCode(34);

// La liste d'une vraie classe, telle qu'elle sort de la vie scolaire : un
// en-tête, un nom composé, un prénom accentué, et une colonne « Classe » que
// la lecture doit écarter toute seule.
const LISTE = [
    ['Nom', 'Prénom', 'Classe'],
    ['ALMEIDA', 'Alicia', '4EME A'],
    ['ANGARD', 'Lily-Rose', '4EME A'],
    ['BENALI', 'Yanis', '4EME A'],
    ['CHEN', 'Mei-Lin', '4EME A']
];
const NOMS = ['ALMEIDA Alicia', 'ANGARD Lily-Rose', 'BENALI Yanis', 'CHEN Mei-Lin'];

module.exports = async function (browser) {
    const r = creerRapport('Lire un classeur');
    const { context, page, erreurs } = await ouvrirApp(browser);
    await tableauVierge(page);
    await page.waitForFunction(() => typeof texteDUnClasseur === 'function', { timeout: 20000 });

    const octets = (buf) => Array.from(buf);

    // =========================================================================
    // L'ARCHIVE ELLE-MÊME
    // =========================================================================
    // Une archive ZIP se lit PAR LA FIN : son catalogue est à la fin, et sa
    // signature peut être suivie d'un commentaire de longueur quelconque.
    const xlsx = classeurXlsx(LISTE);

    // Le même classeur, avec un commentaire de fin d'archive : certains
    // logiciels en mettent un, et la signature cesse alors d'être les quatre
    // derniers octets utiles.
    const avecCommentaire = (() => {
        const mot = Buffer.from('fait par la vie scolaire', 'utf8');
        const copie = Buffer.concat([xlsx, mot]);
        copie.writeUInt16LE(mot.length, xlsx.length - 2);
        return copie;
    })();

    const archive = await page.evaluate(({ bon, tronque, commente, texte }) => {
        const lire = (o) => catalogueDuZip(new Uint8Array(o));
        const c = lire(bon);
        return {
            membres: c ? c.length : null,
            noms: c ? c.map(e => e.nom) : null,
            tronque: lire(tronque),
            commente: (() => { const x = lire(commente); return x ? x.length : null; })(),
            duTexte: lire(texte)
        };
    }, {
        bon: octets(xlsx),
        tronque: octets(xlsx.subarray(0, xlsx.length - 10)),
        commente: octets(avecCommentaire),
        texte: octets(Buffer.from('Nom;Prénom\nALMEIDA;Alicia\n', 'utf8'))
    });
    r.egal('le catalogue du classeur rend ses cinq membres', archive.membres, 5);
    r.egal('et les nomme', archive.noms, ['[Content_Types].xml', '_rels/.rels',
        'xl/workbook.xml', 'xl/worksheets/sheet1.xml', 'xl/sharedStrings.xml']);
    r.egal('un commentaire de fin d\'archive ne cache pas le catalogue',
        archive.commente, 5);
    r.egal('une archive tronquée n\'est pas lue', archive.tronque, null);
    r.egal('un simple texte n\'est pas une archive', archive.duTexte, null);

    // =========================================================================
    // LES ENTITÉS XML
    // =========================================================================
    // Un prénom accentué sorti d'un vieux tableur arrive parfois en « &#233; ».
    const entites = await page.evaluate(() => ({
        nommees: deEntitesXml('&lt;b&gt;Dupont&lt;/b&gt;'),
        guillemet: deEntitesXml('Dupont &quot;dit Le Grand&quot;'),
        apostrophe: deEntitesXml('D&apos;Angelo'),
        decimale: deEntitesXml('Ma&#235;lys'),
        hexa: deEntitesXml('Ma&#xEB;lys'),
        // L'esperluette en DERNIER : la remettre d'abord ferait relire comme
        // une entité ce qui n'en est pas une.
        esperluette: deEntitesXml('Dupont &amp; Fils'),
        pasRelue: deEntitesXml('&amp;lt;'),
        intact: deEntitesXml('ALMEIDA Alicia')
    }));
    r.egal('les entités nommées sont rendues', entites.nommees, '<b>Dupont</b>');
    r.egal('le guillemet aussi', entites.guillemet, 'Dupont ' + Q + 'dit Le Grand' + Q);
    r.egal('et l\'apostrophe', entites.apostrophe, "D'Angelo");
    r.egal('une entité décimale devient sa lettre', entites.decimale, 'Maëlys');
    r.egal('une entité hexadécimale aussi', entites.hexa, 'Maëlys');
    r.egal('l\'esperluette est rendue', entites.esperluette, 'Dupont & Fils');
    r.egal('et elle ne fait pas relire ce qui n\'est pas une entité',
        entites.pasRelue, '&lt;');
    r.egal('un nom sans entité ne bouge pas', entites.intact, 'ALMEIDA Alicia');

    // =========================================================================
    // LA RÉFÉRENCE DE CASE
    // =========================================================================
    // « AB » est la vingt-huitième colonne. Une liste exportée a souvent des
    // cases vides au milieu, et le tableur NE LES ÉCRIT PAS : sans lire la
    // référence, les noms glisseraient d'une colonne vers la gauche.
    const colonnes = await page.evaluate(() => ({
        a: numeroDeColonneXlsx('A1'),
        b: numeroDeColonneXlsx('B12'),
        z: numeroDeColonneXlsx('Z3'),
        aa: numeroDeColonneXlsx('AA1'),
        ab: numeroDeColonneXlsx('AB1'),
        ba: numeroDeColonneXlsx('BA200'),
        sansChiffre: numeroDeColonneXlsx('C')
    }));
    r.egal('A est la première colonne', colonnes.a, 1);
    r.egal('B la deuxième', colonnes.b, 2);
    r.egal('Z la vingt-sixième', colonnes.z, 26);
    r.egal('AA la vingt-septième', colonnes.aa, 27);
    r.egal('AB la vingt-huitième', colonnes.ab, 28);
    r.egal('BA la cinquante-troisième', colonnes.ba, 53);
    r.egal('et le numéro de ligne n\'est pas obligatoire', colonnes.sansChiffre, 3);

    // =========================================================================
    // LA TABLE DES MOTS PARTAGÉS
    // =========================================================================
    // Excel ne range pas les textes dans les cases : il les range une fois
    // pour toutes dans une table, et les cases y renvoient par leur numéro.
    const mots = await page.evaluate(() => ({
        simple: motsPartagesDuXlsx('<sst><si><t>Nom</t></si><si><t>Prénom</t></si></sst>'),
        // Les <t> d'un même mot sont des MORCEAUX du même mot : « Du » et
        // « pont » s'il a été écrit en deux styles.
        recolle: motsPartagesDuXlsx(
            '<sst><si><r><t>Du</t></r><r><t>pont</t></r></si></sst>'),
        // Le <rPh> est une prononciation, pas le nom.
        sansPhonetique: motsPartagesDuXlsx(
            '<sst><si><t>Chen</t><rPh sb="0" eb="1"><t>ちん</t></rPh></si></sst>'),
        vide: motsPartagesDuXlsx('<sst><si/></sst>'),
        espaces: motsPartagesDuXlsx(
            '<sst><si><t xml:space="preserve">Mei-Lin </t></si></sst>'),
        aucune: motsPartagesDuXlsx('')
    }));
    r.egal('les mots partagés sont lus dans l\'ordre', mots.simple, ['Nom', 'Prénom']);
    r.egal('un mot écrit en deux styles est recollé', mots.recolle, ['Dupont']);
    r.egal('une prononciation n\'est pas prise pour le nom',
        mots.sansPhonetique, ['Chen']);
    r.egal('un mot vide reste un mot', mots.vide, ['']);
    r.egal('une espace conservée l\'est', mots.espaces, ['Mei-Lin ']);
    r.egal('une table absente ne rend aucun mot', mots.aucune, []);

    // =========================================================================
    // LA FEUILLE EXCEL
    // =========================================================================
    const feuille = await page.evaluate(() => {
        const mots = ['Nom', 'Prénom', 'ALMEIDA', 'Alicia'];
        const f = (corps) => lignesDuXlsx('<sheetData>' + corps + '</sheetData>', mots);
        return {
            deuxLignes: f('<row r="1"><c r="A1" t="s"><v>0</v></c>'
                + '<c r="B1" t="s"><v>1</v></c></row>'
                + '<row r="2"><c r="A2" t="s"><v>2</v></c>'
                + '<c r="B2" t="s"><v>3</v></c></row>'),
            // Le trou du milieu : la colonne B n'est pas écrite.
            trou: f('<row r="1"><c r="A1" t="s"><v>2</v></c>'
                + '<c r="C1" t="s"><v>3</v></c></row>'),
            enLigne: f('<row r="1"><c r="A1" t="inlineStr"><is><t>CHEN</t></is></c></row>'),
            formule: f('<row r="1"><c r="A1" t="str">'
                + '<f>CONCAT(B1," ",C1)</f><v>CHEN Mei-Lin</v></c></row>'),
            nombre: f('<row r="1"><c r="A1"><v>14.5</v></c></row>'),
            // Une case déclarée mais vide, et une case fermée sur elle-même :
            // une expression paresseuse qui chercherait « </c> » depuis un
            // « <c/> » avalerait la case suivante.
            videEtSuivante: f('<row r="1"><c r="A1"/><c r="B1" t="s"><v>2</v></c></row>'),
            ligneVideFermee: f('<row r="1"/><row r="2"><c r="A2" t="s"><v>2</v></c></row>'),
            // Un renvoi qui sort de la table ne doit pas écrire « undefined »
            horsTable: f('<row r="1"><c r="A1" t="s"><v>99</v></c></row>'),
            aucune: lignesDuXlsx('', mots)
        };
    });
    r.egal('une feuille de deux lignes rend deux lignes',
        feuille.deuxLignes, [['Nom', 'Prénom'], ['ALMEIDA', 'Alicia']]);
    r.egal('une case absente au milieu laisse sa place vide',
        feuille.trou, [['ALMEIDA', '', 'Alicia']]);
    r.egal('un texte écrit dans la case est lu', feuille.enLigne, [['CHEN']]);
    r.egal('le résultat d\'une formule est lu, pas sa formule',
        feuille.formule, [['CHEN Mei-Lin']]);
    r.egal('un nombre est lu tel qu\'il est écrit', feuille.nombre, [['14.5']]);
    r.egal('une case fermée sur elle-même n\'avale pas la suivante',
        feuille.videEtSuivante, [['', 'ALMEIDA']]);
    r.egal('ni une ligne fermée sur elle-même',
        feuille.ligneVideFermee, [[], ['ALMEIDA']]);
    r.egal('un renvoi hors de la table rend une case vide',
        feuille.horsTable, [['']]);
    r.egal('une feuille vide ne rend aucune ligne', feuille.aucune, []);

    // =========================================================================
    // LA FEUILLE LIBREOFFICE
    // =========================================================================
    // LibreOffice RÉPÈTE : une case vide dix-huit fois de suite, et des
    // centaines de milliers de lignes vides à la fin de chaque feuille. Sans
    // précaution, une liste de vingt-huit élèves deviendrait un million de
    // lignes à parcourir.
    const ods = await page.evaluate(() => {
        const t = (corps) => lignesDuOds(
            '<office:body><office:spreadsheet><table:table table:name="F1">'
            + corps + '</table:table></office:spreadsheet></office:body>');
        const cel = (v) => '<table:table-cell office:value-type="string"><text:p>'
            + v + '</text:p></table:table-cell>';
        return {
            deuxLignes: t('<table:table-row>' + cel('Nom') + cel('Prénom') + '</table:table-row>'
                + '<table:table-row>' + cel('ALMEIDA') + cel('Alicia') + '</table:table-row>'),
            repetees: t('<table:table-row>' + cel('ALMEIDA')
                + '<table:table-cell table:number-columns-repeated="3"/>'
                + cel('Alicia') + '</table:table-row>'),
            // Un million de lignes vides reste une ligne vide.
            lignesVides: t('<table:table-row table:number-rows-repeated="1048000">'
                + '<table:table-cell/></table:table-row>').length,
            // Une ligne PLEINE répétée, elle, l'est vraiment : c'est une
            // colonne de même valeur, pas du remplissage.
            lignePleine: t('<table:table-row table:number-rows-repeated="3">'
                + cel('ALMEIDA') + '</table:table-row>').length,
            // Le texte d'une case peut être habillé.
            habille: t('<table:table-row><table:table-cell><text:p>'
                + 'ALM<text:span text:style-name="T1">EIDA</text:span></text:p>'
                + '</table:table-cell></table:table-row>'),
            // Une case à deux paragraphes : deux lignes dans la même case.
            deuxParagraphes: t('<table:table-row><table:table-cell>'
                + '<text:p>ALMEIDA</text:p><text:p>Alicia</text:p>'
                + '</table:table-cell></table:table-row>'),
            // Une répétition démesurée ne fabrique pas seize mille colonnes.
            colonnesBornees: t('<table:table-row>'
                + '<table:table-cell table:number-columns-repeated="16384"/>'
                + '</table:table-row>')[0].length,
            // Une seule table est lue : la première.
            premiereTable: lignesDuOds(
                '<table:table table:name="A"><table:table-row>' + cel('un')
                + '</table:table-row></table:table>'
                + '<table:table table:name="B"><table:table-row>' + cel('deux')
                + '</table:table-row></table:table>'),
            aucune: lignesDuOds('')
        };
    });
    r.egal('une feuille de deux lignes rend deux lignes',
        ods.deuxLignes, [['Nom', 'Prénom'], ['ALMEIDA', 'Alicia']]);
    r.egal('trois cases vides répétées tiennent trois places',
        ods.repetees, [['ALMEIDA', '', '', '', 'Alicia']]);
    r.egal('un million de lignes vides reste une ligne', ods.lignesVides, 1);
    r.egal('une ligne pleine répétée trois fois donne trois lignes',
        ods.lignePleine, 3);
    r.egal('un nom habillé de styles est lu sans ses styles',
        ods.habille, [['ALMEIDA']]);
    r.egal('une case à deux paragraphes garde les deux',
        ods.deuxParagraphes, [['ALMEIDA Alicia']]);
    r.verifie('une répétition démesurée de colonnes est bornée',
        ods.colonnesBornees === 256, String(ods.colonnesBornees));
    r.egal('seule la première table est lue', ods.premiereTable, [['un']]);
    r.egal('un contenu vide ne rend aucune ligne', ods.aucune, []);

    // =========================================================================
    // ROGNER CE QUE LE TABLEUR LAISSE TRAÎNER
    // =========================================================================
    const rogne = await page.evaluate(() => ({
        lignesDeFin: rognerLesLignes([['A', 'B'], ['C', 'D'], ['', ''], ['', '']]),
        colonnesDeFin: rognerLesLignes([['A', 'B', '', ''], ['C', 'D', '', '']]),
        largeur: rognerLesLignes([['A'], ['C', 'D']]),
        // Un trou INTÉRIEUR reste : c'est une case que le professeur n'a pas
        // remplie, pas du remplissage de tableur.
        trouInterieur: rognerLesLignes([['A', '', 'B'], ['', 'C', 'D']]),
        ligneVideAuMilieu: rognerLesLignes([['A'], [''], ['B']]),
        espacesSeules: rognerLesLignes([['A'], ['   ']]),
        rien: rognerLesLignes([]),
        toutVide: rognerLesLignes([['', ''], ['']])
    }));
    r.egal('les lignes vides de la fin partent',
        rogne.lignesDeFin, [['A', 'B'], ['C', 'D']]);
    r.egal('les colonnes vides de la fin aussi',
        rogne.colonnesDeFin, [['A', 'B'], ['C', 'D']]);
    r.egal('les lignes sont toutes de la même largeur',
        rogne.largeur, [['A', ''], ['C', 'D']]);
    r.egal('un trou intérieur reste un trou',
        rogne.trouInterieur, [['A', '', 'B'], ['', 'C', 'D']]);
    r.egal('une ligne vide au milieu reste', rogne.ligneVideAuMilieu,
        [['A'], [''], ['B']]);
    r.egal('une ligne d\'espaces ne compte pas comme pleine',
        rogne.espacesSeules, [['A']]);
    r.egal('rien ne rend rien', rogne.rien, []);
    r.egal('tout vide ne rend rien', rogne.toutVide, []);

    // =========================================================================
    // LE CLASSEUR REDEVIENT DU TEXTE
    // =========================================================================
    // On rend du TEXTE, pas un tableau : tout le reste de l'import existe déjà
    // et travaille sur du texte — l'aperçu, le choix des colonnes, le
    // séparateur, le recours quand la lecture s'est trompée. Un classeur qui
    // devient du texte hérite de tout cela d'un coup.
    const enTexte = await page.evaluate(({ tab, guillemet }) => ({
        tabulation: texteDesLignes([['Nom', 'Prénom'], ['ALMEIDA', 'Alicia']]),
        // Une case qui contient une tabulation se protège comme dans un CSV,
        // puisque « decouperCSV » sait lire les guillemets.
        caseAvecTab: texteDesLignes([['ALMEIDA' + tab + 'bis', 'Alicia']]),
        caseAvecGuillemet: texteDesLignes([['Dupont ' + guillemet + 'dit' + guillemet]]),
        caseAvecRetour: texteDesLignes([['ALMEIDA\nbis']]),
        // L'aller-retour : ce qu'on écrit, « decouperCSV » le relit.
        allerRetour: decouperCSV(
            texteDesLignes([['ALMEIDA' + tab + 'bis', 'Ali' + guillemet + 'cia']]), tab)[0]
    }), { tab: T, guillemet: Q });
    r.egal('les cases sont séparées par une tabulation',
        enTexte.tabulation, 'Nom' + T + 'Prénom\nALMEIDA' + T + 'Alicia');
    r.egal('une case contenant une tabulation est protégée',
        enTexte.caseAvecTab, Q + 'ALMEIDA' + T + 'bis' + Q + T + 'Alicia');
    r.egal('un guillemet dans une case est doublé',
        enTexte.caseAvecGuillemet, Q + 'Dupont ' + Q + Q + 'dit' + Q + Q + Q);
    r.egal('un retour à la ligne dans une case est protégé',
        enTexte.caseAvecRetour, Q + 'ALMEIDA\nbis' + Q);
    r.egal('et ce qu\'on écrit, le découpage le relit',
        enTexte.allerRetour, ['ALMEIDA' + T + 'bis', 'Ali' + Q + 'cia']);

    // =========================================================================
    // BOUT EN BOUT : DE VRAIS FICHIERS
    // =========================================================================
    const odsListe = classeurOds(LISTE);
    const xlsxEnLigne = classeurXlsx(LISTE, { enLigne: true });
    const xlsxSansMots = classeurXlsx([[1, 2], [3, 4]]);
    // Deux feuilles, nommées de telle sorte que l'ordre alphabétique et
    // l'ordre des nombres ne disent pas la même chose : « sheet10 » passerait
    // avant « sheet2 ».
    const xlsxFeuilles2et10 = faireUnZip([
        { nom: 'xl/worksheets/sheet10.xml',
          texte: '<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>DIXIEME</t></is></c></row></sheetData></worksheet>' },
        { nom: 'xl/worksheets/sheet2.xml',
          texte: '<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>DEUXIEME</t></is></c></row></sheetData></worksheet>' }
    ]);
    // Une archive qui n'est ni un .xlsx ni un .ods : un .docx, un .zip de
    // photos. On ne la lit pas comme du texte — ce serait déverser des octets
    // binaires dans la liste des élèves.
    const pasUnClasseur = faireUnZip([
        { nom: 'word/document.xml', texte: '<w:document><w:p>Mot de rentrée</w:p></w:document>' }
    ]);

    const bout = await page.evaluate(async (tous) => {
        const lire = (o) => texteDUnClasseur(new Uint8Array(o));
        const [xl, od, enLigne, sansMots, f210, pasUn] = await Promise.all([
            lire(tous.xlsx), lire(tous.ods), lire(tous.enLigne),
            lire(tous.sansMots), lire(tous.f210), lire(tous.pasUn)
        ]);
        return {
            xl, od, enLigne, sansMots, f210, pasUn,
            nomsXl: analyserListe(xl).noms,
            nomsOd: analyserListe(od).noms,
            enteteXl: analyserListe(xl).entete,
            choisiesXl: analyserListe(xl).choisies.map(i => analyserListe(xl).colonnes[i].titre)
        };
    }, {
        xlsx: octets(xlsx), ods: octets(odsListe), enLigne: octets(xlsxEnLigne),
        sansMots: octets(xlsxSansMots), f210: octets(xlsxFeuilles2et10),
        pasUn: octets(pasUnClasseur)
    });

    // DEUX FAÇONS D'ÉCRIRE LE MÊME CLASSEUR, et la seconde est un piège.
    //   — « rangé tel quel » : le membre n'est pas dégonflé. Les deux
    //     logiciels le font pour le « mimetype » d'un .ods, et tout écrivain
    //     de ZIP le fait pour un membre trop petit pour y gagner.
    //   — « au fil de l'eau » : l'en-tête local annonce des tailles NULLES, et
    //     les vraies ne sont dites qu'après les octets, et dans le catalogue.
    //     Un lecteur qui croit l'en-tête local lit zéro octet et rend une
    //     feuille vide. C'est pour cela qu'on prend les tailles dans le
    //     catalogue, jamais dans l'en-tête local.
    const xlsxRange = classeurXlsx(LISTE, { ranger: true });
    const xlsxFluide = classeurXlsx(LISTE, { fluide: true });
    const odsRange = classeurOds(LISTE, { ranger: true });

    const facons = await page.evaluate(async (tous) => {
        const lire = (o) => texteDUnClasseur(new Uint8Array(o));
        const [range, fluide, odRange] = await Promise.all([
            lire(tous.range), lire(tous.fluide), lire(tous.odRange)]);
        return { range, fluide, odRange };
    }, { range: octets(xlsxRange), fluide: octets(xlsxFluide), odRange: octets(odsRange) });

    const attendu = LISTE.map(l => l.join(T)).join('\n');
    r.egal('un classeur rangé sans être dégonflé se lit', facons.range, attendu);
    r.egal('un .ods rangé sans être dégonflé aussi', facons.odRange, attendu);
    r.egal('un classeur écrit au fil de l\'eau se lit : les tailles viennent '
        + 'du catalogue, pas de l\'en-tête local', facons.fluide, attendu);

    r.egal('un vrai .xlsx devient le texte attendu', bout.xl, attendu);
    r.egal('un vrai .ods aussi', bout.od, attendu);
    r.egal('un .xlsx qui écrit ses textes dans les cases aussi',
        bout.enLigne, attendu);
    r.egal('un classeur sans aucun texte se lit quand même',
        bout.sansMots, '1' + T + '2\n3' + T + '4');
    r.egal('la feuille 2 passe avant la feuille 10', bout.f210, 'DEUXIEME');
    r.egal('une archive qui n\'est pas un classeur n\'est pas lue',
        bout.pasUn, null);
    r.egal('les quatre élèves du .xlsx sont reconnus', bout.nomsXl, NOMS);
    r.egal('et les quatre du .ods', bout.nomsOd, NOMS);
    r.verifie('l\'en-tête du classeur est reconnu comme tel', bout.enteteXl);
    r.egal('et ce sont Nom et Prénom qui sont retenus, pas la classe',
        bout.choisiesXl, ['Nom', 'Prénom']);

    // --- Le fichier, quel qu'il soit, rend du texte -------------------------
    // Un classeur se reconnaît à ses OCTETS, pas à son nom : un fichier
    // renommé « liste.csv » mais enregistré en Excel est un cas ordinaire, et
    // l'inverse aussi.
    const fichiers = await page.evaluate(async (tous) => {
        const f = (o, nom, type) => new File([new Uint8Array(o)], nom, { type });
        const essai = async (fich) => {
            const lu = await texteDUnFichierDeListe(fich);
            return { classeur: lu.classeur, texte: lu.texte };
        };
        return {
            csv: await essai(f(tous.csv, 'liste.csv', 'text/csv')),
            avecBom: await essai(f(tous.bom, 'liste.csv', 'text/csv')),
            xlsx: await essai(f(tous.xlsx, 'liste.xlsx', '')),
            // Enregistré en Excel mais nommé « .csv » : les octets décident.
            xlsxMalNomme: await essai(f(tous.xlsx, 'liste.csv', 'text/csv')),
            pasUn: await essai(f(tous.pasUn, 'rentree.docx', '')),
            vide: await essai(f([], 'vide.csv', 'text/csv'))
        };
    }, {
        csv: octets(Buffer.from('ALMEIDA;Alicia\nCHEN;Mei-Lin\n', 'utf8')),
        bom: octets(Buffer.from('﻿Nom;Prénom\nALMEIDA;Alicia\n', 'utf8')),
        xlsx: octets(xlsx),
        pasUn: octets(pasUnClasseur)
    });
    r.verifie('un .csv n\'est pas pris pour un classeur', fichiers.csv.classeur === false);
    r.egal('et son texte arrive entier', fichiers.csv.texte,
        'ALMEIDA;Alicia\nCHEN;Mei-Lin\n');
    r.verifie('la marque d\'ordre d\'Excel n\'abîme pas les accents',
        fichiers.avecBom.texte.includes('Prénom'), fichiers.avecBom.texte);
    r.verifie('un .xlsx est reconnu comme classeur', fichiers.xlsx.classeur === true);
    r.egal('et devient le texte attendu', fichiers.xlsx.texte, attendu);
    r.egal('un classeur nommé « .csv » est lu pour ce qu\'il est',
        fichiers.xlsxMalNomme.texte, attendu);
    r.verifie('un .docx est reconnu comme archive', fichiers.pasUn.classeur === true);
    r.egal('mais ne rend aucun texte', fichiers.pasUn.texte, null);
    r.egal('un fichier vide rend un texte vide', fichiers.vide.texte, '');

    // =========================================================================
    // LE BOUTON, DANS LA FENÊTRE DES CLASSES
    // =========================================================================
    const annonce = await page.evaluate(async () => {
        await ClassesStore.saveAll([{ id: 'cimp', name: 'Essai import', students: [] }]);
        document.getElementById('btn-classes-menu').click();
        await new Promise(k => setTimeout(k, 700));
        document.querySelectorAll('#classes-modal details').forEach(d => { d.open = true; });
        await new Promise(k => setTimeout(k, 200));
        const b = document.getElementById('cm-import-file-btn');
        const i = document.getElementById('cm-import-file-input');
        return {
            libelle: b ? b.textContent.trim() : null,
            accepte: i ? i.accept : null
        };
    });
    r.verifie('le bouton ne promet plus le seul .csv',
        !!annonce.libelle && !/^.{0,4}Lire un fichier \.csv$/.test(annonce.libelle),
        String(annonce.libelle));
    r.verifie('il nomme Excel et LibreOffice',
        !!annonce.libelle && annonce.libelle.includes('Excel')
        && annonce.libelle.includes('LibreOffice'), String(annonce.libelle));
    r.verifie('et le choix de fichier accepte les deux extensions',
        !!annonce.accepte && annonce.accepte.includes('.xlsx')
        && annonce.accepte.includes('.ods') && annonce.accepte.includes('.csv'),
        String(annonce.accepte));

    // Déposer le fichier pour de vrai, par le même chemin que le professeur :
    // le choix de fichier du navigateur.
    const deposer = async (nom, type, buf) => {
        await page.setInputFiles('#cm-import-file-input',
            { name: nom, mimeType: type, buffer: buf });
        await page.waitForTimeout(700);
        return await page.evaluate(async () => {
            const toutes = await ClassesStore.loadAll();
            const c = toutes.find(x => x.id === 'cimp');
            return (c ? c.students : []).map(s => s.name);
        });
    };
    const vider = () => page.evaluate(async () => {
        const toutes = await ClassesStore.loadAll();
        const c = toutes.find(x => x.id === 'cimp');
        if (c) { c.students = []; await ClassesStore.saveAll(toutes); }
    });

    const parLeBouton = await deposer('classe.xlsx',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', xlsx);
    r.egal('un .xlsx déposé ajoute les quatre élèves', parLeBouton, NOMS);

    await vider();
    const parLeBoutonOds = await deposer('classe.ods',
        'application/vnd.oasis.opendocument.spreadsheet', odsListe);
    r.egal('un .ods déposé aussi', parLeBoutonOds, NOMS);

    await vider();
    const parLeBoutonCsv = await deposer('classe.csv', 'text/csv',
        Buffer.from('ALMEIDA;Alicia\nANGARD;Lily-Rose\nBENALI;Yanis\nCHEN;Mei-Lin\n', 'utf8'));
    r.egal('et le .csv marche toujours', parLeBoutonCsv, NOMS);

    // UN FICHIER QU'ON NE SAIT PAS LIRE LE DIT, et le dit avec le nom du
    // format : « rien à importer » laisserait croire que la liste est vide
    // alors que c'est le fichier qui est d'un autre monde.
    await vider();
    const refus = await (async () => {
        await page.setInputFiles('#cm-import-file-input',
            { name: 'rentree.docx', mimeType: '', buffer: pasUnClasseur });
        await page.waitForTimeout(700);
        return await page.evaluate(async () => {
            const toutes = await ClassesStore.loadAll();
            const c = toutes.find(x => x.id === 'cimp');
            const dits = [...document.querySelectorAll('.toast, #toast, [class*="toast"]')]
                .map(t => t.textContent).join(' | ');
            return { eleves: (c ? c.students : []).length, dits };
        });
    })();
    r.egal('un .docx n\'ajoute aucun élève', refus.eleves, 0);
    r.verifie('et le professeur est prévenu que ce n\'est pas un classeur',
        /classeur/i.test(refus.dits), refus.dits);

    r.verifie('aucune erreur de console', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
