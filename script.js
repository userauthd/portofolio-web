// Numéro WhatsApp utilisé par le formulaire de contact
const WHATSAPP_NUMBER = "22893996008";

/* ===== Menu mobile ===== */
const header = document.querySelector(".site-header");
const navToggle = document.querySelector(".nav-toggle");
const nav = document.getElementById("nav");

navToggle.addEventListener("click", () => {
  const open = nav.classList.toggle("is-open");
  navToggle.setAttribute("aria-expanded", String(open));
  navToggle.setAttribute("aria-label", open ? "Fermer le menu" : "Ouvrir le menu");
});

nav.querySelectorAll("a").forEach(link =>
  link.addEventListener("click", () => {
    nav.classList.remove("is-open");
    navToggle.setAttribute("aria-expanded", "false");
  })
);

/* ===== Ombre de l'en-tête au défilement ===== */
const onScroll = () => header.classList.toggle("is-scrolled", window.scrollY > 10);
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

/* ===== Lien actif dans la navigation ===== */
const navLinks = [...nav.querySelectorAll("ul a")];
const sections = navLinks.map(a => document.querySelector(a.getAttribute("href")));
const sectionObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    navLinks.forEach(a =>
      a.classList.toggle("is-active", a.getAttribute("href") === "#" + entry.target.id)
    );
  });
}, { rootMargin: "-45% 0px -50% 0px" });
sections.forEach(s => s && sectionObserver.observe(s));

/* ===== Apparition progressive ===== */
const revealObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add("is-visible");
      revealObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.12 });
document.querySelectorAll(".reveal").forEach(el => revealObserver.observe(el));

/* ===== Filtres des réalisations ===== */
const filters = document.querySelectorAll(".filter");
const projects = [...document.querySelectorAll(".project")];
const showMoreBtn = document.getElementById("show-more");
const INITIAL_COUNT = 9; // nombre de projets affichés avant « Voir tous les projets »
let currentFilter = "all";
let expanded = false;

function applyFilter() {
  let shown = 0;
  let matching = 0;
  projects.forEach(p => {
    const match = currentFilter === "all" || p.dataset.cat.split(" ").includes(currentFilter);
    if (match) matching++;
    const limited = currentFilter === "all" && !expanded && shown >= INITIAL_COUNT;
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

/* ===== Visionneuse (lightbox) ===== */
const lightbox = document.getElementById("lightbox");
const lbImg = document.getElementById("lb-img");
const lbCaption = document.getElementById("lb-caption");
let slides = [];
let current = 0;
let lastFocus = null;

// Liste à plat de toutes les images des projets visibles
function buildSlides() {
  slides = [];
  projects.filter(p => !p.hidden).forEach(p => {
    const images = p.dataset.images.split("|");
    images.forEach((file, i) => slides.push({
      project: p,
      src: "images/web/" + file,
      title: p.querySelector("h3").textContent,
      cat: p.querySelector(".project-cat").textContent,
      alt: i === 0 ? p.querySelector("img").alt : `${p.querySelector("h3").textContent}, image ${i + 1}`,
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
  // Précharge l'image suivante
  const next = slides[(current + 1) % slides.length];
  if (next) new Image().src = next.src;
}

function openLightbox(project) {
  buildSlides();
  current = slides.findIndex(s => s.project === project);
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

/* ===== Boutons « Demander un devis » : pré-remplit le type de projet ===== */
document.querySelectorAll("[data-service]").forEach(btn => {
  btn.addEventListener("click", () => {
    document.getElementById("service").value = btn.dataset.service;
  });
});

/* ===== Formulaire de contact → WhatsApp ===== */
const form = document.getElementById("contact-form");
const status = document.getElementById("form-status");

form.addEventListener("submit", e => {
  e.preventDefault();
  const nom = form.nom.value.trim();
  const service = form.service.value;
  const message = form.message.value.trim();

  form.querySelectorAll(".field").forEach(f => f.classList.remove("has-error"));
  const missing = [];
  if (!nom) missing.push(form.nom);
  if (!message) missing.push(form.message);

  if (missing.length) {
    missing.forEach(input => input.closest(".field").classList.add("has-error"));
    missing[0].focus();
    status.textContent = "Merci de renseigner votre nom et votre message.";
    status.classList.add("is-error");
    return;
  }

  status.classList.remove("is-error");
  status.textContent = "Ouverture de WhatsApp…";

  const text = `Bonjour, je suis ${nom}.\nProjet : ${service}\n\n${message}`;
  window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  form.reset();
  status.textContent = "Votre message s'ouvrira dans WhatsApp, prêt à être envoyé.";
});

/* ===== Année du pied de page ===== */
document.getElementById("year").textContent = new Date().getFullYear();
