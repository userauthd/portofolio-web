/* =========================================================
   Administration : CV proposé par le bouton « Télécharger le CV ».
   Le PDF est rangé dans le stockage « projets » (dossier cv/) ;
   la ligne « cv » de la table « reglages » dit au site lequel afficher
   (voir outils/supabase-cv.sql et le bas de main.js).
   ========================================================= */
(() => {
  "use strict";

  const $ = id => document.getElementById(id);
  if (!$("onglet-cv")) return;

  const TAILLE_MAX = 10 * 1024 * 1024; // 10 Mo
  let A;           // Site.admin, disponible après « admin:pret »
  let cv = null;   // valeur enregistrée : null (CV d'origine), { chemin, nom, taille, date } ou { masque: true }

  const boutons = ["cv-envoyer", "cv-supprimer", "cv-origine"].map($);
  const occupe = oui => boutons.forEach(b => b.classList.toggle("is-disabled", oui));
  const mo = n => (n / 1024 / 1024).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " Mo";
  const date = iso => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

  document.addEventListener("admin:pret", () => { A = Site.admin; charger(); });

  async function charger() {
    const { data, error } = await A.sb.from("reglages").select("valeur").eq("cle", "cv").maybeSingle();
    if (error) {
      const manque = /reglages/.test(error.message) && /exist|schema cache/i.test(error.message);
      $("cv-detail").textContent = manque
        ? "La table des réglages n'existe pas encore : exécutez outils/supabase-cv.sql dans Supabase."
        : "Impossible de lire le CV : " + error.message;
      return;
    }
    cv = data ? data.valeur : null;
    afficher();
  }

  function afficher() {
    const voir = $("cv-voir");
    if (cv && cv.masque) {
      $("cv-titre").textContent = "Aucun CV";
      $("cv-detail").textContent = "Le bouton « Télécharger le CV » est masqué sur le site.";
      voir.hidden = true;
    } else if (cv && cv.chemin) {
      $("cv-titre").textContent = cv.nom || "CV en ligne";
      $("cv-detail").textContent = `Envoyé le ${date(cv.date)} · ${mo(cv.taille)}`;
      voir.href = Site.imageEnLigne(cv.chemin);
      voir.hidden = false;
    } else {
      $("cv-titre").textContent = "CV d'origine";
      $("cv-detail").textContent = "Fichier cv.pdf livré avec le site.";
      voir.href = "cv.pdf";
      voir.hidden = false;
    }
    $("cv-envoyer").textContent = cv && cv.masque ? "Ajouter un CV (PDF)" : "Remplacer par un nouveau PDF";
    $("cv-supprimer").hidden = !!(cv && cv.masque);
    $("cv-origine").hidden = !cv;
  }

  // Enregistre le choix (null = revenir au CV d'origine) puis efface l'ancien PDF devenu inutile
  async function enregistrer(valeur) {
    const ancien = cv && cv.chemin;
    const { error } = valeur
      ? await A.sb.from("reglages").upsert({ cle: "cv", valeur, modifie_le: new Date().toISOString() })
      : await A.sb.from("reglages").delete().eq("cle", "cv");
    if (error) throw error;
    if (ancien && ancien !== (valeur && valeur.chemin)) await A.sb.storage.from(A.BUCKET).remove([ancien]);
    cv = valeur;
    afficher();
  }

  /* ----- Nouveau PDF ----- */
  $("cv-fichier").addEventListener("change", async e => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f || !A) return;
    if (f.type !== "application/pdf" && !/\.pdf$/i.test(f.name)) return A.ecrire("Choisissez un fichier PDF.", "error");
    if (f.size > TAILLE_MAX) return A.ecrire(`Ce PDF fait ${mo(f.size)} : la limite est de 10 Mo.`, "error");

    occupe(true);
    A.ecrire("Envoi du CV…");
    try {
      // Nom unique : le nouveau CV s'affiche tout de suite, sans ancienne version en cache
      const chemin = `cv/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.pdf`;
      const { error } = await A.sb.storage.from(A.BUCKET)
        .upload(chemin, f, { contentType: "application/pdf", cacheControl: "31536000" });
      if (error) {
        if (/mime|type/i.test(error.message)) throw new Error("le stockage refuse les PDF : exécutez outils/supabase-cv.sql dans Supabase.");
        throw error;
      }
      try {
        await enregistrer({ chemin, nom: f.name, taille: f.size, date: new Date().toISOString() });
      } catch (err) {
        await A.sb.storage.from(A.BUCKET).remove([chemin]); // pas de fichier orphelin
        throw err;
      }
      A.ecrire("CV enregistré : il est proposé sur le site.", "ok");
    } catch (err) {
      A.ecrire("Erreur : " + (err.message || err), "error");
    } finally {
      occupe(false);
    }
  });

  /* ----- Supprimer / revenir au CV d'origine ----- */
  async function action(valeur, question, message) {
    if (!A || !confirm(question)) return;
    occupe(true);
    try {
      await enregistrer(valeur);
      A.ecrire(message, "ok");
    } catch (err) {
      A.ecrire("Erreur : " + (err.message || err), "error");
    } finally {
      occupe(false);
    }
  }

  $("cv-supprimer").addEventListener("click", () => action(
    { masque: true },
    "Supprimer le CV ? Le bouton « Télécharger le CV » disparaîtra du site.",
    "CV supprimé : le bouton « Télécharger le CV » est masqué sur le site."
  ));
  $("cv-origine").addEventListener("click", () => action(
    null,
    "Remettre le CV d'origine (cv.pdf livré avec le site) ?",
    "Le CV d'origine est de nouveau proposé sur le site."
  ));
})();
