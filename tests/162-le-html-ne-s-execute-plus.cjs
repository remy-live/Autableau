// Chapitre 162 — LE HTML D'UN TEXTE NE S'EXÉCUTE PLUS
//
// L'audit de sécurité l'a montré, trois fois : un bloc de texte garde son
// contenu en HTML, et ce HTML se lisait dans une boîte qui appartenait au
// document. Une image piégée y chargeait sa source, et son « onerror »
// s'exécutait — en ouvrant un lien envoyé par mail, en important un .prof reçu
// d'un collègue, en collant depuis une page web. Le code ainsi lancé lisait le
// mot de passe Nextcloud, les jetons des nuages et les noms des élèves.
//
// Même défaut dans la fenêtre de conflit de classe (noms d'élèves importés,
// non échappés), et dans le tirage au sort : « D'Artagnan » cassait les
// boutons « Correct » et la carte retournée, et un nom piégé s'exécutait.
//
// Et Nextcloud acceptait une adresse en « http:// » : le mot de passe
// d'application partait en clair sur le réseau de l'établissement.
//
// Chaque piège ci-dessous pose un témoin (« window.__piege ») s'il s'exécute.
// Le témoin doit rester à zéro, ET le contenu légitime doit survivre : un
// assainisseur qui jetterait tout passerait le premier contrôle sans servir.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { creerRapport, ouvrirApp, APP_URL } = require('./harness.cjs');

const PIEGE = (n) => `<img src=x onerror="window.__piege=(window.__piege||0)+${n}">`;
const PAGE = (texts) => ({ points: [], segments: [], circles: [], rectangles: [], freehands: [], curves: [],
    polygons: [], arcs: [], images: [], htmlPostits: [], texts });

