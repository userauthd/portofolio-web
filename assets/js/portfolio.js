/* =========================================================
   Réalisations : filtres, « Voir tous les projets »,
   visionneuse (lightbox) et galerie des modèles de cadres.
   ========================================================= */
(() => {
  "use strict";

  const projects = [...document.querySelectorAll(".project")];

  /* ----- Filtres ----- */
  const filters = document.querySelectorAll(".filter");
  const showMoreBtn = document.getElementById("show-more");
  let currentFilter = "all";
  let expanded = false;

  function applyFilter() {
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

  showMoreBtn.addEventListener("click", () => {
    expanded = true;
    applyFilter();
  });

  // Badge « N images » sur les projets qui en contiennent plusieurs
  projects.forEach(p => {
    const count = p.dataset.images.split("|").length;
    if (count > 1) {
      const badge = document.createElement("span");
      badge.className = "project-count";
      badge.textContent = `${count} images`;
      p.querySelector(".project-thumb").appendChild(badge);
    }
  });

  applyFilter();

  /* ----- Visionneuse ----- */
  const lightbox = document.getElementById("lightbox");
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
        src: "images/web/" + file,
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
    lbCaption.innerHTML = `<strong>${s.title}</strong><span>${s.cat}${counter}</span>`;
    const next = slides[(current + 1) % slides.length]; // précharge l'image suivante
    if (next) new Image().src = next.src;
  }

  function openLightbox(project, startIndex = 0) {
    buildSlides(project.hidden ? project : null);
    current = Math.max(0, slides.findIndex(s => s.project === project && s.index === startIndex + 1));
    lastFocus = document.activeElement;
    showSlide();
    lightbox.hidden = false;
    document.body.classList.add("no-scroll");
    lightbox.querySelector(".lb-close").focus();
  }

  function closeLightbox() {
    lightbox.hidden = true;
    lbImg.src = "";
    document.body.classList.remove("no-scroll");
    if (lastFocus) lastFocus.focus();
  }

  function step(dir) {
    current = (current + dir + slides.length) % slides.length;
    showSlide();
  }

  projects.forEach(p =>
    p.querySelector(".project-thumb").addEventListener("click", () => openLightbox(p))
  );

  // Galerie de la section « Cadres photo » → ouvre la visionneuse sur le bon modèle
  const framesProject = document.getElementById("projet-cadres");
  document.querySelectorAll(".frame-item").forEach(btn =>
    btn.addEventListener("click", () => openLightbox(framesProject, Number(btn.dataset.frameIndex)))
  );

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
