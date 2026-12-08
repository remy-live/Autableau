// LE PANNEAU « SÉANCE » — LE TIROIR DU BAS COMMENCE À SE VIDER
//
//   « Supprime les tiroirs. »
//   « Je pense qu'il faut penser aussi aux classes, à l'emploi du temps. »
//
// SUPPRIMER VEUT DIRE DÉMÉNAGER, PAS PERDRE — et c'est ce chapitre qui fait
// la différence entre les deux. Le tiroir du bas porte trente-neuf boutons.
// Vingt sont la vie du fichier : ouvrir, importer, exporter, enregistrer,
// réutiliser, jeter. Les faire disparaître avec le meuble retirerait vingt
// fonctions au nom d'une mise en page, et personne ne s'en apercevrait avant
// de les chercher en plein cours.
//
// D'OÙ LA RÈGLE QUE CE CHAPITRE APPLIQUE : UN CONTRÔLE PAR FONCTION
// DÉMÉNAGÉE. Pas un contrôle qui compte vingt entrées — un compte se
// satisfait de vingt entrées qui ne font rien. Chacune est appuyée pour de
// vrai, et l'on vérifie que le clic ARRIVE au bouton d'origine. C'est la
// seule mesure qui distingue un déménagement d'une perte.
//
// POURQUOI ON APPELLE L'ORIGINAL AU LIEU DE LE REFAIRE.
// « btn-import-pdf » sait déjà ouvrir un sélecteur, comprendre un PDF, poser
// ses pages. Réécrire cela dans le panneau donnerait deux chemins pour le
// même geste, et le second finirait par ne plus faire la même chose que le
// premier — c'est l'erreur des deux listes de favoris, payée deux fois cette
// semaine. Le panneau ne sait qu'une chose : quel bouton cliquer.
const { creerRapport, ouvrirApp, APP_URL } = require('./harness.cjs');

// LES VINGT, NOMMÉES UNE À UNE. Cette liste est le contrat : si quelqu'un
// retire une entrée du panneau, son contrôle tombe en la nommant.
const DEMENAGEES = [
    // LES DEUX ENTRÉES DE LA PRÉPARATION N'EN FONT PLUS QU'UNE.
    //
    // « Je ne comprends pas garder une préparation, vraiment... »
    //
    // « Garder comme préparation » et « Refaire avec une autre classe »
    // servaient UN geste en DEUX moments, et il fallait y penser avant,
    // sinon l'occasion était passée. La boîte de « Refaire » propose
    // maintenant le geste au lieu de l'expliquer : un seul nom reste, et
    // c'est le BUT. Le chapitre 147 éprouve cette boîte de bout en bout.
    { nom: 'Refaire ce cours avec une autre classe', source: 'btn-refaire' },
    { nom: 'Sauvegarde automatique…', source: 'btn-dossier-securite' },
    { nom: 'Enregistrer ce tableau (.prof)', source: 'btn-export-current-board' },
    { nom: 'Mes classes', source: 'btn-classes-menu' },
    { nom: 'Mon emploi du temps', source: 'classe-edt' },
    { nom: 'Mes tableaux', source: 'btn-tableaux' },
    // L'AIGUILLEUR, À LA PLACE DE QUATRE ENTRÉES.
    //
    // « Est-ce que tu penses que importer on devrait tout regrouper et le
    //   logiciel fait le tri ? »
    //
    // « PDF, image, son, vidéo… », « Un document Word ou texte », « Un
    // tableau .prof » et « Tous les tableaux (.autableau) » répondaient à la
    // MÊME question : « je mets ce fichier au tableau ». Elles sont réunies
    // sous « Ouvrir un fichier… », et le témoin ne peut plus être un bouton
    // d'origine — il n'y en a pas un, il y en a quatre. C'est le sélecteur
    // de l'aiguilleur qui en tient lieu, et la table de routage plus bas
    // vérifie que chaque format part bien au bon endroit.
    // LE DOCUMENT, NOMMÉ PAR SON MOT. « Mets le document de la barre du bas
    // dans le menu Séance, Importer. » « Ouvrir un fichier… » sait aussi
    // ouvrir un PDF : c'est un doublon voulu — c'est ce mot-là qu'on cherche.
    { nom: 'Un document : PDF, image, son, vidéo, texte', source: 'btn-import-pdf' },
    { nom: 'Ouvrir un fichier…', source: 'ouvrir-loader' },
    { nom: 'Depuis l’ordinateur ou le nuage', source: 'btn-drive' },
    { nom: 'Retrouver les images manquantes', source: 'btn-retrouver-images' },
    { nom: 'En image ou en PDF, tout ou partie…', source: 'btn-export-page' },
    { nom: 'Imprimer : feuille blanche, encre lisible', source: 'btn-imprimer' },
    { nom: 'Filmer l’écran', source: 'btn-record-canvas' },
    { nom: 'La visionneuse', source: 'btn-visionneuse' },
    { nom: 'Tout effacer', source: 'btn-trash-now' }
];

