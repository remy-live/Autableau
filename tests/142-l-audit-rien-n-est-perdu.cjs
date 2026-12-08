// L'AUDIT : AUCUNE FONCTION DE L'ANCIENNE DISPOSITION N'EST PERDUE
//
//   « Tu n'oublies rien, tu checkes tout, n'oublie aucune fonction. »
//
// CE CHAPITRE EXISTE PARCE QUE J'AI OUBLIÉ ONZE FONCTIONS ET QUE LA SUITE
// EST RESTÉE VERTE.
//
// En cachant le tiroir des plugins, j'avais emporté avec lui le panneau des
// réglages — le nom sous chaque outil, le tableau sombre, l'apparence des
// fenêtres, la date, l'encre accrochée, le PDF projeté d'emblée, la barre
// courte, l'astuce du démarrage, « Composer une barre ». Sept mille trois
// cent dix vérifications sont passées sans broncher : aucune ne les
// gardait. Je ne l'ai pas vu en relisant mon code ni en regardant l'écran —
// je l'ai vu en ÉNUMÉRANT la page pour écrire ce chapitre.
//
// D'OÙ SA FORME. La liste ne vient pas de ma mémoire : elle est bâtie
// depuis la page elle-même, drapeau baissé. Tout bouton qui existe dans
// l'ancienne disposition doit, dans la nouvelle, avoir une ROUTE — ou être
// déclaré SANS OBJET avec sa raison. Ce qui n'est ni l'un ni l'autre est
// PERDU, et le contrôle tombe en le nommant.
//
// TROIS VERDICTS, ET LE TROISIÈME EST LE SEUL QUI ÉCHOUE :
//   — relogé : il a une route, et on la nomme ;
//   — sans objet : ce qu'il gouvernait n'existe plus dans cette
//     disposition, et on dit pourquoi ;
//   — perdu : rien. C'est ce que ce chapitre interdit.
//
// Un bouton ajouté demain sans route fera tomber ce contrôle, parce que la
// liste se construit toute seule. C'est la seule façon de tenir la promesse
// « rien n'est perdu » autrement qu'en l'affirmant.
const { creerRapport, ouvrirApp, APP_URL } = require('./harness.cjs');

