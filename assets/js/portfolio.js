/* =========================================================
   Réalisations : filtres, « Voir tous les projets »,
   visionneuse (lightbox) et galerie des modèles de cadres.
   ========================================================= */
(() => {
  "use strict";

  let projects = [...document.querySelectorAll(".project")];
  const lightbox = document.getElementById("lightbox");
  if (!lightbox) return; // page sans visionneuse

  /* ----- Filtres ----- */
  const filters = document.querySelectorAll(".filter");
  const showMoreBtn = document.getElementById("show-more");
  let currentFilter = "all";
  let expanded = false;

  // Le nombre limité de projets ne s'applique que sur la page Réalisations (avec filtres)
  function applyFilter() {
    if (!filters.length) return;
    let shown = 0;
    let matching = 0;
    projects.forEach(p => {
      const match = currentFilter === "all" || p.dataset.cat.split(" ").includes(currentFilter);
      if (match) matching++;
      const limited = currentFilter === "all" && !expanded && shown >= Site.config.projetsVisibles;
      p.hidden = !match || limited;
      if (!p.hidden) shown++;
    });
    const hiddenCount = matching - shown;
    if (!showMoreBtn) return;
    showMoreBtn.hidden = hiddenCount <= 0;
    showMoreBtn.textContent = `Voir tous les projets (+${hiddenCount})`;
  }

  filters.forEach(btn => {
    btn.addEventListener("click", () => {
      currentFilter = btn.dataset.filter;
      filters.forEach(b => {
        b.classList.toggle("is-active", b === btn);
        b.setAttribute("aria-pressed", String(b === btn));
      });
      applyFilter();
    });
  });

  if (showMoreBtn) showMoreBtn.addEventListener("click", () => {
    expanded = true;
    applyFilter();
  });

  // Badge « N images » + ouverture de la visionneuse
  function brancher(p) {
    const count = p.dataset.images.split("|").length;
    if (count > 1) {
      const badge = document.createElement("span");
      badge.className = "project-count";
      badge.textContent = `${count} images`;
      p.querySelector(".project-thumb").appendChild(badge);
    }
    p.querySelector(".project-thumb").addEventListener("click", () => openLightbox(p));
  }
  projects.forEach(brancher);

  applyFilter();

  // Image d'un projet : fichier de images/web/, ou chemin dans le stockage en ligne
  const srcImage = file => file.includes("/") ? Site.imageEnLigne(file) : "images/web/" + file;

  // Projets ajoutés depuis l'admin (voir projets-en-ligne.js) : placés en tête.
  // limite : nombre maximal de projets dans la grille (accueil).
  Site.ajouterProjets = (figures, limite) => {
    const grille = document.querySelector(".projects");
    if (!grille || !figures.length) return;
    grille.prepend(...figures);
    figures.forEach(brancher);
    projects = [...grille.querySelectorAll(".project")];
    if (limite) projects.splice(limite).forEach(p => p.remove());
    applyFilter();
  };

  /* ----- Visionneuse ----- */
  const lbImg = document.getElementById("lb-img");
  const lbCaption = document.getElementById("lb-caption");
  let slides = [];
  let current = 0;
  let lastFocus = null;

  // Toutes les images des projets visibles, ou d'un seul projet s'il est masqué par le filtre
  function buildSlides(only) {
    slides = [];
    (only ? [only] : projects.filter(p => !p.hidden)).forEach(p => {
      const images = p.dataset.images.split("|");
      const title = p.querySelector("h3").textContent;
      const cat = p.querySelector(".project-cat").textContent;
      images.forEach((file, i) => slides.push({
        project: p,
        src: srcImage(file),
        title,
        cat,
        alt: i === 0 ? p.querySelector("img").alt : `${title}, image ${i + 1}`,
        index: i + 1,
        total: images.length
      }));
    });
  }

  function showSlide() {
    const s = slides[current];
    lbImg.src = s.src;
    lbImg.alt = s.alt;
    const counter = s.total > 1 ? ` · ${s.index} / ${s.total}` : "";
    const titre = document.createElement("strong");
    const sous = document.createElement("span");
    titre.textContent = s.title;
    sous.textContent = s.cat + counter;
    lbCaption.replaceChildren(titre, sous);
    const next = slides[(current + 1) % slides.length]; // précharge l'image suivante
    if (next) new Image().src = next.src;
  }

  function openLightbox(project, startIndex = 0) {
    buildSlides(project.hidden ? project : null);
    current = Math.max(0, slides.findIndex(s => s.project === project && s.index === startIndex + 1));
    show();
  }

  function show() {
    lastFocus = document.activeElement;
    showSlide();
    lightbox.hidden = false;
    document.body.classList.add("no-scroll");
    lightbox.querySelector(".lb-close").focus();
  }

  function closeLightbox() {
    lightbox.hidden = true;
    lbImg.removeAttribute("src");
    document.body.classList.remove("no-scroll");
    if (lastFocus) lastFocus.focus();
  }

  function step(dir) {
    current = (current + dir + slides.length) % slides.length;
    showSlide();
  }

  // Galerie des modèles de cadres → visionneuse sur le modèle cliqué
  // (image grand format = miniature sans « -thumb »)
  // (le lien « Personnaliser » de chaque modèle est géré par configurateur.js)
  // Liste relue à chaque clic : les finitions ajoutées depuis l'admin arrivent après le chargement
  document.addEventListener("click", e => {
    const zoom = e.target.closest(".frame-zoom");
    if (!zoom) return;
    const frameItems = [...document.querySelectorAll(".frame-item")];
    slides = frameItems.map((b, k) => {
      const img = b.querySelector("img");
      return {
        src: img.getAttribute("src").replace("-thumb.", "."),
        alt: img.alt,
        title: "Cadres photo personnalisés",
        cat: b.querySelector(".frame-zoom span").textContent,
        index: k + 1,
        total: frameItems.length
      };
    });
    current = Math.max(0, frameItems.indexOf(zoom.closest(".frame-item")));
    show();
  });

  lightbox.querySelector(".lb-close").addEventListener("click", closeLightbox);
  lightbox.querySelector(".lb-prev").addEventListener("click", () => step(-1));
  lightbox.querySelector(".lb-next").addEventListener("click", () => step(1));
  lightbox.addEventListener("click", e => { if (e.target === lightbox) closeLightbox(); });

  document.addEventListener("keydown", e => {
    if (lightbox.hidden) return;
    if (e.key === "Escape") closeLightbox();
    if (e.key === "ArrowLeft") step(-1);
    if (e.key === "ArrowRight") step(1);
  });

  // Balayage tactile sur mobile
  let touchX = null;
  lightbox.addEventListener("touchstart", e => { touchX = e.touches[0].clientX; }, { passive: true });
  lightbox.addEventListener("touchend", e => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
    touchX = null;
  });
})();
