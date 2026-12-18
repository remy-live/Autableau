// Ouvrir un cours déjà écrit : .txt, .md, .docx (Word) et .odt (LibreOffice).
// Les deux derniers sont des archives ZIP de XML : on en fabrique de vraies
// ici, l'une compressée, l'autre non, pour éprouver les deux chemins.
const zlib = require('zlib');
const { creerRapport, ouvrirApp, petitPdf } = require('./harness.cjs');

// --- Un mini-graveur de ZIP, juste pour les besoins du test ---
const TABLE_CRC = (() => {
    const t = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
        t[n] = c;
    }
    return t;
})();

function crc32(buf) {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) c = TABLE_CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
}

function graverZip(entrees, compresser) {
    const morceaux = [];
    const central = [];
    let decalage = 0;

    entrees.forEach(({ nom, contenu }) => {
        const brut = Buffer.from(contenu, 'utf8');
        const donnees = compresser ? zlib.deflateRawSync(brut) : brut;
        const methode = compresser ? 8 : 0;
        const nomBuf = Buffer.from(nom, 'utf8');
        const crc = crc32(brut);

        const local = Buffer.alloc(30);
        local.writeUInt32LE(0x04034b50, 0);
        local.writeUInt16LE(20, 4);
        local.writeUInt16LE(methode, 8);
        local.writeUInt32LE(crc, 14);
        local.writeUInt32LE(donnees.length, 18);
        local.writeUInt32LE(brut.length, 22);
        local.writeUInt16LE(nomBuf.length, 26);
        morceaux.push(local, nomBuf, donnees);

        const cd = Buffer.alloc(46);
        cd.writeUInt32LE(0x02014b50, 0);
        cd.writeUInt16LE(20, 4);
        cd.writeUInt16LE(20, 6);
        cd.writeUInt16LE(methode, 10);
        cd.writeUInt32LE(crc, 16);
        cd.writeUInt32LE(donnees.length, 20);
        cd.writeUInt32LE(brut.length, 24);
        cd.writeUInt16LE(nomBuf.length, 28);
        cd.writeUInt32LE(decalage, 42);
        central.push(cd, nomBuf);

        decalage += local.length + nomBuf.length + donnees.length;
    });

    const corps = Buffer.concat(morceaux);
    const repertoire = Buffer.concat(central);
    const fin = Buffer.alloc(22);
    fin.writeUInt32LE(0x06054b50, 0);
    fin.writeUInt16LE(entrees.length, 8);
    fin.writeUInt16LE(entrees.length, 10);
    fin.writeUInt32LE(repertoire.length, 12);
    fin.writeUInt32LE(corps.length, 16);
    return Buffer.concat([corps, repertoire, fin]);
}

const DOCX = `<?xml version="1.0" encoding="UTF-8"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>
<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Les fractions</w:t></w:r></w:p>
<w:p><w:r><w:t xml:space="preserve">Une fraction est un </w:t></w:r><w:r><w:rPr><w:b/></w:rPr><w:t>quotient</w:t></w:r><w:r><w:rPr><w:b w:val="0"/></w:rPr><w:t> de deux entiers.</w:t></w:r></w:p>
<w:p><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr></w:pPr><w:r><w:t>Le numérateur</w:t></w:r></w:p>
<w:p><w:pPr><w:numPr><w:numId w:val="1"/></w:numPr></w:pPr><w:r><w:t>Le dénominateur</w:t></w:r></w:p>
<w:p><w:pPr><w:pStyle w:val="Titre2"/></w:pPr><w:r><w:t>À retenir</w:t></w:r></w:p>
<w:p><w:r><w:rPr><w:i/></w:rPr><w:t>On simplifie</w:t></w:r><w:r><w:br/></w:r><w:r><w:t>toujours.</w:t></w:r></w:p>
<w:tbl><w:tr><w:tc><w:p><w:r><w:t>2/4</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>1/2</w:t></w:r></w:p></w:tc></w:tr></w:tbl>
</w:body></w:document>`;

const ODT = `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content
  xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"
  xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"
  xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0"
  xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0">
<office:automatic-styles>
  <style:style style:name="T1" style:family="text"><style:text-properties fo:font-weight="bold"/></style:style>
  <style:style style:name="T2" style:family="text"><style:text-properties fo:font-style="italic"/></style:style>
  <text:list-style style:name="L1"><text:list-level-style-number text:level="1"/></text:list-style>
</office:automatic-styles>
<office:body><office:text>
  <text:h text:outline-level="1">Le théorème de Pythagore</text:h>
  <text:p>Dans un triangle <text:span text:style-name="T1">rectangle</text:span>, on a <text:span text:style-name="T2">toujours</text:span> l'égalité.</text:p>
  <text:list text:style-name="L1">
    <text:list-item><text:p>L'hypoténuse</text:p></text:list-item>
    <text:list-item><text:p>Les côtés de l'angle droit</text:p></text:list-item>
  </text:list>
</office:text></office:body></office:document-content>`;

const TEXTE = `# Séance du jour

Objectif : comprendre les **fractions**.

- lire une fraction
- placer une fraction sur une droite graduée

## Pour aller plus loin
1. simplifier
2. comparer
Fin de la séance.`;

