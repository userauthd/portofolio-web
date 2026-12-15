/* =========================================================
   Configurateur de cadre photo
   ---------------------------------------------------------
   Pour rester fluide, même sur un petit téléphone :
   - chaque photo est réduite dès son chargement (Site.config.cadres.photoMax) ;
   - le recadrage et le zoom ne font que déplacer l'image (transform),
     le cadre n'est jamais redessiné pendant un glisser ;
   - les mises à jour sont regroupées à une par image affichée
     (requestAnimationFrame) et ne touchent que ce qui a changé.
   Collage : jusqu'à 4 cases, chacune avec sa photo, son zoom et son recadrage.
   La case « active » (entourée) est celle que règlent le bouton photo et le zoom.
   ========================================================= */
(() => {
  "use strict";

  const form = document.getElementById("cfg-form");
  if (!form) return;

  const C = Site.config.cadres;
  const $ = id => document.getElementById(id);

  const el = {
    frame: $("cfg-frame"),
    photos: $("cfg-photos"),
    file: $("cfg-file"),
    fileLabel: $("cfg-file-label"),
    upload: form.querySelector(".cfg-upload"),
    slotHelp: $("cfg-slot-help"),
    zoomWrap: $("cfg-zoom-wrap"),
    zoom: $("cfg-zoom"),
    fit: $("cfg-fit"),
    title: $("cfg-title"),
    sub: $("cfg-sub"),
    caption: $("cfg-caption"),
    titleOut: $("cfg-title-out"),
    subOut: $("cfg-sub-out"),
    custom: $("cfg-custom"),
    customWrap: $("cfg-custom-wrap"),
    customOk: $("cfg-custom-ok"),
    qty: $("cfg-qty"),
    price: $("cfg-price"),
    status: $("cfg-status"),
    download: $("cfg-download"),
    reset: $("cfg-reset"),
    submit: form.querySelector('button[type="submit"]'),
    send: $("cfg-send"),
    sendText: $("cfg-send-text"),
    share: $("cfg-share"),
    copy: $("cfg-copy"),
    save: $("cfg-save")
  };

  /* ----- Polices : une option par entrée de POLICES (cadre-rendu.js), nom écrit dans sa police ----- */
  const POLICES = Site.polices;
  (() => {
    const boite = $("cfg-fonts");
    const modele = boite.querySelector("label");
    boite.replaceChildren(...Object.entries(POLICES).map(([cle, p]) => {
      const lab = modele.cloneNode(true);
      const input = lab.querySelector("input"), span = lab.querySelector("span");
      input.value = cle;
      input.checked = cle === "serif";
      span.textContent = p.nom;
      span.style.font = Site.fonte({ ...p.titre, style: "normal" }, 16);
      span.style.fontSize = p.titre.doux ? "1.3rem" : "1rem";
      return lab;
    }));
  })();

  // Aperçu : variables CSS lues par .cfg-title / .cfg-sub (cadres.css)
  function appliquerPolice(cle) {
    const { titre: t, sous: s } = Site.police(cle);
    const st = el.frame.style;
    st.setProperty("--t-font", Site.fonte(t, 16));
    st.setProperty("--t-taille", t.taille);
    st.setProperty("--t-espace", `${(t.espace || 0) / t.taille}em`);
    st.setProperty("--t-casse", t.maj ? "uppercase" : "none");
    st.setProperty("--t-couleur", t.doux ? "var(--ink-soft)" : "var(--ink)");
    st.setProperty("--s-font", Site.fonte(s, 16));
    st.setProperty("--s-taille", s.taille);
    st.setProperty("--s-espace", `${(s.espace || 0) / s.taille}em`);
    st.setProperty("--s-casse", s.maj ? "uppercase" : "none");
  }

  /* ----- Cases photo ----- */
  const MAX_CASES = 4;
  const modeleCase = el.photos.querySelector(".cfg-photo");
  const cases = [];
  for (let i = 0; i < MAX_CASES; i++) {
    const node = i ? modeleCase.cloneNode(true) : modeleCase;
    if (i) el.photos.append(node);
    cases.push({
      i,
      el: node,
      img: node.querySelector("img"),
      ph: node.querySelector(".cfg-placeholder"),
      phText: node.querySelector(".cfg-placeholder span"),
      // file = photo originale (pleine qualité)
      photo: { ok: false, w: 0, h: 0, url: null, file: null },
      // zoom 1 = la photo remplit la case ; zMin = la photo entière est visible (marges blanches)
      view: { zoom: 1, zMin: 1, entiere: false, px: .5, py: .5, boxW: 0, boxH: 0, baseW: 0, baseH: 0 }
    });
  }
  let active = cases[0];

  /* ----- État ----- */
  let last = {}; // dernières valeurs appliquées, pour ne toucher qu'à ce qui change
  let customSize = null; // format sur mesure validé : [largeur, hauteur] en cm

  const val = name => form.querySelector(`input[name="${name}"]:checked`).value;
  const check = (name, value) => {
    const r = form.querySelector(`input[name="${name}"][value="${value}"]`);
    if (r) r.checked = true;
  };
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const qty = () => clamp(parseInt(el.qty.value, 10) || 1, 1, 50);
  const fcfa = n => n.toLocaleString("fr-FR").replace(/\s/g, " ") + " FCFA";
  const nbCases = () => Number(val("layout"));
  const visibles = () => cases.slice(0, nbCases());
  const remplies = () => visibles().filter(c => c.photo.ok);
  const complet = () => remplies().length === nbCases();

  function ratio() {
    let [w, h] = val("format") === "custom" && customSize
      ? [Math.min(...customSize), Math.max(...customSize)]
      : C.formats[val("format")].ratio;
    return val("orient") === "landscape" ? [h, w] : [w, h];
  }

  const cm = n => String(n).replace(".", ",");

  // Lit « 60 × 80 », « 60x80 cm », « 45,5 * 60 »… → [60, 80] (ou null si invalide)
  function parseSize(text) {
    const m = text.replace(/,/g, ".").match(/(\d+(?:\.\d+)?)\s*(?:cm)?\s*[x×*X\/]\s*(\d+(?:\.\d+)?)/);
    if (!m) return null;
    const w = parseFloat(m[1]), h = parseFloat(m[2]);
    return w >= 10 && h >= 10 && w <= 300 && h <= 300 ? [w, h] : null;
  }

  /* ----- Petits effets visuels ----- */
  const replay = (node, cls) => {
    node.classList.remove(cls);
    node.getBoundingClientRect(); // relance l'animation
    node.classList.add(cls);
  };
  const ICON_OK = '<svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/></svg>';
  const SPINNER = '<span class="spinner" aria-hidden="true"></span>';
  const restore = btn => {
    clearTimeout(btn._timer);
    if (btn.dataset.html) btn.innerHTML = btn.dataset.html;
    btn.classList.remove("is-loading", "is-success");
  };
  const flash = (btn, html, cls, ms) => {
    if (!btn.dataset.html) btn.dataset.html = btn.innerHTML;
    clearTimeout(btn._timer);
    btn.innerHTML = html;
    btn.classList.remove("is-loading", "is-success");
    if (cls) btn.classList.add(cls);
    if (ms) btn._timer = setTimeout(() => restore(btn), ms);
  };
  const setStatus = (msg, error = false) => {
    el.status.textContent = msg;
    el.status.classList.toggle("is-error", error);
  };
  const nextFrame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r)));

  /* ----- Rendu de l'aperçu (uniquement ce qui a changé) ----- */
  function renderOptions() {
    const r = ratio().join(" / ");
    const next = {
      ratio: r, finish: val("finish"), mat: val("mat"), font: val("font"), orient: val("orient"),
      ink: val("ink"), textpos: val("textpos"), layout: val("layout"),
      customHidden: val("format") !== "custom"
    };
    if (next.ratio !== last.ratio) el.frame.style.setProperty("--ratio", r);
    for (const k of ["finish", "mat", "font", "orient", "ink", "textpos", "layout"])
      if (next[k] !== last[k]) el.frame.dataset[k] = next[k];
    if (next.font !== last.font) appliquerPolice(next.font);
    if (next.customHidden !== last.customHidden) el.customWrap.hidden = next.customHidden;
    // Finitions ajoutées depuis l'admin : moulure dessinée à la taille du cadre (finitions-en-ligne.js)
    if (Site.finitionApercu && (next.finish !== last.finish || next.ratio !== last.ratio || next.orient !== last.orient))
      Site.finitionApercu(next.finish);
    const layoutChange = next.layout !== last.layout || next.orient !== last.orient;
    Object.assign(last, next);
    if (layoutChange) renderLayout();
  }

  function renderCaption() {
    const t = el.title.value.trim(), s = el.sub.value.trim();
    if (t !== last.t) el.titleOut.textContent = t;
    if (s !== last.s) { el.subOut.textContent = s; el.subOut.hidden = !s; }
    const empty = !t && !s;
    if (empty !== last.empty) el.caption.hidden = empty;
    Object.assign(last, { t, s, empty });
  }

  function renderPrice() {
    const p = C.prix[val("format")], n = qty();
    const txt = p
      ? `À partir de ${fcfa(p * n)}${n > 1 ? ` (${n} cadres)` : ""}`
      : `Sur devis · dès ${fcfa(C.prixMinimum)}`;
    if (txt === el.price.textContent) return;
    el.price.textContent = txt;
    if (last.priceReady) replay(el.price, "is-bump");
    last.priceReady = true;
  }

  /* ----- Mise en page : position des cases (même calcul que le téléchargement) ----- */
  function renderLayout() {
    const n = nbCases();
    const W = el.photos.clientWidth, H = el.photos.clientHeight;
    const rects = W && H ? Site.casesCollage(n, W, H, val("orient") === "portrait") : [];
    cases.forEach((c, i) => {
      const visible = i < n;
      c.el.hidden = !visible;
      c.phText.textContent = n > 1 ? `Photo ${i + 1}` : "Ajoutez votre photo";
      if (!visible || !rects[i]) return;
      const r = rects[i];
      const st = c.el.style;
      st.left = r.x + "px"; st.top = r.y + "px";
      st.width = r.w + "px"; st.height = r.h + "px";
      if (Math.abs(c.view.boxW - r.w) > .5 || Math.abs(c.view.boxH - r.h) > .5) {
        c.view.boxW = r.w;
        c.view.boxH = r.h;
        sizeImage(c);
        placeImage(c);
      }
    });
    // La case active doit rester visible
    if (active.i >= n) select(cases[0]);
    else renderActive();
  }

  // La zone photo change de taille (format, orientation, texte, écran) → on replace les cases
  new ResizeObserver(renderLayout).observe(el.photos);

  /* ----- Case active : bouton photo, zoom, aide ----- */
  function select(c) {
    active = c;
    renderActive();
  }

  function renderActive() {
    const multi = nbCases() > 1;
    cases.forEach(c => c.el.classList.toggle("is-active", c === active));
    el.slotHelp.hidden = !multi;
    const p = active.photo;
    el.fileLabel.textContent = multi
      ? `${p.ok ? "Changer" : "Ajouter"} la photo ${active.i + 1}`
      : p.ok ? p.file.name : "Choisir une photo";
    el.upload.classList.toggle("is-done", p.ok && (!multi || complet()));
    el.zoomWrap.hidden = !p.ok;
    if (p.ok) {
      el.zoom.min = active.view.zMin;
      el.zoom.value = active.view.zoom;
      el.fit.hidden = active.view.zMin > .995;
      renderFit(active);
    }
    el.download.classList.toggle("is-disabled", !complet());
  }

  function renderFit(c) {
    if (c !== active) return;
    el.fit.setAttribute("aria-pressed", String(c.view.entiere));
    el.fit.textContent = c.view.entiere ? "Remplir la zone" : "Photo entière";
  }

  /* ----- Taille, zoom et position d'une photo dans sa case ----- */
  // Taille de base de l'image (elle « couvre » la case) : seulement si la case change
  function sizeImage(c) {
    const { photo, view } = c;
    if (!photo.ok || !view.boxW) return;
    const k = Math.max(view.boxW / photo.w, view.boxH / photo.h);
    view.baseW = photo.w * k;
    view.baseH = photo.h * k;
    c.img.style.width = view.baseW + "px";
    c.img.style.height = view.baseH + "px";
    // La case change (texte effacé, format…) : le dézoom maximal montre toujours la photo entière
    view.zMin = Math.floor(Math.min(view.boxW / view.baseW, view.boxH / view.baseH) * 1000) / 1000;
    if (view.entiere || view.zoom < view.zMin) setZoom(c, view.zMin);
    if (c === active) {
      el.zoom.min = view.zMin;
      el.fit.hidden = view.zMin > .995; // photo déjà entière à zoom 1
    }
  }

  function setZoom(c, z) {
    const view = c.view;
    view.zoom = z;
    view.entiere = view.zMin < .995 && z <= view.zMin + .001; // seulement si un dézoom est possible
    if (c === active) el.zoom.value = z;
    renderFit(c);
  }

  // Position et zoom : un simple transform, très léger pour le navigateur
  function placeImage(c) {
    const { photo, view } = c;
    if (!photo.ok) return;
    const z = view.zoom;
    const tx = (view.boxW - view.baseW * z) * view.px;
    const ty = (view.boxH - view.baseH * z) * view.py;
    c.img.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${z})`;
  }

  // Regroupe toutes les demandes en une seule mise à jour par image
  let pending = null;
  const drag = { active: false, c: null, x: 0, y: 0, dx: 0, dy: 0 };
  function schedule(c) {
    if (pending) return;
    pending = requestAnimationFrame(() => {
      pending = null;
      const view = c.view;
      if (drag.dx || drag.dy) {
        const overW = view.boxW - view.baseW * view.zoom; // ≤ 0
        const overH = view.boxH - view.baseH * view.zoom;
        // la photo se déplace aussi quand elle est plus petite que la case
        if (Math.abs(overW) > 0.5) view.px = clamp((overW * view.px + drag.dx) / overW, 0, 1);
        if (Math.abs(overH) > 0.5) view.py = clamp((overH * view.py + drag.dy) / overH, 0, 1);
        drag.dx = drag.dy = 0;
      }
      placeImage(c);
    });
  }

  /* ----- Événements du formulaire ----- */
  form.addEventListener("change", e => {
    if (e.target.type !== "radio") return;
    renderOptions();
    renderPrice();
    if (e.target.name === "format" && e.target.value === "custom" && !customSize) el.custom.focus();
    if (e.target.name === "layout" && nbCases() > 1 && !complet()) {
      // Sélectionne la première case vide pour enchaîner les ajouts
      select(visibles().find(c => !c.photo.ok));
      setStatus(`Mise en page ${C.libelles.layout[nbCases()].toLowerCase()} : ajoutez vos photos.`);
    }
  });
  el.title.addEventListener("input", renderCaption);

  /* ----- Format sur mesure : bouton « Valider » ----- */
  function validateCustom() {
    const size = parseSize(el.custom.value);
    el.custom.classList.toggle("is-valid", !!size);
    el.custom.classList.toggle("is-invalid", !size);
    if (!size) {
      replay(el.customOk, "is-shake");
      setStatus(el.custom.value.trim()
        ? "Dimensions non reconnues. Écrivez largeur × hauteur en cm (de 10 à 300), ex. 60 × 80."
        : "Indiquez vos dimensions, ex. 60 × 80.", true);
      el.custom.focus();
      return false;
    }
    customSize = size;
    // L'orientation suit les dimensions saisies
    check("orient", size[0] > size[1] ? "landscape" : "portrait");
    renderOptions();
    flash(el.customOk, ICON_OK + " Validé", "is-success", 1800);
    setStatus(`Format ${cm(size[0])} × ${cm(size[1])} cm appliqué à l'aperçu.`);
    return true;
  }
  el.customOk.addEventListener("click", validateCustom);
  el.custom.addEventListener("keydown", e => {
    if (e.key === "Enter") { e.preventDefault(); validateCustom(); } // Entrée valide au lieu d'envoyer la commande
  });
  el.custom.addEventListener("input", () => el.custom.classList.remove("is-valid", "is-invalid"));
  el.sub.addEventListener("input", renderCaption);
  el.qty.addEventListener("input", renderPrice);
  el.zoom.addEventListener("input", () => { setZoom(active, Number(el.zoom.value)); schedule(active); });
  el.fit.addEventListener("click", () => {
    setZoom(active, active.view.entiere ? 1 : active.view.zMin);
    active.view.px = active.view.py = .5;
    schedule(active);
  });

  /* ----- Cases : sélection et recadrage au glisser (souris et doigt) ----- */
  cases.forEach(c => {
    // Case vide : le libellé ouvre le choix de fichier, pour cette case
    c.ph.addEventListener("click", () => select(c));
    c.el.addEventListener("pointerdown", e => {
      if (c !== active) select(c);
      if (!c.photo.ok) return;
      Object.assign(drag, { active: true, c, x: e.clientX, y: e.clientY, dx: 0, dy: 0 });
      c.el.setPointerCapture(e.pointerId);
      c.el.classList.add("is-dragging");
    });
    c.el.addEventListener("pointermove", e => {
      if (!drag.active || drag.c !== c) return;
      drag.dx += e.clientX - drag.x;
      drag.dy += e.clientY - drag.y;
      drag.x = e.clientX;
      drag.y = e.clientY;
      schedule(c);
    });
    const endDrag = () => { drag.active = false; c.el.classList.remove("is-dragging"); };
    c.el.addEventListener("pointerup", endDrag);
    c.el.addEventListener("pointercancel", endDrag);
  });

  /* ----- Chargement des photos (réduites pour rester fluides) ----- */
  async function preparePhoto(file) {
    const srcUrl = URL.createObjectURL(file);
    try {
      const im = new Image();
      im.src = srcUrl;
      await im.decode();
      const scale = Math.min(1, C.photoMax / Math.max(im.naturalWidth, im.naturalHeight));
      if (scale === 1) return { url: srcUrl, w: im.naturalWidth, h: im.naturalHeight };

      const w = Math.round(im.naturalWidth * scale), h = Math.round(im.naturalHeight * scale);
      const cv = document.createElement("canvas");
      cv.width = w; cv.height = h;
      const ctx = cv.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(im, 0, 0, w, h);
      const blob = await new Promise(r => cv.toBlob(r, "image/jpeg", .9));
      URL.revokeObjectURL(srcUrl);
      return { url: URL.createObjectURL(blob), w, h };
    } catch (err) {
      URL.revokeObjectURL(srcUrl);
      throw err;
    }
  }

  function clearCase(c) {
    if (c.photo.url) URL.revokeObjectURL(c.photo.url);
    Object.assign(c.photo, { ok: false, w: 0, h: 0, url: null, file: null });
    Object.assign(c.view, { zoom: 1, zMin: 1, entiere: false, px: .5, py: .5 });
    c.img.removeAttribute("src");
    c.img.removeAttribute("style");
    c.img.hidden = true;
    c.ph.hidden = false;
    c.el.classList.remove("has-img");
  }

  async function chargerDans(c, file) {
    const p = await preparePhoto(file);
    clearCase(c);
    Object.assign(c.photo, { ok: true, ...p, file });
    c.img.src = p.url;
    await c.img.decode().catch(() => {});
    c.img.hidden = false;
    c.ph.hidden = true;
    c.el.classList.add("has-img");
    sizeImage(c);
    placeImage(c);
  }

  el.file.addEventListener("change", async () => {
    const files = [...el.file.files];
    el.file.value = ""; // permet de rechoisir la même photo plus tard
    if (!files.length) return;
    const images = files.filter(f => f.type.startsWith("image/"));
    if (!images.length) {
      setStatus("Ce fichier n'est pas une image. Choisissez une photo JPG ou PNG.", true);
      return;
    }
    // Plusieurs photos choisies avec « 1 photo » : on passe au collage correspondant
    if (images.length > 1 && nbCases() === 1) {
      check("layout", String(Math.min(images.length, MAX_CASES)));
      renderOptions();
    }
    // Ordre de remplissage : la case active, puis les cases vides suivantes
    const n = nbCases();
    const cibles = [active];
    for (let k = 1; k < n && cibles.length < images.length; k++) {
      const c = cases[(active.i + k) % n];
      if (!c.photo.ok) cibles.push(c);
    }

    setStatus(images.length > 1 ? "Préparation des photos…" : "Préparation de la photo…");
    let erreurs = 0;
    for (let k = 0; k < cibles.length; k++) {
      try { await chargerDans(cibles[k], images[k]); }
      catch { erreurs++; }
    }
    const ignorees = images.length - cibles.length;
    const vide = visibles().find(c => !c.photo.ok);
    select(vide && cibles.length > 1 ? vide : cibles[cibles.length - 1]);
    replay(el.frame, "is-refresh");

    if (erreurs === cibles.length) {
      setStatus("Impossible de lire cette photo. Essayez une image JPG ou PNG.", true);
    } else if (erreurs) {
      setStatus(`${erreurs} photo(s) n'ont pas pu être lues. Essayez des images JPG ou PNG.`, true);
    } else if (vide) {
      setStatus(`Photo ajoutée. Il reste ${visibles().filter(c => !c.photo.ok).length} case(s) à remplir : touchez une case vide dans l'aperçu.`);
    } else {
      setStatus((n > 1 ? "Photos ajoutées." : "Photo ajoutée.") + " Faites-les glisser pour les recadrer."
        + (ignorees > 0 ? ` (${ignorees} photo(s) en trop non utilisée(s).)` : ""));
    }
  });

  /* ----- Modèles de la galerie (« Personnaliser ») ----- */
  function appliquerModele(cle, annoncer = true) {
    const m = C.modeles && C.modeles[cle];
    if (!m) return false;
    for (const k of ["finish", "mat", "font", "ink", "textpos", "layout", "orient"]) if (m[k]) check(k, m[k]);
    // Le format sur mesure garde ses dimensions : l'orientation suit le modèle
    el.title.value = m.title || "";
    el.sub.value = m.sub || "";
    renderOptions();
    renderCaption();
    renderPrice();
    if (!complet()) select(visibles().find(c => !c.photo.ok));
    replay(el.frame, "is-refresh");
    if (annoncer) setStatus(`Modèle « ${m.nom} » appliqué. Ajoutez ${nbCases() > 1 ? "vos photos" : "votre photo"} et modifiez le texte à votre goût.`);
    return true;
  }

  // Finition ajoutée depuis l'admin (carte créée par finitions-en-ligne.js) : seule la finition change
  function appliquerFinition(cle) {
    const radio = form.querySelector(`input[name="finish"][value="${cle}"]`);
    if (!radio) return false;
    radio.checked = true;
    renderOptions();
    replay(el.frame, "is-refresh");
    setStatus(`Finition « ${C.libelles.finish[cle]} » appliquée. Ajoutez votre photo et votre texte.`);
    return true;
  }

  document.addEventListener("click", e => {
    const lien = e.target.closest("a[data-modele], a[data-finition]");
    if (!lien) return;
    const ok = lien.dataset.modele ? appliquerModele(lien.dataset.modele) : appliquerFinition(lien.dataset.finition);
    if (!ok) return;
    e.preventDefault();
    hideSend();
    $("configurateur").scrollIntoView({ behavior: "smooth", block: "start" });
  });

  /* ----- Actualiser ----- */
  const resetIcon = el.reset.querySelector("svg");
  el.reset.addEventListener("click", () => replay(resetIcon, "is-spin"));
  form.addEventListener("reset", () => {
    // Le navigateur remet les champs à leur valeur d'origine juste après cet événement
    setTimeout(() => {
      cases.forEach(clearCase);
      el.zoom.min = 1;
      el.zoom.value = 1;
      customSize = null;
      el.custom.classList.remove("is-valid", "is-invalid");
      restore(el.customOk);
      restore(el.download);
      hideSend();
      renderOptions();
      renderCaption();
      renderPrice();
      select(cases[0]);
      setStatus("");
    });
  });

  /* ----- Image du cadre (utilisée par « Télécharger » et par l'étape 2) ----- */
  async function renderFrame() {
    const css = getComputedStyle(el.frame);
    const encre = getComputedStyle(el.caption); // couleur choisie (ou blanche sur les photos)
    return Site.dessinerCadre({
      finish: val("finish"),
      font: val("font"),
      ratio: ratio(),
      colors: {
        matBg: css.getPropertyValue("--mat-bg").trim(),
        ink: encre.getPropertyValue("--ink").trim(),
        inkSoft: encre.getPropertyValue("--ink-soft").trim()
      },
      title: el.title.value,
      sub: el.sub.value,
      textPos: val("textpos"),
      layout: nbCases(),
      cases: visibles().map(c => c.photo.ok
        ? { img: c.img, zoom: c.view.zoom, px: c.view.px, py: c.view.py }
        : null),
      taille: C.exportTaille
    });
  }
  const toBlob = (canvas, type, q) => new Promise(r => canvas.toBlob(r, type, q));

  function downloadBlob(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  // Signale les cases encore vides (et sélectionne la première)
  function signalerVides() {
    const vides = visibles().filter(c => !c.photo.ok);
    if (!vides.length) return false;
    select(vides[0]);
    vides.forEach(c => replay(c.el, "is-refresh"));
    replay(el.upload, "is-attention");
    return true;
  }

  /* ----- Télécharger l'image du cadre ----- */
  el.download.addEventListener("click", async () => {
    if (el.download.classList.contains("is-loading")) return;
    if (!complet()) {
      const n = nbCases(), manque = n - remplies().length;
      setStatus(n > 1
        ? `Ajoutez encore ${manque} photo(s) pour compléter votre collage avant de le télécharger.`
        : "Ajoutez d'abord votre photo pour télécharger votre cadre.", true);
      replay(el.download, "is-shake");
      signalerVides();
      return;
    }
    flash(el.download, SPINNER + " Préparation…", "is-loading");
    setStatus("Préparation de l'image en haute définition…");
    await nextFrame(); // laisse le temps d'afficher le chargement
    try {
      downloadBlob(await toBlob(await renderFrame(), "image/jpeg", .92), "mon-cadre-personnalise.jpg");
      flash(el.download, ICON_OK + " Téléchargé !", "is-success", 2500);
      setStatus("Image téléchargée. Vous pouvez l'envoyer avec votre commande WhatsApp.");
    } catch {
      restore(el.download);
      replay(el.download, "is-shake");
      setStatus("Le téléchargement a échoué. Réessayez ou faites une capture d'écran.", true);
    }
  });

  /* ----- Commander sur WhatsApp ----- */
  form.addEventListener("submit", e => {
    e.preventDefault();
    const L = C.libelles;
    const format = val("format");
    if (format === "custom" && !validateCustom()) return;
    const formatTxt = format === "custom"
      ? `Sur mesure (${cm(customSize[0])} × ${cm(customSize[1])} cm)`
      : C.formats[format].label;
    const n = nbCases();
    const t = el.title.value.trim(), s = el.sub.value.trim();
    const position = n > 1 ? L.textpos[val("textpos")].replace("la photo", "les photos") : L.textpos[val("textpos")];
    const nbPhotos = n > 1 ? "mes photos" : "ma photo";
    const lignes = [
      "Bonjour, je souhaite commander un cadre photo personnalisé :",
      `• Mise en page : ${L.layout[n]}`,
      `• Finition : ${L.finish[val("finish")]}`,
      `• Passe-partout : ${L.mat[val("mat")]}`,
      `• Format : ${formatTxt}, ${L.orient[val("orient")]}`,
      ...(t || s
        ? [
            `• Texte : « ${[t, s].filter(Boolean).join(" / ")} »`,
            `• Style d'écriture : ${Site.police(val("font")).nom}, couleur ${L.ink[val("ink")].toLowerCase()}, ${position}`
          ]
        : ["• Texte : aucun"]),
      `• Quantité : ${qty()}`,
      `• Prix indicatif : ${el.price.textContent}`,
      "",
      complet()
        ? `Je vous envoie l'image de mon cadre et ${nbPhotos} juste après ce message.`
        : `Je vous envoie ${nbPhotos} juste après ce message.`
    ];
    flash(el.submit, SPINNER + " Ouverture de WhatsApp…", "is-loading");
    Site.whatsapp(lignes.join("\n"));
    setTimeout(() => flash(el.submit, ICON_OK + " Message ouvert dans WhatsApp", "is-success", 3000), 700);
    setStatus("");
    showSend();
  });

  /* ----- Étape 2 : envoyer l'image ----------------------------------------
     Un lien WhatsApp ne peut contenir que du texte. On propose donc :
     - sur téléphone : le partage natif (image du cadre + photos originales) ;
     - sur ordinateur : copier l'image pour la coller dans WhatsApp Web ;
     - partout : télécharger l'image.
     L'image est préparée à l'avance pour que le partage parte au premier clic. */
  let ready = null; // { frame: File, png: Blob }
  const numero = (n => `+${n.slice(0, 3)} ${n.slice(3).replace(/(\d{2})(?=\d)/g, "$1 ")}`)(Site.config.whatsapp);

  function hideSend() {
    el.send.hidden = true;
    ready = null;
  }

  async function showSend() {
    ready = null;
    el.send.hidden = false;
    [el.share, el.copy, el.save].forEach(b => { restore(b); b.hidden = true; });

    if (!remplies().length) {
      el.sendText.innerHTML = "Vous n'avez pas ajouté de photo : envoyez-la directement dans la conversation WhatsApp qui vient de s'ouvrir.";
      return;
    }
    if (!complet()) {
      el.sendText.innerHTML = "Votre collage n'est pas complet : envoyez directement vos photos dans la conversation WhatsApp qui vient de s'ouvrir, ou ajoutez les photos manquantes puis commandez à nouveau.";
      return;
    }
    el.sendText.textContent = "Préparation de l'image…";
    el.send.scrollIntoView({ behavior: "smooth", block: "nearest" });

    try {
      const canvas = await renderFrame();
      const [jpg, png] = await Promise.all([toBlob(canvas, "image/jpeg", .92), toBlob(canvas, "image/png")]);
      const frame = new File([jpg], "mon-cadre-personnalise.jpg", { type: "image/jpeg" });
      ready = { frame, png };

      const touch = matchMedia("(pointer: coarse)").matches; // téléphone / tablette
      const canShareFiles = !!(navigator.canShare && navigator.canShare({ files: [frame] }));
      const canCopy = !!(navigator.clipboard && window.ClipboardItem);
      // Téléphone : partage natif. Ordinateur : copier-coller (plus fiable avec WhatsApp Web).
      const canShare = canShareFiles && (touch || !canCopy);
      const contact = `<strong>Koukoudéyi SOLIZAMO (${numero})</strong>`;
      const originales = nbCases() > 1 ? "Vos photos originales sont jointes aussi" : "Votre photo originale est jointe aussi";

      if (canShare) {
        el.share.hidden = false;
        el.sendText.innerHTML = `Appuyez sur « Partager », choisissez <strong>WhatsApp</strong> puis la conversation avec ${contact} qui vient de s'ouvrir. ${originales}, pour une impression bien nette.`;
      } else if (canCopy) {
        el.copy.hidden = false;
        el.sendText.innerHTML = `Cliquez sur « Copier l'image », puis collez-la (<strong>Ctrl + V</strong>) dans la conversation WhatsApp avec ${contact}. Vous pouvez aussi la télécharger et la glisser dans la conversation.`;
      } else {
        el.sendText.innerHTML = `Téléchargez l'image, puis joignez-la dans la conversation WhatsApp avec ${contact}.`;
      }
      el.save.hidden = false;
    } catch {
      el.sendText.textContent = "L'image n'a pas pu être préparée. Joignez vos photos directement dans la conversation WhatsApp.";
    }
  }

  el.share.addEventListener("click", async () => {
    if (!ready) return;
    // Image du cadre + photos originales (si le téléphone accepte plusieurs fichiers)
    let files = [ready.frame];
    const avecPhotos = [ready.frame, ...remplies().map(c => c.photo.file)];
    if (navigator.canShare({ files: avecPhotos })) files = avecPhotos;
    try {
      await navigator.share({ files, title: "Mon cadre personnalisé", text: "Voici l'image de mon cadre et mes photos." });
      flash(el.share, ICON_OK + " Image partagée", "is-success", 3000);
    } catch (err) {
      if (err.name !== "AbortError") {
        setStatus("Le partage n'a pas fonctionné. Téléchargez l'image et joignez-la dans WhatsApp.", true);
      }
    }
  });

  el.copy.addEventListener("click", async () => {
    if (!ready) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": ready.png })]);
      flash(el.copy, ICON_OK + " Image copiée : collez-la dans WhatsApp", "is-success", 4000);
    } catch {
      el.copy.hidden = true;
      setStatus("La copie n'est pas autorisée par votre navigateur. Téléchargez l'image et glissez-la dans WhatsApp.", true);
    }
  });

  el.save.addEventListener("click", () => {
    if (!ready) return;
    downloadBlob(ready.frame, ready.frame.name);
    flash(el.save, ICON_OK + " Image téléchargée", "is-success", 3000);
  });

  // Si le client modifie son cadre, l'image préparée n'est plus à jour : on masque l'étape 2
  ["input", "change"].forEach(type => form.addEventListener(type, e => {
    if (!el.send.hidden && !el.send.contains(e.target)) hideSend();
  }));

  /* ----- Démarrage ----- */
  // Arrivée depuis un modèle (ex. cadres.html?modele=mariage#configurateur)
  const modeleDemande = new URLSearchParams(location.search).get("modele");
  if (!modeleDemande || !appliquerModele(modeleDemande)) {
    renderOptions();
    renderCaption();
    renderPrice();
  }
  renderActive();
})();
