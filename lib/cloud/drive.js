// ============================================================
// GOOGLE DRIVE, VU COMME UNE SOURCE DE L'EXPLORATEUR
// ============================================================
// Ce fichier ne connaît que Google : ouvrir une session, lister un dossier,
// télécharger un fichier, fournir une vignette. La fenêtre, la navigation et
// l'import sont écrits une seule fois dans explorateur.js — pour ajouter
// Dropbox ou Nextcloud, il suffit d'écrire le même petit objet et de
// l'enregistrer auprès de l'explorateur.
//
// Google exige une origine déclarée en http(s) : ouverte depuis un dossier
// (file://), la source s'annonce indisponible et dit pourquoi.
// ============================================================
(function () {
    'use strict';

    const enLigne = location.protocol === 'http:' || location.protocol === 'https:';
    const clientId = window.AUTABLEAU_DRIVE_CLIENT_ID || '';
    const CLE_JETON = 'board_drive_jeton';

    const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    // Un document Google n'est pas un fichier : Drive le convertit à la volée.
    const CONVERSIONS = {
        'application/vnd.google-apps.document': { mime: DOCX, ext: '.docx' },
        'application/vnd.google-apps.presentation': { mime: 'application/pdf', ext: '.pdf' },
        'application/vnd.google-apps.spreadsheet': { mime: 'text/csv', ext: '.csv' },
        'application/vnd.google-apps.drawing': { mime: 'image/png', ext: '.png' }
    };

    // Google renvoie des codes bruts : on dit ce qu'il y a à faire, et surtout
    // QUELLE origine déclarer — c'est l'erreur la plus fréquente et la plus opaque.
    function traduireErreur(code) {
        const c = String(code || '');
        if (/origin|redirect/i.test(c)) {
            return "Origine non autorisée par Google. Dans la console Google Cloud, ajoutez « "
                + location.origin + " » aux origines JavaScript autorisées de l'identifiant client "
                + "(Google refuse file:// : il faut une adresse http(s)).";
        }
        if (/popup_closed|popup_failed/i.test(c)) return "La fenêtre Google a été fermée avant la connexion.";
        if (/access_denied/i.test(c)) return "Accès refusé : le compte Google n'a pas autorisé la lecture de Drive.";
        return c;
    }

    // Le jeton vaut une heure. On le garde avec sa date de péremption : tant
    // qu'il est valide, on ne redemande rien — même après un rechargement de la
    // page. Ensuite Google le renouvelle sans réafficher le consentement.
    function jetonMemorise() {
        try {
            const m = JSON.parse(sessionStorage.getItem(CLE_JETON) || 'null');
            if (m && m.jeton && m.expire > Date.now() + 60000) return m.jeton;
        } catch (e) { /* stockage refusé */ }
        return null;
    }
    function memoriserJeton(jeton, duree) {
        try {
            sessionStorage.setItem(CLE_JETON, JSON.stringify({ jeton, expire: Date.now() + (duree || 3600) * 1000 }));
        } catch (e) { /* stockage refusé */ }
    }
    function oublierJeton() {
        try { sessionStorage.removeItem(CLE_JETON); } catch (e) { /* stockage refusé */ }
    }

    // ============================================================
    // ON NE CONTACTE GOOGLE QUE SI LE PROFESSEUR LE DEMANDE
    // ============================================================
    // La bibliothèque de Google était chargée au DÉMARRAGE, dès que la page
    // s'ouvrait en http(s) — c'est-à-dire à chaque visite du site publié, que
    // l'on touche à Drive ou non. Et comme l'identifiant client est écrit dans
    // l'installation, cela voulait dire : à CHAQUE visite.
    //
    // Ce que cela envoyait, sans que personne l'ait demandé : une requête à
    // « accounts.google.com » portant l'adresse IP du poste, le navigateur et
    // l'adresse de la page. Devant une classe, sur un tableau projeté ou
    // partagé, c'est un contact avec un tiers pour un service dont on ne se
    // sert pas — et l'application n'en disait rien.
    //
    // Le dépôt savait déjà faire autrement, et l'écrit en clair pour Dropbox :
    // « Laisser vide est très bien : chaque enseignant peut alors saisir sa
    // propre clé, et elle reste sur sa machine. » Le chemin Google
    // contredisait cette règle.
    //
    // Désormais : rien ne part avant le premier clic sur « Google Drive ».
    // « connecter() » était déjà la porte unique — elle refusait quand la
    // bibliothèque manquait ; elle va la chercher.
    let promesseGoogle = null;
    function chargerGoogle() {
        if (window.google && google.accounts && google.accounts.oauth2) return Promise.resolve();
        if (promesseGoogle) return promesseGoogle;
        promesseGoogle = new Promise((resolve, reject) => {
            // ET ON LE DIT, AU MOMENT OÙ ÇA SE PRODUIT. Une fonction qui
            // contacte un tiers depuis un outil utilisé devant une classe doit
            // l'annoncer ; le dire dans une page d'aide que personne n'ouvre
            // n'est pas le dire. Les pastilles identiques se comptent au lieu
            // de s'empiler, donc ce message ne revient pas encombrer le bas du
            // tableau.
            if (typeof window.showToast === 'function') {
                window.showToast('Google Drive : votre navigateur contacte Google. '
                    + 'Rien ne lui avait été envoyé avant ce clic.');
            }
            const s = document.createElement('script');
            s.id = 'google-identity';
            s.src = 'https://accounts.google.com/gsi/client';
            s.async = true;
            // SANS RÉSEAU, ON NE FAIT PAS ATTENDRE INDÉFINIMENT. En classe, la
            // connexion tombe ; mieux vaut un message qui dit quoi faire qu'une
            // fenêtre qui tourne.
            const minuteur = setTimeout(() => {
                promesseGoogle = null;
                reject(new Error("Google ne répond pas : vérifiez la connexion, "
                    + "ou ouvrez le fichier depuis « Mon ordinateur »."));
            }, 12000);
            s.addEventListener('load', () => {
                clearTimeout(minuteur);
                if (window.google && google.accounts && google.accounts.oauth2) resolve();
                else { promesseGoogle = null; reject(new Error("La bibliothèque Google s'est chargée mais ne répond pas.")); }
            });
            s.addEventListener('error', () => {
                clearTimeout(minuteur);
                promesseGoogle = null;
                s.remove();
                reject(new Error("Impossible de joindre Google : vérifiez la connexion."));
            });
            document.head.appendChild(s);
        });
        return promesseGoogle;
    }

    const drive = {
        cle: 'drive', nom: 'Google Drive', icone: '☁️',
        jeton: null,

        dispo: () => enLigne && !!clientId,
        raison() {
            if (!clientId) return "Google Drive n'est pas configuré sur cette installation.";
            return "Google Drive demande une adresse en http(s) : ouvert depuis un dossier (file://), "
                + "il ne peut pas fonctionner. Utilisez « Mon ordinateur ».";
        },
        racine: () => ({ id: 'root', nom: 'Mon Drive' }),

        async connecter() {
            if (!this.jeton) this.jeton = jetonMemorise();
            if (this.jeton) return true;

            // C'EST ICI, ET NULLE PART AVANT, QUE GOOGLE EST CONTACTÉ.
            await chargerGoogle();

            return new Promise((resolve, reject) => {
                try {
                    const client = google.accounts.oauth2.initTokenClient({
                        client_id: clientId,
                        // Le périmètre le plus étroit qui permette de lire un fichier choisi
                        scope: 'https://www.googleapis.com/auth/drive.readonly',
                        callback: (r) => {
                            if (r.error) return reject(new Error(traduireErreur(r.error)));
                            this.jeton = r.access_token;
                            memoriserJeton(r.access_token, parseInt(r.expires_in, 10));
                            resolve(true);
                        },
                        error_callback: (err) => reject(new Error(traduireErreur((err && err.type) || 'popup_failed')))
                    });
                    // Sans « prompt », Google réutilise l'autorisation déjà donnée
                    // au lieu de réafficher l'écran de consentement.
                    client.requestAccessToken({ prompt: '' });
                } catch (e) {
                    reject(new Error("Connexion à Google impossible : " + e.message));
                }
            });
        },

        async appeler(url) {
            await this.connecter();
            let r = await fetch(url, { headers: { Authorization: 'Bearer ' + this.jeton } });
            if (r.status === 401) {                 // jeton périmé : on en redemande un
                oublierJeton();
                this.jeton = null;
                await this.connecter();
                r = await fetch(url, { headers: { Authorization: 'Bearer ' + this.jeton } });
            }
            return r;
        },

        async lister(dossier) {
            const requete = `'${dossier}' in parents and trashed = false`;
            const champs = 'files(id, name, mimeType, size, modifiedTime, thumbnailLink)';
            const url = 'https://www.googleapis.com/drive/v3/files'
                + `?q=${encodeURIComponent(requete)}&fields=${encodeURIComponent(champs)}`
                + '&orderBy=folder,name&pageSize=200';

            const r = await this.appeler(url);
            if (!r.ok) {
                const err = await r.json().catch(() => ({}));
                throw new Error((err.error && err.error.message) || 'Lecture du dossier impossible');
            }
            const data = await r.json();
            return (data.files || []).map(f => ({
                id: f.id,
                nom: f.name,
                dossier: f.mimeType === 'application/vnd.google-apps.folder',
                type: f.mimeType,
                converti: !!CONVERSIONS[f.mimeType],
                taille: f.size ? parseInt(f.size, 10) : 0,
                date: f.modifiedTime ? Date.parse(f.modifiedTime) : 0,
                vignette: f.thumbnailLink || null
            }));
        },

        async telecharger(fichier) {
            const conv = CONVERSIONS[fichier.type];
            const url = conv
                ? `https://www.googleapis.com/drive/v3/files/${fichier.id}/export?mimeType=${encodeURIComponent(conv.mime)}`
                : `https://www.googleapis.com/drive/v3/files/${fichier.id}?alt=media`;
            const r = await this.appeler(url);
            if (!r.ok) throw new Error('Téléchargement impossible');
            const blob = await r.blob();
            const nom = conv && !new RegExp(conv.ext.replace('.', '\\.') + '$', 'i').test(fichier.nom)
                ? fichier.nom + conv.ext : fichier.nom;
            return new File([blob], nom, { type: conv ? conv.mime : (fichier.type || blob.type) });
        },

        // La vignette de Drive demande le jeton : on la récupère puis on en fait
        // une adresse locale, sinon l'image reste vide.
        // « grand » : la carte de survol montre l'image en grand, là où la
        // liste se contente d'une vignette. Drive porte la taille dans
        // l'adresse même de la vignette — il suffit de la redemander.
        async apercu(fichier, grand) {
            if (!fichier.vignette) return null;
            try {
                const adresse = grand ? String(fichier.vignette).replace(/=s\d+$/, '=s800') : fichier.vignette;
                // LE JETON NE PART QUE CHEZ GOOGLE, ET SEULEMENT S'IL LE FAUT.
                // L'adresse de la vignette vient de la réponse de Drive ; on ne
                // lui confie notre jeton que si elle est bien chez Google, en
                // https, et seulement après un premier essai sans lui.
                let hote = '';
                try {
                    const u = new URL(adresse);
                    if (u.protocol === 'https:') hote = u.hostname;
                } catch (e) { /* adresse illisible */ }
                if (!hote) return null;
                let r = await fetch(adresse).catch(() => null);
                if ((!r || !r.ok) && /(^|\.)(googleusercontent|googleapis)\.com$/.test(hote)) {
                    r = await this.appeler(adresse);
                }
                if (!r || !r.ok) return null;
                return URL.createObjectURL(await r.blob());
            } catch (e) { return null; }
        }
    };

    if (window.Explorateur) window.Explorateur.enregistrer(drive);
    window.driveDisponible = () => drive.dispo();
    window.ouvrirDrive = () => window.ouvrirExplorateur && window.ouvrirExplorateur('drive');
    // Pour les vérifications : savoir si l'on a déjà contacté Google.
    window.driveGoogleContacte = () => !!document.getElementById('google-identity');
})();
