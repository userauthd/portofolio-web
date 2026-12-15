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

  /* ----- Sites des entreprises (page Entreprises) -----
     Adresse renseignée dans config.js → bouton « Visiter le site » */
  const sites = Site.config.sites || {};
  document.querySelectorAll("[data-site]").forEach(btn => {
    const url = sites[btn.dataset.site];
    if (!url) return;
    btn.href = url;
    btn.hidden = false;
    const status = document.querySelector(`[data-site-status="${btn.dataset.site}"]`);
    if (status) status.hidden = true;
  });

  /* ----- Formulaire de contact → WhatsApp ----- */
  const form = document.getElementById("contact-form");
  if (form) initContact(form);

  function initContact(form) {
  const status = document.getElementById("form-status");

  // « Demander un devis » (page Services) → contact.html?service=… pré-remplit le type de projet
  const demande = new URLSearchParams(location.search).get("service");
  if (demande && [...form.service.options].some(o => o.value === demande)) form.service.value = demande;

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
  }

  /* ----- Année du pied de page ----- */
  document.getElementById("year").textContent = new Date().getFullYear();

  /* ----- CV géré depuis l'admin (onglet « CV », table « reglages ») -----
     Pas de réglage ou base injoignable : le lien garde cv.pdf, le CV d'origine. */
  const liensCv = document.querySelectorAll('a[href="cv.pdf"]');
  const { url, cle } = Site.config.supabase || {};
  if (liensCv.length && url && cle) {
    fetch(`${url}/rest/v1/reglages?select=valeur&cle=eq.cv`, { headers: { apikey: cle } })
      .then(r => (r.ok ? r.json() : []))
      .then(([ligne]) => {
        const cv = ligne && ligne.valeur;
        if (!cv) return;
        if (cv.masque) liensCv.forEach(a => { a.hidden = true; });
        else if (cv.chemin) liensCv.forEach(a => { a.href = Site.imageEnLigne(cv.chemin); });
      })
      .catch(() => {});
  }
})();
