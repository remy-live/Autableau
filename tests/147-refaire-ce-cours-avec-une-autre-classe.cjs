// REFAIRE CE COURS AVEC UNE AUTRE CLASSE
//
//   « Je ne comprends pas garder une préparation, vraiment... »
//
// LA FONCTION EST BONNE, ET C'EST POUR CELA QU'ON NE LA SUPPRIME PAS.
//
// Elle retient le tableau tel qu'il était AVANT le cours, pour que ce qu'on
// écrit devant les élèves ne l'abîme pas, et que le même cours se refasse
// avec la classe suivante. Un professeur qui a quatre sixièmes prépare une
// fois et enseigne quatre fois ; c'est exactement le travail que cette
// fonction épargne.
//
// LE DÉFAUT N'ÉTAIT PAS LE NOM, C'ÉTAIT LE CUL-DE-SAC.
//
// C'est UNE fonction en DEUX moments, servie par deux boutons éloignés :
// « Garder comme préparation » (avant le cours) et « Refaire avec une autre
// classe » (après). Il fallait donc y penser AVANT. Qui cliquait « Refaire »
// sans avoir rien gardé recevait une boîte qui lui disait d'aller chercher
// l'autre bouton — c'est-à-dire que l'occasion était passée, et qu'il
// faudrait refaire le cours pour la retrouver.
//
// Aucun nom ne rattrape cela. On a donc retourné la BOÎTE : elle PROPOSE le
// geste au lieu de l'expliquer, l'exécute, et enchaîne sur le choix de la
// classe — ce qu'on était venu faire. Il n'y a plus rien à savoir d'avance,
// et le mot « préparation » disparaît du panneau.
//
// ET SON INSTRUCTION ÉTAIT FAUSSE DEPUIS LE DÉMÉNAGEMENT.
//
// Elle disait : « dans le menu Exporter, Garder ce tableau comme
// préparation ». Il n'y a plus de « menu Exporter » depuis que les tiroirs
// ont disparu. On envoyait le professeur à un endroit qui n'existe plus, ce
// qui est la seule chose pire que de ne rien dire — et aucun contrôle ne le
// gardait, parce qu'un texte d'aide ne casse rien en devenant faux.
//
// UNE LIMITE ASSUMÉE, ET DEUX BOÎTES PLUTÔT QU'UNE.
//
// « marquerLaPreparation » travaille sur les pages À L'ÉCRAN : on ne peut
// marquer que la séance OUVERTE. Proposer « prendre le tableau tel qu'il
// est » pour un autre cours prendrait le mauvais tableau. Il y a donc deux
// boîtes, et c'est voulu : celle qui propose, pour la séance ouverte ; celle
// qui dit où aller, pour une autre — en nommant la porte qui existe
// AUJOURD'HUI.
const { creerRapport, ouvrirApp, APP_URL, tableauVierge } = require('./harness.cjs');

const BOITE = () => {
    const m = document.getElementById('confirm-modal');
    return {
        ouverte: m ? getComputedStyle(m).display !== 'none' : false,
        titre: (document.getElementById('confirm-title') || {}).innerText || '',
        texte: (document.getElementById('confirm-text') || {}).innerText || '',
        bouton: (document.getElementById('confirm-yes-btn') || {}).textContent || ''
    };
};

