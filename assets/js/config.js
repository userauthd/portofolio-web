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
        orient: { portrait: "portrait", landscape: "paysage" }
      },

      // Taille maximale (en pixels) de la photo une fois chargée.
      // Réduire la photo rend l'aperçu fluide, même avec une photo de 12 Mpx.
      photoMax: 2400,

      // Grand côté du cadre dans l'image téléchargée
      exportTaille: 2000
    }
  }
};

// Ouvre WhatsApp avec un message pré-rempli
Site.whatsapp = text =>
  window.open(`https://wa.me/${Site.config.whatsapp}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
