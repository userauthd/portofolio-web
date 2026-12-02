# Portfolio — Koukoudéyi SOLIZAMO

Site vitrine statique en plusieurs pages (HTML, CSS, JavaScript, sans framework).
Ouvrir `index.html` dans un navigateur suffit pour le voir.

## Organisation

```
index.html              Accueil (aperçus + 6 projets « à la une »)
a-propos.html           À propos
services.html           Services et formules
realisations.html       Toutes les réalisations (filtres, visionneuse)
cadres.html             Cadres photo et configurateur
entreprises.html        Authentic Design et SOLIZ Group
faq.html                Questions fréquentes
contact.html            Contact (formulaire → WhatsApp)
partials/
  entete.html           En-tête et menu, communs à toutes les pages
  pied.html             Pied de page et bouton WhatsApp
  visionneuse.html      Visionneuse d'images
assets/
  css/
    base.css            Variables (couleurs, polices), boutons, en-tête, pied de page
    sections.css        Hero, sections, réalisations, FAQ, entreprises, contact
    cadres.css          Section « Cadres photo » et configurateur
  js/
    config.js           ⚙️ RÉGLAGES : WhatsApp, prix des cadres, sites des entreprises
    main.js             Menu, animations, formulaire de contact
    portfolio.js        Filtres des réalisations et visionneuse
    configurateur.js    Configurateur de cadre (aperçu, photo, commande)
    cadre-rendu.js      Dessin du cadre en haute définition (téléchargement)
images/
  web/                  Images du site en WebP (+ miniatures « -thumb »)
  partage.jpg           Aperçu affiché quand on partage le lien du site
  originaux/            Sources HD et JPG d'origine (non publiés, ignorés par git)
outils/
  pages.py              Assemble les pages (en-tête, menu, pied de page…)
  webp.py               Conversion des nouvelles images en WebP
cv.pdf, favicon.svg
```

## Administration (ajouter des projets sans toucher au code)

Ouvrir `admin.html` et se connecter. Les projets ajoutés là sont enregistrés en
ligne (Supabase) et s'affichent en tête de la page Réalisations, et sur l'accueil
s'ils sont cochés « À la une ». Les images sont réduites et converties en WebP
automatiquement.

- Fichiers : `admin.html`, `assets/js/admin.js`, `assets/css/admin.css`,
  `assets/js/projets-en-ligne.js` (affichage côté visiteurs).
- Réglages : `assets/js/config.js` → `supabase` (adresse et clé publique) et
  `categories` (filtres proposés dans l'admin).
- **Finitions de cadres** (onglet « Finitions de cadres ») : nouvelles finitions proposées
  dans le configurateur, soit par couleurs, soit à partir de la photo d'un échantillon de
  moulure (le cadre complet est assemblé avec des coins à 45°). Fichiers :
  `assets/js/admin-cadres.js` et `assets/js/finitions-en-ligne.js`.
- Base de données : `outils/supabase.sql` puis `outils/supabase-cadres.sql`
  (chacun à exécuter une seule fois dans Supabase).
- Ne jamais mettre la clé « secret / service_role » ni le mot de passe de la base
  dans le site.

## Comment les pages sont construites

Chaque page contient **son propre contenu** entre `<!-- @contenu -->` et
`<!-- /@contenu -->`. Pour changer un texte, on modifie directement la page :
rien d'autre à faire.

Le reste (balises `<head>`, menu, pied de page, visionneuse) est commun à toutes
les pages et se régénère avec :

```
python outils/pages.py
```

À lancer après avoir modifié :
- le menu ou le pied de page (`partials/`) ;
- le titre ou la description Google d'une page (liste `PAGES` dans `outils/pages.py`) ;
- les projets « à la une » de l'accueil (attribut `data-une` dans `realisations.html`) ;
- la FAQ (le bloc lu par Google est recréé à partir des questions de `faq.html`).

## Modifications courantes

- **Changer un prix de cadre** : `assets/js/config.js` → `prix`
  (ex. `A3: 15000`). `null` affiche « Sur devis ».
- **Changer le numéro WhatsApp** : `assets/js/config.js` → `whatsapp`.
- **Modifier la FAQ** (délais, paiement, acompte…) : `faq.html`, puis
  `python outils/pages.py` pour mettre à jour la version lue par Google.
- **Ajouter un projet** : copier un bloc `<figure class="project">` dans `realisations.html`
  (le commentaire juste au-dessus explique les attributs). Pour l'afficher aussi sur
  l'accueil, ajouter `data-une` puis lancer `python outils/pages.py`.
- **Site d'Authentic Design ou de SOLIZ Group en ligne** : `assets/js/config.js` → `sites`
  (ex. `authenticDesign: "https://..."`). Le bouton « Visiter le site » apparaît tout seul.
- **Remplacer un modèle de cadre** : remplacer `images/web/cadre-*.webp`
  (et sa miniature `-thumb.webp`) en gardant le même nom.
- **Ajouter une image** : la page utilise des images **WebP** (35 % plus légères).
  Déposer le JPG dans `images/web/`, lancer `python outils/webp.py`, puis écrire
  le nom en `.webp` dans la page. L'original est rangé dans
  `images/originaux/jpg-web/`.
- **Image d'aperçu des liens partagés** (WhatsApp, Facebook) : `images/partage.jpg`.

## Performances du configurateur

- La photo du client est réduite à 2 400 px dès son chargement (`photoMax`).
- Le recadrage et le zoom ne font que déplacer l'image (`transform`) :
  le cadre n'est pas redessiné pendant un glisser.
- Cadre, ombre et reflet sont sur des calques séparés : changer une option
  ne repeint que le nécessaire.
- La photo reste sur l'appareil du visiteur : rien n'est envoyé sur Internet.

## Envoi de l'image avec la commande

Un lien WhatsApp (`wa.me`) ne peut transporter que du texte. Après « Commander sur
WhatsApp », une **étape 2** apparaît pour envoyer l'image en un clic :

- **téléphone** : bouton « Partager » → WhatsApp → la conversation qui vient de s'ouvrir
  (image du cadre + photo originale en pleine qualité) ;
- **ordinateur** : bouton « Copier l'image » → Ctrl + V dans WhatsApp Web ;
- **partout** : « Télécharger l'image ».

Pour que l'image arrive *automatiquement* dans le message, il faudrait héberger
les photos sur un serveur (ex. Cloudinary) et mettre le lien dans le message.