module.exports = async function (browser) {
    const r = creerRapport('Le HTML d\'un texte ne s\'exécute plus');
    const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'autableau-162-'));
    const temoin = (page) => page.evaluate(() => window.__piege || 0);

    // =====================================================================
    // 1. L'ASSAINISSEUR GARDE CE QUE LE TABLEAU SAIT RENDRE, ET RIEN D'AUTRE
    // =====================================================================
    const { page, erreurs, context } = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
    await page.waitForTimeout(1200);
    const sain = await page.evaluate(() => {
        const garde = '<div align="center"><b>gras</b> <i>it</i> <u>sou</u> '
            + '<span style="color: rgb(214, 48, 49); font-size: 24px;">rouge</span> '
            + '<font color="#0984e3" face="Arial">bleu</font></div><ol start="3"><li>un</li></ol><h2>titre</h2><br>';
        const sortie = assainirHtml(garde);
        const boite = boiteInerte(sortie);
        return {
            texteIntact: boite.textContent === boiteInerte(garde).textContent,
            balises: ['B', 'I', 'U', 'SPAN', 'FONT', 'DIV', 'OL', 'LI', 'H2', 'BR']
                .every(t => boite.getElementsByTagName(t).length > 0),
            couleur: boite.querySelector('span').style.color,
            taille: boite.querySelector('span').style.fontSize,
            font: boite.querySelector('font').getAttribute('color'),
            align: boite.querySelector('div').getAttribute('align'),
            start: boite.querySelector('ol').getAttribute('start'),
            simple: assainirHtml('Bonjour la classe') === 'Bonjour la classe'
        };
    });
    r.egal('l\'assainisseur garde le gras, les couleurs, les tailles, les listes, les titres et l\'alignement', sain,
        { texteIntact: true, balises: true, couleur: 'rgb(214, 48, 49)', taille: '24px', font: '#0984e3',
          align: 'center', start: '3', simple: true });

    const jete = await page.evaluate((p) => {
        const sortie = assainirHtml('avant<script>window.__piege=1</script>'
            + p + '<svg onload="window.__piege=1"></svg><iframe src="javascript:window.__piege=1"></iframe>'
            + '<b onmouseover="window.__piege=1" style="background:url(javascript:alert(1))">gras</b>'
            + '<a href="javascript:window.__piege=1">lien</a>après');
        const b = boiteInerte(sortie);
        return {
            actives: b.querySelectorAll('script,img,svg,iframe').length,
            attributsOn: [...b.querySelectorAll('*')].some(e => [...e.attributes].some(a => /^on/i.test(a.name))),
            adresse: !!b.querySelector('[href],[src]'),
            styleUrl: /url\(/i.test(sortie),
            texte: b.textContent
        };
    }, PIEGE(1));
    r.egal('et jette les balises actives, les « on… », les adresses et les styles à url(), en gardant le texte', jete,
        { actives: 0, attributsOn: false, adresse: false, styleUrl: false, texte: 'avantgraslienaprès' });
    await page.waitForTimeout(300);
    r.egal('rien ne s\'est exécuté en l\'assainissant', await temoin(page), 0);

    // =====================================================================
    // 2. LIRE, DESSINER, HABILLER, ÉDITER UN TEXTE PIÉGÉ : RIEN NE PART
    // =====================================================================
    // Le texte est posé DIRECTEMENT dans la page, sans passer par une entrée :
    // les lectures doivent tenir seules (boîte inerte), et la boîte d'édition,
    // vivante, assainir ce qu'on lui confie.
    await page.evaluate((p) => {
        texts.push({ id: 9001, x: 200, y: 200, z: globalZ++, color: '#000', fontSize: 30,
            content: 'Leçon' + p + '<b>du jour</b>' });
        draw();
        sansCouleursInternes(texts[texts.length - 1].content);
        texteEnLatex(texts[texts.length - 1].content);
    }, PIEGE(10));
    await page.waitForTimeout(600);
    r.egal('dessiner un texte piégé et le relire (couleurs, formule) : rien ne s\'exécute', await temoin(page), 0);
    const edite = await page.evaluate(() => {
        rouvrirLeTexte(texts.find(t => t.id === 9001));
        const w = document.getElementById('wysiwyg-text') || wysiwygText;
        return { texte: w.textContent, img: w.querySelectorAll('img').length };
    });
    await page.waitForTimeout(600);
    r.egal('l\'ouvrir dans la boîte d\'édition : le texte est là, l\'image piégée non, rien ne s\'exécute',
        { ...edite, piege: await temoin(page) }, { texte: 'Leçondu jour', img: 0, piege: 0 });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);

    // =====================================================================
    // 3. LE COLLAGE DEPUIS UNE PAGE WEB
    // =====================================================================
    const colle = await page.evaluate((p) => nettoyerHtmlColle('<b>ok</b>' + p + '<p>suite</p>'), PIEGE(100));
    await page.waitForTimeout(500);
    r.egal('un collage piégé est nettoyé sans s\'exécuter, et garde son gras',
        { piege: await temoin(page), gras: /<b>ok<\/b>/.test(colle), suite: colle.includes('suite'), img: /<img/i.test(colle) },
        { piege: 0, gras: true, suite: true, img: false });
    r.verifie('aucune erreur JS (assainisseur, lectures, collage)', erreurs.length === 0, erreurs.join(' | '));
    await context.close();

    // =====================================================================
    // 4. UN LIEN PARTAGÉ PIÉGÉ
    // =====================================================================
    {
        const a = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
        await a.page.waitForTimeout(1200);
        const lien = await a.page.evaluate(async (p) => {
            const charge = { v: 1, ...p };
            const { marque, octets } = await comprimer(JSON.stringify(charge));
            return '#t' + marque + '=' + enBase64Url(octets);
        }, PAGE([{ id: 1, x: 40, y: 40, z: 1, color: '#000', fontSize: 30, content: 'Bonjour' + PIEGE(1000) }]));
        // Une page neuve : changer seulement le « # » de la page ouverte ne la
        // recharge pas, et le lien ne serait pas lu au démarrage.
        const p2 = await a.context.newPage();
        await a.page.close();
        await p2.goto(APP_URL + lien);
        await p2.waitForTimeout(3500);
        a.page = p2;
        const vu = await a.page.evaluate(() => ({
            piege: window.__piege || 0,
            texte: texts.map(t => boiteInerte(t.content).textContent).join('|'),
            onerror: texts.some(t => /onerror|<img/i.test(t.content))
        }));
        r.egal('ouvrir un lien piégé : rien ne s\'exécute, « Bonjour » est là, le piège est retiré du contenu',
            vu, { piege: 0, texte: 'Bonjour', onerror: false });
        await a.context.close();
    }

    // =====================================================================
    // 5. UN .PROF PIÉGÉ : TEXTE ET NOM D'ÉLÈVE DANS LA FENÊTRE DE CONFLIT
    // =====================================================================
    {
        const a = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
        await a.page.waitForTimeout(1200);
        await a.page.evaluate(() => ClassesStore.saveAll([{ id: 'loc1', name: '6e B', students: [{ id: 's1', name: '<i>Alice</i><img src=z onerror="window.__piege=(window.__piege||0)+40000">' }] }]));
        const fichier = path.join(dossier, 'piege.prof');
        fs.writeFileSync(fichier, JSON.stringify({ id: 'x', name: 'Cours piégé',
            data: { pages: [PAGE([{ id: 1, x: 0, y: 0, z: 1, color: '#000', fontSize: 30, content: 'Hello' + PIEGE(10000) }])] },
            classes: [{ id: 'autre', name: '6e B', students: [{ id: 's9', name: '<img src=y onerror="window.__piege=(window.__piege||0)+20000">' }] }] }));
        await a.page.setInputFiles('#file-loader', fichier);
        await a.page.waitForTimeout(2500);
        const vu = await a.page.evaluate(() => {
            const conflit = [...document.querySelectorAll('.modal-box')].find(b => /Conflit sur la classe/.test(b.textContent));
            return {
                piege: window.__piege || 0,
                conflit: !!conflit,
                nomLuEnTexte: !!conflit && conflit.textContent.includes('<img src=y')
                    && conflit.textContent.includes('<i>Alice</i>'),
                img: conflit ? conflit.querySelectorAll('img').length : -1
            };
        });
        r.egal('importer un .prof piégé : la fenêtre de conflit montre le nom en texte, rien ne s\'exécute',
            vu, { piege: 0, conflit: true, nomLuEnTexte: true, img: 0 });
        await a.page.click('#cc-keep-mine').catch(() => {});
        await a.page.waitForTimeout(1500);
        const texte = await a.page.evaluate(() => ({
            piege: window.__piege || 0,
            hello: texts.some(t => /Hello/.test(t.content)),
            onerror: texts.some(t => /onerror|<img/i.test(t.content))
        }));
        r.egal('et le texte importé garde « Hello » sans son piège', texte, { piege: 0, hello: true, onerror: false });
        await a.context.close();
    }

    // =====================================================================
    // 6. UNE VALEUR DANS UN « onclick » EN LIGNE : « D'ARTAGNAN » ET LES AUTRES
    // =====================================================================
    {
        const a = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
        await a.page.waitForTimeout(1000);
        const noms = ["D'Artagnan", "N'Diaye", 'Le "grand"', "x')-(window.__piege=1)-('", '</div><img src=x onerror=window.__piege=1>',
            'barre\\oblique', '100%', 'ligne\nsuivante'];
        const lus = await a.page.evaluate((noms) => noms.map(n => {
            const b = document.createElement('div');
            document.body.appendChild(b);
            b.innerHTML = `<button onclick="window.__lu=('${pourOnclick(n)}')">x</button>`;
            window.__lu = undefined;
            b.querySelector('button').click();
            const lu = window.__lu;
            b.remove();
            return lu;
        }), noms);
        r.egal('« pourOnclick » rend chaque nom tel quel à la fonction appelée, apostrophes comprises', lus, noms);

        // Le vrai tirage, en mode quiz : la carte retournée et « Correct (+1) ».
        const tirage = await a.page.evaluate(async () => {
            if (typeof DrawPlugin === 'undefined') return { absent: true };
            DrawPlugin.sessionList = [{ name: "D'Artagnan", score: 0, active: true }];
            const el = document.createElement('div');
            el.innerHTML = `<div class="dw-card" onclick="DrawPlugin.flipCard(this, '${pourOnclick("D'Artagnan")}')">`
                + '<div class="dw-card-inner"><div class="dw-card-front"></div><div class="dw-card-back"></div></div></div>';
            document.body.appendChild(el);
            DrawPlugin.cardFlipped = false;
            const vieux = DrawPlugin.showDrawActions;
            DrawPlugin.showDrawActions = () => {};
            el.querySelector('.dw-card').click();
            DrawPlugin.showDrawActions = vieux;
            const carte = el.querySelector('.dw-card-back').textContent;
            el.remove();
            const b = document.createElement('div');
            b.innerHTML = `<button onclick="DrawPlugin.gradeQuiz('${pourOnclick("D'Artagnan")}', true)">ok</button>`;
            document.body.appendChild(b);
            try { b.querySelector('button').click(); } catch (e) { /* le rendu de la barre latérale peut manquer ici */ }
            b.remove();
            return { carte, score: DrawPlugin.sessionList[0].score };
        });
        r.egal('tirage au sort : la carte de « D\'Artagnan » se retourne, et « Correct » lui compte son point',
            tirage, { carte: "D'Artagnan", score: 1 });
        r.egal('et aucun nom piégé ne s\'est exécuté', await temoin(a.page), 0);
        await a.context.close();
    }

    // =====================================================================
    // 7. NEXTCLOUD : PAS DE MOT DE PASSE EN CLAIR, PAS DE DOSSIER FANTÔME
    // =====================================================================
    {
        const a = await ouvrirApp(browser, { viewport: { width: 1280, height: 800 } });
        await a.page.waitForTimeout(1000);
        const nc = await a.page.evaluate(async () => {
            const envoye = [];
            const vraiFetch = window.fetch;
            window.fetch = async (url, opts) => {
                envoye.push(String(url));
                const chemin = new URL(url).pathname;
                const xml = '<?xml version="1.0"?><d:multistatus xmlns:d="DAV:">'
                    + `<d:response><d:href>${chemin}/</d:href><d:propstat><d:prop><d:resourcetype><d:collection/></d:resourcetype></d:prop></d:propstat></d:response>`
                    + `<d:response><d:href>${chemin}/Fiche%20%C3%A9l%C3%A8ve.pdf</d:href><d:propstat><d:prop><d:resourcetype/></d:prop></d:propstat></d:response>`
                    + '</d:multistatus>';
                return new Response(xml, { status: 207 });
            };
            const zone = document.createElement('div');
            document.body.appendChild(zone);
            const essai = async (adresse) => {
                NuageNextcloud.configurer(zone, () => {});
                zone.querySelector('#nc-url').value = adresse;
                zone.querySelector('#nc-mdp').value = 'mot-de-passe-d-application';
                zone.querySelector('#nc-relier').click();
                await new Promise(k => setTimeout(k, 300));
                return zone.querySelector('#nc-retour').textContent;
            };
            const enClair = await essai('http://nuage.exemple.fr/remote.php/dav/files/prof');
            const envoyeEnClair = envoye.length;
            await essai('https://nuage.exemple.fr/remote.php/dav/files/prof');
            let liste = [];
            try { liste = await NuageNextcloud.lister('Mes cours'); } catch (e) { liste = ['ERREUR ' + e.message]; }
            window.fetch = vraiFetch;
            zone.remove();
            return { refuse: /http:\/\//.test(enClair) && /clair/.test(enClair), envoyeEnClair,
                noms: liste.map(f => f.nom || f) };
        });
        r.egal('Nextcloud refuse une adresse en « http:// », sans rien envoyer',
            { refuse: nc.refuse, envoye: nc.envoyeEnClair }, { refuse: true, envoye: 0 });
        r.egal('et un dossier au nom accentué ne se liste plus lui-même', nc.noms, ['Fiche élève.pdf']);
        await a.page.evaluate(() => { try { localStorage.removeItem('board_nextcloud'); } catch (e) {} });
        await a.context.close();
    }

    fs.rmSync(dossier, { recursive: true, force: true });
    return r.bilan();
};
