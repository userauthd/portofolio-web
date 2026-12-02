/* =========================================================
   Administration : finitions de cadres du configurateur.
   Deux types :
   - « couleurs » : 2 couleurs + un effet (bois, stries, perles) ;
   - « photo »    : photo d'un échantillon de moulure. On garde la
     bande comprise entre le bord extérieur et le bord intérieur ;
     le site la répète sur les 4 côtés (coins à 45°).
   ========================================================= */
(() => {
  "use strict";

  const $ = id => document.getElementById(id);
  const form = $("cadre");
  if (!form || !Site.dessinerMoulure) return;

  const ECH_HAUTEUR = 220;  // hauteur de la bande enregistrée (px)
  const ECH_LARGEUR = 1600; // largeur maximale
  let A; // Site.admin (connexion), disponible après « admin:pret »
  let cadres = [];
  let ed = null; // édition en cours

  const mode = () => form.querySelector('input[name="cadre-mode"]:checked').value;

  document.addEventListener("admin:pret", () => { A = Site.admin; charger(); });

  /* ----- Liste ----- */
  async function charger() {
    const { data, error } = await A.sb.from("cadres").select("*").order("cree_le", { ascending: true });
    if (error) {
      const manque = /cadres/.test(error.message) && /exist|schema cache/i.test(error.message);
      return A.ecrire(manque
        ? "La table des finitions n'existe pas encore : exécutez outils/supabase-cadres.sql dans Supabase."
        : "Impossible de charger les finitions : " + error.message, "error");
    }
    cadres = data;
    $("cadres-vide").hidden = cadres.length > 0;
    $("cadres-liste").replaceChildren(...cadres.map(ligne));
  }

  const chargerImage = src => new Promise((ok, ko) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => ok(img);
    img.onerror = () => ko(new Error("image introuvable"));
    img.src = src;
  });

  function ligne(d) {
    const el = A.el;
    const li = el("li", "admin-item");
    const mini = el("canvas", "admin-mini");
    mini.width = 96; mini.height = 72;
    (d.mode === "photo" && d.echantillon ? chargerImage(Site.imageEnLigne(d.echantillon)) : Promise.resolve(null))
      .then(tex => dessinerApercu(mini, Site.finitionDepuis(d, tex)))
      .catch(() => {});

    const corps = el("div");
    corps.append(el("h3", "", d.nom), el("p", "", d.mode === "photo" ? "Photo d'échantillon" : "Couleurs"));
    const tags = el("div", "admin-tags");
    tags.append(el("span", "admin-tag" + (d.publie ? " is-on" : ""), d.publie ? "Proposée" : "Masquée"));
    corps.append(tags);

    const actions = el("div", "admin-item-actions");
    const modifier = el("button", "btn btn-ghost btn-sm", "Modifier");
    modifier.type = "button";
    modifier.addEventListener("click", () => ouvrir(d));
    const supprimer = el("button", "btn btn-ghost btn-sm btn-danger", "Supprimer");
    supprimer.type = "button";
    supprimer.addEventListener("click", () => effacer(d));
    actions.append(modifier, supprimer);
    li.append(mini, corps, actions);
    return li;
  }

  /* ----- Aperçu d'un cadre (paysage pour la liste, portrait dans le formulaire) ----- */
  function dessinerApercu(canvas, fin) {
    const ctx = canvas.getContext("2d");
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#e3dacd";
    ctx.fillRect(0, 0, W, H);
    const m = Math.round(Math.min(W, H) * .07);
    const FW = W - m * 2, FH = H - m * 2;
    const b = Math.round(Math.min(FW, FH) * .1);
    Site.dessinerMoulure(ctx, fin, m, m, FW, FH, b);
    const x = m + b, y = m + b, w = FW - b * 2, h = FH - b * 2;
    if (fin.fillet.length) {
      const f = Math.max(1, Math.round(b * .12));
      ctx.fillStyle = fin.fillet[0];
      ctx.fillRect(x - f, y - f, w + f * 2, h + f * 2);
    }
    ctx.fillStyle = "#f4efe4";
    ctx.fillRect(x, y, w, h);
    const p = Math.round(Math.min(w, h) * .1);
    ctx.fillStyle = "#c9cfd8";
    ctx.fillRect(x + p, y + p, w - p * 2, h - p * 2);
  }

  /* ----- Formulaire ----- */
  $("cadre-nouveau").addEventListener("click", () => ouvrir(null));
  $("cadre-annuler").addEventListener("click", fermer);

  async function ouvrir(d) {
    const c = (d && d.couleurs) || {};
    ed = { id: d ? d.id : null, ancien: d ? d.echantillon : null, source: null, rot: 0, angle: 0, modifie: false };
    $("ech-redresser").value = 0;
    $("ech-angle").textContent = "0°";
    $("cadre-titre").textContent = d ? "Modifier la finition" : "Nouvelle finition";
    $("cadre-nom").value = d ? d.nom : "";
    form.querySelector(`input[name="cadre-mode"][value="${d ? d.mode : "photo"}"]`).checked = true;
    $("cadre-c1").value = c.c1 || "#2a2a2a";
    $("cadre-c2").value = c.c2 || "#0d0d0d";
    $("cadre-effet").value = c.effet || "uni";
    $("cadre-filet").checked = !!c.filet;
    $("cadre-filet-couleur").value = c.filet || "#d4a640";
    $("cadre-publie").checked = d ? d.publie : true;
    regler(0, 0, 1, 1);
    $("ech-zone").hidden = true;
    form.hidden = false;
    basculerMode();
    form.scrollIntoView({ behavior: "smooth", block: "start" });

    // Échantillon déjà enregistré : il sert de point de départ (déjà recadré)
    if (d && d.mode === "photo" && d.echantillon) {
      try {
        ed.source = await chargerImage(Site.imageEnLigne(d.echantillon));
        $("ech-zone").hidden = false;
        majEchantillon();
      } catch { A.ecrire("L'échantillon enregistré n'a pas pu être chargé.", "error"); }
    }
  }

  function fermer() {
    ed = null;
    form.hidden = true;
    $("ech-fichier").value = "";
  }

  function basculerMode() {
    $("mode-photo").hidden = mode() !== "photo";
    $("mode-couleurs").hidden = mode() !== "couleurs";
    majApercu();
  }
  form.querySelectorAll('input[name="cadre-mode"]').forEach(r => r.addEventListener("change", basculerMode));
  ["cadre-c1", "cadre-c2", "cadre-effet", "cadre-filet", "cadre-filet-couleur"].forEach(id =>
    $(id).addEventListener("input", majApercu));
  $("cadre-filet-couleur").addEventListener("input", () => { $("cadre-filet").checked = true; majApercu(); });

  /* ----- Échantillon photo ----- */
  $("ech-fichier").addEventListener("change", async e => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const bmp = await createImageBitmap(f);
      // photo réduite pour l'édition (2400 px max)
      const r = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
      const c = document.createElement("canvas");
      c.width = Math.round(bmp.width * r);
      c.height = Math.round(bmp.height * r);
      c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
      bmp.close();
      Object.assign(ed, { source: c, rot: 0, angle: 0, modifie: true });
      $("ech-redresser").value = 0;
      $("ech-angle").textContent = "0°";
      regler(.05, .1, .95, .9);
      $("ech-zone").hidden = false;
      majEchantillon();
    } catch {
      A.ecrire("Cette image n'a pas pu être ouverte.", "error");
    }
  });

  $("ech-tourner").addEventListener("click", () => {
    ed.rot = (ed.rot + 1) % 4;
    ed.modifie = true;
    regler(.05, .1, .95, .9);
    majEchantillon();
  });
  $("ech-tout").addEventListener("click", () => {
    ed.modifie = true;
    regler(0, 0, 1, 1);
    majEchantillon();
  });
  $("ech-redresser").addEventListener("input", e => {
    regleAngle(Number(e.target.value));
    ed.modifie = true;
    majEchantillon();
  });

  /* Zone gardée : quadrilatère libre [haut-gauche, haut-droit, bas-droit, bas-gauche],
     en fractions (0 à 1) de la photo tournée et redressée. Chaque angle se déplace seul
     (comme « Déformation » dans Photoshop) : la perspective est corrigée à l'enregistrement. */
  let quad = [];
  function regler(x0, y0, x1, y1) { quad = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; }
  regler(0, 0, 1, 1);
  const borne = v => Math.min(1, Math.max(0, v));

  // Photo source tournée (quarts de tour) et redressée (petit angle), gardée en cache
  let cache = null;
  function tournee() {
    const cle = ed.rot + "|" + ed.angle;
    if (cache && cache.source === ed.source && cache.cle === cle) return cache.c;
    const s = ed.source;
    const sw = s.naturalWidth || s.width, sh = s.naturalHeight || s.height;
    const a = ed.rot * Math.PI / 2 + ed.angle * Math.PI / 180;
    const cos = Math.abs(Math.cos(a)), sin = Math.abs(Math.sin(a));
    const c = document.createElement("canvas");
    c.width = Math.round(sw * cos + sh * sin);
    c.height = Math.round(sw * sin + sh * cos);
    const ctx = c.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate(a);
    ctx.drawImage(s, -sw / 2, -sh / 2);
    cache = { source: ed.source, cle, c, pixels: {} };
    return c;
  }

  // Pixels de la photo tournée, réduite à « max » px (aperçu rapide) ou en pleine taille
  function pixels(max) {
    const t = tournee();
    const k = Math.min(1, max / Math.max(t.width, t.height));
    const cle = Math.round(k * 1000);
    if (cache.pixels[cle]) return cache.pixels[cle];
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(t.width * k));
    c.height = Math.max(1, Math.round(t.height * k));
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(t, 0, 0, c.width, c.height);
    cache.pixels = { [cle]: ctx.getImageData(0, 0, c.width, c.height) }; // une seule taille gardée
    return cache.pixels[cle];
  }

  // Homographie : transforme le rectangle [0,W]×[0,H] en quadrilatère q (4 points)
  function homographie(W, H, q) {
    const src = [[0, 0], [W, 0], [W, H], [0, H]];
    const A = [], b = [];
    src.forEach(([u, v], i) => {
      const [x, y] = q[i];
      A.push([u, v, 1, 0, 0, 0, -u * x, -v * x]); b.push(x);
      A.push([0, 0, 0, u, v, 1, -u * y, -v * y]); b.push(y);
    });
    // élimination de Gauss
    for (let c = 0; c < 8; c++) {
      let piv = c;
      for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r;
      [A[c], A[piv]] = [A[piv], A[c]]; [b[c], b[piv]] = [b[piv], b[c]];
      for (let r = 0; r < 8; r++) {
        if (r === c || !A[c][c]) continue;
        const f = A[r][c] / A[c][c];
        for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k];
        b[r] -= f * b[c];
      }
    }
    const h = b.map((v, i) => v / A[i][i]);
    return (u, v) => {
      const w = h[6] * u + h[7] * v + 1;
      return [(h[0] * u + h[1] * v + h[2]) / w, (h[3] * u + h[4] * v + h[5]) / w];
    };
  }

  // Bande redressée (perspective corrigée), à la hauteur demandée
  function bande(hauteur = ECH_HAUTEUR) {
    if (!ed || !ed.source) return null;
    const img = pixels(hauteur >= ECH_HAUTEUR ? 2400 : 700);
    const q = quad.map(([x, y]) => [x * img.width, y * img.height]);
    const long = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const largeurQ = (long(q[0], q[1]) + long(q[3], q[2])) / 2;
    const hauteurQ = (long(q[0], q[3]) + long(q[1], q[2])) / 2;
    if (largeurQ < 2 || hauteurQ < 2) return null;
    const H = Math.max(2, Math.round(Math.min(hauteur, hauteurQ * 2)));
    const W = Math.max(2, Math.min(ECH_LARGEUR, Math.round(H * largeurQ / hauteurQ)));
    const vers = homographie(W, H, q);
    const out = new ImageData(W, H);
    const s = img.data, d = out.data, sw = img.width, sh = img.height;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        let [fx, fy] = vers(x + .5, y + .5);
        fx = Math.min(sw - 1.001, Math.max(0, fx - .5));
        fy = Math.min(sh - 1.001, Math.max(0, fy - .5));
        const x0 = fx | 0, y0 = fy | 0, ax = fx - x0, ay = fy - y0;
        const i00 = (y0 * sw + x0) * 4, i10 = i00 + 4, i01 = i00 + sw * 4, i11 = i01 + 4;
        const o = (y * W + x) * 4;
        for (let c = 0; c < 3; c++) {
          const top = s[i00 + c] + (s[i10 + c] - s[i00 + c]) * ax;
          const bot = s[i01 + c] + (s[i11 + c] - s[i01 + c]) * ax;
          d[o + c] = top + (bot - top) * ay;
        }
        d[o + 3] = 255;
      }
    }
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    c.getContext("2d").putImageData(out, 0, 0);
    return c;
  }

  const ech = $("ech-canvas");
  let rafEch = 0;
  function majEchantillon() {
    cancelAnimationFrame(rafEch);
    rafEch = requestAnimationFrame(() => {
      if (!ed || !ed.source) return;
      const t = tournee();
      const W = Math.min(560, ech.parentElement.clientWidth || 560);
      const H = Math.round(t.height * W / t.width);
      if (ech.width !== W || ech.height !== H) { ech.width = W; ech.height = H; }
      const ctx = ech.getContext("2d");
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(t, 0, 0, W, H);
      const P = quad.map(([x, y]) => [x * W, y * H]);
      // partie ignorée assombrie
      ctx.fillStyle = "rgba(7,18,34,.65)";
      ctx.beginPath();
      ctx.rect(0, 0, W, H);
      ctx.moveTo(...P[0]); P.slice(1).forEach(p => ctx.lineTo(...p)); ctx.closePath();
      ctx.fill("evenodd");
      const trait = (couleur, a, b) => {
        ctx.strokeStyle = couleur; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
      };
      trait("#ffffff", P[1], P[2]);
      trait("#ffffff", P[3], P[0]);
      trait("#f59e0b", P[0], P[1]);
      trait("#38bdf8", P[2], P[3]);
      // 8 poignées carrées : 4 angles + milieu de chaque côté
      const mil = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      [[P[0], "#fff"], [mil(P[0], P[1]), "#f59e0b"], [P[1], "#fff"], [mil(P[1], P[2]), "#fff"],
       [P[2], "#fff"], [mil(P[2], P[3]), "#38bdf8"], [P[3], "#fff"], [mil(P[3], P[0]), "#fff"]]
        .forEach(([[x, y], c]) => {
          ctx.fillStyle = c; ctx.strokeStyle = "#071222"; ctx.lineWidth = 1.5;
          ctx.fillRect(x - 5.5, y - 5.5, 11, 11);
          ctx.strokeRect(x - 5.5, y - 5.5, 11, 11);
        });
      majApercu();
    });
  }

  /* Gestes sur la photo (souris ou doigt), comme la Transformation de Photoshop :
     - poignée d'angle   → déplace cet angle seul (les 3 autres restent fixes) ;
     - poignée de côté   → déplace ce côté (ses 2 angles) ;
     - dans la zone      → déplace toute la zone ;
     - juste à l'extérieur d'un angle → fait tourner la photo (Maj : par pas de 1°) ;
     - ailleurs          → trace un nouveau rectangle. */
  let TOL = 10;        // tolérance (px) : 10 à la souris, 20 au doigt
  const ZONE_ROT = 34; // zone de rotation au-delà des angles (px)
  let geste = null;
  const point = e => {
    const r = ech.getBoundingClientRect();
    return {
      x: borne((e.clientX - r.left) / r.width),
      y: borne((e.clientY - r.top) / r.height),
      cx: e.clientX, cy: e.clientY, r
    };
  };
  const distSegment = (p, a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
  };
  const dedans = (p, P) => {
    let ok = false;
    for (let i = 0, j = 3; i < 4; j = i++) {
      const [xi, yi] = P[i], [xj, yj] = P[j];
      if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) ok = !ok;
    }
    return ok;
  };

  function cible(p) {
    const { r } = p;
    const pt = [p.cx - r.left, p.cy - r.top];
    const P = quad.map(([x, y]) => [x * r.width, y * r.height]);
    const coins = P.map((c, i) => ({ i, d: Math.hypot(pt[0] - c[0], pt[1] - c[1]) })).sort((a, b) => a.d - b.d);
    if (coins[0].d < TOL * 1.4) return { coin: coins[0].i, curseur: "crosshair" };
    for (let i = 0; i < 4; i++) {
      if (distSegment(pt, P[i], P[(i + 1) % 4]) < TOL)
        return { cote: [i, (i + 1) % 4], curseur: i % 2 ? "ew-resize" : "ns-resize" };
    }
    if (dedans(pt, P)) return { deplacer: true, curseur: "move" };
    if (coins[0].d < TOL * 1.4 + ZONE_ROT) return { tourner: true, curseur: "alias" };
    return { nouveau: true, curseur: "cell" };
  }

  function regleAngle(v) {
    ed.angle = Math.max(-45, Math.min(45, Math.round(v * 4) / 4));
    $("ech-redresser").value = ed.angle;
    $("ech-angle").textContent = `${ed.angle > 0 ? "+" : ""}${ed.angle}°`;
  }

  ech.addEventListener("pointerdown", e => {
    if (!ed || !ed.source) return;
    e.preventDefault();
    TOL = e.pointerType === "touch" ? 20 : 10;
    const p = point(e);
    const c = cible(p);
    if (c.coin !== undefined) geste = { coin: c.coin };
    else if (c.cote || c.deplacer) geste = { indices: c.cote || [0, 1, 2, 3], depart: p, quad: quad.map(q => [...q]) };
    else if (c.tourner) {
      const cx = quad.reduce((s, q) => s + q[0], 0) / 4, cy = quad.reduce((s, q) => s + q[1], 0) / 4;
      const centreX = p.r.left + cx * p.r.width, centreY = p.r.top + cy * p.r.height;
      geste = { tourner: true, centreX, centreY, a0: Math.atan2(p.cy - centreY, p.cx - centreX), angle0: ed.angle };
    } else geste = { nouveau: [p.x, p.y] };
    ech.style.cursor = c.curseur;
    ech.setPointerCapture(e.pointerId);
  });

  ech.addEventListener("pointermove", e => {
    if (!ed || !ed.source) return;
    const p = point(e);
    if (!geste) { ech.style.cursor = cible(p).curseur; return; }
    if (geste.coin !== undefined) quad[geste.coin] = [p.x, p.y];
    else if (geste.nouveau) {
      const [x0, y0] = geste.nouveau;
      regler(Math.min(x0, p.x), Math.min(y0, p.y), Math.max(x0, p.x), Math.max(y0, p.y));
    } else if (geste.tourner) {
      let d = (Math.atan2(p.cy - geste.centreY, p.cx - geste.centreX) - geste.a0) * 180 / Math.PI;
      d = ((d + 540) % 360) - 180;
      if (e.shiftKey) d = Math.round(d);
      regleAngle(geste.angle0 + d);
    } else {
      // déplacement limité pour rester dans la photo
      const pts = geste.indices.map(i => geste.quad[i]);
      const dx = Math.min(1 - Math.max(...pts.map(q => q[0])), Math.max(-Math.min(...pts.map(q => q[0])), p.x - geste.depart.x));
      const dy = Math.min(1 - Math.max(...pts.map(q => q[1])), Math.max(-Math.min(...pts.map(q => q[1])), p.y - geste.depart.y));
      geste.indices.forEach(i => { quad[i] = [geste.quad[i][0] + dx, geste.quad[i][1] + dy]; });
    }
    ed.modifie = true;
    majEchantillon();
  });

  const finGeste = () => {
    if (!geste) return;
    const etait = geste;
    geste = null;
    // simple clic sans tracer : on revient à une zone utilisable
    if (etait.nouveau) {
      const l = Math.abs(quad[1][0] - quad[0][0]), h = Math.abs(quad[3][1] - quad[0][1]);
      if (l < .02 || h < .02) regler(.05, .1, .95, .9);
    }
    majEchantillon();
  };
  ech.addEventListener("pointerup", finGeste);
  ech.addEventListener("pointercancel", finGeste);

  function donnees() {
    const filet = $("cadre-filet").checked ? $("cadre-filet-couleur").value : null;
    return mode() === "photo"
      ? { mode: "photo", couleurs: { filet } }
      : { mode: "couleurs", couleurs: { c1: $("cadre-c1").value, c2: $("cadre-c2").value, effet: $("cadre-effet").value, filet } };
  }

  function majApercu() {
    if (!ed) return;
    const cv = $("cadre-apercu");
    const d = donnees();
    const tex = d.mode === "photo" ? bande(90) : null; // aperçu : bande légère, calcul rapide
    if (d.mode === "photo" && !tex) {
      const ctx = cv.getContext("2d");
      ctx.fillStyle = "#e3dacd";
      ctx.fillRect(0, 0, cv.width, cv.height);
      return;
    }
    dessinerApercu(cv, Site.finitionDepuis(d, tex));
  }

  /* ----- Enregistrement ----- */
  form.addEventListener("submit", async e => {
    e.preventDefault();
    const nom = $("cadre-nom").value.trim();
    const d = donnees();
    if (!nom) return A.ecrire("Indiquez le nom de la finition.", "error");
    if (d.mode === "photo" && !ed.source) return A.ecrire("Choisissez la photo de l'échantillon.", "error");

    const btn = $("cadre-enregistrer");
    btn.disabled = true;
    try {
      let echantillon = d.mode === "photo" ? ed.ancien : null;
      if (d.mode === "photo" && (ed.modifie || !ed.ancien)) {
        A.ecrire("Envoi de l'échantillon…");
        const c = bande();
        let blob = await new Promise(r => c.toBlob(r, "image/webp", .85));
        if (!blob || blob.type !== "image/webp") blob = await new Promise(r => c.toBlob(r, "image/jpeg", .88));
        const ext = blob.type === "image/webp" ? "webp" : "jpg";
        const mois = new Date().toISOString().slice(0, 7);
        echantillon = `cadres/${mois}/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const { error } = await A.sb.storage.from(A.BUCKET).upload(echantillon, blob, { contentType: blob.type, cacheControl: "31536000" });
        if (error) throw error;
      }

      A.ecrire("Enregistrement…");
      const ligneDb = { nom, mode: d.mode, couleurs: d.couleurs, echantillon, publie: $("cadre-publie").checked };
      const { error } = ed.id
        ? await A.sb.from("cadres").update(ligneDb).eq("id", ed.id)
        : await A.sb.from("cadres").insert(ligneDb);
      if (error) throw error;

      // Ancien échantillon remplacé ou devenu inutile
      if (ed.ancien && ed.ancien !== echantillon) await A.sb.storage.from(A.BUCKET).remove([ed.ancien]);

      fermer();
      await charger();
      A.ecrire(ligneDb.publie ? "Finition enregistrée : elle est proposée dans le configurateur."
                              : "Finition enregistrée (masquée pour les clients).", "ok");
    } catch (err) {
      A.ecrire("Erreur : " + (err.message || err), "error");
    } finally {
      btn.disabled = false;
    }
  });

  async function effacer(d) {
    if (!confirm(`Supprimer définitivement la finition « ${d.nom} » ?`)) return;
    const { error } = await A.sb.from("cadres").delete().eq("id", d.id);
    if (error) return A.ecrire("Erreur : " + error.message, "error");
    if (d.echantillon) await A.sb.storage.from(A.BUCKET).remove([d.echantillon]);
    if (ed && ed.id === d.id) fermer();
    await charger();
    A.ecrire("Finition supprimée.", "ok");
  }
})();