module.exports = async function (browser) {
    const r = creerRapport('Refaire ce cours avec une autre classe');
    const { context, page, erreurs } = await ouvrirApp(browser);

    // =====================================================================
    // DRAPEAU BAISSÉ : LES DEUX BOUTONS D'ORIGINE SONT TOUJOURS LÀ
    // =====================================================================
    //
    // On n'a supprimé aucune fonction : on a réuni deux ENTRÉES. Les boutons
    // du tiroir restent ce qu'ils sont, et le panneau les commande.
    await page.waitForFunction(
        () => document.querySelectorAll('#plugins-grid .btn').length > 20,
        { timeout: 20000 });
    await page.waitForTimeout(900);
    const eteint = await page.evaluate(() => ({
        preparation: !!document.getElementById('btn-preparation'),
        refaire: !!document.getElementById('btn-refaire'),
        panneau: !!document.getElementById('panneau-seance')
    }));
    r.egal('drapeau baissé, les deux boutons d\'origine existent',
        [eteint.preparation, eteint.refaire], [true, true]);
    r.egal('et le panneau n\'existe pas', eteint.panneau, false);

    // =====================================================================
    // DRAPEAU LEVÉ : UN SEUL NOM, ET C'EST LE BUT
    // =====================================================================
    await page.goto(APP_URL + '?disposition=nouvelle');
    await page.waitForFunction(
        () => document.querySelectorAll('#plugins-grid .btn').length > 20,
        { timeout: 20000 });
    await page.waitForTimeout(1300);

    const dansLePanneau = await page.evaluate(async () => {
        window.ouvrirLaSeance();
        await new Promise(k => setTimeout(k, 350));
        const noms = [...document.querySelectorAll('#panneau-seance .ps-entree')]
            .map(e => e.textContent.trim());
        return {
            noms,
            quiParlentDeRefaire: noms.filter(n => /refaire/i.test(n)),
            quiParlentDePreparation: noms.filter(n => /pr[ée]paration/i.test(n)),
            total: noms.length
        };
    });
    r.egal('une seule entrée parle de refaire le cours',
        dansLePanneau.quiParlentDeRefaire, ['Refaire ce cours avec une autre classe']);
    // LE MOT A DISPARU DU PANNEAU, et c'est la demande même : il ne se
    // comprenait pas. La FONCTION, elle, est toujours là — la boîte la
    // propose.
    r.egal('et le mot « préparation » a disparu du panneau',
        dansLePanneau.quiParlentDePreparation, []);
    // QUINZE depuis qu'« Une partie seulement » est devenue la première
    // question de la fenêtre d'export (chapitre 136). SEIZE depuis que le
    // bouton « Document » a quitté la bande du bas pour Importer, sous son
    // nom : « Un document : PDF, image, son, vidéo, texte » (chapitre 176).
    r.egal('le panneau porte seize entrées', dansLePanneau.total, 16);

    // =====================================================================
    // LA BOÎTE PROPOSE LE GESTE, ET LE NOMME SUR SON BOUTON
    // =====================================================================
    //
    // C'est LE contrôle du chapitre : sans préparation gardée, on ne renvoie
    // plus l'enseignant chercher ailleurs.
    await tableauVierge(page);
    const laBoite = await page.evaluate(async () => {
        if (typeof saveCurrentBoard === 'function') await saveCurrentBoard(true);
        await new Promise(k => setTimeout(k, 450));
        if (!selectedBoardId) return { sansSeance: true };
        promptReinvestir(selectedBoardId);
        await new Promise(k => setTimeout(k, 550));
        const m = document.getElementById('confirm-modal');
        return {
            sansSeance: false,
            ouverte: m ? getComputedStyle(m).display !== 'none' : false,
            titre: document.getElementById('confirm-title').innerText,
            texte: document.getElementById('confirm-text').innerText,
            bouton: document.getElementById('confirm-yes-btn').textContent,
            pagesPreparees: pages.filter(p => p.preparation).length
        };
    });
    r.egal('la séance est enregistrée, on peut demander à la refaire',
        !laBoite.sansSeance, true);
    r.egal('la boîte s\'ouvre', laBoite.ouverte, true);
    r.verifie('et elle porte le nom du but, non celui du mécanisme',
        /refaire ce cours/i.test(laBoite.titre), laBoite.titre);
    r.verifie('elle dit qu\'il faut un point de départ',
        /point de d[ée]part/i.test(laBoite.texte), laBoite.texte.slice(0, 90));
    r.verifie('elle PROPOSE de prendre le tableau tel qu\'il est',
        /tel qu.il est maintenant/i.test(laBoite.texte), laBoite.texte.slice(0, 160));

    // ET SON BOUTON DIT LE GESTE. Devant une classe, on lit le bouton, pas la
    // question : « Confirmer » n'apprend rien sur ce qui va se passer.
    r.verifie('son bouton nomme le geste, et non « Confirmer »',
        /tel qu.il est/i.test(laBoite.bouton) && !/confirmer/i.test(laBoite.bouton),
        laBoite.bouton);

    // ET ELLE NE RENVOIE PLUS VERS UN MENU QUI N'EXISTE PLUS.
    //
    // Défaut trouvé en lisant : l'ancienne boîte disait « dans le menu
    // Exporter ». Ce menu a disparu avec les tiroirs. Un texte d'aide qui
    // devient faux ne casse rien — c'est pour cela qu'il faut un contrôle.
    r.verifie('et elle ne parle d\'aucun « menu Exporter » disparu',
        !/menu exporter/i.test(laBoite.texte), laBoite.texte);
    r.egal('rien n\'est encore gardé à ce stade', laBoite.pagesPreparees, 0);

    // =====================================================================
    // ON ACCEPTE : LE GESTE SE FAIT, ET LE CHOIX DE LA CLASSE SUIT
    // =====================================================================
    //
    // S'arrêter après avoir gardé la préparation obligerait à rappeler la
    // même porte, et l'enseignant concluerait que le bouton « n'a rien
    // fait ».
    const apres = await page.evaluate(async () => {
        document.getElementById('confirm-yes-btn').click();
        await new Promise(k => setTimeout(k, 1000));
        const m = document.getElementById('confirm-modal');
        return {
            pagesPreparees: pages.filter(p => p.preparation).length,
            boiteRefermee: m ? getComputedStyle(m).display === 'none' : true,
            // LE CHOIX DE LA CLASSE : un menu déroulant visible, qui offre au
            // moins « — Sans classe — ».
            choixDeClasse: [...document.querySelectorAll('select')]
                .filter(s => s.offsetParent !== null)
                .some(s => [...s.options].some(o => /sans classe/i.test(o.textContent)))
        };
    });
    r.verifie('le geste proposé se fait : une page est gardée',
        apres.pagesPreparees >= 1, String(apres.pagesPreparees));
    r.egal('la boîte se referme', apres.boiteRefermee, true);
    r.egal('ET LE CHOIX DE LA CLASSE SUIT, puisque c\'est ce qu\'on voulait',
        apres.choixDeClasse, true);

    r.verifie('aucune erreur JS', erreurs.length === 0, erreurs.join(' | '));
    await context.close();
    return r.bilan();
};
