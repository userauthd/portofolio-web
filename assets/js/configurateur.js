/* =========================================================
   Configurateur de cadre photo
   ---------------------------------------------------------
   Pour rester fluide, même sur un petit téléphone :
   - la photo est réduite dès son chargement (Site.config.cadres.photoMax) ;
   - le recadrage et le zoom ne font que déplacer l'image (transform),
     le cadre n'est jamais redessiné pendant un glisser ;
   - les mises à jour sont regroupées à une par image affichée
     (requestAnimationFrame) et ne touchent que ce qui a changé.
   ========================================================= */
(() => {
  "use strict";

  const form = document.getElementById("cfg-form");
  if (!form) return;

  const C = Site.config.cadres;
  const $ = id => document.getElementById(id);

  const el = {
    frame: $("cfg-frame"),
    photo: $("cfg-photo"),
    img: $("cfg-img"),
    placeholder: document.querySelector("#cfg-photo .cfg-placeholder"),
    file: $("cfg-file"),
    fileLabel: $("cfg-file-label"),
    upload: form.querySelector(".cfg-upload"),
    zoomWrap: $("cfg-zoom-wrap"),
    zoom: $("cfg-zoom"),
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

  /* ----- État ----- */
  const photo = { ok: false, w: 0, h: 0, url: null, file: null }; // file = photo originale (pleine qualité)
  const view = { zoom: 1, px: .5, py: .5, boxW: 0, boxH: 0, baseW: 0, baseH: 0 };
  let last = {}; // dernières valeurs appliquées, pour ne toucher qu'à ce qui change
  let customSize = null; // format sur mesure validé : [largeur, hauteur] en cm

  const val = name => form.querySelector(`input[name="${name}"]:checked`).value;
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const qty = () => clamp(parseInt(el.qty.value, 10) || 1, 1, 50);
  const fcfa = n => n.toLocaleString("fr-FR").replace(/\s/g, " ") + " FCFA";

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
      customHidden: val("format") !== "custom"
    };
    if (next.ratio !== last.ratio) el.frame.style.setProperty("--ratio", r);
    for (const k of ["finish", "mat", "font", "orient"]) if (next[k] !== last[k]) el.frame.dataset[k] = next[k];
    if (next.customHidden !== last.customHidden) el.customWrap.hidden = next.customHidden;
    Object.assign(last, next);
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

  // Taille de base de l'image (elle « couvre » la zone photo) : seulement si la zone change
  function sizeImage() {
    if (!photo.ok || !view.boxW) return;
    const k = Math.max(view.boxW / photo.w, view.boxH / photo.h);
    view.baseW = photo.w * k;
    view.baseH = photo.h * k;
    el.img.style.width = view.baseW + "px";
    el.img.style.height = view.baseH + "px";
  }

  // Position et zoom : un simple transform, très léger pour le navigateur
  function placeImage() {
    if (!photo.ok) return;
    const z = view.zoom;
    const tx = (view.boxW - view.baseW * z) * view.px;
    const ty = (view.boxH - view.baseH * z) * view.py;
    el.img.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${z})`;
  }

  // Regroupe toutes les demandes en une seule mise à jour par image
  let pending = null;
  const drag = { active: false, x: 0, y: 0, dx: 0, dy: 0 };
  function schedule() {
    if (pending) return;
    pending = requestAnimationFrame(() => {
      pending = null;
      if (drag.dx || drag.dy) {
        const overW = view.boxW - view.baseW * view.zoom; // ≤ 0
        const overH = view.boxH - view.baseH * view.zoom;
        if (overW < -0.5) view.px = clamp((overW * view.px + drag.dx) / overW, 0, 1);
        if (overH < -0.5) view.py = clamp((overH * view.py + drag.dy) / overH, 0, 1);
        drag.dx = drag.dy = 0;
      }
      placeImage();
    });
  }

  // La zone photo change de taille (format, orientation, texte, écran) → on recalcule
  new ResizeObserver(([entry]) => {
    view.boxW = entry.contentRect.width;
    view.boxH = entry.contentRect.height;
    sizeImage();
    placeImage();
  }).observe(el.photo);

  /* ----- Événements du formulaire ----- */
  form.addEventListener("change", e => {
    if (e.target.type !== "radio") return;
    renderOptions();
    renderPrice();
    if (e.target.name === "format" && e.target.value === "custom" && !customSize) el.custom.focus();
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
    const orient = size[0] > size[1] ? "landscape" : "portrait";
    form.querySelector(`input[name="orient"][value="${orient}"]`).checked = true;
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
  el.zoom.addEventListener("input", () => { view.zoom = Number(el.zoom.value); schedule(); });

  /* ----- Recadrage au glisser (souris et doigt) ----- */
  el.photo.addEventListener("pointerdown", e => {
    if (!photo.ok) return;
    Object.assign(drag, { active: true, x: e.clientX, y: e.clientY });
    el.photo.setPointerCapture(e.pointerId);
    el.photo.classList.add("is-dragging");
  });
  el.photo.addEventListener("pointermove", e => {
    if (!drag.active) return;
    drag.dx += e.clientX - drag.x;
    drag.dy += e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;
    schedule();
  });
  const endDrag = () => { drag.active = false; el.photo.classList.remove("is-dragging"); };
  el.photo.addEventListener("pointerup", endDrag);
  el.photo.addEventListener("pointercancel", endDrag);

  /* ----- Chargement de la photo (réduite pour rester fluide) ----- */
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

  function clearPhoto() {
    if (photo.url) URL.revokeObjectURL(photo.url);
    Object.assign(photo, { ok: false, w: 0, h: 0, url: null, file: null });
    Object.assign(view, { zoom: 1, px: .5, py: .5 });
    el.img.removeAttribute("src");
    el.img.removeAttribute("style");
    el.img.hidden = true;
    el.placeholder.hidden = false;
    el.photo.classList.remove("has-img");
    el.zoomWrap.hidden = true;
    el.zoom.value = 1;
    el.fileLabel.textContent = "Choisir une photo";
    el.upload.classList.remove("is-done");
    el.download.classList.add("is-disabled");
    restore(el.download);
  }

  el.file.addEventListener("change", async () => {
    const file = el.file.files[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setStatus("Ce fichier n'est pas une image. Choisissez une photo JPG ou PNG.", true);
      return;
    }
    setStatus("Préparation de la photo…");
    try {
      const p = await preparePhoto(file);
      clearPhoto();
      Object.assign(photo, { ok: true, ...p, file });
      el.img.src = p.url;
      await el.img.decode().catch(() => {});
      el.img.hidden = false;
      el.placeholder.hidden = true;
      el.photo.classList.add("has-img");
      el.zoomWrap.hidden = false;
      el.fileLabel.textContent = file.name;
      el.upload.classList.add("is-done");
      el.download.classList.remove("is-disabled");
      sizeImage();
      placeImage();
      replay(el.frame, "is-refresh");
      setStatus("Photo ajoutée. Faites-la glisser pour la recadrer.");
    } catch {
      setStatus("Impossible de lire cette photo. Essayez une image JPG ou PNG.", true);
    }
  });

  /* ----- Réinitialiser ----- */
  const resetIcon = el.reset.querySelector("svg");
  el.reset.addEventListener("click", () => replay(resetIcon, "is-spin"));
  form.addEventListener("reset", () => {
    // Le navigateur remet les champs à leur valeur d'origine juste après cet événement
    setTimeout(() => {
      clearPhoto();
      customSize = null;
      el.custom.classList.remove("is-valid", "is-invalid");
      restore(el.customOk);
      hideSend();
      renderOptions();
      renderCaption();
      renderPrice();
      setStatus("");
    });
  });

  /* ----- Image du cadre (utilisée par « Télécharger » et par l'étape 2) ----- */
  async function renderFrame() {
    const css = getComputedStyle(el.frame);
    return Site.dessinerCadre({
      finish: val("finish"),
      font: val("font"),
      ratio: ratio(),
      colors: {
        matBg: css.getPropertyValue("--mat-bg").trim(),
        ink: css.getPropertyValue("--ink").trim(),
        inkSoft: css.getPropertyValue("--ink-soft").trim()
      },
      title: el.title.value,
      sub: el.sub.value,
      img: el.img,
      zoom: view.zoom,
      px: view.px,
      py: view.py,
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

  /* ----- Télécharger l'image du cadre ----- */
  el.download.addEventListener("click", async () => {
    if (el.download.classList.contains("is-loading")) return;
    if (!photo.ok) {
      setStatus("Ajoutez d'abord votre photo pour télécharger votre cadre.", true);
      replay(el.download, "is-shake");
      replay(el.upload, "is-attention");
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
    const t = el.title.value.trim(), s = el.sub.value.trim();
    const lignes = [
      "Bonjour, je souhaite commander un cadre photo personnalisé :",
      `• Finition : ${L.finish[val("finish")]}`,
      `• Passe-partout : ${L.mat[val("mat")]}`,
      `• Format : ${formatTxt}, ${L.orient[val("orient")]}`,
      ...(t || s
        ? [`• Texte : « ${[t, s].filter(Boolean).join(" / ")} »`, `• Style d'écriture : ${L.font[val("font")]}`]
        : ["• Texte : aucun"]),
      `• Quantité : ${qty()}`,
      `• Prix indicatif : ${el.price.textContent}`,
      "",
      photo.ok
        ? "Je vous envoie l'image de mon cadre et ma photo juste après ce message."
        : "Je vous envoie ma photo juste après ce message."
    ];
    flash(el.submit, SPINNER + " Ouverture de WhatsApp…", "is-loading");
    Site.whatsapp(lignes.join("\n"));
    setTimeout(() => flash(el.submit, ICON_OK + " Message ouvert dans WhatsApp", "is-success", 3000), 700);
    setStatus("");
    showSend();
  });

  /* ----- Étape 2 : envoyer l'image ----------------------------------------
     Un lien WhatsApp ne peut contenir que du texte. On propose donc :
     - sur téléphone : le partage natif (image du cadre + photo originale) ;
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

    if (!photo.ok) {
      el.sendText.innerHTML = "Vous n'avez pas ajouté de photo : envoyez-la directement dans la conversation WhatsApp qui vient de s'ouvrir.";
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

      if (canShare) {
        el.share.hidden = false;
        el.sendText.innerHTML = `Appuyez sur « Partager », choisissez <strong>WhatsApp</strong> puis la conversation avec ${contact} qui vient de s'ouvrir. Votre photo originale est jointe aussi, pour une impression bien nette.`;
      } else if (canCopy) {
        el.copy.hidden = false;
        el.sendText.innerHTML = `Cliquez sur « Copier l'image », puis collez-la (<strong>Ctrl + V</strong>) dans la conversation WhatsApp avec ${contact}. Vous pouvez aussi la télécharger et la glisser dans la conversation.`;
      } else {
        el.sendText.innerHTML = `Téléchargez l'image, puis joignez-la dans la conversation WhatsApp avec ${contact}.`;
      }
      el.save.hidden = false;
    } catch {
      el.sendText.textContent = "L'image n'a pas pu être préparée. Joignez votre photo directement dans la conversation WhatsApp.";
    }
  }

  el.share.addEventListener("click", async () => {
    if (!ready) return;
    // Image du cadre + photo originale (si le téléphone accepte plusieurs fichiers)
    let files = [ready.frame];
    if (photo.file && navigator.canShare({ files: [ready.frame, photo.file] })) files.push(photo.file);
    try {
      await navigator.share({ files, title: "Mon cadre personnalisé", text: "Voici l'image de mon cadre et ma photo." });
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
  renderOptions();
  renderCaption();
  renderPrice();
  el.download.classList.add("is-disabled");
})();
