/* =========================================================
   Comportements généraux : menu, en-tête, animations,
   formulaire de contact, année du pied de page.
   ========================================================= */
(() => {
  "use strict";

  /* ----- Menu mobile ----- */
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

  /* ----- Ombre de l'en-tête au défilement ----- */
  let scrolled = null;
  const onScroll = () => {
    const now = window.scrollY > 10;
    if (now !== scrolled) header.classList.toggle("is-scrolled", (scrolled = now));
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ----- Lien actif dans la navigation ----- */
  const navLinks = [...nav.querySelectorAll("ul a")];
  const sectionObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      navLinks.forEach(a =>
        a.classList.toggle("is-active", a.getAttribute("href") === "#" + entry.target.id)
      );
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  navLinks
    .map(a => document.querySelector(a.getAttribute("href")))
    .forEach(s => s && sectionObserver.observe(s));

  /* ----- Apparition progressive ----- */
  const revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  document.querySelectorAll(".reveal").forEach(el => revealObserver.observe(el));

  /* ----- Boutons « Demander un devis » : pré-remplit le type de projet ----- */
  const serviceSelect = document.getElementById("service");
  document.querySelectorAll("[data-service]").forEach(btn =>
    btn.addEventListener("click", () => { serviceSelect.value = btn.dataset.service; })
  );

  /* ----- Formulaire de contact → WhatsApp ----- */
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
    Site.whatsapp(`Bonjour, je suis ${nom}.\nProjet : ${service}\n\n${message}`);
    form.reset();
    status.textContent = "Votre message s'ouvrira dans WhatsApp, prêt à être envoyé.";
  });

  /* ----- Année du pied de page ----- */
  document.getElementById("year").textContent = new Date().getFullYear();
})();
