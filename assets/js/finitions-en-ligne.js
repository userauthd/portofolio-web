/* =========================================================
   Finitions de cadres ajoutées depuis l'admin (table « cadres »).
   Elles s'ajoutent aux 4 finitions de base du configurateur.
   L'aperçu de ces finitions est dessiné une fois (canvas) puis
   posé en fond du cadre : il n'est pas redessiné pendant le recadrage.
   ========================================================= */
(() => {
  "use strict";

  const { url, cle } = Site.config.supabase || {};
  const form = document.getElementById("cfg-form");
  if (!url || !cle || !form || !Site.finitionDepuis) return;

  const frame = document.getElementById("cfg-frame");
  const options = form.querySelector('input[name="finish"]').closest(".cfg-options");
  const liste = document.querySelector(".finishes");
  let urlFond = null;

  /* ----- Aperçu : moulure dessinée à la taille du cadre affiché ----- */
  let jeton = 0;
  Site.finitionApercu = (cleFinition) => {
    const fin = Site.finitions[cleFinition];
    const n = ++jeton;
    if (!fin || !fin.dynamique) {
      frame.style.removeProperty("background");
      frame.style.removeProperty("--filet");
      delete frame.dataset.dyn;
      return;
    }
    const W = frame.clientWidth, H = frame.clientHeight;
    const b = parseFloat(getComputedStyle(frame).paddingTop);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const c = document.createElement("canvas");
    c.width = Math.round(W * dpr);
    c.height = Math.round(H * dpr);
    const ctx = c.getContext("2d");
    ctx.scale(dpr, dpr);
    Site.dessinerMoulure(ctx, fin, 0, 0, W, H, b);
    c.toBlob(blob => {
      if (n !== jeton || !blob) return; // une autre finition a été choisie entretemps
      if (urlFond) URL.revokeObjectURL(urlFond);
      urlFond = URL.createObjectURL(blob);
      frame.style.background = `url("${urlFond}") 0 0 / 100% 100% no-repeat`;
      frame.style.setProperty("--filet", fin.fillet[0] || "transparent");
      frame.dataset.dyn = "";
    });
  };

  // La taille du cadre change avec l'écran : on redessine (une fois le redimensionnement fini)
  let attente;
  addEventListener("resize", () => {
    clearTimeout(attente);
    attente = setTimeout(() => { if ("dyn" in frame.dataset) Site.finitionApercu(frame.dataset.finish); }, 200);
  });

  /* ----- Chargement des finitions publiées ----- */
  const chargerImage = src => new Promise((ok, ko) => {
    const img = new Image();
    img.crossOrigin = "anonymous"; // nécessaire pour télécharger l'image du cadre
    img.onload = () => ok(img);
    img.onerror = ko;
    img.src = src;
  });

  fetch(`${url}/rest/v1/cadres?select=id,nom,mode,couleurs,echantillon&publie=eq.true&order=cree_le.asc`, {
    headers: { apikey: cle }
  })
    .then(r => (r.ok ? r.json() : []))
    // Échantillons chargés en parallèle, puis ajoutés dans l'ordre de création
    .then(lignes => Promise.all(lignes.map(async d => ({
      d,
      texture: d.mode === "photo" && d.echantillon
        ? await chargerImage(Site.imageEnLigne(d.echantillon)).catch(() => null)
        : null
    }))))
    .then(async liste => {
      const valides = liste.filter(({ d, texture }) => d.mode !== "photo" || texture);
      valides.forEach(({ d, texture }) => ajouter(d, texture));
      for (const { d } of valides) await ajouterGalerie(d); // l'une après l'autre : la page reste fluide
    })
    .catch(() => { /* hors ligne : les 4 finitions de base restent disponibles */ });

  /* ----- Galerie des modèles : une image dessinée pour chaque finition ----- */
  const galerie = document.querySelector(".frames-gallery");

  // Photo d'illustration (coucher de soleil, dans l'esprit des modèles de la galerie)
  function illustration() {
    const W = 800, H = 1000;
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const ctx = c.getContext("2d");
    const ciel = ctx.createLinearGradient(0, 0, 0, H * .7);
    ciel.addColorStop(0, "#5b4a7a");
    ciel.addColorStop(.55, "#e08a6a");
    ciel.addColorStop(1, "#f6c98a");
    ctx.fillStyle = ciel;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "rgba(255, 240, 210, .9)";
    ctx.beginPath(); ctx.arc(W * .66, H * .56, W * .13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#3a2433";
    ctx.beginPath();
    ctx.moveTo(0, H * .7);
    ctx.quadraticCurveTo(W * .5, H * .6, W, H * .72);
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath();
    ctx.fill();
    // deux silhouettes
    ctx.fillStyle = "#24141f";
    [[.38, 1], [.52, .86]].forEach(([x, k]) => {
      const bx = W * x, sol = H * .69, hT = H * .2 * k, l = W * .075 * k;
      ctx.beginPath(); ctx.arc(bx, sol - hT - l * .55, l * .42, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(bx - l / 2, sol); ctx.lineTo(bx - l / 2 + l * .08, sol - hT);
      ctx.quadraticCurveTo(bx, sol - hT - l * .15, bx + l / 2 - l * .08, sol - hT);
      ctx.lineTo(bx + l / 2, sol); ctx.closePath();
      ctx.fill();
    });
    return c;
  }

  let photoGalerie = null;
  const TAILLE = 900; // grand côté du cadre dessiné (px)
  async function ajouterGalerie(d) {
    if (!galerie || !Site.dessinerCadre) return;
    try {
      photoGalerie = photoGalerie || illustration();
      const cadre = await Site.dessinerCadre({
        finish: "cadre-" + d.id,
        font: "serif",
        ratio: [21, 29.7],
        colors: { matBg: "#f4efe4", ink: "#2b2118", inkSoft: "#7a6343" },
        title: "Nos souvenirs",
        sub: "Encadrés pour toujours",
        textPos: "below",
        layout: 1,
        cases: [{ img: photoGalerie, zoom: 1, px: .5, py: .5 }],
        taille: TAILLE
      });
      // Mise en scène au format des autres images (4:5) : mur, sol, puis le cadre seul (sans son mur)
      const W = 960, H = 1200;
      const c = document.createElement("canvas");
      c.width = W; c.height = H;
      const ctx = c.getContext("2d");
      const mur = ctx.createLinearGradient(0, 0, 0, H * .86);
      mur.addColorStop(0, "#e3dacd");
      mur.addColorStop(1, "#cbbfae");
      ctx.fillStyle = mur;
      ctx.fillRect(0, 0, W, H);
      const sol = ctx.createLinearGradient(0, H * .86, 0, H);
      sol.addColorStop(0, "#8d7457");
      sol.addColorStop(1, "#6f5a43");
      ctx.fillStyle = sol;
      ctx.fillRect(0, H * .86, W, H * .14);
      const m = Math.round(TAILLE * .08); // marge de mur ajoutée par dessinerCadre
      const fw = cadre.width - m * 2, fh = cadre.height - m * 2;
      const k = Math.min(W * .74 / fw, H * .74 / fh);
      const w = fw * k, h = fh * k, x = (W - w) / 2, y = (H * .86 - h) / 2;
      ctx.save();
      ctx.shadowColor = "rgba(40,25,10,.5)";
      ctx.shadowBlur = 40;
      ctx.shadowOffsetY = 22;
      ctx.fillStyle = "#000";
      ctx.fillRect(x, y, w, h);
      ctx.restore();
      ctx.drawImage(cadre, m, m, fw, fh, x, y, w, h);
      const blob = await new Promise(r => c.toBlob(r, "image/jpeg", .88));
      if (!blob) return;

      const item = document.createElement("div");
      item.className = "frame-item";
      const zoom = document.createElement("button");
      zoom.type = "button";
      zoom.className = "frame-zoom";
      zoom.setAttribute("aria-label", "Agrandir : cadre " + d.nom);
      const img = document.createElement("img");
      img.src = URL.createObjectURL(blob);
      img.width = 640; img.height = 800;
      img.alt = "Cadre " + d.nom;
      const nom = document.createElement("span");
      nom.textContent = d.nom;
      zoom.append(img, nom);
      const lien = document.createElement("a");
      lien.className = "frame-use";
      lien.href = "#configurateur";
      lien.dataset.finition = "cadre-" + d.id;
      lien.setAttribute("aria-label", "Personnaliser le cadre " + d.nom);
      lien.textContent = "Personnaliser";
      item.append(zoom, lien);
      galerie.append(item);
    } catch { /* image non dessinée : la finition reste proposée dans le configurateur */ }
  }

  function ajouter(d, texture) {
    const cleFinition = "cadre-" + d.id;
    Site.finitions[cleFinition] = Site.finitionDepuis(d, texture);
    Site.config.cadres.libelles.finish[cleFinition] = d.nom;

    const echantillon = document.createElement("i");
    echantillon.className = "swatch";
    echantillon.style.background = texture
      ? `url("${texture.src}") center / auto 100%`
      : `linear-gradient(135deg, ${d.couleurs.c1}, ${d.couleurs.c2 || d.couleurs.c1})`;

    const label = document.createElement("label");
    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "finish";
    radio.value = cleFinition;
    const span = document.createElement("span");
    span.append(echantillon, d.nom);
    label.append(radio, span);
    options.append(label);

    if (liste) {
      const li = document.createElement("li");
      li.append(echantillon.cloneNode(), d.nom);
      liste.append(li);
    }
  }
})();