// LA CARTE DES ROUTES. Une entrée par bouton de l'ancienne disposition,
// avec OÙ il est maintenant. « sansObjet » porte sa justification : ce
// n'est pas une dérogation, c'est une raison écrite.
const ROUTES = {
    // --- le tiroir du bas : vingt derrière « Séance » ---
    'btn-import-menu': { sansObjet: 'en-tête de menu : le panneau a ses cloisons nommées' },
    'btn-export-menu': { sansObjet: 'en-tête de menu : le panneau a ses cloisons nommées' },
    // CEUX QUE L'AIGUILLEUR A ABSORBÉS.
    //
    // « Ouvrir un fichier… » a réuni quatre entrées qui répondaient à la
    // même question. Ces boutons n'ont donc plus d'entrée à leur nom —
    // et ce n'est PAS une dérogation : leur route est l'aiguilleur, et elle
    // ne vaut qu'à deux conditions, toutes deux mesurées.
    //
    //   1. L'ENTRÉE DE L'AIGUILLEUR EXISTE. Vérifié ici : si
    //      « ouvrir-un-fichier » disparaît du panneau, ils tombent
    //      d'un coup, nommément. On ne croit pas la déclaration : on
    //      regarde si la porte est là.
    //
    //   2. L'AIGUILLAGE EST JUSTE. Vérifié dans le chapitre 136, par neuf
    //      mesures — PDF, image, document, son, .prof, .autableau, et les
    //      trois formes du .json. Une porte unique qui trie mal ne
    //      simplifie rien : elle efface l'année en demandant moins de
    //      clics.
    // Le document a retrouvé une entrée à son nom (« Un document : PDF,
    // image… ») : il a quitté la bande du bas pour Séance › Importer.
    'btn-import-pdf': { ou: 'Séance' },
    'btn-import-doc': { parUneAutreEntree: 'ouvrir-un-fichier' },
    'btn-load': { parUneAutreEntree: 'ouvrir-un-fichier' },
    'btn-drive': { ou: 'Séance' },
    'btn-retrouver-images': { ou: 'Séance' },
    // PARTI DANS RÉGLAGES, où il devait être : il dit COMMENT un document se
    // pose au tableau, pas comment il y entre.
    'btn-reglages-media': { ou: 'Réglages' },
    // « Une partie seulement » est la première question de la fenêtre
    // d'« En image ou en PDF… » : sa route est cette entrée-là. Le chemin
    // entier — ouvrir, choisir « Une partie… », tracer — est fait au 136.
    'btn-export-page': { ou: 'Séance' }, 'btn-capture': { parUneAutreEntree: 'btn-export-page' },
    'btn-imprimer': { ou: 'Séance' }, 'btn-record-canvas': { ou: 'Séance' },
    'btn-export-current-board': { ou: 'Séance' }, 'btn-dossier-securite': { ou: 'Séance' },
    // SERVI PAR LA BOÎTE DE « REFAIRE ». Il n'a plus d'entrée à son nom : le
    // mot « préparation » a disparu du panneau, et c'est la boîte de « Refaire
    // ce cours avec une autre classe » qui propose le geste quand il manque.
    'btn-preparation': { parUneAutreEntree: 'btn-refaire' }, 'btn-refaire': { ou: 'Séance' },
    'btn-trash-now': { ou: 'Séance' }, 'btn-tableaux': { ou: 'Séance' },
    'btn-visionneuse': { ou: 'Séance' },
    'btn-classes-menu': { ou: 'Séance' },
    // --- six instruments dans la bande du bas, zone « Vue » ---
    'btn-magnet': { ou: 'bande' }, 'btn-aimant-reglages': { ou: 'bande' },
    'btn-zoom-toggle': { ou: 'bande' }, 'btn-voir-tout': { ou: 'bande' },
    'btn-loupe': { ou: 'bande' },
    // --- neuf outils au catalogue ---
    'btn-rideau': { ou: 'catalogue' }, 'btn-spot': { ou: 'catalogue' },
    'btn-toggle-time': { ou: 'catalogue' }, 'btn-toggle-calc': { ou: 'catalogue' },
    'btn-clavier-ecran': { ou: 'catalogue' }, 'btn-help': { ou: 'catalogue' },
    'btn-lecture': { ou: 'catalogue' }, 'btn-coller-tableau': { ou: 'catalogue' },
    'btn-ranger': { ou: 'catalogue' },
    // --- deux propriétés de page ---
    'btn-cycle': { ou: 'menu de la page' }, 'btn-axes': { ou: 'menu de la page' },
    // --- onze réglages derrière « Réglages » ---
    'btn-explorer-save': { ou: 'Réglages' }, 'btn-composer-barre': { ou: 'Réglages' },
    'rp-nuit': { ou: 'Réglages' }, 'rp-apparence': { ou: 'Réglages' },
    // IL NOMMAIT LES BOUTONS DU TIROIR DES PLUGINS, absent ici : allumé
    // d'usine, il ne changeait rien. Nommer les instruments, c'est « Les
    // instruments portent leur nom », dans le même panneau.
    'rp-libelles': { sansObjet: 'il nommait les boutons d\'un tiroir absent ; la colonne a « Les instruments portent leur nom »' },
    'rp-date': { ou: 'Réglages' },
    'rp-barre-courte': { ou: 'Réglages' }, 'rp-encre-accrochee': { ou: 'Réglages' },
    'rp-pdf-en-grand': { ou: 'Réglages' }, 'rp-astuces': { ou: 'Réglages' },
    'rp-disposition': { ou: 'Réglages' },
    'btn-reglages-barre': { sansObjet: 'c’était la porte du panneau : la porte « Réglages » la remplace' },
    // IL N'ÉTAIT PAS SANS OBJET. Les tiroirs sont partis, mais ce qui mange
    // l'écran ici, ce sont les bandes : le réglage les rentre.
    'rp-tiroirs-auto': { ou: 'Réglages' },
    'plugin-search-btn': { sansObjet: 'la loupe ouvrait la recherche : le catalogue a la sienne' },
    // --- le coin de l'écran, qui reste à sa place ---
    // LE COIN S'EST VIDÉ AU REPOS, ET CHACUN A SUIVI SON SENS.
    //
    // « Il me reste des choses de l'ancienne interface qu'il faudrait
    //   intégrer (plein écran, la pagination peut disparaître et aller en
    //   bas). »
    //
    // « Un appui range les tiroirs » rangeait le tiroir du bas et celui des
    // plugins. Les deux ont disparu de cette disposition : le bouton range
    // des meubles qui n'existent plus. Ce n'est pas une perte, c'est une
    // question qui ne se pose plus.
    'btn-ecran-suite': { sansObjet: 'il rangeait les tiroirs, qui n\'existent plus' },
    // Deux autres sont descendus dans la bande du bas, où la main est.
    'ecran-page-rang': { ou: 'bande' },
    'btn-ecran-presenter': { ou: 'bande' },
    // LE PLEIN ÉCRAN, LUI, EST REMONTÉ — « le plein écran c'est pas mieux en
    // haut à droite ? ». Si : c'est là que tous les logiciels le mettent, et
    // surtout il CHANGEAIT DE PLACE. Dans la bande du bas tant qu'elle était
    // là, dans le coin dès qu'elle rentrait : le même bouton à deux endroits
    // selon l'état de l'écran. Il reste dans le coin, au même pixel.
    'btn-ecran-plein': { ou: 'coin' },
    // Et l'icône du tiroir des morceaux découpés l'y rejoint. Elle n'avait
    // AUCUN bouton dans cette disposition : son onglet vivait sur le rail,
    // qui n'existe plus.
    'btn-ecran-morceaux': { ou: 'coin' },
    // ET LES DEUX SORTIES RESTENT DANS LE COIN, exprès. En projection, les
    // deux bandes sont rentrées et le coin redevient le SEUL meuble à
    // l'écran : il porte alors la croix qui fait sortir. La cacher là
    // enfermerait l'enseignant devant sa classe.
    'exit-focus-cross': { ou: 'coin' }, 'btn-ecran-retour': { ou: 'coin' },
    'btn-ecran-page-prec': { ou: 'bande ou coin' },
    'btn-ecran-page-suiv': { ou: 'bande ou coin' },
    'btn-ecran-page-plus': { ou: 'bande ou coin' },
    // --- la classe, rangée dans le bandeau du haut ---
    'classe-pastille': { ou: 'bandeau du haut' }, 'classe-edt': { ou: 'bandeau du haut' }
};

