/* =========================================================
   Administration : demandes envoyées depuis la page Services
   (table « demandes », voir outils/supabase-demandes.sql et demande.js).
   Consulter, contacter le client, changer le statut, noter, supprimer.
   ========================================================= */
(() => {
  "use strict";

  const $ = id => document.getElementById(id);
  if (!$("onglet-demandes")) return;

  const STATUTS = { nouvelle: "Nouvelle", en_cours: "En cours", traitee: "Traitée" };
  let A;              // Site.admin
  let demandes = [];
  let filtre = "";

  document.addEventListener("admin:pret", () => { A = Site.admin; charger(); });
  $("demandes-actualiser").addEventListener("click", () => A && charger(true));

  async function charger(manuel) {
    const { data, error } = await A.sb.from("demandes").select("*").order("cree_le", { ascending: false });
    if (error) {
      const manque = /demandes/.test(error.message) && /exist|schema cache/i.test(error.message);
      $("demandes-vide").hidden = false;
      $("demandes-vide").textContent = manque
        ? "La table des demandes n'existe pas encore : exécutez outils/supabase-demandes.sql dans Supabase."
        : "Impossible de charger les demandes : " + error.message;
      return;
    }
    demandes = data;
    afficher();
    if (manuel) A.ecrire("Liste des demandes à jour.", "ok");
  }

  /* ----- Affichage ----- */
  function afficher() {
    const n = s => demandes.filter(d => d.statut === s).length;
    $("nb-nouvelles").textContent = n("nouvelle");
    $("nb-en-cours").textContent = n("en_cours");
    $("nb-traitees").textContent = n("traitee");
    const badge = $("demandes-badge");
    badge.textContent = n("nouvelle");
    badge.hidden = !n("nouvelle");

    const q = $("demandes-recherche").value.trim().toLowerCase();
    const visibles = demandes.filter(d =>
      (!filtre || d.statut === filtre) &&
      (!q || [d.nom, d.telephone, d.email, d.entreprise, d.service, d.besoin].join(" ").toLowerCase().includes(q)));
    $("demandes-vide").hidden = visibles.length > 0;
    $("demandes-vide").textContent = demandes.length ? "Aucune demande ne correspond." : "Aucune demande pour l'instant.";
    $("demandes-liste").replaceChildren(...visibles.map(carte));
  }

  document.querySelectorAll("[data-filtre]").forEach(b => b.addEventListener("click", () => {
    filtre = b.dataset.filtre;
    document.querySelectorAll("[data-filtre]").forEach(x => {
      x.classList.toggle("is-active", x === b);
      x.setAttribute("aria-pressed", String(x === b));
    });
    afficher();
  }));
  $("demandes-recherche").addEventListener("input", afficher);

  const quand = iso => new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

  // Numéro WhatsApp : chiffres seuls, indicatif du Togo ajouté aux numéros locaux à 8 chiffres
  function numeroWa(tel) {
    let n = tel.replace(/\D/g, "").replace(/^00/, "");
    if (n.length === 8) n = "228" + n;
    return n;
  }

  function lien(texte, href, cls) {
    const a = A.el("a", "btn btn-ghost btn-sm " + (cls || ""), texte);
    a.href = href;
    if (/^https?:/.test(href)) { a.target = "_blank"; a.rel = "noopener"; }
    return a;
  }

  function carte(d) {
    const { el } = A;
    const li = el("li", "admin-demande is-" + d.statut);

    // En-tête : client, date, statut
    const tete = el("div", "admin-demande-tete");
    const qui = el("div");
    qui.append(el("h3", "", d.nom + (d.entreprise ? ` · ${d.entreprise}` : "")),
               el("p", "admin-hint", quand(d.cree_le)));
    const statut = el("select", "admin-statut");
    statut.setAttribute("aria-label", "Statut de la demande");
    Object.entries(STATUTS).forEach(([v, t]) => statut.add(new Option(t, v, false, v === d.statut)));
    statut.addEventListener("change", () => modifier(d, { statut: statut.value }, "Statut mis à jour."));
    tete.append(qui, statut);

    const tags = el("div", "admin-tags");
    tags.append(el("span", "admin-tag is-une", d.service));
    if (d.delai) tags.append(el("span", "admin-tag", "Délai : " + d.delai));

    const besoin = el("p", "admin-demande-besoin", d.besoin);

    // Contacter le client
    const contacts = el("div", "admin-demande-contacts");
    const bonjour = `Bonjour ${d.nom}, je reviens vers vous au sujet de votre demande « ${d.service} ».`;
    contacts.append(
      lien("WhatsApp", `https://wa.me/${numeroWa(d.telephone)}?text=${encodeURIComponent(bonjour)}`, "admin-wa"),
      lien("Appeler " + d.telephone, "tel:" + d.telephone.replace(/[^\d+]/g, ""))
    );
    if (d.email) contacts.append(lien("E-mail", `mailto:${d.email}?subject=${encodeURIComponent("Votre demande : " + d.service)}`));

    // Note privée
    const note = el("textarea", "admin-note");
    note.rows = 2;
    note.maxLength = 2000;
    note.placeholder = "Note privée (prix proposé, rendez-vous, suivi…)";
    note.setAttribute("aria-label", "Note privée");
    note.value = d.note || "";
    note.addEventListener("change", () => modifier(d, { note: note.value.trim() }, "Note enregistrée."));

    const supprimer = el("button", "btn btn-ghost btn-sm btn-danger", "Supprimer");
    supprimer.type = "button";
    supprimer.addEventListener("click", () => effacer(d));

    const pied = el("div", "admin-demande-pied");
    pied.append(contacts, supprimer);

    li.append(tete, tags, besoin, note, pied);
    return li;
  }

  /* ----- Modifications ----- */
  async function modifier(d, champs, message) {
    const { error } = await A.sb.from("demandes").update(champs).eq("id", d.id);
    if (error) return A.ecrire("Erreur : " + error.message, "error");
    Object.assign(d, champs);
    afficher();
    A.ecrire(message, "ok");
  }

  async function effacer(d) {
    if (!confirm(`Supprimer définitivement la demande de ${d.nom} ?`)) return;
    const { error } = await A.sb.from("demandes").delete().eq("id", d.id);
    if (error) return A.ecrire("Erreur : " + error.message, "error");
    demandes = demandes.filter(x => x !== d);
    afficher();
    A.ecrire("Demande supprimée.", "ok");
  }
})();
