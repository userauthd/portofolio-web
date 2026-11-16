# Portfolio — Koukoudéyi SOLIZAMO

Site vitrine statique (HTML, CSS, JavaScript, sans outil de compilation).
Ouvrir `index.html` dans un navigateur suffit pour le voir.

## Organisation

```
index.html              La page (tout le contenu texte est ici)
assets/
  css/
    base.css            Variables (couleurs, polices), boutons, en-tête, pied de page
    sections.css        Hero, à propos, services, réalisations, formules, contact
    cadres.css          Section « Cadres photo » et configurateur
  js/
    config.js           ⚙️ RÉGLAGES : numéro WhatsApp, prix des cadres, formats
    main.js             Menu, animations, formulaire de contact
    portfolio.js        Filtres des réalisations et visionneuse
    configurateur.js    Configurateur de cadre (aperçu, photo, commande)
    cadre-rendu.js      Dessin du cadre en haute définition (téléchargement)
images/
  web/                  Images du site en WebP (+ miniatures « -thumb »)
  partage.jpg           Aperçu affiché quand on partage le lien du site
  originaux/            Sources HD et JPG d'origine (non publiés, ignorés par git)
outils/webp.py          Conversion des nouvelles images en WebP
cv.pdf, favicon.svg
```

## Modifications courantes

- **Changer un prix de cadre** : `assets/js/config.js` → `prix`
  (ex. `A3: 15000`). `null` affiche « Sur devis ».
- **Changer le numéro WhatsApp** : `assets/js/config.js` → `whatsapp`.
- **Modifier la FAQ** (délais, paiement, acompte…) : section `#faq` de `index.html`.
  Mettre aussi à jour le bloc `FAQPage` en bas de la page : c'est la version lue par Google.
- **Ajouter un projet** : copier un bloc `<figure class="project">` dans `index.html`
  (le commentaire juste au-dessus explique les attributs).
- **Remplacer un modèle de cadre** : remplacer `images/web/cadre-*.webp`
  (et sa miniature `-thumb.webp`) en gardant le même nom.
- **Ajouter une image** : la page utilise des images **WebP** (35 % plus légères).
  Déposer le JPG dans `images/web/`, lancer `python outils/webp.py`, puis écrire
  le nom en `.webp` dans `index.html`. L'original est rangé dans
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