module.exports = async function (browser) {
    const r = creerRapport('Documents importés');
    const { context, page, erreurs } = await ouvrirApp(browser);
    await page.waitForFunction(() => window.LecteurDocuments && typeof importerDocument === 'function', { timeout: 20000 });

    // .docx compressé (deflate), .odt stocké tel quel : les deux chemins du ZIP
    const docx = graverZip([
        { nom: '[Content_Types].xml', contenu: '<?xml version="1.0"?><Types/>' },
        { nom: 'word/document.xml', contenu: DOCX }
    ], true);
    const odt = graverZip([
        { nom: 'mimetype', contenu: 'application/vnd.oasis.opendocument.text' },
        { nom: 'content.xml', contenu: ODT }
    ], false);

    // Un fichier fabriqué côté navigateur à partir des octets
    const lire = (nom, octets) => page.evaluate(async ({ nom, octets }) => {
        const f = new File([new Uint8Array(octets)], nom);
        return await window.LecteurDocuments.lire(f);
    }, { nom, octets: Array.from(octets) });

    // --- WORD ---
    const w = await lire('cours.docx', docx);
    r.verifie('un .docx est ouvert sans bibliothèque', !!w && !!w.html, JSON.stringify(w && w.html || '').slice(0, 120));
    r.verifie('les titres deviennent des titres', /<h1>Les fractions<\/h1>/.test(w.html), w.html.slice(0, 90));
    r.verifie('« Titre 2 » (Word français) aussi', /<h2>À retenir<\/h2>/.test(w.html), w.html);
    r.verifie('le gras est conservé', /<b>quotient<\/b>/.test(w.html), w.html);
    r.verifie('et le « pas gras » ne devient pas du gras',
        /<b>quotient<\/b>\s*de deux entiers/.test(w.html.replace(/<\/?div>/g, '')), w.html);
    r.verifie('l\'italique aussi', /<i>On simplifie<\/i>/.test(w.html), w.html);
    r.verifie('les listes deviennent des listes',
        /<ul><li>Le numérateur<\/li><li>Le dénominateur<\/li><\/ul>/.test(w.html), w.html);
    r.verifie('le saut de ligne dans un paragraphe est gardé', /toujours\.|<br>/.test(w.html), w.html);
    r.verifie('les accents survivent', /numérateur/.test(w.html) && !/�/.test(w.html), w.html.slice(0, 120));
    r.verifie('un tableau est mis à plat, une ligne par ligne', /2\/4\s*&nbsp;\|&nbsp;\s*1\/2/.test(w.html), w.html);
    r.egal('le titre du document est repris', w.titre, 'Les fractions');

    // --- LIBREOFFICE ---
    const o = await lire('lecon.odt', odt);
    r.verifie('un .odt non compressé est ouvert aussi', !!o && !!o.html, (o && o.html || '').slice(0, 100));
    r.verifie('son titre est un titre', /<h1>Le théorème de Pythagore<\/h1>/.test(o.html), o.html.slice(0, 100));
    r.verifie('le gras d\'un style automatique est retrouvé', /<b>rectangle<\/b>/.test(o.html), o.html);
    r.verifie('l\'italique aussi', /<i>toujours<\/i>/.test(o.html), o.html);
    r.verifie('une liste numérotée reste numérotée',
        /<ol><li>L'hypoténuse<\/li><li>Les côtés de l'angle droit<\/li><\/ol>/.test(o.html), o.html);

    // --- TEXTE BRUT ET MARKDOWN ---
    const t = await lire('seance.md', Buffer.from(TEXTE, 'utf8'));
    r.verifie('« # » fait un titre', /<h1>Séance du jour<\/h1>/.test(t.html), t.html.slice(0, 80));
    r.verifie('« ## » un sous-titre', /<h2>Pour aller plus loin<\/h2>/.test(t.html), t.html);
    r.verifie('« ** » du gras', /<b>fractions<\/b>/.test(t.html), t.html);
    r.verifie('« - » une liste à puces', /<ul><li>lire une fraction<\/li>/.test(t.html), t.html);
    r.verifie('« 1. » une liste numérotée', /<ol><li>simplifier<\/li><li>comparer<\/li><\/ol>/.test(t.html), t.html);

    const latin = await lire('vieux.txt', Buffer.from('Le nœud est résolu', 'latin1'));
    r.verifie('un texte enregistré sous Windows reste lisible',
        !/�/.test(latin.html) && /résolu/.test(latin.html), latin.html);

    // --- CE QUI ARRIVE SUR LE TABLEAU ---
    const pose = await page.evaluate(async ({ octets }) => {
        texts.length = 0;
        panX = 0; panY = 0; zoom = 1;
        await importerDocument(new File([new Uint8Array(octets)], 'cours.docx'));
        return texts.map(t => ({ x: t.x, y: t.y, colWidth: t.colWidth, taille: t.content.length,
                                 police: t.fontFamily, align: t.align }));
    }, { octets: Array.from(docx) });
    r.verifie('le document arrive sur le tableau', pose.length >= 1, JSON.stringify(pose));
    r.verifie('en blocs à largeur de colonne, pas en ligne infinie',
        pose.every(p => p.colWidth === 900), JSON.stringify(pose));
    r.verifie('posés à droite de la barre d\'outils, pas dessous',
        pose[0].x >= 200 && pose[0].x < 400 && pose[0].y < 300, JSON.stringify(pose[0]));
    r.verifie('les blocs ne se superposent pas',
        pose.length < 2 || pose[1].x >= pose[0].x + 900, JSON.stringify(pose));

    const selection = await page.evaluate(() => selectedItems.map(s => s.type));
    r.verifie('le texte importé est sélectionné, prêt à être déplacé',
        selection.length > 0 && selection.every(t => t === 'text'), JSON.stringify(selection));

    // Un long document se coupe en plusieurs blocs, aux titres
    const longDoc = await page.evaluate(() => {
        const blocs = [];
        for (let i = 0; i < 4; i++) {
            blocs.push({ type: 'h1', html: 'Partie ' + i });
            for (let j = 0; j < 6; j++) blocs.push({ type: 'p', html: 'Un paragraphe de cours.' });
        }
        return decouperDocument(blocs).length;
    });
    r.verifie('un cours à quatre parties fait quatre blocs', longDoc === 4, `${longDoc} blocs`);

    // --- COLLER DEPUIS WORD OU LIBREOFFICE, SUR LE TABLEAU ---
    const colle = await page.evaluate(() => {
        texts.length = 0;
        panX = 0; panY = 0; zoom = 1;
        mouseLogicalPos = { x: 500, y: 300 };
        const dt = new DataTransfer();
        dt.setData('text/html', '<p style="font-weight:bold">Le théorème</p><p>Dans un triangle <span style="font-style:italic">rectangle</span>.</p>');
        dt.setData('text/plain', 'Le théorème\nDans un triangle rectangle.');
        window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
        const t = texts[0];
        return t ? { contenu: t.content, x: t.x, y: t.y, selection: selectedItems.length } : null;
    });
    r.verifie('un Ctrl+V sur le tableau pose un bloc de texte', !!colle, JSON.stringify(colle));
    r.verifie('le gras de LibreOffice est conservé', !!colle && /<b>Le théorème<\/b>/.test(colle.contenu), colle && colle.contenu);
    r.verifie('l\'italique aussi', !!colle && /<i>rectangle<\/i>/.test(colle.contenu), colle && colle.contenu);
    r.verifie('le bloc arrive sous le curseur', !!colle && colle.x === 500 && colle.y === 300, JSON.stringify(colle));
    r.verifie('et il est sélectionné, prêt à être déplacé', !!colle && colle.selection === 1, JSON.stringify(colle));

    const colleBrut = await page.evaluate(() => {
        texts.length = 0;
        const dt = new DataTransfer();
        dt.setData('text/plain', 'Première ligne\nDeuxième ligne');
        window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
        return texts[0] ? texts[0].content : null;
    });
    r.verifie('du texte brut donne aussi un bloc, ligne par ligne',
        /<div>Première ligne<\/div><div>Deuxième ligne<\/div>/.test(colleBrut || ''), colleBrut);

    // Word, Pages et LibreOffice envoient leur feuille de style avec le texte
    const styleColle = await page.evaluate(() => {
        texts.length = 0;
        const dt = new DataTransfer();
        dt.setData('text/html', `<meta charset="utf-8"><style>p.p1 {margin: 0.0px; font: 13.0px 'Helvetica Neue'}</style>`
            + `<p class="p1">Le cours du jour</p><p class="p1">Deuxième ligne</p>`);
        dt.setData('text/plain', 'Le cours du jour\nDeuxième ligne');
        window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
        return texts[0] ? texts[0].content : '';
    });
    r.verifie('la feuille de style de Word n\'arrive pas sur le tableau',
        !/margin|font:|Helvetica|p\.p1/.test(styleColle), styleColle.slice(0, 140));
    r.verifie('mais le texte, oui', /Le cours du jour/.test(styleColle) && /Deuxième ligne/.test(styleColle), styleColle.slice(0, 140));

    // Ctrl+Maj+V : rien que le texte
    const sansMiseEnForme = await page.evaluate(() => {
        texts.length = 0;
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'V', ctrlKey: true, shiftKey: true, bubbles: true }));
        const dt = new DataTransfer();
        dt.setData('text/html', '<h1>Un titre</h1><p>Avec du <b>gras</b></p>');
        dt.setData('text/plain', 'Un titre\nAvec du gras');
        window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
        return texts[0] ? texts[0].content : '';
    });
    r.verifie('Ctrl+Maj+V ne colle que le texte',
        !/<h1>|<b>/.test(sansMiseEnForme) && /Un titre/.test(sansMiseEnForme), sansMiseEnForme);

    // Dans un bloc en cours de saisie : pas de style, et rien en surbrillance
    const dansLaSaisie = await page.evaluate(() => {
        texts.length = 0;
        panX = 0; panY = 0; zoom = 1;
        setMode('text');
        const zone = document.getElementById('wysiwyg-text');
        zone.style.display = 'block';
        zone.innerHTML = '';
        zone.focus();
        const dt = new DataTransfer();
        dt.setData('text/html', `<style>p.p1 {font: 13px 'Helvetica'}</style><p class="p1">Bonjour la classe</p>`);
        dt.setData('text/plain', 'Bonjour la classe');
        zone.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
        const sel = window.getSelection();
        const res = { html: zone.innerHTML, surbrillance: sel ? String(sel).length : 0 };
        zone.style.display = 'none'; zone.innerHTML = '';
        setMode('pointer');
        return res;
    });
    r.verifie('dans un bloc, la feuille de style est jetée aussi',
        !/font:|Helvetica|p\.p1/.test(dansLaSaisie.html), dansLaSaisie.html.slice(0, 140));
    r.egal('et rien ne reste en surbrillance après le collage', dansLaSaisie.surbrillance, 0);

    const rien = await page.evaluate(() => {
        texts.length = 0;
        const dt = new DataTransfer();
        dt.setData('text/plain', '   ');
        window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
        return texts.length;
    });
    r.egal('un presse-papier vide ne pose rien', rien, 0);

    // --- LES ENTRÉES DE L'APPLICATION ---
    const entrees = await page.evaluate(() => ({
        bouton: !!document.getElementById('btn-import-doc'),
        champ: (document.getElementById('doc-loader') || {}).accept,
        media: (document.getElementById('pdf-loader') || {}).accept,
        reconnait: ['a.docx', 'b.odt', 'c.txt', 'd.md'].every(n => LecteurDocuments.estUnDocument({ name: n })),
        ignore: ['a.pdf', 'b.png', 'c.mp3'].every(n => !LecteurDocuments.estUnDocument({ name: n }))
    }));
    r.verifie('le menu Importer propose les documents', entrees.bouton);
    r.verifie('le sélecteur ne montre que les documents lisibles',
        /docx/.test(entrees.champ || '') && /odt/.test(entrees.champ || ''), entrees.champ);
    r.verifie('l\'entrée média les accepte aussi (glisser-déposer, Drive)',
        /docx/.test(entrees.media || ''), entrees.media);
    r.verifie('les extensions attendues sont reconnues', entrees.reconnait);
    r.verifie('les autres fichiers ne sont pas détournés', entrees.ignore);

    // Un fichier illisible ne doit pas casser le tableau
    const casse = await page.evaluate(async () => {
        const avant = texts.length;
        await importerDocument(new File([new Uint8Array([1, 2, 3, 4, 5])], 'faux.docx'));
        return { avant, apres: texts.length };
    });
    r.egal('un document illisible ne pose rien et ne casse rien', casse.apres, casse.avant);

    // --- UN PDF POSÉ SUR LE TABLEAU, QU'ON FEUILLETTE ---
    const pdf = Array.from(petitPdf());
    const posePdf = await page.evaluate(async ({ octets }) => {
        panX = 0; panY = 0; zoom = 1; images.length = 0;
        await poserPdfFeuilletable(new File([new Uint8Array(octets)], 'cours.pdf', { type: 'application/pdf' }));
        await new Promise(r => setTimeout(r, 800));
        const i = images[0];
        return i ? {
            images: images.length, pages: pages.length,
            page: i.pluginData.page, total: i.pluginData.pages, nom: i.pluginData.nom,
            large: i.w > 200, proportion: Math.abs(i.w / i.h - 400 / 300) < 0.05,
            src: (i.src || '').slice(0, 20)
        } : null;
    }, { octets: pdf });
    r.verifie('le PDF est posé en un seul objet', !!posePdf && posePdf.images === 1, JSON.stringify(posePdf));
    r.verifie('il ne crée pas de pages de tableau', !!posePdf && posePdf.pages === 1, JSON.stringify(posePdf));
    r.egal('il connaît son nombre de pages', posePdf && posePdf.total, 3);
    r.verifie('la page est posée à une taille lisible et sans déformation',
        !!posePdf && posePdf.large && posePdf.proportion, JSON.stringify(posePdf));

    const feuillete = await page.evaluate(async () => {
        const img = images[0];
        const avant = img.src;
        await feuilleterPdf(img, 1);
        await new Promise(r => setTimeout(r, 500));
        const page2 = { page: img.pluginData.page, change: img.src !== avant };
        await feuilleterPdf(img, 1);
        await new Promise(r => setTimeout(r, 500));
        await feuilleterPdf(img, 1);      // au-delà de la dernière : rien ne bouge
        await new Promise(r => setTimeout(r, 300));
        const fin = img.pluginData.page;
        await feuilleterPdf(img, -1);
        await new Promise(r => setTimeout(r, 500));
        return { page2, fin, retour: img.pluginData.page, taille: { w: Math.round(img.w), h: Math.round(img.h) } };
    });
    r.verifie('▶ tourne la page et redessine', feuillete.page2.page === 2 && feuillete.page2.change, JSON.stringify(feuillete));
    r.egal('on ne dépasse pas la dernière page', feuillete.fin, 3);
    r.egal('◀ revient en arrière', feuillete.retour, 2);

    // --- LA BARRE DU DOCUMENT ---
    const barre = await page.evaluate(() => {
        selectedItems = [{ type: 'image', id: images[0].id }];
        updateQuickMenu();
        const b = document.getElementById('bar-document');
        return {
            visible: b.classList.contains('visible'),
            info: document.getElementById('doc-page-num').value + '/' + images[0].pluginData.pages,
            menuRange: document.getElementById('quick-edit-menu').classList.contains('visible'),
            // Fixe, EN HAUT : le bas est la zone où l'on écrit, et une barre
            // posée là recevait les traits à la place du tableau.
            enHaut: b.getBoundingClientRect().top < window.innerHeight / 3
        };
    });
    r.verifie('la barre montre le document, à sa place fixe en haut',
        barre.visible && barre.enHaut, JSON.stringify(barre));
    // DEUX BARRES, DEUX MÉTIERS : celle-ci porte les propriétés, le menu
    // flottant porte les actions. Ils paraissent donc ENSEMBLE.
    r.verifie('et le menu flottant des actions l\'accompagne',
        barre.menuRange, JSON.stringify(barre));

    // DEUX BARRES, DEUX MÉTIERS, ET AUCUN RÉGLAGE EN DOUBLE. La barre fixe
    // porte les PROPRIÉTÉS, le menu flottant les ACTIONS ; rien ne doit se
    // retrouver dans les deux — c'est ce qui rendait la première fusion
    // illisible, avec deux cadenas côte à côte.
    const partage = await page.evaluate(() => {
        const barreFixe = document.getElementById('bar-document');
        const flottant = document.getElementById('quick-edit-menu');
        const dedans = (el) => Array.from(el.querySelectorAll('button, input[type=range]'))
            .map(b2 => b2.id).filter(Boolean);
        const propriete = (id) => /doc-(prec|suiv|page-num|volet|mode|grille|proportions|rogner|entiere|outil)|line-width|stamp-opacity|font-size|btn-color/.test(id);
        const action = (id) => /quick-(lock|duplicate|rotate|flip-h|flip-v|devant|derriere|delete)/.test(id);
        const fixe = dedans(barreFixe), flot = dedans(flottant);
        const r = flottant.getBoundingClientRect();
        return {
            enDouble: fixe.filter(id => flot.includes(id)),
            actionsDansLaFixe: fixe.filter(action),
            proprietesDansLeFlottant: flot.filter(propriete),
            flottant: flot,
            largeur: Math.round(r.width), hauteur: Math.round(r.height),
            ecran: window.innerWidth
        };
    });
    r.verifie('aucun bouton ne vit dans les deux barres',
        partage.enDouble.length === 0, JSON.stringify(partage.enDouble));
    r.verifie('la barre fixe ne porte aucune action',
        partage.actionsDansLaFixe.length === 0, JSON.stringify(partage.actionsDansLaFixe));
    r.verifie('et le menu flottant aucune propriété',
        partage.proprietesDansLeFlottant.length === 0, JSON.stringify(partage.proprietesDansLeFlottant));
    // IL RESTE UNE BARRE, ET NON UN SECOND PANNEAU.
    //
    // Ce contrôle comptait les boutons : sept au plus. J'ai un temps relevé ce
    // plafond à neuf, pour y loger « agrandir » et « rétrécir ». La réponse a
    // été nette : « pour agrandir et diminuer un trait, il faut des poignées,
    // pas des icônes comme il existe déjà, c'est absurde. » Elle était juste,
    // et les deux boutons sont partis — la boîte à poignées de la sélection
    // fait le geste, du même idiome que l'image et le texte. Le plafond est
    // donc revenu à sept, de lui-même : c'est ce qui arrive quand on range un
    // geste là où il doit être au lieu de l'ajouter là où il y a de la place.
    //
    // Le contrôle mesure désormais ce que le compte voulait dire — une rangée,
    // et une largeur de barre — en plus du compte lui-même. Mesuré : 271 px de
    // large sur 40 px de haut.
    r.verifie('le menu flottant tient sur UNE rangée',
        partage.hauteur <= 52, JSON.stringify(partage));
    r.verifie('et il reste large comme une barre, pas comme un panneau',
        partage.largeur <= 380 && partage.largeur <= partage.ecran / 3,
        JSON.stringify(partage));
    // NEUF, ET PAS UN DE PLUS. « J'ai l'impression qu'il n'y a plus les
    // boutons d'avant et arrière-plan. » Tenir un document efface la barre de
    // style, et avec elle la pile : on empilait quatre captures sans pouvoir
    // dire laquelle passe devant. « Premier plan » et « arrière-plan » sont
    // des GESTES — ils changent la place de l'objet, pas son apparence —,
    // ils ont donc leur place ici, et seulement quand la barre de style ne
    // les montre pas. Le plafond passe de sept à neuf pour eux deux, et pour
    // rien d'autre : la rangée et la largeur, contrôlées juste au-dessus,
    // restent ce qui fait de ce menu une barre et non un panneau.
    r.verifie('le menu flottant reste court : rien que des gestes, une poignée',
        partage.flottant.length <= 9, JSON.stringify(partage.flottant));

    // ELLE NE CHANGE PAS DE BORD EN PLEIN ÉCRAN. « Pourquoi la barre du PDF va
    // une fois en haut, une fois en bas, selon qu'on mette les toolbars ou
    // non ? » Elle descendait au bord bas dès que le mode Focus rangeait les
    // barres — six cents pixels de saut, pour épargner un centimètre et demi
    // de marge blanche en haut de la page projetée.
    const enBasEnFocus = await page.evaluate(() => {
        const b2 = document.getElementById('bar-document');
        const tiroir = document.getElementById('bottom-drawer');
        // Le tiroir du HAUT occupe la place de la barre quand il est ouvert :
        // on le ferme, sinon on mesurerait ce décalage-là et non le bord.
        const haut = document.getElementById('bar-plugins');
        if (!haut.classList.contains('closed')) togglePluginDrawer();
        selectedItems = [{ type: 'image', id: images[0].id }];
        updateStyleBarContext();
        const normal = Math.round(b2.getBoundingClientRect().top);
        toggleFocusMode();
        selectedItems = [{ type: 'image', id: images[0].id }];
        updateStyleBarContext();
        const focus = Math.round(b2.getBoundingClientRect().top);
        toggleFocusMode();
        return { normal, focus, tiroirHaut: Math.round(tiroir.offsetHeight) };
    });
    r.verifie('hors plein écran, elle est en haut', enBasEnFocus.normal < 200,
        JSON.stringify(enBasEnFocus));
    r.egal('et en plein écran elle y reste, au pixel près',
        enBasEnFocus.focus, enBasEnFocus.normal);

    // ELLE SE DÉPLACE ET S'EN SOUVIENT. Fixe ne veut pas dire clouée : sur un
    // document en plein écran elle peut tomber en travers de ce qu'on montre.
    //
    // ON FAIT LE GESTE, ON NE LE SIMULE PLUS. Ce contrôle envoyait des
    // « MouseEvent » fabriqués à la poignée, et il passait pendant que la
    // barre, au vrai pointeur, NE BOUGEAIT PAS D'UN PIXEL — « draw » la
    // remettait à sa place automatique à chaque image, et une image passe à
    // chaque mouvement sur le tableau. Un geste simulé ne redessine rien : il
    // ne pouvait pas voir le défaut. On tire donc la barre pour de bon.
    const place = await page.evaluate(() => {
        const barre = document.getElementById('bar-document');
        const poignee = barre.querySelector('.cbar-head') || barre.querySelector('.drag-handle');
        barreStylePosee = null;
        selectedItems = [{ type: 'image', id: images[0].id }];
        updateStyleBarContext();
        if (typeof majBarreDocument === 'function') majBarreDocument();
        const r0 = barre.getBoundingClientRect();
        const rp = poignee ? poignee.getBoundingClientRect() : null;
        return {
            aUnePoignee: !!poignee, aUnRepli: !!barre.querySelector('.btn-minimize'),
            barre: { x: Math.round(r0.left), y: Math.round(r0.top) },
            prise: rp ? { x: Math.round(rp.x + rp.width / 2), y: Math.round(rp.y + rp.height / 2) } : null
        };
    });
    r.verifie('la barre a de nouveau une poignée et un repli',
        place.aUnePoignee && place.aUnRepli, JSON.stringify(place));

    const suivi = [];
    if (place.prise) {
        await page.mouse.move(place.prise.x, place.prise.y);
        await page.mouse.down();
        for (let i = 1; i <= 4; i++) {
            await page.mouse.move(place.prise.x + 30 * i, place.prise.y + 55 * i);
            // UNE IMAGE REDESSINÉE EN PLEIN GESTE : c'est tout le défaut.
            suivi.push(await page.evaluate(([px, py]) => {
                if (typeof draw === 'function') draw();
                const p = document.querySelector('#bar-document .cbar-head').getBoundingClientRect();
                return { dx: Math.round(p.x + p.width / 2 - px), dy: Math.round(p.y + p.height / 2 - py) };
            }, [place.prise.x + 30 * i, place.prise.y + 55 * i]));
        }
        await page.mouse.up();
    }
    r.verifie('LA POIGNÉE RESTE SOUS LE POINTEUR, MÊME QUAND LE TABLEAU SE REDESSINE',
        suivi.length === 4 && suivi.every(d => Math.abs(d.dx) <= 2 && Math.abs(d.dy) <= 2),
        JSON.stringify(suivi));

    const deplacee = await page.evaluate(([x0, y0]) => {
        const barre = document.getElementById('bar-document');
        const poignee = barre.querySelector('.cbar-head') || barre.querySelector('.drag-handle');
        const pose = barreStylePosee && { x: Math.round(barreStylePosee.x), y: Math.round(barreStylePosee.y) };
        // Un changement de sélection ne doit pas la ramener à sa place auto
        selectedItems = []; updateStyleBarContext();
        selectedItems = [{ type: 'image', id: images[0].id }]; updateStyleBarContext();
        const apres = barre.getBoundingClientRect();
        const memoire = JSON.parse(localStorage.getItem('auTableau_barre_document') || 'null');
        // et le double-clic sur la poignée défait tout
        poignee.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
        const remise = { pose: barreStylePosee, memoire: localStorage.getItem('auTableau_barre_document') };
        return { pose, memoire,
                 bougeX: Math.round(apres.left - x0), bougeY: Math.round(apres.top - y0),
                 dansEcran: apres.left >= 0 && apres.top >= 0
                     && apres.right <= window.innerWidth + 1 && apres.bottom <= window.innerHeight + 1,
                 remise };
    }, [place.barre.x, place.barre.y]);
    r.verifie('on la déplace d\'autant qu\'on a tiré',
        Math.abs(deplacee.bougeX - 120) <= 6 && Math.abs(deplacee.bougeY - 220) <= 6,
        JSON.stringify(deplacee));
    r.verifie('et un changement de sélection ne la ramène pas en place',
        !!deplacee.memoire && deplacee.dansEcran, JSON.stringify(deplacee));
    r.egal('le double-clic sur la poignée défait le déplacement', deplacee.remise.pose, null);
    r.egal('et l\'oubli est retenu', deplacee.remise.memoire, null);

    // AU DOIGT AUSSI. Un tableau interactif se touche : la barre ne se
    // déplaçait d'aucun pixel au doigt, puisque le doigt n'émet pas de
    // « mousemove ». On envoie ici de vrais événements de pointeur tactile aux
    // mêmes gestionnaires que ceux du navigateur, en redessinant en route.
    const auDoigt = await page.evaluate(() => {
        const barre = document.getElementById('bar-document');
        const p = barre.querySelector('.cbar-head') || barre.querySelector('.drag-handle');
        barreStylePosee = null;
        selectedItems = [{ type: 'image', id: images[0].id }];
        updateStyleBarContext();
        if (typeof majBarreDocument === 'function') majBarreDocument();
        const r0 = barre.getBoundingClientRect();
        const rp = p.getBoundingClientRect();
        const x0 = rp.x + rp.width / 2, y0 = rp.y + rp.height / 2;
        const doigt = (t, x, y) => p.dispatchEvent(new PointerEvent(t, {
            pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true,
            cancelable: true, clientX: x, clientY: y, buttons: t === 'pointerup' ? 0 : 1
        }));
        doigt('pointerdown', x0, y0);
        for (let i = 1; i <= 5; i++) { doigt('pointermove', x0 + 28 * i, y0 + 24 * i); draw(); }
        doigt('pointerup', x0 + 140, y0 + 120);
        const r1 = barre.getBoundingClientRect();
        return { dx: Math.round(r1.left - r0.left), dy: Math.round(r1.top - r0.top),
                 retenue: !!barreStylePosee };
    });
    r.egal('ON LA DÉPLACE AUSSI AU DOIGT', [auDoigt.dx, auDoigt.dy], [140, 120], JSON.stringify(auDoigt));
    r.verifie('et la place se retient sans qu\'il y ait eu de souris', auDoigt.retenue,
        JSON.stringify(auDoigt));

    // ELLE NE SORT PAS DE L'ÉCRAN. Rien ne la bornait : tirée un peu loin,
    // elle partait se poser hors de la fenêtre, d'où rien ne la ramenait.
    const bornee = await page.evaluate(() => {
        const barre = document.getElementById('bar-document');
        const p = barre.querySelector('.cbar-head') || barre.querySelector('.drag-handle');
        const rp = p.getBoundingClientRect();
        const x0 = rp.x + rp.width / 2, y0 = rp.y + rp.height / 2;
        const doigt = (t, x, y) => p.dispatchEvent(new PointerEvent(t, {
            pointerId: 8, pointerType: 'touch', isPrimary: true, bubbles: true,
            cancelable: true, clientX: x, clientY: y, buttons: t === 'pointerup' ? 0 : 1
        }));
        doigt('pointerdown', x0, y0);
        doigt('pointermove', -600, -400);
        doigt('pointermove', -900, -700);
        const hautGauche = barre.getBoundingClientRect();
        doigt('pointermove', window.innerWidth + 900, window.innerHeight + 700);
        const basDroite = barre.getBoundingClientRect();
        doigt('pointerup', window.innerWidth + 900, window.innerHeight + 700);
        const dedans = (q) => q.left >= 0 && q.top >= 0
            && q.right <= window.innerWidth + 1 && q.bottom <= window.innerHeight + 1;
        return { hautGauche: dedans(hautGauche), basDroite: dedans(basDroite),
                 g: [Math.round(hautGauche.left), Math.round(hautGauche.top)],
                 d: [Math.round(basDroite.left), Math.round(basDroite.top)] };
    });
    r.verifie('TIRÉE TRÈS LOIN, ELLE RESTE DANS L\'ÉCRAN — des deux côtés',
        bornee.hautGauche && bornee.basDroite, JSON.stringify(bornee));

    // Un clic qui a tremblé n'est pas un déplacement : c'est ce qui laisse
    // vivre le double-clic de la poignée, qui est fait de deux clics.
    const tremble = await page.evaluate(() => {
        const barre = document.getElementById('bar-document');
        const p = barre.querySelector('.cbar-head') || barre.querySelector('.drag-handle');
        // AU MILIEU DE L'ÉCRAN, et non dans un coin : le contrôle précédent
        // l'a laissée contre le bord, où la borne absorberait les deux pixels
        // qu'on veut justement voir ne pas bouger.
        barre.style.transform = 'none'; barre.style.right = 'auto'; barre.style.bottom = 'auto';
        barre.style.left = '300px'; barre.style.top = '300px';
        const r0 = barre.getBoundingClientRect();
        const rp = p.getBoundingClientRect();
        const x0 = rp.x + rp.width / 2, y0 = rp.y + rp.height / 2;
        const doigt = (t, x, y) => p.dispatchEvent(new PointerEvent(t, {
            pointerId: 9, pointerType: 'mouse', isPrimary: true, bubbles: true,
            cancelable: true, clientX: x, clientY: y, buttons: t === 'pointerup' ? 0 : 1
        }));
        doigt('pointerdown', x0, y0);
        doigt('pointermove', x0 + 2, y0 + 1);
        doigt('pointerup', x0 + 2, y0 + 1);
        const r1 = barre.getBoundingClientRect();
        return { bouge: Math.round(Math.abs(r1.left - r0.left) + Math.abs(r1.top - r0.top)) };
    });
    r.egal('deux pixels de tremblement ne déplacent rien', tremble.bouge, 0, JSON.stringify(tremble));

    // ON REMET LA BARRE D'APLOMB avant la suite : les contrôles qui viennent
    // mesurent sa place AUTOMATIQUE, et on vient justement de la déplacer.
    await page.evaluate(() => {
        const barre = document.getElementById('bar-document');
        const p = barre.querySelector('.cbar-head') || barre.querySelector('.drag-handle');
        p.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
        if (typeof majBarreDocument === 'function') majBarreDocument();
    });
    const remiseAPlat = await page.evaluate(() => ({
        pose: barreStylePosee, memoire: localStorage.getItem('auTableau_barre_document')
    }));
    r.egal('et tout est remis d\'aplomb pour la suite', [remiseAPlat.pose, remiseAPlat.memoire], [null, null]);
    r.egal('elle affiche la page courante sur le total', barre.info, '2/3');

    const fleches = await page.evaluate(async () => {
        document.getElementById('doc-suiv').click();
        await new Promise(r => setTimeout(r, 500));
        const apres = document.getElementById('doc-page-num').value;
        document.getElementById('doc-prec').click();
        await new Promise(r => setTimeout(r, 500));
        return { apres, retour: document.getElementById('doc-page-num').value };
    });
    r.egal('▶ de la barre tourne la page', fleches.apres, '3');
    r.egal('◀ de la barre revient', fleches.retour, '2');

    // UN SEUL BOUTON, QUI CYCLE. Ils étaient deux, et ils disparaissaient dès
    // qu'on prenait un crayon : la barre se réorganisait sous les doigts.
    // Celui-ci reste en place, et son icône dit ce qu'un glissement va faire.
    const modes = await page.evaluate(() => {
        const bouton = document.getElementById('doc-mode-bascule');
        const icone = () => document.getElementById('icone-mode-doc').innerHTML;
        const depart = { mode: modeDocument, allume: bouton.classList.contains('actif'), dessin: icone() };
        bouton.click();
        const apres = { mode: modeDocument, allume: bouton.classList.contains('actif'), dessin: icone() };
        bouton.click();
        const retour = { mode: modeDocument, dessin: icone() };
        return { depart, apres, retour,
                 seul: !document.getElementById('doc-mode-cadre') && !document.getElementById('doc-mode-page') };
    });
    r.egal('un seul bouton pour le mode, et « Cadre » au départ',
        { seul: modes.seul, mode: modes.depart.mode, allume: modes.depart.allume },
        { seul: true, mode: 'cadre', allume: false });
    r.egal('un clic passe à « Page », et cela se voit', 
        { mode: modes.apres.mode, allume: modes.apres.allume }, { mode: 'page', allume: true });
    r.verifie('l\'icône change avec le mode',
        modes.depart.dessin !== modes.apres.dessin && modes.depart.dessin.length > 10,
        JSON.stringify({ cadre: modes.depart.dessin.slice(0, 40), page: modes.apres.dessin.slice(0, 40) }));
    r.egal('un second clic revient au cadre', modes.retour.mode, 'cadre');
    r.egal('et l\'icône revient avec lui', modes.retour.dessin, modes.depart.dessin);

    // En mode Page, le glissement déplace la découpe, pas l'objet
    const coulisse = await page.evaluate(() => {
        const o = images[0];
        o.cw = o.cw / 2; o.ch = o.ch / 2;          // page zoomée : il y a de la marge
        o.cx = 60; o.cy = 60;
        const x0 = o.x, cx0 = o.cx;
        demarrerGlissePage(o, { x: 0, y: 0 });
        poursuivreGlissePage({ x: -30, y: 0 });
        const r = { objetFixe: o.x === x0, decoupeBouge: o.cx > cx0 };
        glissePage = null;
        return r;
    });
    r.verifie('faire coulisser la page ne déplace pas le cadre', coulisse.objetFixe, JSON.stringify(coulisse));
    r.verifie('mais bien la fenêtre de découpe', coulisse.decoupeBouge, JSON.stringify(coulisse));

    const molette = await page.evaluate(() => {
        const o = images[0];
        const avant = o.cw;
        zoomerPage(o, { x: o.x + o.w / 2, y: o.y + o.h / 2 }, 1.5);
        return { avant, apres: o.cw, dansLimage: o.cx >= 0 && o.cx + o.cw <= imageCache[o.src].naturalWidth + 0.5 };
    });
    r.verifie('la molette agrandit la page dans son cadre', molette.apres < molette.avant, JSON.stringify(molette));
    r.verifie('sans jamais sortir de l\'image', molette.dansLimage, JSON.stringify(molette));

    const reglages = await page.evaluate(() => {
        // Le menu flottant se garnit à la volée : sans cet appel, ses boutons
        // existent mais n'ont pas encore d'écouteur.
        updateQuickMenu();
        // Le menu flottant répond au POINTEUR et non au clic : il doit agir dès
        // qu'on pose le doigt, sans attendre qu'on le relève.
        const toucher = (id) => document.getElementById(id).dispatchEvent(
            new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1 }));
        const opa = document.getElementById('stamp-opacity');
        opa.value = '0.4';
        opa.dispatchEvent(new Event('input', { bubbles: true }));
        const apresOpacite = images[0].opacity;

        document.getElementById('doc-grille').click();
        const sous = { actif: images[0].sousLaGrille, allume: document.getElementById('doc-grille').classList.contains('actif') };
        document.getElementById('doc-grille').click();

        toucher('btn-quick-lock');
        const verrou = { actif: images[0].locked, allume: document.getElementById('btn-quick-lock').classList.contains('active') };
        toucher('btn-quick-lock');
        return { apresOpacite, sous, verrou, remisAPlat: !images[0].locked };
    });
    r.egal('le curseur règle l\'opacité du document', reglages.apresOpacite, 0.4);
    r.verifie('le passage sous le quadrillage se pose et se voit',
        reglages.sous.actif === true && reglages.sous.allume, JSON.stringify(reglages.sous));
    r.verifie('le verrou se pose et se voit',
        reglages.verrou.actif === true && reglages.verrou.allume, JSON.stringify(reglages.verrou));
    r.verifie('et chaque bouton se relâche', reglages.remisAPlat);

    // Le document passé sous la grille est dessiné avant le quadrillage
    const dessous = await page.evaluate(() => {
        images[0].sousLaGrille = true;
        const ordre = [];
        const vraiDessin = ctx.drawImage.bind(ctx);
        const vraiRemplir = ctx.fillRect.bind(ctx);
        ctx.drawImage = function (...a) { ordre.push('image'); return vraiDessin(...a); };
        ctx.fillRect = function (...a) { ordre.push('fond'); return vraiRemplir(...a); };
        currentPaper = 'carreau';
        draw();
        ctx.drawImage = vraiDessin; ctx.fillRect = vraiRemplir;
        images[0].sousLaGrille = false;
        currentPaper = 'blanc';
        return { premier: ordre[0], uneSeuleFois: ordre.filter(o => o === 'image').length };
    });
    r.egal('le fond reste peint en premier', dessous.premier, 'fond');
    r.egal('et le document sous la grille n\'est dessiné qu\'une fois', dessous.uneSeuleFois, 1);

    const ferme = await page.evaluate(() => {
        selectedItems = [{ type: 'image', id: images[0].id }];
        updateQuickMenu();
        const cle = images[0].pluginData.cle;
        document.getElementById('btn-quick-delete').dispatchEvent(
            new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1 }));
        return {
            images: images.length,
            oublie: !documentsPdf.has(cle),
            barre: document.getElementById('bar-document').classList.contains('ctx-document')
        };
    });
    r.egal('✕ retire le document du tableau', ferme.images, 0);
    r.verifie('et oublie le PDF gardé en mémoire', ferme.oublie, JSON.stringify(ferme));
    r.verifie('la barre disparaît avec lui', !ferme.barre, JSON.stringify(ferme));

    // Une image ordinaire se règle avec la même barre, sans les flèches
    const surImageOrdinaire = await page.evaluate(() => {
        images.push({ id: nextId++, x: 0, y: 0, w: 10, h: 10, cx: 0, cy: 0, cw: 10, ch: 10, src: '', z: globalZ++ });
        selectedItems = [{ type: 'image', id: images[images.length - 1].id }];
        updateQuickMenu();
        return {
            barre: document.getElementById('bar-document').classList.contains('ctx-document'),
            fleches: document.getElementById('doc-pages').style.display,
            proportions: !!document.getElementById('doc-proportions'),
            rogner: !!document.getElementById('doc-rogner'),
            dupliquer: !!document.getElementById('btn-quick-duplicate'),
            fermer: !!document.getElementById('btn-quick-delete')
        };
    });
    r.verifie('une image ordinaire se règle avec la même barre', surImageOrdinaire.barre, JSON.stringify(surImageOrdinaire));
    r.egal('mais sans les flèches de page', surImageOrdinaire.fleches, 'none');
    r.verifie('proportions, rognage et duplication y sont repris du menu rapide',
        surImageOrdinaire.proportions && surImageOrdinaire.rogner && surImageOrdinaire.dupliquer,
        JSON.stringify(surImageOrdinaire));
    r.verifie('et la suppression est offerte par le menu flottant', surImageOrdinaire.fermer,
        JSON.stringify(surImageOrdinaire));

    const repris = await page.evaluate(() => {
        const o = images[images.length - 1];
        document.getElementById('doc-proportions').click();
        const sansRatio = o.ratioLocked === false && !document.getElementById('doc-proportions').classList.contains('actif');
        document.getElementById('doc-proportions').click();
        document.getElementById('doc-rogner').click();
        const rogne = { actif: !!o.isCropping, libre: o.ratioLocked === false };
        document.getElementById('doc-rogner').click();
        const avant = images.length;
        updateQuickMenu();
        document.getElementById('btn-quick-duplicate').dispatchEvent(
            new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1 }));
        return { sansRatio, rogne, copie: images.length - avant };
    });
    r.verifie('la chaîne des proportions se décroche et se voit', repris.sansRatio, JSON.stringify(repris));
    r.verifie('le rognage libère les proportions', repris.rogne.actif && repris.rogne.libre, JSON.stringify(repris));
    r.egal('la duplication pose une copie', repris.copie, 1);

    const reglage = await page.evaluate(() => {
        const depart = importPdfFeuilletable;
        reglerImportPdf(false);
        const eteint = { actif: importPdfFeuilletable, memoire: localStorage.getItem('board_pdf_feuilletable') };
        reglerImportPdf(true);
        const rallume = { actif: importPdfFeuilletable, memoire: localStorage.getItem('board_pdf_feuilletable') };
        return { depart, eteint, rallume };
    });
    r.verifie('le document feuilletable est le mode par défaut', reglage.depart === true, JSON.stringify(reglage));
    r.verifie('le mode d\'import du PDF se règle et se retient',
        reglage.eteint.actif === false && reglage.eteint.memoire === '0'
        && reglage.rallume.actif === true && reglage.rallume.memoire === '1', JSON.stringify(reglage));

    // Un objet chargé d'un élément du document faisait échouer TOUTE la sauvegarde
    const sauvegarde = await page.evaluate(async () => {
        images.length = 0;
        images.push({
            id: nextId++, x: 0, y: 0, w: 10, h: 10, cx: 0, cy: 0, cw: 10, ch: 10,
            src: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', img: new Image(), z: globalZ++
        });
        const etat = stateForStorage();
        const range = etat.pages[currentPageIndex].images[0];
        try {
            await new Promise((ok, ko) => {
                const req = indexedDB.open('essai_clone', 1);
                req.onupgradeneeded = () => req.result.createObjectStore('t');
                req.onsuccess = () => {
                    const tx = req.result.transaction('t', 'readwrite');
                    tx.objectStore('t').put(etat, 'x');
                    tx.oncomplete = () => { req.result.close(); ok(); };
                    tx.onerror = () => ko(tx.error);
                };
                req.onerror = () => ko(req.error);
            });
            return { image: 'img' in range, clonable: true };
        } catch (e) {
            return { image: 'img' in range, clonable: false, erreur: String(e).slice(0, 90) };
        }
    });
    r.verifie('aucune image du document ne part à la sauvegarde', !sauvegarde.image, JSON.stringify(sauvegarde));
    r.verifie('et l\'enregistrement passe dans IndexedDB', sauvegarde.clonable, JSON.stringify(sauvegarde));

    // --- UN DOCUMENT POSÉ S'AJUSTE D'ABORD EN OUVRANT SES BORDS ---
    const parDefaut = await page.evaluate(async ({ octets }) => {
        images.length = 0; selectedItems = [];
        await poserPdfFeuilletable(new File([new Uint8Array(octets)], 'cours.pdf', { type: 'application/pdf' }));
        await new Promise(r => setTimeout(r, 900));
        const pdf = images[0];
        // Une image ordinaire passe par la même porte
        const png = 'iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAAJUlEQVR42u3NMQEAAAgDoC252R0eDCRQcndVAQCA/QMAAAAAgAcXvQQBtZPGigAAAABJRU5ErkJggg==';
        const bin = atob(png); const u = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
        const dt = new DataTransfer(); dt.items.add(new File([u], 'photo.png', { type: 'image/png' }));
        const entree = document.getElementById('pdf-loader');
        entree.files = dt.files;
        entree.dispatchEvent(new Event('change', { bubbles: true }));
        await new Promise(r => setTimeout(r, 1200));
        // Selon la porte d'entrée, le nom du fichier n'est pas toujours noté :
        // la nouvelle image est simplement celle qui n'est pas le PDF.
        const image = images.find(i => i !== pdf);
        return {
            pdf: pdf ? { rogne: pdf.isCropping === true, ratio: pdf.ratioLocked } : null,
            image: image ? { rogne: image.isCropping === true, ratio: image.ratioLocked } : null
        };
    }, { octets: pdf });
    r.verifie('un PDF posé se redimensionne, comme tout le reste',
        !!parDefaut.pdf && !parDefaut.pdf.rogne, JSON.stringify(parDefaut));
    r.verifie('une image importée aussi',
        !!parDefaut.image && !parDefaut.image.rogne, JSON.stringify(parDefaut));
    r.verifie('et leurs coins gardent les proportions tant qu\'on ne rogne pas',
        parDefaut.pdf.ratio !== false && parDefaut.image.ratio !== false, JSON.stringify(parDefaut));

    const tamponDeplugin = await page.evaluate(() => {
        // Un tampon fabriqué par un plugin, lui, se redimensionne comme avant
        images.push({ id: nextId++, x: 0, y: 0, w: 100, h: 80, cx: 0, cy: 0, cw: 100, ch: 80,
                      src: '', z: globalZ++, pluginData: { id: 'monPlugin' } });
        const o = images[images.length - 1];
        return { rogne: o.isCropping === true, ratio: o.ratioLocked !== false };
    });
    r.verifie('un tampon de plugin garde le redimensionnement',
        !tamponDeplugin.rogne && tamponDeplugin.ratio, JSON.stringify(tamponDeplugin));

    // Le cadrage posé sur une page vaut pour les suivantes
    const suitLesPages = await page.evaluate(async ({ octets }) => {
        images.length = 0; selectedItems = [];
        await poserPdfFeuilletable(new File([new Uint8Array(octets)], 'cours.pdf', { type: 'application/pdf' }));
        await new Promise(r => setTimeout(r, 900));
        const o = images[0];
        const nat = imageCache[o.src];
        // on coupe le quart haut de la page
        o.cy = nat.naturalHeight * 0.25;
        o.ch = nat.naturalHeight * 0.75;
        const partAvant = o.ch / nat.naturalHeight;
        await feuilleterPdf(o, 1);
        await new Promise(r => setTimeout(r, 600));
        const nat2 = imageCache[o.src];
        return {
            page: o.pluginData.page,
            partAvant,
            partApres: o.ch / nat2.naturalHeight,
            hautApres: o.cy / nat2.naturalHeight
        };
    }, { octets: pdf });
    r.egal('on tourne bien la page', suitLesPages.page, 2);
    r.verifie('et le cadrage posé la suit, au lieu de repartir de zéro',
        Math.abs(suitLesPages.partApres - suitLesPages.partAvant) < 0.01
        && Math.abs(suitLesPages.hautApres - 0.25) < 0.01, JSON.stringify(suitLesPages));

    // Le retour à la page entière : proposé seulement s'il y a de quoi défaire
    const retourEntier = await page.evaluate(async () => {
        const o = images[0];
        selectedItems = [{ type: 'image', id: o.id }];
        updateQuickMenu();
        // Le bouton a rejoint le VOLET du document : la barre ne garde que
        // les pages, l'outil, ce qu'un glissement déplace et les zones. Il y
        // porte son nom en toutes lettres, ce que l'icône seule ne faisait pas.
        if (typeof majReglagesDuVolet === 'function') majReglagesDuVolet();
        const bouton = document.getElementById('dv-entiere');
        const propose = getComputedStyle(bouton).display !== 'none';
        const largeurAvant = o.w;
        bouton.click();
        await new Promise(r => setTimeout(r, 150));
        const nat = imageCache[o.src];
        return {
            propose,
            entier: o.cx === 0 && o.cy === 0 && o.cw === nat.naturalWidth && o.ch === nat.naturalHeight,
            cadreGarde: Math.abs(o.w - largeurAvant) < 0.5,
            proportion: Math.abs(o.w / o.h - nat.naturalWidth / nat.naturalHeight) < 0.02,
            // IL NE S'EFFACE PLUS : c'est lui qui ramène au cadrage. Un
            // bouton qui ne fait qu'aller n'est pas un réglage, c'est une
            // perte — sur un morceau découpé, elle était irréparable.
            retour: (majReglagesDuVolet(), (() => {
                const b = document.getElementById('dv-entiere');
                return { la: getComputedStyle(b).display !== 'none',
                         allume: b.classList.contains('actif'),
                         dit: (b.querySelector('span') || {}).textContent };
            })())
        };
    });
    r.verifie('« page entière » est proposé dans le volet quand le document est rogné',
        retourEntier.propose, JSON.stringify(retourEntier));
    r.verifie('il remet toute la page dans le cadre', retourEntier.entier, JSON.stringify(retourEntier));
    r.verifie('en gardant la place prise sur le tableau', retourEntier.cadreGarde, JSON.stringify(retourEntier));
    r.verifie('et sans déformer la page', retourEntier.proportion, JSON.stringify(retourEntier));
    r.egal('une fois entière, le MÊME bouton propose de revenir au cadrage',
        { la: retourEntier.retour.la, allume: retourEntier.retour.allume,
          dit: retourEntier.retour.dit },
        { la: true, allume: true, dit: 'Revenir au cadrage d\'avant' });

    // Une page d'un autre format ne reprend pas le découpage de la précédente
    const autreFormat = await page.evaluate(async () => {
        const o = images[0];
        const nat = imageCache[o.src];
        o.cy = nat.naturalHeight * 0.3; o.ch = nat.naturalHeight * 0.7;
        o.pluginData.pageRognee = true;
        // Les pages rendues sont gardées : la suivante est déjà prête, et
        // notre faux rendu ne serait jamais appelé. On vide le cache pour
        // que la page à l'italienne soit bien fabriquée ici.
        const dossier = documentsPdf.get(o.pluginData.cle);
        if (dossier.rendus) dossier.rendus.clear();
        // on fait croire à la page suivante qu'elle est à l'italienne
        const vrai = window.dessinerPagePdf;
        window.dessinerPagePdf = async (doc, n) => {
            const r = await vrai(doc, n);
            return { src: r.src, l: r.h, h: r.l };      // format inversé
        };
        await feuilleterPdf(o, 1);
        await new Promise(r => setTimeout(r, 600));
        window.dessinerPagePdf = vrai;
        if (dossier.rendus) dossier.rendus.clear();   // ne pas garder le faux format
        return { hautCoupe: o.cy, partHaute: o.ch, rognee: o.pluginData.pageRognee };
    });
    r.egal('une page d\'un autre format repart du haut', autreFormat.hautCoupe, 0);
    r.verifie('et elle est montrée en entier', autreFormat.rognee === false, JSON.stringify(autreFormat));

    // --- CADRE / PAGE : SEULEMENT POUR CE QUI EST UN DOCUMENT ---
    const modesDoc = await page.evaluate(() => {
        panX = 400; panY = 300; zoom = 1;
        const poser = (extra) => {
            images.length = 0; selectedItems = [];
            images.push(Object.assign({ id: nextId++, x: -150, y: -100, w: 300, h: 200,
                cx: 0, cy: 0, cw: 300, ch: 200, src: '', z: globalZ++ }, extra));
            selectedItems = [{ type: 'image', id: images[0].id }];
            updateQuickMenu();
            return getComputedStyle(document.getElementById('doc-modes')).display;
        };
        const tampon = poser({ pluginData: { id: 'pyramidGeneratorTool' } });
        // un mode « page » resté d'un document précédent ne doit pas coller au tampon
        modeDocument = 'page';
        poser({ pluginData: { id: 'pyramidGeneratorTool' } });
        const modeRamene = modeDocument;
        return {
            tampon,
            modeRamene,
            image: poser({ fileName: 'photo.png' }),
            pdf: poser({ pluginData: { id: 'pdfDoc', cle: 'x', page: 1, pages: 3 } })
        };
    });
    r.egal('un tampon de plugin n\'a pas les modes Cadre / Page', modesDoc.tampon, 'none');
    r.egal('et un mode « Page » resté d\'avant est ramené au cadre', modesDoc.modeRamene, 'cadre');
    r.verifie('une image importée les garde', modesDoc.image !== 'none', modesDoc.image);
    r.verifie('un PDF aussi', modesDoc.pdf !== 'none', modesDoc.pdf);

    // --- UNE SEULE BARRE, TOUJOURS À LA MÊME PLACE ---
    // La barre du document a fusionné avec la barre de style : ses commandes
    // sont devenues un contexte de la barre unique. Le déplacement, le repli en
    // pastille et le bouton « ⋯ » sont partis avec — une barre qui ne bouge pas
    // n'a besoin d'aucun des trois.
    const fusion = await page.evaluate(() => {
        return {
            deuxiemeBarre: !!document.getElementById('barre-document'),
            pastille: !!document.getElementById('doc-pastille'),
            prise: !!document.getElementById('doc-prise'),
            plus: !!document.getElementById('doc-plus'),
            replier: !!document.getElementById('doc-replier'),
            // Les commandes, elles, sont toutes là — dans la barre de style
            dansLaBarre: ['doc-mode-bascule', 'doc-prec', 'doc-suiv']
                .every(id => {
                    const e = document.getElementById(id);
                    return e && e.closest('#bar-document');
                })
        };
    });
    r.verifie('il n\'y a plus de seconde barre',
        !fusion.deuxiemeBarre && !fusion.pastille && !fusion.prise && !fusion.plus && !fusion.replier,
        JSON.stringify(fusion));
    r.verifie('et toutes ses commandes vivent dans la barre de style',
        fusion.dansLaBarre, JSON.stringify(fusion));

    // --- ÉCRIRE ET DESSINER SUR LE DOCUMENT EN PLEIN ÉCRAN ---
    // DE QUOI ÉCRIRE, DÈS QU'ON TIENT UN DOCUMENT. Ces trois outils ne
    // paraissaient qu'en plein écran, au motif qu'ailleurs les vraies barres
    // sont « sous la main ». Mais quand on ouvre un polycopié, c'est la barre
    // du document qu'on regarde : aller chercher le crayon à l'autre bout de
    // l'écran pour revenir écrire sur la page, c'est deux voyages pour un
    // geste.
    const outilsDoc = await page.evaluate(() => {
        if (document.body.classList.contains('focus-mode')) toggleFocusMode();
        setMode('pointer');
        selectedItems = [{ type: 'image', id: images[0].id }];
        majBarreDocument();
        const groupe = document.getElementById('doc-annoter');
        const horsFocus = getComputedStyle(groupe).display;
        toggleFocusMode();
        selectedItems = [{ type: 'image', id: images[0].id }];
        majBarreDocument();
        return {
            horsFocus,
            enFocus: getComputedStyle(groupe).display,
            crayon: !!document.getElementById('doc-outil-crayon'),
            texte: !!document.getElementById('doc-outil-texte'),
            main: !!document.getElementById('doc-outil-main'),
            toucheCrayon: document.getElementById('doc-outil-crayon').getAttribute('data-raccourci'),
            toucheTexte: document.getElementById('doc-outil-texte').getAttribute('data-raccourci'),
            // Des icônes seules : le nom vit dans l'infobulle, pas dans le bouton
            libelles: ['doc-outil-main', 'doc-outil-crayon', 'doc-outil-texte']
                .map(id => document.getElementById(id).textContent.trim()).join(''),
            dessins: ['doc-outil-main', 'doc-outil-crayon', 'doc-outil-texte']
                .filter(id => document.getElementById(id).querySelector('svg')).length
        };
    });
    r.egal('un document tenu offre de quoi écrire, plein écran ou non',
        { horsFocus: outilsDoc.horsFocus, enFocus: outilsDoc.enFocus },
        { horsFocus: 'contents', enFocus: 'contents' });
    r.verifie('le crayon, le texte et le retour à la sélection',
        outilsDoc.crayon && outilsDoc.texte && outilsDoc.main, JSON.stringify(outilsDoc));
    r.egal('et l\'infobulle du crayon porte sa touche', outilsDoc.toucheCrayon, 'C');
    r.egal('celle du texte aussi', outilsDoc.toucheTexte, 'T');
    r.egal('les trois portent un dessin', outilsDoc.dessins, 3);
    r.egal('et rien d\'autre : l\'icône seule, le nom est dans l\'infobulle',
        outilsDoc.libelles, '');

    // Prendre le crayon vide la sélection : la barre doit malgré tout rester,
    // et continuer de parler du document qu'on annote.
    const auCrayon = await page.evaluate(() => {
        document.getElementById('doc-outil-crayon').click();
        const barre = document.getElementById('bar-document');
        return {
            mode,
            selection: selectedItems.length,
            barreVisible: barre.classList.contains('visible'),
            crayonActif: document.getElementById('doc-outil-crayon').classList.contains('actif'),
            cadre: getComputedStyle(document.getElementById('doc-modes')).display,
            // On mesure ce qui se VOIT, pas le display du bouton : c'est son
            // groupe qui se retire, et un enfant de boîte masquée garde son
            // propre « display: flex ».
            dupliquer: document.getElementById('btn-quick-duplicate').offsetParent === null ? 'none' : 'flex',
            rogner: getComputedStyle(document.getElementById('doc-rogner')).display
        };
    });
    r.egal('le bouton Crayon prend le crayon', auCrayon.mode, 'freehand');
    r.egal('l\'outil vide la sélection', auCrayon.selection, 0);
    r.verifie('mais la barre du document reste : elle retient la page qu\'on annote',
        auCrayon.barreVisible, JSON.stringify(auCrayon));
    r.verifie('le crayon se montre en main', auCrayon.crayonActif);
    r.verifie('et les réglages qui demandent de tenir le document se retirent',
        auCrayon.cadre === 'none' && auCrayon.dupliquer === 'none' && auCrayon.rogner === 'none',
        JSON.stringify(auCrayon));

    // On trace vraiment : le premier trait vide la sélection une seconde fois
    // (le code du crayon le fait lui-même). La barre ne doit pas s'en aller.
    const centre = await page.evaluate(() => {
        const c = document.getElementById('board').getBoundingClientRect();
        return { x: Math.round(c.left + c.width / 2), y: Math.round(c.top + c.height / 2) };
    });
    await page.mouse.move(centre.x - 60, centre.y);
    await page.mouse.down();
    await page.mouse.move(centre.x + 60, centre.y + 25, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(150);
    const apresTrait = await page.evaluate(() => ({
        traits: freehands.length,
        barreVisible: document.getElementById('bar-document').classList.contains('ctx-document'),
        docRetenu: docEnAnnotation !== null
    }));
    r.egal('on écrit bien sur le document', apresTrait.traits, 1);
    r.verifie('et la barre est toujours là après le trait',
        apresTrait.barreVisible && apresTrait.docRetenu, JSON.stringify(apresTrait));

    // Ce qui reste dans la barre agit toujours sur la page qu'on annote
    const agitEncore = await page.evaluate(() => {
        const o = document.getElementById('stamp-opacity');
        o.value = '0.5';
        o.dispatchEvent(new Event('input', { bubbles: true }));
        document.getElementById('doc-grille').click();
        return { opacite: images[0].opacity, sousLaGrille: !!images[0].sousLaGrille };
    });
    r.egal('l\'opacité agit encore sur le document annoté', agitEncore.opacite, 0.5);
    r.verifie('le passage sous le quadrillage aussi', agitEncore.sousLaGrille);

    // La barre de style reparaît en Focus quand elle sert : sans elle, on
    // choisirait sa couleur et son épaisseur à l'aveugle.
    await page.waitForTimeout(400);
    const styleEnFocus = await page.evaluate(() => {
        const b = document.getElementById('bar-document');
        const s = getComputedStyle(b);
        return { visible: b.classList.contains('visible'), opacite: s.opacity, clics: s.pointerEvents };
    });
    r.verifie('la barre de style revient avec le crayon, même en Focus',
        styleEnFocus.visible && styleEnFocus.opacite === '1' && styleEnFocus.clics !== 'none',
        JSON.stringify(styleEnFocus));

    const auTexte = await page.evaluate(() => {
        document.getElementById('doc-outil-texte').click();
        return {
            mode,
            barreVisible: document.getElementById('bar-document').classList.contains('ctx-document'),
            texteActif: document.getElementById('doc-outil-texte').classList.contains('actif')
        };
    });
    r.egal('le bouton Texte prend l\'outil texte', auTexte.mode, 'text');
    r.verifie('et la barre tient encore', auTexte.barreVisible && auTexte.texteActif,
        JSON.stringify(auTexte));

    // « Sélection » fait le chemin inverse : le document revient en main
    const retourMain = await page.evaluate(() => {
        document.getElementById('doc-outil-main').click();
        return {
            mode,
            memeDoc: selectedItems.length === 1 && selectedItems[0].id === images[0].id,
            docRetenu: docEnAnnotation,
            cadre: getComputedStyle(document.getElementById('doc-modes')).display
        };
    });
    r.egal('« Sélection » rend l\'outil', retourMain.mode, 'pointer');
    r.verifie('et remet le document en main', retourMain.memeDoc, JSON.stringify(retourMain));
    r.egal('la barre n\'a plus de page à retenir', retourMain.docRetenu, null);
    r.egal('et ses réglages reviennent', retourMain.cadre, 'contents');

    // AU PREMIER CLIC SUR UN DOCUMENT, hors plein écran : les trois outils sont
    // là, et prendre le crayon ne fait pas disparaître la barre — on écrit sur
    // CE document, la barre continue de parler de lui.
    const premierClic = await page.evaluate(() => {
        const focusAuDepart = document.body.classList.contains('focus-mode');
        if (focusAuDepart) toggleFocusMode();
        setMode('pointer');
        selectedItems = [];
        docEnAnnotation = null;
        majBarreDocument();
        const doc = images[0];
        // Un vrai clic sur le document, comme le professeur le ferait.
        selectedItems = [{ type: 'image', id: doc.id }];
        majBarreDocument();
        const vu = (id) => {
            const el = document.getElementById(id);
            return !!el && getComputedStyle(el).display !== 'none';
        };
        const auClic = { crayon: vu('doc-outil-crayon'), texte: vu('doc-outil-texte'),
                         main: vu('doc-outil-main') };

        // ON PREND LE CRAYON : la sélection se vide, la barre doit rester.
        document.getElementById('doc-outil-crayon').click();
        const auCrayon = {
            mode, retenu: docEnAnnotation === doc.id,
            barreLa: !!documentDeLaBarre() && documentDeLaBarre().id === doc.id,
            ctx: document.getElementById('bar-document').classList.contains('ctx-document'),
            allume: document.getElementById('doc-outil-crayon').classList.contains('actif'),
            // MAIS PAS LE MODE « ANNOTE » : hors plein écran, la barre ne se
            // réorganise pas — les vraies barres sont là, et ses réglages de
            // cadre n'ont pas à disparaître.
            annote: document.getElementById('bar-document').classList.contains('annote')
        };
        // « Sélection » rend le document en main.
        document.getElementById('doc-outil-main').click();
        const retour = { mode, choisi: selectedItems.length === 1 && selectedItems[0].id === doc.id };
        // On rend le plein écran tel qu'on l'a trouvé : ce qui suit y compte.
        if (focusAuDepart && !document.body.classList.contains('focus-mode')) toggleFocusMode();
        selectedItems = [{ type: 'image', id: doc.id }];
        majBarreDocument();
        return { auClic, auCrayon, retour, focusRendu: focusAuDepart === document.body.classList.contains('focus-mode') };
    });
    r.egal('au premier clic sur un document, les trois outils sont là',
        premierClic.auClic, { crayon: true, texte: true, main: true });
    r.egal('prendre le crayon garde la barre sur CE document',
        { mode: premierClic.auCrayon.mode, retenu: premierClic.auCrayon.retenu,
          barreLa: premierClic.auCrayon.barreLa, ctx: premierClic.auCrayon.ctx,
          allume: premierClic.auCrayon.allume },
        { mode: 'freehand', retenu: true, barreLa: true, ctx: true, allume: true });
    r.egal('sans pour autant la réorganiser : « annote » est réservé au plein écran',
        premierClic.auCrayon.annote, false);
    r.egal('et « Sélection » rend le document en main',
        { retour: premierClic.retour, focusRendu: premierClic.focusRendu },
        { retour: { mode: 'pointer', choisi: true }, focusRendu: true });

    // Quitter le Focus : les vraies barres reviennent, la mémoire s'efface
    const sortie = await page.evaluate(() => {
        document.getElementById('doc-outil-crayon').click();
        toggleFocusMode();
        return {
            docRetenu: docEnAnnotation,
            groupe: getComputedStyle(document.getElementById('doc-annoter')).display,
            barreVisible: document.getElementById('bar-document').classList.contains('ctx-document')
        };
    });
    r.egal('en quittant le Focus, la page annotée est oubliée', sortie.docRetenu, null);
    r.egal('le groupe d\'outils se range', sortie.groupe, 'none');
    r.verifie('et la barre s\'en va avec, plus rien n\'étant sélectionné', !sortie.barreVisible,
        JSON.stringify(sortie));

    // ELLE S'EN VA POUR DE BON. « ctx-document » range les commandes, mais la
    // barre gardait « visible » : restait au milieu de l'écran une pastille
    // orpheline — la poignée et le bouton d'orientation d'une barre qui ne
    // parle plus de rien. On mesure ce qui reste à l'écran, pas les classes.
    await page.waitForTimeout(400);
    const refermee = await page.evaluate(() => {
        const b = document.getElementById('bar-document');
        const s = getComputedStyle(b);
        const r = b.getBoundingClientRect();
        // Ce qu'un doigt pourrait encore toucher dans la barre
        const attrapables = Array.from(b.querySelectorAll('button, .drag-handle, .drag-wrapper'))
            .filter(el => {
                const er = el.getBoundingClientRect();
                return er.width > 0 && er.height > 0 && getComputedStyle(el).display !== 'none';
            }).length;
        const auMilieu = document.elementFromPoint(
            Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2));
        return {
            visible: b.classList.contains('visible'),
            opacite: s.opacity,
            clics: s.pointerEvents,
            attrapables,
            barreSousLeDoigt: !!(auMilieu && auMilieu.closest && auMilieu.closest('#bar-document'))
        };
    });
    r.verifie('la barre du document est vraiment refermée, pas réduite à une pastille',
        refermee.opacite === '0' && !refermee.visible, JSON.stringify(refermee));
    r.verifie('et rien n\'y reste sous le doigt',
        refermee.clics === 'none' && refermee.barreSousLeDoigt === false, JSON.stringify(refermee));

    // --- « CADRE / PAGE » N'EST PAS POUR TOUT LE MONDE ---
    // Faire coulisser une page à l'intérieur d'un pion d'échecs n'a aucun sens.
    // Ces deux boutons sont réservés aux images importées et aux documents.
    const modesSelonLObjet = await page.evaluate(async () => {
        if (document.body.classList.contains('focus-mode')) toggleFocusMode();
        setMode('pointer');
        images.length = 0; selectedItems = []; panX = 0; panY = 0; zoom = 1;
        const lire = () => getComputedStyle(document.getElementById('doc-modes')).display;

        // Une image importée : elle y a droit.
        const carre = 'data:image/svg+xml;base64,' + btoa(
            '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="60">'
            + '<rect width="80" height="60" fill="#69c"/></svg>');
        await new Promise(res => {
            const i = new Image();
            i.onload = () => {
                imageCache[i.src] = i;
                images.push({ id: nextId++, x: 100, y: 100, w: 80, h: 60,
                              cx: 0, cy: 0, cw: 80, ch: 60, src: i.src, z: globalZ++ });
                res();
            };
            i.src = carre;
        });
        selectedItems = [{ type: 'image', id: images[0].id }];
        majBarreDocument();
        const image = lire();

        // Une pièce de jeu : elle n'y a pas droit.
        await loadBoardGameElement(carre, 300, 100, 60, 60, false);
        selectedItems = [{ type: 'image', id: images[images.length - 1].id }];
        majBarreDocument();
        const piece = lire();
        return { image, piece, marque: images[images.length - 1].pluginData };
    });
    r.egal('une image importée garde « Cadre / Page »', modesSelonLObjet.image, 'contents');
    r.egal('une pièce de jeu ne les propose pas', modesSelonLObjet.piece, 'none');

    // La barre ne suit plus l'objet : elle est FIXE, en haut. Un seul endroit
    // à apprendre — c'est la logique de Canva. Le test qui vérifiait qu'elle se
    // posait sous l'objet, et remontait au-dessus quand il était trop bas, n'a
    // plus d'objet : il est remplacé par celui de la place fixe, plus haut.

    // --- UNE SEULE BARRE, UN SEUL ENDROIT, UN CONTENU QUI CHANGE ---
    // C'est la logique de Canva : l'œil apprend UNE place, et c'est le contenu
    // qui suit la sélection. La barre ne doit donc pas bouger d'un objet à
    // l'autre — c'est là-dessus que porte la dernière vérification.
    const contextes = await page.evaluate(async () => {
        if (document.body.classList.contains('focus-mode')) toggleFocusMode();
        setMode('pointer');
        images.length = 0; texts.length = 0; selectedItems = []; panX = 0; panY = 0; zoom = 1;
        const carre = 'data:image/svg+xml;base64,' + btoa(
            '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="90">'
            + '<rect width="120" height="90" fill="#69c"/></svg>');
        await new Promise(res => {
            const i2 = new Image();
            i2.onload = () => {
                imageCache[i2.src] = i2;
                images.push({ id: nextId++, x: 200, y: 420, w: 120, h: 90,
                              cx: 0, cy: 0, cw: 120, ch: 90, src: i2.src, z: globalZ++ });
                res();
            };
            i2.src = carre;
        });
        texts.push({ id: nextId++, x: 400, y: 200, content: 'essai', size: 24, color: '#000', z: globalZ++ });

        // DEUX MEUBLES, DEUX PROPOS. Le document a sa barre ; le style a la
        // sienne. Choisir le crayon pendant qu'on tenait un polycopié
        // déversait tous les réglages du crayon par-dessus les pages et le
        // découpage — c'est ce qui a été séparé.
        const barre = document.getElementById('bar-document');
        const style = document.getElementById('bar-style');
        const etat = (n) => {
            const r = barre.getBoundingClientRect();
            const vu = (id) => document.getElementById(id).offsetParent !== null;
            return { nom: n,
                     visible: barre.classList.contains('visible'),
                     document: barre.classList.contains('ctx-document'),
                     styleVisible: style.classList.contains('visible'),
                     texte: style.classList.contains('ctx-text'),
                     // L'ordre de gauche à droite, et ce qui se voit vraiment
                     rogner: vu('doc-rogner'),
                     x: Math.round((r.left + r.right) / 2), y: Math.round(r.top) };
        };
        selectedItems = [{ type: 'image', id: images[0].id }];
        updateStyleBarContext();
        const surImage = etat('image');
        selectedItems = [{ type: 'text', id: texts[0].id }];
        updateStyleBarContext();
        const surTexte = etat('texte');
        selectedItems = []; setMode('freehand'); updateStyleBarContext();
        const outilEnMain = etat('outil');
        setMode('pointer');
        return { surImage, surTexte, outilEnMain };
    });
    r.verifie('une image : la barre montre les réglages du document',
        contextes.surImage.visible && contextes.surImage.document,
        JSON.stringify(contextes.surImage));
    r.verifie('un texte : la barre de STYLE montre les siens, et celle du document s\'en va',
        contextes.surTexte.styleVisible && contextes.surTexte.texte
        && !contextes.surTexte.document,
        JSON.stringify(contextes.surTexte));
    // ET LE CAS QUI A TOUT DÉCLENCHÉ : le crayon pris pendant qu'on tient un
    // polycopié. Les réglages du crayon vont dans la barre de style ; celle
    // du document n'en reçoit aucun.
    r.egal('prendre un outil ne déverse rien dans la barre du document',
        { document: contextes.outilEnMain.document, style: contextes.outilEnMain.styleVisible },
        { document: false, style: true });
    // LE ROGNAGE EST REVENU DANS LA BARRE, et lui seul : c'est un MODE qu'on
    // allume et qu'on éteint, pas un réglage qu'on règle une fois. Les autres
    // — proportions, quadrillage — sont restés dans le volet, où ils portent
    // enfin leur nom.
    r.egal('le rognage, qui est un mode, se commande depuis la barre', contextes.surImage.rogner, true);
    const rangement = await page.evaluate(() => {
        selectedItems = [{ type: 'image', id: images[0].id }];
        updateStyleBarContext();
        majReglagesDuVolet();
        const vu = (id) => {
            const e = document.getElementById(id);
            return !!(e && getComputedStyle(e).display !== 'none');
        };
        const nomme = (id) => (document.getElementById(id) || {}).textContent || '';
        return { bloc: vu('dv-reglages'), rogner: vu('dv-rogner'),
                 proportions: vu('dv-proportions'), grille: vu('dv-grille'),
                 motRogner: nomme('dv-rogner').trim() };
    });
    r.egal('mais il est dans le volet, avec les autres réglages de page',
        { bloc: rangement.bloc, rogner: rangement.rogner,
          proportions: rangement.proportions, grille: rangement.grille },
        { bloc: true, rogner: true, proportions: true, grille: true });
    r.egal('et il y porte son nom', rangement.motRogner, 'Rogner la page');

    // L'ORDRE DE GAUCHE À DROITE, c'est lui qui fait la cohérence : l'objet,
    // son apparence, sa place dans la pile, le presse-papiers, le cadenas, et
    // la suppression tout au bout — la seule action irréversible.
    const ordre = await page.evaluate(() => {
        selectedItems = [{ type: 'image', id: images[0].id }];
        updateStyleBarContext();
        // DANS LA BARRE DU DOCUMENT, et nulle part ailleurs : la couleur, la
        // pile et le presse-papiers vivent depuis toujours dans la barre de
        // STYLE, qui est un autre meuble — les y trouver n'est pas les
        // trouver ici.
        const x = (id) => {
            const e = document.getElementById(id);
            if (!e || !e.closest('#bar-document') || !e.getClientRects().length) return null;
            return e.getBoundingClientRect().left;
        };
        // Sur une IMAGE ordinaire, ni pages ni zones : elles n'ont de sens que
        // sur un PDF. Il reste « Cadre / Page », qui dit ce qu'un glissement
        // déplace, et c'est tout ce que la barre doit porter ici.
        return { mode: x('doc-mode-bascule'),
                 // ce qui a quitté la barre pour le volet
                 rogner: x('doc-rogner'),
                 // « btn-copier » était de cette liste ; il n'existe plus
                 // nulle part, donc l'y laisser ne mesurerait plus rien.
                 partis: ['doc-proportions', 'doc-grille', 'btn-color-popover',
                          'btn-z-up'].filter(id => x(id) !== null) };
    });
    const suite = ['mode', 'rogner'].map(k => ordre[k]);
    r.egal('rien de ce qui a rejoint le volet ne traîne encore dans la barre', ordre.partis, []);
    r.verifie('sur une image, la barre garde le bouton de mode et le rognage',
        suite.every(v => v !== null),
        JSON.stringify(ordre));
    // Cette ligne lisait « visible » sur la barre du DOCUMENT pour dire que
    // l'outil est réglé — elle ne passait que parce que cette barre gardait
    // « visible » après coup. C'est la barre de STYLE qui règle l'outil ;
    // celle du document, elle, doit s'être refermée pour de bon.
    r.verifie('rien de sélectionné, un crayon en main : le style règle l\'outil, le document s\'efface',
        contextes.outilEnMain.styleVisible && !contextes.outilEnMain.document
        && !contextes.outilEnMain.visible,
        JSON.stringify(contextes.outilEnMain));
    // Le cœur du parti pris : elle ne se déplace pas d'un objet à l'autre.
    const places = [contextes.surImage, contextes.surTexte, contextes.outilEnMain];
    r.verifie('et elle ne bouge pas d\'un objet à l\'autre : une seule place à apprendre',
        places.every(p => p.y === places[0].y && Math.abs(p.x - places[0].x) <= 1),
        JSON.stringify(places));

    // --- UN PLATEAU SE POSE D'UN SEUL COUP DE PINCEAU ---
    // 41 objets pour trois dessins : on décodait une image par case et l'on
    // repeignait tout le tableau à chaque fois. Une seconde d'attente, et les
    // pions tombaient un à un.
    const damier = await page.evaluate(async () => {
        images.length = 0; selectedItems = []; majBarreDocument();
        let dessins = 0; const vrai = window.draw;
        window.draw = function () { dessins++; return vrai.apply(this, arguments); };
        const t0 = performance.now();
        PluginManager.plugins.checkersTool.buildGame();
        await new Promise(r2 => { const att = () => images.length >= 41 ? r2() : setTimeout(att, 4); att(); });
        await new Promise(r2 => requestAnimationFrame(r2));
        const ms = performance.now() - t0;
        window.draw = vrai;
        return { ms: Math.round(ms), dessins, pieces: images.length };
    });
    r.egal('le damier pose bien ses 41 éléments', damier.pieces, 41);
    r.verifie('en une poignée de repeintures, pas une par pièce',
        damier.dessins <= 4, JSON.stringify(damier));
    r.verifie('et sans faire attendre', damier.ms < 400, JSON.stringify(damier));

    await page.evaluate(() => {
        if (document.body.classList.contains('focus-mode')) toggleFocusMode();
        setMode('pointer');
        images.length = 0; freehands.length = 0; selectedItems = []; panX = 0; panY = 0;
        majBarreDocument(); draw();
    });

    // =========================================================================
    // UN DOCUMENT TENU N'A QU'UNE BARRE
    // « Ça fait beaucoup de barres pour le pdf ! » — il en paraissait TROIS
    // empilées par-dessus la page : la sienne, celle du style, et le menu de
    // l'objet. Pour un document, celle du style ne portait plus que la pile,
    // l'opacité et le presse-papiers ; les deux premières ont rejoint le volet,
    // où elles portent enfin un nom.
    // =========================================================================
    const empilement = await page.evaluate(async () => {
        images.length = 0; texts.length = 0; selectedItems = []; panX = 0; panY = 0; zoom = 1;
        setMode('pointer');
        images.push({ id: nextId++, x: 200, y: 150, w: 400, h: 500, z: globalZ++, nomFichier: 'doc.pdf' });
        selectedItems = [{ type: 'image', id: images[0].id }];
        updateStyleBarContext(); majBarreDocument(); updateQuickMenu();
        await new Promise(r => setTimeout(r, 350));
        const dehors = (el) => {
            if (!el) return false;
            const b = el.getBoundingClientRect();
            const s = getComputedStyle(el);
            return b.width > 4 && b.height > 4 && s.display !== 'none' && s.opacity !== '0' && !el.hidden;
        };
        const flottantes = ['bar-document', 'bar-style', 'quick-edit-menu']
            .filter(id => dehors(document.getElementById(id)));

        // Et la barre de style revient dès qu'on prend un outil pour écrire
        // dessus : c'est là qu'on choisit sa couleur et son épaisseur.
        document.getElementById('doc-outil-crayon').click();
        await new Promise(r => setTimeout(r, 350));
        const auCrayon = { style: dehors(document.getElementById('bar-style')),
                           doc: dehors(document.getElementById('bar-document')) };
        setMode('pointer');
        selectedItems = [{ type: 'image', id: images[0].id }];
        updateStyleBarContext();
        return { flottantes, auCrayon };
    });
    r.egal('un document tenu : sa barre et le menu de l\'objet, et rien de plus',
        empilement.flottantes, ['bar-document', 'quick-edit-menu']);
    r.egal('mais la barre de style revient avec l\'outil, pour choisir sa couleur',
        empilement.auCrayon, { style: true, doc: true });

    // ET LES DEUX QUI RESTENT NE SE RECOUVRENT PAS. En plein écran, la page
    // occupe tout l'écran : le menu de l'objet, faute de place dessous, se
    // rabattait au ras du bord — exactement là où la barre du document vient
    // de se poser. « Les barres du bas se chevauchent. »
    const basDeLEcran = await page.evaluate(async () => {
        panX = 0; panY = 0; zoom = 1; images.length = 0; selectedItems = [];
        images.push({ id: nextId++, x: 20, y: 20, w: window.innerWidth - 40, h: window.innerHeight - 40,
                      z: globalZ++, nomFichier: 'doc.pdf' });
        selectedItems = [{ type: 'image', id: images[0].id }];
        presentationEnCours = images[0].id;
        if (!document.body.classList.contains('focus-mode')) toggleFocusMode();
        updateStyleBarContext(); majBarreDocument(); updateQuickMenu();
        await new Promise(r => setTimeout(r, 400));
        const boite = (id) => {
            const r = document.getElementById(id).getBoundingClientRect();
            return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right) };
        };
        const q = boite('quick-edit-menu'), d = boite('bar-document');
        const plancher = plafondDesBarresDuBas();
        presentationEnCours = null;
        if (document.body.classList.contains('focus-mode')) toggleFocusMode();
        // On rend le document au bloc suivant, tel qu'il l'attend.
        images.length = 0;
        images.push({ id: nextId++, x: 200, y: 150, w: 400, h: 500, z: globalZ++, nomFichier: 'doc.pdf' });
        selectedItems = [{ type: 'image', id: images[0].id }];
        majBarreDocument(); updateQuickMenu(); draw();
        return {
            q, d, plancher,
            croise: !(q.r < d.l || d.r < q.l || q.b < d.t || d.b < q.t),
            dedans: q.b <= window.innerHeight && q.t >= 0
        };
    });
    r.verifie('en plein écran, le menu de l\'objet ne tombe pas sur la barre du document',
        !basDeLEcran.croise && basDeLEcran.dedans, JSON.stringify(basDeLEcran));
    r.verifie('la barre du bas fait plancher : rien ne se pose plus bas qu\'elle',
        basDeLEcran.plancher < 860 || basDeLEcran.q.b <= basDeLEcran.d.t,
        JSON.stringify(basDeLEcran));

    // EN PRÉSENTATION, LA MAIN NE PREND PAS TOUT. « Quand je crée du texte ou
    // du trait et qu'après je prends la souris, je ne peux pas bouger les
    // objets sur le pdf. » Le glisser prenait la page quoi qu'on vise : on
    // écrivait un mot sur la page, on reprenait la flèche pour le replacer, et
    // la page défilait sous le mot. Ce qu'on a posé dessus se rattrape
    // maintenant comme ailleurs ; le vide et la page restent la main.
    const surLaPagePresentee = await page.evaluate(async () => {
        images.length = 0; freehands.length = 0; texts.length = 0; selectedItems = [];
        panX = 0; panY = 0; zoom = 1;
        // Une page haute : plus grande que l'écran, on doit pouvoir y défiler.
        images.push({ id: nextId++, x: 100, y: 100, w: 600, h: 1600, z: globalZ++, nomFichier: 'poly.pdf' });
        selectedItems = [{ type: 'image', id: images[0].id }];
        presentationEnCours = images[0].id;
        if (!document.body.classList.contains('focus-mode')) toggleFocusMode();
        // Un trait posé sur la page, tel que le crayon le pose.
        const cx = 400, cy = 400;
        freehands.push({ id: nextId++, type: 'freehand',
                         points: [{ x: cx - 40, y: cy }, { x: cx, y: cy }, { x: cx + 40, y: cy }],
                         color: '#e74c3c', width: 4, z: globalZ++ });
        setMode('pointer'); selectedItems = []; draw();
        await new Promise(r => setTimeout(r, 150));
        return { ecran: { x: Math.round(cx * zoom + panX), y: Math.round(cy * zoom + panY) },
                 vide: { x: Math.round(300 * zoom + panX), y: Math.round(650 * zoom + panY) },
                 traitAvant: Math.round(freehands[0].points[0].x),
                 panAvant: Math.round(panY) };
    });
    // On rattrape le trait : c'est LUI qui bouge, pas la page.
    await page.mouse.move(surLaPagePresentee.ecran.x, surLaPagePresentee.ecran.y);
    await page.mouse.down();
    await page.mouse.move(surLaPagePresentee.ecran.x + 80, surLaPagePresentee.ecran.y + 40, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(180);
    const apresLeTrait = await page.evaluate(() => ({
        trait: Math.round(freehands[0].points[0].x), pan: Math.round(panY) }));
    r.verifie('en présentation, on rattrape ce qu\'on a posé sur la page',
        apresLeTrait.trait > surLaPagePresentee.traitAvant + 20,
        JSON.stringify({ avant: surLaPagePresentee.traitAvant, apres: apresLeTrait }));

    // Mais la page elle-même reste la main : sans quoi on ne descendrait plus.
    await page.mouse.move(surLaPagePresentee.vide.x, surLaPagePresentee.vide.y);
    await page.mouse.down();
    await page.mouse.move(surLaPagePresentee.vide.x, surLaPagePresentee.vide.y - 120, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(180);
    const apresLaPage = await page.evaluate(() => {
        const p = Math.round(panY);
        presentationEnCours = null;
        if (document.body.classList.contains('focus-mode')) toggleFocusMode();
        images.length = 0; freehands.length = 0; selectedItems = [];
        images.push({ id: nextId++, x: 40, y: 40, w: 500, h: 620, z: globalZ++, nomFichier: 'doc.pdf' });
        selectedItems = [{ type: 'image', id: images[0].id }];
        majBarreDocument(); updateQuickMenu(); draw();
        return p;
    });
    r.verifie('et glisser la page la fait toujours défiler sous les yeux',
        apresLaPage !== apresLeTrait.pan, JSON.stringify({ avant: apresLeTrait.pan, apres: apresLaPage }));

    // LA BARRE PARLE DE LA PAGE PROJETÉE, PAS DE LA SÉLECTION. « J'ai
    // sélectionné un objet, je l'ai bougé, mais quand je clique ailleurs je ne
    // reviens pas sur mon pdf » : la barre suivait la seule sélection ; on
    // prenait un mot posé sur la page, la page n'était plus « choisie », et sa
    // barre s'en allait avec ses pages et son plein écran — sans moyen de la
    // rappeler, puisqu'en présentation la page se prend à la main.
    const barreEnProjection = await page.evaluate(async () => {
        images.length = 0; texts.length = 0; points.length = 0; selectedItems = [];
        panX = 0; panY = 0; zoom = 1;
        images.push({ id: nextId++, x: 40, y: 40, w: 500, h: 620, z: globalZ++, nomFichier: 'doc.pdf' });
        texts.push({ id: nextId++, x: 100, y: 200, content: 'un mot', fontSize: 30,
                     color: '#2d3436', z: globalZ++ });
        selectedItems = [{ type: 'image', id: images[0].id }];
        presentationEnCours = images[0].id;
        if (!document.body.classList.contains('focus-mode')) toggleFocusMode();
        majBarreDocument();
        await new Promise(r => setTimeout(r, 120));
        const enTenantLaPage = document.getElementById('bar-document').classList.contains('ctx-document');
        // On prend le mot posé dessus : la page n'est plus « choisie ».
        selectedItems = [{ type: 'text', id: texts[0].id }];
        majBarreDocument();
        await new Promise(r => setTimeout(r, 120));
        const surLeMot = document.getElementById('bar-document').classList.contains('ctx-document');
        // Et l'on lâche tout : la barre parle encore de la page qu'on projette.
        selectedItems = [];
        majBarreDocument();
        await new Promise(r => setTimeout(r, 120));
        const rienDeChoisi = {
            ctx: document.getElementById('bar-document').classList.contains('ctx-document'),
            vue: getComputedStyle(document.getElementById('bar-document')).opacity !== '0',
            doc: !!documentDeLaBarre()
        };
        presentationEnCours = null;
        if (document.body.classList.contains('focus-mode')) toggleFocusMode();
        texts.length = 0;
        selectedItems = [{ type: 'image', id: images[0].id }];
        majBarreDocument(); draw();
        return { enTenantLaPage, surLeMot, rienDeChoisi };
    });
    r.verifie('en projection, la barre parle de la page même quand on tient autre chose',
        barreEnProjection.enTenantLaPage && barreEnProjection.surLeMot,
        JSON.stringify(barreEnProjection));
    r.egal('et elle reste là quand on ne tient plus rien : on retrouve son pdf',
        barreEnProjection.rienDeChoisi, { ctx: true, vue: true, doc: true });

    // UN DOCUMENT EST UNE SURFACE, PAS UN OBSTACLE. « L'outil point n'a pas
    // dessiné de point sur mon pdf » : le crayon, le texte, le segment, le
    // cercle se posent tous sur un polycopié ; le point, seul, était refusé —
    // cliquer sur la page rendait un « clickedObj », et rien ne se posait.
    const pointSurLaPage = await page.evaluate(async () => {
        images.length = 0; points.length = 0; selectedItems = [];
        panX = 0; panY = 0; zoom = 1;
        magnetMode = false;
        images.push({ id: nextId++, x: 200, y: 150, w: 500, h: 500, z: globalZ++, nomFichier: 'doc.pdf' });
        setMode('point');
        draw();
        return { x: 400, y: 400, avant: points.length };
    });
    await page.mouse.click(pointSurLaPage.x, pointSurLaPage.y);
    await page.waitForTimeout(200);
    const posePoint = await page.evaluate(() => {
        const n = points.length;
        const p = points[points.length - 1];
        const dedans = !!p && p.x > 200 && p.x < 700 && p.y > 150 && p.y < 650;
        setMode('pointer'); points.length = 0; magnetMode = true;
        images.length = 0;
        images.push({ id: nextId++, x: 200, y: 150, w: 400, h: 500, z: globalZ++, nomFichier: 'doc.pdf' });
        selectedItems = [{ type: 'image', id: images[0].id }];
        majBarreDocument(); draw();
        return { n, dedans };
    });
    r.egal('l\'outil Point pose son point SUR le document', posePoint.n, 1);
    r.verifie('et il tombe bien sur la page, là où l\'on a cliqué', posePoint.dedans,
        JSON.stringify(posePoint));

    // =========================================================================
    // CE QU'ON ÉCRIT SUR UNE PAGE APPARTIENT À CETTE PAGE
    // « Quand je croppe et que je déplace, des bouts de ce qui était dans le
    //   pdf sortent du cadre. Vérifie vraiment tout le fonctionnement du pdf,
    //   des outils dessus, de redimensionnement. »
    // =========================================================================

    // 1. UNE PAGE ROGNÉE S'ARRÊTE À SON CADRE, l'encre comprise. Elle SUIVAIT
    // le rognage — elle se replace avec la page — mais rien ne la coupait : ce
    // qui était écrit sur la partie retirée continuait de se voir, étalé autour.
    const encreRognee = await page.evaluate(async () => {
        images.length = 0; freehands.length = 0; texts.length = 0; selectedItems = [];
        panX = 0; panY = 0; zoom = 1;
        const carre = 'data:image/svg+xml;base64,' + btoa(
            '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400">'
            + '<rect width="400" height="400" fill="#fff"/></svg>');
        await new Promise(res => {
            const i = new Image();
            i.onload = () => { imageCache[i.src] = i; res(); };
            i.src = carre;
        });
        const o = { id: nextId++, x: 300, y: 200, w: 400, h: 400, cx: 0, cy: 0, cw: 400, ch: 400,
                    src: carre, z: globalZ++, nomFichier: 'page.png' };
        images.push(o);
        // Deux traits : l'un en haut de la page, l'autre en bas.
        const trait = (y, x0, x1) => ({ id: nextId++,
            points: [{ x: (x0 === undefined ? o.x + 80 : x0), y },
                     { x: (x1 === undefined ? o.x + 320 : x1), y }],
            color: '#e74c3c', width: 5, z: globalZ++,
            surObjet: { type: 'image', id: o.id } });
        freehands.push(trait(o.y + 80), trait(o.y + 320));
        // Et un trait qui DÉBORDE volontairement dans la marge : sur une page
        // entière, c'est un trait qu'on a voulu là — la flèche qui montre
        // quelque chose à côté. Il ne doit pas être coupé.
        freehands.push(trait(o.y + 40, o.x + 300, o.x + o.w + 160));
        draw();
        const rouge = () => {
            const d = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
            let n = 0;
            for (let i = 0; i < d.length; i += 4) {
                if (d[i] > 180 && d[i + 1] < 110 && d[i + 2] < 110) n++;
            }
            return n;
        };
        const avant = rouge();
        // Le débord se compte à part : à droite de la page, hors du cadre.
        const dehors = () => {
            const x0 = Math.round((o.x + o.w) * zoom + panX) + 4;
            const d = ctx.getImageData(x0, 0, Math.max(1, canvas.width - x0), canvas.height).data;
            let n = 0;
            for (let i = 0; i < d.length; i += 4) {
                if (d[i] > 180 && d[i + 1] < 110 && d[i + 2] < 110) n++;
            }
            return n;
        };
        const debordAvant = dehors();
        // On ne garde que la moitié haute : le trait du bas tombe hors du cadre.
        o.ch = 200; o.h = 200;
        draw();
        const apres = rouge();
        const debordApres = dehors();
        images.length = 0; freehands.length = 0; draw();
        return { avant, apres, debordAvant, debordApres, rogne: avant > 0 };
    });
    r.verifie('deux traits écrits sur la page se voient',
        encreRognee.avant > 400, JSON.stringify(encreRognee));
    r.verifie('page ENTIÈRE, le trait qui déborde dans la marge se voit : on l\'a voulu là',
        encreRognee.debordAvant > 100, JSON.stringify(encreRognee));
    r.verifie('et la page rognée n\'en montre plus qu\'un : l\'encre s\'arrête au cadre',
        encreRognee.apres > 0 && encreRognee.apres < encreRognee.avant * 0.6
        && encreRognee.debordApres === 0,
        JSON.stringify(encreRognee));

    // 1 bis. MAIS CE QU'ON ÉCRIT SUR UNE PAGE DÉJÀ ROGNÉE DÉBORDE À SON AISE.
    //
    // « Quand je dessine à l'extérieur d'une image, je ne vois pas — est-ce
    // normal ? » Non : la règle d'au-dessus coupait TOUTE l'encre accrochée à
    // une page rognée, y compris celle posée après coup, en connaissance de
    // cause. Un trait tiré en travers d'un exercice perdait ses deux bouts.
    //
    // Les deux encres sont dehors, et la géométrie ne les sépare pas. Ce qui
    // les sépare, c'est le moment : l'une a été posée quand la page montrait
    // plus grand, l'autre sur la page telle qu'elle est. On mesure donc les
    // deux dans la même scène, et l'on éprouve le souvenir qui les distingue.
    const debordApresRognage = await page.evaluate(async () => {
        images.length = 0; freehands.length = 0; texts.length = 0; selectedItems = [];
        panX = 0; panY = 0; zoom = 1;
        const carre = 'data:image/svg+xml;base64,' + btoa(
            '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400">'
            + '<rect width="400" height="400" fill="#fff"/></svg>');
        await new Promise(res => {
            const i = new Image();
            i.onload = () => { imageCache[i.src] = i; res(); };
            i.src = carre;
        });
        // LA PAGE EST DÉJÀ ROGNÉE quand on prend le crayon : elle ne montre
        // que son quart haut-gauche.
        const o = { id: nextId++, x: 300, y: 200, w: 200, h: 200, cx: 0, cy: 0, cw: 200, ch: 200,
                    src: carre, z: globalZ++, nomFichier: 'page.png' };
        images.push(o);
        const rognee = documentEstRogne(o);
        // Un trait qui part du milieu de la page et sort par la droite. Il
        // passe par le VRAI chemin — « accrocherLeTrait » —, celui qui note ce
        // que la page montrait.
        // UN VRAI TRACÉ A DES POINTS TOUT DU LONG, et c'est ce que le code
        // compte : il en faut les trois quarts sur la page pour qu'elle
        // l'adopte. Deux points aux extrémités n'auraient rien accroché — ce
        // n'est pas ce que fait une main qui trace.
        const pts = [];
        for (let i = 0; i <= 11; i++) {
            pts.push({ x: o.x + 20 + i * ((o.w + 100) / 11), y: o.y + 100 });
        }
        const trait = { id: nextId++, points: pts, color: '#e74c3c', width: 5, z: globalZ++ };
        freehands.push(trait);
        accrocherLeTrait(trait);
        draw();
        const dehors = () => {
            const x0 = Math.round((o.x + o.w) * zoom + panX) + 4;
            const d = ctx.getImageData(x0, 0, Math.max(1, canvas.width - x0), canvas.height).data;
            let n = 0;
            for (let i = 0; i < d.length; i += 4) {
                if (d[i] > 180 && d[i + 1] < 110 && d[i + 2] < 110) n++;
            }
            return n;
        };
        const debord = dehors();
        // ET LA RÈGLE D'ORIGINE TIENT TOUJOURS : si l'on rogne ENCORE après
        // avoir écrit, ce trait-là n'a plus été posé sur la page qu'on voit, et
        // il se coupe comme les autres.
        const memoire = !!(trait.surObjet && trait.surObjet.rogne);
        o.cw = 120; o.w = 120;
        draw();
        const debordApres = dehors();
        images.length = 0; freehands.length = 0; draw();
        return { rognee, accroche: !!trait.surObjet, memoire, debord, debordApres };
    });
    r.verifie('le trait est bien accroché à la page, et sait ce qu\'elle montrait',
        debordApresRognage.accroche && debordApresRognage.memoire && debordApresRognage.rognee,
        JSON.stringify(debordApresRognage));
    r.verifie('écrit sur une page déjà rognée, ce qui dépasse se voit : on l\'a voulu là',
        debordApresRognage.debord > 100, JSON.stringify(debordApresRognage));
    r.verifie('et rogner ENCORE après coup le coupe, comme la règle le veut',
        debordApresRognage.debordApres === 0, JSON.stringify(debordApresRognage));

    // 2. UN POINT POSÉ SUR LA PAGE LUI APPARTIENT. L'encre, les textes et les
    // figures s'y accrochaient ; le point posé seul, non — on marquait un
    // endroit, on déplaçait le polycopié, et la croix restait sur le tableau.
    const pointAccroche = await page.evaluate(async () => {
        images.length = 0; points.length = 0; selectedItems = [];
        panX = 0; panY = 0; zoom = 1; magnetMode = false;
        images.push({ id: nextId++, x: 200, y: 150, w: 500, h: 500, z: globalZ++,
                      nomFichier: 'doc.pdf',
                      pluginData: { id: 'pdfDoc', cle: 'x', page: 1, pages: 3 } });
        documentsPdf.set('x', { pages: 3 });
        setMode('point');
        return { x: 400, y: 400 };
    });
    await page.mouse.click(pointAccroche.x, pointAccroche.y);
    await page.waitForTimeout(200);
    const suitLaPage = await page.evaluate(() => {
        const p = points[0], o = images[0];
        const releve = { accroche: !!(p && p.surObjet && p.surObjet.id === o.id),
                         page: !!(p && p.surPage), avant: p ? Math.round(p.x) : null };
        // La page s'en va : le point part avec elle.
        deplacerLesTraits('image', o.id, 120, 0);
        const apres = Math.round(points[0].x);
        documentsPdf.delete('x');
        setMode('pointer'); points.length = 0; images.length = 0; magnetMode = true;
        images.push({ id: nextId++, x: 200, y: 150, w: 400, h: 500, z: globalZ++, nomFichier: 'doc.pdf' });
        selectedItems = [{ type: 'image', id: images[0].id }];
        majBarreDocument(); draw();
        return { ...releve, apres, attendu: releve.avant + 120 };
    });
    r.verifie('un point posé sur la page s\'y accroche, et appartient à sa page',
        suitLaPage.accroche && suitLaPage.page, JSON.stringify(suitLaPage));
    r.verifie('et il part avec elle quand on la déplace',
        Math.abs(suitLaPage.apres - suitLaPage.attendu) < 1, JSON.stringify(suitLaPage));

    // 3. LA POIGNÉE AGRANDIT LA PAGE ET CE QU'ON A ÉCRIT DESSUS. Le relevé
    // d'avant-manœuvre ne se faisait que s'il y avait un TRAIT accroché : un
    // document ne portant qu'un bloc de texte était agrandi sans lui.
    const grandirAvecLaPage = await page.evaluate(async () => {
        images.length = 0; texts.length = 0; freehands.length = 0; selectedItems = [];
        panX = 0; panY = 0; zoom = 1;
        const o = { id: nextId++, x: 200, y: 150, w: 400, h: 400, z: globalZ++, nomFichier: 'doc.pdf',
                    ratioLocked: false };
        images.push(o);
        texts.push({ id: nextId++, x: o.x + 60, y: o.y + 60, content: 'essai', fontSize: 24,
                     color: '#2d3436', z: globalZ++, surObjet: { type: 'image', id: o.id } });
        selectedItems = [{ type: 'image', id: o.id }];
        updateQuickMenu(); draw();
        await new Promise(r => setTimeout(r, 120));
        return { w: o.w, taille: texts[0].fontSize, x: Math.round(texts[0].x),
                 coin: { x: Math.round((o.x + o.w) * zoom + panX),
                         y: Math.round((o.y + o.h) * zoom + panY) } };
    });
    await page.mouse.move(grandirAvecLaPage.coin.x, grandirAvecLaPage.coin.y);
    await page.mouse.down();
    await page.mouse.move(grandirAvecLaPage.coin.x + 200, grandirAvecLaPage.coin.y + 200, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(250);
    const apresLaPoignee = await page.evaluate(() => {
        const m = { w: Math.round(images[0].w), taille: Math.round(texts[0].fontSize),
                    x: Math.round(texts[0].x) };
        images.length = 0; texts.length = 0; selectedItems = [];
        images.push({ id: nextId++, x: 200, y: 150, w: 400, h: 500, z: globalZ++, nomFichier: 'doc.pdf' });
        selectedItems = [{ type: 'image', id: images[0].id }];
        majBarreDocument(); updateQuickMenu(); draw();
        return m;
    });
    r.verifie('la poignée agrandit bien la page',
        apresLaPoignee.w > grandirAvecLaPage.w + 50,
        JSON.stringify({ avant: grandirAvecLaPage.w, apres: apresLaPoignee.w }));
    r.verifie('et ce qu\'on a écrit dessus grandit avec elle, même sans un seul trait',
        apresLaPoignee.taille > grandirAvecLaPage.taille + 2
        && apresLaPoignee.x > grandirAvecLaPage.x,
        JSON.stringify({ avant: grandirAvecLaPage, apres: apresLaPoignee }));

    // 4. ROGNER N'EST PAS REDIMENSIONNER. « Le cropping compresse les objets
    // dans le pdf » : l'encre était étirée pour tenir dans la nouvelle boîte,
    // comme lors d'un agrandissement. Or rogner ne change pas l'échelle du
    // contenu, seulement ce qu'on en voit — le mot écrit sur la page reste où
    // il est, à sa taille, et ce qui tombe hors du cadre est simplement caché.
    const avantDeRogner = await page.evaluate(async () => {
        images.length = 0; texts.length = 0; freehands.length = 0; selectedItems = [];
        panX = 0; panY = 0; zoom = 1;
        // Une page DEUX FOIS PLUS LARGE QUE HAUTE, qu'on va recouper dans une
        // autre proportion : « page entière » devra alors rendre au cadre la
        // forme de la page, et sa HAUTEUR changera en même temps que le
        // cadrage. C'est là, les deux bougeant ensemble, que l'encre se
        // faisait compresser.
        const bande = 'data:image/svg+xml;base64,' + btoa(
            '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200">'
            + '<rect width="400" height="200" fill="#fff"/></svg>');
        await new Promise(res => {
            const i = new Image();
            i.onload = () => { imageCache[i.src] = i; res(); };
            i.src = bande;
        });
        const o = { id: nextId++, x: 200, y: 150, w: 400, h: 200, cx: 0, cy: 0, cw: 400, ch: 200,
                    src: bande, z: globalZ++, nomFichier: 'page.png',
                    ratioLocked: false, isCropping: true };
        images.push(o);
        texts.push({ id: nextId++, x: o.x + 120, y: o.y + 80, content: 'mot', fontSize: 30,
                     color: '#2d3436', z: globalZ++, surObjet: { type: 'image', id: o.id } });
        freehands.push({ id: nextId++,
            points: [{ x: o.x + 140, y: o.y + 120 }, { x: o.x + 300, y: o.y + 120 }],
            color: '#e74c3c', width: 5, z: globalZ++, surObjet: { type: 'image', id: o.id } });
        selectedItems = [{ type: 'image', id: o.id }];
        updateQuickMenu(); draw();
        await new Promise(r => setTimeout(r, 120));
        return { taille: texts[0].fontSize, x: Math.round(texts[0].x), y: Math.round(texts[0].y),
                 long: Math.round(freehands[0].points[1].x - freehands[0].points[0].x),
                 coin: { x: Math.round(o.x * zoom + panX), y: Math.round(o.y * zoom + panY) } };
    });
    // On referme le coin HAUT-GAUCHE : la page perd sa marge de gauche et son
    // haut — le cadrage se déplace en même temps qu'il se resserre.
    await page.mouse.move(avantDeRogner.coin.x, avantDeRogner.coin.y);
    await page.mouse.down();
    await page.mouse.move(avantDeRogner.coin.x + 80, avantDeRogner.coin.y + 20, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(250);
    const apresLeRognage = await page.evaluate(() => {
        const o = images[0];
        return { cadre: { w: Math.round(o.w), h: Math.round(o.h),
                          cx: Math.round(o.cx), cy: Math.round(o.cy),
                          cw: Math.round(o.cw), ch: Math.round(o.ch) },
                 taille: Math.round(texts[0].fontSize),
                 x: Math.round(texts[0].x), y: Math.round(texts[0].y),
                 long: Math.round(freehands[0].points[1].x - freehands[0].points[0].x) };
    });
    r.egal('la poignée du mode rognage referme le cadre sur ce qu\'on garde',
        apresLeRognage.cadre, { w: 320, h: 180, cx: 80, cy: 20, cw: 320, ch: 180 });
    r.egal('et ce qu\'on a écrit dessus garde sa place et sa taille : rogner n\'est pas redimensionner',
        { taille: apresLeRognage.taille, x: apresLeRognage.x, y: apresLeRognage.y,
          long: apresLeRognage.long },
        { taille: Math.round(avantDeRogner.taille), x: avantDeRogner.x, y: avantDeRogner.y,
          long: avantDeRogner.long });

    // « PAGE ENTIÈRE » remet toute l'image dans la MÊME largeur de cadre : là,
    // le contenu rapetisse pour de bon, et l'encre doit rapetisser avec lui.
    // 320 px de tableau montrent désormais les 400 px de la page, soit 0,8× —
    // et le mot, qui était à 40 px du bord gauche du cadre, s'y retrouve à 96.
    const pageEntiere = await page.evaluate(() => {
        const o = images[0];
        o.isCropping = false;
        montrerToutLeDocument(o);
        return { cadre: { w: Math.round(o.w), h: Math.round(o.h),
                          cw: Math.round(o.cw), ch: Math.round(o.ch) },
                 taille: Math.round(texts[0].fontSize),
                 x: Math.round(texts[0].x), y: Math.round(texts[0].y),
                 long: Math.round(freehands[0].points[1].x - freehands[0].points[0].x) };
    });
    r.egal('« page entière » rend au cadre la forme de la page',
        pageEntiere.cadre, { w: 320, h: 160, cw: 400, ch: 200 });
    r.egal('et l\'encre rapetisse d\'autant, sans se déformer',
        { taille: pageEntiere.taille, x: pageEntiere.x, y: pageEntiere.y, long: pageEntiere.long },
        { taille: 24, x: 376, y: 234, long: 128 });

    const retourAuCadrage = await page.evaluate(() => {
        const o = images[0];
        revenirAuCadrage(o);
        const m = { taille: Math.round(texts[0].fontSize),
                    x: Math.round(texts[0].x), y: Math.round(texts[0].y),
                    long: Math.round(freehands[0].points[1].x - freehands[0].points[0].x) };
        images.length = 0; texts.length = 0; freehands.length = 0; selectedItems = [];
        draw();
        return m;
    });
    r.egal('et revenir au cadrage d\'avant rend au mot exactement sa taille et sa place',
        retourAuCadrage,
        { taille: Math.round(avantDeRogner.taille), x: avantDeRogner.x,
          y: avantDeRogner.y, long: avantDeRogner.long });

    // ET PENDANT QU'ON PROJETTE, IL NE PARAÎT PAS DU TOUT. « Que penses-tu de
    // ce doublon des barres en bas ? » — deux meubles pour la même page, dont
    // l'un ne sert à rien là : verrouiller, dupliquer, SUPPRIMER, devant la
    // classe, sur la page qu'on montre. Un appui sur le plein écran les rend.
    const enProjection = await page.evaluate(async () => {
        images.length = 0; selectedItems = []; panX = 0; panY = 0; zoom = 1;
        images.push({ id: nextId++, x: 40, y: 40, w: 500, h: 620, z: globalZ++, nomFichier: 'doc.pdf' });
        selectedItems = [{ type: 'image', id: images[0].id }];
        majBarreDocument(); updateQuickMenu();
        await new Promise(r => setTimeout(r, 200));
        const vu = () => document.getElementById('quick-edit-menu').classList.contains('visible');
        const avant = vu();
        basculerLePleinEcranDuDocument();
        await new Promise(r => setTimeout(r, 300));
        const enPlein = { etat: etatDuPleinEcran(), menu: vu(),
                          barre: document.getElementById('bar-document').classList.contains('visible') };
        // Les outils par-dessus la page : les barres reviennent, le menu de
        // l'objet non — c'est toujours une seule barre au bas de l'écran.
        basculerLesBarresDeLaPresentation();
        await new Promise(r => setTimeout(r, 300));
        const avecBarres = vu();
        basculerLePleinEcranDuDocument();
        await new Promise(r => setTimeout(r, 300));
        const rendu = vu();
        // On rend le tableau au bloc suivant, tel qu'il l'attend.
        images.length = 0;
        images.push({ id: nextId++, x: 200, y: 150, w: 400, h: 500, z: globalZ++, nomFichier: 'doc.pdf' });
        selectedItems = [{ type: 'image', id: images[0].id }];
        majBarreDocument(); updateQuickMenu(); draw();
        return { avant, enPlein, avecBarres, rendu };
    });
    r.egal('hors projection, le menu de l\'objet est là',
        enProjection.avant, true);
    r.egal('mais en projection il s\'efface : une seule barre au bas de l\'écran',
        { etat: enProjection.enPlein.etat, menu: enProjection.enPlein.menu,
          barre: enProjection.enPlein.barre },
        { etat: 1, menu: false, barre: true });
    r.egal('y compris quand on rend les outils par-dessus la page',
        enProjection.avecBarres, false);
    r.egal('et il revient dès qu\'on sort du plein écran', enProjection.rendu, true);

    // ELLE SE SIGNALE QUAND ELLE CHANGE DE PLACE. « Parfois la toolbar du pdf
    // va à un autre endroit pour ne pas se faire écraser, mais on la cherche
    // du coup. » Elle passe du haut au bas en plein écran, se met debout, se
    // range sous un tiroir qui s'ouvre : à chaque fois elle réapparaît
    // ailleurs, sans rien dire.
    const signal = await page.evaluate(async () => {
        const barre = document.getElementById('bar-document');
        images.length = 0; selectedItems = [];
        images.push({ id: nextId++, x: 200, y: 150, w: 400, h: 500, z: globalZ++, nomFichier: 'doc.pdf' });
        selectedItems = [{ type: 'image', id: images[0].id }];
        majBarreDocument();
        await new Promise(r => setTimeout(r, 60));
        const haut = document.getElementById('bar-plugins');
        if (!haut.classList.contains('closed')) togglePluginDrawer();
        majBarreDocument();
        await new Promise(r => setTimeout(r, 60));
        barre.classList.remove('se-signale');
        const auRepos = barre.classList.contains('se-signale');
        const placeAvant = barre.style.top;

        // LE TIROIR DU HAUT est désormais la seule chose qui la déplace : il
        // vient occuper sa place, elle se gare dessous. C'est là qu'on la perd.
        togglePluginDrawer();
        majBarreDocument();
        await new Promise(r => setTimeout(r, 60));
        const apresLeSaut = { signale: barre.classList.contains('se-signale'),
                              bougee: barre.style.top !== placeAvant };

        // Et un second placement AU MÊME ENDROIT ne clignote pas pour rien.
        barre.classList.remove('se-signale');
        majBarreDocument();
        await new Promise(r => setTimeout(r, 60));
        const surPlace = barre.classList.contains('se-signale');

        togglePluginDrawer();
        await new Promise(r => setTimeout(r, 60));
        // On laisse le document en place : le bloc suivant compte dessus.
        majBarreDocument(); draw();
        return { auRepos, apresLeSaut, surPlace };
    });
    r.verifie('la barre du document se signale quand elle change de place',
        signal.apresLeSaut.bougee && signal.apresLeSaut.signale, JSON.stringify(signal));
    r.verifie('mais elle ne clignote pas quand elle reste où elle est',
        signal.auRepos === false && signal.surPlace === false, JSON.stringify(signal));
    // QUATRE FOIS, ET NON UNE : « une fois c'est trop peu ». Le temps de
    // tourner la tête vers la classe et de revenir, le halo était déjà passé.
    const clignote = await page.evaluate(() => {
        const b = document.getElementById('bar-document');
        b.classList.add('se-signale');
        const n = getComputedStyle(b).animationIterationCount;
        b.classList.remove('se-signale');
        return n;
    });
    r.verifie('et il clignote quatre fois, pas une', Number(clignote) >= 4, String(clignote));

    // ET LE DOCUMENT LÂCHÉ NE SE RÉVEILLE PAS. « Le pdf n'est plus sélectionné,
    // mais lorsque j'appuie sur l'outil Texte dans la barre de gauche, sa barre
    // revient. » Le souvenir du document annoté ne s'effaçait jamais : repris
    // l'outil, la barre revenait pour un document que plus personne ne tenait.
    const lache = await page.evaluate(async () => {
        images.length = 0; selectedItems = []; setMode('pointer');
        images.push({ id: nextId++, x: 200, y: 150, w: 400, h: 500, z: globalZ++, nomFichier: 'doc.pdf' });
        selectedItems = [{ type: 'image', id: images[0].id }];
        majBarreDocument();
        // On prend le crayon EN TENANT le document : la barre doit rester.
        setMode('freehand'); docEnAnnotation = images[0].id; majBarreDocument();
        await new Promise(r => setTimeout(r, 80));
        const enTenant = document.getElementById('bar-document').classList.contains('ctx-document');
        // On lâche le document, puis on reprend l'outil Texte à la barre de gauche.
        selectedItems = []; setMode('pointer'); majBarreDocument();
        await new Promise(r => setTimeout(r, 80));
        const lachee = document.getElementById('bar-document').classList.contains('ctx-document');
        setMode('text'); majBarreDocument();
        await new Promise(r => setTimeout(r, 80));
        const apresLOutil = document.getElementById('bar-document').classList.contains('ctx-document');
        setMode('pointer');
        selectedItems = [{ type: 'image', id: images[0].id }];
        majBarreDocument(); draw();
        return { enTenant, lachee, apresLOutil, souvenir: docEnAnnotation };
    });
    r.verifie('le crayon pris EN TENANT le document garde sa barre', lache.enTenant,
        JSON.stringify(lache));
    r.egal('le document lâché, sa barre s\'en va — et l\'outil Texte ne la rappelle pas',
        { lachee: lache.lachee, apresLOutil: lache.apresLOutil, souvenir: lache.souvenir },
        { lachee: false, apresLOutil: false, souvenir: null });

    // CE QUI A DÉMÉNAGÉ AGIT VRAIMENT. Un réglage qui a changé de meuble et
    // ne fait plus rien est pire que celui qu'on a déplacé.
    const voletAgit = await page.evaluate(async () => {
        const o = images[0];
        o.z = 5; o.opacity = 1;
        voletOuvert = true; majLeVolet(); majReglagesDuVolet();
        await new Promise(r => setTimeout(r, 200));
        const zAvant = o.z;
        document.getElementById('dv-devant').click();
        const devant = o.z > zAvant;
        document.getElementById('dv-derriere').click();
        const derriere = o.z < zAvant;

        // ET PENDANT QU'ON ANNOTE, la sélection est VIDE — c'est la page tenue
        // par la barre qui compte. La pile agit sur la sélection : sans rendre
        // le document en main le temps du clic, le réglage ne touchait rien.
        // Dans cet ordre-là, comme le fait « annoterLeDocument » : l'outil
        // d'abord, le souvenir ensuite — car prendre un outil SANS document en
        // main efface justement ce souvenir.
        selectedItems = [];
        setMode('freehand');
        docEnAnnotation = o.id;
        o.z = 5;
        document.getElementById('dv-devant').click();
        const enAnnotant = o.z > 5;
        docEnAnnotation = null; setMode('pointer');
        selectedItems = [{ type: 'image', id: o.id }];

        // Et l'opacité : on rend la page transparente pour écrire par-dessus.
        const c = document.getElementById('dv-opacite');
        c.value = '0.4';
        c.dispatchEvent(new Event('input', { bubbles: true }));
        const opacite = o.opacity;
        // Le curseur dit la sienne quand on rouvre le volet sur cette page.
        o.opacity = 0.7; majReglagesDuVolet();
        const relu = parseFloat(c.value);
        o.opacity = 1; c.value = '1';
        voletOuvert = false; majLeVolet();
        images.length = 0; selectedItems = []; majBarreDocument(); draw();
        return { devant, derriere, enAnnotant, opacite, relu };
    });
    r.verifie('« Mettre devant » et « Mettre derrière » agissent depuis le volet',
        voletAgit.devant && voletAgit.derriere, JSON.stringify(voletAgit));
    r.verifie('y compris pendant qu\'on annote la page, sélection vide',
        voletAgit.enAnnotant, JSON.stringify(voletAgit));
    r.egal('et l\'opacité de la page s\'y règle, et s\'y relit',
        { pose: voletAgit.opacite, relu: voletAgit.relu }, { pose: 0.4, relu: 0.7 });

    // =========================================================================
    // PRENDRE UN OUTIL RANGE LES CISEAUX
    // Le découpage accapare le geste sur le document : tant qu'il est armé, le
    // clic taille un morceau au lieu de dessiner. On prenait le crayon, on
    // croyait dessiner, et l'on découpait — rien ne disait qu'il fallait
    // d'abord ressortir par Échap.
    // =========================================================================
    const ciseaux = await page.evaluate(() => {
        images.length = 0; selectedItems = []; panX = 0; panY = 0; zoom = 1;
        setMode('pointer');
        images.push({ id: nextId++, x: 200, y: 150, w: 400, h: 500, z: globalZ++, nomFichier: 'doc.pdf' });
        selectedItems = [{ type: 'image', id: images[0].id }];
        majBarreDocument();
        basculerLaDecoupe(true);
        const arme = decoupeActive;
        // Un morceau pris ne désarme PAS : on découpe rarement un seul exercice.
        prendreUnMorceau(images[0], { x: 220, y: 180, l: 150, h: 120 }, true);
        const apresUnMorceau = decoupeActive;
        // Mais prendre un outil, si.
        setMode('freehand');
        const apresLeCrayon = decoupeActive;
        // La retouche des zones accapare le même geste, et se range pareil.
        basculerEditionDesZones(true);
        const zonesArmees = zonesEdition;
        setMode('text');
        const zonesApres = zonesEdition;
        setMode('pointer');
        if (typeof viderLeTiroirDesMorceaux === 'function') viderLeTiroirDesMorceaux();
        images.length = 0; selectedItems = []; majBarreDocument(); draw();
        return { arme, apresUnMorceau, apresLeCrayon, zonesArmees, zonesApres };
    });
    r.verifie('les ciseaux restent armés d\'un morceau à l\'autre',
        ciseaux.arme === true && ciseaux.apresUnMorceau === true, JSON.stringify(ciseaux));
    r.verifie('mais prendre le crayon les range : on dessine, on ne découpe plus',
        ciseaux.apresLeCrayon === false, JSON.stringify(ciseaux));
    r.verifie('et la retouche des zones se range de la même façon',
        ciseaux.zonesArmees === true && ciseaux.zonesApres === false, JSON.stringify(ciseaux));

    // =========================================================================
    // ROGNER EST UN MODE QU'ON ALLUME, PAS UN ÉTAT CACHÉ
    // Un document arrivait EN ROGNAGE sans que rien ne le dise : ses poignées
    // ne redimensionnaient donc pas, et rien à l'écran ne l'expliquait. Il se
    // conduit maintenant comme tout le reste, et le bouton ✂ fait le mode.
    // =========================================================================
    const octetsPdf = Array.from(petitPdf());
    // LA VUE REMONTE, UNE FOIS LE DOCUMENT POSÉ. Au milieu de l'écran, son coin
    // bas-droit tombe DERRIÈRE LE TIROIR DU BAS, qui court sur toute la
    // largeur : le clic va au tiroir, et la poignée ne bouge pas. C'est un
    // piège de mesure, pas un défaut du tableau — mais il tenait à trois pixels
    // près, et le moindre bouton ajouté au tiroir le faisait basculer. On
    // remonte donc la vue APRÈS la pose, pour ne rien changer à l'endroit où le
    // document atterrit.
    const poserLeDoc = () => page.evaluate(async ({ octets }) => {
        panX = 0; panY = 0; zoom = 1; images.length = 0;
        await poserPdfFeuilletable(new File([new Uint8Array(octets)], 'cours.pdf', { type: 'application/pdf' }));
        await new Promise(res => setTimeout(res, 1200));
        setMode('pointer'); selectObject({ type: 'image', id: images[0].id }); majBarreDocument();
        panY = -160; draw();
        const d = images[0];
        return { x: d.x, y: d.y, w: d.w, h: d.h, cw: d.cw, ch: d.ch, rognage: d.isCropping === true };
    }, { octets: octetsPdf });
    const tailleDoc = () => page.evaluate(() => {
        const d = images[0];
        return {
            x: Math.round(d.x), y: Math.round(d.y), w: Math.round(d.w), h: Math.round(d.h),
            cx: Math.round(d.cx), cy: Math.round(d.cy), cw: Math.round(d.cw), ch: Math.round(d.ch)
        };
    });
    // ON DONNE LA POIGNÉE EN COORDONNÉES DU TABLEAU, et la souris s'y rend.
    // Elles se confondaient tant que la vue était à l'origine ; on la remonte
    // maintenant (voir « poserLeDoc »), et la conversion doit être faite.
    const tirerLaPoignee = async (lx, ly, ddx, ddy) => {
        const p = await page.evaluate(([x, y]) => ({ x: panX + x * zoom, y: panY + y * zoom }), [lx, ly]);
        await page.mouse.move(p.x, p.y); await page.mouse.down();
        await page.mouse.move(p.x + ddx, p.y + ddy, { steps: 10 }); await page.mouse.up();
        await page.waitForTimeout(150);
    };

    let doc = await poserLeDoc();
    r.verifie('un document posé se redimensionne, il n\'est pas en rognage', !doc.rognage);

    await tirerLaPoignee(doc.x + doc.w, doc.y + doc.h, 120, 40);
    const agrandi = await tailleDoc();
    r.verifie('le coin agrandit sans déformer',
        agrandi.w > doc.w + 50 && Math.abs(agrandi.w / agrandi.h - doc.w / doc.h) < 0.01,
        `${doc.w}x${doc.h} → ${agrandi.w}x${agrandi.h}`);
    // LE ROGNAGE NE SE MESURE PAS EN PIXELS DE L'IMAGE RENDUE. Ils changent
    // d'eux-mêmes quand la page s'affine — 1412 × 1059 devient 1652 × 1239,
    // c'est le MÊME rectangle rendu plus fin — et depuis que le dessin demande
    // l'affinage dès que la vue bouge, cela arrive ici. Ce qui dit qu'on n'a
    // rien coupé, c'est que le cadrage part du coin et garde la forme.
    r.verifie('et il ne rogne rien au passage',
        agrandi.cx === 0 && agrandi.cy === 0
        && Math.abs(agrandi.cw / agrandi.ch - doc.cw / doc.ch) < 0.01,
        JSON.stringify({ avant: { cw: doc.cw, ch: doc.ch },
                         apres: { cx: agrandi.cx, cy: agrandi.cy,
                                  cw: agrandi.cw, ch: agrandi.ch } }));

    doc = await poserLeDoc();
    await tirerLaPoignee(doc.x + doc.w, doc.y + doc.h / 2, 200, 0);
    const deforme = await tailleDoc();
    r.verifie('le côté seul déforme : la largeur change, la hauteur non',
        deforme.w > doc.w + 100 && deforme.h === doc.h,
        `${doc.w}x${doc.h} → ${deforme.w}x${deforme.h}`);

    // --- Le bouton ✂, dans la barre, allume le mode ---
    doc = await poserLeDoc();
    const boutonRogner = await page.evaluate(() => {
        const e = document.getElementById('doc-rogner');
        const b = e.getBoundingClientRect();
        return { visible: b.width > 0 && b.height > 0, actif: e.classList.contains('actif') };
    });
    r.verifie('le ✂ est dans la barre, éteint', boutonRogner.visible && !boutonRogner.actif,
        JSON.stringify(boutonRogner));

    await page.click('#doc-rogner');
    await page.waitForTimeout(200);
    const allume = await page.evaluate(() => ({
        rognage: images[0].isCropping === true,
        ratioLocked: images[0].ratioLocked,
        boutonActif: document.getElementById('doc-rogner').classList.contains('actif')
    }));
    r.egal('cliquer le ✂ entre en rognage, et le bouton s\'allume',
        allume, { rognage: true, ratioLocked: false, boutonActif: true });

    await tirerLaPoignee(doc.x + doc.w, doc.y + doc.h, -150, -100);
    const rogne = await tailleDoc();
    r.verifie('en rognage, le coin referme le cadrage',
        rogne.cw < doc.cw - 50 && rogne.ch < doc.ch - 50,
        `cadrage ${doc.cw}x${doc.ch} → ${rogne.cw}x${rogne.ch}`);

    // Tiré très au-delà des bords, le cadrage s'arrête à la page entière
    await tirerLaPoignee(rogne.x + rogne.w, rogne.y + rogne.h, 500, 500);
    const borne = await tailleDoc();
    r.egal('tiré bien au-delà, il s\'arrête à la page entière',
        { cx: borne.cx, cy: borne.cy, cw: borne.cw, ch: borne.ch, w: borne.w, h: borne.h },
        { cx: 0, cy: 0, cw: doc.cw, ch: doc.ch, w: doc.w, h: doc.h });

    // Le bord gauche aussi : sans bornage côté par côté, il filait vers la gauche
    await tirerLaPoignee(borne.x, borne.y + borne.h / 2, -400, 0);
    const borneGauche = await tailleDoc();
    r.egal('le bord gauche s\'arrête lui aussi, sans déplacer le document',
        { x: borneGauche.x, w: borneGauche.w, cx: borneGauche.cx, cw: borneGauche.cw },
        { x: doc.x, w: doc.w, cx: 0, cw: doc.cw });

    // --- On le VOIT : la page entière en fantôme, des équerres orange ---
    await tirerLaPoignee(borneGauche.x + borneGauche.w, borneGauche.y + borneGauche.h, -200, -150);
    const vu = await page.evaluate(() => {
        const compter = () => {
            const c = document.getElementById('board');
            const g = c.getContext('2d');
            const d = g.getImageData(0, 0, c.width, c.height).data;
            let orange = 0;
            for (let i = 0; i < d.length; i += 4) {
                // l'orange du rognage : beaucoup de rouge, du vert moyen, peu de bleu
                if (d[i + 3] > 40 && d[i] > 200 && d[i + 1] > 80 && d[i + 1] < 190 && d[i + 2] < 90) orange++;
            }
            return orange;
        };
        draw();
        const enRognage = compter();
        basculerLeRognage(images[0], false);
        draw();
        const sorti = compter();
        basculerLeRognage(images[0], true);
        draw();
        return { enRognage, sorti };
    });
    r.verifie('le rognage se voit à l\'écran, et cesse de se voir quand on en sort',
        vu.enRognage > 300 && vu.sorti < vu.enRognage / 4,
        `${vu.enRognage} points orange en rognage, ${vu.sorti} hors rognage`);

    // --- Échap en sort, et rend les proportions ---
    await page.evaluate(() => document.getElementById('board').focus());
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    r.egal('Échap termine le rognage et rend les proportions',
        await page.evaluate(() => ({ rognage: images[0].isCropping === true, ratioLocked: images[0].ratioLocked })),
        { rognage: false, ratioLocked: true });

    // Une image ordinaire, elle, n'a pas changé de comportement.
    const ordinaire = await page.evaluate(async () => {
        images.length = 0;
        const src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
            '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><rect width="200" height="100" fill="#39c"/></svg>');
        const im = new Image(); im.src = src; imageCache[src] = im;
        await new Promise(res => { im.onload = res; im.onerror = res; });
        images.push({ id: nextId++, x: 200, y: 200, w: 200, h: 100, cx: 0, cy: 0, cw: 200, ch: 100, src, z: globalZ++ });
        setMode('pointer'); selectObject({ type: 'image', id: images[0].id }); draw();
        return { x: 200, y: 200, w: 200, h: 100 };
    });
    await tirerLaPoignee(ordinaire.x + ordinaire.w, ordinaire.y + ordinaire.h, 100, 50);
    const apresOrdinaire = await tailleDoc();
    r.egal('une image ordinaire garde son redimensionnement proportionnel',
        { w: apresOrdinaire.w, h: apresOrdinaire.h }, { w: 300, h: 150 });

    // =========================================================================
    // LES RÉGLAGES DE LA PAGE RESTENT ATTEIGNABLES SANS PAGINATION
    // Le bouton du volet était rangé DANS le groupe des pages. Un scan, ou un
    // PDF rouvert d'un tableau enregistré, n'en a pas : le bouton partait avec
    // elles, et rogner, proportions et quadrillage devenaient introuvables.
    // =========================================================================
    const visibles = () => page.evaluate(() => {
        const visible = el => { if (!el) return false; const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0; };
        return {
            voletBtn: visible(document.getElementById('doc-volet-btn')),
            pagination: visible(document.getElementById('doc-prec'))
        };
    });
    const ouvrirLeVolet = async () => {
        // Un bouton absent doit se lire dans la ligne qui le concerne, pas
        // faire attendre trente secondes puis emporter toute la suite.
        if (!(await visibles()).voletBtn) return { volet: false, reglages: [], recherche: false, liste: false };
        await page.click('#doc-volet-btn');
        await page.waitForTimeout(350);
        return page.evaluate(() => {
            const visible = el => { if (!el) return false; const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0; };
            return {
                volet: visible(document.getElementById('doc-volet')),
                reglages: Array.from(document.querySelectorAll('.dv-reglage')).filter(visible).map(b => b.id),
                recherche: visible(document.getElementById('dv-chercher')),
                liste: visible(document.getElementById('dv-liste'))
            };
        });
    };
    const fermerLeVolet = () => page.evaluate(() => { voletOuvert = false; majLeVolet(); });

    await poserLeDoc();
    let etatBarre = await visibles();
    let ouvert = await ouvrirLeVolet();
    r.verifie('un PDF feuilletable montre sa pagination ET le bouton du volet',
        etatBarre.voletBtn && etatBarre.pagination, JSON.stringify(etatBarre));
    // SIX RÉGLAGES, et non plus trois : la pile et l'opacité sont arrivées de
    // la barre de style, qui s'efface désormais quand on tient un document —
    // il en paraissait trois empilées par-dessus la page.
    r.egal('son volet porte ses réglages, avec la recherche et les vignettes',
        { r: ouvert.reglages, ch: ouvert.recherche, li: ouvert.liste },
        { r: ['dv-rogner', 'dv-proportions', 'dv-grille', 'dv-devant', 'dv-derriere', 'dv-opacite-boite'],
          ch: true, li: true });
    await fermerLeVolet();

    // Un PDF rouvert d'un tableau enregistré : la pagination n'existe plus.
    await page.evaluate(() => { documentsPdf.clear(); majBarreDocument(); });
    etatBarre = await visibles();
    ouvert = await ouvrirLeVolet();
    r.verifie('sans pagination, le bouton du volet reste',
        etatBarre.voletBtn && !etatBarre.pagination, JSON.stringify(etatBarre));
    r.egal('et ses réglages sont là, la liste des pages en moins',
        { r: ouvert.reglages, ch: ouvert.recherche, li: ouvert.liste },
        { r: ['dv-rogner', 'dv-proportions', 'dv-grille', 'dv-devant', 'dv-derriere', 'dv-opacite-boite'],
          ch: false, li: false });
    await fermerLeVolet();

    // Un scan importé : ni pages ni recherche, mais les mêmes réglages.
    await page.evaluate(async () => {
        images.length = 0;
        const src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
            '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400"><rect width="300" height="400" fill="#eee"/></svg>');
        const im = new Image(); im.src = src; imageCache[src] = im;
        await new Promise(res => { im.onload = res; im.onerror = res; });
        images.push({ id: nextId++, x: 100, y: 100, w: 300, h: 400, cx: 0, cy: 0, cw: 300, ch: 400, src, z: globalZ++, isCropping: true, ratioLocked: false });
        setMode('pointer'); selectObject({ type: 'image', id: images[0].id }); majBarreDocument(); draw();
    });
    etatBarre = await visibles();
    ouvert = await ouvrirLeVolet();
    r.verifie('un scan importé donne accès au volet, lui aussi', etatBarre.voletBtn, JSON.stringify(etatBarre));
    r.egal('avec les mêmes réglages', ouvert.reglages,
        ['dv-rogner', 'dv-proportions', 'dv-grille', 'dv-devant', 'dv-derriere', 'dv-opacite-boite']);

    if (ouvert.reglages.includes('dv-proportions')) {
        await page.click('#dv-proportions');
        await page.waitForTimeout(150);
    }
    r.egal('et le réglage agit vraiment sur le document tenu',
        await page.evaluate(() => images[0].ratioLocked), true);
    // On le referme, comme après les deux cas précédents. Resté ouvert, il se
    // rouvrait sur chaque document posé plus loin — et la colonne, qui s'en
    // écarte désormais, venait se mettre là où l'on pose le cache blanc.
    await fermerLeVolet();

    await page.evaluate(() => { images.length = 0; selectedItems = []; majBarreDocument(); draw(); });
    await page.waitForTimeout(200);
    r.verifie('rien de tenu : le bouton du volet s\'en va',
        !(await visibles()).voletBtn);

    // =====================================================================
    // PRENDRE UN MORCEAU
    // Deux exercices côte à côte, pris dans le même poly : il fallait
    // dupliquer le document, rogner chaque copie, aligner à l'œil. On trace un
    // rectangle, le morceau se pose à côté.
    // =====================================================================
    const morceaux = await page.evaluate(async ({ octets }) => {
        panX = 0; panY = 0; zoom = 1; images.length = 0;
        morceauxEnAttente = []; majLeTiroirDesMorceaux();
        await poserPdfFeuilletable(new File([new Uint8Array(octets)], 'poly.pdf', { type: 'application/pdf' }));
        await new Promise(r => setTimeout(r, 900));
        const doc = images[0];
        selectedItems = [{ type: 'image', id: doc.id }];
        majBarreDocument();
        const boutonAvant = getComputedStyle(document.getElementById('doc-decouper')).display;
        const tiroirAvant = document.getElementById('bande-morceaux').hidden;

        basculerLaDecoupe(true);
        const allume = document.getElementById('doc-decouper').classList.contains('actif');

        const tracer = (part) => {
            const r = { x: doc.x + doc.w * part.x, y: doc.y + doc.h * part.y,
                        l: doc.w * part.l, h: doc.h * part.h };
            decoupeGeste = { obj: doc, debut: { x: r.x, y: r.y }, rect: r };
            return finirGesteDeDecoupe();
        };
        const m1 = tracer({ x: 0.08, y: 0.10, l: 0.80, h: 0.22 });
        const m2 = tracer({ x: 0.08, y: 0.45, l: 0.80, h: 0.20 });

        // Un simple clic ne fabrique rien
        decoupeGeste = { obj: doc, debut: { x: doc.x + 10, y: doc.y + 10 },
                         rect: { x: doc.x + 10, y: doc.y + 10, l: 1, h: 1 } };
        const rien = finirGesteDeDecoupe();

        // Ni un frôlement sur un tableau très dézoomé : soixante unités de plan
        // n'y font que neuf pixels sous le doigt, ce n'est pas un rectangle.
        const zoomAvant = zoom;
        zoom = 0.15;
        decoupeGeste = { obj: doc, debut: { x: doc.x + 10, y: doc.y + 10 },
                         rect: { x: doc.x + 10, y: doc.y + 10, l: 60, h: 60 } };
        const frolement = finirGesteDeDecoupe();
        zoom = zoomAvant;

        basculerLaDecoupe(false);
        return {
            boutonAvant, allume, tiroirAvant,
            eteint: !document.getElementById('doc-decouper').classList.contains('actif'),
            // LE TABLEAU N'A PAS BOUGÉ : les morceaux sont au tiroir.
            surLeTableau: images.length,
            auTiroir: morceauxEnAttente.length,
            tiroirVisible: !document.getElementById('bande-morceaux').hidden,
            compte: document.getElementById('bm-compte').textContent,
            vignettes: document.querySelectorAll('#bm-rail .bm-vignette').length,
            rien: !!rien, frolement: !!frolement,
            memeSource: !!(m1 && m2 && m1.src === doc.src),
            cadrages: !!(m1 && m2 && Math.round(m1.cy) !== Math.round(m2.cy)),
            partiel: !!(m1 && m1.cw < doc.cw && m1.ch < doc.ch),
            provenance: m1 && { nom: m1.nom, page: m1.page },
            docIntact: { w: Math.round(doc.w), cw: Math.round(doc.cw) }
        };
    }, { octets: pdf });
    r.verifie('le bouton Découper paraît sur un document tenu',
        morceaux.boutonAvant !== 'none', String(morceaux.boutonAvant));
    r.egal('il s\'allume et s\'éteint', { allume: morceaux.allume, eteint: morceaux.eteint },
        { allume: true, eteint: true });
    r.egal('le tiroir ne paraît que lorsqu\'il a quelque chose dedans',
        { avant: morceaux.tiroirAvant, apres: morceaux.tiroirVisible }, { avant: true, apres: true });
    r.egal('deux rectangles tracés vont au tiroir, pas sur le tableau',
        { tableau: morceaux.surLeTableau, tiroir: morceaux.auTiroir }, { tableau: 1, tiroir: 2 });
    r.egal('et le tiroir les montre et les compte',
        { compte: morceaux.compte, vignettes: morceaux.vignettes }, { compte: '2', vignettes: 2 });
    r.egal('un simple clic ne fabrique rien', morceaux.rien, false);
    r.egal('ni un frôlement sur un tableau dézoomé', morceaux.frolement, false);
    r.verifie('un morceau montre la même page, cadrée autrement',
        morceaux.memeSource && morceaux.cadrages && morceaux.partiel, JSON.stringify(morceaux));
    r.egal('le morceau sait de quel fichier et de quelle page il vient',
        morceaux.provenance, { nom: 'poly.pdf', page: 1 });
    r.verifie('le document source n\'a pas bougé',
        morceaux.docIntact.w > 0 && morceaux.docIntact.cw > 0, JSON.stringify(morceaux.docIntact));

    // SORTIR DU TIROIR : on lâche le morceau là où on le veut.
    const sortieDuTiroir = await page.evaluate(async () => {
        const avant = { tableau: images.length, tiroir: morceauxEnAttente.length };
        const m = morceauxEnAttente[0];
        if (!m) return { vide: true, avant, apres: avant, centre: null, memeCadrage: false, estUnMorceau: false };
        const pose = poserLeMorceau(m, { x: 500, y: 400 });
        return {
            avant,
            apres: { tableau: images.length, tiroir: morceauxEnAttente.length },
            centre: { x: Math.round(pose.x + pose.w / 2), y: Math.round(pose.y + pose.h / 2) },
            memeCadrage: pose.cx === m.cx && pose.cw === m.cw,
            estUnMorceau: pose.pluginData.id === 'morceau'
        };
    });
    r.egal('sortir un morceau le retire du tiroir et le pose sur le tableau',
        { tableau: sortieDuTiroir.apres.tableau, tiroir: sortieDuTiroir.apres.tiroir },
        { tableau: sortieDuTiroir.avant.tableau + 1, tiroir: sortieDuTiroir.avant.tiroir - 1 });
    r.egal('il se pose là où on le lâche', sortieDuTiroir.centre, { x: 500, y: 400 });
    r.verifie('avec le cadrage qu\'on lui a découpé',
        sortieDuTiroir.memeCadrage && sortieDuTiroir.estUnMorceau, JSON.stringify(sortieDuTiroir));

    // « TOUT POSER » : les exercices étalés, aussi grands que la place le
    // permet — c'est tout l'intérêt, un exercice au quart de sa page ne se lit
    // pas depuis le fond de la classe.
    const rangee = await page.evaluate(async () => {
        // « Poser » envoie les exercices sur leur page : le document est resté
        // sur la sienne, et l'on y revient avant de s'en servir — c'est le
        // geste de l'enseignant, par la vignette de retour ou Page↑.
        const surSaPage = chercherImageDansLesPages(o => o.pluginData && o.pluginData.id === 'pdfDoc');
        if (surSaPage && surSaPage.pageDuTableau !== currentPageIndex) loadPage(surSaPage.pageDuTableau);
        const doc = images.find(o => o.pluginData && o.pluginData.id === 'pdfDoc');
        // On repart d'un tiroir vide : ce qui restait du bloc précédent
        // fausserait le compte.
        morceauxEnAttente = []; majLeTiroirDesMorceaux();
        basculerLaDecoupe(true);
        [0.05, 0.35, 0.65].forEach(p => {
            const r = { x: doc.x + doc.w * 0.1, y: doc.y + doc.h * p, l: doc.w * 0.25, h: doc.h * 0.2 };
            decoupeGeste = { obj: doc, debut: { x: r.x, y: r.y }, rect: r };
            finirGesteDeDecoupe();
        });
        basculerLaDecoupe(false);
        const tailleDOrigine = morceauxEnAttente.map(m => m.w);
        const combien = poserTousLesMorceaux();
        // On compte SUR LA PAGE OÙ ILS SONT ALLÉS : « Poser » les envoie sur la
        // page des exercices, et l'on y est désormais.
        const ajoutes = images.filter(o => o.pluginData && o.pluginData.id === 'morceau').length;
        const poses = images.filter(o => o.pluginData && o.pluginData.id === 'morceau').slice(-3);
        if (poses.length < 3) return { manque: true };

        // Le cadre visible, en coordonnées du tableau.
        const cadre = { x1: (0 - panX) / zoom, y1: (0 - panY) / zoom,
                        x2: (window.innerWidth - panX) / zoom, y2: (window.innerHeight - panY) / zoom };
        let croise = false;
        for (let i = 0; i < poses.length; i++) for (let j = i + 1; j < poses.length; j++) {
            const a = poses[i], b = poses[j];
            if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) croise = true;
        }
        const dedans = poses.every(o => o.x >= cadre.x1 - 1 && o.y >= cadre.y1 - 1
            && o.x + o.w <= cadre.x2 + 1 && o.y + o.h <= cadre.y2 + 1);
        const boite = {
            x1: Math.min(...poses.map(o => o.x)), y1: Math.min(...poses.map(o => o.y)),
            x2: Math.max(...poses.map(o => o.x + o.w)), y2: Math.max(...poses.map(o => o.y + o.h))
        };
        return {
            combien, ajoutes,
            tiroirVide: morceauxEnAttente.length === 0,
            cache: document.getElementById('bande-morceaux').hidden,
            croise, dedans,
            // Ils ont bien grandi, et tous du même facteur : deux exercices
            // d'une même page gardent leur taille l'un par rapport à l'autre.
            agrandis: poses.every((o, i) => o.w > tailleDOrigine[i] * 1.05),
            memeFacteur: (() => {
                const f = poses.map((o, i) => o.w / tailleDOrigine[i]);
                return Math.max(...f) - Math.min(...f) < 0.01;
            })(),
            // « Le plus de place possible » : une des deux dimensions est prise
            // presque entièrement, sinon on pouvait encore agrandir.
            remplit: Math.max((boite.x2 - boite.x1) / (cadre.x2 - cadre.x1),
                              (boite.y2 - boite.y1) / (cadre.y2 - cadre.y1)),
            // …sauf quand le plafond d'agrandissement s'y oppose : un exercice
            // ne dépasse pas TROIS FOIS sa taille imprimée. Depuis qu'un
            // document mesure sa vraie taille — une A4 fait 29,7 cm sur le
            // tableau —, ce plafond veut enfin dire quelque chose : avant, il
            // se comptait à partir d'une page rétrécie pour tenir dans
            // l'écran, et dépendait donc de la taille de la fenêtre.
            auPlafond: Math.max(...poses.map((o, i) => o.w / tailleDOrigine[i])) >= MORCEAU_AGRANDI_MAX - 0.001
        };
    });
    r.egal('« tout poser » vide le tiroir sur le tableau',
        { combien: rangee.combien, ajoutes: rangee.ajoutes, vide: rangee.tiroirVide, cache: rangee.cache },
        { combien: 3, ajoutes: 3, vide: true, cache: true });
    r.verifie('aucun morceau n\'en recouvre un autre, et tous tiennent dans l\'écran',
        rangee.croise === false && rangee.dedans === true, JSON.stringify(rangee));
    r.verifie('ils sont agrandis, tous du même facteur',
        rangee.agrandis && rangee.memeFacteur, JSON.stringify(rangee));
    r.verifie('et la place est prise, sauf à buter sur les trois fois la taille imprimée',
        rangee.remplit > 0.9 || rangee.auPlafond, JSON.stringify(rangee));

    // ILS NE TOMBENT PAS SUR LE DOCUMENT — ILS NE SONT MÊME PLUS SUR SA PAGE.
    // C'est le défaut qu'on m'a signalé deux fois : « Tout poser » remplissait
    // l'ÉCRAN, c'est-à-dire la place exacte du document qu'on venait de
    // découper, et les morceaux se posaient dessus. On les rangeait alors à
    // côté, ce qui ne tenait que tant qu'on ne recoupait pas : « si je recoupe
    // des nouveaux bouts sur le PDF, ça écrase la page des bouts précédents ».
    // Ils vont maintenant sur la page des exercices, celle-là même où part un
    // morceau sorti sans viser, et le document reste seul sur la sienne.
    const aCote = await page.evaluate(async () => {
        // « Poser » envoie les exercices sur leur page : le document est resté
        // sur la sienne, et l'on y revient avant de s'en servir — c'est le
        // geste de l'enseignant, par la vignette de retour ou Page↑.
        const surSaPage = chercherImageDansLesPages(o => o.pluginData && o.pluginData.id === 'pdfDoc');
        if (surSaPage && surSaPage.pageDuTableau !== currentPageIndex) loadPage(surSaPage.pageDuTableau);
        const doc = images.find(o => o.pluginData && o.pluginData.id === 'pdfDoc');
        // On repart d'un tableau qui ne contient QUE le document.
        images.length = 0; images.push(doc);
        morceauxEnAttente = []; majLeTiroirDesMorceaux();
        basculerLaDecoupe(true);
        [0.1, 0.4, 0.7].forEach(p => {
            const r = { x: doc.x + doc.w * 0.1, y: doc.y + doc.h * p, l: doc.w * 0.3, h: doc.h * 0.2 };
            decoupeGeste = { obj: doc, debut: { x: r.x, y: r.y }, rect: r };
            finirGesteDeDecoupe();
        });
        basculerLaDecoupe(false);
        const pageDuDocument = currentPageIndex;
        poserTousLesMorceaux();
        const poses = images.filter(o => o.pluginData && o.pluginData.id === 'morceau');
        if (poses.length < 3) return { manque: true };
        // ET ON LES VOIT : la vue est allée les chercher.
        const cadre = { x1: (0 - panX) / zoom, y1: (0 - panY) / zoom,
                        x2: (window.innerWidth - panX) / zoom, y2: (window.innerHeight - panY) / zoom };
        const visibles = poses.every(o => o.x >= cadre.x1 - 1 && o.y >= cadre.y1 - 1
            && o.x + o.w <= cadre.x2 + 1 && o.y + o.h <= cadre.y2 + 1);
        return {
            visibles,
            surLeurPage: currentPageIndex !== pageDuDocument
                && !!pages[currentPageIndex].pageDesMorceaux,
            // Le document est resté seul sur la sienne.
            documentSeul: (pages[pageDuDocument].images || [])
                .every(o => !o.pluginData || o.pluginData.id !== 'morceau'),
            // Et le lot est tenu : on peut le déplacer d'un geste.
            tenus: selectedItems.length === 3
                && selectedItems.every(it => poses.some(o => o.id === it.id))
        };
    });
    r.verifie('les morceaux ne se posent PAS sur la page du document qu\'on vient de découper',
        aCote.surLeurPage === true && aCote.documentSeul === true, JSON.stringify(aCote));
    r.verifie('et la vue va les chercher : on les voit tous',
        aCote.visibles, JSON.stringify(aCote));
    r.verifie('ils sont posés ET tenus, pour les redéplacer d\'un geste',
        aCote.tenus, JSON.stringify(aCote));

    // La disposition n'est pas décidée d'avance : trois exercices LARGES ET
    // COURTS — le cas ordinaire d'un polycopié — s'empilent, ils ne se rangent
    // pas en ligne. C'est ce qui les rend le plus gros.
    const empiles = await page.evaluate(async () => {
        // « Poser » envoie les exercices sur leur page : le document est resté
        // sur la sienne, et l'on y revient avant de s'en servir — c'est le
        // geste de l'enseignant, par la vignette de retour ou Page↑.
        const surSaPage = chercherImageDansLesPages(o => o.pluginData && o.pluginData.id === 'pdfDoc');
        if (surSaPage && surSaPage.pageDuTableau !== currentPageIndex) loadPage(surSaPage.pageDuTableau);
        const doc = images.find(o => o.pluginData && o.pluginData.id === 'pdfDoc');
        morceauxEnAttente = []; majLeTiroirDesMorceaux();
        basculerLaDecoupe(true);
        [0.05, 0.35, 0.65].forEach(p => {
            const r = { x: doc.x, y: doc.y + doc.h * p, l: doc.w, h: doc.h * 0.12 };
            decoupeGeste = { obj: doc, debut: { x: r.x, y: r.y }, rect: r };
            finirGesteDeDecoupe();
        });
        basculerLaDecoupe(false);
        poserTousLesMorceaux();
        const poses = images.filter(o => o.pluginData && o.pluginData.id === 'morceau').slice(-3);
        if (poses.length < 3) return { lignes: 0 };
        return { lignes: [...new Set(poses.map(o => Math.round(o.y)))].length,
                 colonnes: [...new Set(poses.map(o => Math.round(o.x)))].length };
    });
    r.egal('trois exercices larges et courts s\'empilent, un par ligne',
        { lignes: empiles.lignes, colonnes: empiles.colonnes }, { lignes: 3, colonnes: 1 });

    // Mais on n'agrandit pas sans fin : un timbre-poste étiré à tout l'écran
    // n'est plus lisible, il est gros.
    const timbre = await page.evaluate(async () => {
        // « Poser » envoie les exercices sur leur page : le document est resté
        // sur la sienne, et l'on y revient avant de s'en servir — c'est le
        // geste de l'enseignant, par la vignette de retour ou Page↑.
        const surSaPage = chercherImageDansLesPages(o => o.pluginData && o.pluginData.id === 'pdfDoc');
        if (surSaPage && surSaPage.pageDuTableau !== currentPageIndex) loadPage(surSaPage.pageDuTableau);
        const doc = images.find(o => o.pluginData && o.pluginData.id === 'pdfDoc');
        morceauxEnAttente = []; majLeTiroirDesMorceaux();
        basculerLaDecoupe(true);
        const r = { x: doc.x + doc.w * 0.4, y: doc.y + doc.h * 0.4, l: doc.w * 0.05, h: doc.h * 0.03 };
        decoupeGeste = { obj: doc, debut: { x: r.x, y: r.y }, rect: r };
        const m = finirGesteDeDecoupe();
        basculerLaDecoupe(false);
        if (!m) return { rate: true };
        const large = m.w;
        poserTousLesMorceaux();
        const pose = images.filter(o => o.pluginData && o.pluginData.id === 'morceau').slice(-1)[0];
        return { facteur: pose.w / large };
    });
    r.verifie('un tout petit morceau n\'est pas agrandi au-delà du net',
        timbre.facteur > 1 && timbre.facteur <= 3.001, JSON.stringify(timbre));

    // =====================================================================
    // ⌁ REPÉRER LES EXERCICES
    // Ce qui sépare deux exercices se voit : une bande de page restée blanche.
    // On la cherche, et tous les blocs partent au tiroir d'un coup.
    // =====================================================================
    const repere = await page.evaluate(async () => {
        // Une page fabriquée : trois pavés d'encre séparés par du blanc franc,
        // et à l'intérieur de chacun des lignes serrées — l'espace entre deux
        // lignes ne doit PAS passer pour une séparation.
        const c = document.createElement('canvas');
        c.width = 800; c.height = 1100;
        const g = c.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, 800, 1100);
        g.fillStyle = '#111';
        const pave = (haut) => {
            for (let i = 0; i < 6; i++) g.fillRect(80, haut + i * 22, 620, 9);
        };
        pave(90); pave(430); pave(780);
        const url = c.toDataURL('image/png');
        const img = new Image();
        await new Promise(ok => { img.onload = ok; img.src = url; });
        imageCache[url] = img;

        panX = 0; panY = 0; zoom = 1;
        images.length = 0; morceauxEnAttente = []; majLeTiroirDesMorceaux();
        const doc = { id: nextId++, x: 100, y: 60, w: 400, h: 550,
                      cx: 0, cy: 0, cw: 800, ch: 1100, src: url,
                      fileName: 'exos.png', z: globalZ++, ratioLocked: true };
        images.push(doc);
        selectedItems = [{ type: 'image', id: doc.id }];
        majBarreDocument();

        const boutonVisible = getComputedStyle(document.getElementById('doc-reperer')).display !== 'none';
        const pris = repererLesExercices();
        const blocs = morceauxEnAttente.slice().sort((a, b) => a.cy - b.cy);
        return {
            boutonVisible, pris,
            auTiroir: morceauxEnAttente.length,
            surLeTableau: images.length,
            tiroirVisible: !document.getElementById('bande-morceaux').hidden,
            // Chaque bloc tient dans sa bande de page, et n'empiète pas sur
            // la suivante.
            separes: blocs.length === 3 && blocs.every((b, i) =>
                i === 0 || b.cy > blocs[i - 1].cy + blocs[i - 1].ch),
            // Et resserré : les marges blanches de la page ne voyagent pas
            // avec l'exercice.
            resserres: blocs.every(b => b.cx > 40 && b.cx + b.cw < 760),
            hauteurs: blocs.map(b => Math.round(b.ch))
        };
    });
    r.verifie('le bouton Repérer paraît sur un document tenu', repere.boutonVisible, JSON.stringify(repere));
    r.egal('trois pavés séparés par du blanc donnent trois morceaux, au tiroir',
        { pris: repere.pris, tiroir: repere.auTiroir, tableau: repere.surLeTableau, visible: repere.tiroirVisible },
        { pris: 3, tiroir: 3, tableau: 1, visible: true });
    r.verifie('chacun tient dans sa bande, sans mordre sur la suivante',
        repere.separes, JSON.stringify(repere));
    r.verifie('et il est resserré sur l\'encre, marges de la page comprises',
        repere.resserres, JSON.stringify(repere));

    // Une page d'un seul tenant n'a rien à repérer : on le dit plutôt que de
    // ranger la page entière au tiroir.
    const unSeul = await page.evaluate(async () => {
        const c = document.createElement('canvas');
        c.width = 800; c.height = 400;
        const g = c.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, 800, 400);
        g.fillStyle = '#111';
        for (let i = 0; i < 10; i++) g.fillRect(60, 40 + i * 30, 660, 12);
        const url = c.toDataURL('image/png');
        const img = new Image();
        await new Promise(ok => { img.onload = ok; img.src = url; });
        imageCache[url] = img;
        images.length = 0; morceauxEnAttente = []; majLeTiroirDesMorceaux();
        const doc = { id: nextId++, x: 0, y: 0, w: 400, h: 200, cx: 0, cy: 0, cw: 800, ch: 400,
                      src: url, fileName: 'bloc.png', z: globalZ++ };
        images.push(doc);
        selectedItems = [{ type: 'image', id: doc.id }];
        majBarreDocument();
        const pris = repererLesExercices();
        return { pris, tiroir: morceauxEnAttente.length };
    });
    r.egal('un texte d\'un seul tenant ne part pas au tiroir',
        { pris: unSeul.pris, tiroir: unSeul.tiroir }, { pris: 0, tiroir: 0 });

    // UN POLYCOPIÉ EN COLONNES. Lu seulement en travers, il donnerait des
    // bandes contenant la moitié de deux exercices. La gouttière du milieu se
    // voit aussi bien que les blancs horizontaux : on coupe dedans.
    const colonnes = await page.evaluate(async () => {
        const c = document.createElement('canvas');
        c.width = 800; c.height = 600;
        const g = c.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, 800, 600);
        g.fillStyle = '#111';
        // Deux colonnes séparées par une gouttière franche, deux blocs chacune.
        [[60, 340], [460, 740]].forEach(([x1, x2]) => {
            [60, 380].forEach(haut => {
                for (let i = 0; i < 5; i++) g.fillRect(x1, haut + i * 26, x2 - x1, 10);
            });
        });
        const url = c.toDataURL('image/png');
        const img = new Image();
        await new Promise(ok => { img.onload = ok; img.src = url; });
        imageCache[url] = img;
        images.length = 0; morceauxEnAttente = []; majLeTiroirDesMorceaux();
        const doc = { id: nextId++, x: 0, y: 0, w: 800, h: 600, cx: 0, cy: 0, cw: 800, ch: 600,
                      src: url, fileName: 'colonnes.png', z: globalZ++ };
        images.push(doc);
        selectedItems = [{ type: 'image', id: doc.id }];
        majBarreDocument();
        const pris = repererLesExercices();
        const b = morceauxEnAttente.slice();
        return {
            pris,
            // Aucun morceau ne traverse la gouttière : ils sont d'un côté ou
            // de l'autre, jamais à cheval.
            aucunACheval: b.every(m => m.cx + m.cw <= 400 || m.cx >= 400),
            gauche: b.filter(m => m.cx < 400).length,
            droite: b.filter(m => m.cx >= 400).length
        };
    });
    r.egal('un polycopié en deux colonnes donne quatre morceaux, deux par colonne',
        { pris: colonnes.pris, gauche: colonnes.gauche, droite: colonnes.droite },
        { pris: 4, gauche: 2, droite: 2 });
    r.verifie('et aucun ne se met à cheval sur la gouttière',
        colonnes.aucunACheval, JSON.stringify(colonnes));

    // JETER UN MORCEAU : le repérage en range parfois un de trop.
    const jete = await page.evaluate(async () => {
        const doc = images[0];
        morceauxEnAttente = [];
        [0.1, 0.4, 0.7].forEach(p => {
            prendreUnMorceau(doc, { x: doc.x, y: doc.y + doc.h * p, l: doc.w * 0.8, h: doc.h * 0.2 }, true);
        });
        majLeTiroirDesMorceaux();
        const avant = morceauxEnAttente.length;
        const croix = document.querySelectorAll('#bm-rail .bm-jeter').length;
        const vise = morceauxEnAttente[1].id;
        document.querySelector(`#bm-rail .bm-jeter[data-id="${vise}"]`).click();
        return {
            avant, croix, apres: morceauxEnAttente.length,
            restants: morceauxEnAttente.map(m => m.id),
            jete: vise,
            vignettes: document.querySelectorAll('#bm-rail .bm-vignette').length,
            compte: document.getElementById('bm-compte').textContent
        };
    });
    r.egal('chaque vignette porte sa croix', { croix: jete.croix, avant: jete.avant }, { croix: 3, avant: 3 });
    r.verifie('la croix ne jette que celui-là',
        jete.apres === 2 && !jete.restants.includes(jete.jete)
        && jete.vignettes === 2 && jete.compte === '2', JSON.stringify(jete));

    // =====================================================================
    // UN MORCEAU EST UN DOCUMENT, ET « PAGE ENTIÈRE » FAIT L'ALLER-RETOUR
    // Rangé parmi les tampons de plugins, un morceau perdait toute la barre du
    // document. Et « page entière » ouvrait son cadre sur la page sans retour :
    // on voulait jeter un œil au reste, on y restait.
    // =====================================================================
    const allerRetour = await page.evaluate(async () => {
        const c = document.createElement('canvas');
        c.width = 600; c.height = 800;
        const g = c.getContext('2d'); g.fillStyle = '#eee'; g.fillRect(0, 0, 600, 800);
        const url = c.toDataURL('image/png');
        const img = new Image();
        await new Promise(ok => { img.onload = ok; img.src = url; });
        imageCache[url] = img;
        panX = 0; panY = 0; zoom = 1;
        images.length = 0; morceauxEnAttente = []; majLeTiroirDesMorceaux();
        const doc = { id: nextId++, x: 0, y: 0, w: 300, h: 400, cx: 0, cy: 0, cw: 600, ch: 800,
                      src: url, fileName: 'p.png', z: globalZ++,
                      pluginData: { id: 'pdfDoc', cle: 'zz', page: 1, pages: 3 } };
        images.push(doc);
        documentsPdf.set('zz', { pages: 3 });
        selectedItems = [{ type: 'image', id: doc.id }];
        basculerLaDecoupe(true);
        const rr = { x: doc.x + doc.w * 0.1, y: doc.y + doc.h * 0.1, l: doc.w * 0.4, h: doc.h * 0.2 };
        decoupeGeste = { obj: doc, debut: { x: rr.x, y: rr.y }, rect: rr };
        finirGesteDeDecoupe();
        poserTousLesMorceaux();
        const m = images.find(o => o.pluginData && o.pluginData.id === 'morceau');
        selectedItems = [{ type: 'image', id: m.id }];
        majBarreDocument();

        const vu = (id) => {
            const el = document.getElementById(id);
            return !!el && getComputedStyle(el).display !== 'none';
        };
        const enMain = {
            reconnu: estUnDocumentPose(m),
            plein: vu('doc-plein-ecran'),
            modes: vu('doc-modes'),
            // Le bouton de la barre est masqué sur un document allégé : c'est
            // le VOLET qui porte ce réglage, et c'est de là qu'on l'ouvre.
            entiere: vu('dv-entiere')
        };
        const decoupe = { cx: m.cx, cy: m.cy, cw: m.cw, ch: m.ch, w: m.w, h: m.h };

        // ALLER : la page entière.
        document.getElementById('dv-entiere').click();
        const ouvert = {
            cw: m.cw, ch: m.ch,
            entierePage: Math.abs(m.cw - 600) < 1 && Math.abs(m.ch - 800) < 1,
            boutonLa: vu('dv-entiere'),
            revient: document.getElementById('dv-entiere').classList.contains('actif'),
            dit: (document.getElementById('dv-entiere').querySelector('span') || {}).textContent
        };
        // RETOUR : le morceau, tel qu'il était.
        document.getElementById('dv-entiere').click();
        const revenu = {
            memeCadrage: Math.abs(m.cx - decoupe.cx) < 0.5 && Math.abs(m.cy - decoupe.cy) < 0.5
                && Math.abs(m.cw - decoupe.cw) < 0.5 && Math.abs(m.ch - decoupe.ch) < 0.5,
            memeTaille: Math.abs(m.w - decoupe.w) < 0.5 && Math.abs(m.h - decoupe.h) < 0.5,
            revient: document.getElementById('dv-entiere').classList.contains('actif')
        };

        // ET PRÉSENTER UN MORCEAU NE LE DÉFAIT PAS : son cadrage EST le
        // découpage.
        presenterLeDocument();
        const presente = { cw: m.cw, ch: m.ch,
                           intact: Math.abs(m.cw - decoupe.cw) < 0.5 && Math.abs(m.ch - decoupe.ch) < 0.5 };
        quitterLaPresentation();
        return { enMain, decoupe, ouvert, revenu, presente };
    });
    r.egal('un morceau est reconnu comme un document, et garde toute sa barre',
        { reconnu: allerRetour.enMain.reconnu, plein: allerRetour.enMain.plein,
          entiere: allerRetour.enMain.entiere },
        { reconnu: true, plein: true, entiere: true });
    r.verifie('« page entière » ouvre bien le cadre sur toute la page',
        allerRetour.ouvert.entierePage, JSON.stringify(allerRetour.ouvert));
    r.verifie('et le bouton reste là, en disant qu\'il ramène au morceau',
        allerRetour.ouvert.boutonLa && allerRetour.ouvert.revient
        && /morceau/.test(allerRetour.ouvert.dit || ''), JSON.stringify(allerRetour.ouvert));
    r.verifie('le retour rend le morceau tel qu\'il était, cadrage ET taille',
        allerRetour.revenu.memeCadrage && allerRetour.revenu.memeTaille
        && !allerRetour.revenu.revient, JSON.stringify(allerRetour.revenu));
    r.verifie('et présenter un morceau ne l\'ouvre pas en pleine page',
        allerRetour.presente.intact, JSON.stringify(allerRetour.presente));

    // =====================================================================
    // LA BARRE DU DOCUMENT, DEBOUT
    // Un tableau est en 16/9, une page en 1/1,41 : les colonnes latérales sont
    // perdues d'avance, la hauteur est ce qui manque. Elle n'était pas
    // montrable tant que sept boutons y écrivaient leur nom ; les libellés
    // partis dans les infobulles, elle tient en quatre-vingts pixels.
    // =====================================================================
    const debout = await page.evaluate(async () => {
        const c = document.createElement('canvas');
        c.width = 600; c.height = 800;
        const g = c.getContext('2d'); g.fillStyle = '#eee'; g.fillRect(0, 0, 600, 800);
        const url = c.toDataURL('image/png');
        const img = new Image();
        await new Promise(ok => { img.onload = ok; img.src = url; });
        imageCache[url] = img;
        images.length = 0;
        const doc = { id: nextId++, x: 0, y: 0, w: 300, h: 400, cx: 0, cy: 0, cw: 600, ch: 800,
                      src: url, fileName: 'p.png', z: globalZ++,
                      pluginData: { id: 'pdfDoc', cle: 'zz', page: 2, pages: 9 } };
        images.push(doc);
        documentsPdf.set('zz', { pages: 9 });
        selectedItems = [{ type: 'image', id: doc.id }];

        const mesure = () => {
            updateStyleBarContext();
            const b = document.getElementById('bar-document');
            const rb = b.getBoundingClientRect();
            const pagination = document.getElementById('doc-pages').getBoundingClientRect();
            // Les boutons de la barre, la pagination mise à part : elle est une
            // ligne à elle seule.
            const dansLaPagination = new Set(
                Array.from(document.querySelectorAll('#doc-pages *')));
            const boutons = Array.from(b.querySelectorAll('.doc-btn'))
                .filter(e => !dansLaPagination.has(e) && e.getClientRects().length > 0)
                .map(e => { const q = e.getBoundingClientRect();
                            return { c: Math.round(q.left + q.width / 2),
                                     l: Math.round(q.left), r: Math.round(q.right),
                                     t: Math.round(q.top), b: Math.round(q.bottom) }; });
            return {
                w: Math.round(rb.width), h: Math.round(rb.height),
                gauche: Math.round(rb.left), droite: Math.round(rb.right),
                milieu: Math.round(rb.top + rb.height / 2),
                sens: getComputedStyle(b).flexDirection,
                nBoutons: boutons.length,
                // TOUS SUR LA MÊME COLONNE : c'est ce qui manquait. Chaque
                // contexte est un « groupe » qui est lui-même une rangée, et
                // les boutons restaient alignés à l'intérieur.
                colonnes: [...new Set(boutons.map(e => e.c))].length,
                deborde: boutons.some(e => e.l < rb.left - 1 || e.r > rb.right + 1
                                           || e.t < rb.top - 1 || e.b > rb.bottom + 1),
                paginationEnLigne: getComputedStyle(document.getElementById('doc-pages')).flexDirection,
                paginationDedans: pagination.right <= rb.right + 1 && pagination.left >= rb.left - 1,
                // LA PAGINATION, RANG PAR RANG. Les flèches sont-elles l'une
                // au-dessus de l'autre, et le numéro est-il encore une ligne ?
                pagination: (() => {
                    const r = (id) => document.getElementById(id).getBoundingClientRect();
                    const p = r('doc-prec'), n = r('doc-page-num'),
                          t = r('doc-total'), s = r('doc-suiv');
                    return {
                        flechesEmpilees: p.bottom <= n.top + 1 && n.bottom <= s.top + 1,
                        numeroEnLigne: Math.abs((n.top + n.bottom) / 2 - (t.top + t.bottom) / 2) < 3
                            && t.left >= n.right - 1,
                        glyphes: document.getElementById('doc-prec').textContent.trim()
                            + document.getElementById('doc-suiv').textContent.trim(),
                        large: Math.round(r('doc-pages').width)
                    };
                })(),
                defile: b.scrollHeight > b.clientHeight + 1
            };
        };
        basculerLOrientationDeLaBarre(false);
        const plat = mesure();
        basculerLOrientationDeLaBarre(true);
        const dressee = mesure();
        const retenu = localStorage.getItem('auTableau_barre_debout');
        // LE PIÈGE : la liste des classes est réécrite à chaque sélection.
        selectedItems = []; updateStyleBarContext();
        selectedItems = [{ type: 'image', id: doc.id }]; updateStyleBarContext();
        const survit = document.getElementById('bar-document').classList.contains('vertical');
        basculerLOrientationDeLaBarre(false);
        const recouchee = mesure();
        return { plat, dressee, retenu, survit, recouchee,
                 ecran: { L: window.innerWidth, H: window.innerHeight } };
    });
    r.egal('à plat, la barre est une ligne', debout.plat.sens, 'row');
    r.egal('debout, elle devient une colonne', debout.dressee.sens, 'column');
    r.verifie('et TOUS ses boutons tiennent sur une seule colonne',
        debout.dressee.nBoutons > 5 && debout.dressee.colonnes === 1,
        JSON.stringify(debout.dressee));
    r.verifie('rien ne déborde d\'elle, et rien n\'exige de défiler',
        !debout.dressee.deborde && !debout.dressee.defile, JSON.stringify(debout.dressee));
    r.verifie('elle est étroite, rangée au bord DROIT et centrée en hauteur',
        debout.dressee.w < 140 && (debout.ecran.L - debout.dressee.droite) < 40
        && debout.dressee.gauche > debout.ecran.L / 2
        && Math.abs(debout.dressee.milieu - debout.ecran.H / 2) < 3,
        JSON.stringify({ d: debout.dressee, e: debout.ecran }));
    // LE NUMÉRO RESTE UNE LIGNE, LES FLÈCHES SE LÈVENT.
    //
    // « Quand la barre est verticale, les flèches pour naviguer entre les
    // pages, ça fait bizarre. » Ce contrôle disait auparavant « ◀ 2 /9 ▶ reste
    // une ligne », et la raison tenait : une pagination en colonne ne se lit
    // pas. Elle tient pour le NUMÉRO — « 2 /9 » se lit de gauche à droite et
    // rien d'autre — mais pas pour les flèches : dans un PDF, la page suivante
    // est en dessous, c'est ce que fait la molette. Et elles coûtaient cher :
    // écartées, elles faisaient À ELLES SEULES la largeur de la barre.
    r.verifie('debout, les flèches s\'empilent et le numéro reste une ligne',
        debout.dressee.pagination.flechesEmpilees && debout.dressee.pagination.numeroEnLigne,
        JSON.stringify(debout.dressee.pagination));
    r.egal('et elles montrent alors le haut et le bas',
        debout.dressee.pagination.glyphes, '▲▼');
    r.egal('à plat, elles reviennent à gauche et à droite',
        debout.plat.pagination.glyphes, '◀▶');
    r.verifie('à plat, la pagination est une ligne',
        !debout.plat.pagination.flechesEmpilees, JSON.stringify(debout.plat.pagination));
    r.verifie('la pagination tient dans la colonne', debout.dressee.paginationDedans,
        JSON.stringify(debout.dressee));
    // ET CE N'EST PLUS ELLE QUI FIXE LA LARGEUR : c'était tout l'enjeu.
    r.verifie('et ce n\'est plus elle qui fixe la largeur de la barre',
        debout.dressee.pagination.large <= 40,
        JSON.stringify({ pagination: debout.dressee.pagination.large,
                         barre: debout.dressee.w }));
    r.egal('le choix est retenu, et un changement de sélection ne la recouche pas',
        { retenu: debout.retenu, survit: debout.survit }, { retenu: 'true', survit: true });
    r.egal('la bascule inverse la remet à plat', debout.recouchee.sens, 'row');

    // LE BOUTON DIT OÙ LA BARRE IRA VRAIMENT. À plat elle se pose EN HAUT
    // d'ordinaire — le bas est la zone où l'on écrit — mais EN BAS dès qu'un
    // document occupe l'écran, car la page se lit de haut en bas. Le bouton
    // promettait « en haut » dans les deux cas, et l'on cherchait ensuite la
    // barre là où elle n'était pas.
    const promesse = await page.evaluate(() => {
        const b = document.getElementById('bar-style-orienter');
        const lire = () => b.title;
        const ouEst = () => {
            const r = document.getElementById('bar-document').getBoundingClientRect();
            return (r.top + r.bottom) / 2 < window.innerHeight / 2 ? 'en haut' : 'en bas';
        };
        basculerLOrientationDeLaBarre(true);       // debout : c'est là que le
                                                   // bouton promet le retour
        document.body.classList.remove('focus-mode');
        updateStyleBarContext();
        const surLeTableau = lire();
        basculerLOrientationDeLaBarre(false);
        const vraimentSurLeTableau = ouEst();

        basculerLOrientationDeLaBarre(true);
        document.body.classList.add('focus-mode');
        updateStyleBarContext();
        const enPleinEcran = lire();
        basculerLOrientationDeLaBarre(false);
        const vraimentEnPleinEcran = ouEst();

        document.body.classList.remove('focus-mode');
        updateStyleBarContext();
        return { surLeTableau, vraimentSurLeTableau, enPleinEcran, vraimentEnPleinEcran };
    });
    // LA RÉGLETTE DE TAILLE N'EST PLUS JAMAIS EN TRAVERS D'UNE COLONNE. Elle
    // vit dans la barre de STYLE, et celle-ci ne se met plus debout : le
    // problème ne se contourne pas, il n'existe plus. C'est la barre du
    // document qui pivote, et elle ne porte aucune réglette.
    const reglette = await page.evaluate(() => {
        basculerLOrientationDeLaBarre(true);
        selectedItems = [];
        setMode('text');
        updateStyleBarContext();
        const etat = {
            styleDebout: document.getElementById('bar-style').classList.contains('vertical'),
            regletteDansLeStyle: !!document.querySelector('#bar-style #font-size'),
            regletteDansLeDoc: !!document.querySelector('#bar-document input[type="range"]'),
            // ET ELLE RESTE DANS SA BARRE, SANS DÉBORDER. C'est le BOUTON
            // qu'on mesure désormais : la réglette s'est repliée derrière lui
            // (« on pourrait les voir que quand on clique sur opacité ou
            // taille »), et le nombre a suivi dans le volet. Mesurer un
            // élément replié ne dirait plus rien : sa boîte vaut zéro, et
            // « déborde » répondait vrai quoi qu'il arrive.
            deborde: (() => {
                const b = document.getElementById('bar-style').getBoundingClientRect();
                const n = document.getElementById('btn-taille').getBoundingClientRect();
                return Math.round(n.right - b.right) > 0 || Math.round(b.left - n.left) > 0;
            })(),
            // Et le volet, une fois ouvert, tient dans la fenêtre : c'est là
            // que vivent maintenant la réglette et son nombre.
            voletDehors: (() => {
                document.getElementById('btn-taille').click();
                const v = document.querySelector('.reglette-volet[data-reglette="taille"]');
                const r2 = v.getBoundingClientRect();
                const dehors = r2.top < 0 || r2.left < 0
                    || r2.bottom > window.innerHeight || r2.right > window.innerWidth;
                if (typeof fermerLesReglettes === 'function') fermerLesReglettes();
                return dehors;
            })()
        };
        basculerLOrientationDeLaBarre(false);
        setMode('pointer');
        return etat;
    });
    r.egal('la réglette de taille vit dans la barre de style, qui ne se met jamais debout',
        reglette,
        { styleDebout: false, regletteDansLeStyle: true, regletteDansLeDoc: false,
          deborde: false, voletDehors: false });

    // SEULE LA BARRE DU DOCUMENT SE MET DEBOUT. Celle de style, qui change de
    // contenu à chaque sélection, resterait introuvable si elle pivotait —
    // et c'est elle qui recevait, par-dessus les pages et le découpage, tous
    // les réglages de l'outil qu'on venait de prendre.
    const seuleLaSienne = await page.evaluate(() => {
        basculerLOrientationDeLaBarre(true);
        selectedItems = [{ type: 'image', id: images[0].id }];
        setMode('freehand');
        updateStyleBarContext();
        const etat = {
            docDebout: document.getElementById('bar-document').classList.contains('vertical'),
            styleDebout: document.getElementById('bar-style').classList.contains('vertical'),
            outilsDansLeDoc: document.querySelectorAll(
                '#bar-document .group-line, #bar-document .group-text, #bar-document #btn-color-popover').length,
            documentDansLeStyle: document.querySelectorAll('#bar-style .group-document').length
        };
        basculerLOrientationDeLaBarre(false);
        setMode('pointer');
        return etat;
    });
    r.egal('seule la barre du document se met debout, et les deux ne se mélangent pas',
        seuleLaSienne,
        { docDebout: true, styleDebout: false, outilsDansLeDoc: 0, documentDansLeStyle: 0 });

    // ET ELLES NE SE POSENT PAS L'UNE SUR L'AUTRE. Séparées, elles visent la
    // même place — au milieu, en haut. Celle du document la garde, c'est elle
    // qu'on tient ; l'autre se range juste en dessous.
    const cote = await page.evaluate(() => {
        const doc = document.getElementById('bar-document');
        const style = document.getElementById('bar-style');
        const mesure = () => {
            const d = doc.getBoundingClientRect(), s = style.getBoundingClientRect();
            return {
                deuxVisibles: doc.classList.contains('visible') && style.classList.contains('visible'),
                chevauche: !(d.bottom <= s.top || s.bottom <= d.top
                             || d.right <= s.left || s.right <= d.left),
                styleSousLeDoc: Math.round(s.top - d.bottom)
            };
        };
        basculerLOrientationDeLaBarre(false);
        selectedItems = [{ type: 'image', id: images[0].id }];
        setMode('freehand');
        updateStyleBarContext();
        const aPlat = mesure();
        // En plein écran, rien ne change : le document garde le haut, l'autre
        // se range dessous, exactement comme sur le tableau ordinaire.
        document.body.classList.add('focus-mode');
        updateStyleBarContext();
        const d2 = doc.getBoundingClientRect(), s2 = style.getBoundingClientRect();
        const enFocus = {
            chevauche: !(d2.bottom <= s2.top || s2.bottom <= d2.top
                         || d2.right <= s2.left || s2.right <= d2.left),
            // Et elle est DESSOUS, dans l'écran : posée ailleurs elle sortirait
            // du cadre, ce qui ne chevauche rien mais ne se voit pas non plus.
            auDessous: Math.round(s2.top - d2.bottom),
            dansLEcran: s2.top >= 0 && s2.bottom <= window.innerHeight + 1
        };
        document.body.classList.remove('focus-mode');
        setMode('pointer');
        updateStyleBarContext();
        return { aPlat, enFocus };
    });
    r.egal('les deux barres à plat ne se recouvrent pas : l\'une se range sous l\'autre',
        { deux: cote.aPlat.deuxVisibles, chevauche: cote.aPlat.chevauche,
          dessous: cote.aPlat.styleSousLeDoc >= 0 && cote.aPlat.styleSousLeDoc <= 20 },
        { deux: true, chevauche: false, dessous: true });
    r.egal('et pas davantage en plein écran, où rien n\'a changé de bord',
        { chevauche: cote.enFocus.chevauche, dansLEcran: cote.enFocus.dansLEcran,
          auDessous: cote.enFocus.auDessous >= 0 && cote.enFocus.auDessous <= 20 },
        { chevauche: false, dansLEcran: true, auDessous: true });

    r.egal('le bouton promet le même bord dans les deux cas, et le tient',
        { promis: [promesse.surLeTableau, promesse.enPleinEcran],
          tenu: [promesse.vraimentSurLeTableau, promesse.vraimentEnPleinEcran] },
        { promis: ['Coucher la barre, en haut', 'Coucher la barre, en haut'],
          tenu: ['en haut', 'en haut'] });

    // =====================================================================
    // POSER PENDANT QU'ON PROJETTE OUVRE UNE PAGE NEUVE
    //
    // « J'importe un PDF, je mets en plein écran, je coupe deux morceaux que je
    // demande de poser à côté. À ce moment je sors du plein écran. »
    //
    // On en sortait, et il le fallait : « Poser » range dans la ZONE VISIBLE, et
    // pendant une projection le visible c'est la page — les exercices se
    // seraient posés par-dessus le document, ou, à côté, sous le pourtour peint
    // sombre. La marge n'aurait pas mieux valu : mesurée, une A4 projetée sur un
    // écran de 1280 laisse deux bandes de 368 pixels contre 543 pour la page,
    // donc des exercices PLUS PETITS que sur l'original. Montrer un exercice
    // moins lisible que le document dont il sort n'a pas de sens.
    //
    // Ils vont donc sur une PAGE DE TABLEAU VIERGE, où ils s'étalent sans rien à
    // éviter. On quitte bien le plein écran — mais pour montrer autre chose, et
    // non pour rien. Le tiroir des morceaux n'appartient à aucune page : il
    // traverse, et c'est ce qui rend le voyage possible.
    // =====================================================================
    const enPlein = await page.evaluate(async () => {
        // On rend le tableau à une seule page : les blocs d'avant ont posé des
        // exercices, et chacun a ouvert la page qui va avec. Ce contrôle-ci
        // compte les pages, il lui faut donc un tableau neuf.
        if (currentPageIndex !== 0) loadPage(0);
        while (pages.length > 1) pages.pop();
        const c = document.createElement('canvas');
        c.width = 600; c.height = 800;
        const g = c.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, 600, 800);
        g.fillStyle = '#111';
        for (let i = 0; i < 20; i++) g.fillRect(50, 30 + i * 36, 500, 12);
        const url = c.toDataURL('image/png');
        const img = new Image();
        await new Promise(ok => { img.onload = ok; img.src = url; });
        imageCache[url] = img;
        panX = 0; panY = 0; zoom = 1;
        images.length = 0; morceauxEnAttente = []; majLeTiroirDesMorceaux();
        const doc = { id: nextId++, x: 0, y: 0, w: 300, h: 400, cx: 0, cy: 0, cw: 600, ch: 800,
                      src: url, fileName: 'poly.png', z: globalZ++,
                      pluginData: { id: 'pdfDoc', cle: 'zz', page: 1, pages: 1 } };
        images.push(doc);
        selectedItems = [{ type: 'image', id: doc.id }];
        majBarreDocument();

        basculerLaDecoupe(true);
        const rr = { x: doc.x + doc.w * 0.1, y: doc.y + doc.h * 0.1, l: doc.w * 0.4, h: doc.h * 0.2 };
        decoupeGeste = { obj: doc, debut: { x: rr.x, y: rr.y }, rect: rr };
        finirGesteDeDecoupe();
        basculerLaDecoupe(false);

        presenterLeDocument();
        // On laisse la projection avec des réglages INHABITUELS, posés à la
        // main pour ne rien changer à l'écran : on veut voir s'ils sont rendus
        // en la quittant. Passer par leurs boutons sortirait du tableau nu —
        // « les outils par-dessus la page », c'est justement en sortir — et
        // l'on n'éprouverait plus le scénario dont on parle.
        presentationAvecBarres = true;
        cadrageDePresentation = 'largeur';
        const enPresentation = !!presentationEnCours;
        const pagesAvant = pages.length, pageAvant = currentPageIndex;
        const tailleDOrigine = morceauxEnAttente.map(m => m.w);
        poserTousLesMorceaux();
        const apres = !!presentationEnCours;
        const m = images.find(o => o && o.pluginData && o.pluginData.id === 'morceau');
        const cadre = { x1: (0 - panX) / zoom, y1: (0 - panY) / zoom,
                        x2: (window.innerWidth - panX) / zoom, y2: (window.innerHeight - panY) / zoom };
        return {
            enPresentation, apres, pagesAvant, pageAvant,
            pagesApres: pages.length, pageApres: currentPageIndex,
            // La page neuve ne tient que les exercices : le document est resté
            // sur la sienne.
            surLaPage: images.map(o => (o && o.pluginData && o.pluginData.id) || 'nue').sort(),
            // Et ils y sont EN GRAND : c'est tout l'intérêt d'une page à eux.
            agrandi: !!m && m.w > tailleDOrigine[0] * 1.05,
            visible: !!m && m.x >= cadre.x1 - 1 && m.x + m.w <= cadre.x2 + 1
                     && m.y >= cadre.y1 - 1 && m.y + m.h <= cadre.y2 + 1
        };
    });
    r.egal('la présentation était bien en cours, sur la seule page du tableau',
        { projette: enPlein.enPresentation, pages: enPlein.pagesAvant, page: enPlein.pageAvant },
        { projette: true, pages: 1, page: 0 });
    r.egal('poser ouvre une page neuve et s\'y rend',
        { pages: enPlein.pagesApres, page: enPlein.pageApres }, { pages: 2, page: 1 });
    r.egal('elle ne tient que les exercices : le document est resté sur la sienne',
        enPlein.surLaPage, ['morceau']);
    r.verifie('la projection est quittée — mais pour montrer autre chose, en grand et sous les yeux',
        enPlein.apres === false && enPlein.agrandi && enPlein.visible, JSON.stringify(enPlein));

    // ET L'ÉCRAN RESTE PROPRE.
    //
    // « J'aimerais rester en plein écran à la création de la page et m'y
    // rendre. » La projection du DOCUMENT ne peut pas survivre — il reste sur sa
    // page — mais le plein écran et les barres effacées, si. Sans cela, la
    // classe voyait reparaître d'un coup les six barres d'outils qu'on lui
    // épargnait, pour le seul motif qu'on tournait une page.
    //
    // CE N'EST PAS UN CUL-DE-SAC POUR AUTANT, et c'est ce que le contrôle
    // précédent protégeait : on arrive sur un tableau nu, il faut donc qu'il
    // reste de quoi en sortir ET de quoi revenir. La croix du coin rend tout,
    // et les flèches de page y paraissent — ce sont les seules, puisqu'il n'y a
    // plus de barre.
    const ecranApres = await page.evaluate(() => {
        const vu = (id) => {
            const e = document.getElementById(id);
            if (!e) return false;
            const b = e.getBoundingClientRect();
            return getComputedStyle(e).display !== 'none' && b.width > 4 && b.height > 4;
        };
        return {
            nu: document.body.classList.contains('focus-mode'),
            croix: vu('exit-focus-cross'),
            pages: vu('ecran-pages'),
            rang: (document.getElementById('ecran-page-rang') || {}).textContent
        };
    });
    r.verifie('l\'écran reste propre : on ne rend pas les barres à la classe pour une page',
        ecranApres.nu === true, JSON.stringify(ecranApres));
    r.verifie('et ce n\'est pas un cul-de-sac : la croix rend tout, les flèches mènent aux pages',
        ecranApres.croix && ecranApres.pages && ecranApres.rang === '2/2',
        JSON.stringify(ecranApres));

    // ET ELLES MÈNENT VRAIMENT : on les clique, comme un doigt sur un tableau.
    // C'est tout leur objet — au tableau nu il n'y a plus de barre, et un doigt
    // n'a pas de touche Page↑.
    await page.evaluate(() => document.getElementById('btn-ecran-page-prec').click());
    await page.waitForTimeout(300);
    r.egal('le ◀ du coin ramène à la page du document',
        await page.evaluate(() => ({
            page: currentPageIndex,
            rang: document.getElementById('ecran-page-rang').textContent,
            pdf: images.some(o => o && o.pluginData && o.pluginData.id === 'pdfDoc')
        })), { page: 0, rang: '1/2', pdf: true });
    await page.evaluate(() => document.getElementById('btn-ecran-page-suiv').click());
    await page.waitForTimeout(300);
    r.egal('et le ▶ y retourne', await page.evaluate(() => currentPageIndex), 1);

    // ET LE RANG JETTE LA PAGE. « Il faudrait aussi pouvoir supprimer
    // facilement une page en mode plein écran (clic sur le numéro de page 2/3
    // et option pour supprimer). » Une page d'exercices se jette quand la
    // classe en a fini : sortir du plein écran, ouvrir le tiroir du bas et
    // viser une vignette pour cela, c'est quatre gestes devant trente élèves.
    const menuDuRang = await page.evaluate(() => {
        document.getElementById('ecran-page-rang').click();
        const p = document.getElementById('panneau-appui');
        return p ? { titre: p.querySelector('.rp-titre').textContent,
                     entrees: Array.from(p.querySelectorAll('button')).map(b => b.textContent.trim()) }
                 : { titre: null, entrees: [] };
    });
    r.verifie('le rang du coin ouvre ce qu\'on peut faire de cette page',
        /^Page 2 sur 2$/.test(menuDuRang.titre || '')
        && menuDuRang.entrees.some(e => /Supprimer cette page/.test(e)),
        JSON.stringify(menuDuRang));

    const jetee = await page.evaluate(async () => {
        const p = document.getElementById('panneau-appui');
        Array.from(p.querySelectorAll('button')).find(b => /Supprimer/.test(b.textContent)).click();
        await new Promise(ok => setTimeout(ok, 200));
        const texte = document.getElementById('confirm-text').innerText;
        document.getElementById('confirm-yes-btn').click();
        await new Promise(ok => setTimeout(ok, 300));
        return {
            texte, pages: pages.length, page: currentPageIndex,
            // Le coin reste : il est persistant. Mais ses deux flèches se
            // grisent, puisqu'il ne reste qu'une page.
            coin: getComputedStyle(document.getElementById('ecran-pages')).display,
            flechesGrisees: document.getElementById('btn-ecran-page-prec').disabled
                && document.getElementById('btn-ecran-page-suiv').disabled,
            // Et l'on retombe sur le document, pas dans le vide.
            pdf: images.some(o => o && o.pluginData && o.pluginData.id === 'pdfDoc'),
            nu: document.body.classList.contains('focus-mode')
        };
    });
    r.verifie('elle demande confirmation avant de jeter',
        /Supprimer la page 2/.test(jetee.texte), JSON.stringify(jetee));
    r.egal('et la page s\'en va, sans rendre les barres à la classe',
        { pages: jetee.pages, page: jetee.page, coin: jetee.coin,
          grisees: jetee.flechesGrisees, pdf: jetee.pdf, nu: jetee.nu },
        { pages: 1, page: 0, coin: 'flex', grisees: true, pdf: true, nu: true });

    // On remet une page d'exercices pour la suite du chapitre, qui compte
    // dessus.
    await page.evaluate(() => { pages.push(createNewPage()); loadPage(pages.length - 1); });

    // LA PROJECTION EST BIEN DÉMONTÉE, et pas seulement oubliée. Un sabotage a
    // montré que le drapeau s'éteint TOUT SEUL en changeant de page — le
    // document n'étant plus là, « documentPresente » le remet à zéro. Mais deux
    // réglages, eux, ne se soignent pas : les barres par-dessus la page et le
    // cadrage. Laissés tels quels, la projection SUIVANTE démarrerait avec les
    // réglages de la précédente.
    r.egal('les réglages de la projection sont rendus, non pas oubliés',
        await page.evaluate(() => ({
            enCours: presentationEnCours,
            avecBarres: presentationAvecBarres,
            cadrage: cadrageDePresentation
        })), { enCours: null, avecBarres: false, cadrage: 'page' });

    // ET ELLES RESTENT, LES BARRES REVENUES. Elles ne paraissaient qu'au
    // tableau nu, pour ne pas encombrer un coin qu'on avait désencombré exprès
    // — mais « j'aime bien le système de page en haut à droite, j'aimerais bien
    // le laisser et organiser pour que les boutons soient persistants ». Un
    // coin qui change de contenu selon l'affichage, c'est un geste qu'il faut
    // réapprendre à chaque fois.
    const horsDuTableauNu = await page.evaluate(() => {
        if (document.body.classList.contains('focus-mode')) toggleFocusMode();
        majLesPagesDeLEcran();
        return getComputedStyle(document.getElementById('ecran-pages')).display;
    });
    r.egal('les barres revenues, les pages du coin restent', horsDuTableauNu, 'flex');

    // ET « PAGE↑ » RAMÈNE AU DOCUMENT, sans ouvrir le tiroir du bas.
    //
    // « C'est un peu chiant de devoir sortir le tiroir du bas pour les pages. »
    // La règle tient en une phrase : « Page↓ tourne la page de ce qu'on TIENT ;
    // si l'on ne tient rien, c'est la page du tableau. » On éprouve les deux
    // moitiés — sans quoi « la touche marche » ne dirait pas laquelle.
    await page.evaluate(() => { selectedItems = []; setMode('pointer'); majBarreDocument(); });
    await page.keyboard.press('PageUp');
    await page.waitForTimeout(350);
    const retourClavier = await page.evaluate(() => ({
        page: currentPageIndex,
        pdf: images.some(o => o && o.pluginData && o.pluginData.id === 'pdfDoc')
    }));
    r.egal('Page↑ ramène à la page du document', retourClavier, { page: 0, pdf: true });

    // Mais en TENANT un document feuilletable, la touche tourne SA page.
    const tenu = await page.evaluate(async ({ octets }) => {
        images.length = 0; morceauxEnAttente = []; selectedItems = [];
        await poserPdfFeuilletable(new File([new Uint8Array(octets)], 'clavier.pdf', { type: 'application/pdf' }));
        await new Promise(ok => setTimeout(ok, 1200));
        setMode('pointer');
        selectedItems = [{ type: 'image', id: images[0].id }];
        majBarreDocument();
        return { page: currentPageIndex, pageDuPdf: images[0].pluginData.page };
    }, { octets: Array.from(petitPdf()) });
    await page.keyboard.press('PageDown');
    await page.waitForTimeout(400);
    const apresPageBas = await page.evaluate(() => ({
        page: currentPageIndex,
        pageDuPdf: images[0] && images[0].pluginData ? images[0].pluginData.page : null
    }));
    r.verifie('en tenant le document, Page↓ tourne SA page et non celle du tableau',
        apresPageBas.page === tenu.page && apresPageBas.pageDuPdf === tenu.pageDuPdf + 1,
        JSON.stringify({ tenu, apresPageBas }));

    // ET LA TOUCHE SEULE, JAMAIS AVEC CONTRÔLE : Ctrl+Page↓ appartient au
    // NAVIGATEUR, qui s'en sert pour changer d'onglet. La lui prendre ferait
    // d'un geste réflexe un changement de page de tableau, et l'onglet voulu ne
    // viendrait jamais.
    const avecControle = await page.evaluate(() => {
        images.length = 0; selectedItems = []; setMode('pointer');
        if (pages.length < 2) { pages.push(createNewPage()); }
        loadPage(0);
        return currentPageIndex;
    });
    await page.keyboard.press('Control+PageDown');
    await page.waitForTimeout(300);
    r.egal('Ctrl+Page↓ reste au navigateur : la page du tableau ne bouge pas',
        await page.evaluate(() => currentPageIndex), avecControle);

    // LA TOUCHE SE DIT SUR LE BOUTON, comme toutes les autres : une table, trois
    // consommateurs — l'infobulle, l'aide, et rien à tenir à jour deux fois.
    const surLesBoutons = await page.evaluate(() => ({
        // LA PAGINATION DU TABLEAU N'EST PLUS QU'AU COIN. La capsule du tiroir
        // du bas disait la même chose un étage plus bas, et « Page précédente »
        // y désignait la page du TABLEAU quand le même mot, dans la barre du
        // document, désigne la page du DOCUMENT.
        prec: (document.getElementById('btn-ecran-page-prec') || {}).getAttribute
            ? document.getElementById('btn-ecran-page-prec').getAttribute('data-raccourci') : null,
        suiv: (document.getElementById('btn-ecran-page-suiv') || {}).getAttribute
            ? document.getElementById('btn-ecran-page-suiv').getAttribute('data-raccourci') : null,
        tiroir: (document.getElementById('bm-page-prec') || {}).getAttribute
            ? document.getElementById('bm-page-prec').getAttribute('data-raccourci') : null
    }));
    r.egal('les boutons de page portent leur touche', surLesBoutons,
        { prec: 'Page↑', suiv: 'Page↓', tiroir: 'Page↑' });

    // On rend le tableau à une seule page pour la suite du chapitre.
    await page.evaluate(() => {
        if (currentPageIndex !== 0) loadPage(0);
        while (pages.length > 1) pages.pop();
        morceauxEnAttente = [];
        if (typeof majLeTiroirDesMorceaux === 'function') majLeTiroirDesMorceaux();
        selectedItems = []; setMode('pointer'); draw();
    });

    // Mais un morceau lâché SUR la page projetée s'y voit très bien : on ne
    // coupe pas la présentation pour cela.
    const surLaPage = await page.evaluate(async () => {
        images.length = 0; morceauxEnAttente = [];
        const c = document.createElement('canvas');
        c.width = 600; c.height = 800;
        const g = c.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, 600, 800);
        g.fillStyle = '#111';
        for (let i = 0; i < 20; i++) g.fillRect(50, 30 + i * 36, 500, 12);
        const url = c.toDataURL('image/png');
        const img = new Image();
        await new Promise(ok => { img.onload = ok; img.src = url; });
        imageCache[url] = img;
        panX = 0; panY = 0; zoom = 1;
        const doc = { id: nextId++, x: 0, y: 0, w: 300, h: 400, cx: 0, cy: 0, cw: 600, ch: 800,
                      src: url, fileName: 'poly.png', z: globalZ++,
                      pluginData: { id: 'pdfDoc', cle: 'zz', page: 1, pages: 1 } };
        images.push(doc);
        selectedItems = [{ type: 'image', id: doc.id }];
        majBarreDocument();
        basculerLaDecoupe(true);
        const rr = { x: doc.x + doc.w * 0.1, y: doc.y + doc.h * 0.1, l: doc.w * 0.3, h: doc.h * 0.1 };
        decoupeGeste = { obj: doc, debut: { x: rr.x, y: rr.y }, rect: rr };
        const m = finirGesteDeDecoupe();
        basculerLaDecoupe(false);
        presenterLeDocument();
        const avant = !!presentationEnCours;
        // LÂCHÉ AU MILIEU DE CE QU'ON VOIT, et non au milieu de la page. En
        // pleine largeur — le cadrage par défaut —, la page déborde en hauteur
        // et son centre logique tombe SOUS l'écran : l'y lâcher, c'est poser
        // dehors, et la règle a bien raison de rendre le tableau. Ce qu'on
        // éprouve ici, c'est l'autre moitié de la règle.
        const ecran = document.getElementById('board');
        const cible = { x: (ecran.clientWidth / 2 - panX) / zoom,
                        y: (ecran.clientHeight / 2 - panY) / zoom };
        const surLaPageVue = cible.x > doc.x && cible.x < doc.x + doc.w
                          && cible.y > doc.y && cible.y < doc.y + doc.h;
        poserLeMorceau(m, cible);
        return { avant, apres: !!presentationEnCours, surLaPageVue };
    });
    r.verifie('le point visé est bien sur la page, et à l\'écran',
        surLaPage.surLaPageVue, JSON.stringify(surLaPage));
    r.egal('un morceau lâché sur la page projetée ne coupe pas la présentation',
        { avant: surLaPage.avant, apres: surLaPage.apres }, { avant: true, apres: true });

    // ==================================================================
    // LES TROIS BOUTONS DISENT DE QUOI ILS PARLENT
    //
    // « Je ne comprends pas ce que font les 3 boutons, je ne saisis pas la
    // différence. » Ils s'appelaient « Poser à côté », « Sur une page neuve »
    // et « À côté » : les deux premiers vident le TIROIR sur une PAGE DU
    // TABLEAU et ne diffèrent que par la page ; le troisième ne touche pas au
    // tableau, il montre UN morceau à côté du document qu'on PROJETTE. Et les
    // deux libellés les plus éloignés étaient ceux qui se ressemblaient le
    // plus, à un mot près.
    //
    // LE LIBELLÉ NE BASCULE PLUS : un bouton qui change de nom sous les yeux
    // se relit à chaque fois. C'est une ligne en dessous qui dit ce qui va se
    // passer — combien de morceaux, sur quelle page, et ce qui s'y trouve
    // déjà.
    // ==================================================================
    const libelle = await page.evaluate(() => {
        quitterLaPresentation();
        const b = document.getElementById('bm-ranger');
        const mot = document.getElementById('bm-explique');
        images.length = 0; texts.length = 0; freehands.length = 0;
        morceauxEnAttente = []; majLeTiroirDesMorceaux();
        const vide = { libelle: b.textContent.trim(), phrase: mot.textContent.trim() };
        morceauxEnAttente.push({ id: 1, nom: 'poly', w: 10, h: 10, cx: 0, cy: 0, cw: 10, ch: 10, src: 'x' },
                               { id: 2, nom: 'poly', w: 10, h: 10, cx: 0, cy: 0, cw: 10, ch: 10, src: 'x' });
        majLeTiroirDesMorceaux();
        const surPageVierge = { libelle: b.textContent.trim(), phrase: mot.textContent.trim() };
        images.push({ id: nextId++, x: 0, y: 0, w: 100, h: 100, src: 'x', z: globalZ++ });
        majLeTiroirDesMorceaux();
        const surPageOccupee = { libelle: b.textContent.trim(), phrase: mot.textContent.trim() };
        // ET LA PAGE DES EXERCICES DE CE DOCUMENT, DÉJÀ OCCUPÉE : c'est le
        // seul cas où les morceaux atterrissent VRAIMENT là où l'on est, et
        // donc le seul où « tout s'y rangera ensemble » est vrai.
        if (typeof marquerLaPageDesMorceaux === 'function') {
            marquerLaPageDesMorceaux(pages[currentPageIndex], 'sans-source');
        }
        majLeTiroirDesMorceaux();
        const surLeurPage = { libelle: b.textContent.trim(), phrase: mot.textContent.trim() };
        delete pages[currentPageIndex].pageDesMorceaux;
        delete pages[currentPageIndex].pageDesMorceauxRang;
        majLeTiroirDesMorceaux();
        // Et la phrase suit un changement de page, sans qu'on touche au tiroir.
        const combienDePages = pages.length;
        pages.push(createNewPage());
        loadPage(pages.length - 1);
        const apresPageNeuve = { libelle: b.textContent.trim(), phrase: mot.textContent.trim() };
        // IL N'EN RESTE QU'UN. « J'aime pas les trois boutons poser, je suis
        // perdu. » Les deux autres sont partis : « sur une page neuve »
        // n'était que le « ＋ » d'à côté suivi de celui-ci, et « à côté »
        // prenait le premier morceau du tiroir sans qu'on voie lequel.
        const poseurs = [...document.querySelectorAll('#bande-morceaux button')]
            .filter(x => /poser/i.test(x.textContent)).map(x => x.id);
        const titres = [...document.querySelectorAll('#bande-morceaux .bm-groupe-titre')]
            .map(x => x.textContent.trim());
        // On rend les pages telles qu'on les a trouvées : ce qui suit compte
        // les siennes.
        loadPage(0);
        pages.length = combienDePages;
        morceauxEnAttente = []; majLeTiroirDesMorceaux();
        updatePageUI();
        return { vide, surPageVierge, surPageOccupee, surLeurPage, apresPageNeuve, poseurs, titres,
                 infobulle: b.getAttribute('data-tooltip') || '',
                 pagesRendues: pages.length === combienDePages };
    });
    // IL N'Y A PLUS QU'UN BOUTON QUI POSE. C'est la plainte, et c'est la garde :
    // trois boutons commençant par le même verbe, « je suis perdu ».
    r.egal('un seul bouton pose', libelle.poseurs, ['bm-ranger']);
    r.verifie('il dit sur quelle page', /page/i.test(libelle.surPageVierge.libelle),
        libelle.surPageVierge.libelle);
    r.verifie('et son infobulle explique ce qui arrivera à ce qui s\'y trouve déjà',
        libelle.infobulle.length > 10, libelle.infobulle);
    r.egal('plus de titres de groupe : il n\'y a plus deux familles à distinguer',
        libelle.titres, []);

    // LE LIBELLÉ NE BOUGE PLUS ; LA PHRASE, SI.
    r.egal('le bouton garde son nom, page vierge ou non',
        [libelle.surPageVierge.libelle, libelle.surPageOccupee.libelle, libelle.apresPageNeuve.libelle],
        [libelle.surPageVierge.libelle, libelle.surPageVierge.libelle,
         libelle.surPageVierge.libelle]);
    r.verifie('le tiroir vide le dit', /vide/i.test(libelle.vide.phrase), libelle.vide.phrase);
    r.verifie('sinon la phrase compte les morceaux et nomme la page',
        /2 morceaux/.test(libelle.surPageVierge.phrase)
        && /page \d+\/\d+/.test(libelle.surPageVierge.phrase),
        libelle.surPageVierge.phrase);
    r.verifie('elle dit que la page est vide quand elle l\'est',
        /vide/i.test(libelle.surPageVierge.phrase), libelle.surPageVierge.phrase);
    // LA PHRASE DIT OÙ ÇA VA, ET NON OÙ L'ON EST.
    //
    // « Tout poser sur la page pose sur une nouvelle page. » Elle lisait la
    // page courante, alors que « Poser » n'atterrit jamais sur la page d'un
    // document, et qu'une page occupée par autre chose n'est pas revendiquée
    // non plus : les morceaux partent sur une page neuve. La phrase annonçait
    // donc « sur la page 1/1, et tout s'y rangera ensemble » là où
    // l'application ouvrait une seconde feuille et y emmenait l'enseignant.
    // Et ce contrôle figeait ce mensonge.
    //
    // Mesuré : une page occupée, un morceau au tiroir — pages 1 → 2, on
    // atterrit sur la 2.
    r.verifie('sur une page occupée qui n\'est pas la leur, elle annonce la page NEUVE',
        /neuve/i.test(libelle.surPageOccupee.phrase), libelle.surPageOccupee.phrase);
    r.verifie('et qu\'on rangera tout ensemble quand ils arrivent sur LEUR page occupée',
        /ensemble/i.test(libelle.surLeurPage.phrase)
        && /où vous êtes/i.test(libelle.surLeurPage.phrase),
        libelle.surLeurPage.phrase);
    r.verifie('elle suit le changement de page toute seule',
        /vide/i.test(libelle.apresPageNeuve.phrase) && libelle.pagesRendues,
        JSON.stringify(libelle.apresPageNeuve));
    // « 2 morceaux IRAONT sur la page » : le pluriel s'ajoutait au singulier au
    // lieu de le remplacer. Lu sur une capture d'écran, pas dans le code.
    r.verifie('et elle est écrite en français : « iront », et non « iraont »',
        / iront sur la page /.test(libelle.surPageVierge.phrase)
        && !/iraont/.test(libelle.surPageVierge.phrase), libelle.surPageVierge.phrase);

    // =====================================================================
    // LE TIROIR NE MONTRE QUE CE QU'ON VIENT Y CHERCHER
    //
    // « Quand je découpe un pdf, ça se met dans une barre qui cache un bout du
    // pdf. » Mesuré : huit cent quatre-vingt-trois pixels de large sur quatre-
    // vingt-huit, huit boutons et vingt-cinq mots, posés au milieu du bas de
    // l'écran — c'est-à-dire SUR la page qu'on vient de découper. Or on ne
    // vient ici que pour une chose : prendre un morceau et le porter.
    //
    // La pagination du tableau et la phrase qui annonce la pose sont passées
    // sur une seconde ligne qui ne paraît que si on la demande ; la phrase du
    // geste s'en est allée, puisque la bulle du découpage la dit déjà au bon
    // moment, et chaque vignette sous le doigt ; les vignettes ont maigri.
    // =====================================================================
    const tiroirCompact = await page.evaluate(() => {
        const bande = document.getElementById('bande-morceaux');
        const replie = document.getElementById('bm-replie');
        const plus = document.getElementById('bm-plus');
        if (!bande || !replie || !plus) return { rien: true };
        images.length = 0; texts.length = 0; freehands.length = 0;
        morceauxEnAttente = [];
        // Deux morceaux larges : c'est le cas qui faisait déborder le tiroir.
        const faux = (id) => ({ id, nom: 'poly', page: 1, w: 800, h: 220,
                                cx: 0, cy: 0, cw: 800, ch: 220, src: 'x' });
        morceauxEnAttente.push(faux(1), faux(2));
        majLeTiroirDesMorceaux();
        const vu = (e) => {
            const s = getComputedStyle(e), r = e.getBoundingClientRect();
            return !e.hidden && s.display !== 'none' && r.width > 3 && r.height > 3;
        };
        const mesure = () => {
            const r = bande.getBoundingClientRect();
            return { l: Math.round(r.width), h: Math.round(r.height),
                     aire: Math.round(r.width * r.height),
                     // LES CROIX DES VIGNETTES NE COMPTENT PAS : elles ne
                     // paraissent que sous le doigt, sur la vignette qu'on
                     // vise. Ce qu'on compte, c'est ce qui est là en
                     // permanence, posé sur la page.
                     boutons: [...bande.querySelectorAll('button')]
                         .filter(b => vu(b) && !b.closest('.bm-vignette')).length,
                     // Et les mots, ce sont les mots : les symboles d'un
                     // bouton — ⠿, ✂, ⋯, ✕ — ne se lisent pas, ils se
                     // reconnaissent.
                     mots: (bande.innerText.match(/[A-Za-zÀ-ÿ']{2,}/g) || []).length };
        };
        const ferme = mesure();
        const pliee = replie.hidden;
        plus.click();
        const ouvert = { deplie: !replie.hidden,
                         pagination: vu(document.getElementById('bm-pages')
                             || document.querySelector('#bande-morceaux .bm-pages')),
                         phrase: vu(document.getElementById('bm-explique')),
                         mesure: mesure() };
        plus.click();
        const refermee = { replie: replie.hidden, mesure: mesure() };
        // La bulle du découpage se posait très exactement sur le tiroir
        // qu'elle annonce. On regarde si les deux se croisent encore.
        showToast('Morceau rangé dans le tiroir');
        poserLeTiroirDesMorceaux();
        const b = bande.getBoundingClientRect();
        const t = document.getElementById('toast-container').getBoundingClientRect();
        const croisent = b.left < t.right && b.right > t.left
            && b.top < t.bottom && b.bottom > t.top;
        morceauxEnAttente = []; majLeTiroirDesMorceaux();
        return { rien: false, ferme, pliee, ouvert, refermee, croisent,
                 bulle: [t.x, t.y, t.width, t.height].map(Math.round),
                 tiroir: [b.x, b.y, b.width, b.height].map(Math.round) };
    });
    // 720 et non plus 640 : le bouton dit maintenant « sur la page
    // d'exercices » — « Tout poser sur cette page le pose en fait sur une
    // autre page » —, onze lettres de plus, soixante-cinq pixels. Un libellé
    // vrai vaut ces pixels ; le tiroir reste sur une ligne, à peine plus de
    // la moitié d'un écran de 1280.
    r.verifie('LE TIROIR TIENT SUR UNE LIGNE, et ne mange plus le quart du bas',
        !tiroirCompact.rien && tiroirCompact.ferme.h <= 86 && tiroirCompact.ferme.l <= 720,
        JSON.stringify(tiroirCompact.ferme));
    // Avant : six boutons et vingt-deux mots, dont deux phrases entières.
    r.verifie('il ne porte que ce qui sert à prendre un morceau : quatre boutons, six mots',
        !tiroirCompact.rien && tiroirCompact.ferme.boutons <= 4
        && tiroirCompact.ferme.mots <= 8, JSON.stringify(tiroirCompact.ferme));
    r.verifie('LA SECONDE LIGNE NE PARAÎT QUE SI ON LA DEMANDE',
        tiroirCompact.pliee === true && tiroirCompact.ouvert.deplie === true
        && tiroirCompact.ouvert.pagination === true && tiroirCompact.ouvert.phrase === true,
        JSON.stringify(tiroirCompact.ouvert));
    r.verifie('et le même bouton la referme',
        tiroirCompact.refermee.replie === true
        && tiroirCompact.refermee.mesure.h === tiroirCompact.ferme.h,
        JSON.stringify(tiroirCompact.refermee));
    // LA BULLE SE RANGE AU-DESSUS DU TIROIR, ET NON DESSUS. Elle annonce le
    // morceau qui vient d'y entrer : elle le cachait en le disant.
    r.verifie('LA BULLE DU DÉCOUPAGE NE SE POSE PLUS SUR LE TIROIR',
        tiroirCompact.croisent === false, JSON.stringify(tiroirCompact));

    // =====================================================================
    // CE QU'ON A JETÉ NE REVIENT PAS
    // « ⌁ Repérer » relit la page et retrouve évidemment les mêmes blocs : on
    // jetait le bandeau d'en-tête, on relançait le repérage, il était là de
    // nouveau. Et les ciseaux restaient armés après la pose, si bien que le
    // clic suivant retaillait au lieu de choisir.
    // =====================================================================
    const jete2 = await page.evaluate(async () => {
        const c = document.createElement('canvas');
        c.width = 800; c.height = 1100;
        const g = c.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, 800, 1100);
        g.fillStyle = '#111';
        const pave = (haut) => { for (let i = 0; i < 6; i++) g.fillRect(80, haut + i * 22, 620, 9); };
        pave(90); pave(430); pave(780);
        const url = c.toDataURL('image/png');
        const img = new Image();
        await new Promise(ok => { img.onload = ok; img.src = url; });
        imageCache[url] = img;
        panX = 0; panY = 0; zoom = 1;
        images.length = 0; morceauxEnAttente = []; majLeTiroirDesMorceaux();
        const doc = { id: nextId++, x: 100, y: 60, w: 400, h: 550, cx: 0, cy: 0, cw: 800, ch: 1100,
                      src: url, fileName: 'exos.png', z: globalZ++ };
        images.push(doc);
        selectedItems = [{ type: 'image', id: doc.id }];
        majBarreDocument();

        const premier = repererLesExercices();
        // On en jette un, puis on relance le repérage sur la MÊME page.
        const vise = morceauxEnAttente[1].id;
        jeterLeMorceau(vise);
        const apresJet = morceauxEnAttente.length;
        const second = repererLesExercices();
        const apresSecond = morceauxEnAttente.length;

        // Et vider le tiroir vaut jet, lui aussi.
        viderLeTiroirDesMorceaux();
        const troisieme = repererLesExercices();
        return { premier, apresJet, second, apresSecond, troisieme,
                 tiroir: morceauxEnAttente.length };
    });
    r.egal('le repérage trouve les trois blocs', jete2.premier, 3);
    r.egal('on en jette un : il en reste deux', jete2.apresJet, 2);
    r.egal('relancer le repérage ne ramène pas celui qu\'on a jeté',
        { nouveaux: jete2.second, tiroir: jete2.apresSecond }, { nouveaux: 0, tiroir: 2 });
    r.egal('et vider le tiroir vaut jet : plus rien ne revient',
        { nouveaux: jete2.troisieme, tiroir: jete2.tiroir }, { nouveaux: 0, tiroir: 0 });

    // POSER TERMINE LE DÉCOUPAGE, et le curseur dit quand les ciseaux sont armés.
    const finDeDecoupe = await page.evaluate(() => {
        const doc = images.find(o => o.pluginData === undefined || o.pluginData.id !== 'morceau');
        const canevas = document.getElementById('board');
        morceauxEnAttente = [];
        basculerLaDecoupe(true);
        updateCursor();
        const arme = { actif: decoupeActive, croix: canevas.classList.contains('cursor-crosshair'),
                       main: canevas.classList.contains('cursor-grab') };
        const rr = { x: doc.x + doc.w * 0.1, y: doc.y + doc.h * 0.1, l: doc.w * 0.4, h: doc.h * 0.15 };
        decoupeGeste = { obj: doc, debut: { x: rr.x, y: rr.y }, rect: rr };
        finirGesteDeDecoupe();
        const avantPose = decoupeActive;
        poserTousLesMorceaux();
        updateCursor();
        const apres = { actif: decoupeActive, croix: canevas.classList.contains('cursor-crosshair') };
        // ET ON PEUT ENFIN LE PRENDRE : le clic ne retaille plus.
        const m = images.find(o => o.pluginData && o.pluginData.id === 'morceau');
        selectedItems = [];
        setMode('pointer');
        const pos = { x: m.x + m.w / 2, y: m.y + m.h / 2 };
        canevas.dispatchEvent(new PointerEvent('pointerdown', {
            pointerId: 21, pointerType: 'mouse', isPrimary: true, buttons: 1,
            clientX: pos.x * zoom + panX, clientY: pos.y * zoom + panY,
            bubbles: true, cancelable: true }));
        canevas.dispatchEvent(new PointerEvent('pointerup', {
            pointerId: 21, pointerType: 'mouse', isPrimary: true,
            clientX: pos.x * zoom + panX, clientY: pos.y * zoom + panY,
            bubbles: true, cancelable: true }));
        return { arme, avantPose, apres,
                 choisi: selectedItems.length === 1 && selectedItems[0].id === m.id,
                 morceaux: images.filter(o => o.pluginData && o.pluginData.id === 'morceau').length };
    });
    r.egal('ciseaux armés, le curseur est une croix — pas une main',
        { croix: finDeDecoupe.arme.croix, main: finDeDecoupe.arme.main }, { croix: true, main: false });
    r.egal('ils restent armés tant qu\'on découpe', finDeDecoupe.avantPose, true);
    r.egal('poser les repose, et le curseur cesse d\'annoncer un tracé',
        { actif: finDeDecoupe.apres.actif, croix: finDeDecoupe.apres.croix },
        { actif: false, croix: false });
    r.verifie('et le morceau posé se laisse enfin prendre, sans être retaillé',
        finDeDecoupe.choisi && finDeDecoupe.morceaux === 1, JSON.stringify(finDeDecoupe));

    // LE RETOUR EN ARRIÈRE EST GRATUIT : un morceau n'est qu'un cadrage sur la
    // page entière, donc le rognage le retaille — et peut lui rendre ce qu'on
    // lui a coupé de trop.
    const retaille = await page.evaluate(async () => {
        poserTousLesMorceaux();
        const morceau = images.find(o => o.pluginData && o.pluginData.id === 'morceau');
        if (!morceau) return { enRognage: false, plusGrand: false, aucun: true };
        selectedItems = [{ type: 'image', id: morceau.id }];
        majBarreDocument();
        const avant = { ch: morceau.ch, cy: morceau.cy };
        basculerLeRognage(morceau, true);
        const enRognage = !!morceau.isCropping;
        // On rend au morceau cent pixels de page vers le bas
        morceau.ch = Math.min(morceau.ch + 100, 100000);
        basculerLeRognage(morceau, false);
        return { enRognage, avant, apres: { ch: morceau.ch }, plusGrand: morceau.ch > avant.ch };
    });
    r.verifie('un morceau se remet en rognage', retaille.enRognage, JSON.stringify(retaille));
    r.verifie('et peut reprendre du terrain sur la page', retaille.plusGrand, JSON.stringify(retaille));

    // =====================================================================
    // AGRANDI, IL RÉCLAME UNE PAGE PLUS FINE
    // Un morceau posé trois fois plus grand montrait trois fois les mêmes
    // pixels : on projetait du flou. Il porte maintenant la clé de son
    // document et sait redemander SA page, rendue à la finesse qu'il faut.
    // =====================================================================
    const finesse = await page.evaluate(async ({ octets }) => {
        panX = 0; panY = 0; zoom = 1;
        images.length = 0; selectedItems = [];
        morceauxEnAttente = []; majLeTiroirDesMorceaux();
        await poserPdfFeuilletable(new File([new Uint8Array(octets)], 'poly.pdf', { type: 'application/pdf' }));
        await new Promise(r => setTimeout(r, 900));
        const doc = images[0];
        selectedItems = [{ type: 'image', id: doc.id }];
        majBarreDocument();

        basculerLaDecoupe(true);
        const rect = { x: doc.x + doc.w * 0.1, y: doc.y + doc.h * 0.1, l: doc.w * 0.3, h: doc.h * 0.2 };
        decoupeGeste = { obj: doc, debut: { x: rect.x, y: rect.y }, rect };
        const m = finirGesteDeDecoupe();
        basculerLaDecoupe(false);
        if (!m) return { rate: true };
        const cleAuTiroir = !!m.cle;

        // ON REGARDE DE PRÈS. Posé au zoom 1, un morceau agrandi trois fois
        // tombe pile sur ce que la qualité de base fournit — il ne manque
        // rien, il n'y a rien à observer, et la mesure dépendrait alors du
        // réglage de qualité qu'un bloc précédent a pu changer. Au zoom 3, il
        // manque des pixels quelle que soit la finesse de départ.
        zoom = 3;
        poserTousLesMorceaux();
        const morceau = images.find(o => o.pluginData && o.pluginData.id === 'morceau');
        if (!morceau) return { rate: true };
        const avant = {
            cw: morceau.cw, memeSrc: morceau.src === doc.src,
            // Combien de pixels d'écran pour un pixel de la page : au-dessus
            // de 1, on étire.
            finesse: (morceau.w * zoom) / morceau.cw
        };
        // PERSONNE NE LE DEMANDE À LA MAIN. L'affinage part tout seul de la
        // pose, après le délai qui laisse le geste se poser.
        await new Promise(r => setTimeout(r, 1400));
        const apres = {
            cw: morceau.cw, memeSrc: morceau.src === doc.src,
            finesse: (morceau.w * zoom) / morceau.cw
        };
        return { cleAuTiroir, cle: !!morceau.pluginData.cle, avant, apres,
                 agrandi: morceau.w / m.w };
    }, { octets: pdf });
    r.verifie('la clé du document voyage avec le morceau, du tiroir au tableau',
        finesse.cleAuTiroir && finesse.cle, JSON.stringify(finesse));
    r.verifie('posé agrandi, il réclame plus de pixels qu\'il n\'en a',
        finesse.agrandi > 1.5 && finesse.avant.finesse > 1.15, JSON.stringify(finesse));
    r.verifie('la page est redemandée plus fine TOUTE SEULE, et il en a assez',
        finesse.apres.cw > finesse.avant.cw * 1.1
        && finesse.apres.finesse < finesse.avant.finesse, JSON.stringify(finesse));
    // Six morceaux d'un poly ne pèsent pas six pages : c'est tout l'intérêt du
    // partage, et affiner ne doit pas le rompre.
    r.verifie('et le document le suit sur la MÊME image : on n\'en garde pas deux',
        finesse.avant.memeSrc && finesse.apres.memeSrc, JSON.stringify(finesse));

    // ET L'INVERSE, QUI EST LE VRAI PIÈGE : le document reste montré petit à
    // côté du morceau agrandi. Ils partagent la même page rendue — affiner
    // pour le document, qui n'a besoin de rien, ramenait la page à sa taille
    // modeste et rendait flou le morceau d'à côté.
    const partageDeLaPage = await page.evaluate(async () => {
        // « Poser » envoie les exercices sur leur page : le document est resté
        // sur la sienne, et l'on y revient avant de s'en servir — c'est le
        // geste de l'enseignant, par la vignette de retour ou Page↑.
        const surSaPage = chercherImageDansLesPages(o => o.pluginData && o.pluginData.id === 'pdfDoc');
        if (surSaPage && surSaPage.pageDuTableau !== currentPageIndex) loadPage(surSaPage.pageDuTableau);
        const doc = images.find(o => o.pluginData && o.pluginData.id === 'pdfDoc');
        // Le morceau peut vivre sur la page des exercices, le document sur la
        // sienne : ils partagent pourtant la même page rendue, et c'est
        // justement ce que ce contrôle éprouve.
        const trouve = chercherImageDansLesPages(o => o.pluginData && o.pluginData.id === 'morceau');
        const morceau = trouve && trouve.doc;
        if (!doc || !morceau) return { rate: true };
        const besoin = { doc: (doc.w * zoom) / doc.cw, morceau: (morceau.w * zoom) / morceau.cw };
        const avant = { cw: morceau.cw, src: morceau.src };
        const change = await affinerLaPage(doc);
        const img = imageCache[doc.src];
        const dansLImage = !!img && doc.cx + doc.cw <= (img.naturalWidth || 0) + 1
            && doc.cy + doc.ch <= (img.naturalHeight || 0) + 1;
        return { besoin, avant: { cw: avant.cw }, apres: { cw: morceau.cw },
                 memeSrc: morceau.src === doc.src, change, dansLImage,
                 cadre: { cw: Math.round(doc.cw), ch: Math.round(doc.ch),
                          NW: img && img.naturalWidth, NH: img && img.naturalHeight } };
    });
    r.verifie('le document montré petit est bien le moins exigeant des deux',
        partageDeLaPage.besoin.doc < partageDeLaPage.besoin.morceau, JSON.stringify(partageDeLaPage));
    r.verifie('et affiner pour lui ne rend pas flou le morceau agrandi d\'à côté',
        partageDeLaPage.apres.cw >= partageDeLaPage.avant.cw - 0.5 && partageDeLaPage.memeSrc,
        JSON.stringify(partageDeLaPage));
    // L'affinage redimensionne l'image ET le cadrage : s'ils se désaccordent,
    // le document montre une région qui n'existe plus, et tout ce qu'on y
    // découpe ensuite tombe dans le vide.
    r.verifie('et le cadrage du document reste dans son image',
        partageDeLaPage.dansLImage, JSON.stringify(partageDeLaPage.cadre));

    // =====================================================================
    // CHANGER DE PAGE DEPUIS LE TIROIR
    // Découper sur la page 1, coller sur la page 2 : c'est le geste de qui
    // refait une fiche d'exercices.
    // =====================================================================
    const pagesDuTiroir = await page.evaluate(() => {
        // On repose la vue : les deux blocs précédents regardaient la page de
        // très près pour mesurer sa finesse, et un zoom laissé en l'air
        // changerait la taille des morceaux qu'on découpe ici.
        zoom = 1;
        // « Poser » envoie les exercices sur leur page : le document est resté
        // sur la sienne, et l'on y revient avant de s'en servir — c'est le
        // geste de l'enseignant, par la vignette de retour ou Page↑.
        const surSaPage = chercherImageDansLesPages(o => o.pluginData && o.pluginData.id === 'pdfDoc');
        if (surSaPage && surSaPage.pageDuTableau !== currentPageIndex) loadPage(surSaPage.pageDuTableau);
        const doc = images.find(o => o.pluginData && o.pluginData.id === 'pdfDoc');
        images.length = 0; images.push(doc);
        morceauxEnAttente = []; majLeTiroirDesMorceaux();
        basculerLaDecoupe(true);
        [0.15, 0.5].forEach(p => {
            const r = { x: doc.x + doc.w * 0.1, y: doc.y + doc.h * p, l: doc.w * 0.3, h: doc.h * 0.18 };
            decoupeGeste = { obj: doc, debut: { x: r.x, y: r.y }, rect: r };
            finirGesteDeDecoupe();
        });
        basculerLaDecoupe(false);
        const pagesAvant = pages.length;
        const surLaUne = images.length;
        const libelleAvant = document.getElementById('bm-page').textContent;

        const indexAvant = currentPageIndex;
        document.getElementById('bm-page-plus').click();
        const indexBlanche = currentPageIndex;
        const neuve = {
            pages: pages.length - pagesAvant,
            // ON NE DEMANDE PLUS SI ELLE EST LA DERNIÈRE, MAIS SI ELLE EST
            // CONTRE CELLE D'OÙ L'ON VIENT. « Dernière » était l'accident de
            // l'ancien « pages.push » : depuis que le « ＋ » insère après la
            // page courante — « ajouter des feuilles entre deux existantes » —
            // une page neuve est récente sans être au bout. Le nom du contrôle
            // dit « ouvre une page vierge et s'y rend » : c'est cela qu'il
            // mesure maintenant, plus le rang où elle tombe.
            juteApres: currentPageIndex === indexAvant + 1,
            index: currentPageIndex,
            total: pages.length,
            vide: images.length === 0,
            // LE TIROIR TRAVERSE : il n'appartient à aucune page.
            tiroir: morceauxEnAttente.length,
            visible: !document.getElementById('bande-morceaux').hidden,
            libelle: document.getElementById('bm-page').textContent
        };

        poserTousLesMorceaux();
        const posee = { ici: images.filter(o => o.pluginData && o.pluginData.id === 'morceau').length,
                        tiroir: morceauxEnAttente.length,
                        surPlace: currentPageIndex === indexBlanche,
                        surLeurPage: !!pages[currentPageIndex].pageDesMorceaux };

        // LA PAGE DU DOCUMENT N'A PAS BOUGÉ. C'est la vraie garantie, et elle
        // se lit sur la page du document elle-même plutôt que sur « celle
        // d'avant » : le rang des pages dépend de ce que les blocs précédents
        // ont posé, et une vérification qui s'appuie dessus mesure le décor.
        const ouEstLeDoc = chercherImageDansLesPages(o => o.pluginData && o.pluginData.id === 'pdfDoc');
        const chezLeDocument = ouEstLeDoc.pageDuTableau === currentPageIndex
            ? images : (pages[ouEstLeDoc.pageDuTableau].images || []);
        const pageDuDocument = {
            doc: chezLeDocument.filter(o => o.pluginData && o.pluginData.id === 'pdfDoc').length,
            morceaux: chezLeDocument.filter(o => o.pluginData && o.pluginData.id === 'morceau').length
        };

        document.getElementById('bm-page-prec').click();
        const revenu = { index: currentPageIndex,
                         morceaux: images.filter(o => o.pluginData && o.pluginData.id === 'morceau').length,
                         doc: images.filter(o => o.pluginData && o.pluginData.id === 'pdfDoc').length,
                         libelle: document.getElementById('bm-page').textContent };
        // ET PAR L'AUTRE BOUT : la pagination du tiroir du bas change la page
        // elle aussi, celle du tiroir à morceaux ne doit pas mentir.
        document.getElementById('btn-ecran-page-suiv').click();
        const parLAutreBout = { index: currentPageIndex,
                                libelle: document.getElementById('bm-page').textContent,
                                bas: document.getElementById('ecran-page-rang').textContent };
        return { pagesAvant, surLaUne, libelleAvant, neuve, posee, pageDuDocument, revenu, parLAutreBout };
    });
    r.egal('＋ ouvre une page vierge, s\'y rend, et la met contre celle d\'où l\'on vient',
        { pages: pagesDuTiroir.neuve.pages, juteApres: pagesDuTiroir.neuve.juteApres,
          vide: pagesDuTiroir.neuve.vide },
        { pages: 1, juteApres: true, vide: true },
        JSON.stringify(pagesDuTiroir.neuve));
    r.egal('le tiroir traverse le changement de page, vignettes comprises',
        { tiroir: pagesDuTiroir.neuve.tiroir, visible: pagesDuTiroir.neuve.visible },
        { tiroir: 2, visible: true });
    // La pagination du tiroir doit NOMMER LA PAGE OÙ L'ON EST, sur le total du
    // tableau. Elle attendait « pagesAvant + 1 » — c'est-à-dire la dernière —,
    // ce qui ne mesurait pas sa fidélité mais la place où l'ancien « ＋ »
    // ajoutait. Elle est fidèle si elle dit le rang courant, où qu'il soit.
    r.verifie('et sa pagination suit celle du tableau',
        pagesDuTiroir.neuve.libelle !== pagesDuTiroir.libelleAvant
        && pagesDuTiroir.neuve.libelle
            === (pagesDuTiroir.neuve.index + 1) + '/' + pagesDuTiroir.neuve.total,
        JSON.stringify(pagesDuTiroir));
    // « POSER » N'ATTERRIT JAMAIS SUR LA PAGE DU DOCUMENT — c'était la
    // demande d'origine : « en faisant une découpe, cela s'est encore mis à
    // côté plutôt que dans une nouvelle page ». Les bouts partent sur la page
    // d'exercices de ce document, qui se retrouve toute seule d'un découpage à
    // l'autre : « si je recoupe des nouveaux bouts sur le PDF, ça écrase la
    // page des bouts précédents ».
    //
    // MAIS UNE PAGE BLANCHE OÙ L'ON SE TROUVE EST DÉJÀ UNE RÉPONSE À « OÙ ? ».
    // « Si on crée une nouvelle page et que l'on met Poser, cela se pose là. »
    // On vient d'appuyer sur le « ＋ » exprès pour cela ; partir chercher
    // ailleurs téléporterait loin de l'endroit qu'on venait de préparer. Les
    // deux règles ne se contredisent pas : la page du document n'est jamais
    // vide, elle porte le document.
    r.verifie('« Poser » les envoie sur la page blanche où l\'on est, tiroir vidé',
        pagesDuTiroir.posee.surPlace === true && pagesDuTiroir.posee.tiroir === 0
        && pagesDuTiroir.posee.ici === 2, JSON.stringify(pagesDuTiroir.posee));
    r.verifie('et cette page devient la page d\'exercices du document',
        pagesDuTiroir.posee.surLeurPage === true, JSON.stringify(pagesDuTiroir.posee));
    r.egal('la page du document, elle, n\'a pas bougé',
        pagesDuTiroir.pageDuDocument, { doc: 1, morceaux: 0 });
    // Les deux paginations disent LA MÊME CHOSE : c'est cela qu'on éprouve, et
    // non un rang écrit en dur — le nombre de pages dépend désormais de ce que
    // les blocs d'avant ont posé.
    r.egal('changer de page par la pagination du bas met à jour celle du tiroir',
        pagesDuTiroir.parLAutreBout.libelle, pagesDuTiroir.parLAutreBout.bas,
        JSON.stringify(pagesDuTiroir.parLAutreBout));

    await page.evaluate(() => {
        basculerLaDecoupe(false);
        images.length = 0; selectedItems = []; majBarreDocument(); draw();
    });

    // ==================================================================
    // LE CACHE BLANC : DE QUOI ÉCRIRE PAR-DESSUS
    //
    // « Rajouter une icône pour dessiner un rectangle blanc, pour avoir une
    // zone d'écriture. » On couvre la réponse imprimée et l'on écrit à la
    // place : c'est l'exercice refait au tableau.
    //
    // CE QUI EN FAIT UN CACHE ET NON UN DESSIN : il s'accroche à la PAGE. Un
    // rectangle blanc posé sur l'écran serait à côté dès qu'on déplace ou
    // qu'on tourne. Le mécanisme existait déjà pour tout ce qu'on trace ; on
    // éprouve ici qu'un cache en profite.
    //
    // ET LE PIÈGE QU'IL FALLAIT ÉVITER : poser le blanc dans le stylo aurait
    // laissé le crayon en blanc après coup, et l'on aurait écrit en blanc sur
    // du blanc. Le contrôle regarde donc AUSSI la couleur du stylo, avant et
    // après.
    // ==================================================================
    const leCache = await page.evaluate(async () => {
        images.length = 0; rectangles.length = 0; selectedItems = [];
        panX = 0; panY = 0; zoom = 1;
        images.push({ id: nextId++, x: 100, y: 100, w: 600, h: 500, cx: 0, cy: 0, cw: 600, ch: 500,
                      src: 'x', z: globalZ++, nomFichier: 'doc.pdf',
                      pluginData: { id: 'pdfDoc', page: 1, pages: 3 } });
        selectedItems = [{ type: 'image', id: images[0].id }];
        updateStyleBarContext(); majBarreDocument();
        await new Promise(ok => setTimeout(ok, 400));
        const b = document.getElementById('doc-outil-cache');
        return { bouton: !!b, stylo: activeStyle.strokeColor };
    });
    r.verifie('le groupe « Annoter » du document porte un bouton de cache',
        leCache.bouton, JSON.stringify(leCache));

    // ON PASSE PAR LE VRAI CHEMIN, sans forcer le groupe à paraître : c'est en
    // le forçant que le premier contrôle avait laissé passer la panne. « Le
    // cache blanc ne fonctionne pas » : le rectangle ne figurait pas parmi les
    // outils d'annotation, si bien que le bouton EFFAÇAIT le contexte et
    // resélectionnait le document — il se sabordait lui-même. Et comme le
    // document redevenait un objet qu'on tient, le trait qu'on traçait ensuite
    // ne se sélectionnait plus : les clics allaient sur la page.
    const enAnnotant = await page.evaluate(async () => {
        document.getElementById('doc-outil-cache').click();
        await new Promise(ok => setTimeout(ok, 300));
        return { annote: docEnAnnotation !== null, mode,
                 drapeau: estUnCacheBlanc(),
                 choisi: selectedItems.map(s => s.type).join(',') };
    });
    r.egal('le bouton met le document EN ANNOTATION, il ne le resélectionne pas',
        enAnnotant, { annote: true, mode: 'rectangle', drapeau: true, choisi: '' });

    // ET PAS DE BARRE DE STYLE AVEC LUI.
    //
    // « Pour le rectangle blanc du PDF, ne mets pas la barre de style du coup. »
    // Elle s'ouvrait par-dessus la page avec la couleur, l'épaisseur, le
    // pointillé et le remplissage — quatre réglages dont AUCUN ne s'applique :
    // « styleDuRectangle » force le blanc opaque sans contour, c'est la
    // définition de l'outil. Une barre qui montre des réglages sans effet ne
    // fait pas qu'encombrer la page, elle ment.
    //
    // ON ÉPROUVE LES DEUX SENS, sans quoi « la barre est cachée » se
    // confondrait avec « la barre ne paraît jamais » : elle doit revenir dès
    // qu'on reprend un outil qui a, lui, quelque chose à régler.
    const barreDuStyle = () => page.evaluate(() => {
        const b = document.getElementById('bar-style');
        return { visible: b.classList.contains('visible'),
                 large: Math.round(b.getBoundingClientRect().width) };
    });
    const avecLeCache = await barreDuStyle();
    r.verifie('le cache blanc n\'ouvre pas la barre de style : il n\'a rien à régler',
        avecLeCache.visible === false, JSON.stringify(avecLeCache));

    // LA BARRE DU DOCUMENT, ELLE, RESTE À L'ÉCRAN — c'est par elle qu'on est
    // arrivé, et c'est par elle qu'on repart prendre le crayon. On regarde ce
    // qui est MONTRÉ, et non la classe : j'avais d'abord lu « visible » dans la
    // liste des classes, et un sabotage a montré que ce contrôle-là ne pouvait
    // pas tomber — « majBarreDocument » repasse dans la seconde qui suit et
    // remet la classe. Une règle de feuille de style qui cacherait la barre,
    // elle, ne se serait jamais vue.
    const barreDuDoc = await page.evaluate(() => {
        const d = document.getElementById('bar-document');
        const b = d.getBoundingClientRect();
        return { affichee: getComputedStyle(d).display !== 'none'
                           && getComputedStyle(d).visibility !== 'hidden',
                 large: Math.round(b.width), haut: Math.round(b.height) };
    });
    r.verifie('mais la barre du document reste à l\'écran, pour en sortir',
        barreDuDoc.affichee && barreDuDoc.large > 100 && barreDuDoc.haut > 10,
        JSON.stringify(barreDuDoc));

    const avecLeCrayon = await page.evaluate(async () => {
        document.getElementById('doc-outil-crayon').click();
        await new Promise(ok => setTimeout(ok, 250));
        const b = document.getElementById('bar-style');
        return { visible: b.classList.contains('visible'), drapeau: estUnCacheBlanc() };
    });
    r.egal('et elle revient avec le crayon, qui a une couleur et une épaisseur',
        avecLeCrayon, { visible: true, drapeau: false });

    // On revient au cache pour la suite du chapitre.
    await page.evaluate(async () => {
        document.getElementById('doc-outil-cache').click();
        await new Promise(ok => setTimeout(ok, 250));
    });
    await page.waitForTimeout(150);
    await page.mouse.click(250, 250);
    await page.waitForTimeout(150);
    await page.mouse.click(450, 380);
    await page.waitForTimeout(250);

    const leCachePose = await page.evaluate(() => {
        const r = rectangles[rectangles.length - 1];
        if (!r) return null;
        return { cache: !!r.cache, fond: r.fillColor, opacite: r.fillOpacity, trait: r.color,
                 accroche: r.surObjet ? r.surObjet.type : null,
                 page: r.surPage ? r.surPage.page : null,
                 stylo: activeStyle.strokeColor };
    });
    r.verifie('un cache se pose, blanc et opaque',
        !!leCachePose && leCachePose.cache && leCachePose.fond === '#ffffff' && leCachePose.opacite === 1
        && leCachePose.trait === '#ffffff', JSON.stringify(leCachePose));
    r.egal('il s\'accroche à la page, et à SA page : il la suivra et se rangera avec elle',
        leCachePose && { accroche: leCachePose.accroche, page: leCachePose.page }, { accroche: 'image', page: 1 });
    r.egal('et le stylo n\'a pas viré au blanc : on écrirait en blanc sur blanc',
        leCachePose && leCachePose.stylo, leCache.stylo);

    const apres = await page.evaluate(async () => {
        setMode('freehand');
        await new Promise(ok => setTimeout(ok, 120));
        const encore = { drapeau: estUnCacheBlanc(), stylo: activeStyle.strokeColor };
        // Repris à la main, le rectangle redevient un rectangle ordinaire.
        setMode('rectangle');
        await new Promise(ok => setTimeout(ok, 120));
        return { ...encore, apresRectangle: estUnCacheBlanc() };
    });
    r.egal('prendre un autre outil range le cache, sans toucher au stylo',
        { drapeau: apres.drapeau, stylo: apres.stylo }, { drapeau: false, stylo: leCache.stylo });
    r.egal('et reprendre le rectangle à la main donne un vrai rectangle',
        apres.apresRectangle, false);

    await page.evaluate(() => {
        images.length = 0; rectangles.length = 0; selectedItems = [];
        setMode('pointer'); updateStyleBarContext(); draw();
    });

    // =====================================================================
    // ON RESTE DANS LE MODE DANS LEQUEL ON EST
    //
    // « Quand le PDF est en mode projection et qu'on revient sur le PDF, ce
    // serait bien qu'il soit toujours en mode projection. On reste dans le mode
    // dans lequel on est. »
    //
    // Poser des exercices change de page du tableau, et une projection ne peut
    // pas suivre : le document reste sur la sienne. Mais ce n'est pas la classe
    // qui a demandé d'arrêter de projeter — c'est un aller-retour. La projection
    // se met donc en PAUSE, et la page du document la retrouve en revenant.
    //
    // DEUX DÉFAUTS ICI, ET LE PREMIER ÉTAIT MESURABLE : le drapeau « on le
    // projetait », noté au découpage et recopié par « poser un morceau seul »,
    // était PERDU par « Poser » — la vignette de retour ramenait alors le
    // document au tableau au lieu de le rendre en grand.
    // =====================================================================
    const laScene = async () => await page.evaluate(async () => {
        const c = document.createElement('canvas');
        c.width = 600; c.height = 800;
        const g = c.getContext('2d'); g.fillStyle = '#eee'; g.fillRect(0, 0, 600, 800);
        const url = c.toDataURL('image/png');
        const img = new Image();
        await new Promise(ok => { img.onload = ok; img.src = url; });
        imageCache[url] = img;
        // UN TABLEAU D'UNE SEULE PAGE, pour que les rangs se lisent sans compter
        // ce que les blocs précédents ont laissé.
        pages.length = 0; pages.push(createNewPage()); currentPageIndex = 0;
        panX = 0; panY = 0; zoom = 1;
        images.length = 0; rectangles.length = 0; selectedItems = [];
        morceauxEnAttente = []; majLeTiroirDesMorceaux();
        const doc = { id: nextId++, x: 0, y: 0, w: 300, h: 400, cx: 0, cy: 0, cw: 600, ch: 800,
                      src: url, fileName: 'poly.png', z: globalZ++,
                      pluginData: { id: 'pdfDoc', cle: 'zz', page: 1, pages: 3 } };
        images.push(doc);
        documentsPdf.set('zz', { pages: 3 });
        selectedItems = [{ type: 'image', id: doc.id }];
        majBarreDocument();
        return doc.id;
    });

    // Découper sur la page du document, quel que soit l'endroit où l'on est.
    const couper = (combien) => page.evaluate((n) => {
        loadPage(0);
        const d = images.find(o => o.pluginData && o.pluginData.id === 'pdfDoc');
        basculerLaDecoupe(true);
        for (let i = 0; i < n; i++) {
            const rr = { x: d.x + d.w * 0.1, y: d.y + d.h * (0.1 + i * 0.25), l: d.w * 0.4, h: d.h * 0.2 };
            decoupeGeste = { obj: d, debut: { x: rr.x, y: rr.y }, rect: rr };
            finirGesteDeDecoupe();
        }
        basculerLaDecoupe(false);
        return morceauxEnAttente.length;
    }, combien);

    await laScene();
    const enPause = await page.evaluate(() => {
        // On projette « toute la largeur » : le cadrage doit voyager avec la
        // pause, sinon on revient sur une page entière qu'on n'a pas demandée.
        presenterLeDocument('largeur');
        return { etat: etatDuPleinEcran(), cadrage: cadrageDePresentation, pageDuDocument: currentPageIndex };
    });
    r.egal('on projette le document, en largeur',
        { etat: enPause.etat, cadrage: enPause.cadrage }, { etat: 1, cadrage: 'largeur' });

    await couper(2);
    const posee = await page.evaluate(() => {
        const auTiroir = morceauxEnAttente.map(m => !!m.projete);
        poserTousLesMorceaux();
        return {
            auTiroir,
            // LE DRAPEAU SURVIT À LA POSE : c'est lui que la vignette de retour lit.
            surLesPoses: images.filter(o => o.pluginData && o.pluginData.id === 'morceau')
                               .map(o => !!o.pluginData.projete),
            page: currentPageIndex, etat: etatDuPleinEcran(),
            // L'écran, lui, est gardé : la classe ne voit pas reparaître les barres.
            nu: document.body.classList.contains('focus-mode'),
            enPause: (typeof projectionEnPause !== 'undefined' && !!projectionEnPause)
        };
    });
    r.verifie('le tiroir sait qu\'on projetait au moment du découpage',
        posee.auTiroir.length === 2 && posee.auTiroir.every(Boolean), JSON.stringify(posee));
    r.verifie('et les morceaux POSÉS le savent encore — c\'est ce qui était perdu',
        posee.surLesPoses.length === 2 && posee.surLesPoses.every(Boolean), JSON.stringify(posee));
    r.verifie('poser range la projection sans rendre les barres, et la met en pause',
        posee.etat === 0 && posee.nu === true && posee.enPause === true, JSON.stringify(posee));

    const retour = await page.evaluate(() => {
        loadPage(0);   // le geste des flèches du coin, ou de Page↑
        return { etat: etatDuPleinEcran(), cadrage: cadrageDePresentation,
                 page: currentPageIndex, enPause: (typeof projectionEnPause !== 'undefined' && !!projectionEnPause) };
    });
    r.egal('revenir sur la page du document le rend en grand, dans son cadrage',
        { etat: retour.etat, cadrage: retour.cadrage, enPause: retour.enPause },
        { etat: 1, cadrage: 'largeur', enPause: false });

    // UNE TROISIÈME PAGE NE RALLUME RIEN, et la pause attend : ce serait
    // projeter la page de quelqu'un d'autre.
    await laScene();
    await page.evaluate(() => presenterLeDocument());
    await couper(1);
    const ailleurs = await page.evaluate(() => {
        poserTousLesMorceaux();
        pages.push(createNewPage());
        loadPage(pages.length - 1);
        const surLaTierce = { etat: etatDuPleinEcran(), enPause: (typeof projectionEnPause !== 'undefined' && !!projectionEnPause) };
        loadPage(0);
        return { surLaTierce, puis: etatDuPleinEcran() };
    });
    r.verifie('une page qui ne porte pas le document ne rallume rien, et la pause attend',
        ailleurs.surLaTierce.etat === 0 && ailleurs.surLaTierce.enPause === true,
        JSON.stringify(ailleurs));
    r.egal('la page du document, elle, la reprend', ailleurs.puis, 1);

    // ET LE MODE, C'EST AUSSI « LES OUTILS PAR-DESSUS LA PAGE ». Deuxième temps
    // du plein écran : la page reste en grand et les barres reviennent, pour
    // écrire dessus. Revenir en projetant la page NUE ne serait pas le mode
    // qu'on avait.
    await laScene();
    await page.evaluate(() => {
        presenterLeDocument();
        basculerLesBarresDeLaPresentation();   // les outils par-dessus
    });
    await couper(1);
    const avecBarres = await page.evaluate(() => {
        const avant = { etat: etatDuPleinEcran(), nu: document.body.classList.contains('focus-mode') };
        poserTousLesMorceaux();
        loadPage(0);
        return { avant, apres: { etat: etatDuPleinEcran(),
                                 nu: document.body.classList.contains('focus-mode') } };
    });
    r.egal('on revient avec les outils par-dessus la page, si c\'est ainsi qu\'on travaillait',
        avecBarres, { avant: { etat: 2, nu: false }, apres: { etat: 2, nu: false } });

    // ET « TOUT REMETTRE » Y RENONCE. Sortir du tableau nu, c'est dire
    // « rends-moi tout » : rallumer le plein écran au prochain passage sur la
    // page du document serait le contraire de ce qu'on vient de demander.
    await laScene();
    await page.evaluate(() => presenterLeDocument());
    await couper(1);
    const croix = await page.evaluate(() => {
        poserTousLesMorceaux();
        const avant = (typeof projectionEnPause !== 'undefined' && !!projectionEnPause);
        poserLAffichage(0);
        const apres = (typeof projectionEnPause !== 'undefined' && !!projectionEnPause);
        loadPage(0);
        return { avant, apres, etat: etatDuPleinEcran() };
    });
    r.egal('« Tout remettre » annule la reprise', croix, { avant: true, apres: false, etat: 0 });

    // =====================================================================
    // OÙ POSER : DEUX ENTRÉES, AU MOMENT DE POSER
    //
    // « Ça ne crée pas une nouvelle page, ça le met sur la page 2 ; il faudrait
    // que ce soit une option. » L'appui simple garde le geste de tous les jours
    // — une fiche d'exercices se construit en plusieurs découpages. L'appui
    // long, ou le clic droit, ouvre le choix.
    // =====================================================================
    await laScene();
    await couper(1);
    const premier = await page.evaluate(() => {
        poserTousLesMorceaux();
        return { pages: pages.length, page: currentPageIndex,
                 dessus: images.filter(o => o.pluginData && o.pluginData.id === 'morceau').length };
    });
    await couper(1);
    const second = await page.evaluate(() => {
        poserTousLesMorceaux();
        return { pages: pages.length, page: currentPageIndex,
                 dessus: images.filter(o => o.pluginData && o.pluginData.id === 'morceau').length };
    });
    r.egal('un simple appui : les bouts suivants rejoignent la page des exercices',
        { pages: second.pages, page: second.page, dessus: second.dessus },
        { pages: premier.pages, page: premier.page, dessus: 2 });

    // =====================================================================
    // LA DÉCOUPE DIT OÙ VA LE MORCEAU
    //
    // « Je ne comprends pas la découpe. » Deux textes mentaient, et c'étaient
    // les deux premiers qu'on lit : l'infobulle du bouton et le message qui
    // arme les ciseaux promettaient tous deux « il se pose à côté ». C'était
    // vrai d'une version d'avant, où le bout se posait aussitôt sur le
    // tableau. On traçait donc un rectangle en guettant le côté du document,
    // où rien n'arrivait, pendant que le morceau descendait dans un tiroir à
    // l'autre bout de l'écran. Le bouton voisin, « Repérer », disait pourtant
    // « au tiroir » : deux boutons qui font la même chose annonçaient deux
    // destinations.
    //
    // LA RÈGLE : tout ce que la découpe écrit nomme le TIROIR, et rien ne
    // promet le côté du document.
    // =====================================================================
    const motsDeLaDecoupe = await page.evaluate(() => {
        const dits = [];
        const vrai = window.showToast;
        window.showToast = (m) => { dits.push(String(m)); };
        loadPage(0);
        const d = images.find(o => o.pluginData && o.pluginData.id === 'pdfDoc');
        basculerLaDecoupe(true);
        const armement = dits[dits.length - 1] || '';
        const rr = { x: d.x + d.w * 0.1, y: d.y + d.h * 0.6, l: d.w * 0.3, h: d.h * 0.1 };
        decoupeGeste = { obj: d, debut: { x: rr.x, y: rr.y }, rect: rr };
        finirGesteDeDecoupe();
        const pose = dits[dits.length - 1] || '';
        basculerLaDecoupe(false);
        window.showToast = vrai;
        morceauxEnAttente = []; majLeTiroirDesMorceaux();
        const bouton = document.getElementById('doc-decouper');
        return {
            bulle: bouton.getAttribute('data-tooltip') || '',
            armement, pose,
            // ET LE REPÉRAGE NE CITE PAS UN BOUTON QUI N'EXISTE PLUS. Il
            // renvoyait à « Poser à côté », disparu depuis deux refontes : le
            // nom qu'il cite doit se lire sur un vrai bouton du tiroir.
            cite: (function () {
                const src = String(repererLesExercices).match(/blocs repérés[^`]*«\s*([^»]+?)\s*»/);
                return src ? src[1] : null;
            })()
        };
    });
    const nommeLeTiroir = (t) => /tiroir/i.test(t) && !/à côté/i.test(t);
    r.verifie('l\'infobulle du bouton dit où part le morceau',
        nommeLeTiroir(motsDeLaDecoupe.bulle), motsDeLaDecoupe.bulle);
    r.verifie('et comment reposer les ciseaux, qui restent pris',
        /Échap/i.test(motsDeLaDecoupe.bulle) && /restent/i.test(motsDeLaDecoupe.bulle),
        motsDeLaDecoupe.bulle);
    r.verifie('le message qui arme les ciseaux le dit aussi',
        nommeLeTiroir(motsDeLaDecoupe.armement), motsDeLaDecoupe.armement);
    r.verifie('et celui qui suit le découpage',
        nommeLeTiroir(motsDeLaDecoupe.pose), motsDeLaDecoupe.pose);
    const citeUnVraiBouton = await page.evaluate((nom) => {
        if (!nom) return { nom, trouve: false };
        const boutons = [...document.querySelectorAll('#bande-morceaux button')]
            .map(b => b.textContent.trim());
        return { nom, trouve: boutons.some(t => t.includes(nom)), boutons };
    }, motsDeLaDecoupe.cite);
    r.verifie('le repérage renvoie à un bouton qui existe vraiment',
        citeUnVraiBouton.trouve, JSON.stringify(citeUnVraiBouton));

    // ET LE SECOND GESTE RESTE, EN DEUX TEMPS QUI SE VOIENT : le « ＋ » de la
    // pagination ouvre une page vierge, « Tout poser » y vide le tiroir. Le
    // bouton « Tout poser sur une page neuve » ne faisait rien d'autre — il
    // portait seulement un second « ＋ », à deux centimètres du premier, qui
    // ne voulait pas dire la même chose. « J'aime pas les trois boutons
    // poser, je suis perdu. »
    await couper(1);   // le tiroir ne paraît qu'avec un morceau dedans
    const neuve = await page.evaluate(async () => {
        document.getElementById('bm-page-plus').click();
        await new Promise(ok => setTimeout(ok, 120));
        // LA PAGE QUE LE « ＋ » VIENT D'OUVRIR : c'est sur ELLE qu'on doit
        // rester, et non à un rang calculé. Le contrôle attendait
        // « second.page + 1 », c'est-à-dire la place où l'ancien « ＋ »
        // ajoutait, au bout ; depuis qu'il insère après la page courante, ce
        // rang n'est plus le sien, alors que l'intention — « on pose là où
        // l'on vient d'ouvrir » — n'a pas changé d'un mot.
        const ouverte = currentPageIndex;
        document.getElementById('bm-ranger').click();
        await new Promise(ok => setTimeout(ok, 200));
        return { pages: pages.length, page: currentPageIndex, ouverte,
                 dessus: images.filter(o => o.pluginData && o.pluginData.id === 'morceau').length };
    });
    r.egal('le « ＋ » puis « Tout poser » ouvrent une page de plus, et n\'y mettent que ces bouts-là',
        { pages: neuve.pages, resteSurLaNeuve: neuve.page === neuve.ouverte, dessus: neuve.dessus },
        { pages: second.pages + 1, resteSurLaNeuve: true, dessus: 1 },
        JSON.stringify(neuve));

    // ET C'EST DÉSORMAIS ELLE QU'ON REJOINT : chercher la page des exercices par
    // le DÉBUT aurait renvoyé les bouts suivants sur la première, et la page
    // neuve n'aurait servi qu'un tour.
    await couper(1);
    const apresLaNeuve = await page.evaluate(() => {
        poserTousLesMorceaux();
        return { pages: pages.length, page: currentPageIndex,
                 dessus: images.filter(o => o.pluginData && o.pluginData.id === 'morceau').length };
    });
    r.egal('le découpage suivant rejoint la page neuve, et non la première',
        apresLaNeuve, { pages: neuve.pages, page: neuve.page, dessus: 2 });


    // ==================================================================
    // LA PAGE BLANCHE OÙ L'ON SE TROUVE EST DÉJÀ UNE RÉPONSE À « OÙ ? »
    //
    // « Si on crée une nouvelle page et que l'on met Poser, cela se pose là. »
    // On appuie sur le « ＋ » du tiroir exprès pour y poser : partir chercher
    // ailleurs la page d'exercices du document, c'est téléporter l'enseignant
    // loin de l'endroit qu'il venait de préparer.
    // ==================================================================
    const surLaPageBlanche = await page.evaluate(async () => {
        const surSaPage = chercherImageDansLesPages(o => o.pluginData && o.pluginData.id === 'pdfDoc');
        if (surSaPage && surSaPage.pageDuTableau !== currentPageIndex) loadPage(surSaPage.pageDuTableau);
        const doc = images.find(o => o.pluginData && o.pluginData.id === 'pdfDoc');
        morceauxEnAttente = []; majLeTiroirDesMorceaux();
        basculerLaDecoupe(true);
        const r1 = { x: doc.x + doc.w * 0.1, y: doc.y + doc.h * 0.1, l: doc.w * 0.3, h: doc.h * 0.2 };
        decoupeGeste = { obj: doc, debut: { x: r1.x, y: r1.y }, rect: r1 };
        finirGesteDeDecoupe();
        basculerLaDecoupe(false);

        // Le « ＋ » du tiroir : une page vierge, et l'on y reste.
        document.getElementById('bm-page-plus').click();
        await new Promise(ok => setTimeout(ok, 120));
        const blanche = currentPageIndex;
        const etaitVide = !boiteDuTravail();

        document.getElementById('bm-ranger').click();
        await new Promise(ok => setTimeout(ok, 200));
        const restee = currentPageIndex === blanche;
        const posesIci = images.filter(o => o.pluginData && o.pluginData.id === 'morceau').length;

        // ET ELLE DEVIENT LA PAGE D'EXERCICES DE CE DOCUMENT : le bout suivant
        // la rejoint, sans quoi la règle n'aurait tenu qu'un tour.
        loadPage(surSaPage ? surSaPage.pageDuTableau : 0);
        const doc2 = images.find(o => o.pluginData && o.pluginData.id === 'pdfDoc');
        basculerLaDecoupe(true);
        const r2 = { x: doc2.x + doc2.w * 0.1, y: doc2.y + doc2.h * 0.5, l: doc2.w * 0.3, h: doc2.h * 0.2 };
        decoupeGeste = { obj: doc2, debut: { x: r2.x, y: r2.y }, rect: r2 };
        finirGesteDeDecoupe();
        basculerLaDecoupe(false);
        document.getElementById('bm-ranger').click();
        await new Promise(ok => setTimeout(ok, 200));

        return {
            etaitVide, restee, posesIci,
            revenu: currentPageIndex === blanche,
            enTout: images.filter(o => o.pluginData && o.pluginData.id === 'morceau').length,
            pagesEnTout: pages.length
        };
    });
    r.verifie('la page ouverte par le « ＋ » est bien vide', surLaPageBlanche.etaitVide,
        JSON.stringify(surLaPageBlanche));
    r.verifie('« Poser » y pose, sans emmener ailleurs', surLaPageBlanche.restee,
        JSON.stringify(surLaPageBlanche));
    r.egal('le morceau est bien là', surLaPageBlanche.posesIci, 1);
    r.verifie('et le bout suivant l\'y rejoint', surLaPageBlanche.revenu,
        JSON.stringify(surLaPageBlanche));
    r.egal('les deux y sont, et aucune page de plus n\'a été fabriquée',
        surLaPageBlanche.enTout, 2);

    // MAIS UNE PAGE VIDE QUI APPARTIENT DÉJÀ À UN AUTRE DOCUMENT N'EST PAS
    // LIBRE. On l'a peut-être vidée pour la refaire ; y ranger les bouts d'un
    // autre cours la lui volerait, et ses propres bouts la rejoindraient
    // ensuite sans qu'on comprenne pourquoi.
    const pasVolee = await page.evaluate(async () => {
        const surSaPage = chercherImageDansLesPages(o => o.pluginData && o.pluginData.id === 'pdfDoc');
        if (surSaPage && surSaPage.pageDuTableau !== currentPageIndex) loadPage(surSaPage.pageDuTableau);
        const doc = images.find(o => o.pluginData && o.pluginData.id === 'pdfDoc');
        morceauxEnAttente = []; majLeTiroirDesMorceaux();
        basculerLaDecoupe(true);
        const r1 = { x: doc.x + doc.w * 0.1, y: doc.y + doc.h * 0.2, l: doc.w * 0.3, h: doc.h * 0.15 };
        decoupeGeste = { obj: doc, debut: { x: r1.x, y: r1.y }, rect: r1 };
        finirGesteDeDecoupe();
        basculerLaDecoupe(false);

        // Une page vide, mais qui porte déjà le nom d'un autre cours.
        document.getElementById('bm-page-plus').click();
        await new Promise(ok => setTimeout(ok, 120));
        const occupee = currentPageIndex;
        pages[occupee].pageDesMorceaux = 'src:un-autre-cours';

        document.getElementById('bm-ranger').click();
        await new Promise(ok => setTimeout(ok, 200));
        return {
            partieAilleurs: currentPageIndex !== occupee,
            marqueIntacte: pages[occupee].pageDesMorceaux,
            riendedans: (pages[occupee].images || [])
                .filter(o => o.pluginData && o.pluginData.id === 'morceau').length
        };
    });
    r.verifie('une page vide qui est déjà celle d\'un autre cours n\'est pas prise',
        pasVolee.partieAilleurs, JSON.stringify(pasVolee));
    r.egal('elle garde son nom', pasVolee.marqueIntacte, 'src:un-autre-cours');
    r.egal('et rien n\'y est tombé', pasVolee.riendedans, 0);

    // ET LE « ＋ » OUVRE UNE PAGE MÊME QUAND CELLE OÙ L'ON EST EST BLANCHE.
    // C'est lui, maintenant, le geste « une page neuve » : s'il rendait la
    // page blanche où l'on se trouve déjà, la seconde série d'exercices
    // tomberait sur la première.
    const neuveDepuisBlanche = await page.evaluate(async () => {
        const surSaPage = chercherImageDansLesPages(o => o.pluginData && o.pluginData.id === 'pdfDoc');
        if (surSaPage && surSaPage.pageDuTableau !== currentPageIndex) loadPage(surSaPage.pageDuTableau);
        const doc = images.find(o => o.pluginData && o.pluginData.id === 'pdfDoc');
        morceauxEnAttente = []; majLeTiroirDesMorceaux();
        basculerLaDecoupe(true);
        const r1 = { x: doc.x + doc.w * 0.1, y: doc.y + doc.h * 0.3, l: doc.w * 0.3, h: doc.h * 0.15 };
        decoupeGeste = { obj: doc, debut: { x: r1.x, y: r1.y }, rect: r1 };
        finirGesteDeDecoupe();
        basculerLaDecoupe(false);

        document.getElementById('bm-page-plus').click();
        await new Promise(ok => setTimeout(ok, 120));
        const blanche = currentPageIndex, avant = pages.length;
        document.getElementById('bm-page-plus').click();
        await new Promise(ok => setTimeout(ok, 120));
        const ajoutee = pages.length - avant, ailleurs = currentPageIndex !== blanche;

        document.getElementById('bm-ranger').click();
        await new Promise(ok => setTimeout(ok, 200));
        return { ajoutee, ailleurs,
                 poseIci: currentPageIndex !== blanche,
                 riendansLaPremiere: (pages[blanche].images || [])
                     .filter(o => o.pluginData && o.pluginData.id === 'morceau').length };
    });
    r.egal('depuis une page blanche, le « ＋ » en ouvre bien une de plus',
        neuveDepuisBlanche.ajoutee, 1);
    r.verifie('et l\'on y va', neuveDepuisBlanche.ailleurs, JSON.stringify(neuveDepuisBlanche));
    r.verifie('« Tout poser » pose sur celle-là, pas sur la blanche d\'avant',
        neuveDepuisBlanche.poseIci && neuveDepuisBlanche.riendansLaPremiere === 0,
        JSON.stringify(neuveDepuisBlanche));


    // ==================================================================
    // TOUT SE RANGE ENSEMBLE, ANCIENS ET NOUVEAUX
    //
    // « Quand je mets poser à côté du document, c'est disproportionné. […] Du
    // coup, s'il y a déjà des exercices, tout se range. » Les nouveaux venus
    // étaient rangés dans une zone de la taille de l'écran, posée à DROITE des
    // anciens, et agrandis jusqu'à trois fois sans les regarder : deux
    // échelles côte à côte.
    // ==================================================================
    const rangeEnsemble = await page.evaluate(async () => {
        const surSaPage = chercherImageDansLesPages(o => o.pluginData && o.pluginData.id === 'pdfDoc');
        if (surSaPage && surSaPage.pageDuTableau !== currentPageIndex) loadPage(surSaPage.pageDuTableau);
        const doc = images.find(o => o.pluginData && o.pluginData.id === 'pdfDoc');
        morceauxEnAttente = []; majLeTiroirDesMorceaux();

        const couper = (hauts) => {
            basculerLaDecoupe(true);
            hauts.forEach(([p, h]) => {
                const r = { x: doc.x + doc.w * 0.1, y: doc.y + doc.h * p, l: doc.w * 0.3, h: doc.h * h };
                decoupeGeste = { obj: doc, debut: { x: r.x, y: r.y }, rect: r };
                finirGesteDeDecoupe();
            });
            basculerLaDecoupe(false);
        };

        // Une page neuve pour n'avoir qu'eux dessus.
        document.getElementById('bm-page-plus').click();
        await new Promise(ok => setTimeout(ok, 120));
        const laPage = currentPageIndex;

        couper([[0.10, 0.18], [0.35, 0.18]]);
        document.getElementById('bm-ranger').click();
        await new Promise(ok => setTimeout(ok, 250));
        const deux = images.filter(o => o.pluginData && o.pluginData.id === 'morceau').length;

        // Deux de plus, d'une AUTRE taille : sans rangement commun, ils
        // arriveraient à leur propre échelle, à côté des premiers.
        loadPage(surSaPage.pageDuTableau);
        couper([[0.55, 0.30], [0.75, 0.10]]);
        loadPage(laPage);
        document.getElementById('bm-ranger').click();
        await new Promise(ok => setTimeout(ok, 250));

        const lot = images.filter(o => o.pluginData && o.pluginData.id === 'morceau');
        // UNE SEULE ÉCHELLE POUR TOUT LE MONDE : c'est cela, « tout se range ».
        const echelles = lot.map(o => o.w / (o.pluginData.wNaturel || o.w));
        const ecart = Math.max(...echelles) - Math.min(...echelles);
        // Et personne ne chevauche personne.
        let chevauche = false;
        lot.forEach((a, i) => lot.forEach((b, j) => {
            if (j <= i) return;
            if (a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1
                && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1) chevauche = true;
        }));
        return { deux, total: lot.length, ecart, chevauche, echelles };
    });
    r.egal('les deux premiers se posent', rangeEnsemble.deux, 2);
    r.egal('les deux suivants les rejoignent', rangeEnsemble.total, 4);
    r.verifie('et TOUS sont rangés à la même échelle',
        rangeEnsemble.ecart < 0.001,
        'écarts d\'échelle : ' + JSON.stringify(rangeEnsemble.echelles.map(e => Number(e.toFixed(3)))));
    r.egal('sans que personne ne chevauche personne', rangeEnsemble.chevauche, false);

    await page.evaluate(() => {
        if (typeof quitterLaPresentation === 'function') quitterLaPresentation();
        pages.length = 0; pages.push(createNewPage()); currentPageIndex = 0;
        images.length = 0; rectangles.length = 0; selectedItems = [];
        morceauxEnAttente = []; majLeTiroirDesMorceaux();
        setMode('pointer'); updateStyleBarContext(); draw();
    });

    // ==========================================================
    // TROIS FORMES DE CISEAUX
    //
    // « Un appui long sur les ciseaux pour des découpes différentes ? cercle,
    // main levée. » Les découpes, oui — l'appui long, non : « évite les appuis
    // longs et courts, aucun geste distingué par sa durée ». Le bout du
    // surligneur avait déjà tranché la même question de la même façon, et son
    // commentaire le dit : « un geste ne se devine pas ». Les formes reçoivent
    // donc un bouton, qui montre celle qui est en cours.
    // ==========================================================
    await page.evaluate(async () => {
        panX = 0; panY = 0; zoom = 1;
        images.length = 0; selectedItems = []; morceauxEnAttente = [];
        // Une figure bien bleue : on pourra lire au pixel ce qui a été gardé
        // et ce qui a été jeté.
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300">'
                  + '<rect width="400" height="300" fill="#2d6cdf"/></svg>';
        const src = 'data:image/svg+xml;base64,' + btoa(svg);
        await new Promise(ok => { const i = new Image(); i.onload = () => { imageCache[src] = i; ok(); }; i.src = src; });
        // ELLE PORTE UNE CLÉ DE DOCUMENT. Sans cela, l'épreuve du détourage
        // qui « ne prétend plus partager la page rendue » ne prouverait rien :
        // sabotée, elle recopierait une clé absente, et null vaudrait null.
        const o = { id: nextId++, x: 100, y: 100, w: 400, h: 300,
                    cx: 0, cy: 0, cw: 400, ch: 300, src, z: globalZ++, fileName: 'figure.svg',
                    pluginData: { id: 'pdfDoc', nom: 'figure', page: 3,
                                  cle: 'cle-d-epreuve', pdfRef: 'ref-d-epreuve' } };
        images.push(o);
        selectedItems = [{ type: 'image', id: o.id }];
        majBarreDocument(); draw();
    });
    await page.waitForTimeout(300);

    r.egal('un bouton de forme paraît à côté des ciseaux, et montre la forme en cours',
        await page.evaluate(() => {
            const b = document.getElementById('doc-decoupe-forme');
            return b ? { vu: getComputedStyle(b).display !== 'none', dit: b.textContent.trim() }
                     : { vu: false, dit: '(absent)' };
        }), { vu: true, dit: 'Rectangle' });

    // IL CYCLE, IL N'ÉCOUTE PAS LA DURÉE D'UN APPUI.
    r.egal('il cycle entre les trois formes et revient à la première',
        await page.evaluate(() => {
            const b = document.getElementById('doc-decoupe-forme');
            if (!b) return 'bouton absent';
            const v = [];
            for (let i = 0; i < 4; i++) { v.push(formeDeDecoupe); b.click(); }
            return v;
        }), ['rectangle', 'ellipse', 'libre', 'rectangle']);

    // --- L'OVALE DÉTOURE VRAIMENT ---
    const ovale = await page.evaluate(async () => {
        morceauxEnAttente = [];
        poserLaFormeDeDecoupe('ellipse');
        basculerLaDecoupe(true);
        commencerGesteDeDecoupe({ x: 150, y: 150 });
        poursuivreGesteDeDecoupe({ x: 350, y: 300 });
        const m = finirGesteDeDecoupe();
        await new Promise(k => setTimeout(k, 450));
        if (!m) return 'rien';
        // On relit les pixels du morceau : le centre doit être bleu, les
        // quatre coins transparents. C'est CELA, détourer — le reste n'est
        // qu'un drapeau dans un objet.
        const img = imageCache[m.src];
        const c = document.createElement('canvas');
        c.width = m.cw; c.height = m.ch;
        const g = c.getContext('2d');
        g.drawImage(img, 0, 0);
        const lu = (x, y) => Array.from(g.getImageData(x, y, 1, 1).data);
        return {
            centre: lu(Math.round(m.cw / 2), Math.round(m.ch / 2)),
            coin: lu(2, 2),
            coinOppose: lu(m.cw - 3, m.ch - 3),
            detoure: m.detoure, cle: m.cle, pdfRef: m.pdfRef,
            png: m.src.startsWith('data:image/png')
        };
    });
    r.verifie('l\'ovale garde le centre de la figure',
        ovale !== 'rien' && ovale.centre[3] === 255 && ovale.centre[2] > 150,
        JSON.stringify(ovale));
    r.verifie('et JETTE les quatre coins : le fond y est transparent',
        ovale !== 'rien' && ovale.coin[3] === 0 && ovale.coinOppose[3] === 0,
        JSON.stringify(ovale));
    // UN MORCEAU DÉTOURÉ N'EST PLUS UNE FENÊTRE SUR LA PAGE. Lui laisser la
    // clé du document serait pire que de l'en priver : « affiner » remplacerait
    // sa silhouette par la page entière.
    r.egal('il ne prétend plus partager la page rendue',
        ovale === 'rien' ? 'rien' : { cle: ovale.cle, pdfRef: ovale.pdfRef, png: ovale.png },
        { cle: null, pdfRef: null, png: true });

    // --- LA MAIN LEVÉE SE REFERME TOUTE SEULE ---
    // Personne ne revient exactement à son point de départ : sans fermeture,
    // le chemin resterait ouvert et la découpe laisserait une entaille.
    const libre = await page.evaluate(async () => {
        morceauxEnAttente = [];
        poserLaFormeDeDecoupe('libre');
        basculerLaDecoupe(true);
        commencerGesteDeDecoupe({ x: 150, y: 150 });
        [[300, 160], [330, 260], [180, 280], [150, 200]]
            .forEach(([x, y]) => poursuivreGesteDeDecoupe({ x, y }));
        const m = finirGesteDeDecoupe();
        await new Promise(k => setTimeout(k, 450));
        if (!m) return 'rien';
        const img = imageCache[m.src];
        const c = document.createElement('canvas');
        c.width = m.cw; c.height = m.ch;
        c.getContext('2d').drawImage(img, 0, 0);
        const g = c.getContext('2d');
        const lu = (x, y) => Array.from(g.getImageData(x, y, 1, 1).data);
        return { detoure: m.detoure, centre: lu(Math.round(m.cw / 2), Math.round(m.ch / 2)),
                 coinBas: lu(m.cw - 3, 2), dansLeTiroir: morceauxEnAttente.length };
    });
    r.egal('une découpe à main levée arrive au tiroir comme les autres',
        libre === 'rien' ? 'rien' : { detoure: libre.detoure, dansLeTiroir: libre.dansLeTiroir },
        { detoure: 'libre', dansLeTiroir: 1 });
    r.verifie('elle garde l\'intérieur de la silhouette',
        libre !== 'rien' && libre.centre[3] === 255, JSON.stringify(libre));
    r.verifie('et laisse hors d\'elle un fond transparent : le chemin s\'est bien refermé',
        libre !== 'rien' && libre.coinBas[3] === 0, JSON.stringify(libre));

    // --- LE RECTANGLE, LUI, RESTE UNE FENÊTRE ---
    // C'est ce qui fait que six bouts d'un poly ne pèsent pas six pages : on
    // ne doit pas l'avoir perdu en ajoutant les deux autres formes.
    const fenetre = await page.evaluate(async () => {
        morceauxEnAttente = [];
        poserLaFormeDeDecoupe('rectangle');
        basculerLaDecoupe(true);
        commencerGesteDeDecoupe({ x: 150, y: 150 });
        poursuivreGesteDeDecoupe({ x: 350, y: 300 });
        const m = finirGesteDeDecoupe();
        await new Promise(k => setTimeout(k, 300));
        if (!m) return 'rien';
        return { partageLeFichier: m.src === images[0].src, detoure: m.detoure || null,
                 cle: m.cle, pdfRef: m.pdfRef };
    });
    r.egal('un morceau rectangulaire partage toujours le fichier ET la clé de sa page',
        fenetre, { partageLeFichier: true, detoure: null,
                   cle: 'cle-d-epreuve', pdfRef: 'ref-d-epreuve' });

    // La forme se garde d'une séance à l'autre : un réglage qu'on doit reposer
    // à chaque fois n'est pas un réglage.
    r.egal('et la forme choisie est retenue',
        await page.evaluate(() => {
            poserLaFormeDeDecoupe('libre');
            return localStorage.getItem('AuTableau_forme_decoupe');
        }), 'libre');

    await page.evaluate(() => {
        poserLaFormeDeDecoupe('rectangle');
        basculerLaDecoupe(false);
        morceauxEnAttente = []; majLeTiroirDesMorceaux();
        images.length = 0; selectedItems = []; draw();
    });


    // =====================================================================
    // LA BARRE DU HAUT NE PROMET QUE CE QU'ELLE PEUT TENIR
    //
    // « J'ai mis un plugin au hasard, il y a eu ces deux barres — plein de
    // boutons ne servent à rien sur la barre du haut. »
    //
    // Relevé sur un tampon d'horloge : la barre s'intitulait « LE DOCUMENT »
    // et offrait huit commandes, dont « Pages et réglages du document » et
    // « Repérer les exercices de la page ». Il n'y a ni page ni exercice dans
    // une horloge. Un bouton qui ne peut rien faire est pire qu'un bouton
    // absent : on l'essaie, et l'on croit que c'est soi qui s'y prend mal.
    // =====================================================================
    const barreSelonLObjet = await page.evaluate(async ({ octets }) => {
        const a = (ms) => new Promise(ok => setTimeout(ok, ms));
        const vu = (el) => !!(el && el.getClientRects().length
            && getComputedStyle(el).display !== 'none');
        const releve = () => {
            const b = document.getElementById('bar-document');
            const nom = b.querySelector('.barre-nom');
            return {
                nom: nom ? nom.textContent.trim() : '',
                boutons: [...b.querySelectorAll('button')].filter(vu).map(x => x.id).filter(Boolean),
                volet: vu(document.getElementById('doc-volet-btn')),
                reperer: vu(document.getElementById('doc-reperer')),
                pleinEcran: vu(document.getElementById('doc-plein-ecran')),
                rogner: vu(document.getElementById('doc-rogner')),
                ciseaux: vu(document.getElementById('doc-decouper'))
            };
        };

        images.length = 0; freehands.length = 0; texts.length = 0; selectedItems = [];
        await poserPdfFeuilletable(new File([new Uint8Array(octets)], 'cours.pdf',
            { type: 'application/pdf' }));
        await a(1000);
        const doc = images.find(i => i.pluginData && i.pluginData.id === 'pdfDoc');
        selectedItems = [{ type: 'image', id: doc.id }];
        majBarreDocument(); await a(200);
        const surLeDocument = releve();

        // LE TAMPON D'UN OUTIL : une image posée sur le tableau, et rien de
        // plus. Pas de fichier, pas de pages, pas d'exercices.
        selectedItems = [];
        images.push({ id: nextId++, x: 300, y: 200, w: 200, h: 200,
                      cx: 0, cy: 0, cw: 200, ch: 200, src: 'data:image/png;base64,iVBORw0KGgo=',
                      z: globalZ++, pluginData: { id: 'horlogeTool' } });
        const tampon = images[images.length - 1];
        selectedItems = [{ type: 'image', id: tampon.id }];
        majBarreDocument(); await a(200);
        const surLeTampon = releve();

        return { surLeDocument, surLeTampon };
    }, { octets: pdf });

    const D = barreSelonLObjet.surLeDocument, T = barreSelonLObjet.surLeTampon;
    r.egal('sur un PDF, la barre s\'appelle « Le document »', D.nom, 'Le document');
    r.verifie('et elle porte tout ce qu\'un document permet',
        D.volet && D.reperer && D.pleinEcran && D.rogner && D.ciseaux, JSON.stringify(D));

    // LE CŒUR DE L'AFFAIRE.
    r.egal('sur un tampon d\'outil, elle s\'appelle « L\'image »', T.nom, 'L’image');
    r.verifie('le volet des pages s\'en va : un tampon n\'a pas de pages',
        !T.volet, JSON.stringify(T));
    r.verifie('« repérer les exercices » aussi : il n\'y a pas d\'exercice dans une horloge',
        !T.reperer, JSON.stringify(T));
    r.verifie('et il reste moins de boutons qu\'un document n\'en demande',
        T.boutons.length < D.boutons.length,
        JSON.stringify([T.boutons.length, D.boutons.length]));
    // CE QUI RESTE SERT VRAIMENT. On ne vide pas la barre : rogner une image,
    // en découper un morceau, la passer sous le quadrillage — ces gestes-là
    // valent pour tout ce qui est posé, tampon compris.
    r.verifie('mais rogner et découper restent : ils valent pour toute image',
        T.rogner && T.ciseaux, JSON.stringify(T));

    // ==================================================================
    // UN POLYCOPIÉ FEUILLETABLE SORT ENTIER, ET CHAQUE FEUILLE EST LA SIENNE
    //
    // « On n'a pas fait le 3 ? » — si, à moitié. « Exporter TOUTES les pages »
    // existe et marche, mais il boucle sur les pages du TABLEAU ; or l'import
    // par défaut laisse le document en UN objet sur UNE page de tableau. Un
    // polycopié de douze pages n'en rendait donc qu'une.
    //
    // Pire que « une seule page » : la page qui sortait était FAUSSE.
    // « generateSVGString » ne mentionnait nulle part « surUneAutrePage » —
    // dix appels protègent le rendu de l'écran, aucun ne protégeait l'export —
    // de sorte que la feuille recevait les annotations de toutes les pages
    // empilées. Mesuré avant correction : page 2 à l'écran cachant bien
    // « UN », et le SVG contenant « UN » ET « DEUX ».
    // ==================================================================
    const depart = await page.evaluate(async ({ octets }) => {
        if (typeof finalizeText === 'function') finalizeText();
        images.length = 0; texts.length = 0; selectedItems = [];
        panX = 0; panY = 0; zoom = 1;
        await poserPdfFeuilletable(new File([new Uint8Array(octets)], 'poly.pdf', { type: 'application/pdf' }));
        await new Promise(ok => setTimeout(ok, 1400));
        const doc = images.find(i => i.pluginData && i.pluginData.id === 'pdfDoc');
        if (!doc) return { pasDeDoc: true };
        const mots = ['UN', 'DEUX', 'TROIS'];
        for (let n = 1; n <= doc.pluginData.pages; n++) {
            await allerALaPage(doc, n);
            await new Promise(ok => setTimeout(ok, 300));
            const t = { id: nextId++, type: 'text', x: doc.x + 40, y: doc.y + 60, fontSize: 40,
                lineHeight: 48, content: mots[n - 1] || ('P' + n), color: '#e74c3c',
                strokeColor: '#e74c3c', fontFamily: 'sans-serif', align: 'left', opacity: 1,
                z: globalZ++ };
            texts.push(t);
            if (typeof noterLaPage === 'function') noterLaPage(t, t.x, t.y);
        }
        await allerALaPage(doc, 2);          // la classe est sur la page 2
        await new Promise(ok => setTimeout(ok, 300));
        draw();
        return { pagesDuDoc: doc.pluginData.pages, pagesDuTableau: pages.length,
                 pageMontree: doc.pluginData.page,
                 caches: texts.map(t => surUneAutrePage(t)) };
    }, { octets: Array.from(petitPdf()) });
    r.verifie('un document de trois pages tient sur UNE page de tableau',
        depart.pagesDuDoc === 3 && depart.pagesDuTableau === 1, JSON.stringify(depart));
    r.egal('et l\'écran ne montre que les annotations de la page affichée',
        depart.caches, [true, false, true], JSON.stringify(depart));

    // L'export voit-il la même chose que l'écran ?
    const feuilleSeule = await page.evaluate(() => {
        const b = getAutoBoundingBox(40);
        const s = generateSVGString({ x: b.startX, y: b.startY,
            w: Math.abs(b.endX - b.startX), h: Math.abs(b.endY - b.startY) }, true);
        return ['UN', 'DEUX', 'TROIS'].filter(m => new RegExp('>' + m + '<').test(s));
    });
    r.egal('L\'EXPORT NE DÉVERSE PLUS LES AUTRES PAGES SUR CELLE QU\'ON MONTRE',
        feuilleSeule, ['DEUX'], JSON.stringify(feuilleSeule));

    // Et « toutes les pages » rend-il le polycopié entier ?
    const tout = await page.evaluate(async () => {
        selectedFormat = 'pdf'; selectedScope = 'all';
        const vraiSvg = window.generateSVGString;
        const vues = [];
        window.generateSVGString = function (...a) {
            const s = vraiSvg.apply(this, a);
            vues.push(['UN', 'DEUX', 'TROIS'].filter(m => new RegExp('>' + m + '<').test(s)));
            return s;
        };
        // jsPDF pose ses méthodes sur l'INSTANCE : on garde les documents créés
        // pour compter leurs pages, et l'on neutralise le téléchargement.
        const nes = [];
        const VraiJsPDF = window.jspdf.jsPDF;
        function Espion(...a) { const o = new VraiJsPDF(...a); o.save = function () { }; nes.push(o); return o; }
        Espion.prototype = VraiJsPDF.prototype;
        window.jspdf.jsPDF = Espion;
        try { await exportAllPagesPdf(); }
        finally { window.generateSVGString = vraiSvg; window.jspdf.jsPDF = VraiJsPDF; }
        let feuillesDuPdf = -1;
        try { feuillesDuPdf = nes.length ? nes[nes.length - 1].internal.getNumberOfPages() : 0; }
        catch (e) { feuillesDuPdf = -1; }
        const doc = images.find(i => i.pluginData && i.pluginData.id === 'pdfDoc');
        return { vues, feuillesDuPdf, documents: nes.length,
                 pageApres: doc ? doc.pluginData.page : null };
    });
    r.egal('UN POLYCOPIÉ FEUILLETABLE SORT ENTIER, une feuille par page',
        tout.feuillesDuPdf, 3, JSON.stringify(tout));
    r.egal('et chaque feuille porte SES annotations, et elles seules',
        tout.vues, [['UN'], ['DEUX'], ['TROIS']], JSON.stringify(tout));
    r.egal('en un seul fichier, pas trois', tout.documents, 1, JSON.stringify(tout));
    r.egal('ET LA CLASSE RETROUVE SA PAGE : exporter ne déplace pas ce qu\'elle regarde',
        tout.pageApres, 2, JSON.stringify(tout));

    // LA PORTÉE SE DIT AVANT DE CLIQUER. Un bouton qui promet ce qu'il ne
    // tient pas ment : « Page actuelle » devant douze pages n'en rend qu'une.
    const portee = await page.evaluate(() => {
        const lire = () => {
            const l = document.getElementById('export-portee-doc');
            return { vue: !!l && l.style.display !== 'none', texte: l ? l.textContent : '' };
        };
        selectedFormat = 'pdf'; selectedScope = 'page'; updateExportButtonLabel();
        const unePage = lire();
        selectedScope = 'all'; updateExportButtonLabel();
        const toutes = lire();
        selectedFormat = 'lien'; updateExportButtonLabel();
        const lien = lire();
        selectedFormat = 'pdf'; selectedScope = 'page'; updateExportButtonLabel();
        return { unePage, toutes, lien };
    });
    r.verifie('LA PORTÉE SE DIT AVANT DE CLIQUER : trois pages, une seule sortira',
        portee.unePage.vue && /3 pages/.test(portee.unePage.texte)
        && /seule la page 2/.test(portee.unePage.texte), JSON.stringify(portee.unePage));
    r.verifie('et « toutes les pages » le dit autrement',
        portee.toutes.vue && /toutes sortiront/.test(portee.toutes.texte),
        JSON.stringify(portee.toutes));
    r.verifie('un lien n\'a pas de portée : la phrase s\'efface',
        !portee.lien.vue, JSON.stringify(portee.lien));

    const sansDoc = await page.evaluate(() => {
        images.length = 0; texts.length = 0; selectedItems = [];
        selectedFormat = 'pdf'; selectedScope = 'page'; updateExportButtonLabel();
        const l = document.getElementById('export-portee-doc');
        return !!l && l.style.display !== 'none';
    });
    r.verifie('et sans document à feuilleter, elle ne paraît pas du tout', !sansDoc);

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
