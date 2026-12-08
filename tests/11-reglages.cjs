// Réglages d'affichage : la roue de la date (format, heure), le panneau de la
// barre des plugins, la répartition des icônes, l'astuce du jour, et le
// panneau d'une barre flottante qui doit passer devant les autres.
const { creerRapport, ouvrirApp } = require('./harness.cjs');

module.exports = async function (browser) {
    const r = creerRapport('Réglages');
    const { context, page, erreurs } = await ouvrirApp(browser, { astuces: true });
    await page.waitForFunction(() => typeof reglagesDate !== 'undefined', { timeout: 20000 });

    // AU PREMIER DÉMARRAGE : LA DATE ET LE CADRAN, EN HAUT À DROITE.
    // « Par défaut, peux-tu mettre la date et l'horloge à aiguilles en haut à
    // droite ? » L'heure était éteinte et l'horloge en chiffres : il fallait
    // connaître les réglages du titre pour avoir un cadran. Et le bloc était à
    // gauche, le long du bord que se partagent déjà la pastille de classe et
    // la barre d'outils. Ce test vient AVANT ceux qui règlent la date à la
    // main : c'est l'état d'un navigateur neuf qu'il regarde.
    const auDepart = await page.evaluate(() => {
        const cadre = document.getElementById('project-name-wrapper');
        const r = cadre.getBoundingClientRect();
        const cadran = document.getElementById('titre-horloge-boite').getBoundingClientRect();
        return {
            heure: reglagesDate.heure, horloge: reglagesDate.horloge, date: reglagesDate.affichee,
            visible: document.getElementById('titre-horloge-boite').classList.contains('visible'),
            titre: document.getElementById('project-name-input').value,
            // Contre le bord DROIT, et non le gauche.
            marge: Math.round(window.innerWidth - r.right),
            aGauche: Math.round(r.left) < window.innerWidth / 2,
            // ET TOUT ENTIER À L'ÉCRAN : ancré à droite, le cadran est le
            // morceau qui touche le bord — c'est lui qu'on dépasserait.
            deborde: cadran.right > window.innerWidth || cadran.left < 0
        };
    });
    r.egal('au premier démarrage, la date ET l\'horloge à aiguilles sont allumées',
        { heure: auDepart.heure, horloge: auDepart.horloge, date: auDepart.date,
          visible: auDepart.visible },
        { heure: true, horloge: 'aiguilles', date: true, visible: true });
    r.verifie('et le bloc est posé en haut à DROITE, cadran compris',
        auDepart.marge <= 20 && !auDepart.aGauche && !auDepart.deborde,
        JSON.stringify(auDepart));

    // DÉPLACÉ À GAUCHE, IL NE S'ÉTIRE PAS. La place par défaut s'ancre à
    // droite : posé à gauche sans relâcher ce « right », le bloc aurait ses
    // deux bords fixés et prendrait toute la largeur de l'écran.
    const emporte = await page.evaluate(() => {
        const cadre = document.getElementById('project-name-wrapper');
        const large = Math.round(cadre.getBoundingClientRect().width);
        titrePose = { x: 40, y: 300 }; majPoseDuTitre();
        const pose = cadre.getBoundingClientRect();
        titrePose = null; majPoseDuTitre();
        const rendu = cadre.getBoundingClientRect();
        return { large, poseX: Math.round(pose.left), poseLarge: Math.round(pose.width),
                 renduMarge: Math.round(window.innerWidth - rendu.right) };
    });
    r.egal('emporté à gauche par sa poignée, il garde sa largeur',
        { x: emporte.poseX, large: emporte.poseLarge }, { x: 40, large: emporte.large });
    r.verifie('et « remettre en haut à droite » le ramène contre le bord droit',
        emporte.renduMarge <= 20, JSON.stringify(emporte));


    // --- ASTUCE DU JOUR ---
    await page.waitForTimeout(2600);
    const astuce = await page.evaluate(() => ({
        visible: getComputedStyle(document.getElementById('astuce-modal')).display !== 'none',
        titre: document.getElementById('astuce-titre').innerText,
        texte: document.getElementById('astuce-texte').innerText.length
    }));
    r.verifie('une astuce est proposée au démarrage', astuce.visible, JSON.stringify(astuce));
    r.verifie('elle a un titre et un texte', astuce.titre.length > 5 && astuce.texte > 60, astuce.titre);

    const suivante = await page.evaluate(() => {
        const avant = document.getElementById('astuce-titre').innerText;
        montrerAstuce(false, 1);
        return { avant, apres: document.getElementById('astuce-titre').innerText };
    });
    r.verifie('« astuce suivante » en montre une autre', suivante.avant !== suivante.apres, JSON.stringify(suivante));

    // L'ASTUCE COMPTE LES OUTILS, ELLE NE LES ÉCRIT PAS.
    //
    // Elle annonçait « les 83 outils » quand il y en avait quatre-vingt-neuf :
    // le nombre, écrit à la main, avait dérivé. Remplacer 83 par 89 l'aurait
    // fait dériver au prochain outil ajouté — on le CALCULE, et l'on calcule
    // exactement ce que la loupe cherche : les boutons de la grille qui
    // portent un nom.
    //
    // CE QUI SE VÉRIFIE ICI N'EST PAS QU'UN NOMBRE S'AFFICHE, c'est qu'il est
    // JUSTE : on compte les boutons nous-mêmes, dans le test, et l'on exige que
    // l'astuce dise ce nombre-là. Un contrôle qui se contenterait de « il y a
    // des chiffres » serait vert sur « les 83 outils ».
    const compte = await page.evaluate(() => {
        // On va chercher l'astuce qui parle de la loupe, où qu'elle soit.
        const i = ASTUCES.findIndex(a => /loupe/i.test(a.texte));
        if (i < 0) return { manque: 'aucune astuce ne parle de la loupe' };
        etatAstuces.index = i;
        montrerAstuce(true, 0);
        const affiche = document.getElementById('astuce-texte').innerText;
        const vrai = Array.from(document.querySelectorAll('#plugins-grid .btn'))
            .filter(b => (b.getAttribute('data-tooltip') || b.title || '').trim()).length;
        const lu = (affiche.match(/parmi les (\d+) outils/) || [])[1];
        fermerAstuce();
        return { vrai, lu: lu ? +lu : null, brut: affiche.slice(0, 90),
                 jeton: /\{\{/.test(affiche) };
    });
    r.verifie('L\'ASTUCE DIT LE VRAI NOMBRE D\'OUTILS, et le compte au lieu de l\'écrire',
        !compte.manque && compte.vrai > 50 && compte.lu === compte.vrai && !compte.jeton,
        JSON.stringify(compte));

    const uneParJour = await page.evaluate(() => {
        fermerAstuce();
        const ferme = getComputedStyle(document.getElementById('astuce-modal')).display === 'none';
        const memoire = JSON.parse(localStorage.getItem('board_astuces') || '{}');
        return { ferme, jour: memoire.jour, aujourdhui: new Date().toDateString() };
    });
    r.verifie('elle se ferme', uneParJour.ferme);
    r.egal('et ne revient pas le même jour', uneParJour.jour, uneParJour.aujourdhui);

    const desactivee = await page.evaluate(() => {
        basculerAstuces();
        const etat = JSON.parse(localStorage.getItem('board_astuces') || '{}');
        basculerAstuces();
        return etat.active;
    });
    r.egal('on peut les désactiver', desactivee, false);

    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);

    // --- LA DATE DANS LE TITRE ---
    const titreDepart = await page.evaluate(() => document.getElementById('project-name-input').value);
    r.verifie('le titre porte la date du jour', /\d{4}|\d{2}\/\d{2}/.test(titreDepart), titreDepart);

    const formats = await page.evaluate(() => {
        const res = {};
        ['long', 'moyen', 'court', 'chiffres'].forEach(f => {
            document.querySelector(`#reglages-date [data-format="${f}"]`).click();
            res[f] = document.getElementById('project-name-input').value;
        });
        return res;
    });
    r.verifie('format long : le jour de la semaine', /lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche/i.test(formats.long), formats.long);
    r.verifie('format moyen : sans le jour de la semaine',
        !/lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche/i.test(formats.moyen) && /\d{4}/.test(formats.moyen), formats.moyen);
    r.verifie('format court : sans l\'année', !/\d{4}/.test(formats.court), formats.court);
    r.verifie('format chiffré', /^\d{2}\/\d{2}\/\d{4}$/.test(formats.chiffres), formats.chiffres);

    // L'HEURE DANS LE TEXTE, C'EST L'HORLOGE EN CHIFFRES. À aiguilles — le
    // réglage d'origine depuis qu'on la veut au mur —, l'heure n'est plus
    // écrite : elle est sur le cadran. Ce test-ci regarde le texte, il pose
    // donc les chiffres au lieu de compter sur ce qu'il trouve.
    const avecHeure = await page.evaluate(() => {
        document.querySelector('#reglages-date [data-horloge="chiffres"]').click();
        if (reglagesDate.heure) document.getElementById('rd-heure').click();
        document.getElementById('rd-heure').click();
        return document.getElementById('project-name-input').value;
    });
    r.verifie('l\'heure s\'ajoute', /\d{2}:\d{2}/.test(avecHeure), avecHeure);

    // Le titre est un <input> : « width: auto » lui donne la largeur de son
    // attribut « size », pas celle de son contenu. La date longue avec
    // l'heure débordait — on lisait « Mercredi 2 septembre 20 ».
    // La largeur posée ne prend effet qu'à la mise en page suivante : on
    // mesure donc après, jamais dans la même tâche que l'écriture.
    const mesurerLeTitre = async () => page.evaluate(() => {
        const champ = document.getElementById('project-name-input');
        const cs = getComputedStyle(champ);
        const regle = document.createElement('span');
        regle.style.cssText = 'position:absolute; visibility:hidden; white-space:pre; top:-9999px;';
        regle.style.font = cs.font; regle.style.letterSpacing = cs.letterSpacing;
        regle.textContent = champ.value;
        document.body.appendChild(regle);
        const besoin = regle.offsetWidth; regle.remove();
        return { valeur: champ.value, besoin: Math.round(besoin),
                 dispo: Math.round(champ.clientWidth),
                 large: Math.round(champ.getBoundingClientRect().width),
                 entier: besoin <= champ.clientWidth,
                 dansEcran: champ.getBoundingClientRect().right <= window.innerWidth };
    });

    await page.evaluate(() => {
        document.querySelector('#reglages-date [data-format="long"]').click();
    });
    await page.waitForTimeout(200);
    const dateEtHeure = await mesurerLeTitre();
    r.verifie('la date longue ET l\'heure tiennent dans le titre, sans troncature',
        dateEtHeure.entier && /\d{2}:\d{2}/.test(dateEtHeure.valeur), JSON.stringify(dateEtHeure));

    // Un titre très long ne peut pas tout prendre : il s'arrête à la place que
    // laissent les barres flottantes, sans jamais sortir de l'écran.
    const TRES_LONG = 'Un titre vraiment très long écrit à la main par un enseignant bavard';
    await page.evaluate((t) => {
        const champ = document.getElementById('project-name-input');
        champ.value = t; ajusterLargeurDuTitre();
    }, TRES_LONG);
    await page.waitForTimeout(200);
    const tresLong = await mesurerLeTitre();
    r.verifie('un titre trop long s\'arrête à la place disponible',
        tresLong.dansEcran && tresLong.large <= 580, JSON.stringify(tresLong));

    // En mode Focus, les barres s'effacent : le titre a plus de place. Cela
    // ne se voit que sur un écran étroit — au large, le plafond décide.
    await page.setViewportSize({ width: 720, height: 800 });
    await page.evaluate(() => ajusterLargeurDuTitre());
    await page.waitForTimeout(200);
    const etroit = await mesurerLeTitre();
    await page.evaluate(() => {
        document.body.classList.add('focus-mode');
        ajusterLargeurDuTitre();
    });
    await page.waitForTimeout(200);
    const enFocus = await mesurerLeTitre();
    r.verifie('en mode Focus, le titre respire : les barres sont parties',
        enFocus.large > etroit.large, `focus ${enFocus.large} px, normal ${etroit.large} px`);
    r.verifie('et il ne sort pas de l\'écran pour autant', enFocus.dansEcran,
        JSON.stringify(enFocus));
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.evaluate(() => {
        document.body.classList.remove('focus-mode');
        // On rend au titre la date du jour, et le format que la suite attend
        document.querySelector('#reglages-date [data-format="chiffres"]').click();
    });
    await page.waitForTimeout(150);

    const respecte = await page.evaluate(() => {
        const champ = document.getElementById('project-name-input');
        champ.value = 'Ma leçon de géométrie';
        champ.dispatchEvent(new Event('change'));
        poserDateDansTitre(false);           // le rafraîchissement automatique
        return champ.value;
    });
    r.egal('un titre écrit à la main n\'est jamais remplacé', respecte, 'Ma leçon de géométrie');

    const memoire = await page.evaluate(() => JSON.parse(localStorage.getItem('board_reglages_date') || '{}'));
    r.verifie('les réglages de date sont mémorisés', memoire.format === 'chiffres' && memoire.heure === true,
        JSON.stringify(memoire));

    // --- PANNEAU DE LA BARRE DES PLUGINS ---
    const panneau = await page.evaluate(() => {
        document.getElementById('btn-reglages-barre').click();
        const el = document.getElementById('reglages-barre');
        const b = el.getBoundingClientRect();
        return {
            visible: el.classList.contains('visible'),
            dansEcran: b.right <= window.innerWidth + 1 && b.bottom <= window.innerHeight + 1 && b.left >= -1,
            choix: el.querySelectorAll('.rp-choix').length
        };
    });
    r.verifie('le panneau de la barre s\'ouvre', panneau.visible);
    r.verifie('et tient dans l\'écran', panneau.dansEcran, JSON.stringify(panneau));
    r.verifie('il propose les réglages de l\'apparence, la date et les astuces', panneau.choix >= 6, `${panneau.choix} choix`);

    // UN SEUL INTERRUPTEUR POUR LES NOMS. Trois entrées répondaient à une
    // question à deux réponses, plus une variante — « Noms et couleurs ». Elle
    // reste dans le code, et qui l'avait choisie la garde ; elle ne s'offre
    // simplement plus, ni dans le menu, ni au tour de la pastille du bas.
    const interrupteur = await page.evaluate(() => {
        const b = document.getElementById('rp-libelles');
        const lire = () => ({
            outils: document.body.classList.contains('libelles-outils'),
            couleur: document.body.classList.contains('libelles-couleur'),
            memoire: localStorage.getItem('board_libelles'),
            allume: b.classList.contains('actif')
        });
        choisirFormatIcones('non'); majReglagesBarre();
        const eteint = lire();
        b.click();
        const allume = lire();
        b.click();
        const reEteint = lire();
        // Celle qu'on n'offre plus reste comprise : l'interrupteur la reconnaît.
        choisirFormatIcones('couleur'); majReglagesBarre();
        const gardee = lire();
        // Et la pastille du bas répond à la même question, sans y retomber.
        // ON REPART D'« ÉTEINT » : depuis « noms et couleurs », l'ancien tour
        // des trois états donnait justement « non » puis « oui » — les deux
        // réglages auraient paru d'accord sans l'être.
        choisirFormatIcones('non');
        basculerLibelles();
        const apresLaPastille = localStorage.getItem('board_libelles');
        basculerLibelles();
        const etRetour = localStorage.getItem('board_libelles');
        choisirFormatIcones('non'); majReglagesBarre();
        return { eteint, allume, reEteint, gardee, apresLaPastille, etRetour,
                 anciensBoutons: document.querySelectorAll('#reglages-barre [data-libelles]').length };
    });
    r.egal('les trois entrées ont laissé place à un seul interrupteur',
        interrupteur.anciensBoutons, 0);
    r.verifie('éteint, le nom ne s\'écrit pas',
        !interrupteur.eteint.outils && !interrupteur.eteint.allume, JSON.stringify(interrupteur.eteint));
    r.egal('un appui écrit le nom des outils',
        { outils: interrupteur.allume.outils, couleur: interrupteur.allume.couleur,
          memoire: interrupteur.allume.memoire, allume: interrupteur.allume.allume },
        { outils: true, couleur: false, memoire: 'oui', allume: true });
    r.egal('et le suivant les retire',
        { outils: interrupteur.reEteint.outils, memoire: interrupteur.reEteint.memoire },
        { outils: false, memoire: 'non' });
    r.verifie('« noms et couleurs » reste comprise, et allume l\'interrupteur',
        interrupteur.gardee.outils && interrupteur.gardee.couleur && interrupteur.gardee.allume,
        JSON.stringify(interrupteur.gardee));
    r.egal('la pastille du bas ne retombe plus sur la variante retirée',
        [interrupteur.apresLaPastille, interrupteur.etRetour], ['oui', 'non']);

    // La date et l'horloge sont deux choses distinctes : le cadre ne disparaît
    // que lorsqu'il ne reste RIEN à montrer.
    const dateMasquee = await page.evaluate(() => {
        reglagesDate.heure = false; enregistrerReglagesDate();
        poserDateDansTitre(true); majAffichageDate();
        const cadre = document.getElementById('project-name-wrapper');
        document.getElementById('rp-date').click();
        const masque = getComputedStyle(cadre).display === 'none';
        document.getElementById('rp-date').click();
        return { masque, revenue: getComputedStyle(cadre).display !== 'none' };
    });
    r.verifie('la date se masque et revient', dateMasquee.masque && dateMasquee.revenue, JSON.stringify(dateMasquee));

    // L'HORLOGE SEULE : sans la date, elle doit rester à l'écran. C'était le
    // même interrupteur pour les deux — éteindre la date emportait l'heure.
    const horlogeSeule = await page.evaluate(() => {
        const champ = document.getElementById('project-name-input');
        const cadre = document.getElementById('project-name-wrapper');
        reglagesDate.affichee = false; reglagesDate.heure = true;
        enregistrerReglagesDate(); poserDateDansTitre(true); majAffichageDate();
        const seule = { texte: champ.value, visible: getComputedStyle(cadre).display !== 'none' };
        reglagesDate.heure = false;
        enregistrerReglagesDate(); poserDateDansTitre(true); majAffichageDate();
        const rien = { texte: champ.value, visible: getComputedStyle(cadre).display !== 'none' };
        reglagesDate.affichee = true;
        enregistrerReglagesDate(); poserDateDansTitre(true); majAffichageDate();
        return { seule, rien, retour: champ.value };
    });
    r.verifie('l\'horloge tient debout sans la date',
        horlogeSeule.seule.visible && /^\d{1,2}:\d{2}$/.test(horlogeSeule.seule.texte),
        JSON.stringify(horlogeSeule.seule));
    r.verifie('ni l\'une ni l\'autre : le cadre s\'efface',
        !horlogeSeule.rien.visible && !horlogeSeule.rien.texte, JSON.stringify(horlogeSeule.rien));
    r.verifie('et la date revient quand on la rallume',
        /\d{4}|\d{2}\/\d{2}/.test(horlogeSeule.retour), horlogeSeule.retour);

    // --- LA DATE, L'HEURE, ET SA PLACE ---
    // Les deux interrupteurs sont offerts dans deux fenêtres : ils doivent
    // dire la même chose, sinon l'une paraît ne pas avoir compris l'autre.
    const deuxFenetres = await page.evaluate(() => {
        const etat = () => ({
            dansLaBarre: document.getElementById('rp-date').classList.contains('actif'),
            dansLaDate: document.getElementById('rd-date').classList.contains('actif'),
            visible: getComputedStyle(document.getElementById('project-name-wrapper')).display !== 'none'
        });
        reglagesDate.heure = false; enregistrerReglagesDate();
        poserDateDansTitre(true); majAffichageDate();
        basculerReglagesDate();                     // ouvre la fenêtre de la date
        document.getElementById('rd-date').click(); // on masque depuis celle-ci
        const masquee = etat();
        document.getElementById('rp-date').click(); // on rétablit depuis l'autre
        const revenue = etat();
        return { masquee, revenue };
    });
    r.verifie('masquer la date depuis sa propre fenêtre marche',
        !deuxFenetres.masquee.visible, JSON.stringify(deuxFenetres.masquee));
    r.verifie('et les deux fenêtres s\'accordent',
        deuxFenetres.masquee.dansLaBarre === deuxFenetres.masquee.dansLaDate
        && deuxFenetres.revenue.dansLaBarre === deuxFenetres.revenue.dansLaDate,
        JSON.stringify(deuxFenetres));
    r.verifie('la date est revenue', deuxFenetres.revenue.visible, JSON.stringify(deuxFenetres.revenue));

    const heureIci = await page.evaluate(() => {
        // On part d'un état connu : la suite a déjà touché à ces réglages, et
        // le titre porte peut-être un nom écrit à la main.
        reglagesDate.heure = false;
        enregistrerReglagesDate();
        poserDateDansTitre(true);
        const sansHeure = document.getElementById('project-name-input').value;
        const b = document.getElementById('rd-heure');
        b.click();
        const avecHeure = document.getElementById('project-name-input').value;
        const allume = b.classList.contains('actif');
        b.click();
        return { sansHeure, avecHeure, allume, apres: document.getElementById('project-name-input').value };
    });
    r.verifie('l\'heure s\'ajoute à la date, dans la même fenêtre',
        heureIci.allume && /\d{1,2}:\d{2}/.test(heureIci.avecHeure)
        && !/\d{1,2}:\d{2}/.test(heureIci.sansHeure), JSON.stringify(heureIci));
    r.egal('et se retire', heureIci.apres, heureIci.sansHeure);

    // --- L'HEURE : EN CHIFFRES OU À AIGUILLES ---
    // La pastille rouge qui occupait ce coin est retirée : allumée au premier
    // geste et éteinte seulement en enregistrant un tableau nommé, elle était
    // allumée en permanence et ne signalait plus rien. Un cadran la remplace.
    r.verifie('la pastille « non enregistré » a disparu',
        await page.evaluate(() => !document.getElementById('unsaved-indicator')));

    // Le choix « chiffres / aiguilles » se voit MÊME quand l'heure est éteinte :
    // caché derrière l'interrupteur, il était introuvable. Et le demander
    // allume l'heure du même geste.
    const trouvable = await page.evaluate(() => {
        reglagesDate.heure = false; reglagesDate.horloge = 'chiffres';
        enregistrerReglagesDate(); poserDateDansTitre(true); majAffichageDate(); majReglagesDate();
        const forme = document.getElementById('rd-forme-heure');
        const visibleEteint = getComputedStyle(forme).display !== 'none';
        document.querySelector('[data-horloge="aiguilles"]').click();
        return { visibleEteint, heure: reglagesDate.heure,
                 cadran: document.getElementById('titre-horloge').classList.contains('visible') };
    });
    r.verifie('le choix du cadran se voit même quand l\'heure est éteinte',
        trouvable.visibleEteint, JSON.stringify(trouvable));
    r.verifie('et le demander allume l\'heure',
        trouvable.heure && trouvable.cadran, JSON.stringify(trouvable));

    // La pastille de la date s'arrête au texte et n'est plus une gélule.
    const cadreDeLaDate = await page.evaluate(() => {
        const champ = document.getElementById('project-name-input');
        reglagesDate.affichee = true; reglagesDate.heure = false; reglagesDate.horloge = 'chiffres';
        enregistrerReglagesDate();
        document.querySelector('#reglages-date [data-format="chiffres"]').click();
        const cs = getComputedStyle(champ);
        return { arrondi: parseFloat(cs.borderRadius), plancher: parseFloat(cs.minWidth) || 0,
                 large: Math.round(champ.getBoundingClientRect().width), texte: champ.value };
    });
    r.verifie('le cadre de la date n\'est plus une gélule',
        cadreDeLaDate.arrondi > 0 && cadreDeLaDate.arrondi <= 12, JSON.stringify(cadreDeLaDate));
    r.verifie('et il s\'arrête au texte, sans largeur plancher',
        cadreDeLaDate.plancher < 10 && cadreDeLaDate.large < 160, JSON.stringify(cadreDeLaDate));

    const cadran = await page.evaluate(() => {
        const champ = document.getElementById('project-name-input');
        const svg = document.getElementById('titre-horloge');
        const cadre = document.getElementById('project-name-wrapper');
        const lire = () => ({
            texte: champ.value,
            champVisible: getComputedStyle(champ).display !== 'none',
            cadran: svg.classList.contains('visible'),
            cadre: getComputedStyle(cadre).display !== 'none',
            heure: document.getElementById('th-heure').style.transform,
            minute: document.getElementById('th-minute').style.transform
        });
        reglagesDate.affichee = true; reglagesDate.heure = true; reglagesDate.horloge = 'chiffres';
        enregistrerReglagesDate(); poserDateDansTitre(true); majAffichageDate();
        const chiffres = lire();
        document.querySelector('[data-horloge="aiguilles"]').click();
        const aiguilles = lire();
        // L'horloge seule : la date éteinte, il ne reste que le cadran.
        document.getElementById('rd-date').click();
        const seul = lire();
        document.getElementById('rd-date').click();
        document.querySelector('[data-horloge="chiffres"]').click();
        const retour = lire();
        const d = new Date();
        return { chiffres, aiguilles, seul, retour,
                 attendu: { h: (d.getHours() % 12) * 30 + d.getMinutes() * 0.5, m: d.getMinutes() * 6 } };
    });
    r.verifie('en chiffres, l\'heure est dans le texte et le cadran absent',
        /\d{1,2}:\d{2}/.test(cadran.chiffres.texte) && !cadran.chiffres.cadran,
        JSON.stringify(cadran.chiffres));
    r.verifie('à aiguilles, elle quitte le texte pour le cadran',
        cadran.aiguilles.cadran && !/\d{1,2}:\d{2}/.test(cadran.aiguilles.texte),
        JSON.stringify(cadran.aiguilles));
    // Les aiguilles disent VRAIMENT l'heure : celle des heures avance avec les
    // minutes, sinon elle sauterait d'un chiffre à l'autre et mentirait
    // cinquante-neuf minutes sur soixante.
    const angle = (t) => parseFloat(String(t).replace(/[^-\d.]/g, ''));
    r.verifie('et elles disent l\'heure qu\'il est',
        Math.abs(angle(cadran.aiguilles.heure) - cadran.attendu.h) < 1
        && Math.abs(angle(cadran.aiguilles.minute) - cadran.attendu.m) < 1,
        JSON.stringify({ lu: cadran.aiguilles, attendu: cadran.attendu }));
    r.verifie('l\'horloge tient seule : le champ vide s\'efface, le cadran reste',
        cadran.seul.cadran && cadran.seul.cadre && !cadran.seul.champVisible && !cadran.seul.texte,
        JSON.stringify(cadran.seul));
    r.verifie('et l\'on revient aux chiffres',
        !cadran.retour.cadran && /\d{1,2}:\d{2}/.test(cadran.retour.texte)
        && cadran.retour.champVisible, JSON.stringify(cadran.retour));

    // --- L'HORLOGE SE VOIT, SE CHOISIT ET S'AGRANDIT ---
    await page.evaluate(() => {
        reglagesDate.affichee = true; reglagesDate.heure = true;
        reglagesDate.horloge = 'aiguilles'; delete reglagesDate.taille;
        enregistrerReglagesDate(); poserDateDansTitre(true); majAffichageDate();
    });
    await page.waitForTimeout(200);

    // LE CADRAN EST VRAIMENT DESSINÉ. Ce n'est pas une évidence : en emballant
    // le <svg> dans une boîte, j'ai perdu le chevron qui fermait sa balise, et
    // tout son contenu est devenu des attributs. L'horloge s'affichait, ronde,
    // à la bonne taille — et parfaitement vide. Compter les éléments ne
    // suffirait pas : on regarde l'encre qu'elle pose.
    const dessin = await page.evaluate(async () => {
        const svg = document.getElementById('titre-horloge');
        const r = svg.getBoundingClientRect();
        const brut = new XMLSerializer().serializeToString(svg);
        // On repeint le cadran seul, sur du blanc, et l'on compte les pixels
        // qui ne le sont pas : un cadran vide n'en pose aucun.
        const style = `<style>
            .th-cadran{fill:none;stroke:#cbd5e1;stroke-width:1.8}
            .th-reperes{stroke:#94a3b8;stroke-width:1}
            .th-reperes .th-quart{stroke:#64748b;stroke-width:1.8}
            .th-heure{stroke:#334155;stroke-width:2.8}
            .th-minute{stroke:#334155;stroke-width:1.9}
            .th-axe{fill:#334155}</style>`;
        const src = brut.replace(/(<svg[^>]*>)/, '$1' + style);
        const img = new Image();
        const pret = new Promise(ok => { img.onload = ok; img.onerror = ok; });
        img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(src)));
        await pret;
        const c = document.createElement('canvas');
        c.width = 80; c.height = 80;
        const g = c.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, 80, 80);
        try { g.drawImage(img, 0, 0, 80, 80); } catch (e) { /* rendu refusé */ }
        const px = g.getImageData(0, 0, 80, 80).data;
        let encre = 0;
        for (let i = 0; i < px.length; i += 4) {
            if (px[i] < 235 || px[i + 1] < 235 || px[i + 2] < 235) encre++;
        }
        return { taille: Math.round(r.width), carre: Math.abs(r.width - r.height) < 2,
                 reperes: svg.querySelectorAll('.th-reperes line').length,
                 aiguilles: svg.querySelectorAll('.th-heure, .th-minute').length,
                 encre };
    });
    // Quarante-six pixels, c'était une vignette : au fond de la classe on n'y
    // lisait rien.
    r.verifie('l\'horloge s\'ouvre assez grande pour se lire de loin',
        dessin.taille >= 64 && dessin.carre, JSON.stringify(dessin));
    r.egal('elle a ses douze repères et ses deux aiguilles',
        { reperes: dessin.reperes, aiguilles: dessin.aiguilles }, { reperes: 12, aiguilles: 2 });
    r.verifie('et le cadran pose vraiment de l\'encre, il n\'est pas vide',
        dessin.encre > 200, `${dessin.encre} pixels dessinés sur 6400`);

    // UN CLIC pose le cadre et sa poignée. Il faut le prendre au relâcher et
    // non sur un « click » : le cadre de la date capture le pointeur dès
    // l'appui, et le navigateur lui porte alors le clic, jamais à l'horloge.
    const boiteH = await page.locator('#titre-horloge').boundingBox();
    await page.mouse.click(boiteH.x + boiteH.width / 2, boiteH.y + boiteH.height / 2);
    await page.waitForTimeout(150);
    const choisie = await page.evaluate(() => ({
        cadre: document.getElementById('titre-horloge-boite').classList.contains('choisie'),
        poignee: getComputedStyle(document.getElementById('th-poignee')).display !== 'none'
    }));
    r.egal('un clic sur l\'horloge pose un cadre et sa poignée', choisie, { cadre: true, poignee: true });
    // Sans le cadre, il n'y a pas de poignée à tirer : on l'ouvre à la main
    // pour que les vérifications suivantes disent quand même ce qu'elles ont à
    // dire, au lieu d'entraîner la suite dans leur chute.
    if (!choisie.poignee) {
        await page.evaluate(() => document.getElementById('titre-horloge-boite').classList.add('choisie'));
        await page.waitForTimeout(120);
    }

    // ON TIRE LA POIGNÉE : l'horloge grandit, et la taille se retient.
    const pg = await page.locator('#th-poignee').boundingBox();
    await page.mouse.move(pg.x + pg.width / 2, pg.y + pg.height / 2);
    await page.mouse.down();
    await page.mouse.move(pg.x + pg.width / 2 + 55, pg.y + pg.height / 2 + 55, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(200);
    const agrandie = await page.evaluate(() => ({
        taille: Math.round(document.getElementById('titre-horloge').getBoundingClientRect().width),
        gardee: JSON.parse(localStorage.getItem('board_reglages_date') || '{}').taille
    }));
    r.verifie('tirer la poignée agrandit l\'horloge',
        agrandie.taille >= dessin.taille + 40, JSON.stringify({ avant: dessin.taille, apres: agrandie.taille }));
    r.verifie('et la taille choisie se retient',
        agrandie.gardee === agrandie.taille, JSON.stringify(agrandie));

    // ON MAINTIENT ET ON BOUGE : c'est le bloc entier qui se déplace, comme
    // avant — le clic qui choisit ne doit pas avoir mangé ce geste-là.
    const avantPose = await page.evaluate(() =>
        Math.round(document.getElementById('project-name-wrapper').getBoundingClientRect().left));
    const h3 = await page.locator('#titre-horloge').boundingBox();
    await page.mouse.move(h3.x + h3.width / 2, h3.y + h3.height / 2);
    await page.mouse.down();
    // ON TIRE VERS LA GAUCHE : la place par défaut est contre le bord droit,
    // et un geste vers la droite serait borné par ce bord au lieu de mesurer
    // le déplacement.
    await page.mouse.move(h3.x + h3.width / 2 - 130, h3.y + h3.height / 2 + 30, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(200);
    const apresPose = await page.evaluate(() =>
        Math.round(document.getElementById('project-name-wrapper').getBoundingClientRect().left));
    r.verifie('maintenir et bouger déplace toujours le bloc de la date',
        avantPose - apresPose > 90, `${avantPose} -> ${apresPose}`);

    // On la déplace encore quand il ne reste que le cadran : la prise est sur
    // le cadre entier, pas sur le champ — qui est alors masqué.
    const priseAuCadran = await page.evaluate(() => {
        localStorage.removeItem('auTableau_titre_pose'); titrePose = null;
        reglagesDate.affichee = false; reglagesDate.heure = true; reglagesDate.horloge = 'aiguilles';
        enregistrerReglagesDate(); poserDateDansTitre(true); majAffichageDate();
        const cadre = document.getElementById('project-name-wrapper');
        const c = cadre.getBoundingClientRect();
        const x = c.left + c.width / 2, y = c.top + c.height / 2;
        cadre.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true,
            pointerId: 9, button: 0, clientX: x, clientY: y }));
        cadre.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, cancelable: true,
            pointerId: 9, clientX: x - 200, clientY: y + 150 }));
        cadre.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerId: 9 }));
        const apres = cadre.getBoundingClientRect();
        const bouge = Math.round(apres.left - c.left);
        // On remet tout en ordre pour la suite
        titrePose = null; retenirLaPoseDuTitre(); majPoseDuTitre();
        reglagesDate.affichee = true; reglagesDate.horloge = 'chiffres'; reglagesDate.heure = false;
        enregistrerReglagesDate(); poserDateDansTitre(true); majAffichageDate();
        return { bouge, pose: titrePose };
    });
    r.verifie('on la déplace encore quand il ne reste que le cadran',
        Math.abs(priseAuCadran.bouge + 200) <= 14, JSON.stringify(priseAuCadran));
    // Le cadre revient à sa place par une transition de 300 ms : sans cette
    // attente, la mesure suivante le saisirait en plein vol.
    await page.waitForTimeout(400);

    // La pastille EST la poignée : plus de petit ⠿ à viser. On la prend
    // n'importe où et on la pose ailleurs. La position est bornée
    // À L'ENREGISTREMENT : gardée hors de l'écran, elle reviendrait telle
    // quelle à la séance suivante.
    const barreDuHaut = await page.evaluate(() => {
        const cadre = document.getElementById('project-name-wrapper');
        const tiroir = document.querySelector('.drawer') || document.getElementById('bar-plugins');
        return { date: parseInt(getComputedStyle(cadre).zIndex, 10),
                 tiroir: tiroir ? parseInt(getComputedStyle(tiroir).zIndex, 10) : null };
    });
    r.verifie('le tiroir du haut passe devant la date',
        barreDuHaut.tiroir !== null && barreDuHaut.date < barreDuHaut.tiroir,
        JSON.stringify(barreDuHaut));

    const depart = await page.evaluate(() => {
        localStorage.removeItem('auTableau_titre_pose');
        titrePose = null; majPoseDuTitre();
        const cadre = document.getElementById('project-name-wrapper');
        const champ = document.getElementById('project-name-input');
        champ.blur();
        const p = champ.getBoundingClientRect();
        if (!p.width) return { rate: 'pastille sans taille' };
        const c = cadre.getBoundingClientRect();
        return { x: Math.round(p.left + p.width / 2), y: Math.round(p.top + p.height / 2),
                 gauche: Math.round(c.left), haut: Math.round(c.top) };
    });
    await page.mouse.move(depart.x, depart.y);
    await page.mouse.down();
    await page.mouse.move(depart.x - 120, depart.y + 220, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(200);
    const deplacee = await page.evaluate(() => {
        const c = document.getElementById('project-name-wrapper').getBoundingClientRect();
        return {
            gauche: Math.round(c.left), haut: Math.round(c.top),
            pose: titrePose && { x: Math.round(titrePose.x), y: Math.round(titrePose.y) },
            memoire: JSON.parse(localStorage.getItem('auTableau_titre_pose') || 'null'),
            dansEcran: c.left >= 0 && c.top >= 0 && c.right <= window.innerWidth + 1
                && c.bottom <= window.innerHeight + 1
        };
    });
    r.verifie('on déplace la date en la tirant, d\'autant qu\'on a tiré',
        !!deplacee.pose && Math.abs(deplacee.gauche - (depart.gauche - 120)) <= 14
        && Math.abs(deplacee.haut - (depart.haut + 220)) <= 14,
        JSON.stringify({ depart, deplacee }));
    r.verifie('sans la laisser sortir de l\'écran', deplacee.dansEcran, JSON.stringify(deplacee));
    r.verifie('et la place choisie est retenue',
        !!deplacee.memoire && isFinite(deplacee.memoire.x), JSON.stringify(deplacee.memoire));

    // Un geste vif ne doit pas la mémoriser dehors
    const horsEcran = await page.evaluate(() => {
        const cadre = document.getElementById('project-name-wrapper');
        const champ = document.getElementById('project-name-input');
        champ.blur();
        const p = champ.getBoundingClientRect();
        champ.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true,
            pointerId: 7, button: 0, clientX: p.left + 5, clientY: p.top + 5 }));
        champ.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, cancelable: true,
            pointerId: 7, clientX: -4000, clientY: -4000 }));
        champ.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerId: 7 }));
        const c = cadre.getBoundingClientRect();
        return { pose: titrePose, dansEcran: c.left >= 0 && c.top >= 0,
                 memoire: JSON.parse(localStorage.getItem('auTableau_titre_pose') || 'null') };
    });
    r.verifie('un geste vif ne la mémorise pas hors de l\'écran',
        horsEcran.dansEcran && horsEcran.memoire && horsEcran.memoire.x >= 0 && horsEcran.memoire.y >= 0,
        JSON.stringify(horsEcran));

    // « Remettre en haut à droite », dans les réglages : c'est ce qui remplace
    // le double-clic sur la poignée disparue.
    await page.evaluate(() => {
        basculerReglagesDate();
        document.getElementById('rd-replacer').click();
    });
    await page.waitForTimeout(250);
    const remise = await page.evaluate(() => {
        const cadre = document.getElementById('project-name-wrapper');
        const c = cadre.getBoundingClientRect();
        // La bande d'onglets des plugins tient le haut au CENTRE. La date y
        // était dessus : cinq onglets devenaient inatteignables. Sa place par
        // défaut doit donc être ailleurs — en haut à DROITE, et sans mordre
        // sur la bande, même quand le tiroir est fermé (les onglets gardent
        // leur place, ils ne font que se replier).
        const onglets = document.getElementById('plugin-tabs');
        const t = onglets ? onglets.getBoundingClientRect() : null;
        const chevauche = !!(t && t.width && c.right > t.left && c.left < t.right
            && c.bottom > t.top && c.top < t.bottom);
        cadre.classList.remove('editing');
        return { pose: titrePose, haut: Math.round(c.top),
                 marge: Math.round(window.innerWidth - c.right),
                 chevauche, onglets: t && { g: Math.round(t.left), d: Math.round(t.right) },
                 memoire: localStorage.getItem('auTableau_titre_pose') };
    });
    r.egal('« remettre en haut à droite » défait le déplacement', remise.pose, null);
    // Le bord GAUCHE appartient à la pastille de classe et à la barre d'outils ;
    // le coin droit est libre, et c'est là qu'une horloge de classe se trouve.
    r.verifie('elle retrouve le haut du tableau, à droite',
        remise.haut < 70 && remise.marge < 40, JSON.stringify(remise));
    r.verifie('sans recouvrir les onglets des plugins',
        !remise.chevauche, JSON.stringify(remise));
    r.egal('et l\'oubli est retenu', remise.memoire, null);

    // Le menu des réglages pend sous le titre, hors de la boîte qui reçoit le
    // survol : en descendant vers lui, on quittait le titre et il disparaissait
    // avant qu'on l'atteigne. On refait le trajet à la souris.
    const roueCachee = await page.evaluate(() =>
        getComputedStyle(document.getElementById('btn-reglages-date')).display);
    r.egal('à la souris, la roue ne s\'affiche pas', roueCachee, 'none');

    const pastille = await page.evaluate(() => {
        const b = document.getElementById('project-name-input').getBoundingClientRect();
        return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) };
    });
    await page.mouse.move(pastille.x, pastille.y);
    await page.mouse.dblclick(pastille.x, pastille.y);
    await page.waitForTimeout(150);
    const ouvertAuDouble = await page.evaluate(() => ({
        visible: document.getElementById('reglages-date').classList.contains('visible'),
        actif: document.activeElement.id
    }));
    r.verifie('le double-clic sur la date ouvre ses réglages',
        ouvertAuDouble.visible, JSON.stringify(ouvertAuDouble));
    r.verifie('et ne laisse pas le curseur dans le titre',
        ouvertAuDouble.actif !== 'project-name-input', JSON.stringify(ouvertAuDouble));
    const cible = await page.evaluate(() => {
        const b = document.getElementById('rd-heure').getBoundingClientRect();
        return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) };
    });
    // Le trajet passe par le vide entre la roue et le menu : c'est là que tout
    // s'effaçait.
    await page.mouse.move(cible.x, cible.y, { steps: 12 });
    await page.waitForTimeout(150);
    const survol = await page.evaluate(() => {
        const p = document.getElementById('reglages-date');
        const b = p.getBoundingClientRect();
        const st = getComputedStyle(p.parentElement);
        const dessus = document.elementFromPoint(Math.round(b.left + b.width / 2),
                                                 Math.round(b.top + b.height / 2));
        return { visible: p.classList.contains('visible'), opacite: st.opacity,
                 clics: st.pointerEvents, atteint: !!(dessus && p.contains(dessus)) };
    });
    r.verifie('le menu des réglages reste là quand on va vers lui',
        survol.visible && survol.opacite === '1' && survol.clics !== 'none' && survol.atteint,
        JSON.stringify(survol));
    // Et il se referme d'un clic à côté.
    await page.mouse.click(640, 500);
    await page.waitForTimeout(150);
    const referme = await page.evaluate(() => ({
        visible: document.getElementById('reglages-date').classList.contains('visible'),
        classe: document.getElementById('project-name-wrapper').classList.contains('reglages-ouverts')
    }));
    r.verifie('et se referme d\'un clic à côté',
        !referme.visible && !referme.classe, JSON.stringify(referme));

    // --- RÉPARTITION DES ICÔNES ---
    await page.evaluate(() => choisirFormatIcones('couleur'));
    await page.evaluate(() => {
        const d = document.getElementById('bar-plugins');
        if (d) d.classList.add('open');
        const o = Array.from(document.querySelectorAll('.btn')).find(x => (x.getAttribute('data-tooltip') || '') === 'Maths - Numérique');
        if (o) o.click();
    });
    await page.waitForTimeout(800);
    const rangees = await page.evaluate(() => {
        const g = document.getElementById('plugins-grid');
        const btns = Array.from(g.querySelectorAll('.btn')).filter(x => x.offsetParent);
        const parLigne = {};
        btns.forEach(x => {
            const t = Math.round(x.getBoundingClientRect().top);
            parLigne[t] = (parLigne[t] || 0) + 1;
        });
        // La place offerte est celle du tiroir MOINS la colonne du bord, que la
        // grille n'a pas le droit de recouvrir — des deux côtés, puisqu'elle
        // est centrée.
        const st = getComputedStyle(g);
        const jeu = parseFloat(st.columnGap || st.gap || '0') || 0;
        const large = btns[0] ? btns[0].getBoundingClientRect().width : 0;
        const colonne = document.getElementById('tiroir-commandes');
        const reserve = colonne ? (colonne.getBoundingClientRect().width + 12) * 2 : 0;
        const dispo = g.parentElement.getBoundingClientRect().width - reserve;
        return { total: btns.length, repartition: Object.values(parLigne),
                 maxParRangee: Math.max(1, Math.floor((dispo + jeu) / (large + jeu))) };
    });
    // AUSSI ÉGALES QUE LA LARGEUR LE PERMET, et pas « à un près ». Une grille
    // remplit ses rangées l'une après l'autre : vingt-cinq outils à huit par
    // rangée au plus donnent 7+7+7+4, et aucune largeur de colonne ne fait
    // mieux en quatre rangées. Exiger un écart de un, c'était exiger une
    // cinquième rangée — un vide de plus pour une égalité de façade. On
    // cherche donc le meilleur découpage au lieu de le réciter.
    const meilleure = (n, max) => {
        let mieux = null;
        for (let c = 1; c <= max; c++) {
            const r = Math.ceil(n / c), vide = r * c - n;
            if (!mieux || r < mieux.r || (r === mieux.r && vide < mieux.vide)) mieux = { c, r, vide };
        }
        const l = [];
        for (let k = 0; k < mieux.r; k++) l.push(Math.min(mieux.c, n - k * mieux.c));
        return l;
    };
    r.egal('les rangées d\'icônes sont aussi pleines que la largeur le permet',
        rangees.repartition, meilleure(rangees.total, rangees.maxParRangee),
        `${rangees.total} outils, ${rangees.maxParRangee} au plus par rangée`);

    // --- PANNEAU D'UNE BARRE FLOTTANTE ---
    const dessus = await page.evaluate(() => {
        createFloatingToolbar(500, 400, ['Fraction Visuelle', 'Horloge Pédagogique']);
        createFloatingToolbar(560, 400, ['Dés à jouer']);
        const barres = Array.from(document.querySelectorAll('#custom-bars-container .custom-toolbar'));
        const cible = barres[barres.length - 2] || barres[0];
        cible.querySelector('.c-action.settings').click();
        const menu = cible.querySelector('.toolbar-menu');
        const b = menu.getBoundingClientRect();
        const dessous = document.elementFromPoint(b.left + b.width / 2, b.top + 30);
        return {
            marquee: cible.classList.contains('reglages-ouverts'),
            auDessus: !!(dessous && dessous.closest('.toolbar-menu'))
        };
    });
    r.verifie('le panneau d\'une barre passe devant les barres voisines',
        dessus.marquee && dessus.auDessus, JSON.stringify(dessus));

    // ==================================================================
    // LE MENU NE DÉBORDE PLUS DE L'ÉCRAN
    //
    // « Un peu grand, les paramètres. » Il fait cinq cent trente-huit pixels,
    // quoi qu'il arrive, et il n'avait ni plafond ni défilement : sur un écran
    // de six cents pixels de haut — un petit portable, une tablette en
    // paysage — les dernières entrées ne débordaient pas seulement, elles
    // devenaient INATTEIGNABLES. On ne les voyait pas, et rien ne permettait
    // d'y aller.
    //
    // ON ÉPROUVE LES DEUX CÔTÉS. Sur un grand écran, le menu ne doit RIEN
    // gagner : faire défiler ce qui tient déjà le ferait grandir de trente
    // pixels — « overflow » ouvre un contexte de formatage et les marges des
    // enfants cessent de s'échapper —, c'est-à-dire l'inverse de ce qui est
    // demandé.
    // ==================================================================
    const mesurerLeMenu = async (largeur, hauteur) => {
        const { context: ctx, page: pg } = await ouvrirApp(browser, { viewport: { width: largeur, height: hauteur } });
        const m = await pg.evaluate(async () => {
            document.getElementById('btn-reglages-barre').click();
            await new Promise(ok => setTimeout(ok, 250));
            const p = document.getElementById('reglages-barre');
            const r = p.getBoundingClientRect();
            const choix = [...p.querySelectorAll('.rp-choix')];
            const dernier = choix[choix.length - 1];
            // ATTEIGNABLE, et non « visible d'emblée » : dans une liste qui
            // défile, la dernière entrée est en bas du CONTENU, pas de l'écran.
            dernier.scrollIntoView({ block: 'nearest' });
            const d = dernier.getBoundingClientRect();
            return {
                hauteur: Math.round(r.height),
                deborde: Math.round(r.bottom - window.innerHeight),
                defile: p.classList.contains('defile'),
                derniereAtteignable: d.bottom <= window.innerHeight + 1 && d.top >= -1,
                nChoix: choix.length
            };
        });
        await ctx.close();
        return m;
    };

    const grand = await mesurerLeMenu(1280, 800);
    const moyen = await mesurerLeMenu(900, 600);
    const petit = await mesurerLeMenu(800, 500);
    // ET UN ÉCRAN OÙ IL NE TIENT VRAIMENT PLUS. Le menu a fondu en perdant
    // trois entrées : à cinq cents pixels de haut il tient désormais, et
    // l'éprouver là ne prouverait plus rien du défilement. On descend donc
    // jusqu'à ce qu'il déborde pour de bon — le mécanisme reste, et servira au
    // prochain réglage qu'on ajoutera.
    const minuscule = await mesurerLeMenu(800, 380);

    r.verifie('sur un grand écran, le menu tient et ne défile pas',
        grand.deborde < 0 && !grand.defile && grand.derniereAtteignable, JSON.stringify(grand));
    // TROIS CENT SOIXANTE-DIX-SEPT, ET NON CINQ CENT TRENTE-HUIT. Le chiffre
    // est écrit ici pour qu'on s'aperçoive du jour où le menu se remet à
    // grandir. Il avait perdu cent trente-huit pixels d'un coup : les trois
    // formats d'icônes sont devenus un interrupteur, la couleur du contour a
    // rejoint la ligne du trait qu'elle colore, et « Repérer les zones à
    // remplir » est parti là où il sert — sur la barre du document.
    // IL EN REPREND VINGT-NEUF, ET C'EST VOULU : « Tableau sombre » arrive du
    // tiroir du bas, où il était une pastille écrite en toutes lettres au
    // milieu de gestes qu'on refait vingt fois par heure. Une ligne ici contre
    // une ligne entière là-bas — le compte est bon.
    // CE QU'IL FAUT SURVEILLER, C'EST LE NOMBRE D'ENTRÉES, PAS LE PIXEL.
    //
    // Le chiffre exact — trois cent soixante-dix-sept — était une sentinelle :
    // « qu'on s'aperçoive du jour où le menu se remet à grandir ». Elle a sonné
    // pour trois cent quatre-vingt-quatre, et le menu n'avait pas grandi d'une
    // ligne : dix entrées hier, dix aujourd'hui. Ce sont les hauteurs de ligne
    // qui ont bougé, vingt-neuf ou trente pixels selon la ligne, parce que la
    // police disponible n'est pas la même d'une machine à l'autre — la pile
    // commence par Roboto, et tout le reste est une solution de repli.
    // Vérifié : le même contrôle tombe sur l'arbre d'hier, qui passait.
    //
    // Une sentinelle qui sonne quand la police change ne surveille plus le
    // menu, elle surveille la machine. On garde donc les DEUX moitiés de son
    // intention : le nombre d'entrées, qui augmente d'un quand on ajoute un
    // réglage, et la hauteur à quelques pixels de métrique près.
    //
    // ET IL A GAGNÉ UNE LIGNE, EN CONNAISSANCE DE CAUSE : « mets dans les
    // réglages, d'un mode comme dans l'autre, la possibilité de switcher entre
    // l'ancienne et la nouvelle interface » (chapitre 177). Onze entrées, et
    // une trentaine de pixels de plus.
    r.egal('LE MENU N\'A PAS GAGNÉ D\'AUTRE ENTRÉE : c\'est par là qu\'il grandit, une ligne à la fois',
        grand.nChoix, 11, JSON.stringify(grand));
    r.verifie('et il fait la hauteur qu\'on lui connaît, aux métriques de police près',
        grand.hauteur >= 390 && grand.hauteur <= 440,
        grand.hauteur + ' px, attendu entre 390 et 440 — 406 sur la machine d\'origine, plus la ligne de l\'interface');
    r.verifie('sur un écran de six cents, il tient désormais sans défiler',
        moyen.deborde < 0 && !moyen.defile, JSON.stringify(moyen));
    r.verifie('sur un écran court, il ne dépasse plus le bord bas',
        petit.deborde < 0, JSON.stringify(petit));
    // Sur cinq cents pixels, la ligne de l'interface le fait de nouveau
    // défiler — c'est le mécanisme d'en dessous, et la dernière entrée
    // s'atteint toujours.
    r.verifie('sur un écran court, sa dernière entrée s\'atteint, au besoin en défilant',
        petit.derniereAtteignable, JSON.stringify(petit));
    r.verifie('et là où il déborde pour de bon, il se fait défiler et la dernière entrée s\'atteint',
        minuscule.deborde < 0 && minuscule.defile && minuscule.derniereAtteignable,
        JSON.stringify(minuscule));
    r.egal('et le menu offre partout les mêmes choix',
        [grand.nChoix, moyen.nChoix, petit.nChoix, minuscule.nChoix], [11, 11, 11, 11]);

    // ON N'A RIEN PERDU : les deux entrées retirées du menu vivaient DÉJÀ dans
    // l'Aide. C'est ce qui autorisait à les retirer — et c'est donc cela qu'il
    // faut tenir. Les effacer de l'Aide aussi ferait disparaître pour de bon
    // la démonstration et les astuces, sans que personne s'en aperçoive.
    const dansLAide = await page.evaluate(async () => {
        const m = document.getElementById('help-modal');
        m.style.display = 'flex';
        await new Promise(ok => setTimeout(ok, 150));
        const vu = (e) => !!e && e.getClientRects().length > 0;
        const demo = document.getElementById('btn-start-tour');
        const astuces = [...m.querySelectorAll('button')]
            .find(b => /astuce/i.test(b.textContent) || /montrerAstuce/.test(b.getAttribute('onclick') || ''));
        const etat = { demo: vu(demo), demoDit: demo ? demo.textContent.trim() : null,
                       astuces: vu(astuces), astucesDit: astuces ? astuces.textContent.trim() : null };
        m.style.display = 'none';
        return etat;
    });
    // =====================================================================
    // QUELLE VERSION AI-JE SOUS LES YEUX ?
    //
    // « Il me faudrait vraiment un endroit pour connaître la dernière
    // version. » Un navigateur garde le fichier qu'il a déjà : on ouvre le
    // tableau en croyant avoir la correction du jour, on regarde celle
    // d'avant-hier, et rien ne le dit.
    //
    // LE NUMÉRO LU EST CELUI QUI SERT. Il est pris sur la balise du script,
    // celle-là même que le navigateur est allé chercher — une constante écrite
    // à côté annoncerait un jour une version qu'on n'a pas. Le contrôle compare
    // donc les deux : ce que l'Aide affiche, et ce que la page a chargé.
    // =====================================================================
    const laVersion = await page.evaluate(async () => {
        const m = document.getElementById('help-modal');
        m.style.display = 'flex';
        await new Promise(ok => setTimeout(ok, 120));
        const b = document.getElementById('aide-version');
        const r = b ? b.getBoundingClientRect() : null;
        // Ce que la page a VRAIMENT chargé, relu à la source.
        let surLaBalise = null;
        document.querySelectorAll('script[src]').forEach(sc => {
            const src = sc.getAttribute('src') || '';
            if (!/(^|\/)script\.js(\?|$)/.test(src)) return;
            const mm = /[?&]v=([^&]+)/.exec(src);
            if (mm) surLaBalise = mm[1];
        });
        const etat = {
            present: !!b,
            vu: !!b && getComputedStyle(b).display !== 'none' && !!r && r.width > 10,
            texte: b ? b.textContent.trim() : null,
            bulle: b ? (b.getAttribute('data-tooltip') || '') : '',
            surLaBalise
        };
        m.style.display = 'none';
        return etat;
    });
    r.verifie('l\'Aide dit quelle version on a sous les yeux',
        laVersion.vu && /^Version .+/.test(laVersion.texte || ''), JSON.stringify(laVersion));
    r.verifie('et c\'est le numéro que la page a VRAIMENT chargé, lu sur la balise',
        !!laVersion.surLaBalise && laVersion.texte === 'Version ' + laVersion.surLaBalise,
        JSON.stringify(laVersion));
    r.verifie('son infobulle dit ce qu\'il est et ce qu\'un clic en fait',
        /version/i.test(laVersion.bulle) && /copie/i.test(laVersion.bulle), laVersion.bulle);

    r.verifie('la démonstration reste offerte dans l\'Aide',
        dansLAide.demo && /démonstration/i.test(dansLAide.demoDit || ''), JSON.stringify(dansLAide));
    r.verifie('et les astuces aussi',
        dansLAide.astuces && /astuce/i.test(dansLAide.astucesDit || ''), JSON.stringify(dansLAide));
    // ET LE RÉGLAGE, LUI, EST RESTÉ : des trois entrées, c'était le seul vrai.
    r.verifie('« Astuce au démarrage » est toujours réglable, sous « Encombrement »',
        await page.evaluate(() => {
            const b = document.getElementById('rp-astuces');
            if (!b) return false;
            const titres = [...document.querySelectorAll('#reglages-barre .rp-titre')];
            const sien = titres.filter(t => t.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING).pop();
            return !!sien && sien.textContent.trim() === 'Encombrement';
        }), '');

    // =========================================================================
    // L'HEURE SUR TOUT L'ÉCRAN
    // =========================================================================
    //
    //   « Le plein écran n'est jamais le plein écran, je pense à l'horloge. »
    //   « Pour l'horloge, pourrait même être écrite plus grande. »
    //
    // Le cadran du coin fait soixante-douze points de côté. Il se tire déjà
    // jusqu'à trois cent vingt, ce qui suffit pour travailler à côté ; cela ne
    // suffit pas pour le moment où TOUTE la classe doit voir l'heure — un
    // contrôle qui se termine, un rangement, une sortie.
    const enGrand = await page.evaluate(async () => {
        // Un essai plus haut a mis l'heure en chiffres : on remet le cadran,
        // puisque c'est lui qu'on mesure ici.
        reglagesDate.horloge = 'aiguilles';
        reglagesDate.heure = true;
        reglagesDate.affichee = true;
        // Et on lui rend sa taille de départ : un essai plus haut a tiré sa
        // poignée, et l'on compare ici au cadran ORDINAIRE du coin.
        poserLaTailleDeLHorloge(72);
        majAffichageDate();
        await new Promise(k => setTimeout(k, 200));
        const petit = document.getElementById('titre-horloge')
            .getBoundingClientRect().width;
        const boite = ouvrirLHorlogeEnGrand();
        await new Promise(k => setTimeout(k, 400));
        const r = boite.getBoundingClientRect();
        const cadran = boite.querySelector('.hg-cadran');
        const rc = cadran ? cadran.getBoundingClientRect() : null;
        const ch = boite.querySelector('.hg-chiffres');
        const d = new Date();
        const attendue = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
        // Les repères des heures : une horloge sans eux n'apprend plus à lire
        // l'heure à personne, et c'est à cela qu'elle sert en sixième.
        const reperes = boite.querySelectorAll('.th-reperes line');
        const dansLeCadran = [...reperes].every(l => {
            const dist = (x, y) => Math.hypot(Number(x) - 20, Number(y) - 20);
            return dist(l.getAttribute('x1'), l.getAttribute('y1')) < 18
                && dist(l.getAttribute('x2'), l.getAttribute('y2')) < 18;
        });
        return {
            petit: Math.round(petit),
            boite: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)],
            ecran: [window.innerWidth, window.innerHeight],
            pleine: boite.classList.contains('fen-pleine'),
            etage: Number(getComputedStyle(boite).zIndex) || 0,
            cadran: rc ? Math.round(rc.width) : 0,
            police: Math.round(parseFloat(getComputedStyle(ch).fontSize)),
            heure: ch.textContent, attendue,
            reperes: reperes.length, dansLeCadran,
            aiguilles: boite.querySelectorAll('.th-heure, .th-minute').length,
            date: !!boite.querySelector('.hg-date'),
            // ELLE N'EST PAS PRISE POUR UN VOILE. En couvrant l'écran
            // exactement, une fenêtre cochait toutes les cases de la
            // reconnaissance du voile : le système la dissolvait, lui retirait
            // son fond, centrait ses enfants, et équipait son CONTENU d'une
            // seconde barre de titre. C'est la seule fenêtre du dépôt qui
            // s'ouvre d'emblée à la taille exacte de l'écran : c'est donc ici
            // qu'il faut le mesurer.
            dissoute: boite.classList.contains('voile-dissous'),
            fond: getComputedStyle(boite).backgroundColor,
            secondesBarres: boite.querySelectorAll('.fen-tete').length,
            fenetresDedans: boite.querySelectorAll('.fen-titree').length,
            bat: !!window.majLHorlogeEnGrand
        };
    });
    r.egal('le petit cadran du coin fait soixante-douze points', enGrand.petit, 72);
    r.egal('en grand, elle occupe l\'écran entier',
        [enGrand.boite[2], enGrand.boite[3]], enGrand.ecran);
    r.egal('et part du coin', [enGrand.boite[0], enGrand.boite[1]], [0, 0]);
    r.verifie('elle s\'ouvre en pleine vue, sans qu\'on ait à l\'agrandir',
        enGrand.pleine, JSON.stringify(enGrand));
    r.verifie('et par-dessus les tiroirs', enGrand.etage >= 100045,
        String(enGrand.etage));
    // La vraie mesure de la demande : combien de fois plus grand.
    r.verifie('le cadran y est au moins six fois plus large que dans le coin',
        enGrand.cadran >= enGrand.petit * 6,
        enGrand.petit + ' → ' + enGrand.cadran);
    r.egal('il porte ses douze repères', enGrand.reperes, 12);
    r.verifie('et ils sont DANS le cadran, pas autour', enGrand.dansLeCadran);
    r.egal('il porte ses deux aiguilles', enGrand.aiguilles, 2);
    r.verifie('les chiffres sont lisibles du fond de la classe',
        enGrand.police >= 100, String(enGrand.police));
    r.egal('et ils disent l\'heure qu\'il est', enGrand.heure, enGrand.attendue);
    r.verifie('la date l\'accompagne', enGrand.date);
    r.verifie('elle n\'est pas prise pour un voile', !enGrand.dissoute);
    r.verifie('son fond reste opaque', /^rgb\(/.test(enGrand.fond), enGrand.fond);
    r.egal('elle n\'a qu\'une barre de titre', enGrand.secondesBarres, 1);
    r.egal('et son contenu n\'est pas équipé en fenêtre',
        enGrand.fenetresDedans, 0);

    // QUI A CHOISI L'HEURE EN CHIFFRES N'A PAS DE CADRAN, et les chiffres
    // prennent toute la place qu'il laisse. Le réglage du coin vaut aussi en
    // grand : ce serait étrange d'avoir refusé le cadran et de le retrouver
    // sur tout l'écran.
    const enChiffres = await page.evaluate(async () => {
        const boite = document.getElementById('horloge-en-grand');
        const avant = Math.round(parseFloat(
            getComputedStyle(boite.querySelector('.hg-chiffres')).fontSize));
        reglagesDate.horloge = 'chiffres';
        ouvrirLHorlogeEnGrand();
        await new Promise(k => setTimeout(k, 300));
        const apres = Math.round(parseFloat(
            getComputedStyle(boite.querySelector('.hg-chiffres')).fontSize));
        const out = {
            avant, apres,
            cadran: boite.querySelectorAll('.hg-cadran').length,
            marquee: boite.classList.contains('hg-sans-cadran'),
            // Et la barre de titre a survécu au changement de contenu.
            garde: !!boite.querySelector('.fen-tete')
        };
        reglagesDate.horloge = 'aiguilles';
        ouvrirLHorlogeEnGrand();
        await new Promise(k => setTimeout(k, 300));
        out.cadranRevenu = boite.querySelectorAll('.hg-cadran').length;
        return out;
    });
    r.egal('en chiffres, il n\'y a pas de cadran', enChiffres.cadran, 0);
    r.verifie('la fenêtre le sait', enChiffres.marquee);
    r.verifie('et les chiffres prennent la place du cadran',
        enChiffres.apres > enChiffres.avant * 1.5,
        enChiffres.avant + ' → ' + enChiffres.apres);
    r.verifie('la barre de titre survit au changement de contenu',
        enChiffres.garde);
    r.egal('et le cadran revient si on le redemande', enChiffres.cadranRevenu, 1);

    // ET ELLE SE REFERME COMME TOUTE FENÊTRE : Échap, et la croix. On ne reste
    // pas prisonnier d'une horloge.
    const refermee = await page.evaluate(async () => {
        const boite = document.getElementById('horloge-en-grand');
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await new Promise(k => setTimeout(k, 300));
        const r = boite.getBoundingClientRect();
        const rendue = Math.round(r.width) < window.innerWidth;
        const croix = boite.querySelector('.fen-fermer');
        if (croix) croix.click();
        await new Promise(k => setTimeout(k, 300));
        return { rendue, fermee: !boite.isConnected || !boite.getClientRects().length,
                 avaitUneCroix: !!croix };
    });
    r.verifie('Échap rend l\'écran', refermee.rendue);
    r.verifie('elle a une croix', refermee.avaitUneCroix);
    r.verifie('et la croix la referme', refermee.fermee);

    // ET LA ROUVRIR LA REND EN PLEINE VUE. Échap l'avait rendue à la taille
    // d'une fenêtre ; la rouvrir donnait alors une petite horloge au milieu de
    // l'écran, et l'on cherchait le bouton d'agrandissement devant la classe.
    const rouverte = await page.evaluate(async () => {
        ouvrirLHorlogeEnGrand();
        await new Promise(k => setTimeout(k, 400));
        const b = document.getElementById('horloge-en-grand');
        const r = b.getBoundingClientRect();
        return { pleine: b.classList.contains('fen-pleine'),
                 largeur: Math.round(r.width), ecran: window.innerWidth };
    });
    r.verifie('la rouvrir la rend en pleine vue', rouverte.pleine,
        JSON.stringify(rouverte));
    r.egal('sur tout l\'écran', rouverte.largeur, rouverte.ecran);

    // LE BATTEMENT S'ARRÊTE AVEC ELLE. Un battement qui survit à ce qu'il
    // anime est une fuite : il tourne pour rien jusqu'à la fin de la séance.
    const battement = await page.evaluate(async () => {
        const b = document.getElementById('horloge-en-grand');
        if (b) b.remove();
        await new Promise(k => setTimeout(k, 1600));
        return { arrete: window.battementDeLHorlogeEnGrand === undefined
                       || window.battementDeLHorlogeEnGrand === null };
    });
    r.verifie('et son battement s\'arrête avec elle', battement.arrete);

    // ON L'OUVRE DEPUIS LES RÉGLAGES DE LA DATE : c'est là qu'on règle déjà
    // tout ce qui touche à l'heure, et le double-clic sur le cadran est pris —
    // c'est lui qui ouvre ces réglages-là.
    const parLesReglages = await page.evaluate(async () => {
        const bouton = document.getElementById('rd-plein-ecran');
        if (!bouton) return { absent: true };
        // On OUVRE le menu avant, sinon « il s'est refermé » ne dit rien.
        basculerReglagesDate();
        await new Promise(k => setTimeout(k, 200));
        const popup = document.getElementById('reglages-date');
        const popupOuverteAvant = popup.getClientRects().length > 0
            && getComputedStyle(popup).visibility !== 'hidden';
        bouton.click();
        await new Promise(k => setTimeout(k, 500));
        const boite = document.getElementById('horloge-en-grand');
        const ouverte = !!boite && boite.classList.contains('fen-pleine');
        // ET L'ON MESURE CE QU'ON VOIT, pas une classe devinée : le menu
        // s'appelle « visible », et chercher « ouvert » passait toujours.
        const popupFermee = popup.getClientRects().length === 0
            || getComputedStyle(popup).visibility === 'hidden'
            || !popup.classList.contains('visible');
        if (boite) boite.remove();
        return { libelle: bouton.textContent.trim(), ouverte,
                 popupOuverteAvant, popupFermee };
    });
    r.verifie('les réglages de la date proposent l\'heure sur tout l\'écran',
        !parLesReglages.absent, JSON.stringify(parLesReglages));
    r.verifie('et le disent en clair',
        /écran/i.test(parLesReglages.libelle || ''), String(parLesReglages.libelle));
    r.verifie('le bouton l\'ouvre bien en pleine vue', parLesReglages.ouverte);
    r.verifie('le menu était bien ouvert avant', parLesReglages.popupOuverteAvant);
    r.verifie('et il se referme derrière le bouton', parLesReglages.popupFermee,
        JSON.stringify(parLesReglages));

    // =========================================================================
    // ET RÉDUITE, ELLE RESTE UNE FENÊTRE
    // =========================================================================
    //
    //   « Quand l'horloge est réduite, les boutons se mettent n'importe
    //     comment, on ne peut plus la déplacer, il y a un ascenseur vertical. »
    //
    // Trois symptômes, UNE SEULE CAUSE : le contenu se taillait sur l'ÉCRAN et
    // non sur sa propre fenêtre. En pleine vue cela tombait juste, puisque la
    // fenêtre EST l'écran ; réduite, elle ne l'est plus, et les chiffres
    // gardaient la taille qu'ils auraient eue sur tout l'écran. Mesuré en
    // 1400 × 880, horloge réduite puis rapetissée à 436 × 446 : des chiffres de
    // 405 points de haut, larges de 1115 pour 436 de place.
    //
    // Ils débordaient donc de côté, et la fenêtre se donnait alors un
    // ascenseur — « overflow: auto », écrit en dur et dans les DEUX sens, une
    // fois pour toutes. De là viennent les trois symptômes : les ascenseurs
    // mangent le bord droit et le bas de la fenêtre, c'est-à-dire la croix, le
    // bouton de pleine vue et le coin de redimensionnement ; et une horloge
    // qui défile n'affiche plus l'heure mais un morceau de chiffre — à l'image,
    // « 3:2 » en travers de la fenêtre.
    //
    // C'EST DONC L'ASCENSEUR QU'ON MESURE, parce qu'il est la cause des trois
    // et qu'il se mesure partout. Le reste ne se mesure pas ici, et il faut
    // dire pourquoi : Chromium sans fenêtre dessine ses ascenseurs EN
    // SURIMPRESSION — ils ne prennent aucune place, et ne peuvent donc pas
    // recouvrir un bouton. Quant à la barre de titre, son étage la garde
    // au-dessus des chiffres, et le système la rattrape pendant le défilement.
    //
    // On l'ouvre en CHIFFRES, qui est le pire cas : sans cadran, il n'y a rien
    // qui puisse se rétrécir pour absorber le débordement.
    await page.evaluate(async () => {
        reglagesDate.horloge = 'chiffres';
        ouvrirLHorlogeEnGrand();
        await new Promise(k => setTimeout(k, 400));
        const b = document.getElementById('horloge-en-grand');
        b.querySelector('.fen-plein').click();     // on la réduit, comme le bouton
        await new Promise(k => setTimeout(k, 300));
    });
    const policeEnGrand = await page.evaluate(() => Math.round(parseFloat(
        getComputedStyle(document.querySelector('#horloge-en-grand .hg-chiffres')).fontSize)));
    // Puis on la rapetisse par sa poignée : c'est un geste ordinaire — garder
    // l'heure dans un coin pendant qu'on écrit à côté.
    const coin = await page.evaluate(() => {
        const q = document.querySelector('#horloge-en-grand .fen-poignee').getBoundingClientRect();
        return { x: q.x + q.width / 2, y: q.y + q.height / 2 };
    });
    await page.mouse.move(coin.x, coin.y);
    await page.mouse.down();
    await page.mouse.move(coin.x - 180, coin.y - 240, { steps: 12 });
    await page.mouse.up();
    await page.waitForTimeout(350);

    const reduite = await page.evaluate(() => {
        const b = document.getElementById('horloge-en-grand');
        const s = getComputedStyle(b);
        const f = b.getBoundingClientRect();
        const ch = b.querySelector('.hg-chiffres');
        return {
            taille: [Math.round(f.width), Math.round(f.height)],
            ovX: s.overflowX, ovY: s.overflowY,
            debX: b.scrollWidth - b.clientWidth,
            debY: b.scrollHeight - b.clientHeight,
            transform: s.transform,
            police: Math.round(parseFloat(getComputedStyle(ch).fontSize)),
            chiffresLarges: Math.round(ch.getBoundingClientRect().width),
            dedans: b.clientWidth
        };
    });
    r.verifie('rapetissée, l\'horloge n\'a pas d\'ascenseur vertical',
        reduite.debY === 0 && reduite.ovY !== 'auto' && reduite.ovY !== 'scroll',
        JSON.stringify(reduite));
    r.verifie('ni d\'ascenseur horizontal',
        reduite.debX === 0 && reduite.ovX !== 'auto' && reduite.ovX !== 'scroll',
        JSON.stringify(reduite));
    r.verifie('les chiffres tiennent dans sa largeur',
        reduite.chiffresLarges <= reduite.dedans,
        reduite.chiffresLarges + ' pour ' + reduite.dedans);
    r.verifie('ils se taillent sur la fenêtre, pas sur l\'écran',
        reduite.police < policeEnGrand,
        'en grand ' + policeEnGrand + ' → rapetissée ' + reduite.police);
    // ET L'ON TIRE DESSUS POUR DE BON. « Elle n'a pas d'ascenseur » se dit de
    // deux façons : en lisant son style, et en essayant de la faire défiler.
    // La seconde est la bonne : c'est le geste du professeur.
    const apresDefilement = await page.evaluate(async () => {
        const b = document.getElementById('horloge-en-grand');
        b.scrollTop = 200; b.scrollLeft = 200;
        await new Promise(k => setTimeout(k, 250));
        return { aDefile: b.scrollTop + b.scrollLeft,
                 reste: [b.scrollWidth - b.clientWidth, b.scrollHeight - b.clientHeight] };
    });
    r.verifie('on a beau tirer dessus, elle ne défile pas',
        apresDefilement.aDefile === 0, JSON.stringify(apresDefilement));

    // PAS DE « transform » POUR LA CENTRER : toutes les commandes de fenêtre
    // raisonnent en « left » et « top », et le décalage se bat avec elles.
    r.verifie('elle n\'est pas centrée par un transform',
        reduite.transform === 'none', reduite.transform);

    // ET LE CADRAN SUIT LA MÊME RÈGLE : rapetissée, l'horloge à aiguilles doit
    // se rapetisser avec elle, pas garder la taille d'un cadran plein écran.
    const cadranSuit = await page.evaluate(async () => {
        const b = document.getElementById('horloge-en-grand');
        if (b) b.remove();
        reglagesDate.horloge = 'aiguilles';
        ouvrirLHorlogeEnGrand();
        await new Promise(k => setTimeout(k, 400));
        const c = document.getElementById('horloge-en-grand');
        const enPlein = Math.round(c.querySelector('.hg-cadran').getBoundingClientRect().width);
        c.querySelector('.fen-plein').click();
        await new Promise(k => setTimeout(k, 350));
        const f = c.getBoundingClientRect();
        const q = c.querySelector('.hg-cadran').getBoundingClientRect();
        // SA PLACE, et pas seulement la fenêtre : le cadran a sa propre case
        // entre la barre de titre et les chiffres. Débordant de sa case, il
        // passe par-dessus l'heure écrite sans pour autant faire grandir la
        // fenêtre — on ne le verrait donc pas en ne regardant qu'elle.
        const pl = c.querySelector('.hg-place-cadran').getBoundingClientRect();
        const out = {
            enPlein, reduit: Math.round(q.width),
            fenetre: [Math.round(f.width), Math.round(f.height)],
            deborde: q.width > c.clientWidth + 1 || q.height > c.clientHeight + 1,
            place: [Math.round(pl.width), Math.round(pl.height)],
            dansSaPlace: q.width <= pl.width + 1 && q.height <= pl.height + 1,
            debY: c.scrollHeight - c.clientHeight,
            // ET ELLE NAÎT AU MILIEU. Sa place est écrite en pixels depuis
            // qu'elle n'est plus centrée par un transform : si personne ne la
            // pose, « left: 0 » la colle contre le bord gauche.
            ecart: Math.round(Math.abs((f.x + f.width / 2) - window.innerWidth / 2)),
            police: Math.round(parseFloat(
                getComputedStyle(c.querySelector('.hg-chiffres')).fontSize))
        };
        return out;
    });
    r.verifie('réduite, le cadran se rapetisse avec la fenêtre',
        cadranSuit.reduit < cadranSuit.enPlein,
        cadranSuit.enPlein + ' → ' + cadranSuit.reduit);
    r.verifie('et il tient dedans', !cadranSuit.deborde && cadranSuit.debY === 0,
        JSON.stringify(cadranSuit));
    r.verifie('et dans sa propre case, sans passer sur l\'heure écrite',
        cadranSuit.dansSaPlace, JSON.stringify(cadranSuit));
    r.verifie('réduite, elle se retrouve au milieu de l\'écran',
        cadranSuit.ecart <= 2, 'écart de ' + cadranSuit.ecart + ' points');

    // ET EN COLONNE ÉTROITE. Une horloge poussée contre le bord pendant qu'on
    // écrit à côté devient plus haute que large, et sa case à cadran avec
    // elle. C'est le cas où « prendre toute la hauteur » et « prendre toute la
    // largeur » cessent de dire la même chose : le cadran doit prendre LE PLUS
    // PETIT des deux, sans quoi il sort de sa case par le côté ou se rend
    // rectangulaire — et une horloge ovale n'apprend l'heure à personne.
    const coinEtroit = await page.evaluate(() => {
        const q = document.querySelector('#horloge-en-grand .fen-poignee').getBoundingClientRect();
        return { x: q.x + q.width / 2, y: q.y + q.height / 2 };
    });
    await page.mouse.move(coinEtroit.x, coinEtroit.y);
    await page.mouse.down();
    await page.mouse.move(coinEtroit.x - 360, coinEtroit.y + 260, { steps: 14 });
    await page.mouse.up();
    await page.waitForTimeout(350);
    const enColonne = await page.evaluate(() => {
        const c = document.getElementById('horloge-en-grand');
        const f = c.getBoundingClientRect();
        const q = c.querySelector('.hg-cadran').getBoundingClientRect();
        const pl = c.querySelector('.hg-place-cadran').getBoundingClientRect();
        const out = {
            fenetre: [Math.round(f.width), Math.round(f.height)],
            cadran: [Math.round(q.width), Math.round(q.height)],
            place: [Math.round(pl.width), Math.round(pl.height)],
            caseHaute: pl.height > pl.width,
            carre: Math.abs(q.width - q.height) <= 1,
            dansSaPlace: q.width <= pl.width + 1 && q.height <= pl.height + 1,
            police: Math.round(parseFloat(
                getComputedStyle(c.querySelector('.hg-chiffres')).fontSize)),
            debX: c.scrollWidth - c.clientWidth,
            debY: c.scrollHeight - c.clientHeight
        };
        c.remove();
        return out;
    });
    r.verifie('en colonne étroite, la case du cadran est plus haute que large',
        enColonne.caseHaute, JSON.stringify(enColonne));
    r.verifie('et le cadran y reste carré', enColonne.carre, JSON.stringify(enColonne));
    r.verifie('et il tient encore dans sa case',
        enColonne.dansSaPlace && enColonne.debX === 0 && enColonne.debY === 0,
        JSON.stringify(enColonne));
    r.verifie('et les chiffres rétrécissent avec la largeur',
        enColonne.police < cadranSuit.police,
        cadranSuit.police + ' → ' + enColonne.police);

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