module.exports = async function (browser) {
    const r = creerRapport('Le panneau Séance');
    const { context, page, erreurs } = await ouvrirApp(browser);
    await page.waitForFunction(
        () => document.querySelectorAll('#plugins-grid .btn').length > 20,
        { timeout: 20000 });
    await page.waitForTimeout(700);

    // =====================================================================
    // DRAPEAU ÉTEINT : LE TIROIR TRAVAILLE ENCORE, LE PANNEAU N'EXISTE PAS
    // =====================================================================
    const eteint = await page.evaluate(() => ({
        panneau: !!document.getElementById('panneau-seance'),
        tiroir: !!document.getElementById('bottom-drawer'),
        boutonsDuTiroir: document.querySelectorAll('#bottom-drawer button').length
    }));
    r.verifie('drapeau baissé, le panneau n\'existe pas', !eteint.panneau);
    r.verifie('et le tiroir du bas est intact', eteint.tiroir);
    r.verifie('avec ses trente-neuf boutons',
        eteint.boutonsDuTiroir >= 39, String(eteint.boutonsDuTiroir));

    // =====================================================================
    // DRAPEAU LEVÉ : LA PORTE OUVRE LE PANNEAU
    // =====================================================================
    await page.goto(APP_URL + '?disposition=nouvelle');
    await page.waitForFunction(
        () => document.querySelectorAll('#plugins-grid .btn').length > 20,
        { timeout: 20000 });
    await page.waitForTimeout(1000);

    const ouverture = await page.evaluate(async () => {
        const porte = document.getElementById('bb-porte-seance');
        if (!porte) return { porte: false, visible: false, titre: '', groupes: [], tiroirOuvert: null };
        porte.click();
        await new Promise(k => setTimeout(k, 500));
        const pa = document.getElementById('panneau-seance');
        const droite = document.getElementById('right-drawer');
        return {
            porte: true,
            visible: !!pa && getComputedStyle(pa).display !== 'none',
            // LA PORTE ET LA FENÊTRE DISENT LE MÊME MOT. Sans l'attribut de
            // titre, le système prenait le nom du premier groupe : on
            // appuyait sur « Séance », il s'ouvrait « Cette séance ». Un
            // écart d'un mot suffit à faire douter qu'on a ouvert la bonne
            // chose.
            titre: pa && pa.querySelector('.fen-tete')
                ? pa.querySelector('.fen-tete').textContent.replace(/\s+/g, ' ').trim() : '',
            groupes: pa ? [...pa.querySelectorAll('.ps-bloc h3')].map(x => x.textContent.trim()) : [],
            rangees: pa
                ? new Set([...pa.querySelectorAll('.ps-bloc')]
                    .map(x => Math.round(x.getBoundingClientRect().top))).size : -1,
            pied: pa && pa.querySelector('.ps-pied') ? pa.querySelector('.ps-pied').textContent : '',
            // ET ELLE N'OUVRE PLUS LE TIROIR DE DROITE : c'était le chemin
            // provisoire, il est remplacé, pas doublé.
            tiroirOuvert: droite ? droite.classList.contains('open') : null
        };
    });
    r.verifie('la porte « Séance » existe', ouverture.porte);
    r.verifie('et elle ouvre le panneau', ouverture.visible);
    r.verifie('qui porte le même mot que la porte',
        /^Séance$/.test(ouverture.titre), ouverture.titre);
    r.verifie('le tiroir de droite ne s\'ouvre plus à sa place',
        ouverture.tiroirOuvert !== true, String(ouverture.tiroirOuvert));

    // LES CLASSES ET L'EMPLOI DU TEMPS SONT DANS « SÉANCE », PAS AILLEURS.
    //
    // Une liste de classe ne se consulte jamais pour elle-même : on l'ouvre
    // pour faire l'appel, tirer un élève, placer la salle — toujours en
    // rapport avec une heure de cours. Et l'emploi du temps répond à « qui
    // j'ai en face de moi ». Ce sont le contexte de la séance, donc cette
    // porte répond à QUI, QUAND, QUOI.
    r.egal('le panneau est cloisonné en quatre domaines nommés',
        ouverture.groupes, ['La séance', 'Importer', 'Exporter', 'La classe']);
    // ET LES QUATRE TIENNENT SUR UNE SEULE RANGÉE.
    //
    //   « Oulà, tout mettre dans une fenêtre unique, tu vas perdre des gens ! »
    //
    // À huit cent vingt pixels, trois colonnes entraient et « La classe »
    // retombait sous « La séance » : on ne lisait plus quatre domaines mais
    // une liste repliée — exactement ce que la cloison devait éviter. Une
    // cloison qui passe à la ligne ne cloisonne plus rien.
    r.egal('et les quatre cloisons tiennent côte à côte, sur une rangée',
        ouverture.rangees, 1);
    // PLUS DE « LIGNE QUI RASSURE » : elle parlait du « tiroir du bas » à
    // quelqu'un qui n'en a jamais vu dans cette disposition. Ce qui garde de
    // rien perdre, c'est l'audit du chapitre 142, pas une phrase à l'écran.
    r.egal('aucune phrase ne parle d\'un tiroir que l\'écran n\'a pas', ouverture.pied, '');

    // =====================================================================
    // UN CONTRÔLE PAR FONCTION DÉMÉNAGÉE
    // =====================================================================
    //
    // On n'appelle pas les vraies fonctions : ouvrir un sélecteur de
    // fichiers ou lancer un enregistrement d'écran dans un test ne mesure
    // rien et bloque tout. On pose un mouchard SUR LE BOUTON D'ORIGINE, on
    // appuie sur l'entrée du panneau, et l'on regarde si le clic est arrivé.
    // C'est exactement la question posée : le déménagement a-t-il gardé le
    // fil entre le nom et l'action ?
    for (const f of DEMENAGEES) {
        const resultat = await page.evaluate(async ({ nom, source }) => {
            const pa = document.getElementById('panneau-seance');
            if (!pa) return { entree: false, arrive: false, cible: '' };
            const entree = [...pa.querySelectorAll('.ps-entree')]
                .find(x => x.textContent.trim() === nom);
            if (!entree) return { entree: false, arrive: false, cible: '' };
            const src = document.getElementById(source);
            if (!src) return { entree: true, arrive: false, cible: 'bouton d\'origine absent' };

            // Le mouchard intercepte en capture et arrête le geste : on veut
            // savoir que le clic ARRIVE, pas déclencher vingt dialogues.
            let touche = false;
            const espion = (e) => { touche = true; e.stopPropagation(); e.preventDefault(); };
            src.addEventListener('click', espion, true);
            entree.click();
            await new Promise(k => setTimeout(k, 120));
            src.removeEventListener('click', espion, true);

            // Le panneau se referme derrière le choix : un panneau qui reste
            // ouvert sur le tableau devient un obstacle.
            const referme = getComputedStyle(pa).display === 'none';
            if (typeof window.ouvrirLaSeance === 'function') window.ouvrirLaSeance();
            await new Promise(k => setTimeout(k, 150));
            return { entree: true, arrive: touche, referme, cible: source };
        }, f);

        r.verifie('« ' + f.nom +' » appelle bien ' + f.source,
            resultat.entree && resultat.arrive,
            resultat.entree ? ('clic non reçu par ' + (resultat.cible || f.source))
                            : 'l\'entrée n\'est pas dans le panneau');
    }

    // ET LE PANNEAU SE REFERME DERRIÈRE LE CHOIX. Mesuré une fois, sur la
    // dernière entrée appuyée : le refaire vingt fois dirait vingt fois la
    // même chose.
    const referme = await page.evaluate(async () => {
        const pa = document.getElementById('panneau-seance');
        if (!pa) return null;
        const entree = pa.querySelector('.ps-entree');
        if (!entree) return null;
        const src = document.getElementById('btn-preparation');
        const stop = (e) => { e.stopPropagation(); e.preventDefault(); };
        if (src) src.addEventListener('click', stop, true);
        entree.click();
        await new Promise(k => setTimeout(k, 250));
        if (src) src.removeEventListener('click', stop, true);
        return getComputedStyle(pa).display === 'none';
    });
    r.egal('le panneau se referme derrière le choix', referme, true);

    // UNE ENTRÉE SANS BOUTON NE PARAÎT PAS.
    //
    // Un nom qui ne fait rien est pire qu'un nom absent : on appuie, rien
    // n'arrive, et l'on croit l'application cassée. Le panneau se construit
    // donc en vérifiant chaque bouton d'origine ; si l'un disparaît un jour,
    // son entrée s'en va avec lui plutôt que de rester en vitrine.
    const vitrine = await page.evaluate(async () => {
        const src = document.getElementById('btn-imprimer');
        if (!src) return { avant: -1, apres: -2 };
        if (typeof window.ouvrirLaSeance !== 'function') return { avant: -1, apres: -3 };
        window.ouvrirLaSeance();
        await new Promise(k => setTimeout(k, 200));
        const compte = () => document.querySelectorAll('#panneau-seance .ps-entree').length;
        const avant = compte();
        const parent = src.parentNode;
        const place = src.nextSibling;
        src.remove();
        window.ouvrirLaSeance();
        await new Promise(k => setTimeout(k, 200));
        const apres = compte();
        parent.insertBefore(src, place);   // on remet tout en place
        window.ouvrirLaSeance();
        await new Promise(k => setTimeout(k, 200));
        return { avant, apres, remis: compte() };
    });
    // DIX-SEPT, ET NON PLUS VINGT ET UNE — SANS RIEN PERDRE.
    //
    // Quatre entrées d'« Importer » répondaient à la même question et sont
    // réunies sous « Ouvrir un fichier… » : moins quatre, plus un. Et le
    // réglage des médias est parti dans « Réglages », où il devait être :
    // moins un. Vingt et une moins quatre moins un plus un font dix-sept.
    //
    // Ce compte n'est pas un détail de forme : il tombe si une fonction
    // disparaît sans que personne l'ait décidé, et c'est précisément la
    // perte qu'on a payée deux fois cette semaine.
    // SEIZE, et non plus dix-sept : les deux entrées de la préparation n'en
    // font plus qu'une. Aucune fonction perdue — « Garder comme préparation »
    // vit dans la boîte de « Refaire », et l'audit garde sa route.
    // QUINZE, et non plus seize : « Une partie seulement » est devenue la
    // première question de la fenêtre d'« En image ou en PDF… ». Aucune
    // fonction perdue — le contrôle juste en dessous le prouve en traçant.
    // SEIZE : le document a quitté la bande du bas pour « Importer ».
    r.egal('le panneau porte les seize fonctions déménagées', vitrine.avant, 16);
    r.egal('un bouton d\'origine disparu emporte son entrée avec lui',
        vitrine.apres, vitrine.avant - 1);
    r.egal('et elle revient quand il revient', vitrine.remis, vitrine.avant);

    // LE PLUS DANGEREUX EST LE PLUS LOIN. « Tout effacer » était à un doigt
    // du tableau, dans le tiroir du bas. Derrière une porte, au bout du
    // panneau et écrit en rouge, il garde la distance qu'il mérite : on
    // n'efface pas un tableau devant trente élèves en effleurant le bas de
    // l'écran.
    const dangereux = await page.evaluate(() => {
        const pa = document.getElementById('panneau-seance');
        if (!pa) return { rouge: false, rang: -1, total: -1 };
        const toutes = [...pa.querySelectorAll('.ps-entree')];
        const effacer = toutes.find(x => /Tout effacer/.test(x.textContent));
        if (!effacer) return { rouge: false, rang: -1, total: toutes.length };
        // ON MESURE LA COULEUR, PAS LE NOM DE LA CLASSE. Premier jet :
        // « classList.contains('ps-rouge') » — et le sabotage qui peignait
        // cette classe de la couleur ordinaire est resté muet. Une classe
        // n'est pas un avertissement ; ce qui avertit, c'est ce que l'œil
        // voit. On compare donc à l'encre des entrées voisines : un danger
        // qui a la couleur de ses voisins n'avertit plus.
        const ordinaire = toutes.find(x => !/Tout effacer/.test(x.textContent));
        return {
            rouge: !!ordinaire
                && getComputedStyle(effacer).color !== getComputedStyle(ordinaire).color,
            couleur: getComputedStyle(effacer).color,
            rang: toutes.indexOf(effacer),
            total: toutes.length
        };
    });
    r.verifie('« Tout effacer » se voit comme un danger : il n\'a pas l\'encre des autres',
        dangereux.rouge, dangereux.couleur);

    // ET LA CLOISON EST UN VRAI TRAIT.
    //
    //   « Ça c'est bien, mets peut-être cloisonner dès le tiroir. »
    //
    // Entre les colonnes, le vide seul laisserait croire à une liste repliée
    // en plusieurs morceaux. Le filet dit que ce sont quatre DOMAINES, et
    // qu'on peut en ignorer trois — c'est lui qui transforme vingt commandes
    // en quatre questions. Deux sabotages sont restés muets sans ces deux
    // contrôles : on avait dessiné les cloisons sans rien pour les garder.
    const cloisons = await page.evaluate(() => {
        const blocs = [...document.querySelectorAll('#panneau-seance .ps-bloc')];
        const trait = (el) => Math.round(parseFloat(getComputedStyle(el).borderLeftWidth) || 0);
        const pa = document.getElementById('panneau-seance');
        const effacer = pa ? [...pa.querySelectorAll('.ps-entree')]
            .find(x => /Tout effacer/.test(x.textContent)) : null;
        return {
            combien: blocs.length,
            sansTrait: blocs.slice(1).filter(x => trait(x) < 1).length,
            premiereSansTrait: blocs.length ? trait(blocs[0]) === 0 : null,
            // Le danger ne se range pas à la suite des autres comme s'il
            // était du même ordre : un trait le met à part.
            traitAvantLeDanger: !!(effacer && effacer.previousElementSibling
                && effacer.previousElementSibling.classList.contains('ps-trait'))
        };
    });
    r.egal('les quatre cloisons sont bien quatre', cloisons.combien, 4);
    r.egal('et chacune porte son trait, sauf la première', cloisons.sansTrait, 0);
    r.egal('la première n\'en porte pas : on ne cloisonne pas le bord',
        cloisons.premiereSansTrait, true);
    r.egal('et un trait met « Tout effacer » à part des autres',
        cloisons.traitAvantLeDanger, true);
    r.egal('et il est la dernière entrée du panneau',
        dangereux.rang, dangereux.total - 1);

    // LE TIROIR DU BAS A DISPARU — ET CE CONTRÔLE EST LE SIGNAL CONVENU.
    //
    // Il disait d'abord l'inverse : « le tiroir du bas travaille encore,
    // son déménagement n'est pas fini ». C'était écrit comme une étape, pas
    // comme une vérité : il portait alors dix-neuf boutons sans autre
    // porte, et le cacher les aurait retirés.
    //
    // Six commits plus tard, les trente-neuf sont relogés — vingt ici, six
    // dans la colonne, neuf au catalogue, deux dans le menu de la page — et
    // la suite complète a fait tomber ce contrôle au moment exact où le
    // meuble est parti. C'était le signal qu'on s'était donné : il est
    // réécrit, et il garde maintenant l'autre moitié de la promesse.
    //
    // CACHÉ, PAS VIDÉ. Les entrées de ce panneau CLIQUENT ses boutons
    // d'origine ; ils doivent donc rester dans la page. Un bouton caché que
    // l'on commande reste une seule vérité ; un bouton réécrit en ferait
    // deux.
    const reste = await page.evaluate(() => {
        const t = document.getElementById('bottom-drawer');
        return {
            dansLaPage: !!t,
            boutons: document.querySelectorAll('#bottom-drawer button').length,
            visible: !!t && t.getBoundingClientRect().width > 0
                && getComputedStyle(t).display !== 'none'
        };
    });
    r.verifie('le tiroir du bas ne se montre plus : son déménagement est fini',
        !reste.visible);
    r.verifie('mais il est toujours dans la page, avec ses trente-neuf boutons',
        reste.dansLaPage && reste.boutons >= 39, String(reste.boutons));

    // =====================================================================
    // LE LOGICIEL FAIT LE TRI — ET ON MESURE OÙ CHAQUE FORMAT ATTERRIT
    // =====================================================================
    //
    // « Est-ce que tu penses que importer on devrait tout regrouper et le
    //   logiciel fait le tri ? »
    //
    // Une seule porte ne vaut que si le tri est JUSTE. Un aiguilleur qui
    // envoie une année entière sur le chargeur d'une séance ne simplifie
    // rien : il efface le travail de l'année en demandant moins de clics.
    //
    // ON N'ÉPROUVE PAS LE DÉCODAGE, qui appartient aux chemins d'origine et a
    // ses propres chapitres. On éprouve L'AIGUILLAGE : quel chargeur reçoit
    // le fichier. C'est exactement ce que l'aiguilleur promet, et rien de
    // plus.
    //
    // LE CAS QUI COMPTE EST LE « .json », que les deux formats du tableau se
    // partagent. Il se tranche sur le CONTENU et non sur le nom : un espace
    // de travail porte « tableaux » ou « interfaces », ou bien est un tableau
    // JS — c'est la forme que « processWorkspaceData » reconnaît déjà ; une
    // séance porte « pages » ou le trio « id, name, data ». Se tromper là,
    // c'est remplacer l'année par une séance, ou l'inverse.
    const routage = await page.evaluate(async () => {
        if (typeof ouvrirUnFichier !== 'function') return { absent: true };
        const vu = [];
        const fl = document.getElementById('file-loader');
        const pl = document.getElementById('pdf-loader');
        if (!fl || !pl) return { absent: true };
        const surFl = () => vu.push('file-loader');
        const surPl = () => vu.push('pdf-loader');
        fl.addEventListener('change', surFl, true);
        pl.addEventListener('change', surPl, true);
        const vrai = window.importWorkspace;
        window.importWorkspace = () => vu.push('importWorkspace');
        const ou = async (nom, contenu, type) => {
            vu.length = 0;
            ouvrirUnFichier(new File([contenu], nom, { type: type || 'application/octet-stream' }));
            await new Promise(k => setTimeout(k, 450));
            return vu.join('+') || 'nulle part';
        };
        if (!document.getElementById('ouvrir-loader')) {
            // UN CONTRÔLE DOIT TOMBER, PAS PLANTER : sans le sélecteur de
            // l'aiguilleur, tout le reste n'a plus de sens, et l'on veut le
            // dire en une ligne au lieu de perdre le chapitre.
            window.importWorkspace = vrai;
            return { sansSelecteur: true, accepte: '' };
        }
        const out = {
            pdf: await ou('cours.pdf', 'x', 'application/pdf'),
            image: await ou('photo.png', 'x', 'image/png'),
            docx: await ou('cours.docx', 'x'),
            mp3: await ou('son.mp3', 'x', 'audio/mpeg'),
            prof: await ou('seance.prof', JSON.stringify({ pages: [] })),
            autableau: await ou('annee.autableau', JSON.stringify({ tableaux: [] })),
            jsonEspace: await ou('tout.json', JSON.stringify({ tableaux: [], interfaces: [] })),
            jsonTableau: await ou('un.json', JSON.stringify({ id: 1, name: 'x', data: {} })),
            jsonListe: await ou('vieux.json', JSON.stringify([{ id: 1 }])),
            accepte: document.getElementById('ouvrir-loader').accept
        };
        window.importWorkspace = vrai;
        fl.removeEventListener('change', surFl, true);
        pl.removeEventListener('change', surPl, true);
        return out;
    });
    r.egal('l\'aiguilleur existe', !routage.absent, true);
    r.egal('et son sélecteur est dans la page', !routage.sansSelecteur, true);
    r.egal('un PDF part au chargeur qui trie déjà', routage.pdf, 'pdf-loader');
    r.egal('une image aussi', routage.image, 'pdf-loader');
    r.egal('un document Word aussi', routage.docx, 'pdf-loader');
    r.egal('un son aussi', routage.mp3, 'pdf-loader');
    r.egal('une séance .prof part au chargeur de séance', routage.prof, 'file-loader');
    r.egal('une année .autableau part à l\'import d\'espace',
        routage.autableau, 'importWorkspace');
    r.egal('un .json qui porte « tableaux » est une année',
        routage.jsonEspace, 'importWorkspace');
    r.egal('un .json qui porte « id, name, data » est une séance',
        routage.jsonTableau, 'file-loader');
    r.egal('et un .json de l\'ancien format, en liste, est une année',
        routage.jsonListe, 'importWorkspace');
    // ET LE SÉLECTEUR ACCEPTE TOUT CE QUE L'AIGUILLEUR SAIT TRIER. Un
    // « accept » plus étroit que l'aiguilleur ferait une porte qui refuse
    // des fichiers qu'elle sait pourtant placer — et l'enseignant ne verrait
    // même pas son fichier dans la liste.
    for (const ext of ['.pdf', '.prof', '.autableau', '.json', '.docx', '.mp3', 'image/*']) {
        r.verifie('le sélecteur accepte ' + ext,
            routage.accepte.indexOf(ext) >= 0, routage.accepte);
    }

    // =====================================================================
    // TOUT, OU UNE PARTIE : UNE SEULE ENTRÉE POUR SORTIR LE TABLEAU
    // =====================================================================
    //
    // « Une partie seulement » n'a plus d'entrée à son nom : c'est la
    // première question de la fenêtre d'export. On le vérifie en faisant le
    // chemin entier, comme l'enseignant le fera — sinon l'audit croirait la
    // fonction rangée alors qu'on ne pourrait plus tracer de rectangle.
    const avantTrace = await page.evaluate(async () => {
        window.ouvrirLaSeance();
        await new Promise(k => setTimeout(k, 200));
        const pa = document.getElementById('panneau-seance');
        const toutes = [...pa.querySelectorAll('.ps-entree')];
        const sortir = toutes.find(x => /En image ou en PDF/.test(x.textContent));
        const unePartieAuPanneau = toutes.some(x => /Une partie seulement/.test(x.textContent));
        if (!sortir) return { sortir: false, unePartieAuPanneau };
        sortir.click();
        await new Promise(k => setTimeout(k, 250));
        const pop = document.getElementById('export-popover');
        const partie = pop.querySelector('.btn-etendue[data-etendue="partie"]');
        const tout = pop.querySelector('.btn-etendue[data-etendue="tout"]');
        const ouverte = pop.classList.contains('visible');
        // On compte les messages « Dessinez un rectangle » : il en faut un.
        window.__messagesDuTrace = 0;
        const montrer = window.showToast;
        window.showToast = function (m) {
            if (/rectangle/i.test(String(m))) window.__messagesDuTrace++;
            return montrer.apply(this, arguments);
        };
        const toutChoisi = tout && tout.getAttribute('aria-pressed') === 'true';
        const partieVue = !!(partie && partie.offsetParent);
        if (partie) partie.click();
        await new Promise(k => setTimeout(k, 200));
        return {
            sortir: true, unePartieAuPanneau, ouverte, toutChoisi,
            partieVue,
            fermeePourTracer: !pop.classList.contains('visible'),
            enTrace: isCropMode === true
        };
    });
    r.egal('« Une partie seulement » n\'a plus d\'entrée à part', avantTrace.unePartieAuPanneau, false);
    r.egal('« En image ou en PDF… » ouvre la fenêtre', avantTrace.ouverte, true);
    r.egal('qui propose d\'abord la page entière', avantTrace.toutChoisi, true);
    r.egal('et « Une partie… » juste à côté', avantTrace.partieVue, true);
    r.egal('« Une partie… » referme la fenêtre pour laisser tracer', avantTrace.fermeePourTracer, true);
    r.egal('et met le tableau en tracé de rectangle', avantTrace.enTrace, true);

    // On trace, pour de vrai, à la souris.
    const boite = await page.evaluate(() => {
        const b = document.getElementById('board').getBoundingClientRect();
        return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
    });
    await page.mouse.move(boite.x - 120, boite.y - 80);
    await page.mouse.down();
    await page.mouse.move(boite.x, boite.y - 20, { steps: 4 });
    await page.mouse.move(boite.x + 120, boite.y + 80, { steps: 4 });
    await page.mouse.up();
    await page.waitForTimeout(250);
    const apresTrace = await page.evaluate(() => {
        const pop = document.getElementById('export-popover');
        const partie = pop.querySelector('.btn-etendue[data-etendue="partie"]');
        const scope = document.getElementById('export-scope-container');
        return {
            barre: (pop.querySelector('.fen-tete .fen-nom') || {}).textContent || '',
            bouton: document.getElementById('btn-do-export').innerText.trim(),
            messages: window.__messagesDuTrace,
            revenue: pop.classList.contains('visible'),
            partieChoisie: partie && partie.getAttribute('aria-pressed') === 'true',
            rectangle: !!cropRect,
            porteeCachee: !scope || getComputedStyle(scope).display === 'none'
        };
    });
    r.egal('le rectangle tracé, la fenêtre revient', apresTrace.revenue, true);
    r.egal('avec « Une partie… » choisie', apresTrace.partieChoisie, true);
    r.egal('et le rectangle gardé', apresTrace.rectangle, true);
    r.egal('« toutes les pages » s\'efface pour une partie', apresTrace.porteeCachee, true);
    // ET LA FENÊTRE DIT CE QUI SORTIRA. Sa barre de titre recopie le titre une
    // fois pour toutes : elle disait « Exporter cette page » sur une zone, et
    // le bouton « Exporter la page ».
    r.egal('la barre de titre dit « une zone »', apresTrace.barre, 'Exporter une zone');
    r.egal('et le bouton aussi', apresTrace.bouton, 'Exporter la zone');
    r.egal('« Dessinez un rectangle » n\'est dit qu\'une fois', apresTrace.messages, 1);
    const retour = await page.evaluate(async () => {
        const pop = document.getElementById('export-popover');
        pop.querySelector('.btn-etendue[data-etendue="tout"]').click();
        await new Promise(k => setTimeout(k, 200));
        const r = {
            ouverte: pop.classList.contains('visible'),
            plusDeTrace: isCropMode === false && cropRect === null,
            titre: (pop.querySelector('.fen-tete .fen-nom') || {}).textContent || '',
            bouton: document.getElementById('btn-do-export').innerText.trim()
        };
        document.getElementById('btn-cancel-export').click();
        return r;
    });
    r.egal('revenir à la page entière garde la fenêtre ouverte', retour.ouverte, true);
    r.egal('et défait le rectangle', retour.plusDeTrace, true);
    r.verifie('et le titre ne parle plus de zone', !!retour.titre && !/zone/i.test(retour.titre), retour.titre);
    r.egal('ni le bouton', retour.bouton, 'Exporter la page');
    // Et l'on ne rouvre pas la fenêtre sur la partie d'une fois précédente :
    // une sortie abandonnée en cours de route ne doit pas décider de la
    // suivante.
    const reouverte = await page.evaluate(async () => {
        window.montrerLEtendue('partie');
        document.getElementById('btn-cancel-export').click();
        document.getElementById('btn-export-page').click();
        await new Promise(k => setTimeout(k, 150));
        const t = document.querySelector('#export-popover .btn-etendue[data-etendue="tout"]');
        const oui = t && t.getAttribute('aria-pressed') === 'true';
        document.getElementById('btn-cancel-export').click();
        return oui;
    });
    r.egal('rouverte, la fenêtre repart de la page entière', reouverte, true);

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