module.exports = async function (browser) {
    const r = creerRapport('L’audit : rien n’est perdu');
    const { context, page, erreurs } = await ouvrirApp(browser);
    await page.waitForFunction(
        () => document.querySelectorAll('#plugins-grid .btn').length > 20,
        { timeout: 20000 });
    await page.waitForTimeout(1400);

    // =====================================================================
    // 1. ON ÉNUMÈRE L'ANCIENNE DISPOSITION — DEPUIS LA PAGE
    // =====================================================================
    //
    // On ne retient que les boutons QUI PORTENT UN IDENTIFIANT : sans lui on
    // ne saurait pas de quoi l'on parle d'un relevé à l'autre. Et l'on
    // écarte la grille des plugins, dont les quatre-vingt-onze outils sont
    // déjà gardés par le chapitre du catalogue, ainsi que la barre de style,
    // qui est un instrument et reste à sa place.
    const anciens = await page.evaluate(() => {
        const meubles = ['#bottom-drawer', '#bar-plugins', '#barre-ecran', '#classe-boite'];
        const vus = new Map();
        meubles.forEach(sel => {
            document.querySelectorAll(sel + ' button[id]').forEach(b => {
                if (b.closest('#plugins-grid')) return;
                if (!b.id) return;
                vus.set(b.id, (b.getAttribute('data-tooltip') || b.title
                    || b.textContent || b.id).trim().replace(/\s+/g, ' ').slice(0, 44));
            });
        });
        return [...vus.entries()].map(([id, nom]) => ({ id, nom }));
    });
    r.verifie('l’ancienne disposition a été énumérée depuis la page',
        anciens.length >= 45, String(anciens.length));

    // =====================================================================
    // 2. CHACUN A UNE ROUTE, OU UNE RAISON
    // =====================================================================
    //
    // C'est LE contrôle du chapitre. Il tombe en nommant ce qui n'a ni
    // route ni raison — c'est-à-dire ce qu'on a perdu sans le savoir.
    const sansRoute = anciens.filter(a => !ROUTES[a.id])
        .map(a => a.id + ' (' + a.nom + ')');
    r.egal('tout ce qui existait a une route ou une raison écrite',
        sansRoute, []);

    const compte = { relogé: 0, sansObjet: 0 };
    anciens.forEach(a => {
        const route = ROUTES[a.id];
        if (!route) return;
        if (route.sansObjet) compte.sansObjet++; else compte.relogé++;
    });
    r.verifie('la plupart sont relogés, pas déclarés sans objet',
        compte.relogé > compte.sansObjet * 5,
        compte.relogé + ' relogés / ' + compte.sansObjet + ' sans objet');

    // =====================================================================
    // 3. DRAPEAU LEVÉ : CHAQUE ROUTE EXISTE VRAIMENT
    // =====================================================================
    await page.goto(APP_URL + '?disposition=nouvelle');
    await page.waitForFunction(
        () => document.querySelectorAll('#plugins-grid .btn').length > 20,
        { timeout: 20000 });
    await page.waitForTimeout(1800);

    // ON OUVRE CHAQUE PORTE UNE FOIS et l'on relève ce qu'elle commande.
    // Puis l'on vérifie que chaque bouton relogé est bien commandé par
    // QUELQUE CHOSE — un panneau, la colonne, la bande, le catalogue.
    const atteignables = await page.evaluate(async () => {
        const vus = new Set();
        const noter = (sel, lire) => {
            document.querySelectorAll(sel).forEach(el => {
                const id = lire(el);
                if (id) vus.add(id);
            });
        };
        // les deux panneaux
        if (typeof window.ouvrirLaSeance === 'function') {
            window.ouvrirLaSeance();
            await new Promise(k => setTimeout(k, 350));
            noter('#panneau-seance .ps-entree', el => el.dataset.pour);
            if (typeof window.fermerLaSeance === 'function') window.fermerLaSeance();
        }
        if (typeof window.ouvrirLesReglages === 'function') {
            window.ouvrirLesReglages();
            await new Promise(k => setTimeout(k, 350));
            noter('#panneau-reglages .ps-entree', el => el.dataset.pour);
            if (typeof window.fermerLesReglages === 'function') window.fermerLesReglages();
        }
        // les instruments : descendus de la colonne dans la zone « Vue »
        noter('#bande-bas [data-instrument]', el => el.dataset.instrument);
        // la bande du bas
        // TOUTES LES COPIES DE LA BANDE, pas seulement les pages : l'état de
        // l'écran y est descendu aussi, et il porte la même marque.
        noter('#bande-bas .bb-copie', el => el.dataset.source);
        // le catalogue : les neuf raccordés portent la marque
        noter('[data-outil-du-tiroir]', el => el.id);
        // le menu de la page
        const rang = document.getElementById('ecran-page-rang');
        if (rang) {
            rang.click();
            await new Promise(k => setTimeout(k, 400));
            const m = document.querySelector('[class*="appui"]');
            if (m) {
                [...m.querySelectorAll('button')].forEach(b => {
                    if (/papier/i.test(b.textContent)) vus.add('btn-cycle');
                    if (/axes/i.test(b.textContent)) vus.add('btn-axes');
                });
            }
            document.body.click();
            await new Promise(k => setTimeout(k, 250));
        }
        // le coin et le bandeau du haut : ils sont restés eux-mêmes
        ['btn-ecran-suite', 'exit-focus-cross', 'btn-ecran-retour', 'ecran-page-rang',
         'btn-ecran-presenter', 'btn-ecran-plein', 'btn-ecran-morceaux',
         'btn-ecran-page-prec',
         'btn-ecran-page-suiv', 'btn-ecran-page-plus',
         'classe-pastille', 'classe-edt'].forEach(id => {
            if (document.getElementById(id)) vus.add(id);
        });
        return [...vus];
    });

    // ÊTRE SERVI PAR UNE AUTRE ENTRÉE EST UNE ROUTE, PAS UNE EXCUSE.
    //
    // Certains boutons n'ont plus d'entrée à leur nom : une autre les sert.
    // « Ouvrir un fichier… » sert les trois formats de fichier ; « Refaire ce
    // cours avec une autre classe » sert aussi « Garder comme préparation »,
    // puisque sa boîte propose le geste. Leur route existe donc si et
    // seulement si CETTE entrée-là existe — et c'est la porte qu'on regarde,
    // non la déclaration. Si elle disparaît du panneau, tous ceux qu'elle
    // servait tombent ensemble et nommément : on n'aura pas perdu de fonction
    // en silence.
    //
    // UNE SEULE MÉCANIQUE, QUI NOMME SA CIBLE. J'avais d'abord écrit un
    // drapeau « parLAiguilleur », vrai ou faux. Il aurait fallu un second
    // drapeau pour la boîte de « Refaire », puis un troisième au prochain
    // regroupement — et trois mécaniques parallèles finissent par ne plus
    // dire la même chose. C'est la faute que ces deux panneaux ont commise
    // deux fois en un jour.
    const attendus = Object.keys(ROUTES).filter(id => !ROUTES[id].sansObjet);
    const presents = anciens.map(a => a.id);
    const manquants = attendus
        .filter(id => presents.includes(id))          // il existait vraiment
        .filter(id => {
            const par = ROUTES[id].parUneAutreEntree;
            return par ? !atteignables.includes(par) : !atteignables.includes(id);
        });
    // Et l'on nomme chaque entrée qui en sert d'autres : si l'une manque, on
    // sait laquelle avant même de lire la liste des perdus.
    const servantes = [...new Set(Object.values(ROUTES)
        .map(x => x.parUneAutreEntree).filter(Boolean))];
    r.egal('chaque entrée qui en sert d\'autres est bien dans un panneau',
        servantes.filter(m => !atteignables.includes(m)), []);
    // UNE ROUTE ANNONCÉE QUI N'EXISTE PAS EST PIRE QU'UNE ROUTE ABSENTE :
    // on croit la fonction rangée, et personne ne la cherche.
    r.egal('chaque route annoncée existe pour de vrai', manquants, []);

    // =====================================================================
    // 4. ET LES QUATRE-VINGT-ONZE OUTILS SONT TOUJOURS LÀ
    // =====================================================================
    const outils = await page.evaluate(async () => {
        if (typeof window.ouvrirLeCatalogue !== 'function') return { absent: true };
        window.ouvrirLeCatalogue();
        await new Promise(k => setTimeout(k, 450));
        const c = document.getElementById('catalogue');
        const tout = [...(c ? c.querySelectorAll('.cat-famille') : [])]
            .find(x => x.dataset.cat === 'tout');
        const n = tout ? Number((tout.querySelector('.cat-n') || {}).textContent) : -1;
        if (typeof window.fermerLeCatalogue === 'function') window.fermerLeCatalogue();
        return { absent: false, catalogue: n,
                 grille: document.querySelectorAll('#plugins-grid .btn').length,
                 raccordes: document.querySelectorAll('[data-outil-du-tiroir]').length };
    });
    r.verifie('le catalogue est là', !outils.absent);
    // LE COMPTE SE DÉDUIT, IL N'EST PAS ÉCRIT EN DUR : si un outil
    // disparaît de la grille un jour, ce contrôle le dira sans avoir à être
    // retouché.
    r.egal('il montre tous les outils de la grille, plus les neuf raccordés',
        outils.catalogue, outils.grille + outils.raccordes);

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
