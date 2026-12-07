// Ouvre les 80+ plugins, un par un, sur une tablette : aucun ne doit lever
// d'erreur ni ouvrir une fenêtre qui déborde de l'écran.
const { creerRapport, ouvrirApp } = require('./harness.cjs');

module.exports = async function (browser) {
    const r = creerRapport('Plugins');
    const { context, page, erreurs } = await ouvrirApp(browser, {
        tactile: true, viewport: { width: 768, height: 1024 }
    });

    await page.waitForFunction(() => window.PluginManager && Object.keys(PluginManager.plugins).length > 50, { timeout: 20000 });

    const quarantaine = await page.evaluate(() => Object.keys(PluginManager.faulty || {}));
    r.verifie('aucun plugin en quarantaine au démarrage', quarantaine.length === 0, quarantaine.join(', '));

    const nb = await page.evaluate(() => document.querySelectorAll('#plugins-grid .btn').length);
    r.verifie('la grille contient bien tous les outils', nb > 70, `${nb} boutons`);

    const fautifs = [];
    const debordants = [];

    for (let i = 0; i < nb; i++) {
        const avant = erreurs.length;
        const nom = await page.evaluate((k) => {
            const b = document.querySelectorAll('#plugins-grid .btn')[k];
            b.style.display = 'flex';
            b.click();
            return b.dataset.pluginId || b.title || ('bouton ' + k);
        }, i);
        await page.waitForTimeout(500);

        const debord = await page.evaluate(() => {
            const dehors = [];
            document.querySelectorAll('div, dialog').forEach(el => {
                if (el.closest('#plugins-grid') || el.closest('#thumbnail-drawer')) return;
                // Le clavier mathématique de MathLive occupe toute la largeur
                // de l'écran par conception : ce n'est pas un débordement.
                if (el.className && String(el.className).startsWith('MLK__')) return;
                const cs = getComputedStyle(el);
                if (cs.display === 'none' || cs.visibility === 'hidden') return;
                if (!['fixed', 'absolute'].includes(cs.position)) return;
                if (parseInt(cs.zIndex || '0', 10) < 100) return;
                const b = el.getBoundingClientRect();
                if (b.width < 180 || b.height < 120) return;
                if (b.right > window.innerWidth + 4 || b.bottom > window.innerHeight + 4 || b.left < -4 || b.top < -4) {
                    dehors.push(`${el.id || el.className.toString().slice(0, 30)} ${Math.round(b.width)}x${Math.round(b.height)}`);
                }
            });
            return dehors;
        });

        if (erreurs.length > avant) fautifs.push(`${nom} : ${erreurs.slice(avant).join(' | ')}`);
        if (debord.length) debordants.push(`${nom} : ${debord.join(', ')}`);

        await page.keyboard.press('Escape');
        await page.waitForTimeout(150);
        await page.evaluate(() => {
            document.querySelectorAll('.plugin-modal, .modal, .popup, [id$="-modal"], [id$="-window"]').forEach(el => {
                if (el.style) el.style.display = 'none';
            });
        });
        await page.waitForTimeout(100);
    }

    r.verifie(`les ${nb} plugins s'ouvrent sans erreur`, fautifs.length === 0, fautifs.slice(0, 6).join('  ///  '));
    r.verifie('aucune fenêtre de plugin ne déborde en 768×1024', debordants.length === 0, debordants.slice(0, 6).join('  ///  '));

    // La carte doit sortir sans connexion : le fond du monde est livré avec
    // l'application, et rien n'est jamais demandé à un serveur.
    const carte = await page.evaluate(() => {
        const t = PluginManager.plugins.mapTool;
        if (!t) return null;
        const etat = t.etatNeuf();
        etat.fond = 'Europe';
        etat.legendes[0].pays = ['FR'];
        const fait = t.fabriquerSVG(etat, 600);
        return { pays: t.monde().length, trace: /<path/i.test(fait.svg),
                 couleur: fait.svg.includes('#0984e3'), taille: fait.svg.length };
    });
    r.verifie('le fond de carte du monde est fourni avec l\'application',
        !!carte && carte.pays > 180, JSON.stringify(carte));
    r.verifie('une carte se dessine sans rien demander au réseau',
        !!carte && carte.trace && carte.couleur, JSON.stringify(carte));

    // --- Laboratoire Électrique : les modèles de circuits ---
    // Chaque montage doit être fermé (tout composant alimenté), tenir dans la
    // fenêtre par défaut, et surtout : aucun fil ne doit traverser un
    // composant. Le tracé est en L, par le milieu ; mal placé, il coupe le
    // schéma en deux et le montage devient illisible.
    const circuits = await page.evaluate(async () => {
        const P = PluginManager.plugins['circuitTool'];
        P.state = { nodes: [], wires: [] };
        P.editingImage = null;
        P.saveHistory(true);
        P.createWidget();

        // Distance d'un point à un segment
        const dist = (px, py, x1, y1, x2, y2) => {
            const dx = x2 - x1, dy = y2 - y1;
            const l2 = dx * dx + dy * dy;
            let t = l2 ? ((px - x1) * dx + (py - y1) * dy) / l2 : 0;
            t = Math.max(0, Math.min(1, t));
            return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
        };

        const bilans = [];
        for (const m of P.MODELES) {
            P.state = { nodes: [], wires: [] };     // pas de question posée si vide
            await P.poserModele(m.cle);
            const n = P.state.nodes;

            let traversees = 0;
            P.state.wires.forEach(w => {
                const a = n.find(x => x.id === w.from), b = n.find(x => x.id === w.to);
                if (!a || !b) return;
                const mx = (a.x + b.x) / 2;
                const segments = [[a.x, a.y, mx, a.y], [mx, a.y, mx, b.y], [mx, b.y, b.x, b.y]];
                n.forEach(c => {
                    if (c.id === a.id || c.id === b.id) return;
                    if (segments.some(s => dist(c.x, c.y, s[0], s[1], s[2], s[3]) < 25)) traversees++;
                });
            });

            bilans.push({
                cle: m.cle,
                composants: n.length,
                eteints: n.filter(c => !c.powered).length,
                traversees,
                largeur: Math.max(...n.map(c => c.x)) + 40,
                hauteur: Math.max(...n.map(c => c.y)) + 40,
                surLaGrille: n.every(c => c.x % 20 === 0 && c.y % 20 === 0),
                svg: document.getElementById('circ-svg-layer').innerHTML.length
            });
        }
        P.closeWidget();
        return bilans;
    });
    r.egal('six modèles de circuits sont proposés', circuits.length, 6);
    r.verifie('chaque modèle forme un circuit fermé, tout est alimenté',
        circuits.every(c => c.eteints === 0), JSON.stringify(circuits.filter(c => c.eteints)));
    r.verifie('aucun fil ne traverse un composant',
        circuits.every(c => c.traversees === 0),
        JSON.stringify(circuits.filter(c => c.traversees).map(c => [c.cle, c.traversees])));
    r.verifie('chaque montage tient dans la fenêtre par défaut',
        circuits.every(c => c.largeur <= 520 && c.hauteur <= 460),
        JSON.stringify(circuits.map(c => [c.cle, c.largeur, c.hauteur])));
    r.verifie('et se pose sur la grille de 20 px',
        circuits.every(c => c.surLaGrille));
    r.verifie('le schéma est bien dessiné', circuits.every(c => c.svg > 200));

    // Le menu déroulant : changer de montage, et refuser sans rien casser
    const menu = await page.evaluate(async () => {
        const P = PluginManager.plugins['circuitTool'];
        P.state = { nodes: [], wires: [] };
        P.editingImage = null; P.saveHistory(true); P.createWidget();
        const liste = P.widgetEl.querySelector('#circ-modele-select');
        const choisir = async (cle, reponse) => {
            liste.value = cle;
            liste.dispatchEvent(new Event('change', { bubbles: true }));
            await new Promise(r => setTimeout(r, 40));
            const boite = document.getElementById('confirm-modal');
            const questionne = getComputedStyle(boite).display === 'flex';
            if (questionne) document.getElementById(reponse ? 'confirm-yes-btn' : 'confirm-cancel-btn').click();
            await new Promise(r => setTimeout(r, 60));
            return questionne;
        };

        const optionsEnTrop = liste.options.length - 1 - P.MODELES.length;
        const premier = await choisir('serie', true);           // circuit vide : pas de question
        const apresPremier = P.state.nodes.length;
        const resume = P.widgetEl.querySelector('#circ-modele-resume').textContent;

        const refus = await choisir('derivation', false);
        const apresRefus = { n: P.state.nodes.length, liste: liste.value };

        const accord = await choisir('derivation', true);
        const apresAccord = { types: P.state.nodes.map(n => n.type).sort().join(','), liste: liste.value };

        // On ajoute un composant : ce n'est plus le modèle, la liste le dit
        P.currentTool = 'add'; P.currentComponentType = 'resistor';
        P.onInputDown({ x: 700, y: 700 });
        const apresRetouche = { liste: liste.value, modele: P.modeleCourant };

        P.closeWidget();
        return { optionsEnTrop, premier, apresPremier, resume, refus, apresRefus, accord, apresAccord, apresRetouche };
    });
    r.egal('la liste ne propose que les modèles, plus « Circuit libre »', menu.optionsEnTrop, 0);
    r.verifie('sur un plan de travail vide, aucune question n\'est posée', menu.premier === false);
    r.egal('le premier choix pose ses quatre composants', menu.apresPremier, 4);
    r.verifie('la liste explique le montage choisi', /ampèremètre/.test(menu.resume), menu.resume);
    r.verifie('changer de montage demande confirmation', menu.refus === true);
    r.egal('refuser laisse le circuit intact', menu.apresRefus.n, 4);
    r.egal('et la liste revient sur le montage affiché', menu.apresRefus.liste, 'serie');
    r.egal('accepter pose le nouveau montage', menu.apresAccord.types, 'battery,bulb,bulb,switch');
    r.egal('la liste suit', menu.apresAccord.liste, 'derivation');
    r.egal('retoucher le circuit le fait repasser en « Circuit libre »', menu.apresRetouche.liste, '');
    r.egal('et le modèle courant est oublié', menu.apresRetouche.modele, null);

    // Mode « Actionner » : un clic sur l'interrupteur éteint tout le circuit
    const actionner = await page.evaluate(async () => {
        const P = PluginManager.plugins['circuitTool'];
        P.state = { nodes: [], wires: [] };
        P.editingImage = null; P.saveHistory(true); P.createWidget();
        await P.poserModele('del');
        const outilApresPose = P.currentTool;
        const aide = getComputedStyle(P.widgetEl.querySelector('#circ-aide-actionner')).display;

        const inter = P.state.nodes.find(n => n.type === 'switch');
        const del = P.state.nodes.find(n => n.type === 'led');
        const delAvant = del.powered;

        P.onInputDown({ x: inter.x, y: inter.y });          // on ouvre
        const ouvert = { inter: inter.closed, del: del.powered };
        const dessin = document.getElementById('circ-svg-layer').innerHTML;

        P.onInputDown({ x: inter.x, y: inter.y });          // on referme
        const referme = { inter: inter.closed, del: del.powered };

        // Un clic à côté ne bascule rien
        P.onInputDown({ x: inter.x + 200, y: inter.y + 200 });
        const aCote = inter.closed;

        // Le double-clic ne doit pas défaire le clic simple dans ce mode
        P.onInputDblClick({ x: inter.x, y: inter.y });
        const apresDouble = inter.closed;

        P.closeWidget();
        return { outilApresPose, aide, delAvant, ouvert, referme, aCote, apresDouble,
                 rougeQuandEteint: /#e74c3c/.test(dessin) };
    });
    r.egal('un modèle posé rend la main sur « Actionner »', actionner.outilApresPose, 'toggle');
    r.egal('avec sa consigne affichée', actionner.aide, 'block');
    r.verifie('la DEL est allumée au départ', actionner.delAvant === true);
    r.verifie('un clic ouvre l\'interrupteur et éteint la DEL',
        actionner.ouvert.inter === false && actionner.ouvert.del === false, JSON.stringify(actionner.ouvert));
    r.verifie('un second clic referme et rallume',
        actionner.referme.inter === true && actionner.referme.del === true, JSON.stringify(actionner.referme));
    r.verifie('cliquer à côté ne bascule rien', actionner.aCote === true);
    r.verifie('le double-clic ne défait pas le clic simple', actionner.apresDouble === true);

    // --- L'ÉCHIQUIER ---
    // Les pièces étaient des caractères Unicode (♞) posés dans un <text> :
    // elles dépendaient de la police du système. Ce sont maintenant six
    // dessins vectoriels, et le plateau reprend les couleurs d'AtoutMath.
    const echiquier = await page.evaluate(async () => {
        images.length = 0; selectedItems = []; panX = 0; panY = 0; zoom = 1;
        const p = PluginManager.plugins.chessTool;
        p.currentDesign = 'ardoise';
        let dessins = 0; const vrai = window.draw;
        window.draw = function () { dessins++; return vrai.apply(this, arguments); };
        const t0 = performance.now();
        p.buildGame();
        await new Promise(r2 => { const a = () => images.length >= 33 ? r2() : setTimeout(a, 4); a(); });
        await new Promise(r2 => requestAnimationFrame(r2));
        window.draw = vrai;
        const sources = new Set(images.map(i => i.src));
        const texteDesSvg = images.map(i => decodeURIComponent(escape(atob(i.src.split(',')[1])))).join('');
        return {
            ms: Math.round(performance.now() - t0), dessins, poses: images.length,
            distincts: sources.size,
            glyphes: /[\u2654-\u265F]/.test(texteDesSvg),
            balisesTexte: (texteDesSvg.match(/<text/g) || []).length
        };
    });
    r.egal('l\'échiquier pose son plateau et ses 32 pièces', echiquier.poses, 33);
    r.egal('pour treize dessins seulement : un plateau, douze pièces',
        echiquier.distincts, 13);
    r.verifie('en deux repeintures, pas trente-trois',
        echiquier.dessins <= 4, JSON.stringify(echiquier));
    r.verifie('aucune pièce n\'est un caractère Unicode',
        !echiquier.glyphes, JSON.stringify(echiquier));
    r.egal('les seuls <text> restants sont les seize coordonnées',
        echiquier.balisesTexte, 16);

    // LISIBILITÉ. Une pièce noire sur une case sombre ne doit pas se réduire à
    // son filet : c'est ce qui arrivait au thème « Nuit », dont le camp noir et
    // la case sombre étaient deux nuances d'un même bleu-gris. On compte donc,
    // sur le tableau peint, les pixels d'une case qui diffèrent VRAIMENT de sa
    // couleur de fond : une pièce en couvre une bonne part, un filet presque rien.
    const lisibilite = await page.evaluate(async () => {
        const p = PluginManager.plugins.chessTool;
        const canvas = document.getElementById('board');
        const ctx = canvas.getContext('2d');
        const ech = window.devicePixelRatio || 1;
        const teinte = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

        const resultats = {};
        for (const nom of Object.keys(p.designs)) {
            images.length = 0; selectedItems = []; panX = 0; panY = 0; zoom = 1;
            p.currentDesign = nom;
            p.buildGame();
            await new Promise(r2 => { const a = () => images.length >= 33 ? r2() : setTimeout(a, 4); a(); });
            await new Promise(r2 => requestAnimationFrame(r2));
            const plateau = images[0];
            panX = 20 - plateau.x; panY = 20 - plateau.y;
            draw();
            await new Promise(r2 => requestAnimationFrame(r2));

            const d = p.designs[nom];
            const cellW = 60, pad = 30;
            // Une case occupée de chaque sorte : rangée 0 = noirs, rangée 7 = blancs ;
            // colonne 0 et colonne 1 donnent les deux teintes de case.
            const cases = { noirClair: [0, 0], noirSombre: [1, 0], blancSombre: [0, 7], blancClair: [1, 7] };
            const part = {};
            for (const [cle, [c, rg]] of Object.entries(cases)) {
                const fond = teinte((c + rg) % 2 === 0 ? d.claire : d.sombre);
                const x = (20 + pad + c * cellW + 8) * ech;
                const y = (20 + pad + rg * cellW + 8) * ech;
                const taille = Math.round((cellW - 16) * ech);
                const px = ctx.getImageData(Math.round(x), Math.round(y), taille, taille).data;
                let differents = 0, total = 0;
                for (let i = 0; i < px.length; i += 4) {
                    total++;
                    const dist = Math.abs(px[i] - fond[0]) + Math.abs(px[i + 1] - fond[1]) + Math.abs(px[i + 2] - fond[2]);
                    if (dist > 90) differents++;
                }
                part[cle] = Math.round(100 * differents / total);
            }
            resultats[nom] = part;
        }
        return resultats;
    });
    for (const [nom, part] of Object.entries(lisibilite)) {
        const faible = Object.entries(part).filter(([, v]) => v < 18);
        r.verifie(`thème « ${nom} » : les quatre cas de figure se voient`,
            faible.length === 0, JSON.stringify(part));
    }

    // Et la règle de palette qui va avec, énoncée franchement : la case CLAIRE
    // n'est jamais blanche, la case SOMBRE jamais de la couleur du camp noir.
    // C'est ce second écart qui manquait — le camp noir et la case sombre du
    // thème « Nuit » étaient deux nuances du même bleu-gris, et les pièces
    // noires s'y fondaient. On mesure les deux, chacun à sa mesure : une pièce
    // blanche se détache surtout par son filet, une pièce noire par sa masse.
    const palettes = await page.evaluate(() => {
        const p = PluginManager.plugins.chessTool;
        const t = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
        const ecart = (a2, b2) => {
            const [r1, g1, b1] = t(a2), [r2, g2, b2c] = t(b2);
            return Math.abs(r1 - r2) + Math.abs(g1 - g2) + Math.abs(b1 - b2c);
        };
        const res = {};
        for (const [nom, d] of Object.entries(p.designs)) {
            res[nom] = { clairVsBlanc: ecart(d.claire, d.blanc), sombreVsNoir: ecart(d.sombre, d.noir) };
        }
        return res;
    });
    for (const [nom, e] of Object.entries(palettes)) {
        r.verifie(`thème « ${nom} » : la case claire n'est pas blanche`,
            e.clairVsBlanc >= 40, JSON.stringify(e));
        r.verifie(`thème « ${nom} » : la case sombre n'est pas la couleur du camp noir`,
            e.sombreVsNoir >= 120, JSON.stringify(e));
    }

    await page.evaluate(() => { images.length = 0; selectedItems = []; panX = 0; panY = 0; zoom = 1; draw(); });

    // Le tableau répond toujours après ce tour de piste
    const vivant = await page.evaluate(() => { try { draw(); return true; } catch (e) { return e.message; } });
    r.verifie('le tableau répond encore après tous les plugins', vivant === true, String(vivant));

    // --- UNE FORMULE EST UNE FORMULE, ET RIEN D'AUTRE ---
    // Le traceur GARDE ses formules dans le tableau enregistré. Un fichier reçu
    // d'un collègue en apporte donc les siennes, et les rouvrir les compilait
    // avec « new Function » — sans filtrage. J'ai monté la chaîne entière avant
    // d'écrire ce test : le code du fichier s'exécutait, avec l'accès à tout ce
    // que la page possède, tableaux enregistrés et jetons compris.
    const formules = await page.evaluate(async () => {
        const tr = PluginManager.plugins.funcPlotter;
        const calcule = (e, x) => { const f = tr.compileExpr(e); return f ? +f(x, 0).toFixed(4) : null; };

        delete self.__preuve;
        const vignette = {
            id: nextId++, x: 100, y: 100, w: 200, h: 150, cx: 0, cy: 0, cw: 200, ch: 150,
            src: 'data:image/svg+xml;base64,' + btoa('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="150"></svg>'),
            z: 1,
            pluginData: { id: 'funcPlotter',
                          funcs: [{ type: 'cart', expr: 'x+(self.__preuve=1)', show: true, color: '#000' }] }
        };
        images.push(vignette);
        try { tr.edit(vignette); } catch (e) { /* peu importe : ce qui compte est l'exécution */ }
        await new Promise(ok => setTimeout(ok, 350));
        const chaine = !!self.__preuve;
        delete self.__preuve;

        return {
            chaine,
            bonnes: { carre: calcule('x^2', 3), affine: calcule('2x+1', 4), racine: calcule('sqrt(x)', 9),
                      trigo: calcule('cos(2x)', 0), compose: calcule('3x^2-2x+1', 2),
                      arc: calcule('arcsin(x)', 0), expo: calcule('exp(x)', 0) },
            mauvaises: ['self.__preuve=1', "self[atob('eA==')]", 'fetch("/vol")', 'window.alert(1)',
                        'document.cookie', 'constructor.constructor("return 1")()', 'this.x']
                .filter(e => !!tr.compileExpr(e))
        };
    });
    r.verifie('un tableau reçu ne peut plus exécuter de code par ses formules',
        formules.chaine === false, JSON.stringify({ execute: formules.chaine }));
    r.egal('les vraies formules calculent toujours juste', formules.bonnes,
        { carre: 9, affine: 9, racine: 3, trigo: 1, compose: 9, arc: 0, expo: 1 });
    r.egal('et rien qui nomme autre chose ne se compile', formules.mauvaises, []);

    // --- UN NOM RESTE UN NOM ---
    // Les noms d'élèves et de tableaux traversaient du HTML sans échappement.
    // Ce n'est pas qu'une affaire de sûreté : « D'Amico » refermait la chaîne
    // d'un appel écrit dans un attribut et cassait le glisser-déposer.
    const noms = await page.evaluate(async () => {
        delete self.__xss;
        const piege = '<img src=x onerror="self.__xss=1">';
        const bac = document.createElement('div');
        document.body.appendChild(bac);
        bac.innerHTML = `<span>${echapperTexte(piege)}</span>`;
        await new Promise(ok => setTimeout(ok, 250));
        const execute = !!self.__xss;
        const lu = bac.textContent;
        bac.remove();
        delete self.__xss;
        const appel = echapperPourAppel("D'Amico");
        return { execute, lu, appel, protege: appel.indexOf('\\') >= 0 };
    });
    r.verifie('un nom qui contient du HTML ne s\'exécute pas', !noms.execute, JSON.stringify(noms));
    r.egal('et il reste lisible tel qu\'il a été écrit', noms.lu, '<img src=x onerror="self.__xss=1">');
    r.verifie('une apostrophe dans un nom ne casse plus l\'appel qui le porte',
        noms.protege, noms.appel);

    // --- LA BARRE, POUR LES QUATRE-VINGT-SIX OUTILS ---
    // Un test générique plutôt qu'un par plugin : on pose la vignette de
    // chacun, on la sélectionne, et l'on regarde ce que la barre propose. Une
    // règle de style trop large avait vidé la barre pour TOUS les tampons —
    // elle visait « ctx-document », qui vaut aussi pour eux.
    // On referme d'abord ce que les essais précédents ont ouvert : la barre
    // flottante se retire tant qu'une fenêtre d'outil est là, et l'on
    // mesurerait alors son absence au lieu de son contenu.
    await page.keyboard.press('Escape');
    await page.evaluate(() => {
        // Exactement ce que « unMenuEstOuvert » regarde : sans cela, la barre
        // flottante reste cachée et l'on mesurerait son absence.
        document.querySelectorAll('.popup-content.show').forEach(e => e.classList.remove('show'));
        document.querySelectorAll('#export-popover, #color-popover').forEach(e => e.classList.remove('visible'));
        document.querySelectorAll('#custom-prompt-modal, #confirm-modal, .live-modal-backdrop, [id$="-backdrop"]')
            .forEach(e => { if (e.style) e.style.display = 'none'; });
    });
    await page.waitForTimeout(250);
    const barres = await page.evaluate(async () => {
        const src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
            '<svg xmlns="http://www.w3.org/2000/svg" width="180" height="140"><rect width="180" height="140" fill="none" stroke="#888"/></svg>');
        const im = new Image(); im.src = src; imageCache[src] = im;
        await new Promise(ok => { im.onload = ok; im.onerror = ok; });
        const lire = (racine) => {
            const e = document.getElementById(racine);
            if (!e) return [];
            return [...e.querySelectorAll('button, input[type=range], .color-dot')]
                .filter(x => { const s = getComputedStyle(x); return s.display !== 'none' && x.getClientRects().length; })
                .map(x => x.id || x.className.split(' ')[0]);
        };
        const vides = [], sansAction = [], doublons = [], modifierManquant = [], modifierEnTrop = [];
        const ids = Object.keys(PluginManager.plugins);
        for (const pid of ids) {
            images.length = 0; texts.length = 0; selectedItems = []; setMode('pointer');
            images.push({ id: nextId++, x: 400, y: 300, w: 180, h: 140, cx: 0, cy: 0, cw: 180, ch: 140,
                          src, z: globalZ++, pluginData: { id: pid } });
            selectedItems = [{ type: 'image', id: images[0].id }];
            updateStyleBarContext();
            if (typeof updateQuickMenu === 'function') updateQuickMenu();
            // La barre flottante se pose sous l'objet : il faut un dessin et
            // une image pour qu'elle prenne sa place et devienne mesurable.
            draw();
            await new Promise(ok => setTimeout(ok, 30));
            const fixe = lire('bar-style'), flot = lire('quick-edit-menu');
            if (fixe.filter(x => x !== 'btn-minimize').length === 0) vides.push(pid);
            if (flot.length === 0) sansAction.push(pid);
            const f = new Set(fixe.map(x => x.replace(/^btn-/, '')));
            if (flot.some(x => f.has(x.replace(/^btn-quick-/, '')))) doublons.push(pid);
            const p = PluginManager.plugins[pid];
            const rouvrable = !!(p && typeof p.edit === 'function');
            const propose = fixe.includes('btn-rouvrir-vignette');
            if (rouvrable && !propose) modifierManquant.push(pid);
            if (!rouvrable && propose) modifierEnTrop.push(pid);
        }
        images.length = 0; selectedItems = []; updateStyleBarContext(); draw();
        const qm = document.getElementById('quick-edit-menu');
        return { total: ids.length, vides, sansAction, doublons, modifierManquant, modifierEnTrop,
                 pourquoi: { existe: !!qm, classes: qm ? qm.className : '-',
                             affiche: qm ? getComputedStyle(qm).display : '-',
                             menuOuvert: typeof unMenuEstOuvert === 'function' ? unMenuEstOuvert() : 'inconnu',
                             enSaisie: typeof editingTextId !== 'undefined' ? editingTextId : 'inconnu',
                             enfants: qm ? qm.children.length : 0 } };
    });
    r.verifie('les quatre-vingt-six outils sont passés en revue', barres.total > 80, String(barres.total));
    // Une barre réduite à sa poignée, c'est une barre qui ne sert à rien.
    r.egal('aucune vignette ne laisse la barre vide', barres.vides, []);
    r.egal('et chacune a ses actions sous l\'objet', barres.sansAction.length ? barres.pourquoi : [], []);
    // La barre du haut dit ce à quoi l'objet ressemble ; celle du dessous, ce
    // qu'on lui fait. Rien ne doit figurer dans les deux.
    r.egal('rien n\'est proposé deux fois, en haut et sous l\'objet', barres.doublons, []);
    // Soixante-quatre outils sur quatre-vingt-six posent une vignette qu'on
    // peut rouvrir — et rien ne le disait : il fallait deviner le double-clic.
    r.egal('« Modifier » paraît sur toutes les vignettes qui se rouvrent', barres.modifierManquant, []);
    r.egal('et sur aucune de celles qui ne se rouvrent pas', barres.modifierEnTrop, []);

    // =====================================================================
    // DEUX BARRES POUR UNE SÉLECTION : CHACUNE DIT CE QU'ELLE COMMANDE
    //
    // « Les toolbars, elles ne font pas doublon ? » Non — et c'est la première
    // chose qu'on établit ici, parce que les deux mots qu'on ajoute ensuite ne
    // valent que si elle est vraie : la barre du document et celle de l'objet
    // ne partagent AUCUN bouton. Mais une sélection les faisait paraître
    // toutes les deux, l'une au-dessus et l'autre en dessous, sans que rien
    // dise pourquoi « rogner » est en haut et « tourner » en bas. Le partage
    // existait dans le code, pas à l'écran.
    // =====================================================================
    const deuxBarres = await page.evaluate(async () => {
        images.length = 0; texts.length = 0; selectedItems = [];
        images.push({ id: nextId++, x: 300, y: 250, w: 320, h: 240, cx: 0, cy: 0, cw: 320, ch: 240,
                      src: 'x', z: globalZ++, nomFichier: 'doc.pdf' });
        selectedItems = [{ type: 'image', id: images[0].id }];
        updateStyleBarContext(); majBarreDocument();
        if (typeof updateQuickMenu === 'function') updateQuickMenu();
        draw();
        await new Promise(ok => setTimeout(ok, 500));

        const boutons = (id) => [...document.getElementById(id).querySelectorAll('button')]
            .filter(x => x.getClientRects().length)
            .map(x => (x.id || '').replace(/^(btn-quick-|doc-|btn-)/, '')).filter(Boolean);
        const haut = new Set(boutons('bar-document'));
        const partages = boutons('quick-edit-menu').filter(x => haut.has(x));

        const lu = (sel) => {
            const e = document.querySelector(sel);
            if (!e) return null;
            const r = e.getBoundingClientRect();
            // LE MOT NE PREND PAS LE CLIC : ce n'est pas une commande, et la
            // barre se saisit n'importe où pour la déplacer.
            // ON LIT TOUTE LA PILE sous le point, et non le seul élément du
            // dessus : les chapitres précédents laissent parfois un calque
            // par-dessus la page, et « qui est tout en haut ? » ne parlerait
            // alors plus du mot. Un élément qui ne reçoit pas le clic est
            // absent de cette pile — c'est exactement ce qu'on veut vérifier.
            const pile = document.elementsFromPoint(r.x + r.width / 2, r.y + r.height / 2);
            return { vu: getComputedStyle(e).display !== 'none' && r.width > 1,
                     texte: e.textContent.trim(),
                     dansLaPile: pile.includes(e),
                     barreDansLaPile: pile.some(x => x.id === 'bar-document' || x.id === 'quick-edit-menu') };
        };
        const doc = lu('#bar-document .barre-nom');
        // CELLE DE L'OBJET N'EN A PLUS. « Pourquoi la barre écrit "l'objet" ?
        // Ça n'a pas d'intérêt. » Les deux mots disaient laquelle des deux
        // barres fait quoi quand elles paraissent ensemble : il suffit que
        // l'UNE se nomme — celle du document le dit, et l'autre est l'autre.
        const objet = document.querySelector('#quick-edit-menu .barre-nom');

        // DEBOUT, LE MOT S'EFFACE : couché dans une colonne de trente pixels,
        // il la ferait tripler de large pour ne rien apprendre de plus.
        const avant = document.getElementById('bar-document').classList.contains('vertical');
        document.getElementById('bar-document').classList.add('vertical');
        await new Promise(ok => setTimeout(ok, 120));
        const debout = getComputedStyle(document.querySelector('#bar-document .barre-nom')).display;
        if (!avant) document.getElementById('bar-document').classList.remove('vertical');

        images.length = 0; selectedItems = []; updateStyleBarContext(); draw();
        return { partages, doc, objet, debout };
    });
    r.egal('la barre du document et celle de l\'objet ne partagent aucun bouton',
        deuxBarres.partages, []);
    // NUL-SÛR : un nom absent doit se dire, pas faire tomber la suite. C'est
    // justement le cas qu'on veut voir signalé si quelqu'un retire la ligne.
    const d = deuxBarres.doc || {};
    r.egal('la barre du document porte son nom, celle de l\'objet n\'en porte plus',
        [d.texte || null, deuxBarres.objet], ['Le document', null]);
    r.verifie('et on le voit', !!d.vu, JSON.stringify(deuxBarres));
    r.egal('le mot ne prend pas le clic : la barre reste saisissable par là',
        { mot: d.dansLaPile, barre: d.barreDansLaPile }, { mot: false, barre: true });
    r.egal('et debout, il s\'efface', deuxBarres.debout, 'none');

    // =====================================================================
    // LE TABLEAU DE NUMÉRATION : CHAQUE CLASSE SE RETIRE
    // Il s'arrêtait aux millions et n'offrait que deux formats. On coche
    // maintenant les classes qu'on veut — mais un tableau de numération n'a
    // pas de trou : ses colonnes sont des puissances de dix CONSÉCUTIVES, et
    // sauter les milliers entre les millions et les unités ferait lire un
    // nombre faux.
    // =====================================================================
    const numeration = await page.evaluate(() => {
        const t = PluginManager.plugins['cduGeneratorTool'];
        const lire = (spec) => {
            const m = t.lireLesClasses(spec);
            return { e: m.entieres.map(c => c.cle), d: m.decimales.map(c => c.cle) };
        };
        const largeur = (spec) => t.mesurerLeTableau(spec, '3').w;
        // Le SVG, décodé, pour y lire les en-têtes.
        const texte = (spec) => decodeURIComponent(escape(
            atob(t.getCDUSvg(spec, '3').replace('data:image/svg+xml;base64,', ''))));
        return {
            // LES MILLIARDS, qui manquaient.
            milliards: lire('milliards'),
            titreMilliards: /Milliards/.test(texte('milliards')),
            // UNE CLASSE SEULE : on comble jusqu'aux unités, sinon les chiffres
            // resteraient côte à côte sans valoir ce qu'ils semblent valoir.
            trouEntier: lire('milliards,unites'),
            trouDecimal: lire('milliemes'),
            // Les décimales se retirent une à une.
            dixiemesSeules: lire('dixiemes'),
            // Les unités ne se retirent pas : tout se construit autour d'elles.
            rienDuTout: lire(''),
            unitesToujours: /Unités/.test(texte('')),
            // La largeur suit ce qu'on demande : trois colonnes par classe
            // entière, une par décimale.
            largeurs: {
                unitesSeules: largeur(''),
                avecMilliers: largeur('milliers'),
                avecMilliards: largeur('milliards'),
                complet: largeur('milliards,milliemes')
            },
            // LES ANCIENS TABLEAUX S'OUVRENT TELS QU'ON LES AVAIT FAITS.
            legacyFull: lire('full'),
            legacyInt: lire('int'),
            // La virgule ne se dessine que s'il y a une partie décimale.
            virguleSansDecimale: !/#e74c3c/.test(texte('milliers')),
            virguleAvec: /#e74c3c/.test(texte('dixiemes')),
            // Les décimales portent leur nom : la lettre seule ne dit plus
            // laquelle manque, maintenant qu'on peut les retirer une à une.
            nomsDecimaux: /dixièmes/.test(texte('dixiemes,centiemes'))
                && /centièmes/.test(texte('dixiemes,centiemes'))
        };
    });
    r.egal('les milliards existent, et le tableau les nomme',
        { classes: numeration.milliards.e, titre: numeration.titreMilliards },
        { classes: ['milliards', 'millions', 'milliers'], titre: true });
    r.egal('une classe cochée haut comble tout jusqu\'aux unités',
        numeration.trouEntier.e, ['milliards', 'millions', 'milliers']);
    r.egal('et les millièmes ramènent avec eux les dixièmes et les centièmes',
        numeration.trouDecimal.d, ['dixiemes', 'centiemes', 'milliemes']);
    r.egal('mais les dixièmes seuls restent seuls',
        numeration.dixiemesSeules.d, ['dixiemes']);
    r.egal('les unités ne se retirent pas : tout se construit autour d\'elles',
        { classes: numeration.rienDuTout.e, decimales: numeration.rienDuTout.d,
          ecrites: numeration.unitesToujours },
        { classes: [], decimales: [], ecrites: true });
    r.egal('la largeur suit : trois colonnes par classe, une par décimale',
        numeration.largeurs,
        { unitesSeules: 210, avecMilliers: 420, avecMilliards: 840, complet: 1050 });
    r.egal('un tableau enregistré avant les milliards s\'ouvre tel qu\'il était',
        { full: numeration.legacyFull, int: numeration.legacyInt },
        { full: { e: ['millions', 'milliers'], d: ['dixiemes', 'centiemes', 'milliemes'] },
          int: { e: ['millions', 'milliers'], d: [] } });
    r.egal('la virgule rouge ne paraît que s\'il y a une partie décimale',
        { sans: numeration.virguleSansDecimale, avec: numeration.virguleAvec },
        { sans: true, avec: true });
    r.verifie('et les décimales portent leur nom, pas seulement leur lettre',
        numeration.nomsDecimaux, String(numeration.nomsDecimaux));

    // =====================================================================
    // LE NOMBRE DE LIGNES, DANS LES DEUX TABLEAUX
    // « Ce serait bien de pouvoir choisir le nombre de lignes pour le tableau
    // de numération et celui de conversion. » Celui de conversion en avait
    // TROIS, toujours, écrites en dur : une seule pour une conversion faite au
    // tableau, huit pour une série d'exercices — il fallait faire avec trois.
    // Celui de numération avait bien le réglage, mais son échelle sautait de
    // trois à cinq puis à huit : quatre lignes, le compte d'un exercice
    // ordinaire, n'était pas proposé.
    // =====================================================================
    const lignes = await page.evaluate(() => {
        const conv = Object.values(PluginManager.plugins)
            .find(x => x && typeof x.generateSVG === 'function' && x.magOptions);
        const num = PluginManager.plugins['cduGeneratorTool'];
        // La hauteur annoncée par le dessin lui-même, et le nombre de traits
        // horizontaux : c'est ce qu'on voit, pas ce qu'on a demandé.
        const mesure = (n) => {
            const svg = conv.generateSVG('len', '#0984e3', n === undefined ? undefined : String(n), true);
            return { haut: parseFloat((svg.match(/viewBox="0 0 [\d.]+ ([\d.]+)"/) || [])[1]),
                     // Les HORIZONTALES seulement : la verticale du bord
                     // gauche commence elle aussi à x=0, et se comptait avec.
                     traits: (svg.match(/<line x1="0" y1="([\d.]+)" x2="[\d.]+" y2="\1"/g) || []).length };
        };
        // Les deux échelles proposées, côte à côte.
        const echelleConv = conv.LIGNES.slice();
        const champs = num.champsDuTableau('full', '3', null);
        const champLignes = champs[champs.length - 1];
        return {
            une: mesure(1), trois: mesure(3), huit: mesure(8), douze: mesure(12),
            // Un tableau posé AVANT ce réglage n'a que deux arguments.
            ancien: mesure(undefined),
            // Et une valeur qu'on ne sait pas lire ne dessine pas un tableau vide.
            bricolee: mesure('beaucoup'),
            echelleConv,
            echelleNum: champLignes.options.map(o => o.value),
            libelleNum: champLignes.label,
            // Le champ est bien proposé à l'ouverture comme à la modification.
            champsConv: conv.champLignes('5').label
        };
    });
    // ET IL EST VRAIMENT DANS LA FENÊTRE. Écrire le champ ne suffit pas : il
    // faut l'avoir posé dans la boîte, sans quoi le réglage existe et reste
    // inatteignable.
    const fenetreConv = await page.evaluate(async () => {
        // Le bouton porte son nom dans « title », mais l'interface le range
        // ensuite sous « data-plugin-key » : on cherche l'un ou l'autre.
        const nom = (b) => (b.dataset.pluginKey || b.title || b.getAttribute('data-tooltip') || '');
        const btn = [...document.querySelectorAll('#plugins-grid .btn, #custom-bars-container .btn')]
            .find(b => /conversion/i.test(nom(b)));
        if (!btn) return { rate: 'bouton introuvable',
            vus: [...document.querySelectorAll('#plugins-grid .btn')].map(nom).slice(0, 8) };
        btn.click();
        await new Promise(r => setTimeout(r, 220));
        const libelles = [...document.querySelectorAll('#custom-prompt-inputs label')]
            .map(l => l.innerText.trim());
        const boite = document.getElementById('custom-prompt-modal');
        if (boite) { boite.style.display = 'none'; if (typeof refermerLaBoite === 'function') refermerLaBoite(); }
        if (typeof setMode === 'function') setMode('pointer');
        return { libelles };
    });
    r.verifie('et la fenêtre du tableau de conversion le propose vraiment',
        (fenetreConv.libelles || []).some(l => /nombre de lignes/i.test(l)),
        JSON.stringify(fenetreConv));

    // =====================================================================
    // TOUT CE QU'UN OUTIL POSE SUR LE TABLEAU DOIT POUVOIR SE ROUVRIR
    // « Il faut pouvoir modifier les figures. Regarde tous les outils pour
    // voir si c'est le cas. » Le contrôle ne se fait pas sur une liste tenue
    // à côté : on déroule les quatre-vingts et quelques outils, on regarde
    // lesquels POSENT un objet avec sa fiche plugin, et l'on exige de
    // ceux-là — et de ceux-là seulement — qu'ils sachent se rouvrir. Les jeux
    // et les instruments, eux, ne laissent rien derrière eux.
    const rouvrables = await page.evaluate(() => {
        const manquent = [];
        const poseurs = [];
        Object.keys(PluginManager.plugins).forEach(n => {
            const p = PluginManager.plugins[n];
            if (!p) return;
            const src = Object.keys(p).map(k => {
                try { return typeof p[k] === 'function' ? String(p[k]) : ''; } catch (e) { return ''; }
            }).join('\n');
            const pose = /pluginData\s*[:=]/.test(src)
                && /images\.push|createStampFromSVG|createStampFromCanvas/.test(src);
            if (!pose) return;
            poseurs.push(n);
            if (typeof p.edit !== 'function') manquent.push(n);
        });
        return { total: Object.keys(PluginManager.plugins).length, poseurs: poseurs.length, manquent };
    });
    r.verifie('une soixantaine d\'outils posent un objet sur le tableau',
        rouvrables.poseurs >= 60, JSON.stringify({ sur: rouvrables.total, posent: rouvrables.poseurs }));
    // LE TAMPON QUI EXPLOSE EST LA SEULE EXCEPTION, et c'est une exception
    // qui se tient : il se détruit lui-même deux secondes et demie après
    // avoir été posé. Rouvrir ce qui n'existera plus n'a pas de sens.
    r.egal('et tous savent se rouvrir, sauf celui qui explose de lui-même',
        rouvrables.manquent, ['extremeStampTool']);
    r.egal('le tableau de conversion se règle enfin en lignes',
        { une: lignes.une.traits, trois: lignes.trois.traits, huit: lignes.huit.traits },
        { une: 2, trois: 4, huit: 9 });
    r.egal('et il en prend vraiment la hauteur',
        { une: lignes.une.haut, trois: lignes.trois.haut,
          huit: lignes.huit.haut, douze: lignes.douze.haut },
        { une: 90, trois: 180, huit: 405, douze: 585 });
    r.egal('un tableau posé avant ce réglage garde ses trois lignes',
        lignes.ancien.haut, 180);
    r.egal('et une valeur illisible ne dessine pas un tableau vide',
        lignes.bricolee.haut, 180);
    r.egal('les deux tableaux se règlent sur la MÊME échelle',
        lignes.echelleNum, lignes.echelleConv);
    r.verifie('une échelle qui n\'oublie pas quatre lignes, le compte d\'un exercice',
        lignes.echelleConv.includes('4') && lignes.echelleConv.includes('6'),
        JSON.stringify(lignes.echelleConv));
    r.egal('et le réglage porte le même nom des deux côtés',
        { num: lignes.libelleNum, conv: lignes.champsConv },
        { num: 'Nombre de lignes', conv: 'Nombre de lignes' });

    // =====================================================================
    // QUATRE CASES, ET QUATRE MODÈLES
    // On cochait les dixièmes, les centièmes et les millièmes un par un pour
    // n'en retirer presque jamais : six cases là où quatre suffisent. La
    // partie décimale se prend d'un bloc, et un modèle décide de l'habillage
    // — celui qu'on projette, celui qu'on photocopie, celui qui va sur un
    // fond noir.
    // =====================================================================
    const habits = await page.evaluate(() => {
        const t = PluginManager.plugins['cduGeneratorTool'];
        const champs = t.champsDuTableau('full', '3', null);
        const texte = (spec, lignes, modele) => decodeURIComponent(escape(
            atob(t.getCDUSvg(spec, lignes, modele).replace('data:image/svg+xml;base64,', ''))));
        // La fenêtre telle qu'elle s'ouvre : quatre cases, puis deux listes.
        const forme = champs.map(c => c.type);
        const libelles = champs.filter(c => c.type === 'checkbox').map(c => c.label);

        // Les réponses, dans l'ordre où la fenêtre les rend.
        const decoche = [false, false, true, false, 'sobre', '5'];
        const cochee = [false, false, true, true, 'ardoise', '2'];
        const lus = t.reglagesDesReponses(cochee);

        // Chaque modèle teint le tableau à sa façon, et lui seul.
        const ardoise = texte('milliers', '3', 'ardoise');
        const couleur = texte('milliers', '3', 'couleur');
        return {
            forme, libelles,
            sansDecimale: t.specDesReponses(decoche),
            avecDecimale: t.specDesReponses(cochee),
            // LE PIÈGE : le modèle s'est glissé AVANT les lignes.
            lus: { spec: lus.spec, modele: lus.modele, lignes: lus.lignes },
            // Un modèle inconnu, ou un tableau enregistré avant qu'il y en
            // ait plusieurs, retombe sur le premier.
            repli: t.modeleValide('inventé').cle,
            replySansRien: t.modeleValide(undefined).cle,
            memeQueCouleur: texte('milliers', '3', 'inventé') === couleur,
            ardoiseSombre: ardoise.includes('#2f3640') && !ardoise.includes('#eff6fd'),
            couleurClaire: couleur.includes('#eff6fd') && !couleur.includes('#2f3640'),
            tousDistincts: new Set(t.MODELES.map(m => texte('milliers,dixiemes', '3', m.cle))).size,
            combien: t.MODELES.length
        };
    });
    r.egal('la fenêtre tient en quatre cases et deux listes',
        { forme: habits.forme, libelles: habits.libelles },
        { forme: ['checkbox', 'checkbox', 'checkbox', 'checkbox', 'select', 'select'],
          libelles: ['Milliards', 'Millions', 'Milliers', 'Partie décimale'] });
    r.egal('« Partie décimale » prend les trois rangs d\'un bloc',
        { sans: habits.sansDecimale, avec: habits.avecDecimale },
        { sans: 'milliers', avec: 'milliers,dixiemes,centiemes,milliemes' });
    r.egal('le modèle se lit avant les lignes, pas à leur place',
        habits.lus,
        { spec: 'milliers,dixiemes,centiemes,milliemes', modele: 'ardoise', lignes: '2' });
    r.egal('un modèle inconnu retombe sur le premier, sans rien casser',
        { repli: habits.repli, sansRien: habits.replySansRien, dessine: habits.memeQueCouleur },
        { repli: 'couleur', sansRien: 'couleur', dessine: true });
    // LE MODÈLE DOIT REVENIR AVEC LE TABLEAU : posé sur le tableau, il est
    // gardé dans l'objet, et « Modifier » doit rouvrir la fenêtre sur le
    // modèle qu'on avait choisi — pas sur le premier de la liste.
    const retour = await page.evaluate(async () => {
        const t = PluginManager.plugins['cduGeneratorTool'];
        const avant = images.length;
        t.buildCDUTable('milliers,dixiemes,centiemes,milliemes', '2', 'ardoise');
        for (let i = 0; i < 60 && images.length === avant; i++) await new Promise(r => setTimeout(r, 20));
        const pose = images[images.length - 1];
        if (!pose || !pose.pluginData) return { args: 'aucun tableau posé' };
        const champs = t.champsDuTableau(pose.pluginData.args[0], pose.pluginData.args[1], pose.pluginData.args[2]);
        const listes = champs.filter(c => c.type === 'select').map(c => c.value);
        const cochees = champs.filter(c => c.type === 'checkbox').map(c => c.value);
        images.splice(images.length - 1, 1);
        return { args: pose.pluginData.args, listes, cochees };
    });
    // LE QUATRIÈME ARGUMENT EST CE QU'ON A ÉCRIT DANS LES CASES. Le tableau
    // était un dessin vide ; il porte maintenant ses chiffres, et un tableau
    // qu'on vient de poser en a simplement zéro.
    r.egal('le modèle voyage avec le tableau, et « Modifier » le retrouve',
        retour,
        { args: ['milliers,dixiemes,centiemes,milliemes', '2', 'ardoise', {}],
          listes: ['ardoise', '2'], cochees: [false, false, true, true] });

    r.egal('et chaque modèle a bien sa teinte à lui',
        { sombre: habits.ardoiseSombre, claire: habits.couleurClaire,
          distincts: habits.tousDistincts },
        { sombre: true, claire: true, distincts: habits.combien });

    // ------------------------------------------------------------------
    // CHAQUE OUTIL DANS SA MATIÈRE
    // « Je pense que le classement des plugins est particulier, Python devrait
    // aller en informatique. » Il avait été rangé dans « Outils Profs » avec
    // la fenêtre web dont il sortait, alors qu'une rubrique « Informatique »
    // existait déjà, où vivait Scratch tout seul.
    // ------------------------------------------------------------------
    const rangement = await page.evaluate(() => {
        const de = (id) => {
            const b = document.querySelector('[data-plugin-id="' + id + '"]');
            return b ? b.dataset.category : null;
        };
        const parRubrique = {};
        document.querySelectorAll('#plugins-grid .btn[data-category]').forEach(b => {
            parRubrique[b.dataset.category] = (parRubrique[b.dataset.category] || 0) + 1;
        });
        return { python: de('pythonTool'), scratch: de('scratchBlocksTool'),
                 informatique: parRubrique['Informatique'] || 0,
                 rubriques: Object.keys(parRubrique).length };
    });
    r.egal('Python est rangé en informatique, avec les algorithmes',
        { py: rangement.python, scratch: rangement.scratch },
        { py: 'Informatique', scratch: 'Informatique' });
    r.verifie('la rubrique informatique n\'est donc plus un outil solitaire',
        rangement.informatique >= 2, JSON.stringify(rangement));

    // ------------------------------------------------------------------
    // LE TIROIR NE GARDE PLUS D'AIR SOUS LES OUTILS
    // « Je trouve que ça prend de l'espace. » La grille des outils était fixée
    // à cinquante-six pixels de haut pour des boutons qui en font trente-deux :
    // sur une rubrique d'une seule rangée — la plupart —, c'était vingt-quatre
    // pixels de blanc, soit la moitié du vide qu'on voyait sur la capture.
    // ------------------------------------------------------------------
    const tiroir = await page.evaluate(async () => {
        const d = document.getElementById('bar-plugins');
        const g = document.getElementById('plugins-grid');
        const mesurer = () => {
            const vus = [...g.children].filter(c => getComputedStyle(c).display !== 'none');
            const bas = vus.length ? Math.max(...vus.map(c => c.getBoundingClientRect().bottom)) : 0;
            const r = d.getBoundingClientRect();
            return { outils: vus.length, haut: Math.round(r.height),
                     videEnDessous: Math.round(r.bottom - bas),
                     bouton: vus.length ? Math.round(vus[0].getBoundingClientRect().height) : 0 };
        };
        const par = {};
        for (const cat of ['Informatique', 'Maths - Numérique']) {
            const b = [...document.querySelectorAll('#plugin-tabs .btn')].find(x => x.dataset.cat === cat);
            if (b) b.click();
            await new Promise(ok => setTimeout(ok, 300));
            par[cat] = mesurer();
        }
        return par;
    });

    // Une rubrique d'une rangée : le tiroir s'arrête juste sous ses outils.
    r.verifie('sur une rubrique d\'une seule rangée, presque rien ne dépasse',
        tiroir['Informatique'].videEnDessous <= 8,
        JSON.stringify(tiroir['Informatique']));
    // ET C'EST BIEN LA HAUTEUR D'UNE RANGÉE qui reste, pas moins : une rubrique
    // vide ne doit pas faire sauter le tiroir, et le glisser-déposer doit
    // toujours avoir où viser.
    // ON LE MESURE SUR UNE RUBRIQUE VIDE, et non sur la règle CSS : dire
    // « min-height vaut 32 » ne prouve rien, « min-height: 0 » passerait le
    // contrôle tout en faisant s'effondrer le tiroir dès qu'une rubrique n'a
    // aucun outil — les Favoris d'un professeur qui n'en a pas encore choisi.
    const vide = await page.evaluate(async () => {
        const g = document.getElementById('plugins-grid');
        const caches = [...g.children].filter(c => getComputedStyle(c).display !== 'none');
        caches.forEach(c => { c.dataset.cache = c.style.display; c.style.display = 'none'; });
        await new Promise(ok => setTimeout(ok, 120));
        const h = Math.round(g.getBoundingClientRect().height);
        caches.forEach(c => { c.style.display = c.dataset.cache || ''; });
        await new Promise(ok => setTimeout(ok, 120));
        return h;
    });
    r.verifie('et une rubrique SANS outil garde la hauteur d\'une rangée',
        vide >= tiroir['Informatique'].bouton - 2 && vide <= tiroir['Informatique'].bouton + 6,
        'grille vide : ' + vide + ' px, un bouton : ' + tiroir['Informatique'].bouton + ' px');
    // Une rubrique chargée, elle, n'a pas rétréci : on n'a retiré que l'air.
    r.verifie('une rubrique de vingt-quatre outils garde toute sa place',
        tiroir['Maths - Numérique'].haut > tiroir['Informatique'].haut
        && tiroir['Maths - Numérique'].videEnDessous <= 8,
        JSON.stringify(tiroir));

    // ------------------------------------------------------------------
    // L'EN-TÊTE DU TIROIR N'A PLUS QUE DEUX BOUTONS
    // « L'icône paramètre, loupe et composer prennent de l'espace. » La loupe
    // reste — on cherche un outil en plein cours. Régler l'affichage et
    // composer une panoplie se font une fois : les deux passent derrière un
    // seul « ⋯ », et « Composer une barre » ouvre le menu des réglages au lieu
    // d'avoir son bouton à l'année.
    // ------------------------------------------------------------------
    const entete = await page.evaluate(() => {
        const h = document.querySelector('#bar-plugins .drawer-header');
        const popup = document.getElementById('reglages-barre');
        // Les commandes de l'en-tête AU REPOS : ce qui se voit sans avoir
        // encore rien ouvert. On écarte ce qui vit dans le menu déroulant et
        // les outils favoris et les onglets des rubriques, qui ne sont pas des
        // commandes de l'en-tête.
        const vus = [...h.querySelectorAll('button.btn')].filter(b =>
            !popup.contains(b) && !b.closest('#favorites-toolbar') && !b.closest('#plugin-tabs')
            && b.getClientRects().length > 0);
        const large = vus.reduce((n, b) => n + Math.round(b.getBoundingClientRect().width), 0);
        return {
            noms: vus.map(b => b.id),
            large,
            compo: (() => { const c = document.getElementById('btn-composer-barre');
                            return { dansLeMenu: !!(c && popup.contains(c)),
                                     cacheAuRepos: !!c && c.getClientRects().length === 0 }; })()
        };
    });
    r.egal('au repos, l\'en-tête ne porte que la loupe et le « ⋯ »',
        entete.noms, ['plugin-search-btn', 'btn-reglages-barre']);
    r.verifie('« Composer une barre » est rangé dans ce menu, et ne se voit plus au repos',
        entete.compo.dansLeMenu && entete.compo.cacheAuRepos, JSON.stringify(entete.compo));
    // DEUX BOUTONS DE TRENTE-DEUX, ET PAS TROIS : on mesure la place prise,
    // car ranger un bouton dans un menu sans le retirer de l'en-tête ne
    // rendrait aucun pixel.
    r.verifie('et la rangée de commandes tient en deux boutons',
        entete.large > 40 && entete.large <= 80, entete.large + ' px');

    // ------------------------------------------------------------------
    // ET ELLES SONT L'UNE SOUS L'AUTRE
    // « Je mettrais plutôt les pointillés sous la loupe. » Côte à côte, elles
    // prenaient deux colonnes au bord gauche et poussaient la rangée des
    // rubriques loin de son centre. Empilées, elles n'en prennent qu'une.
    // CE QUI SE VÉRIFIE ICI, c'est que l'empilement NE COÛTE RIEN EN HAUTEUR :
    // une colonne posée dans la rangée aurait rendu au tiroir les vingt-quatre
    // pixels qu'on venait de lui retirer. Elle sort donc du flux et se loge
    // dans le blanc qui existait déjà à gauche de la grille — encore faut-il
    // que ce blanc existe vraiment, et pour toutes les rubriques.
    // ------------------------------------------------------------------
    const colonne = await page.evaluate(async () => {
        const c = document.getElementById('tiroir-commandes');
        const l = document.getElementById('plugin-search-btn').getBoundingClientRect();
        const p = document.getElementById('btn-reglages-barre').getBoundingClientRect();
        const tiroir = document.getElementById('bar-plugins').getBoundingClientRect();
        const g = document.getElementById('plugins-grid');
        // La rubrique la plus fournie : c'est elle qui approche le plus la
        // colonne, donc c'est elle qui décide.
        const cats = [...document.querySelectorAll('#plugin-tabs .btn')].map(x => x.dataset.cat);
        let marge = 9999, pire = '';
        // LES TROIS AFFICHAGES, ET NON LE SEUL PAR DÉFAUT. C'est le trou par
        // lequel « les pointillés se superposent » est passé : on avait balayé
        // toutes les rubriques, mais en icônes seules. Avec les NOMS sous les
        // icônes un outil est trois fois plus large, la rangée gagne le bord du
        // tiroir, et elle passait sous le bouton. Une garde qui n'éprouve
        // qu'un réglage ne garde que ce réglage.
        for (const format of ['non', 'oui', 'couleur']) {
            choisirFormatIcones(format, true);
            await new Promise(ok => setTimeout(ok, 350));
            for (const cat of cats) {
                const t = [...document.querySelectorAll('#plugin-tabs .btn')].find(x => x.dataset.cat === cat);
                if (t) t.click();
                await new Promise(ok => setTimeout(ok, 220));
                const cr = c.getBoundingClientRect();
                const vus = [...g.children].filter(x => getComputedStyle(x).display !== 'none')
                    .map(x => x.getBoundingClientRect());
                if (!vus.length) continue;
                const m = Math.round(Math.min(...vus.map(x => x.left)) - cr.right);
                if (m < marge) { marge = m; pire = format + ' / ' + cat; }
            }
        }
        choisirFormatIcones('non', true);
        await new Promise(ok => setTimeout(ok, 350));
        // Les rubriques des onglets, elles, doivent retrouver le centre du
        // tiroir : c'est ce que la gouttière des deux côtés leur rend.
        // RANGÉE PAR RANGÉE. Quand le tiroir s'étrécit entre ses deux coins,
        // les rubriques passent à la ligne : la gauche de la première rangée et
        // la droite de la dernière ne disent plus où est le centre.
        const onglets = [...document.querySelectorAll('#plugin-tabs .btn')]
            .map(x => x.getBoundingClientRect()).filter(q => q.width > 0);
        const rangs = {};
        onglets.forEach(q => { const k = Math.round(q.top); (rangs[k] = rangs[k] || []).push(q); });
        const centresDesRangs = Object.values(rangs).map(rs =>
            (Math.min(...rs.map(q => q.left)) + Math.max(...rs.map(q => q.right))) / 2);
        return {
            memeColonne: Math.abs(l.x - p.x) <= 1,
            lunSousLautre: p.top >= l.bottom - 1,
            hautTiroir: Math.round(tiroir.height),
            basColonne: Math.round(c.getBoundingClientRect().bottom - tiroir.top),
            marge, pire,
            ecartAuCentre: Math.round(Math.max(...centresDesRangs.map(c => Math.abs(c - (tiroir.left + tiroir.width / 2)))))
        };
    });
    r.verifie('la loupe et le « ⋯ » sont dans la même colonne, l\'un sous l\'autre',
        colonne.memeColonne && colonne.lunSousLautre, JSON.stringify(colonne));
    // LA MESURE QUI COMPTE : le tiroir n'a pas grandi. Une rubrique d'une
    // rangée le laissait à quatre-vingt-sept pixels ; l'empilement doit
    // tenir DEDANS, sinon il rend d'une main ce qu'il prend de l'autre.
    r.verifie('et la colonne tient dans la hauteur du tiroir, sans l\'allonger',
        colonne.basColonne <= colonne.hautTiroir,
        JSON.stringify({ bas: colonne.basColonne, tiroir: colonne.hautTiroir }));
    r.verifie('aucun outil ne vient se glisser sous la colonne, quelle que soit la rubrique',
        colonne.marge > 0, 'au plus près : ' + colonne.marge + ' px (' + colonne.pire + ')');
    r.verifie('et la rangée des rubriques a retrouvé le centre du tiroir',
        colonne.ecartAuCentre <= 12, colonne.ecartAuCentre + ' px du centre');

    // LE MENU DU « ⋯ » S'OUVRE VERS LA DROITE, et reste sur l'écran : accroché
    // par la droite comme du temps où son bouton vivait au milieu de la barre,
    // il partait vers l'extérieur depuis le bord gauche.
    const menuOuvert = await page.evaluate(async () => {
        document.getElementById('btn-reglages-barre').click();
        await new Promise(ok => setTimeout(ok, 150));
        const m = document.getElementById('reglages-barre').getBoundingClientRect();
        document.getElementById('reglages-barre').classList.remove('visible');
        return { g: Math.round(m.left), d: Math.round(m.right), l: Math.round(m.width) };
    });
    r.verifie('le menu du « ⋯ » s\'ouvre entièrement dans l\'écran',
        menuOuvert.l > 100 && menuOuvert.g >= 0 && menuOuvert.d <= 1280,
        JSON.stringify(menuOuvert));

    // LA LOUPE OUVERTE COUVRE LES RUBRIQUES, elle ne se glisse pas dessous :
    // le champ s'étale sur cent-quatre-vingts pixels par-dessus la rangée, et
    // son fond doit être PLEIN — teinté seulement, les icônes transparaissaient.
    const loupeOuverte = await page.evaluate(async () => {
        document.getElementById('plugin-search-btn').click();
        await new Promise(ok => setTimeout(ok, 400));
        const w = document.getElementById('plugin-search-wrap');
        const r = w.getBoundingClientRect();
        // ON VISE LÀ OÙ ÇA SE CHEVAUCHE VRAIMENT : la rubrique que le champ
        // recouvre. Viser le bord du champ ne dirait rien — il n'y a peut-être
        // aucune rubrique dessous.
        const onglet = [...document.querySelectorAll('#plugin-tabs .btn')]
            .find(t => { const b = t.getBoundingClientRect();
                         return b.left < r.right - 6 && b.right > r.left + 6; });
        const b = onglet && onglet.getBoundingClientRect();
        const x = b ? (Math.max(r.left, b.left) + Math.min(r.right, b.right)) / 2 : r.right - 20;
        // ON COMPARE LES DEUX, on ne demande pas qui est tout en haut : une
        // bulle d'astuce ou un toast de passage se pose par-dessus toute la
        // page, et ferait échouer un contrôle qui ne parle pas d'eux.
        const pile = document.elementsFromPoint(x, r.top + r.height / 2);
        const rangChamp = pile.findIndex(e => w.contains(e));
        const rangOnglet = onglet ? pile.indexOf(onglet) : -1;
        const fond = getComputedStyle(w).backgroundColor;
        document.getElementById('plugin-search-btn').click();
        await new Promise(ok => setTimeout(ok, 400));
        return { large: Math.round(r.width), recouvre: !!onglet,
                 devant: rangChamp >= 0 && rangOnglet >= 0 && rangChamp < rangOnglet,
                 rangs: [rangChamp, rangOnglet],
                 opaque: !/rgba\([^)]*,\s*0?\.\d+\)\s*$/.test(fond), fond };
    });
    r.verifie('ouverte, la loupe s\'étale et reçoit le clic par-dessus les rubriques',
        loupeOuverte.large > 150 && loupeOuverte.recouvre && loupeOuverte.devant,
        JSON.stringify(loupeOuverte));
    r.verifie('et son fond est plein : rien ne transparaît dessous',
        loupeOuverte.opaque, loupeOuverte.fond);

    // ------------------------------------------------------------------
    // ON ATTRAPE UN OUTIL D'UN GESTE VIF, ET NON EN ATTENDANT
    // ------------------------------------------------------------------
    // « Évite les appuis longs et courts : aucun geste distingué par sa DURÉE. »
    // Il y avait pourtant un « setTimeout(…, 400) » sur les quatre-vingt-sept
    // boutons de la grille, et bouger avant le délai l'annulait : un appui de
    // 120 ms suivi d'un glissement de 60 px ne faisait RIEN. Le professeur qui
    // attrape une icône d'un geste vif pour la poser dans sa barre n'obtenait
    // rien, sans savoir pourquoi.
    //
    // CE QUI DÉCIDE EST UNE DISTANCE — huit pixels —, et une distance se
    // mesure : trois pixels n'arrachent pas l'icône, neuf l'arrachent, et le
    // temps passé ne change rien à l'affaire. C'est aussi pour cela qu'on
    // déplace la souris D'UN SEUL PAS : un glissement en plusieurs pas prend
    // assez de temps pour qu'un délai de 400 ms paraisse marcher, et
    // l'épreuve dirait le contraire de ce qu'elle croit dire.
    // ON DÉGAGE D'ABORD LE TIROIR. Le chapitre a ouvert des dizaines d'outils
    // avant d'arriver ici, et l'un d'eux tendait sa barre de titre juste
    // au-dessus de la grille : le premier relevé disait « rien n'est attrapé »
    // alors que le pointeur tombait sur « fen-tete ». Il ne disait pas faux, il
    // ne parlait pas de ce qu'on croyait.
    await page.evaluate(() => {
        document.querySelectorAll('body > *').forEach(el => {
            if (['plugins-grid', 'thumbnail-drawer', 'custom-bars-container',
                 'html-postits-container'].includes(el.id)) return;
            if (el.closest('#board, .toolbar, .drawer')) return;
            const s = getComputedStyle(el);
            if (s.display === 'none') return;
            if (s.position !== 'fixed' && s.position !== 'absolute') return;
            if (el.getBoundingClientRect().width < 150) return;
            el.style.display = 'none';
        });
    });
    // ET L'ON LAISSE PASSER DEUX IMAGES. Ce qu'on vient de cacher bordait le
    // tiroir du haut, qui se replace entre ses deux coins à l'image suivante :
    // mesuré dans la même image, le bouton visé n'était plus sous le pointeur
    // au moment de l'appui.
    await page.evaluate(() => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok))));
    await page.waitForTimeout(100);
    const attraper = async (dx) => {
        const ou = await page.evaluate(() => {
            const g = document.getElementById('plugins-grid');
            // LA GRILLE COMME L'APPLICATION LA MONTRE : en « flex ». Forcée en
            // « grid », elle prenait une autre forme le temps de la mesure ;
            // l'application la remettait en « flex » avant l'appui, et le
            // bouton visé n'était plus sous le pointeur.
            if (getComputedStyle(g).display === 'none' || g.style.display === 'grid') g.style.display = 'flex';
            const b = [...g.querySelectorAll('.btn')]
                .find(x => getComputedStyle(x).display !== 'none'
                        && x.getBoundingClientRect().width > 8);
            if (!b) return null;
            draggedPluginTool = null; outilArme = null;
            const r = b.getBoundingClientRect();
            const x = r.left + r.width / 2, y = r.top + r.height / 2;
            // ET L'ON VÉRIFIE QUE L'ICÔNE REÇOIT VRAIMENT LE POINTEUR. Un
            // bouton peut avoir une boîte et rester hors d'atteinte — recouvert,
            // ou rogné par un tiroir replié. Sans cela, l'épreuve dirait « le
            // geste vif ne prend pas » là où personne n'a été touché.
            const sous = document.elementFromPoint(x, y);
            return { x, y, visee: !!(sous && sous.closest('.btn') === b),
                     qui: sous ? String(sous.id || (typeof sous.className === 'string'
                         ? sous.className : '') || sous.tagName) : 'personne' };
        });
        if (!ou) return { pris: false, arme: false, sansBouton: true };
        await page.mouse.move(ou.x, ou.y);
        await page.mouse.down();
        const arme = await page.evaluate(() => !!outilArme);
        await page.mouse.move(ou.x + dx, ou.y);         // un seul pas : le geste est vif
        const lu = await page.evaluate(() => ({ pris: !!draggedPluginTool }));
        lu.arme = arme; lu.visee = ou.visee; lu.qui = ou.qui;
        // ON DÉSARME AVANT DE RELÂCHER : lâcher un outil vraiment attrapé le
        // poserait quelque part, et la suite du chapitre travaillerait sur un
        // tableau qu'on n'a pas voulu.
        await page.evaluate(() => {
            draggedPluginTool = null; outilArme = null;
            if (window.dragGhost) dragGhost.style.display = 'none';
        });
        await page.mouse.up();
        return lu;
    };
    const vif = await attraper(60);
    r.verifie('l\'outil s\'arme au contact, sans délai',
        vif.arme, JSON.stringify(vif));
    r.verifie('et un geste vif suffit à l\'attraper : rien à attendre',
        vif.pris, JSON.stringify(vif));
    const troisPixels = await attraper(3);
    r.verifie('mais trois pixels n\'arrachent rien : un appui reste un appui',
        troisPixels.arme && !troisPixels.pris, JSON.stringify(troisPixels));
    const neufPixels = await attraper(9);
    r.verifie('et neuf pixels l\'arrachent : c\'est la distance qui décide',
        neufPixels.pris, JSON.stringify(neufPixels));

    await context.close();
    return r.bilan();
};
