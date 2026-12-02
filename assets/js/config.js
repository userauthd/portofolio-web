/* =========================================================
   Réglages du site : c'est le seul fichier à modifier pour
   changer le numéro WhatsApp ou les prix des cadres.
   ========================================================= */
window.Site = {
  config: {
    // Numéro WhatsApp (format international, sans « + » ni espaces)
    whatsapp: "22893996008",

    // Réalisations : nombre de projets affichés avant « Voir tous les projets »
    projetsVisibles: 9,

    // Sites des entreprises (page Entreprises). null = « Site internet en préparation ».
    // Exemple : authenticDesign: "https://www.authentic-design.tg"
    sites: {
      authenticDesign: null,
      solizGroup: null
    },

    // Base de données en ligne (projets ajoutés depuis admin.html).
    // La clé « publishable » est publique : elle ne permet que de LIRE les projets publiés.
    supabase: {
      url: "https://yizvspzampporstsqkut.supabase.co",
      cle: "sb_publishable_SQrpe57dvsDR6igLlKGv_g_zW879wmc"
    },

    // Catégories des réalisations : clé du filtre → libellé affiché
    categories: {
      identite: "Identité visuelle",
      affiches: "Affiches & flyers",
      "grand-format": "Grand format",
      evenements: "Événements",
      reseaux: "Réseaux sociaux",
      print: "Print & objets",
      cadres: "Cadres photo"
    },

    cadres: {
      // Prix de départ par format, en FCFA. null = « sur devis ».
      prix: { A4: 10000, A3: null, "40x50": null, "50x70": null, custom: null },
      prixMinimum: 10000,

      formats: {
        A4:      { label: "A4 (21 × 29,7 cm)", ratio: [21, 29.7] },
        A3:      { label: "A3 (29,7 × 42 cm)", ratio: [29.7, 42] },
        "40x50": { label: "40 × 50 cm",        ratio: [40, 50] },
        "50x70": { label: "50 × 70 cm",        ratio: [50, 70] },
        custom:  { label: "Sur mesure",        ratio: [4, 5] }
      },

      libelles: {
        finish: { "white-gold": "Blanc laqué & or", black: "Noir mat, filet doré", wood: "Bois noyer", gold: "Doré classique" },
        mat: { white: "Blanc", ivory: "Ivoire", black: "Noir", navy: "Bleu nuit" },
        font: { serif: "Élégant", script: "Manuscrit", modern: "Moderne" },
        orient: { portrait: "portrait", landscape: "paysage" },
        layout: { 1: "1 photo", 2: "Collage 2 photos", 3: "Collage 3 photos", 4: "Collage 4 photos" },
        ink: { auto: "Automatique", gold: "Or", black: "Noir", white: "Blanc", bordeaux: "Bordeaux" },
        textpos: { below: "sous la photo", above: "au-dessus de la photo", over: "sur la photo" }
      },

      // Modèles de la galerie : le bouton « Personnaliser » remplit le configurateur avec ces réglages.
      // La clé est utilisée dans les liens : cadres.html?modele=papa#configurateur
      modeles: {
        papa:    { nom: "Merci Papa", finish: "white-gold", mat: "ivory", font: "serif", ink: "auto", textpos: "below",
                   layout: "1", orient: "portrait", title: "Merci Papa", sub: "Pour tout ce que tu es" },
        mariage: { nom: "Mariage", finish: "black", mat: "ivory", font: "script", ink: "gold", textpos: "below",
                   layout: "1", orient: "portrait", title: "Kossi & Afi", sub: "14 · 02 · 2026" },
        maman:   { nom: "Anniversaire Maman", finish: "wood", mat: "ivory", font: "script", ink: "auto", textpos: "below",
                   layout: "1", orient: "portrait", title: "Joyeux anniversaire Maman", sub: "50 ans d'amour et de tendresse" },
        famille: { nom: "Collage famille", finish: "black", mat: "white", font: "serif", ink: "black", textpos: "below",
                   layout: "3", orient: "landscape", title: "Notre famille", sub: "Là où la vie commence et où l'amour ne finit jamais" },
        diplome: { nom: "Diplôme", finish: "gold", mat: "navy", font: "serif", ink: "auto", textpos: "below",
                   layout: "1", orient: "portrait", title: "Félicitations", sub: "Promotion 2026 · Master en droit" }
      },

      // Taille maximale (en pixels) de la photo une fois chargée.
      // Réduire la photo rend l'aperçu fluide, même avec une photo de 12 Mpx.
      photoMax: 2400,

      // Grand côté du cadre dans l'image téléchargée
      exportTaille: 2000
    }
  }
};

// Adresse publique d'une image envoyée depuis l'admin (stockage « projets »)
Site.imageEnLigne = chemin =>
  `${Site.config.supabase.url}/storage/v1/object/public/projets/${chemin}`;

// Ouvre WhatsApp avec un message pré-rempli
Site.whatsapp = text =>
  window.open(`https://wa.me/${Site.config.whatsapp}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
