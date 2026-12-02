/* =========================================================
   Projets ajoutés depuis l'admin (base Supabase).
   Ils s'affichent en tête des réalisations ; sur l'accueil,
   seuls ceux marqués « à la une » apparaissent.
   Sans connexion internet, la page garde ses projets habituels.
   ========================================================= */
(() => {
  "use strict";

  const { url, cle } = Site.config.supabase || {};
  if (!url || !cle || !Site.ajouterProjets) return;

  const accueil = !document.querySelector(".filters");
  const filtre = accueil ? "&une=eq.true" : "";
  const libelles = Site.config.categories;

  const ctrl = new AbortController();
  setTimeout(() => ctrl.abort(), 8000);

  fetch(`${url}/rest/v1/projets?select=titre,description,categories,images,cadrage&publie=eq.true${filtre}&order=cree_le.desc`, {
    headers: { apikey: cle },
    signal: ctrl.signal
  })
    .then(r => (r.ok ? r.json() : []))
    .then(liste => {
      const figures = liste.filter(p => p.images && p.images.length).map(figure);
      Site.ajouterProjets(figures, accueil ? 6 : 0);
    })
    .catch(() => { /* hors ligne : on garde les projets de la page */ });

  // Même structure que les projets écrits dans realisations.html
  function figure(p) {
    const el = (tag, cls, txt) => {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (txt) e.textContent = txt;
      return e;
    };
    const fig = el("figure", "project");
    fig.dataset.cat = p.categories.join(" ");
    fig.dataset.images = p.images.join("|");

    const btn = el("button", "project-thumb" + (p.cadrage ? " " + p.cadrage : ""));
    btn.setAttribute("aria-label", "Voir : " + p.titre);
    const img = el("img");
    img.src = Site.imageEnLigne(p.images[0].replace(/(\.\w+)$/, "-thumb$1"));
    img.alt = p.titre;
    img.loading = "lazy";
    img.decoding = "async";
    btn.append(img);

    const cap = el("figcaption");
    cap.append(
      el("span", "project-cat", p.categories.map(c => libelles[c] || c).join(" · ")),
      el("h3", "", p.titre)
    );
    if (p.description) cap.append(el("p", "", p.description));
    fig.append(btn, cap);
    return fig;
  }
})();
