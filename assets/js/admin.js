/* =========================================================
   Administration : ajout, modification et suppression des
   projets affichés sur le site (base et stockage Supabase).
   ========================================================= */
(() => {
  "use strict";

  const $ = id => document.getElementById(id);
  const statut = $("statut");
  const ecrire = (texte, type) => {
    statut.textContent = texte || "";
    statut.className = "admin-status" + (type ? " is-" + type : "");
  };

  if (!window.supabase) {
    ecrire("Impossible de charger Supabase : vérifiez la connexion internet puis rechargez la page.", "error");
    return;
  }

  const { url, cle } = Site.config.supabase;
  const sb = window.supabase.createClient(url, cle);
  const BUCKET = "projets";
  const IMAGE_MAX = 1600;  // grand côté des images (visionneuse)
  const MINI_MAX = 800;    // grand côté des miniatures
  const QUALITE = 0.82;

  const form = $("projet");
  const listeEl = $("liste");
  let projets = [];
  let edition = null; // { id, images: [{ chemin } | { fichier, apercu }] }
  let supprimees = [];

  // Partagé avec admin-cadres.js
  Site.admin = { sb, ecrire, el: (...a) => el(...a), BUCKET };

  /* ----- Onglets ----- */
  const onglets = [...document.querySelectorAll('[role="tab"]')];
  onglets.forEach(tab => tab.addEventListener("click", () => {
    onglets.forEach(t => {
      t.setAttribute("aria-selected", String(t === tab));
      $(t.getAttribute("aria-controls")).hidden = t !== tab;
    });
    ecrire("");
  }));

  const miniature = chemin => chemin.replace(/(\.\w+)$/, "-thumb$1");

  /* ----- Connexion ----- */
  $("connexion").addEventListener("submit", async e => {
    e.preventDefault();
    const email = $("email").value.trim();
    const password = $("mdp").value;
    if (!email || !password) return ecrire("Indiquez l'e-mail et le mot de passe.", "error");
    ecrire("Connexion…");
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) return ecrire("E-mail ou mot de passe incorrect.", "error");
    $("mdp").value = "";
    demarrer();
  });

  $("deconnexion").addEventListener("click", async () => {
    await sb.auth.signOut();
    afficher(false);
    ecrire("Vous êtes déconnecté.");
  });

  function afficher(connecte) {
    $("connexion").hidden = connecte;
    $("espace").hidden = !connecte;
    $("deconnexion").hidden = !connecte;
  }

  async function demarrer() {
    const { data } = await sb.auth.getSession();
    if (!data.session) { afficher(false); ecrire(""); return; }
    const { data: admin } = await sb.from("admins").select("user_id").eq("user_id", data.session.user.id).maybeSingle();
    if (!admin) {
      await sb.auth.signOut();
      afficher(false);
      return ecrire("Ce compte n'a pas les droits d'administration.", "error");
    }
    afficher(true);
    ecrire("");
    charger();
    document.dispatchEvent(new Event("admin:pret"));
  }

  /* ----- Liste des projets ----- */
  async function charger() {
    const { data, error } = await sb.from("projets").select("*").order("cree_le", { ascending: false });
    if (error) return ecrire("Impossible de charger les projets : " + error.message, "error");
    projets = data;
    $("nb-publies").textContent = projets.filter(p => p.publie).length;
    $("nb-une").textContent = projets.filter(p => p.publie && p.une).length;
    $("nb-brouillons").textContent = projets.filter(p => !p.publie).length;
    $("vide").hidden = projets.length > 0;
    listeEl.replaceChildren(...projets.map(ligne));
  }

  function el(tag, cls, txt) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt !== undefined) e.textContent = txt;
    return e;
  }

  function ligne(p) {
    const li = el("li", "admin-item");
    const img = el("img");
    img.alt = "";
    img.loading = "lazy";
    if (p.images[0]) img.src = Site.imageEnLigne(miniature(p.images[0]));

    const corps = el("div");
    const cats = p.categories.map(c => Site.config.categories[c] || c).join(" · ");
    corps.append(el("h3", "", p.titre), el("p", "", `${cats || "Sans catégorie"} · ${p.images.length} image(s)`));
    const tags = el("div", "admin-tags");
    tags.append(el("span", "admin-tag" + (p.publie ? " is-on" : ""), p.publie ? "En ligne" : "Brouillon"));
    if (p.une) tags.append(el("span", "admin-tag is-une", "À la une"));
    corps.append(tags);

    const actions = el("div", "admin-item-actions");
    const modifier = el("button", "btn btn-ghost btn-sm", "Modifier");
    modifier.type = "button";
    modifier.addEventListener("click", () => ouvrir(p));
    const supprimer = el("button", "btn btn-ghost btn-sm btn-danger", "Supprimer");
    supprimer.type = "button";
    supprimer.addEventListener("click", () => effacer(p));
    actions.append(modifier, supprimer);

    li.append(img, corps, actions);
    return li;
  }

  /* ----- Formulaire ----- */
  // Cases des catégories, depuis config.js
  $("categories").replaceChildren(...Object.entries(Site.config.categories).map(([cle, libelle]) => {
    const label = el("label");
    const box = el("input");
    box.type = "checkbox";
    box.value = cle;
    label.append(box, " " + libelle);
    return label;
  }));

  $("nouveau").addEventListener("click", () => ouvrir(null));
  $("annuler").addEventListener("click", fermer);

  function ouvrir(p) {
    edition = { id: p ? p.id : null, images: p ? p.images.map(chemin => ({ chemin })) : [] };
    supprimees = [];
    $("projet-titre").textContent = p ? "Modifier le projet" : "Nouveau projet";
    $("titre").value = p ? p.titre : "";
    $("description").value = p ? p.description : "";
    $("cadrage").value = p ? p.cadrage : "";
    $("publie").checked = p ? p.publie : true;
    $("une").checked = p ? p.une : false;
    $("categories").querySelectorAll("input").forEach(b => { b.checked = !!p && p.categories.includes(b.value); });
    afficherImages();
    form.hidden = false;
    form.scrollIntoView({ behavior: "smooth", block: "start" });
    $("titre").focus({ preventScroll: true });
  }

  function fermer() {
    edition = null;
    form.hidden = true;
    $("fichiers").value = "";
  }

  $("fichiers").addEventListener("change", e => {
    [...e.target.files].forEach(fichier => {
      if (fichier.type.startsWith("image/")) edition.images.push({ fichier, apercu: URL.createObjectURL(fichier) });
    });
    e.target.value = "";
    afficherImages();
  });

  function afficherImages() {
    const imgs = edition.images;
    $("images").replaceChildren(...imgs.map((im, i) => {
      const li = el("li");
      const img = el("img");
      img.src = im.apercu || Site.imageEnLigne(miniature(im.chemin));
      img.alt = `Image ${i + 1}`;
      const outils = el("div", "img-tools");
      const bouton = (txt, label, action, off) => {
        const b = el("button", "", txt);
        b.type = "button";
        b.setAttribute("aria-label", label);
        b.disabled = off;
        b.addEventListener("click", action);
        return b;
      };
      outils.append(
        bouton("←", "Déplacer avant", () => deplacer(i, -1), i === 0),
        bouton("✕", "Retirer l'image", () => retirer(i), false),
        bouton("→", "Déplacer après", () => deplacer(i, 1), i === imgs.length - 1)
      );
      li.append(img, outils);
      return li;
    }));
  }

  function deplacer(i, sens) {
    const imgs = edition.images;
    [imgs[i], imgs[i + sens]] = [imgs[i + sens], imgs[i]];
    afficherImages();
  }

  function retirer(i) {
    const [im] = edition.images.splice(i, 1);
    if (im.chemin) supprimees.push(im.chemin);
    if (im.apercu) URL.revokeObjectURL(im.apercu);
    afficherImages();
  }

  form.addEventListener("submit", async e => {
    e.preventDefault();
    const titre = $("titre").value.trim();
    const categories = [...$("categories").querySelectorAll("input:checked")].map(b => b.value);
    if (!titre) return ecrire("Indiquez un titre.", "error");
    if (!edition.images.length) return ecrire("Ajoutez au moins une image.", "error");

    const btn = $("enregistrer");
    btn.disabled = true;
    try {
      // 1. Envoi des nouvelles images (grand format + miniature)
      const chemins = [];
      let n = 0;
      const nouvelles = edition.images.filter(im => im.fichier).length;
      for (const im of edition.images) {
        if (im.chemin) { chemins.push(im.chemin); continue; }
        ecrire(`Envoi des images… ${++n} / ${nouvelles}`);
        im.chemin = await envoyer(im.fichier);
        chemins.push(im.chemin);
      }

      // 2. Enregistrement du projet
      ecrire("Enregistrement…");
      const ligneDb = {
        titre,
        description: $("description").value.trim(),
        categories,
        images: chemins,
        cadrage: $("cadrage").value,
        publie: $("publie").checked,
        une: $("une").checked
      };
      const { error } = edition.id
        ? await sb.from("projets").update(ligneDb).eq("id", edition.id)
        : await sb.from("projets").insert(ligneDb);
      if (error) throw error;

      // 3. Images retirées : supprimées du stockage
      if (supprimees.length) await sb.storage.from(BUCKET).remove(supprimees.flatMap(c => [c, miniature(c)]));

      fermer();
      await charger();
      ecrire(ligneDb.publie ? "Projet enregistré : il est visible sur le site."
                            : "Projet enregistré comme brouillon (non visible sur le site).", "ok");
    } catch (err) {
      ecrire("Erreur : " + (err.message || err), "error");
    } finally {
      btn.disabled = false;
    }
  });

  async function effacer(p) {
    if (!confirm(`Supprimer définitivement « ${p.titre} » ?`)) return;
    ecrire("Suppression…");
    const { error } = await sb.from("projets").delete().eq("id", p.id);
    if (error) return ecrire("Erreur : " + error.message, "error");
    await sb.storage.from(BUCKET).remove(p.images.flatMap(c => [c, miniature(c)]));
    if (edition && edition.id === p.id) fermer();
    await charger();
    ecrire("Projet supprimé.", "ok");
  }

  /* ----- Images : réduction, conversion WebP et envoi ----- */
  async function envoyer(fichier) {
    const source = await createImageBitmap(fichier);
    const grand = await convertir(source, IMAGE_MAX);
    const petit = await convertir(source, MINI_MAX);
    source.close();
    const ext = grand.type === "image/webp" ? "webp" : "jpg"; // Safari ancien : pas d'encodage WebP
    // Rangées par mois : « 2026-11/xxxx.webp »
    const mois = new Date().toISOString().slice(0, 7);
    const nom = `${mois}/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    for (const [chemin, blob] of [[nom, grand], [miniature(nom), petit]]) {
      const { error } = await sb.storage.from(BUCKET).upload(chemin, blob, { contentType: blob.type, cacheControl: "31536000" });
      if (error) throw error;
    }
    return nom;
  }

  function convertir(source, max) {
    const r = Math.min(1, max / Math.max(source.width, source.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(source.width * r);
    canvas.height = Math.round(source.height * r);
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    return new Promise((ok, ko) =>
      canvas.toBlob(b => {
        if (!b) return ko(new Error("conversion de l'image impossible"));
        if (b.type === "image/webp") return ok(b);
        canvas.toBlob(j => (j ? ok(j) : ko(new Error("conversion impossible"))), "image/jpeg", QUALITE);
      }, "image/webp", QUALITE)
    );
  }

  demarrer();
})();
