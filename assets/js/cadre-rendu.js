/* =========================================================
   Dessin du cadre en haute définition (pour le téléchargement).
   Fonction indépendante : elle reçoit l'état du configurateur
   et renvoie un <canvas>.
   ========================================================= */
(() => {
  "use strict";

  const FINITIONS = {
    "white-gold": { base: ["#fffdf8", "#e9e4d8", "#fbf8f1", "#ddd6c6"], beads: true, fillet: ["#d4a640", "#8a6420"] },
    black:        { base: ["#2a2a2a", "#0d0d0d", "#262626", "#080808"], fillet: ["#d4a640"] },
    wood:         { base: ["#7a4a2a", "#5a331b", "#7d4f2e", "#4a2a15"], grain: true, fillet: ["#3b2110"] },
    gold:         { base: ["#fbe6a2", "#c39232", "#fff4c4", "#a97a22", "#e8c873"], stripes: true }
  };

  function wrapLines(ctx, text, maxW) {
    const lines = [];
    let line = "";
    text.split(/\s+/).forEach(w => {
      const test = line ? line + " " + w : w;
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; }
      else line = test;
    });
    if (line) lines.push(line);
    return lines;
  }

  /* Moulure à partir d'un échantillon photo (bord extérieur en haut de l'image).
     L'échantillon est répété le long de chaque côté (en miroir, pour cacher les raccords)
     et les 4 côtés sont assemblés en onglet, à 45°, comme un vrai cadre. */
  function drawTexture(ctx, fin, fx, fy, FW, FH, b) {
    const img = fin.texture;
    const th = Math.max(1, Math.round(b));
    const tw = Math.max(1, Math.round((img.naturalWidth || img.width) * th / (img.naturalHeight || img.height)));
    const tile = document.createElement("canvas");
    tile.width = tw * 2;
    tile.height = th;
    const t = tile.getContext("2d");
    t.imageSmoothingQuality = "high";
    t.drawImage(img, 0, 0, tw, th);
    t.save(); t.translate(tw * 2, 0); t.scale(-1, 1); t.drawImage(img, 0, 0, tw, th); t.restore();
    const motif = ctx.createPattern(tile, "repeat-x");

    // côté : point de départ, rotation, longueur (le bord extérieur reste à l'extérieur)
    [[fx, fy, 0, FW], [fx + FW, fy, 90, FH], [fx + FW, fy + FH, 180, FW], [fx, fy + FH, 270, FH]]
      .forEach(([x, y, angle, L]) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle * Math.PI / 180);
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(L, 0); ctx.lineTo(L - b, b); ctx.lineTo(b, b);
        ctx.closePath();
        ctx.clip();
        ctx.fillStyle = motif;
        ctx.fillRect(0, 0, L, th);
        // joint d'onglet
        ctx.strokeStyle = "rgba(0,0,0,.28)";
        ctx.lineWidth = Math.max(1, b / 90);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(b, b); ctx.stroke();
        ctx.restore();
      });
  }

  function drawMoulure(ctx, fin, fx, fy, FW, FH, border) {
    if (fin.texture) {
      drawTexture(ctx, fin, fx, fy, FW, FH, border);
      return relief(ctx, fx, fy, FW, FH);
    }
    const g = ctx.createLinearGradient(fx, fy, fx + FW, fy + FH);
    fin.base.forEach((col, i) => g.addColorStop(i / (fin.base.length - 1), col));
    ctx.fillStyle = g;
    ctx.fillRect(fx, fy, FW, FH);

    if (fin.grain) {
      ctx.save();
      ctx.globalAlpha = .14;
      ctx.strokeStyle = "#000";
      for (let x = fx; x < fx + FW; x += 9 + (x * 7) % 11) {
        ctx.lineWidth = 1 + (x % 3);
        ctx.beginPath(); ctx.moveTo(x, fy); ctx.lineTo(x + 6, fy + FH); ctx.stroke();
      }
      ctx.restore();
    }
    if (fin.stripes) {
      ctx.save();
      ctx.globalAlpha = .2;
      ctx.fillStyle = "#785010";
      for (let x = fx; x < fx + FW; x += 14) ctx.fillRect(x, fy, 2, FH);
      ctx.restore();
    }
    if (fin.beads) {
      // Une seule perle dessinée puis répétée en motif : beaucoup plus rapide
      const step = Math.max(18, border / 3.2), r = step * .26;
      const tile = document.createElement("canvas");
      tile.width = tile.height = Math.round(step);
      const t = tile.getContext("2d");
      t.fillStyle = "#b8892e"; t.beginPath(); t.arc(step / 2, step / 2, r, 0, Math.PI * 2); t.fill();
      t.fillStyle = "#f6e3a1"; t.beginPath(); t.arc(step / 2, step / 2, r * .7, 0, Math.PI * 2); t.fill();
      ctx.save();
      ctx.beginPath();
      ctx.rect(fx, fy, FW, FH);
      ctx.rect(fx + border, fy + border, FW - border * 2, FH - border * 2);
      ctx.clip("evenodd");
      ctx.translate(fx, fy);
      ctx.fillStyle = ctx.createPattern(tile, "repeat");
      ctx.fillRect(0, 0, FW, FH);
      ctx.restore();
    }

    relief(ctx, fx, fy, FW, FH);
  }

  // Relief : biseau clair en haut/gauche, sombre en bas/droite
  function relief(ctx, fx, fy, FW, FH) {
    ctx.save();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(255,255,255,.35)";
    ctx.beginPath(); ctx.moveTo(fx + 2, fy + FH); ctx.lineTo(fx + 2, fy + 2); ctx.lineTo(fx + FW, fy + 2); ctx.stroke();
    ctx.strokeStyle = "rgba(0,0,0,.3)";
    ctx.beginPath(); ctx.moveTo(fx + FW - 2, fy); ctx.lineTo(fx + FW - 2, fy + FH - 2); ctx.lineTo(fx, fy + FH - 2); ctx.stroke();
    ctx.restore();
  }

  /* ----- Mises en page (collage) -----
     Chaque case : [x, y, largeur, hauteur] en fraction de la zone photo.
     Dessinées pour un cadre paysage ; en portrait, elles sont pivotées
     (la grande photo passe en haut, les petites en dessous). */
  const COLLAGES = {
    1: [[0, 0, 1, 1]],
    2: [[0, 0, .5, 1], [.5, 0, .5, 1]],
    3: [[0, 0, .58, 1], [.58, 0, .42, .5], [.58, .5, .42, .5]],
    4: [[0, 0, .5, .5], [.5, 0, .5, .5], [0, .5, .5, .5], [.5, .5, .5, .5]]
  };

  // Cases en pixels pour une zone W × H (même calcul pour l'aperçu et le téléchargement)
  function casesCollage(layout, W, H, portrait) {
    const cases = COLLAGES[layout] || COLLAGES[1];
    const g = cases.length > 1 ? Math.min(W, H) * .035 : 0; // espace entre les photos
    return cases.map(([x, y, w, h]) => {
      if (portrait) [x, y, w, h] = [y, x, h, w];
      const x0 = x * W + (x > 0 ? g / 2 : 0), x1 = (x + w) * W - (x + w < 1 ? g / 2 : 0);
      const y0 = y * H + (y > 0 ? g / 2 : 0), y1 = (y + h) * H - (y + h < 1 ? g / 2 : 0);
      return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    });
  }

  /**
   * @param {object} o
   * @param {string} o.finish   white-gold | black | wood | gold, ou finition ajoutée depuis l'admin
   * @param {string} o.font     serif | script | modern
   * @param {number[]} o.ratio  [largeur, hauteur] du cadre
   * @param {{matBg:string, ink:string, inkSoft:string}} o.colors
   * @param {string} o.title, o.sub
   * @param {string} o.textPos  below | above | over (texte sous, au-dessus ou sur les photos)
   * @param {string} o.layout   1 | 2 | 3 | 4 (nombre de photos, voir COLLAGES)
   * @param {{img:HTMLImageElement, zoom:number, px:number, py:number}[]} o.cases
   *        une entrée par case : zoom (1 = remplit la case), px/py position du recadrage de 0 à 1
   * @param {number} o.taille   grand côté du cadre en pixels
   */
  async function dessinerCadre(o) {
    const fin = FINITIONS[o.finish];
    const [rw, rh] = o.ratio;
    const scale = o.taille / Math.max(rw, rh);
    const FW = Math.round(rw * scale), FH = Math.round(rh * scale);
    const margin = Math.round(Math.max(FW, FH) * .08);

    const c = document.createElement("canvas");
    c.width = FW + margin * 2;
    c.height = FH + margin * 2;
    const ctx = c.getContext("2d");

    await Promise.all([
      document.fonts.load('600 60px "Playfair Display"'),
      document.fonts.load('400 60px "Great Vibes"'),
      document.fonts.load('700 60px "Sora"')
    ]).catch(() => {});

    // Mur
    const wall = ctx.createLinearGradient(0, 0, 0, c.height);
    wall.addColorStop(0, "#e3dacd");
    wall.addColorStop(1, "#cbbfae");
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, c.width, c.height);

    // Ombre portée
    const fx = margin, fy = margin;
    ctx.save();
    ctx.shadowColor = "rgba(40,25,10,.45)";
    ctx.shadowBlur = margin * .6;
    ctx.shadowOffsetY = margin * .25;
    ctx.fillStyle = fin.base[1];
    ctx.fillRect(fx, fy, FW, FH);
    ctx.restore();

    const border = Math.round(Math.min(FW, FH) * .075);
    drawMoulure(ctx, fin, fx, fy, FW, FH, border);

    // Filets intérieurs (du plus extérieur au plus intérieur)
    const mx = fx + border, my = fy + border, MW = FW - border * 2, MH = FH - border * 2;
    const u = Math.min(MW, MH); // unité de mise en page, identique en portrait et en paysage
    (fin.fillet || []).map((col, i) => [col, Math.round(u * (.014 + i * .004))])
      .reverse()
      .forEach(([col, w]) => { ctx.fillStyle = col; ctx.fillRect(mx - w, my - w, MW + w * 2, MH + w * 2); });

    // Passe-partout + ombre intérieure
    ctx.fillStyle = o.colors.matBg;
    ctx.fillRect(mx, my, MW, MH);
    const inner = ctx.createLinearGradient(0, my, 0, my + u * .025);
    inner.addColorStop(0, "rgba(0,0,0,.16)");
    inner.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = inner;
    ctx.fillRect(mx, my, MW, u * .025);

    // Marges du passe-partout (plus large du côté opposé au texte quand il est au-dessus)
    const over = o.textPos === "over", above = o.textPos === "above";
    const pad = u * .09, padB = u * .06;
    const padTop = above ? padB : pad, padBottom = above ? pad : padB;
    const bx = mx + pad, bw = MW - pad * 2;
    const overPad = u * .05; // marge du texte posé sur les photos
    const textW = over ? bw - overPad * 2 : bw;

    // Textes : on calcule d'abord la place qu'ils prennent
    const t = o.title.trim(), s = o.sub.trim();
    const titleSize = u * (o.font === "script" ? .085 : o.font === "modern" ? .055 : .058);
    const subSize = u * (o.font === "modern" ? .03 : .035);
    const titleFont = o.font === "script" ? `400 ${titleSize}px "Great Vibes", cursive`
                    : o.font === "modern" ? `700 ${titleSize}px Sora, sans-serif`
                    : `600 ${titleSize}px "Playfair Display", Georgia, serif`;
    const subFont = o.font === "modern" ? `500 ${subSize}px Inter, sans-serif` : `italic 400 ${subSize}px Georgia, serif`;
    const titleSpacing = o.font === "script" ? 0 : u * (o.font === "modern" ? .01 : .006);
    const subSpacing = o.font === "modern" ? u * .006 : 0;
    const setSpacing = px => { if ("letterSpacing" in ctx) ctx.letterSpacing = px + "px"; };

    ctx.font = titleFont; setSpacing(titleSpacing);
    const tLines = t ? wrapLines(ctx, o.font === "script" ? t : t.toUpperCase(), textW) : [];
    ctx.font = subFont; setSpacing(subSpacing);
    const sLines = s ? wrapLines(ctx, o.font === "modern" ? s.toUpperCase() : s, textW) : [];
    const tLH = titleSize * 1.2, sLH = subSize * 1.35;
    const textH = tLines.length * tLH + sLines.length * sLH;
    const capGap = u * .03;
    const capH = textH && !over ? textH + capGap : 0; // texte sur les photos : il ne prend pas de place

    // Photos (même calcul que l'aperçu : chacune couvre sa case, zoom, puis recadrage)
    const by = my + padTop + (above ? capH : 0), bh = MH - padTop - padBottom - capH;
    casesCollage(o.layout, bw, bh, rh > rw).forEach((r, i) => {
      const cs = o.cases[i];
      const x = bx + r.x, y = by + r.y;
      ctx.fillStyle = "rgba(0,0,0,.12)";
      ctx.fillRect(x - 2, y - 2, r.w + 4, r.h + 4);
      ctx.save();
      ctx.beginPath(); ctx.rect(x, y, r.w, r.h); ctx.clip();
      ctx.fillStyle = cs && cs.img ? "#fff" : "#e6dfd2"; // marges blanches si la photo est dézoomée
      ctx.fillRect(x, y, r.w, r.h);
      if (cs && cs.img) {
        const iw = cs.img.naturalWidth || cs.img.width, ih = cs.img.naturalHeight || cs.img.height; // <img> ou <canvas>
        const k = Math.max(r.w / iw, r.h / ih) * cs.zoom;
        const dw = iw * k, dh = ih * k;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(cs.img, x + (r.w - dw) * cs.px, y + (r.h - dh) * cs.py, dw, dh);
      }
      ctx.restore();
    });

    // Textes
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    let ty = above ? my + padTop : by + bh + capGap;
    if (over && textH) {
      // Voile dégradé en bas des photos pour que le texte reste lisible
      ty = by + bh - overPad - textH;
      const top = ty - u * .12;
      const voile = ctx.createLinearGradient(0, top, 0, by + bh);
      voile.addColorStop(0, "rgba(0,0,0,0)");
      voile.addColorStop(1, "rgba(0,0,0,.6)");
      ctx.fillStyle = voile;
      ctx.fillRect(bx, top, bw, by + bh - top);
      ctx.shadowColor = "rgba(0,0,0,.5)";
      ctx.shadowBlur = u * .012;
      ctx.shadowOffsetY = u * .003;
    }
    ctx.font = titleFont; setSpacing(titleSpacing);
    ctx.fillStyle = o.font === "script" ? o.colors.inkSoft : o.colors.ink;
    tLines.forEach(line => { ctx.fillText(line, mx + MW / 2, ty + tLH / 2); ty += tLH; });
    ctx.font = subFont; setSpacing(subSpacing);
    ctx.fillStyle = o.colors.inkSoft;
    sLines.forEach(line => { ctx.fillText(line, mx + MW / 2, ty + sLH / 2); ty += sLH; });
    ctx.shadowColor = "transparent";

    // Reflet du verre
    const glass = ctx.createLinearGradient(mx, my, mx + MW, my + MH);
    glass.addColorStop(0, "rgba(255,255,255,.14)");
    glass.addColorStop(.3, "rgba(255,255,255,0)");
    glass.addColorStop(.65, "rgba(255,255,255,0)");
    glass.addColorStop(.72, "rgba(255,255,255,.06)");
    glass.addColorStop(.8, "rgba(255,255,255,0)");
    ctx.fillStyle = glass;
    ctx.fillRect(mx, my, MW, MH);

    return c;
  }

  /* Finition ajoutée depuis l'admin (table « cadres ») → même format que FINITIONS.
     texture : image de l'échantillon déjà chargée (mode photo). */
  const EFFETS = { bois: "grain", strie: "stripes", perles: "beads" };
  function finitionDepuis(d, texture) {
    const c = d.couleurs || {};
    const fin = { dynamique: true, fillet: c.filet ? [c.filet] : [] };
    if (d.mode === "photo") return Object.assign(fin, { texture, base: ["#555", "#333"] });
    const c1 = c.c1 || "#333333", c2 = c.c2 || c1;
    fin.base = [c1, c2, c1, c2];
    if (EFFETS[c.effet]) fin[EFFETS[c.effet]] = true;
    return fin;
  }

  Site.finitions = FINITIONS;
  Site.finitionDepuis = finitionDepuis;
  Site.dessinerMoulure = drawMoulure;
  Site.dessinerCadre = dessinerCadre;
  Site.casesCollage = casesCollage;
})();
