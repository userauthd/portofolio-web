/* =========================================================
   Page Services : formulaire de demande.
   Un clic sur un service (ou « Demander un devis » d'une formule)
   ouvre une fenêtre avec un petit formulaire. La demande est
   enregistrée dans Supabase (table « demandes ») et apparaît dans
   l'admin, onglet « Demandes ». Voir outils/supabase-demandes.sql.
   Base injoignable : la demande part par WhatsApp à la place.
   ========================================================= */
(() => {
  "use strict";

  const declencheurs = document.querySelectorAll("[data-demande]");
  if (!declencheurs.length) return;

  const SERVICES = [
    "Design & infographie", "Développement web", "Applications mobiles", "Impression grand format",
    "Logo / identité visuelle", "Pack lancement entreprise", "Site vitrine", "Cadre photo personnalisé", "Autre"
  ];
  const DELAIS = ["", "Urgent (moins d'une semaine)", "Dans le mois", "Pas pressé"];

  /* ----- Fenêtre (créée une seule fois) ----- */
  const dlg = document.createElement("dialog");
  dlg.className = "demande";
  dlg.setAttribute("aria-labelledby", "demande-titre");
  dlg.innerHTML = `
    <form class="demande-form" novalidate>
      <button type="button" class="demande-fermer" aria-label="Fermer">✕</button>
      <div class="demande-etape">
        <p class="eyebrow">Demande de devis gratuite</p>
        <h2 id="demande-titre">Parlez-moi de votre projet</h2>
        <p class="demande-intro">Je vous recontacte rapidement, en général sous 24 h.</p>

        <div class="field">
          <label for="d-service">Service</label>
          <select id="d-service" name="service">${SERVICES.map(s => `<option>${s}</option>`).join("")}</select>
        </div>
        <div class="demande-grille">
          <div class="field">
            <label for="d-nom">Nom complet *</label>
            <input id="d-nom" name="nom" autocomplete="name" maxlength="100" required>
          </div>
          <div class="field">
            <label for="d-tel">Téléphone / WhatsApp *</label>
            <input id="d-tel" name="telephone" type="tel" autocomplete="tel" maxlength="30" placeholder="+228 90 00 00 00" required>
          </div>
          <div class="field">
            <label for="d-email">E-mail <small>(facultatif)</small></label>
            <input id="d-email" name="email" type="email" autocomplete="email" maxlength="120">
          </div>
          <div class="field">
            <label for="d-entreprise">Entreprise <small>(facultatif)</small></label>
            <input id="d-entreprise" name="entreprise" autocomplete="organization" maxlength="100">
          </div>
        </div>
        <div class="field">
          <label for="d-besoin">Votre besoin *</label>
          <textarea id="d-besoin" name="besoin" rows="4" maxlength="2000" required
                    placeholder="Ex. un logo et des cartes de visite pour ma boutique, des couleurs vives…"></textarea>
        </div>
        <div class="field">
          <label for="d-delai">Délai souhaité <small>(facultatif)</small></label>
          <select id="d-delai" name="delai">${DELAIS.map(d => `<option value="${d}">${d || "Choisir…"}</option>`).join("")}</select>
        </div>
        <!-- Piège à robots : invisible pour les visiteurs -->
        <input class="demande-piege" name="site_web" tabindex="-1" autocomplete="off" aria-hidden="true">

        <p class="demande-statut" role="status" aria-live="polite"></p>
        <button type="submit" class="btn btn-primary btn-block">Envoyer ma demande</button>
        <p class="demande-note">Vos informations servent uniquement à vous recontacter au sujet de votre demande.</p>
      </div>

      <div class="demande-merci" hidden>
        <div class="demande-ok" aria-hidden="true">✓</div>
        <h2>Demande envoyée, merci !</h2>
        <p>Je l'ai bien reçue et je vous recontacte très vite au <strong class="demande-rappel"></strong>.</p>
        <div class="demande-actions">
          <button type="button" class="btn btn-ghost demande-wa">Me l'écrire aussi sur WhatsApp</button>
          <button type="button" class="btn btn-primary demande-fin">Fermer</button>
        </div>
      </div>
    </form>`;
  document.body.append(dlg);

  const form = dlg.querySelector("form");
  const etape = dlg.querySelector(".demande-etape");
  const merci = dlg.querySelector(".demande-merci");
  const statut = dlg.querySelector(".demande-statut");
  const envoyer = form.querySelector('button[type="submit"]');
  let derniere = null; // dernière demande envoyée (pour WhatsApp)
  let declencheur = null;

  function ouvrir(service) {
    form.reset();
    if (service) {
      const sel = form.service;
      if (![...sel.options].some(o => o.value === service)) sel.add(new Option(service), 0);
      sel.value = service;
    }
    etape.hidden = false;
    merci.hidden = true;
    ecrire("");
    form.querySelectorAll(".field").forEach(f => f.classList.remove("has-error"));
    dlg.showModal();
    document.body.classList.add("no-scroll");
    form.nom.focus();
  }

  dlg.addEventListener("close", () => {
    document.body.classList.remove("no-scroll");
    if (declencheur) declencheur.focus();
  });
  dlg.querySelector(".demande-fermer").addEventListener("click", () => dlg.close());
  dlg.querySelector(".demande-fin").addEventListener("click", () => dlg.close());
  // Clic sur le fond sombre : ferme
  dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });

  declencheurs.forEach(d => d.addEventListener("click", e => {
    // Lien « Demander un devis » : la fenêtre remplace la page Contact
    e.preventDefault();
    declencheur = d.matches("a, button") ? d : d.querySelector(".card-demande") || d;
    ouvrir(d.dataset.demande);
  }));

  const ecrire = (txt, erreur) => {
    statut.textContent = txt;
    statut.classList.toggle("is-error", !!erreur);
  };

  const texteWhatsapp = d => [
    `Bonjour, je souhaite un devis : ${d.service}`,
    `Nom : ${d.nom}${d.entreprise ? ` (${d.entreprise})` : ""}`,
    `Téléphone : ${d.telephone}${d.email ? ` · ${d.email}` : ""}`,
    d.delai ? `Délai : ${d.delai}` : "",
    "",
    d.besoin
  ].filter((l, i) => l || i === 4).join("\n");

  // Le rouge disparaît dès que le champ est corrigé
  form.addEventListener("input", e => {
    const f = e.target.closest(".field");
    if (f) f.classList.remove("has-error");
  });

  dlg.querySelector(".demande-wa").addEventListener("click", () => derniere && Site.whatsapp(texteWhatsapp(derniere)));

  form.addEventListener("submit", async e => {
    e.preventDefault();
    if (form.site_web.value) return dlg.close(); // robot

    const d = {
      service: form.service.value,
      nom: form.nom.value.trim(),
      telephone: form.telephone.value.trim(),
      email: form.email.value.trim(),
      entreprise: form.entreprise.value.trim(),
      besoin: form.besoin.value.trim(),
      delai: form.delai.value
    };

    // Vérifications
    form.querySelectorAll(".field").forEach(f => f.classList.remove("has-error"));
    const fautes = [];
    if (d.nom.length < 2) fautes.push(form.nom);
    if (d.telephone.replace(/\D/g, "").length < 6) fautes.push(form.telephone);
    if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) fautes.push(form.email);
    if (d.besoin.length < 5) fautes.push(form.besoin);
    if (fautes.length) {
      fautes.forEach(c => c.closest(".field").classList.add("has-error"));
      fautes[0].focus();
      return ecrire("Vérifiez les champs en rouge : nom, téléphone et besoin sont obligatoires.", true);
    }

    envoyer.disabled = true;
    ecrire("Envoi en cours…");
    try {
      const { url, cle } = Site.config.supabase;
      const r = await fetch(`${url}/rest/v1/demandes`, {
        method: "POST",
        headers: { apikey: cle, Authorization: `Bearer ${cle}`, "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify(d)
      });
      if (!r.ok) throw new Error("HTTP " + r.status);
      derniere = d;
      dlg.querySelector(".demande-rappel").textContent = d.telephone;
      etape.hidden = true;
      merci.hidden = false;
      dlg.querySelector(".demande-fin").focus();
    } catch (_) {
      // Base injoignable : la demande n'est pas perdue, elle part par WhatsApp
      ecrire("L'envoi n'a pas abouti : votre demande s'ouvre dans WhatsApp, il suffit de l'envoyer.", true);
      Site.whatsapp(texteWhatsapp(d));
    } finally {
      envoyer.disabled = false;
    }
  });
})();
